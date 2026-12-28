const fs=require('fs');const root='D:/dsh save/projects/ideology-law-zero-20261223/';let s=fs.readFileSync(root+'qa/acceptance.mjs','utf8');
s=s.replace("const htmlFile = fs.readdirSync(path.join(root, 'dist')).find(f => f.endsWith('.html'));\nconst target = path.join(root, 'dist', htmlFile);", "const target = path.join(root, 'dist', '思想道德与法治-零基础明理笃行-全面版-期末更新版.html');\nconst oldTarget = path.join(root, 'dist', '思想道德与法治-零基础明理笃行-全面版.html');");
s=s.replace("fs.writeFileSync(path.join(root, 'qa', 'acceptance-report.json')", "fs.writeFileSync(path.join(root, 'qa', 'acceptance-20261228-report.json')");
const marker="const report = {";
const extra=`
await test('2026-12-28 更新：12·25最新考试、宪法发展、法治新案例与新增24题', async () => {
  assert.equal(DATA.cards.length, 92);
  assert.equal(DATA.quiz.length, 178);
  assert.equal(DATA.quiz[DATA.quiz.length - 1].id, 'q178');
  const oldHash = fs.createHash('sha256').update(fs.readFileSync(oldTarget)).digest('hex').toUpperCase();
  assert.equal(oldHash, '4E364BB97493D5BCE541C408F929FE0EC89D8A7BFFC151CA728C776381B174AE');
  const { context, page } = await fresh();
  try {
    await open(page, '#home');
    assert.match(await page.locator('.quiz-intro').innerText(), /178/);
    await page.locator('.hero-cta .btn-primary').click();
    await waitHash(page, '#learn/core/exam_route');
    const examText = await page.locator('.study-card').innerText();
    assert.match(examText, /20单选＋15多选＋1道材料分析|20单选/);
    assert.match(examText, /12月29日/);
    assert.match(examText, /多选、少选均不得分/);
    assert.match(examText, /平时占60%/);
    assert.match(examText, /理想信念的四大作用/);
    await open(page, '#learn/all/constitution_history');
    const chText = await page.locator('.study-card').innerText();
    assert.match(chText, /钦定宪法大纲/);
    assert.match(chText, /第一届政协/);
    assert.match(chText, /1975年、1978年宪法/);
    await open(page, '#learn/all/law_guarantee_1225');
    assert.match(await page.locator('.study-card').innerText(), /制度、秩序、权利、发展/);
    assert.match(await page.locator('.study-card').innerText(), /长江保护法/);
    await open(page, '#learn/all/legislation_1225');
    assert.match(await page.locator('.study-card').innerText(), /制定、修改、废止、认可/);
    assert.match(await page.locator('.study-card').innerText(), /72条增至130条|72.*130/);
    await open(page, '#learn/all/law_daily_cases');
    assert.match(await page.locator('.study-card').innerText(), /居住权/);
    assert.match(await page.locator('.study-card').innerText(), /大数据杀熟/);
    await open(page, '#atlas');
    assert.match(await page.locator('[data-atlas-era="law"]').innerText(), /法治基础/);
    await page.locator('[data-atlas-era="law"]').click();
    assert.equal(await page.locator('.atlas-card').count(), DATA.cards.filter(c => c.era === 'law').length);
    await page.locator('#atlas-search').fill('钦定宪法大纲');
    assert.ok(await page.locator('.atlas-card').count() >= 1);
  } finally { await context.close(); }
});

`;
s=s.replace(marker,extra+marker);
fs.writeFileSync(root+'qa/acceptance-20261228.mjs',s);console.log('written');
