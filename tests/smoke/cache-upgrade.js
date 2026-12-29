// Upgrade a previous cached shell to the shipping worker, then reopen offline.
const http=require('http'),fs=require('fs'),path=require('path'),assert=require('assert'),puppeteer=require('puppeteer-core');
process.env.LD_LIBRARY_PATH=['/tmp/chr-libs/lib',process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
const chromium=require('@sparticuz/chromium').default,repo=path.resolve(__dirname,'../..');
const sw=fs.readFileSync(path.join(repo,'sw.js'),'utf8'),app=fs.readFileSync(path.join(repo,'index.html'),'utf8');
const previous=sw.replace(/const CACHE_NAME = '[^']+';/,"const CACHE_NAME = 'crewassist-previous-test';").replace("    './roster-matching-v1.js',\n",'');
if(previous===sw||!sw.includes("'./roster-matching-v1.js'")||previous.includes("'./roster-matching-v1.js'"))throw Error('Worker fixture cannot model the previous shell');
const oldPage='<!doctype html><html><head><script src="/lma-date-format-v1.js"></script><script src="/display-format-v1.js"></script><script src="/input-parsing-v1.js"></script><script src="/allowance-brackets-v1.js"></script></head><body>Previous shell<script>navigator.serviceWorker.register("/sw.js");</script></body></html>';
const allowed=new Set(['/lma-date-format-v1.js','/display-format-v1.js','/input-parsing-v1.js','/allowance-brackets-v1.js','/roster-matching-v1.js','/tw.css','/manifest.json','/rates.json','/ops.json',...['favicon.png','logo-192.png','logo-512.png','app-icon-180.png','app-icon-192.png','app-icon-512.png'].map(x=>'/icons/'+x),...['400','500','600','700'].map(x=>'/vendor/fonts/plus-jakarta-sans-'+x+'.woff2')]);
(async()=>{let stage='old',browser;const server=http.createServer((req,res)=>{const url=new URL(req.url,'http://localhost').pathname;res.setHeader('Cache-Control','no-store');
if(url==='/sw.js'){res.writeHead(200,{'content-type':'application/javascript'});return res.end(stage==='old'?previous:sw)}
if(url==='/'||url==='/index.html'){res.writeHead(200,{'content-type':'text/html'});return res.end(stage==='old'?oldPage:app)}
if(!allowed.has(url))return res.writeHead(404).end();const file=path.join(repo,url.slice(1)),ext=path.extname(file);res.writeHead(200,{'content-type':({'.js':'application/javascript','.css':'text/css','.json':'application/json'}[ext]||'application/octet-stream')});fs.createReadStream(file).pipe(res);});
await new Promise(r=>server.listen(8805,'127.0.0.1',r));
try{browser=await puppeteer.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:chromium.headless,defaultViewport:{width:390,height:844}});const page=await browser.newPage();await page.setRequestInterception(true);page.on('request',r=>r.url().startsWith('http://127.0.0.1:8805/')?r.continue():r.abort());
await page.evaluateOnNewDocument(()=>{localStorage.setItem('crewAssist.profile',JSON.stringify({name:'Test',gender:'M',rank:'FS'}));localStorage.setItem('crewAssist.wnSeen','99.0.0');localStorage.setItem('crewAssist.spotMainDone','1');localStorage.setItem('crewAssist.installHintDone','1');window.lucide={createIcons(){}}});
await page.goto('http://127.0.0.1:8805/index.html',{waitUntil:'domcontentloaded'});await page.evaluate(()=>Promise.race([navigator.serviceWorker.ready,new Promise((_,r)=>setTimeout(()=>r(Error('previous worker timed out')),45000))]));
await page.reload({waitUntil:'domcontentloaded'});assert(await page.evaluate(()=>!!navigator.serviceWorker.controller),'previous worker controls old shell');
assert(await page.evaluate(async()=>{const c=await caches.open('crewassist-previous-test');return !!(await c.match('/display-format-v1.js'))&&!(await c.match('/roster-matching-v1.js'))}),'previous cache has old scripts only');
// Keep the old document open during activation: the new worker must still
// serve its immutable helper URL, and app data must survive the upgrade.
await page.evaluate(()=>localStorage.setItem('crewAssist.upgradeTestSentinel', 'saved-before-upgrade'));
stage='new';await page.evaluate(async()=>{const reg=await navigator.serviceWorker.ready;await reg.update()});
await page.waitForFunction(async()=>{const keys=await caches.keys();return !keys.includes('crewassist-previous-test')&&keys.some(k=>/^crewassist-v\d+$/.test(k))},{timeout:60000});
await page.setOfflineMode(true);
assert(await page.evaluate(async()=>{const response=await fetch('/display-format-v1.js');return response.ok&&(await response.text()).includes('function formatMoney');}),'old page can still fetch its immutable helper offline after upgrade');
await page.setOfflineMode(false);
await page.reload({waitUntil:'domcontentloaded'});assert(await page.evaluate(()=>typeof rosterChainTrips==='function'&&formatMoney(1234.5)==='$1,234.50'),'new page uses old and new helpers');
assert.equal(await page.evaluate(()=>localStorage.getItem('crewAssist.upgradeTestSentinel')),'saved-before-upgrade','local storage survives worker upgrade');
await page.setOfflineMode(true);await page.reload({waitUntil:'domcontentloaded'});const result=await page.evaluate(()=>({version:APP_VERSION,money:formatMoney(1234.5),match:archiveSignature({monthKey:'2026-10',sectorDate:'2026-10-01',flightType:'Layover',stationDisplay:'LHR'})}));
assert.equal(await page.evaluate(()=>localStorage.getItem('crewAssist.upgradeTestSentinel')),'saved-before-upgrade','local storage survives offline reload');
assert.equal(result.money,'$1,234.50');assert.equal(result.match,'2026-10|2026-10-01|Layover|LHR');assert(result.version,'offline upgraded app loads');console.log('Cached-version service-worker upgrade and offline reload passed');
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r))}})().catch(e=>{console.error(e);process.exitCode=1});
