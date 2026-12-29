const { startFixtureServer } = require('./fixture-server');
// Keyboard, narrow-screen and source checks for the roster save review.
const {spawn}=require('child_process'),assert=require('assert'),puppeteer=require('puppeteer-core');
process.env.LD_LIBRARY_PATH=['/tmp/chr-libs/lib',process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
const chromium=require('@sparticuz/chromium').default;
(async()=>{const server=await startFixtureServer();let browser;
try{
 browser=await puppeteer.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:chromium.headless,defaultViewport:{width:320,height:720}});
 const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.evaluateOnNewDocument(()=>{localStorage.setItem('crewAssist.profile',JSON.stringify({name:'Test',gender:'M',rank:'FS'}));localStorage.setItem('crewAssist.wnSeen','1.72.23');localStorage.setItem('crewAssist.spotMainDone','1');localStorage.setItem('crewAssist.installHintDone','1');localStorage.setItem('crewAssist.archive',JSON.stringify([{id:'old',monthKey:'2026-09',sectorDate:'2026-09-10',stationDisplay:'KUL',flightType:'Layover',amount:100,detail:{sectors:[{fn:'318',logic:'<img src=x onerror=alert(1)>'}]}}]));window.lucide={createIcons(){}};});
 await page.goto('http://127.0.0.1:8799/',{waitUntil:'domcontentloaded'});
 await page.evaluate(()=>{showResultsOverlay(100,70,30,[],[],true,'both',null,null);openSaveReviewPanel(document.getElementById('results-content'),[{id:'new',monthKey:'2026-09',sectorDate:'2026-09-11',stationDisplay:'LHR',flightType:'Layover',amount:150}],()=>{}, {months:['2026-09'],complete:true,rosterSnapshot:rosterReconcileSnapshot()});});
 await page.waitForSelector('[data-review-details]',{visible:true});
 for(const width of [320,390]){await page.setViewport({width,height:720});assert(await page.$eval('#ca-save-review',e=>e.scrollWidth<=e.clientWidth+1),'review fits narrow screen');}
 await page.focus('[data-archive-remove]');await page.keyboard.press('Space');await page.focus('[data-review-details]');await page.keyboard.press('Enter');
 await page.waitForFunction(()=>!document.getElementById('ca-arch-sub').classList.contains('hidden'));
 assert(await page.$eval('#ca-review-entry-data',e=>e.textContent.includes('<img src=x onerror=alert(1)>')&&!e.querySelector('img')),'untrusted stored text is not interpreted as HTML');
 assert(await page.$eval('[data-archive-remove]',e=>e.checked),'selected removal remains selected while inspecting');
 await page.evaluate(()=>closeArchSub());assert(await page.evaluate(()=>document.activeElement.matches('[data-review-details]')),'focus returns to the inspection button');
 await page.evaluate(()=>{document.querySelector('#ca-save-cancel').click();setCalcUiMode('manual',false);renderCalculatorCard('both',id=>{window.__card=id;rosterPrefillCard(id,{type:'Layover',sectors:[{fn:'1',depDate:'2026-09-10',arrDate:'2026-09-11',dep:'SIN',arr:'LHR',stdHm:'22:00',staHm:'06:00',ftHm:'13:45'},{fn:'2',depDate:'2026-09-12',arrDate:'2026-09-13',dep:'LHR',arr:'SIN',stdHm:'10:00',staHm:'06:00',ftHm:'13:00'}],stations:[{code:'LHR',inFn:'1',outFn:'2',inDate:'2026-09-11',outDate:'2026-09-12',inTime:'06:00',outTime:'10:00'}]});});});
 await page.waitForFunction(()=>window.__card&&document.getElementById(window.__card+'-ifa-t1-source'));
 const source=await page.evaluate(()=>{const el=document.getElementById(__card+'-ifa-t1'),note=document.getElementById(el.id+'-source');return {text:note.textContent,described:el.getAttribute('aria-describedby')===note.id}});assert(source.text==='From roster'&&source.described);
 await page.evaluate(()=>document.getElementById('btn-close-results').click());await new Promise(r=>setTimeout(r,400));
 await page.focus('[id$="-ifa-t1"]');await page.keyboard.press('Backspace');assert(await page.$eval('[id$="-ifa-t1-source"]',e=>e.textContent==='Entered manually'),'editing changes the source');
 assert.deepEqual(errors,[]);console.log('Review and prefill accessibility checks passed');
}finally{if(browser)await browser.close();await server.stop()}})().catch(e=>{console.error(e);process.exitCode=1});
