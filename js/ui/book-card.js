/* Книжный ИИ — карточка книги, обложки и общие блоки результата */
(function (BookAI) {
  'use strict';

  var u = BookAI.utils;
  var ui = BookAI.ui = BookAI.ui || {};

  var ICON_HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>';
  var ICON_SPARK = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2l1.8 5.6L19.5 9l-5.7 1.4L12 16l-1.8-5.6L4.5 9l5.7-1.4L12 2zm6.5 12l.9 2.6 2.6.9-2.6.9-.9 2.6-.9-2.6-2.6-.9 2.6-.9.9-2.6z"/></svg>';

  var registry = {};
  var delegated = false;

  function register(book) {
    if (book && book.id) registry[book.id] = book;
  }

  function get(id) {
    return registry[id] || (BookAI.booksById && BookAI.booksById[id]) || null;
  }

  function coverColor(book) {
    for (var i = 0; i < (book.genres || []).length; i++) {
      var g = BookAI.genreBySlug[book.genres[i]];
      if (g) return g.color;
    }
    return '#6B645C';
  }

  /* Обложка: локальная картинка из images/covers (есть у всех книг базы), иначе цветная CSS-заглушка.
     Для внешних книг, которых нет в базе, обложка берётся из Open Library. opts: { eager, tag } */
  function createCover(book, opts) {
    var tag = (opts && opts.tag) || 'div';
    var node = u.el(tag, { class: 'book-card__cover', role: 'img', 'aria-label': 'Обложка книги «' + book.title + '»' }, [
      u.el(tag === 'span' ? 'span' : 'div', { class: 'book-card__cover-fallback' }, [
        u.el('span', { class: 'book-card__cover-title', text: book.title }),
        u.el('span', { class: 'book-card__cover-author', text: book.author })
      ])
    ]);
    node.style.setProperty('--cover-color', coverColor(book));
    loadCover(node, book, opts || {});
    return node;
  }

  function loadCover(node, book, opts) {
    if (!book) return;

    var local = !book.external && BookAI.covers && BookAI.covers[book.id];
    if (local) {
      /* Файл лежит рядом со страницей, поэтому обложка появляется сразу, без обращения к сети */
      var img = u.el('img', { alt: '', decoding: 'async' });
      if (!opts.eager) img.setAttribute('loading', 'lazy');
      img.addEventListener('error', function () {
        if (img.parentNode) img.parentNode.removeChild(img);
      });
      img.src = local;
      node.appendChild(img);
      return;
    }

    if (book.external && !book.cover) return;
    /* Без сети обложки не запрашиваем — сразу остаётся CSS-заглушка */
    if (typeof navigator !== 'undefined' && navigator.onLine === false) return;

    function start() {
      BookAI.api.books.cover(book).then(function (url) {
        if (!url || node.isConnected === false) return;
        /* Картинка сразу в DOM: до загрузки видна CSS-обложка, при ошибке элемент убираем */
        var img = u.el('img', { alt: '', loading: 'lazy' });
        img.addEventListener('error', function () {
          if (img.parentNode) img.parentNode.removeChild(img);
        });
        img.src = url;
        node.appendChild(img);
      }).catch(function () { /* остаётся CSS-обложка */ });
    }

    if ('IntersectionObserver' in window) {
      var observer = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            observer.disconnect();
            start();
          }
        });
      }, { rootMargin: '200px' });
      observer.observe(node);
    } else {
      start();
    }
  }

  /* opts: { reason, onRemove } */
  function create(book, opts) {
    opts = opts || {};
    register(book);

    var favBtn = u.el('button', {
      class: 'fav-btn js-fav',
      type: 'button',
      'aria-pressed': String(BookAI.storage.isFavorite(book.id)),
      'aria-label': 'В избранное: ' + book.title,
      dataset: { id: book.id },
      html: ICON_HEART
    });

    var meta = [];
    if (book.year) meta.push(u.formatYear(book.year));
    if (book.pages) meta.push(book.pages + ' стр.');
    if (!book.external) meta.push(BookAI.formatName(book.format));

    var tags = book.genres && book.genres.length
      ? u.el('ul', { class: 'tags' }, book.genres.slice(0, 3).map(function (g) {
        return u.el('li', { class: 'tag', text: BookAI.genreName(g) });
      }))
      : null;

    var reason = opts.reason
      ? u.el('div', { class: 'book-card__reason' }, [u.el('b', { text: 'Почему подходит: ' }), opts.reason])
      : null;

    var actions = u.el('div', { class: 'book-card__actions' }, [
      u.el('button', { class: 'btn btn--ghost btn--sm js-open-book', type: 'button', dataset: { id: book.id, reason: opts.reason || '' }, text: 'Подробнее' })
    ]);
    if (opts.onRemove) {
      actions.appendChild(u.el('button', { class: 'btn btn--danger btn--sm', type: 'button', text: 'Удалить', onclick: opts.onRemove }));
    }

    return u.el('article', { class: 'book-card', dataset: { id: book.id } }, [
      u.el('div', { class: 'book-card__cover-wrap' }, [createCover(book), favBtn]),
      u.el('div', { class: 'book-card__body' }, [
        u.el('h3', { class: 'book-card__title' }, [
          u.el('button', { class: 'book-card__title-link js-open-book', type: 'button', dataset: { id: book.id, reason: opts.reason || '' }, text: book.title })
        ]),
        u.el('p', { class: 'book-card__author', text: book.author }),
        u.el('p', { class: 'book-card__meta', text: meta.join(' · ') }),
        tags,
        reason,
        actions
      ])
    ]);
  }

  /* items: массив книг или массив { book, reason }; opts: { append } */
  function render(container, items, opts) {
    opts = opts || {};
    if (!opts.append) container.innerHTML = '';
    (items || []).forEach(function (item) {
      var book = item && item.book ? item.book : item;
      if (!book) return;
      container.appendChild(create(book, { reason: item && item.reason ? item.reason : '' }));
    });
  }

  /* Ответ ИИ: текст, уточняющий вопрос, пометка о демо-режиме */
  function renderReply(container, res) {
    if (!res.reply && !res.clarify) return;
    var text = u.el('div', {}, [
      res.reply ? u.el('p', { class: 'ai-reply__text', text: res.reply }) : null,
      res.clarify ? u.el('p', { class: 'ai-reply__text' }, [u.el('b', { text: 'Уточните: ' }), res.clarify]) : null,
      res.fallback ? u.el('p', { class: 'ai-reply__note', text: 'ИИ недоступен (' + res.error + '), показана демо-подборка.' }) : null
    ]);
    container.appendChild(u.el('div', { class: 'ai-reply' }, [
      u.el('div', { class: 'ai-reply__avatar', html: ICON_SPARK }),
      text
    ]));
  }

  /* Блок «возможно, вы ищете» для поиска по сюжету */
  function renderGuessed(container, guessed) {
    if (!guessed) return;

    var action;
    if (guessed.book) {
      register(guessed.book);
      action = u.el('button', {
        class: 'btn btn--secondary btn--sm js-open-book',
        type: 'button',
        dataset: { id: guessed.book.id },
        text: 'Открыть книгу'
      });
    } else {
      /* Книги нет в базе — даём ссылки на поиск по названию и автору */
      var links = BookAI.api.books.whereToRead({ title: guessed.title, author: guessed.author }).map(function (link) {
        return u.el('a', { href: link.url, target: '_blank', rel: 'noopener noreferrer', text: link.name });
      });
      action = u.el('div', { class: 'guessed__links' }, [u.el('span', { class: 'muted', text: 'Искать: ' })].concat(links));
    }

    container.appendChild(u.el('div', { class: 'guessed' }, [
      u.el('span', { class: 'guessed__label', text: guessed.book ? 'Возможно, вы ищете' : 'Возможно, это книга' }),
      u.el('div', { class: 'guessed__title', text: '«' + guessed.title + '»' }),
      guessed.author ? u.el('div', { class: 'muted', text: guessed.author }) : null,
      guessed.explanation ? u.el('p', { class: 'guessed__text', text: guessed.explanation }) : null,
      action
    ]));
  }

  /* Полный результат подбора: ответ + угаданная книга + сетка карточек */
  function renderResult(container, res) {
    container.innerHTML = '';
    renderReply(container, res);
    renderGuessed(container, res.guessed);

    var grid = u.el('div', { class: 'books-grid' });
    if (res.books && res.books.length) {
      res.books.forEach(function (item) {
        grid.appendChild(create(item.book, { reason: item.reason }));
      });
    } else if (res.clarify) {
      grid.appendChild(u.el('div', { class: 'empty' }, [
        u.el('p', { class: 'empty__title', text: 'Нужно уточнение' }),
        u.el('p', { text: res.clarify })
      ]));
    } else {
      grid.appendChild(u.el('div', { class: 'empty' }, [
        u.el('p', { class: 'empty__title', text: 'Ничего не нашлось' }),
        u.el('p', { text: 'Попробуйте описать книгу другими словами или выбрать жанр.' })
      ]));
    }
    container.appendChild(grid);
  }

  function refreshFavButtons() {
    u.qsa('.js-fav').forEach(function (btn) {
      btn.setAttribute('aria-pressed', String(BookAI.storage.isFavorite(btn.dataset.id)));
    });
  }

  function toggleFav(btn) {
    var book = get(btn.dataset.id);
    if (!book) return;
    var added = BookAI.storage.toggleFavorite(book.external ? book : book.id);
    ui.toast(added ? '«' + book.title + '» добавлена в избранное' : '«' + book.title + '» удалена из избранного', added ? 'success' : 'info');
  }

  /* Один обработчик на весь документ: кнопки «В избранное» и «Подробнее» */
  function init() {
    if (delegated) return;
    delegated = true;
    document.addEventListener('click', function (e) {
      if (!e.target || !e.target.closest) return;
      var favBtn = e.target.closest('.js-fav');
      if (favBtn) {
        toggleFav(favBtn);
        return;
      }
      var openBtn = e.target.closest('.js-open-book');
      if (openBtn) {
        var book = get(openBtn.dataset.id);
        if (book) ui.modal.openBook(book, { reason: openBtn.dataset.reason || '', opener: openBtn });
      }
    });
    BookAI.storage.onChange(refreshFavButtons);
  }

  ui.card = {
    init: init,
    create: create,
    createCover: createCover,
    render: render,
    renderReply: renderReply,
    renderGuessed: renderGuessed,
    renderResult: renderResult,
    register: register,
    get: get,
    refreshFavButtons: refreshFavButtons,
    ICON_HEART: ICON_HEART,
    ICON_SPARK: ICON_SPARK
  };
})(window.BookAI = window.BookAI || {});
