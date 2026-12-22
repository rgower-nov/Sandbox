// Pricing calculator. A what-if tool: the lines you type here are never saved.
// Only the rate card (list rate and cost by grade, per financial year) is stored,
// and in the real product only admins can change it. For the prototype an
// "Admin mode" switch stands in for that role.
(function () {
  var root = document.getElementById("pc-root");
  var actionsEl = document.getElementById("pc-actions");
  if (!root) return;

  var KEY = "novatus-finance-ratecard-v1";
  // Financial year runs April to March and is named for the year it ends in.
  var GRADES = ["Executive Director", "Director", "Senior Manager", "Manager", "Senior Consultant", "Consultant", "Analyst"];
  var DEFAULT_CARD = {
    FY2028: {
      cost: { "Executive Director": 2629, "Director": 1450, "Senior Manager": 937, "Manager": 732, "Senior Consultant": 618, "Consultant": 487, "Analyst": 439 },
      rate: { "Director": 2900, "Senior Manager": 2200, "Manager": 1750, "Senior Consultant": 1500, "Consultant": 1200, "Analyst": 800 }
    }
  };

  var card = loadCard();
  var fy = latestFY();
  var admin = false, cardOpen = false;
  // The working lines survive moving between dashboard pages in this tab
  // (sessionStorage) and go when the tab is closed. Nothing reaches the database.
  var SKEY = "novatus-finance-pricing-session-v1";
  function blankLine() { var r = listRate("Manager"); return { grade: "Manager", days: 5, weeks: 49, rate: r === null ? "" : r, psl: "" }; }
  var lines = null;
  try {
    var s = JSON.parse(sessionStorage.getItem(SKEY));
    if (s && s.lines) { lines = s.lines; if (s.fy && card[s.fy]) fy = s.fy; }
  } catch (e) { /* nothing kept */ }
  if (!lines) lines = [blankLine()];
  function keepSession() { try { sessionStorage.setItem(SKEY, JSON.stringify({ lines: lines, fy: fy })); } catch (e) { /* storage unavailable */ } }

  function loadCard() {
    try {
      var saved = JSON.parse(localStorage.getItem(KEY));
      if (saved && typeof saved === "object" && Object.keys(saved).length) return saved;
    } catch (e) { /* nothing saved */ }
    return JSON.parse(JSON.stringify(DEFAULT_CARD));
  }
  function saveCard() { try { localStorage.setItem(KEY, JSON.stringify(card)); } catch (e) { /* storage unavailable */ } }
  function years() { return Object.keys(card).sort(); }
  function latestFY() { var y = years(); return y[y.length - 1]; }
  function fyRange(label) {
    var end = parseInt(String(label).replace("FY", ""), 10);
    return isNaN(end) ? "" : "Apr " + (end - 1) + " to Mar " + end;
  }
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  function money(n) { return "\u00A3" + Math.round(n).toLocaleString("en-GB"); }
  function pct(n) { return (Math.round(n * 100)) + "%"; }
  function num(v) { var n = parseFloat(v); return isNaN(n) ? 0 : n; }
  function listRate(g) { var v = card[fy].rate[g]; return typeof v === "number" ? v : null; }
  function dayCost(g) { var v = card[fy].cost[g]; return typeof v === "number" ? v : 0; }

  // ---- maths (one place) ----------------------------------------------------
  function calcLine(l) {
    var list = listRate(l.grade), d = num(l.days), w = num(l.weeks), days = d * w;
    var rate = num(l.rate), psl = l.psl === "" ? null : num(l.psl);
    var cost = dayCost(l.grade) * days, rev = rate * days;
    return {
      list: list, days: days,
      revList: list === null ? null : list * days,
      cost: cost, rev: rev,
      margin: rev > 0 ? (rev - cost) / rev : null,
      vsList: list ? (list - rate) / list : null,
      revPsl: psl === null ? null : psl * days,
      week: rate * d
    };
  }
  function calcTotal() {
    var t = { revList: 0, cost: 0, rev: 0, revPsl: 0, week: 0, hasPsl: false, missingList: false };
    lines.forEach(function (l) {
      var c = calcLine(l);
      if (c.revList === null) t.missingList = true; else t.revList += c.revList;
      t.cost += c.cost; t.rev += c.rev; t.week += c.week;
      if (c.revPsl !== null) { t.revPsl += c.revPsl; t.hasPsl = true; }
    });
    t.margin = t.rev > 0 ? (t.rev - t.cost) / t.rev : null;
    return t;
  }

  // ---- layout ---------------------------------------------------------------
  function gradeOptions(sel) {
    return GRADES.map(function (g) { return '<option' + (g === sel ? " selected" : "") + ">" + esc(g) + "</option>"; }).join("");
  }
  function lineRow(l, i) {
    return '<tr data-i="' + i + '">' +
      '<td><select class="pc-in" data-f="grade">' + gradeOptions(l.grade) + "</select></td>" +
      '<td class="num" data-c="list"></td>' +
      '<td><input class="pc-in pc-n" data-f="days" type="number" min="0" max="7" step="0.5" value="' + esc(l.days) + '"></td>' +
      '<td><input class="pc-in pc-n" data-f="weeks" type="number" min="0" max="104" step="1" value="' + esc(l.weeks) + '"></td>' +
      '<td class="num" data-c="revList"></td>' +
      '<td class="num" data-c="cost"></td>' +
      '<td><input class="pc-in pc-m" data-f="psl" type="number" min="0" step="10" placeholder="optional" value="' + esc(l.psl) + '"></td>' +
      '<td><input class="pc-in pc-m pc-hl" data-f="rate" type="number" min="0" step="10" value="' + esc(l.rate) + '"></td>' +
      '<td class="num" data-c="revPsl"></td>' +
      '<td class="num pc-strong" data-c="rev"></td>' +
      '<td class="num" data-c="vsList"></td>' +
      '<td class="num pc-strong" data-c="margin"></td>' +
      '<td><button class="link-btn" data-act="remove" title="Remove line" aria-label="Remove line">\u2715</button></td>' +
      "</tr>";
  }
  function rateCardHtml() {
    var rows = GRADES.map(function (g) {
      var r = card[fy].rate[g], c = card[fy].cost[g];
      var m = (typeof r === "number" && typeof c === "number") ? pct((r - c) / r) : "\u2013";
      if (admin) {
        return "<tr><td>" + esc(g) + '</td><td><input class="pc-in pc-m" data-card="rate" data-g="' + esc(g) + '" type="number" min="0" step="10" value="' + (typeof r === "number" ? r : "") + '" placeholder="none"></td>' +
          '<td><input class="pc-in pc-m" data-card="cost" data-g="' + esc(g) + '" type="number" min="0" step="1" value="' + (typeof c === "number" ? c : "") + '"></td><td class="num">' + m + "</td></tr>";
      }
      return "<tr><td>" + esc(g) + '</td><td class="num">' + (typeof r === "number" ? money(r) : "\u2013") + '</td><td class="num">' + (typeof c === "number" ? money(c) : "\u2013") + '</td><td class="num">' + m + "</td></tr>";
    }).join("");
    return '<details class="card pc-details" id="pc-card"' + (cardOpen || admin ? " open" : "") + '>' +
      '<summary><span class="card-title pc-sum-title">Rate card \u00B7 ' + esc(fy) + '</span><span class="pc-hint"> List rate and cost by grade. Click to show or hide.</span></summary>' +
      '<p class="card-subtitle">' + esc(fyRange(fy)) + ". List rate is our target day rate; cost is the average daily cost. " +
      (admin ? "You can edit these because Admin mode is on." : "Only admins can change these.") + "</p>" +
      '<div class="table-scroll"><table class="data-table pc-table"><thead><tr><th>Grade</th><th class="num">List rate / day</th><th class="num">Cost / day</th><th class="num">Margin at list</th></tr></thead><tbody>' + rows + "</tbody></table></div>" +
      (admin ? '<div class="pc-foot"><button class="btn primary" data-act="save-card">Save rate card</button><button class="btn" data-act="new-fy">Add next financial year</button><span class="pc-msg" id="pc-msg"></span></div>' : "") +
      "</details>";
  }
  function render() {
    actionsEl.innerHTML =
      '<label class="pc-fy">Financial year <select class="pc-in" id="pc-fy">' + years().map(function (y) { return "<option" + (y === fy ? " selected" : "") + ">" + esc(y) + "</option>"; }).join("") + "</select></label>" +
      '<label class="pc-admin"><input type="checkbox" id="pc-admin"' + (admin ? " checked" : "") + "> Admin mode</label>";

    root.innerHTML =
      '<div class="pc-note">Your lines stay while you move around the dashboard in this tab and clear when you close it. Nothing is saved to the database. Admin mode stands in for the admin-only role.</div>' +
      '<div class="pc-tiles" id="pc-tiles"></div>' +
      '<div class="card"><h3 class="card-title">Team and rates</h3>' +
      '<p class="card-subtitle">One line per person. Days per week and number of weeks set the length of the engagement. Type a proposed rate to see revenue and margin.</p>' +
      '<div class="table-scroll"><table class="data-table pc-table"><thead><tr>' +
      "<th>Grade</th><th class=\"num\">List rate</th><th>Days / week</th><th># weeks</th><th class=\"num\">Revenue at list</th><th class=\"num\">Total cost</th>" +
      '<th>PSL rate</th><th>Proposed rate</th><th class="num">PSL revenue</th><th class="num">Proposed revenue</th><th class="num">vs list</th><th class="num">Margin</th><th></th></tr></thead>' +
      "<tbody id=\"pc-body\">" + (lines.length ? lines.map(lineRow).join("") : "<tr class=\"pc-empty\"><td colspan=\"13\">No lines yet. Use \u201C+ Add line\u201D to start pricing a team.</td></tr>") + '</tbody><tfoot id="pc-foot"></tfoot></table></div>' +
      '<div class="pc-foot"><button class="btn" data-act="add">+ Add line</button><button class="btn" data-act="clear">Clear all</button><span class="pc-hint">PSL = preferred supplier list: the rate agreed with a specific client, if there is one. Type it per line to compare.</span></div></div>' +
      rateCardHtml();
    recalc();
  }

  // ---- live update (no re-render, so typing keeps focus) ---------------------
  function setCell(tr, name, text) { var el = tr.querySelector('[data-c="' + name + '"]'); if (el) el.textContent = text; }
  function recalc() {
    keepSession();
    var rows = document.querySelectorAll("#pc-body tr");
    lines.forEach(function (l, i) {
      var c = calcLine(l), tr = rows[i]; if (!tr) return;
      setCell(tr, "list", c.list === null ? "No list rate" : money(c.list));
      setCell(tr, "revList", c.revList === null ? "\u2013" : money(c.revList));
      setCell(tr, "cost", money(c.cost));
      setCell(tr, "revPsl", c.revPsl === null ? "\u2013" : money(c.revPsl));
      setCell(tr, "rev", money(c.rev));
      setCell(tr, "vsList", c.vsList === null ? "\u2013" : pct(c.vsList));
      setCell(tr, "margin", c.margin === null ? "\u2013" : pct(c.margin));
      tr.classList.toggle("pc-nolist", c.list === null);
    });
    var t = calcTotal();
    document.getElementById("pc-foot").innerHTML = '<tr class="pc-total"><td>Total</td><td></td><td></td><td></td><td class="num">' + money(t.revList) + (t.missingList ? "*" : "") + '</td><td class="num">' + money(t.cost) + "</td><td></td><td></td>" +
      '<td class="num">' + (t.hasPsl ? money(t.revPsl) : "\u2013") + '</td><td class="num">' + money(t.rev) + '</td><td class="num">' + (t.revList > 0 ? pct((t.revList - t.rev) / t.revList) : "\u2013") + '</td><td class="num">' + (t.margin === null ? "\u2013" : pct(t.margin)) + "</td><td></td></tr>" +
      (t.missingList ? '<tr><td colspan="13" class="pc-hint">* Revenue at list leaves out lines whose grade has no list rate.</td></tr>' : "");
    var tiles = [
      ["Proposed revenue", money(t.rev)],
      ["Total cost", money(t.cost)],
      ["Margin", t.margin === null ? "\u2013" : pct(t.margin)],
      ["Weekly run rate", money(t.week)]
    ];
    document.getElementById("pc-tiles").innerHTML = tiles.map(function (x) {
      return '<div class="pc-tile"><div class="pc-tile-label">' + x[0] + '</div><div class="pc-tile-value">' + x[1] + "</div></div>";
    }).join("");
  }

  // ---- events ---------------------------------------------------------------
  root.addEventListener("input", function (e) {
    var t = e.target, tr = t.closest("tr");
    if (t.getAttribute("data-card")) return; // rate card edits are saved with the button
    if (!tr || tr.getAttribute("data-i") === null) return;
    var l = lines[+tr.getAttribute("data-i")], f = t.getAttribute("data-f");
    if (!l || !f) return;
    l[f] = t.value;
    recalc();
  });
  root.addEventListener("change", function (e) {
    var t = e.target;
    if (t.getAttribute("data-f") === "grade") {
      var tr = t.closest("tr"), l = lines[+tr.getAttribute("data-i")];
      var oldList = listRate(l.grade);
      // A rate left at the old list rate (or blank) follows the new grade's list rate.
      var follows = l.rate === "" || (oldList !== null && num(l.rate) === oldList);
      l.grade = t.value;
      if (follows) { var nl = listRate(l.grade); l.rate = nl === null ? "" : nl; tr.querySelector('[data-f="rate"]').value = l.rate; }
      recalc();
    }
  });
  root.addEventListener("toggle", function (e) { if (e.target.id === "pc-card") cardOpen = e.target.open; }, true);
  root.addEventListener("click", function (e) {
    var b = e.target.closest("[data-act]"); if (!b) return;
    var act = b.getAttribute("data-act");
    if (act === "clear") {
      lines = []; render();
    } else if (act === "add") {
      var last = lines[lines.length - 1];
      lines.push({ grade: "Consultant", days: last ? last.days : 5, weeks: last ? last.weeks : 49, rate: listRate("Consultant") === null ? "" : listRate("Consultant"), psl: "" });
      render();
    } else if (act === "remove") {
      lines.splice(+b.closest("tr").getAttribute("data-i"), 1); render();
    } else if (act === "save-card") {
      document.querySelectorAll("[data-card]").forEach(function (inp) {
        var g = inp.getAttribute("data-g"), k = inp.getAttribute("data-card");
        if (inp.value === "") delete card[fy][k][g]; else card[fy][k][g] = num(inp.value);
      });
      saveCard();
      var m = document.getElementById("pc-msg"); if (m) m.textContent = "Saved.";
      recalc();
    } else if (act === "new-fy") {
      var end = parseInt(fy.replace("FY", ""), 10) + 1, label = "FY" + end;
      if (!card[label]) { card[label] = JSON.parse(JSON.stringify(card[fy])); saveCard(); }
      fy = label; render();
    }
  });
  actionsEl.addEventListener("change", function (e) {
    if (e.target.id === "pc-fy") { fy = e.target.value; render(); }
    if (e.target.id === "pc-admin") { admin = e.target.checked; render(); }
  });

  render();
})();
