// Isolated browser motion-preference media-query transitions and overrides.
// This checks emulation and app state, not physical-device settings.
const {startFixtureServer}=require('./fixture-server');
const assert=require('assert'),puppeteer=require('puppeteer-core');
process.env.LD_LIBRARY_PATH=['/tmp/chr-libs/lib',process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
const chromium=require('@sparticuz/chromium').default;
(async()=>{
 const server=await startFixtureServer();let browser;
 try{
  browser=await puppeteer.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:chromium.headless,defaultViewport:{width:390,height:844}});
  const page=await browser.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.setRequestInterception(true);page.on('request',r=>r.url().startsWith('http://127.0.0.1:8799/')?r.continue():r.abort());
  await page.evaluateOnNewDocument(()=>{localStorage.setItem('crewAssist.profile',JSON.stringify({name:'Fixture',gender:'Male',rank:'FS'}));localStorage.setItem('crewAssist.wnSeen','99.0.0');localStorage.setItem('crewAssist.spotMainDone','1');localStorage.setItem('crewAssist.installHintDone','1');localStorage.removeItem('crewAssist.motion');window.lucide={createIcons(){}}});
  await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value:'no-preference'}]);await page.goto('http://127.0.0.1:8799/',{waitUntil:'domcontentloaded'});await page.waitForFunction(()=>typeof applyMotionClass==='function');
  const negative=process.env.CA_DISABLE_MOTION_UPDATES==='1';
  await page.evaluate(disable=>{window.__motionTrace=[];window.__motionMq=matchMedia('(prefers-reduced-motion: reduce)');window.__motionMq.addEventListener('change',e=>window.__motionTrace.push({matches:e.matches,at:performance.now()}));if(disable)window.applyMotionClass=()=>{};},negative);
  const failures=[];let count=0;
  async function expect(value,marker){
   await page.emulateMediaFeatures([{name:'prefers-reduced-motion',value}]);
   try{await page.waitForFunction((wantMedia,wantMarker)=>matchMedia('(prefers-reduced-motion: reduce)').matches===wantMedia&&document.documentElement.classList.contains('ca-reduced')===wantMarker,{timeout:5000},value==='reduce',marker);}
   catch(e){failures.push(await page.evaluate(()=>({media:matchMedia('(prefers-reduced-motion: reduce)').matches,marker:document.documentElement.classList.contains('ca-reduced'),pref:localStorage.getItem('crewAssist.motion'),trace:window.__motionTrace.slice(-6),visibility:document.visibilityState,hasFocus:document.hasFocus()})));}
   count++;
  }
  for(let i=0;i<(negative?1:10);i++){await expect('reduce',true);await expect('no-preference',false);}
  if(!negative){
   await page.evaluate(()=>setMotionPref('full'));await expect('reduce',false);
   await page.evaluate(()=>setMotionPref('reduced'));await expect('no-preference',true);
   await page.evaluate(()=>{localStorage.removeItem('crewAssist.motion');applyMotionClass()});await expect('no-preference',false);
  }
  assert.deepStrictEqual(errors,[],'page errors');assert.deepStrictEqual(failures,[],'motion media state mismatches');console.log(count+'/'+count+' browser motion transitions and overrides passed');
 }finally{if(browser)await browser.close();await server.stop()}
})().catch(e=>{console.error(e);process.exitCode=1});
