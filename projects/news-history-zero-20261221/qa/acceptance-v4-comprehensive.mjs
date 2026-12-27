import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('C:/Users/LuoYun/AppData/Roaming/npm/node_modules/playwright');
const DATA = require('../src/data.js');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const target = path.join(root, 'dist', '中国新闻史-零基础识人识事-全面版-老师手记重点版.html');
const v3ComprehensiveTarget = path.join(root, 'dist', '中国新闻史-零基础识人识事-全面版-增补版.html');
const v3MobileTarget = path.join(root, 'dist', '中国新闻史-手机离线版-增补版.html');
const previousTarget = path.join(root, 'dist', '中国新闻史-零基础识人识事-全面版.html');
const oldMobileTarget = path.join(root, 'dist', '中国新闻史-手机离线版.html');
const oldTarget = path.join(root, 'dist', '中国新闻史-零基础识人识事.html');
const url = pathToFileURL(target).href;
const results = [];
const browserErrors = [];
const externalRequests = [];
const STORAGE_KEY = 'news-history-zero-2026-v1';
const CORE_COUNT = DATA.cards.filter(c => c.level === 'core').length;
const MORE_COUNT = DATA.cards.filter(c => c.level === 'more').length;

const browser = await chromium.launch({ headless: true });

async function fresh(viewport = { width: 1440, height: 1000 }) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1, offline: true });
  const page = await context.newPage();
  page.on('pageerror', err => browserErrors.push(err.message));
  page.on('console', msg => { if (msg.type() === 'error') browserErrors.push(msg.text()); });
  page.on('request', req => { if (/^https?:/i.test(req.url())) externalRequests.push(req.url()); });
  return { context, page };
}

async function open(page, hash = '#home') {
  await page.goto(url + hash, { waitUntil: 'load' });
  await page.waitForTimeout(120);
}

async function waitHash(page, hash) {
  await page.waitForFunction(h => location.hash === h, hash, { timeout: 4000 });
  await page.waitForTimeout(80);
}

async function test(name, fn) {
  try {
    await fn();
    results.push({ name, ok: true });
    console.log('PASS', name);
  } catch (err) {
    results.push({ name, ok: false, error: err.message });
    console.log('FAIL', name, '-', err.message);
  }
}

await test('版本保留：旧版 48 卡文件仍在且哈希未变', async () => {
  assert.equal(fs.existsSync(oldTarget), true);
  const hash = crypto.createHash('sha256').update(fs.readFileSync(oldTarget)).digest('hex').toUpperCase();
  assert.equal(hash, '092ABF8C9AA876D1BE3E7A99719BB0BD9A2C6E53FFF022D0732C1D07DFF68727');
  const prevHash = crypto.createHash('sha256').update(fs.readFileSync(previousTarget)).digest('hex').toUpperCase();
  assert.equal(prevHash, 'AF15B0A97B7A56850D29C8E89BE8B1EDF82342A863B52202BD0DD8DA2778385D');
  const mobHash = crypto.createHash('sha256').update(fs.readFileSync(oldMobileTarget)).digest('hex').toUpperCase();
  assert.equal(mobHash, 'EF57E4F5A3F94964AA74AB32C0313C284BC65CA0D991F9267AAB8DF540935E68');
  assert.equal(crypto.createHash('sha256').update(fs.readFileSync(v3ComprehensiveTarget)).digest('hex').toUpperCase(), 'BFF8EEB75DABE0D2B9E6EEECB7C3100F8776BD6110B17EEC47AD83972DBBBEAB');
  assert.equal(crypto.createHash('sha256').update(fs.readFileSync(v3MobileTarget)).digest('hex').toUpperCase(), 'B00F7252EBC45A5E8FE8D2F4CED08E220BB8E00CD977ABEE59818A69FD1D4E10');
});

