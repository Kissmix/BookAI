/* Книжный ИИ — страница «Подбор по описанию»: чат с ИИ, фильтры, история запросов */
(function (BookAI) {
  'use strict';

  var u = BookAI.utils;
  var ui = BookAI.ui;
  BookAI.pages = BookAI.pages || {};

  var WELCOME = 'Опишите книгу своими словами: жанр, настроение, тему. Если не помните название — включите режим «Не помню название» и расскажите сюжет.';

  BookAI.pages.podbor = function () {
    var form = u.qs('#chat-form');
    var input = u.qs('#chat-input');
    var messagesEl = u.qs('#chat-messages');
    var moreBtn = u.qs('#chat-more');
    var resetBtn = u.qs('#chat-reset');
    var historyList = u.qs('#history-list');
    var historyEmpty = u.qs('#history-empty');
    var historyClear = u.qs('#history-clear');
    var modeHint = u.qs('#mode-hint');
    var formatSel = u.qs('#chat-format');
    var moodSel = u.qs('#chat-mood');

    var state = { history: [], shown: [], busy: false, clarified: false };
    var selected = ui.filters.genreChips(u.qs('#chat-genres'));

    ui.filters.fillSelect(formatSel, BookAI.formats, 'Любой');
    ui.filters.fillSelect(moodSel, BookAI.moods, 'Любое');

    function mode() {
      var node = u.qs('input[name="chat-mode"]:checked');
      return node ? node.value : 'recommend';
    }

    function filters() {
      return {
        genres: selected.slice(),
        format: formatSel ? formatSel.value : 'any',
        mood: moodSel ? moodSel.value : 'any',
        era: 'any'
      };
    }

    function syncMode() {
      modeHint.textContent = mode() === 'identify'
        ? 'Опишите сюжет, героев или запомнившиеся сцены — ИИ попробует угадать книгу.'
        : 'Опишите, что хотите прочитать: жанр, настроение, тему.';
    }

    /* ---------- Сообщения ---------- */

    function scrollToEnd() {
      messagesEl.scrollTop = messagesEl.scrollHeight;
    }

    function addBubble(cls, text) {
      var node = u.el('div', { class: 'msg ' + cls }, [
        u.el('div', { class: 'msg__bubble' }, [u.el('p', { class: 'mb-0', text: text })])
      ]);
      messagesEl.appendChild(node);
      scrollToEnd();
      return node;
    }

    function addTyping() {
      var node = u.el('div', { class: 'msg msg--ai' }, [
        u.el('div', { class: 'msg__bubble' }, [
          u.el('span', { class: 'typing', 'aria-label': 'ИИ думает' }, [u.el('span'), u.el('span'), u.el('span')])
        ])
      ]);
      messagesEl.appendChild(node);
      scrollToEnd();
      return node;
    }

    function addResult(res) {
      var wrap = u.el('div', { class: 'msg msg--ai' });
      var bubble = u.el('div', { class: 'msg__bubble' });
      if (res.reply) bubble.appendChild(u.el('p', { class: 'mb-0', text: res.reply }));
      if (res.clarify) bubble.appendChild(u.el('p', { class: 'mb-0 mt-1' }, [u.el('b', { text: 'Уточните: ' }), res.clarify]));
      if (res.fallback) bubble.appendChild(u.el('p', { class: 'ai-reply__note', text: 'ИИ недоступен (' + res.error + '), показана демо-подборка.' }));
      wrap.appendChild(bubble);

      ui.card.renderGuessed(wrap, res.guessed);

      if (res.books && res.books.length) {
        var grid = u.el('div', { class: 'msg__books' });
        res.books.forEach(function (item) {
          grid.appendChild(ui.card.create(item.book, { reason: item.reason }));
        });
        wrap.appendChild(grid);
      }

      messagesEl.appendChild(wrap);
      scrollToEnd();
    }

    function clearChat() {
      messagesEl.innerHTML = '';
      state.history = [];
      state.shown = [];
      state.clarified = false;
      moreBtn.hidden = true;
    }

    /* ---------- История ---------- */

    function saveHistory(text, res) {
      BookAI.storage.pushHistory({
        id: u.uid(),
        ts: Date.now(),
        text: text,
        mode: mode(),
        filters: filters(),
        reply: res.reply || '',
        items: res.books.map(function (item) {
          return { id: item.book.id, reason: item.reason || '', book: item.book.external ? item.book : null };
        })
      });
      renderHistory();
    }

    function restore(entry) {
      clearChat();
      addBubble('msg--user', entry.text);
      var items = (entry.items || []).map(function (it) {
        var book = it.book || BookAI.booksById[it.id];
        return book ? { book: book, reason: it.reason || '' } : null;
      }).filter(Boolean);
      addResult({ reply: entry.reply || '', clarify: null, books: items, guessed: null, fallback: false });
      state.history.push({ role: 'user', content: entry.text }, { role: 'assistant', content: entry.reply || '' });
      state.shown = items.map(function (i) { return i.book.id; });
      moreBtn.hidden = !items.length;
    }

    function renderHistory() {
      var list = BookAI.storage.getHistory().filter(function (entry) {
        return entry && typeof entry.text === 'string' && Array.isArray(entry.items);
      });
      historyList.innerHTML = '';
      historyEmpty.hidden = list.length > 0;
      historyClear.hidden = list.length === 0;
      list.forEach(function (entry) {
        historyList.appendChild(u.el('button', {
          class: 'history-item',
          type: 'button',
          onclick: function () { restore(entry); }
        }, [
          u.el('span', { class: 'history-item__text', text: entry.text }),
          u.el('span', { class: 'history-item__date', text: u.formatDate(entry.ts) + (entry.mode === 'identify' ? ' · поиск по сюжету' : '') })
        ]));
      });
    }

    /* ---------- Отправка ---------- */

    function send(text, opts) {
      opts = opts || {};
      text = String(text || '').trim();
      if (!text || state.busy) return;

      state.busy = true;
      input.disabled = true;
      addBubble('msg--user', text);
      var typing = addTyping();

      var requestOpts = {
        mode: mode(),
        history: state.history.slice(),
        exclude: opts.more ? state.shown.slice() : [],
        noClarify: state.clarified
      };
      state.history.push({ role: 'user', content: text });

      BookAI.api.ai.request(text, filters(), requestOpts).then(function (res) {
        typing.remove();
        addResult(res);
        state.history.push({ role: 'assistant', content: res.reply || res.clarify || '' });
        if (res.clarify) state.clarified = true;
        if (res.books && res.books.length) {
          res.books.forEach(function (item) { state.shown.push(item.book.id); });
          saveHistory(text, res);
        }
        moreBtn.hidden = !(res.books && res.books.length);
        if (res.fallback) ui.toast('ИИ недоступен: ' + res.error, 'error');
      }).catch(function (err) {
        console.error(err);
        typing.remove();
        addBubble('msg--ai', 'Не удалось выполнить подбор. Попробуйте ещё раз.');
      }).then(function () {
        state.busy = false;
        input.disabled = false;
        input.focus();
      });
    }

    function submitForm() {
      if (form.requestSubmit) form.requestSubmit();
      else form.dispatchEvent(new Event('submit', { cancelable: true }));
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var text = input.value;
      input.value = '';
      send(text);
    });

    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        submitForm();
      }
    });

    moreBtn.addEventListener('click', function () {
      send('Подбери ещё несколько других книг по тому же запросу', { more: true });
    });

    resetBtn.addEventListener('click', function () {
      clearChat();
      addBubble('msg--ai', WELCOME);
      input.focus();
    });

    historyClear.addEventListener('click', function () {
      ui.modal.confirm('Очистить историю запросов?', 'Очистить', true).then(function (ok) {
        if (!ok) return;
        BookAI.storage.clearHistory();
        renderHistory();
        ui.toast('История очищена', 'info');
      });
    });

    u.qsa('input[name="chat-mode"]').forEach(function (node) {
      node.addEventListener('change', syncMode);
    });

    /* ---------- Запуск ---------- */

    clearChat();
    addBubble('msg--ai', WELCOME);
    renderHistory();
    syncMode();

    var params = u.parseQuery(window.location.search);
    var genreParam = params.genres || params.genre;
    if (genreParam) {
      var wanted = genreParam.split(',');
      u.qsa('#chat-genres .chip').forEach(function (chip) {
        if (wanted.indexOf(chip.dataset.genre) >= 0) chip.click();
      });
    }
    if (params.mode === 'identify') {
      var identify = u.qs('input[name="chat-mode"][value="identify"]');
      if (identify) identify.checked = true;
      syncMode();
    }
    if (params.q) send(params.q);
    else input.focus();
  };
})(window.BookAI = window.BookAI || {});
