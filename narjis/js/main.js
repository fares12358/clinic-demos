(function () {
  'use strict';
  var root = document.documentElement;
  var dict = window.I18N || { ar: {}, en: {} };
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var L = function (k) { return dict[root.lang][k]; };
  var locale = function () { return root.lang === 'ar' ? 'ar-SA-u-ca-gregory-nu-latn' : 'en-US'; };
  var KEY = 'narjis-lang';

  /* ---------- clinic hours (minutes from midnight, Riyadh) ---------- */
  // weekday 0 Sun ... 6 Sat. Sat-Wed 13:30-21:30, Thu 10:00-20:00, Friday closed
  function hoursFor(wd) { return wd === 5 ? null : wd === 4 ? [600, 1200] : [810, 1290]; }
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
    var n = riyadhNow(), wd = uDate(n.y, n.m, n.d).getUTCDay(), h = hoursFor(wd);
    var open = !!h && n.min >= h[0] && n.min < h[1], text;
    if (open) text = fill(L('openNow'), { t: fmtTime(h[1]) });
    else if (h && n.min < h[0]) text = fill(L('openToday'), { t: fmtTime(h[0]) });
    else {
      var k = 1; while (!hoursFor((wd + k) % 7)) k++;
      text = fill(L('openNext'), { d: fmtDay(uDate(n.y, n.m, n.d + k), { weekday: 'long' }), t: fmtTime(hoursFor((wd + k) % 7)[0]) });
    }
    $('#openText').textContent = text;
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
    ['aria-label', 'alt', 'content', 'title'].forEach(function (attr) {
      var data = 'data-i18n-' + (attr === 'aria-label' ? 'aria' : attr);
      $$('[' + data + ']').forEach(function (el) { el.setAttribute(attr, d[el.getAttribute(data)]); });
    });
    document.title = d.title;
    $('#langBtn').setAttribute('lang', lang === 'ar' ? 'en' : 'ar');
    try { localStorage.setItem(KEY, lang); } catch (e) {}
    syncMenuLabel(); renderOpen(); renderDays(); renderSlots(); renderSummary();
    if (!$('#bookOk').hidden) $('#okText').textContent = summaryLine();
  }
  $('#langBtn').addEventListener('click', function () { setLang(root.lang === 'ar' ? 'en' : 'ar'); });

  /* ---------- menu ---------- */
  var menuBtn = $('#menuBtn'), mnav = $('#mnav'), hdr = $('#hdr');
  function syncMenuLabel() { var open = menuBtn.getAttribute('aria-expanded') === 'true'; menuBtn.setAttribute('data-i18n-aria', open ? 'menuClose' : 'menuOpen'); menuBtn.setAttribute('aria-label', L(open ? 'menuClose' : 'menuOpen')); }
  function setMenu(open) { hdr.classList.toggle('open-menu', open); mnav.hidden = !open; menuBtn.setAttribute('aria-expanded', String(open)); syncMenuLabel(); }
  menuBtn.addEventListener('click', function () { setMenu(mnav.hidden); });
  mnav.addEventListener('click', function (e) { if (e.target.closest('a')) setMenu(false); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !mnav.hidden) { setMenu(false); menuBtn.focus(); } });

  /* ---------- services: the flower is a tab list ---------- */
  var petals = $$('.petal'), glow = $('.rose-glow'), turn = 0;
  function selectPetal(n, focus) {
    var to = +petals[n].getAttribute('data-a'), diff = ((to - turn) % 360 + 540) % 360 - 180; // shortest way round
    turn += diff; glow.style.setProperty('--a', turn + 'deg');
    petals.forEach(function (p, i) {
      var on = i === n;
      p.setAttribute('aria-selected', String(on)); p.tabIndex = on ? 0 : -1;
      $('#' + p.getAttribute('aria-controls')).hidden = !on;
    });
    if (focus) petals[n].focus();
  }
  petals.forEach(function (p, i) {
    p.addEventListener('click', function () { selectPetal(i); });
    p.addEventListener('keydown', function (e) {
      // the ring runs clockwise in both languages, so right/down always means next
      var step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
      if (step) { e.preventDefault(); selectPetal((i + step + petals.length) % petals.length, true); }
      if (e.key === 'Home') { e.preventDefault(); selectPetal(0, true); }
      if (e.key === 'End') { e.preventDefault(); selectPetal(petals.length - 1, true); }
    });
  });

  /* ---------- map: Google is only contacted when the visitor asks ---------- */
  var mapBox = $('#map');
  $('#mapBtn').addEventListener('click', function () {
    var f = document.createElement('iframe');
    f.src = 'https://www.google.com/maps?q=' + mapBox.getAttribute('data-ll') + '&z=16&hl=' + root.lang + '&output=embed';
    f.setAttribute('data-i18n-title', 'mapTitle'); f.title = L('mapTitle');
    f.referrerPolicy = 'no-referrer-when-downgrade'; f.allowFullscreen = true;
    mapBox.textContent = ''; mapBox.appendChild(f);
  });

  /* ---------- booking wizard (DEMO: never submits, never sends) ---------- */
  var form = $('#bookForm');
  var state = { step: 1, svc: null, doc: null, day: null, time: null };
  var DAYS = 14;
  function todayKey() { var n = riyadhNow(); return uDate(n.y, n.m, n.d).toISOString().slice(0, 10); }

  function radio(name, value, cls, checked, disabled) {
    var lab = document.createElement('label'); lab.className = 'opt ' + cls;
    var inp = document.createElement('input'); inp.type = 'radio'; inp.name = name; inp.value = value;
    inp.checked = checked; inp.disabled = disabled;
    lab.appendChild(inp);
    return lab;
  }
  function textEl(tag, text) { var el = document.createElement(tag); el.textContent = text; return el; }
  function renderDays() {
    var box = $('#days'); box.textContent = '';
    var n = riyadhNow();
    for (var i = 0; i < DAYS; i++) {
      var dt = uDate(n.y, n.m, n.d + i), key = dt.toISOString().slice(0, 10), h = hoursFor(dt.getUTCDay());
      var full = !h || (i === 0 && n.min >= h[1] - 90);
      var lab = radio('day', key, 'day', state.day === key, full);
      lab.appendChild(textEl('small', fmtDay(dt, { weekday: 'short' })));
      lab.appendChild(textEl('b', fmtDay(dt, { day: 'numeric' })));
      lab.appendChild(textEl('small', fmtDay(dt, { month: 'short' })));
      lab.firstChild.setAttribute('aria-label', fmtDay(dt, { weekday: 'long', day: 'numeric', month: 'long' }));
      box.appendChild(lab);
    }
  }
  function renderSlots() {
    var box = $('#slots'); box.textContent = '';
    if (!state.day) { var e = textEl('p', L('pickDayFirst')); e.className = 'slot-empty'; box.appendChild(e); return; }
    var p = state.day.split('-'), h = hoursFor(uDate(+p[0], +p[1], +p[2]).getUTCDay());
    var n = riyadhNow(), isToday = state.day === todayKey();
    for (var m = h[0]; m < h[1]; m += 60) {
      var lab = radio('time', String(m), 'slot', state.time === m, isToday && m <= n.min + 30);
      lab.appendChild(textEl('span', fmtTime(m)));
      box.appendChild(lab);
    }
  }
  function svcLabel() { return !state.svc ? '' : state.svc === 'unsure' ? L('unsure') : L(state.svc + 't'); }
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
  var mbar = $('.mbar'), booking = $('#booking');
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
