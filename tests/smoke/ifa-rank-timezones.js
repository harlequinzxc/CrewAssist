// Real-browser parity of the pre-extraction rank decision across time zones.
// Uses isolated fixture storage; does not access or alter any real device data.
const {startFixtureServer}=require('./fixture-server');
const fs=require('fs'),path=require('path'),assert=require('assert'),puppeteer=require('puppeteer-core');
process.env.LD_LIBRARY_PATH=['/tmp/chr-libs/lib',process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
const chromium=require('@sparticuz/chromium').default;
const baseline=fs.readFileSync(path.join(__dirname,'../helpers/ifa-rank-prototype.js'),'utf8').replace(/module\.exports\s*=\s*\{ifaRankForProfile\};\s*$/,'')+'\nwindow.__originalRankDecision=ifaRankForProfile;';
(async()=>{
 const server=await startFixtureServer();let browser;
 try{
  browser=await puppeteer.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:chromium.headless});
  const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.setRequestInterception(true);page.on('request',r=>r.url().startsWith('http://127.0.0.1:8799/')?r.continue():r.abort());
  await page.evaluateOnNewDocument(()=>{localStorage.setItem('crewAssist.profile',JSON.stringify({name:'Fixture',gender:'M',rank:'FS'}));localStorage.setItem('crewAssist.wnSeen','99.0.0');localStorage.setItem('crewAssist.spotMainDone','1');localStorage.setItem('crewAssist.installHintDone','1');window.lucide={createIcons(){}}});
  await page.goto('http://127.0.0.1:8799/',{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>typeof ifaRankKeyForDate==='function'&&typeof ifaRankForProfile==='function');
  // Avoid a global-name collision with the shipped helper.
  await page.addScriptTag({content:baseline.replace('function ifaRankForProfile(', 'function originalRankForProfile(').replace('window.__originalRankDecision=ifaRankForProfile;', 'window.__originalRankDecision=originalRankForProfile;')});
  const zones=['Asia/Singapore','Europe/London','America/New_York','Pacific/Apia','UTC'];let total=0;
  for(const zone of zones){
   await page.emulateTimezone(zone);
   const result=await page.evaluate(()=>{
    const ranks=['FS','FSS','LS','LSS','CS','CSS','IFM','ZZ','',null];
    const solos=['','2020-01-01','2024-02-29','2025-02-28','2024-12-31','2023-02-30','bad','2026-13-01',null];
    const dates=['','bad',null,'2021-12-31','2022-01-01','2023-01-01','2024-02-29','2025-02-28','2026-02-27','2026-02-28','2026-03-01','2026-12-30','2026-12-31','2027-01-01','2027-02-27','2027-02-28','2027-03-01','2027-12-30','2027-12-31','2028-01-01','2023-02-30','2026-13-01'];
    const archive=JSON.stringify([{id:'unchanged',monthKey:'2026-09',amount:55}]);localStorage.setItem('crewAssist.archive',archive);
    let count=0;const failures=[];
    for(const rank of ranks)for(const firstSoloYMD of solos){
     const profile={name:'Fixture',gender:'M',rank,firstSoloYMD};localStorage.setItem('crewAssist.profile',JSON.stringify(profile));initData();
     for(const date of dates){const expected=window.__originalRankDecision(profile,date),direct=ifaRankForProfile(profile,date),wrapper=ifaRankKeyForDate(date);if(expected!==direct||expected!==wrapper)failures.push({rank,firstSoloYMD,date,expected,direct,wrapper});count++;}
    }
    localStorage.setItem('crewAssist.profile','null');initData();for(const date of dates){if(window.__originalRankDecision(null,date)!==ifaRankKeyForDate(date))failures.push({date,missingProfile:true});count++;}
    return {count,failures:failures.slice(0,5),saved:localStorage.getItem('crewAssist.archive')===archive,zone:Intl.DateTimeFormat().resolvedOptions().timeZone};
   });
   assert.deepStrictEqual(result.failures,[],zone+': rank parity');assert(result.saved,zone+': seeded earnings unchanged');assert.strictEqual(result.count,2002);total+=result.count;
  }
  assert.deepStrictEqual(errors,[],'no browser page errors');console.log(total+' browser rank/date parity comparisons passed across '+zones.length+' time zones');
 }finally{if(browser)await browser.close();await server.stop();}
})().catch(e=>{console.error(e);process.exitCode=1});
