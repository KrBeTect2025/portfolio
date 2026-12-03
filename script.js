// Lakeside: everything that moves or reads data. Without this file every word and link still shows;
// only the landscape, the calendar, the pull request list, the moving toolkit rows, the footer's
// effects and the command menu need it. scenes.js (loaded first) draws the landscape.
(function () {
  "use strict";
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var root = document.documentElement;
  var reduced = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
  var still = root.classList.contains("still");
  var isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var clamp = function (x, a, b) { return x < a ? a : x > b ? b : x; };
  var smooth = function (a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
  function motionOn() { return !still; }

  /* ---------- the landscape, its season and the scroll ---------- */
  // Every visit opens in a random season (never the same one twice in a row) and keeps it while you
  // scroll. The season button turns the landscape, the strip's colour and the accent to the next one.
  var wide = window.matchMedia ? matchMedia("(min-width: 761px)") : { matches: true };
  if (window.Scenes) Scenes.setMotion(!still);
  var world = window.Scenes ? Scenes.world($("#world")) : null;
  // The ending's picture: northern lights over mountains.
  // Wide screens: it lies over the landscape, fixed, and fades in on the spot, so one becomes the
  // other. Phones: it is in the page, behind the ending.
  var auroraEl = $("#aurora");
  function placeAurora() {
    var ending = $("#contact"), veilEl = $("#veil");
    if (wide.matches) veilEl.parentNode.insertBefore(auroraEl, veilEl.nextSibling);
    else ending.insertBefore(auroraEl, ending.firstChild);
    auroraEl.style.opacity = ""; auroraEl.style.visibility = "";
  }
  placeAurora();
  if (wide.addEventListener) wide.addEventListener("change", function () { placeAurora(); queueJourney(); });
  var aurora = window.Scenes ? Scenes.aurora($("#aurora")) : null;
  var STAGES = window.Scenes ? Scenes.stages : [];
  var strip = $("#main"), veil = $("#veil"), contact = $("#contact"), progress = $("#progress");
  function mixHex(a, b, t) {
    return "rgb(" + [0, 1, 2].map(function (i) { return Math.round((a[i] + (b[i] - a[i]) * t) * 255); }).join(" ") + ")";
  }
  var season = 0, turning = false, again = false, seasonBtn = $("#seasonBtn");
  var shownLook = "";
  function showSeason(a, b, t) {
    if (!STAGES.length) return;
    if (world) world.setSeason(a, b, t);
    // recolouring the page is the costly part, so it follows in four steps, panel and accent together
    var q = Math.round(t * 4) / 4, look = a + "," + b + "," + q;
    if (look === shownLook) return;
    shownLook = look;
    root.style.setProperty("--panel", mixHex(STAGES[a].panel, STAGES[b].panel, q));
    root.style.setProperty("--accent", mixHex(STAGES[a].accent, STAGES[b].accent, q));
  }
  function nameSeason() {
    var now = STAGES[season].name, next = STAGES[(season + 1) % STAGES.length].name;
    root.setAttribute("data-season", now.toLowerCase());
    $("#seasonName").textContent = now; $("#stageName").textContent = now;
    seasonBtn.setAttribute("aria-label", "Season: " + now + ". Change to " + next);
    try { localStorage.setItem("season", now); } catch (e) {}
  }
  function nextSeason() {
    if (turning) { again = true; return; } // a click during a change is done right after it
    var from = season, start = 0, LONG = 1800;
    season = (season + 1) % STAGES.length;
    nameSeason();
    if (!motionOn()) { showSeason(season, season, 0); return; }
    turning = true;
    requestAnimationFrame(function step(now) {
      if (!start) start = now;
      var t = motionOn() ? clamp((now - start) / LONG, 0, 1) : 1;
      showSeason(from, season, smooth(0, 1, t));
      if (t < 1) { requestAnimationFrame(step); return; }
      showSeason(season, season, 0);
      turning = false;
      if (again) { again = false; nextSeason(); }
    });
  }
  if (STAGES.length) {
    var last = null, pool = STAGES.map(function (q, i) { return i; });
    try { last = localStorage.getItem("season"); } catch (e) {}
    pool = pool.filter(function (i) { return STAGES[i].name !== last; });
    season = pool[Math.floor(Math.random() * pool.length)];
    showSeason(season, season, 0); nameSeason();
    seasonBtn.hidden = false;
    seasonBtn.addEventListener("click", nextSeason);
  }
  var journeyQueued = false;
  function journey() {
    journeyQueued = false;
    var vh = window.innerHeight, sy = window.scrollY;
    // Wide screens: the landscape is dimmed a little for reading, and rests once the aurora starts to cover it.
    var cr = contact.getBoundingClientRect();
    var dim = wide.matches ? 0.34 + 0.36 * smooth(vh, vh * 0.6, cr.top) : 0;
    var merged = wide.matches ? smooth(vh * 0.98, vh * 0.42, cr.top) : 1;
    veil.style.setProperty("--veil", dim.toFixed(3));
    // the reading line stops where the ending starts
    progress.style.clipPath = "inset(0 0 " + Math.round(clamp(vh - cr.top, 0, vh)) + "px 0)";
    var maxY = document.documentElement.scrollHeight - vh;
    progress.style.setProperty("--prog", (maxY > 0 ? clamp(sy / maxY, 0, 1) : 0).toFixed(4));
    if (world) {
      world.pause(wide.matches && merged > 0); // only one picture moves at a time
      if (!motionOn()) world.draw();
    }
    // The ending builds up from the moment it enters the screen until the page ends.
    if (aurora) {
      var atBottom = window.innerHeight + sy >= document.documentElement.scrollHeight - 2;
      var come = clamp((vh - cr.top) / Math.min(cr.height, vh * 1.5), 0, 1);
      aurora.setProgress(atBottom ? 1 : wide.matches ? Math.min(1, come * 1.6) : come);
      if (wide.matches) { auroraEl.style.opacity = merged.toFixed(3); auroraEl.style.visibility = merged > 0 ? "visible" : "hidden"; }
      aurora.pause(wide.matches && merged <= 0);
    }
  }
  function queueJourney() { if (!journeyQueued) { journeyQueued = true; requestAnimationFrame(journey); } }
  journey();
  window.addEventListener("scroll", queueJourney, { passive: true });
  window.addEventListener("resize", queueJourney);
  window.addEventListener("load", queueJourney);

  /* ---------- clock: the time in Bengaluru ---------- */
  var clock = $("#clock");
  var fmt = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Kolkata" });
  function tick() { clock.textContent = fmt.format(new Date()); }
  tick(); setInterval(tick, 10000);

  /* ---------- motion: Pause / Play, remembered ---------- */
  var motionBtn = $("#motionToggle");
  function setMotion(on, save) {
    still = !on;
    root.classList.toggle("still", still); root.classList.toggle("moving", !still);
    if (window.Scenes) Scenes.setMotion(on);
    motionBtn.textContent = on ? "Pause animation" : "Play animation";
    if (save) { try { localStorage.setItem("motion", on ? "on" : "off"); } catch (e) {} }
    if (!on) finishEffects();
    if (typeof motes !== "undefined" && motes) motes.run();
    updateWordmark();
    startHints();
  }
  if (!reduced) {
    motionBtn.hidden = false;
    motionBtn.textContent = still ? "Play animation" : "Pause animation";
    motionBtn.addEventListener("click", function () { setMotion(still, true); });
  }

  /* ---------- the index: which section is being read ---------- */
  var indexLinks = $$(".index a");
  var sections = indexLinks.map(function (a) { return $(a.getAttribute("href")); });
  var current = -1;
  function spy() {
    var line = window.innerHeight * 0.42, found = 0;
    sections.forEach(function (s, i) { if (s && s.getBoundingClientRect().top <= line) found = i; });
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4) found = sections.length - 1;
    if (found !== current) {
      current = found;
      indexLinks.forEach(function (a, i) { if (i === found) a.setAttribute("aria-current", "true"); else a.removeAttribute("aria-current"); });
    }
  }
  var spyQueued = false;
  window.addEventListener("scroll", function () { if (!spyQueued) { spyQueued = true; requestAnimationFrame(function () { spyQueued = false; spy(); }); } }, { passive: true });
  spy();
  // The rails step aside over the ending, where the landscape has the screen to itself.
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (en) { root.classList.toggle("at-end", en[0].isIntersecting); }, { threshold: 0.3 }).observe(contact);
  }

  /* ---------- GitHub calendar ---------- */
  var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  function dayText(d) {
    var dt = new Date(d.date + "T00:00:00");
    var when = dt.getDate() + " " + MONTHS[dt.getMonth()] + " " + dt.getFullYear();
    return (d.count === 0 ? "No contributions" : d.count + (d.count === 1 ? " contribution" : " contributions")) + " on " + when;
  }
  // The current run of days with contributions; today counts only once it has one, so the morning
  // before the first commit does not break the streak.
  function streaks(days) {
    var longest = 0, run = 0, i, cur = 0;
    days.forEach(function (d) { run = d.count > 0 ? run + 1 : 0; longest = Math.max(longest, run); });
    i = days.length - 1;
    if (i >= 0 && days[i].count === 0) i--;
    while (i >= 0 && days[i].count > 0) { cur++; i--; }
    return { current: cur, longest: longest };
  }
  function drawCalendar(data) {
    var weeks = data.weeks || [];
    if (!weeks.length) return;
    var cal = $("#cal"), scroll = $("#calScroll"), wrap = $("#calWrap"), grid = $("#calGrid"), months = $("#calMonths");
    var tip = $("#calTip"), ring = $("#calRing"), live = $("#calLive");
    cal.hidden = false; $("#calNote").hidden = true;
    var days = [], html = "";
    weeks.forEach(function (w, wi) {
      // the first week can start mid-week: pad it so rows stay Sunday..Saturday
      if (wi === 0) for (var p = 0; p < 7 - w.length; p++) html += '<i class="pad"></i>';
      w.forEach(function (d) { days.push(d); html += '<i class="l' + (d.level || 0) + '" data-i="' + (days.length - 1) + '" style="--c:' + wi + '"></i>'; });
    });
    grid.innerHTML = html;
    // fill the squares in as a wave the first time they are seen (not if they are already on screen)
    if (motionOn() && "IntersectionObserver" in window && cal.getBoundingClientRect().top > window.innerHeight) {
      cal.classList.add("pre");
      new IntersectionObserver(function (en, obs) {
        if (!en[0].isIntersecting) return;
        obs.disconnect(); cal.classList.remove("pre"); cal.classList.add("in");
        setTimeout(function () { cal.classList.remove("in"); }, 1400);
      }, { threshold: 0.3 }).observe(cal);
    }
    $("#calTotal").textContent = (data.total || 0).toLocaleString("en-IN");
    $("#calRecent").textContent = days.slice(-30).reduce(function (s, d) { return s + d.count; }, 0).toLocaleString("en-IN");
    var st = streaks(days);
    if (st.current > 0) { $("#calStreak").textContent = st.current; $("#calStreakLabel").textContent = st.current === 1 ? "day streak" : "day streak"; }
    else { $("#calStreak").textContent = st.longest; $("#calStreakLabel").textContent = "longest streak, days"; }
    var pad = 7 - weeks[0].length;
    function fit() {
      var avail = scroll.clientWidth - 4, gap = 2, n = weeks.length;
      var cell = Math.max(9, Math.min(11, Math.floor((avail - (n - 1) * gap) / n)));
      wrap.style.setProperty("--cell", cell + "px");
      // month labels over the first week of each month; one is skipped when the next would start within 3 weeks
      var starts = [], last = -1, step = cell + gap, lab = "";
      weeks.forEach(function (w, wi) {
        var m = new Date(w[w.length - 1].date + "T00:00:00").getMonth();
        if (m !== last) { starts.push([wi, m]); last = m; }
      });
      starts.forEach(function (s, k) {
        var next = starts[k + 1];
        if ((next && next[0] - s[0] < 3) || (!next && n - s[0] < 3)) return;
        lab += '<span style="left:' + (s[0] * step) + 'px">' + MONTHS[s[1]] + "</span>";
      });
      months.innerHTML = lab;
      if (wrap.offsetWidth > scroll.clientWidth) scroll.scrollLeft = scroll.scrollWidth; // phones: start at the latest week
    }
    fit(); window.addEventListener("resize", fit);
    var tipTimer = 0;
    function show(cellEl, announce) {
      var d = days[+cellEl.getAttribute("data-i")];
      var r = cellEl.getBoundingClientRect(), c = cal.getBoundingClientRect();
      tip.textContent = dayText(d);
      var half = tip.offsetWidth / 2 + 2;
      tip.style.left = clamp(r.left - c.left + r.width / 2, half, c.width - half) + "px";
      tip.style.top = (r.top - c.top - 8) + "px";
      tip.classList.add("on");
      var w = wrap.getBoundingClientRect();
      ring.style.left = (r.left - w.left - 2) + "px"; ring.style.top = (r.top - w.top - 2) + "px";
      if (announce) live.textContent = dayText(d);
    }
    grid.addEventListener("pointerover", function (e) { var t = e.target.closest("i[data-i]"); if (!t) return; clearTimeout(tipTimer); show(t); });
    grid.addEventListener("pointerleave", function () { tipTimer = setTimeout(function () { tip.classList.remove("on"); }, 120); });
    // keyboard: one tab stop; arrows move a day (up/down) or a week (left/right)
    var at = days.length - 1;
    scroll.addEventListener("focus", function () { show(grid.children[pad + at], true); });
    scroll.addEventListener("blur", function () { tip.classList.remove("on"); });
    scroll.addEventListener("keydown", function (e) {
      var k = e.key, n = at;
      if (k === "ArrowLeft") n -= 7; else if (k === "ArrowRight") n += 7; else if (k === "ArrowUp") n -= 1; else if (k === "ArrowDown") n += 1;
      else if (k === "Home") n = 0; else if (k === "End") n = days.length - 1; else return;
      e.preventDefault(); at = clamp(n, 0, days.length - 1);
      var el = grid.children[pad + at]; el.scrollIntoView({ block: "nearest", inline: "nearest" }); show(el, true);
    });
    queueJourney();
  }
  fetch("data/contributions.json", { cache: "no-cache" }).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(drawCalendar).catch(function () {});

  /* ---------- open source ---------- */
  var ORG = { amd: "AMD", elastic: "Elastic", opsimate: "OpsiMate", charmbracelet: "Charm", "mne-tools": "MNE", utk2103: "utk2103" };
  var orgName = function (o) { return ORG[o.toLowerCase()] || o; };
  var SHOW = 5, prState = "merged", prAll = false, prs = [];
  function shortDate(iso) { var d = new Date(iso + "T00:00:00"); return d.getDate() + " " + MONTHS[d.getMonth()]; }
  function renderPRs() {
    var list = prs.filter(function (p) { return p.state === prState; });
    var shown = prAll ? list : list.slice(0, SHOW);
    $("#prList").innerHTML = shown.map(function (p) {
      var icon = p.state === "merged" ? '<svg class="ic" role="img" aria-label="Merged"><use href="#i-merge"/></svg>' : '<svg class="ic open" role="img" aria-label="Open"><use href="#i-pr"/></svg>';
      return '<li class="pr"><img class="pr__av" src="data/orgs/' + esc(p.owner.toLowerCase()) + '.png" alt="" width="28" height="28" loading="lazy">' +
        '<div><a class="pr__title" href="' + esc(p.url) + '" target="_blank" rel="noopener" aria-describedby="newTab">' + esc(p.title) + "</a>" +
        '<span class="pr__meta">' + esc(p.repo) + " #" + p.number + '<span class="add">+' + p.additions + '</span><span class="del">&minus;' + p.deletions + "</span></span></div>" +
        '<span class="pr__end"><time datetime="' + esc(p.date) + '">' + shortDate(p.date) + "</time>" + icon + "</span></li>";
    }).join("");
    var more = $("#prMore");
    more.hidden = list.length <= SHOW;
    more.innerHTML = prAll ? "Show fewer" : 'Show all <span>' + list.length + "</span>";
    $("#prPanel").setAttribute("aria-labelledby", prState === "merged" ? "tabMerged" : "tabOpen");
    queueJourney();
  }
  function usePRs(data) {
    prs = (data && data.prs) || [];
    var merged = prs.filter(function (p) { return p.state === "merged"; });
    var counts = { merged: merged.length, open: prs.length - merged.length, gaia: merged.filter(function (p) { return p.repo === "amd/gaia"; }).length };
    $$("[data-count]").forEach(function (el) { var k = el.getAttribute("data-count"); if (k in counts) el.textContent = counts[k]; });
    var by = {};
    merged.forEach(function (p) { by[p.owner] = (by[p.owner] || 0) + 1; });
    var orgs = Object.keys(by).sort(function (a, b) { return by[b] - by[a] || a.localeCompare(b); });
    $("#orgStack").innerHTML = orgs.slice(0, 5).map(function (o) { return '<img src="data/orgs/' + esc(o.toLowerCase()) + '.png" alt="" width="24" height="24">'; }).join("");
    var named = orgs.slice(0, 3).map(function (o) { return "<b>" + esc(orgName(o)) + "</b>"; });
    var rest = orgs.length - named.length;
    $("#orgLine").innerHTML = "Shipped to " + (rest > 0 ? named.join(", ") + " and " + rest + " more" : named.slice(0, -1).join(", ") + (named.length > 1 ? " and " : "") + named[named.length - 1]);
    renderPRs();
  }
  $$(".seg [role=tab]").forEach(function (tab, i, tabs) {
    tab.addEventListener("click", function () {
      prState = tab.getAttribute("data-state"); prAll = false;
      tabs.forEach(function (t) { var on = t === tab; t.setAttribute("aria-selected", on); t.tabIndex = on ? 0 : -1; });
      renderPRs();
    });
    tab.addEventListener("keydown", function (e) {
      if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
      var next = tabs[(i + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length]; next.focus(); next.click();
    });
  });
  $("#prMore").addEventListener("click", function () { prAll = !prAll; renderPRs(); });
  var fallback = null;
  try { fallback = JSON.parse($("#prFallback").textContent); } catch (e) {}
  fetch("data/prs.json", { cache: "no-cache" }).then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(usePRs).catch(function () { usePRs(fallback); });

  /* ---------- toolkit: three rows built from the grouped list ---------- */
  var icon = function (name, cls) { return '<svg class="ic' + (cls ? " " + cls : "") + '" aria-hidden="true"><use href="#i-' + name + '"/></svg>'; };
  var tools = $$("#toolkitList li");
  tools.forEach(function (li) { li.insertAdjacentHTML("afterbegin", icon(li.getAttribute("data-icon") || "dots")); });
  $("#toolkitN").textContent = tools.length;
  var rowHtml = "";
  [1, 2, 3].forEach(function (r) {
    var items = tools.filter(function (li) { return li.getAttribute("data-row") === String(r); });
    var chip = function (li, copy) { return '<span class="chip"' + (copy ? " data-copy" : "") + ">" + icon(li.getAttribute("data-icon") || "dots") + esc(li.textContent.trim()) + "</span>"; };
    rowHtml += '<div class="row"><div class="row__track" style="--dur:' + (items.length * 4.2) + 's">' + items.map(function (li) { return chip(li); }).join("") + items.map(function (li) { return chip(li, true); }).join("") + "</div></div>";
  });
  $("#toolkitRows").innerHTML = rowHtml;

  /* ---------- dialogs ---------- */
  function openDialog(d, from) {
    d._from = from || document.activeElement;
    if (typeof d.showModal === "function") d.showModal(); else d.setAttribute("open", "");
  }
  $$("dialog").forEach(function (d) {
    d.addEventListener("click", function (e) { if (e.target === d) d.close(); }); // a click on the backdrop
    d.addEventListener("close", function () { if (d._from && d._from.focus) d._from.focus(); });
    $$("[data-close]", d).forEach(function (b) { b.addEventListener("click", function () { d.close(); }); });
  });
  var pd = $("#projectDialog");
  $$(".card__open").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var card = btn.closest(".card"), shot = $(".card__shot", card), dots = $(".card__dots", card), name = $("h3", card).textContent;
      $("#pdTitle").textContent = name;
      var media = shot ? '<div class="sheet__media"><img src="' + shot.getAttribute("src") + '" alt="Screenshot of ' + esc(name) + '"></div>'
        : '<div class="sheet__media"><span class="card__dots" style="' + esc(dots.getAttribute("style")) + '"></span></div>';
      var links = $$(".card__links a", card).map(function (a) {
        return '<a class="btn" href="' + esc(a.href) + '" target="_blank" rel="noopener" aria-describedby="newTab">' + esc(a.getAttribute("data-label")) + icon("arrow", "ic--sm") + "</a>";
      }).join("");
      $("#pdBody").innerHTML = media + $(".card__more", card).innerHTML + (links ? '<div class="sheet__links">' + links + "</div>" : "");
      openDialog(pd, btn);
    });
  });
  $("#toolkitAll").addEventListener("click", function () { openDialog($("#toolkitDialog")); });

  /* ---------- the ending: "Say hi." resolves, a light runs round Email me, Krish rises ---------- */
  // Decrypted Text: each visible letter is its own span; the real words are in an .sr twin.
  function Decrypt(el, text, opts) {
    this.el = el; this.text = text; this.pool = opts.pool; this.step = opts.step; this.framesPerLetter = opts.framesPerLetter;
    this.order = opts.order.filter(function (i) { return text[i] !== " "; });
    this.onDone = opts.onDone || function () {};
    this.timer = 0; this.spans = [];
    el.textContent = "";
    for (var i = 0; i < text.length; i++) { var s = document.createElement("span"); s.textContent = text[i]; this.spans.push(s); el.appendChild(s); }
  }
  Decrypt.prototype.show = function (revealed, noise) {
    for (var i = 0; i < this.text.length; i++) {
      var done = this.text[i] === " " || revealed[i];
      this.spans[i].textContent = done ? this.text[i] : noise[i];
      this.spans[i].className = done ? "" : "x x" + (i % 4);
    }
  };
  Decrypt.prototype.noise = function () { var pool = this.pool; return this.text.split("").map(function (c) { return c === " " ? " " : pool[Math.floor(Math.random() * pool.length)]; }); };
  Decrypt.prototype.hold = function (noise) { this.stop(); this.show([], noise.split("")); };
  Decrypt.prototype.finish = function () { this.stop(); this.show(this.text.split("").map(function () { return true; }), []); };
  Decrypt.prototype.stop = function () { clearInterval(this.timer); this.timer = 0; };
  Decrypt.prototype.running = function () { return !!this.timer; };
  Decrypt.prototype.play = function () {
    var self = this, frame = 0;
    this.stop();
    if (!motionOn()) { this.finish(); this.onDone(); return; }
    this.show([], this.noise());
    this.timer = setInterval(function () {
      frame += 1;
      var count = Math.floor(frame / self.framesPerLetter);
      if (count >= self.order.length) { self.finish(); self.onDone(); return; }
      var revealed = [];
      for (var k = 0; k < count; k++) revealed[self.order[k]] = true;
      self.show(revealed, self.noise());
    }, this.step);
  };
  function edgesFirst(n) { var a = [], mid = (n - 1) / 2; for (var i = 0; i < n; i++) a.push(i); return a.sort(function (x, y) { return Math.abs(y - mid) - Math.abs(x - mid); }); }
  var star = $("#star");
  function runStar() { if (!motionOn()) return; star.classList.remove("run"); void star.offsetWidth; star.classList.add("run"); }
  var say = new Decrypt($("#sayText"), "Say hi.", { pool: "·•●#%&*+=<>/01", step: 55, framesPerLetter: 3, order: edgesFirst(7), onDone: runStar });
  var sayWaiting = false;
  // The name scrambles into place once on load, left to right, and again on hover.
  var nameEl = $("#name"), nameText = nameEl.textContent.trim();
  nameEl.innerHTML = '<span class="sr"></span><span aria-hidden="true"></span>';
  nameEl.firstChild.textContent = nameText;
  var name = new Decrypt(nameEl.lastChild, nameText, {
    pool: "ABCDEFGHIJKLNOPQRSTUVXYZabcdefghijklnopqrstuvxyz0123456789#&*+=<>/",
    step: 45, framesPerLetter: 2, order: nameText.split("").map(function (c, i) { return i; })
  });
  if (motionOn()) name.play();
  nameEl.addEventListener("mouseenter", function () { if (motionOn() && !name.running()) name.play(); });
  // The big "Krish" rises scrambled and resolves the same way once it is well in view.
  var wordmark = $("#wordmark"), wmQueued = false, wmWaiting = motionOn();
  var big = new Decrypt(wordmark, "Krish", { pool: "#%&*+=<>/01", step: 55, framesPerLetter: 5, order: [0, 1, 2, 3, 4] });
  big.spans.forEach(function (s, i) { s.style.setProperty("--i", i); });
  if (wmWaiting) big.hold("#%&*#");
  wordmark.addEventListener("mouseenter", function () { if (motionOn() && !big.running() && !wmWaiting) big.play(); });
  function finishEffects() { name.finish(); big.finish(); wmWaiting = false; say.finish(); sayWaiting = false; star.classList.remove("run"); }
  if (motionOn() && "IntersectionObserver" in window) {
    say.hold("•·● ●·•");
    sayWaiting = true;
    new IntersectionObserver(function (entries, obs) {
      if (!entries[0].isIntersecting || !sayWaiting) return;
      sayWaiting = false; obs.disconnect(); say.play();
    }, { threshold: 0.6 }).observe($("#say"));
  }
  $("#say").addEventListener("mouseenter", function () { if (motionOn() && !say.running() && !sayWaiting) say.play(); });

  // The big "Krish" rises letter by letter as it scrolls into view; without motion it is simply up.
  function updateWordmark() {
    wmQueued = false;
    // jumped past "Say hi." (Back to top, End key, a link): show it resolved rather than scrambled
    if (sayWaiting && $("#say").getBoundingClientRect().bottom < 0) { sayWaiting = false; say.finish(); runStar(); }
    if (!motionOn()) { wordmark.style.setProperty("--p", "1"); return; }
    var box = wordmark.getBoundingClientRect();
    var p = clamp((window.innerHeight - box.top) / box.height, 0, 1);
    wordmark.style.setProperty("--p", p.toFixed(3));
    if (wmWaiting && p > 0.6) { wmWaiting = false; big.play(); }
  }
  window.addEventListener("scroll", function () { if (!wmQueued) { wmQueued = true; requestAnimationFrame(updateWordmark); } }, { passive: true });
  window.addEventListener("resize", updateWordmark);
  updateWordmark();

  /* ---------- copy the email address (Status Mark) ---------- */
  var copyBtn = $("#copyEmail"), copyMsg = $("#copyMsg"), copyLive = $("#copyLive");
  var address = ($("#emailLink").getAttribute("href") || "").replace(/^mailto:/, "").split("?")[0];
  var at = address.indexOf("@");
  $("#copyAddr").textContent = at > 0 ? address.slice(0, at) : address;
  if (at > 0) { $("#copyAddr").appendChild(document.createElement("wbr")); $("#copyAddr").appendChild(document.createTextNode(address.slice(at))); }
  copyBtn.hidden = false;
  var copyState = "idle", copyTimer = 0, LABELS = { idle: "Copy", busy: "Copying", done: "Copied", error: "Blocked" };
  function setCopy(state) {
    copyState = state; copyBtn.setAttribute("data-copy", state); copyMsg.textContent = LABELS[state];
    copyLive.textContent = state === "done" ? "Email address copied" : state === "error" ? "Could not copy. The address is " + address : "";
  }
  function legacyCopy(text) { // for pages served without https
    var area = document.createElement("textarea");
    area.value = text; area.setAttribute("readonly", ""); area.style.position = "fixed"; area.style.top = "0"; area.style.opacity = "0";
    document.body.appendChild(area); area.select();
    var ok = false; try { ok = document.execCommand("copy"); } catch (e) {}
    area.remove(); copyBtn.focus();
    return ok ? Promise.resolve() : Promise.reject(new Error("copy failed"));
  }
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) return navigator.clipboard.writeText(text).catch(function () { return legacyCopy(text); });
    return legacyCopy(text);
  }
  copyBtn.addEventListener("click", function () {
    if (copyState === "busy") return;
    setCopy("busy");
    copyText(address).then(function () { finish(true); }, function () { finish(false); });
    function finish(ok) {
      setTimeout(function () { // a short pause, so the spinning arc reads as "working" before the check
        setCopy(ok ? "done" : "error");
        clearTimeout(copyTimer); copyTimer = setTimeout(function () { setCopy("idle"); }, 2400);
      }, motionOn() ? 420 : 0);
    }
  });

  /* ---------- colour play: the card spotlight ---------- */
  $$(".card").forEach(function (card) {
    card.addEventListener("pointermove", function (e) {
      var r = card.getBoundingClientRect();
      card.style.setProperty("--mx", (e.clientX - r.left) + "px"); card.style.setProperty("--my", (e.clientY - r.top) + "px");
    });
  });

  /* ---------- particles: a few loose pixels drifting up the page ---------- */
  // Tiny squares in the palette's colours, faint, rising slowly and swaying; scrolling nudges them
  // as if they sit at different depths. Thirty on wide screens, sixteen on phones; none without motion.
  var motes = (function () {
    var cv = document.createElement("canvas");
    cv.className = "motes"; cv.setAttribute("aria-hidden", "true");
    document.body.appendChild(cv);
    var ctx = cv.getContext("2d"), W = 0, H = 0, list = [], raf = 0, last = 0, lastY = window.scrollY;
    var COLS = ["#a2d46c", "#e9a05a", "#8fc1ec", "#b8a6f2", "#ef9fb6", "#eeece6"];
    function make(anywhere) {
      return { x: Math.random() * W, y: anywhere ? Math.random() * H : H + 8, s: Math.random() < 0.3 ? 3 : 2, c: COLS[Math.floor(Math.random() * COLS.length)],
        a: 0.16 + Math.random() * 0.32, vy: 5 + Math.random() * 9, sw: 4 + Math.random() * 10, ph: Math.random() * 6.283, depth: 0.04 + Math.random() * 0.2 };
    }
    function size() {
      var dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth; H = window.innerHeight;
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var n = W < 760 ? 16 : 30;
      while (list.length < n) list.push(make(true));
      list.length = n;
    }
    function step(now) {
      raf = requestAnimationFrame(step);
      if (now - last < 32) return;
      var dt = last ? Math.min(0.1, (now - last) / 1000) : 0.033, t = now / 1000;
      last = now;
      var dy = window.scrollY - lastY; lastY = window.scrollY;
      dy = clamp(dy, -120, 120);
      ctx.clearRect(0, 0, W, H);
      for (var k = 0; k < list.length; k++) {
        var m = list[k];
        m.y -= m.vy * dt + dy * m.depth;
        if (m.y < -10) list[k] = m = make(false);
        else if (m.y > H + 12) m.y = -8;
        var x = m.x + Math.sin(t * 0.4 + m.ph) * m.sw;
        ctx.globalAlpha = m.a * (0.6 + 0.4 * Math.sin(t * 1.3 + m.ph * 2));
        ctx.fillStyle = m.c;
        ctx.fillRect(Math.round(x), Math.round(m.y), m.s, m.s);
      }
    }
    function run() {
      var go = motionOn() && !document.hidden;
      cv.hidden = !motionOn();
      if (go && !raf) { last = 0; lastY = window.scrollY; raf = requestAnimationFrame(step); }
      if (!go && raf) { cancelAnimationFrame(raf); raf = 0; }
    }
    size(); run();
    window.addEventListener("resize", size);
    document.addEventListener("visibilitychange", run);
    return { run: run };
  })();

  /* ---------- the command menu ---------- */
  var cmd = $("#cmd"), input = $("#cmdInput"), listEl = $("#cmdList"), empty = $("#cmdEmpty");
  function go(id) { var el = $(id); if (el) el.scrollIntoView({ behavior: still ? "auto" : "smooth" }); }
  function openUrl(u) { var a = document.createElement("a"); a.href = u; a.target = "_blank"; a.rel = "noopener"; document.body.appendChild(a); a.click(); a.remove(); }
  function commands() {
    return [
      { g: "Go to", t: "Intro", i: "top", run: function () { go("#top"); } },
      { g: "Go to", t: "GitHub", i: "github", run: function () { go("#github"); } },
      { g: "Go to", t: "Selected work", i: "file", k: "projects", run: function () { go("#work"); } },
      { g: "Go to", t: "Open source", i: "merge", k: "pull requests contributions", run: function () { go("#open-source"); } },
      { g: "Go to", t: "Toolkit", i: "hash", k: "skills tools", run: function () { go("#toolkit"); } },
      { g: "Go to", t: "How I work", i: "check", k: "approach", run: function () { go("#approach"); } },
      { g: "Go to", t: "Contact", i: "mail", run: function () { go("#contact"); } },
      { g: "Do", t: "Copy email address", i: "copy", k: "say hi hello contact", run: function () { copyText(address).then(function () { copyLive.textContent = "Email address copied"; showHint("Copied " + address); }, function () { showHint(address); }); } },
      { g: "Do", t: "Say hi by email", i: "mail", k: "hello contact write", run: function () { location.href = "mailto:" + address; } },
      { g: "Do", t: "Open the resume", i: "file", s: "PDF", k: "cv download", run: function () { openUrl("Krish_Rathore_Resume.pdf"); } },
      { g: "Do", t: still ? "Play animation" : "Pause animation", i: still ? "play" : "pause", k: "motion stop", hide: reduced, run: function () { setMotion(still, true); } },
      { g: "Links", t: "GitHub profile", i: "github", run: function () { openUrl("https://github.com/KrBeTect2025"); } },
      { g: "Links", t: "LinkedIn", i: "linkedin", run: function () { openUrl("https://www.linkedin.com/in/krish-rathore-275a41382/"); } },
      { g: "Links", t: "More links", i: "link", run: function () { openUrl("https://kkrish.linklee.in/"); } }
    ].filter(function (c) { return !c.hide; });
  }
  var shown = [], sel = 0;
  function renderCmd() {
    var q = input.value.trim().toLowerCase();
    shown = commands().filter(function (c) { return !q || (c.t + " " + c.g + " " + (c.k || "")).toLowerCase().indexOf(q) !== -1; });
    sel = Math.min(sel, Math.max(0, shown.length - 1));
    var html = "", group = "";
    shown.forEach(function (c, i) {
      if (c.g !== group) { group = c.g; html += '<li class="cmd__group" role="presentation">' + esc(group) + "</li>"; }
      html += '<li class="cmd__item" role="option" id="cmd-' + i + '" data-i="' + i + '" aria-selected="' + (i === sel) + '">' + icon(c.i) + "<span>" + esc(c.t) + "</span>" + (c.s ? "<small>" + esc(c.s) + "</small>" : "") + "</li>";
    });
    listEl.innerHTML = html;
    empty.hidden = shown.length > 0;
    input.setAttribute("aria-activedescendant", shown.length ? "cmd-" + sel : "");
  }
  function moveSel(to) {
    sel = (to + shown.length) % shown.length;
    $$(".cmd__item", listEl).forEach(function (el) { el.setAttribute("aria-selected", +el.getAttribute("data-i") === sel); });
    input.setAttribute("aria-activedescendant", "cmd-" + sel);
    var el = $("#cmd-" + sel); if (el) el.scrollIntoView({ block: "nearest" });
  }
  function runCmd(i) { var c = shown[i]; if (!c) return; cmd.close(); setTimeout(c.run, 10); }
  function openCmd(from) { input.value = ""; sel = 0; renderCmd(); openDialog(cmd, from); input.focus(); }
  $$("[data-cmd-open]").forEach(function (b) { b.addEventListener("click", function () { openCmd(b); }); });
  input.addEventListener("input", function () { sel = 0; renderCmd(); });
  input.addEventListener("keydown", function (e) {
    if (e.key === "ArrowDown") { e.preventDefault(); if (shown.length) moveSel(sel + 1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); if (shown.length) moveSel(sel - 1); }
    else if (e.key === "Enter") { e.preventDefault(); runCmd(sel); }
  });
  listEl.addEventListener("click", function (e) { var it = e.target.closest(".cmd__item"); if (it) runCmd(+it.getAttribute("data-i")); });
  listEl.addEventListener("pointermove", function (e) { var it = e.target.closest(".cmd__item"); if (it && +it.getAttribute("data-i") !== sel) moveSel(+it.getAttribute("data-i")); });
  document.addEventListener("keydown", function (e) {
    var typing = /INPUT|TEXTAREA|SELECT/.test(e.target.tagName || "") || e.target.isContentEditable;
    if ((e.key === "k" || e.key === "K") && (e.metaKey || e.ctrlKey)) { e.preventDefault(); if (cmd.open) cmd.close(); else openCmd(); }
    else if (e.key === "/" && !typing && !document.querySelector("dialog[open]")) { e.preventDefault(); openCmd(); }
  });
  if (isMac) $$(".key__mod").forEach(function (k) { k.textContent = "⌘"; });

  // The bar's placeholder types out a few things it can do.
  var hint = $("#cmdHint"), HINTS = ["Say hi", "Open the resume", "Jump to selected work", "See open source", "Copy my email"];
  var hintTimer = 0, hintOverride = 0;
  function startHints() {
    clearTimeout(hintTimer);
    if (still) { hint.textContent = "Type a command"; return; }
    var h = 0, c = 0, dir = 1;
    (function step() {
      if (hintOverride) return;
      var word = HINTS[h];
      c += dir; hint.textContent = word.slice(0, c);
      var wait = dir > 0 ? 70 : 28;
      if (dir > 0 && c >= word.length) { dir = -1; wait = 2200; }
      else if (dir < 0 && c <= 0) { dir = 1; h = (h + 1) % HINTS.length; wait = 400; }
      hintTimer = setTimeout(step, wait);
    })();
  }
  function showHint(text) {
    clearTimeout(hintTimer); clearTimeout(hintOverride);
    hint.textContent = text;
    hintOverride = setTimeout(function () { hintOverride = 0; startHints(); }, 2200);
  }
  startHints();
})();
