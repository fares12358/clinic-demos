/* Al Jameel clinics demo: language switch, menu, open-now line, four-step demo booking. Nothing is sent anywhere. */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var KEY = 'aljameel-lang';
  var lang = 'ar';
  try { lang = localStorage.getItem(KEY) === 'en' ? 'en' : 'ar'; } catch (e) {}
  var L = function (k) { return window.I18N[lang][k]; };
  var BOOK = window.BOOK;
  var state = { step: 1, svc: null, doc: null, day: null, slot: null };
  var OPEN = 9 * 60, CLOSE = 21 * 60;

  /* ---------- Riyadh time, whatever the visitor's zone ---------- */
  function riyadhNow() {
    var d = new Date(Date.now() + 3 * 36e5);
    return { y: d.getUTCFullYear(), m: d.getUTCMonth(), d: d.getUTCDate(), wd: d.getUTCDay(), min: d.getUTCHours() * 60 + d.getUTCMinutes() };
  }
  function openState() {
    var n = riyadhNow(), k;
    if (n.wd === 5) k = 'closedFri';
    else if (n.min >= OPEN && n.min < CLOSE) k = 'openNow';
    else if (n.min < OPEN) k = 'opensAt';
    else k = n.wd === 4 ? 'opensSat' : 'opensAt';
    $('#openState').textContent = L(k);
    $$('.hours tr').forEach(function (tr) { tr.classList.toggle('now', +tr.dataset.day === n.wd); });
  }

  /* ---------- language ---------- */
  function applyLang() {
    var html = document.documentElement;
    html.lang = lang; html.dir = lang === 'ar' ? 'rtl' : 'ltr';
    $$('[data-i18n]').forEach(function (e) { e.textContent = L(e.getAttribute('data-i18n')); });
    $$('[data-i18n-aria]').forEach(function (e) { e.setAttribute('aria-label', L(e.getAttribute('data-i18n-aria'))); });
    $$('[data-i18n-alt]').forEach(function (e) { e.alt = L(e.getAttribute('data-i18n-alt')); });
    $$('[data-i18n-content]').forEach(function (e) { e.content = L(e.getAttribute('data-i18n-content')); });
    document.title = L('title');
    $('#langTxt').textContent = lang === 'ar' ? 'EN' : 'عربي';
    openState(); renderDocs(); renderDays(); renderSlots(); summary();
    $$('.err').forEach(function (e) { if (!e.hidden) e.textContent = L(e.dataset.k); });
  }
  $('#langBtn').addEventListener('click', function () {
    lang = lang === 'ar' ? 'en' : 'ar';
    try { localStorage.setItem(KEY, lang); } catch (e) {}
    applyLang();
  });

  /* ---------- menu ---------- */
  var menuBtn = $('#menuBtn'), mnav = $('#mnav');
  function menu(open) { mnav.hidden = !open; menuBtn.setAttribute('aria-expanded', String(open)); }
  menuBtn.addEventListener('click', function () { menu(mnav.hidden); });
  $$('a', mnav).forEach(function (a) { a.addEventListener('click', function () { menu(false); }); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') menu(false); });

  /* ---------- booking ---------- */
  function option(name, value, text, checked, disabled) {
    var l = document.createElement('label'); l.className = 'opt';
    var i = document.createElement('input'); i.type = 'radio'; i.name = name; i.value = value; i.checked = !!checked; i.disabled = !!disabled;
    var s = document.createElement('span'); s.textContent = text;
    l.appendChild(i); l.appendChild(s); return l;
  }
  function renderDocs() {
    var box = $('#docOpts'); box.textContent = '';
    var list = BOOK.doctors.filter(function (d) { return !state.svc || d.sv.indexOf(state.svc) > -1; });
    if (state.doc && state.doc !== 'any' && !list.some(function (d) { return d.id === state.doc; })) state.doc = null;
    box.appendChild(option('doc', 'any', L('anyDoc'), state.doc === 'any'));
    list.forEach(function (d) { box.appendChild(option('doc', d.id, L('d_' + d.id), state.doc === d.id)); });
  }
  /* dentists whose hours count: the chosen one, else everyone who offers the service; none listed means clinic hours */
  function pool() {
    var one = BOOK.doctors.filter(function (d) { return d.id === state.doc; });
    return one.length ? one : BOOK.doctors.filter(function (d) { return d.sv.indexOf(state.svc) > -1; });
  }
  function slotsFor(off) {
    var n = riyadhNow(), wd = new Date(Date.UTC(n.y, n.m, n.d + off)).getUTCDay(), list = pool(), shifts = [], seen = {}, out = [];
    if (!list.length) { if (wd !== 5) shifts = [[OPEN, CLOSE]]; }
    else list.forEach(function (d) { if (d.days.indexOf(wd) > -1) shifts = shifts.concat(d.shifts); });
    shifts.forEach(function (s) { for (var m = s[0]; m + 30 <= s[1]; m += 60) seen[m] = true; });
    Object.keys(seen).map(Number).sort(function (a, b) { return a - b; })
      .forEach(function (m) { out.push({ m: m, past: off === 0 && m <= n.min + 30 }); });
    return out;
  }
  function dayList() {
    var n = riyadhNow(), out = [];
    for (var off = 0; out.length < 8 && off < 30; off++) {
      var slots = slotsFor(off);
      if (!slots.length) continue;
      out.push({ off: off, date: new Date(Date.UTC(n.y, n.m, n.d + off)), full: slots.every(function (s) { return s.past; }) });
    }
    return out;
  }
  /* a new service or dentist changes the free times */
  function resetTime() { state.day = null; state.slot = null; renderDays(); renderSlots(); }
  function loc() { return lang === 'ar' ? 'ar-SA-u-ca-gregory-nu-latn' : 'en-GB'; }
  function dayName(d) {
    var w = d.off === 0 ? L('today') : d.off === 1 ? L('tomorrow') : d.date.toLocaleDateString(loc(), { weekday: 'long', timeZone: 'UTC' });
    return w + ' ' + d.date.toLocaleDateString(loc(), { day: 'numeric', month: 'short', timeZone: 'UTC' });
  }
  function timeName(m) {
    var h = Math.floor(m / 60), mm = ('0' + (m % 60)).slice(-2);
    return ((h + 11) % 12 + 1) + ':' + mm + ' ' + (h < 12 ? L('am') : L('pm'));
  }
  function renderDays() {
    var box = $('#days'); box.textContent = '';
    dayList().forEach(function (d) { box.appendChild(option('day', d.off, dayName(d), state.day === d.off, d.full)); });
  }
  function renderSlots() {
    var box = $('#slots'); box.textContent = '';
    if (state.day === null) return;
    slotsFor(state.day).forEach(function (s) { box.appendChild(option('slot', s.m, timeName(s.m), state.slot === s.m, s.past)); });
  }
  function timeText() {
    var d = dayList().filter(function (x) { return x.off === state.day; })[0];
    return d && state.slot !== null ? dayName(d) + '، ' + timeName(state.slot) : '';
  }
  function docText() { return state.doc ? L(state.doc === 'any' ? 'anyDoc' : 'd_' + state.doc) : ''; }
  function summary() {
    $('#sService').textContent = state.svc ? L('s_' + state.svc) : '';
    $('#sDoc').textContent = docText();
    var tx = timeText(); if (lang === 'en') tx = tx.replace('، ', ', ');
    $('#sTime').textContent = tx;
    if (!$('#bookOk').hidden) $('#okText').textContent = [$('#sService').textContent, docText(), tx].join(' | ');
  }
  function err(id, k) {
    var e = $('#' + id);
    e.hidden = !k; if (k) { e.dataset.k = k; e.textContent = L(k); }
  }
  function ready(step) { return step === 1 ? !!state.svc : step === 2 ? !!state.doc : step === 3 ? state.day !== null && state.slot !== null : true; }
  function show(step) {
    state.step = step;
    $$('.pane').forEach(function (p) { p.hidden = +p.dataset.pane !== step; });
    $$('.stp').forEach(function (b) {
      var n = +b.dataset.go;
      var reachable = true; for (var i = 1; i < n; i++) if (!ready(i)) reachable = false;
      b.disabled = !reachable;
      if (n === step) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
      b.classList.toggle('done', n < step);
    });
    $('#backBtn').hidden = step === 1;
    $('#nextBtn').hidden = step === 4;
    $('#submitBtn').hidden = step !== 4;
    summary();
  }
  $('#bookForm').addEventListener('change', function (e) {
    var t = e.target;
    if (t.name === 'svc') { state.svc = t.value; err('e1'); renderDocs(); resetTime(); }
    if (t.name === 'doc') { state.doc = t.value; err('e2'); resetTime(); }
    if (t.name === 'day') { state.day = +t.value; state.slot = null; renderSlots(); }
    if (t.name === 'slot') { state.slot = +t.value; err('e3'); }
    show(state.step);
  });
  $('#nextBtn').addEventListener('click', function () {
    if (!ready(state.step)) { err('e' + state.step, ['errSvc', 'errDoc', 'errTime'][state.step - 1]); return; }
    show(state.step + 1);
  });
  $('#backBtn').addEventListener('click', function () { show(state.step - 1); });
  $$('.stp').forEach(function (b) { b.addEventListener('click', function () { show(+b.dataset.go); }); });
  $('#bookForm').addEventListener('submit', function (e) {
    e.preventDefault();
    if (state.step !== 4) return;
    var name = $('#bName').value.trim(), phone = $('#bPhone').value.replace(/[\s-]/g, '');
    var okPhone = /^(\+?966|0)?5\d{8}$/.test(phone);
    err('eName', name ? null : 'errName'); err('ePhone', okPhone ? null : 'errPhone');
    if (!name || !okPhone) return;
    $('#bookForm').hidden = true; $('.stepper-box').hidden = true; $('#bookOk').hidden = false;
    summary(); $('#bookOk').focus({ preventScroll: true });
  });
  $('#againBtn').addEventListener('click', function () {
    state = { step: 1, svc: null, doc: null, day: null, slot: null };
    $('#bookForm').reset(); $('#bookForm').hidden = false; $('.stepper-box').hidden = false; $('#bookOk').hidden = true;
    renderDocs(); renderDays(); renderSlots(); show(1);
  });
  // "book this" links from services and dentists preselect, then the anchor scrolls to the form
  function ensureForm() { if (!$('#bookOk').hidden) $('#againBtn').click(); }
  $$('[data-pick]').forEach(function (a) {
    a.addEventListener('click', function () {
      ensureForm(); state.svc = a.dataset.pick;
      $('input[name=svc][value="' + state.svc + '"]').checked = true;
      state.doc = null; err('e1'); renderDocs(); resetTime(); show(2);
    });
  });
  $$('[data-doc]').forEach(function (a) {
    a.addEventListener('click', function () {
      ensureForm();
      var d = BOOK.doctors.filter(function (x) { return x.id === a.dataset.doc; })[0];
      if (!state.svc || d.sv.indexOf(state.svc) < 0) { state.svc = d.sv[0]; $('input[name=svc][value="' + state.svc + '"]').checked = true; }
      state.doc = d.id; err('e1'); err('e2'); renderDocs(); resetTime(); show(3);
    });
  });

  /* ---------- map (loads only on request) and demo message form ---------- */
  $('#mapBtn').addEventListener('click', function () {
    var f = document.createElement('iframe');
    f.src = 'https://maps.google.com/maps?q=28.3813809,36.5706268&z=16&output=embed&hl=' + lang;
    f.title = 'Google Maps'; f.loading = 'lazy';
    $('#map').appendChild(f); $('#mapBtn').hidden = true;
  });
  $('#contactForm').addEventListener('submit', function (e) { e.preventDefault(); $('#contactOk').hidden = false; e.target.reset(); });

  /* ---------- the logo's heart draws itself once around the entrance photo ---------- */
  document.documentElement.classList.add('js');
  applyLang(); show(1);
  setInterval(openState, 60000);
})();
