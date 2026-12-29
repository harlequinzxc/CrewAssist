const { startFixtureServer } = require('./fixture-server');
// Focused phone-size check for the two on-demand Earnings sheets.
const {spawn}=require('child_process');
const puppeteer=require('puppeteer-core');
process.env.LD_LIBRARY_PATH=['/tmp/chr-libs/lib',process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
const chromium=require('@sparticuz/chromium').default;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{
 const server=await startFixtureServer(); let browser;
 try {
  browser=await puppeteer.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:chromium.headless,defaultViewport:{width:390,height:844,hasTouch:true}});
  const page=await browser.newPage(),errors=[]; page.on('pageerror',e=>errors.push(e.message));
  await page.setRequestInterception(true);page.on('request',r=>/^http:\/\/127\.0\.0\.1:8799\//.test(r.url())?r.continue():r.abort());
  await page.evaluateOnNewDocument(()=>{
   const D=Date,f=D.parse('2026-12-16T02:00:00+08:00');window.Date=class extends D{constructor(...a){super(...(a.length?a:[f]))}static now(){return f}};
   localStorage.setItem('crewAssist.profile',JSON.stringify({name:'Test',gender:'Male',rank:'FS',basicSalary:4000}));
   localStorage.setItem('crewAssist.wnSeen','1.72.19');localStorage.setItem('crewAssist.spotMainDone','1');localStorage.setItem('crewAssist.installHintDone','1');
   localStorage.setItem('crewAssist.archive',JSON.stringify([{id:'a',monthKey:'2026-12',sectorDate:'2026-12-20',amount:300,detail:{ifaTotal:200,lmaTotal:100}}]));
   localStorage.setItem('crewAssist.dutyDays',JSON.stringify({'2024-04':[{ymd:'2024-04-01',kind:'off'}], '2027-10':[{ymd:'2027-10-01',kind:'off'}]}));
   localStorage.setItem('crewAssist.allFlights',JSON.stringify({'2026-12':[{fn:'1',dep:'SIN',arr:'KUL',ymd:'2026-12-20',stdYmd:'2026-12-20',staYmd:'2026-12-20',std:'10:00',sta:'11:00'},{fn:'2',dep:'KUL',arr:'SIN',ymd:'2026-12-20',stdYmd:'2026-12-20',staYmd:'2026-12-20',std:'12:00',sta:'13:00'}]}));
  });
  await page.goto('http://127.0.0.1:8799/',{waitUntil:'domcontentloaded'});
  await page.evaluate(()=>{window.lucide={createIcons(){}};showArchiveOverlay();document.getElementById('ca-arch-ins-toggle').click()});await sleep(700);
  let n=0;const check=(v,s)=>{if(!v)throw Error(s);console.log('ok '+s);n++};
  // The smoke build stubs Lucide; give its otherwise empty <i> the SVG's box.
  await page.addStyleTag({content:'i[data-lucide]{display:inline-block}'});
  await page.evaluate(()=>document.querySelector('.ca-work-open').scrollIntoView({block:'center',behavior:'instant'}));await sleep(300);
  await page.click('.ca-arch-worktoggle');await sleep(400);
  check(await page.evaluate(()=>document.getElementById('ca-arch-sub-title').textContent==='Work hours'),'info button remains separately tappable');
  await page.evaluate(()=>closeArchSub());await sleep(400);
  await page.click('.ca-work-open');await sleep(500);
  check(await page.evaluate(()=>document.getElementById('ca-arch-sub-title').textContent==='Work Hours History'),'history title uses title capitalization');
  for(const width of [320,390,430]){
   await page.setViewport({width,height:720,hasTouch:true});await sleep(250);
   const x=await page.evaluate(()=>{const sheet=document.getElementById('ca-arch-sub-sheet'),body=document.getElementById('ca-arch-sub-body'),graph=document.querySelector('.ca-history-graph'),buttons=[...document.querySelectorAll('.ca-history-month')],r=graph.getBoundingClientRect();return {sheet:sheet.getBoundingClientRect().width,scroll:body.scrollWidth,client:body.clientWidth,graph:r.width,monthCount:buttons.length,touchWidth:buttons[0].getBoundingClientRect().width,graphScroll:graph.scrollWidth,graphClient:graph.clientWidth,selected:document.querySelector('.ca-history-values').textContent}});
   check(x.scroll<=x.client+1 && x.touchWidth>=44 && x.graphScroll>x.graphClient && x.monthCount===12,width+'px graph fits sheet: '+JSON.stringify(x));
   check(x.selected.includes('4h 30m'),width+'px selected work value visible');
   const spacing=await page.evaluate(()=>{const sel=['.ca-history-graph','.ca-history-hint','.ca-history-legend','.ca-history-values','.ca-history-note'];const rs=sel.map(s=>document.querySelector(s).getBoundingClientRect());return rs.slice(1).map((r,i)=>Math.round((r.top-rs[i].bottom)*10)/10)});
   check(spacing.join(',')==='4,12,12,12',width+'px graph, hint, legend, values and explanation have intentional spacing: '+spacing);
   const fonts=await page.evaluate(()=>{const sel=['.ca-history-nav strong','.ca-history-values','.ca-history-legend','.ca-history-note','.ca-history-label','.ca-history-hint'];return sel.map(s=>{const c=getComputedStyle(document.querySelector(s));return {family:c.fontFamily,size:parseFloat(c.fontSize)}})});
   check(fonts.every(f=>f.family===fonts[0].family) && fonts.map(f=>f.size).join(',')==='14,14,12,14,11,12',width+'px history uses one font and a clear size hierarchy');
  }
  for(const dark of [false,true]) {
   const valid=await page.evaluate(dark=>{document.documentElement.classList.toggle('dark',dark); const a=document.querySelector('.ca-history-values'),b=document.getElementById('ca-arch-sub-body'); return getComputedStyle(a).fontSize==='14px' && b.scrollWidth<=b.clientWidth+1;},dark);
   check(valid,(dark?'dark':'light')+' theme keeps readable values without overflow');
  }
  await page.evaluate(()=>document.querySelector('[data-month="1"]').click());
  check(await page.evaluate(()=>document.querySelector('.ca-history-values').textContent.includes('Incomplete')),'missing month marked incomplete');
  await page.evaluate(()=>document.querySelector('[data-year="1"]').click());
  check(await page.evaluate(()=>document.querySelector('.ca-history-values').textContent.includes('No data yet')),'future month marked no data');
  await page.evaluate(()=>document.querySelector('[data-year="1"]').click());
  check(await page.evaluate(()=>document.querySelector('.ca-history-values').textContent.includes('2024')),'next wraps to oldest saved roster year');
  await page.evaluate(()=>document.querySelector('[data-year="-1"]').click());
  check(await page.evaluate(()=>document.querySelector('.ca-history-values').textContent.includes('2027')),'previous wraps to newest saved roster year');
  await page.evaluate(()=>{closeArchSub();document.querySelector('[data-scope="year"]').click();document.getElementById('ca-arch-year-summary').click()});await sleep(500);
  check(await page.evaluate(()=>document.getElementById('ca-arch-sub-title').textContent==='2026 Summary'),'summary preserves main selected year');
  check(await page.evaluate(()=>getComputedStyle(document.getElementById('ca-arch-year-summary')).textTransform==='uppercase' && document.getElementById('ca-arch-year-summary').textContent.trim()==='Year summary'),'summary action is visually uppercase while retaining its readable name');
  for(const width of [320,390,430]){
   await page.setViewport({width,height:720,hasTouch:true});await sleep(150);
   check(await page.evaluate(()=>{const b=document.getElementById('ca-arch-sub-body');return b.scrollWidth<=b.clientWidth+1&&b.textContent.includes('4h 30m')&&b.textContent.includes('Coverage cannot be confirmed')}),width+'px summary fits and explains coverage');
  }
  check(errors.length===0,'no page errors: '+errors.join('; '));console.log(n+' focused checks passed');
 }finally{if(browser)await browser.close();await server.stop()}
})().catch(e=>{console.error(e);process.exit(1)});
