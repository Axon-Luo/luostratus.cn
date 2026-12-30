(function () {
  'use strict';

  const DATA = window.STUDY_COURSE || window.NEWS_HISTORY_COURSE;
  const UI = window.COURSE_UI || {};
  const CARDS = DATA.cards;
  const CORE = CARDS.filter(function (c) { return c.level === 'core'; });
  const MORE = CARDS.filter(function (c) { return c.level === 'more'; });
  const CARD_BY_ID = new Map(CARDS.map(function (c) { return [c.id, c]; }));
  const ERA_BY_ID = new Map(DATA.eras.map(function (e) { return [e.id, e]; }));
  const STORAGE_KEY = UI.storageKey || 'study-course-zero-2026-v1';

  const EXERCISE = window.TEACHER_EXERCISE || null;
  const EXERCISE_QUESTIONS = EXERCISE && Array.isArray(EXERCISE.questions) ? EXERCISE.questions : [];
  const EXERCISE_BY_ID = new Map(EXERCISE_QUESTIONS.map(function (q) { return [q.id, q]; }));

  const main = document.getElementById('main');
  const toast = document.getElementById('toast');
  let toastTimer = null;

  function freshState() {
    return { seen: [], impression: {}, quizBestPct: 0, quizRounds: 0 };
  }

  let state = freshState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const saved = JSON.parse(raw);
      const validSeen = Array.isArray(saved.seen) ? saved.seen.filter(function (id) { return CARD_BY_ID.has(id); }) : [];
      state.seen = Array.from(new Set(validSeen));
      state.seen.forEach(function (id) {
        const value = saved.impression && saved.impression[id];
        if (value === 'known' || value === 'review') state.impression[id] = value;
      });
      state.quizBestPct = Math.max(0, Math.min(100, Number(saved.quizBestPct) || 0));
      state.quizRounds = Math.max(0, Number(saved.quizRounds) || 0);
    }
  } catch (err) {
    state = freshState();
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(Object.assign({ version: 1 }, state)));
    } catch (err) {
      /* 离线文件在少数浏览器禁用了 localStorage：仍可正常学习，只是不记住进度。 */
    }
  }

  const ui = {
    atlas: { query: '', kind: 'all', coreOnly: false, era: 'all' },
    picking: false,
    picked: []
  };
  try {
    const rawPicked = localStorage.getItem(STORAGE_KEY + ':picked');
    const savedPicked = rawPicked ? JSON.parse(rawPicked) : [];
    ui.picked = Array.isArray(savedPicked) ? Array.from(new Set(savedPicked.filter(function (id) { return CARD_BY_ID.has(id); }))) : [];
  } catch (err) {
    ui.picked = [];
  }

  const QUIZ = {
    stage: 'welcome',
    mode: null,
    era: null,
    items: [],
    index: 0,
    selected: null,
    answers: [],
    wrongIds: [],
    lastScore: 0,
    lastTotal: 0,
    startedAt: 0,
    elapsedMs: 0
  };

  const TEACHER = {
    stage: 'welcome',
    scope: 'all',
    baseScope: 'all',
    items: [],
    index: 0,
    answered: null,
    response: '',
    answers: [],
    wrongIds: [],
    lastScore: 0,
    lastTotal: 0,
    lastPoints: 0,
    lastTotalPoints: 0,
    startedAt: 0,
    elapsedMs: 0
  };

  const KIND_LABEL = Object.assign({ person: '人物', group: '群像', event: '事件 · 报刊' }, DATA.meta.kindLabels || {}, UI.kindLabels || {});
  const DECK_LABEL = { core: '先认核心', all: '全部卡片', review: '再看一眼' };

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  function uiFill(text, vars) {
    return String(text == null ? '' : text).replace(/\{(\w+)\}/g, function (m, k) {
      return vars && vars[k] != null ? vars[k] : m;
    });
  }

  function pad2(n) {
    return String(n).padStart(2, '0');
  }

  function kindLabel(card) {
    return KIND_LABEL[card.kind] || '知识点';
  }

  function seenCount(cards) {
    return cards.filter(function (c) { return state.seen.indexOf(c.id) !== -1; }).length;
  }

  function reviewCards() {
    return CARDS.filter(function (c) {
      return state.seen.indexOf(c.id) !== -1 && state.impression[c.id] === 'review';
    });
  }

  function statusInfo(id) {
    if (state.seen.indexOf(id) === -1) return { cls: '', text: '未读' };
    if (state.impression[id] === 'known') return { cls: 'status--known', text: '有印象' };
    return { cls: 'status--review', text: '再看一眼' };
  }

  function showToast(message) {
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toast.classList.remove('is-visible'); }, 2400);
  }

  function updateHeader() {
    const num = seenCount(CORE);
    const total = CORE.length;
    const elNum = document.getElementById('progress-num');
    const elTotal = document.getElementById('progress-total');
    const bar = document.getElementById('progress-bar');
    const top = document.getElementById('top-progress');
    if (elNum) elNum.textContent = String(num);
    if (elTotal) elTotal.textContent = String(total);
    if (bar) bar.style.width = Math.round((num / total) * 100) + '%';
    if (top) top.setAttribute('aria-label', '核心学习进度：已认 ' + num + ' / ' + total + ' 张，点击继续学习');
  }

  function updateNav(view) {
    const active = view === 'finish' ? 'learn' : view;
    document.querySelectorAll('.top-nav [data-nav], .bottom-nav [data-nav]').forEach(function (btn) {
      const isActive = btn.getAttribute('data-nav') === active;
      btn.classList.toggle('is-active', isActive);
      if (isActive) btn.setAttribute('aria-current', 'page'); else btn.removeAttribute('aria-current');
    });
  }

  function go(hash) {
    const clean = String(hash).replace(/^#/, '');
    const target = '#' + clean;
    if (location.hash === target) renderRoute();
    else location.hash = target;
  }

  function navigate(name) {
    if (name === 'atlas') {
      resetAtlasFilters();
      go('atlas');
      return;
    }
    if (name === 'learn') { go('learn/core'); return; }
    if (name === 'quiz') {
      if (QUIZ.stage === 'result') resetQuizHome(false);
      go('quiz');
      return;
    }
    if (name === 'home' || name === 'timeline') { go(name); return; }
    go('home');
  }

  function parseRoute() {
    const raw = location.hash.replace(/^#\/?/, '');
    const parts = raw.split('/').filter(Boolean).map(function (part) {
      try { return decodeURIComponent(part); } catch (err) { return part; }
    });
    if (!parts.length) return { view: 'home', a: '', b: '' };
    const allowed = ['home', 'learn', 'atlas', 'timeline', 'quiz', 'finish'];
    if (allowed.indexOf(parts[0]) === -1) return { view: 'home', a: '', b: '' };
    return { view: parts[0], a: parts[1] || '', b: parts[2] || '' };
  }

  function savePicked() {
    try { localStorage.setItem(STORAGE_KEY + ':picked', JSON.stringify(ui.picked)); } catch (err) { /* 离线文件仍可阅读，只是不记住所选卡片。 */ }
  }

  function getDeck(name) {
    if (name === 'core') return CORE;
    if (name === 'all') return CARDS;
    if (name === 'review') return reviewCards();
    if (name === 'custom') return CARDS.filter(function (c) { return ui.picked.indexOf(c.id) !== -1; });
    return CORE;
  }

  function openCard(id, deck, fromAtlas) {
    const card = CARD_BY_ID.get(id);
    if (!card) return;
    let targetDeck = deck || 'all';
    if (targetDeck === 'core' && card.level !== 'core') targetDeck = 'all';
    if (targetDeck === 'review' && !getDeck('review').some(function (c) { return c.id === id; })) targetDeck = 'all';
    if (targetDeck === 'custom' && !getDeck('custom').some(function (c) { return c.id === id; })) {
      ui.picked.push(id);
      savePicked();
    }
    if (['core', 'all', 'review', 'custom'].indexOf(targetDeck) === -1) targetDeck = 'all';
    if (fromAtlas) ui.returnTo = 'atlas';
    else if (ui.returnTo !== 'atlas') ui.returnTo = '';
    go('learn/' + targetDeck + '/' + id);
  }

  function footerHtml() {
    return '' +
      '<footer class="site-footer">' +
        '<div class="footer-mark" aria-hidden="true">' + esc(UI.footerMark || '学习') + '</div>' +
        '<div class="footer-copy">' +
          '<p>' + esc(DATA.meta.sourceNote) + '</p>' +
          '<p>' + esc(DATA.meta.scopeNote) + ' 进度只保存在当前浏览器，不上传。</p>' +
        '</div>' +
        '<div class="footer-reset"><button class="text-btn" type="button" data-action="reset">清空学习进度</button></div>' +
      '</footer>';
  }

  /* ---------------- Home ---------------- */
  function renderHome() {
    const nextCore = CORE.find(function (c) { return state.seen.indexOf(c.id) === -1; });
    const reviewed = reviewCards();
    const seenCore = seenCount(CORE);
    const doneCore = CORE.filter(function (c) {
      return state.seen.indexOf(c.id) !== -1 && state.impression[c.id] === 'known';
    }).length;

    let primary;
    if (nextCore) {
      primary = '<button class="btn btn-primary" type="button" data-open-card="' + nextCore.id + '" data-deck="core">' +
        (seenCore ? '接着学下一张' : '从第一张开始') + '<span class="arrow" aria-hidden="true">→</span></button>';
    } else if (reviewed.length) {
      primary = '<button class="btn btn-primary" type="button" data-open-deck="review">再看一眼 · ' + reviewed.length + ' 张<span class="arrow" aria-hidden="true">→</span></button>';
    } else {
      primary = '<button class="btn btn-primary" type="button" data-nav="quiz">核心路线已完成 · 去小测<span class="arrow" aria-hidden="true">→</span></button>';
    }
    const secondary = '<button class="btn btn-secondary" type="button" data-nav="atlas">先随便翻翻图鉴<span class="arrow" aria-hidden="true">→</span></button>';

    const methods = (UI.methods || [
      { title: '先看三个看点', text: '一张卡大约一分钟。先读粗体概览，再看三个短段落，弄清“这是谁、做了什么、为什么重要”。' },
      { title: '只记一句抓手', text: '每张卡底下都有两到四句“记忆抓手”。挑最顺口的一句，把人物、报刊或事件对上号。' },
      { title: '用线索认一认', text: DATA.quiz.length + ' 道四选一，不考年代填空。答错会提示回哪张卡补；先混个脸熟，比一次记全更重要。' }
    ]).map(function (m, i) {
      return { no: pad2(i + 1), title: m.title, text: uiFill(m.text, { quiz: DATA.quiz.length, cards: CARDS.length }) };
    });
    const hero = UI.hero || {};
    const titleLines = hero.titleLines || ['先认识人，', '再读懂事。'];
    const heroCard = hero.card || {};
    const heroStats = hero.stats || ['个时代', '张知识卡', '张先认核心'];

    const eraHtml = DATA.eras.map(function (era) {
      const cards = CARDS.filter(function (c) { return c.era === era.id; });
      const core = cards.filter(function (c) { return c.level === 'core'; });
      const read = seenCount(core);
      const pct = core.length ? Math.round((read / core.length) * 100) : 0;
      return '' +
        '<button class="era-item" type="button" data-era-open="' + era.id + '" style="--accent:' + era.accent + ';--tint:' + era.tint + '" aria-label="' + esc(era.name + '，' + core.length + ' 张核心卡，已认 ' + read + ' 张，查看图鉴') + '">' +
          '<span class="era-item__top"><span>NO. ' + era.no + '</span><span>' + esc(era.range) + '</span></span>' +
          '<h3>' + esc(era.name) + '</h3>' +
          '<span class="era-item__range">' + core.length + ' 张先认 · ' + cards.length + ' 张卡片</span>' +
          '<span class="era-item__q">' + esc(era.question) + '</span>' +
          '<span class="era-item__foot"><span>' + (read ? '已认 ' + read + ' / ' + core.length : '还没开始') + '</span><span class="mini-bar" aria-hidden="true"><i style="width:' + pct + '%"></i></span></span>' +
        '</button>';
    }).join('');

    let picks;
    if (nextCore) {
      const start = CORE.indexOf(nextCore);
      const seenIds = new Set();
      picks = [];
      for (let step = 0; step < CORE.length && picks.length < 3; step += 1) {
        const c = CORE[(start + step) % CORE.length];
        if (state.seen.indexOf(c.id) === -1 && !seenIds.has(c.id)) { picks.push(c); seenIds.add(c.id); }
      }
      for (let step = 0; step < CORE.length && picks.length < 3; step += 1) {
        const c = CORE[(start + step) % CORE.length];
        if (!seenIds.has(c.id)) { picks.push(c); seenIds.add(c.id); }
      }
    } else {
      picks = reviewed.length ? reviewed.slice(0, 3) : CORE.slice(-3).reverse();
    }
    const picksHtml = picks.map(function (card) {
      const era = ERA_BY_ID.get(card.era);
      return '' +
        '<button class="pick" type="button" data-open-card="' + card.id + '" data-deck="core" style="--accent:' + era.accent + ';--tint:' + era.tint + '">' +
          '<span class="pick-meta"><span>' + esc(era.name) + '</span><span class="dot"></span><span>' + esc(kindLabel(card)) + '</span>' + (card.top ? '<span class="mini-star mini-topstar">★ 重中之重</span>' : (card.important ? '<span class="mini-star">★ 老师重点</span>' : '')) + '<span class="dot"></span><span>' + esc(card.period) + '</span></span>' +
          '<h3>' + esc(card.title) + '</h3>' +
          '<p>' + esc(card.short) + '</p>' +
          '<span class="pick-cta"><span>' + (nextCore ? '下一张先认这张' : '再看一眼') + '</span><span aria-hidden="true">打开卡片 →</span></span>' +
        '</button>';
    }).join('');

    return '' +
      '<div class="home view-enter">' +
        '<section class="hero">' +
          '<div class="hero-copy">' +
            '<div class="issue-line"><span class="issue-stamp">' + esc(hero.issueStamp || '期末特刊') + '</span><span>' + esc(hero.series || '零基础读本') + '</span><span class="issue-dot"></span><span>' + esc(hero.edition || '全面版') + '</span></div>' +
            '<h1><span>' + esc(titleLines[0] || '') + '</span><span class="accent-line">' + esc(titleLines[1] || '') + '</span></h1>' +
            '<p class="hero-lead">' + uiFill(hero.lead || '从零开始，先建立整体印象。', { core: CORE.length, cards: CARDS.length, quiz: DATA.quiz.length }) + '</p>' +
            '<div class="hero-cta">' + primary + secondary + '</div>' +
            '<div class="hero-meta">' +
              '<div><strong>' + DATA.eras.length + '</strong><span>' + esc(heroStats[0]) + '</span></div>' +
              '<div><strong>' + CARDS.length + '</strong><span>' + esc(heroStats[1]) + '</span></div>' +
              '<div><strong>' + CORE.length + '</strong><span>' + esc(heroStats[2]) + '</span></div>' +
            '</div>' +
          '</div>' +
          '<div class="hero-art" aria-hidden="true">' +
            '<div class="sheet sheet-a"></div>' +
            '<div class="sheet sheet-b"></div>' +
            '<article class="feature-card">' +
              '<div class="feature-top"><span>' + esc(heroCard.topLeft || '学习卡') + '</span><span>' + esc(uiFill(heroCard.topRight || 'CORE 01 / {core}', { core: CORE.length })) + '</span></div>' +
              '<div class="feature-era">' + esc(heroCard.era || '先认核心') + '</div>' +
              '<div class="feature-name">' + esc(heroCard.name || '学习') + '</div>' +
              '<div class="feature-title">' + esc(heroCard.title || '从第一张开始') + '</div>' +
              '<blockquote>' + esc(heroCard.quote || '先弄明白，再往下学。') + '</blockquote>' +
              '<div class="feature-foot"><span>' + esc(heroCard.footLeft || '记忆抓手') + '</span><span class="feature-stamp">' + esc(heroCard.stamp || '学习') + '</span></div>' +
            '</article>' +
            '<div class="float-tag tag-a">' + (hero.tagA || '先弄明白，<br>再往下学。') + '</div>' +
            '<div class="float-tag tag-b">' + esc(hero.tagB || '从零开始 · 先混个脸熟') + '</div>' +
            '<div class="mini-seal">' + (hero.miniSeal || '认真<br>学习') + '</div>' +
          '</div>' +
        '</section>' +

        '<section class="home-section" aria-labelledby="method-title">' +
          '<div class="section-head"><div><p class="eyebrow">How to start · 这样学</p><h2 id="method-title">从零开始，只要三步。</h2></div><p class="section-note">' + esc(UI.methodNote || '先建立整体印象，再逐步把知识串起来。') + '</p></div>' +
          '<div class="method-grid">' + methods.map(function (m) { return '<article class="method"><span class="method-no">' + m.no + '</span><h3>' + m.title + '</h3><p>' + m.text + '</p></article>'; }).join('') + '</div>' +
        '</section>' +

        '<section class="home-section home-section--route" aria-labelledby="route-title">' +
          '<div class="section-head"><div><p class="eyebrow">' + esc((UI.route || {}).eyebrow || 'Course map · 课程地图') + '</p><h2 id="route-title">' + esc((UI.route || {}).title || '一张地图，先有个大概。') + '</h2></div><p class="section-note">' + esc((UI.route || {}).note || '点任一板块，只看这一段的卡片。每完成一张核心卡，上面的进度就会往前走。') + '</p></div>' +
          '<div class="era-path">' + eraHtml + '</div>' +
        '</section>' +

        '<section class="home-section" aria-labelledby="picks-title">' +
          '<div class="section-head"><div><p class="eyebrow">' + (nextCore ? 'Keep going · 接着读' : 'One more look · 再看一眼') + '</p><h2 id="picks-title">' + (nextCore ? '下一批，先认这三张。' : '把还没熟的再看看。') + '</h2></div><p class="section-note">' + (nextCore ? '按核心路线顺序排好了。点开任意一张，直接开始。' : '不急着刷新题，回到卡片把印象接上。') + '</p></div>' +
          '<div class="picks">' + picksHtml + '</div>' +
        '</section>' +

        '<section class="home-quote"><div class="home-quote__inner"><span class="home-quote__mark" aria-hidden="true">“</span><p>' + esc(UI.quote || '先建立整体印象，再逐步把知识串起来。') + '</p></div></section>' +
        (CARDS.some(function (c) { return c.important; }) ? '<p class="key-tip key-tip--teacher">★ 标有“老师重点”的卡片来自 2026-12-24 最后一课总划重点；可在全图鉴筛选“只看老师重点”。</p>' : '') +
        (CARDS.some(function (c) { return c.top; }) ? '<p class="key-tip key-tip--top">★ 标有“重中之重”的卡片来自 2026-12-24 课堂投影；可在全图鉴筛选“只看重中之重”。</p>' : '') +
        (seenCore || doneCore ? '<p class="key-tip" style="margin-top:18px">已经认了 ' + seenCore + ' / ' + CORE.length + ' 张核心卡' + (reviewed.length ? '，还有 ' + reviewed.length + ' 张想再看一眼。' : '。按自己的节奏继续就好。') + '</p>' : '') +
      '</div>';
  }

  /* ---------------- Atlas ---------------- */
  function atlasBase() {
    return { query: '', kind: 'all', coreOnly: false, topOnly: false, importantOnly: false, era: 'all' };
  }

  function resetAtlasFilters() {
    ui.atlas = atlasBase();
  }

  function atlasMatches(card) {
    const filter = ui.atlas;
    if (filter.era !== 'all' && card.era !== filter.era) return false;
    if (filter.kind !== 'all' && card.kind !== filter.kind) return false;
    if (filter.coreOnly && card.level !== 'core') return false;
    if (filter.topOnly && !card.top) return false;
    if (filter.importantOnly && !card.important) return false;
    const query = filter.query.trim().toLowerCase();
    if (!query) return true;
    const era = ERA_BY_ID.get(card.era);
    const haystack = [card.title, card.short, card.lead, card.period, kindLabel(card), era.name].concat(
      card.points.map(function (p) { return p.label + ' ' + p.text; }),
      card.memory,
      card.teacherNote || []
    ).join(' ').toLowerCase();
    return haystack.indexOf(query) !== -1;
  }

  function renderAtlasCard(card) {
    const era = ERA_BY_ID.get(card.era);
    const status = statusInfo(card.id);
    const number = pad2(CARDS.indexOf(card) + 1);
    const picking = ui.picking;
    const picked = ui.picked.indexOf(card.id) !== -1;
    const tags = '<span class="kind-tag">' + esc(kindLabel(card)) + '</span><span class="level-tag ' + (card.level === 'core' ? 'level-tag--core' : 'level-tag--more') + '">' + (card.level === 'core' ? '先认' : '拓展') + '</span>' + (card.important ? '<span class="important-tag">★ 重点</span>' : '');
    return '' +
      '<button class="atlas-card' + (picking ? ' is-picking' : '') + (picked ? ' is-picked' : '') + '" type="button" data-open-card="' + card.id + '" style="--accent:' + era.accent + ';--tint:' + era.tint + '"' + (picking ? ' aria-pressed="' + picked + '"' : '') + ' aria-label="' + (picking ? '选择卡片：' + esc(card.title) : '打开卡片：' + esc(card.title)) + '">' +
        '<span class="atlas-card__top"><span class="atlas-card__tags">' + tags + '</span><span class="atlas-card__num">' + number + ' / ' + CARDS.length + '</span>' + ((picking || picked) ? '<span class="atlas-pick-mark" aria-hidden="true">' + (picked ? '✓' : '') + '</span>' : '') + '</span>' +
        '<span class="atlas-card__era">' + era.no + ' · ' + esc(era.name) + '<span class="dot"></span>' + esc(card.period) + '</span>' +
        '<h3>' + esc(card.title) + '</h3>' +
        '<p class="atlas-card__hook">' + esc(card.short) + '</p>' +
        '<span class="atlas-card__foot"><span class="status ' + status.cls + '">' + status.text + '</span><span class="open-hint">' + (picking ? (picked ? '已选 ✓' : '选择') : '打开卡片 →') + '</span></span>' +
        '<span class="watermark" aria-hidden="true">' + era.no + '</span>' +
      '</button>';
  }

  function renderAtlas() {
    const kindKeys = Object.keys(KIND_LABEL);
    const kindCounts = { all: CARDS.length };
    kindKeys.forEach(function (k) { kindCounts[k] = 0; });
    CARDS.forEach(function (c) { kindCounts[c.kind] = (kindCounts[c.kind] || 0) + 1; });
    const atlasCopy = UI.atlas || {};
    const eraAllLabel = atlasCopy.eraAll || '全部板块';
    const eraChips = '<button class="chip is-active" type="button" data-atlas-era="all" aria-pressed="true">' + esc(eraAllLabel) + '</button>' + DATA.eras.map(function (e) {
      return '<button class="chip" type="button" data-atlas-era="' + e.id + '" aria-pressed="false">' + e.no + ' · ' + esc(e.name) + '</button>';
    }).join('');
    const kindChips = [
      ['all', '全部', kindCounts.all]
    ].concat(kindKeys.map(function (k) { return [k, KIND_LABEL[k], kindCounts[k]]; })).map(function (arr) {
      return '<button class="chip' + (arr[0] === 'all' ? ' is-active' : '') + '" type="button" data-atlas-kind="' + arr[0] + '" aria-pressed="' + (arr[0] === 'all') + '">' + arr[1] + ' <small>' + arr[2] + '</small></button>';
    }).join('');

    return '' +
      '<section class="view-shell view-enter atlas-view">' +
        '<header class="view-head">' +
          '<p class="eyebrow">' + esc(atlasCopy.eyebrow || 'Atlas · 全图鉴') + '</p>' +
          '<h1>' + esc(atlasCopy.title || (CARDS.length + ' 张卡，随时回来查。')) + '</h1>' +
          '<p>' + uiFill(atlasCopy.lead || '先认核心 {core} 张，学有余力再翻 {more} 张拓展卡。可以按板块、类型筛选，也可以直接搜关键词。', { core: CORE.length, more: MORE.length, cards: CARDS.length, quiz: DATA.quiz.length }) + '</p>' +
        '</header>' +
        '<div class="atlas-toolbox" role="search">' +
          '<div class="search-row">' +
            '<svg class="search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="10.7" cy="10.7" r="6.6"/><path d="m15.6 15.6 4.4 4.4"/></svg>' +
            '<input class="search-input" id="atlas-search" type="search" autocomplete="off" placeholder="' + esc(atlasCopy.placeholder || '搜关键词') + '" aria-label="' + esc(atlasCopy.searchAria || '搜索知识卡') + '" value="' + esc(ui.atlas.query) + '">' +
            '<button class="search-clear" id="atlas-clear" type="button" data-action="atlas-clear"' + (ui.atlas.query ? '' : ' hidden') + '>清空</button>' +
          '</div>' +
          '<div class="filter-row">' +
            '<span class="filter-label">类型</span>' + kindChips +
            '<span class="filter-divider" aria-hidden="true"></span>' +
            '<button class="chip" type="button" data-atlas-core aria-pressed="false">只看先认 · ' + CORE.length + '</button>' +
            '<button class="chip" type="button" data-atlas-top aria-pressed="false">只看重中之重 · ' + CARDS.filter(function (c) { return c.top; }).length + '</button>' +
            '<button class="chip" type="button" data-atlas-important aria-pressed="false">只看老师重点 · ' + CARDS.filter(function (c) { return c.important; }).length + '</button>' +
            '<span class="filter-spacer"></span>' +
            '<button class="text-btn" type="button" data-action="atlas-reset" id="atlas-reset" hidden>重置筛选</button>' +
          '</div>' +
          '<div class="filter-row">' +
            '<span class="filter-label">' + esc(atlasCopy.eraLabel || '板块') + '</span>' + eraChips +
          '</div>' +
        '</div>' +
        '<div class="atlas-count-row"><p class="atlas-count" id="atlas-count" aria-live="polite"></p><div class="atlas-count-side"><span class="atlas-hint">卡片左下角小圆点：灰 = 未读 · 绿 = 有印象 · 红 = 再看一眼</span><button class="atlas-pick-toggle" id="atlas-pick-toggle" type="button" data-action="atlas-pick-mode" aria-pressed="false">选择卡片</button></div></div>' +
        '<div class="atlas-pickbar" id="atlas-pickbar" hidden>' +
          '<div class="atlas-pickbar__info"><strong id="atlas-pick-count">已选 0 张</strong><span id="atlas-pick-hint">点卡片挑选，可跨板块、跨筛选多选。</span></div>' +
          '<div class="atlas-pickbar__actions"><button class="btn btn-secondary btn-sm atlas-pick-all" id="atlas-pick-all" type="button" data-action="atlas-pick-all" hidden>全选</button><button class="btn btn-primary btn-sm" id="atlas-pick-read" type="button" data-action="atlas-pick-read" disabled>集中阅读<span class="arrow" aria-hidden="true">→</span></button><button class="text-btn" id="atlas-pick-clear" type="button" data-action="atlas-pick-clear" hidden>清空</button></div>' +
        '</div>' +
        '<div class="atlas-grid" id="atlas-grid"></div>' +
      '</section>';
  }

  function updateAtlasPickUI() {
    const bar = document.getElementById('atlas-pickbar');
    const count = document.getElementById('atlas-pick-count');
    const hint = document.getElementById('atlas-pick-hint');
    const readBtn = document.getElementById('atlas-pick-read');
    const clearBtn = document.getElementById('atlas-pick-clear');
    const toggle = document.getElementById('atlas-pick-toggle');
    const n = ui.picked.length;
    if (bar) bar.hidden = !(ui.picking || n > 0);
    if (count) count.textContent = '已选 ' + n + ' 张';
    if (hint) hint.textContent = ui.picking
      ? (n ? '点卡片继续加选或取消，已选卡片会跨筛选保留。' : '点卡片挑选，或直接「全选」当前筛选结果。')
      : '已选卡片已保留，可继续加选或直接开始集中阅读。';
    if (readBtn) readBtn.disabled = n === 0;
    if (clearBtn) clearBtn.hidden = n === 0;
    if (toggle) {
      toggle.setAttribute('aria-pressed', String(ui.picking));
      toggle.textContent = ui.picking ? '完成选择' : (n ? '继续选择' : '选择卡片');
    }
    const pickAll = document.getElementById('atlas-pick-all');
    if (pickAll) {
      const visible = CARDS.filter(atlasMatches);
      const allVisiblePicked = visible.length > 0 && visible.every(function (c) { return ui.picked.indexOf(c.id) !== -1; });
      pickAll.hidden = visible.length === 0;
      pickAll.textContent = allVisiblePicked ? '取消全选' : '全选';
      pickAll.title = allVisiblePicked ? ('取消当前筛选的 ' + visible.length + ' 张卡片') : ('全选当前筛选的 ' + visible.length + ' 张卡片');
      pickAll.setAttribute('aria-label', pickAll.title);
    }
  }

  function refreshAtlas() {
    const grid = document.getElementById('atlas-grid');
    if (!grid) return;
    const filter = ui.atlas;
    const results = CARDS.filter(atlasMatches);
    const countEl = document.getElementById('atlas-count');
    if (countEl) countEl.innerHTML = '找到 <b>' + results.length + '</b> 张卡片' + (filter.query.trim() ? '，关键词「' + esc(filter.query.trim()) + '」' : '');
    grid.innerHTML = results.length ? results.map(renderAtlasCard).join('') :
      '<div class="empty-state"><h3>没有找到对应的卡片</h3><p>换一个更短的词试试，或者把筛选条件放宽。</p><button class="btn btn-secondary btn-sm" type="button" data-action="atlas-reset">重置筛选</button></div>';

    document.querySelectorAll('[data-atlas-kind]').forEach(function (btn) {
      const on = btn.getAttribute('data-atlas-kind') === filter.kind;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-pressed', String(on));
    });
    document.querySelectorAll('[data-atlas-era]').forEach(function (btn) {
      const on = btn.getAttribute('data-atlas-era') === filter.era;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-pressed', String(on));
    });
    const coreBtn = document.querySelector('[data-atlas-core]');
    if (coreBtn) {
      coreBtn.classList.toggle('is-active', filter.coreOnly);
      coreBtn.setAttribute('aria-pressed', String(filter.coreOnly));
    }
    const importantBtn = document.querySelector('[data-atlas-important]');
    if (importantBtn) {
      importantBtn.classList.toggle('is-active', filter.importantOnly);
      importantBtn.setAttribute('aria-pressed', String(filter.importantOnly));
    }
    const topBtn = document.querySelector('[data-atlas-top]');
    if (topBtn) {
      topBtn.classList.toggle('is-active', filter.topOnly);
      topBtn.setAttribute('aria-pressed', String(filter.topOnly));
    }
    const resetBtn = document.getElementById('atlas-reset');
    if (resetBtn) resetBtn.hidden = !(filter.query || filter.kind !== 'all' || filter.coreOnly || filter.topOnly || filter.importantOnly || filter.era !== 'all');
    const clearBtn = document.getElementById('atlas-clear');
    if (clearBtn) clearBtn.hidden = !filter.query;
    updateAtlasPickUI();
  }

  /* ---------------- Learn ---------------- */
  function renderLearn(deckName, cardId) {
    const safeDeck = ['core', 'all', 'review', 'custom'].indexOf(deckName) !== -1 ? deckName : 'core';
    const deck = getDeck(safeDeck);
    if (safeDeck === 'review' && !deck.length) return renderFinish('review');
    if (safeDeck === 'custom' && !deck.length) return renderFinish('custom');

    let idx = cardId ? deck.findIndex(function (c) { return c.id === cardId; }) : -1;
    let card = idx >= 0 ? deck[idx] : null;

    if (!card) {
      if (safeDeck === 'core') {
        card = deck.find(function (c) { return state.seen.indexOf(c.id) === -1; });
        if (!card) return renderFinish('core');
      } else {
        card = deck[0];
      }
      idx = deck.indexOf(card);
    }

    const era = ERA_BY_ID.get(card.era);
    const reviewN = getDeck('review').length;
    const totalSeen = seenCount(CARDS);
    const learnCopy = UI.learn || {};
    const headSub = safeDeck === 'core'
      ? (learnCopy.subCore || '不需要背全文。先读概览，再扫三个看点，最后只记一句。')
      : safeDeck === 'all'
        ? uiFill(learnCopy.subAll || ('自由翻阅全部 ' + CARDS.length + ' 张卡。遇到想先认的，就点“有印象了”收进进度。'), { cards: CARDS.length })
        : safeDeck === 'custom'
          ? ('这是你在全图鉴里挑出来的 ' + deck.length + ' 张卡。上一张、下一张只在这组卡片里走，不会跳到别的卡。')
          : (learnCopy.subReview || '这里只放你标记为“还没印象”的卡。认出来了，就把它从这一叠里放走。');
    const headTitle = safeDeck === 'review' ? (learnCopy.reviewTitle || '再看一眼，认熟就走。') : (learnCopy.title || '一张一张，先混个脸熟。');
    const posPct = deck.length ? Math.round(((idx + 1) / deck.length) * 100) : 0;

    const points = card.points.map(function (p, i) {
      return '' +
        '<div class="point">' +
          '<span class="point-no" aria-hidden="true">' + pad2(i + 1) + '</span>' +
          '<div><p class="point-label">' + esc(p.label) + '</p><p class="point-text">' + esc(p.text) + '</p></div>' +
        '</div>';
    }).join('');

    const related = (card.related || []).map(function (rid) {
      const rel = CARD_BY_ID.get(rid);
      if (!rel) return '';
      return '<button class="related-chip" type="button" data-open-card="' + rel.id + '" data-deck="' + safeDeck + '">' + esc(rel.title) + ' <span aria-hidden="true">→</span></button>';
    }).join('');

    const pickedN = getDeck('custom').length;
    const tabList = [
      ['core', '先认核心', CORE.length],
      ['all', '全部', CARDS.length],
      ['review', '再看一眼', reviewN]
    ];
    if (pickedN) tabList.push(['custom', '集中阅读', pickedN]);
    const tabs = tabList.map(function (arr) {
      return '<button class="deck-tab' + (safeDeck === arr[0] ? ' is-active' : '') + '" type="button" data-open-deck="' + arr[0] + '" aria-pressed="' + (safeDeck === arr[0]) + '">' + arr[1] + '<small>' + arr[2] + '</small></button>';
    }).join('');

    return '' +
      '<section class="learn-shell study-reading view-enter" data-deck="' + safeDeck + '" data-card="' + card.id + '" style="--accent:' + era.accent + ';--tint:' + era.tint + '">' +
        '<header class="learn-head learn-head--compact">' +
          '<div class="learn-head__copy"><p class="eyebrow">' + (safeDeck === 'core' ? 'Start from zero · 零基础路线' : safeDeck === 'review' ? 'One more look · 再看一眼' : safeDeck === 'custom' ? 'Reading list · 集中阅读' : 'Free reading · 自由翻阅') + '</p><p class="learn-head__sub">' + headSub + '</p></div>' +
          '<div class="deck-tabs" role="group" aria-label="选择学习卡组">' + tabs + '</div>' +
        '</header>' +
        '<div class="study-session-bar">' +
          '<div class="study-session-top">' +
            '<span class="study-session-count" aria-live="polite">第 <strong>' + (idx + 1) + '</strong> / ' + deck.length + ' 张</span>' +
            '<span class="study-session-scope">' + (safeDeck === 'core' ? '先认核心' : safeDeck === 'review' ? '再看一眼' : safeDeck === 'custom' ? '集中阅读' : '全部卡片') + '</span>' +
            '<span class="study-session-spacer" aria-hidden="true"></span>' +
            '<span class="study-keyhint" aria-hidden="true">← → 翻看 · 1 还没印象 · 2 有印象</span>' +
            '<span class="study-session-stats">核心已认 <strong>' + seenCount(CORE) + '</strong>/' + CORE.length + ' · 全部已认 <strong>' + totalSeen + '</strong>/' + CARDS.length + '</span>' +
            '<button class="study-exit" type="button" data-action="study-exit">' + (ui.returnTo === 'atlas' ? '返回图鉴' : '退出阅读') + '</button>' +
          '</div>' +
          '<div class="learn-line study-progress" role="progressbar" aria-label="卡片组进度" aria-valuemin="1" aria-valuemax="' + deck.length + '" aria-valuenow="' + (idx + 1) + '"><i style="width:' + posPct + '%"></i></div>' +
        '</div>' +

        '<article class="study-card" aria-labelledby="study-title">' +
          '<span class="study-watermark" aria-hidden="true">' + era.no + '</span>' +
          '<div class="study-inner">' +
            '<div class="study-meta">' +
              '<span class="badge badge--kind">' + esc(kindLabel(card)) + '</span>' +
              '<span class="badge ' + (card.level === 'core' ? 'badge--core' : 'badge--more') + '">' + (card.level === 'core' ? '先认核心' : '拓展阅读') + '</span>' +
              (card.top ? '<span class="badge badge--top">★ 重中之重</span>' : (card.important ? '<span class="badge badge--important">★ 老师重点</span>' : '')) +
              '<span class="badge badge--era">' + era.no + ' · ' + esc(era.name) + ' · ' + esc(card.period) + '</span>' +
              '<span class="study-index">NO. ' + pad2(idx + 1) + ' / ' + deck.length + '</span>' +
            '</div>' +
            '<h1 class="study-title" id="study-title">' + esc(card.title) + '</h1>' +
            '<p class="study-short">' + esc(card.short) + '</p>' +
            '<p class="study-lead">' + esc(card.lead) + '</p>' +
            (card.important && card.teacherNote ? '<section class="teacher-note" aria-label="老师重点高频说明"><div class="teacher-note__head"><span class="teacher-note__star" aria-hidden="true">★</span> ' + (card.top ? '重中之重 · 课堂投影说明' : '老师重点 · 总划重点说明') + '</div><ul>' + card.teacherNote.map(function (note) { return '<li>' + esc(note) + '</li>'; }).join('') + '</ul></section>' : '') +
            '<hr class="study-rule">' +
            '<div class="study-points">' + points + '</div>' +
            '<section class="memory-box" aria-label="记忆抓手">' +
              '<span class="memory-stamp" aria-hidden="true">记住</span>' +
              '<p class="memory-head">记忆抓手</p>' +
              '<ul class="memory-list">' + card.memory.map(function (m) { return '<li>' + esc(m) + '</li>'; }).join('') + '</ul>' +
            '</section>' +
            (related ? '<div class="related"><span>顺藤摸瓜</span>' + related + '</div>' : '') +
            '<div class="study-foot"><span class="source-note"><b>资料定位</b>' + esc(card.source) + '</span><span class="study-id">CARD ' + pad2(CARDS.indexOf(card) + 1) + ' / ' + CARDS.length + '</span></div>' +
          '</div>' +
        '</article>' +

        '<div class="study-rail" role="group" aria-label="翻卡与印象标记">' +
          '<button class="study-rail__btn" type="button" data-action="card-prev" data-deck="' + safeDeck + '" data-card="' + card.id + '" aria-label="上一张卡片" aria-keyshortcuts="ArrowLeft" title="上一张（←）"><span class="study-rail__ico" aria-hidden="true">←</span><span class="study-rail__label">上一张</span></button>' +
          '<button class="study-rail__btn" type="button" data-action="card-next" data-deck="' + safeDeck + '" data-card="' + card.id + '" aria-label="下一张卡片（不标记）" aria-keyshortcuts="ArrowRight" title="下一张（→）"><span class="study-rail__ico" aria-hidden="true">→</span><span class="study-rail__label">下一张</span></button>' +
          '<span class="study-rail__divider" aria-hidden="true"></span>' +
          '<button class="study-rail__btn study-rail__btn--review" type="button" data-action="mark" data-rating="review" data-deck="' + safeDeck + '" data-card="' + card.id + '" aria-label="还没印象，先放一放，接着下一张" aria-keyshortcuts="1" title="还没印象（1）"><span class="study-rail__ico" aria-hidden="true">○</span><span class="study-rail__label">还没印象</span></button>' +
          '<button class="study-rail__btn study-rail__btn--known" type="button" data-action="mark" data-rating="known" data-deck="' + safeDeck + '" data-card="' + card.id + '" aria-label="有印象了，继续下一张" aria-keyshortcuts="2" title="有印象了（2）"><span class="study-rail__ico" aria-hidden="true">✓</span><span class="study-rail__label">有印象了</span></button>' +
        '</div>' +
      '</section>';
  }

  function renderFinish(deckName) {
    const deck = ['core', 'all', 'review', 'custom'].indexOf(deckName) !== -1 ? deckName : 'core';
    const reviewed = reviewCards();
    const seenCore = seenCount(CORE);
    const knownCore = CORE.filter(function (c) { return state.impression[c.id] === 'known'; }).length;
    const reviewCore = CORE.filter(function (c) { return state.seen.indexOf(c.id) !== -1 && state.impression[c.id] === 'review'; }).length;
    const knownAll = CARDS.filter(function (c) { return state.impression[c.id] === 'known'; }).length;
    const best = state.quizBestPct ? state.quizBestPct + '%' : '—';
    let seal = '通关';
    let title = '核心路线，走完了。';
    let copy = '你已经把 ' + CORE.length + ' 张核心卡都过了一遍。现在不急着背细节，去用几道线索题认一认，看看哪些名字已经能想起来。';
    let stats = [
      ['有印象', knownCore],
      ['想再看', reviewCore],
      ['小测最佳', best]
    ];
    let actions = '';

    if (deck === 'review') {
      seal = reviewed.length ? '再看' : '清空';
      title = reviewed.length ? '这些卡还留着，等你再认一次。' : '“再看一眼”已经清空了。';
      copy = reviewed.length
        ? '不熟的卡都集中在这里。认出一张，就点“有印象了”，它会离开这一叠；忘了也没关系，再看一遍就是。'
        : '所有被你标记为“还没印象”的卡，都已经重新认过一遍。可以回核心路线看看，或者去小测检验一下。';
      stats = [['有印象', knownAll], ['想再看', reviewed.length], ['小测最佳', best]];
      actions = reviewed.length
        ? '<button class="btn btn-primary" type="button" data-open-deck="review">再看一眼 · ' + reviewed.length + ' 张<span class="arrow" aria-hidden="true">→</span></button><button class="btn btn-secondary" type="button" data-nav="quiz">去小测</button>'
        : '<button class="btn btn-primary" type="button" data-nav="quiz">去小测一下<span class="arrow" aria-hidden="true">→</span></button><button class="btn btn-secondary" type="button" data-open-deck="all">翻翻全部卡片</button>';
    } else if (deck === 'all') {
      seal = '翻阅';
      title = '全部 ' + CARDS.length + ' 张卡，自由看就好。';
      copy = '全部卡片可以按任意顺序翻。先把核心认完，再回来看拓展；这里没有必须完成的任务。';
      stats = [['有印象', knownAll], ['已认核心', seenCore + '/' + CORE.length], ['想再看', reviewed.length]];
      actions = '<button class="btn btn-primary" type="button" data-open-deck="core">回到核心路线<span class="arrow" aria-hidden="true">→</span></button><button class="btn btn-secondary" type="button" data-nav="atlas">打开全图鉴</button>';
    } else if (deck === 'custom') {
      const picked = getDeck('custom');
      const knownPicked = picked.filter(function (c) { return state.impression[c.id] === 'known'; }).length;
      const reviewPicked = picked.filter(function (c) { return state.seen.indexOf(c.id) !== -1 && state.impression[c.id] === 'review'; }).length;
      seal = '读完';
      title = '这组卡片，读完了。';
      copy = '这些是你自己挑出来的卡片。下一张只会在这组里继续，不会跳到别的卡。可以回全图鉴再调整，或者去小测检验一下。';
      stats = [['有印象', knownPicked], ['想再看', reviewPicked], ['已选', picked.length]];
      actions = '<button class="btn btn-primary" type="button" data-nav="atlas">回图鉴再选几张<span class="arrow" aria-hidden="true">→</span></button><button class="btn btn-secondary" type="button" data-nav="quiz">去小测</button>';
    } else {
      if (reviewCore > 0) {
        title = '核心 ' + CORE.length + ' 张，已经全部认过一遍。';
        copy = '首轮走完了，还有 ' + reviewCore + ' 张你标记了“还没印象”。先回到那一叠再看一眼，或者直接用几道线索题认一认。';
        actions = '<button class="btn btn-primary" type="button" data-open-deck="review">再看一眼 · ' + reviewCore + ' 张<span class="arrow" aria-hidden="true">→</span></button><button class="btn btn-secondary" type="button" data-nav="quiz">去小测</button><button class="btn btn-secondary" type="button" data-open-deck="all">翻翻拓展卡</button>';
      } else {
        title = '核心路线，走完了。';
        copy = CORE.length + ' 张核心卡都标记为“有印象”了。去小测里认一认线索；答错的题会告诉你该回哪张卡补。';
        actions = '<button class="btn btn-primary" type="button" data-nav="quiz">去小测一下<span class="arrow" aria-hidden="true">→</span></button><button class="btn btn-secondary" type="button" data-open-deck="all">翻翻 ' + MORE.length + ' 张拓展卡</button>';
      }
      stats = [['有印象', knownCore], ['想再看', reviewCore], ['小测最佳', best]];
    }

    return '' +
      '<section class="learn-shell finish-wrap view-enter">' +
        '<div class="finish-card">' +
          '<div class="finish-seal">' + seal + '</div>' +
          '<h1>' + title + '</h1>' +
          '<p>' + copy + '</p>' +
          '<div class="finish-stats">' + stats.map(function (s) { return '<div class="finish-stat"><strong>' + s[1] + '</strong><span>' + s[0] + '</span></div>'; }).join('') + '</div>' +
          '<div class="finish-actions">' + actions + '</div>' +
          '<button class="text-btn" type="button" data-nav="home">回到首页</button>' +
        '</div>' +
      '</section>';
  }

  function markAndAdvance(deckName, cardId, rating) {
    const card = CARD_BY_ID.get(cardId);
    if (!card) return;
    if (state.seen.indexOf(cardId) === -1) state.seen.push(cardId);
    state.impression[cardId] = rating;
    state.lastCard = cardId;
    saveState();
    updateHeader();
    showToast(rating === 'known' ? '记下了，继续下一张。' : '没关系，已放进“再看一眼”。');

    if (deckName === 'core') {
      const start = CORE.findIndex(function (c) { return c.id === cardId; });
      let next = null;
      for (let step = 1; step < CORE.length; step += 1) {
        const candidate = CORE[(start + step + CORE.length) % CORE.length];
        if (state.seen.indexOf(candidate.id) === -1) { next = candidate; break; }
      }
      if (next) go('learn/core/' + next.id);
      else go('finish/core');
      return;
    }

    if (deckName === 'all') {
      const start = CARDS.findIndex(function (c) { return c.id === cardId; });
      go('learn/all/' + CARDS[(start + 1) % CARDS.length].id);
      return;
    }

    if (deckName === 'review') {
      const remaining = getDeck('review').filter(function (c) { return c.id !== cardId; });
      if (!remaining.length) {
        if (rating === 'known') { go('finish/review'); return; }
        renderRoute();
        window.scrollTo(0, 0);
        return;
      }
      const currentIndex = CARDS.findIndex(function (c) { return c.id === cardId; });
      let next = remaining.find(function (c) { return CARDS.indexOf(c) > currentIndex; });
      if (!next) next = remaining[0];
      go('learn/review/' + next.id);
      return;
    }

    if (deckName === 'custom') {
      const picked = getDeck('custom');
      const at = picked.findIndex(function (c) { return c.id === cardId; });
      if (at >= 0 && at < picked.length - 1) go('learn/custom/' + picked[at + 1].id);
      else go('finish/custom');
      return;
    }

    go('learn/core');
  }

  function nextInDeck(deckName, cardId, offset) {
    const deck = getDeck(deckName);
    if (!deck.length) return null;
    const idx = deck.findIndex(function (c) { return c.id === cardId; });
    if (idx < 0) return deck[0];
    if (deck.length === 1) return deck[0];
    return deck[(idx + offset + deck.length) % deck.length];
  }


  function stepCard(deckName, cardId, offset) {
    const deck = getDeck(deckName);
    if (!deck.length) return;
    if (deckName === 'custom') {
      const at = deck.findIndex(function (c) { return c.id === cardId; });
      if (at < 0) return;
      const target = at + offset;
      if (target < 0) { showToast('这已经是所选卡片的第一张。'); return; }
      if (target >= deck.length) { showToast('这已经是所选卡片的最后一张。'); return; }
      go('learn/custom/' + deck[target].id);
      return;
    }
    if (deck.length === 1) {
      showToast(deckName === 'review' ? '这里只有这一张，先看看它吧。' : '这一组只有这一张，慢慢看。');
      return;
    }
    const next = nextInDeck(deckName, cardId, offset);
    if (next && next.id !== cardId) go('learn/' + deckName + '/' + next.id);
  }

  function skipCard(deckName, cardId) { stepCard(deckName, cardId, 1); }


  /* ---------------- Timeline ---------------- */
  function renderTimeline() {
    const jump = DATA.eras.map(function (era) {
      return '<button type="button" data-tl-jump="era-' + era.id + '" style="--accent:' + era.accent + '"><b>' + era.no + '</b>' + esc(era.name) + '</button>';
    }).join('');

    const eras = DATA.eras.map(function (era) {
      const cards = CARDS.filter(function (c) { return c.era === era.id; });
      const core = cards.filter(function (c) { return c.level === 'core'; });
      const read = seenCount(core);
      const pct = core.length ? Math.round((read / core.length) * 100) : 0;
      const list = cards.map(function (card) {
        const status = statusInfo(card.id);
        return '' +
          '<button class="tl-card" type="button" data-open-card="' + card.id + '" aria-label="打开卡片：' + esc(card.title) + '">' +
            '<span class="tl-card__meta"><span>' + esc(kindLabel(card)) + '</span><span class="dot"></span>' + (card.level === 'core' ? '<span>先认</span>' : '<span>拓展</span>') + (card.top ? '<span class="tl-star tl-topstar">★ 重中之重</span>' : (card.important ? '<span class="tl-star">★ 老师重点</span>' : '')) + (status.cls ? '<span class="tl-card__seen">' + status.text + '</span>' : '') + '<span class="tl-card__period">' + esc(card.period) + '</span></span>' +
            '<span class="tl-card__title">' + esc(card.title) + '</span>' +
            '<span class="tl-card__short">' + esc(card.short) + '</span>' +
          '</button>';
      }).join('');
      return '' +
        '<section class="tl-era" id="era-' + era.id + '" style="--accent:' + era.accent + ';--tint:' + era.tint + '">' +
          '<div class="tl-era-head">' +
            '<div class="tl-era-no"><b>' + era.no + '</b><span>' + esc(era.range) + '</span></div>' +
            '<h2>' + esc(era.name) + '</h2>' +
            '<p class="tl-era-q">' + esc(era.question) + '</p>' +
            '<p class="tl-era-sum">' + esc(era.summary) + '</p>' +
            '<div class="tl-progress"><span class="mini-bar" aria-hidden="true"><i style="width:' + pct + '%"></i></span><span>核心已认 ' + read + ' / ' + core.length + '</span></div>' +
          '</div>' +
          '<div class="tl-list">' + list + '</div>' +
        '</section>';
    }).join('');
    const timelineCopy = UI.timeline || {};

    return '' +
      '<section class="view-shell view-enter timeline-view">' +
        '<header class="view-head">' +
          '<p class="eyebrow">' + esc(timelineCopy.eyebrow || 'Map · 课程地图') + '</p>' +
          '<h1>' + esc(timelineCopy.title || '把知识放回地图里。') + '</h1>' +
          '<p>' + esc(timelineCopy.description || '不需要死记每一条。先把板块、人物和作品放回它们该在的位置，点任意一张卡，就进入学习。') + '</p>' +
          '<div class="tl-jump" aria-label="' + esc(timelineCopy.jumpAria || '跳到某个板块') + '">' + jump + '</div>' +
        '</header>' +
        '<div class="tl-wrap">' + eras + '</div>' +
      '</section>';
  }

  /* ---------------- Quiz ---------------- */
  function shuffle(list) {
    const arr = list.slice();
    for (let i = arr.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
    }
    return arr;
  }

  function quizQuestionsForEra(eraId) {
    const cardIds = new Set(CARDS.filter(function (c) { return c.era === eraId; }).map(function (c) { return c.id; }));
    return DATA.quiz.filter(function (q) { return cardIds.has(q.card); });
  }

  function quizScopeLabel() {
    if (QUIZ.mode === 'wrong') return '只练错题';
    if (QUIZ.mode === 'all') return '全部题库';
    if (QUIZ.mode === 'random20') return '随机 20 题';
    if (QUIZ.mode === 'era') {
      const era = ERA_BY_ID.get(QUIZ.era);
      return era ? '专项 · ' + era.no + ' ' + era.name : ((UI.quiz || {}).eraScopeFallback || '按板块专项');
    }
    return '随机 10 题';
  }

  function startQuiz(mode, eraId) {
    const previousWrong = QUIZ.wrongIds.slice();
    let pool = [];
    let chosenEra = null;
    if (mode === 'all') pool = DATA.quiz.slice();
    else if (mode === 'random20') {
      pool = shuffle(DATA.quiz).slice(0, Math.min(20, DATA.quiz.length));
    } else if (mode === 'era') {
      chosenEra = ERA_BY_ID.has(eraId) ? eraId : DATA.eras[0].id;
      pool = quizQuestionsForEra(chosenEra);
      if (!pool.length) { mode = 'random'; chosenEra = null; pool = shuffle(DATA.quiz).slice(0, 10); }
    }
    else if (mode === 'wrong') {
      pool = DATA.quiz.filter(function (q) { return previousWrong.indexOf(q.id) !== -1; });
      if (!pool.length) { mode = 'random'; pool = shuffle(DATA.quiz).slice(0, 10); }
    } else {
      mode = 'random';
      pool = shuffle(DATA.quiz).slice(0, 10);
    }
    QUIZ.mode = mode;
    QUIZ.era = chosenEra;
    QUIZ.items = shuffle(pool).map(function (q) {
      return Object.assign({}, q, { options: shuffle(q.options) });
    });
    QUIZ.index = 0;
    QUIZ.selected = null;
    QUIZ.answers = [];
    QUIZ.wrongIds = [];
    QUIZ.startedAt = Date.now();
    QUIZ.elapsedMs = 0;
    QUIZ.stage = 'active';
    paintQuiz(true);
  }

  function answerQuiz(value) {
    if (QUIZ.stage !== 'active' || QUIZ.selected !== null) return;
    const q = QUIZ.items[QUIZ.index];
    if (!q) return;
    if (q.options.indexOf(value) === -1) return;
    QUIZ.selected = value;
    const correct = value === q.answer;
    QUIZ.answers[QUIZ.index] = { qid: q.id, chosen: value, correct: correct };
    if (!correct) QUIZ.wrongIds.push(q.id);
    paintQuiz(false);
    window.setTimeout(revealQuizFeedback, 80);
  }

  function nextQuiz() {
    if (QUIZ.stage !== 'active' || QUIZ.selected === null) return;
    if (QUIZ.index < QUIZ.items.length - 1) {
      QUIZ.index += 1;
      QUIZ.selected = null;
      paintQuiz(true);
      return;
    }
    const total = QUIZ.items.length;
    const score = QUIZ.answers.filter(function (a) { return a && a.correct; }).length;
    const pct = total ? Math.round((score / total) * 100) : 0;
    QUIZ.lastScore = score;
    QUIZ.lastTotal = total;
    QUIZ.elapsedMs = QUIZ.startedAt ? Math.max(0, Date.now() - QUIZ.startedAt) : (QUIZ.elapsedMs || 0);
    QUIZ.startedAt = 0;
    QUIZ.stage = 'result';
    state.quizRounds += 1;
    if (pct > state.quizBestPct) state.quizBestPct = pct;
    saveState();
    paintQuiz(true);
  }

  function renderTeacherEntry() {
    if (!EXERCISE_QUESTIONS.length) return '';
    const singles = EXERCISE_QUESTIONS.filter(function (q) { return q.type === '单选题'; }).length;
    const fills = EXERCISE_QUESTIONS.filter(function (q) { return q.type === '填空题'; }).length;
    return '' +
      '<section class="quiz-final-entry" aria-labelledby="final-entry-title">' +
        '<div class="quiz-final-entry__body">' +
          '<p class="eyebrow">Final exercise · 老师给的期末题</p>' +
          '<h3 id="final-entry-title">期末练习题 · 独立 50 题</h3>' +
          '<p>老师给的《中国现代文学作品选练习题（开卷）》单列一套：' + singles + ' 道单选 + ' + fills + ' 道填空，共 100 分。只在这里作答，<strong>不混入原来的 ' + DATA.quiz.length + ' 题</strong>，也不占用原来的随机、专项和错题。</p>' +
        '</div>' +
        '<div class="quiz-final-entry__side">' +
          '<span class="quiz-final-entry__count"><b>' + EXERCISE_QUESTIONS.length + '</b> 题</span>' +
          '<button class="btn btn-primary btn-sm" type="button" data-teacher-open>进入老师习题<span class="arrow" aria-hidden="true">→</span></button>' +
        '</div>' +
      '</section>';
  }

  function renderQuizWelcome() {
    const quizCopy = UI.quiz || {};
    const quizTitle = quizCopy.title || '不考默写，只认认脸。';
    const best = state.quizRounds
      ? '最佳正确率 <b>' + state.quizBestPct + '%</b> · 已练 ' + state.quizRounds + ' 轮'
      : '还没有记录。第一次答错几道，很正常。';
    const eraButtons = DATA.eras.map(function (era) {
      const count = quizQuestionsForEra(era.id).length;
      return '<button class="quiz-era-btn" type="button" data-quiz-start="era" data-quiz-era="' + era.id + '" style="--accent:' + era.accent + ';--tint:' + era.tint + '">' +
        '<span class="quiz-era-no">' + era.no + '</span><span class="quiz-era-name">' + esc(era.name) + '</span><small>' + count + ' 题</small></button>';
    }).join('');
    const bullets = quizCopy.bullets || ['答错不扣分，只把那张卡记进“错题再看”。', '每道题都对应一张学习卡，可以点回去补印象。', '不限时，可以慢慢想，也可以凭第一感觉选。'];
    const introText = String(quizCopy.introText || '从 {quiz} 道题库里抽 10 道或 20 道，也可以把全部题目做一遍，或按板块专项练习。选项都是四选一，答完立刻告诉你答案，还附一句解释和该回哪张卡。').replace(/\{quiz\}/g, DATA.quiz.length).replace(/\{cards\}/g, CARDS.length);
    return '' +
      '<section class="quiz-shell quiz-home view-enter">' +
        '<header class="view-head">' +
          '<p class="eyebrow">Memory check · 记忆小测</p>' +
          '<h1>' + esc(quizTitle) + '</h1>' +
        '</header>' +
        '<div class="quiz-intro">' +
          '<div class="quiz-intro__copy">' +
            '<p class="quiz-kicker">快速开始</p>' +
            '<h2>' + esc(quizCopy.introHeading || '看线索，选出正确答案。') + '</h2>' +
            '<p class="quiz-intro__lead">' + esc(introText) + '</p>' +
            '<div class="quiz-start-actions">' +
              '<button class="btn btn-primary quiz-start-primary" type="button" data-quiz-start="random">随机 10 题<span class="arrow" aria-hidden="true">→</span></button>' +
              '<div class="quiz-start-more">' +
                '<button class="quiz-quiet-btn" type="button" data-quiz-start="random20">随机 20 题</button>' +
                '<button class="quiz-quiet-btn" type="button" data-quiz-start="all">全部 ' + DATA.quiz.length + ' 题</button>' +
              '</div>' +
            '</div>' +
            '<p class="quiz-best">' + best + '</p>' +
            '<ul class="quiz-bullets">' + bullets.map(function (b) { return '<li>' + esc(b) + '</li>'; }).join('') + '</ul>' +
          '</div>' +
          '<div class="quiz-emblem" aria-hidden="true"><b>？</b><span>CLUE · THINK · PICK</span></div>' +
        '</div>' +
        renderTeacherEntry() +
        '<div class="quiz-era-panel">' +
          '<div class="quiz-era-head"><h3>' + esc(quizCopy.eraHeading || '按板块专项练习') + '</h3><span>' + CARDS.length + ' 张学习卡 · 题目只考课程知识</span></div>' +
          '<div class="quiz-era-grid">' + eraButtons + '</div>' +
        '</div>' +
        '<p class="key-tip" style="margin-top:16px">' + esc(quizCopy.keyTip || '小测不是正式考试，只是帮你把知识对上号。') + '</p>' +
      '</section>';
  }

  let quizClockTimer = null;

  function formatQuizDuration(ms) {
    const totalSeconds = Math.max(0, Math.floor((Number(ms) || 0) / 1000));
    const hours = Math.floor(totalSeconds / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    const pad = function (value) { return value < 10 ? '0' + value : String(value); };
    return hours > 0 ? hours + ':' + pad(minutes) + ':' + pad(seconds) : pad(minutes) + ':' + pad(seconds);
  }

  function quizElapsedMs() {
    if (QUIZ.stage === 'active' && QUIZ.startedAt) return Math.max(0, Date.now() - QUIZ.startedAt);
    return Math.max(0, QUIZ.elapsedMs || 0);
  }

  function teacherElapsedMs() {
    if (TEACHER.stage === 'active' && TEACHER.startedAt) return Math.max(0, Date.now() - TEACHER.startedAt);
    return Math.max(0, TEACHER.elapsedMs || 0);
  }

  function paintQuizClock() {
    const timer = document.getElementById('quiz-timer');
    if (timer) timer.innerHTML = '用时 <b>' + formatQuizDuration(quizElapsedMs()) + '</b>';
    const teacherTimer = document.getElementById('teacher-timer');
    if (teacherTimer) teacherTimer.innerHTML = '用时 <b>' + formatQuizDuration(teacherElapsedMs()) + '</b>';
  }

  function syncQuizClock() {
    const quizActive = QUIZ.stage === 'active' && QUIZ.items.length > 0;
    const teacherActive = EXERCISE_QUESTIONS.length > 0 && TEACHER.stage === 'active' && TEACHER.items.length > 0;
    const active = quizActive || teacherActive;
    if (active && !quizClockTimer) quizClockTimer = window.setInterval(paintQuizClock, 1000);
    if (!active && quizClockTimer) { window.clearInterval(quizClockTimer); quizClockTimer = null; }
    paintQuizClock();
  }

  function renderQuizActive() {
    const quizCopy = UI.quiz || {};
    const q = QUIZ.items[QUIZ.index];
    const n = QUIZ.items.length;
    const pct = Math.round(((QUIZ.index + 1) / n) * 100);
    const selected = QUIZ.selected;
    const isCorrect = selected === q.answer;
    const opts = q.options.map(function (opt, i) {
      let cls = 'quiz-option';
      if (selected !== null) {
        if (opt === q.answer) cls += ' is-correct';
        else if (opt === selected) cls += ' is-wrong';
        else cls += ' is-dim';
      }
      const letter = String.fromCharCode(65 + i);
      return '<button class="' + cls + '" type="button" data-quiz-answer="' + esc(opt) + '" aria-keyshortcuts="' + (i + 1) + ' ' + letter + '"' + (selected !== null ? ' disabled' : '') + '>' +
        '<span class="opt-letter" aria-hidden="true">' + letter + '</span><span>' + esc(opt) + '</span></button>';
    }).join('');

    let feedback = '';
    if (selected !== null) {
      feedback = '<div class="quiz-feedback' + (isCorrect ? '' : ' is-wrong') + '" role="status" aria-live="polite">' +
        '<strong>' + (isCorrect ? (quizCopy.feedbackCorrect || '答对了，记住这个印象。') : (quizCopy.feedbackWrong || '没关系，先混个脸熟。')) + '</strong>' +
        '<p>' + esc(q.explain) + '</p>' +
        '<div class="quiz-feedback__actions">' +
          '<button class="feedback-card-link" type="button" data-open-card="' + q.card + '">去认识这张卡</button>' +
          '<button class="btn btn-primary btn-sm" type="button" data-action="quiz-next">' + (QUIZ.index === n - 1 ? '查看结果' : '下一题') + '<span class="arrow" aria-hidden="true">→</span></button>' +
        '</div>' +
      '</div>';
    }

    return '' +
      '<section class="quiz-shell quiz-session view-enter">' +
        '<h1 class="quiz-sr-only">记忆小测 · 第 ' + (QUIZ.index + 1) + ' / ' + n + ' 题</h1>' +
        '<div class="quiz-session-bar">' +
          '<div class="quiz-session-head">' +
            '<span class="quiz-session-count">第 <b>' + (QUIZ.index + 1) + '</b> / ' + n + ' 题</span>' +
            '<span class="quiz-timer" id="quiz-timer" aria-label="本轮用时">用时 <b>' + formatQuizDuration(quizElapsedMs()) + '</b></span>' +
            '<span class="quiz-session-scope">' + esc(quizScopeLabel()) + '</span>' +
            '<span class="quiz-keyhint" id="quiz-keyhint">1–4 / A–D 选择 · Enter 继续</span>' +
            '<button class="quiz-exit" type="button" data-action="quiz-home">退出本轮</button>' +
          '</div>' +
          '<div class="quiz-progress-track" role="progressbar" aria-label="本轮进度" aria-valuemin="0" aria-valuemax="' + n + '" aria-valuenow="' + (QUIZ.index + 1) + '"><i style="width:' + pct + '%"></i></div>' +
        '</div>' +
        '<article class="quiz-card">' +
          '<div class="quiz-question-meta"><span>单项选择</span><span>' + (selected === null ? '选择后立刻查看解析' : (isCorrect ? '回答正确' : '再认一眼解析')) + '</span></div>' +
          '<h2 class="quiz-prompt">' + esc(q.prompt) + '</h2>' +
          '<div class="quiz-options" role="group" aria-label="选项">' + opts + '</div>' +
          feedback +
        '</article>' +
      '</section>';
  }

  function renderQuizResult() {
    const quizCopy = UI.quiz || {};
    const total = QUIZ.lastTotal || QUIZ.items.length || 1;
    const score = QUIZ.lastScore || 0;
    const pct = total ? Math.round((score / total) * 100) : 0;
    let title;
    let copy;
    if (pct >= 90) {
      title = '记得很牢，可以收工了。';
      copy = quizCopy.result90Copy || '知识点基本都对上号了。如果愿意，可以回去翻翻错的卡，把最后一点模糊也补上。';
    } else if (pct >= 70) {
      title = '已经很有印象了。';
      copy = '大部分线索都能认出来。看一眼错题解释，再回对应的卡读一遍，下一次会更稳。';
    } else if (pct >= 50) {
      title = '混了个脸熟，再走一圈。';
      copy = quizCopy.result50Copy || '这很正常：目标本来就是先留印象。把错题对应的卡重新认一遍，再来一轮会有明显变化。';
    } else {
      title = '刚刚开始，很正常。';
      copy = '别急着背。先按错题提示回到卡片里读一遍，只记每张卡的一句“记忆抓手”，然后再来试一次。';
    }
    const wrong = QUIZ.wrongIds.map(function (id) { return DATA.quiz.find(function (q) { return q.id === id; }); }).filter(Boolean);
    const replayEra = QUIZ.mode === 'era' && QUIZ.era;
    const eraLabel = quizCopy.replayEra || '本板块再练一次';
    let primaryAction = '';
    let secondaryAction = '';
    if (wrong.length) {
      primaryAction = '<button class="btn btn-primary" type="button" data-quiz-start="wrong">只练错题 · ' + wrong.length + ' 道<span class="arrow" aria-hidden="true">→</span></button>';
      if (replayEra) secondaryAction = '<button class="btn btn-secondary" type="button" data-quiz-start="era" data-quiz-era="' + QUIZ.era + '">' + esc(eraLabel) + '</button>';
      else secondaryAction = '<button class="btn btn-secondary" type="button" data-quiz-start="random">随机再来 10 题</button>';
    } else if (replayEra) {
      primaryAction = '<button class="btn btn-primary" type="button" data-quiz-start="era" data-quiz-era="' + QUIZ.era + '">' + esc(eraLabel) + '<span class="arrow" aria-hidden="true">→</span></button>';
      secondaryAction = '<button class="btn btn-secondary" type="button" data-quiz-start="random">随机再来 10 题</button>';
    } else {
      primaryAction = '<button class="btn btn-primary" type="button" data-quiz-start="random">再练一组 10 题<span class="arrow" aria-hidden="true">→</span></button>';
    }
    const wrongHtml = wrong.length ? '<section class="quiz-review"><div class="wrong-list"><div class="wrong-head"><h2>错题复盘 · ' + wrong.length + ' 道</h2><span>点开对应学习卡再看一眼</span></div>' + wrong.map(function (q) {
      const ans = QUIZ.answers.find(function (a) { return a && a.qid === q.id; });
      return '<article class="wrong-item">' +
        '<h3>' + esc(q.prompt) + '</h3>' +
        '<p><span class="wrong-label">你选了：</span>' + esc(ans ? ans.chosen : '未作答') + '</p>' +
        '<p><span class="right-label">正确答案：</span>' + esc(q.answer) + '</p>' +
        '<p>' + esc(q.explain) + '</p>' +
        '<button type="button" data-open-card="' + q.card + '">去读这张卡 →</button>' +
      '</article>';
    }).join('') + '</div></section>' : '';
    return '' +
      '<section class="quiz-shell quiz-result-page view-enter">' +
        '<div class="quiz-result-topline"><p class="eyebrow">Memory check · 本轮结果</p><span class="quiz-result-scope">' + esc(quizScopeLabel()) + '</span></div>' +
        '<div class="quiz-result">' +
          '<div class="result-layout">' +
            '<div class="score-ring" style="--score:' + pct + ';--ring-color:' + (pct >= 60 ? 'var(--green)' : 'var(--red)') + '" role="img" aria-label="正确率 ' + pct + '%"><div class="score-ring__inside"><strong>' + pct + '<small>%</small></strong><span>本轮正确率</span></div></div>' +
            '<div class="result-copy"><h1>' + title + '</h1><p>本轮答对 <strong>' + score + ' / ' + total + '</strong> 题。' + copy + '</p><p class="quiz-result-time">总用时 <b>' + formatQuizDuration(QUIZ.elapsedMs || 0) + '</b></p></div>' +
          '</div>' +
          '<div class="result-actions">' + primaryAction + secondaryAction + '</div>' +
          '<div class="result-links">' +
            '<button class="result-link" type="button" data-action="quiz-home">回到小测首页</button>' +
            '<button class="result-link" type="button" data-nav="atlas">去全图鉴看卡片</button>' +
            '<span class="result-more-note">想练 20 题或全部题目，可在小测首页选择。</span>' +
          '</div>' +
        '</div>' +
        wrongHtml +
      '</section>';
  }

  function renderQuizPage() {
    if (QUIZ.stage === 'active' && QUIZ.items.length) return renderQuizActive();
    if (QUIZ.stage === 'result') return renderQuizResult();
    return renderQuizWelcome();
  }

  function paintQuiz(scrollTop) {
    document.body.classList.toggle('quiz-active', QUIZ.stage === 'active');
    main.innerHTML = renderQuizPage() + footerHtml();
    syncQuizClock();
    updateHeader();
    updateNav('quiz');
    if (scrollTop) window.scrollTo(0, 0);
  }

  function revealQuizFeedback() {
    const feedback = main.querySelector('.quiz-feedback');
    if (!feedback) return;
    const next = feedback.querySelector('[data-action="quiz-next"]');
    if (!next) return;
    const nextRect = next.getBoundingClientRect();
    const feedbackRect = feedback.getBoundingClientRect();
    const viewportHeight = window.innerHeight || document.documentElement.clientHeight;
    const bottomSafe = viewportHeight - 16;
    if (nextRect.bottom <= bottomSafe) return;
    let delta = nextRect.bottom - bottomSafe;
    const header = document.querySelector('.site-header');
    const topLimit = header ? header.getBoundingClientRect().bottom : 0;
    const maxScroll = feedbackRect.top - topLimit - 12;
    if (delta > maxScroll) delta = Math.max(0, maxScroll);
    if (delta > 0) {
      let behavior = 'smooth';
      try { if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) behavior = 'auto'; } catch (err) { /* ignore */ }
      window.scrollBy({ top: delta, behavior: behavior });
    }
  }

  function resetQuizHome(repaint) {
    QUIZ.stage = 'welcome';
    QUIZ.startedAt = 0;
    QUIZ.elapsedMs = 0;
    QUIZ.mode = null;
    QUIZ.era = null;
    QUIZ.items = [];
    QUIZ.index = 0;
    QUIZ.selected = null;
    QUIZ.answers = [];
    QUIZ.wrongIds = [];
    syncQuizClock();
    if (repaint) paintQuiz(true);
  }

  /* ---------------- 老师期末练习题（独立题库） ---------------- */
  function normalizeTeacherAnswer(value) {
    return String(value == null ? '' : value)
      .normalize('NFKC')
      .toLowerCase()
      .replace(/[\s\u3000]/g, '')
      .replace(/[《》〈〉<>「」『』【】\[\]（）()〔〕“”"'‘’`，,。.、；;：:！!？?—–\-_~·]/g, '');
  }

  function teacherScopeLabel(scope) {
    if (scope === 'single') return '只练单选';
    if (scope === 'fill') return '只练填空';
    if (scope === 'wrong') return '只重做错题';
    return '整套 50 题';
  }

  function teacherOptionText(q, label) {
    const opt = (q.options || []).find(function (o) { return o.label === label; });
    return opt ? opt.text : '';
  }

  function teacherReference(q) {
    if (q.type === '单选题') return q.answer + '. ' + teacherOptionText(q, q.answer);
    const extra = (q.accepted || []).filter(function (a) { return a !== q.answer; });
    return q.answer + (extra.length ? '（也接受：' + extra.join('、') + '）' : '');
  }

  function resetTeacher() {
    TEACHER.stage = 'welcome';
    TEACHER.startedAt = 0;
    TEACHER.elapsedMs = 0;
    TEACHER.scope = 'all';
    TEACHER.baseScope = 'all';
    TEACHER.items = [];
    TEACHER.index = 0;
    TEACHER.answered = null;
    TEACHER.response = '';
    TEACHER.answers = [];
    TEACHER.wrongIds = [];
    TEACHER.lastScore = 0;
    TEACHER.lastTotal = 0;
    TEACHER.lastPoints = 0;
    TEACHER.lastTotalPoints = 0;
    syncQuizClock();
  }

  function teacherPoolFor(scope) {
    if (scope === 'single') return EXERCISE_QUESTIONS.filter(function (q) { return q.type === '单选题'; });
    if (scope === 'fill') return EXERCISE_QUESTIONS.filter(function (q) { return q.type === '填空题'; });
    return EXERCISE_QUESTIONS.slice();
  }

  function startTeacher(scope) {
    if (!EXERCISE_QUESTIONS.length) return;
    const previousWrong = TEACHER.wrongIds.slice();
    let mode = scope || 'all';
    let chosenBase = TEACHER.baseScope || 'all';
    let pool = [];
    if (mode === 'wrong') {
      pool = EXERCISE_QUESTIONS.filter(function (q) { return previousWrong.indexOf(q.id) !== -1; });
      if (!pool.length) {
        mode = chosenBase;
        pool = teacherPoolFor(mode);
        if (!pool.length) { mode = 'all'; chosenBase = 'all'; pool = teacherPoolFor('all'); }
      }
    } else {
      if (mode !== 'single' && mode !== 'fill') mode = 'all';
      chosenBase = mode;
      pool = teacherPoolFor(mode);
    }
    TEACHER.scope = mode;
    TEACHER.baseScope = chosenBase;
    TEACHER.items = pool.slice();
    TEACHER.index = 0;
    TEACHER.answered = null;
    TEACHER.response = '';
    TEACHER.answers = [];
    TEACHER.wrongIds = [];
    TEACHER.startedAt = Date.now();
    TEACHER.elapsedMs = 0;
    TEACHER.stage = 'active';
    paintTeacher(true);
  }

  function answerTeacherChoice(label) {
    if (TEACHER.stage !== 'active' || TEACHER.answered) return;
    const q = TEACHER.items[TEACHER.index];
    if (!q || q.type !== '单选题') return;
    if (!(q.options || []).some(function (o) { return o.label === label; })) return;
    const correct = (q.accepted || [q.answer]).indexOf(label) !== -1;
    TEACHER.answered = { qid: q.id, response: label, correct: correct };
    TEACHER.answers[TEACHER.index] = TEACHER.answered;
    if (!correct) TEACHER.wrongIds.push(q.id);
    paintTeacher(false);
  }

  function submitTeacher() {
    if (TEACHER.stage !== 'active' || TEACHER.answered) return;
    const q = TEACHER.items[TEACHER.index];
    if (!q || q.type !== '填空题') return;
    const value = String(TEACHER.response || '').trim();
    if (!value) return;
    const norm = normalizeTeacherAnswer(value);
    const correct = norm.length > 0 && (q.accepted || [q.answer]).some(function (a) {
      return normalizeTeacherAnswer(a) === norm;
    });
    TEACHER.answered = { qid: q.id, response: value, correct: correct };
    TEACHER.answers[TEACHER.index] = TEACHER.answered;
    if (!correct) TEACHER.wrongIds.push(q.id);
    paintTeacher(false);
  }

  function nextTeacher() {
    if (TEACHER.stage !== 'active' || !TEACHER.answered) return;
    if (TEACHER.index < TEACHER.items.length - 1) {
      TEACHER.index += 1;
      TEACHER.answered = null;
      TEACHER.response = '';
      paintTeacher(true);
      return;
    }
    const total = TEACHER.items.length;
    const score = TEACHER.answers.filter(function (a) { return a && a.correct; }).length;
    let totalPoints = 0;
    let points = 0;
    TEACHER.items.forEach(function (q, i) {
      const p = Number(q.points) || 0;
      totalPoints += p;
      if (TEACHER.answers[i] && TEACHER.answers[i].correct) points += p;
    });
    TEACHER.lastScore = score;
    TEACHER.lastTotal = total;
    TEACHER.lastPoints = points;
    TEACHER.lastTotalPoints = totalPoints;
    TEACHER.elapsedMs = TEACHER.startedAt ? Math.max(0, Date.now() - TEACHER.startedAt) : (TEACHER.elapsedMs || 0);
    TEACHER.startedAt = 0;
    TEACHER.stage = 'result';
    paintTeacher(true);
  }

  function renderTeacherWelcome() {
    const singles = EXERCISE_QUESTIONS.filter(function (q) { return q.type === '单选题'; }).length;
    const fills = EXERCISE_QUESTIONS.filter(function (q) { return q.type === '填空题'; }).length;
    return '' +
      '<section class="quiz-shell view-enter">' +
        '<header class="view-head"><p class="eyebrow">Final exercise · 独立题库</p><h1>老师这套题，单独练。</h1></header>' +
        '<div class="quiz-intro">' +
          '<div class="quiz-intro__copy">' +
            '<h2>期末练习题 · ' + EXERCISE_QUESTIONS.length + ' 题</h2>' +
            '<p>《中国现代文学作品选练习题（开卷）》单列一套：' + singles + ' 道单选 + ' + fills + ' 道填空，共 100 分。它不与原来的 ' + DATA.quiz.length + ' 题混在一起。</p>' +
            '<ul class="quiz-bullets">' +
              '<li>只在这套题内计分和看错题，不改变原来小测的随机、专项与错题。</li>' +
              '<li>填空题只需填写空白处；书名号、空格和常见标点会自动忽略。</li>' +
              '<li>参考答案已按学习通结果页标准答案核对；有争议的第 16 题在解析里说明。</li>' +
            '</ul>' +
            '<div class="quiz-start-actions">' +
              '<button class="btn btn-primary" type="button" data-teacher-start="all">整套 ' + EXERCISE_QUESTIONS.length + ' 题<span class="arrow" aria-hidden="true">→</span></button>' +
              '<button class="btn btn-secondary" type="button" data-teacher-start="single">只练单选 ' + singles + ' 题</button>' +
              '<button class="btn btn-secondary" type="button" data-teacher-start="fill">只练填空 ' + fills + ' 题</button>' +
            '</div>' +
          '</div>' +
          '<div class="quiz-emblem" aria-hidden="true"><b>50</b><span>FINAL · SET</span></div>' +
        '</div>' +
        '<p class="key-tip" style="margin-top:22px">这套题与原小测分开；退出后可随时回来按整套或题型重新开始。</p>' +
        '<div style="margin-top:18px"><button class="btn btn-secondary" type="button" data-nav="quiz">← 返回记忆小测</button></div>' +
      '</section>';
  }

  function renderTeacherActive() {
    const q = TEACHER.items[TEACHER.index];
    const n = TEACHER.items.length;
    const pct = Math.round(((TEACHER.index + 1) / n) * 100);
    const answered = TEACHER.answered;
    const isSingle = q.type === '单选题';
    const isCorrect = answered && answered.correct;
    const selected = answered ? answered.response : null;
    let body = '';
    if (isSingle) {
      const opts = (q.options || []).map(function (opt) {
        let cls = 'quiz-option';
        if (answered) {
          if (opt.label === q.answer) cls += ' is-correct';
          else if (opt.label === selected) cls += ' is-wrong';
          else cls += ' is-dim';
        }
        return '<button class="' + cls + '" type="button" data-teacher-choice="' + esc(opt.label) + '"' + (answered ? ' disabled' : '') + '>' +
          '<span class="opt-letter" aria-hidden="true">' + esc(opt.label) + '</span><span>' + esc(opt.text) + '</span></button>';
      }).join('');
      body = '<div class="quiz-options" role="group" aria-label="单选题选项">' + opts + '</div>';
    } else {
      const val = answered ? answered.response : TEACHER.response;
      const cls = 'teacher-fill__input' + (answered ? (isCorrect ? ' is-correct' : ' is-wrong') : '');
      body = '<div class="teacher-fill">' +
        '<label for="teacher-fill-input">在下面填写你的答案</label>' +
        '<div class="teacher-fill__row">' +
          '<input class="' + cls + '" id="teacher-fill-input" type="text" maxlength="80" autocomplete="off" autocapitalize="off" spellcheck="false" value="' + esc(val) + '"' + (answered ? ' disabled' : '') + '>' +
          '<button class="btn btn-primary btn-sm teacher-fill__submit" type="button" data-action="teacher-submit"' + (answered ? ' hidden' : ' disabled') + '>提交答案</button>' +
        '</div>' +
        '<p class="teacher-fill__hint">只需填写空白处；书名号、空格和常见标点会自动忽略。</p>' +
      '</div>';
    }
    let feedback = '';
    if (answered) {
      const your = isSingle ? (selected + '. ' + teacherOptionText(q, selected)) : answered.response;
      feedback = '<div class="quiz-feedback' + (isCorrect ? '' : ' is-wrong') + '" role="status">' +
        '<strong>' + (isCorrect ? '答对了，这个印象留住了。' : '答错了，看看解析再记一次。') + '</strong>' +
        '<p><strong>你的答案：</strong>' + esc(your) + '</p>' +
        '<p><strong>参考答案：</strong>' + esc(teacherReference(q)) + '</p>' +
        '<p>' + esc(q.explain) + '</p>' +
        (q.note ? '<p class="teacher-note"><strong>口径提示：</strong>' + esc(q.note) + '</p>' : '') +
        '<div class="quiz-feedback__actions">' +
          '<button class="feedback-card-link" type="button" data-teacher-home>退出这套题</button>' +
          '<button class="btn btn-primary btn-sm" type="button" data-action="teacher-next">' + (TEACHER.index === n - 1 ? '查看结果' : '下一题') + '<span class="arrow" aria-hidden="true">→</span></button>' +
        '</div>' +
      '</div>';
    }
    return '' +
      '<section class="quiz-shell view-enter">' +
        '<header class="view-head"><p class="eyebrow">Final exercise · 老师期末练习题</p><h1>期末练习题</h1></header>' +
        '<div class="quiz-progress-row"><span>第 <b>' + (TEACHER.index + 1) + '</b> / ' + n + ' 题</span><span>独立题库 · ' + esc(teacherScopeLabel(TEACHER.scope)) + '</span><span class="quiz-timer" id="teacher-timer" aria-label="本轮用时">用时 <b>' + formatQuizDuration(teacherElapsedMs()) + '</b></span></div>' +
        '<div class="quiz-progress-track" aria-hidden="true"><i style="width:' + pct + '%"></i></div>' +
        '<article class="quiz-card">' +
          '<div class="quiz-question-meta"><span>' + esc(q.type) + ' · ' + (q.points || 0) + ' 分</span><span>不混入原来的 ' + DATA.quiz.length + ' 题</span></div>' +
          '<h2 class="quiz-prompt">' + esc(q.stem) + '</h2>' +
          body + feedback +
        '</article>' +
        '<p class="key-tip" style="margin-top:22px">只在这套题内计分，不改变原来的记忆小测。</p>' +
      '</section>';
  }

  function renderTeacherResult() {
    const total = TEACHER.lastTotal || TEACHER.items.length || 1;
    const score = TEACHER.lastScore || 0;
    const points = TEACHER.lastPoints || 0;
    const totalPoints = TEACHER.lastTotalPoints || 0;
    const pct = Math.round((score / total) * 100);
    let title;
    let copy;
    if (pct >= 90) { title = '老师这套题，答得很稳。'; copy = '大部分题都对上了。把错的几道再读一遍解析，整套就收下了。'; }
    else if (pct >= 70) { title = '已经很有印象了。'; copy = '大部分题都答对了。看一眼错题解析，再回对应的学习卡读一遍，会更稳。'; }
    else if (pct >= 50) { title = '先混个脸熟，再走一圈。'; copy = '这套题单列练习就是为了找漏洞。把错题解析读一遍，再重做本组或只练错题。'; }
    else { title = '别急，先把错题弄懂。'; copy = '先看错题解析，再回原来的学习卡补印象；这套老师题随时可以重新开始。'; }
    const wrong = TEACHER.items.map(function (q, i) {
      const a = TEACHER.answers[i];
      return a && !a.correct ? { q: q, a: a } : null;
    }).filter(Boolean);
    const wrongHtml = wrong.length ? '<div class="wrong-list"><div class="wrong-head"><h2>这几道，再看一眼解析</h2><span>老师题里的错题，不混入原小测错题</span></div>' + wrong.map(function (item) {
      const q = item.q;
      return '<article class="wrong-item">' +
        '<h3>' + esc(q.stem) + '</h3>' +
        '<p><span class="wrong-label">你的答案：</span>' + esc(item.a.response) + '</p>' +
        '<p><span class="right-label">参考答案：</span>' + esc(teacherReference(q)) + '</p>' +
        '<p>' + esc(q.explain) + '</p>' +
        (q.note ? '<p class="teacher-note"><strong>口径提示：</strong>' + esc(q.note) + '</p>' : '') +
      '</article>';
    }).join('') + '</div>' : '';
    return '' +
      '<section class="quiz-shell view-enter">' +
        '<header class="view-head"><p class="eyebrow">Final exercise · 本轮结果</p><h1>老师这套题，练完了。</h1></header>' +
        '<div class="quiz-result">' +
          '<div class="result-layout">' +
            '<div class="score-ring" style="--score:' + pct + ';--ring-color:' + (pct >= 60 ? 'var(--green)' : 'var(--red)') + '" role="img" aria-label="正确率 ' + pct + '%"><div class="score-ring__inside"><strong>' + pct + '<small>%</small></strong><span>本轮正确率</span></div></div>' +
            '<div class="result-copy"><h1>' + title + '</h1><p>你答对了 <strong>' + score + ' / ' + total + '</strong> 题，得分 <strong>' + points + ' / ' + totalPoints + '</strong> 分。' + copy + '</p><p class="quiz-result-time">总用时 <b>' + formatQuizDuration(TEACHER.elapsedMs || 0) + '</b></p></div>' +
          '</div>' +
          '<div class="result-actions">' +
            (wrong.length ? '<button class="btn btn-primary" type="button" data-teacher-start="wrong">只重做错题 · ' + wrong.length + ' 题<span class="arrow" aria-hidden="true">→</span></button>' : '') +
            '<button class="btn ' + (wrong.length ? 'btn-secondary' : 'btn-primary') + '" type="button" data-teacher-start="' + esc(TEACHER.baseScope) + '">重做本组</button>' +
            '<button class="btn btn-secondary" type="button" data-teacher-home>重新选范围</button>' +
            '<button class="btn btn-secondary" type="button" data-nav="quiz">返回记忆小测</button>' +
          '</div>' +
          wrongHtml +
        '</div>' +
      '</section>';
  }

  function renderTeacherPage() {
    if (!EXERCISE_QUESTIONS.length) return renderQuizWelcome();
    if (TEACHER.stage === 'active' && TEACHER.items.length) return renderTeacherActive();
    if (TEACHER.stage === 'result') return renderTeacherResult();
    return renderTeacherWelcome();
  }

  function paintTeacher(scrollTop) {
    main.innerHTML = renderTeacherPage() + footerHtml();
    syncQuizClock();
    updateHeader();
    updateNav('quiz');
    if (scrollTop) window.scrollTo(0, 0);
  }

  /* ---------------- router ---------------- */
  let lastRenderedKey = null;

  function renderRoute() {
    const route = parseRoute();
    if (route.view !== 'learn') ui.returnTo = '';
    if (route.view !== 'atlas') ui.picking = false;
    document.body.classList.toggle('quiz-active', route.view === 'quiz' && route.a !== 'teacher' && QUIZ.stage === 'active');
    const backLink = document.querySelector('.site-back-link');
    if (backLink) backLink.hidden = route.view !== 'home';
    const key = location.hash || '#home';
    let html = '';
    let docTitle = DATA.meta.title;

    if (route.view === 'learn') {
      const deck = ['core', 'all', 'review', 'custom'].indexOf(route.a) !== -1 ? route.a : 'core';
      html = renderLearn(deck, route.b);
      docTitle = '学习卡片 · ' + DATA.meta.title;
    } else if (route.view === 'finish') {
      html = renderFinish(route.a || 'core');
      docTitle = '阶段小结 · ' + DATA.meta.title;
    } else if (route.view === 'atlas') {
      if (ERA_BY_ID.has(route.a)) ui.atlas.era = route.a;
      html = renderAtlas();
      docTitle = '全图鉴 · ' + DATA.meta.title;
    } else if (route.view === 'timeline') {
      html = renderTimeline();
      docTitle = ((UI.timeline || {}).docTitle || '课程地图') + ' · ' + DATA.meta.title;
    } else if (route.view === 'quiz') {
      if (route.a === 'teacher') {
        html = renderTeacherPage();
        docTitle = '期末练习题 · ' + DATA.meta.title;
      } else {
        html = renderQuizPage();
        docTitle = '记忆小测 · ' + DATA.meta.title;
      }
    } else {
      html = renderHome();
      docTitle = DATA.meta.title;
    }

    main.innerHTML = html + footerHtml();
    document.body.classList.toggle('reading-active', route.view === 'learn' && !!main.querySelector('.study-reading .study-card'));
    updateHeader();
    updateNav(route.view);
    document.title = docTitle;

    if (route.view === 'atlas') refreshAtlas();

    if (key !== lastRenderedKey) {
      window.scrollTo(0, 0);
      lastRenderedKey = key;
    }
    if (route.view === 'atlas' && ui.restoreAtlas) {
      ui.restoreAtlas = false;
      const targetY = ui.atlasScroll || 0;
      window.requestAnimationFrame(function () { window.scrollTo(0, targetY); });
    }
  }

  function handleReset() {
    const ok = window.confirm('确定清空全部学习进度和小测记录吗？这个操作不能撤销。');
    if (!ok) return;
    state = freshState();
    try { localStorage.removeItem(STORAGE_KEY); } catch (err) { /* ignore */ }
    try { localStorage.removeItem(STORAGE_KEY + ':picked'); } catch (err) { /* ignore */ }
    QUIZ.stage = 'welcome'; QUIZ.era = null; QUIZ.items = []; QUIZ.answers = []; QUIZ.wrongIds = []; QUIZ.index = 0; QUIZ.selected = null; QUIZ.startedAt = 0; QUIZ.elapsedMs = 0; syncQuizClock();
    resetTeacher();
    ui.picked = [];
    ui.picking = false;
    resetAtlasFilters();
    updateHeader();
    showToast('学习进度已清空。');
    go('home');
  }

  document.addEventListener('click', function (event) {
    const target = event.target;
    if (!(target instanceof Element)) return;

    const nav = target.closest('[data-nav]');
    if (nav) { navigate(nav.getAttribute('data-nav')); return; }

    const eraOpen = target.closest('[data-era-open]');
    if (eraOpen) {
      resetAtlasFilters();
      ui.atlas.era = eraOpen.getAttribute('data-era-open');
      go('atlas/' + ui.atlas.era);
      return;
    }

    const tlJump = target.closest('[data-tl-jump]');
    if (tlJump) {
      const section = document.getElementById(tlJump.getAttribute('data-tl-jump'));
      if (section) section.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }

    const open = target.closest('[data-open-card]');
    if (open) {
      if (ui.picking && open.classList.contains('atlas-card')) {
        const pickId = open.getAttribute('data-open-card');
        const at = ui.picked.indexOf(pickId);
        if (at >= 0) ui.picked.splice(at, 1); else ui.picked.push(pickId);
        savePicked();
        refreshAtlas();
        return;
      }
      const fromAtlas = open.classList.contains('atlas-card');
      if (fromAtlas) ui.atlasScroll = window.scrollY;
      openCard(open.getAttribute('data-open-card'), open.getAttribute('data-deck') || 'all', fromAtlas);
      return;
    }

    const deckBtn = target.closest('[data-open-deck]');
    if (deckBtn) {
      const deck = deckBtn.getAttribute('data-open-deck');
      if (deck === 'custom' && !getDeck('custom').length) { showToast('先在“全图鉴”里选几张卡片。'); return; }
      if (deck === 'review' && !reviewCards().length) go('finish/review');
      else go('learn/' + (['core', 'all', 'review', 'custom'].indexOf(deck) !== -1 ? deck : 'core'));
      return;
    }

    const kindBtn = target.closest('[data-atlas-kind]');
    if (kindBtn) {
      ui.atlas.kind = kindBtn.getAttribute('data-atlas-kind');
      refreshAtlas();
      return;
    }

    const eraBtn = target.closest('[data-atlas-era]');
    if (eraBtn) {
      ui.atlas.era = eraBtn.getAttribute('data-atlas-era');
      refreshAtlas();
      return;
    }

    const coreBtn = target.closest('[data-atlas-core]');
    if (coreBtn) {
      ui.atlas.coreOnly = !ui.atlas.coreOnly;
      refreshAtlas();
      return;
    }

    const importantBtn = target.closest('[data-atlas-important]');
    if (importantBtn) {
      ui.atlas.importantOnly = !ui.atlas.importantOnly;
      refreshAtlas();
      return;
    }

    const topBtn = target.closest('[data-atlas-top]');
    if (topBtn) {
      ui.atlas.topOnly = !ui.atlas.topOnly;
      refreshAtlas();
      return;
    }

    const quizStart = target.closest('[data-quiz-start]');
    if (quizStart) {
      startQuiz(quizStart.getAttribute('data-quiz-start'), quizStart.getAttribute('data-quiz-era') || null);
      return;
    }

    const quizAnswer = target.closest('[data-quiz-answer]');
    if (quizAnswer) {
      answerQuiz(quizAnswer.getAttribute('data-quiz-answer'));
      return;
    }

    const teacherOpen = target.closest('[data-teacher-open]');
    if (teacherOpen) {
      resetTeacher();
      go('quiz/teacher');
      return;
    }

    const teacherStart = target.closest('[data-teacher-start]');
    if (teacherStart) {
      startTeacher(teacherStart.getAttribute('data-teacher-start'));
      return;
    }

    const teacherChoice = target.closest('[data-teacher-choice]');
    if (teacherChoice) {
      answerTeacherChoice(teacherChoice.getAttribute('data-teacher-choice'));
      return;
    }

    const teacherHome = target.closest('[data-teacher-home]');
    if (teacherHome) {
      resetTeacher();
      go('quiz/teacher');
      return;
    }

    const action = target.closest('[data-action]');
    if (!action) return;
    const name = action.getAttribute('data-action');

    if (name === 'atlas-pick-mode') {
      ui.picking = !ui.picking;
      refreshAtlas();
    } else if (name === 'atlas-pick-all') {
      const visible = CARDS.filter(atlasMatches);
      if (!visible.length) return;
      const allVisiblePicked = visible.every(function (c) { return ui.picked.indexOf(c.id) !== -1; });
      if (allVisiblePicked) {
        ui.picked = ui.picked.filter(function (id) { return !visible.some(function (c) { return c.id === id; }); });
        showToast('已取消当前筛选的全选。');
      } else {
        visible.forEach(function (c) { if (ui.picked.indexOf(c.id) === -1) ui.picked.push(c.id); });
        ui.picking = true;
        showToast('已全选当前 ' + visible.length + ' 张卡片。');
      }
      savePicked();
      refreshAtlas();
    } else if (name === 'atlas-pick-clear') {
      ui.picked = [];
      savePicked();
      refreshAtlas();
    } else if (name === 'atlas-pick-read') {
      const picked = getDeck('custom');
      if (!picked.length) return;
      ui.picking = false;
      ui.atlasScroll = window.scrollY;
      ui.returnTo = 'atlas';
      go('learn/custom/' + picked[0].id);
    } else if (name === 'card-prev') {
      stepCard(action.getAttribute('data-deck'), action.getAttribute('data-card'), -1);
    } else if (name === 'card-next') {
      stepCard(action.getAttribute('data-deck'), action.getAttribute('data-card'), 1);
    } else if (name === 'study-exit') {
      if (ui.returnTo === 'atlas') {
        ui.returnTo = '';
        ui.restoreAtlas = true;
        go('atlas');
      } else {
        go('home');
      }
    } else if (name === 'mark') {
      markAndAdvance(action.getAttribute('data-deck'), action.getAttribute('data-card'), action.getAttribute('data-rating'));
    } else if (name === 'skip') {
      skipCard(action.getAttribute('data-deck'), action.getAttribute('data-card'));
    } else if (name === 'quiz-next') {
      nextQuiz();
    } else if (name === 'quiz-home') {
      resetQuizHome(true);
    } else if (name === 'teacher-submit') {
      submitTeacher();
    } else if (name === 'teacher-next') {
      nextTeacher();
    } else if (name === 'atlas-reset') {
      resetAtlasFilters();
      const input = document.getElementById('atlas-search');
      if (input) input.value = '';
      refreshAtlas();
    } else if (name === 'atlas-clear') {
      ui.atlas.query = '';
      const input = document.getElementById('atlas-search');
      if (input) { input.value = ''; input.focus(); }
      refreshAtlas();
    } else if (name === 'reset') {
      handleReset();
    }
  });

  document.addEventListener('input', function (event) {
    const target = event.target;
    if (target instanceof HTMLInputElement && target.id === 'atlas-search') {
      ui.atlas.query = target.value;
      refreshAtlas();
    } else if (target instanceof HTMLInputElement && target.id === 'teacher-fill-input') {
      TEACHER.response = target.value;
      const btn = document.querySelector('[data-action="teacher-submit"]');
      if (btn) btn.disabled = !target.value.trim() || !!TEACHER.answered;
    }
  });

  document.addEventListener('keydown', function (event) {
    if (event.key === 'Enter' && event.target instanceof HTMLInputElement && event.target.id === 'teacher-fill-input') {
      event.preventDefault();
      submitTeacher();
    }
  });

  document.addEventListener('keydown', function (event) {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const target = event.target;
    if (target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))) return;
    if (!document.body.classList.contains('quiz-active') && document.body.classList.contains('reading-active')) {
      const shell = main.querySelector('.study-reading');
      if (!shell) return;
      const deck = shell.getAttribute('data-deck');
      const cardId = shell.getAttribute('data-card');
      if (event.key === 'ArrowLeft') { event.preventDefault(); stepCard(deck, cardId, -1); return; }
      if (event.key === 'ArrowRight') { event.preventDefault(); stepCard(deck, cardId, 1); return; }
      if (event.key === '1' || event.key === '2') {
        event.preventDefault();
        markAndAdvance(deck, cardId, event.key === '1' ? 'review' : 'known');
        return;
      }
      return;
    }
    if (!document.body.classList.contains('quiz-active')) return;
    if (QUIZ.stage !== 'active') return;
    if (QUIZ.selected === null) {
      const key = String(event.key || '').toLowerCase();
      const index = { '1': 0, '2': 1, '3': 2, '4': 3, 'a': 0, 'b': 1, 'c': 2, 'd': 3 }[key];
      if (index === undefined) return;
      const q = QUIZ.items[QUIZ.index];
      if (!q || q.options[index] === undefined) return;
      event.preventDefault();
      answerQuiz(q.options[index]);
      const nextBtn = main.querySelector('[data-action="quiz-next"]');
      if (nextBtn) { try { nextBtn.focus({ preventScroll: true }); } catch (err) { nextBtn.focus(); } }
      return;
    }
    if (event.key === 'Enter') {
      const nextControl = target instanceof Element ? target.closest('[data-action="quiz-next"]') : null;
      const interactive = target instanceof Element ? target.closest('button, a, input, textarea, select, summary, [contenteditable="true"]') : null;
      if (interactive && !nextControl) return;
      event.preventDefault();
      nextQuiz();
    }
  });

  window.addEventListener('hashchange', renderRoute);

  updateHeader();
  renderRoute();
})();
