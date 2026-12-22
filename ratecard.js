// Rate card: list rate (our target day rate) and average daily cost by grade,
// one set per financial year (April to March, named for the year it ends in).
// Shared by the Pricing calculator and the opportunity popup. Prototype: kept in
// this browser; in the real product only admins can change it.
var RateCard = (function () {
  var KEY = "novatus-finance-ratecard-v1";
  var GRADES = ["Executive Director", "Director", "Senior Manager", "Manager", "Senior Consultant", "Consultant", "Analyst"];
  var DEFAULT = {
    FY2028: {
      cost: { "Executive Director": 2629, "Director": 1450, "Senior Manager": 937, "Manager": 732, "Senior Consultant": 618, "Consultant": 487, "Analyst": 439 },
      rate: { "Director": 2900, "Senior Manager": 2200, "Manager": 1750, "Senior Consultant": 1500, "Consultant": 1200, "Analyst": 800 }
    }
  };

  function load() {
    try {
      var saved = JSON.parse(localStorage.getItem(KEY));
      if (saved && typeof saved === "object" && Object.keys(saved).length) return saved;
    } catch (e) { /* nothing saved */ }
    return JSON.parse(JSON.stringify(DEFAULT));
  }
  function save(card) { try { localStorage.setItem(KEY, JSON.stringify(card)); } catch (e) { /* storage unavailable */ } }

  // The financial year a date falls in: April 2027 to March 2028 is FY2028.
  function fyOf(iso) {
    var y = parseInt(String(iso).slice(0, 4), 10), m = parseInt(String(iso).slice(5, 7), 10);
    return "FY" + (m >= 4 ? y + 1 : y);
  }

  // Rates that apply on a date. If that year has no card yet, the latest year is
  // used and `fallback` says so.
  function at(iso) {
    var card = load(), years = Object.keys(card).sort();
    var want = fyOf(iso), fy = card[want] ? want : years[years.length - 1];
    var set = card[fy] || { rate: {}, cost: {} };
    return {
      fy: fy, want: want, fallback: fy !== want,
      rate: function (g) { return typeof set.rate[g] === "number" ? set.rate[g] : null; },
      cost: function (g) { return typeof set.cost[g] === "number" ? set.cost[g] : null; }
    };
  }

  // The grade behind a team row: a named person's level, or an open role such as
  // "Consultant (TBC)". null when that level is not on the rate card.
  function gradeOf(who, people) {
    if (!who) return null;
    var role = who.match(/^(.*) \(TBC\)$/), g = null;
    if (role) g = role[1];
    else {
      for (var i = 0; i < people.length; i++) if (people[i].name === who) { g = people[i].level; break; }
    }
    return GRADES.indexOf(g) === -1 ? null : g;
  }

  return { KEY: KEY, GRADES: GRADES, DEFAULT: DEFAULT, load: load, save: save, fyOf: fyOf, at: at, gradeOf: gradeOf };
})();
