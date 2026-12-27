const fs=require('fs');
const root='D:/dsh save/projects/news-history-zero-20261221/';
let s=fs.readFileSync(root+'qa/acceptance.mjs','utf8');
s=s.replace("const target = path.join(root, 'dist', '中国新闻史-手机离线版.html');", "const target = path.join(root, 'dist', '中国新闻史-手机离线版-增补版.html');");
s=s.replace("assert.equal(DATA.cards.length, 71);", "assert.equal(DATA.cards.length, 92);");
s=s.replace("assert.equal(CORE_COUNT, 35);", "assert.equal(CORE_COUNT, 49);");
s=s.replace("assert.equal(MORE_COUNT, 36);", "assert.equal(MORE_COUNT, 43);");
s=s.replace("assert.equal(DATA.quiz.length, 120);", "assert.equal(DATA.quiz.length, 174);");
s=s.replace("for (let i = 1; i <= 120; i += 1)", "for (let i = 1; i <= 174; i += 1)");
s=s.split('.count(), 6)').join('.count(), 8)');
s=s.replace("figcaption", "figcaption");
s=s.replace("fs.writeFileSync(path.join(root, 'qa', 'acceptance-report.json')", "fs.writeFileSync(path.join(root, 'qa', 'acceptance-v3-mobile-report.json')");
const marker="const report = {";
const extra=`
await test('增补版：民营报业与大题冲刺新题可答', async () => {
  const { context, page } = await fresh();
  try {
    await open(page, '#learn/all/minying_overview');
    assert.match(await page.locator('.study-title').innerText(), /民营报业/);
    await open(page, '#learn/all/answer_templates');
    assert.match(await page.locator('.study-title').innerText(), /答题模板/);
    await open(page, '#quiz');
    await page.locator('[data-quiz-start="era"][data-quiz-era="sprint"]').click();
    assert.match(await page.locator('.quiz-progress-row').innerText(), /专项 · 08 大题冲刺/);
    assert.equal(await page.locator('.quiz-option').count(), 4);
  } finally { await context.close(); }
});

`;
s=s.replace(marker, extra+marker);
fs.writeFileSync(root+'qa/acceptance-v3-mobile.mjs',s);
console.log('written',s.length);
