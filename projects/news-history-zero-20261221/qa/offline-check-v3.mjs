import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('C:/Users/LuoYun/AppData/Roaming/npm/node_modules/playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const files = ['中国新闻史-零基础识人识事-全面版-增补版.html', '中国新闻史-手机离线版-增补版.html'];
const browser = await chromium.launch({ headless: true });
const reports = [];
for (const name of files) {
  const source = path.join(root, 'dist', name);
  const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'news-history-v3-offline-'));
  const copy = path.join(tempDir, 'independent-copy.html');
  fs.copyFileSync(source, copy);
  const context = await browser.newContext({ viewport: { width: 1366, height: 900 }, offline: true });
  const page = await context.newPage();
  const errors = [];
  const remote = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('request', req => { if (/^https?:/i.test(req.url())) remote.push(req.url()); });
  await page.goto(pathToFileURL(copy).href + '#learn/core/wangtao', { waitUntil: 'load' });
  await page.waitForTimeout(500);
  assert.equal(await page.locator('.study-title').innerText(), '王韬与《循环日报》');
  await page.evaluate(() => document.fonts.ready);
  const fontLoaded = await page.evaluate(() => document.fonts.check('16px "JH Serif"'));
  assert.equal(fontLoaded, true);
  await openNewCard(page);
  await page.goto(pathToFileURL(copy).href + '#learn/core/wangtao', { waitUntil: 'load' });
  await page.waitForTimeout(250);
  await page.locator('[data-action="mark"][data-rating="known"]').click();
  await page.waitForFunction(() => location.hash === '#learn/core/liangqichao', { timeout: 5000 });
  assert.equal(await page.locator('#progress-num').innerText(), '1');
  assert.equal(remote.length, 0, name + ' offline copy must not request HTTP resources');
  assert.equal(errors.length, 0, name + ' offline copy should have no browser errors');
  reports.push({ file: name, sourceBytes: fs.statSync(source).size, offline: true, fontLoaded, newCardLoaded: true, remoteRequests: remote, browserErrors: errors });
  await context.close();
  fs.rmSync(tempDir, { recursive: true, force: true });
}
async function openNewCard(page) {
  await page.evaluate(() => { location.hash = 'learn/all/answer_templates'; });
  await page.waitForFunction(() => document.querySelector('.study-title') && document.querySelector('.study-title').textContent.includes('答题模板'), { timeout: 5000 });
  assert.equal(await page.locator('.point').count(), 3);
  await page.waitForTimeout(150);
}
const report = { checkedAt: new Date().toISOString(), files: reports };
fs.writeFileSync(path.join(root, 'qa', 'offline-v3-report.json'), JSON.stringify(report, null, 2), 'utf8');
console.log(JSON.stringify(report, null, 2));
await browser.close();
if (reports.some(r => r.remoteRequests.length || r.browserErrors.length)) process.exitCode = 1;
