// A failed archive read must never turn existing earnings into an empty archive.
const {R,boot,wait,APP}=require('./_harness');
(async()=>{
 const {w,d}=await boot(APP), ls=w.localStorage, p=w.Storage.prototype, get=p.getItem;
 const key='crewAssist.archive', old=JSON.stringify([{id:'old',monthKey:'2026-12',sectorDate:'2026-12-01',flightType:'Layover',stationDisplay:'LHR',amount:55}]);
 const incoming={id:'new',monthKey:'2026-12',sectorDate:'2026-12-05',flightType:'Layover',stationDisplay:'KUL',amount:40};
 let alerts=[],toasts=[];w.appAlert=m=>{alerts.push(String(m));return Promise.resolve()};w.appConfirm=()=>Promise.resolve(true);w.archToast=m=>toasts.push(String(m));
 function failNext(){let hit=false;p.getItem=function(k){if(k===key&&!hit){hit=true;throw Error('transient read failure')}return get.call(this,k)};return ()=>hit;}
 function reset(){p.getItem=get;ls.setItem(key,old);alerts=[];toasts=[];}
 try{
  for(const mode of ['read-error','corrupt','wrong-shape','empty']){
   reset();if(mode!=='read-error')ls.setItem(key,mode==='corrupt'?'{broken':mode==='wrong-shape'?'{}':'');
   const before=get.call(ls,key),hit=mode==='read-error'?failNext():()=>true;
   const result=w.persistArchiveSaving([incoming]);p.getItem=get;
   R.ok(hit() && result.ok===false,`${mode}: save is refused`);
   R.eq(get.call(ls,key),before,`${mode}: exact existing bytes preserved`);
   R.ok(alerts.some(x=>x.includes("Couldn't read saved earnings")),`${mode}: user is warned`);
  }
  reset();const failed=failNext();w.archDeleteOne('old');p.getItem=get;
  R.ok(failed() && alerts.length>0 && !toasts.length,'failed delete read warns without success');
  R.eq(ls.getItem(key),old,'failed delete read preserves earnings');
  reset();const fImport=failNext();w.restoreEarningsJson([incoming]);await wait(20);p.getItem=get;
  R.ok(fImport() && alerts.length>0 && !toasts.length,'failed import read warns without success');
  R.eq(ls.getItem(key),old,'failed import read preserves earnings');
  reset();const content=d.getElementById('results-content');const fReview=failNext();
  const panel=w.openSaveReviewPanel(content,[incoming],()=>{throw Error('must not confirm')});p.getItem=get;
  R.ok(fReview() && panel===null && alerts.length>0,'failed review read refuses to show misleading review');
  R.eq(ls.getItem(key),old,'failed review read preserves earnings');
  reset();let called=false;const panel2=w.openSaveReviewPanel(content,[incoming],()=>{called=true});const fConfirm=failNext();panel2.querySelector('#ca-save-confirm').click();p.getItem=get;
  R.ok(fConfirm() && !called && alerts.length>0,'failed confirmation read refuses save');
  R.eq(ls.getItem(key),old,'failed confirmation read preserves earnings');
  reset();const panel3=w.openSaveReviewPanel(content,[incoming],()=>{called=true});ls.setItem(key,JSON.stringify([{...incoming,id:'changed'}]));called=false;panel3.querySelector('#ca-save-confirm').click();
  R.ok(!called && alerts.some(x=>x.includes('changed since this review')),'changed archive invalidates even a single-trip review');
  reset();let calledWrite=false;const panel4=w.openSaveReviewPanel(content,[incoming],(indices,snapshot)=>{calledWrite=true;const hit=failNext();const result=w.persistArchiveSaving([incoming],indices,snapshot);p.getItem=get;R.ok(hit() && !result.ok,'failed write-stage read refuses save after confirmation')});panel4.querySelector('#ca-save-confirm').click();
  R.ok(calledWrite && ls.getItem(key)===old,'write-stage failure preserves the reviewed archive');
  reset();const snapshot=JSON.stringify(JSON.parse(old));ls.setItem(key,JSON.stringify([incoming]));const stale=w.persistArchiveSaving([incoming],[],snapshot);
  R.ok(!stale.ok && ls.getItem(key)===JSON.stringify([incoming]),'save refuses archive changed after confirmation');
  reset();const ok=w.persistArchiveSaving([incoming]);R.ok(ok.ok && JSON.parse(ls.getItem(key)).length===2 && ok.before.length===1,'retry preserves existing earnings and adds new entry');
  ls.removeItem(key);const empty=w.persistArchiveSaving([incoming]);R.ok(empty.ok && JSON.parse(ls.getItem(key)).length===1,'a genuinely absent archive can be created');
 }finally{p.getItem=get;w.close()}
 process.exit(R.done()?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
