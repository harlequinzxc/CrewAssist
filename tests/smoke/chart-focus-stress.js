// Focused reproduction of chart focus after expanding/collapsing insights.
// Isolated local fixture only; failure reports measured geometry.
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
  const failures=[];const negative=process.env.CA_DISABLE_CHART_FOCUS==='1', attempts=negative?1:5;
  for(let i=0;i<attempts;i++){
   await page.evaluate(()=>{
    const date='2026-10-20',leg=(fn,dep,arr,std,sta)=>({fn,dep,arr,ymd:date,stdYmd:date,staYmd:date,std,sta,pos:false});
    localStorage.setItem('crewAssist.allFlights',JSON.stringify({'2026-10':[leg('111','SIN','KUL','10:00','11:00'),leg('112','KUL','SIN','12:00','13:00')]}));
    localStorage.setItem('crewAssist.archive',JSON.stringify([{id:'fixture',savedAt:'2026-10-20T00:00:00Z',monthKey:'2026-10',sectorDate:date,amount:200,stationDisplay:'KUL',flightType:'Turnaround'}]));showArchiveOverlay();
   });
   await sleep(400);await page.evaluate(()=>document.getElementById('ca-arch-ins-toggle').click());await sleep(400);
   await page.evaluate(()=>document.getElementById('ca-arch-ins-mtoggle').click());await sleep(350);await page.evaluate(()=>document.getElementById('ca-arch-ins-mtoggle').click());await sleep(350);
   await page.evaluate(()=>document.querySelector('.ca-arch-worktoggle').click());await sleep(350);await page.evaluate(()=>closeArchSub());await sleep(350);
   if(negative)await page.evaluate(()=>{document.getElementById('ca-arch-scroll').scrollTo=()=>{}});
   await page.evaluate(()=>document.querySelector('#ca-arch-chart .ca-arch-barcol[data-mk="2026-10"]').click());
   try{await page.waitForFunction(()=>{const sc=document.getElementById('ca-arch-scroll'),tr=document.getElementById('ca-arch-trend'),g=document.querySelector('#ca-arch-list .ca-arch-group');if(!sc||!tr||!g)return false;const sr=sc.getBoundingClientRect(),cr=tr.getBoundingClientRect(),gr=g.getBoundingClientRect();return Math.abs(cr.top-sr.top)<=2&&gr.bottom<=sr.bottom&&g.classList.contains('ca-arch-collapsed')},{timeout:8000});}
   catch(e){const info=await page.evaluate(()=>{const sc=document.getElementById('ca-arch-scroll'),tr=document.getElementById('ca-arch-trend'),g=document.querySelector('#ca-arch-list .ca-arch-group'),sr=sc.getBoundingClientRect(),cr=tr.getBoundingClientRect(),gr=g.getBoundingClientRect();return{scrollTop:sc.scrollTop,scrollHeight:sc.scrollHeight,padding:sc.style.paddingBottom,chartTop:cr.top-sr.top,chartBottom:cr.bottom-sr.top,groupBottom:gr.bottom-sr.top,viewport:sr.height,folded:g.classList.contains('ca-arch-collapsed'),visibility:document.visibilityState}});failures.push({attempt:i+1,...info});}
   await page.evaluate(()=>closeArchOverlay());await sleep(400);
  }
  assert.deepStrictEqual(errors,[],'page errors');assert.deepStrictEqual(failures,[],'chart focus mismatches');console.log(attempts+'/'+attempts+' isolated chart focus scenarios passed');
 }finally{if(browser)await browser.close();await server.stop()}
})().catch(e=>{console.error(e);process.exitCode=1});
