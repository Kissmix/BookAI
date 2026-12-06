/* Книжный ИИ — модальные окна: книга, подтверждение, настройки */
(function (BookAI) {
  'use strict';

  var u = BookAI.utils;
  var ui = BookAI.ui = BookAI.ui || {};

  var ICON_CLOSE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';

  var current = null;

  function root() {
    return document.getElementById('modal-root') || document.body;
  }

  function focusable(dialog) {
    return u.qsa('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])', dialog)
      .filter(function (n) { return n.offsetParent !== null; });
  }

  function onKeydown(e) {
    if (!current) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
      return;
    }
    if (e.key !== 'Tab') return;
    var items = focusable(current.dialog);
    if (!items.length) return;
    var first = items[0], last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  /* opts: { small, labelledBy, onClose, opener } */
  function open(content, opts) {
    opts = opts || {};
    if (current) close(true);

    var dialog = u.el('div', {
      class: 'modal__dialog' + (opts.small ? ' modal__dialog--sm' : ''),
      role: 'dialog',
      'aria-modal': 'true',
      tabindex: '-1'
    });
    if (opts.labelledBy) dialog.setAttribute('aria-labelledby', opts.labelledBy);

    var closeBtn = u.el('button', {
      class: 'modal__close',
      type: 'button',
      'aria-label': 'Закрыть окно',
      html: ICON_CLOSE,
      onclick: function () { close(); }
    });

    dialog.appendChild(closeBtn);
    dialog.appendChild(content);

    var backdrop = u.el('div', { class: 'modal__backdrop', onclick: function () { close(); } });
    var modal = u.el('div', { class: 'modal' }, [backdrop, dialog]);
    root().appendChild(modal);

    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKeydown);
    current = { modal: modal, dialog: dialog, opener: opts.opener || document.activeElement, onClose: opts.onClose };

    var target = dialog.querySelector('[data-autofocus]') || closeBtn;
    try { target.focus(); } catch (e) { /* элемент не в фокусе — не страшно */ }

    return { dialog: dialog, close: close };
  }

  function close(silent) {
    if (!current) return;
    document.removeEventListener('keydown', onKeydown);
    if (current.modal.parentNode) current.modal.parentNode.removeChild(current.modal);
    document.body.style.overflow = '';
    var c = current;
    current = null;
    if (!silent && c.onClose) c.onClose();
    if (c.opener && typeof c.opener.focus === 'function') {
      try { c.opener.focus(); } catch (e) { /* элемент уже удалён */ }
    }
  }

  /* Подтверждение действия: Promise<boolean> */
  function confirmDialog(message, okText, danger) {
    return new Promise(function (resolve) {
      var done = false;
      function finish(value) {
        if (done) return;
        done = true;
        resolve(value);
      }
      var content = u.el('div', {}, [
        u.el('h2', { class: 'modal__title', id: 'confirm-title', text: message }),
        u.el('div', { class: 'modal__actions' }, [
          u.el('button', { class: 'btn btn--ghost', type: 'button', text: 'Отмена', onclick: function () { finish(false); close(); } }),
          u.el('button', { class: 'btn' + (danger ? ' btn--danger' : ''), type: 'button', text: okText || 'ОК', onclick: function () { finish(true); close(); } })
        ])
      ]);
      open(content, { small: true, labelledBy: 'confirm-title', onClose: function () { finish(false); } });
    });
  }

  /* Подробная карточка книги: ctx: { reason } */
  function openBook(book, ctx) {
    ctx = ctx || {};
    ui.card.register(book);

    var cover = ui.card.createCover(book);
    cover.classList.add('book-detail__cover');

    var meta = u.el('ul', { class: 'book-detail__meta' });
    function addMeta(text) {
      if (text) meta.appendChild(u.el('li', { text: text }));
    }
    addMeta(u.formatYear(book.year));
    if (!book.external) addMeta(BookAI.formatName(book.format));
    if (book.pages) addMeta(book.pages + ' стр.');
    if (book.age) addMeta(book.age);

    var genres = book.genres && book.genres.length
      ? u.el('ul', { class: 'tags mb-2' }, book.genres.map(function (g) {
        return u.el('li', { class: 'tag', text: BookAI.genreName(g) });
      }))
      : null;

    var reason = ctx.reason
      ? u.el('div', { class: 'book-card__reason mb-2' }, [u.el('b', { text: 'Почему подходит: ' }), ctx.reason])
      : null;

    var links = u.el('div', { class: 'book-detail__links' }, BookAI.api.books.whereToRead(book).map(function (link) {
      return u.el('a', {
        class: 'btn btn--ghost btn--sm',
        href: link.url,
        target: '_blank',
        rel: 'noopener noreferrer',
        text: link.name
      });
    }));

    var favBtn = u.el('button', {
      class: 'btn btn--secondary btn--sm js-fav',
      type: 'button',
      'aria-pressed': String(BookAI.storage.isFavorite(book.id)),
      dataset: { id: book.id },
      text: 'В избранное'
    });

    var body = u.el('div', {}, [
      u.el('h2', { class: 'modal__title', id: 'book-modal-title', text: book.title }),
      u.el('p', { class: 'muted', text: book.author }),
      meta,
      genres,
      reason,
      u.el('p', { text: book.annotation }),
      u.el('p', { class: 'muted', text: 'Где читать:' }),
      links,
      favBtn
    ]);

    var content = u.el('div', {}, [u.el('div', { class: 'book-detail' }, [cover, body])]);

    if (!book.external) {
      var similar = BookAI.search.findSimilar(book, 4);
      if (similar.length) {
        content.appendChild(u.el('div', { class: 'book-detail__similar' }, [
          u.el('h3', { text: 'Похожие книги' }),
          u.el('div', { class: 'mini-books' }, similar.map(function (b) {
            return u.el('button', { class: 'mini-book', type: 'button', onclick: function () { openBook(b, {}); } }, [
              u.el('span', { class: 'mini-book__title', text: b.title }),
              u.el('span', { class: 'mini-book__author', text: b.author })
            ]);
          }))
        ]));
      }
    }

    open(content, { labelledBy: 'book-modal-title', opener: ctx.opener });
  }

  ui.modal = {
    open: open,
    close: close,
    confirm: confirmDialog,
    openBook: openBook,
    isOpen: function () { return !!current; }
  };
})(window.BookAI = window.BookAI || {});
