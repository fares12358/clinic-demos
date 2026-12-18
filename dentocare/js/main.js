(function () {
  'use strict';
  var root = document.documentElement;
  var dict = window.I18N || { ar: {}, en: {} };
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var L = function (k) { return dict[root.lang][k]; };
  var locale = function () { return root.lang === 'ar' ? 'ar-SA-u-nu-latn-ca-gregory' : 'en-GB'; };

  /* ---------- clinic hours (minutes from midnight, Riyadh) ---------- */
  // weekday: 0 Sun ... 6 Sat. Sat-Wed 14:00-22:00, Thu 13:00-21:00, Fri closed
  function hoursFor(wd) { if (wd === 5) return null; if (wd === 4) return [780, 1260]; return [840, 1320]; }
  function riyadhNow() {
    var p = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Riyadh', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date());
    var o = {}; p.forEach(function (x) { o[x.type] = x.value; });
    return { y: +o.year, m: +o.month, d: +o.day, min: (parseInt(o.hour, 10) % 24) * 60 + (+o.minute) };
  }
  function uDate(y, m, d) { return new Date(Date.UTC(y, m - 1, d, 12)); }
  function fmtTime(mins) {
    return new Intl.DateTimeFormat(locale(), { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'UTC' }).format(new Date(Date.UTC(2000, 0, 1, Math.floor(mins / 60), mins % 60)));
  }
  function fmtDay(date, opts) { return new Intl.DateTimeFormat(locale(), Object.assign({ timeZone: 'UTC' }, opts)).format(date); }
  function fill(s, o) { return s.replace(/\{(\w)\}/g, function (_, k) { return o[k]; }); }

  function renderOpen() {
    var n = riyadhNow(), wd = uDate(n.y, n.m, n.d).getUTCDay(), h = hoursFor(wd), txt, open = false;
    if (h && n.min >= h[0] && n.min < h[1]) { open = true; txt = fill(L('openNow'), { t: fmtTime(h[1]) }); }
    else if (h && n.min < h[0]) txt = fill(L('openLater'), { t: fmtTime(h[0]) });
    else {
      var k = 1; while (!hoursFor(uDate(n.y, n.m, n.d + k).getUTCDay())) k++;
      var nd = uDate(n.y, n.m, n.d + k);
      txt = fill(L('openNext'), { d: fmtDay(nd, { weekday: 'long' }), t: fmtTime(hoursFor(nd.getUTCDay())[0]) });
    }
    $('#openText').textContent = txt;
    $('#openPill').classList.toggle('is-open', open);
    $$('.hours tr').forEach(function (r) {
      var on = r.getAttribute('data-days').split(',').indexOf(String(wd)) > -1;
      r.classList.toggle('today', on);
      var th = r.querySelector('th');
      if (on) th.setAttribute('data-today', L('today')); else th.removeAttribute('data-today');
    });
  }

  /* ---------- language ---------- */
  function setLang(lang) {
    var d = dict[lang];
    root.lang = lang; root.dir = lang === 'ar' ? 'rtl' : 'ltr';
    $$('[data-i18n]').forEach(function (el) { var v = d[el.getAttribute('data-i18n')]; if (v !== undefined) el.textContent = v; });
    $$('[data-i18n-aria]').forEach(function (el) { el.setAttribute('aria-label', d[el.getAttribute('data-i18n-aria')]); });
    $$('[data-i18n-alt]').forEach(function (el) { el.setAttribute('alt', d[el.getAttribute('data-i18n-alt')]); });
    $$('[data-i18n-content]').forEach(function (el) { el.setAttribute('content', d[el.getAttribute('data-i18n-content')]); });
    document.title = d.title;
    $('#langBtn').setAttribute('lang', lang === 'ar' ? 'en' : 'ar');
    try { localStorage.setItem('dc-lang', lang); } catch (e) {}
    syncMenuLabel(); renderOpen(); renderDays(); renderSlots(); renderSummary();
    if (!$('#bookOk').hidden) $('#okText').textContent = summaryLine();
  }
  $('#langBtn').addEventListener('click', function () { setLang(root.lang === 'ar' ? 'en' : 'ar'); });

  /* ---------- menu ---------- */
  var menuBtn = $('#menuBtn'), mnav = $('#mnav');
  function syncMenuLabel() { var open = menuBtn.getAttribute('aria-expanded') === 'true'; menuBtn.setAttribute('data-i18n-aria', open ? 'menuClose' : 'menuOpen'); menuBtn.setAttribute('aria-label', L(open ? 'menuClose' : 'menuOpen')); }
  function setMenu(open) { mnav.hidden = !open; menuBtn.setAttribute('aria-expanded', String(open)); syncMenuLabel(); }
  menuBtn.addEventListener('click', function () { setMenu(mnav.hidden); });
  mnav.addEventListener('click', function (e) { if (e.target.closest('a')) setMenu(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !mnav.hidden) { setMenu(false); menuBtn.focus(); } });

  /* ---------- booking stepper (demo: never submits) ---------- */
  var form = $('#bookForm');
  var state = { step: 1, svc: null, day: null, time: null };
  var DAYS = 14;

  function renderDays() {
    var box = $('#days'); box.textContent = '';
    var n = riyadhNow();
    for (var i = 0; i < DAYS; i++) {
      var dt = uDate(n.y, n.m, n.d + i), wd = dt.getUTCDay(), key = dt.toISOString().slice(0, 10), h = hoursFor(wd);
      var full = h && i === 0 && n.min >= h[1] - 60; // today, nothing left
      var lab = document.createElement('label'); lab.className = 'opt day';
      var inp = document.createElement('input'); inp.type = 'radio'; inp.name = 'day'; inp.value = key;
      if (!h || full) inp.disabled = true;
      if (state.day === key) inp.checked = true;
      var a = document.createElement('small'); a.textContent = fmtDay(dt, { weekday: 'short' });
      var b = document.createElement('b'); b.textContent = fmtDay(dt, { day: 'numeric' });
      var c = document.createElement('small'); c.textContent = !h ? L('closed') : fmtDay(dt, { month: 'short' });
      lab.appendChild(inp); lab.appendChild(a); lab.appendChild(b); lab.appendChild(c);
      lab.setAttribute('aria-label', fmtDay(dt, { weekday: 'long', day: 'numeric', month: 'long' }) + (!h ? ' – ' + L('closed') : ''));
      box.appendChild(lab);
    }
  }
  function renderSlots() {
    var box = $('#slots'); box.textContent = '';
    if (!state.day) return;
    var p = state.day.split('-'), dt = uDate(+p[0], +p[1], +p[2]), h = hoursFor(dt.getUTCDay());
    if (!h) return;
    var n = riyadhNow(), isToday = state.day === uDate(n.y, n.m, n.d).toISOString().slice(0, 10);
    var split = 17 * 60;
    [['slotA', h[0], split], ['slotE', split, h[1] - 30]].forEach(function (g) {
      var hd = document.createElement('p'); hd.className = 'slot-h'; hd.textContent = L(g[0]); box.appendChild(hd);
      var wrap = document.createElement('div'); wrap.className = 'slots'; wrap.setAttribute('role', 'group'); wrap.setAttribute('aria-label', L(g[0]));
      for (var m = g[1]; m <= g[2] && m < h[1]; m += 30) {
        if (g[0] === 'slotA' && m >= split) break;
        var lab = document.createElement('label'); lab.className = 'opt slot';
        var inp = document.createElement('input'); inp.type = 'radio'; inp.name = 'time'; inp.value = String(m);
        if (state.time === m) inp.checked = true;
        if (isToday && m <= n.min + 30) inp.disabled = true;
        var s = document.createElement('span'); s.textContent = fmtTime(m);
        lab.appendChild(inp); lab.appendChild(s); wrap.appendChild(lab);
      }
      box.appendChild(wrap);
    });
  }
  function svcLabel() { return state.svc ? L(state.svc + 't') : ''; }
  function dayLabel() { if (!state.day) return ''; var p = state.day.split('-'); return fmtDay(uDate(+p[0], +p[1], +p[2]), { weekday: 'long', day: 'numeric', month: 'long' }); }
  function timeLabel() { return state.time !== null ? fmtTime(state.time) : ''; }
  function setSum(id, val) { var el = $('#' + id); el.textContent = val || L('sumEmpty'); el.classList.toggle('empty', !val); }
  function phoneOk() { return $('#bPhone').value.replace(/\D/g, '').length >= 9; }
  function stepDone(s) { return s === 1 ? !!state.svc : s === 2 ? !!state.day : s === 3 ? state.time !== null : !!$('#bName').value.trim() && phoneOk(); }
  function renderSummary() {
    setSum('sService', svcLabel()); setSum('sDay', dayLabel()); setSum('sTime', timeLabel());
    setSum('sName', $('#bName').value.trim()); setSum('sPhone', $('#bPhone').value.trim());
  }
  function summaryLine() { return [svcLabel(), dayLabel(), timeLabel(), $('#bName').value.trim(), $('#bPhone').value.trim()].join(' | '); }
  function renderStepper() {
    $$('.stp').forEach(function (b) {
      var s = +b.getAttribute('data-go');
      var reachable = s === 1 || stepDone(s - 1) && (s === 2 || stepDone(1)) && (s < 4 || stepDone(2) && stepDone(3));
      b.disabled = !reachable || s === state.step;
      if (s === state.step) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
      b.classList.toggle('done', s !== state.step && stepDone(s));
    });
    $('#stpFill').style.width = (state.step * 25) + '%';
    $$('.pane').forEach(function (p) { p.hidden = +p.getAttribute('data-pane') !== state.step; });
    $('#prevBtn').hidden = state.step === 1;
    $('#nextBtn').hidden = state.step === 4;
    $('#submitBtn').hidden = state.step !== 4;
  }
  function go(s, focus) {
    state.step = s; renderStepper();
    $$('.err').forEach(function (e) { e.hidden = true; });
    if (focus) { var pane = $('.pane[data-pane="' + s + '"]'); var f = pane.querySelector('input:not(:disabled), textarea'); if (f) f.focus({ preventScroll: true }); if (pane.getBoundingClientRect().top < 80) $('.stepper').scrollIntoView({ block: 'start', behavior: 'smooth' }); }
  }
  form.addEventListener('change', function (e) {
    var t = e.target;
    if (t.name === 'svc') { state.svc = t.value; $('#e1').hidden = true; }
    if (t.name === 'day') { state.day = t.value; state.time = null; renderSlots(); $('#e2').hidden = true; }
    if (t.name === 'time') { state.time = +t.value; $('#e3').hidden = true; }
    renderSummary(); renderStepper();
  });
  ['bName', 'bPhone'].forEach(function (id) { $('#' + id).addEventListener('input', function () { $('#e' + id.slice(1)).hidden = true; renderSummary(); renderStepper(); }); });
  $('#nextBtn').addEventListener('click', function () {
    if (!stepDone(state.step)) { $('#e' + state.step).hidden = false; return; }
    go(state.step + 1, true);
  });
  $('#prevBtn').addEventListener('click', function () { go(state.step - 1, true); });
  $$('.stp').forEach(function (b) { b.addEventListener('click', function () { go(+b.getAttribute('data-go'), true); }); });
  form.addEventListener('submit', function (e) {
    e.preventDefault(); // demo only: nothing is sent anywhere
    if (state.step !== 4) { $('#nextBtn').click(); return; }
    var bad = false;
    if (!$('#bName').value.trim()) { $('#eName').hidden = false; bad = true; }
    if (!phoneOk()) { $('#ePhone').hidden = false; bad = true; }
    if (bad) return;
    $('#okText').textContent = summaryLine();
    $$('.stepper, .stp-bar, .pane, #paneNav').forEach(function (el) { el.hidden = true; });
    var ok = $('#bookOk'); ok.hidden = false; ok.focus({ preventScroll: true });
    ok.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  });
  $('#againBtn').addEventListener('click', function () {
    form.reset(); state = { step: 1, svc: null, day: null, time: null };
    $('#bookOk').hidden = true; $$('.stepper, .stp-bar, #paneNav').forEach(function (el) { el.hidden = false; });
    renderDays(); renderSlots(); renderSummary(); go(1, true);
  });
  $$('[data-pick]').forEach(function (a) {
    a.addEventListener('click', function () {
      var k = a.getAttribute('data-pick'), r = form.querySelector('input[name="svc"][value="' + k + '"]');
      if ($('#bookOk').hidden === false) $('#againBtn').click();
      r.checked = true; state.svc = k; renderSummary(); go(1); renderStepper();
    });
  });

  /* ---------- contact (demo) ---------- */
  $('#contactForm').addEventListener('submit', function (e) { e.preventDefault(); $('#contactOk').hidden = false; });

  /* ---------- header + mobile bar ---------- */
  var hdr = $('#hdr'), mbar = $('.mbar'), booking = $('#booking');
  function onScroll() {
    hdr.classList.toggle('scrolled', window.scrollY > 10);
    var r = booking.getBoundingClientRect();
    mbar.classList.toggle('away', window.scrollY < 300 || (r.top < innerHeight && r.bottom > 0));
  }
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();

  /* ---------- reveals ---------- */
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if ('IntersectionObserver' in window && !reduce) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -10% 0px', threshold: 0.1 });
    $$('[data-rv]').forEach(function (el) { io.observe(el); });
  } else $$('[data-rv]').forEach(function (el) { el.classList.add('in'); });

  /* ---------- init ---------- */
  var saved = null; try { saved = localStorage.getItem('dc-lang'); } catch (e) {}
  renderDays(); renderSlots(); renderSummary(); renderStepper(); renderOpen();
  if (saved === 'en') setLang('en');
  setInterval(renderOpen, 60000);
})();
