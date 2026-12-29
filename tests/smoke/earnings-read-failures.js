// Real Chromium checks for unreadable earnings and review safety.
const {startFixtureServer}=require('./fixture-server');
const assert=require('assert'), puppeteer=require('puppeteer-core');
process.env.LD_LIBRARY_PATH=['/tmp/chr-libs/lib',process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
const chromium=require('@sparticuz/chromium').default;
(async()=>{
 const server=await startFixtureServer();let browser;
 try{
  browser=await puppeteer.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:chromium.headless,defaultViewport:{width:390,height:844}});
  const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.setRequestInterception(true);page.on('request',r=>r.url().startsWith('http://127.0.0.1:8799/')?r.continue():r.abort());
  await page.evaluateOnNewDocument(()=>{localStorage.setItem('crewAssist.profile',JSON.stringify({name:'Test',gender:'M',rank:'FS'}));localStorage.setItem('crewAssist.wnSeen','99.0.0');localStorage.setItem('crewAssist.spotMainDone','1');localStorage.setItem('crewAssist.installHintDone','1')});
  await page.goto('http://127.0.0.1:8799/',{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>typeof persistArchiveSaving==='function');
  const issues=await page.evaluate(()=>{
   const key='crewAssist.archive',p=Storage.prototype,get=p.getItem,old=JSON.stringify([{id:'old',monthKey:'2026-12',sectorDate:'2026-12-01',flightType:'Layover',stationDisplay:'LHR',amount:55}]),incoming={id:'new',monthKey:'2026-12',sectorDate:'2026-12-05',flightType:'Layover',stationDisplay:'KUL',amount:40},issues=[];
   let alerts=[];window.appAlert=m=>{alerts.push(String(m));return Promise.resolve()};
   for(const mode of ['read-error','corrupt','wrong-shape','empty']){
    localStorage.setItem(key,mode==='corrupt'?'{broken':mode==='wrong-shape'?'{}':mode==='empty'?'':old);const before=get.call(localStorage,key);let injected=false;alerts=[];
    if(mode==='read-error')p.getItem=function(k){if(k===key&&!injected){injected=true;throw Error('read failure')}return get.call(this,k)};
    let res;try{res=persistArchiveSaving([incoming])}finally{p.getItem=get}
    if((mode==='read-error'&&!injected)||res.ok!==false||get.call(localStorage,key)!==before||!alerts.length)issues.push(mode);
   }
   localStorage.setItem(key,old);alerts=[];let hit=false;p.getItem=function(k){if(k===key&&!hit){hit=true;throw Error('read failure')}return get.call(this,k)};
   let panel;try{panel=openSaveReviewPanel(document.getElementById('results-content'),[incoming],()=>{})}finally{p.getItem=get}
   if(!hit||panel!==null||!alerts.length||get.call(localStorage,key)!==old)issues.push('review');
   let confirmed=false;panel=openSaveReviewPanel(document.getElementById('results-content'),[incoming],()=>{confirmed=true});localStorage.setItem(key,JSON.stringify([incoming]));panel.querySelector('#ca-save-confirm').click();if(confirmed)issues.push('changed review');
   localStorage.setItem(key,old);const res=persistArchiveSaving([incoming]);if(!res.ok||JSON.parse(get.call(localStorage,key)).length!==2)issues.push('retry');
   let offered=0;window.archShareOrDownload=()=>offered++;window.closeArchSub=()=>{};
   for(const kind of ['json','csv']) for(const mode of ['read-error','corrupt','wrong-shape','empty']){
    localStorage.setItem(key,mode==='corrupt'?'{broken':mode==='wrong-shape'?'{}':mode==='empty'?'':old);const before=get.call(localStorage,key);let injected=false;alerts=[];offered=0;
    if(mode==='read-error')p.getItem=function(k){if(k===key&&!injected){injected=true;throw Error('read failure')}return get.call(this,k)};
    try{archDoExport(kind)}finally{p.getItem=get}
    if((mode==='read-error'&&!injected)||offered||!alerts.some(x=>x.includes('No earnings file was exported'))||get.call(localStorage,key)!==before)issues.push('export '+kind+' '+mode);
   }
   localStorage.setItem(key,old);offered=0;archDoExport('json');archDoExport('csv');if(offered!==2)issues.push('normal earnings exports');
   return issues;
  });
  assert.deepStrictEqual(issues,[]);assert.deepStrictEqual(errors,[]);console.log('Earnings read-failure, review and export checks passed in Chromium');
 }finally{if(browser)await browser.close();await server.stop()}
})().catch(e=>{console.error(e);process.exitCode=1});