await test('内容校验：卡片、题库、答案与覆盖关系', async () => {
  assert.equal(DATA.cards.length, 92);
  assert.equal(CORE_COUNT, 49);
  assert.equal(MORE_COUNT, 43);
  assert.equal(DATA.quiz.length, 190);
  assert.equal(DATA.cards.filter(c => c.important).length, 24);
  for (const c of DATA.cards.filter(c => c.important)) assert.ok(Array.isArray(c.teacherNote) && c.teacherNote.length > 0, '老师手记：' + c.id);
  assert.equal(new Set(DATA.cards.map(c => c.id)).size, DATA.cards.length);
  assert.equal(new Set(DATA.quiz.map(q => q.id)).size, DATA.quiz.length);
  for (const card of DATA.cards) {
    assert.ok(card.points.length === 3 && card.memory.length >= 2, '完整卡片字段：' + card.id);
    assert.ok(DATA.quiz.some(q => q.card === card.id), '每张卡至少一道题：' + card.id);
    for (const rel of card.related || []) assert.ok(DATA.cards.some(c => c.id === rel), 'related 有效：' + card.id + '→' + rel);
  }
  for (const q of DATA.quiz) {
    assert.equal(q.options.length, 4, q.id);
    assert.equal(new Set(q.options).size, 4, q.id);
    assert.ok(q.options.includes(q.answer), q.id);
    assert.ok(DATA.cards.some(c => c.id === q.card), '题目的卡片有效：' + q.id);
  }
  for (let i = 1; i <= 190; i += 1) assert.ok(DATA.quiz.some(q => q.id === 'q' + String(i).padStart(2, '0')), '题号连续：q' + i);
});

await test('首页：首次打开、离线字体与统计', async () => {
  const { context, page } = await fresh();
  try {
    await open(page, '#home');
    assert.match(await page.locator('.hero h1').innerText(), /先认识人，\s*再读懂事。/);
    assert.equal(await page.locator('.era-item').count(), 8);
    assert.equal(await page.locator('.pick').count(), 3);
    assert.equal(await page.locator('#progress-num').innerText(), '0');
    assert.equal(await page.locator('#progress-total').innerText(), String(CORE_COUNT));
    assert.equal(await page.locator('.feature-name').innerText(), '王韬');
    assert.match(await page.locator('.hero-cta .btn-primary').innerText(), /从第一张开始/);
    await page.evaluate(() => document.fonts.ready);
    const font = await page.evaluate(() => ({
      check: document.fonts.check('16px "JH Serif"'),
      status: document.fonts.status,
      faces: Array.from(document.fonts).map(f => f.family)
    }));
    assert.equal(font.check, true, 'JH Serif should load');
    assert.equal(font.faces.includes('JH Serif'), true);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true);
  } finally { await context.close(); }
});

await test('学习：开始学习、会了/再看一眼、刷新保留、清空待复习', async () => {
  const { context, page } = await fresh();
  try {
    await open(page, '#home');
    await page.locator('.hero-cta .btn-primary').click();
    await waitHash(page, '#learn/core/jinzou');
    assert.equal(await page.locator('.study-title').innerText(), '进奏院状与开元杂报');
    assert.equal(await page.locator('.point').count(), 3);
    assert.ok(await page.locator('.memory-list li').count() >= 2);
    assert.match(await page.locator('.study-foot').innerText(), /资料定位/);
    await page.locator('[data-action="mark"][data-rating="known"]').click();
    await waitHash(page, '#learn/core/dingben');
    assert.equal(await page.locator('.study-title').innerText(), '定本制度与小报');
    assert.equal(await page.locator('#progress-num').innerText(), '1');
    let saved = await page.evaluate(k => JSON.parse(localStorage.getItem(k)), STORAGE_KEY);
    assert.deepEqual(saved.seen, ['jinzou']);
    assert.equal(saved.impression.jinzou, 'known');
    await page.reload({ waitUntil: 'load' });
    await page.waitForTimeout(120);
    assert.equal(await page.locator('.study-title').innerText(), '定本制度与小报');
    assert.equal(await page.locator('#progress-num').innerText(), '1');
    await page.locator('[data-action="mark"][data-rating="review"]').click();
    await waitHash(page, '#learn/core/chashisu');
    assert.equal(await page.locator('.study-title').innerText(), '《察世俗每月统记传》');
    assert.equal(await page.locator('#progress-num').innerText(), '2');
    saved = await page.evaluate(k => JSON.parse(localStorage.getItem(k)), STORAGE_KEY);
    assert.equal(saved.impression.dingben, 'review');
    await page.locator('.deck-tab[data-open-deck="review"]').click();
    await waitHash(page, '#learn/review');
    assert.equal(await page.locator('.study-title').innerText(), '定本制度与小报');
    await page.locator('[data-action="mark"][data-rating="known"]').click();
    await waitHash(page, '#finish/review');
    assert.match(await page.locator('.finish-card h1').innerText(), /已经清空了/);
    saved = await page.evaluate(k => JSON.parse(localStorage.getItem(k)), STORAGE_KEY);
    assert.equal(saved.impression.dingben, 'known');
  } finally { await context.close(); }
});

