// Standalone real-browser workflow check.
const { startFixtureServer } = require('./fixture-server');
const assert=require('assert');const puppeteer=require('puppeteer-core');
process.env.LD_LIBRARY_PATH=['/tmp/chr-libs/lib',process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
const chromium=require('@sparticuz/chromium').default;
(async()=>{const server=await startFixtureServer();let browser;
 try{browser=await puppeteer.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:chromium.headless,defaultViewport:{width:390,height:844,hasTouch:true}});
 const page=await browser.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));
 await page.evaluateOnNewDocument(()=>{localStorage.setItem('crewAssist.profile',JSON.stringify({name:'Test',gender:'M',rank:'FS'}));localStorage.setItem('crewAssist.wnSeen','1.72.23');localStorage.setItem('crewAssist.spotMainDone','1');localStorage.setItem('crewAssist.installHintDone','1');window.lucide={createIcons(){}};});
 await page.goto('http://127.0.0.1:8799/',{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>typeof runNaturalCommand==='function');
 await page.evaluate(()=>{const flights=[{fn:'106',dep:'SIN',arr:'KUL',ymd:'2026-10-06',std:'09:00',sta:'10:00',staYmd:'2026-10-06'},{fn:'105',dep:'KUL',arr:'SIN',ymd:'2026-10-06',std:'14:00',sta:'15:00',staYmd:'2026-10-06'}];localStorage.setItem('crewAssist.upcoming',JSON.stringify({'2026-10':flights}));localStorage.setItem('crewAssist.allFlights',JSON.stringify({'2026-10':flights.map(f=>({...f,ft:'01:00'}))}));window.__saved=localStorage.getItem('crewAssist.archive');window.__command={mode:'lma',pairs:[{fn:'106',ymd:'2026-10-06'},{fn:'105',ymd:'2026-10-06'}]};runNaturalCommand(window.__command);});
 await page.waitForFunction(()=>{const a=document.querySelectorAll('[data-calc-card]');return a.length===1&&a[0].querySelector('input[id$="-lma-iata1"]')?.value==='KUL';},{timeout:15000});
 const lma=await page.evaluate(()=>{const card=document.querySelector('[data-calc-card]'),button=card.querySelector('button[id$="-btn-calc"]'),id=button.id.replace(/-btn-calc$/,'');return {station:document.getElementById(id+'-lma-iata1').value,arrival:document.getElementById(id+'-lma-at1').value,departure:document.getElementById(id+'-lma-dt1').value,total:computeCardResults(id,'lma').lmaTotal};});
 assert.equal(lma.station,'KUL');assert.equal(lma.arrival,'10:00');assert.equal(lma.departure,'14:00');assert(lma.total>0,'three-hour transit must earn lunch');
 await page.evaluate(()=>runNaturalCommand({...window.__command,mode:'cop'}));
 await page.waitForFunction(()=>{const a=document.querySelectorAll('[data-calc-card]');return a.length===2&&a[1].querySelector('input[id$="-lma-iata1"]')?.value==='KUL';},{timeout:15000});
 const cop=await page.evaluate(()=>{const card=document.querySelectorAll('[data-calc-card]')[1],id=card.querySelector('button[id$="-btn-calc"]').id.replace(/-btn-calc$/,'');return {total:computeCardResults(id,'both').lmaTotal,type:document.getElementById(id+'-flight-type').value,unchanged:localStorage.getItem('crewAssist.archive')===window.__saved}});
 assert.equal(cop.type,'Turnaround');assert.equal(cop.total,lma.total);assert(cop.unchanged);assert.deepEqual(errors,[]);console.log('Typed transit Chromium workflow passed');
 }finally{if(browser)await browser.close();await server.stop()}
})().catch(e=>{console.error(e);process.exitCode=1});
