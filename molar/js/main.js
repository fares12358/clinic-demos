(function () {
  'use strict';
  var root = document.documentElement;
  var dict = window.I18N || { ar: {}, en: {} };
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var L = function (k) { return dict[root.lang][k]; };
  var locale = function () { return root.lang === 'ar' ? 'ar-SA-u-ca-gregory' : 'en-US'; };
  var KEY = 'molar-lang';

  /* ---------- clinic hours (minutes from midnight, Riyadh) ---------- */
  // weekday 0 Sun ... 6 Sat. Sun-Thu 08:00-24:00, Fri & Sat 16:00-24:00
  function hoursFor(wd) { return wd === 5 || wd === 6 ? [960, 1440] : [480, 1440]; }
  function riyadhNow() {
    var p = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Riyadh', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date());
    var o = {}; p.forEach(function (x) { o[x.type] = x.value; });
    return { y: +o.year, m: +o.month, d: +o.day, min: (parseInt(o.hour, 10) % 24) * 60 + (+o.minute) };
  }
  function uDate(y, m, d) { return new Date(Date.UTC(y, m - 1, d, 12)); }
  function fmtTime(mins) {
    if (mins >= 1440) return L('midnight');
    return new Intl.DateTimeFormat(locale(), { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'UTC' }).format(new Date(Date.UTC(2000, 0, 1, Math.floor(mins / 60), mins % 60)));
  }
  function fmtDay(date, opts) { return new Intl.DateTimeFormat(locale(), Object.assign({ timeZone: 'UTC' }, opts)).format(date); }
  function fill(s, o) { return s.replace(/\{(\w)\}/g, function (_, k) { return o[k]; }); }

  function renderOpen() {
    var n = riyadhNow(), wd = uDate(n.y, n.m, n.d).getUTCDay(), h = hoursFor(wd), open = n.min >= h[0] && n.min < h[1];
    $('#openText').textContent = open ? fill(L('openNow'), { t: fmtTime(h[1]) }) : fill(L('openLater'), { t: fmtTime(h[0]) });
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
    try { localStorage.setItem(KEY, lang); } catch (e) {}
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

  /* ---------- booking wizard (DEMO: never submits, never sends) ---------- */
  var form = $('#bookForm');
  var state = { step: 1, svc: null, doc: null, day: null, time: null };
  var DAYS = 14;
  function todayKey() { var n = riyadhNow(); return uDate(n.y, n.m, n.d).toISOString().slice(0, 10); }

  function renderDays() {
    var box = $('#days'); box.textContent = '';
    var n = riyadhNow();
    for (var i = 0; i < DAYS; i++) {
      var dt = uDate(n.y, n.m, n.d + i), wd = dt.getUTCDay(), key = dt.toISOString().slice(0, 10), h = hoursFor(wd);
      var full = i === 0 && n.min >= h[1] - 90;
      var lab = document.createElement('label'); lab.className = 'opt day';
      var inp = document.createElement('input'); inp.type = 'radio'; inp.name = 'day'; inp.value = key;
      if (full) inp.disabled = true;
      if (state.day === key) inp.checked = true;
      var a = document.createElement('small'); a.textContent = fmtDay(dt, { weekday: 'short' });
      var b = document.createElement('b'); b.textContent = fmtDay(dt, { day: 'numeric' });
      var c = document.createElement('small'); c.textContent = fmtDay(dt, { month: 'short' });
      lab.appendChild(inp); lab.appendChild(a); lab.appendChild(b); lab.appendChild(c);
      inp.setAttribute('aria-label', fmtDay(dt, { weekday: 'long', day: 'numeric', month: 'long' }));
      box.appendChild(lab);
    }
  }
  function renderSlots() {
    var box = $('#slots'); box.textContent = '';
    if (!state.day) { var e = document.createElement('p'); e.className = 'slot-empty'; e.textContent = L('pickDayFirst'); box.appendChild(e); return; }
    var p = state.day.split('-'), dt = uDate(+p[0], +p[1], +p[2]), h = hoursFor(dt.getUTCDay());
    var n = riyadhNow(), isToday = state.day === todayKey();
    for (var m = h[0]; m < h[1]; m += 60) {
      var lab = document.createElement('label'); lab.className = 'opt slot';
      var inp = document.createElement('input'); inp.type = 'radio'; inp.name = 'time'; inp.value = String(m);
      if (state.time === m) inp.checked = true;
      if (isToday && m <= n.min + 30) inp.disabled = true;
      var s = document.createElement('span'); s.textContent = fmtTime(m);
      lab.appendChild(inp); lab.appendChild(s); box.appendChild(lab);
    }
  }
  function svcLabel() { return state.svc ? L(state.svc + 't') : ''; }
  function docLabel() { return !state.doc ? '' : state.doc === 'any' ? L('anyDoc') : L(state.doc + 'n'); }
  function dayLabel() { if (!state.day) return ''; var p = state.day.split('-'); return fmtDay(uDate(+p[0], +p[1], +p[2]), { weekday: 'long', day: 'numeric', month: 'long' }); }
  function timeLabel() { return state.time !== null ? fmtTime(state.time) : ''; }
  function setSum(id, val) { var el = $('#' + id); el.textContent = val || L('sumEmpty'); el.classList.toggle('empty', !val); }
  function phoneOk() { return $('#bPhone').value.replace(/\D/g, '').length >= 9; }
  function stepDone(s) { return s === 1 ? !!state.svc : s === 2 ? !!state.doc : s === 3 ? !!state.day && state.time !== null : !!$('#bName').value.trim() && phoneOk(); }
  function renderSummary() {
    setSum('sService', svcLabel()); setSum('sDoc', docLabel()); setSum('sDay', dayLabel()); setSum('sTime', timeLabel());
    setSum('sName', $('#bName').value.trim());
  }
  function summaryLine() { return [svcLabel(), docLabel(), dayLabel(), timeLabel(), $('#bName').value.trim()].filter(Boolean).join(' | '); }
  function renderStepper() {
    $$('.stp').forEach(function (b) {
      var s = +b.getAttribute('data-go'), ok = true;
      for (var k = 1; k < s; k++) if (!stepDone(k)) ok = false;
      b.disabled = !ok || s === state.step;
      if (s === state.step) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
      b.classList.toggle('done', s !== state.step && stepDone(s));
    });
    $$('.pane').forEach(function (p) { p.hidden = +p.getAttribute('data-pane') !== state.step; });
    $('#prevBtn').hidden = state.step === 1;
    $('#nextBtn').hidden = state.step === 4;
    $('#submitBtn').hidden = state.step !== 4;
  }
  function go(s, focus) {
    state.step = s; renderStepper();
    $$('.err').forEach(function (e) { e.hidden = true; });
    if (focus) {
      var pane = $('.pane[data-pane="' + s + '"]');
      var f = pane.querySelector('input:checked') || pane.querySelector('input:not(:disabled), textarea');
      if (f) f.focus({ preventScroll: true });
      var top = $('.stepper').getBoundingClientRect().top;
      if (top < 70 || top > innerHeight * .6) $('.stepper').scrollIntoView({ block: 'start', behavior: 'smooth' });
    }
  }
  form.addEventListener('change', function (e) {
    var t = e.target;
    if (t.name === 'svc') { state.svc = t.value; $('#e1').hidden = true; }
    if (t.name === 'doc') { state.doc = t.value; $('#e2').hidden = true; }
    if (t.name === 'day') { state.day = t.value; state.time = null; renderSlots(); }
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
    e.preventDefault(); // DEMO: nothing is sent anywhere, no request is made
    if (state.step !== 4) { $('#nextBtn').click(); return; }
    var bad = false;
    if (!$('#bName').value.trim()) { $('#eName').hidden = false; bad = true; }
    if (!phoneOk()) { $('#ePhone').hidden = false; bad = true; }
    if (bad) return;
    $('#okText').textContent = summaryLine();
    $$('.stepper, .pane, #paneNav').forEach(function (el) { el.hidden = true; });
    var ok = $('#bookOk'); ok.hidden = false; ok.focus({ preventScroll: true });
    ok.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  });
  function reset() {
    form.reset(); state = { step: 1, svc: null, doc: null, day: null, time: null };
    $('#bookOk').hidden = true; $$('.stepper, #paneNav').forEach(function (el) { el.hidden = false; });
    renderDays(); renderSlots(); renderSummary();
  }
  $('#againBtn').addEventListener('click', function () { reset(); go(1, true); });
  function pick(name, val, key) {
    if (!$('#bookOk').hidden) reset();
    var r = form.querySelector('input[name="' + name + '"][value="' + val + '"]');
    r.checked = true; state[key] = val; renderSummary();
    go(state.svc ? (state.doc ? 3 : 2) : 1); renderStepper();
  }
  $$('[data-pick]').forEach(function (a) { a.addEventListener('click', function () { pick('svc', a.getAttribute('data-pick'), 'svc'); }); });
  $$('[data-doc]').forEach(function (a) { a.addEventListener('click', function () { pick('doc', a.getAttribute('data-doc'), 'doc'); }); });

  /* ---------- contact (DEMO) ---------- */
  $('#contactForm').addEventListener('submit', function (e) { e.preventDefault(); $('#contactOk').hidden = false; });

  /* ---------- header + mobile bar ---------- */
  var hdr = $('#hdr'), mbar = $('.mbar'), booking = $('#booking');
  function onScroll() {
    hdr.classList.toggle('scrolled', window.scrollY > 10);
    var r = booking.getBoundingClientRect();
    mbar.classList.toggle('away', window.scrollY < 400 || (r.top < innerHeight && r.bottom > 0));
  }
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();

  /* ---------- reveals (one gentle rise per block) ---------- */
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if ('IntersectionObserver' in window && !reduce) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    $$('[data-rv]').forEach(function (el) { io.observe(el); });
  } else $$('[data-rv]').forEach(function (el) { el.classList.add('in'); });

  /* ---------- init ---------- */
  var saved = null; try { saved = localStorage.getItem(KEY); } catch (e) {}
  renderDays(); renderSlots(); renderSummary(); renderStepper(); renderOpen();
  if (saved === 'en') setLang('en');
  setInterval(renderOpen, 60000);
})();
