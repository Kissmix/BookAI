/* Книжный ИИ — хранение данных в localStorage: избранное, история, настройки, кэш */
(function (BookAI) {
  'use strict';

  var KEY = 'bookai:v1';
  var memory = null;
  var listeners = [];

  function defaults() {
    var cfg = BookAI.config;
    return {
      v: 1,
      favorites: [],
      history: [],
      messages: [],
      settings: {
        mode: cfg.ai.defaultMode,
        baseUrl: '',
        model: '',
        apiKey: '',
        temperature: cfg.ai.temperature
      },
      cache: {}
    };
  }

  function read() {
    var data = null;
    try {
      var raw = window.localStorage.getItem(KEY);
      if (raw) data = JSON.parse(raw);
    } catch (e) {
      return memory || defaults();
    }
    if (!data || data.v !== 1) return memory || defaults();

    var base = defaults();
    data.favorites = Array.isArray(data.favorites) ? data.favorites : [];
    data.history = Array.isArray(data.history) ? data.history : [];
    data.messages = Array.isArray(data.messages) ? data.messages : [];
    data.cache = (data.cache && typeof data.cache === 'object') ? data.cache : {};
    data.settings = Object.assign({}, base.settings, data.settings || {});
    return data;
  }

  function write(data) {
    memory = data;
    try {
      window.localStorage.setItem(KEY, JSON.stringify(data));
    } catch (e) {
      /* приватный режим или переполнение — работаем в памяти */
    }
    listeners.forEach(function (fn) {
      try { fn(data); } catch (e) { /* не ломаем остальных */ }
    });
  }

  function onChange(fn) { listeners.push(fn); }

  /* ---------- Избранное ---------- */
  function getFavorites() { return read().favorites.slice(); }

  function isFavorite(id) {
    return read().favorites.some(function (f) { return (typeof f === 'string' ? f : f.id) === id; });
  }

  /* Принимает id (строку) или объект книги (для книг, которых нет в локальной базе) */
  function toggleFavorite(book) {
    var entry = (book && typeof book === 'object') ? book : String(book);
    var id = (book && typeof book === 'object') ? book.id : entry;
    var data = read();
    var index = data.favorites.findIndex(function (f) { return (typeof f === 'string' ? f : f.id) === id; });
    var added = index < 0;
    if (added) data.favorites.unshift(entry);
    else data.favorites.splice(index, 1);
    write(data);
    return added;
  }

  function clearFavorites() {
    var data = read();
    data.favorites = [];
    write(data);
  }

  /* Превращает записи избранного в объекты книг */
  function getFavoriteBooks() {
    var byId = BookAI.booksById || {};
    return getFavorites().map(function (f) {
      if (typeof f === 'string') return byId[f] || null;
      return f;
    }).filter(Boolean);
  }

  /* ---------- История запросов ---------- */
  function getHistory() { return read().history.slice(); }

  function pushHistory(entry) {
    var data = read();
    data.history.unshift(entry);
    data.history = data.history.slice(0, BookAI.config.ai.historyLimit);
    write(data);
  }

  function clearHistory() {
    var data = read();
    data.history = [];
    write(data);
  }

  /* ---------- Сообщения обратной связи ---------- */
  function getMessages() { return read().messages.slice(); }

  function pushMessage(msg) {
    var data = read();
    data.messages.unshift(msg);
    data.messages = data.messages.slice(0, 50);
    write(data);
  }

  function clearMessages() {
    var data = read();
    data.messages = [];
    write(data);
  }

  /* ---------- Настройки ИИ ---------- */
  function getSettings() { return read().settings; }

  function setSettings(partial) {
    var data = read();
    data.settings = Object.assign({}, data.settings, partial);
    write(data);
    return data.settings;
  }

  function resetSettings() {
    var data = read();
    data.settings = defaults().settings;
    write(data);
    return data.settings;
  }

  /* ---------- Кэш ответов внешних API ---------- */
  function getCache(key) {
    var item = read().cache[key];
    if (!item || typeof item !== 'object') return undefined;
    if (item.expires && item.expires < Date.now()) {
      var data = read();
      delete data.cache[key];
      write(data);
      return undefined;
    }
    return item.value;
  }

  function setCache(key, value, ttlMs) {
    var data = read();
    data.cache[key] = { value: value, expires: Date.now() + (ttlMs || 86400000) };
    /* чистим просроченные записи и держим кэш небольшим */
    var now = Date.now();
    Object.keys(data.cache).forEach(function (k) {
      if (data.cache[k].expires < now) delete data.cache[k];
    });
    var keys = Object.keys(data.cache);
    if (keys.length > 400) {
      keys.sort(function (a, b) { return data.cache[a].expires - data.cache[b].expires; });
      keys.slice(0, keys.length - 400).forEach(function (k) { delete data.cache[k]; });
    }
    write(data);
  }

  BookAI.storage = {
    onChange: onChange,
    getFavorites: getFavorites,
    getFavoriteBooks: getFavoriteBooks,
    isFavorite: isFavorite,
    toggleFavorite: toggleFavorite,
    clearFavorites: clearFavorites,
    getHistory: getHistory,
    pushHistory: pushHistory,
    clearHistory: clearHistory,
    getMessages: getMessages,
    pushMessage: pushMessage,
    clearMessages: clearMessages,
    getSettings: getSettings,
    setSettings: setSettings,
    resetSettings: resetSettings,
    getCache: getCache,
    setCache: setCache
  };
})(window.BookAI = window.BookAI || {});
