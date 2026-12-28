const {chromium}=require('C:/Users/LuoYun/AppData/Roaming/npm/node_modules/playwright');
const fs=require('fs'),path=require('path'),{pathToFileURL}=require('url');
const root='D:/dsh save/projects/modern-chinese-lit-zero-20261221';const out=path.join(root,'qa','shots-update-20261228-top');fs.mkdirSync(out,{recursive:true});
const url=pathToFileURL(path.join(root,'dist','中国现代文学作品选-零基础读人读作品-全面版-重中之重版.html')).href;
(async()=>{const b=await chromium.launch({headless:true});const errs=[];async function cap(name,viewport,hash,full=true,action){const c=await b.newContext({viewport,deviceScaleFactor:1});const p=await c.newPage();p.on('pageerror',e=>errs.push(name+' '+e.message));p.on('console',m=>{if(m.type()==='error')errs.push(name+' '+m.text())});await p.goto(url+'#'+hash,{waitUntil:'load'});await p.waitForTimeout(500);if(action)await action(p);await p.screenshot({path:path.join(out,name+'.png'),fullPage:full});console.log(name,await p.title());await c.close();}
await cap('desktop-home',{width:1440,height:1000},'home');
await cap('desktop-atlas-top',{width:1440,height:1000},'atlas',true,async p=>{await p.locator('[data-atlas-top]').click();await p.waitForTimeout(250);});
await cap('desktop-card-top-priority',{width:1440,height:1000},'learn/all/top_priority_1224');
await cap('desktop-card-poetry-framework',{width:1440,height:1000},'learn/all/poetry_framework_extra');
await cap('desktop-card-poetry20',{width:1440,height:1000},'learn/all/poetry20_extra');
await cap('desktop-card-aiqing-extra',{width:1440,height:1000},'learn/all/aiqing_poems_extra');
await cap('desktop-card-sishitongtang',{width:1440,height:1000},'learn/all/laoshe_sishitongtang');
await cap('desktop-card-lecture-works',{width:1440,height:1000},'learn/all/lecture_works_extra');
await cap('mobile-card-top-priority',{width:390,height:844},'learn/all/top_priority_1224');
await cap('mobile-atlas-top',{width:390,height:844},'atlas',true,async p=>{await p.locator('[data-atlas-top]').click();await p.waitForTimeout(250);});
console.log('errors',JSON.stringify(errs));await b.close();if(errs.length)process.exitCode=1;})();
