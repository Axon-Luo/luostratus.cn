(function () {
  'use strict';

  const BANK = window.__QUESTION_BANK__;
  if (!BANK || !Array.isArray(BANK.questions)) return;

  const QUESTIONS = BANK.questions;
  const BY_ID = new Map(QUESTIONS.map(function (q) { return [q.id, q]; }));
  const STORAGE_KEY = 'mcl-final-review-20261224-v1';
  const TYPE_SHORT = { '单选题': '单选', '填空题': '填空' };

  function $(id) {
    return document.getElementById(id);
  }

  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function normalizeAnswer(value) {
    return String(value == null ? '' : value)
      .normalize('NFKC')
      .toLowerCase()
      .replace(/[\s\u3000]/g, '')
      .replace(/[《》〈〉<>「」『』【】\[\]（）()〔〕“”"'‘’`，,。.、；;：:！!？?—–\-_~·]/g, '');
  }

  function isCorrect(q, response) {
    if (response == null) return false;
    if (q.type === '单选题') return q.accepted.includes(response);
    const norm = normalizeAnswer(response);
    return norm.length > 0 && q.accepted.some(function (a) { return normalizeAnswer(a) === norm; });
  }

  function loadSaved() {
    let raw = null;
    try { raw = localStorage.getItem(STORAGE_KEY); } catch (err) { return { selected: [], results: {} }; }
    if (!raw) return { selected: [], results: {} };
    try {
      const parsed = JSON.parse(raw);
      const selected = Array.isArray(parsed.selected)
        ? parsed.selected.filter(function (id) { return BY_ID.has(id); })
        : [];
      const results = {};
      if (parsed.results && typeof parsed.results === 'object') {
        Object.keys(parsed.results).forEach(function (id) {
          const q = BY_ID.get(id);
          const r = parsed.results[id];
          if (!q || !r || typeof r !== 'object' || typeof r.response !== 'string') return;
          if (q.type === '单选题' && !q.options.some(function (o) { return o.label === r.response; })) return;
          results[id] = {
            response: r.response,
            correct: isCorrect(q, r.response),
            at: typeof r.at === 'number' ? r.at : Date.now()
          };
        });
      }
      return { selected: Array.from(new Set(selected)), results: results };
    } catch (err) {
      return { selected: [], results: {} };
    }
  }

  const saved = loadSaved();
  const state = {
    view: 'library',
    filter: 'all',
    search: '',
    selected: new Set(saved.selected),
    results: saved.results,
    sessionIds: [],
    index: 0,
    pendingChoice: null,
    revealedIds: new Set(),
    showSummary: false
  };

  let toastTimer = null;

  function persist() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        version: 1,
        selected: Array.from(state.selected),
        results: state.results
      }));
    } catch (err) {
      // Local file privacy modes may block storage; the app still works for this tab.
    }
  }

  function toast(message) {
    const el = $('toast');
    el.textContent = message;
    el.classList.add('is-show');
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('is-show'); }, 2200);
  }

  function prefersReducedMotion() {
    return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  function scrollToContentTop() {
    const tabbar = document.querySelector('.tabbar');
    const top = tabbar ? tabbar.offsetTop : 0;
    window.scrollTo({ top: Math.max(0, top), behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  }

  /* ------------------------------------------------------------------
     Library: selection, search, filters, overview
     ------------------------------------------------------------------ */

  const grid = $('question-grid');

  function statusFor(id) {
    const r = state.results[id];
    if (!r) return null;
    return r.correct ? { cls: 'is-correct', text: '已答对' } : { cls: 'is-wrong', text: '已答错' };
  }

  function cardFor(id) {
    return grid.querySelector('.q-pick[data-id="' + id + '"]');
  }

  function updateCardStatus(id) {
    const card = cardFor(id);
    if (!card) return;
    const statusEl = card.querySelector('.q-pick__status');
    const st = statusFor(id);
    if (!statusEl) return;
    if (!st) {
      statusEl.hidden = true;
      statusEl.className = 'q-pick__status';
      statusEl.textContent = '';
      return;
    }
    statusEl.hidden = false;
    statusEl.className = 'q-pick__status ' + st.cls;
    statusEl.textContent = st.text;
  }

  function renderQuestionGrid() {
    const html = QUESTIONS.map(function (q) {
      const fill = q.type === '填空题';
      const st = statusFor(q.id);
      const checked = state.selected.has(q.id);
      return [
        '<label class="q-pick', checked ? ' is-selected' : '', '" data-id="', q.id, '">',
          '<input class="q-pick__check" type="checkbox" data-id="', q.id, '"',
            checked ? ' checked' : '', ' aria-label="选择', esc(q.type), '第', q.number, '题">',
          '<span class="q-pick__body">',
            '<span class="q-pick__meta">',
              '<span class="type-tag', fill ? ' type-tag--fill' : '', '">', esc(TYPE_SHORT[q.type]), '</span>',
              '<span>', esc(q.type), ' · 第 ', q.number, ' 题</span>',
              '<span class="q-pick__status', st ? ' ' + st.cls : '', '"', st ? '' : ' hidden', '>', st ? esc(st.text) : '', '</span>',
            '</span>',
            '<span class="q-pick__stem">', esc(q.stem), '</span>',
          '</span>',
        '</label>'
      ].join('');
    }).join('');
    grid.innerHTML = html;
  }

  function setSelected(id, on) {
    if (!BY_ID.has(id)) return;
    const card = cardFor(id);
    const input = card ? card.querySelector('.q-pick__check') : null;
    if (on) state.selected.add(id); else state.selected.delete(id);
    if (input) input.checked = !!on;
    if (card) card.classList.toggle('is-selected', !!on);
  }

  function applyFilters() {
    const term = state.search.trim().toLowerCase();
    let visible = 0;
    Array.from(grid.children).forEach(function (card) {
      const q = BY_ID.get(card.dataset.id);
      if (!q) return;
      const typeOK = state.filter === 'all' || q.type === state.filter;
      let textOK = true;
      if (term) {
        const hay = [q.id, q.type, String(q.number), q.stem]
          .concat((q.options || []).map(function (o) { return o.text; }))
          .join(' ')
          .toLowerCase();
        textOK = hay.includes(term);
      }
      const show = typeOK && textOK;
      card.hidden = !show;
      if (show) visible++;
    });
    $('library-empty').hidden = visible !== 0;
    $('clear-search').hidden = state.search.length === 0;
    $('list-summary').textContent = visible === QUESTIONS.length
      ? '显示全部 ' + QUESTIONS.length + ' 道题'
      : '找到 ' + visible + ' 道题 · 共 ' + QUESTIONS.length + ' 道';
  }

  function syncLibraryState() {
    const selected = state.selected;
    const ids = Object.keys(state.results);
    const answered = ids.length;
    const correct = ids.filter(function (id) { return state.results[id] && state.results[id].correct; }).length;
    const rate = answered ? Math.round((correct / answered) * 100) : 0;

    $('stat-total').innerHTML = QUESTIONS.length + '<small>题</small>';
    $('stat-selected').innerHTML = selected.size + '<small>题</small>';
    $('stat-answered').innerHTML = answered + '<small>/ ' + QUESTIONS.length + '</small>';
    $('stat-accuracy').innerHTML = answered ? rate + '<small>%</small>' : '—';

    const badge = $('tab-selected-badge');
    badge.textContent = String(selected.size);
    badge.classList.toggle('is-zero', selected.size === 0);

    const singles = QUESTIONS.filter(function (q) { return selected.has(q.id) && q.type === '单选题'; }).length;
    const fills = selected.size - singles;
    $('dock-count').textContent = '已选 ' + selected.size + ' 题，共 ' + (selected.size * 2) + ' 分';
    $('dock-detail').textContent = '单选 ' + singles + ' 道 · 填空 ' + fills + ' 道';
    $('start-practice').disabled = selected.size === 0;
    $('action-dock').classList.toggle('is-active', selected.size > 0);
  }

  function randomPick(n) {
    const pool = QUESTIONS.slice();
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = pool[i]; pool[i] = pool[j]; pool[j] = tmp;
    }
    const picked = new Set(pool.slice(0, Math.min(n, pool.length)).map(function (q) { return q.id; }));
    state.selected = picked;
    state.filter = 'all';
    state.search = '';
    $('search-input').value = '';
    document.querySelectorAll('.segmented button').forEach(function (btn) {
      btn.setAttribute('aria-pressed', btn.dataset.filter === 'all' ? 'true' : 'false');
    });
    Array.from(grid.children).forEach(function (card) {
      const id = card.dataset.id;
      const on = picked.has(id);
      const input = card.querySelector('.q-pick__check');
      if (input) input.checked = on;
      card.classList.toggle('is-selected', on);
    });
    applyFilters();
    syncLibraryState();
    persist();
    toast('已随机抽取 ' + picked.size + ' 题，可继续手动调整');
  }

  function selectedIdsInExamOrder() {
    return QUESTIONS.filter(function (q) { return state.selected.has(q.id); }).map(function (q) { return q.id; });
  }

  /* ------------------------------------------------------------------
     Practice: session, render, grading, feedback
     ------------------------------------------------------------------ */

  function currentQuestion() {
    return BY_ID.get(state.sessionIds[state.index]) || null;
  }

  function referenceText(q) {
    if (q.type === '单选题') {
      const o = q.options.find(function (opt) { return opt.label === q.answer; });
      return q.answer + '．' + (o ? o.text : '');
    }
    return q.answer;
  }

  function sessionStats() {
    const ids = state.sessionIds;
    const answered = ids.filter(function (id) { return !!state.results[id]; }).length;
    const correct = ids.filter(function (id) { return state.results[id] && state.results[id].correct; }).length;
    return { total: ids.length, answered: answered, correct: correct };
  }

  function renderPractice() {
    const hasSession = state.sessionIds.length > 0;
    $('practice-empty').hidden = hasSession;
    $('practice-layout').hidden = !hasSession;
    $('finish-set').hidden = !hasSession || state.showSummary;
    if (!hasSession) {
      $('practice-summary-line').textContent = '还没有开始练习';
      $('practice-progress-fill').style.width = '0%';
      $('finish-set').hidden = true;
      return;
    }
    const s = sessionStats();
    $('practice-summary-line').innerHTML = '本组共 <strong>' + s.total + '</strong> 题 · 已作答 <strong>' + s.answered + '</strong> · 答对 <strong>' + s.correct + '</strong>';
    $('practice-progress-fill').style.width = (s.total ? (s.answered / s.total) * 100 : 0) + '%';

    if (state.showSummary) {
      $('question-card').hidden = true;
      $('summary-card').hidden = false;
      renderSummary();
    } else {
      $('summary-card').hidden = true;
      $('question-card').hidden = false;
      renderQuestion();
    }
    renderChips();
  }

  function setOptionSelection(label) {
    const response = $('q-response');
    response.querySelectorAll('.option').forEach(function (btn) {
      const on = btn.dataset.label === label;
      btn.classList.toggle('is-picked', on);
      btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  function submitButtonState() {
    const q = currentQuestion();
    if (!q) return;
    const res = state.results[q.id];
    if (res || state.revealedIds.has(q.id)) return;
    if (q.type === '单选题') {
      $('q-submit').disabled = !state.pendingChoice;
    } else {
      const input = $('q-fill-input');
      $('q-submit').disabled = !input || input.value.trim().length === 0;
    }
  }

  function renderQuestion() {
    const q = currentQuestion();
    if (!q) return;
    const result = state.results[q.id] || null;
    const revealed = state.revealedIds.has(q.id);
    const locked = !!result || revealed;

    const typePill = $('q-type-pill');
    typePill.textContent = q.type;
    typePill.className = 'pill' + (q.type === '填空题' ? ' pill--fill' : '');
    $('q-origin').textContent = '原卷 · ' + TYPE_SHORT[q.type] + '第 ' + q.number + ' 题';
    $('q-stem').textContent = q.stem;

    const stateEl = $('q-state');
    if (result) {
      stateEl.textContent = result.correct ? '已答对' : '已答错';
      stateEl.className = 'q-state ' + (result.correct ? 'is-correct' : 'is-wrong');
    } else if (revealed) {
      stateEl.textContent = '已看答案 · 未计分';
      stateEl.className = 'q-state is-skipped';
    } else {
      stateEl.textContent = '未作答';
      stateEl.className = 'q-state';
    }

    const response = $('q-response');
    if (q.type === '单选题') {
      response.innerHTML = q.options.map(function (o) {
        let cls = 'option';
        let pressed = 'false';
        if (locked) {
          if (q.accepted.includes(o.label)) cls += ' is-correct';
          if (result && result.response === o.label && !q.accepted.includes(o.label)) cls += ' is-wrong';
          if (result && result.response !== o.label && !q.accepted.includes(o.label)) cls += ' is-dimmed';
        } else if (state.pendingChoice === o.label) {
          cls += ' is-picked';
          pressed = 'true';
        }
        return [
          '<button class="', cls, '" type="button" data-label="', o.label, '" aria-pressed="', pressed, '"', locked ? ' disabled' : '', '>',
            '<span class="option__letter">', o.label, '</span>',
            '<span class="option__text">', esc(o.text), '</span>',
          '</button>'
        ].join('');
      }).join('');
      if (!locked) {
        response.querySelectorAll('.option').forEach(function (btn) {
          btn.addEventListener('click', function () {
            state.pendingChoice = btn.dataset.label;
            setOptionSelection(state.pendingChoice);
            submitButtonState();
          });
        });
      }
    } else {
      const value = result ? result.response : '';
      let inputCls = 'fill-input';
      if (result) inputCls += result.correct ? ' is-correct' : ' is-wrong';
      response.innerHTML = [
        '<div class="fill-wrap">',
          '<label class="fill-label" for="q-fill-input">在下面填写你的答案</label>',
          '<input class="', inputCls, '" id="q-fill-input" type="text" maxlength="80" autocomplete="off" autocapitalize="off" spellcheck="false"',
            ' placeholder="输入书名、人名或作品名，不必加书名号"', locked ? ' disabled' : '', '>',
          '<div class="fill-hint">只需填写空白处；书名号、空格和常见标点会被自动忽略。</div>',
        '</div>'
      ].join('');
      const input = $('q-fill-input');
      input.value = value;
      if (!locked) {
        input.addEventListener('input', submitButtonState);
        input.addEventListener('keydown', function (e) {
          if (e.key === 'Enter') {
            e.preventDefault();
            if (!input.value.trim()) { toast('先填写你的答案，再提交'); return; }
            submitCurrent();
          }
        });
      }
    }

    const isLast = state.index === state.sessionIds.length - 1;
    $('q-prev').disabled = state.index <= 0;
    $('q-next').textContent = isLast ? '完成本组 →' : '下一题 →';
    $('q-reveal').hidden = locked;
    $('q-submit').hidden = locked;
    $('q-retry').hidden = !locked;
    submitButtonState();
    renderFeedback(q, result, revealed);
  }

  function renderFeedback(q, result, revealed) {
    const box = $('q-feedback');
    if (!result && !revealed) {
      box.hidden = true;
      box.className = 'feedback';
      box.innerHTML = '';
      return;
    }
    box.hidden = false;
    box.className = 'feedback';
    const ref = referenceText(q);
    let title = '';
    let html = '';
    if (result) {
      if (result.correct) {
        box.classList.add('is-correct');
        title = q.ambiguous ? '回答正确 · 题干表述有争议，平台答案 B' : '回答正确';
      } else {
        box.classList.add('is-wrong');
        title = '与参考答案不同，看看解析';
      }
      let your = esc(result.response);
      if (q.type === '单选题') {
        const chosen = q.options.find(function (o) { return o.label === result.response; });
        your = esc(result.response + '．' + (chosen ? chosen.text : ''));
      }
      html += '<p class="feedback__line"><strong>你的答案：</strong>' + your + '</p>';
      if (!result.correct) {
        html += '<p class="feedback__line"><strong>参考答案：</strong><span class="feedback__answer">' + esc(ref) + '</span></p>';
      }
    } else {
      box.classList.add('is-revealed');
      title = '参考答案 · 仅查看，不计入答题成绩';
      html += '<p class="feedback__line"><strong>参考答案：</strong><span class="feedback__answer">' + esc(ref) + '</span></p>';
    }
    html += '<p class="feedback__line"><strong>解析：</strong>' + esc(q.explain) + '</p>';
    if (q.note) html += '<div class="feedback__note"><strong>提示：</strong>' + esc(q.note) + '</div>';
    box.innerHTML = '<p class="feedback__title">' + esc(title) + '</p>' + html;
  }

  function renderChips() {
    const wrap = $('question-chips');
    const currentId = state.showSummary ? null : state.sessionIds[state.index];
    wrap.innerHTML = state.sessionIds.map(function (id, i) {
      const q = BY_ID.get(id);
      const r = state.results[id];
      let cls = 'q-chip';
      let status = '未作答';
      if (r) {
        if (r.correct) { cls += ' is-correct'; status = '已答对'; }
        else { cls += ' is-wrong'; status = '已答错'; }
      } else if (state.revealedIds.has(id)) {
        cls += ' is-skipped'; status = '仅看答案';
      }
      if (id === currentId) cls += ' is-current';
      const label = q.type === '单选题' ? String(q.number) : '填' + q.number;
      return '<button class="' + cls + '" type="button" data-goto="' + i + '" aria-label="' + esc(TYPE_SHORT[q.type] + '第' + q.number + '题，' + status) + '"' + (id === currentId ? ' aria-current="true"' : '') + '>' + esc(label) + '</button>';
    }).join('');
    wrap.querySelectorAll('.q-chip').forEach(function (btn) {
      btn.addEventListener('click', function () { goToIndex(Number(btn.dataset.goto)); });
    });
    const s = sessionStats();
    $('nav-caption').textContent = s.answered + ' / ' + s.total + ' 已作答';
  }

  function goToIndex(i) {
    if (!state.sessionIds.length) return;
    state.index = Math.max(0, Math.min(state.sessionIds.length - 1, i));
    state.pendingChoice = null;
    state.showSummary = false;
    renderPractice();
    scrollToContentTop();
  }

  function startPractice() {
    const ids = selectedIdsInExamOrder();
    if (!ids.length) { toast('请先勾选至少一道题'); return; }
    state.sessionIds = ids;
    const firstUnanswered = ids.findIndex(function (id) { return !state.results[id]; });
    state.index = firstUnanswered >= 0 ? firstUnanswered : 0;
    state.pendingChoice = null;
    state.showSummary = false;
    switchView('practice');
    const back = $('back-to-library');
    if (back) back.focus({ preventScroll: true });
  }

  function submitCurrent() {
    const q = currentQuestion();
    if (!q) return;
    if (state.results[q.id] || state.revealedIds.has(q.id)) return;
    let response = '';
    if (q.type === '单选题') {
      if (!state.pendingChoice) { toast('先选择一个选项，再提交'); return; }
      response = state.pendingChoice;
    } else {
      const input = $('q-fill-input');
      response = input ? input.value.trim() : '';
      if (!response) { toast('先填写你的答案，再提交'); return; }
    }
    state.results[q.id] = { response: response, correct: isCorrect(q, response), at: Date.now() };
    state.revealedIds.delete(q.id);
    persist();
    updateCardStatus(q.id);
    syncLibraryState();
    renderPractice();
  }

  function retryCurrent() {
    const q = currentQuestion();
    if (!q) return;
    delete state.results[q.id];
    state.revealedIds.delete(q.id);
    state.pendingChoice = null;
    persist();
    updateCardStatus(q.id);
    syncLibraryState();
    renderPractice();
    toast('已清除本题作答记录，可以重新作答');
  }

  function revealCurrent() {
    const q = currentQuestion();
    if (!q || state.results[q.id]) return;
    state.revealedIds.add(q.id);
    state.pendingChoice = null;
    renderPractice();
  }

  function finishSession() {
    if (!state.sessionIds.length) return;
    state.showSummary = true;
    state.pendingChoice = null;
    renderPractice();
    scrollToContentTop();
  }

  function renderSummary() {
    const ids = state.sessionIds;
    const total = ids.length;
    const answered = ids.filter(function (id) { return !!state.results[id]; });
    const correct = answered.filter(function (id) { return state.results[id].correct; });
    const wrong = answered.filter(function (id) { return !state.results[id].correct; });
    const unattempted = ids.filter(function (id) { return !state.results[id]; });
    const rate = answered.length ? Math.round((correct.length / answered.length) * 100) : 0;

    $('summary-title').textContent = !answered.length
      ? '这一组，还没有开始作答'
      : (rate >= 85 ? '这一组，答得很稳。' : (rate >= 60 ? '这一组，再巩固一下。' : '这一组，值得再看一遍。'));
    $('score-rate').textContent = answered.length ? rate + '%' : '—';
    $('score-ring').style.setProperty('--pct', String(answered.length ? rate : 0));
    $('summary-total').textContent = String(total);
    $('summary-answered').textContent = String(answered.length);
    $('summary-correct').textContent = String(correct.length);
    $('summary-wrong').textContent = String(wrong.length + unattempted.length);

    const review = ids.map(function (id, i) {
      const r = state.results[id];
      return (!r || !r.correct) ? { id: id, index: i, result: r } : null;
    }).filter(Boolean);
    $('summary-detail').hidden = review.length === 0;
    const list = $('summary-list');
    list.innerHTML = review.map(function (item) {
      const q = BY_ID.get(item.id);
      let your = '未作答';
      if (item.result) {
        your = q.type === '单选题' ? '错选 ' + item.result.response : '你填：' + item.result.response;
      } else if (state.revealedIds.has(item.id)) {
        your = '仅看了答案';
      }
      return [
        '<button class="summary-item" type="button" data-goto-index="', item.index, '">',
          '<span class="type-tag', q.type === '填空题' ? ' type-tag--fill' : '', '">', esc(TYPE_SHORT[q.type]), ' ', q.number, '</span>',
          '<span class="summary-item__stem">', esc(q.stem), '</span>',
          '<span class="summary-item__your">', esc(your), '</span>',
        '</button>'
      ].join('');
    }).join('');
    list.querySelectorAll('.summary-item').forEach(function (btn) {
      btn.addEventListener('click', function () { goToIndex(Number(btn.dataset.gotoIndex)); });
    });

    $('summary-wrong-retry').hidden = wrong.length === 0;
  }

  function resetSessionResults(ids) {
    ids.forEach(function (id) {
      delete state.results[id];
      state.revealedIds.delete(id);
      updateCardStatus(id);
    });
    state.pendingChoice = null;
    persist();
    syncLibraryState();
  }

  function restartSession() {
    resetSessionResults(state.sessionIds);
    state.index = 0;
    state.showSummary = false;
    renderPractice();
    scrollToContentTop();
    toast('已清空本组答题记录，从头开始');
  }

  function retryWrongOnly() {
    const wrongIds = state.sessionIds.filter(function (id) {
      return state.results[id] && !state.results[id].correct;
    });
    if (!wrongIds.length) { toast('本组没有答错的题'); return; }
    resetSessionResults(wrongIds);
    state.sessionIds = wrongIds;
    state.index = 0;
    state.showSummary = false;
    renderPractice();
    scrollToContentTop();
    toast('已进入错题重练：共 ' + wrongIds.length + ' 题');
  }

  /* ------------------------------------------------------------------
     Answers view
     ------------------------------------------------------------------ */

  let answersRendered = false;

  function renderAnswers() {
    if (answersRendered) return;
    const html = QUESTIONS.map(function (q) {
      const single = q.type === '单选题';
      const answerLabel = q.answer;
      let opts = '';
      if (single) {
        opts = '<ul class="answer-options">' + q.options.map(function (o) {
          return '<li' + (q.accepted.includes(o.label) ? ' class="is-answer"' : '') + '>' + esc(o.label) + '. ' + esc(o.text) + '</li>';
        }).join('') + '</ul>';
      }
      const ref = referenceText(q);
      return [
        '<details class="answer-item" data-id="', q.id, '">',
          '<summary>',
            '<span class="type-tag', single ? '' : ' type-tag--fill', '">', esc(TYPE_SHORT[q.type]), ' ', q.number, '</span>',
            '<span class="answer-item__stem">', esc(q.stem), '</span>',
            '<span class="answer-item__answer">', esc(answerLabel), '</span>',
            '<svg class="answer-item__chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>',
          '</summary>',
          '<div class="answer-item__body">',
            '<div class="answer-item__divider"></div>',
            '<p class="answer-item__fullstem">', esc(q.stem), '</p>',
            opts,
            '<p class="answer-item__key"><span>参考答案</span><strong>', esc(ref), '</strong>', q.ambiguous ? '<span>（首选；题目存在歧义）</span>' : '', '</p>',
            '<p class="answer-item__explain"><strong>解析：</strong>', esc(q.explain), '</p>',
            q.note ? '<p class="answer-item__note"><strong>提示：</strong>' + esc(q.note) + '</p>' : '',
          '</div>',
        '</details>'
      ].join('');
    }).join('');
    $('answers-list').innerHTML = html;
    answersRendered = true;
    const all = Array.from($('answers-list').querySelectorAll('details'));
    all.forEach(function (d) {
      d.addEventListener('toggle', function () { syncAnswersToggleLabel(); });
    });
    syncAnswersToggleLabel();
  }

  function syncAnswersToggleLabel() {
    const all = Array.from($('answers-list').querySelectorAll('details'));
    if (!all.length) return;
    const everyOpen = all.every(function (d) { return d.open; });
    $('toggle-all-answers').textContent = everyOpen ? '全部收起' : '全部展开';
  }

  function toggleAllAnswers() {
    const all = Array.from($('answers-list').querySelectorAll('details'));
    if (!all.length) return;
    const shouldOpen = !all.every(function (d) { return d.open; });
    all.forEach(function (d) { d.open = shouldOpen; });
    syncAnswersToggleLabel();
  }

  /* ------------------------------------------------------------------
     Views and event wiring
     ------------------------------------------------------------------ */

  const tabs = Array.from(document.querySelectorAll('.tab'));

  function switchView(view, options) {
    if (!['library', 'practice', 'answers'].includes(view)) view = 'library';
    state.view = view;
    $('toast').classList.remove('is-show');
    document.querySelectorAll('.view').forEach(function (section) {
      section.hidden = section.id !== 'view-' + view;
    });
    tabs.forEach(function (tab) {
      const active = tab.dataset.view === view;
      tab.setAttribute('aria-selected', active ? 'true' : 'false');
      tab.tabIndex = active ? 0 : -1;
    });
    if (view === 'library') {
      applyFilters();
      syncLibraryState();
    } else if (view === 'practice') {
      renderPractice();
    } else if (view === 'answers') {
      renderAnswers();
    }
    if (!options || options.scroll !== false) scrollToContentTop();
  }

  function bindEvents() {
    grid.addEventListener('change', function (e) {
      const input = e.target.closest('.q-pick__check');
      if (!input) return;
      setSelected(input.dataset.id, input.checked);
      syncLibraryState();
      persist();
    });

    $('search-input').addEventListener('input', function (e) {
      state.search = e.target.value;
      applyFilters();
    });
    $('clear-search').addEventListener('click', function () {
      $('search-input').value = '';
      state.search = '';
      applyFilters();
      $('search-input').focus();
    });
    document.querySelectorAll('.segmented button').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.filter = btn.dataset.filter;
        document.querySelectorAll('.segmented button').forEach(function (b) {
          b.setAttribute('aria-pressed', b === btn ? 'true' : 'false');
        });
        applyFilters();
      });
    });
    $('select-visible').addEventListener('click', function () {
      let added = 0;
      Array.from(grid.children).forEach(function (card) {
        if (card.hidden) return;
        const id = card.dataset.id;
        if (!state.selected.has(id)) added++;
        setSelected(id, true);
      });
      syncLibraryState();
      persist();
      toast(added ? '已加入 ' + added + ' 题到练习清单' : '当前显示的题目都已经在清单里了');
    });
    $('clear-selected').addEventListener('click', function () {
      if (state.selected.size === 0) { toast('练习清单已经是空的'); return; }
      const ids = Array.from(state.selected);
      ids.forEach(function (id) { setSelected(id, false); });
      syncLibraryState();
      persist();
      toast('已清空练习清单，答题记录仍然保留');
    });
    $('pick-random-10').addEventListener('click', function () { randomPick(10); });
    $('pick-random-20').addEventListener('click', function () { randomPick(20); });
    $('start-practice').addEventListener('click', startPractice);

    tabs.forEach(function (tab) {
      tab.addEventListener('click', function () { switchView(tab.dataset.view); });
      tab.addEventListener('keydown', function (e) {
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
        e.preventDefault();
        let nextIndex = tabs.indexOf(tab);
        if (e.key === 'ArrowRight') nextIndex = (nextIndex + 1) % tabs.length;
        if (e.key === 'ArrowLeft') nextIndex = (nextIndex - 1 + tabs.length) % tabs.length;
        if (e.key === 'Home') nextIndex = 0;
        if (e.key === 'End') nextIndex = tabs.length - 1;
        tabs[nextIndex].focus();
        switchView(tabs[nextIndex].dataset.view);
      });
    });

    $('back-to-library').addEventListener('click', function () { switchView('library'); });
    $('empty-go-library').addEventListener('click', function () { switchView('library'); });
    $('finish-set').addEventListener('click', finishSession);

    $('q-prev').addEventListener('click', function () { goToIndex(state.index - 1); });
    $('q-next').addEventListener('click', function () {
      if (state.index >= state.sessionIds.length - 1) finishSession();
      else goToIndex(state.index + 1);
    });
    $('q-submit').addEventListener('click', submitCurrent);
    $('q-retry').addEventListener('click', retryCurrent);
    $('q-reveal').addEventListener('click', revealCurrent);

    $('summary-library').addEventListener('click', function () { switchView('library'); });
    $('summary-restart').addEventListener('click', restartSession);
    $('summary-wrong-retry').addEventListener('click', retryWrongOnly);
    $('summary-answers').addEventListener('click', function () { switchView('answers'); });

    $('toggle-all-answers').addEventListener('click', toggleAllAnswers);
    $('print-answers').addEventListener('click', function () {
      const all = $('answers-list').querySelectorAll('details');
      all.forEach(function (d) { d.open = true; });
      syncAnswersToggleLabel();
      window.setTimeout(function () { window.print(); }, 60);
    });

    // Alt+Arrow jumps questions without hijacking typing in the fill input.
    document.addEventListener('keydown', function (e) {
      if (state.view !== 'practice' || state.showSummary || e.altKey === false) return;
      const active = document.activeElement;
      if (active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA')) return;
      if (e.key === 'ArrowLeft') { e.preventDefault(); goToIndex(state.index - 1); }
      if (e.key === 'ArrowRight') { e.preventDefault(); goToIndex(state.index + 1); }
      if (e.key === 'Enter' && active && active.id !== 'q-submit') { e.preventDefault(); finishSession(); }
    });
  }

  renderQuestionGrid();
  bindEvents();
  syncLibraryState();
  applyFilters();
  switchView('library', { scroll: false });
})();
