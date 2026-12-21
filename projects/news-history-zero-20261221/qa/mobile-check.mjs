import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium, devices } = require('C:/Users/LuoYun/AppData/Roaming/npm/node_modules/playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const target = path.join(root, 'dist', '中国新闻史-手机离线版.html');
const url = pathToFileURL(target).href;
const shots = path.join(root, 'qa', 'shots');
fs.mkdirSync(shots, { recursive: true });
const browser = await chromium.launch({ headless: true });
const report = { checkedAt: new Date().toISOString(), file: target, bytes: fs.statSync(target).size, devices: {} };
const allErrors = [];
const remote = [];

async function waitHash(page, hash) {
  await page.waitForFunction(h => location.hash === h, hash, { timeout: 5000 });
  await page.waitForTimeout(100);
}

for (const profile of ['Pixel 8', 'iPhone 15']) {
  const device = devices[profile];
  const context = await browser.newContext({ ...device, offline: true });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => { errors.push(e.message); allErrors.push(profile + ': ' + e.message); });
  page.on('console', m => { if (m.type() === 'error') { errors.push(m.text()); allErrors.push(profile + ': ' + m.text()); } });
  page.on('request', req => { if (/^https?:/i.test(req.url())) remote.push(profile + ': ' + req.url()); });

  await page.goto(url + '#home', { waitUntil: 'load' });
  await page.waitForTimeout(500);
  const name = profile.toLowerCase().replace(/\s+/g, '-');
  await page.screenshot({ path: path.join(shots, 'mobile-' + name + '-home.png'), fullPage: false });

  const first = await page.evaluate(() => {
    const meta = name => document.querySelector('meta[name="' + name + '"]')?.content || '';
    const vv = window.visualViewport;
    return {
      title: document.title,
      viewport: document.querySelector('meta[name="viewport"]')?.content || '',
      appleCapable: meta('apple-mobile-web-app-capable'),
      colorScheme: meta('color-scheme'),
      appleIcon: !!document.querySelector('link[rel="apple-touch-icon"]'),
      icon: !!document.querySelector('link[rel="icon"]'),
      overflow: document.documentElement.scrollWidth - innerWidth,
      innerWidth,
      innerHeight,
      screenWidth: screen.width,
      dpr: devicePixelRatio,
      font: document.fonts.check('16px "JH Serif"'),
      bottomNavHeight: document.querySelector('.bottom-nav')?.getBoundingClientRect().height || 0
    };
  });
  assert.ok(first.viewport.includes('viewport-fit=cover'), 'viewport-fit=cover');
  assert.equal(first.appleCapable, 'yes');
  assert.equal(first.colorScheme, 'light only');
  assert.equal(first.appleIcon, true);
  assert.equal(first.icon, true);
  assert.equal(first.font, true);
  assert.ok(first.overflow <= 1, 'home horizontal overflow ' + first.overflow);
  assert.ok(first.bottomNavHeight >= 44, 'bottom nav touch height ' + first.bottomNavHeight);

  // Touch: start learning, mark a card, reload and confirm persistence.
  await page.locator('.hero-cta .btn-primary').tap();
  await waitHash(page, '#learn/core/jinzou');
  assert.equal(await page.locator('.study-title').innerText(), '进奏院状与开元杂报');
  const learnCheck = await page.evaluate(() => {
    const btn = document.querySelector('.study-actions .btn-primary').getBoundingClientRect();
    const bottom = document.querySelector('.bottom-nav').getBoundingClientRect();
    return { overflow: document.documentElement.scrollWidth - innerWidth, primaryHeight: btn.height, bottomNavVisible: getComputedStyle(document.querySelector('.bottom-nav')).display !== 'none', bottomFixed: getComputedStyle(document.querySelector('.bottom-nav')).position === 'fixed' };
  });
  assert.ok(learnCheck.overflow <= 1, 'learn overflow');
  assert.ok(learnCheck.primaryHeight >= 44, 'primary button height');
  assert.equal(learnCheck.bottomNavVisible, true);
  assert.equal(learnCheck.bottomFixed, true);
  await page.locator('[data-action="mark"][data-rating="known"]').tap();
  await waitHash(page, '#learn/core/dingben');
  assert.equal(await page.locator('#progress-num').innerText(), '1');
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(150);
  assert.equal(await page.locator('#progress-num').innerText(), '1');
  assert.equal(await page.locator('.study-title').innerText(), '定本制度与小报');

  // Touch: bottom navigation to atlas, search; input must be >=16px to avoid iOS focus zoom.
  await page.locator('.bottom-nav [data-nav="atlas"]').tap();
  await waitHash(page, '#atlas');
  const atlas = await page.evaluate(() => {
    const input = document.querySelector('#atlas-search');
    const chip = document.querySelector('[data-atlas-kind]').getBoundingClientRect();
    return { overflow: document.documentElement.scrollWidth - innerWidth, fontSize: parseFloat(getComputedStyle(input).fontSize), chipHeight: chip.height, cards: document.querySelectorAll('.atlas-card').length };
  });
  assert.ok(atlas.overflow <= 1, 'atlas overflow');
  assert.ok(atlas.fontSize >= 16, 'search input font size should be at least 16px');
  assert.ok(atlas.chipHeight >= 34, 'filter touch height ' + atlas.chipHeight);
  assert.equal(atlas.cards, 71);
  await page.locator('#atlas-search').tap();
  await page.locator('#atlas-search').fill('四不');
  assert.equal(await page.locator('.atlas-card').count(), 1);
  assert.match(await page.locator('.atlas-card').innerText(), /张季鸾/);

  // Touch: bottom nav to quiz, start random 20, answer one question.
  await page.locator('.bottom-nav [data-nav="quiz"]').tap();
  await waitHash(page, '#quiz');
  await page.screenshot({ path: path.join(shots, 'mobile-' + name + '-quiz.png'), fullPage: false });
  const quiz = await page.evaluate(() => ({ overflow: document.documentElement.scrollWidth - innerWidth, eras: document.querySelectorAll('.quiz-era-btn').length }));
  assert.ok(quiz.overflow <= 1, 'quiz overflow');
  assert.equal(quiz.eras, 6);
  await page.locator('[data-quiz-start="random20"]').tap();
  assert.match(await page.locator('.quiz-progress-row').innerText(), /第 1 \/ 20 题/);
  assert.equal(await page.locator('.quiz-option').count(), 4);
  await page.locator('.quiz-option').first().tap();
  assert.equal(await page.locator('.quiz-feedback').count(), 1);
  assert.equal(await page.locator('.quiz-feedback .btn').count(), 1);

  report.devices[profile] = {
    viewport: device.viewport,
    dpr: device.deviceScaleFactor,
    userAgent: device.userAgent.slice(0, 90),
    first,
    learnCheck,
    atlas,
    quiz,
    errors
  };
  await context.close();
}

report.remoteRequests = remote;
report.browserErrors = allErrors;
fs.writeFileSync(path.join(root, 'qa', 'mobile-report.json'), JSON.stringify(report, null, 2), 'utf8');
await browser.close();
console.log(JSON.stringify({ devices: Object.keys(report.devices), bytes: report.bytes, remoteRequests: remote.length, browserErrors: allErrors.length }, null, 2));
if (allErrors.length || remote.length) process.exitCode = 1;
