// Isolated boot invitation check: genuine keyboard Escape and handoff.
// Test fixtures only; no real-device storage is touched.
const {startFixtureServer}=require('./fixture-server');
const assert=require('assert'),puppeteer=require('puppeteer-core');
process.env.LD_LIBRARY_PATH=['/tmp/chr-libs/lib',process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
const chromium=require('@sparticuz/chromium').default;
(async()=>{
 const server=await startFixtureServer();let browser;
 try{
  browser=await puppeteer.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:chromium.headless,defaultViewport:{width:390,height:844,hasTouch:true}});
  const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.setRequestInterception(true);page.on('request',r=>r.url().startsWith('http://127.0.0.1:8799/')?r.continue():r.abort());
  await page.evaluateOnNewDocument(()=>{localStorage.setItem('crewAssist.profile',JSON.stringify({name:'Fixture',gender:'Male',rank:'FS'}));localStorage.setItem('crewAssist.wnSeen','1.48.5');localStorage.removeItem('crewAssist.spotMainDone');localStorage.removeItem('crewAssist.spotDone');localStorage.removeItem('crewAssist.spotMainDeclined');localStorage.removeItem('crewAssist.hideWhatsNew');localStorage.setItem('crewAssist.installHintDone','1');window.lucide={createIcons(){}}});
  const negative=process.env.CA_SUPPRESS_PROMPT_ESCAPE==='1',attempts=negative?1:10,failures=[];
  for(let i=0;i<attempts;i++){
   await page.goto('http://127.0.0.1:8799/',{waitUntil:'domcontentloaded'});await page.waitForSelector('#ca-spot-prompt-backdrop',{timeout:20000});
   await page.waitForFunction(()=>document.activeElement && document.activeElement.id==='ca-spot-prompt-next',{timeout:5000});
   await page.keyboard.press('Tab');assert.equal(await page.evaluate(()=>document.activeElement.id),'ca-spot-prompt-skip','first Tab');
   await page.keyboard.press('Tab');assert.equal(await page.evaluate(()=>document.activeElement.id),'ca-spot-prompt-next','second Tab');
   await page.evaluate(suppress=>{
    window.__escapeTrace=[];window.__escapeObserve=e=>{if(e.key==='Escape')window.__escapeTrace.push({target:e.target&&(e.target.id||e.target.tagName),trusted:e.isTrusted,focus:document.activeElement&&(document.activeElement.id||document.activeElement.tagName)});};window.addEventListener('keydown',window.__escapeObserve,true);
    if(suppress){window.__suppressEscape=e=>{if(e.key==='Escape')e.stopImmediatePropagation()};window.addEventListener('keydown',window.__suppressEscape,true)}
   },negative);
   await page.keyboard.press('Escape');
   try{
    await page.waitForFunction(()=>{const b=document.getElementById('ca-spot-prompt-backdrop');return !b||(b.classList.contains('ca-prompt-out')&&b.style.pointerEvents==='none')},{timeout:5000});
    await page.waitForFunction(()=>!document.getElementById('ca-spot-prompt-backdrop')&&!document.getElementById('whatsnew-backdrop').classList.contains('hidden'),{timeout:10000});
    const state=await page.evaluate(()=>({declined:localStorage.getItem('crewAssist.spotMainDeclined'),done:localStorage.getItem('crewAssist.spotDone'),events:window.__escapeTrace}));
    if(state.declined!=='1'||state.done!==null||state.events.length!==1||!state.events[0].trusted)failures.push({attempt:i+1,state});
   }catch(e){const state=await page.evaluate(()=>{const b=document.getElementById('ca-spot-prompt-backdrop');return {focus:document.activeElement&&(document.activeElement.id||document.activeElement.tagName),hasFocus:document.hasFocus(),events:window.__escapeTrace,classes:b&&b.className,pointerEvents:b&&b.style.pointerEvents,declined:localStorage.getItem('crewAssist.spotMainDeclined')}});failures.push({attempt:i+1,state,error:e.message});}
  }
  assert.deepStrictEqual(errors,[],'page errors');assert.deepStrictEqual(failures,[],'invitation escape');console.log(attempts+'/'+attempts+' invitation Escape and What’s New handoffs passed');
 }finally{if(browser)await browser.close();await server.stop()}
})().catch(e=>{console.error(e);process.exitCode=1});
