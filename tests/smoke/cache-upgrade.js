// Upgrade a previous cached shell to the shipping worker, then reopen offline.
const http=require('http'),fs=require('fs'),path=require('path'),assert=require('assert'),puppeteer=require('puppeteer-core');
process.env.LD_LIBRARY_PATH=['/tmp/chr-libs/lib',process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
const chromium=require('@sparticuz/chromium').default,repo=path.resolve(__dirname,'../..');
const sw=fs.readFileSync(path.join(repo,'sw.js'),'utf8'),app=fs.readFileSync(path.join(repo,'index.html'),'utf8');
const previous=sw.replace(/const CACHE_NAME = '[^']+';/,"const CACHE_NAME = 'crewassist-previous-test';").replace("    './ifa-rank-v1.js',\n",'').replace("    './weather-v2.js',\n",'');
if(previous===sw||!sw.includes("'./ifa-rank-v1.js'")||previous.includes("'./ifa-rank-v1.js'")||!sw.includes("'./weather-v2.js'")||previous.includes("'./weather-v2.js'"))throw Error('Worker fixture cannot model the previous shell');
const oldPage='<!doctype html><html><head><script src="/lma-date-format-v1.js"></script><script src="/display-format-v1.js"></script><script src="/input-parsing-v1.js"></script><script src="/allowance-brackets-v1.js"></script><script src="/roster-matching-v1.js"></script></head><body>Previous shell<script>navigator.serviceWorker.register("/sw.js");</script></body></html>';
const allowed=new Set(['/weather-v2.js','/weather-v1.js','/lma-date-format-v1.js','/display-format-v1.js','/input-parsing-v1.js','/allowance-brackets-v1.js','/roster-matching-v1.js','/ifa-rank-v1.js','/tw.css','/manifest.json','/rates.json','/ops.json',...['favicon.png','logo-192.png','logo-512.png','app-icon-180.png','app-icon-192.png','app-icon-512.png'].map(x=>'/icons/'+x),...['400','500','600','700'].map(x=>'/vendor/fonts/plus-jakarta-sans-'+x+'.woff2')]);
(async()=>{let stage='old',browser;const server=http.createServer((req,res)=>{const url=new URL(req.url,'http://localhost').pathname;res.setHeader('Cache-Control','no-store');
if(url==='/sw.js'){res.writeHead(200,{'content-type':'application/javascript'});return res.end(stage==='old'?previous:sw)}
if(url==='/'||url==='/index.html'){res.writeHead(200,{'content-type':'text/html'});return res.end(stage==='old'?oldPage:app)}
if(!allowed.has(url))return res.writeHead(404).end();const file=path.join(repo,url.slice(1)),ext=path.extname(file);res.writeHead(200,{'content-type':({'.js':'application/javascript','.css':'text/css','.json':'application/json'}[ext]||'application/octet-stream')});fs.createReadStream(file).pipe(res);});
await new Promise(r=>server.listen(8805,'127.0.0.1',r));
try{browser=await puppeteer.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:chromium.headless,defaultViewport:{width:390,height:844}});const page=await browser.newPage();await page.setRequestInterception(true);page.on('request',r=>r.url().startsWith('http://127.0.0.1:8805/')?r.continue():r.abort());
await page.evaluateOnNewDocument(()=>{localStorage.setItem('crewAssist.wnSeen','99.0.0');localStorage.setItem('crewAssist.spotMainDone','1');localStorage.setItem('crewAssist.installHintDone','1');window.lucide={createIcons(){}}});
await page.goto('http://127.0.0.1:8805/index.html',{waitUntil:'domcontentloaded'});await page.evaluate(()=>Promise.race([navigator.serviceWorker.ready,new Promise((_,r)=>setTimeout(()=>r(Error('previous worker timed out')),45000))]));
await page.reload({waitUntil:'domcontentloaded'});assert(await page.evaluate(()=>!!navigator.serviceWorker.controller),'previous worker controls old shell');
assert(await page.evaluate(async()=>{const c=await caches.open('crewassist-previous-test');return !!(await c.match('/roster-matching-v1.js'))&&!(await c.match('/ifa-rank-v1.js'))&&!(await c.match('/weather-v2.js'))}),'previous cache has old scripts only');
// Keep the old document open during activation: the new worker must still
// serve its immutable helper URL, and app data must survive the upgrade.
const savedData={
  'crewAssist.profile':JSON.stringify({name:'Test Tan',gender:'M',rank:'FS'}),
  'crewAssist.archive':JSON.stringify([{id:'upgrade-entry',sectorDate:'2026-10-05',monthKey:'2026-10',flightType:'Turnaround',stationDisplay:'PEN',amount:120}]),
  'crewAssist.dutyDays':JSON.stringify({'2026-10':[{ymd:'2026-10-05',kind:'fly',code:'',loc:'',fns:['134','133'],dkey:'2026-10-05'}]}),
  'crewAssist.allFlights':JSON.stringify({'2026-10':[{fn:'134',dep:'SIN',arr:'PEN',ymd:'2026-10-05',std:'09:37',sta:'11:05',stdYmd:'2026-10-05',staYmd:'2026-10-05',ft:'01:28',ac:'7M8',rpt:'07:35',pos:false},{fn:'133',dep:'PEN',arr:'SIN',ymd:'2026-10-05',std:'11:57',sta:'13:29',stdYmd:'2026-10-05',staYmd:'2026-10-05',ft:'01:32',ac:'7M8',rpt:'',pos:false}]}),
  'crewAssist.upgradeTestSentinel':'saved-before-upgrade'
};
await page.evaluate(data=>Object.entries(data).forEach(([k,v])=>localStorage.setItem(k,v)),savedData);
const checkSavedData=async(label)=>{const actual=await page.evaluate(keys=>Object.fromEntries(keys.map(k=>[k,localStorage.getItem(k)])),Object.keys(savedData));assert.deepStrictEqual(actual,savedData,label)};
stage='new';await page.evaluate(async()=>{const reg=await navigator.serviceWorker.ready;await reg.update()});
await page.waitForFunction(async()=>{const keys=await caches.keys();return !keys.includes('crewassist-previous-test')&&keys.some(k=>/^crewassist-v\d+$/.test(k))},{timeout:60000});
assert(await page.evaluate(async()=>!!(await caches.match('/weather-v2.js'))),'upgrade precaches the weather sheet');
await page.setOfflineMode(true);
assert(await page.evaluate(async()=>{const response=await fetch('/display-format-v1.js');return response.ok&&(await response.text()).includes('function formatMoney');}),'old page can still fetch its immutable helper offline after upgrade');
await page.setOfflineMode(false);
await page.reload({waitUntil:'domcontentloaded'});assert(await page.evaluate(()=>typeof rosterChainTrips==='function'&&ifaRankForProfile({rank:'FS',firstSoloYMD:'2020-01-01'},'2021-12-31')==='Jr. FS'&&formatMoney(1234.5)==='$1,234.50'),'new page uses old and new helpers');
await checkSavedData('profile, earnings and roster survive the upgrade');
assert.equal(await page.evaluate(()=>loadArchive()[0].id),'upgrade-entry','app reads the saved earnings after upgrade');
await page.setOfflineMode(true);await page.reload({waitUntil:'domcontentloaded'});const result=await page.evaluate(()=>({version:APP_VERSION,money:formatMoney(1234.5),rank:ifaRankForProfile({rank:'FS',firstSoloYMD:'2020-01-01'},'2021-12-31'),match:archiveSignature({monthKey:'2026-10',sectorDate:'2026-10-01',flightType:'Layover',stationDisplay:'LHR'})}));
await checkSavedData('profile, earnings and roster survive offline reload');
assert.equal(await page.evaluate(()=>loadArchive()[0].id),'upgrade-entry','app reads saved earnings offline');
assert.equal(result.rank,'Jr. FS');assert.equal(result.money,'$1,234.50');assert.equal(result.match,'2026-10|2026-10-01|Layover|LHR');assert(result.version,'offline upgraded app loads');console.log('Cached-version service-worker upgrade and offline reload passed');
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r))}})().catch(e=>{console.error(e);process.exitCode=1});
