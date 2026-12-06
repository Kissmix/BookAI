/* Книжный ИИ — внешний каталог книг Open Library: поиск, обложки, ссылки «где читать» */
(function (BookAI) {
  'use strict';

  var u = BookAI.utils;
  var api = BookAI.api = BookAI.api || {};
  var cfg = BookAI.config.openLibrary;
  var queue = Promise.resolve();

  /* Open Library плохо ищет по именам авторов на кириллице, поэтому такие имена в запрос не ставим */
  function hasCyrillic(str) {
    return /[а-яё]/i.test(String(str || ''));
  }

  /* Без сети запросы не отправляем: интерфейс спокойно работает на локальной базе */
  function isOffline() {
    return typeof navigator !== 'undefined' && navigator.onLine === false;
  }

  function fetchJson(url, timeoutMs) {
    var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = setTimeout(function () { if (controller) controller.abort(); }, timeoutMs || 12000);
    var options = controller ? { signal: controller.signal } : {};
    return fetch(url, options).then(function (res) {
      clearTimeout(timer);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    }, function (err) {
      clearTimeout(timer);
      throw err;
    });
  }

  /* Небольшая очередь: не больше одного запроса в 250 мс, чтобы не перегружать каталог */
  function enqueue(task) {
    var run = queue.then(function () { return u.sleep(250); }).then(task);
    queue = run.catch(function () { /* очередь продолжает работать */ });
    return run;
  }

  function search(query, limit) {
    var key = 'ol:search:' + u.normalize(query) + ':' + (limit || 10);
    var cached = BookAI.storage.getCache(key);
    if (cached !== undefined) return Promise.resolve(cached);
    if (isOffline()) return Promise.resolve([]);

    var url = cfg.searchUrl + '?q=' + encodeURIComponent(query) +
      '&fields=' + encodeURIComponent('key,title,author_name,first_publish_year,cover_i,number_of_pages_median') +
      '&limit=' + (limit || 10);

    return enqueue(function () { return fetchJson(url); }).then(function (data) {
      var docs = (data && Array.isArray(data.docs)) ? data.docs : [];
      BookAI.storage.setCache(key, docs, cfg.cacheTtlMs);
      return docs;
    }).catch(function () {
      return [];
    });
  }

  function toBook(doc) {
    return {
      id: 'ext-' + String(doc.key || u.uid()).replace(/[^a-zA-Z0-9]/g, ''),
      external: true,
      title: doc.title || 'Без названия',
      author: (doc.author_name && doc.author_name[0]) || 'Автор не указан',
      year: doc.first_publish_year || null,
      genres: [],
      format: 'roman',
      pages: doc.number_of_pages_median || null,
      age: '',
      mood: [],
      era: '',
      tags: [],
      annotation: 'Книга найдена в каталоге Open Library. Описание и доступные издания смотрите по ссылкам ниже.',
      description: '',
      isbn: null,
      cover: doc.cover_i ? cfg.coverUrl + doc.cover_i + '-M.jpg?default=false' : null
    };
  }

  function matchScore(doc, title, author) {
    var score = 0;
    var t = u.similarity(doc.title, title);
    if (t >= 1) score += 3;
    else if (t >= 0.7) score += 2;
    var a = u.normalize(author);
    if (a && (doc.author_name || []).some(function (n) { return u.similarity(n, a) >= 0.7; })) score += 1;
    return score;
  }

  /* Находит книгу по названию и автору; возвращает объект книги или null */
  function lookup(title, author) {
    if (!title) return Promise.resolve(null);
    var query = title + (author && !hasCyrillic(author) ? ' ' + author : '');
    return search(query, 5).then(function (docs) {
      var best = null, bestScore = 0;
      docs.forEach(function (d) {
        var s = matchScore(d, title, author);
        if (s > bestScore) { bestScore = s; best = d; }
      });
      return best && bestScore >= 2 ? toBook(best) : null;
    });
  }

  /* Ссылка на обложку: сначала из данных книги, затем поиск по названию (с кэшем на 7 дней) */
  function cover(book) {
    if (!book) return Promise.resolve(null);
    if (book.cover) return Promise.resolve(book.cover);

    var key = 'ol:cover:' + book.id;
    var cached = BookAI.storage.getCache(key);
    if (cached !== undefined) return Promise.resolve(cached || null);
    if (book.external || !book.title || isOffline()) return Promise.resolve(null);

    var url = cfg.searchUrl + '?title=' + encodeURIComponent(book.title) +
      (book.author && !hasCyrillic(book.author) ? '&author=' + encodeURIComponent(book.author) : '') +
      '&fields=' + encodeURIComponent('key,title,author_name,cover_i') + '&limit=10';

    return enqueue(function () { return fetchJson(url); }).then(function (data) {
      var docs = (data && data.docs) || [];
      var best = null, bestScore = 0;
      docs.forEach(function (d) {
        var s = matchScore(d, book.title, book.author);
        if (d.cover_i && s > bestScore) { bestScore = s; best = d; }
      });
      var result = best && bestScore >= 2 ? cfg.coverUrl + best.cover_i + '-M.jpg?default=false' : null;
      BookAI.storage.setCache(key, result || false, cfg.coverCacheTtlMs);
      return result;
    }).catch(function () {
      BookAI.storage.setCache(key, false, 3600000);
      return null;
    });
  }

  function whereToRead(book) {
    var q = encodeURIComponent(((book && book.title) || '') + ' ' + ((book && book.author) || ''));
    return [
      { name: 'LitRes', url: 'https://www.litres.ru/search/?q=' + q },
      { name: 'Google Books', url: 'https://www.google.com/search?tbm=bks&q=' + q },
      { name: 'Open Library', url: 'https://openlibrary.org/search?q=' + q }
    ];
  }

  api.books = {
    search: search,
    lookup: lookup,
    cover: cover,
    whereToRead: whereToRead,
    toBook: toBook
  };
})(window.BookAI = window.BookAI || {});
