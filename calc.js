// Calculations for the dashboard: revenue, joiners and leavers, stage, warnings.
//
// Nothing here touches the page or knows where the data came from. It takes the
// rows exactly as the two workbooks hold them and turns them into the shapes the
// views already use. That keeps the source swappable: the built-in sample today,
// the real workbooks (or a database) later, with no change to anything downstream.
//
// Raw input (one object per workbook row):
//   people       { email, name, level, start, end }
//   projects     { account, name, status, probability, start, end, feeType, fixedFee }
//   assignments  { project, who, start, end, rate }
// Dates are "YYYY-MM-DD" or null. probability is a fraction (0.7 = 70%).
// `project` on an assignment is "Account | Project Name". `who` is a person's
// name, or a role ending in " (TBC)" when nobody is named yet.

// Seniority order, used wherever levels are listed.
const LEVEL_ORDER = [
  "Chief Consulting Officer",
  "Executive Director",
  "Senior Manager",
  "Senior Consultant",
  "Consultant",
  "Analyst",
];

// Opportunity stages, driven by likelihood of success. Only work likely to land
// is tracked, so the lowest stage also catches anything below its floor.
const OPPORTUNITY_STAGES = [
  { id: "proposal",   label: "Proposal",         tag: "sky",  accent: "#85A8E3", minLikelihood: 50,  range: "50%" },
  { id: "tentative",  label: "Tentative",        tag: "clay", accent: "#E2832E", minLikelihood: 70,  range: "70%" },
  { id: "verbal",     label: "Verbal agreement", tag: "moss", accent: "#ACB74A", minLikelihood: 90,  range: "90%" },
  { id: "won",        label: "Won",              tag: "moss", accent: "#6F7D2E", minLikelihood: 100, range: null },
];

function stageForLikelihood(likelihood) {
  var value = likelihood == null ? 0 : likelihood;
  var stage = OPPORTUNITY_STAGES[0];
  OPPORTUNITY_STAGES.forEach(function (s) {
    if (value >= s.minLikelihood) stage = s;
  });
  return stage.id;
}

