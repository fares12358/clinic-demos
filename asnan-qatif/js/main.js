/* Asnan Al Qatif demo: language, menu, open-now per branch, offer tabs, team filter, four-step demo booking. Nothing is sent anywhere. */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var KEY = 'asnanqatif-lang';
  var lang = 'ar';
  try { lang = localStorage.getItem(KEY) === 'en' ? 'en' : 'ar'; } catch (e) {}
  var L = function (k) { return window.I18N[lang][k]; };
  var BOOK = window.BOOK;
  var state = { step: 1, br: null, svc: null, doc: 'any', day: null, slot: null };
  var mapBranch = 'nasira';

  /* ---------- Riyadh time, whatever the visitor's zone ---------- */
  function riyadhNow() {
    var d = new Date(Date.now() + 3 * 36e5);
    return { y: d.getUTCFullYear(), m: d.getUTCMonth(), d: d.getUTCDate(), wd: d.getUTCDay(), min: d.getUTCHours() * 60 + d.getUTCMinutes() };
  }
  function timeName(m) {
    var h = Math.floor(m / 60), mm = ('0' + (m % 60)).slice(-2);
    return ((h + 11) % 12 + 1) + ':' + mm + ' ' + (h < 12 ? L('am') : L('pm'));
  }
  function openState() {
    var n = riyadhNow();
    Object.keys(BOOK.branches).forEach(function (id) {
      var week = BOOK.branches[id].week, today = week[n.wd], open = false, text;
      if (today && n.min >= today[0] && n.min < today[1]) { open = true; text = L('openTill') + ' ' + timeName(today[1]); }
      else if (today && n.min < today[0]) text = L('opensToday') + ' ' + timeName(today[0]);
      else if (week[(n.wd + 1) % 7]) text = L('opensTomorrow') + ' ' + timeName(week[(n.wd + 1) % 7][0]);
      else text = L('opensSatAt') + ' ' + timeName(week[6][0]);
      $('[data-state="' + id + '"]').textContent = text;
      $('[data-dot="' + id + '"]').classList.toggle('on', open);
    });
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
    if ($('#map iframe')) loadMap();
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

  /* ---------- offers: tabs, and the whole block disappears after its end date ---------- */
  var n0 = riyadhNow();
  if (Date.UTC(n0.y, n0.m, n0.d) > Date.UTC(2027, 0, 4)) $('#offers').hidden = true;
  var tabs = $$('[role=tab]');
  function pickTab(tab, focus) {
    tabs.forEach(function (x) {
      var on = x === tab;
      x.setAttribute('aria-selected', String(on)); x.tabIndex = on ? 0 : -1;
      $('#' + x.getAttribute('aria-controls')).hidden = !on;
    });
    if (focus) tab.focus();
  }
  tabs.forEach(function (tab, i) {
    tab.addEventListener('click', function () { pickTab(tab); });
    tab.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      var step = (e.key === 'ArrowRight') === (document.documentElement.dir === 'ltr') ? 1 : -1;
      e.preventDefault(); pickTab(tabs[(i + step + tabs.length) % tabs.length], true);
    });
  });

  /* ---------- team filter ---------- */
  $$('[data-f]').forEach(function (b) {
    b.addEventListener('click', function () {
      $$('[data-f]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      $$('.doc').forEach(function (d) { d.hidden = b.dataset.f !== 'all' && d.dataset.g !== b.dataset.f; });
    });
  });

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
    if (state.doc !== 'any' && !list.some(function (d) { return d.id === state.doc; })) state.doc = 'any';
    box.appendChild(option('doc', 'any', L('anyDoc'), state.doc === 'any'));
    list.forEach(function (d) { box.appendChild(option('doc', d.id, L('d_' + d.id), state.doc === d.id)); });
  }
  function slotsFor(off) {
    var n = riyadhNow(), wd = new Date(Date.UTC(n.y, n.m, n.d + off)).getUTCDay();
    var shift = state.br && BOOK.branches[state.br].week[wd], out = [];
    if (!shift) return out;
    for (var m = shift[0]; m + 60 <= shift[1]; m += 60) out.push({ m: m, past: off === 0 && m <= n.min + 30 });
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
  function resetTime() { state.day = null; state.slot = null; renderDays(); renderSlots(); }
  function loc() { return lang === 'ar' ? 'ar-SA-u-ca-gregory-nu-latn' : 'en-GB'; }
  function dayName(d) {
    var w = d.off === 0 ? L('today') : d.off === 1 ? L('tomorrow') : d.date.toLocaleDateString(loc(), { weekday: 'long', timeZone: 'UTC' });
    return w + ' ' + d.date.toLocaleDateString(loc(), { day: 'numeric', month: 'short', timeZone: 'UTC' });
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
    return d && state.slot !== null ? dayName(d) + (lang === 'ar' ? '، ' : ', ') + timeName(state.slot) : '';
  }
  function docText() { return L(state.doc === 'any' ? 'anyDoc' : 'd_' + state.doc); }
  function summary() {
    $('#sBranch').textContent = state.br ? L('b_' + state.br) : '';
    $('#sService').textContent = state.svc ? L('s_' + state.svc) : '';
    $('#sDoc').textContent = docText();
    $('#sTime').textContent = timeText();
    if (!$('#bookOk').hidden) $('#okText').textContent = [$('#sBranch').textContent, $('#sService').textContent, docText(), timeText()].join(' | ');
  }
  function err(id, k) {
    var e = $('#' + id);
    e.hidden = !k; if (k) { e.dataset.k = k; e.textContent = L(k); }
  }
  function ready(step) { return step === 1 ? !!state.br : step === 2 ? !!state.svc : step === 3 ? state.day !== null && state.slot !== null : true; }
  function show(step) {
    state.step = step;
    $$('.pane').forEach(function (p) { p.hidden = +p.dataset.pane !== step; });
    $$('.stp').forEach(function (b) {
      var n = +b.dataset.go, reachable = true;
      for (var i = 1; i < n; i++) if (!ready(i)) reachable = false;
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
    if (t.name === 'br') { state.br = t.value; err('e1'); resetTime(); }
    if (t.name === 'svc') { state.svc = t.value; err('e2'); renderDocs(); }
    if (t.name === 'doc') state.doc = t.value;
    if (t.name === 'day') { state.day = +t.value; state.slot = null; renderSlots(); }
    if (t.name === 'slot') { state.slot = +t.value; err('e3'); }
    show(state.step);
  });
  $('#nextBtn').addEventListener('click', function () {
    if (!ready(state.step)) { err('e' + state.step, ['errBr', 'errSvc', 'errTime'][state.step - 1]); return; }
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
    state = { step: 1, br: null, svc: null, doc: 'any', day: null, slot: null };
    $('#bookForm').reset(); $('#bookForm').hidden = false; $('.stepper-box').hidden = false; $('#bookOk').hidden = true;
    renderDocs(); renderDays(); renderSlots(); show(1);
  });

  /* links elsewhere on the page preselect a branch, service or doctor; the anchor then scrolls to the form */
  function ensureForm() { if (!$('#bookOk').hidden) $('#againBtn').click(); }
  function check(name, value) { $('input[name=' + name + '][value="' + value + '"]').checked = true; }
  function firstOpenStep() { return !state.br ? 1 : !state.svc ? 2 : 3; }
  $$('[data-branch]').forEach(function (a) {
    a.addEventListener('click', function () {
      ensureForm(); state.br = a.dataset.branch; check('br', state.br); err('e1'); resetTime(); show(firstOpenStep());
    });
  });
  $$('[data-pick]').forEach(function (a) {
    a.addEventListener('click', function () {
      ensureForm(); state.svc = a.dataset.pick; check('svc', state.svc); state.doc = 'any'; err('e2'); renderDocs(); show(firstOpenStep());
    });
  });
  $$('[data-doc]').forEach(function (a) {
    a.addEventListener('click', function () {
      ensureForm();
      var d = BOOK.doctors.filter(function (x) { return x.id === a.dataset.doc; })[0];
      if (!state.svc || d.sv.indexOf(state.svc) < 0) { state.svc = d.sv[0]; check('svc', state.svc); }
      state.doc = d.id; err('e2'); renderDocs(); show(firstOpenStep());
    });
  });

  /* ---------- map (loads only on request) and demo message form ---------- */
  function loadMap() {
    var old = $('#map iframe'); if (old) old.remove();
    var f = document.createElement('iframe');
    f.src = 'https://maps.google.com/maps?q=' + BOOK.branches[mapBranch].geo + '&z=16&output=embed&hl=' + lang;
    f.title = 'Google Maps: ' + L('b_' + mapBranch); f.loading = 'lazy';
    $('#map').appendChild(f); $('#mapBtn').hidden = true;
  }
  $('#mapBtn').addEventListener('click', loadMap);
  $$('[data-map]').forEach(function (b) {
    b.addEventListener('click', function () {
      mapBranch = b.dataset.map;
      $$('[data-map]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      if ($('#map iframe')) loadMap();
    });
  });
  $('#contactForm').addEventListener('submit', function (e) { e.preventDefault(); $('#contactOk').hidden = false; e.target.reset(); });

  applyLang(); show(1);
  setInterval(openState, 60000);
})();
