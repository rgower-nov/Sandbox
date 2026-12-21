// Highlight the nav link that matches the current page.
(function () {
  var page = location.pathname.split("/").pop() || "projects.html";
  document.querySelectorAll(".nav a").forEach(function (a) {
    if (a.getAttribute("href") === page) a.classList.add("active");
  });
})();

// Projects page: three KPI tiles that filter one client directory. Each client
// expands to show its live projects and/or open opportunities with full detail.
(function () {
  var summaryEl = document.getElementById("projects-summary");
  var detailEl = document.getElementById("projects-detail");
  if (!summaryEl || !detailEl || typeof getProjects !== "function") return;

  // Midnight today, so an assignment whose `end` is today (its inclusive last
  // day) still counts as live for the whole day rather than dropping at noon.
  var today = new Date();
  today.setHours(0, 0, 0, 0);
  var filter = "clients";       // "clients" | "projects" | "opportunities"
  var expandedClient = null;    // client name currently drilled open

  // Local YYYY-MM-DD for today. Project and assignment dates are ISO strings,
  // which compare correctly as plain strings, so most date tests need no Date.
  var todayISO = today.getFullYear() + "-" +
    ("0" + (today.getMonth() + 1)).slice(-2) + "-" + ("0" + today.getDate()).slice(-2);

  // Signed work that has not yet ended. Liveness is a question of dates, not of
  // whether anyone happens to be staffed today: a won project with a gap in its
  // staffing is still running, and is exactly the kind of thing worth seeing.
  function inFlight(p) { return p.phase === "won" && (!p.endDate || p.endDate >= todayISO); }

  function fmtGBP(n) {
    if (!n) return "£0";
    if (n >= 1000000) return "£" + (n / 1000000).toFixed(1) + "m";
    return "£" + Math.round(n / 1000) + "k";
  }
  function fmtDateShort(d) {
    if (!d) return "—";
    return new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function plural(n, word) { return n + " " + word + (n === 1 ? "" : "s"); }

  function durationLabel(p) {
    if (!p.startDate) return "TBC";
    if (!p.endDate) return "Ongoing";
    var s = new Date(p.startDate), e = new Date(p.endDate);
    var months = Math.max(1, Math.round((e - s) / (1000 * 60 * 60 * 24 * 30.44)));
    return months + (months === 1 ? " month" : " months");
  }

  // One record per client, splitting their work into live projects (signed and
  // not yet ended) and open opportunities (pipeline, not yet won). Signed work
  // that has already ended belongs to neither.
  function buildAccounts() {
    var map = {};
    function acc(client) {
      if (!map[client]) map[client] = { client: client, projects: [], opps: [] };
      return map[client];
    }
    getProjects().forEach(function (p) {
      if (inFlight(p)) acc(p.client).projects.push(p);
      else if (p.phase !== "won") acc(p.client).opps.push(p);
    });
    var accounts = Object.keys(map).map(function (k) { return map[k]; });
    accounts.forEach(function (a) {
      a.projectTotal = a.projects.reduce(function (s, p) { return s + (p.value || 0); }, 0);
      a.oppTotal = a.opps.reduce(function (s, p) { return s + (p.value || 0); }, 0);
    });
    accounts.sort(function (a, b) {
      return (b.projectTotal + b.oppTotal) - (a.projectTotal + a.oppTotal);
    });
    return accounts;
  }

  function emptyCard(message) {
    return "<div class=\"card\"><p class=\"empty-state\">" + message + "</p></div>";
  }

  function renderTiles() {
    var accounts = buildAccounts();
    var liveProjects = accounts.reduce(function (s, a) { return s + a.projects.length; }, 0);
    var liveOpps = accounts.reduce(function (s, a) { return s + a.opps.length; }, 0);
    var tiles = [
      { view: "clients", label: "Live accounts", value: buildLiveAccounts().length },
      { view: "projects", label: "Live projects", value: liveProjects },
      { view: "opportunities", label: "Live opportunities", value: liveOpps },
    ];
    summaryEl.innerHTML = tiles.map(function (t) {
      var active = t.view === filter ? " active" : "";
      return "<button type=\"button\" class=\"kpi-tile" + active + "\" data-view=\"" + t.view + "\">" +
        "<div class=\"kpi-label\">" + t.label + "</div>" +
        "<div class=\"kpi-value\">" + t.value + "</div></button>";
    }).join("");
  }

  // ---- Live accounts: one card per client with signed work in flight --------
  function daysUntil(iso) { return Math.round((new Date(iso) - today) / 86400000); }

  // projectId -> [personId] for assignments live today. Built once per render so
  // the view stays a single pass over ASSIGNMENTS however many clients there are.
  function liveAssignmentIndex() {
    var idx = {};
    if (typeof ASSIGNMENTS === "undefined") return idx;
    ASSIGNMENTS.forEach(function (a) {
      if (a.start > todayISO) return;
      if (a.end && a.end < todayISO) return;
      (idx[a.projectId] || (idx[a.projectId] = [])).push(a.personId);
    });
    return idx;
  }

  function newLiveAccount(client) {
    return {
      client: client, projects: [], pipeline: [], team: {},
      signedValue: 0, seats: 0, personCount: {}, levelCount: {},
      unstaffed: 0, mobilising: 0, endingSoonValue: 0,
      largest: null, nextEnd: null, minStart: null, maxEnd: null, openEnded: false,
      pipelineValue: 0, weightedPipeline: 0, sowTotal: 0, firstStart: null,
    };
  }

  // Only clients with signed work still running qualify, largest signed value first.
  // Team names live in `team` (projectId -> names) rather than on the project
  // objects: getProjects() can hand back the shared DEFAULT_PROJECTS array.
  function buildLiveAccounts() {
    var people = indexById(getPeople());
    var live = liveAssignmentIndex();
    var map = {};

    getProjects().forEach(function (p) {
      var a = map[p.client] || (map[p.client] = newLiveAccount(p.client));
      var value = p.value || 0;

      if (p.phase !== "won") {
        a.pipeline.push(p);
        a.pipelineValue += value;
        a.weightedPipeline += value * ((p.likelihood || 0) / 100);
        return;
      }
      a.sowTotal++;                  // every signed project counts, finished or not
      if (p.startDate && (!a.firstStart || p.startDate < a.firstStart)) a.firstStart = p.startDate;
      if (!inFlight(p)) return;

      var ids = live[p.id] || [];
      a.team[p.id] = ids.map(function (id) { return people[id] ? people[id].name : id; });
      a.projects.push(p);
      a.signedValue += value;
      a.seats += ids.length;
      if (!ids.length) a.unstaffed++;
      if (p.startDate && p.startDate > todayISO) a.mobilising++;

      ids.forEach(function (id) {
        a.personCount[id] = (a.personCount[id] || 0) + 1;
        // A person on three of a client's projects is still one person in the mix.
        if (a.personCount[id] === 1) {
          var level = people[id] ? people[id].level : "Unknown";
          a.levelCount[level] = (a.levelCount[level] || 0) + 1;
        }
      });

      if (!a.largest || value > (a.largest.value || 0)) a.largest = p;
      if (p.startDate && (!a.minStart || p.startDate < a.minStart)) a.minStart = p.startDate;
      if (!p.endDate) {
        a.openEnded = true;
      } else {
        if (!a.maxEnd || p.endDate > a.maxEnd) a.maxEnd = p.endDate;
        if (!a.nextEnd || p.endDate < a.nextEnd.endDate) a.nextEnd = p;
        if (daysUntil(p.endDate) <= 90) a.endingSoonValue += value;
      }
    });

    return Object.keys(map).map(function (k) { return map[k]; })
      .filter(function (a) { return a.projects.length; })
      .map(function (a) {
        var ids = Object.keys(a.personCount);
        a.peopleLive = ids.length;
        a.sharedPeople = ids.filter(function (id) { return a.personCount[id] > 1; }).length;
        a.avgDeal = a.signedValue / a.projects.length;
        a.avgTeam = a.seats / a.projects.length;
        a.largestTeam = a.projects.reduce(function (m, p) { return Math.max(m, a.team[p.id].length); }, 0);
        // Seniority order, not alphabetical; a level missing from LEVEL_ORDER is
        // appended so bad data shows up rather than silently vanishing.
        a.mix = LEVEL_ORDER.filter(function (l) { return a.levelCount[l]; })
          .map(function (l) { return { level: l, n: a.levelCount[l] }; });
        Object.keys(a.levelCount).forEach(function (l) {
          if (LEVEL_ORDER.indexOf(l) === -1) a.mix.push({ level: l, n: a.levelCount[l] });
        });
        return a;
      })
      .sort(function (x, y) { return y.signedValue - x.signedValue; });
  }

  function peopleLabel(n) { return n === 1 ? "1 person" : n + " people"; }

  // One card in the Live accounts grid: enough to compare accounts at a glance.
  // `book` is the total signed value across all cards, for the share-of-book bar.
  function liveClientCard(a, book) {
    var share = book ? Math.round((a.signedValue / book) * 100) : 0;
    return "<button type=\"button\" class=\"account-card\" data-client=\"" + esc(a.client) + "\">" +
      "<div class=\"account-card-top\">" +
        "<span class=\"client-name\">" + esc(a.client) + "</span>" +
      "</div>" +
      "<div class=\"account-card-value\">" + fmtGBP(a.signedValue) + "<span>live contract value</span></div>" +
      "<div class=\"account-share\"><span style=\"width:" + share + "%\"></span></div>" +
      "<div class=\"account-share-label\">" + share + "% of all live contract value</div>" +
      "<div class=\"account-card-stats\">" +
        "<div><strong>" + a.projects.length + "</strong><span>" + (a.projects.length === 1 ? "project" : "projects") + "</span></div>" +
        "<div><strong>" + a.peopleLive + "</strong><span>" + (a.peopleLive === 1 ? "person" : "people") + "</span></div>" +
        "<div><strong>" + fmtGBP(a.avgDeal) + "</strong><span>avg deal</span></div>" +
      "</div></button>";
  }

  // ---- A single client's view ------------------------------------------------
  // Built for a client with 40+ projects and dozens of people: summary figures
  // and two distributions up top, so scale reads at a glance, and the full list
  // below as a sortable, searchable table that shows the top rows first.
  var PROJECT_CAP = 10, PIPELINE_CAP = 5;
  var clientSort = { key: "value", dir: -1 };
  var clientQuery = "";
  var showAllProjects = false, showAllPipeline = false;
  var openAccount = null;     // the account on screen, so the table can update in place

  function resetClientView() {
    clientSort = { key: "value", dir: -1 };
    clientQuery = "";
    showAllProjects = false;
    showAllPipeline = false;
  }

  var CLIENT_COLUMNS = [
    { key: "name", label: "Project" },
    { key: "value", label: "Value", num: true },
    { key: "end", label: "Dates" },
    { key: "team", label: "Team" },
  ];
  function panel(title, note, body) {
    return "<div class=\"card\"><h3 class=\"panel-title\">" + title + "</h3>" +
      (note ? "<p class=\"panel-note\">" + note + "</p>" : "") + body + "</div>";
  }

  // One proportional bar plus a legend. Segment colour follows the segment's
  // position, so the same level or size band is always the same colour.
  function stackedBar(segments, emptyText) {
    var total = segments.reduce(function (s, x) { return s + x.n; }, 0);
    if (!total) return "<p class=\"panel-note\">" + emptyText + "</p>";
    var bar = segments.map(function (s, i) {
      return s.n ? "<span class=\"seg-" + (i % 6) + "\" style=\"width:" + (s.n / total * 100) + "%\" title=\"" +
        esc(s.label) + ": " + s.n + "\"></span>" : "";
    }).join("");
    var legend = segments.map(function (s, i) {
      if (!s.n) return "";
      return "<li><span class=\"legend-dot seg-" + (i % 6) + "\"></span><span class=\"legend-label\">" + esc(s.label) +
        "</span><span class=\"legend-n\">" + s.n + "</span>" +
        (s.sub ? "<span class=\"legend-sub\">" + s.sub + "</span>" : "") + "</li>";
    }).join("");
    return "<div class=\"stack\">" + bar + "</div><ul class=\"legend\">" + legend + "</ul>";
  }

  function teamCell(names) {
    if (!names.length) return "<span class=\"muted-note\">None assigned</span>";
    var more = names.length > 2 ? " +" + (names.length - 2) : "";
    return "<span title=\"" + esc(names.join(", ")) + "\"><strong>" + names.length + "</strong>" +
      "<span class=\"muted-note\">" + esc(names.slice(0, 2).join(", ")) + more + "</span></span>";
  }

  // Rows for the projects table: filtered by the search box, sorted, and capped
  // unless the user asked for everything (a search always shows every match).
  function clientProjectRows(a) {
    var q = clientQuery.trim().toLowerCase();
    var rows = a.projects.map(function (p) { return { p: p, team: a.team[p.id] }; })
      .filter(function (r) { return !q || r.p.name.toLowerCase().indexOf(q) !== -1; });
    var sorter = PROJECT_SORTERS[clientSort.key];
    rows.sort(function (x, y) {
      var l = sorter(x), r = sorter(y);
      return (l < r ? -1 : l > r ? 1 : 0) * clientSort.dir;
    });
    var shown = showAllProjects || q ? rows : rows.slice(0, PROJECT_CAP);
    var html = shown.map(function (r) {
      return "<tr><td class=\"cell-strong\">" + esc(r.p.name) + "</td>" +
        "<td class=\"num\">" + fmtGBP(r.p.value) + "</td>" +
        "<td>" + fmtDateShort(r.p.startDate) + " – " + fmtDateShort(r.p.endDate) + "</td>" +
        "<td>" + teamCell(r.team) + "</td></tr>";
    }).join("");
    return {
      html: html || "<tr><td colspan=\"" + CLIENT_COLUMNS.length + "\" class=\"empty-state\">No projects match</td></tr>",
      shown: shown.length, matched: rows.length, searching: !!q,
    };
  }

  function projectsFoot(res, total) {
    var toggle = !res.searching && res.matched > PROJECT_CAP
      ? "<button type=\"button\" class=\"link-btn\" data-toggle=\"projects\">" +
        (showAllProjects ? "Show fewer" : "Show all " + res.matched) + "</button>"
      : "";
    return "<span>Showing " + res.shown + " of " + total + "</span>" + toggle;
  }

  function projectsPanel(a) {
    var res = clientProjectRows(a);
    var head = CLIENT_COLUMNS.map(function (c) {
      var active = c.key === clientSort.key;
      return "<th class=\"sortable" + (c.num ? " num" : "") + (active ? " sorted" : "") + "\" data-sort=\"" + c.key + "\">" +
        c.label + (active ? "<span class=\"sort-caret\">" + (clientSort.dir === 1 ? "▴" : "▾") + "</span>" : "") + "</th>";
    }).join("");
    return "<div class=\"card\">" +
      "<div class=\"panel-head\"><h3 class=\"panel-title\">Live projects</h3>" +
      "<input type=\"search\" id=\"client-project-search\" class=\"search-input\" placeholder=\"Search projects\" value=\"" +
      esc(clientQuery) + "\"></div>" +
      "<div class=\"table-scroll\"><table class=\"data-table\"><thead><tr>" + head + "</tr></thead>" +
      "<tbody id=\"client-project-body\">" + res.html + "</tbody></table></div>" +
      "<div class=\"table-foot\" id=\"client-project-foot\">" + projectsFoot(res, a.projects.length) + "</div></div>";
  }

  // Typing in the search box updates the table in place, so the input keeps focus.
  function updateClientProjects() {
    var res = clientProjectRows(openAccount);
    document.getElementById("client-project-body").innerHTML = res.html;
    document.getElementById("client-project-foot").innerHTML = projectsFoot(res, openAccount.projects.length);
  }

  function pipelinePanel(a) {
    if (!a.pipeline.length) return "";
    var items = a.pipeline.slice().sort(function (x, y) { return (y.value || 0) - (x.value || 0); });
    var shown = showAllPipeline ? items : items.slice(0, PIPELINE_CAP);
    var rows = shown.map(function (p) {
      var stage = OPPORTUNITY_STAGES.filter(function (s) { return s.id === p.phase; })[0];
      return "<tr><td class=\"cell-strong\">" + esc(p.name) + "</td>" +
        "<td><span class=\"tag " + (stage ? stage.tag : "ink") + "\">" + (stage ? esc(stage.label) : "—") + "</span></td>" +
        "<td class=\"num\">" + fmtGBP(p.value) + "</td>" +
        "<td class=\"num\">" + (p.likelihood || 0) + "%</td></tr>";
    }).join("");
    var toggle = items.length > PIPELINE_CAP
      ? "<button type=\"button\" class=\"link-btn\" data-toggle=\"pipeline\">" +
        (showAllPipeline ? "Show fewer" : "Show all " + items.length) + "</button>"
      : "";
    return "<div class=\"card\"><h3 class=\"panel-title\">Open pipeline</h3>" +
      "<p class=\"panel-note\">" + fmtGBP(a.pipelineValue) + " raw · " + fmtGBP(a.weightedPipeline) +
      " weighted by likelihood</p>" +
      "<div class=\"table-scroll\"><table class=\"data-table\"><thead><tr><th>Opportunity</th><th>Stage</th>" +
      "<th class=\"num\">Value</th><th class=\"num\">Likelihood</th></tr></thead><tbody>" + rows + "</tbody></table></div>" +
      "<div class=\"table-foot\"><span>Showing " + shown.length + " of " + items.length + "</span>" + toggle + "</div></div>";
  }

  // The Revenue tab's own view, scoped to one client: the same KPI cards, the
  // same monthly chart with its target and required-run-rate line, and the same
  // month insights. Every project belonging to the client counts, including
  // signed work that has already ended — the firm-wide tab counts it the same
  // way, so a client's figures roll up into the headline rather than being a
  // different measure that happens to share a name.
  function clientRevenueMarkup() {
    return "<div id=\"client-revenue-kpis\"></div>" +
      "<h2 class=\"card-title\">Monthly revenue</h2>" +
      "<div class=\"card\">" +
        "<p class=\"card-subtitle\">Delivered to date, then forecast. Select a month to see what's driving it.</p>" +
        "<div class=\"chart-legend\">" +
          "<span><span class=\"legend-swatch delivered\"></span>Delivered</span>" +
          "<span><span class=\"legend-swatch forecast\"></span>Forecast</span>" +
          "<span><span class=\"legend-swatch required\"></span>Required to hit target</span>" +
          "<label class=\"chart-target\">Year-end target" +
            "<span class=\"chart-target-input\"><span>&pound;</span>" +
              "<input id=\"client-revenue-target\" type=\"text\" inputmode=\"decimal\" value=\"0\" " +
                "aria-label=\"Year-end target revenue for this client, in millions\">" +
              "<span>m</span>" +
            "</span>" +
          "</label>" +
        "</div>" +
        "<div id=\"client-revenue-readout\" class=\"chart-readout\"></div>" +
        "<div id=\"client-revenue-chart\"></div>" +
        "<div id=\"client-revenue-insights\"></div>" +
      "</div>";
  }

  // Mounted after the markup is in the document, since the view writes straight
  // into these elements and binds its own month-selection handlers to them.
  function mountClientRevenue(client) {
    if (typeof mountRevenueView !== "function") return;
    mountRevenueView({
      projects: getProjects().filter(function (p) { return p.client === client; }),
      kpiEl: document.getElementById("client-revenue-kpis"),
      chartEl: document.getElementById("client-revenue-chart"),
      readoutEl: document.getElementById("client-revenue-readout"),
      targetEl: document.getElementById("client-revenue-target"),
      insightsEl: document.getElementById("client-revenue-insights"),
      // Per client, so setting one client's target doesn't move another's or
      // the firm's.
      storageKey: "advisory-app-revenue-target-v1::" + client,
      // Starting and Ending already follow the client's own projects; this
      // narrows Leave to the people assigned to them.
      scopePeople: true,
      leaveNote: "on this client's work",
    });
  }

  function renderClientView(a) {
    openAccount = a;
    // Every level gets a fixed slot, so a level keeps its colour from client to client.
    var levels = LEVEL_ORDER.map(function (l) { return { label: l, n: a.levelCount[l] || 0 }; });
    a.mix.forEach(function (m) { if (LEVEL_ORDER.indexOf(m.level) === -1) levels.push({ label: m.level, n: m.n }); });
    detailEl.innerHTML = "<div class=\"client-view\">" +
      "<button type=\"button\" class=\"back-link\" data-back>← All accounts</button>" +
      "<h2 class=\"client-view-title\">" + esc(a.client) + "</h2>" +
      clientRevenueMarkup() +
      panel("Team seniority", "People currently assigned, by level.", stackedBar(levels, "Nobody is assigned yet.")) +
      projectsPanel(a) + pipelinePanel(a) +
      "</div>";
    mountClientRevenue(a.client);
  }

  function renderLiveClients() {
    var accounts = buildLiveAccounts();
    if (!accounts.length) { detailEl.innerHTML = emptyCard("No live projects at the moment"); return; }
    var selected = accounts.filter(function (a) { return a.client === expandedClient; })[0];
    if (selected) { renderClientView(selected); return; }

    var book = accounts.reduce(function (s, a) { return s + a.signedValue; }, 0);
    detailEl.innerHTML =
      "<h2 class=\"card-title\">Live accounts</h2>" +
      "<div class=\"account-grid\">" + accounts.map(function (a) { return liveClientCard(a, book); }).join("") + "</div>";
  }

  // ---- Live projects: one sortable table -----------------------------------
  var tableSort = { key: "value", dir: -1 };
  var PROJECT_COLUMNS = [
    { key: "name", label: "Project" },
    { key: "client", label: "Client" },
    { key: "value", label: "Value", num: true },
    { key: "end", label: "Dates" },
    { key: "team", label: "Team" },
    { key: "progress", label: "Progress" },
  ];
  var PROJECT_SORTERS = {
    name: function (r) { return r.p.name.toLowerCase(); },
    client: function (r) { return r.p.client.toLowerCase(); },
    value: function (r) { return r.p.value || 0; },
    end: function (r) { return r.p.endDate || "9999-12-31"; },
    team: function (r) { return r.team.length; },
    progress: function (r) { return r.progress == null ? -1 : r.progress; },
  };

  // People on a project now or lined up for it later: a project that starts next
  // month with its team already booked is staffed, not empty.
  function assignedIndex() {
    var idx = {};
    if (typeof ASSIGNMENTS === "undefined") return idx;
    ASSIGNMENTS.forEach(function (a) {
      if (a.end && a.end < todayISO) return;
      (idx[a.projectId] || (idx[a.projectId] = [])).push(a.personId);
    });
    return idx;
  }

  function liveProjectTableRows() {
    var people = indexById(getPeople());
    var assigned = assignedIndex();
    return getProjects().filter(inFlight).map(function (p) {
      var seen = {};
      var team = (assigned[p.id] || []).filter(function (id) {
        if (seen[id]) return false;
        seen[id] = true;
        return true;
      }).map(function (id) { return people[id] ? people[id].name : id; });
      return { p: p, team: team, progress: runProgress(p) };
    });
  }

  // How much of a project's run is behind us, by days. Undated work has no run to measure.
  function runProgress(p) {
    if (!p.startDate || !p.endDate) return null;
    var total = (new Date(p.endDate) - new Date(p.startDate)) / 86400000 + 1;
    var done = (today - new Date(p.startDate)) / 86400000 + 1;
    return Math.max(0, Math.min(1, done / total));
  }

  // How far through the project we are, and how much of its value is still to deliver.
  function progressCell(r) {
    if (r.progress == null) return "<span class=\"muted-note\">No end date</span>";
    var pct = Math.round(r.progress * 100);
    return "<div class=\"progress\"><div class=\"progress-bar\"><span style=\"width:" + pct + "%\"></span></div>" +
      "<div class=\"progress-text\">" + pct + "% · " + fmtGBP((r.p.value || 0) * (1 - r.progress)) + " to go</div></div>";
  }


  // Filters narrow the table; the search box also looks at who is on the project.
  var projectFilters = { q: "", client: "", status: "" };
  var liveRowsCache = [];
  var STATUS_OPTIONS = [["", "All projects"], ["ending", "Ending within 90 days"], ["unassigned", "Nobody assigned"]];

  function filtersActive() {
    return !!(projectFilters.q.trim() || projectFilters.client || projectFilters.status !== "");
  }

  function visibleProjectRows() {
    var q = projectFilters.q.trim().toLowerCase();
    var rows = liveRowsCache.filter(function (r) {
      if (projectFilters.client && r.p.client !== projectFilters.client) return false;
      if (projectFilters.status === "ending" && !(r.p.endDate && daysUntil(r.p.endDate) <= 90)) return false;
      if (projectFilters.status === "unassigned" && r.team.length) return false;      return !q || (r.p.name + " " + r.p.client + " " + r.team.join(" ")).toLowerCase().indexOf(q) !== -1;
    });
    var sorter = PROJECT_SORTERS[tableSort.key];
    rows.sort(function (a, b) {
      var x = sorter(a), y = sorter(b);
      return (x < y ? -1 : x > y ? 1 : 0) * tableSort.dir;
    });
    return rows;
  }

  function projectsBodyHTML(rows) {
    if (!rows.length) {
      return "<tr><td colspan=\"" + PROJECT_COLUMNS.length + "\" class=\"empty-state\">No live projects match these filters</td></tr>";
    }
    return rows.map(function (r) {
      var p = r.p;
      return "<tr><td class=\"cell-strong\">" + esc(p.name) + "</td>" +
        "<td>" + esc(p.client) + "</td>" +
        "<td class=\"num\">" + fmtGBP(p.value) + "</td>" +
        "<td>" + fmtDateShort(p.startDate) + " – " + fmtDateShort(p.endDate) + "</td>" +
        // The team is the one cell you change rather than just read, so it is
        // the control: clicking it opens the bookings behind the names.
        "<td><button type=\"button\" class=\"link-btn team-edit\" data-team=\"" + esc(p.id) + "\">" +
          (r.team.length ? esc(r.team.join(", ")) : "<span class=\"team-empty\">Nobody assigned</span>") +
          "</button></td>" +
        "<td>" + progressCell(r) + "</td></tr>";
    }).join("");
  }

  function projectsFootHTML(shown) {
    return "<span>Showing " + shown + " of " + liveRowsCache.length + " live projects</span>" +
      (filtersActive() ? "<button type=\"button\" class=\"link-btn\" data-clear-filters>Clear filters</button>" : "");
  }

  // Typing or picking a filter updates the rows in place, so the search box keeps focus.
  function updateProjectsTable() {
    var rows = visibleProjectRows();
    document.getElementById("projects-body").innerHTML = projectsBodyHTML(rows);
    document.getElementById("projects-foot").innerHTML = projectsFootHTML(rows.length);
  }

  function renderProjectsTable() {
    liveRowsCache = liveProjectTableRows();
    if (!liveRowsCache.length) { detailEl.innerHTML = emptyCard("No live projects at the moment"); return; }

    var seen = {};
    var clients = liveRowsCache.map(function (r) { return r.p.client; }).filter(function (c) {
      if (seen[c]) return false;
      seen[c] = true;
      return true;
    }).sort();
    if (projectFilters.client && !seen[projectFilters.client]) projectFilters.client = "";

    var toolbar = "<div class=\"toolbar\"><div class=\"toolbar-controls\">" +
      "<input type=\"search\" id=\"projects-search\" class=\"search-input\" placeholder=\"Search projects or people\" value=\"" +
        esc(projectFilters.q) + "\">" +
      "<select id=\"projects-client-filter\" class=\"filter-select\" aria-label=\"Filter by client\">" +
        "<option value=\"\">All clients</option>" + clients.map(function (c) {
          return "<option value=\"" + esc(c) + "\"" + (c === projectFilters.client ? " selected" : "") + ">" + esc(c) + "</option>";
        }).join("") + "</select>" +
      "<select id=\"projects-status-filter\" class=\"filter-select\" aria-label=\"Filter by status\">" +
        STATUS_OPTIONS.map(function (o) {
          return "<option value=\"" + o[0] + "\"" + (o[0] === projectFilters.status ? " selected" : "") + ">" + o[1] + "</option>";
        }).join("") + "</select>" +
      "</div></div>";

    var head = PROJECT_COLUMNS.map(function (c) {
      var active = c.key === tableSort.key;
      return "<th class=\"sortable" + (c.num ? " num" : "") + (active ? " sorted" : "") + "\" data-sort=\"" + c.key + "\">" +
        c.label + (active ? "<span class=\"sort-caret\">" + (tableSort.dir === 1 ? "▴" : "▾") + "</span>" : "") + "</th>";
    }).join("");

    var rows = visibleProjectRows();
    detailEl.innerHTML =
      "<h2 class=\"card-title\">Live projects</h2>" +
      "<div class=\"card\">" + toolbar +
      "<div class=\"table-scroll\"><table class=\"data-table\"><thead><tr>" + head + "</tr></thead>" +
      "<tbody id=\"projects-body\">" + projectsBodyHTML(rows) + "</tbody></table></div>" +
      "<div class=\"table-foot\" id=\"projects-foot\">" + projectsFootHTML(rows.length) + "</div></div>";
  }

  // ---- Live opportunities: a board with one column per stage ----------------
  function renderPipelineBoard() {
    var pipeline = getProjects().filter(function (p) { return p.phase !== "won"; });
    if (!pipeline.length) { detailEl.innerHTML = emptyCard("No open opportunities"); return; }

    var stages = OPPORTUNITY_STAGES.filter(function (s) { return s.id !== "won"; });

    var columns = stages.map(function (stage) {
      var items = pipeline.filter(function (p) { return p.phase === stage.id; })
        .sort(function (a, b) { return (b.value || 0) - (a.value || 0); });
      var raw = items.reduce(function (s, p) { return s + (p.value || 0); }, 0);
      var weighted = items.reduce(function (s, p) { return s + (p.value || 0) * ((p.likelihood || 0) / 100); }, 0);

      var cards = items.length ? items.map(function (p) {
        // The same test the Resourcing tab uses for "Projects needing resourcing", so a
        // card is amber exactly when that opportunity appears in that list.
        // Assigning happens on the Resourcing tab, so the card links there rather than
        // pretending to do it. Undated work needs people too, so it is judged on
        // whether anyone is booked to it at all.
        var unstaffed = !p.startDate || !p.endDate
          ? !ASSIGNMENTS.some(function (a) { return a.projectId === p.id; })
          : !!firstUncoveredDate(p, new Date(todayISO));
        var staffing = unstaffed
            ? "<a class=\"board-card-link\" href=\"resourcing.html?assign=" + encodeURIComponent(p.id) + "\">Needs resourcing →</a>"
            : "<span class=\"board-card-ok\">Resourced</span>";
        return "<div class=\"board-card\" draggable=\"true\" tabindex=\"0\" role=\"button\" data-project=\"" + esc(p.id) +
          "\" aria-label=\"Edit " + esc(p.name) + "\">" +
          "<div class=\"board-card-name\">" + esc(p.name) + "</div>" +
          "<div class=\"board-card-client\">" + esc(p.client) + "</div>" +
          "<div class=\"board-card-row\"><strong>" + fmtGBP(p.value) + "</strong>" +
          "<span>" + (p.likelihood != null ? p.likelihood : 0) + "% likely</span></div>" +
          "<div class=\"board-card-sub\">" + (p.startDate ? "Starts " + fmtDateShort(p.startDate) + " · " + durationLabel(p) : "Dates TBC") + "</div>" +
          "<div class=\"board-card-team\">" + staffing +
          "<button type=\"button\" class=\"link-btn\" data-team=\"" + esc(p.id) + "\">Edit team</button></div>" +
          "</div>";
      }).join("") : "<p class=\"board-empty\">None</p>";

      return "<div class=\"board-col\" data-stage=\"" + stage.id + "\" style=\"border-top-color:" + stage.accent + "\">" +
        "<div class=\"board-col-head\"><span class=\"board-col-title\">" + esc(stage.label) + "</span>" +
        "<span class=\"board-col-count\">" + items.length + "</span></div>" +
        "<div class=\"board-col-sub\">" + (items.length ? fmtGBP(raw) + " · " + fmtGBP(weighted) + " weighted" : "&nbsp;") + "</div>" +
        cards + "</div>";
    }).join("");

    detailEl.innerHTML = "<h2 class=\"card-title\">Live opportunities</h2><div class=\"board\" style=\"--cols:" + stages.length + "\">" + columns + "</div>";
  }

  function renderDirectory() {
    if (filter === "clients") renderLiveClients();
    else if (filter === "projects") renderProjectsTable();
    else renderPipelineBoard();
  }

  function render() {
    renderTiles();
    renderDirectory();
  }

  summaryEl.addEventListener("click", function (e) {
    var tile = e.target.closest("[data-view]");
    if (!tile || tile.dataset.view === filter) return;
    filter = tile.dataset.view;
    expandedClient = null;
    resetClientView();
    render();
  });

  detailEl.addEventListener("click", function (e) {
    var th = e.target.closest("[data-sort]");
    if (th) {
      var key = th.dataset.sort;
      var current = filter === "clients" ? clientSort : tableSort;
      // Same column flips direction; a new one starts ascending for text, dates and status
      // (exceptions first), descending for figures.
      var next = key === current.key
        ? { key: key, dir: -current.dir }
        : { key: key, dir: key === "value" || key === "team" || key === "progress" ? -1 : 1 };
      if (filter === "clients") clientSort = next; else tableSort = next;
      renderDirectory();
      return;
    }
    if (e.target.closest("[data-clear-filters]")) {
      projectFilters = { q: "", client: "", status: "" };
      renderDirectory();
      return;
    }
    if (e.target.closest("[data-back]")) {
      expandedClient = null;
      resetClientView();
      renderDirectory();
      return;
    }
    var more = e.target.closest("[data-toggle]");
    if (more) {
      if (more.dataset.toggle === "projects") showAllProjects = !showAllProjects;
      else showAllPipeline = !showAllPipeline;
      renderDirectory();
      return;
    }
    if (e.target.closest(".board-card-link")) return;       // plain navigation to Resourcing
    // Checked before the card itself, so editing the team on an opportunity
    // doesn't also open the opportunity's own edit modal behind it.
    var teamBtn = e.target.closest("[data-team]");
    if (teamBtn) { openTeam(teamBtn.dataset.team); return; }
    var card = e.target.closest("[data-project]");
    if (card) { openEdit(card.dataset.project); return; }
    var client = e.target.closest("[data-client]");
    if (!client) return;
    expandedClient = client.dataset.client;
    resetClientView();
    renderDirectory();
    if (typeof window !== "undefined") window.scrollTo(0, 0);
  });

  detailEl.addEventListener("input", function (e) {
    if (e.target.id === "projects-search") {
      projectFilters.q = e.target.value;
      updateProjectsTable();
    } else if (e.target.id === "client-project-search") {
      clientQuery = e.target.value;
      updateClientProjects();
    }
  });
  detailEl.addEventListener("change", function (e) {
    if (e.target.id === "projects-client-filter") projectFilters.client = e.target.value;
    else if (e.target.id === "projects-status-filter") projectFilters.status = e.target.value;
    else return;
    updateProjectsTable();
  });

  render();

  // ---- Moving and editing opportunities ------------------------------------
  // Stage is derived from likelihood, so moving a card means setting the
  // likelihood to the floor of the target stage.
  function moveOpportunity(projectId, stageId) {
    var stage = OPPORTUNITY_STAGES.filter(function (s) { return s.id === stageId; })[0];
    var p = getProjects().filter(function (x) { return x.id === projectId; })[0];
    if (!stage || !p || p.phase === stageId) return;
    updateProject(projectId, { likelihood: stage.minLikelihood });
    render();
  }

  var dragId = null;
  detailEl.addEventListener("dragstart", function (e) {
    var card = e.target.closest("[data-project]");
    if (!card) return;
    dragId = card.dataset.project;
    card.classList.add("dragging");
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", dragId);   // Firefox won't start a drag without data
  });
  detailEl.addEventListener("dragover", function (e) {
    var col = e.target.closest("[data-stage]");
    if (!col || !dragId) return;
    e.preventDefault();
    col.classList.add("drop-target");
  });
  detailEl.addEventListener("dragleave", function (e) {
    var col = e.target.closest("[data-stage]");
    if (col && !col.contains(e.relatedTarget)) col.classList.remove("drop-target");
  });
  detailEl.addEventListener("drop", function (e) {
    var col = e.target.closest("[data-stage]");
    if (!col || !dragId) return;
    e.preventDefault();
    var id = dragId;
    dragId = null;
    moveOpportunity(id, col.dataset.stage);
  });
  detailEl.addEventListener("dragend", function () {
    dragId = null;
    detailEl.querySelectorAll(".dragging, .drop-target").forEach(function (el) {
      el.classList.remove("dragging", "drop-target");
    });
  });
  // Cards are focusable, so editing works from the keyboard too.
  detailEl.addEventListener("keydown", function (e) {
    if (e.key !== "Enter" && e.key !== " ") return;
    if (e.target.closest(".board-card-link")) return;       // let the link navigate
    var card = e.target.closest("[data-project]");
    if (!card) return;
    e.preventDefault();
    openEdit(card.dataset.project);
  });

  var editOverlay = document.getElementById("edit-project-overlay");
  var editForm = document.getElementById("edit-project-form");
  var editError = document.getElementById("edit-error");
  var editStage = document.getElementById("edit-stage");
  var editLikelihood = document.getElementById("edit-likelihood");
  var editingId = null;

  function showEditError(message) {
    editError.textContent = message;
    editError.hidden = !message;
  }

  // Shows which stage the typed likelihood lands in, so it's clear what saving does.
  function updateStageReadout() {
    var value = editLikelihood.value === "" ? 0 : Number(editLikelihood.value);
    var stage = OPPORTUNITY_STAGES.filter(function (s) { return s.id === stageForLikelihood(value); })[0];
    editStage.textContent = stage.id === "won"
      ? "— Won: moves to Live projects"
      : "— " + stage.label;
  }

  function openEdit(projectId) {
    var p = getProjects().filter(function (x) { return x.id === projectId; })[0];
    if (!p || !editOverlay) return;
    editingId = projectId;
    document.getElementById("edit-client").value = p.client;
    document.getElementById("edit-name").value = p.name;
    document.getElementById("edit-value").value = p.value == null ? "" : p.value;
    document.getElementById("edit-start").value = p.startDate || "";
    document.getElementById("edit-end").value = p.endDate || "";
    editLikelihood.value = p.likelihood == null ? 0 : p.likelihood;
    updateStageReadout();
    showEditError("");
    editOverlay.hidden = false;
    document.getElementById("edit-name").focus();
  }

  function closeEdit() {
    if (!editOverlay) return;
    editOverlay.hidden = true;
    editingId = null;
  }

  if (editLikelihood) editLikelihood.addEventListener("input", updateStageReadout);
  var cancelEdit = document.getElementById("cancel-edit-project");
  if (cancelEdit) cancelEdit.addEventListener("click", closeEdit);
  if (editOverlay) editOverlay.addEventListener("click", function (e) {
    if (e.target === editOverlay) closeEdit();
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && editOverlay && !editOverlay.hidden) closeEdit();
  });

  if (editForm) editForm.addEventListener("submit", function (e) {
    e.preventDefault();
    if (!editingId) return;
    var client = document.getElementById("edit-client").value.trim();
    var name = document.getElementById("edit-name").value.trim();
    var value = document.getElementById("edit-value").value;
    var start = document.getElementById("edit-start").value;
    var end = document.getElementById("edit-end").value;
    var likelihood = editLikelihood.value === "" ? 0 : Number(editLikelihood.value);

    if (!client || !name) return;
    if (likelihood < 0 || likelihood > 100) return showEditError("Likelihood must be between 0 and 100.");
    if (start && end && end < start) return showEditError("The end date falls before the start date.");

    updateProject(editingId, {
      client: client,
      name: name,
      value: value === "" ? null : Number(value),
      startDate: start || null,
      endDate: end || null,
      likelihood: likelihood,
    });
    closeEdit();
    render();
  });

  // ---- Editing the team on a project ---------------------------------------
  // Resourcing only ever adds people, and only to work with an uncovered gap, so
  // a fully staffed project could not be changed at all. This edits the booking
  // itself: swap the person, move the dates, take someone off. Opened from the
  // Team cell on a live project and from the team line on an opportunity card,
  // so pipeline work can be planned before it is sold.
  var teamOverlay = document.getElementById("team-overlay");
  var teamRowsEl = document.getElementById("team-rows");
  var teamNote = document.getElementById("team-note");
  var teamError = document.getElementById("team-error");
  var teamProjectId = null;
  var teamDraft = [];           // edited copy; nothing is saved until "Save team"

  function showTeamError(message) {
    if (!teamError) return;
    teamError.textContent = message;
    teamError.hidden = !message;
  }

  // Only a won project's booking blocks someone else's: an assignment on an
  // opportunity is penciled in, the same rule the Resourcing tab applies.
  function firmAssignment(a, byId) {
    var p = byId[a.projectId];
    return !p || p.phase === "won";
  }

  function teamRowsHTML() {
    var people = getPeople();
    if (!teamDraft.length) return "<p class=\"muted-note\">Nobody is booked on this project yet.</p>";
    return teamDraft.map(function (row, i) {
      return "<div class=\"team-row\" data-row=\"" + i + "\">" +
        "<select data-field=\"personId\">" + people.map(function (p) {
          return "<option value=\"" + esc(p.id) + "\"" + (p.id === row.personId ? " selected" : "") + ">" +
            esc(p.name) + " (" + esc(p.level) + ")</option>";
        }).join("") + "</select>" +
        "<input type=\"date\" data-field=\"start\" value=\"" + esc(row.start || "") + "\">" +
        "<input type=\"date\" data-field=\"end\" value=\"" + esc(row.end || "") + "\" placeholder=\"Ongoing\">" +
        "<button type=\"button\" class=\"link-btn danger\" data-remove-row=\"" + i + "\">Remove</button>" +
        "</div>";
    }).join("");
  }

  function renderTeamRows() {
    if (teamRowsEl) teamRowsEl.innerHTML = teamRowsHTML();
  }

  function openTeam(projectId) {
    var p = getProjects().filter(function (x) { return x.id === projectId; })[0];
    if (!p || !teamOverlay) return;
    teamProjectId = projectId;
    teamDraft = ASSIGNMENTS.filter(function (a) { return a.projectId === projectId; })
      .map(function (a) { return { personId: a.personId, start: a.start, end: a.end || "" }; })
      .sort(function (a, b) { return (a.start || "").localeCompare(b.start || ""); });
    teamNote.textContent = p.name + " — " + p.client + ". " +
      (p.startDate || p.endDate
        ? "Runs " + fmtDateShort(p.startDate) + " – " + fmtDateShort(p.endDate) + ". "
        : "Dates TBC. ") +
      "Leave the end date empty for an ongoing booking.";
    renderTeamRows();
    showTeamError("");
    teamOverlay.hidden = false;
  }

  function closeTeam() {
    if (!teamOverlay) return;
    teamOverlay.hidden = true;
    teamProjectId = null;
    teamDraft = [];
  }

  // The first thing wrong with the draft, in the words the person needs to fix it.
  function teamProblem(project) {
    var people = indexById(getPeople());
    var byId = indexById(getProjects());
    var mine = ASSIGNMENTS.filter(function (a) { return a.projectId !== teamProjectId; });
    var OPEN = "9999-12-31";

    for (var i = 0; i < teamDraft.length; i++) {
      var row = teamDraft[i];
      var who = people[row.personId] ? people[row.personId].name : "That person";
      if (!row.personId) return "Pick a person for every row.";
      if (!row.start) return who + " has no start date.";
      if (row.end && row.end < row.start) return who + "'s end date falls before their start date.";
      if (project.endDate && row.start > project.endDate) {
        return who + " starts after the project ends on " + fmtDateShort(project.endDate) + ".";
      }
      // Two rows for the same person on this project must not overlap either.
      for (var j = 0; j < i; j++) {
        var other = teamDraft[j];
        if (other.personId !== row.personId) continue;
        if (row.start <= (other.end || OPEN) && (row.end || OPEN) >= other.start) {
          return who + " is on this project twice over the same dates.";
        }
      }
      if (project.phase === "won") {
        var clash = mine.filter(function (a) {
          return a.personId === row.personId && firmAssignment(a, byId) &&
            a.start <= (row.end || OPEN) && (a.end || OPEN) >= row.start;
        })[0];
        if (clash) {
          return who + " is already on " + (byId[clash.projectId] ? byId[clash.projectId].name : clash.projectId) +
            " over those dates. Pick other dates.";
        }
      }
    }
    return "";
  }

  function saveTeam() {
    var project = getProjects().filter(function (x) { return x.id === teamProjectId; })[0];
    if (!project) return;
    var problem = teamProblem(project);
    if (problem) return showTeamError(problem);

    setAssignments(ASSIGNMENTS.filter(function (a) { return a.projectId !== teamProjectId; })
      .concat(teamDraft.map(function (row) {
        return { personId: row.personId, projectId: teamProjectId, start: row.start, end: row.end || null };
      })));
    closeTeam();
    render();
  }

  if (teamRowsEl) teamRowsEl.addEventListener("change", function (e) {
    var row = e.target.closest("[data-row]");
    if (!row || !e.target.dataset.field) return;
    teamDraft[Number(row.dataset.row)][e.target.dataset.field] = e.target.value;
    showTeamError("");
  });
  if (teamRowsEl) teamRowsEl.addEventListener("click", function (e) {
    var btn = e.target.closest("[data-remove-row]");
    if (!btn) return;
    teamDraft.splice(Number(btn.dataset.removeRow), 1);
    renderTeamRows();
    showTeamError("");
  });

  // A new row defaults to the project's own dates, which is the booking you
  // nearly always want; anything else is a change from there.
  var teamAdd = document.getElementById("team-add");
  if (teamAdd) teamAdd.addEventListener("click", function () {
    var project = getProjects().filter(function (x) { return x.id === teamProjectId; })[0];
    var first = getPeople()[0];
    if (!project || !first) return;
    teamDraft.push({ personId: first.id, start: project.startDate || todayISO, end: project.endDate || "" });
    renderTeamRows();
    showTeamError("");
  });

  var saveTeamBtn = document.getElementById("save-team");
  if (saveTeamBtn) saveTeamBtn.addEventListener("click", saveTeam);
  var cancelTeamBtn = document.getElementById("cancel-team");
  if (cancelTeamBtn) cancelTeamBtn.addEventListener("click", closeTeam);
  if (teamOverlay) teamOverlay.addEventListener("click", function (e) {
    if (e.target === teamOverlay) closeTeam();
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && teamOverlay && !teamOverlay.hidden) closeTeam();
  });

  // New opportunity modal.
  var newOverlay = document.getElementById("new-project-overlay");
  var openBtn = document.getElementById("open-new-project");
  var cancelBtn = document.getElementById("cancel-new-project");
  var newForm = document.getElementById("new-project-form");

  if (openBtn) openBtn.addEventListener("click", function () { newOverlay.hidden = false; });
  if (cancelBtn) cancelBtn.addEventListener("click", function () {
    newOverlay.hidden = true;
    newForm.reset();
  });

  if (newForm) newForm.addEventListener("submit", function (e) {
    e.preventDefault();
    var client = document.getElementById("project-client").value.trim();
    var name = document.getElementById("project-name").value.trim();
    var value = document.getElementById("project-value").value;
    var startDate = document.getElementById("project-start").value;
    var endDate = document.getElementById("project-end").value;
    var likelihood = document.getElementById("project-likelihood").value;

    if (!client || !name) return;

    addProject({
      client: client,
      name: name,
      value: value === "" ? null : Number(value),
      startDate: startDate || null,
      endDate: endDate || null,
      likelihood: likelihood === "" ? 0 : Number(likelihood),
      linkedOpportunityId: null,
    });
    render();
    newOverlay.hidden = true;
    newForm.reset();
  });
})();

