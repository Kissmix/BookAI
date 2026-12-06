/* Книжный ИИ — настройки по умолчанию и лимиты */
(function (BookAI) {
  'use strict';

  BookAI.config = {
    site: {
      name: 'Книжный ИИ',
      domain: 'https://example.com'
    },

    ai: {
      defaultMode: 'demo',
      timeoutMs: 40000,
      retries: 1,
      maxCandidates: 25,
      maxBooks: 6,
      historyLimit: 20,
      maxClarify: 1,
      temperature: 0.6,
      modes: {
        demo: {
          label: 'Демо (без сети)',
          short: 'Демо'
        },
        free: {
          label: 'Бесплатный ИИ (без ключа)',
          short: 'ИИ · бесплатно',
          url: 'https://text.pollinations.ai/openai/chat/completions',
          model: 'gpt-oss-20b'
        },
        openai: {
          label: 'OpenAI-совместимый API',
          short: 'ИИ · API',
          url: 'https://api.openai.com/v1',
          model: 'gpt-4o-mini'
        }
      }
    },

    openLibrary: {
      searchUrl: 'https://openlibrary.org/search.json',
      coverUrl: 'https://covers.openlibrary.org/b/id/',
      cacheTtlMs: 24 * 60 * 60 * 1000,
      coverCacheTtlMs: 7 * 24 * 60 * 60 * 1000
    }
  };
})(window.BookAI = window.BookAI || {});
