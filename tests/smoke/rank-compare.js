// Run after build-app.js and while the smoke server is serving port 8799.
const assert = require('assert');
const puppeteer = require('puppeteer-core');
process.env.LD_LIBRARY_PATH = ['/tmp/chr-libs/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
const chromium = require('@sparticuz/chromium').default;
(async () => {
  const browser = await puppeteer.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:chromium.headless,defaultViewport:{width:390,height:844,hasTouch:true}});
  try {
    const page = await browser.newPage();
    await page.evaluateOnNewDocument(() => { localStorage.setItem('crewAssist.profile',JSON.stringify({name:'Test',gender:'M',rank:'FS'})); localStorage.setItem('crewAssist.wnSeen','1.72.0'); localStorage.setItem('crewAssist.spotMainDone','1'); localStorage.setItem('crewAssist.installHintDone','1'); });
    await page.goto('http://127.0.0.1:8799/',{waitUntil:'domcontentloaded'});
    await page.waitForFunction(() => typeof openArchEntry === 'function');
    await page.evaluate(() => {
      const entry={id:'compare',sectorDate:'2026-12-26',monthKey:'2026-12',amount:57,detail:{type:'Layover',sectorCount:1,rankRate:13.5,ifaTotal:27,lmaTotal:30,bonusAmount:0,grandTotal:57,sectors:[{fn:'123',ftHm:'2H 00M',sdpHm:'4H 30M',mult:1,amount:27}],stations:[]}};
      localStorage.setItem('crewAssist.archive',JSON.stringify([entry])); window.__before=localStorage.getItem('crewAssist.archive'); openArchEntry('compare');
    });
    await page.waitForSelector('#ca-rank-compare-btn');
    await page.evaluate(() => document.getElementById('ca-rank-compare-btn').click());
    await page.select('#ca-rank-compare-select','LS');
    await new Promise(r=>setTimeout(r,400));
    const result=await page.evaluate(() => {const p=document.getElementById('ca-rank-compare-panel'); const c=archRankComparison(loadArchive()[0]);return {height:p.getBoundingClientRect().height,expanded:document.getElementById('ca-rank-compare-btn').getAttribute('aria-expanded'),total:document.getElementById('ca-rank-compare-total').textContent,expected:formatMoney(2*c.rates.LS+30),unchanged:localStorage.getItem('crewAssist.archive')===window.__before,overflow:document.getElementById('ca-arch-sub-body').scrollWidth>document.getElementById('ca-arch-sub-body').clientWidth};});
    assert(result.height>0 && result.expanded==='true' && result.total===result.expected && result.unchanged && !result.overflow,JSON.stringify(result));
    console.log('Rank comparison browser check passed');
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1});
