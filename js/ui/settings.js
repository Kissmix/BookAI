/* Книжный ИИ — настройки ИИ: режим работы, адрес API, модель, ключ */
(function (BookAI) {
  'use strict';

  var u = BookAI.utils;
  var ui = BookAI.ui = BookAI.ui || {};
  var cfg = BookAI.config.ai;

  function describeMode(settings) {
    return cfg.modes[settings.mode] || cfg.modes.demo;
  }

  function radioCard(name, value, title, desc, checked) {
    var input = u.el('input', { type: 'radio', name: name, value: value });
    input.checked = !!checked;
    return u.el('label', { class: 'radio-card' }, [
      input,
      u.el('span', {}, [
        u.el('span', { class: 'radio-card__title', text: title }),
        u.el('span', { class: 'radio-card__desc', text: desc })
      ])
    ]);
  }

  function field(label, control, hint, id) {
    control.id = id;
    return u.el('div', { class: 'field' }, [
      u.el('label', { class: 'field__label', for: id, text: label }),
      control,
      hint ? u.el('div', { class: 'field__hint', text: hint }) : null
    ]);
  }

  function open() {
    var s = BookAI.storage.getSettings();
    var form = u.el('form', { class: 'settings-form', novalidate: true });

    form.appendChild(u.el('div', { class: 'settings-form__section' }, [
      u.el('h3', { class: 'mt-0', text: 'Режим работы ИИ' }),
      radioCard('ai-mode', 'demo', 'Демо (без сети)', 'Подбор по локальной базе и алгоритму. Интернет и ключ не нужны.', s.mode === 'demo'),
      radioCard('ai-mode', 'free', 'Бесплатный ИИ (без ключа)', 'Публичный сервис text.pollinations.ai. Ограничение: примерно один запрос в 30 секунд.', s.mode === 'free'),
      radioCard('ai-mode', 'openai', 'OpenAI-совместимый API', 'OpenAI, OpenRouter или локальный Ollama. Ключ нужен везде, кроме Ollama.', s.mode === 'openai')
    ]));

    var baseUrl = u.el('input', { class: 'input', type: 'url', placeholder: 'https://api.openai.com/v1', value: s.baseUrl || '' });
    var model = u.el('input', { class: 'input', type: 'text', placeholder: 'gpt-4o-mini', value: s.model || '' });
    var apiKey = u.el('input', { class: 'input', type: 'password', autocomplete: 'off', placeholder: 'sk-...', value: s.apiKey || '' });
    var temperature = u.el('input', { class: 'input', type: 'number', min: '0', max: '1', step: '0.1', value: String(s.temperature) });

    var apiSection = u.el('div', { class: 'settings-form__section' }, [
      u.el('h3', { class: 'mt-0', text: 'Параметры API' }),
      field('Базовый URL', baseUrl, 'Для Ollama: http://localhost:11434/v1', 'settings-base-url'),
      field('Модель', model, 'Например: gpt-4o-mini, llama3.1', 'settings-model'),
      field('API-ключ', apiKey, 'Хранится только в этом браузере. Для публичного сайта нужен серверный прокси.', 'settings-key'),
      field('Температура', temperature, 'От 0 (строго) до 1 (креативно)', 'settings-temp')
    ]);
    form.appendChild(apiSection);

    var testResult = u.el('div', { class: 'test-result', 'aria-live': 'polite' });
    var testBtn = u.el('button', { class: 'btn btn--ghost', type: 'button', text: 'Проверить подключение' });
    var saveBtn = u.el('button', { class: 'btn', type: 'submit', text: 'Сохранить' });
    form.appendChild(u.el('div', { class: 'modal__actions' }, [testBtn, saveBtn]));
    form.appendChild(testResult);

    function current() {
      var modeInput = form.querySelector('input[name="ai-mode"]:checked');
      return {
        mode: modeInput ? modeInput.value : 'demo',
        baseUrl: baseUrl.value.trim(),
        model: model.value.trim(),
        apiKey: apiKey.value.trim(),
        temperature: u.clamp(Number(temperature.value) || 0, 0, 1)
      };
    }

    function syncVisibility() {
      apiSection.hidden = current().mode !== 'openai';
    }
    form.addEventListener('change', syncVisibility);
    syncVisibility();

    testBtn.addEventListener('click', function () {
      BookAI.storage.setSettings(current());
      testBtn.disabled = true;
      testResult.className = 'test-result';
      testResult.textContent = 'Проверяю…';
      BookAI.api.ai.testConnection().then(function (res) {
        testResult.className = 'test-result ' + (res.ok ? 'is-ok' : 'is-error');
        testResult.textContent = res.message;
      }).catch(function () {
        testResult.className = 'test-result is-error';
        testResult.textContent = 'Не удалось проверить подключение.';
      }).then(function () {
        testBtn.disabled = false;
      });
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      BookAI.storage.setSettings(current());
      ui.toast('Настройки сохранены', 'success');
      ui.modal.close();
    });

    var content = u.el('div', {}, [
      u.el('h2', { class: 'modal__title', id: 'settings-title', text: 'Настройки ИИ' }),
      u.el('p', { class: 'muted', text: 'Выберите, как сайт будет подбирать книги. Демо-режим работает всегда.' }),
      form
    ]);

    ui.modal.open(content, { small: true, labelledBy: 'settings-title' });
  }

  ui.settings = { open: open, describeMode: describeMode };
})(window.BookAI = window.BookAI || {});
