// Load the shipping app and its real service worker, then reopen offline.
const http=require('http'),fs=require('fs'),path=require('path'),assert=require('assert'),puppeteer=require('puppeteer-core');
process.env.LD_LIBRARY_PATH=['/tmp/chr-libs/lib',process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
const chromium=require('@sparticuz/chromium').default,repo=path.resolve(__dirname,'../..');
const allowed=new Set(['/','/index.html','/sw.js','/lma-date-format-v1.js','/display-format-v1.js','/input-parsing-v1.js','/allowance-brackets-v1.js','/roster-matching-v1.js','/tw.css','/manifest.json','/rates.json','/ops.json',...['favicon.png','logo-192.png','logo-512.png','app-icon-180.png','app-icon-192.png','app-icon-512.png'].map(x=>'/icons/'+x),...['400','500','600','700'].map(x=>'/vendor/fonts/plus-jakarta-sans-'+x+'.woff2')]);
(async()=>{const server=http.createServer((req,res)=>{const url=new URL(req.url,'http://localhost').pathname;if(!allowed.has(url))return res.writeHead(404).end();const file=path.join(repo,url==='/'?'index.html':url.slice(1));const ext=path.extname(file),type={'.html':'text/html','.js':'application/javascript','.css':'text/css','.json':'application/json'}[ext]||'application/octet-stream';res.writeHead(200,{'content-type':type});fs.createReadStream(file).pipe(res);});await new Promise(r=>server.listen(8804,'127.0.0.1',r));let browser;
try{browser=await puppeteer.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:chromium.headless,defaultViewport:{width:390,height:844}});const page=await browser.newPage();
await page.setRequestInterception(true);page.on('request',req=>{if(req.url().startsWith('http://127.0.0.1:8804/'))req.continue();else req.abort();});
await page.evaluateOnNewDocument(()=>{localStorage.setItem('crewAssist.profile',JSON.stringify({name:'Test',gender:'M',rank:'FS'}));localStorage.setItem('crewAssist.wnSeen','1.72.22');localStorage.setItem('crewAssist.spotMainDone','1');localStorage.setItem('crewAssist.installHintDone','1');window.lucide={createIcons(){}};});
await page.goto('http://127.0.0.1:8804/index.html',{waitUntil:'domcontentloaded'});
await page.evaluate(()=>Promise.race([navigator.serviceWorker.ready,new Promise((_,reject)=>setTimeout(()=>reject(Error('worker install timed out')),45000))]));
await page.reload({waitUntil:'domcontentloaded'});assert(await page.evaluate(()=>!!navigator.serviceWorker.controller),'real worker controls page');
assert(await page.evaluate(async()=>!!(await caches.match('/lma-date-format-v1.js')) && !!(await caches.match('/display-format-v1.js')) && !!(await caches.match('/input-parsing-v1.js')) && !!(await caches.match('/allowance-brackets-v1.js')) && !!(await caches.match('/roster-matching-v1.js'))),'formatters are cached');
await page.setOfflineMode(true);await page.reload({waitUntil:'domcontentloaded'});
const result=await page.evaluate(()=>{const detail={sectors:[],ifaTotal:0,lmaTotal:10,stations:[{code:'KUL',days:[{ymd:'2026-10-06',b:true,cost:10}]}]};return {value:formatLmaDay(new Date(2026,9,6,12)),breakdown:overviewDetailHtml(detail),version:APP_VERSION}});
assert.equal(result.version,'1.72.22');assert.equal(result.value,'06 Oct 26');assert(result.breakdown.includes('06 Oct 26'),'offline saved-flight breakdown renders the formatted date');
assert(await page.evaluate(()=>archiveSignature({monthKey:'2026-10',sectorDate:'2026-10-01',flightType:'Layover',stationDisplay:'LHR'})==='2026-10|2026-10-01|Layover|LHR' && rosterChainTrips([]).length===0),'offline roster matching loads');
console.log('Real service-worker offline formatter workflow passed');
}finally{if(browser)await browser.close();await new Promise(r=>server.close(r))}})().catch(e=>{console.error(e);process.exitCode=1});