await test('学习：跳过不记进度、自由翻阅、相关卡片跳转', async () => {
  const { context, page } = await fresh();
  try {
    await open(page, '#learn/core/wangtao');
    assert.equal(await page.locator('.study-title').innerText(), '王韬与《循环日报》');
    assert.match(await page.locator('.study-meta').innerText(), /人物/);
    assert.equal(await page.locator('#progress-num').innerText(), '0');
    await page.locator('[data-action="skip"]').click();
    await waitHash(page, '#learn/core/liangqichao');
    assert.equal(await page.locator('.study-title').innerText(), '梁启超的新闻思想');
    assert.equal(await page.locator('#progress-num').innerText(), '0');
    await page.goto(url + '#learn/core/wangtao', { waitUntil: 'load' });
    await page.waitForTimeout(100);
    await page.locator('.related-chip', { hasText: '梁启超' }).click();
    await waitHash(page, '#learn/core/liangqichao');
    await page.locator('.deck-tab[data-open-deck="all"]').first().click();
    await waitHash(page, '#learn/all');
    assert.equal(await page.locator('.study-title').innerText(), '进奏院状与开元杂报');
    await page.locator('[data-action="mark"][data-rating="known"]').click();
    await waitHash(page, '#learn/all/dunhuang');
    assert.equal(await page.locator('.study-title').innerText(), '敦煌进奏院状：两件实物');
    assert.equal(await page.locator('#progress-num').innerText(), '1');
  } finally { await context.close(); }
});

await test('图鉴：筛选、搜索、空状态、清空与首页时代入口', async () => {
  const { context, page } = await fresh();
  try {
    await open(page, '#atlas');
    assert.equal(await page.locator('.atlas-card').count(), DATA.cards.length);
    assert.match(await page.locator('#atlas-count').innerText(), new RegExp(String(DATA.cards.length)));
    await page.locator('#atlas-search').fill('四不');
    assert.ok(await page.locator('.atlas-card').count() >= 1);
    assert.match(await page.locator('.atlas-card').first().innerText(), /张季鸾/);
    await page.locator('#atlas-clear').click();
    assert.equal(await page.locator('#atlas-search').inputValue(), '');
    assert.equal(await page.locator('.atlas-card').count(), DATA.cards.length);
    await page.locator('#atlas-search').fill('完全不存在的一个词xyz');
    assert.equal(await page.locator('.atlas-card').count(), 0);
    assert.equal(await page.locator('.empty-state').count(), 1);
    await page.locator('.empty-state [data-action="atlas-reset"]').click();
    assert.equal(await page.locator('.atlas-card').count(), DATA.cards.length);
    await page.locator('[data-atlas-kind="person"]').click();
    const personCount = DATA.cards.filter(c => c.kind === 'person').length;
    assert.equal(await page.locator('.atlas-card').count(), personCount);
    await page.locator('[data-atlas-core]').click();
    assert.equal(await page.locator('.atlas-card').count(), DATA.cards.filter(c => c.kind === 'person' && c.level === 'core').length);
    await page.locator('[data-action="atlas-reset"]').click();
    await page.locator('[data-atlas-era="foreign"]').click();
    const foreignCount = DATA.cards.filter(c => c.era === 'foreign').length;
    assert.equal(await page.locator('.atlas-card').count(), foreignCount);
    await page.locator('.atlas-card').first().click();
    await waitHash(page, '#learn/all/chashisu');
    assert.equal(await page.locator('.study-title').innerText(), '《察世俗每月统记传》');
    await open(page, '#home');
    await page.locator('.era-item[data-era-open="foreign"]').click();
    await waitHash(page, '#atlas/foreign');
    assert.equal(await page.locator('.atlas-card').count(), foreignCount);
    assert.equal(await page.locator('[data-atlas-era="foreign"]').getAttribute('aria-pressed'), 'true');
  } finally { await context.close(); }
});

