import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import { fileURLToPath, pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('C:/Users/LuoYun/AppData/Roaming/npm/node_modules/playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA = require(path.join(root, 'src', 'data.js'));
const uiText = fs.readFileSync(path.join(root, 'src', 'ui.js'), 'utf8');
const STORAGE_KEY = (uiText.match(/storageKey:\s*'([^']+)'/) || [])[1];
const target = path.join(root, 'dist', '新闻采访与写作-零基础会采会写-全面版-全文覆盖增强版.html');
const oldTarget = path.join(root, 'dist', '新闻采访与写作-零基础会采会写-全面版.html');
const url = pathToFileURL(target).href;
const results = [];
const browserErrors = [];
const externalRequests = [];
const CORE = DATA.cards.filter(c => c.level === 'core');
const MORE = DATA.cards.filter(c => c.level === 'more');
const CORE_COUNT = CORE.length;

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
  await page.waitForTimeout(140);
}
async function waitHash(page, hash) {
  await page.waitForFunction(h => location.hash === h, hash, { timeout: 5000 });
  await page.waitForTimeout(90);
}
async function test(name, fn) {
  try { await fn(); results.push({ name, ok: true }); console.log('PASS', name); }
  catch (err) { results.push({ name, ok: false, error: err.message }); console.log('FAIL', name, '-', err.message); }
}

await test('内容校验：卡片、题库、答案与覆盖关系', async () => {
  assert.ok(STORAGE_KEY, 'ui.js storageKey');
  assert.ok(DATA.cards.length >= 45, '至少 45 张卡，实际 ' + DATA.cards.length);
  assert.ok(DATA.quiz.length >= 70, '至少 70 道题，实际 ' + DATA.quiz.length);
  assert.equal(new Set(DATA.cards.map(c => c.id)).size, DATA.cards.length, '卡片 id 唯一');
  assert.equal(new Set(DATA.quiz.map(q => q.id)).size, DATA.quiz.length, '题号唯一');
  assert.equal(new Set(DATA.cards.map(c => c.title)).size, DATA.cards.length, '卡片标题唯一');
  for (const card of DATA.cards) {
    assert.equal(card.points.length, 3, '三点结构：' + card.id);
    assert.ok(card.memory.length >= 2 && card.memory.length <= 4, '记忆抓手 2–4 条：' + card.id);
    assert.ok(card.title && card.short && card.lead && card.source, '字段完整：' + card.id);
    assert.ok(DATA.eras.some(e => e.id === card.era), 'era 有效：' + card.id);
    assert.ok(DATA.meta.kindLabels && DATA.meta.kindLabels[card.kind], 'kind 有效：' + card.id);
    assert.ok(DATA.quiz.some(q => q.card === card.id), '每张卡至少一道题：' + card.id);
    for (const rel of card.related || []) assert.ok(DATA.cards.some(c => c.id === rel), 'related 有效：' + card.id + '→' + rel);
  }
  for (const q of DATA.quiz) {
    assert.equal(q.options.length, 4, q.id);
    assert.equal(new Set(q.options).size, 4, q.id);
    assert.ok(q.options.includes(q.answer), q.id);
    assert.ok(DATA.cards.some(c => c.id === q.card), '题目的卡片有效：' + q.id);
    assert.ok(q.prompt && q.explain, '题干与解释：' + q.id);
  }
  assert.ok(DATA.meta.kindLabels, 'meta.kindLabels');
});

await test('首页：首次打开、离线字体与统计', async () => {
  const { context, page } = await fresh();
  try {
    await open(page, '#home');
    assert.ok((await page.locator('.hero h1').innerText()).length > 4);
    assert.equal(await page.locator('.pick').count(), 3);
    assert.equal(await page.locator('#progress-num').innerText(), '0');
    assert.equal(await page.locator('#progress-total').innerText(), String(CORE_COUNT));
    assert.equal(await page.locator('.feature-name').innerText().then(t => t.length > 0), true);
    await page.evaluate(() => document.fonts.ready);
    const font = await page.evaluate(() => ({ check: document.fonts.check('16px "JH Serif"'), faces: Array.from(document.fonts).map(f => f.family) }));
    assert.equal(font.check, true, 'JH Serif should load');
    assert.equal(font.faces.includes('JH Serif'), true);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true);
    assert.equal(await page.locator('.era-item').count(), DATA.eras.length);
  } finally { await context.close(); }
});

