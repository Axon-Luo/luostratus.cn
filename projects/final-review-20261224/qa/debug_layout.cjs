const path = require('path');
const { pathToFileURL } = require('url');
const { chromium } = require('C:/Users/LuoYun/AppData/Roaming/npm/node_modules/playwright');
const root = path.resolve(__dirname, '..');
(async () => {
  const browser = await chromium.launch({ headless: true });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, locale: 'zh-CN', reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  await page.goto(pathToFileURL(path.join(root, 'dist', '中国现代文学作品选-期末练习题-自由选题练习.html')).href, { waitUntil: 'load' });
  await page.locator('#tab-answers').click();
  await page.waitForTimeout(150);
  const base = await page.evaluate(() => ({ iw: innerWidth, doc: document.documentElement.scrollWidth, body: document.body.scrollWidth, sw: screen.width }));
  console.log('base', base);
  const experiments = await page.evaluate(() => {
    const out = {};
    const snap = label => { out[label] = { iw: innerWidth, doc: document.documentElement.scrollWidth, body: document.body.scrollWidth }; };
    const list = document.getElementById('answers-list');
    const note = document.querySelector('.answer-note');
    const panel = document.querySelector('.answers-panel');
    const head = panel.querySelector('.panel-head');
    snap('initial');
    list.style.display = 'none'; snap('hide-list'); list.style.display = '';
    note.style.display = 'none'; snap('hide-note'); note.style.display = '';
    head.style.display = 'none'; snap('hide-head'); head.style.display = '';
    list.style.display = 'block'; snap('list-block'); list.style.display = '';
    document.querySelectorAll('.answer-item__answer').forEach(el => el.style.display = 'none'); snap('hide-answer-label'); document.querySelectorAll('.answer-item__answer').forEach(el => el.style.display = '');
    document.querySelectorAll('.answer-item__stem').forEach(el => el.style.display = 'none'); snap('hide-answer-stem'); document.querySelectorAll('.answer-item__stem').forEach(el => el.style.display = '');
    document.querySelectorAll('.answer-item summary').forEach(el => el.style.gridTemplateColumns = 'none'); snap('summary-grid-none'); document.querySelectorAll('.answer-item summary').forEach(el => el.style.gridTemplateColumns = '');
    return out;
  });
  console.log('experiments', experiments);
  const wide = await page.evaluate(() => {
    const arr = [];
    for (const el of document.querySelectorAll('body *')) {
      const r = el.getBoundingClientRect();
      if (r.width > 350) arr.push({ tag: el.tagName, cls: String(el.className.baseVal ?? el.className).slice(0, 60), id: el.id, w: Math.round(r.width), left: Math.round(r.left), right: Math.round(r.right), sw: el.scrollWidth, cw: el.clientWidth });
    }
    return arr.slice(0, 40);
  });
  console.log('wide', JSON.stringify(wide, null, 2));
  await page.locator('#answers-list details[data-id="S16"] summary').click();
  await page.waitForTimeout(150);
  const data = await page.evaluate(() => {
    const vw = 390;
    const list = [];
    for (const el of document.querySelectorAll('body *')) {
      const r = el.getBoundingClientRect();
      if (r.width > 0 && (r.right > vw + .5 || r.left < -.5)) {
        list.push({ tag: el.tagName, cls: String(el.className.baseVal ?? el.className).slice(0, 80), id: el.id, left: Math.round(r.left), right: Math.round(r.right), width: Math.round(r.width), sw: el.scrollWidth, cw: el.clientWidth });
      }
    }
    return { iw: innerWidth, doc: document.documentElement.scrollWidth, body: document.body.scrollWidth, sw: screen.width, offenders: list.slice(0, 40) };
  });
  console.log(JSON.stringify(data, null, 2));
  await browser.close();
})();
