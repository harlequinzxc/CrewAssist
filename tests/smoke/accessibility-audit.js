const { startFixtureServer } = require('./fixture-server');
// Automated accessibility checks for representative fixture states, not a
// substitute for keyboard, screen-reader or real-device testing.
const {spawn}=require('child_process'),puppeteer=require('puppeteer-core');
process.env.LD_LIBRARY_PATH=['/tmp/chr-libs/lib',process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');const chromium=require('@sparticuz/chromium').default;
(async()=>{const server=await startFixtureServer();let browser,failed=false;
try{browser=await puppeteer.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:chromium.headless,defaultViewport:{width:390,height:844}});
for(const state of ['onboarding','main','archive','settings','calendar','passport','stats','calculator','flight-lookup','results','printer','images','roster-summary','save-review','saved-details','prefilled-calculator']){
 const page=await browser.newPage();await page.evaluateOnNewDocument(onboarding=>{
  if(!onboarding)localStorage.setItem('crewAssist.profile',JSON.stringify({name:'Test',gender:'M',rank:'FS'}));
  localStorage.setItem('crewAssist.wnSeen','1.72.21');localStorage.setItem('crewAssist.spotMainDone','1');localStorage.setItem('crewAssist.installHintDone','1');
  localStorage.setItem('crewAssist.archive',JSON.stringify([{id:'A',monthKey:'2026-09',sectorDate:'2026-09-10',stationDisplay:'KUL',flightType:'Turnaround',amount:100}]));
  localStorage.setItem('crewAssist.allFlights',JSON.stringify({'2025-06':[{fn:'106',dep:'SIN',arr:'KUL',ymd:'2025-06-01',stdYmd:'2025-06-01',staYmd:'2025-06-01',std:'08:00',sta:'09:00',ft:'01:00',pos:false}]}));
  const data={statusCode:200,legs:[{flightDetails:{departureAirportCode:'SIN',arrivalAirportCode:'LHR',departureLocalDate:'2026-12-01 22:00:00',arrivalLocalDate:'2026-12-02 06:00:00'},menu:{language:{EN_UK:{meals:[{mealServiceName:'Lunch',selectionDetails:[{mealCourses:[{category:'Main',items:[{name:'Chicken rice',description:'Served with vegetables and sauce'}]}]}]}]}}}}]};
  localStorage.setItem('SQ123:2026-12-01:JCL',JSON.stringify({timestamp:Date.now(),data}));localStorage.setItem('SQ123:2026-12-01:CABINS',JSON.stringify({timestamp:Date.now(),data:{statusCode:200,cabinClasses:['JCL'],aircraftType:'A350',legs:[{flightDetails:{departureAirportCode:'SIN',arrivalAirportCode:'LHR'}}]}}));window.lucide={createIcons(){}};
 },state==='onboarding');
 await page.goto('http://127.0.0.1:8799/',{waitUntil:'domcontentloaded'});await page.addScriptTag({path:require.resolve('axe-core/axe.min.js')});
 await page.evaluate(async state=>{
  if(state==='archive')showArchiveOverlay();if(state==='settings')openSettings();
  if(['calendar','passport','stats'].includes(state)){openRosterCalendar();if(state!=='calendar')openRcPod();if(state==='stats')openRcStat();}
  if(state==='calculator')renderCalculatorCard('both');if(state==='flight-lookup')renderFlightVerificationCard('menu');
  if(state==='results')showResultsOverlay(100,70,30,[],[],true,'both',null,null);
  if(state==='roster-summary')renderRosterConfirm({trips:[{ok:false,reason:'Missing time',sectors:[{dep:'SIN',arr:'KUL',depDate:'2026-09-10'}]}],days:[],flyingDays:1,skippedDays:0,monthLabel:'2026-09',reconcileMonths:[]},'Roster.pdf');
  if(['save-review','saved-details'].includes(state)){
   showResultsOverlay(100,70,30,[],[],true,'both',null,null);
   openSaveReviewPanel(document.getElementById('results-content'),[{id:'B',monthKey:'2026-09',sectorDate:'2026-09-11',stationDisplay:'LHR',flightType:'Layover',amount:150}],()=>{}, {months:['2026-09'],complete:true,rosterSnapshot:rosterReconcileSnapshot()});
   if(state==='saved-details')document.querySelector('[data-review-details]').click();
  }
  if(state==='prefilled-calculator')renderCalculatorCard('both',id=>rosterPrefillCard(id,{type:'Layover',sectors:[{fn:'1',depDate:'2026-09-10',arrDate:'2026-09-11',dep:'SIN',arr:'LHR',stdHm:'22:00',staHm:'06:00',ftHm:'13:45'},{fn:'2',depDate:'2026-09-12',arrDate:'2026-09-13',dep:'LHR',arr:'SIN',stdHm:'10:00',staHm:'06:00',ftHm:'13:00'}],stations:[{code:'LHR',inFn:'1',outFn:'2',inDate:'2026-09-11',outDate:'2026-09-12',inTime:'06:00',outTime:'10:00'}]}));
  if(state==='printer')await openMenuPrinter('123','2026-12-01',['JCL']);if(state==='images')await openMenuPhotoPicker([{fn:'123',ymd:'2026-12-01',cabins:['JCL'],sectors:['SIN-LHR']}]);
 },state);await new Promise(r=>setTimeout(r,1000));
 const report=await page.evaluate(()=>axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}}));
 if(report.violations.length){failed=true;console.error(state,JSON.stringify(report.violations.map(v=>({id:v.id,targets:v.nodes.map(n=>n.target)}))));}else console.log(state+': no automated violations');await page.close();
}
if(failed)process.exitCode=1;
}finally{if(browser)await browser.close();await server.stop()}})().catch(e=>{console.error(e);process.exitCode=1});