await test('学习：开始学习、会了/再看一眼、刷新保留、清空待复习', async () => {
  const { context, page } = await fresh();
  try {
    await open(page, '#home');
    await page.locator('.hero-cta .btn-primary').click();
    await waitHash(page, '#learn/core/' + CORE[0].id);
    assert.equal(await page.locator('.study-title').innerText(), CORE[0].title);
    assert.equal(await page.locator('.point').count(), 3);
    assert.ok(await page.locator('.memory-list li').count() >= 2);
    assert.match(await page.locator('.study-foot').innerText(), /资料定位/);
    await page.locator('[data-action="mark"][data-rating="known"]').click();
    await waitHash(page, '#learn/core/' + CORE[1].id);
    assert.equal(await page.locator('.study-title').innerText(), CORE[1].title);
    assert.equal(await page.locator('#progress-num').innerText(), '1');
    let saved = await page.evaluate(k => JSON.parse(localStorage.getItem(k)), STORAGE_KEY);
    assert.deepEqual(saved.seen, [CORE[0].id]);
    assert.equal(saved.impression[CORE[0].id], 'known');
    await page.reload({ waitUntil: 'load' });
    await page.waitForTimeout(130);
    assert.equal(await page.locator('.study-title').innerText(), CORE[1].title);
    assert.equal(await page.locator('#progress-num').innerText(), '1');
    await page.locator('[data-action="mark"][data-rating="review"]').click();
    await waitHash(page, '#learn/core/' + CORE[2].id);
    assert.equal(await page.locator('.study-title').innerText(), CORE[2].title);
    assert.equal(await page.locator('#progress-num').innerText(), '2');
    await page.locator('.deck-tab[data-open-deck="review"]').click();
    await waitHash(page, '#learn/review');
    assert.equal(await page.locator('.study-title').innerText(), CORE[1].title);
    await page.locator('[data-action="mark"][data-rating="known"]').click();
    await waitHash(page, '#finish/review');
    assert.match(await page.locator('.finish-card h1').innerText(), /已经清空了/);
  } finally { await context.close(); }
});

await test('学习：跳过不记进度、自由翻阅、相关卡片跳转', async () => {
  const { context, page } = await fresh();
  try {
    await open(page, '#learn/core/' + CORE[0].id);
    assert.equal(await page.locator('.study-title').innerText(), CORE[0].title);
    await page.locator('[data-action="skip"]').click();
    await waitHash(page, '#learn/core/' + CORE[1].id);
    assert.equal(await page.locator('.study-title').innerText(), CORE[1].title);
    assert.equal(await page.locator('#progress-num').innerText(), '0');
    await page.locator('.deck-tab[data-open-deck="all"]').first().click();
    await waitHash(page, '#learn/all');
    assert.equal(await page.locator('.study-title').innerText(), DATA.cards[0].title);
    await page.locator('[data-action="mark"][data-rating="known"]').click();
    await waitHash(page, '#learn/all/' + DATA.cards[1].id);
    assert.equal(await page.locator('.study-title').innerText(), DATA.cards[1].title);
    assert.equal(await page.locator('#progress-num').innerText(), '1');
  } finally { await context.close(); }
});