await test('时间线：六段、全部卡片、跳转与进入学习', async () => {
  const { context, page } = await fresh();
  try {
    await open(page, '#timeline');
    assert.equal(await page.locator('.tl-era').count(), 8);
    assert.equal(await page.locator('.tl-card').count(), DATA.cards.length);
    await page.locator('[data-tl-jump="era-war"]').click();
    await page.waitForFunction(() => {
      const top = document.querySelector('#era-war').getBoundingClientRect().top;
      return top >= 0 && top < 300;
    }, { timeout: 6000 });
    const top = await page.locator('#era-war').evaluate(el => el.getBoundingClientRect().top);
    assert.ok(top >= 0 && top < 300, 'war era should be scrolled near top, got ' + top);
    await page.locator('.tl-card[data-open-card="snow"]').click();
    await waitHash(page, '#learn/all/snow');
    assert.equal(await page.locator('.study-title').innerText(), '埃德加·斯诺');
  } finally { await context.close(); }
});

await test('小测：全部题目作答、满分结果、重置进度', async () => {
  const { context, page } = await fresh();
  try {
    await open(page, '#quiz');
    assert.match(await page.locator('.quiz-intro').innerText(), new RegExp('全部 ' + DATA.quiz.length + ' 题'));
    await page.locator('[data-quiz-start="all"]').click();
    for (let i = 0; i < DATA.quiz.length; i += 1) {
      const prompt = await page.locator('.quiz-prompt').innerText();
      const q = DATA.quiz.find(item => item.prompt === prompt);
      assert.ok(q, 'question should exist: ' + prompt);
      const options = await page.locator('.quiz-option').allInnerTexts();
      const idx = options.findIndex(t => t.includes(q.answer));
      assert.ok(idx >= 0, 'answer option should be visible');
      await page.locator('.quiz-option').nth(idx).click();
      assert.equal(await page.locator('.quiz-feedback').count(), 1);
      assert.equal(await page.locator('.quiz-feedback.is-wrong').count(), 0);
      assert.match(await page.locator('.quiz-feedback strong').innerText(), /答对了/);
      await page.locator('[data-action="quiz-next"]').click();
    }
    assert.match(await page.locator('.score-ring').getAttribute('aria-label'), /100%/);
    assert.match(await page.locator('.result-copy h1').innerText(), /记得很牢/);
    assert.equal(await page.locator('.wrong-item').count(), 0);
    let saved = await page.evaluate(k => JSON.parse(localStorage.getItem(k)), STORAGE_KEY);
    assert.equal(saved.quizBestPct, 100);
    assert.equal(saved.quizRounds, 1);
    page.once('dialog', d => d.accept());
    await page.locator('.footer-reset [data-action="reset"]').click();
    await waitHash(page, '#home');
    assert.equal(await page.locator('#progress-num').innerText(), '0');
    saved = await page.evaluate(k => localStorage.getItem(k), STORAGE_KEY);
    assert.equal(saved, null);
  } finally { await context.close(); }
});

