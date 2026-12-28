import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('C:/Users/LuoYun/AppData/Roaming/npm/node_modules/playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA = require(path.join(root, 'src', 'data.js'));
const source = path.join(root, 'dist', '思想道德与法治-零基础明理笃行-全面版-期末重点标记版.html');
const core = DATA.cards.filter(c => c.level === 'core');
const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'study-html-'));
const copy = path.join(tempDir, 'independent-copy.html');
fs.copyFileSync(source, copy);
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({ viewport: { width: 1366, height: 900 }, offline: true });
const page = await context.newPage();
const errors = [];
const remote = [];
page.on('pageerror', e => errors.push(e.message));
page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
page.on('request', req => { if (/^https?:/i.test(req.url())) remote.push(req.url()); });
await page.goto(pathToFileURL(copy).href + '#learn/core/' + core[0].id, { waitUntil: 'load' });
await page.waitForTimeout(500);
assert.equal(await page.locator('.study-title').innerText(), core[0].title);
assert.match(await page.locator('.study-card').innerText(), /20单选＋15多选＋1道材料分析|20单选/);
await page.evaluate(() => document.fonts.ready);
const fontLoaded = await page.evaluate(() => document.fonts.check('16px "JH Serif"'));
assert.equal(fontLoaded, true);
await page.locator('[data-action="mark"][data-rating="known"]').click();
await page.waitForFunction(h => location.hash === h, '#learn/core/' + core[1].id);
assert.equal(await page.locator('#progress-num').innerText(), '1');
await page.goto(pathToFileURL(copy).href + '#learn/all/struggle_view', { waitUntil: 'load' });
await page.waitForTimeout(300);
assert.equal(await page.locator('.badge--important').innerText(), '★ 老师重点');
assert.match(await page.locator('.teacher-note').innerText(), /与历史同向/);
assert.match(await page.locator('.teacher-note').innerText(), /在实践中创造价值/);
await page.evaluate(() => document.fonts.ready);
assert.equal(await page.evaluate(() => document.fonts.check('16px "JH Serif"')), true);
await page.goto(pathToFileURL(copy).href + '#atlas', { waitUntil: 'load' });
await page.waitForTimeout(300);
assert.equal(await page.locator('.atlas-card .important-tag').count(), 6);
await page.locator('[data-atlas-important]').click();
assert.equal(await page.locator('.atlas-card').count(), 6);
assert.equal(remote.length, 0, 'offline copy must not request any HTTP resources');
assert.equal(errors.length, 0, 'offline copy should have no browser errors');
const report = {
  checkedAt: new Date().toISOString(),
  sourceBytes: fs.statSync(source).size,
  isolatedCopy: copy,
  offline: true,
  fontLoaded,
  progressPersistedInMemory: true,
  remoteRequests: remote,
  browserErrors: errors
};
fs.writeFileSync(path.join(root, 'qa', 'offline-20261228-markers-report.json'), JSON.stringify(report, null, 2), 'utf8');
console.log(JSON.stringify(report, null, 2));
await browser.close();
fs.rmSync(tempDir, { recursive: true, force: true });