await test('图鉴：筛选、搜索、空状态、清空与首页板块入口', async () => {
  const { context, page } = await fresh();
  try {
    await open(page, '#atlas');
    assert.equal(await page.locator('.atlas-card').count(), DATA.cards.length);
    assert.match(await page.locator('#atlas-count').innerText(), new RegExp(String(DATA.cards.length)));
    const probe = DATA.cards.find(c => c.title.length >= 4).title.slice(0, 4);
    await page.locator('#atlas-search').fill(probe);
    assert.ok(await page.locator('.atlas-card').count() >= 1);
    await page.locator('#atlas-clear').click();
    assert.equal(await page.locator('#atlas-search').inputValue(), '');
    assert.equal(await page.locator('.atlas-card').count(), DATA.cards.length);
    await page.locator('#atlas-search').fill('完全不存在的一个词xyz');
    assert.equal(await page.locator('.atlas-card').count(), 0);
    assert.equal(await page.locator('.empty-state').count(), 1);
    await page.locator('.empty-state [data-action="atlas-reset"]').click();
    assert.equal(await page.locator('.atlas-card').count(), DATA.cards.length);
    const kind = Object.keys(DATA.meta.kindLabels)[1];
    await page.locator('[data-atlas-kind="' + kind + '"]').click();
    assert.equal(await page.locator('.atlas-card').count(), DATA.cards.filter(c => c.kind === kind).length);
    await page.locator('[data-atlas-core]').click();
    assert.equal(await page.locator('.atlas-card').count(), DATA.cards.filter(c => c.kind === kind && c.level === 'core').length);
    await page.locator('[data-action="atlas-reset"]').click();
    const era = DATA.eras[1];
    await page.locator('[data-atlas-era="' + era.id + '"]').click();
    const eraCount = DATA.cards.filter(c => c.era === era.id).length;
    assert.equal(await page.locator('.atlas-card').count(), eraCount);
    const firstEraCard = DATA.cards.find(c => c.era === era.id);
    await page.locator('.atlas-card').first().click();
    await waitHash(page, '#learn/all/' + firstEraCard.id);
    assert.equal(await page.locator('.study-title').innerText(), firstEraCard.title);
    await open(page, '#home');
    await page.locator('.era-item[data-era-open="' + era.id + '"]').click();
    await waitHash(page, '#atlas/' + era.id);
    assert.equal(await page.locator('.atlas-card').count(), eraCount);
    assert.equal(await page.locator('[data-atlas-era="' + era.id + '"]').getAttribute('aria-pressed'), 'true');
  } finally { await context.close(); }
});

