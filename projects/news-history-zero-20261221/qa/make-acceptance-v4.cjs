const fs=require('fs');
const root='D:/dsh save/projects/news-history-zero-20261221/';
const v3a='BFF8EEB75DABE0D2B9E6EEECB7C3100F8776BD6110B17EEC47AD83972DBBBEAB';
const v3m='B00F7252EBC45A5E8FE8D2F4CED08E220BB8E00CD977ABEE59818A69FD1D4E10';
function adapt(src,targetOld,targetNew,reportName,mobile){
 let s=fs.readFileSync(root+src,'utf8');
 s=s.replace("const target = path.join(root, 'dist', '"+targetOld+"');", "const target = path.join(root, 'dist', '"+targetNew+"');\nconst v3ComprehensiveTarget = path.join(root, 'dist', '中国新闻史-零基础识人识事-全面版-增补版.html');\nconst v3MobileTarget = path.join(root, 'dist', '中国新闻史-手机离线版-增补版.html');");
 s=s.replace("assert.equal(DATA.quiz.length, 174);", "assert.equal(DATA.quiz.length, 190);\n  assert.equal(DATA.cards.filter(c => c.important).length, 24);\n  for (const c of DATA.cards.filter(c => c.important)) assert.ok(Array.isArray(c.teacherNote) && c.teacherNote.length > 0, '老师手记：' + c.id);");
 s=s.replace("for (let i = 1; i <= 174; i += 1)", "for (let i = 1; i <= 190; i += 1)");
 // add old v3 hashes after old checks near hash assertions
 s=s.replace("assert.equal(mobHash, 'EF57E4F5A3F94964AA74AB32C0313C284BC65CA0D991F9267AAB8DF540935E68');", "assert.equal(mobHash, 'EF57E4F5A3F94964AA74AB32C0313C284BC65CA0D991F9267AAB8DF540935E68');\n  assert.equal(crypto.createHash('sha256').update(fs.readFileSync(v3ComprehensiveTarget)).digest('hex').toUpperCase(), '"+v3a+"');\n  assert.equal(crypto.createHash('sha256').update(fs.readFileSync(v3MobileTarget)).digest('hex').toUpperCase(), '"+v3m+"');");
 s=s.replace("fs.writeFileSync(path.join(root, 'qa', '"+reportName+'old'+"')", "");
 s=s.replace(new RegExp("fs\\.writeFileSync\\(path\\.join\\(root, 'qa', '[^']+'\\)"), "fs.writeFileSync(path.join(root, 'qa', '"+reportName+"')");
 const marker="const report = {";
 const extra=`
await test('老师手记重点版：24 张重点卡带星标、手记与筛选，题库含新增 16 题', async () => {
  const { context, page } = await fresh();
  try {
    await open(page, '#home');
    assert.equal(await page.locator('.key-tip--teacher').count(), 1);
    assert.match(await page.locator('.key-tip--teacher').innerText(), /老师重点/);
    await open(page, '#atlas');
    assert.equal(await page.locator('.atlas-card .important-tag').count(), 24);
    assert.match(await page.locator('[data-atlas-important]').innerText(), /只看老师重点 · 24/);
    await page.locator('[data-atlas-important]').click();
    assert.equal(await page.locator('.atlas-card').count(), 24);
    assert.equal(await page.locator('[data-atlas-important]').getAttribute('aria-pressed'), 'true');
    await page.locator('#atlas-reset').click();
    assert.equal(await page.locator('.atlas-card').count(), DATA.cards.length);
    await page.locator('#atlas-search').fill('北平新闻专科学校');
    assert.ok(await page.locator('.atlas-card').count() >= 1);
    assert.match(await page.locator('.atlas-card').first().innerText(), /成舍我/);
    await open(page, '#learn/all/cheng_baoxi');
    assert.equal(await page.locator('.badge--important').count(), 1);
    assert.match(await page.locator('.teacher-note').innerText(), /北平新闻专科学校/);
    assert.ok(await page.locator('.teacher-note li').count() >= 3);
    await open(page, '#learn/all/shao');
    assert.match(await page.locator('.teacher-note').innerText(), /无产阶级新闻事业先驱/);
    await open(page, '#learn/all/huang_sprint');
    assert.match(await page.locator('.teacher-note').innerText(), /第一个职业记者/);
    await open(page, '#timeline');
    assert.equal(await page.locator('.tl-star').count(), 24);
    assert.equal(DATA.quiz.slice(-16).every(q => /^q1(7[5-9]|8[0-9]|90)$/.test(q.id)), true);
  } finally { await context.close(); }
});

`;
 s=s.replace(marker, extra+marker);
 return s;
}
fs.writeFileSync(root+'qa/acceptance-v4-comprehensive.mjs',adapt('qa/acceptance-v3-comprehensive.mjs','中国新闻史-零基础识人识事-全面版-增补版.html','中国新闻史-零基础识人识事-全面版-老师手记重点版.html','acceptance-v4-report.json',false));
fs.writeFileSync(root+'qa/acceptance-v4-mobile.mjs',adapt('qa/acceptance-v3-mobile.mjs','中国新闻史-手机离线版-增补版.html','中国新闻史-手机离线版-老师手记重点版.html','acceptance-v4-mobile-report.json',true));
console.log('written v4 QA scripts');