await test('小测：错题反馈、回看卡片、只练错题', async () => {
  const { context, page } = await fresh();
  try {
    await open(page, '#quiz');
    await page.locator('[data-quiz-start="random"]').click();
    assert.match(await page.locator('.quiz-progress-row').innerText(), /第 1 \/ 10 题/);
    let firstWrongQ;
    for (let i = 0; i < 10; i += 1) {
      const prompt = await page.locator('.quiz-prompt').innerText();
      const q = DATA.quiz.find(item => item.prompt === prompt);
      assert.ok(q);
      if (i === 0) firstWrongQ = q;
      const options = await page.locator('.quiz-option').allInnerTexts();
      const idx = options.findIndex(t => !t.includes(q.answer));
      await page.locator('.quiz-option').nth(idx).click();
      assert.equal(await page.locator('.quiz-feedback.is-wrong').count(), 1);
      if (i === 0) {
        assert.match(await page.locator('.quiz-feedback strong').innerText(), /没关系/);
        await page.locator('.feedback-card-link').click();
        await waitHash(page, '#learn/all/' + q.card);
        assert.ok((await page.locator('.study-title').innerText()).length > 0);
        await page.goBack();
        await waitHash(page, '#quiz');
        assert.equal(await page.locator('.quiz-feedback.is-wrong').count(), 1, 'active quiz should be preserved');
      }
      await page.locator('[data-action="quiz-next"]').click();
    }
    assert.equal(await page.locator('.wrong-item').count(), 10);
    const wrongBtn = page.locator('[data-quiz-start="wrong"]');
    assert.equal(await wrongBtn.count(), 1);
    assert.match(await wrongBtn.innerText(), /只练错题 · 10 道/);
    await wrongBtn.click();
    assert.match(await page.locator('.quiz-progress-row').innerText(), /第 1 \/ 10 题/);
    assert.match(await page.locator('.quiz-progress-row').innerText(), /只练错题/);
    assert.equal(await page.locator('.quiz-option').count(), 4);
  } finally { await context.close(); }
});

await test('小测：随机 20 题与按时代专项练习', async () => {
  const { context, page } = await fresh();
  try {
    await open(page, '#quiz');
    assert.equal(await page.locator('.quiz-era-btn').count(), 8);
    for (const era of DATA.eras) {
      const expected = DATA.quiz.filter(q => DATA.cards.find(c => c.id === q.card).era === era.id).length;
      assert.match(await page.locator('.quiz-era-btn[data-quiz-era="' + era.id + '"]').innerText(), new RegExp(String(expected) + '\\s*题'));
    }
    await page.locator('[data-quiz-start="random20"]').click();
    assert.match(await page.locator('.quiz-progress-row').innerText(), /第 1 \/ 20 题/);
    assert.match(await page.locator('.quiz-progress-row').innerText(), /随机 20 题/);
    await page.reload({ waitUntil: 'load' });
    await page.waitForTimeout(120);
    await page.locator('[data-quiz-start="era"][data-quiz-era="reform"]').click();
    const reformCount = DATA.quiz.filter(q => DATA.cards.find(c => c.id === q.card).era === 'reform').length;
    assert.match(await page.locator('.quiz-progress-row').innerText(), new RegExp('第 1 / ' + reformCount + ' 题'));
    assert.match(await page.locator('.quiz-progress-row').innerText(), /专项 · 03 变法与革命/);
    assert.equal(await page.locator('.quiz-option').count(), 4);
  } finally { await context.close(); }
});

