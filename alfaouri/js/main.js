(function () {
  'use strict';
  var root = document.documentElement;
  var dict = window.I18N || { ar: {}, en: {} };

  function setLang(lang) {
    var d = dict[lang];
    root.lang = lang;
    root.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      var k = el.getAttribute('data-i18n');
      if (d[k] === undefined) return;
      if (/\n/.test(d[k])) { el.innerHTML = ''; d[k].split('\n').forEach(function (line, i) { if (i) el.appendChild(document.createElement('br')); el.appendChild(document.createTextNode(line)); }); }
      else el.textContent = d[k];
    });
    document.querySelectorAll('[data-i18n-ph]').forEach(function (el) { el.setAttribute('placeholder', d[el.getAttribute('data-i18n-ph')]); });
    document.querySelectorAll('[data-i18n-aria]').forEach(function (el) { el.setAttribute('aria-label', d[el.getAttribute('data-i18n-aria')]); });
    document.querySelectorAll('[data-i18n-alt]').forEach(function (el) { el.setAttribute('alt', d[el.getAttribute('data-i18n-alt')]); });
    document.querySelectorAll('[data-i18n-content]').forEach(function (el) { el.setAttribute('content', d[el.getAttribute('data-i18n-content')]); });
    document.querySelectorAll('#bTime option[data-ar]').forEach(function (o) { o.textContent = o.getAttribute('data-' + lang); });
    document.title = d.title;
    try { localStorage.setItem('lang', lang); } catch (e) {}
  }

  var langBtn = document.getElementById('langBtn');
  langBtn.addEventListener('click', function () { setLang(root.lang === 'ar' ? 'en' : 'ar'); });

  var saved = null;
  try { saved = localStorage.getItem('lang'); } catch (e) {}
  if (saved === 'en') setLang('en');

  // mobile menu
  var menuBtn = document.getElementById('menuBtn');
  var mobileNav = document.getElementById('mobileNav');
  menuBtn.addEventListener('click', function () {
    var open = mobileNav.classList.toggle('hidden') === false;
    menuBtn.setAttribute('aria-expanded', String(open));
  });
  mobileNav.addEventListener('click', function (e) {
    if (e.target.tagName === 'A') { mobileNav.classList.add('hidden'); menuBtn.setAttribute('aria-expanded', 'false'); }
  });

  // demo forms: never submit anywhere
  function demo(formId, msgId) {
    var f = document.getElementById(formId), m = document.getElementById(msgId);
    f.addEventListener('submit', function (e) { e.preventDefault(); m.classList.remove('hidden'); });
  }
  demo('bookForm', 'bookMsg');
  demo('contactForm', 'contactMsg');

  // booking date: today or later
  var dateEl = document.getElementById('bDate');
  if (dateEl) { dateEl.min = new Date().toISOString().slice(0, 10); }

  // light reveal animation
  var items = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
    }, { threshold: 0.12 });
    items.forEach(function (el) { io.observe(el); });
  } else { items.forEach(function (el) { el.classList.add('in'); }); }
})();
