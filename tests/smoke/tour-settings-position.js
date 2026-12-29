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
      localStorage.setItem('crewAssist.wnSeen','1.72.22');
      localStorage.setItem('crewAssist.spotMainDone','1');
      localStorage.setItem('crewAssist.installHintDone','1');
    });
    await page.goto('http://127.0.0.1:8799/',{waitUntil:'domcontentloaded'});
    async function startCloser(mode) {
      await page.evaluate(() => caSpotStart('main'));
      await page.waitForFunction(() => document.getElementById('ca-spot-tip').textContent.includes('1 of 8'));
      // Schedule the simulated late shift from the page itself as soon as step
      // 8 appears. Waiting in Node after observing it can be delayed past BOTH
      // bounded repair timers and would test a different scenario.
      return page.evaluate(async mode => {
        const tip=document.getElementById('ca-spot-tip');
        return new Promise((resolve,reject) => {
          const deadline=setTimeout(()=>{observer.disconnect();reject(Error('final tour step did not appear'));},10000);
          const observer=new MutationObserver(()=>{
            if(!tip.textContent.includes('8 of 8'))return;
            observer.disconnect();
            setTimeout(()=>{
              if(mode==='gesture')document.dispatchEvent(new Event('wheel',{bubbles:true}));
              const scroll=document.getElementById('settings-scroll');
              window.__tourResetAt=performance.now(); scroll.scrollTop=0;
              clearTimeout(deadline); resolve(scroll.scrollTop);
            },150);
          });
          observer.observe(tip,{childList:true,subtree:true,characterData:true});
          caSpotGo(7);
        });
      },mode);
    }
    await page.evaluate(() => {
      window.__tourFitEvents = [];
      window.__tourFitListener = e => window.__tourFitEvents.push({type:e.type, trusted:e.isTrusted, target:e.target && e.target.id});
      ['pointerdown','touchstart','wheel'].forEach(type=>document.addEventListener(type,window.__tourFitListener,true));
    });
    await startCloser('layout');
    await page.waitForFunction(() => {
      const r=document.getElementById('ca-spot-ring').getBoundingClientRect(), t=document.getElementById('ca-spot-tip').getBoundingClientRect(), target=document.getElementById('ca-ft-section').getBoundingClientRect();
      return r.top>=0.5 && r.bottom<=innerHeight-0.5 && target.top>=0 && target.bottom<=innerHeight && (t.bottom<=r.top+0.5 || t.top>=r.bottom-0.5);
    }, {timeout:5000}).catch(()=>{}); // retain detailed geometry on failure
    const fit = await page.evaluate(() => {
      const ring=document.getElementById('ca-spot-ring'),target=document.getElementById('ca-ft-section'),scroll=document.getElementById('settings-scroll');
      const r=ring.getBoundingClientRect(),t=document.getElementById('ca-spot-tip').getBoundingClientRect(),targetRect=target.getBoundingClientRect();
      const result={top:r.top,bottom:r.bottom,height:innerHeight,noCover:t.bottom<=r.top+0.5 || t.top>=r.bottom-0.5,
        targetTop:targetRect.top,targetBottom:targetRect.bottom,scrollTop:scroll.scrollTop,scrollHeight:scroll.scrollHeight,clientHeight:scroll.clientHeight,events:window.__tourFitEvents,resetAt:window.__tourResetAt,measuredAt:performance.now(),
        ancestors: (()=>{const a=[];for(let n=target.parentElement;n && n!==document.body;n=n.parentElement){const css=getComputedStyle(n);a.push({id:n.id,tag:n.tagName,scrollHeight:n.scrollHeight,clientHeight:n.clientHeight,scrollTop:n.scrollTop,overflowY:css.overflowY});}return a;})()};
      ['pointerdown','touchstart','wheel'].forEach(type=>document.removeEventListener(type,window.__tourFitListener,true));
      delete window.__tourFitListener; delete window.__tourFitEvents;
      return result;
    });
    assert(fit.top>=0.5 && fit.bottom<=fit.height-0.5 && fit.targetTop>=0 && fit.targetBottom<=fit.height && fit.noCover, JSON.stringify(fit));
    await page.evaluate(() => caSpotEnd()); await sleep(500);
    const scroll = await startCloser('gesture');
    await sleep(1300);
    assert.equal(await page.evaluate(() => document.getElementById('settings-scroll').scrollTop),scroll,'intentional user gesture prevents automatic re-centering');
    await page.evaluate(() => caSpotEnd());
    console.log('Tour positioning browser checks passed');
  } finally { if(browser) await browser.close(); await server.stop(); }
})().catch(e => {console.error(e);process.exitCode=1;});