await test('完成状态与全部图鉴：核心全认后显示通关小结', async () => {
  const { context, page } = await fresh();
  try {
    const ids = DATA.cards.filter(c => c.level === 'core').map(c => c.id);
    await page.addInitScript(({ key, ids }) => {
      const impression = {};
      ids.forEach(id => { impression[id] = 'known'; });
      localStorage.setItem(key, JSON.stringify({ version: 1, seen: ids, impression, quizBestPct: 80, quizRounds: 2 }));
    }, { key: STORAGE_KEY, ids });
    await page.goto(url + '#learn/core', { waitUntil: 'load' });
    await page.waitForTimeout(100);
    assert.equal(await page.locator('.finish-card').count(), 1);
    assert.equal(await page.locator('.finish-seal').innerText(), '通关');
    assert.match(await page.locator('.finish-stats').innerText(), new RegExp(CORE_COUNT + '\\s*有印象'));
    assert.match(await page.locator('.finish-stats').innerText(), /80%/);
    assert.equal(await page.locator('#progress-num').innerText(), String(CORE_COUNT));
    await page.locator('.finish-actions [data-open-deck="all"]').click();
    await waitHash(page, '#learn/all');
    assert.equal(await page.locator('.study-title').innerText(), '进奏院状与开元杂报');
  } finally { await context.close(); }
});

await test('移动端 390px：八个核心页面无横向溢出', async () => {
  const { context, page } = await fresh({ width: 390, height: 844 });
  try {
    for (const hash of ['#home', '#learn/core/wangtao', '#learn/core/snow', '#atlas', '#timeline', '#quiz']) {
      await open(page, hash);
      const dims = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: innerWidth }));
      assert.ok(dims.sw <= dims.iw + 1, hash + ' overflow ' + JSON.stringify(dims));
    }
    await open(page, '#learn/core/wangtao');
    const visible = await page.evaluate(() => {
      const nav = document.querySelector('.bottom-nav').getBoundingClientRect();
      return getComputedStyle(document.querySelector('.bottom-nav')).display !== 'none' && nav.width > 300;
    });
    assert.equal(visible, true);
  } finally { await context.close(); }
});

await test('路由：无哈希默认首页、无效卡号回退到第一张、未知路由回首页', async () => {
  const { context, page } = await fresh();
  try {
    await open(page, '');
    assert.match(await page.locator('.hero h1').innerText(), /先认识人/);
    await page.goto(url + '#learn/core/not-a-real-card', { waitUntil: 'load' });
    await page.waitForTimeout(100);
    assert.equal(await page.locator('.study-title').innerText(), '进奏院状与开元杂报');
    await page.goto(url + '#not-a-view', { waitUntil: 'load' });
    await page.waitForTimeout(100);
    assert.equal(await page.locator('.era-item').count(), 8);
  } finally { await context.close(); }
});

await test('移动端 390px：全部学习卡均不横向溢出', async () => {
  const { context, page } = await fresh({ width: 390, height: 844 });
  try {
    await open(page, '#home');
    for (const card of DATA.cards) {
      await page.evaluate(id => { location.hash = 'learn/all/' + id; }, card.id);
      await page.waitForTimeout(35);
      const info = await page.evaluate(() => {
        const title = document.querySelector('.study-title');
        const cardEl = document.querySelector('.study-card');
        const doc = document.documentElement;
        return { sw: doc.scrollWidth, iw: innerWidth, title: title ? title.textContent : '', titleW: title ? title.getBoundingClientRect().width : 0, cardW: cardEl ? cardEl.getBoundingClientRect().width : 0 };
      });
      assert.equal(info.title.length > 0, true, 'card did not render: ' + card.id);
      assert.ok(info.sw <= info.iw + 1, card.id + ' horizontal overflow ' + JSON.stringify(info));
      assert.ok(info.titleW <= info.cardW + 1, card.id + ' title wider than card');
    }
  } finally { await context.close(); }
});


