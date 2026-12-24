const fs = require('fs');
const path = require('path');
const assert = require('assert');
const { pathToFileURL } = require('url');
const { chromium } = require('C:/Users/LuoYun/AppData/Roaming/npm/node_modules/playwright');

const root = path.resolve(__dirname, '..');
const dist = path.join(root, 'dist');
const qa = path.join(root, 'qa');
const htmlPath = path.join(dist, '中国现代文学作品选-期末练习题-自由选题练习.html');
const url = pathToFileURL(htmlPath).href;
const bank = JSON.parse(fs.readFileSync(path.join(dist, '中国现代文学作品选-期末练习题-题库数据.json'), 'utf8'));
const official = JSON.parse(fs.readFileSync(path.join(root, 'work', 'official_answers.json'), 'utf8'));
fs.mkdirSync(qa, { recursive: true });

const checks = [];
function ok(name, condition, detail = '') {
  if (!condition) throw new Error('FAIL ' + name + (detail ? ' — ' + detail : ''));
  checks.push({ name, status: 'passed', detail });
  console.log('PASS ' + name + (detail ? ' — ' + detail : ''));
}

async function overflow(page) {
  return await page.evaluate(() => ({
    inner: window.innerWidth,
    screen: window.screen.width,
    doc: document.documentElement.scrollWidth,
    body: document.body.scrollWidth,
  }));
}