// Revenue tab: the shared revenue view, measured over every project.
(function () {
  var kpiRow = document.getElementById("revenue-kpis");
  var chartEl = document.getElementById("revenue-chart");
  if (!kpiRow || !chartEl || typeof getProjects !== "function") return;
  if (typeof mountRevenueView !== "function") return;

  mountRevenueView({
    projects: getProjects(),
    kpiEl: kpiRow,
    chartEl: chartEl,
    readoutEl: document.getElementById("revenue-readout"),
    targetEl: document.getElementById("revenue-target"),
    insightsEl: document.getElementById("revenue-insights"),
    storageKey: "advisory-app-revenue-target-v1",
  });
})();

// Revenue tab: horizontal bar chart of revenue by account.
(function () {
  var chartEl = document.getElementById("account-revenue-chart");
  if (!chartEl || typeof ACCOUNT_REVENUE === "undefined") return;

  function fmtGBP(n) {
    if (n >= 1000000) return "£" + (n / 1000000).toFixed(1) + "m";
    return "£" + Math.round(n / 1000) + "k";
  }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c];
    });
  }

  // What sits behind an account's bar: its projects, and the people booked on
  // them. The account name is the client key on a project, so they join directly.
  function breakdown(account) {
    // Signed revenue by account: only won projects count, so pipeline work
    // for the same client never leaks into the resource count or "largest".
    var projects = (typeof getProjects === "function" ? getProjects() : [])
      .filter(function (p) { return p.client === account && p.phase === "won"; });

    // One person on three of an account's signed projects is still one resource.
    var ids = {};
    if (typeof ASSIGNMENTS !== "undefined") {
      var projectIds = {};
      projects.forEach(function (p) { projectIds[p.id] = true; });
      ASSIGNMENTS.forEach(function (a) {
        if (projectIds[a.projectId]) ids[a.personId] = true;
      });
    }

    var largest = projects.slice().sort(function (a, b) {
      return (b.value || 0) - (a.value || 0);
    })[0];

    return {
      projects: projects.length,
      people: Object.keys(ids).length,
      largest: largest,
    };
  }

  var accounts = ACCOUNT_REVENUE.slice().sort(function (a, b) { return b.value - a.value; });
  var maxVal = Math.max.apply(null, accounts.map(function (a) { return a.value; })) * 1.15;

  var w = 900, rowH = 48, padL = 110, padR = 60, padTop = 10;
  var h = padTop + accounts.length * rowH;
  var barMaxW = w - padL - padR;

  var rows = accounts.map(function (a, i) {
    var barW = (a.value / maxVal) * barMaxW;
    var rowTop = padTop + i * rowH;
    var yMid = rowTop + rowH / 2;
    var barH = 26;
    // A full-width hit area behind the bar, so the whole row is hoverable
    // rather than only the drawn portion of a small account's bar.
    return "<g class=\"account-row\" data-account=\"" + i + "\">" +
      "<rect class=\"account-hit\" x=\"0\" y=\"" + rowTop + "\" width=\"" + w + "\" height=\"" + rowH + "\"/>" +
      "<text x=\"" + (padL - 12) + "\" y=\"" + (yMid + 4) + "\" class=\"chart-axis-label\" text-anchor=\"end\">" + esc(a.account) + "</text>" +
      "<rect x=\"" + padL + "\" y=\"" + (yMid - barH / 2) + "\" width=\"" + barW + "\" height=\"" + barH + "\" class=\"bar-delivered\" rx=\"4\"/>" +
      "<text x=\"" + (padL + barW + 10) + "\" y=\"" + (yMid + 4) + "\" class=\"chart-axis-label\">" + fmtGBP(a.value) + "</text>" +
      "</g>";
  }).join("");

  chartEl.innerHTML =
    "<svg viewBox=\"0 0 " + w + " " + h + "\" class=\"chart-svg\" style=\"height:" + h + "px\">" +
    rows +
    "</svg>" +
    "<div class=\"chart-tip\" id=\"account-tip\" role=\"tooltip\" aria-hidden=\"true\"></div>";

  var tip = document.getElementById("account-tip");

  function tipHTML(a) {
    var b = breakdown(a.account);
    var lines = [
      { label: "Signed revenue", value: fmtGBP(a.value) },
      { label: "Signed projects", value: b.projects ? String(b.projects) : "None recorded" },
      { label: "Resources", value: b.people ? (b.people === 1 ? "1 person" : b.people + " people") : "None booked" },
    ];
    if (b.largest) lines.push({ label: "Largest", value: esc(b.largest.name) + " — " + fmtGBP(b.largest.value || 0) });

    return "<div class=\"chart-tip-title\">" + esc(a.account) + "</div>" +
      lines.map(function (l) {
        return "<div class=\"chart-tip-row\"><span>" + l.label + "</span><strong>" + l.value + "</strong></div>";
      }).join("");
  }

  // Positioned against the container, so the tip follows the pointer regardless
  // of how the SVG viewBox has been scaled to fit.
  function place(e) {
    var box = chartEl.getBoundingClientRect();
    var x = e.clientX - box.left;
    var y = e.clientY - box.top;
    tip.style.left = Math.min(x + 14, box.width - tip.offsetWidth - 4) + "px";
    tip.style.top = Math.max(4, y - tip.offsetHeight - 10) + "px";
  }

  var shown = -1;
  chartEl.addEventListener("mousemove", function (e) {
    var row = e.target.closest("[data-account]");
    if (!row) return hide();
    var i = Number(row.getAttribute("data-account"));
    if (i !== shown) {
      shown = i;
      tip.innerHTML = tipHTML(accounts[i]);
      tip.classList.add("visible");
      tip.setAttribute("aria-hidden", "false");
    }
    place(e);
  });
  function hide() {
    if (shown === -1) return;
    shown = -1;
    tip.classList.remove("visible");
    tip.setAttribute("aria-hidden", "true");
  }
  chartEl.addEventListener("mouseleave", hide);
})();

