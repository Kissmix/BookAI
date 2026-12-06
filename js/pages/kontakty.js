/* Книжный ИИ — контакты: форма с проверкой полей и список отправленных сообщений */
(function (BookAI) {
  'use strict';

  var u = BookAI.utils;
  var ui = BookAI.ui;
  BookAI.pages = BookAI.pages || {};

  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

  BookAI.pages.kontakty = function () {
    var form = u.qs('#contact-form');
    var list = u.qs('#messages-list');
    var empty = u.qs('#messages-empty');
    var clearBtn = u.qs('#messages-clear');

    function setError(input, message) {
      input.setAttribute('aria-invalid', message ? 'true' : 'false');
      var error = document.getElementById(input.id + '-error');
      if (error) error.textContent = message || '';
    }

    function validate() {
      var ok = true;
      var name = form.elements.name;
      var email = form.elements.email;
      var topic = form.elements.topic;
      var message = form.elements.message;
      var consent = form.elements.consent;

      if (name.value.trim().length < 2) { setError(name, 'Введите имя (не меньше 2 символов)'); ok = false; } else setError(name, '');
      if (!EMAIL_RE.test(email.value.trim())) { setError(email, 'Введите корректный email'); ok = false; } else setError(email, '');
      if (!topic.value) { setError(topic, 'Выберите тему'); ok = false; } else setError(topic, '');
      if (message.value.trim().length < 10) { setError(message, 'Сообщение должно быть не короче 10 символов'); ok = false; } else setError(message, '');

      var consentError = document.getElementById('consent-error');
      if (!consent.checked) { consentError.textContent = 'Подтвердите согласие на обработку данных'; ok = false; } else consentError.textContent = '';

      return ok;
    }

    function render() {
      var messages = BookAI.storage.getMessages();
      list.innerHTML = '';
      empty.hidden = messages.length > 0;
      clearBtn.hidden = messages.length === 0;

      messages.forEach(function (msg) {
        if (!msg || !msg.message) return;
        var subject = 'Книжный ИИ: ' + (msg.topic || 'сообщение');
        var body = 'Имя: ' + (msg.name || '') + '\nEmail: ' + (msg.email || '') + '\n\n' + msg.message;
        list.appendChild(u.el('article', { class: 'message-item' }, [
          u.el('div', { class: 'message-item__head' }, [
            u.el('span', { text: (msg.name || 'Без имени') + ' · ' + (msg.topic || '') }),
            u.el('span', { text: u.formatDate(msg.ts) })
          ]),
          u.el('p', { class: 'message-item__text', text: msg.message }),
          u.el('a', {
            class: 'btn btn--ghost btn--sm mt-1',
            href: 'mailto:?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body),
            text: 'Открыть в почте'
          })
        ]));
      });
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (!validate()) {
        var first = form.querySelector('[aria-invalid="true"]');
        if (first) first.focus();
        return;
      }

      var topic = form.elements.topic;
      BookAI.storage.pushMessage({
        id: u.uid(),
        ts: Date.now(),
        name: form.elements.name.value.trim(),
        email: form.elements.email.value.trim(),
        topic: topic.options[topic.selectedIndex].text,
        message: form.elements.message.value.trim()
      });

      form.reset();
      u.qsa('[aria-invalid]', form).forEach(function (node) { node.setAttribute('aria-invalid', 'false'); });
      render();
      ui.toast('Сообщение сохранено. Оно появилось в списке ниже.', 'success');
    });

    /* Повторная проверка поля, на котором уже была ошибка */
    form.addEventListener('input', function (e) {
      if (e.target.getAttribute && e.target.getAttribute('aria-invalid') === 'true') validate();
    });

    clearBtn.addEventListener('click', function () {
      ui.modal.confirm('Удалить все отправленные сообщения?', 'Удалить', true).then(function (ok) {
        if (!ok) return;
        BookAI.storage.clearMessages();
        render();
        ui.toast('Сообщения удалены', 'info');
      });
    });

    render();
  };
})(window.BookAI = window.BookAI || {});
