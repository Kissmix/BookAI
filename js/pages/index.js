/* Книжный ИИ — главная страница: подбор по описанию, конструктор жанров, популярное */
(function (BookAI) {
  'use strict';

  var u = BookAI.utils;
  var ui = BookAI.ui;
  BookAI.pages = BookAI.pages || {};

  BookAI.pages.index = function () {
    var form = u.qs('#ai-form');
    var text = u.qs('#ai-text');
    var submitBtn = form ? form.querySelector('button[type="submit"]') : null;
    var resultsSection = u.qs('#results');
    var resultsBox = u.qs('#results-box');
    var hideBtn = u.qs('#results-hide');
    var genreSubmit = u.qs('#genre-submit');
    var popularGrid = u.qs('#popular-grid');

    var selected = ui.filters.genreChips(u.qs('#genre-chips'));

    if (popularGrid) ui.card.render(popularGrid, BookAI.search.popular(8));

    /* Первый экран: три книги вокруг иллюстрации (открываются в окне) и счётчики базы */
    function renderHero() {
      var box = u.qs('#hero-books');
      if (box && ui.card && ui.card.createCover) {
        BookAI.search.popular(3).forEach(function (book, i) {
          var btn = u.el('button', {
            class: 'hero__book js-open-book',
            type: 'button',
            dataset: { id: book.id },
            'aria-label': 'Открыть книгу «' + book.title + '»'
          }, [
            u.el('span', { class: 'hero__book-cover' }, [ui.card.createCover(book, { eager: true, tag: 'span' })]),
            u.el('span', { class: 'hero__book-text' }, [
              u.el('span', { class: 'hero__book-title', text: book.title }),
              u.el('span', { class: 'hero__book-author', text: book.author })
            ])
          ]);
          box.appendChild(u.el('div', { class: 'hero__float hero__float--' + (i + 1) }, [btn]));
        });
      }

      var genres = {};
      BookAI.books.forEach(function (b) { (b.genres || []).forEach(function (g) { genres[g] = true; }); });
      var counts = [
        ['.js-stat-books', '.js-stat-books-label', BookAI.books.length, ['книга', 'книги', 'книг']],
        ['.js-stat-genres', '.js-stat-genres-label', Object.keys(genres).length, ['жанр', 'жанра', 'жанров']]
      ];
      counts.forEach(function (item) {
        var num = u.qs(item[0]);
        var label = u.qs(item[1]);
        if (num) num.textContent = String(item[2]);
        if (label) label.textContent = u.plural(item[2], item[3]) + (item[0] === '.js-stat-books' ? ' в базе' : '');
      });
    }
    renderHero();

    function readFilters() {
      function checked(name) {
        var node = u.qs('input[name="' + name + '"]:checked');
        return node ? node.value : 'any';
      }
      return { genres: selected.slice(), format: checked('format'), mood: checked('mood'), era: checked('era') };
    }

    function setLoading(on) {
      if (submitBtn) submitBtn.disabled = on;
      if (genreSubmit) genreSubmit.disabled = on;
      resultsSection.setAttribute('aria-busy', String(on));
    }

    function showSkeleton() {
      resultsSection.hidden = false;
      resultsBox.innerHTML = '';
      var grid = u.el('div', { class: 'books-grid' });
      for (var i = 0; i < 4; i++) grid.appendChild(u.el('div', { class: 'skeleton skeleton-card' }));
      resultsBox.appendChild(grid);
    }

    function run(query, filters, opts) {
      showSkeleton();
      setLoading(true);
      BookAI.api.ai.request(query, filters, opts).then(function (res) {
        ui.card.renderResult(resultsBox, res);
        if (res.fallback) ui.toast('ИИ недоступен: ' + res.error, 'error');
        if (resultsSection.scrollIntoView) resultsSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }).catch(function (err) {
        console.error(err);
        resultsBox.innerHTML = '';
        ui.toast('Не удалось выполнить подбор. Попробуйте ещё раз.', 'error');
      }).then(function () {
        setLoading(false);
      });
    }

    function submitForm() {
      if (form.requestSubmit) form.requestSubmit();
      else form.dispatchEvent(new Event('submit', { cancelable: true }));
    }

    if (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        var query = text.value.trim();
        if (!query) {
          ui.toast('Опишите, какую книгу вы ищете', 'info');
          text.focus();
          return;
        }
        run(query, { genres: [] }, { mode: 'recommend' });
      });
    }

    u.qsa('.js-example').forEach(function (chip) {
      chip.addEventListener('click', function () {
        text.value = chip.dataset.text || '';
        submitForm();
      });
    });

    if (genreSubmit) {
      genreSubmit.addEventListener('click', function () {
        var filters = readFilters();
        var has = filters.genres.length || filters.format !== 'any' || filters.mood !== 'any' || filters.era !== 'any';
        if (!has) {
          ui.toast('Выберите хотя бы один жанр или параметр', 'info');
          return;
        }
        run('', filters, { mode: 'recommend', force: true });
      });
    }

    if (hideBtn) hideBtn.addEventListener('click', function () { resultsSection.hidden = true; });

    /* Запрос из адресной строки: index.html?q=... */
    var params = u.parseQuery(window.location.search);
    if (params.q && text) {
      text.value = params.q;
      run(params.q, { genres: [] }, { mode: 'recommend' });
    }
  };
})(window.BookAI = window.BookAI || {});