await test('增补版：两个新板块可筛选、新卡可学、新题可答', async () => {
  const { context, page } = await fresh();
  try {
    await open(page, '#atlas/privatepress');
    assert.equal(await page.locator('.atlas-card').count(), DATA.cards.filter(c => c.era === 'privatepress').length);
    await open(page, '#atlas/sprint');
    assert.equal(await page.locator('.atlas-card').count(), DATA.cards.filter(c => c.era === 'sprint').length);
    await open(page, '#learn/all/minying_overview');
    assert.match(await page.locator('.study-title').innerText(), /民营报业/);
    assert.equal(await page.locator('.point').count(), 3);
    await open(page, '#learn/all/answer_templates');
    assert.match(await page.locator('.study-title').innerText(), /答题模板/);
    assert.equal(await page.locator('.point').count(), 3);
    await open(page, '#quiz');
    await page.locator('[data-quiz-start="era"][data-quiz-era="sprint"]').click();
    const sprintQuiz = DATA.quiz.filter(q => DATA.cards.find(c => c.id === q.card).era === 'sprint').length;
    assert.match(await page.locator('.quiz-progress-row').innerText(), new RegExp('第 1 / ' + sprintQuiz + ' 题'));
    assert.match(await page.locator('.quiz-progress-row').innerText(), /专项 · 08 大题冲刺/);
    assert.equal(await page.locator('.quiz-option').count(), 4);
  } finally { await context.close(); }
});


await test('老师手记重点版：24 张重点卡带星标、手记与筛选，题库含新增 16 题', async () => {
  const { context, page } = await fresh();
  try {
    await open(page, '#home');
    assert.equal(await page.locator('.key-tip--teacher').count(), 1);
    assert.match(await page.locator('.key-tip--teacher').innerText(), /老师重点/);
    await open(page, '#atlas');
    assert.equal(await page.locator('.atlas-card .important-tag').count(), 24);
    assert.match(await page.locator('[data-atlas-important]').innerText(), /只看老师重点 · 24/);
    await page.locator('[data-atlas-important]').click();
    assert.equal(await page.locator('.atlas-card').count(), 24);
    assert.equal(await page.locator('[data-atlas-important]').getAttribute('aria-pressed'), 'true');
    await page.locator('#atlas-reset').click();
    assert.equal(await page.locator('.atlas-card').count(), DATA.cards.length);
    await page.locator('#atlas-search').fill('北平新闻专科学校');
    assert.ok(await page.locator('.atlas-card').count() >= 1);
    assert.match(await page.locator('.atlas-card').first().innerText(), /成舍我/);
    await open(page, '#learn/all/cheng_baoxi');
    assert.equal(await page.locator('.badge--important').count(), 1);
    assert.match(await page.locator('.teacher-note').innerText(), /北平新闻专科学校/);
    assert.ok(await page.locator('.teacher-note li').count() >= 3);
    await open(page, '#learn/all/shao');
    assert.match(await page.locator('.teacher-note').innerText(), /无产阶级新闻事业先驱/);
    await open(page, '#learn/all/huang_sprint');
    assert.match(await page.locator('.teacher-note').innerText(), /第一个职业记者/);
    await open(page, '#timeline');
    assert.equal(await page.locator('.tl-star').count(), 24);
    assert.equal(DATA.quiz.slice(-16).every(q => /^q1(7[5-9]|8[0-9]|90)$/.test(q.id)), true);
  } finally { await context.close(); }
});

const report = {
  generatedAt: new Date().toISOString(),
  file: target,
  bytes: fs.statSync(target).size,
  counts: { eras: DATA.eras.length, cards: DATA.cards.length, core: CORE_COUNT, more: MORE_COUNT, quiz: DATA.quiz.length },
  passed: results.filter(r => r.ok).length,
  total: results.length,
  results,
  browserErrors,
  externalRequests
};
fs.writeFileSync(path.join(root, 'qa', 'acceptance-v4-report.json'), JSON.stringify(report, null, 2), 'utf8');
await browser.close();
console.log(JSON.stringify({ passed: report.passed, total: report.total, browserErrors: browserErrors.length, externalRequests: externalRequests.length }, null, 2));
if (report.passed !== report.total) process.exitCode = 1;
