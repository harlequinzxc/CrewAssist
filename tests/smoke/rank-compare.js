// Standalone real-browser rank comparison check.
const { startFixtureServer } = require('./fixture-server');
const assert = require('assert');
const puppeteer = require('puppeteer-core');
process.env.LD_LIBRARY_PATH = ['/tmp/chr-libs/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
const chromium = require('@sparticuz/chromium').default;
(async () => {
  const server = await startFixtureServer();
  let browser;
  try {
  browser = await puppeteer.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:chromium.headless,defaultViewport:{width:390,height:844,hasTouch:true}});
    const page = await browser.newPage();
    await page.evaluateOnNewDocument(() => { localStorage.setItem('crewAssist.profile',JSON.stringify({name:'Test',gender:'M',rank:'FS'})); localStorage.setItem('crewAssist.wnSeen','1.72.23'); localStorage.setItem('crewAssist.spotMainDone','1'); localStorage.setItem('crewAssist.installHintDone','1'); });
    await page.goto('http://127.0.0.1:8799/',{waitUntil:'domcontentloaded'});
    await page.waitForFunction(() => typeof openArchEntry === 'function');
    await page.evaluate(() => {
      const entry={id:'compare',sectorDate:'2026-12-26',monthKey:'2026-12',amount:57,detail:{type:'Layover',sectorCount:1,rankRate:13.5,ifaTotal:27,lmaTotal:30,bonusAmount:0,grandTotal:57,sectors:[{fn:'123',ftHm:'2H 00M',sdpHm:'4H 30M',mult:1,amount:27}],stations:[]}};
      localStorage.setItem('crewAssist.archive',JSON.stringify([entry])); window.__before=localStorage.getItem('crewAssist.archive'); openArchEntry('compare');
    });
    await page.waitForSelector('#ca-rank-compare-btn');
    assert.equal(await page.$eval('#ca-rank-compare-btn',e=>e.textContent),'Earnings by rank');
    await page.evaluate(() => document.getElementById('ca-rank-compare-btn').click());
    await new Promise(r=>setTimeout(r,400));
    for (const width of [320,360,390,430]) {
      await page.setViewport({width,height:844,hasTouch:true});
      await new Promise(r=>setTimeout(r,450));
      const result=await page.evaluate(() => {
        const p=document.getElementById('ca-rank-compare-panel'),body=document.getElementById('ca-arch-sub-body');
        const c=archRankComparison(loadArchive()[0]);
        const rows=Array.from(document.querySelectorAll('[data-ca-rank-row]'));
        return {labels:rows.map(r=>r.querySelector('span').textContent),amount:rows[2].querySelector('strong').textContent,expected:formatMoney(2*c.rates.LS+30),
          panel:p.getBoundingClientRect().height,content:p.firstElementChild.scrollHeight,expanded:document.getElementById('ca-rank-compare-btn').getAttribute('aria-expanded'),
          unchanged:localStorage.getItem('crewAssist.archive')===window.__before,overflow:body.scrollWidth>body.clientWidth,
          clipped:rows.some(r=>{const b=r.getBoundingClientRect(),a=r.querySelector('span').getBoundingClientRect(),v=r.querySelector('strong').getBoundingClientRect();return a.left<b.left-1||a.right>b.right+1||v.right>b.right+1||a.right>v.left+1||a.bottom>b.bottom+1||v.bottom>b.bottom+1;})};
      });
      assert.deepEqual(result.labels,['Jr. FS / Jr. FSS','FS / FSS','LS / LSS','CS / CSS','IFM']);
      assert(result.panel>=result.content-1 && result.expanded==='true' && result.amount===result.expected && result.unchanged && !result.overflow && !result.clipped, width+': '+JSON.stringify(result));
    }
    await page.setViewport({width:320,height:844,hasTouch:true});
    await page.evaluate(() => { document.documentElement.style.fontSize='125%'; });
    await new Promise(r=>setTimeout(r,450));
    assert(await page.evaluate(() => {const p=document.getElementById('ca-rank-compare-panel'),b=document.getElementById('ca-arch-sub-body');return p.getBoundingClientRect().height>=p.firstElementChild.scrollHeight-1 && b.scrollWidth<=b.clientWidth && Array.from(document.querySelectorAll('[data-ca-rank-row]')).every(r=>{const x=r.getBoundingClientRect(),s=r.querySelector('span').getBoundingClientRect(),v=r.querySelector('strong').getBoundingClientRect();return s.bottom<=x.bottom+1 && s.right<=v.left+1 && v.right<=x.right+1;});}),'larger text remains visible at 320px');
    await page.evaluate(() => document.getElementById('ca-rank-compare-btn').click());
    assert.equal(await page.$eval('#ca-rank-compare-btn',e=>e.getAttribute('aria-expanded')),'false');
    await page.evaluate(()=>{const c=archRankComparison(loadArchive()[0]);c.choices=c.choices.filter(x=>x!=='LSS');document.getElementById('ca-arch-sub-body').innerHTML=archRankComparisonHtml(c);document.getElementById('ca-rank-compare-panel').style.gridTemplateRows='1fr';document.getElementById('ca-rank-compare-panel').style.opacity='1';});
    await new Promise(r=>setTimeout(r,450));
    assert(await page.evaluate(()=>{const rows=Array.from(document.querySelectorAll('[data-ca-rank-row]'));const row=rows.find(r=>r.querySelector('span').textContent==='LSS');if(!row||row.querySelector('strong').textContent!=='Unavailable')return false;const b=row.getBoundingClientRect(),a=row.querySelector('span').getBoundingClientRect(),v=row.querySelector('strong').getBoundingClientRect();return a.right<=v.left+1&&v.right<=b.right+1;}),'missing rates remain readable and are not shown as zero');
    await page.evaluate(()=>{localStorage.setItem('crewAssist.archive',JSON.stringify([{id:'missing',sectorDate:'2026-12-01',monthKey:'2026-12'}]));openArchEntry('missing')});
    assert((await page.$eval('#ca-arch-sub-body',e=>e.textContent)).includes('Grand TotalUnavailable'),'missing saved amount is not zero');
    console.log('Rank comparison browser check passed');
  } finally { if (browser) await browser.close(); await server.stop(); }
})().catch(e=>{console.error(e);process.exitCode=1});
