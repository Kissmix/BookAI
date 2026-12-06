/* Книжный ИИ — общий запуск: тема, шапка, карточки, аккордеоны, затем скрипт страницы */
(function (BookAI) {
  'use strict';

  var u = BookAI.utils;
  var ui = BookAI.ui;

  BookAI.pages = BookAI.pages || {};

  function initAccordions() {
    u.qsa('.js-accordion').forEach(function (accordion) {
      u.qsa('.accordion__trigger', accordion).forEach(function (btn) {
        btn.addEventListener('click', function () {
          var expanded = btn.getAttribute('aria-expanded') === 'true';
          var panel = document.getElementById(btn.getAttribute('aria-controls'));
          btn.setAttribute('aria-expanded', String(!expanded));
          if (panel) panel.hidden = expanded;
        });
      });
    });
  }

  function init() {
    BookAI.theme.apply(BookAI.theme.get());
    ui.card.init();
    ui.header.init();
    initAccordions();

    var page = document.body.dataset.page;
    var initPage = BookAI.pages[page];
    if (typeof initPage === 'function') {
      try {
        initPage();
      } catch (e) {
        console.error(e);
        ui.toast('Не удалось загрузить страницу. Обновите её.', 'error');
      }
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(window.BookAI = window.BookAI || {});
