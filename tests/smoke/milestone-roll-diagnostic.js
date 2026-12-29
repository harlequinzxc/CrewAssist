// Focused observation of the milestone roll. Uses an isolated fixture only.
// It records whether the roll actually happened, not only one sampled instant.
const {startFixtureServer}=require('./fixture-server');
const assert=require('assert'),puppeteer=require('puppeteer-core');
process.env.LD_LIBRARY_PATH=['/tmp/chr-libs/lib',process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
const chromium=require('@sparticuz/chromium').default,sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const server=await startFixtureServer();let browser;
 try{
  browser=await puppeteer.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:chromium.headless,defaultViewport:{width:390,height:844,hasTouch:true}});
  const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await page.emulateTimezone('Asia/Singapore');
  await page.setRequestInterception(true);page.on('request',r=>r.url().startsWith('http://127.0.0.1:8799/')?r.continue():r.abort());
  await page.evaluateOnNewDocument(()=>{
   const D=Date,f=D.parse('2026-10-26T12:00:00+08:00');window.Date=class extends D{constructor(...a){super(...(a.length?a:[f]))}static now(){return f}};
   localStorage.setItem('crewAssist.profile',JSON.stringify({name:'Fixture',gender:'Male',rank:'FS'}));localStorage.setItem('crewAssist.wnSeen','99.0.0');localStorage.setItem('crewAssist.spotMainDone','1');localStorage.setItem('crewAssist.installHintDone','1');window.lucide={createIcons(){}};
  });
  await page.goto('http://127.0.0.1:8799/',{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>typeof showArchiveOverlay==='function');
  const negative=process.env.CA_DISABLE_MILESTONE_ROLL==='1', runs=negative?1:8, failures=[];let fixedSamplesMissed=0;
  if(negative)await page.evaluate(()=>{window.caNumRoll=()=>{}});
  for(let i=0;i<runs;i++){
   const stall=!negative&&i>=5;
   await page.evaluate(stall=>{
    const ent=(id,date,amount)=>({id,savedAt:date+'T10:00:00Z',monthKey:date.slice(0,7),sectorDate:date,stationDisplay:'SIN/KUL',amount,flightType:'Turnaround',detail:{v:1,type:'both',ifaTotal:amount,lmaTotal:0,bonusCount:0,bonusAmount:0,grandTotal:amount,sectors:[],stations:[]}});
    const future=ent('k1','2026-10-27',696.91);future.endAt=Date.now()+6*3600*1000;localStorage.setItem('crewAssist.archive',JSON.stringify([ent('k0','2026-10-21',300),future]));
    const ctx=document.getElementById('ca-arch-m-ctx');window.__rollTrace=[];window.__rollStart=performance.now();
    const sample=()=>({ms:Math.round(performance.now()-window.__rollStart),cells:ctx.querySelectorAll('.ca-rollc').length,wraps:ctx.querySelectorAll('.ca-rollwrap').length,icon:!!ctx.querySelector('i[data-lucide="target"]'),direct:[...ctx.children].filter(x=>x.classList.contains('ca-rollc')).length});
    window.__rollSample=sample;window.__rollObserver=new MutationObserver(()=>{const x=sample();const last=window.__rollTrace[window.__rollTrace.length-1];if(!last||x.cells!==last.cells||x.wraps!==last.wraps||x.icon!==last.icon||x.direct!==last.direct)window.__rollTrace.push(x)});
    window.__rollObserver.observe(ctx,{childList:true,subtree:true});showArchiveOverlay();
    // Explicitly exercise delayed test sampling, not app behavior under real load.
    if(stall)setTimeout(()=>{const until=performance.now()+900;while(performance.now()<until){}},420);
   },stall);
   await sleep(460);const sampled=await page.evaluate(()=>window.__rollSample());
   try { await page.waitForFunction(() => window.__rollTrace.some(x=>x.cells>0) && window.__rollSample().cells===0, {timeout:8000}); } catch(e) { /* The final assertion reports the complete trace. */ }
   const trace=await page.evaluate(()=>{window.__rollObserver.disconnect();return {trace:window.__rollTrace,final:window.__rollSample(),label:document.getElementById('ca-arch-m-ctx-label').textContent}});
   const began=trace.trace.some(x=>x.cells>0&&x.wraps>0&&x.icon&&x.direct===0);
   const bad=trace.trace.some(x=>x.cells>0&&(!x.icon||x.direct!==0));
   if(!(sampled.cells>0&&sampled.wraps>0&&sampled.icon&&sampled.direct===0))fixedSamplesMissed++;
   if(!began||bad||trace.final.cells!==0||trace.label!=='Remaining to earn')failures.push({attempt:i+1,stall,sampled,...trace});
   await page.evaluate(()=>{closeArchOverlay();delete window.__rollObserver;delete window.__rollSample;delete window.__rollTrace;delete window.__rollStart});await sleep(400);
  }
  assert.deepStrictEqual(errors,[],'page errors');assert.deepStrictEqual(failures,[],'milestone animation structure');
  console.log(runs+'/'+runs+' milestone animations observed; fixed 460ms sample missed '+fixedSamplesMissed+' (includes '+Math.max(0,runs-5)+' induced-stall cases)');
 }finally{if(browser)await browser.close();await server.stop()}
})().catch(e=>{console.error(e);process.exitCode=1});
