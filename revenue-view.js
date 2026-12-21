// The Revenue view, as one reusable unit: KPI cards, a monthly
// delivered/forecast bar chart with a required-run-rate line, and a per-month
// insights panel. Everything is computed from the project list it is handed,
// so the same code draws the firm-wide Revenue tab and a single client's
// revenue inside the Accounts tab. Nothing here reads getProjects() directly.
//
// opts:
//   projects   array of projects to measure (already filtered by caller)
//   people     array of people, for the capacity figures (defaults to getPeople())
//   kpiEl, chartEl, readoutEl, targetEl, insightsEl   where to render
//   storageKey localStorage key for the year-end target
//   leaveNote  optional suffix on the Leave column, e.g. "firm-wide"
function mountRevenueView(opts) {
  var projects = opts.projects || [];
  var kpiRow = opts.kpiEl;
  var chartEl = opts.chartEl;
  var readoutEl = opts.readoutEl;
  var targetEl = opts.targetEl;
  var insightsEl = opts.insightsEl;
  var TARGET_STORAGE_KEY = opts.storageKey || "advisory-app-revenue-target-v1";
  if (!kpiRow || !chartEl) return;

  function fmtGBP(n) {
    if (n >= 1000000) return "£" + (n / 1000000).toFixed(1) + "m";
    return "£" + Math.round(n / 1000) + "k";
  }

  // Figures of a million or more read as £m; anything smaller stays in £k.
  function fmtKpi(n) {
    if (n >= 1000000) return "£" + (n / 1000000).toFixed(2) + "m";
    return "£" + Math.round(n / 1000).toLocaleString("en-GB") + "k";
  }

  // Financial year runs Apr–Mar. "Now" falls inside whichever FY contains it.
  function fyBounds(d) {
    var y = d.getFullYear();
    var startYear = d.getMonth() >= 3 ? y : y - 1;
    return { start: new Date(startYear, 3, 1), end: new Date(startYear + 1, 2, 31) };
  }
  function daysInclusive(a, b) {
    return Math.round((b - a) / 86400000) + 1;
  }

  // Sum of each won project's value falling between the FY start and today,
  // prorated by how much of the project's run that window covers. Clipped at
  // 1 Apr, so a project that began in a prior FY only contributes the part of
  // it earnt in this one.
  function ytdRevenue(fy) {
    return projects.filter(function (p) { return p.phase === "won"; }).reduce(function (sum, p) {
      if (!p.startDate || !p.endDate || !p.value) return sum;
      var start = new Date(p.startDate), end = new Date(p.endDate);
      var totalDays = daysInclusive(start, end);
      if (totalDays <= 0) return sum;
      var overlapStart = start > fy.start ? start : fy.start;
      var overlapEnd = end < today ? end : today;
      if (overlapEnd < overlapStart) return sum;
      var overlapDays = daysInclusive(overlapStart, overlapEnd);
      return sum + p.value * (overlapDays / totalDays);
    }, 0);
  }

  // The portion of each won (confirmed) project's value that falls between
  // today and FY end, prorated by how much of the project's run that overlap covers.
  function forecastSignedWork(fy, today) {
    return projects.filter(function (p) { return p.phase === "won"; }).reduce(function (sum, p) {
      if (!p.startDate || !p.endDate || !p.value) return sum;
      var start = new Date(p.startDate), end = new Date(p.endDate);
      var totalDays = daysInclusive(start, end);
      if (totalDays <= 0) return sum;
      // From tomorrow, not today: today's share is already in YTD.
      var from = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
      var overlapStart = start > from ? start : from;
      var overlapEnd = end < fy.end ? end : fy.end;
      if (overlapEnd < overlapStart) return sum;
      var overlapDays = daysInclusive(overlapStart, overlapEnd);
      return sum + p.value * (overlapDays / totalDays);
    }, 0);
  }

  // Weighted value of everything still in the pipeline, counting only the part
  // that lands inside this FY — otherwise work running into next year inflates
  // a figure the monthly chart can't show. Undated pipeline has no run to
  // prorate, so it's taken as landing in this FY in full; the chart spreads it
  // across the months still to come, which keeps the two in step.
  function forecastWeightedPipeline(fy) {
    return projects.filter(function (p) { return p.phase !== "won"; }).reduce(function (sum, p) {
      var weighted = (p.value || 0) * ((p.likelihood || 0) / 100);
      if (!p.startDate || !p.endDate || !p.value) return sum + weighted;
      var start = new Date(p.startDate), end = new Date(p.endDate);
      var totalDays = daysInclusive(start, end);
      if (totalDays <= 0) return sum;
      var overlapStart = start > fy.start ? start : fy.start;
      var overlapEnd = end < fy.end ? end : fy.end;
      if (overlapEnd < overlapStart) return sum;
      return sum + weighted * (daysInclusive(overlapStart, overlapEnd) / totalDays);
    }, 0);
  }

  // Midnight, so day-count arithmetic against dates parsed from "YYYY-MM-DD"
  // (also midnight) is exact rather than off by the time of day.
  var today = new Date();
  today.setHours(0, 0, 0, 0);
  var ytd = ytdRevenue(fyBounds(today));
  var signed = forecastSignedWork(fyBounds(today), today);
  var weighted = forecastWeightedPipeline(fyBounds(today));

  // The headline figures are one calculation: YTD revenue and signed work make up
  // the secured subtotal, which plus the pipeline gives the total. One bar shows
  // that, with a bracket marking the secured part.
  var secured = ytd + signed;
  var total = secured + weighted;
  var fy = fyBounds(today);
  var fyLabel = "FY" + String(fy.start.getFullYear()).slice(2) + "/" + String(fy.end.getFullYear()).slice(2);
  function pct(v) { return total ? v / total * 100 : 0; }

  function revInfo(info) {
    return "<span class=\"kpi-info\" tabindex=\"0\"><span class=\"kpi-info-icon\">i</span>" +
      "<span class=\"kpi-info-tooltip\">" + info + "</span></span>";
  }

  // The three things the year is made of, named for what they are rather than
  // for where they sit in the calculation: money already earnt, money under
  // contract but not yet delivered, and money not yet won.
  var parts = [
    { label: "Actual, earnt so far", value: ytd, cls: "rev-seg-ytd",
      info: "Delivered since 1 April." },
    { label: "Signed, still to deliver", value: signed, cls: "rev-seg-signed",
      info: "Signed work due before 31 March." },
    { label: "Pipeline, weighted", value: weighted, cls: "rev-seg-pipeline",
      info: "Open opportunities, at likelihood." },
  ];

  var bar = total > 0
    ? "<div class=\"rev-bracket\" style=\"width:" + pct(secured) + "%\">" +
        "<div class=\"rev-bracket-label\">Under contract: <strong>" + Math.round(pct(secured)) +
          "%</strong> of the forecast</div>" +
        "<div class=\"rev-bracket-line\"></div></div>" +
      "<div class=\"rev-bar\">" + parts.map(function (p) {
        return p.value > 0 ? "<span class=\"" + p.cls + "\" style=\"flex-grow:" + p.value + "\"></span>" : "";
      }).join("") + "</div>"
    : "";

  kpiRow.innerHTML = "<div class=\"card rev-build\">" +
    "<div class=\"rev-hero\">" +
      // Each headline says what it counts, over what period, and shows the sum
      // it is made of with the real figures in it — so the number can be taken
      // apart on sight rather than guessed at from a label.
      "<div class=\"rev-primary is-secured\">" +
        "<div class=\"rev-hero-label\"><span class=\"rev-swatch rev-seg-signed\"></span>Total Actual + Signed Revenue" +
          "<span class=\"rev-fy\">" + fyLabel + " · under contract</span></div>" +
        "<div class=\"rev-hero-value\">" + fmtKpi(secured) + "</div>" +
      "</div>" +
      "<div class=\"rev-primary is-total\">" +
        "<div class=\"rev-hero-label\"><span class=\"rev-swatch rev-swatch-total\"></span>Total Incl. Weighted Pipeline" +
          "<span class=\"rev-fy\">" + fyLabel + " · forecast</span></div>" +
        "<div class=\"rev-hero-value\">" + fmtKpi(total) + "</div>" +
      "</div>" +
    "</div>" + bar +
    "<div class=\"rev-cols\">" + parts.map(function (p) {
      return "<div class=\"rev-col\">" +
        "<div class=\"rev-col-head\"><span class=\"rev-dot " + p.cls + "\"></span>" + p.label + revInfo(p.info) + "</div>" +
        "<div class=\"rev-col-value\">" + fmtKpi(p.value) + "</div>" +
        "<div class=\"rev-col-share\">" + Math.round(pct(p.value)) + "% of total</div></div>";
    }).join("") + "</div></div>";

  // Chart data: one bucket per month of the FY, each split into revenue
  // already earnt (delivered, on or before today) vs still to come (forecast,
  // after today) — built entirely from the given projects, not fixed figures.
  // Inclusive day-range overlap between [aStart,aEnd] and [bStart,bEnd].
  function overlapDays(aStart, aEnd, bStart, bEnd) {
    var os = aStart > bStart ? aStart : bStart;
    var oe = aEnd < bEnd ? aEnd : bEnd;
    if (oe < os) return 0;
    return daysInclusive(os, oe);
  }

  function fyMonthBuckets(fy) {
    var buckets = [];
    for (var i = 0; i < 12; i++) {
      var start = new Date(fy.start.getFullYear(), fy.start.getMonth() + i, 1);
      var end = new Date(start.getFullYear(), start.getMonth() + 1, 0);
      buckets.push({
        label: start.toLocaleDateString("en-GB", { month: "short", year: "2-digit" }),
        start: start, end: end, delivered: 0, forecast: 0, stats: null,
      });
    }
    return buckets;
  }

  var months = fyMonthBuckets(fyBounds(today));
  var tomorrow = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);

  // Dated, valued projects are the only things that put a figure in a month.
  var dated = projects.filter(function (p) {
    return p.startDate && p.endDate && p.value && daysInclusive(new Date(p.startDate), new Date(p.endDate)) > 0;
  }).map(function (p) {
    return {
      p: p,
      start: new Date(p.startDate),
      end: new Date(p.endDate),
      totalDays: daysInclusive(new Date(p.startDate), new Date(p.endDate)),
      won: p.phase === "won",
      weight: p.phase === "won" ? 1 : (p.likelihood || 0) / 100,
    };
  });

  // Delivered: the slice of the run in this month that has already happened;
  // only won work counts as actually earnt. Forecast: the slice still ahead of
  // today, weighted by likelihood for anything not yet won. The two partition
  // the month between them, so they sum to the project's whole contribution.
  function deliveredIn(d, m) {
    if (!d.won) return 0;
    var delEnd = m.end < today ? m.end : today;
    return d.p.value * (overlapDays(d.start, d.end, m.start, delEnd) / d.totalDays);
  }
  function forecastIn(d, m) {
    var foreStart = m.start > tomorrow ? m.start : tomorrow;
    return d.p.value * d.weight * (overlapDays(d.start, d.end, foreStart, m.end) / d.totalDays);
  }

  months.forEach(function (m) {
    dated.forEach(function (d) {
      m.delivered += deliveredIn(d, m);
      m.forecast += forecastIn(d, m);
    });
  });

  // Pipeline with no dates on it still has to land somewhere, or the chart
  // totals less than the headline. With nothing to say when it falls, it's
  // spread evenly across the months that haven't finished yet.
  var undatedPipeline = projects.filter(function (p) {
    return p.phase !== "won" && !(p.startDate && p.endDate && p.value);
  }).reduce(function (sum, p) {
    return sum + (p.value || 0) * ((p.likelihood || 0) / 100);
  }, 0);

  if (undatedPipeline > 0) {
    var openMonths = months.filter(function (m) { return m.end >= today; });
    if (openMonths.length) {
      var share = undatedPipeline / openMonths.length;
      openMonths.forEach(function (m) { m.forecast += share; });
    }
  }

  var allPeople = opts.people || (typeof getPeople === "function" ? getPeople() : []);

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c];
    });
  }
  function dayAfter(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1); }
  function monthIndexOf(d) {
    for (var i = 0; i < months.length; i++) {
      if (d >= months[i].start && d <= months[i].end) return i;
    }
    return -1;
  }

  function monthTotal(i) { return months[i].delivered + months[i].forecast; }
  function monthDelta(i) { return i === 0 ? null : monthTotal(i) - monthTotal(i - 1); }
  function fmtDelta(n) { return (n < 0 ? "−" : "+") + fmtGBP(Math.abs(n)); }
  // Under £1k rounds to "£0k" in this chart's units, so it reads as flat.
  var MATERIAL = 1000;

  // Past or future wording, so a month either side of today reads correctly.
  function plural(n, word) { return n + " " + word + (n === 1 ? "" : "s"); }
  function people(n) { return n === 1 ? "1 person" : n + " people"; }

  // Working days only: weekends aren't capacity, and at scale the difference
  // between 20 and 31 days is the difference between a real and a fake number.
  function workingDays(a, b) {
    if (b < a) return 0;
    var n = 0;
    for (var d = new Date(a); d <= b; d.setDate(d.getDate() + 1)) {
      var day = d.getDay();
      if (day !== 0 && day !== 6) n++;
    }
    return n;
  }

  // Assignment spans per person, open-ended ones clipped to the FY.
  var spansByPerson = {};
  if (typeof ASSIGNMENTS !== "undefined") {
    ASSIGNMENTS.forEach(function (a) {
      if (!spansByPerson[a.personId]) spansByPerson[a.personId] = [];
      spansByPerson[a.personId].push({
        projectId: a.projectId,
        start: new Date(a.start),
        end: a.end ? new Date(a.end) : fy.end,
      });
    });
  }

  // When the view is scoped to one client, leave is only counted for the people
  // working on that client: someone else's holiday says nothing about this
  // account. A person counts for a month if any of their assignments to this
  // client's projects overlaps it, so a leaver mid-month still shows up in the
  // month they were on the work.
  var scopedProjectIds = {};
  projects.forEach(function (p) { scopedProjectIds[p.id] = true; });

  function peopleOnThisWork(m) {
    var set = {};
    Object.keys(spansByPerson).forEach(function (personId) {
      spansByPerson[personId].forEach(function (s) {
        if (!scopedProjectIds[s.projectId]) return;
        if (s.end < m.start || s.start > m.end) return;
        set[personId] = true;
      });
    });
    return set;
  }

  // Working days of the month covered by at least one assignment. Overlapping
  // spans are merged so someone on two projects at once isn't counted twice.
  function assignedDays(personId, m) {
    var spans = (spansByPerson[personId] || []).map(function (s) {
      return { s: s.start > m.start ? s.start : m.start, e: s.end < m.end ? s.end : m.end };
    }).filter(function (s) { return s.e >= s.s; })
      .sort(function (a, b) { return a.s - b.s; });
    var covered = 0, reach = null;
    spans.forEach(function (s) {
      var from = reach && reach >= s.s ? dayAfter(reach) : s.s;
      if (from <= s.e) covered += workingDays(from, s.e);
      if (!reach || s.e > reach) reach = s.e;
    });
    return covered;
  }

  // ---- Monthly capacity position, in aggregate ----------------------
  // Everything here is a total or a rate. Naming individuals doesn't survive
  // a few hundred people, and isn't the question an exec is asking: they want
  // the size of the movement and the reason for it.
  months.forEach(function (m, i) {
    var monthDays = workingDays(m.start, m.end);
    var headcount = allPeople.length;
    var capacity = headcount * monthDays;

    var leaveByPerson = {};
    var leave = 0, leavePeople = 0;
    var onThisWork = opts.scopePeople ? peopleOnThisWork(m) : null;
    if (typeof ABSENCES !== "undefined") {
      ABSENCES.forEach(function (ab) {
        if (onThisWork && !onThisWork[ab.personId]) return;
        var days = workingDays(
          new Date(ab.start) > m.start ? new Date(ab.start) : m.start,
          new Date(ab.end) < m.end ? new Date(ab.end) : m.end
        );
        if (!days) return;
        if (!leaveByPerson[ab.personId]) leavePeople++;
        leaveByPerson[ab.personId] = (leaveByPerson[ab.personId] || 0) + days;
        leave += days;
      });
    }

    // Netted off per person, not against the total: one person's holiday
    // shouldn't cancel out another person's bench time. Leave is taken out of
    // assigned days too — someone booked to a project but away isn't billing —
    // which leaves assigned + idle + leave equal to capacity.
    var assigned = 0, idle = 0, idlePeople = 0;
    allPeople.forEach(function (person) {
      var onLeave = leaveByPerson[person.id] || 0;
      var days = Math.max(0, assignedDays(person.id, m) - onLeave);
      assigned += days;
      var spare = Math.max(0, monthDays - days - onLeave);
      idle += spare;
      if (spare > 0) idlePeople++;
    });

    // Leave is unavailable rather than unsold, so utilisation is measured
    // against the capacity that was actually available to sell.
    var sellable = Math.max(0, capacity - leave);

    m.stats = {
      monthDays: monthDays, capacity: capacity, assigned: assigned,
      idle: idle, idlePeople: idlePeople,
      leave: leave, leavePeople: leavePeople,
      utilisation: sellable > 0 ? Math.min(1, assigned / sellable) : 0,
      joiners: 0, leavers: 0, unresourcedJoiners: 0,
      ending: [], starting: [],
    };

    dated.forEach(function (d) {
      if (d.end >= m.start && d.end <= m.end) m.stats.ending.push(d);
      if (d.start >= m.start && d.start <= m.end) m.stats.starting.push(d);
    });

    if (typeof JOINERS_LEAVERS !== "undefined") {
      JOINERS_LEAVERS.forEach(function (j) {
        var d = new Date(j.date);
        if (j.type === "joiner") {
          if (d < m.start || d > m.end) return;
          m.stats.joiners++;
          if (!j.project) m.stats.unresourcedJoiners++;
        } else if (monthIndexOf(dayAfter(d)) === i) {
          // A leaver bites the month after their last day.
          m.stats.leavers++;
        }
      });
    }
  });

  // ---- Chart --------------------------------------------------------
  var w = 960, h = 240, padL = 56, padB = 26, padT = 10;
  var chartW = w - padL - 10, chartH = h - padT - padB;
  var barSlot = chartW / months.length;
  var barW = barSlot * 0.5;
  var maxVal = 1;

  // ---- Required run rate --------------------------------------------
  // A month that has finished contributes what it actually delivered; every
  // month from the current one on carries an equal share of whatever is left
  // of the target. So a strong month lowers the bar for the months after it,
  // and a weak one raises it.

  // Kept in the browser alongside the other saved state, so the target you
  // set is still there next time the tab is opened. The key is per view, so a
  // client's target is its own rather than the firm's.
  var target = 0;
  try {
    var savedTarget = parseFloat(localStorage.getItem(TARGET_STORAGE_KEY));
    if (!isNaN(savedTarget) && savedTarget >= 0) target = savedTarget;
  } catch (e) { /* storage unavailable */ }
  if (targetEl) targetEl.value = target ? String(target / 1000000) : "0";

  // Where each month actually lands on current expectations: the bar total,
  // i.e. delivered for months that have been, delivered plus weighted
  // forecast for the ones still to come. Summed, it's the year-end forecast.
  function forecastSeries() {
    return months.map(function (m) { return m.delivered + m.forecast; });
  }

  function requiredSeries() {
    var pts = [], banked = 0;
    months.forEach(function (m, i) {
      if (m.end < today) {
        pts.push({ value: m.delivered, actual: true });
        banked += m.delivered;
      } else {
        var need = Math.max(0, (target - banked) / (months.length - i));
        pts.push({ value: need, actual: false });
        banked += need;
      }
    });
    return pts;
  }

  // The line can sit above the tallest bar, so the scale has to clear both.
  function rescale(required) {
    var peak = Math.max.apply(null, months.map(function (m, i) {
      return Math.max(m.delivered + m.forecast, required[i].value);
    }));
    maxVal = peak * 1.15 || 1;
  }

  function y(v) { return padT + chartH - (v / maxVal) * chartH; }
  function slotX(i) { return padL + i * barSlot; }
  function x(i) { return slotX(i) + (barSlot - barW) / 2; }

  // Default to the month we're in: the figure the user is living with.
  var selected = monthIndexOf(today);
  if (selected < 0) selected = 0;

  function renderChart() {
    var required = requiredSeries();
    var forecast = forecastSeries();
    rescale(required);
    var gridLines = [0, 0.25, 0.5, 0.75, 1].map(function (f) {
      var v = maxVal * f;
      var yy = y(v);
      return "<line x1=\"" + padL + "\" x2=\"" + w + "\" y1=\"" + yy + "\" y2=\"" + yy + "\" class=\"chart-grid\"/>" +
        "<text x=\"" + (padL - 10) + "\" y=\"" + (yy + 4) + "\" class=\"chart-axis-label\" text-anchor=\"end\">" + fmtGBP(v) + "</text>";
    }).join("");

    // Each month is one clickable column: a full-height hit area behind the
    // bar, so the whole slot is a target rather than just the drawn bar.
    var cols = months.map(function (m, i) {
      var sel = i === selected ? " selected" : "";
      var deliveredY = y(m.delivered);
      var segs = "<rect class=\"month-hit\" x=\"" + slotX(i) + "\" y=\"" + padT + "\" width=\"" + barSlot + "\" height=\"" + chartH + "\"/>";
      if (m.delivered > 0) {
        segs += "<rect x=\"" + x(i) + "\" y=\"" + deliveredY + "\" width=\"" + barW + "\" height=\"" + (padT + chartH - deliveredY) + "\" class=\"bar-delivered\"/>";
      }
      // Stack forecast on top of delivered so a month straddling today shows both.
      if (m.forecast > 0) {
        var forecastY = y(m.delivered + m.forecast);
        segs += "<rect x=\"" + x(i) + "\" y=\"" + forecastY + "\" width=\"" + barW + "\" height=\"" + (deliveredY - forecastY) + "\" class=\"bar-forecast\"/>";
      }
      return "<g class=\"month-col" + sel + "\" data-month=\"" + i + "\" tabindex=\"0\" role=\"button\" " +
        "aria-label=\"" + m.label + ", " + fmtGBP(monthTotal(i)) + "\">" + segs +
        "<text x=\"" + (x(i) + barW / 2) + "\" y=\"" + (h - 7) + "\" class=\"chart-axis-label month-col-label\" text-anchor=\"middle\">" + m.label + "</text>" +
        "</g>";
    }).join("");

    // Drawn over the bars, through the centre of each month's slot. Only the
    // required line is drawn — a forecast line would just trace the bar tops.
    var cx = function (i) { return slotX(i) + barSlot / 2; };
    var path = required.map(function (r, i) {
      return (i ? "L" : "M") + cx(i) + " " + y(r.value);
    }).join(" ");
    var dots = required.map(function (r, i) {
      return "<circle class=\"chart-required-dot\" cx=\"" + cx(i) + "\" cy=\"" + y(r.value) + "\" r=\"3\">" +
        "<title>" + months[i].label + ": " + (r.actual ? "actual " : "required ") + fmtGBP(r.value) + "</title></circle>";
    }).join("");

    chartEl.innerHTML =
      "<svg viewBox=\"0 0 " + w + " " + h + "\" class=\"chart-svg\">" + gridLines + cols +
      "<path class=\"chart-required-line\" d=\"" + path + "\"/>" + dots + "</svg>";

    renderReadout(forecast);
  }

  // The two numbers the target raises: where the year lands on current
  // forecast, and the gap to the target it's being measured against.
  function renderReadout(forecast) {
    if (!readoutEl) return;
    var yearEnd = forecast.reduce(function (a, b) { return a + b; }, 0);
    var gap = yearEnd - target;
    var dir = target <= 0 || Math.abs(gap) < MATERIAL ? "flat" : (gap > 0 ? "up" : "down");
    readoutEl.innerHTML =
      "<span class=\"chart-readout-label\">Forecast year end</span>" +
      "<span class=\"chart-readout-value\">" + fmtKpi(yearEnd) + "</span>" +
      (target > 0
        ? "<span class=\"insight-chip " + dir + "\">" + fmtDelta(gap) + " vs target " + fmtKpi(target) + "</span>"
        : "");
  }

  // ---- Insights panel for the selected month ------------------------
  // The three things worth knowing about a month: what work lands, what falls
  // away, and how much of the team is away while it happens.
  function columns(i) {
    var s = months[i].stats;

    // Biggest first, so the project that moves the number most reads first.
    function projectList(list) {
      if (!list.length) return "<p class=\"insight-col-empty\">None</p>";
      return "<ul class=\"insight-col-list\">" + list.slice().sort(function (a, b) {
        return b.p.value - a.p.value;
      }).map(function (d) {
        return "<li><span class=\"insight-col-name\">" + esc(d.p.name) + "</span>" +
          "<span class=\"insight-col-meta\">" + esc(d.p.client) + " — " + fmtGBP(d.p.value) +
          (d.won ? "" : " at " + (d.p.likelihood || 0) + "%") + "</span></li>";
      }).join("") + "</ul>";
    }

    // Scoped views count only the leave of the people on that client's work,
    // and say whose leave it is.
    var leaveMeta = "across " + people(s.leavePeople) + (opts.leaveNote ? " (" + opts.leaveNote + ")" : "");
    var leaveBody = s.leave > 0
      ? "<ul class=\"insight-col-list\"><li><span class=\"insight-col-name\">" + plural(s.leave, "day") + "</span>" +
        "<span class=\"insight-col-meta\">" + leaveMeta + "</span></li></ul>"
      : "<p class=\"insight-col-empty\">None</p>";

    return [
      { title: "Starting", count: s.starting.length, body: projectList(s.starting) },
      { title: "Ending", count: s.ending.length, body: projectList(s.ending) },
      { title: "Leave", count: null, body: leaveBody },
    ].map(function (c) {
      return "<div class=\"insight-col\">" +
        "<h4 class=\"insight-col-title\">" + c.title +
        (c.count == null ? "" : "<span class=\"insight-col-count\">" + c.count + "</span>") +
        "</h4>" + c.body + "</div>";
    }).join("");
  }

  function renderInsights() {
    if (!insightsEl) return;
    var m = months[selected];
    var delta = monthDelta(selected);
    var dir = delta == null || Math.abs(delta) < MATERIAL ? "flat" : (delta > 0 ? "up" : "down");
    var deltaChip = delta == null
      ? "<span class=\"insight-chip flat\">No prior month</span>"
      : "<span class=\"insight-chip " + dir + "\">" + fmtDelta(delta) + " vs " + months[selected - 1].label + "</span>";

    var sections = "<div class=\"insight-cols\">" + columns(selected) + "</div>";

    insightsEl.innerHTML =
      "<div class=\"insight-panel\">" +
        "<div class=\"insight-head\">" +
          "<span class=\"insight-title\">" + m.label + "</span>" +
          "<span class=\"insight-total\">" + fmtGBP(monthTotal(selected)) + "</span>" +
          deltaChip +
        "</div>" + sections +
      "</div>";
  }

  function select(i) {
    if (i < 0 || i >= months.length || i === selected) return;
    selected = i;
    renderChart();
    renderInsights();
  }

  chartEl.addEventListener("click", function (e) {
    var col = e.target.closest("[data-month]");
    if (col) select(Number(col.getAttribute("data-month")));
  });
  // Arrow keys step between months; Enter/Space selects the focused one.
  chartEl.addEventListener("keydown", function (e) {
    var col = e.target.closest("[data-month]");
    if (!col) return;
    var i = Number(col.getAttribute("data-month"));
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      select(i);
    } else if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
      e.preventDefault();
      var next = i + (e.key === "ArrowRight" ? 1 : -1);
      select(next);
      var el = chartEl.querySelector("[data-month=\"" + next + "\"]");
      if (el) el.focus();
    }
  });

  // The box is in millions — "2.5" means £2,500,000 — so a year-end figure is
  // two or three keystrokes. Typing redraws the line live, and the figure is
  // kept so it survives a refresh rather than resetting to nothing.
  if (targetEl) {
    targetEl.addEventListener("input", function () {
      var n = parseFloat(targetEl.value.replace(/[^0-9.]/g, ""));
      target = (isNaN(n) ? 0 : n) * 1000000;
      try { localStorage.setItem(TARGET_STORAGE_KEY, String(target)); } catch (e) { /* storage unavailable */ }
      renderChart();
    });
  }

  renderChart();
  renderInsights();
}
