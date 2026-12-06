/* Книжный ИИ — страница «Жанры»: количество книг в карточках жанров */
(function (BookAI) {
  'use strict';

  var u = BookAI.utils;
  BookAI.pages = BookAI.pages || {};

  BookAI.pages.zhanry = function () {
    u.qsa('.js-genre-count').forEach(function (node) {
      var slug = node.dataset.genre;
      var count = BookAI.books.filter(function (b) { return b.genres.indexOf(slug) >= 0; }).length;
      node.textContent = count + ' ' + u.plural(count, ['книга', 'книги', 'книг']);
    });
  };
})(window.BookAI = window.BookAI || {});
