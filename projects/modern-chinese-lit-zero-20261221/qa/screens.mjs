import { createRequire } from 'node:module';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require('C:/Users/LuoYun/AppData/Roaming/npm/node_modules/playwright');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA = require(path.join(root, 'src', 'data.js'));
const outDir = path.join(root, 'qa', 'shots');
fs.mkdirSync(outDir, { recursive: true });
const target = path.join(root, 'dist', fs.readdirSync(path.join(root, 'dist')).find(f => f.endsWith('.html')));
const url = pathToFileURL(target).href;
const firstCore = DATA.cards.find(c => c.level === 'core');
const browser = await chromium.launch({ headless: true });
const errors = [];

async function capture(name, viewport, hash, fullPage = true) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: 1 });
  const page = await context.newPage();
  page.on('pageerror', err => errors.push(name + ' PAGEERROR ' + err.message));
  page.on('console', msg => { if (msg.type() === 'error') errors.push(name + ' CONSOLE ' + msg.text()); });
  await page.goto(url + (hash || '#home'), { waitUntil: 'load' });
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(outDir, name + '.png'), fullPage });
  console.log(name, 'title=', await page.title(), 'body=', (await page.locator('body').innerText()).length);
  await context.close();
}

await capture('desktop-home', { width: 1440, height: 1000 }, '#home', true);
await capture('desktop-learn', { width: 1440, height: 1000 }, '#learn/core/' + firstCore.id, true);
await capture('desktop-atlas', { width: 1440, height: 1000 }, '#atlas', true);
await capture('desktop-timeline', { width: 1440, height: 1000 }, '#timeline', false);
await capture('desktop-quiz', { width: 1440, height: 1000 }, '#quiz', true);
await capture('mobile-home', { width: 390, height: 844 }, '#home', true);
await capture('mobile-learn', { width: 390, height: 844 }, '#learn/core/' + firstCore.id, true);
await capture('mobile-atlas', { width: 390, height: 844 }, '#atlas', false);
await capture('mobile-quiz', { width: 390, height: 844 }, '#quiz', true);

console.log('errors=', JSON.stringify(errors, null, 2));
await browser.close();
if (errors.length) process.exitCode = 1;
