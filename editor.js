// The entry popup: one "New opportunity" / "Edit project" window with two steps,
// Deal (the Projects columns) and Team (the Assignments columns), saved together.
// It reads and writes through Store, so it only ever touches the same two
// datasets the workbooks hold; revenue is worked out by Calc as you type.
//
// Prototype: Store keeps edits in this browser only. Anything on a page can open
// the popup with a [data-edit-project="<project id>"] button (add data-tab="team"
// to land on the Team step); the New opportunity button is added to the top bar.
(function () {
  if (typeof Store === "undefined" || typeof Calc === "undefined") return;

  var todayISO = Calc.dayToISO(Calc.dayNum(new Date()));
  var overlay, logOverlay;
  var st = { originalKey: null, tab: "deal", dirty: false, reload: false };

  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[c];
    });
  }
  function $(sel, root) { return (root || overlay).querySelector(sel); }
  function $all(sel, root) { return Array.prototype.slice.call((root || overlay).querySelectorAll(sel)); }
  function gbp(n) { return "£" + Math.round(n).toLocaleString("en-GB"); }
  function fmtDate(iso) {
    return new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  }

  // ---- Markup -----------------------------------------------------------------
  function field(f, label, control, extra) {
    return "<div class=\"form-field" + (extra ? " " + extra : "") + "\" data-f=\"" + f + "\">" +
      "<label>" + label + "</label>" + control + "<div class=\"field-error\" role=\"alert\"></div></div>";
  }

  function build() {
    overlay = document.createElement("div");
    overlay.className = "modal-overlay";
    overlay.hidden = true;
    overlay.innerHTML =
      "<div class=\"modal modal-editor\" role=\"dialog\" aria-modal=\"true\" aria-labelledby=\"ed-title\">" +
        "<h2 id=\"ed-title\">New opportunity</h2>" +
        "<div class=\"ed-flash\" id=\"ed-flash\" hidden></div>" +
        "<div class=\"ed-tabs\" role=\"tablist\">" +
          "<button type=\"button\" role=\"tab\" data-tab=\"deal\" class=\"ed-tab active\">1 · Deal<span class=\"ed-dot\" hidden></span></button>" +
          "<button type=\"button\" role=\"tab\" data-tab=\"team\" class=\"ed-tab\">2 · Team<span class=\"ed-tab-count\"></span><span class=\"ed-dot\" hidden></span></button>" +
        "</div>" +
        "<form id=\"ed-form\" novalidate>" +
          "<section data-pane=\"deal\" class=\"ed-pane\">" +
            "<div class=\"ed-grid\">" +
              field("account", "Client", "<select id=\"ed-account-select\"></select><input type=\"text\" id=\"ed-account\" placeholder=\"New client name\" autocomplete=\"off\" hidden>") +
              field("name", "Project name", "<input type=\"text\" id=\"ed-name\" autocomplete=\"off\">") +
              field("status", "Status", "<select id=\"ed-status\"><option>Active</option><option>Confirmed</option><option>Pipeline</option><option>Lost</option></select>") +
              field("stage", "Stage", "<select id=\"ed-stage\"><option value=\"50\">Proposal</option><option value=\"70\">Tentative</option><option value=\"90\">Verbal agreement</option></select>") +
              field("probability", "Probability of winning (%)", "<input type=\"number\" id=\"ed-prob\" min=\"0\" max=\"100\" step=\"5\">") +
              field("lostReason", "Why was it lost?", "<input type=\"text\" id=\"ed-lost\" placeholder=\"For example: price, went with a competitor, cancelled\" autocomplete=\"off\">", "span-2") +
              field("start", "Start date", "<input type=\"date\" id=\"ed-start\">") +
              field("end", "End date", "<input type=\"date\" id=\"ed-end\">") +
              field("feeType", "Fee type",
                "<div class=\"seg\" role=\"radiogroup\">" +
                  "<label><input type=\"radio\" name=\"ed-fee\" value=\"T&M\"><span>T&amp;M</span></label>" +
                  "<label><input type=\"radio\" name=\"ed-fee\" value=\"Fixed Fee\"><span>Fixed Fee</span></label>" +
                "</div>") +
              field("fixedFee",
                "<span id=\"ed-fee-label\">Total fee</span>",
                "<div class=\"money-input\" id=\"ed-fee-input\"><span>£</span><input type=\"number\" id=\"ed-fixed\" min=\"0\" step=\"1000\"></div>" +
                "<p class=\"field-static\" id=\"ed-fee-static\"></p>") +
            "</div>" +
          "</section>" +
          "<section data-pane=\"team\" class=\"ed-pane\" hidden>" +
            "<div class=\"ed-team-head\"><span>Person or role</span><span>Start</span><span>End</span>" +
              "<span class=\"col-rate\">Day rate (£)</span><span class=\"col-total\">Revenue</span><span></span></div>" +
            "<div id=\"ed-rows\"></div>" +
            "<button type=\"button\" class=\"btn btn-small\" id=\"ed-add\">+ Add person</button>" +
            "<div class=\"ed-summary\" id=\"ed-summary\"></div>" +
            "<p class=\"ed-pricing-link\"><a href=\"pricing.html\" target=\"_blank\" rel=\"noopener\">Open the pricing calculator</a> to try rates before you enter them. Nothing from it is saved.</p>" +
          "</section>" +
          "<div class=\"modal-actions\">" +
            "<button type=\"button\" class=\"link-btn danger\" id=\"ed-delete\" hidden>Delete project</button>" +
            "<button type=\"button\" class=\"btn\" id=\"ed-cancel\">Cancel</button>" +
            "<button type=\"button\" class=\"btn\" id=\"ed-next\">Next: Team →</button>" +
            "<button type=\"button\" class=\"btn\" id=\"ed-save-another\">Save and add another</button>" +
            "<button type=\"submit\" class=\"btn primary\" id=\"ed-save\">Save</button>" +
          "</div>" +
        "</form>" +
      "</div>";
    document.body.appendChild(overlay);

    $("#ed-form").addEventListener("submit", function (e) {
      e.preventDefault();
      save(false);
    });
    $("#ed-cancel").addEventListener("click", requestClose);
    $("#ed-next").addEventListener("click", function () { showTab("team"); });
    $("#ed-save-another").addEventListener("click", function () { save(true); });
    $("#ed-add").addEventListener("click", function () { addRow(null, true); });
    $("#ed-delete").addEventListener("click", remove);
    $all(".ed-tab").forEach(function (b) {
      b.addEventListener("click", function () { showTab(b.getAttribute("data-tab")); });
    });
    overlay.addEventListener("input", onInput);
    overlay.addEventListener("change", onInput);
    overlay.addEventListener("keydown", onKey);
    $("#ed-rows").addEventListener("click", function (e) {
      var rm = e.target.closest(".ed-remove");
      if (!rm) return;
      rm.closest(".ed-row").remove();
      st.dirty = true;
      refresh();
    });
  }

  // ---- Reading the form -------------------------------------------------------
  function feeType() {
    var r = $("input[name=\"ed-fee\"]:checked");
    return r ? r.value : "T&M";
  }
  function numOrNull(v) { return v === "" || v == null || isNaN(Number(v)) ? null : Number(v); }

  function readDeal() {
    var status = $("#ed-status").value, fee = feeType(), prob = numOrNull($("#ed-prob").value);
    return {
      account: $("#ed-account").value.trim(),
      name: $("#ed-name").value.trim(),
      status: status,
      probability: status === "Pipeline" && prob != null ? prob / 100 : null,
      lostReason: status === "Lost" ? ($("#ed-lost").value.trim() || null) : null,
      start: $("#ed-start").value || null,
      end: $("#ed-end").value || null,
      feeType: fee,
      fixedFee: fee === "Fixed Fee" ? numOrNull($("#ed-fixed").value) : null,
    };
  }

  // Rows as saved: a date the user left following the deal is stored blank, so
  // it keeps following the project's dates.
  function readRows(deal) {
    return $all(".ed-row").map(function (row) {
      var s = $(".r-start", row).value, e = $(".r-end", row).value;
      var rate = numOrNull($(".r-rate", row).value);
      return {
        who: $(".r-who", row).value,
        start: !s || s === deal.start ? null : s,
        end: !e || e === deal.end ? null : e,
        rate: deal.feeType === "T&M" ? rate : null,
      };
    });
  }

  // ---- Team rows --------------------------------------------------------------
  function personOptions() {
    var people = Store.rawPeople().filter(function (p) { return !p.end || p.end >= todayISO; })
      .sort(function (a, b) { return a.name.localeCompare(b.name); });
    return "<option value=\"\">Choose…</option>" +
      "<optgroup label=\"People\">" + people.map(function (p) {
        return "<option value=\"" + esc(p.name) + "\">" + esc(p.name) + " — " + esc(p.level) + "</option>";
      }).join("") + "</optgroup>" +
      "<optgroup label=\"Roles, not yet named\">" + LEVEL_ORDER.map(function (l) {
        return "<option value=\"" + esc(l) + " (TBC)\">" + esc(l) + " (TBC)</option>";
      }).join("") + "</optgroup>";
  }

  function addRow(data, focus) {
    var deal = readDeal();
    var rows = $all(".ed-row");
    var prev = rows.length ? rows[rows.length - 1] : null;
    var el = document.createElement("div");
    el.className = "ed-row";
    el.innerHTML =
      "<div class=\"col-who\"><select class=\"r-who\" aria-label=\"Person or role\">" + personOptions() + "</select></div>" +
      "<div class=\"col-start\"><input type=\"date\" class=\"r-start\" aria-label=\"Start\"></div>" +
      "<div class=\"col-end\"><input type=\"date\" class=\"r-end\" aria-label=\"End\"></div>" +
      "<div class=\"col-rate\"><input type=\"number\" class=\"r-rate\" min=\"0\" step=\"50\" aria-label=\"Day rate\"></div>" +
      "<div class=\"col-total r-total\"></div>" +
      "<button type=\"button\" class=\"link-btn danger ed-remove\" aria-label=\"Remove this person\">✕</button>" +
      "<div class=\"ed-row-price\"></div>" +
      "<div class=\"ed-row-note\"></div>";
    $("#ed-rows").appendChild(el);

    var who = $(".r-who", el), s = $(".r-start", el), e = $(".r-end", el), rate = $(".r-rate", el);
    if (data) {
      if (data.who && !$all("option", who).some(function (o) { return o.value === data.who; })) {
        who.insertAdjacentHTML("beforeend", "<option value=\"" + esc(data.who) + "\">" + esc(data.who) + "</option>");
      }
      who.value = data.who || "";
      s.value = data.start || deal.start || "";
      e.value = data.end || deal.end || "";
      rate.value = data.rate == null ? "" : data.rate;
      s.dataset.auto = data.start && data.start !== deal.start ? "0" : "1";
      e.dataset.auto = data.end && data.end !== deal.end ? "0" : "1";
    } else {
      // A new row starts like the one above it: same dates, same rate.
      s.value = prev ? $(".r-start", prev).value : deal.start || "";
      e.value = prev ? $(".r-end", prev).value : deal.end || "";
      s.dataset.auto = prev ? $(".r-start", prev).dataset.auto : "1";
      e.dataset.auto = prev ? $(".r-end", prev).dataset.auto : "1";
      if (prev) rate.value = $(".r-rate", prev).value;
      st.dirty = true;
    }
    refresh();
    if (focus) who.focus();
  }

  // ---- Client dropdown and stage ----------------------------------------------
  // Existing clients are a dropdown, so names stay spelled one way; "New client"
  // reveals a text box. #ed-account always holds the value that gets saved.
  function accountNames(extra) {
    var seen = {};
    Store.rawProjects().forEach(function (p) { seen[p.account] = 1; });
    if (extra) seen[extra] = 1;
    return Object.keys(seen).sort();
  }
  function fillAccounts(selected) {
    var sel = $("#ed-account-select"), names = accountNames(selected);
    sel.innerHTML = "<option value=\"\">Choose a client...</option>" + names.map(function (a) {
      return "<option value=\"" + esc(a) + "\">" + esc(a) + "</option>";
    }).join("") + "<option value=\"__new__\">+ New client...</option>";
    sel.value = selected || "";
    $("#ed-account").value = selected || "";
    $("#ed-account").hidden = true;
  }
  function onAccountChange() {
    var sel = $("#ed-account-select"), box = $("#ed-account");
    if (sel.value === "__new__") { box.hidden = false; box.value = ""; box.focus(); }
    else { box.hidden = true; box.value = sel.value; }
  }
  // Stage and probability describe the same thing, so they move together.
  function syncStage(fromProb) {
    var prob = $("#ed-prob"), stage = $("#ed-stage");
    if (fromProb) {
      var v = numOrNull(prob.value);
      stage.value = v == null || v < 70 ? "50" : v < 90 ? "70" : "90";
    } else {
      prob.value = stage.value;
    }
  }

  // ---- Showing things ---------------------------------------------------------
  function weekdays(from, to) {
    if (!from || !to || to < from) return null;
    return Calc.weekdaysBetween(from, to);
  }

  // Warn when a named person is already booked elsewhere in the same dates.
  function overlapNote(who, from, to, ownProjectId) {
    if (!who || / \(TBC\)$/.test(who) || !from) return "";
    var person = getAllPeople().filter(function (p) { return p.name === who; })[0];
    if (!person) return "";
    var hit = ASSIGNMENTS.filter(function (a) {
      return a.personId === person.id && a.projectId !== ownProjectId &&
        a.start <= (to || "9999-12-31") && (!a.end || a.end >= from);
    })[0];
    if (!hit) return "";
    var other = getProjects().filter(function (p) { return p.id === hit.projectId; })[0];
    return "Also on " + (other ? other.client + " – " + other.name : "another project") +
      (hit.end ? " until " + fmtDate(hit.end) : "");
  }

  // ---- Pricing hints ----------------------------------------------------------
  // Shown while you type; never saved. List rate and cost come from the rate card
  // for the financial year the deal starts in.
  function pct(n) { return Math.round(n * 100) + "%"; }

  // One quiet line under a T&M row: list rate, how far the typed rate is from it, margin.
  function priceLine(who, rate, days, card) {
    if (!card || !who) return "";
    var g = RateCard.gradeOf(who, Store.rawPeople());
    if (!g) return "No rate card entry for this grade";
    var list = card.rate(g), cost = card.cost(g), bits = [];
    if (list != null) {
      var s = "List " + gbp(list);
      if (rate > 0 && rate !== list) s += " (" + pct(Math.abs(list - rate) / list) + (rate < list ? " below)" : " above)");
      bits.push(s);
    } else bits.push("No list rate for " + g);
    if (rate > 0 && cost != null) {
      bits.push("margin " + pct((rate - cost) / rate));
      if (days != null) bits.push("cost " + gbp(cost * days));
    }
    return bits.join(" · ");
  }

  // Whole-deal cost and margin. T&M: revenue is the calculated total. Fixed Fee:
  // the typed fee against the cost of the team's days.
  function marginSummary(deal, value, card) {
    if (!card) return "";
    var people = Store.rawPeople(), cost = 0, skipped = 0, any = false;
    readRows(deal).forEach(function (r, i) {
      if (!r.who) return;
      var row = $all(".ed-row")[i];
      var days = weekdays($(".r-start", row).value, $(".r-end", row).value);
      var g = RateCard.gradeOf(r.who, people), c = g ? card.cost(g) : null;
      if (c == null || days == null) { skipped++; return; }
      cost += c * days; any = true;
    });
    var revenue = deal.feeType === "Fixed Fee" ? (deal.fixedFee || 0) : value;
    if (!any || !(revenue > 0)) return "";
    var out = "Team cost " + gbp(cost) + " · <strong>margin " + pct((revenue - cost) / revenue) + "</strong>";
    if (skipped) out += " (" + skipped + (skipped === 1 ? " row" : " rows") + " without a cost left out)";
    out += " · " + card.fy + " rates" + (card.fallback ? " (no " + card.want + " card yet)" : "");
    return out;
  }

  function refresh() {
    var deal = readDeal();
    var fixed = deal.feeType === "Fixed Fee";

    $("[data-f=probability]").hidden = deal.status !== "Pipeline";
    $("[data-f=stage]").hidden = deal.status !== "Pipeline";
    $("[data-f=lostReason]").hidden = deal.status !== "Lost";
    $("#ed-fee-label").textContent = fixed ? "Fixed fee total" : "Total fee";
    $("#ed-fee-input").hidden = !fixed;
    $("#ed-fee-static").hidden = fixed;
    $("[data-pane=team]").classList.toggle("is-fixed", fixed);

    // Rows follow the deal's dates until someone sets their own.
    $all(".ed-row").forEach(function (row) {
      var s = $(".r-start", row), e = $(".r-end", row);
      if (s.dataset.auto === "1") s.value = deal.start || "";
      if (e.dataset.auto === "1") e.value = deal.end || "";
    });

    // A person can only be on a project once, so those already chosen are greyed out elsewhere.
    var chosen = $all(".r-who").map(function (s) { return s.value; });
    var projectId = null;
    if (st.originalKey) {
      var own = getProjects().concat(getLostProjects()).filter(function (p) { return p.key === st.originalKey; })[0];
      projectId = own ? own.id : null;
    }
    var rows = readRows(deal);
    var card = typeof RateCard === "undefined" ? null : RateCard.at(deal.start || todayISO);
    $all(".ed-row").forEach(function (row, i) {
      var sel = $(".r-who", row);
      $all("option", sel).forEach(function (o) {
        o.disabled = !!o.value && !/ \(TBC\)$/.test(o.value) && o.value !== sel.value && chosen.indexOf(o.value) !== -1;
      });
      var from = $(".r-start", row).value, to = $(".r-end", row).value;
      var days = weekdays(from, to), rate = numOrNull($(".r-rate", row).value);
      $(".r-total", row).textContent = !fixed && days != null && rate > 0
        ? days + "d × " + gbp(rate) + " = " + gbp(days * rate) : "";
      var note = $(".ed-row-note", row);
      if (!note.classList.contains("is-error")) note.textContent = overlapNote(sel.value, from, to, projectId);
      $(".ed-row-price", row).textContent = fixed ? "" : priceLine(sel.value, rate, days, card);
    });

    // Summary: the same calculation the dashboard uses.
    var preview = null;
    if (deal.start && deal.end && deal.end >= deal.start) {
      preview = Calc.previewProject({
        account: deal.account || "–", name: deal.name || "–", status: deal.status === "Pipeline" ? "Pipeline" : "Active",
        probability: deal.status === "Pipeline" ? (deal.probability == null ? 0.5 : deal.probability) : null,
        start: deal.start, end: deal.end, feeType: deal.feeType, fixedFee: deal.fixedFee,
      }, rows.filter(function (r) { return r.who; }), Store.rawPeople());
    }
    var value = preview ? preview.value : 0;
    var named = rows.filter(function (r) { return r.who && !/ \(TBC\)$/.test(r.who); }).length;
    var roles = rows.filter(function (r) { return / \(TBC\)$/.test(r.who); }).length;

    $("#ed-fee-static").textContent = rows.length
      ? "Calculated from the team: " + gbp(value)
      : "Calculated from the team once people are added.";

    var lines = [];
    if (fixed) {
      lines.push("<strong>" + gbp(deal.fixedFee || 0) + "</strong> fixed fee");
      if (preview && preview.schedule.length > 1) {
        var monthly = Math.max.apply(null, preview.schedule.map(function (g) { return g.amount; }));
        lines.push("About " + gbp(monthly) + " a month, spread evenly (30/360), part months pro-rated");
      }
    } else {
      lines.push("<strong>" + gbp(value) + "</strong> total from " + (rows.length === 1 ? "1 row" : rows.length + " rows"));
    }
    lines.push(named + (named === 1 ? " person" : " people") + (roles ? " and " + roles + (roles === 1 ? " open role" : " open roles") : ""));
    var m = marginSummary(deal, value, card);
    if (m) lines.push(m);
    $("#ed-summary").innerHTML = rows.length
      ? lines.join(" · ")
      : "No one assigned yet. You can save now and add people later.";

    $(".ed-tab-count").textContent = rows.length ? " (" + rows.length + ")" : "";
    $("#ed-next").hidden = st.tab !== "deal";
    $("#ed-save-another").hidden = !!st.originalKey;
  }

  function showTab(tab) {
    st.tab = tab;
    $all(".ed-tab").forEach(function (b) { b.classList.toggle("active", b.getAttribute("data-tab") === tab); });
    $all(".ed-pane").forEach(function (p) { p.hidden = p.getAttribute("data-pane") !== tab; });
    refresh();
    if (tab === "team" && !$all(".ed-row").length) addRow(null, true);
  }

  // ---- Validation display -----------------------------------------------------
  function clearErrors() {
    $all(".form-field.has-error").forEach(function (f) { f.classList.remove("has-error"); });
    $all(".field-error").forEach(function (m) { m.textContent = ""; });
    $all(".ed-row .has-error").forEach(function (c) { c.classList.remove("has-error"); });
    $all(".ed-row-note").forEach(function (n) { n.classList.remove("is-error"); n.textContent = ""; });
    $all(".ed-dot").forEach(function (d) { d.hidden = true; });
  }

  function showErrors(errors) {
    errors.forEach(function (er) {
      if (er.tab === "deal") {
        var f = $("[data-f=" + er.field + "]");
        if (f && !f.classList.contains("has-error")) {
          f.classList.add("has-error");
          $(".field-error", f).textContent = er.message;
        }
      } else {
        var row = $all(".ed-row")[er.row];
        if (!row) return;
        var cls = { who: ".col-who", start: ".col-start", end: ".col-end", rate: ".col-rate" }[er.field];
        if (cls) $(cls, row).classList.add("has-error");
        var note = $(".ed-row-note", row);
        if (!note.classList.contains("is-error")) { note.classList.add("is-error"); note.textContent = er.message; }
      }
    });
    ["deal", "team"].forEach(function (t) {
      var bad = errors.some(function (er) { return er.tab === t; });
      $(".ed-tab[data-tab=" + t + "] .ed-dot").hidden = !bad;
    });
  }

  // ---- Actions ----------------------------------------------------------------
  function otherKeys() {
    return Store.rawProjects().map(Store.keyOf).filter(function (k) { return k !== st.originalKey; });
  }

  function save(addAnother) {
    clearErrors();
    var deal = readDeal(), rows = readRows(deal);
    var errors = Calc.validateProject(deal, rows, { people: Store.rawPeople(), otherKeys: otherKeys() });
    if (errors.length) {
      showErrors(errors);
      var first = errors.filter(function (e) { return e.tab === st.tab; })[0] || errors[0];
      if (first.tab !== st.tab) showTab(first.tab);
      var target = first.tab === "deal"
        ? $("[data-f=" + first.field + "] input, [data-f=" + first.field + "] select")
        : $all(".ed-row")[first.row] && $(".r-" + first.field, $all(".ed-row")[first.row]);
      if (target) target.focus();
      return;
    }
    Store.saveProject(st.originalKey, deal, rows);
    st.dirty = false;
    st.reload = true;
    if (addAnother) {
      var flash = $("#ed-flash");
      flash.textContent = "Saved " + deal.account + " – " + deal.name + ". Add the next one:";
      flash.hidden = false;
      reset({ account: deal.account });
    } else {
      location.reload();
    }
  }

  function remove() {
    if (!st.originalKey) return;
    if (!confirm("Delete " + st.originalKey + " and its team? This can't be undone.")) return;
    Store.removeProject(st.originalKey);
    location.reload();
  }

  function requestClose() {
    if (st.dirty && !confirm("Discard your changes?")) return;
    overlay.hidden = true;
    document.body.classList.remove("modal-open");
    if (st.reload) location.reload();
  }

  function onInput(e) {
    st.dirty = true;
    var t = e.target;
    if (t.id === "ed-account-select") onAccountChange();
    if (t.id === "ed-stage") syncStage(false);
    if (t.id === "ed-prob") syncStage(true);
    if (t.classList && (t.classList.contains("r-start") || t.classList.contains("r-end"))) t.dataset.auto = "0";
    var f = t.closest(".form-field");
    if (f) f.classList.remove("has-error");
    var cell = t.closest(".has-error");
    if (cell) cell.classList.remove("has-error");
    refresh();
  }

  function onKey(e) {
    if (e.key === "Escape") { e.preventDefault(); requestClose(); return; }
    // Enter on the last field of the last row adds another person, so a team can be typed in without the mouse.
    if (e.key === "Enter" && e.target.classList.contains("r-rate")) {
      e.preventDefault();
      var rows = $all(".ed-row");
      if (e.target.closest(".ed-row") === rows[rows.length - 1]) addRow(null, true);
      else $(".r-who", e.target.closest(".ed-row").nextElementSibling).focus();
    }
  }

  // ---- Opening ----------------------------------------------------------------
  function reset(keep) {
    clearErrors();
    $("#ed-rows").innerHTML = "";
    fillAccounts(keep && keep.account || "");
    $("#ed-name").value = "";
    $("#ed-status").value = "Pipeline";
    $("#ed-prob").value = 50;
    $("#ed-stage").value = "50";
    $("#ed-lost").value = "";
    $("#ed-start").value = "";
    $("#ed-end").value = "";
    $("#ed-fixed").value = "";
    $("input[name=\"ed-fee\"][value=\"T&M\"]").checked = true;
    st.originalKey = null;
    st.dirty = false;
    $("#ed-title").textContent = "New opportunity";
    $("#ed-delete").hidden = true;
    showTab("deal");
    $("#ed-account-select").focus();
  }

  function open(opts) {
    opts = opts || {};
    if (!overlay) build();
    $("#ed-flash").hidden = true;
    st.reload = false;
    reset();

    if (opts.key) {
      var p = Store.project(opts.key);
      if (p) {
        st.originalKey = opts.key;
        $("#ed-title").textContent = "Edit " + p.name;
        fillAccounts(p.account);
        $("#ed-name").value = p.name;
        $("#ed-status").value = p.status;
        $("#ed-prob").value = p.probability == null ? "" : Math.round(p.probability * 100);
        syncStage(true);
        $("#ed-lost").value = p.lostReason || "";
        $("#ed-start").value = p.start || "";
        $("#ed-end").value = p.end || "";
        $("#ed-fixed").value = p.fixedFee == null ? "" : p.fixedFee;
        $("input[name=\"ed-fee\"][value=\"" + p.feeType + "\"]").checked = true;
        Store.assignmentsFor(opts.key).forEach(function (a) { addRow(a, false); });
        $("#ed-delete").hidden = false;
        st.dirty = false;
        refresh();
      }
    }
    overlay.hidden = false;
    document.body.classList.add("modal-open");
    showTab(opts.tab === "team" ? "team" : "deal");
    if (!opts.key) $("#ed-account-select").focus();
    st.dirty = false;
  }

  // ---- Prototype banner, change log, entry points ------------------------------
  function showLog() {
    if (!logOverlay) {
      logOverlay = document.createElement("div");
      logOverlay.className = "modal-overlay";
      logOverlay.hidden = true;
      document.body.appendChild(logOverlay);
      logOverlay.addEventListener("click", function (e) {
        if (e.target === logOverlay || e.target.id === "log-close") logOverlay.hidden = true;
      });
    }
    var log = Store.log();
    logOverlay.innerHTML = "<div class=\"modal modal-wide\"><h2>Change log</h2>" +
      "<p class=\"card-subtitle\">Kept in this browser only. In the live version this would record who made each change.</p>" +
      (log.length ? "<ul class=\"change-log\">" + log.map(function (l) {
        return "<li><span class=\"muted-note\">" + new Date(l.when).toLocaleString("en-GB") + "</span> " +
          "<strong>" + esc(l.action) + "</strong> " + esc(l.project) + (l.detail ? " — " + esc(l.detail) : "") + "</li>";
      }).join("") + "</ul>" : "<p class=\"empty-state\">No changes yet</p>") +
      "<div class=\"modal-actions\"><button type=\"button\" class=\"btn primary\" id=\"log-close\">Close</button></div></div>";
    logOverlay.hidden = false;
  }

  function init() {
    var content = document.querySelector(".content");
    if (content) {
      var banner = document.createElement("div");
      banner.className = "proto-banner";
      banner.innerHTML = "<span><strong>Prototype.</strong> Changes are saved in this browser only, not shared.</span>" +
        "<span><button type=\"button\" class=\"link-btn\" id=\"proto-log\">Change log</button>" +
        "<button type=\"button\" class=\"link-btn\" id=\"proto-reset\">Reset demo data</button></span>";
      content.insertBefore(banner, content.firstChild);
      document.getElementById("proto-log").addEventListener("click", showLog);
      document.getElementById("proto-reset").addEventListener("click", function () {
        if (confirm("Put the demo data back to how it started? Your changes will be lost.")) { Store.reset(); location.reload(); }
      });
    }

    var actions = document.querySelector(".topbar-actions");
    if (actions) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "btn primary";
      btn.textContent = "+ New opportunity";
      btn.addEventListener("click", function () { open(); });
      actions.appendChild(btn);
    }

    document.addEventListener("click", function (e) {
      var b = e.target.closest("[data-edit-project]");
      if (!b) return;
      var id = b.getAttribute("data-edit-project");
      var p = getProjects().concat(getLostProjects()).filter(function (x) { return x.id === id; })[0];
      if (p) open({ key: p.key, tab: b.getAttribute("data-tab") });
    });
  }

  window.Editor = { open: open };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init); else init();
})();
