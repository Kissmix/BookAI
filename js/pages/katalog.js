/* Книжный ИИ — каталог: фильтры, сортировка, подгрузка по кнопке, синхронизация с адресной строкой */
(function (BookAI) {
  'use strict';

  var u = BookAI.utils;
  var ui = BookAI.ui;
  BookAI.pages = BookAI.pages || {};

  var PAGE_SIZE = 12;

  BookAI.pages.katalog = function () {
    var queryInput = u.qs('#filter-query');
    var genresBox = u.qs('#filter-genres');
    var formatSel = u.qs('#filter-format');
    var moodSel = u.qs('#filter-mood');
    var eraSel = u.qs('#filter-era');
    var sortSel = u.qs('#filter-sort');
    var yearFrom = u.qs('#filter-year-from');
    var yearTo = u.qs('#filter-year-to');
    var pagesFrom = u.qs('#filter-pages-from');
    var pagesTo = u.qs('#filter-pages-to');
    var resetBtn = u.qs('#filter-reset');
    var moreBtn = u.qs('#catalog-more');
    var grid = u.qs('#catalog-grid');
    var countEl = u.qs('#catalog-count');

    var current = [];
    var shown = 0;

    /* Жанры с количеством книг */
    genresBox.innerHTML = '';
    BookAI.genres.forEach(function (g) {
      var count = BookAI.books.filter(function (b) { return b.genres.indexOf(g.slug) >= 0; }).length;
      genresBox.appendChild(u.el('label', { class: 'checkbox' }, [
        u.el('input', { type: 'checkbox', name: 'genre', value: g.slug }),
        u.el('span', { text: g.name + ' (' + count + ')' })
      ]));
    });

    ui.filters.fillSelect(formatSel, BookAI.formats, 'Любой');
    ui.filters.fillSelect(moodSel, BookAI.moods, 'Любое');
    ui.filters.fillSelect(eraSel, BookAI.eras, 'Любая');

    function read() {
      return {
        query: queryInput.value.trim(),
        genres: u.qsa('input[name="genre"]:checked', genresBox).map(function (n) { return n.value; }),
        format: formatSel.value,
        mood: moodSel.value,
        era: eraSel.value,
        length: 'any',
        yearFrom: yearFrom.value,
        yearTo: yearTo.value,
        pagesFrom: pagesFrom.value,
        pagesTo: pagesTo.value,
        sort: sortSel.value
      };
    }

    function syncUrl(f) {
      var q = {};
      if (f.query) q.q = f.query;
      if (f.genres.length) q.genres = f.genres.join(',');
      if (f.format !== 'any') q.format = f.format;
      if (f.mood !== 'any') q.mood = f.mood;
      if (f.era !== 'any') q.era = f.era;
      if (f.yearFrom) q.from = f.yearFrom;
      if (f.yearTo) q.to = f.yearTo;
      if (f.pagesFrom) q.pagesFrom = f.pagesFrom;
      if (f.pagesTo) q.pagesTo = f.pagesTo;
      if (f.sort !== 'title') q.sort = f.sort;
      try {
        window.history.replaceState(null, '', window.location.pathname + u.buildQuery(q));
      } catch (e) { /* file:// в некоторых браузерах не поддерживает replaceState */ }
    }

    function showMore() {
      var next = current.slice(shown, shown + PAGE_SIZE);
      ui.card.render(grid, next, { append: true });
      shown += next.length;
      moreBtn.hidden = shown >= current.length;
    }

    function apply() {
      var f = read();
      current = BookAI.search.filterBooks(f);
      shown = 0;
      grid.innerHTML = '';
      countEl.textContent = 'Найдено: ' + current.length + ' ' + u.plural(current.length, ['книга', 'книги', 'книг']);

      if (!current.length) {
        grid.appendChild(u.el('div', { class: 'empty' }, [
          u.el('p', { class: 'empty__title', text: 'Ничего не найдено' }),
          u.el('p', { text: 'Попробуйте изменить запрос или сбросить фильтры.' })
        ]));
        moreBtn.hidden = true;
      } else {
        showMore();
      }
      syncUrl(f);
    }

    /* Значения из адресной строки */
    var params = u.parseQuery(window.location.search);
    if (params.q) queryInput.value = params.q;
    var genreParam = params.genres || params.genre;
    if (genreParam) {
      var wanted = genreParam.split(',');
      u.qsa('input[name="genre"]', genresBox).forEach(function (n) { n.checked = wanted.indexOf(n.value) >= 0; });
    }
    var selects = { format: formatSel, mood: moodSel, era: eraSel, sort: sortSel };
    Object.keys(selects).forEach(function (key) {
      var select = selects[key];
      var hasOption = u.qsa('option', select).some(function (o) { return o.value === params[key]; });
      if (params[key] && hasOption) select.value = params[key];
    });
    if (params.from) yearFrom.value = params.from;
    if (params.to) yearTo.value = params.to;
    if (params.pagesFrom) pagesFrom.value = params.pagesFrom;
    if (params.pagesTo) pagesTo.value = params.pagesTo;

    queryInput.addEventListener('input', u.debounce(apply, 250));
    [formatSel, moodSel, eraSel, sortSel, yearFrom, yearTo, pagesFrom, pagesTo].forEach(function (node) {
      node.addEventListener('change', apply);
    });
    genresBox.addEventListener('change', apply);
    moreBtn.addEventListener('click', showMore);

    resetBtn.addEventListener('click', function () {
      queryInput.value = '';
      u.qsa('input[name="genre"]', genresBox).forEach(function (n) { n.checked = false; });
      formatSel.value = 'any';
      moodSel.value = 'any';
      eraSel.value = 'any';
      sortSel.value = 'title';
      yearFrom.value = '';
      yearTo.value = '';
      pagesFrom.value = '';
      pagesTo.value = '';
      apply();
    });

    apply();
  };
})(window.BookAI = window.BookAI || {});
