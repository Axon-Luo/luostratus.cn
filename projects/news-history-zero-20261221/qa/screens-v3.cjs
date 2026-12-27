const {chromium}=require('C:/Users/LuoYun/AppData/Roaming/npm/node_modules/playwright');
const fs=require('fs'),path=require('path'),{pathToFileURL}=require('url');
const root='D:/dsh save/projects/news-history-zero-20261221';
const out=path.join(root,'qa','shots-v3');fs.mkdirSync(out,{recursive:true});
const file=path.join(root,'dist','中国新闻史-零基础识人识事-全面版-增补版.html');const url=pathToFileURL(file).href;
(async()=>{const b=await chromium.launch({headless:true});const errs=[];
async function cap(name,viewport,hash,full=true,action){const c=await b.newContext({viewport,deviceScaleFactor:1});const p=await c.newPage();p.on('pageerror',e=>errs.push(name+' '+e.message));p.on('console',m=>{if(m.type()==='error')errs.push(name+' '+m.text())});await p.goto(url+'#'+hash,{waitUntil:'load'});await p.waitForTimeout(500);if(action)await action(p);await p.screenshot({path:path.join(out,name+'.png'),fullPage:full});console.log(name,await p.title());await c.close();}
await cap('desktop-home',{width:1440,height:1000},'home');
await cap('desktop-atlas-privatepress',{width:1440,height:1000},'atlas/privatepress');
await cap('desktop-card-privatepress',{width:1440,height:1000},'learn/all/minying_overview');
await cap('desktop-card-sprint',{width:1440,height:1000},'learn/all/answer_templates');
await cap('desktop-timeline-bottom',{width:1440,height:1000},'timeline',false,async p=>{await p.locator('#era-sprint').scrollIntoViewIfNeeded();await p.waitForTimeout(300);});
await cap('mobile-home',{width:390,height:844},'home');
await cap('mobile-card-privatepress',{width:390,height:844},'learn/all/shenbao_77');
await cap('mobile-atlas-sprint',{width:390,height:844},'atlas/sprint',false);
console.log('errors',JSON.stringify(errs));await b.close();if(errs.length)process.exitCode=1;})();
