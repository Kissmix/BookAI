/* Книжный ИИ — локальный поиск и ранжирование (демо-режим и кандидаты для ИИ) */
(function (BookAI) {
  'use strict';

  var u = BookAI.utils;

  var WEIGHTS = { title: 4, author: 3, tags: 3, genres: 2.5, meta: 1.5, annotation: 1 };
  var K1 = 1.2;
  var B = 0.75;

  var POPULAR_IDS = [
    'master-i-margarita', '1984', 'dyuna', 'ubivstvo-v-vostochnom-ekspresse', 'hobbit',
    'prestuplenie-i-nakazanie', 'malenkiy-princ', 'sapiens', 'priklyucheniya-sherloka-holmsa',
    'dom-v-kotorom', 'siyanie', 'dvenadtsat-stulyev'
  ];

  /* Разговорные синонимы: слово из запроса → канонические понятия (жанр, настроение, формат).
     Все слова приводятся к основам тем же стеммером, что и индекс, поэтому совпадают с базой. */
  var SYNONYM_PAIRS = [
    ['уютный', 'лёгкое'], ['тёплый', 'лёгкое'], ['теплый', 'лёгкое'], ['добрый', 'лёгкое'],
    ['позитивный', 'лёгкое'], ['светлый', 'лёгкое'], ['радостный', 'лёгкое'], ['душевный', 'лёгкое'],
    ['мрачный', 'напряжённое'], ['тревожный', 'напряжённое'], ['захватывающий', 'напряжённое'],
    ['опасный', 'напряжённое'], ['напряжённый', 'напряжённое'], ['напряженный', 'напряжённое'],
    ['печальный', 'грустное'], ['тоскливый', 'грустное'], ['драматичный', 'грустное'],
    ['вдохновляющий', 'вдохновляющее'], ['мотивирующий', 'вдохновляющее'],
    ['страшный', 'ужасы'], ['жуткий', 'ужасы'], ['пугающий', 'ужасы'], ['кошмар', 'ужасы'],
    ['монстр', 'ужасы'], ['чудовище', 'ужасы'],
    ['весёлый', 'юмор'], ['веселый', 'юмор'], ['смешной', 'юмор'], ['забавный', 'юмор'],
    ['юмористический', 'юмор'], ['шутка', 'юмор'],
    ['космос', 'фантастика'], ['космический', 'фантастика'], ['инопланетяне', 'фантастика'],
    ['пришельцы', 'фантастика'], ['робот', 'фантастика'], ['будущее', 'фантастика'], ['звездолёт', 'фантастика'],
    ['магия', 'фэнтези'], ['волшебство', 'фэнтези'], ['волшебник', 'фэнтези'], ['дракон', 'фэнтези'],
    ['эльфы', 'фэнтези'], ['колдун', 'фэнтези'],
    ['сыщик', 'детектив'], ['расследование', 'детектив'], ['преступление', 'детектив'],
    ['убийство', 'детектив'], ['загадка', 'детектив'], ['преступник', 'детектив'],
    ['любовь', 'любовный роман'], ['влюблённые', 'любовный роман'], ['чувства', 'любовный роман'],
    ['романтический', 'любовный роман'],
    ['короткий', 'рассказ'], ['рассказы', 'рассказ'], ['сборники', 'сборник'],
    ['научпоп', 'нон-фикшн'], ['психология', 'нон-фикшн'], ['биография', 'нон-фикшн'],
    ['наука', 'нон-фикшн'], ['саморазвитие', 'нон-фикшн'],
    ['призрак', 'мистика'], ['проклятие', 'мистика'], ['потусторонний', 'мистика'],
    ['революция', 'исторический'], ['древний', 'исторический'],
    ['тоталитарный', 'антиутопия'], ['дистопия', 'антиутопия'],
    ['хакер', 'киберпанк'], ['кибер', 'киберпанк'],
    ['путешествие', 'приключения'], ['экспедиция', 'приключения']
  ];

  var SYNONYMS = {};
  SYNONYM_PAIRS.forEach(function (pair) {
    var from = u.tokenize(pair[0])[0];
    var to = u.tokenize(pair[1]);
    if (!from || !to.length) return;
    SYNONYMS[from] = (SYNONYMS[from] || []).concat(to.filter(function (t) { return t !== from; }));
  });

  var index = null;

  /* Дополняет список основ запроса синонимами */
  function expand(tokens) {
    var out = tokens.slice();
    tokens.forEach(function (t) {
      (SYNONYMS[t] || []).forEach(function (extra) {
        if (out.indexOf(extra) < 0) out.push(extra);
      });
    });
    return out;
  }

  function expandQuery(query) { return expand(u.tokenize(query)); }

  function addTokens(tf, text, weight) {
    u.tokenize(text).forEach(function (t) { tf[t] = (tf[t] || 0) + weight; });
  }

  function genreNames(slugs) {
    return (slugs || []).map(function (s) { return BookAI.genreName(s); }).join(' ');
  }

  /* Индекс: для каждой книги — частоты слов (TF) с весами полей, плюс IDF по всей базе */
  function build() {
    var books = BookAI.books || [];
    var df = {}, docs = [], totalLen = 0;
    books.forEach(function (book) {
      var tf = {};
      addTokens(tf, book.title, WEIGHTS.title);
      addTokens(tf, book.author, WEIGHTS.author);
      addTokens(tf, (book.tags || []).join(' '), WEIGHTS.tags);
      addTokens(tf, genreNames(book.genres), WEIGHTS.genres);
      addTokens(tf, (book.mood || []).map(function (m) { return BookAI.moodName(m); }).join(' '), WEIGHTS.meta);
      addTokens(tf, BookAI.formatName(book.format), WEIGHTS.meta);
      addTokens(tf, book.annotation, WEIGHTS.annotation);
      var len = 0;
      Object.keys(tf).forEach(function (t) { df[t] = (df[t] || 0) + 1; len += tf[t]; });
      totalLen += len;
      docs.push({ book: book, tf: tf, len: len });
    });
    var n = books.length || 1;
    var idf = {};
    Object.keys(df).forEach(function (t) { idf[t] = Math.log(1 + (n - df[t] + 0.5) / (df[t] + 0.5)); });
    return { docs: docs, idf: idf, avgLen: totalLen / n || 1 };
  }

  function getIndex() { return index || (index = build()); }

  function normalizeFilters(filters) {
    var f = filters || {};
    return {
      query: f.query || '',
      genres: Array.isArray(f.genres) ? f.genres.slice() : [],
      format: f.format || 'any',
      mood: f.mood || 'any',
      era: f.era || 'any',
      length: f.length || 'any',
      pagesFrom: f.pagesFrom === '' || f.pagesFrom == null ? null : Number(f.pagesFrom),
      pagesTo: f.pagesTo === '' || f.pagesTo == null ? null : Number(f.pagesTo),
      yearFrom: f.yearFrom === '' || f.yearFrom == null ? null : Number(f.yearFrom),
      yearTo: f.yearTo === '' || f.yearTo == null ? null : Number(f.yearTo),
      sort: f.sort || 'title'
    };
  }

  /* BM25-подобная оценка совпадения текста запроса с книгой */
  function textScore(doc, tokens, idx) {
    var score = 0;
    for (var i = 0; i < tokens.length; i++) {
      var t = tokens[i];
      var tf = doc.tf[t];
      if (!tf) continue;
      var denom = tf + K1 * (1 - B + B * doc.len / idx.avgLen);
      score += idx.idf[t] * (tf * (K1 + 1)) / denom;
    }
    return score;
  }

  function matchesFilters(book, f, allGenres) {
    if (f.genres.length) {
      var count = f.genres.filter(function (g) { return book.genres.indexOf(g) >= 0; }).length;
      if (allGenres ? count !== f.genres.length : count === 0) return false;
    }
    if (f.format !== 'any' && book.format !== f.format) return false;
    if (f.mood !== 'any' && book.mood.indexOf(f.mood) < 0) return false;
    if (f.era !== 'any' && book.era !== f.era) return false;
    if (f.length === 'short' && !(book.pages <= 200)) return false;
    if (f.length === 'medium' && !(book.pages > 200 && book.pages <= 450)) return false;
    if (f.length === 'long' && !(book.pages > 450)) return false;
    if (f.pagesFrom !== null && !isNaN(f.pagesFrom) && !(book.pages >= f.pagesFrom)) return false;
    if (f.pagesTo !== null && !isNaN(f.pagesTo) && !(book.pages <= f.pagesTo)) return false;
    if (f.yearFrom !== null && !isNaN(f.yearFrom) && book.year < f.yearFrom) return false;
    if (f.yearTo !== null && !isNaN(f.yearTo) && book.year > f.yearTo) return false;
    return true;
  }

  function filterBoost(book, f) {
    var boost = 0;
    f.genres.forEach(function (g) { if (book.genres.indexOf(g) >= 0) boost += 3; });
    if (f.format !== 'any' && book.format === f.format) boost += 2.5;
    if (f.mood !== 'any' && book.mood.indexOf(f.mood) >= 0) boost += 2;
    if (f.era !== 'any' && book.era === f.era) boost += 1.5;
    return boost;
  }

  function byYearDesc(a, b) { return (b.book.year || 0) - (a.book.year || 0); }

  /* Кандидаты для подбора: текст запроса + выбранные жанры, настроение, объём и эпоха */
  function findCandidates(query, filters, limit) {
    var idx = getIndex();
    var f = normalizeFilters(filters);
    var tokens = expandQuery(query);
    var hasFilters = f.genres.length || f.format !== 'any' || f.mood !== 'any' || f.era !== 'any';

    var list = idx.docs.map(function (doc) {
      var text = tokens.length ? textScore(doc, tokens, idx) : 0;
      var boost = filterBoost(doc.book, f);
      return {
        book: doc.book,
        score: text + boost,
        textScore: text,
        boost: boost,
        matched: tokens.filter(function (t) { return !!doc.tf[t]; })
      };
    });

    if (hasFilters) {
      var strict = list.filter(function (item) { return matchesFilters(item.book, f, false); });
      if (strict.length) list = strict;
    }

    if (tokens.length) {
      var best = list.reduce(function (m, item) { return Math.max(m, item.textScore); }, 0);
      if (best > 0) list = list.filter(function (item) { return item.textScore > 0; });
      else if (!hasFilters) list = [];
    }

    list.sort(function (a, b) { return b.score - a.score || byYearDesc(a, b); });
    return list.slice(0, limit || 25);
  }

  /* Каталог: фильтрация и сортировка */
  function filterBooks(filters) {
    var idx = getIndex();
    var f = normalizeFilters(filters);
    var tokens = expandQuery(f.query);

    var list = idx.docs.filter(function (doc) {
      if (!matchesFilters(doc.book, f, false)) return false;
      if (tokens.length && !(textScore(doc, tokens, idx) > 0)) return false;
      return true;
    }).map(function (doc) {
      return { book: doc.book, score: tokens.length ? textScore(doc, tokens, idx) : 0 };
    });

    var sort = f.sort;
    if (sort === 'relevance' && tokens.length) {
      list.sort(function (a, b) { return b.score - a.score || byYearDesc(a, b); });
    } else if (sort === 'year-desc') {
      list.sort(function (a, b) { return byYearDesc(a, b); });
    } else if (sort === 'year-asc') {
      list.sort(function (a, b) { return (a.book.year || 0) - (b.book.year || 0); });
    } else if (sort === 'author') {
      list.sort(function (a, b) {
        return a.book.author.localeCompare(b.book.author, 'ru') || a.book.title.localeCompare(b.book.title, 'ru');
      });
    } else {
      list.sort(function (a, b) { return a.book.title.localeCompare(b.book.title, 'ru'); });
    }

    return list.map(function (item) { return item.book; });
  }

  /* Похожие книги: общие жанры, теги, автор */
  function findSimilar(book, limit) {
    var out = [];
    (BookAI.books || []).forEach(function (b) {
      if (b.id === book.id) return;
      var score = 0;
      b.genres.forEach(function (g) { if (book.genres.indexOf(g) >= 0) score += 3; });
      (b.tags || []).forEach(function (t) { if ((book.tags || []).indexOf(t) >= 0) score += 2; });
      if (b.author === book.author) score += 5;
      if (b.format === book.format) score += 0.5;
      if (score > 0) out.push({ book: b, score: score });
    });
    out.sort(function (a, b) { return b.score - a.score || byYearDesc(a, b); });
    return out.slice(0, limit || 4).map(function (item) { return item.book; });
  }

  function popular(limit) {
    var byId = BookAI.booksById || {};
    var list = POPULAR_IDS.map(function (id) { return byId[id]; }).filter(Boolean);
    return list.slice(0, limit || 8);
  }

  BookAI.search = {
    normalizeFilters: normalizeFilters,
    matchesFilters: matchesFilters,
    findCandidates: findCandidates,
    expandQuery: expandQuery,
    filterBooks: filterBooks,
    findSimilar: findSimilar,
    popular: popular,
    genreNames: genreNames,
    rebuild: function () { index = null; }
  };
})(window.BookAI = window.BookAI || {});
