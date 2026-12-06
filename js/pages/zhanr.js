/* Книжный ИИ — страница жанра: список книг жанра и подбор через ИИ прямо на странице */
(function (BookAI) {
  'use strict';

  var u = BookAI.utils;
  var ui = BookAI.ui;
  BookAI.pages = BookAI.pages || {};

  var PAGE_SIZE = 12;

  BookAI.pages.zhanr = function () {
    var slug = document.body.dataset.genre;
    if (!BookAI.genreBySlug[slug]) return;

    var grid = u.qs('#genre-grid');
    var countEl = u.qs('#genre-count');
    var moreBtn = u.qs('#genre-more');
    var form = u.qs('#genre-ai-form');
    var input = u.qs('#genre-ai-text');
    var resultBox = u.qs('#genre-ai-result');
    var submitBtn = form ? form.querySelector('button[type="submit"]') : null;

    var books = BookAI.books.filter(function (b) { return b.genres.indexOf(slug) >= 0; });
    var shown = 0;

    function showMore() {
      var next = books.slice(shown, shown + PAGE_SIZE);
      ui.card.render(grid, next, { append: true });
      shown += next.length;
      moreBtn.hidden = shown >= books.length;
    }

    if (countEl) {
      countEl.textContent = 'В базе ' + books.length + ' ' + u.plural(books.length, ['книга', 'книги', 'книг']) + ' в этом жанре.';
    }
    if (grid) {
      ui.card.render(grid, []);
      showMore();
    }
    if (moreBtn) moreBtn.addEventListener('click', showMore);

    if (!form) return;

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var text = input.value.trim();
      if (!text) {
        ui.toast('Опишите, что хотите прочитать', 'info');
        input.focus();
        return;
      }

      submitBtn.disabled = true;
      resultBox.innerHTML = '';
      var skeleton = u.el('div', { class: 'books-grid' });
      for (var i = 0; i < 3; i++) skeleton.appendChild(u.el('div', { class: 'skeleton skeleton-card' }));
      resultBox.appendChild(skeleton);

      BookAI.api.ai.request(text, { genres: [slug] }, { mode: 'recommend' }).then(function (res) {
        ui.card.renderResult(resultBox, res);
        if (res.fallback) ui.toast('ИИ недоступен: ' + res.error, 'error');
      }).catch(function (err) {
        console.error(err);
        resultBox.innerHTML = '';
        ui.toast('Не удалось выполнить подбор. Попробуйте ещё раз.', 'error');
      }).then(function () {
        submitBtn.disabled = false;
      });
    });
  };
})(window.BookAI = window.BookAI || {});
