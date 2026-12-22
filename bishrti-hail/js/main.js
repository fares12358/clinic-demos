/* Bishrti Clinic demo: language, menu, open-now, treatment tabs, four-step demo booking, preselect links, map on request. Nothing is sent anywhere. */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var KEY = 'bishrti-lang';
  var lang = 'ar';
  try { lang = localStorage.getItem(KEY) === 'en' ? 'en' : 'ar'; } catch (e) {}
  var L = function (k) { return window.I18N[lang][k]; };
  var BOOK = window.BOOK;
  var state = { step: 1, svc: null, doc: 'any', day: null, slot: null };

  /* ---------- Saudi time, whatever the visitor's zone ---------- */
  function saudiNow() {
    var d = new Date(Date.now() + 3 * 36e5);
    return { y: d.getUTCFullYear(), m: d.getUTCMonth(), d: d.getUTCDate(), wd: d.getUTCDay(), min: d.getUTCHours() * 60 + d.getUTCMinutes() };
  }
  function timeName(m) {
    if (m === 1440) return L('midnight');
    var h = Math.floor(m / 60) % 24, mm = ('0' + (m % 60)).slice(-2);
    return ((h + 11) % 12 + 1) + ':' + mm + ' ' + (h < 12 ? L('am') : L('pm'));
  }
  function dayWord(wd) {
    return new Date(Date.UTC(2024, 0, 7 + wd)).toLocaleDateString(lang === 'ar' ? 'ar-SA-u-ca-gregory-nu-latn' : 'en-GB', { weekday: 'long', timeZone: 'UTC' });
  }
  /* each weekday holds a list of shifts [openMinute, closeMinute], or null on a closed day */
  function openState() {
    var n = saudiNow(), week = BOOK.week, today = week[n.wd] || [], open = false, text = null, i;
    for (i = 0; i < today.length; i++) {
      if (n.min >= today[i][0] && n.min < today[i][1]) { open = true; text = L('openTill') + ' ' + timeName(today[i][1]); break; }
    }
    if (!open) {
      for (i = 0; i < today.length; i++) if (n.min < today[i][0]) { text = L('opensToday') + ' ' + timeName(today[i][0]); break; }
    }
    if (!text) {
      var k = 1; while (k < 8 && !week[(n.wd + k) % 7]) k++;
      text = (k === 1 ? L('opensTomorrow') : L('opensLater') + ' ' + dayWord((n.wd + k) % 7) + ' ' + L('at')) + ' ' + timeName(week[(n.wd + k) % 7][0][0]);
    }
    $('#openState').textContent = text;
    $('#dot').classList.toggle('on', open);
  }

  /* ---------- language ---------- */
  function applyLang() {
    var html = document.documentElement;
    html.lang = lang; html.dir = lang === 'ar' ? 'rtl' : 'ltr';
    $$('[data-i18n]').forEach(function (e) { var v = L(e.getAttribute('data-i18n')); if (v.indexOf('<') > -1) e.innerHTML = v; else e.textContent = v; });
    $$('[data-i18n-aria]').forEach(function (e) { e.setAttribute('aria-label', L(e.getAttribute('data-i18n-aria'))); });
    $$('[data-i18n-alt]').forEach(function (e) { e.alt = L(e.getAttribute('data-i18n-alt')); });
    $$('[data-i18n-content]').forEach(function (e) { e.content = L(e.getAttribute('data-i18n-content')); });
    document.title = L('title');
    $('#langTxt').textContent = lang === 'ar' ? 'EN' : 'عربي';
    $('#langBtn').setAttribute('aria-label', lang === 'ar' ? 'Switch to English' : 'التبديل إلى العربية');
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

  /* ---------- treatment tabs: the list on one side, the chosen treatment on the other ---------- */
  function tab(id, focus) {
    $$('.tp').forEach(function (p) { p.hidden = p.dataset.t !== id; });
    $$('.tb').forEach(function (b) { var on = b.dataset.t === id; b.setAttribute('aria-selected', String(on)); b.tabIndex = on ? 0 : -1; if (on && focus) b.focus(); });
  }
  $$('.tb').forEach(function (b, i, all) {
    b.addEventListener('click', function () { tab(b.dataset.t); });
    b.addEventListener('keydown', function (e) {
      var k = e.key, d = k === 'ArrowDown' || k === 'ArrowRight' || k === 'ArrowLeft' || k === 'ArrowUp';
      if (!d) return;
      e.preventDefault();
      var dir = (k === 'ArrowDown' || (k === 'ArrowRight' && lang === 'en') || (k === 'ArrowLeft' && lang === 'ar')) ? 1 : -1;
      tab(all[(i + dir + all.length) % all.length].dataset.t, true);
    });
  });
  if ($('.tb')) tab($('.tb').dataset.t);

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
    var n = saudiNow(), wd = new Date(Date.UTC(n.y, n.m, n.d + off)).getUTCDay();
    var shifts = BOOK.week[wd] || [], out = [];
    shifts.forEach(function (shift) {
      for (var m = shift[0]; m + 60 <= shift[1]; m += 60) out.push({ m: m, past: off === 0 && m <= n.min + 30 });
    });
    return out;
  }
  function dayList() {
    var n = saudiNow(), out = [];
    for (var off = 0; out.length < 8 && off < 30; off++) {
      var slots = slotsFor(off);
      if (!slots.length) continue;
      out.push({ off: off, date: new Date(Date.UTC(n.y, n.m, n.d + off)), full: slots.every(function (s) { return s.past; }) });
    }
    return out;
  }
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
    $('#sService').textContent = state.svc ? L('s_' + state.svc) : '';
    $('#sDoc').textContent = docText();
    $('#sTime').textContent = timeText();
    if (!$('#bookOk').hidden) $('#okText').textContent = [$('#sService').textContent, docText(), timeText()].join(' | ');
  }
  function err(id, k) {
    var e = $('#' + id);
    e.hidden = !k; if (k) { e.dataset.k = k; e.textContent = L(k); }
  }
  function ready(step) { return step === 1 ? !!state.svc : step === 3 ? state.day !== null && state.slot !== null : true; }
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
    if (t.name === 'svc') { state.svc = t.value; err('e1'); renderDocs(); }
    if (t.name === 'doc') state.doc = t.value;
    if (t.name === 'day') { state.day = +t.value; state.slot = null; renderSlots(); }
    if (t.name === 'slot') { state.slot = +t.value; err('e3'); }
    show(state.step);
  });
  $('#nextBtn').addEventListener('click', function () {
    if (!ready(state.step)) { err('e' + state.step, state.step === 1 ? 'errSvc' : 'errTime'); return; }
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
    state = { step: 1, svc: null, doc: 'any', day: null, slot: null };
    $('#bookForm').reset(); $('#bookForm').hidden = false; $('.stepper-box').hidden = false; $('#bookOk').hidden = true;
    renderDocs(); renderDays(); renderSlots(); show(1);
  });

  /* links elsewhere on the page preselect a service or doctor; the anchor then scrolls to the form */
  function ensureForm() { if (!$('#bookOk').hidden) $('#againBtn').click(); }
  function check(name, value) { $('input[name=' + name + '][value="' + value + '"]').checked = true; }
  $$('[data-pick]').forEach(function (a) {
    a.addEventListener('click', function () {
      ensureForm(); state.svc = a.dataset.pick; check('svc', state.svc); state.doc = 'any'; err('e1'); renderDocs(); show(2);
    });
  });
  $$('[data-doc]').forEach(function (a) {
    a.addEventListener('click', function () {
      ensureForm();
      var d = BOOK.doctors.filter(function (x) { return x.id === a.dataset.doc; })[0];
      if (!state.svc || d.sv.indexOf(state.svc) < 0) { state.svc = d.sv[0]; check('svc', state.svc); }
      state.doc = d.id; err('e1'); renderDocs(); show(3);
    });
  });

  /* ---------- map (loads only on request) and demo message form ---------- */
  function loadMap() {
    var old = $('#map iframe'); if (old) old.remove();
    var f = document.createElement('iframe');
    f.src = 'https://maps.google.com/maps?q=27.5240566,41.6687022&z=17&output=embed&hl=' + lang;
    f.title = 'Google Maps'; f.loading = 'lazy';
    $('#map').appendChild(f); $('#mapBtn').hidden = true;
  }
  $('#mapBtn').addEventListener('click', loadMap);
  $('#contactForm').addEventListener('submit', function (e) { e.preventDefault(); $('#contactOk').hidden = false; e.target.reset(); });

  applyLang(); show(1);
  setInterval(openState, 60000);
})();