var Calc = (function () {
  var DAY_MS = 86400000;
  var STATUSES = ["Active", "Confirmed", "Pipeline", "Lost"];
  var FEE_TYPES = ["T&M", "Fixed Fee"];
  var ROLE_SUFFIX = / \(TBC\)$/;
  // Recent leavers stay visible for this long after their last day.
  var LEAVER_LOOKBACK_DAYS = 30;

  // ---- Dates as whole day numbers -----------------------------------------
  // A day number counts days from 1 Jan 1970, so date arithmetic is exact
  // integer maths with no time-of-day or daylight-saving drift.
  function ymdToDay(y, m, d) { return Math.floor(Date.UTC(y, m - 1, d) / DAY_MS); }

  // Accepts "YYYY-MM-DD", a Date (read by its local calendar fields, which is how
  // the views build their midnights) or a day number already.
  function dayNum(x) {
    if (x == null || x === "") return null;
    if (typeof x === "number") return x;
    if (x instanceof Date) return ymdToDay(x.getFullYear(), x.getMonth() + 1, x.getDate());
    var m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(x));
    return m ? ymdToDay(+m[1], +m[2], +m[3]) : null;
  }

  function dayToParts(n) {
    var d = new Date(n * DAY_MS);
    return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate() };
  }

  function dayToISO(n) {
    var p = dayToParts(n);
    return p.y + "-" + ("0" + p.m).slice(-2) + "-" + ("0" + p.d).slice(-2);
  }

  // ---- Working days --------------------------------------------------------
  // Monday to Friday, both ends included. No bank holidays and no leave: the
  // brief is "just working days" for now. Closed form, so it is cheap to call
  // thousands of times. Day 0 (1 Jan 1970) was a Thursday, so a 7-day cycle
  // starting there runs Thu Fri Sat Sun Mon Tue Wed.
  var CYCLE_WEEKDAYS = [0, 1, 2, 2, 2, 3, 4, 5];   // weekdays in the first k days of the cycle
  function weekdaysBefore(n) {                      // weekdays among days 0 .. n-1
    var weeks = Math.floor(n / 7);
    return weeks * 5 + CYCLE_WEEKDAYS[n - weeks * 7];
  }
  function weekdaysBetween(from, to) {
    var a = dayNum(from), b = dayNum(to);
    if (a == null || b == null || b < a) return 0;
    return weekdaysBefore(b + 1) - weekdaysBefore(a);
  }

  // ---- 30/360 for Fixed Fee ------------------------------------------------
  // Every month counts as 30 days, so a full month always gets the same share and
  // a part month is pro-rated on that basis. `to` is the day AFTER the last day
  // (an exclusive end), which makes a project ending 31 Dec exactly 360 days
  // from 1 Jan.
  function days360(fromDay, toExclusiveDay) {
    var a = dayToParts(fromDay), b = dayToParts(toExclusiveDay);
    var d1 = Math.min(a.d, 30);
    var d2 = b.d;
    if (d2 === 31 && d1 === 30) d2 = 30;
    return 360 * (b.y - a.y) + 30 * (b.m - a.m) + (d2 - d1);
  }

  // The Fixed Fee total split into calendar months. Each entry covers the part of
  // the project that falls in that month, with its share of the total.
  function fixedSchedule(startDay, endDay, total) {
    var segs = [];
    if (startDay == null || endDay == null || endDay < startDay || !total) return segs;
    var p = dayToParts(startDay);
    var y = p.y, m = p.m;
    while (true) {
      var first = ymdToDay(y, m, 1);
      if (first > endDay) break;
      var last = ymdToDay(y, m + 1, 1) - 1;
      var from = Math.max(startDay, first), to = Math.min(endDay, last);
      segs.push({ from: from, to: to, units: days360(from, to + 1) });
      m++;
      if (m > 12) { m = 1; y++; }
    }
    var units = segs.reduce(function (s, g) { return s + g.units; }, 0);
    segs.forEach(function (g) { g.amount = units > 0 ? total * g.units / units : 0; });
    return segs;
  }

  // ---- Revenue -------------------------------------------------------------
  // T&M: rate x working days, assignment by assignment. Fixed Fee: the agreed
  // total on the 30/360 schedule. Returns what falls inside [from, to] inclusive,
  // so the same function answers "earned so far", "still to come" and "in March".
  function revenueBetween(project, from, to) {
    var a = dayNum(from), b = dayNum(to);
    if (a == null || b == null || b < a) return 0;
    var sum = 0;
    if (project.feeType === "Fixed Fee") {
      (project.schedule || []).forEach(function (g) {
        var lo = Math.max(a, g.from), hi = Math.min(b, g.to);
        if (hi < lo) return;
        // Within a month, the share is spread evenly over the days the project
        // is running, so a window that cuts a month in two splits it fairly.
        sum += g.amount * (hi - lo + 1) / (g.to - g.from + 1);
      });
      return sum;
    }
    (project.lines || []).forEach(function (l) {
      if (!l.billable) return;
      var lo = Math.max(a, l.from), hi = Math.min(b, l.to);
      if (hi < lo) return;
      sum += l.rate * (weekdaysBefore(hi + 1) - weekdaysBefore(lo));
    });
    return sum;
  }

  // ---- Building the dataset -------------------------------------------------
  function slug(s) {
    return String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
  }

  function buildDataset(raw, today) {
    var warnings = [];
    function warn(where, message) { warnings.push({ where: where, message: message }); }

    var todayDay = dayNum(today || new Date());
    var todayISO = dayToISO(todayDay);

    // ---- People ----
    var people = [], byEmail = {}, byName = {};
    (raw.people || []).forEach(function (r, i) {
      var where = "People row " + (i + 2);
      var email = String(r.email || "").trim().toLowerCase();
      var name = String(r.name || "").trim();
      if (!email || !name) { warn(where, "Needs both an email and a name."); return; }
      if (byEmail[email]) { warn(where, "Email " + email + " appears more than once."); return; }
      if (LEVEL_ORDER.indexOf(r.level) === -1) warn(where, name + " has an unrecognised level" + (r.level ? " (" + r.level + ")" : "") + ".");
      if (r.start && r.end && r.end < r.start) warn(where, name + "'s end date is before their start date.");
      var person = { id: email, email: email, name: name, level: r.level, startDate: r.start || null, endDate: r.end || null };
      if (byName[name]) warn(where, "The name " + name + " is used more than once, so assignments may match the wrong person.");
      else byName[name] = person;
      byEmail[email] = person;
      people.push(person);
    });

    // ---- Projects ----
    // Lost work is kept on record but takes no part in revenue, pipeline or resourcing,
    // so it lives in its own list and never reaches the views that read `projects`.
    var projects = [], lostProjects = [], byKey = {}, usedIds = {};
    (raw.projects || []).forEach(function (r, i) {
      var key = String(r.account || "").trim() + " | " + String(r.name || "").trim();
      var where = "Projects row " + (i + 2) + " (" + key + ")";
      if (!r.account || !r.name) { warn(where, "Needs both an account and a project name."); return; }
      if (byKey[key]) { warn(where, "Another project already has this account and name."); return; }

      var status = r.status;
      if (STATUSES.indexOf(status) === -1) { warn(where, "Status must be Active, Confirmed, Pipeline or Lost. Treated as Pipeline."); status = "Pipeline"; }
      var likelihood, phase;
      if (status === "Lost") {
        likelihood = 0;
        phase = "lost";
      } else if (status === "Pipeline") {
        var prob = r.probability;
        if (prob == null) { warn(where, "Pipeline needs a % Probability. Treated as 0%."); prob = 0; }
        else if (prob < 0 || prob > 1) { warn(where, "% Probability must be between 0% and 100%."); prob = Math.min(1, Math.max(0, prob)); }
        likelihood = Math.round(prob * 100);
        phase = stageForLikelihood(likelihood);
        if (phase === "won") { warn(where, "Pipeline at 100% should be marked Confirmed or Active. Shown as Verbal agreement."); phase = "verbal"; }
      } else {
        if (r.probability != null) warn(where, "% Probability only applies to Pipeline. It is ignored here.");
        likelihood = 100;
        phase = "won";
      }

      var feeType = r.feeType;
      if (FEE_TYPES.indexOf(feeType) === -1) { warn(where, "Fee Type must be T&M or Fixed Fee. Treated as T&M."); feeType = "T&M"; }
      if (feeType === "Fixed Fee" && r.fixedFee == null) warn(where, "Fixed Fee has no total, so it counts as nothing.");
      if (feeType === "T&M" && r.fixedFee != null) warn(where, "Fixed Fee Total is ignored for T&M. Revenue comes from the assignments.");
      if (r.start && r.end && r.end < r.start) warn(where, "The end date is before the start date.");

      var id = slug(key), n = 2;
      while (usedIds[id]) id = slug(key) + "-" + n++;
      usedIds[id] = true;

      var p = {
        id: id, key: key, client: r.account, name: r.name, status: status,
        likelihood: likelihood, phase: phase,
        startDate: r.start || null, endDate: r.end || null,
        feeType: feeType, fixedFee: r.fixedFee == null ? null : r.fixedFee,
        linkedOpportunityId: null, lostReason: status === "Lost" ? (r.lostReason || null) : null,
        lines: [], openRoles: [], schedule: [], value: status === "Lost" && feeType === "Fixed Fee" ? (r.fixedFee || 0) : 0,
      };
      byKey[key] = p;
      (status === "Lost" ? lostProjects : projects).push(p);
    });

    // ---- Assignments ----
    var assignments = [], roleAssignments = [];
    var undatedBillable = {};
    (raw.assignments || []).forEach(function (r, i) {
      var where = "Assignments row " + (i + 2);
      var p = byKey[r.project];
      if (!p) { warn(where, "The project \"" + r.project + "\" is not on the Projects tab."); return; }
      var who = String(r.who || "").trim();
      if (p.phase === "lost") {
        // Not worth chasing problems on dead work; just total what it would have been worth.
        var lf = r.start || p.startDate, lt = r.end || p.endDate;
        if (p.feeType === "T&M" && r.rate > 0 && lf && lt && lt >= lf) p.value += r.rate * weekdaysBetween(dayNum(lf), dayNum(lt));
        return;
      }
      var roleMatch = ROLE_SUFFIX.test(who) ? who.replace(ROLE_SUFFIX, "") : null;
      var person = roleMatch ? null : byName[who];
      if (!roleMatch && !person) { warn(where, "\"" + who + "\" is not in the People workbook."); return; }
      if (roleMatch && LEVEL_ORDER.indexOf(roleMatch) === -1) warn(where, "\"" + who + "\" is not a recognised role.");

      // Blank dates mean "the project's own dates".
      var from = r.start || p.startDate, to = r.end || p.endDate;
      if (from && to && to < from) { warn(where, who + "'s end date is before their start date."); return; }

      // A rate only means something on T&M. Fixed Fee rows may carry one; it is not used.
      var rate = p.feeType === "T&M" ? r.rate : null;
      var billable = false;
      if (p.feeType === "T&M") {
        if (rate == null || !(rate > 0)) warn(where, who + " on " + p.key + " has no rate, so counts as nothing.");
        else if (!from || !to) undatedBillable[p.key] = (undatedBillable[p.key] || 0) + 1;
        else billable = true;
      }
      p.lines.push({ who: who, role: roleMatch, rate: rate, start: from, end: to, billable: billable,
        from: billable ? dayNum(from) : null, to: billable ? dayNum(to) : null });

      if (person) {
        if (!from) { warn(where, who + " has no dates, and neither does the project, so they cannot be placed on the timeline."); return; }
        if (person.endDate && from > person.endDate) warn(where, who + " is assigned from " + from + ", after their end date of " + person.endDate + ".");
        assignments.push({ personId: person.id, projectId: p.id, start: from, end: to || null });
      } else {
        p.openRoles.push(roleMatch);
        roleAssignments.push({ role: roleMatch, projectId: p.id, start: from, end: to || null, rate: rate });
      }
    });
    Object.keys(undatedBillable).forEach(function (key) {
      warn(key, "Has T&M assignments but no dates, so its revenue cannot be placed in time. Add start and end dates.");
    });

    // ---- Revenue per project ----
    projects.forEach(function (p) {
      if (p.feeType === "Fixed Fee") {
        var s = dayNum(p.startDate), e = dayNum(p.endDate);
        p.schedule = (s != null && e != null && e >= s) ? fixedSchedule(s, e, p.fixedFee) : [];
        p.value = p.fixedFee || 0;
      } else {
        p.value = p.lines.reduce(function (sum, l) {
          return l.billable ? sum + l.rate * weekdaysBetween(l.from, l.to) : sum;
        }, 0);
      }
    });

    // ---- Joiners and leavers, worked out from the people file ----
    var named = {};
    assignments.forEach(function (a) { (named[a.personId] = named[a.personId] || []).push(a); });
    var projectsById = {};
    projects.forEach(function (p) { projectsById[p.id] = p; });

    // The project someone is on at a date, or failing that the next one they start.
    function projectAt(personId, date) {
      var mine = (named[personId] || []).slice().sort(function (a, b) { return a.start < b.start ? -1 : 1; });
      var live = mine.filter(function (a) { return a.start <= date && (!a.end || a.end >= date); })[0];
      var next = mine.filter(function (a) { return a.start > date; })[0];
      var hit = live || next;
      return hit ? projectsById[hit.projectId] : null;
    }

    var cutoff = dayToISO(todayDay - LEAVER_LOOKBACK_DAYS);
    var joinersLeavers = [];
    people.forEach(function (person) {
      if (person.startDate && person.startDate > todayISO) {
        var jp = projectAt(person.id, person.startDate);
        joinersLeavers.push({ name: person.name, type: "joiner", level: person.level, date: person.startDate, project: jp ? jp.name : null });
      }
      if (person.endDate && person.endDate >= cutoff) {
        var lp = projectAt(person.id, person.endDate);
        // A backfill is needed when signed work they are on carries on after they go.
        var mine = named[person.id] || [];
        var backfill = mine.length
          ? mine.some(function (a) { return projectsById[a.projectId].phase === "won" && (!a.end || a.end > person.endDate); })
          : null;
        joinersLeavers.push({ name: person.name, type: "leaver", level: person.level, date: person.endDate, project: lp ? lp.name : null, backfillRequired: backfill });
      }
    });

    // ---- Signed revenue by account ----
    var byAccount = {}, accountRevenue = [];
    projects.forEach(function (p) {
      if (p.phase !== "won") return;
      if (!(p.client in byAccount)) { byAccount[p.client] = { account: p.client, value: 0 }; accountRevenue.push(byAccount[p.client]); }
      byAccount[p.client].value += p.value;
    });

    // Anyone not yet started, or already gone, is not part of today's team.
    var employed = people.filter(function (p) {
      return (!p.startDate || p.startDate <= todayISO) && (!p.endDate || p.endDate >= todayISO);
    });

    return {
      people: people, employed: employed, projects: projects, lost: lostProjects,
      assignments: assignments, roleAssignments: roleAssignments,
      joinersLeavers: joinersLeavers, accountRevenue: accountRevenue,
      warnings: warnings,
    };
  }



  // ---- Validation for the entry form ----------------------------------------
  // Checks one project and its team rows before they are saved. `proj` and `rows`
  // are in the raw (workbook) shape; rows leave start/end null to follow the
  // project. ctx = { people: raw people, otherKeys: keys of the other projects }.
  // Each error names the tab it belongs to so the form can point at it.
  function validateProject(proj, rows, ctx) {
    var errors = [];
    function err(tab, field, message, row) { errors.push({ tab: tab, field: field, row: row == null ? null : row, message: message }); }
    var account = String(proj.account || "").trim(), name = String(proj.name || "").trim();

    if (!account) err("deal", "account", "Choose a client, or add a new one.");
    if (!name) err("deal", "name", "Enter a project name.");
    if (account && name && (ctx.otherKeys || []).indexOf(account + " | " + name) !== -1) {
      err("deal", "name", "This client already has a project with that name.");
    }
    if (STATUSES.indexOf(proj.status) === -1) err("deal", "status", "Choose a status.");
    if (proj.status === "Pipeline") {
      if (proj.probability == null || isNaN(proj.probability)) err("deal", "probability", "Enter a probability for pipeline work.");
      else if (proj.probability < 0 || proj.probability > 1) err("deal", "probability", "Probability must be between 0 and 100%.");
    }
    if (!proj.start) err("deal", "start", "Enter a start date.");
    if (!proj.end) err("deal", "end", "Enter an end date.");
    if (proj.start && proj.end && proj.end < proj.start) err("deal", "end", "End date is before the start date.");
    if (FEE_TYPES.indexOf(proj.feeType) === -1) err("deal", "feeType", "Choose T&M or Fixed Fee.");
    if (proj.feeType === "Fixed Fee" && !(proj.fixedFee > 0)) err("deal", "fixedFee", "Enter the fixed fee total.");

    var names = {}, seen = {};
    (ctx.people || []).forEach(function (p) { names[p.name] = true; });
    rows.forEach(function (r, i) {
      var who = String(r.who || "").trim();
      if (!who) { err("team", "who", "Choose a person or role.", i); return; }
      var isRole = ROLE_SUFFIX.test(who);
      if (isRole ? LEVEL_ORDER.indexOf(who.replace(ROLE_SUFFIX, "")) === -1 : !names[who]) err("team", "who", who + " is not a known person or role.", i);
      if (!isRole) {
        if (seen[who]) err("team", "who", who + " is already on this project.", i);
        seen[who] = true;
      }
      var from = r.start || proj.start, to = r.end || proj.end;
      if (from && to && to < from) err("team", "end", "End date is before the start date.", i);
      if (proj.feeType === "T&M" && proj.status !== "Lost" && !(r.rate > 0)) err("team", "rate", "Enter a day rate.", i);
    });
    return errors;
  }

  // What the project would be worth with these rows, worked out by the same code
  // that builds the dashboard so the form's preview cannot disagree with it.
  function previewProject(proj, rows, people) {
    var key = String(proj.account).trim() + " | " + String(proj.name).trim();
    var ds = buildDataset({
      people: people, projects: [proj],
      assignments: rows.map(function (r) { return { project: key, who: r.who, start: r.start, end: r.end, rate: r.rate }; }),
    }, new Date());
    return ds.projects[0] || null;
  }

  return {
    buildDataset: buildDataset,
    validateProject: validateProject,
    previewProject: previewProject,
    revenueBetween: revenueBetween,
    weekdaysBetween: weekdaysBetween,
    days360: function (from, toExclusive) { return days360(dayNum(from), dayNum(toExclusive)); },
    fixedSchedule: function (from, to, total) { return fixedSchedule(dayNum(from), dayNum(to), total); },
    dayNum: dayNum,
    dayToISO: dayToISO,
  };
})();
