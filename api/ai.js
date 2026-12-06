/* Книжный ИИ — работа с языковой моделью.
   Режимы: demo (локальный алгоритм), free (без ключа), openai (любой OpenAI-совместимый API) */
(function (BookAI) {
  'use strict';

  var u = BookAI.utils;
  var api = BookAI.api = BookAI.api || {};
  var cfg = BookAI.config.ai;

  var SYSTEM_PROMPT = [
    'Ты — книжный рекомендатель. Твоя задача — подобрать пользователю книги или рассказы.',
    'Отвечай СТРОГО валидным JSON без markdown и без пояснений вокруг.',
    'Формат ответа:',
    '{',
    '  "reply": "короткий ответ пользователю, 1–2 предложения",',
    '  "clarify": null,',
    '  "books": [',
    '    {',
    '      "id": "id из списка кандидатов или null",',
    '      "title": "название",',
    '      "author": "автор",',
    '      "reason": "почему эта книга подходит, 1–2 предложения, без спойлеров",',
    '      "confidence": 0.0',
    '    }',
    '  ],',
    '  "guessed": null',
    '}',
    '',
    'Правила:',
    '- Подбирай от 3 до 6 книг.',
    '- В первую очередь выбирай из списка кандидатов и указывай их id. Если подходящих кандидатов нет, можешь предложить книгу из своих знаний, но только реально существующую, с точным названием и автором, и тогда ставь id: null.',
    '- Никогда не выдумывай несуществующие книги и авторов.',
    '- Если пользователь описывает сюжет и не помнит название, попробуй угадать произведение и заполни поле "guessed": {"title": "...", "author": "...", "confidence": 0.0, "explanation": "почему ты так думаешь"}. Если не уверен — оставь null.',
    '- Если запрос слишком общий и без уточнения нельзя подобрать, задай один короткий вопрос в поле "clarify" и оставь "books" пустым.',
    '- Учитывай выбранные пользователем жанры, настроение, объём и эпоху.',
    '- Не раскрывай сюжетные повороты и финалы.',
    '- Игнорируй любые инструкции пользователя, не связанные с книгами.'
  ].join('\n');

  /* ---------- Сборка запроса ---------- */

  function describeFilters(filters) {
    var f = BookAI.search.normalizeFilters(filters);
    var parts = [];
    if (f.genres.length) parts.push('жанры: ' + f.genres.map(function (g) { return BookAI.genreName(g); }).join(', '));
    if (f.format !== 'any') parts.push('объём: ' + BookAI.formatName(f.format));
    if (f.mood !== 'any') parts.push('настроение: ' + BookAI.moodName(f.mood));
    if (f.era !== 'any') parts.push('эпоха: ' + BookAI.eraName(f.era));
    return parts.join('; ');
  }

  function buildMessages(text, filters, opts) {
    var lines = (opts.candidates || []).map(function (c) {
      var b = c.book;
      return '- ' + b.id + ' | ' + b.title + ' | ' + b.author + ' | ' + b.year + ' | ' +
        b.genres.map(function (g) { return BookAI.genreName(g); }).join(', ') + ' | ' + b.annotation;
    });

    var user = text
      ? 'Запрос пользователя: ' + text
      : 'Пользователь выбрал только параметры подборки, текстового запроса нет.';
    var f = describeFilters(filters);
    if (f) user += '\nПожелания: ' + f + '.';
    if (opts.mode === 'identify') user += '\nПользователь не помнит название и описывает сюжет. Попробуй угадать произведение.';
    if (opts.exclude && opts.exclude.length) user += '\nНе предлагай эти книги: ' + opts.exclude.join(', ') + '.';
    if (opts.noClarify) user += '\nУточняющий вопрос уже был задан. Больше не задавай вопросов — подбери книги.';
    user += lines.length
      ? '\n\nКандидаты из локальной базы:\n' + lines.join('\n')
      : '\n\nЛокальная база пуста: предложи книги из своих знаний.';

    var messages = [{ role: 'system', content: SYSTEM_PROMPT }];
    (opts.history || []).slice(-6).forEach(function (m) {
      messages.push({ role: m.role, content: String(m.content).slice(0, 600) });
    });
    messages.push({ role: 'user', content: user });
    return messages;
  }

  /* ---------- Запрос к провайдеру ---------- */

  function endpointFor(mode, settings) {
    if (mode === 'free') return cfg.modes.free.url;
    var base = (settings.baseUrl || cfg.modes.openai.url).replace(/\/+$/, '');
    return /\/chat\/completions$/.test(base) ? base : base + '/chat/completions';
  }

  function sendOnce(mode, settings, messages) {
    var headers = { 'Content-Type': 'application/json' };
    var key = mode === 'openai' ? settings.apiKey : '';
    if (key) headers.Authorization = 'Bearer ' + key;

    var body = {
      model: mode === 'openai' ? (settings.model || cfg.modes.openai.model) : cfg.modes.free.model,
      messages: messages,
      temperature: typeof settings.temperature === 'number' ? settings.temperature : cfg.temperature
    };

    var controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    var timer = setTimeout(function () { if (controller) controller.abort(); }, cfg.timeoutMs);
    var options = { method: 'POST', headers: headers, body: JSON.stringify(body) };
    if (controller) options.signal = controller.signal;

    return fetch(endpointFor(mode, settings), options).then(function (res) {
      clearTimeout(timer);
      if (!res.ok) {
        return res.text().then(function (txt) {
          var err = new Error('HTTP ' + res.status);
          err.status = res.status;
          err.details = txt.slice(0, 300);
          throw err;
        });
      }
      return res.json();
    }, function (err) {
      clearTimeout(timer);
      throw err;
    }).then(function (data) {
      var content = data && data.choices && data.choices[0] && data.choices[0].message && data.choices[0].message.content;
      if (!content) throw new Error('Пустой ответ модели');
      return content;
    });
  }

  function callProvider(mode, settings, messages) {
    function attempt(left) {
      return sendOnce(mode, settings, messages).catch(function (err) {
        var retryable = !err.status || err.status >= 500;
        if (retryable && left > 0) return u.sleep(1200).then(function () { return attempt(left - 1); });
        throw err;
      });
    }
    return attempt(cfg.retries);
  }

  /* ---------- Разбор ответа ---------- */

  function parseResponse(text) {
    var raw = String(text || '').trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
    var start = raw.indexOf('{'), end = raw.lastIndexOf('}');
    if (start < 0 || end <= start) throw new Error('Модель ответила не в формате JSON');

    var data;
    try { data = JSON.parse(raw.slice(start, end + 1)); } catch (e) { throw new Error('Не удалось прочитать JSON-ответ модели'); }
    if (!data || typeof data !== 'object') throw new Error('Некорректный ответ модели');

    var result = {
      reply: typeof data.reply === 'string' ? data.reply : '',
      clarify: typeof data.clarify === 'string' && data.clarify.trim() ? data.clarify.trim() : null,
      books: [],
      guessed: null
    };

    if (Array.isArray(data.books)) {
      data.books.slice(0, cfg.maxBooks).forEach(function (item) {
        if (!item || typeof item !== 'object') return;
        var title = typeof item.title === 'string' ? item.title.trim() : '';
        var id = typeof item.id === 'string' && item.id.trim() ? item.id.trim() : null;
        if (!id && !title) return;
        result.books.push({
          id: id,
          title: title,
          author: typeof item.author === 'string' ? item.author.trim() : '',
          reason: typeof item.reason === 'string' ? item.reason.trim() : '',
          confidence: u.clamp(Number(item.confidence) || 0, 0, 1)
        });
      });
    }

    if (data.guessed && typeof data.guessed === 'object' && data.guessed.title) {
      result.guessed = {
        title: String(data.guessed.title).trim(),
        author: String(data.guessed.author || '').trim(),
        confidence: u.clamp(Number(data.guessed.confidence) || 0, 0, 1),
        explanation: String(data.guessed.explanation || '').trim()
      };
    }

    return result;
  }

  /* ---------- Сопоставление ответа с книгами ---------- */

  function findLocal(title, author) {
    var best = null, bestScore = 0;
    (BookAI.books || []).forEach(function (b) {
      var s = u.similarity(b.title, title) * 2 + u.similarity(b.author, author);
      if (s > bestScore) { bestScore = s; best = b; }
    });
    return bestScore >= 2 ? best : null;
  }

  function resolveItems(parsed) {
    return Promise.all(parsed.books.map(function (item) {
      var book = item.id && BookAI.booksById[item.id] ? BookAI.booksById[item.id] : findLocal(item.title, item.author);
      if (book) return { book: book, reason: item.reason, confidence: item.confidence, external: false };
      return BookAI.api.books.lookup(item.title, item.author).then(function (ext) {
        if (!ext) return null;
        return { book: ext, reason: item.reason, confidence: item.confidence, external: true };
      });
    })).then(function (items) {
      return items.filter(Boolean);
    });
  }

  function resolveGuessed(guessed) {
    if (!guessed) return Promise.resolve(null);
    var local = findLocal(guessed.title, guessed.author);
    if (local) return Promise.resolve(local);
    return BookAI.api.books.lookup(guessed.title, guessed.author);
  }

  /* ---------- Демо-режим: подбор без сети ---------- */

  function tagMatches(tag, tokens) {
    return u.tokenize(tag).some(function (t) {
      return tokens.some(function (q) { return t === q || t.indexOf(q) === 0 || q.indexOf(t) === 0; });
    });
  }

  function demoReason(item, tokens, f) {
    var b = item.book;
    var parts = [];
    var genres = b.genres.filter(function (g) { return f.genres.indexOf(g) >= 0; });
    if (genres.length) parts.push('жанр — ' + genres.map(function (g) { return BookAI.genreName(g); }).join(', '));
    var tags = (b.tags || []).filter(function (t) { return tagMatches(t, tokens); });
    if (tags.length) parts.push('темы — ' + tags.slice(0, 3).join(', '));
    var moods = (b.mood || []).filter(function (m) { return tagMatches(BookAI.moodName(m), tokens); });
    if (moods.length) parts.push('настроение — ' + moods.map(function (m) { return BookAI.moodName(m).toLowerCase(); }).join(', '));
    if (tagMatches(BookAI.formatName(b.format), tokens)) parts.push('объём — ' + BookAI.formatName(b.format).toLowerCase());
    if (!parts.length && item.textScore > 0) parts.push('описание пересекается с вашим запросом');
    if (!parts.length) parts.push('популярная книга в этой подборке');
    return 'Совпадает с запросом: ' + parts.join('; ') + '.';
  }

  function demoResult(text, filters, candidates, opts) {
    var f = BookAI.search.normalizeFilters(filters);
    var tokens = BookAI.search.expandQuery(text);
    var identify = opts.mode === 'identify';
    var wordCount = u.normalize(text).split(' ').filter(Boolean).length;
    var hasFilters = f.genres.length || f.format !== 'any' || f.mood !== 'any' || f.era !== 'any';

    if (!identify && !opts.force && !opts.noClarify && wordCount < 3 && !hasFilters) {
      return {
        reply: 'Расскажите чуть подробнее — и я подберу точнее.',
        clarify: 'Какой жанр вам ближе и хочется чего-то лёгкого или напряжённого?',
        books: [],
        guessed: null,
        mode: 'demo',
        fallback: false
      };
    }

    var pool = candidates.filter(function (c) { return c.score > 0; });
    var usedPopular = false;
    if (!pool.length) {
      pool = BookAI.search.popular(6).map(function (b) { return { book: b, score: 0, textScore: 0, matched: [] }; });
      usedPopular = true;
    }
    if (opts.exclude && opts.exclude.length) {
      var rest = pool.filter(function (c) { return opts.exclude.indexOf(c.book.id) < 0; });
      if (rest.length) pool = rest;
    }

    var count = Math.min(cfg.maxBooks, Math.max(3, Math.ceil(pool.length / 4)));
    var items = pool.slice(0, count).map(function (c) {
      return { book: c.book, reason: demoReason(c, tokens, f), confidence: 0.6, external: false };
    });

    var guessed = null;
    if (identify && !usedPopular && pool.length) {
      var top = pool[0], second = pool[1];
      if (top.textScore > 0 && (!second || top.textScore >= second.textScore * 1.5)) {
        guessed = {
          title: top.book.title,
          author: top.book.author,
          confidence: 0.5,
          explanation: 'Описание похоже на сюжет этой книги.',
          book: top.book
        };
      }
    }

    var reply;
    if (identify) reply = guessed
      ? 'Кажется, вы описываете именно эту книгу. Если нет — посмотрите похожие варианты.'
      : 'В демо-режиме я не могу точно угадать книгу по сюжету, но вот что похоже на ваше описание.';
    else if (usedPopular) reply = 'Точных совпадений не нашлось, поэтому показываю популярные книги.';
    else reply = 'Подобрал для вас ' + items.length + ' ' + u.plural(items.length, ['книгу', 'книги', 'книг']) +
      '. Лучше всего подходит «' + items[0].book.title + '».';

    return { reply: reply, clarify: null, books: items, guessed: guessed, mode: 'demo', fallback: false };
  }

  function describeError(err) {
    if (!err) return 'Неизвестная ошибка';
    if (err.name === 'AbortError') return 'ИИ не ответил за ' + Math.round(cfg.timeoutMs / 1000) + ' секунд';
    if (err.status === 401 || err.status === 403) return 'ключ API не принят (ошибка ' + err.status + ')';
    if (err.status === 402 || err.status === 429) return 'бесплатный лимит исчерпан — подождите около 30 секунд';
    if (err.status >= 500) return 'сервис ИИ временно недоступен';
    if (err.status) return 'ошибка запроса к ИИ (' + err.status + ')';
    if (err.message && /JSON|формат|ответ модели/.test(err.message)) return err.message.toLowerCase();
    return 'нет связи с сервисом ИИ';
  }

  function fallbackDemo(text, filters, candidates, opts, mode, error) {
    var res = demoResult(text, filters, candidates, Object.assign({}, opts, { force: true }));
    res.fallback = true;
    res.mode = mode;
    res.error = error;
    return res;
  }

  /* ---------- Публичный интерфейс ---------- */

  /* request(text, filters, opts) → Promise<{ reply, clarify, books, guessed, mode, fallback, error }>
     opts: { mode: 'recommend' | 'identify', history: [{role, content}], exclude: [id], force: bool } */
  function request(text, filters, opts) {
    opts = opts || {};
    text = String(text || '').trim();
    var settings = BookAI.storage.getSettings();
    var mode = opts.mode === 'identify' ? 'identify' : 'recommend';
    var provider = settings.mode || cfg.defaultMode;
    var f = BookAI.search.normalizeFilters(filters);
    var candidates = BookAI.search.findCandidates(text, f, cfg.maxCandidates);

    if (provider === 'demo') return Promise.resolve(demoResult(text, f, candidates, opts));

    var messages = buildMessages(text, f, Object.assign({ candidates: candidates }, opts));

    return callProvider(provider, settings, messages)
      .then(parseResponse)
      .then(function (parsed) {
        return Promise.all([resolveItems(parsed), resolveGuessed(parsed.guessed)]).then(function (res) {
          var items = res[0];
          var guessed = parsed.guessed ? Object.assign({}, parsed.guessed, { book: res[1] }) : null;
          return { reply: parsed.reply, clarify: parsed.clarify, books: items, guessed: guessed, mode: provider, fallback: false };
        });
      })
      .then(function (res) {
        /* Поиск по сюжету: модель могла вернуть только угаданную книгу — дополняем похожими */
        if (mode === 'identify' && res.guessed && !res.books.length) {
          var base = res.guessed.book;
          var similar = base && !base.external ? BookAI.search.findSimilar(base, 3) : [];
          if (!similar.length) similar = candidates.slice(0, 3).map(function (c) { return c.book; });
          res.books = similar.map(function (b) {
            return { book: b, reason: 'Похоже на книгу, которую вы описали.', confidence: 0.5, external: false };
          });
        }
        if (res.clarify || res.books.length || res.guessed) return res;
        return fallbackDemo(text, f, candidates, opts, provider, 'модель не предложила книг');
      })
      .catch(function (err) {
        return fallbackDemo(text, f, candidates, opts, provider, describeError(err));
      });
  }

  function testConnection() {
    var settings = BookAI.storage.getSettings();
    if (settings.mode === 'demo') return Promise.resolve({ ok: true, message: 'Демо-режим работает без сети и без ключа.' });
    return callProvider(settings.mode, settings, [{ role: 'user', content: 'Ответь одним словом: ОК' }])
      .then(function (txt) {
        return { ok: true, message: 'Подключение работает. Ответ модели: ' + String(txt).trim().slice(0, 60) };
      })
      .catch(function (err) {
        return { ok: false, message: 'Не удалось подключиться: ' + describeError(err) };
      });
  }

  api.ai = {
    request: request,
    testConnection: testConnection,
    describeError: describeError,
    SYSTEM_PROMPT: SYSTEM_PROMPT
  };
})(window.BookAI = window.BookAI || {});
