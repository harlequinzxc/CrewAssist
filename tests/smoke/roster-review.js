// Focused Chromium check: failed-trip review and route wrapping on a phone.
const {spawn}=require('child_process'),assert=require('assert'),puppeteer=require('puppeteer-core');
process.env.LD_LIBRARY_PATH=['/tmp/chr-libs/lib',process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
const chromium=require('@sparticuz/chromium').default;
(async()=>{const server=spawn('node',[require.resolve('./server.js')],{stdio:'ignore'});let browser;
try {browser=await puppeteer.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:chromium.headless,defaultViewport:{width:320,height:844,hasTouch:true}});
const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
await page.evaluateOnNewDocument(()=>{localStorage.setItem('crewAssist.profile',JSON.stringify({name:'Test',gender:'M',rank:'FS'}));localStorage.setItem('crewAssist.wnSeen','1.72.9');localStorage.setItem('crewAssist.spotMainDone','1');localStorage.setItem('crewAssist.installHintDone','1');window.lucide={createIcons(){}};});
await page.goto('http://127.0.0.1:8799/',{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>typeof rosterOfferReviewInChat==='function');
await page.evaluate(()=>{const date='2026-10-20',sector=(fn,dep,arr)=>({fn,dep,arr,depDate:date,arrDate:date,stdHm:'10:00',staHm:'12:00',ftHm:'02:00'});window.__trip={ok:true,type:'Turnaround',sectors:[sector('1','SIN','KUL'),sector('2','KUL','SIN')],stations:[]};renderRosterConfirm({trips:[window.__trip],days:[],flyingDays:1,skippedDays:0,monthLabel:'2026-10',reconcileMonths:[]},'Roster.pdf');rosterOfferReviewInChat([{trip:window.__trip,reason:'Could not calculate'}]);});
const review=await page.evaluate(()=>{const b=document.querySelector('.roster-review-failed'),r=b.getBoundingClientRect();return {text:b.parentElement.textContent,inside:r.left>=0&&r.right<=innerWidth&&r.height>=44};});assert(review.inside&&review.text.includes('SIN–KUL–SIN')&&review.text.includes('Could not calculate'));
const before=await page.evaluate(()=>localStorage.getItem('crewAssist.archive'));await page.waitForFunction(()=>!document.documentElement.classList.contains('chat-busy'),{timeout:30000});await page.click('.roster-review-failed');await page.waitForSelector('#chat-container [data-calc-card]');await new Promise(r=>setTimeout(r,500));assert.equal(await page.$$eval('#chat-container [data-calc-card]',e=>e.length),1);assert.equal(await page.evaluate(()=>localStorage.getItem('crewAssist.archive')),before);
assert(await page.evaluate(()=>parseNaturalCommand('ifa sq802 0 oct 2026').invalidDate));assert.deepEqual(errors,[]);console.log('Roster review Chromium checks passed');
}finally{if(browser)await browser.close();server.kill()}})().catch(e=>{console.error(e);process.exitCode=1});