await test('专题地图：全部板块、全部卡片、跳转与进入学习', async () => {
  const { context, page } = await fresh();
  try {
    await open(page, '#timeline');
    assert.equal(await page.locator('.tl-era').count(), DATA.eras.length);
    assert.equal(await page.locator('.tl-card').count(), DATA.cards.length);
    const lastEra = DATA.eras[DATA.eras.length - 1];
    await page.locator('[data-tl-jump="era-' + lastEra.id + '"]').click();
    await page.waitForFunction(id => { const top = document.querySelector('#era-' + id).getBoundingClientRect().top; return top >= 0 && top < 300; }, lastEra.id, { timeout: 6000 });
    const card = DATA.cards[DATA.cards.length - 1];
    await page.locator('.tl-card[data-open-card="' + card.id + '"]').click();
    await waitHash(page, '#learn/all/' + card.id);
    assert.equal(await page.locator('.study-title').innerText(), card.title);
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
      const idx = options.findIndex(t => t.replace(/^[A-D]\s*/, '').trim() === q.answer);
      assert.ok(idx >= 0, 'answer option should be visible');
      await page.locator('.quiz-option').nth(idx).click();
      assert.equal(await page.locator('.quiz-feedback').count(), 1);
      assert.equal(await page.locator('.quiz-feedback.is-wrong').count(), 0);
      await page.locator('[data-action="quiz-next"]').click();
    }
    assert.match(await page.locator('.score-ring').getAttribute('aria-label'), /100%/);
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
    for (let i = 0; i < 10; i += 1) {
      const prompt = await page.locator('.quiz-prompt').innerText();
      const q = DATA.quiz.find(item => item.prompt === prompt);
      assert.ok(q);
      const options = await page.locator('.quiz-option').allInnerTexts();
      const idx = options.findIndex(t => t.replace(/^[A-D]\s*/, '').trim() !== q.answer);
      await page.locator('.quiz-option').nth(idx).click();
      assert.equal(await page.locator('.quiz-feedback.is-wrong').count(), 1);
      if (i === 0) {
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
  } finally { await context.close(); }
});

await test('小测：随机 20 题与按板块专项练习', async () => {
  const { context, page } = await fresh();
  try {
    await open(page, '#quiz');
    assert.equal(await page.locator('.quiz-era-btn').count(), DATA.eras.length);
    for (const era of DATA.eras) {
      const expected = DATA.quiz.filter(q => DATA.cards.find(c => c.id === q.card).era === era.id).length;
      assert.match(await page.locator('.quiz-era-btn[data-quiz-era="' + era.id + '"]').innerText(), new RegExp(String(expected) + '\\s*题'));
    }
    await page.locator('[data-quiz-start="random20"]').click();
    assert.match(await page.locator('.quiz-progress-row').innerText(), /第 1 \/ 20 题/);
    assert.match(await page.locator('.quiz-progress-row').innerText(), /随机 20 题/);
    await page.reload({ waitUntil: 'load' });
    await page.waitForTimeout(130);
    const era = DATA.eras[Math.min(2, DATA.eras.length - 1)];
    await page.locator('[data-quiz-start="era"][data-quiz-era="' + era.id + '"]').click();
    const eraCount = DATA.quiz.filter(q => DATA.cards.find(c => c.id === q.card).era === era.id).length;
    assert.match(await page.locator('.quiz-progress-row').innerText(), new RegExp('第 1 / ' + eraCount + ' 题'));
    assert.ok((await page.locator('.quiz-progress-row').innerText()).includes(era.no + ' ' + era.name));
    assert.equal(await page.locator('.quiz-option').count(), 4);
  } finally { await context.close(); }
});

await test('完成状态：核心全认后显示通关小结', async () => {
  const { context, page } = await fresh();
  try {
    await page.addInitScript(({ key, ids }) => {
      const impression = {}; ids.forEach(id => { impression[id] = 'known'; });
      localStorage.setItem(key, JSON.stringify({ version: 1, seen: ids, impression, quizBestPct: 80, quizRounds: 2 }));
    }, { key: STORAGE_KEY, ids: CORE.map(c => c.id) });
    await page.goto(url + '#learn/core', { waitUntil: 'load' });
    await page.waitForTimeout(130);
    assert.equal(await page.locator('.finish-card').count(), 1);
    assert.equal(await page.locator('.finish-seal').innerText(), '通关');
    assert.match(await page.locator('.finish-stats').innerText(), new RegExp(CORE_COUNT + '\\s*有印象'));
    assert.equal(await page.locator('#progress-num').innerText(), String(CORE_COUNT));
    await page.locator('.finish-actions [data-open-deck="all"]').click();
    await waitHash(page, '#learn/all');
    assert.equal(await page.locator('.study-title').innerText(), DATA.cards[0].title);
  } finally { await context.close(); }
});

await test('移动端 390px：核心页面无横向溢出，输入框字号≥16px', async () => {
  const { context, page } = await fresh({ width: 390, height: 844 });
  try {
    for (const hash of ['#home', '#learn/core/' + CORE[0].id, '#atlas', '#timeline', '#quiz']) {
      await open(page, hash);
      const dims = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: innerWidth }));
      assert.ok(dims.sw <= dims.iw + 1, hash + ' overflow ' + JSON.stringify(dims));
    }
    await open(page, '#atlas');
    assert.ok(parseFloat(await page.locator('#atlas-search').evaluate(el => getComputedStyle(el).fontSize)) >= 16);
    await open(page, '#learn/core/' + CORE[0].id);
    const visible = await page.evaluate(() => {
      const nav = document.querySelector('.bottom-nav').getBoundingClientRect();
      return getComputedStyle(document.querySelector('.bottom-nav')).display !== 'none' && nav.width > 300;
    });
    assert.equal(visible, true);
  } finally { await context.close(); }
});

await test('移动端 390px：全部学习卡均不横向溢出', async () => {
  const { context, page } = await fresh({ width: 390, height: 844 });
  try {
    await open(page, '#home');
    for (const card of DATA.cards) {
      await page.evaluate(id => { location.hash = 'learn/all/' + id; }, card.id);
      await page.waitForTimeout(32);
      const info = await page.evaluate(() => {
        const title = document.querySelector('.study-title');
        const cardEl = document.querySelector('.study-card');
        return { sw: document.documentElement.scrollWidth, iw: innerWidth, title: title ? title.textContent : '', titleW: title ? title.getBoundingClientRect().width : 0, cardW: cardEl ? cardEl.getBoundingClientRect().width : 0 };
      });
      assert.ok(info.title.length > 0, 'card did not render: ' + card.id);
      assert.ok(info.sw <= info.iw + 1, card.id + ' horizontal overflow ' + JSON.stringify(info));
      assert.ok(info.titleW <= info.cardW + 1, card.id + ' title wider than card');
    }
  } finally { await context.close(); }
});

