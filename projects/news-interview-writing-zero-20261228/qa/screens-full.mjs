import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('C:/Users/LuoYun/AppData/Roaming/npm/node_modules/playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = path.join(root, 'qa', 'shots-full');
fs.mkdirSync(out, { recursive: true });
const url = pathToFileURL(path.join(root, 'dist', '新闻采访与写作-零基础会采会写-全面版-全文覆盖增强版.html')).href;
const browser = await chromium.launch({ headless: true });
const errors = [];
async function cap(name, viewport, hash, full = true, action) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  const page = await context.newPage();
  page.on('pageerror', err => errors.push(name + ' ' + err.message));
  page.on('console', msg => { if (msg.type() === 'error') errors.push(name + ' ' + msg.text()); });
  await page.goto(url + '#' + hash, { waitUntil: 'load' });
  await page.waitForTimeout(500);
  if (action) await action(page);
  await page.screenshot({ path: path.join(out, name + '.png'), fullPage: full });
  console.log(name, await page.title());
  await context.close();
}
await cap('desktop-home', { width: 1440, height: 1000 }, 'home');
await cap('desktop-learn-public-opinion', { width: 1440, height: 1000 }, 'learn/core/public_opinion');
await cap('desktop-atlas-important', { width: 1440, height: 1000 }, 'atlas', true, async page => { await page.locator('[data-atlas-important]').click(); await page.waitForTimeout(250); });
await cap('desktop-card-message-lead', { width: 1440, height: 1000 }, 'learn/all/message_lead');
await cap('desktop-card-template-news', { width: 1440, height: 1000 }, 'learn/all/template_news');
await cap('desktop-card-exam-quality-ai', { width: 1440, height: 1000 }, 'learn/all/exam_quality_ai');
await cap('mobile-home', { width: 390, height: 844 }, 'home');
await cap('mobile-learn-public-opinion', { width: 390, height: 844 }, 'learn/core/public_opinion');
await cap('mobile-atlas-important', { width: 390, height: 844 }, 'atlas', true, async page => { await page.locator('[data-atlas-important]').click(); await page.waitForTimeout(250); });
console.log('errors', JSON.stringify(errors));
await browser.close();
if (errors.length) process.exitCode = 1;

