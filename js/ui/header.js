/* Книжный ИИ — шапка: меню, тема, счётчик избранного, индикатор режима ИИ */
(function (BookAI) {
  'use strict';

  var u = BookAI.utils;
  var ui = BookAI.ui = BookAI.ui || {};

  function refresh() {
    var count = BookAI.storage.getFavorites().length;
    u.qsa('.js-fav-count').forEach(function (badge) {
      badge.textContent = count > 99 ? '99+' : String(count);
      badge.hidden = count === 0;
    });

    var settings = BookAI.storage.getSettings();
    var mode = ui.settings.describeMode(settings);
    u.qsa('.js-mode-badge').forEach(function (badge) {
      badge.textContent = mode.short;
      badge.title = mode.label;
      badge.classList.toggle('is-ai', settings.mode !== 'demo');
    });
  }

  function init() {
    var burger = u.qs('.js-burger');
    var nav = u.qs('#site-nav');

    function closeMenu() {
      if (!burger || !nav) return;
      burger.setAttribute('aria-expanded', 'false');
      nav.classList.remove('is-open');
    }

    if (burger && nav) {
      burger.addEventListener('click', function () {
        var open = burger.getAttribute('aria-expanded') === 'true';
        burger.setAttribute('aria-expanded', String(!open));
        nav.classList.toggle('is-open', !open);
      });
      u.qsa('.site-nav__link', nav).forEach(function (link) {
        link.addEventListener('click', closeMenu);
      });
      document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') closeMenu();
      });
      document.addEventListener('click', function (e) {
        if (!nav.classList.contains('is-open')) return;
        if (nav.contains(e.target) || burger.contains(e.target)) return;
        closeMenu();
      });
    }

    u.qsa('.js-theme-toggle').forEach(function (btn) {
      btn.addEventListener('click', function () { BookAI.theme.toggle(); });
    });

    u.qsa('.js-settings-open').forEach(function (btn) {
      btn.addEventListener('click', function () { ui.settings.open(); });
    });

    BookAI.storage.onChange(refresh);
    refresh();
  }

  ui.header = { init: init, refresh: refresh };
})(window.BookAI = window.BookAI || {});
