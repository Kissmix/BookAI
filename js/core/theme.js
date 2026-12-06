/* Книжный ИИ — светлая и тёмная тема */
(function (BookAI) {
  'use strict';

  var KEY = 'bookai:theme';

  function get() {
    try {
      var saved = window.localStorage.getItem(KEY);
      if (saved === 'dark' || saved === 'light') return saved;
    } catch (e) { /* хранилище недоступно */ }
    try {
      if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) return 'dark';
    } catch (e) { /* matchMedia недоступен */ }
    return 'light';
  }

  function apply(theme) {
    document.documentElement.setAttribute('data-theme', theme);
  }

  function set(theme) {
    apply(theme);
    try { window.localStorage.setItem(KEY, theme); } catch (e) { /* не критично */ }
  }

  function toggle() {
    var next = get() === 'dark' ? 'light' : 'dark';
    set(next);
    return next;
  }

  BookAI.theme = { get: get, apply: apply, set: set, toggle: toggle };
})(window.BookAI = window.BookAI || {});
