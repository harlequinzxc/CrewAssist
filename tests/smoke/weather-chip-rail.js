// Real pointer access to the new chip, and the existing rail's return-home rule.
const { startFixtureServer } = require('./fixture-server');
const puppeteer = require('puppeteer-core');
const assert = require('node:assert/strict');
process.env.LD_LIBRARY_PATH = ['/tmp/chr-libs/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
const chromium = require('@sparticuz/chromium').default;
const sleep = ms => new Promise(r => setTimeout(r,ms));
(async () => {
 const server=await startFixtureServer({port:8802}); let browser;
 try {
  browser=await puppeteer.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:chromium.headless,defaultViewport:{width:320,height:720,hasTouch:true}});
  const page=await browser.newPage();
  await page.setRequestInterception(true); page.on('request',r=>r.url().startsWith('http://127.0.0.1:8802/')?r.continue():r.abort());
  await page.evaluateOnNewDocument(()=>{localStorage.setItem('crewAssist.profile',JSON.stringify({name:'Test',gender:'Male',rank:'FS'}));localStorage.setItem('crewAssist.wnSeen','1.74.2');localStorage.setItem('crewAssist.spotMainDone','1');localStorage.setItem('crewAssist.installHintDone','1');});
  await page.goto('http://127.0.0.1:8802/',{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>typeof isChatBusy==='function'&&!isChatBusy());
  const oldChip = await page.evaluate(async () => { const rail=document.getElementById('action-chips'), width=rail.style.width; rail.style.width='220px'; rail.scrollLeft=60; document.querySelectorAll('.action-chip')[0].click(); await new Promise(r=>setTimeout(r,900)); const left=rail.scrollLeft; rail.style.width=width; return left; });
  assert.equal(oldChip,0,'existing action still returns the rail home');
  await page.waitForFunction(()=>!isChatBusy(),{timeout:20000});
  for(let i=0;i<3;i++) {
   await page.evaluate(()=>{const rail=document.getElementById('action-chips');rail.scrollLeft=rail.scrollWidth;});await sleep(100);
   const chip=await page.$('[data-intent="weather"]'); await chip.click();await sleep(1100);
   const state=await page.evaluate(()=>({left:document.getElementById('action-chips').scrollLeft, open:!document.getElementById('weather-sheet').classList.contains('translate-y-full')}));
   assert.equal(state.left,0,'rail returns home after weather tap');assert.ok(state.open,'weather chip opens sheet');
   await page.evaluate(()=>document.getElementById('weather-backdrop').click());await sleep(400);
  }
  console.log('3/3 weather chip pointer and rail checks passed');
 } finally {if(browser)await browser.close();await server.stop();}
})().catch(e=>{console.error(e);process.exitCode=1});
