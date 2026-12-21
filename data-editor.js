// Temporary raw-data editor: one JSON textarea per dataset, backed by the
// same storage keys the rest of the app reads. Not a real admin tool — no
// schema validation beyond "is this valid JSON", built so dates/names/values
// can be tweaked for a demo without touching source.
(function () {
  var sectionsEl = document.getElementById("data-sections");
  if (!sectionsEl) return;

  // Projects carry a derived `phase` the rest of the app relies on — recompute
  // it on save so an edited likelihood doesn't leave a stale phase behind.
  function saveProjectsWithPhase(rows) {
    rows.forEach(function (p) { p.phase = stageForLikelihood(p.likelihood); });
    saveProjects(rows);
  }

  var sections = [
    { key: "people", label: "People", note: "Name, level. Referenced elsewhere by id — renaming an id will orphan their assignments.",
      get: getPeople, save: savePeople, reset: DEFAULT_PEOPLE },
    { key: "projects", label: "Projects", note: "Client, name, value, likelihood (0–100) and dates. Stage is derived from likelihood automatically.",
      get: getProjects, save: saveProjectsWithPhase, reset: DEFAULT_PROJECTS },
    { key: "assignments", label: "Assignments", note: "Who is booked on which project id, and for how long. end: null means ongoing.",
      get: function () { return ASSIGNMENTS; }, save: setAssignments, reset: DEFAULT_ASSIGNMENTS },
    { key: "absences", label: "Absences", note: "Booked leave, inclusive of both dates.",
      get: function () { return ABSENCES; }, save: saveAbsences, reset: DEFAULT_ABSENCES },
    { key: "joiners-leavers", label: "Joiners & leavers", note: "project on a joiner is what they're starting on; on a leaver, what they're rolling off.",
      get: function () { return JOINERS_LEAVERS; }, save: saveJoinersLeavers, reset: DEFAULT_JOINERS_LEAVERS },
    { key: "account-revenue", label: "Account revenue", note: "Feeds the “Signed revenue by account” chart on the Revenue tab.",
      get: function () { return ACCOUNT_REVENUE; }, save: saveAccountRevenue, reset: DEFAULT_ACCOUNT_REVENUE },
  ];

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c];
    });
  }

  sectionsEl.innerHTML = sections.map(function (s) {
    return "<div class=\"card data-card\" data-section=\"" + s.key + "\">" +
      "<div class=\"data-card-head\"><h2 class=\"card-title\">" + esc(s.label) + "</h2></div>" +
      "<p class=\"card-subtitle\">" + esc(s.note) + "</p>" +
      "<textarea data-field=\"text\" spellcheck=\"false\"></textarea>" +
      "<div class=\"data-card-actions\">" +
        "<button type=\"button\" class=\"btn primary\" data-action=\"save\">Save</button>" +
        "<button type=\"button\" class=\"btn\" data-action=\"reset\">Reset to defaults</button>" +
        "<span class=\"data-status\" data-field=\"status\"></span>" +
      "</div>" +
    "</div>";
  }).join("");

  function cardFor(key) { return sectionsEl.querySelector("[data-section=\"" + key + "\"]"); }

  function load(s) {
    var card = cardFor(s.key);
    card.querySelector("[data-field=text]").value = JSON.stringify(s.get(), null, 2);
    setStatus(card, "");
  }

  function setStatus(card, message, ok) {
    var el = card.querySelector("[data-field=status]");
    el.textContent = message;
    el.className = "data-status" + (message ? (ok ? " ok" : " error") : "");
  }

  sections.forEach(load);

  sectionsEl.addEventListener("click", function (e) {
    var btn = e.target.closest("[data-action]");
    if (!btn) return;
    var card = btn.closest("[data-section]");
    var s = sections.filter(function (x) { return x.key === card.getAttribute("data-section"); })[0];
    if (!s) return;

    if (btn.getAttribute("data-action") === "reset") {
      s.save(s.reset.slice());
      load(s);
      setStatus(card, "Reset to defaults.", true);
      return;
    }

    // Save: parse first, so a typo never half-writes over good data.
    var text = card.querySelector("[data-field=text]").value;
    var parsed;
    try {
      parsed = JSON.parse(text);
    } catch (err) {
      setStatus(card, "Not valid JSON — " + err.message, false);
      return;
    }
    if (!Array.isArray(parsed)) {
      setStatus(card, "Expected a JSON array (a list in [ ] brackets).", false);
      return;
    }
    try {
      s.save(parsed);
    } catch (err) {
      setStatus(card, "Saved data was rejected — " + err.message, false);
      return;
    }
    load(s);
    setStatus(card, "Saved.", true);
  });
})();
