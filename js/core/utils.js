/* Книжный ИИ — вспомогательные функции */
(function (BookAI) {
  'use strict';

  var STOP = {};
  ('и в во не что он на я с со как а то все она так его но да ты к у же вы за бы по только ее мне было вот от меня еще нет ' +
   'о об из ему теперь когда даже ну вдруг ли если уже или ни быть был него до вас нибудь опять уж вам ведь там потом себя ' +
   'ничего ей может они тут где есть надо ней для мы тебя их чем была сам чтоб без будто чего раз тоже себе под будет ж ' +
   'тогда кто этот того потому этого какой совсем ним здесь этом один почти мой тем более всегда конечно всю между это ' +
   'чтобы через').split(' ').forEach(function (w) { STOP[w] = 1; });

  /* Окончания от длинных к коротким: простая нормализация русских слов */
  var SUFFIXES = [
    'иться', 'ться', 'аться', 'яться', 'ился', 'илась', 'ились',
    'иями', 'ями', 'ами', 'ение', 'ание', 'ость', 'есть', 'ого', 'его', 'ому', 'ему', 'ыми', 'ими',
    'ать', 'ять', 'ить', 'еть', 'оть', 'тся', 'лся', 'лась', 'лись', 'лось', 'иях', 'иям', 'ией',
    'ию', 'ия', 'ие', 'ий', 'ый', 'ая', 'яя', 'ое', 'ее', 'ую', 'юю', 'ой', 'ей', 'ом', 'ем', 'ам', 'ям',
    'ах', 'ях', 'ов', 'ев', 'ии', 'ть', 'ти',
    'а', 'я', 'о', 'е', 'ы', 'и', 'у', 'ю', 'ь', 'й'
  ];

  function stem(word) {
    if (word.length <= 3) return word;
    for (var i = 0; i < SUFFIXES.length; i++) {
      var s = SUFFIXES[i];
      if (word.length - s.length >= 3 && word.slice(-s.length) === s) {
        return word.slice(0, -s.length);
      }
    }
    return word;
  }

  function normalize(str) {
    return String(str == null ? '' : str)
      .toLowerCase()
      .replace(/ё/g, 'е')
      .replace(/[^a-zа-я0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function tokenize(str) {
    var out = [];
    normalize(str).split(' ').forEach(function (w) {
      if (w.length < 2 || STOP[w]) return;
      var s = stem(w);
      if (s.length >= 2) out.push(s);
    });
    return out;
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function append(node, children) {
    if (children === null || children === undefined || children === false) return;
    if (Array.isArray(children)) {
      children.forEach(function (c) { append(node, c); });
      return;
    }
    if (children instanceof Node) node.appendChild(children);
    else node.appendChild(document.createTextNode(String(children)));
  }

  /* el('div', { class: 'x', text: 'Привет', dataset: { id: 1 } }, [child, 'строка']) */
  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (key) {
        var v = attrs[key];
        if (v === null || v === undefined || v === false) return;
        if (key === 'class') node.className = v;
        else if (key === 'text') node.textContent = v;
        else if (key === 'html') node.innerHTML = v; /* только для своей разметки: иконки */
        else if (key === 'dataset') Object.keys(v).forEach(function (d) { node.dataset[d] = v[d]; });
        else if (key.indexOf('on') === 0 && typeof v === 'function') node.addEventListener(key.slice(2).toLowerCase(), v);
        else if (v === true) node.setAttribute(key, '');
        else node.setAttribute(key, v);
      });
    }
    append(node, children);
    return node;
  }

  function qs(selector, root) { return (root || document).querySelector(selector); }
  function qsa(selector, root) { return Array.prototype.slice.call((root || document).querySelectorAll(selector)); }

  function debounce(fn, ms) {
    var timer = null;
    return function () {
      var args = arguments, self = this;
      clearTimeout(timer);
      timer = setTimeout(function () { fn.apply(self, args); }, ms || 200);
    };
  }

  /* plural(5, ['книга', 'книги', 'книг']) → 'книг' */
  function plural(n, forms) {
    var n10 = Math.abs(n) % 100, n1 = n10 % 10;
    if (n10 > 10 && n10 < 20) return forms[2];
    if (n1 > 1 && n1 < 5) return forms[1];
    if (n1 === 1) return forms[0];
    return forms[2];
  }

  function formatYear(year) {
    if (year === null || year === undefined) return '';
    return year < 0 ? Math.abs(year) + ' г. до н. э.' : String(year);
  }

  function formatDate(ts) {
    try {
      return new Date(ts).toLocaleString('ru-RU', {
        day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit'
      });
    } catch (e) {
      return '';
    }
  }

  function parseQuery(str) {
    var out = {};
    String(str || '').replace(/^\?/, '').split('&').forEach(function (pair) {
      if (!pair) return;
      var idx = pair.indexOf('=');
      var k = idx < 0 ? pair : pair.slice(0, idx);
      var v = idx < 0 ? '' : pair.slice(idx + 1);
      try {
        k = decodeURIComponent(k);
        v = decodeURIComponent(v.replace(/\+/g, ' '));
      } catch (e) { /* оставляем как есть */ }
      out[k] = v;
    });
    return out;
  }

  function buildQuery(obj) {
    var parts = [];
    Object.keys(obj).forEach(function (k) {
      var v = obj[k];
      if (v === null || v === undefined || v === '') return;
      parts.push(encodeURIComponent(k) + '=' + encodeURIComponent(v));
    });
    return parts.length ? '?' + parts.join('&') : '';
  }

  function uid() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  }

  function clamp(n, min, max) { return Math.min(max, Math.max(min, n)); }

  /* Насколько строки a и b похожи по вхождению (0…1) */
  function similarity(a, b) {
    a = normalize(a); b = normalize(b);
    if (!a || !b) return 0;
    if (a === b) return 1;
    if (a.indexOf(b) >= 0 || b.indexOf(a) >= 0) return 0.7;
    return 0;
  }

  function sleep(ms) {
    return new Promise(function (resolve) { setTimeout(resolve, ms); });
  }

  BookAI.utils = {
    stem: stem,
    normalize: normalize,
    tokenize: tokenize,
    escapeHtml: escapeHtml,
    el: el,
    append: append,
    qs: qs,
    qsa: qsa,
    debounce: debounce,
    plural: plural,
    formatYear: formatYear,
    formatDate: formatDate,
    parseQuery: parseQuery,
    buildQuery: buildQuery,
    uid: uid,
    clamp: clamp,
    similarity: similarity,
    sleep: sleep
  };
})(window.BookAI = window.BookAI || {});
