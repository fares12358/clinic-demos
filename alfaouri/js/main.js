(function () {
  'use strict';
  var root = document.documentElement;
  var dict = window.I18N || { ar: {}, en: {} };
  var $ = function (s, c) { return (c || document).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); };
  var L = function (k) { return dict[root.lang][k]; };
  var locale = function () { return root.lang === 'ar' ? 'ar-SA-u-nu-latn-ca-gregory' : 'en-US'; };

  /* ---------- Riyadh time helpers ---------- */
  function riyadhNow() {
    var p = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Riyadh', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date());
    var o = {}; p.forEach(function (x) { o[x.type] = x.value; });
    var h = parseInt(o.hour, 10) % 24;
    return { y: +o.year, m: +o.month, d: +o.day, minutes: h * 60 + (+o.minute) };
  }
  function utcDate(y, m, d) { return new Date(Date.UTC(y, m - 1, d, 12)); }
  var OPEN = 13 * 60, CLOSE = 20 * 60;
  function isClosedDay(wd) { return wd === 4 || wd === 5; } // Thursday, Friday
  function fmtTime(mins) {
    return new Intl.DateTimeFormat(locale(), { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'UTC' }).format(new Date(Date.UTC(2000, 0, 1, Math.floor(mins / 60), mins % 60)));
  }
  function fmtDay(date, opts) { return new Intl.DateTimeFormat(locale(), Object.assign({ timeZone: 'UTC' }, opts)).format(date); }

  /* ---------- language ---------- */
  function setLang(lang) {
    var d = dict[lang];
    root.lang = lang;
    root.dir = lang === 'ar' ? 'rtl' : 'ltr';
    $$('[data-i18n]').forEach(function (el) {
      var k = el.getAttribute('data-i18n');
      if (d[k] === undefined) return;
      if (/\n/.test(d[k])) {
        el.textContent = '';
        d[k].split('\n').forEach(function (line, i) { if (i) el.appendChild(document.createElement('br')); el.appendChild(document.createTextNode(line)); });
      } else el.textContent = d[k];
    });
    $$('[data-i18n-aria]').forEach(function (el) { el.setAttribute('aria-label', d[el.getAttribute('data-i18n-aria')]); });
    $$('[data-i18n-alt]').forEach(function (el) { el.setAttribute('alt', d[el.getAttribute('data-i18n-alt')]); });
    $$('[data-i18n-content]').forEach(function (el) { el.setAttribute('content', d[el.getAttribute('data-i18n-content')]); });
    document.title = d.title;
    try { localStorage.setItem('lang', lang); } catch (e) {}
    renderDays(); renderSlots(); renderSummary(); renderOpen();
    // list items that mix inline spans keep their own data-i18n, but reviews/quotes keep authored markup
  }
  $('#langBtn').addEventListener('click', function () { setLang(root.lang === 'ar' ? 'en' : 'ar'); });

  /* ---------- menu ---------- */
  var menuBtn = $('#menuBtn'), mobileNav = $('#mobileNav');
  menuBtn.addEventListener('click', function () {
    var open = mobileNav.classList.toggle('hidden') === false;
    menuBtn.setAttribute('aria-expanded', String(open));
  });
  mobileNav.addEventListener('click', function (e) {
    if (e.target.tagName === 'A') { mobileNav.classList.add('hidden'); menuBtn.setAttribute('aria-expanded', 'false'); }
  });

  /* ---------- open now / hours ---------- */
  function renderOpen() {
    var n = riyadhNow(), wd = utcDate(n.y, n.m, n.d).getUTCDay();
    var el = $('#openText'), pill = $('#openNow');
    var open = !isClosedDay(wd) && n.minutes >= OPEN && n.minutes < CLOSE;
    if (open) el.textContent = L('openNow');
    else if (!isClosedDay(wd) && n.minutes < OPEN) el.textContent = L('openLater');
    else {
      var k = 1; while (isClosedDay(utcDate(n.y, n.m, n.d + k).getUTCDay())) k++;
      var nd = utcDate(n.y, n.m, n.d + k);
      el.textContent = L('openNext') + ' ' + fmtDay(nd, { weekday: 'long' }) + ' ' + fmtTime(OPEN);
    }
    pill.firstElementChild.style.background = open ? '#7ddc9a' : '#dcbd77'; pill.firstElementChild.style.color = open ? '#7ddc9a' : '#dcbd77';
    $$('#hours .hrow').forEach(function (r) { r.classList.toggle('today', +r.getAttribute('data-day') === wd); });
  }

  /* ---------- booking ---------- */
  var state = { svc: null, day: null, time: null };
  var DAYS = 14;

  function renderDays() {
    var g = $('#dayGroup'); g.textContent = '';
    var n = riyadhNow();
    for (var i = 0; i < DAYS; i++) {
      var dt = utcDate(n.y, n.m, n.d + i), wd = dt.getUTCDay(), key = dt.toISOString().slice(0, 10);
      var closed = isClosedDay(wd);
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'opt day'; b.setAttribute('role', 'radio');
      b.setAttribute('aria-checked', String(state.day === key)); b.setAttribute('data-day', key);
      if (closed) { b.disabled = true; }
      var s1 = document.createElement('small'); s1.textContent = fmtDay(dt, { weekday: 'short' });
      var s2 = document.createElement('b'); s2.textContent = fmtDay(dt, { day: 'numeric' });
      var s3 = document.createElement('small'); s3.textContent = closed ? L('closed') : fmtDay(dt, { month: 'short' });
      b.appendChild(s1); b.appendChild(s2); b.appendChild(s3);
      g.appendChild(b);
    }
  }

  function renderSlots() {
    var box = $('#slotGroups'), hint = $('#slotHint');
    if (!state.day) { box.classList.add('hidden'); hint.classList.remove('hidden'); return; }
    hint.classList.add('hidden'); box.classList.remove('hidden'); box.textContent = '';
    var n = riyadhNow(), isToday = state.day === utcDate(n.y, n.m, n.d).toISOString().slice(0, 10);
    [['slotAfternoon', 13 * 60, 17 * 60], ['slotEvening', 17 * 60, 20 * 60]].forEach(function (grp) {
      var h = document.createElement('p'); h.className = 'mb-2 mt-3 text-sm font-semibold text-wine'; h.textContent = L(grp[0]); box.appendChild(h);
      var wrap = document.createElement('div'); wrap.className = 'grid grid-cols-3 gap-2 min-[420px]:grid-cols-4'; wrap.setAttribute('role', 'radiogroup'); wrap.setAttribute('aria-label', L(grp[0]));
      for (var m = grp[1]; m < grp[2]; m += 30) {
        var b = document.createElement('button'); b.type = 'button'; b.className = 'opt slot'; b.setAttribute('role', 'radio');
        b.setAttribute('data-time', String(m)); b.setAttribute('aria-checked', String(state.time === m));
        b.textContent = fmtTime(m);
        if (isToday && m <= n.minutes + 30) b.disabled = true;
        wrap.appendChild(b);
      }
      box.appendChild(wrap);
    });
  }

  function svcLabel() { return state.svc ? L(state.svc + 't') : null; }
  function dayLabel() {
    if (!state.day) return null; var p = state.day.split('-');
    return fmtDay(utcDate(+p[0], +p[1], +p[2]), { weekday: 'long', day: 'numeric', month: 'long' });
  }
  function setSum(id, val) {
    var el = $('#' + id);
    if (val) { el.textContent = val; el.classList.remove('empty'); el.removeAttribute('data-i18n'); }
    else { el.textContent = L('sumEmpty'); el.classList.add('empty'); el.setAttribute('data-i18n', 'sumEmpty'); }
  }
  function renderSteps() {
    var ok = [!!state.svc, !!state.day, state.time !== null, !!$('#bName').value.trim() && $('#bPhone').value.replace(/\D/g, '').length >= 9];
    $$('.step-h').forEach(function (h) { h.classList.toggle('done', ok[+h.getAttribute('data-step') - 1]); });
  }
  function renderSummary() {
    setSum('sService', svcLabel()); setSum('sDay', dayLabel());
    setSum('sTime', state.time !== null ? fmtTime(state.time) : null);
    setSum('sName', $('#bName').value.trim() || null); setSum('sPhone', $('#bPhone').value.trim() || null);
    renderSteps();
  }
  function selectSvc(k) {
    state.svc = k;
    $$('#svcGroup .opt').forEach(function (b) { b.setAttribute('aria-checked', String(b.getAttribute('data-svc') === k)); });
    $('#eService').classList.add('hidden'); renderSummary();
  }

  $('#svcGroup').addEventListener('click', function (e) { var b = e.target.closest('.opt'); if (b) selectSvc(b.getAttribute('data-svc')); });
  $('#dayGroup').addEventListener('click', function (e) {
    var b = e.target.closest('.opt'); if (!b || b.disabled) return;
    state.day = b.getAttribute('data-day'); state.time = null; $('#eDay').classList.add('hidden');
    $$('#dayGroup .opt').forEach(function (x) { x.setAttribute('aria-checked', String(x === b)); });
    renderSlots(); renderSummary();
  });
  $('#slotGroups').addEventListener('click', function (e) {
    var b = e.target.closest('.opt'); if (!b || b.disabled) return;
    state.time = +b.getAttribute('data-time'); $('#eTime').classList.add('hidden');
    $$('#slotGroups .opt').forEach(function (x) { x.setAttribute('aria-checked', String(x === b)); });
    renderSummary();
  });
  $$('[data-pick]').forEach(function (a) { a.addEventListener('click', function () { selectSvc(a.getAttribute('data-pick')); }); });
  ['bName', 'bPhone'].forEach(function (id) { $('#' + id).addEventListener('input', function () { $('#e' + id.slice(1)).classList.add('hidden'); renderSummary(); }); });

  $('#bookForm').addEventListener('submit', function (e) {
    e.preventDefault(); // demo: never sends anything
    var bad = [];
    if (!state.svc) bad.push('eService');
    if (!state.day) bad.push('eDay');
    else if (state.time === null) bad.push('eTime');
    if (!$('#bName').value.trim()) bad.push('eName');
    if ($('#bPhone').value.replace(/\D/g, '').length < 9) bad.push('ePhone');
    $$('.err').forEach(function (x) { x.classList.add('hidden'); });
    if (bad.length) { bad.forEach(function (id) { $('#' + id).classList.remove('hidden'); }); var f = $('#' + bad[0]); f.scrollIntoView({ block: 'center', behavior: 'smooth' }); return; }
    $('#okText').textContent = [svcLabel(), dayLabel(), fmtTime(state.time), $('#bName').value.trim(), $('#bPhone').value.trim()].join(' | ');
    $('#bookOk').classList.remove('hidden'); $('#bookSubmit').classList.add('hidden');
    $('#bookOk').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  });
  $('#bookAgain').addEventListener('click', function () {
    state = { svc: null, day: null, time: null }; $('#bookForm').reset();
    $$('#svcGroup .opt').forEach(function (b) { b.setAttribute('aria-checked', 'false'); });
    renderDays(); renderSlots(); renderSummary();
    $('#bookOk').classList.add('hidden'); $('#bookSubmit').classList.remove('hidden');
  });

  /* ---------- contact ---------- */
  $('#contactForm').addEventListener('submit', function (e) { e.preventDefault(); $('#contactMsg').classList.remove('hidden'); });
  $('#copyAddr').addEventListener('click', function () {
    var txt = dict[root.lang].cAddrVal, label = $('#copyText');
    function done() { label.textContent = L('cCopied'); setTimeout(function () { label.textContent = L('cCopy'); }, 1800); }
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(done, done); else done();
  });

  /* ---------- header state ---------- */
  var hdr = $('#hdr');
  function onScroll() { hdr.classList.toggle('scrolled', window.scrollY > 24); }
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();

  /* ---------- reveal + count-up (once) ---------- */
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function count(el) {
    var to = parseFloat(el.getAttribute('data-to')), dec = +el.getAttribute('data-dec') || 0, sep = el.getAttribute('data-sep');
    var t0 = null, dur = 1100;
    function fmt(v) { var t = v.toFixed(dec); return sep ? Number(t).toLocaleString('en-US') : t; }
    function step(ts) { if (t0 === null) t0 = ts; var p = Math.min(1, (ts - t0) / dur), e = 1 - Math.pow(1 - p, 3); el.textContent = fmt(to * e); if (p < 1) requestAnimationFrame(step); else el.textContent = fmt(to); }
    requestAnimationFrame(step);
  }
  if ('IntersectionObserver' in window && !reduce) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (en) {
        if (!en.isIntersecting) return;
        en.target.classList.add('in');
        $$('.cnt', en.target).forEach(count);
        io.unobserve(en.target);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    $$('[data-rv]').forEach(function (el) { io.observe(el); });
  } else { $$('[data-rv]').forEach(function (el) { el.classList.add('in'); }); }

  /* ---------- init ---------- */
  var saved = null; try { saved = localStorage.getItem('lang'); } catch (e) {}
  renderDays(); renderSlots(); renderSummary(); renderOpen();
  if (saved === 'en') setLang('en');
  setInterval(renderOpen, 60000);
})();
