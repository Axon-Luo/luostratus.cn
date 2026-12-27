const fs=require('fs');
const root='D:/dsh save/projects/news-history-zero-20261221/';
let s=fs.readFileSync(root+'archive-v2/acceptance-v2.mjs','utf8');
s=s.replace("const target = path.join(root, 'dist', '中国新闻史-零基础识人识事-全面版.html');", "const target = path.join(root, 'dist', '中国新闻史-零基础识人识事-全面版-增补版.html');\nconst previousTarget = path.join(root, 'dist', '中国新闻史-零基础识人识事-全面版.html');\nconst oldMobileTarget = path.join(root, 'dist', '中国新闻史-手机离线版.html');");
s=s.replace("assert.equal(DATA.cards.length, 71);", "assert.equal(DATA.cards.length, 92);");
s=s.replace("assert.equal(CORE_COUNT, 35);", "assert.equal(CORE_COUNT, 49);");
s=s.replace("assert.equal(MORE_COUNT, 36);", "assert.equal(MORE_COUNT, 43);");
s=s.replace("assert.equal(DATA.quiz.length, 120);", "assert.equal(DATA.quiz.length, 174);");
s=s.replace("for (let i = 1; i <= 120; i += 1)", "for (let i = 1; i <= 174; i += 1)");
s=s.split('.count(), 6)').join('.count(), 8)');
s=s.replace("六个核心页面", "八个核心页面");
s=s.replace("assert.equal(hash, '092ABF8C9AA876D1BE3E7A99719BB0BD9A2C6E53FFF022D0732C1D07DFF68727');\n});", "assert.equal(hash, '092ABF8C9AA876D1BE3E7A99719BB0BD9A2C6E53FFF022D0732C1D07DFF68727');\n  const prevHash = crypto.createHash('sha256').update(fs.readFileSync(previousTarget)).digest('hex').toUpperCase();\n  assert.equal(prevHash, 'AF15B0A97B7A56850D29C8E89BE8B1EDF82342A863B52202BD0DD8DA2778385D');\n  const mobHash = crypto.createHash('sha256').update(fs.readFileSync(oldMobileTarget)).digest('hex').toUpperCase();\n  assert.equal(mobHash, 'EF57E4F5A3F94964AA74AB32C0313C284BC65CA0D991F9267AAB8DF540935E68');\n});");
s=s.replace("fs.writeFileSync(path.join(root, 'qa', 'acceptance-report.json')", "fs.writeFileSync(path.join(root, 'qa', 'acceptance-v3-report.json')");
const marker="const report = {";
const extra=`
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

`;
s=s.replace(marker, extra+marker);
fs.writeFileSync(root+'qa/acceptance-v3-comprehensive.mjs',s);
console.log('written',s.length);
