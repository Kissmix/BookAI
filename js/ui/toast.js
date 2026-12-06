/* Книжный ИИ — всплывающие уведомления */
(function (BookAI) {
  'use strict';

  var u = BookAI.utils;

  function getRoot() {
    var root = document.getElementById('toast-root');
    if (!root) {
      root = u.el('div', { id: 'toast-root', class: 'toast-root', 'aria-live': 'polite', 'aria-atomic': 'true' });
      document.body.appendChild(root);
    }
    return root;
  }

  /* type: 'info' (по умолчанию) | 'success' | 'error' */
  function toast(message, type) {
    var node = u.el('div', {
      class: 'toast' + (type ? ' toast--' + type : ''),
      role: type === 'error' ? 'alert' : 'status',
      text: message
    });
    getRoot().appendChild(node);
    setTimeout(function () {
      node.style.transition = 'opacity .25s ease';
      node.style.opacity = '0';
      setTimeout(function () {
        if (node.parentNode) node.parentNode.removeChild(node);
      }, 260);
    }, 4500);
  }

  BookAI.ui = BookAI.ui || {};
  BookAI.ui.toast = toast;
})(window.BookAI = window.BookAI || {});
