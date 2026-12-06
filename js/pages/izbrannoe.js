/* Книжный ИИ — избранное: список, удаление, очистка, экспорт в JSON */
(function (BookAI) {
  'use strict';

  var u = BookAI.utils;
  var ui = BookAI.ui;
  BookAI.pages = BookAI.pages || {};

  BookAI.pages.izbrannoe = function () {
    var grid = u.qs('#fav-grid');
    var empty = u.qs('#fav-empty');
    var countEl = u.qs('#fav-count');
    var clearBtn = u.qs('#fav-clear');
    var exportBtn = u.qs('#fav-export');
    var lastSignature = '';

    function signature() {
      return BookAI.storage.getFavorites().map(function (f) {
        return typeof f === 'object' ? f.id : f;
      }).join('|');
    }

    function render() {
      lastSignature = signature();
      var books = BookAI.storage.getFavoriteBooks();
      countEl.textContent = books.length
        ? 'Сохранено: ' + books.length + ' ' + u.plural(books.length, ['книга', 'книги', 'книг'])
        : '';
      empty.hidden = books.length > 0;
      clearBtn.hidden = books.length === 0;
      exportBtn.hidden = books.length === 0;

      grid.innerHTML = '';
      books.forEach(function (book) {
        grid.appendChild(ui.card.create(book, {
          onRemove: function () {
            BookAI.storage.toggleFavorite(book.external ? book : book.id);
          }
        }));
      });
    }

    /* Список перерисовывается при любом изменении избранного — в том числе из другой вкладки */
    BookAI.storage.onChange(function () {
      if (signature() !== lastSignature) render();
    });

    clearBtn.addEventListener('click', function () {
      ui.modal.confirm('Удалить все книги из избранного?', 'Очистить', true).then(function (ok) {
        if (!ok) return;
        BookAI.storage.clearFavorites();
        ui.toast('Избранное очищено', 'info');
      });
    });

    exportBtn.addEventListener('click', function () {
      var data = BookAI.storage.getFavoriteBooks().map(function (b) {
        return {
          title: b.title,
          author: b.author,
          year: b.year,
          genres: (b.genres || []).map(function (g) { return BookAI.genreName(g); })
        };
      });
      var blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      var url = URL.createObjectURL(blob);
      var link = u.el('a', { href: url, download: 'izbrannoe.json' });
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    });

    render();
  };
})(window.BookAI = window.BookAI || {});