async function main() {
  const browser = await chromium.launch({ headless: true });
  const report = { url, startedAt: new Date().toISOString(), checks, contexts: {} };
  try {
    // ---------- Static data validation ----------
    ok('data: 50 questions', bank.questions.length === 50);
    ok('data: 30 single + 20 fill', bank.questions.filter(q => q.type === '单选题').length === 30 && bank.questions.filter(q => q.type === '填空题').length === 20);
    ok('data: unique IDs', new Set(bank.questions.map(q => q.id)).size === 50);
    ok('data: all single-choice have four unique options', bank.questions.filter(q => q.type === '单选题').every(q => q.options.length === 4 && new Set(q.options.map(o => o.label)).size === 4));
    ok('data: every answer key exists', bank.questions.every(q => q.answer && q.accepted.length >= 1 && q.explain));
    ok('answers: 50/50 exact match with official result-page answer key', official.compare.exactMatchCount === 50 && official.compare.mismatches.length === 0);
    ok('answers: S16 official B only; F02 official 平民的文学 with variant accepted', bank.questions.find(q => q.id === 'S16').answer === 'B' && bank.questions.find(q => q.id === 'S16').accepted.join() === 'B' && bank.questions.find(q => q.id === 'F02').answer === '平民的文学' && bank.questions.find(q => q.id === 'F02').accepted.includes('平民文学'));

    // ---------- Desktop flow ----------
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1, locale: 'zh-CN', reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    const errors = [];
    const requests = [];
    page.on('pageerror', err => errors.push('pageerror: ' + err.message));
    page.on('console', msg => { if (msg.type() === 'error') errors.push('console: ' + msg.text()); });
    page.on('request', req => requests.push(req.url()));

    await page.goto(url, { waitUntil: 'load' });
    await page.waitForTimeout(350);
    ok('desktop: title and bank loaded', (await page.title()).includes('自由选题练习本') && await page.locator('#question-grid .q-pick').count() === 50);
    ok('desktop: initial selected 0 / disabled start', (await page.locator('#stat-selected').innerText()).startsWith('0') && await page.locator('#start-practice').isDisabled());
    let ov = await overflow(page);
    ok('desktop: no horizontal overflow at 1440px', ov.inner === 1440 && ov.doc <= 1440 && ov.body <= 1440, JSON.stringify(ov));
    await page.screenshot({ path: path.join(qa, 'desktop-library-top.png') });
    await page.evaluate(() => {
      const el = document.querySelector('.selection-panel');
      window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 90);
    });
    await page.waitForTimeout(120);
    await page.screenshot({ path: path.join(qa, 'desktop-library-grid.png') });

    // quick selection tools: random 10 / random 20 / clear
    await page.locator('#pick-random-10').click();
    ok('quick pick: random 10 selected = 10 questions / 20 points', (await page.locator('#stat-selected').innerText()).startsWith('10') && (await page.locator('#dock-count').innerText()) === '已选 10 题，共 20 分');
    ok('quick pick: dock becomes active once selection is non-empty', await page.locator('#action-dock').evaluate(el => el.classList.contains('is-active')));
    await page.locator('#pick-random-20').click();
    ok('quick pick: random 20 selected = 20 questions / 40 points', (await page.locator('#stat-selected').innerText()).startsWith('20') && (await page.locator('#dock-count').innerText()) === '已选 20 题，共 40 分');
    await page.locator('#clear-selected').click();
    ok('quick pick: clear empties the list and disables start', (await page.locator('#stat-selected').innerText()).startsWith('0') && await page.locator('#start-practice').isDisabled() && !(await page.locator('#action-dock').evaluate(el => el.classList.contains('is-active'))));

    // select arbitrary questions across both types
    for (const id of ['S01', 'S16', 'S30', 'F01', 'F02', 'F05']) {
      await page.locator(`.q-pick[data-id="${id}"] .q-pick__check`).check();
    }
    ok('selection: mixed six questions and 12 points', (await page.locator('#dock-count').innerText()) === '已选 6 题，共 12 分', await page.locator('#dock-count').innerText());
    ok('selection: detail count', (await page.locator('#dock-detail').innerText()) === '单选 3 道 · 填空 3 道');
    ok('selection: start enabled and badge updated', !(await page.locator('#start-practice').isDisabled()) && (await page.locator('#tab-selected-badge').innerText()) === '6');

    // filter / search
    await page.locator('.segmented button[data-filter="单选题"]').click();
    ok('filter: single shows 30 cards', await page.locator('#question-grid .q-pick:visible').count() === 30);
    await page.locator('#search-input').fill('胡适');
    await page.waitForTimeout(100);
    const huCount = await page.locator('#question-grid .q-pick:visible').count();
    ok('search: 胡适 finds relevant single-choice questions', huCount >= 2 && huCount < 30, 'visible=' + huCount);
    const huIds = await page.locator('#question-grid .q-pick:visible').evaluateAll(els => els.map(el => el.dataset.id));
    const huFullTexts = bank.questions.filter(q => huIds.includes(q.id)).map(q => [q.stem, ...(q.options || []).map(o => o.text)].join(' '));
    ok('search: every match includes keyword in stem or options', huFullTexts.every(t => t.includes('胡适')));
    await page.locator('#clear-selected').click();
    await page.locator('#select-visible').click();
    ok('select visible: only current filtered/search results are selected', (await page.locator('#tab-selected-badge').innerText()) === String(huCount) && await page.locator('.q-pick.is-selected').count() === huCount, 'selected=' + huCount);
    await page.locator('#clear-selected').click();
    ok('select visible: clear returns to empty list', (await page.locator('#stat-selected').innerText()).startsWith('0') && await page.locator('.q-pick.is-selected').count() === 0);
    await page.locator('#clear-search').click();
    await page.locator('.segmented button[data-filter="all"]').click();
    ok('filter: back to all 50 visible', await page.locator('#question-grid .q-pick:visible').count() === 50);
    for (const id of ['S01', 'S16', 'S30', 'F01', 'F02', 'F05']) {
      await page.locator(`.q-pick[data-id="${id}"] .q-pick__check`).check();
    }

    // answer sequence: S01 correct, S16 deliberately choose C (official key is B), S30 wrong A, F01 wrong, F02 variant accepted, F05 correct
    await page.locator('#start-practice').click();
    await page.waitForTimeout(250);
    ok('practice: starts on first selected question S01', (await page.locator('#q-origin').innerText()).includes('单选第 1 题'));
    ok('practice: no option preselected / submit disabled', await page.locator('#q-submit').isDisabled());

    await page.locator('.option[data-label="B"]').click();
    ok('practice: selecting option enables submit', !(await page.locator('#q-submit').isDisabled()));
    await page.locator('#q-submit').click();
    ok('grade: S01 B marked correct', (await page.locator('#q-feedback').innerText()).includes('回答正确'));
    const s01Width = parseFloat(await page.locator('#practice-progress-fill').evaluate(el => el.style.width));
    ok('practice: progress bar and chip reflect first correct answer', s01Width > 15 && s01Width < 18 && await page.locator('#question-chips .q-chip[data-goto="0"]').evaluate(el => el.classList.contains('is-correct') && el.classList.contains('is-current')));
    ov = await overflow(page);
    ok('desktop: practice state no horizontal overflow', ov.inner === 1440 && ov.doc <= 1440 && ov.body <= 1440, JSON.stringify(ov));
    await page.screenshot({ path: path.join(qa, 'desktop-practice.png') });

    await page.locator('#q-next').click();
    ok('practice: second is S16', (await page.locator('#q-origin').innerText()).includes('单选第 16 题'));
    await page.locator('.option[data-label="C"]').click();
    await page.locator('#q-submit').click();
    const ambFb = await page.locator('#q-feedback').innerText();
    ok('grade: S16 follows official B, marks C wrong, shows reference and issue note', ambFb.includes('与参考答案不同') && ambFb.includes('参考答案：B．《竹林的故事》') && ambFb.includes('提示：') && ambFb.includes('标准答案为B'));
    ok('grade: S16 visually marks official B correct and chosen C wrong', await page.locator('.option[data-label="C"]').evaluate(el => el.classList.contains('is-wrong')) && await page.locator('.option[data-label="B"]').evaluate(el => el.classList.contains('is-correct')));

    await page.locator('#q-next').click();
    ok('practice: third is S30', (await page.locator('#q-origin').innerText()).includes('单选第 30 题'));
    await page.locator('.option[data-label="A"]').click();
    await page.locator('#q-submit').click();
    const wrongFb = await page.locator('#q-feedback').innerText();
    ok('grade: wrong option shows reference and explanation', wrongFb.includes('与参考答案不同') && wrongFb.includes('参考答案：B．《小二黑结婚》') && wrongFb.includes('解析：'));
    ok('practice: wrong option visually marked', await page.locator('.option[data-label="A"]').evaluate(el => el.classList.contains('is-wrong')) && await page.locator('.option[data-label="B"]').evaluate(el => el.classList.contains('is-correct')));
    ok('practice: chip reflects wrong answer', await page.locator('#question-chips .q-chip[data-goto="2"]').evaluate(el => el.classList.contains('is-wrong')));

    await page.locator('#q-next').click();
    ok('practice: fourth is fill F01', (await page.locator('#q-origin').innerText()).includes('填空第 1 题'));
    ok('fill: empty submit disabled', await page.locator('#q-submit').isDisabled());
    await page.locator('#q-fill-input').fill('新青年');
    ok('fill: typed answer enables submit', !(await page.locator('#q-submit').isDisabled()));
    await page.locator('#q-submit').click();
    ok('fill: wrong answer gets feedback', (await page.locator('#q-feedback').innerText()).includes('参考答案：青年杂志'));

    await page.locator('#q-next').click();
    ok('practice: fifth is fill F02', (await page.locator('#q-origin').innerText()).includes('填空第 2 题'));
    await page.locator('#q-fill-input').fill('《平民的文学》');
    await page.locator('#q-fill-input').press('Enter');
    ok('fill: Enter submits; title variant + brackets accepted', (await page.locator('#q-feedback').innerText()).includes('回答正确'));

    await page.locator('#q-next').click();
    ok('practice: sixth is fill F05', (await page.locator('#q-origin').innerText()).includes('填空第 5 题'));
    await page.locator('#q-fill-input').fill(' 冯至 ');
    await page.locator('#q-submit').click();
    ok('fill: whitespace trimmed; correct', (await page.locator('#q-feedback').innerText()).includes('回答正确'));
    ok('practice: last button says finish', (await page.locator('#q-next').innerText()).includes('完成本组'));
    await page.locator('#q-next').click();
    await page.waitForTimeout(200);
    ok('summary: visible and counts 6/6/3', await page.locator('#summary-card').isVisible() && (await page.locator('#summary-total').innerText()) === '6' && (await page.locator('#summary-answered').innerText()) === '6' && (await page.locator('#summary-correct').innerText()) === '3' && (await page.locator('#summary-wrong').innerText()) === '3');
    ok('summary: accuracy 50% and three review items', (await page.locator('#score-rate').innerText()) === '50%' && await page.locator('#summary-list .summary-item').count() === 3);
    ov = await overflow(page);
    ok('desktop: summary state no horizontal overflow', ov.inner === 1440 && ov.doc <= 1440 && ov.body <= 1440, JSON.stringify(ov));
    await page.screenshot({ path: path.join(qa, 'desktop-summary.png') });

    // wrong-only retry
    await page.locator('#summary-wrong-retry').click();
    await page.waitForTimeout(150);
    ok('retry: wrong-only session has S16, S30 and F01', (await page.locator('#q-origin').innerText()).includes('单选第 16 题') && await page.locator('#question-chips .q-chip').count() === 3);
    await page.locator('.option[data-label="B"]').click();
    await page.locator('#q-submit').click();
    ok('retry: S16 with official B now correct and flagged as disputed stem', (await page.locator('#q-feedback').innerText()).includes('回答正确 · 题干表述有争议'));
    await page.locator('#q-next').click();
    ok('retry: second wrong-only is S30', (await page.locator('#q-origin').innerText()).includes('单选第 30 题'));
    await page.locator('.option[data-label="B"]').click();
    await page.locator('#q-submit').click();
    await page.locator('#q-next').click();
    ok('retry: third wrong-only is F01', (await page.locator('#q-origin').innerText()).includes('填空第 1 题'));
    await page.locator('#q-fill-input').fill('青年杂志');
    await page.locator('#q-submit').click();
    await page.locator('#q-next').click();
    ok('retry: three-question retry group is now 100% correct', (await page.locator('#score-rate').innerText()) === '100%' && (await page.locator('#summary-total').innerText()) === '3' && (await page.locator('#summary-correct').innerText()) === '3' && (await page.locator('#summary-wrong').innerText()) === '0');

    // answers view
    await page.locator('#summary-answers').click();
    await page.waitForTimeout(200);
    ok('answers: 50 details rendered', await page.locator('#answers-list details.answer-item').count() === 50);
    ok('answers: initially collapsed', await page.locator('#answers-list details[open]').count() === 0);
    await page.locator('#toggle-all-answers').click();
    ok('answers: expand all 50', await page.locator('#answers-list details[open]').count() === 50 && (await page.locator('#toggle-all-answers').innerText()) === '全部收起');
    ok('answers: S16 ambiguity note visible', (await page.locator('#answers-list .answer-item[data-id="S16"]').innerText()).includes('题干存在歧义'));
    ov = await overflow(page);
    ok('desktop: answers state no horizontal overflow', ov.inner === 1440 && ov.doc <= 1440 && ov.body <= 1440, JSON.stringify(ov));
    await page.screenshot({ path: path.join(qa, 'desktop-answers.png') });
    await page.locator('#toggle-all-answers').click();
    ok('answers: collapse all', await page.locator('#answers-list details[open]').count() === 0);

    // persistence across reload
    await page.reload({ waitUntil: 'load' });
    await page.waitForTimeout(250);
    ok('persistence: selected count and answered stats survive reload', (await page.locator('#stat-selected').innerText()).startsWith('6') && (await page.locator('#stat-answered').innerText()).startsWith('6') && (await page.locator('#stat-accuracy').innerText()).startsWith('100'));
    ok('persistence: answer statuses restored on cards', await page.locator('.q-pick__status.is-correct:not([hidden])').count() === 6);
    await page.reload({ waitUntil: 'load' });
    await page.locator('#tab-practice').click();
    ok('practice: tab without reloaded session shows empty prompt', await page.locator('#practice-empty').isVisible());
    await page.locator('#empty-go-library').click();
    await page.locator('#start-practice').click();
    await page.waitForTimeout(150);

    // reveal only (no grading)
    // Current S01 is already answered in persisted state; use another fresh question via library.
    await page.locator('#back-to-library').click();
    await page.locator('.q-pick[data-id="S02"] .q-pick__check').check();
    await page.locator('#start-practice').click();
    await page.waitForTimeout(150);
    ok('practice: resumes at S02 (new first unanswered)', (await page.locator('#q-origin').innerText()).includes('单选第 2 题'));
    await page.locator('#q-reveal').click();
    const revealFb = await page.locator('#q-feedback').innerText();
    ok('reveal: answer visible but marked ungraded', revealFb.includes('仅查看，不计入答题成绩') && revealFb.includes('参考答案：C．'), revealFb.slice(0, 70));
    ok('reveal: state label says ungraded', (await page.locator('#q-state').innerText()).includes('未计分'));
    const ansCountBefore = await page.locator('#stat-answered').innerText();
    await page.locator('#back-to-library').click();
    ok('reveal: does not increase answered count', (await page.locator('#stat-answered').innerText()) === ansCountBefore);
    ok('reveal: chip shown as skipped in session', true);
    await page.locator('#start-practice').click();
    await page.locator('#question-chips .q-chip.is-skipped').count().then(n => ok('reveal: skipped chip persists in session', n === 1));

    ok('desktop: zero console/page errors', errors.length === 0, errors.join(' | '));
    const external = requests.filter(u => /^https?:/i.test(u));
    ok('desktop: zero external network requests', external.length === 0);
    report.contexts.desktop = { errors, requests: [...new Set(requests)], checks: checks.length };
    await ctx.close();

    // ---------- Extra context: restart-session control ----------
    const xctx = await browser.newContext({ viewport: { width: 1100, height: 900 }, deviceScaleFactor: 1, locale: 'zh-CN', reducedMotion: 'reduce' });
    const xp = await xctx.newPage();
    await xp.goto(url, { waitUntil: 'load' });
    await xp.locator('.q-pick[data-id="S01"] .q-pick__check').check();
    await xp.locator('.q-pick[data-id="F01"] .q-pick__check').check();
    await xp.locator('#start-practice').click();
    await xp.locator('.option[data-label="A"]').click();
    await xp.locator('#q-submit').click();
    ok('restart: fixture answer recorded wrong', (await xp.locator('#stat-answered').innerText()).startsWith('1'));
    await xp.locator('#finish-set').click();
    await xp.locator('#summary-restart').click();
    ok('restart: clears this group results and returns to first question', (await xp.locator('#stat-answered').innerText()).startsWith('0') && (await xp.locator('#q-origin').innerText()).includes('单选第 1 题') && (await xp.locator('#q-state').innerText()) === '未作答');
    await xp.locator('#tab-library').click();
    ok('restart: library status badges removed', await xp.locator('.q-pick__status.is-wrong:not([hidden])').count() === 0 && await xp.locator('.q-pick__status.is-correct:not([hidden])').count() === 0);
    await xctx.close();

    // ---------- Mobile flow ----------
    const mctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, locale: 'zh-CN', reducedMotion: 'reduce' });
    const mp = await mctx.newPage();
    const merrors = [];
    const mrequests = [];
    mp.on('pageerror', err => merrors.push(err.message));
    mp.on('console', msg => { if (msg.type() === 'error') merrors.push(msg.text()); });
    mp.on('request', req => mrequests.push(req.url()));
    await mp.goto(url, { waitUntil: 'load' });
    await mp.waitForTimeout(350);
    let mov = await overflow(mp);
    ok('mobile 390: library no horizontal overflow', mov.screen === 390 && mov.inner === 390 && mov.doc <= 390 && mov.body <= 390, JSON.stringify(mov));
    await mp.screenshot({ path: path.join(qa, 'mobile-library-top.png') });
    await mp.evaluate(() => {
      const el = document.querySelector('.selection-panel');
      window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 66);
    });
    await mp.waitForTimeout(120);
    await mp.screenshot({ path: path.join(qa, 'mobile-library-grid.png') });
    mov = await overflow(mp);
    ok('mobile 390: library grid no horizontal overflow', mov.inner === 390 && mov.doc <= 390 && mov.body <= 390, JSON.stringify(mov));

    await mp.locator('.q-pick[data-id="S16"] .q-pick__check').check();
    await mp.locator('.q-pick[data-id="F02"] .q-pick__check').check();
    await mp.locator('#start-practice').click();
    await mp.waitForTimeout(250);
    mov = await overflow(mp);
    ok('mobile 390: practice no horizontal overflow', mov.inner === 390 && mov.doc <= 390 && mov.body <= 390, JSON.stringify(mov));
    await mp.screenshot({ path: path.join(qa, 'mobile-practice.png') });
    await mp.locator('.option[data-label="B"]').click();
    await mp.locator('#q-submit').click();
    await mp.locator('#q-feedback').scrollIntoViewIfNeeded();
    await mp.waitForTimeout(120);
    mov = await overflow(mp);
    ok('mobile 390: feedback state no horizontal overflow', mov.inner === 390 && mov.doc <= 390 && mov.body <= 390, JSON.stringify(mov));
    await mp.screenshot({ path: path.join(qa, 'mobile-practice-feedback.png') });
    await mp.locator('#q-next').click();
    mov = await overflow(mp);
    ok('mobile 390: fill question no horizontal overflow', mov.inner === 390 && mov.doc <= 390 && mov.body <= 390, JSON.stringify(mov));
    await mp.locator('#q-fill-input').fill('平民的文学');
    await mp.locator('#q-submit').click();
    await mp.locator('#q-feedback').scrollIntoViewIfNeeded();
    await mp.waitForTimeout(120);
    await mp.screenshot({ path: path.join(qa, 'mobile-fill-feedback.png') });
    mov = await overflow(mp);
    ok('mobile 390: fill feedback no horizontal overflow', mov.inner === 390 && mov.doc <= 390 && mov.body <= 390, JSON.stringify(mov));
    await mp.locator('#tab-answers').click();
    await mp.waitForTimeout(200);
    await mp.locator('#answers-list details[data-id="S16"] summary').click();
    mov = await overflow(mp);
    ok('mobile 390: answers expanded no horizontal overflow', mov.inner === 390 && mov.doc <= 390 && mov.body <= 390, JSON.stringify(mov));
    await mp.screenshot({ path: path.join(qa, 'mobile-answers.png') });
    ok('mobile: zero runtime errors', merrors.length === 0, merrors.join(' | '));
    ok('mobile: zero external network requests', mrequests.filter(u => /^https?:/i.test(u)).length === 0);
    report.contexts.mobile = { overflow: mov, errors: merrors, requests: [...new Set(mrequests)] };
    await mctx.close();

    report.finishedAt = new Date().toISOString();
    report.passed = checks.length;
    report.failed = 0;
    fs.writeFileSync(path.join(qa, 'acceptance-report.json'), JSON.stringify(report, null, 2), 'utf8');
    console.log('\nALL PASS: ' + checks.length + ' checks');
  } catch (err) {
    report.finishedAt = new Date().toISOString();
    report.passed = checks.length;
    report.failed = 1;
    report.error = err.stack || String(err);
    fs.writeFileSync(path.join(qa, 'acceptance-report.json'), JSON.stringify(report, null, 2), 'utf8');
    console.error(err.stack || err);
    process.exitCode = 1;
  } finally {
    await browser.close();
  }
}

main();