// Resourcing tab: bench vs client work, team status, upcoming changes, joiners/leavers, manage resources.
(function () {
  var summaryEl = document.getElementById("resourcing-summary");
  if (!summaryEl || typeof ASSIGNMENTS === "undefined") return;
  // Midnight UTC, which is how "YYYY-MM-DD" in the data parses. Local midnight
  // sits an hour behind that under BST, which would make work starting today
  // read as not yet started and leave the person on the bench for a day.
  var now = new Date();
  var today = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));

  // Cached lookup, refreshed whenever the data changes. Resolving names by
  // calling getProjects() per row re-parses storage and does not scale.
  var projectsById = {};
  var peopleById = {};
  // Only work on a confirmed (won) project takes someone off the bench. An assignment
  // on an opportunity is a penciled-in plan: the person stays available to be placed
  // elsewhere until the project is sold, so nobody can lock a resource away early.
  function firm(a) {
    var p = projectsById[a.projectId];
    return !p || p.phase === "won";
  }
  function refreshIndexes() {
    projectsById = indexById(getProjects());
    peopleById = indexById(getPeople());
  }
  refreshIndexes();

  function projectName(id) { return projectsById[id] ? projectsById[id].name : id; }
  function clientName(id) { return projectsById[id] ? projectsById[id].client : "—"; }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c];
    });
  }
  function isActive(a) {
    var start = new Date(a.start);
    var end = a.end ? new Date(a.end) : null;
    return start <= today && (!end || end >= today);
  }
  function fmtDate(d) {
    if (!d) return "\u2014";
    return new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  }

  // How a project's stage reads in a list. Won work that has actually started
  // and not yet finished is running, so it reads as "Live": "Won" describes how
  // it was sold, which stops being the useful fact once delivery is under way.
  // Won work that starts later is still just won.
  function stageLabel(p) {
    if (p.phase === "won" && p.startDate && new Date(p.startDate) <= today &&
        (!p.endDate || new Date(p.endDate) >= today)) {
      return "Live";
    }
    var stage = (typeof OPPORTUNITY_STAGES !== "undefined" ? OPPORTUNITY_STAGES : [])
      .filter(function (s) { return s.id === p.phase; })[0];
    return stage ? stage.label : p.phase;
  }

  // ---- Team timeline -------------------------------------------------
  // A month-by-month view of who is on what. Far more scannable than a row
  // per person: gaps in the bars are the people who need work.
  var TIMELINE_MONTHS = 6;
  var BAR_COLOURS = ["bar-a", "bar-b", "bar-c", "bar-d", "bar-e"];

  // Stable colour per project, from the cached index rather than re-reading storage.
  function colourForProject(projectId) {
    var i = Object.keys(projectsById).indexOf(projectId);
    return BAR_COLOURS[(i < 0 ? 0 : i) % BAR_COLOURS.length];
  }

  function windowStart() {
    return new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1));
  }
  function windowEnd() {
    return new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + TIMELINE_MONTHS, 1));
  }

  // Three of the four tiles expand to show the people behind the figure.
  var detailEl = document.getElementById("resourcing-detail");
  var openPanel = null; // "coming-free" | "new-joiners" | "bench"
  // Someone picked on the bench, carried to the assign form so the trip from
  // "who is free" to "what they go on" doesn't lose track of them.
  var pendingPerson = null;

  // Whoever is billing today but hits a gap inside the window, with the work
  // they're rolling off. firstFreeDate treats back-to-back work as booked, so
  // a straight roll-on to the next project doesn't count as coming free.
  function comingFreeList(onClientWork, horizon) {
    return onClientWork.map(function (personId) {
      var freeFrom = firstFreeDate(personId, today, horizon);
      if (!freeFrom) return null;
      var rollingOff = ASSIGNMENTS.filter(firm)
        .filter(function (a) {
          return a.personId === personId && a.end && new Date(a.end) <= freeFrom;
        })
        .sort(function (a, b) { return new Date(b.end) - new Date(a.end); })[0];
      return { person: peopleById[personId], assignment: rollingOff, date: freeFrom };
    }).filter(function (r) { return r && r.person; })
      .sort(function (a, b) { return a.date - b.date; });
  }

  // "in 5 days" / "in 3 weeks" reads faster than a bare date when deciding
  // what needs attention first.
  function relativeDays(date) {
    var days = Math.round((date - today) / 86400000);
    if (days <= 0) return "now";
    return days < 14 ? "in " + days + " days" : "in " + Math.round(days / 7) + " weeks";
  }

  // Whoever is on the bench today, with the work they last came off.
  function benchList(onClientWork) {
    return getPeople().filter(function (p) { return onClientWork.indexOf(p.id) === -1; })
      .map(function (person) {
        var last = ASSIGNMENTS.filter(firm)
          .filter(function (a) { return a.personId === person.id && a.end; })
          .sort(function (a, b) { return new Date(b.end) - new Date(a.end); })[0];
        // Their last bench day: the day before the next booked start. Nothing
        // booked means the bench run is open-ended.
        var next = ASSIGNMENTS.filter(firm)
          .filter(function (a) { return a.personId === person.id && new Date(a.start) > today; })
          .sort(function (a, b) { return new Date(a.start) - new Date(b.start); })[0];
        var until = next ? new Date(new Date(next.start).getTime() - 86400000) : null;
        return { person: person, assignment: last, date: last ? new Date(last.end) : null, until: until };
      })
      .sort(function (a, b) { return (b.date || 0) - (a.date || 0); });
  }

  function joinersList(horizon) {
    if (typeof JOINERS_LEAVERS === "undefined") return [];
    return JOINERS_LEAVERS.filter(function (j) {
      if (j.type !== "joiner") return false;
      var d = new Date(j.date);
      return d >= today && d <= horizon;
    }).sort(function (a, b) { return new Date(a.date) - new Date(b.date); });
  }

  // Projects that still need people on them, live or pipeline. Dated work is
  // checked day by day for a stretch of the run with nobody booked. Undated
  // work can't be checked that way, but an opportunity with nobody on it needs
  // people whether or not anyone has set dates for it yet — so it counts as an
  // opening with no date attached rather than dropping out. Work that has
  // already finished is not a resourcing problem.
  function needsResourcingList() {
    return getProjects().map(function (p) {
      var anyone = ASSIGNMENTS.some(function (a) { return a.projectId === p.id; });
      if (!p.startDate || !p.endDate) {
        return anyone ? null : { project: p, gap: null, reason: "Nobody assigned" };
      }
      var gap = firstUncoveredDate(p, today);
      if (!gap) return null;
      return { project: p, gap: gap, reason: anyone ? "Cover ends" : "Nobody assigned" };
    }).filter(Boolean).sort(function (a, b) {
      // Soonest gap first; undated work last, since nothing about it is urgent
      // by date — but it stays on the list to be picked up.
      if (!a.gap || !b.gap) return (a.gap ? 0 : 1) - (b.gap ? 0 : 1);
      return a.gap - b.gap;
    });
  }

  function table(note, headings, rows, emptyText) {
    return "<div class=\"card\">" +
      "<p class=\"card-subtitle\">" + note + "</p>" +
      "<table class=\"data-table\"><thead><tr>" +
      headings.map(function (h) { return "<th>" + h + "</th>"; }).join("") +
      "</tr></thead><tbody>" +
      (rows.length ? rows.join("")
        : "<tr><td colspan=\"" + headings.length + "\" class=\"empty-state\">" + emptyText + "</td></tr>") +
      "</tbody></table></div>";
  }

  function renderDetail(data) {
    if (!detailEl) return;
    if (openPanel === "coming-free") {
      detailEl.innerHTML = table(
        "People rolling off in the next 30 days with nothing lined up afterwards.",
        ["Person", "Level", "Client", "Rolling off", "Free from"],
        data.comingFree.map(function (item) {
          return "<tr><td class=\"cell-strong\">" + esc(item.person.name) + "</td>" +
            "<td>" + esc(item.person.level) + "</td>" +
            "<td>" + (item.assignment ? esc(clientName(item.assignment.projectId)) : "—") + "</td>" +
            "<td>" + (item.assignment ? esc(projectName(item.assignment.projectId)) : "—") + "</td>" +
            "<td>" + fmtDate(item.date) + " <span class=\"muted-note\">" + relativeDays(item.date) + "</span></td></tr>";
        }),
        "Nobody comes free in the next 30 days"
      );
    } else if (openPanel === "new-joiners") {
      detailEl.innerHTML = table(
        "People starting in the next 30 days.",
        ["Name", "Level", "Start date", "Resourced to"],
        data.newJoiners.map(function (j) {
          var d = new Date(j.date);
          return "<tr><td class=\"cell-strong\">" + esc(j.name) + "</td>" +
            "<td>" + esc(j.level) + "</td>" +
            "<td>" + fmtDate(j.date) + " <span class=\"muted-note\">" + relativeDays(d) + "</span></td>" +
            "<td>" + (j.project ? esc(j.project) : "<span class=\"muted-note\">Not yet resourced</span>") + "</td></tr>";
        }),
        "No joiners starting in the next 30 days"
      );
    } else if (openPanel === "bench") {
      // The bench is the one panel you act on rather than just read, so each
      // row carries the assign control straight to the work that needs cover.
      var openings = needsResourcingList().length;
      detailEl.innerHTML = table(
        openings
          ? "People with no client work today. " + openings +
            (openings === 1 ? " project needs" : " projects need") + " resourcing."
          : "People with no client work today. Nothing currently needs resourcing.",
        ["Person", "Level", "Last client", "Last project", "On the bench since", "On the bench until", ""],
        data.bench.map(function (item) {
          return "<tr><td class=\"cell-strong\">" + esc(item.person.name) + "</td>" +
            "<td>" + esc(item.person.level) + "</td>" +
            "<td>" + (item.assignment ? esc(clientName(item.assignment.projectId)) : "—") + "</td>" +
            "<td>" + (item.assignment ? esc(projectName(item.assignment.projectId)) : "—") + "</td>" +
            "<td>" + (item.date ? fmtDate(item.date) : "<span class=\"muted-note\">Never booked</span>") + "</td>" +
            "<td>" + (item.until
              ? fmtDate(item.until) + " <span class=\"muted-note\">" + relativeDays(item.until) + "</span>"
              : "<span class=\"muted-note\">Nothing booked</span>") + "</td>" +
            // Assigning always starts from the work, so this opens the list of
            // what needs cover rather than a second, different assign form.
            "<td class=\"cell-action\">" + (openings
              ? "<button type=\"button\" class=\"btn btn-small\" data-show-openings=\"" +
                esc(item.person.id) + "\">Find work</button>"
              : "<span class=\"muted-note\">Nothing needs cover</span>") + "</td></tr>";
        }),
        "Nobody is on the bench"
      );
    } else if (openPanel === "needs-resourcing") {
      detailEl.innerHTML = table(
        "Work, live or pipeline, with nobody on it. Dated work shows where cover runs out; work with no dates yet is here because nobody is assigned to it.",
        ["Project", "Client", "Stage", "Value", "Needs cover from", ""],
        data.needsResourcing.map(function (item) {
          var p = item.project;
          var when = (item.gap ? fmtDate(item.gap) : "<span class=\"muted-note\">No dates set</span>") +
            " <span class=\"muted-note\">" + item.reason + "</span>";
          return "<tr><td class=\"cell-strong\">" + esc(p.name) + "</td>" +
            "<td>" + esc(p.client) + "</td>" +
            "<td>" + esc(stageLabel(p)) +
            (p.phase === "won" ? "" : " <span class=\"muted-note\">" + (p.likelihood || 0) + "%</span>") + "</td>" +
            "<td>" + fmtGBPFull(p.value || 0) + "</td>" +
            "<td>" + when + "</td>" +
            "<td class=\"cell-action\"><button type=\"button\" class=\"btn btn-small\" data-assign-project=\"" + esc(p.id) + "\">Assign</button></td></tr>";
        }),
        "Every scheduled project is covered"
      );
    } else {
      detailEl.innerHTML = "";
    }
  }

  function renderTeamAndSummary() {
    refreshIndexes();
    var activeAssignments = ASSIGNMENTS.filter(firm).filter(isActive);
    var onClientWork = Array.from(new Set(activeAssignments.map(function (a) { return a.personId; })));

    // A 30-day look-ahead: long enough to act on, short enough to be urgent.
    var horizon = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() + 30));
    var data = {
      comingFree: comingFreeList(onClientWork, horizon),
      newJoiners: joinersList(horizon),
      bench: benchList(onClientWork),
      needsResourcing: needsResourcingList(),
    };

    var totalPeople = getPeople().length;
    var tiles = [
      { label: "On client work", value: onClientWork.length,
        note: "of " + totalPeople + " total" },
      { label: "Coming free next 30 days", value: data.comingFree.length, panel: "coming-free" },
      { label: "New joiners next 30 days", value: data.newJoiners.length, panel: "new-joiners" },
      { label: "Bench", value: data.bench.length, panel: "bench" },
      { label: "Projects needing resourcing", value: data.needsResourcing.length, panel: "needs-resourcing" },
    ];
    // Every tile renders the same three slots — label, figure, footer — so the
    // clickable ones line up with the static one.
    summaryEl.innerHTML = tiles.map(function (t) {
      var open = t.panel && t.panel === openPanel;
      var action = t.panel
        ? "<span class=\"kpi-action\">" + (open ? "Hide detail" : "See who") +
          "<span class=\"kpi-action-caret\">" + (open ? "▴" : "▾") + "</span></span>"
        : (t.note ? "<span class=\"muted-note\">" + t.note + "</span>" : "");
      var inner = "<div class=\"kpi-label\">" + t.label + "</div>" +
        "<div class=\"kpi-value\">" + t.value + "</div>" +
        "<div class=\"kpi-foot\">" + action + "</div>";
      if (!t.panel) return "<div class=\"card kpi-card\">" + inner + "</div>";
      return "<button type=\"button\" class=\"kpi-tile kpi-card" + (open ? " active" : "") +
        "\" data-panel=\"" + t.panel + "\" aria-expanded=\"" + (open ? "true" : "false") + "\">" +
        inner + "</button>";
    }).join("");

    renderDetail(data);
    renderTimeline();
  }

  // One panel at a time: clicking another tile swaps to it, clicking the open
  // tile again closes it.
  summaryEl.addEventListener("click", function (e) {
    var tile = e.target.closest("[data-panel]");
    if (!tile) return;
    var panel = tile.getAttribute("data-panel");
    openPanel = openPanel === panel ? null : panel;
    pendingPerson = null;        // a new tile is a new train of thought
    renderTeamAndSummary();
  });

  // ---- Assigning people to work that needs cover ------------------------------
  // One form, two ways in. From a person on the bench the person is fixed and you
  // pick the project; from a project that needs resourcing the project is fixed and
  // you pick from whoever is free. Either way nobody is booked on two projects at once.
  var assignOverlay = document.getElementById("assign-overlay");
  var assignForm = document.getElementById("assign-form");
  var assignPerson = document.getElementById("assign-person");
  var assignSelect = document.getElementById("assign-project");   // hidden field: the chosen id
  var assignFixed = document.getElementById("assign-project-fixed");
  var assignStart = document.getElementById("assign-start");
  var assignEnd = document.getElementById("assign-end");
  var assignNote = document.getElementById("assign-person-note");
  var assignError = document.getElementById("assign-error");
  var assignInfo = document.getElementById("assign-info");
  var assignLevel = document.getElementById("assign-level");

  function isoDate(d) {
    var pad = function (n) { return (n < 10 ? "0" : "") + n; };
    return d.getUTCFullYear() + "-" + pad(d.getUTCMonth() + 1) + "-" + pad(d.getUTCDate());
  }

  function showAssignError(message) {
    if (!assignError) return;
    assignError.textContent = message;
    assignError.hidden = !message;
  }

  // The assignment, if any, that would put this person on two projects at once
  // during [start, end]. An empty end means ongoing.
  // `except` is the booking being edited, which must not clash with itself.
  function clashFor(personId, start, end, except) {
    var hit = ASSIGNMENTS.filter(firm).filter(function (a) {
      return a !== except &&
        a.personId === personId && a.start <= (end || "9999-12-31") && (!a.end || a.end >= start);
    })[0];
    return hit || null;
  }
  function clashText(a) {
    return "on " + projectName(a.projectId) + (a.end ? " until " + fmtDateCompact(a.end) : "");
  }

  // Defaulting to the date cover actually runs out saves the common case:
  // the gap is the reason the project is in the list at all.
  function fillAssignDates() {
    var opening = needsResourcingList().filter(function (o) {
      return o.project.id === assignSelect.value;
    })[0];
    if (!opening) return;
    // Work with no dates of its own starts from today: the booking is what
    // puts dates against it.
    assignStart.value = isoDate(opening.gap || today);
    assignEnd.value = opening.project.endDate || "";
  }

  // What else this person is booked on over these dates, as a plain statement.
  // It is never a reason to hide them or refuse the booking: moving people
  // between jobs is the whole point of the tab, and you can only do that if
  // everyone is pickable.
  function bookedNote(personId, start, end) {
    var clash = clashFor(personId, start, end);
    return clash ? "already " + clashText(clash) : "";
  }

  // Everyone, at the chosen level. People with nothing clashing come first, so
  // the easy pick is the default, but anyone can be chosen.
  function refreshPeople() {
    var keep = assignPerson.value;
    var rows = getPeople().filter(function (p) {
      return !assignLevel.value || p.level === assignLevel.value;
    }).map(function (p) {
      return { person: p, note: bookedNote(p.id, assignStart.value, assignEnd.value) };
    }).sort(function (a, b) {
      return (a.note ? 1 : 0) - (b.note ? 1 : 0) || a.person.name.localeCompare(b.person.name);
    });
    assignPerson.innerHTML = rows.length
      ? rows.map(function (r) {
          return "<option value=\"" + esc(r.person.id) + "\">" + esc(r.person.name) +
            " (" + esc(r.person.level) + ")" + (r.note ? " — " + esc(r.note) : "") + "</option>";
        }).join("")
      : "<option value=\"\" disabled>Nobody at " + esc(assignLevel.value) + " level</option>";
    assignPerson.value = rows.some(function (r) { return r.person.id === keep; }) ? keep : (rows[0] ? rows[0].person.id : "");
    showPersonNote();
  }

  // Says what the booking would sit on top of, if anything. A statement, not a stop.
  function showPersonNote() {
    var personId = assignPerson.value;
    if (!personId) { assignInfo.textContent = ""; return; }
    var note = bookedNote(personId, assignStart.value, assignEnd.value);
    assignInfo.textContent = note
      ? peopleById[personId].name + " is " + note + ". Booking this as well will double-book them."
      : "";
    showAssignError("");
  }

  // Assigning always starts from the work: you pick a row in the list of what
  // needs cover, and the form asks only who, and for how long. The project is
  // settled before the form opens, so there is nothing to choose here.
  function openAssign(projectId) {
    var opening = needsResourcingList().filter(function (o) {
      return o.project.id === projectId;
    })[0];
    if (!assignOverlay || !opening) return;
    var p = opening.project;

    assignSelect.value = p.id;
    assignFixed.textContent = p.name + " — " + p.client + " · " + stageLabel(p) +
      (p.phase === "won" ? "" : " " + (p.likelihood || 0) + "%");
    // Any level: a level filter here would hide the person you came in for.
    assignLevel.value = "";
    assignLevel.innerHTML = "<option value=\"\">Any level</option>" + LEVEL_ORDER.map(function (l) {
      return "<option value=\"" + esc(l) + "\">" + esc(l) + "</option>";
    }).join("");

    fillAssignDates();
    refreshPeople();
    // Arriving from someone on the bench, the form opens on them.
    var person = pendingPerson ? peopleById[pendingPerson] : null;
    if (person && assignPerson.querySelector("option[value=\"" + pendingPerson + "\"]")) {
      assignPerson.value = pendingPerson;
    }
    assignNote.textContent = "Choose who goes onto " + p.name + ".";
    showPersonNote();
    showAssignError("");
    assignOverlay.hidden = false;
    assignPerson.focus();
  }

  function closeAssign() {
    if (!assignOverlay) return;
    assignOverlay.hidden = true;
    showAssignError("");
  }

  // Changing anything re-reads the form and restates what the person is on.
  function refreshAssignForm() { refreshPeople(); showPersonNote(); }
  if (assignPerson) assignPerson.addEventListener("change", showPersonNote);
  if (assignLevel) assignLevel.addEventListener("change", refreshAssignForm);
  if (assignStart) assignStart.addEventListener("change", refreshAssignForm);
  if (assignEnd) assignEnd.addEventListener("change", refreshAssignForm);

  var cancelAssign = document.getElementById("cancel-assign");
  if (cancelAssign) cancelAssign.addEventListener("click", closeAssign);
  if (assignOverlay) assignOverlay.addEventListener("click", function (e) {
    if (e.target === assignOverlay) closeAssign();
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && assignOverlay && !assignOverlay.hidden) closeAssign();
  });

  // Clicks land on the detail panel, which is re-rendered wholesale, so the
  // listener sits on the container rather than on each button.
  if (detailEl) detailEl.addEventListener("click", function (e) {
    var fromBench = e.target.closest("[data-show-openings]");
    if (fromBench) {
      // Remember who you set out to find work for, so the assign form opens
      // on them rather than making you pick them out of the list again.
      pendingPerson = fromBench.getAttribute("data-show-openings") || null;
      openPanel = "needs-resourcing";
      renderTeamAndSummary();
      return;
    }
    var project = e.target.closest("[data-assign-project]");
    if (project) openAssign(project.getAttribute("data-assign-project"));
  });

  if (assignForm) assignForm.addEventListener("submit", function (e) {
    e.preventDefault();
    var personId = assignPerson.value;
    var projectId = assignSelect.value;
    if (!personId || !projectId || !assignStart.value) return;

    // The only thing refused is a booking that makes no sense on its own terms.
    // Everything else — double-booking, dates outside the project's own run —
    // is the user's call: they can see what they are doing, and the timeline
    // shows the result.
    if (assignEnd.value && assignEnd.value < assignStart.value) {
      return showAssignError("The end date falls before the start date.");
    }

    addAssignment({
      personId: personId,
      projectId: projectId,
      start: assignStart.value,
      end: assignEnd.value || null,
    });
    pendingPerson = null;        // they are on something now
    closeAssign();
    renderTeamAndSummary();
  });

  // ---- Editing a booking from the timeline ------------------------------------
  // Undoing or changing an allocation used to mean remembering the project name and
  // going to find it on the Projects tab. Clicking the bar you are already looking at
  // opens that booking: move it, hand it to someone else, or take it off.
  var bookingOverlay = document.getElementById("booking-overlay");
  var bookingForm = document.getElementById("booking-form");
  var bookingNote = document.getElementById("booking-note");
  var bookingPerson = document.getElementById("booking-person");
  var bookingProject = document.getElementById("booking-project");
  var bookingStart = document.getElementById("booking-start");
  var bookingEnd = document.getElementById("booking-end");
  var bookingError = document.getElementById("booking-error");
  var editingBooking = null;      // the assignment object being edited

  function showBookingError(message) {
    if (!bookingError) return;
    bookingError.textContent = message;
    bookingError.hidden = !message;
  }

  function openBooking(index) {
    var a = ASSIGNMENTS[index];
    if (!a || !bookingOverlay) return;
    editingBooking = a;
    // Both person and project are the bar you clicked, and stay fixed. This window
    // is one person's booking on one project: the dates are the ones they work
    // on it, not the project's own run, and nothing here touches anyone else.
    var who = peopleById[a.personId];
    bookingPerson.textContent = who ? who.name + " (" + who.level + ")" : a.personId;
    var p = projectsById[a.projectId];
    bookingProject.textContent = projectName(a.projectId) + " — " + clientName(a.projectId) +
      (p && p.phase !== "won" ? " (opportunity)" : "");
    bookingStart.value = a.start || "";
    bookingEnd.value = a.end || "";
    var runs = p && (p.startDate || p.endDate)
      ? " The project itself runs " + fmtDate(p.startDate) + " – " + fmtDate(p.endDate) +
        " and is not changed here."
      : "";
    bookingNote.textContent = "The dates " + (who ? who.name : "this person") + " is booked on this project." +
      runs + (firm(a) ? "" : " The project is not yet won, so this booking is provisional.");
    // Named for what it actually does to this booking, rather than the generic
    // "remove booking": you are taking someone off a project, or off a pitch.
    if (removeBooking) removeBooking.textContent = firm(a) ? "Remove from project" : "Remove from opportunity";
    showBookingError("");
    bookingOverlay.hidden = false;
    bookingStart.focus();
  }

  function closeBooking() {
    if (!bookingOverlay) return;
    bookingOverlay.hidden = true;
    editingBooking = null;
    showBookingError("");
  }

  var timelineEl = document.getElementById("team-timeline");
  if (timelineEl) timelineEl.addEventListener("click", function (e) {
    var bar = e.target.closest("[data-booking]");
    if (bar) openBooking(Number(bar.dataset.booking));
  });

  if (bookingForm) bookingForm.addEventListener("submit", function (e) {
    e.preventDefault();
    if (!editingBooking) return;
    var personId = editingBooking.personId;       // fixed: the bar you clicked
    var start = bookingStart.value;
    var end = bookingEnd.value;
    if (!personId || !start) return;

    // Same rule as the assign form: only incoherent dates are refused. Moving
    // a booking is how you take someone off one thing and put them on another,
    // so it cannot be the thing that is blocked.
    if (end && end < start) return showBookingError("The end date falls before the start date.");

    editingBooking.start = start;
    editingBooking.end = end || null;
    saveAssignments();
    closeBooking();
    refreshIndexes();
    renderTeamAndSummary();
  });

  // Taking someone off work is the one irreversible thing in this window, so it
  // asks first — and says which kind of work it is, because coming off a live
  // project leaves a hole to fill, while dropping a provisional booking does not.
  var removeBooking = document.getElementById("remove-booking");
  var removeOverlay = document.getElementById("remove-overlay");
  var removeTitle = document.getElementById("remove-title");
  var removeNote = document.getElementById("remove-note");

  function closeRemove() {
    if (removeOverlay) removeOverlay.hidden = true;
  }

  if (removeBooking) removeBooking.addEventListener("click", function () {
    if (!editingBooking || !removeOverlay) return;
    var a = editingBooking;
    var who = peopleById[a.personId] ? peopleById[a.personId].name : a.personId;
    var live = firm(a);
    removeTitle.textContent = live ? "Remove from project" : "Remove from opportunity";
    // Whether this actually leaves the project uncovered, rather than assuming it
    // does. Taking one of three people off a project is often the plan — work
    // tapering towards the end — and only a day with nobody on it is a gap.
    var project = projectsById[a.projectId];
    var gap = project ? firstUncoveredDate(project, today, a) : null;
    var consequence = gap
      ? " That leaves nobody on it from " + fmtDate(gap) + ", so it will show as needing resourcing."
      : project && project.startDate && project.endDate
        ? " The rest of the team still covers the run, so the project stays resourced."
        : "";
    removeNote.textContent = live
      ? "Take " + who + " off " + projectName(a.projectId) + " for " + clientName(a.projectId) + "?" + consequence
      : "Take " + who + " off the " + projectName(a.projectId) + " opportunity for " + clientName(a.projectId) +
        "? Nothing is signed yet, so this only undoes the provisional booking — " + who +
        " goes back to being free for those dates.";
    removeOverlay.hidden = false;
    document.getElementById("cancel-remove").focus();
  });

  var confirmRemove = document.getElementById("confirm-remove");
  if (confirmRemove) confirmRemove.addEventListener("click", function () {
    if (!editingBooking) return;
    setAssignments(ASSIGNMENTS.filter(function (a) { return a !== editingBooking; }));
    closeRemove();
    closeBooking();
    renderTeamAndSummary();
  });

  var cancelRemove = document.getElementById("cancel-remove");
  if (cancelRemove) cancelRemove.addEventListener("click", closeRemove);
  if (removeOverlay) removeOverlay.addEventListener("click", function (e) {
    if (e.target === removeOverlay) closeRemove();
  });
  // The confirmation sits on top of the booking window, so Escape closes it
  // first and leaves the booking open rather than throwing away both.
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && removeOverlay && !removeOverlay.hidden) {
      e.stopPropagation();
      closeRemove();
    }
  }, true);

  var cancelBooking = document.getElementById("cancel-booking");
  if (cancelBooking) cancelBooking.addEventListener("click", closeBooking);
  if (bookingOverlay) bookingOverlay.addEventListener("click", function (e) {
    if (e.target === bookingOverlay) closeBooking();
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && bookingOverlay && !bookingOverlay.hidden) closeBooking();
  });

  // The first date in [from, to] where someone has no assignment covering them,
  // or null if they are booked solid for the whole period. Concurrent work and
  // back-to-back roll-ons both count as booked, so this is genuine bench time.
  function firstFreeDate(personId, from, to) {
    var booked = mergeRanges(
      ASSIGNMENTS.filter(firm)
        .filter(function (a) { return a.personId === personId; })
        .map(function (a) {
          var s = new Date(a.start);
          // `end` is the last day they're on it, not a boundary, so someone
          // starting the very next assignment the next day has no real gap.
          var e = a.end ? new Date(new Date(a.end).getTime() + 86400000) : to;
          return [Math.max(s, from), Math.min(e, to)];
        })
        .filter(function (r) { return r[1] > r[0]; })
    );

    var cursor = from.getTime();
    for (var i = 0; i < booked.length; i++) {
      if (booked[i][0] > cursor) break;
      cursor = Math.max(cursor, booked[i][1]);
    }
    return cursor < to.getTime() ? new Date(cursor) : null;
  }

  // Same £k/£m convention the revenue tab uses, so figures read alike.
  function fmtGBPFull(n) {
    if (n >= 1000000) return "£" + (n / 1000000).toFixed(2) + "m";
    return "£" + Math.round(n / 1000).toLocaleString("en-GB") + "k";
  }

  function fmtDateCompact(d) {
    return new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  }

  function renderTimeline() {
    var timelineEl = document.getElementById("team-timeline");
    if (!timelineEl) return;

    var searchEl = document.getElementById("team-search");
    var levelEl = document.getElementById("team-level-filter");
    var statusEl = document.getElementById("team-status-filter");
    var query = (searchEl && searchEl.value || "").trim().toLowerCase();
    var levelFilter = levelEl ? levelEl.value : "";
    var statusFilter = statusEl ? statusEl.value : "";

    var start = windowStart();
    var end = windowEnd();
    var span = end - start;
    var people = getPeople();

    var months = [];
    for (var m = 0; m < TIMELINE_MONTHS; m++) {
      var d = new Date(today.getFullYear(), today.getMonth() + m, 1);
      months.push({
        label: d.toLocaleDateString("en-GB", { month: "short" }),
        year: String(d.getFullYear()).slice(2),
        isCurrent: m === 0
      });
    }

    // Keep the level filter options in sync with the data.
    if (levelEl && levelEl.options.length <= 1) {
      var levels = [];
      people.forEach(function (p) { if (levels.indexOf(p.level) === -1) levels.push(p.level); });
      levelEl.innerHTML = "<option value=\"\">All levels</option>" +
        levels.map(function (l) { return "<option value=\"" + l + "\">" + l + "</option>"; }).join("");
      levelEl.value = levelFilter;
    }

    // Per-person view model: one bar lane per assignment, plus bench status.
    // Same 30-day horizon as the tiles above, so "free from" means one thing
    // on this page.
    var horizon = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() + 30));
    var rows = people.map(function (person) {
      var mine = ASSIGNMENTS.filter(function (a) {
        if (a.personId !== person.id) return false;
        var aStart = new Date(a.start);
        var aEnd = a.end ? new Date(a.end) : end;
        return aStart < end && aEnd > start;
      });

      // One lane per assignment, in date order. Packing sequential work into a
      // shared lane would save rows but leave the client and project columns
      // with nothing to line up against.
      var placed = mine.slice()
        .sort(function (a, b) { return new Date(a.start) - new Date(b.start); })
        .map(function (a, i) {
          return {
            a: a,
            lane: i,
            aStart: new Date(a.start),
            aEnd: a.end ? new Date(a.end) : end
          };
        });

      var current = mine.filter(firm).find(isActive);
      var freeFrom = firstFreeDate(person.id, today, horizon);

      return {
        person: person,
        placed: placed,
        lanes: Math.max(1, placed.length),
        isAvailable: !current,
        freeFrom: freeFrom
      };
    });

    var filtered = rows.filter(function (r) {
      if (levelFilter && r.person.level !== levelFilter) return false;
      if (statusFilter === "available" && !r.isAvailable) return false;
      if (statusFilter === "booked" && r.isAvailable) return false;
      if (statusFilter === "bench-soon" && !r.freeFrom) return false;
      if (!query) return true;
      if (r.person.name.toLowerCase().indexOf(query) !== -1) return true;
      if (r.person.level.toLowerCase().indexOf(query) !== -1) return true;
      return r.placed.some(function (i) {
        return projectName(i.a.projectId).toLowerCase().indexOf(query) !== -1 ||
          clientName(i.a.projectId).toLowerCase().indexOf(query) !== -1;
      });
    });

    var countEl = document.getElementById("team-count");
    if (countEl) {
      countEl.textContent = filtered.length === people.length
        ? people.length + " people"
        : filtered.length + " of " + people.length;
    }

    var monthCells = months.map(function (mo) {
      return "<span class=\"tl-col" + (mo.isCurrent ? " is-current" : "") +
        "\" style=\"width:" + (100 / TIMELINE_MONTHS) + "%\"></span>";
    }).join("");

    var header = "<div class=\"tl-head\">" +
      "<div class=\"tl-name-col\">Name</div>" +
      "<div class=\"tl-client-col\">Client</div>" +
      "<div class=\"tl-project-col\">Project</div>" +
      "<div class=\"tl-track\">" +
      months.map(function (mo) {
        return "<span class=\"tl-month" + (mo.isCurrent ? " is-current" : "") +
          "\" style=\"width:" + (100 / TIMELINE_MONTHS) + "%\">" +
          mo.label + " <span class=\"tl-month-year\">" + mo.year + "</span></span>";
      }).join("") +
      "</div></div>";

    if (!filtered.length) {
      timelineEl.innerHTML = header + "<p class=\"empty-state\">No people match these filters</p>";
      return;
    }

    filtered.sort(function (a, b) { return a.person.name.localeCompare(b.person.name); });

    var LANE_H = 36;

    var body = filtered.map(function (r) {
      var trackHeight = r.lanes * LANE_H;

      var bars = r.placed.map(function (item) {
        var left = Math.max(0, (item.aStart - start) / span * 100);
        var right = Math.min(100, (item.aEnd - start) / span * 100);
        var width = Math.max(right - left, 1.5);
        var name = esc(projectName(item.a.projectId));
        var dates = item.a.end
          ? fmtDate(item.a.start) + " to " + fmtDate(item.a.end)
          : "from " + fmtDate(item.a.start) + ", open ended";
        var pending = !firm(item.a);
        // Each bar is the booking itself, so it is also the way to change it:
        // the thing you are looking at when you spot the problem is the control.
        return "<button type=\"button\" class=\"tl-bar st-" + (projectsById[item.a.projectId] ? projectsById[item.a.projectId].phase : "won") + "\" " +
          "style=\"left:" + left + "%;width:" + width + "%;top:" + (item.lane * LANE_H + 6) + "px\" " +
          "data-booking=\"" + ASSIGNMENTS.indexOf(item.a) + "\" " +
          "title=\"" + name + " · " + dates + (pending ? " · not yet confirmed" : "") + " · click to edit\">" +
          "<span class=\"tl-bar-label\">" + name + "</span></button>";
      }).join("");

      // One line per lane so each client/project pair sits level with its bar.
      // Someone with nothing booked still gets a single line, to keep the row height.
      function lines(valueFor) {
        if (!r.placed.length) return "<span class=\"tl-line muted\">—</span>";
        return r.placed.map(function (item) {
          return "<span class=\"tl-line\">" + esc(valueFor(item)) + "</span>";
        }).join("");
      }

      return "<div class=\"tl-row" + (r.isAvailable ? " is-available" : "") + "\">" +
        "<div class=\"tl-name-col\">" +
        "<span class=\"tl-person\">" + esc(r.person.name) + "</span>" +
        (r.isAvailable
          ? "<span class=\"tl-flag\">Available</span>"
          : r.freeFrom
            ? "<span class=\"tl-flag soon\">Free " + fmtDateCompact(r.freeFrom) + "</span>"
            : "") +
        "</div>" +
        "<div class=\"tl-client-col\">" + lines(function (item) { return clientName(item.a.projectId); }) + "</div>" +
        "<div class=\"tl-project-col\">" + lines(function (item) { return projectName(item.a.projectId); }) + "</div>" +
        "<div class=\"tl-track\" style=\"height:" + trackHeight + "px\">" +
        monthCells + bars +
        "</div></div>";
    }).join("");

    timelineEl.innerHTML = header + body;
  }

  ["team-search", "team-level-filter", "team-status-filter"].forEach(function (id) {
    var el = document.getElementById(id);
    if (el) el.addEventListener("input", renderTimeline);
  });

  renderTeamAndSummary();

  // Arriving from an opportunity card ("Needs resourcing") lands on the list with
  // that project's assign form already open.
  var wanted = typeof URLSearchParams !== "undefined" ? new URLSearchParams(location.search).get("assign") : null;
  if (wanted && needsResourcingList().some(function (o) { return o.project.id === wanted; })) {
    openPanel = "needs-resourcing";
    renderTeamAndSummary();
    openAssign(wanted);
  }


  // Leavers. Joiners live behind the "New joiners next 30 days" tile.
  var leaversBody = document.getElementById("leavers-body");
  if (leaversBody) {
    var leavers = JOINERS_LEAVERS
      .filter(function (j) { return j.type === "leaver"; })
      .sort(function (a, b) { return new Date(a.date) - new Date(b.date); });

    leaversBody.innerHTML = leavers.length
      ? leavers.map(function (j) {
          var backfillTag = j.backfillRequired == null ? "—" :
            j.backfillRequired
              ? "<span class=\"tag clay\">Required</span>"
              : "<span class=\"tag moss\">Not required</span>";
          return "<tr><td class=\"cell-strong\">" + esc(j.name) + "</td>" +
            "<td>" + esc(j.level) + "</td>" +
            "<td>" + fmtDate(j.date) + "</td>" +
            "<td>" + (j.project ? esc(j.project) : "—") + "</td>" +
            "<td>" + backfillTag + "</td></tr>";
        }).join("")
      : "<tr><td colspan=\"5\" class=\"empty-state\">None scheduled</td></tr>";
  }

})();
