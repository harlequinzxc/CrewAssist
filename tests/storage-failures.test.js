// Important saves must not announce success or alter the live engine on a refused write.
const {R,boot,wait,APP}=require('./_harness');
(async()=>{
 const {w,d}=await boot(APP);let alerts=[],toasts=[];
 const realToast=w.archToast;w.appAlert=m=>{alerts.push(String(m));return Promise.resolve()};w.appConfirm=()=>Promise.resolve(true);w.archToast=m=>toasts.push(String(m));
 const proto=w.Storage.prototype,oldSet=proto.setItem,oldRemove=proto.removeItem;
 const refuseSet=key=>{proto.setItem=function(k,v){if(k===key)throw Error('quota');return oldSet.call(this,k,v)}};
 const restore=()=>{proto.setItem=oldSet;proto.removeItem=oldRemove};
 try {
  w.renderDevRatesEditor();await wait(50);const inp=d.querySelector('[data-ifa-field="sgBuffer"]');inp.value='99';inp.dispatchEvent(new w.Event('input',{bubbles:true}));await wait(30);
  const engine=w.eval('JSON.stringify(RATES_TIMELINE)'),before=w.localStorage.getItem('crewAssist.rates');
  refuseSet('crewAssist.rates');await w.saveDevRates();restore();
  R.ok(alerts.pop().includes('could not be saved'), 'failed edited-rate save warns');
  R.eq(w.eval('JSON.stringify(RATES_TIMELINE)'),engine,'failed edited-rate save leaves live pricing unchanged');
  R.eq(w.localStorage.getItem('crewAssist.rates'),before,'failed edited-rate save leaves stored rates unchanged');
  R.ok(!d.getElementById('btn-dev-save').disabled,'failed edited-rate save remains retryable');
  refuseSet('crewAssist.rates');w.restoreRatesJson({version:1,ifa:{sgBuffer:7}});await wait(40);restore();
  R.ok(alerts.pop().includes('could not be restored'),'failed rates restore warns');
  R.eq(w.eval('JSON.stringify(RATES_TIMELINE)'),engine,'failed rates restore leaves live pricing unchanged');
  R.ok(!toasts.includes('Rates restored'),'failed rates restore never claims success');
  w.localStorage.setItem('crewAssist.rates',JSON.stringify({version:1,ifa:{sgBuffer:3}}));
  proto.removeItem=function(k){if(k==='crewAssist.rates')throw Error('blocked');return oldRemove.call(this,k)};
  await w.resetDevRates();restore();
  R.ok(alerts.pop().includes('could not be reset'),'failed rates reset warns');
  R.eq(w.eval('JSON.stringify(RATES_TIMELINE)'),engine,'failed rates reset leaves pricing unchanged');
  R.ok(!!w.localStorage.getItem('crewAssist.rates'),'failed reset retains stored override');
  w.localStorage.setItem('crewAssist.archive',JSON.stringify([{id:'old',sectorDate:'2026-10-01',monthKey:'2026-10',stationDisplay:'SIN',amount:10}]));
  const archive=w.localStorage.getItem('crewAssist.archive');
  refuseSet('crewAssist.archive');w.restoreEarningsJson([{id:'new',sectorDate:'2026-10-02',stationDisplay:'LHR',amount:20}]);await wait(40);restore();
  R.ok(alerts.pop().includes("Couldn't save"),'failed earnings import warns');
  R.eq(w.localStorage.getItem('crewAssist.archive'),archive,'failed earnings import preserves archive');
  R.ok(!toasts.some(x=>x.startsWith('Imported')),'failed earnings import never announces success');
  refuseSet('crewAssist.archive');w.archDeleteOne('old');restore();
  R.ok(alerts.pop().includes("Couldn't save") && !toasts.some(x=>x.startsWith('Deleted')),'failed single deletion warns without a success message');
  R.eq(w.localStorage.getItem('crewAssist.archive'),archive,'failed single deletion retains its entry');
  const originalFilter=w.archFiltered;w.archFiltered=()=>JSON.parse(archive);
  refuseSet('crewAssist.archive');w.archTrash();await wait(40);restore();w.archFiltered=originalFilter;
  R.ok(alerts.pop().includes("Couldn't save") && !toasts.some(x=>x.startsWith('Deleted')),'failed bulk deletion warns without a success message');
  R.eq(w.localStorage.getItem('crewAssist.archive'),archive,'failed bulk deletion retains entries');
  proto.setItem=function(k,v){if(k==='crewAssist.archive')return;return oldSet.call(this,k,v)};
  w.archDeleteOne('old');restore();
  R.ok(alerts.pop().includes("Couldn't verify") && !toasts.some(x=>x.startsWith('Deleted')),'silent archive write failure is detected without a deletion claim');
  R.eq(w.localStorage.getItem('crewAssist.archive'),archive,'silent archive failure leaves stored entry intact');
  refuseSet('crewAssist.theme');w.toggleThemeShutter();await wait(650);restore();
  R.ok(alerts.pop().includes('Theme changed for now'),'failed theme save warns without leaving the shutter stuck');
  await wait(120);R.eq(d.getElementById('cabin-shutter').style.height,'0px','theme shutter reopens after storage refusal');
  d.getElementById('whatsnew-hide').checked=true;refuseSet('crewAssist.wnSeen');w.closeWhatsNew();restore();
  R.ok(alerts.pop().includes('What’s New choice could not be saved'),'partially failed What’s New choice warns');
  refuseSet('crewAssist.spotDone');w.caSpotMarkDone('main');restore();
  R.ok(alerts.pop().includes('Tour completion could not be saved'),'failed tour completion warns');
  refuseSet('crewAssist.spotMainDeclined');w.caSpotDecline();restore();
  R.ok(alerts.pop().includes('tour choice could not be saved'),'failed tour invitation choice warns');
  refuseSet('crewAssist.motion');w.setMotionPref('reduced');restore();
  R.ok(alerts.pop().includes('Motion preference could not be saved'),'failed motion preference warns');
  refuseSet('crewAssist.calcUi');w.setCalcUiMode('manual');restore();
  R.ok(alerts.pop().includes('Calculator interface changed for now'),'failed calculator mode save warns');
  w.sqApiFetch=async()=>({json:async()=>({statusCode:200,legs:[{menu:{}}]})});
  refuseSet('SQ777:2026-10-01:JCL');const online=await w.fetchMenuForPrinter('777','2026-10-01','JCL');restore();
  R.ok(online.data && !online.isStale,'online printer menu remains usable when caching fails');
  R.ok(alerts.pop().includes('could not be saved for offline use'),'failed menu cache warns without claiming a network error');
  proto.setItem=function(k,v){if(k==='SQ778:2026-10-01:JCL')return;return oldSet.call(this,k,v)};
  R.eq(w.saveMenuCache('SQ778:2026-10-01:JCL',{legs:[]}),false,'silent menu cache refusal is detected');restore();
  w.localStorage.setItem('SQ123:2026-10-01:JCL','menu');
  refuseSet('crewAssist.recentFlights');w.rememberRecentFlight('321','2026-10-03');restore();
  R.eq(w.localStorage.getItem('SQ123:2026-10-01:JCL'),'menu','failed recent-flight save neither throws nor prunes menus with stale data');
  w.renderStoragePanel();const clear=d.getElementById('btn-clear-menus');
  proto.removeItem=function(k){if(k==='SQ123:2026-10-01:JCL')throw Error('blocked');return oldRemove.call(this,k)};
  clear.click();clear.click();restore();
  R.ok(alerts.pop().includes('could not be cleared'),'failed saved-menu clear warns');
  R.eq(w.localStorage.getItem('SQ123:2026-10-01:JCL'),'menu','refused menu clear retains cached data');
  const oldClear=proto.clear;proto.clear=function(){throw Error('blocked')};
  try{d.getElementById('btn-clear-data').click();await wait(30);}finally{proto.clear=oldClear}
  R.ok(alerts.pop().includes('Could not clear or verify') && w.localStorage.getItem('crewAssist.archive')===archive,'clear-all failure warns and keeps the page rather than claiming success');
  proto.clear=function(){};
  try{d.getElementById('btn-clear-data').click();await wait(30);}finally{proto.clear=oldClear}
  R.ok(alerts.pop().includes('Could not clear or verify') && w.localStorage.getItem('crewAssist.archive')===archive,'silent clear-all failure is detected');
  w.archToast=realToast;w.archDeleteOne('old');
  R.eq(JSON.parse(w.localStorage.getItem('crewAssist.archive')).length,0,'test deletion succeeds before undo');
  const toast=d.getElementById('ca-arch-toast');refuseSet('crewAssist.archive');toast.querySelector('.ca-toast-undo').click();restore();
  R.ok(alerts.pop().includes("Couldn't save") && !toast.classList.contains('hidden'),'failed undo warns and keeps retry available');
  R.eq(JSON.parse(w.localStorage.getItem('crewAssist.archive')).length,0,'failed undo does not pretend to restore');
  toast.querySelector('.ca-toast-undo').click();
  R.eq(JSON.parse(w.localStorage.getItem('crewAssist.archive')).length,1,'retrying undo restores the deleted entry');
  R.ok(toast.classList.contains('hidden'),'successful undo dismisses its toast');
 }finally{restore();w.close()}
 {
  const ctx=await boot(APP),w2=ctx.w,d2=ctx.d;let message='',started=false;
  w2.appAlert=m=>{message=String(m);return Promise.resolve()};w2.showMain=()=>{started=true};
  for(const [id,value] of [['ob-name','Test Crew'],['ob-solo','01/01/2020']]){const el=d2.getElementById(id);el.value=value;el.dispatchEvent(new w2.Event('input',{bubbles:true}));}
  d2.querySelector('.ob-gender-btn').click();await wait(50);d2.querySelector('.ob-rank-btn').click();await wait(50);
  const p=w2.Storage.prototype,old=p.setItem;p.setItem=function(k,v){if(k==='crewAssist.profile')throw Error('blocked');return old.call(this,k,v)};
  try{d2.getElementById('ob-submit').click();await wait(30);}finally{p.setItem=old}
  R.ok(message.includes('Profile could not be saved'),'failed onboarding profile save warns');
  R.ok(!started && !w2.localStorage.getItem('crewAssist.profile'),'failed profile save does not complete onboarding');
  w2.close();
 }
 process.exit(R.done()?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
