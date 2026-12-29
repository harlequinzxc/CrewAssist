const { startFixtureServer } = require('./fixture-server');
// Focused real-browser regression for a late Settings scroll during the main tour.
// Run after build-app.js; the test owns and cleans up its server and browser.
const {spawn} = require('child_process');
const assert = require('assert');
const puppeteer = require('puppeteer-core');
process.env.LD_LIBRARY_PATH = ['/tmp/chr-libs/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
const chromium = require('@sparticuz/chromium').default;
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
  const server = await startFixtureServer();
  let browser;
  try {
    browser = await puppeteer.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:chromium.headless,defaultViewport:{width:390,height:844,hasTouch:true}});
    const page = await browser.newPage();
    await page.setRequestInterception(true);
    page.on('request', r => /^http:\/\/127\.0\.0\.1:8799\//.test(r.url()) ? r.continue() : r.abort());
    await page.evaluateOnNewDocument(() => {
      localStorage.setItem('crewAssist.profile', JSON.stringify({name:'Test',gender:'M',rank:'FS'}));
      localStorage.setItem('crewAssist.wnSeen','1.72.19');
      localStorage.setItem('crewAssist.spotMainDone','1');
      localStorage.setItem('crewAssist.installHintDone','1');
    });
    await page.goto('http://127.0.0.1:8799/',{waitUntil:'domcontentloaded'});
    async function startCloser() {
      await page.evaluate(() => caSpotStart('main'));
      await page.waitForFunction(() => document.getElementById('ca-spot-tip').textContent.includes('1 of 8'));
      await page.evaluate(() => caSpotGo(7));
      await page.waitForFunction(() => document.getElementById('ca-spot-tip').textContent.includes('8 of 8'));
    }
    await startCloser();
    await sleep(150);
    await page.evaluate(() => { const s=document.getElementById('settings-scroll'); s.scrollTop=0; });
    await sleep(1400);
    const fit = await page.evaluate(() => {
      const r=document.getElementById('ca-spot-ring').getBoundingClientRect(),t=document.getElementById('ca-spot-tip').getBoundingClientRect();
      return {top:r.top,bottom:r.bottom,height:innerHeight,noCover:t.bottom<=r.top+0.5 || t.top>=r.bottom-0.5};
    });
    assert(fit.top>=0.5 && fit.bottom<=fit.height-0.5 && fit.noCover, JSON.stringify(fit));
    await page.evaluate(() => caSpotEnd()); await sleep(500);
    await startCloser();
    await sleep(150);
    const scroll = await page.evaluate(() => {
      document.dispatchEvent(new Event('wheel',{bubbles:true}));
      const s=document.getElementById('settings-scroll'); s.scrollTop=0; return s.scrollTop;
    });
    await sleep(1300);
    assert.equal(await page.evaluate(() => document.getElementById('settings-scroll').scrollTop),scroll,'intentional user gesture prevents automatic re-centering');
    await page.evaluate(() => caSpotEnd());
    console.log('Tour positioning browser checks passed');
  } finally { if(browser) await browser.close(); await server.stop(); }
})().catch(e => {console.error(e);process.exitCode=1;});
