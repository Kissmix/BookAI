/* Книжный ИИ — общие элементы фильтрации: чипы жанров и выпадающие списки */
(function (BookAI) {
  'use strict';

  var u = BookAI.utils;
  var ui = BookAI.ui = BookAI.ui || {};

  var MAX_GENRES = 3;

  /* Чипы жанров с количеством книг; можно выбрать не больше MAX_GENRES. Возвращает массив выбранных slug */
  function genreChips(container) {
    var selected = [];
    if (!container) return selected;

    container.innerHTML = '';
    BookAI.genres.forEach(function (g) {
      var count = BookAI.books.filter(function (b) { return b.genres.indexOf(g.slug) >= 0; }).length;
      container.appendChild(u.el('button', {
        class: 'chip',
        type: 'button',
        'aria-pressed': 'false',
        dataset: { genre: g.slug }
      }, [g.name, u.el('span', { class: 'chip__count', text: String(count) })]));
    });

    container.addEventListener('click', function (e) {
      var chip = e.target.closest('.chip');
      if (!chip) return;
      var slug = chip.dataset.genre;
      var index = selected.indexOf(slug);
      if (index >= 0) {
        selected.splice(index, 1);
      } else if (selected.length >= MAX_GENRES) {
        ui.toast('Можно выбрать не больше трёх жанров', 'info');
        return;
      } else {
        selected.push(slug);
      }
      u.qsa('.chip', container).forEach(function (c) {
        c.setAttribute('aria-pressed', String(selected.indexOf(c.dataset.genre) >= 0));
      });
    });

    return selected;
  }

  /* Заполняет <select> пунктами из справочника; anyLabel — подпись первого пункта со значением any */
  function fillSelect(select, items, anyLabel) {
    if (!select) return;
    select.innerHTML = '';
    if (anyLabel) select.appendChild(u.el('option', { value: 'any', text: anyLabel }));
    items.forEach(function (item) {
      select.appendChild(u.el('option', { value: item.slug, text: item.name }));
    });
  }

  ui.filters = {
    genreChips: genreChips,
    fillSelect: fillSelect,
    MAX_GENRES: MAX_GENRES
  };
})(window.BookAI = window.BookAI || {});