await test('内容结构：10板块/80卡/141题与重点卡覆盖', async () => {
  assert.equal(DATA.eras.length, 10);
  assert.equal(DATA.cards.length, 80);
  assert.equal(DATA.quiz.length, 141);
  assert.equal(DATA.cards.filter(c => c.important).length, 57);
  const oldHash = crypto.createHash('sha256').update(fs.readFileSync(oldTarget)).digest('hex').toUpperCase();
  assert.equal(oldHash, '0AEF7E407B0443E089FC651C1672D1E9AC59530FEBAF7CD838BEC1BA49EBF2F6');
  for (const card of DATA.cards.filter(c => c.important)) {
    assert.ok(DATA.quiz.filter(q => q.card === card.id).length >= 2, '重点卡至少2题：' + card.id);
  }
  for (const card of DATA.cards) assert.ok(DATA.quiz.some(q => q.card === card.id), '每卡至少1题：' + card.id);
});

await test('界面：重点标记、只看重点筛选、说明与模板内容', async () => {
  const { context, page } = await fresh();
  try {
    await open(page, '#home');
    assert.equal(await page.locator('.key-tip--teacher').count(), 1);
    assert.match(await page.locator('.key-tip--teacher').innerText(), /★重点/);
    await open(page, '#atlas');
    assert.equal(await page.locator('.atlas-card .important-tag').count(), 57);
    assert.match(await page.locator('[data-atlas-important]').innerText(), /只看重点 · 57/);
    await page.locator('[data-atlas-important]').click();
    assert.equal(await page.locator('.atlas-card').count(), 57);
    assert.equal(await page.locator('[data-atlas-important]').getAttribute('aria-pressed'), 'true');
    await page.locator('#atlas-reset').click();
    await page.locator('#atlas-search').fill('倒金字塔');
    assert.ok(await page.locator('.atlas-card[data-open-card="message_basics"]').count() >= 1);
    await open(page, '#learn/all/public_opinion');
    assert.equal(await page.locator('.badge--important').innerText(), '★ 重点');
    assert.match(await page.locator('.teacher-note').innerText(), /教材重点/);
    assert.match(await page.locator('.teacher-note').innerText(), /各路媒体/);
    await open(page, '#timeline');
    assert.equal(await page.locator('.tl-star').count(), 57);
    await open(page, '#learn/all/template_news');
    assert.match(await page.locator('.study-card').innerText(), /标题—导语—主体—结尾/);
    await open(page, '#learn/all/template_comment');
    assert.match(await page.locator('.study-card').innerText(), /标题—引论—本论—结论/);
    await open(page, '#learn/all/template_outline');
    assert.match(await page.locator('.study-card').innerText(), /问题清单/);
    await open(page, '#learn/all/exam_quality_ai');
    const aiText = await page.locator('.study-card').innerText();
    assert.match(aiText, /事实核查/);
    assert.match(aiText, /责任感始终在人/);
    await open(page, '#learn/all/feature_writing');
    assert.match(await page.locator('.study-card').innerText(), /文似看山不喜平/);
    await open(page, '#learn/all/ai_risk_ethics');
    const riskText = await page.locator('.study-card').innerText();
    assert.match(riskText, /深度伪造/);
    assert.match(riskText, /信息茧房/);
    await open(page, '#learn/all/mock_essay_message_comment');
    assert.match(await page.locator('.study-card').innerText(), /老年食堂/);
  } finally { await context.close(); }
});

const report = {
  generatedAt: new Date().toISOString(), file: target, bytes: fs.statSync(target).size,
  counts: { eras: DATA.eras.length, cards: DATA.cards.length, core: CORE_COUNT, more: MORE.length, quiz: DATA.quiz.length },
  passed: results.filter(r => r.ok).length, total: results.length, results, browserErrors, externalRequests
};
fs.writeFileSync(path.join(root, 'qa', 'acceptance-report.json'), JSON.stringify(report, null, 2), 'utf8');
await browser.close();
console.log(JSON.stringify({ passed: report.passed, total: report.total, browserErrors: browserErrors.length, externalRequests: externalRequests.length, counts: report.counts }, null, 2));
if (report.passed !== report.total) process.exitCode = 1;
