// Compare the live DOM calculator against replay in an independent fixture.
// This does not implement or validate a pure calculation engine.
const assert=require('assert');
const {boot,wait,APP}=require('./_harness');
const {capture,restore}=require('./helpers/calculator-snapshot-prototype');
(async()=>{
 const a=await boot(APP,{now:'2026-09-20T12:00:00+08:00'}), b=await boot(APP,{now:'2026-09-20T12:00:00+08:00'});
 try{
  await wait(100);for(const x of [a,b]){x.w.localStorage.setItem('crewAssist.profile',JSON.stringify({name:'Fixture',gender:'M',rank:'FS',firstSoloYMD:'2000-01-01'}));x.w.initData();x.w.renderCalculatorCard('both');}
  await wait(150);const id=x=>x.d.querySelector('#chat-container [data-calc-card]:last-of-type input[id$="-ifa-fn1"]').id.slice(0,-'-ifa-fn1'.length);const aid=id(a),bid=id(b);
  const set=(suffix,value)=>{const el=a.d.getElementById(aid+suffix);assert(el,suffix);el.value=value;el.dispatchEvent(new a.w.Event('change',{bubbles:true}));};
  const toggle=(suffix,value=true)=>{const el=a.d.getElementById(aid+suffix);assert(el,suffix);el.checked=value;};
  const normalize=x=>JSON.stringify(x,(k,v)=>k==='id'||k==='savedAt'?undefined:v);
  let count=0;
  function compare(name,mode){
   const snapshot=capture(a.w,aid,mode),roundTrip=JSON.parse(JSON.stringify(snapshot));restore(b.w,bid,roundTrip);
   const rebuilt=capture(b.w,bid,mode);assert.deepStrictEqual(rebuilt,roundTrip,name+': snapshot did not round-trip');
   const beforeA=JSON.stringify(a.w.snapshotEngineRates()),beforeB=JSON.stringify(b.w.snapshotEngineRates());
   assert.equal(normalize(b.w.computeCardResults(bid,mode)),normalize(a.w.computeCardResults(aid,mode)),name+': full result mismatch');
   assert.equal(JSON.stringify(a.w.snapshotEngineRates()),beforeA,name+': original engine changed');assert.equal(JSON.stringify(b.w.snapshotEngineRates()),beforeB,name+': replay engine changed');count++;
  }
  set('-flight-type','Layover');set('-ifa-fn1','3');set('-ifa-fn2','4');set('-ifa-t1','08:00');set('-ifa-t2','07:30');set('-ifa-d1','2026-10-05');set('-ifa-d2','2026-10-08');
  const sectors=a.d.getElementById(aid+'-ifa-sectors').querySelectorAll('[data-ifa-sector]');sectors[0].setAttribute('data-dep-airport','SIN');sectors[0].setAttribute('data-arr-airport','NRT');sectors[0].setAttribute('data-dep-hm','09:00');sectors[0].setAttribute('data-arr-hm','17:00');sectors[0].setAttribute('data-arr-ymd','2026-10-05');
  a.d.getElementById(aid+'-btn-calc').closest('[data-calc-card]').setAttribute('data-duty-end','1791464400000');
  compare('current layover','both');
  // Negative controls: omitting real card inputs must change the output.
  const original=capture(a.w,aid,'both'), shorter=JSON.parse(JSON.stringify(original));shorter.sectors[0].duration='01:00';restore(b.w,bid,shorter);
  assert.notEqual(normalize(b.w.computeCardResults(bid,'both')),normalize(a.w.computeCardResults(aid,'both')),'duration omission must be detected');
  const changedRoute=JSON.parse(JSON.stringify(original));changedRoute.sectors[0].attributes['data-arr-airport']='LHR';restore(b.w,bid,changedRoute);
  assert.notEqual(normalize(b.w.computeCardResults(bid,'both')),normalize(a.w.computeCardResults(aid,'both')),'route metadata omission must be detected');
  const originalTimeline=JSON.parse(JSON.stringify(a.w.RATES_TIMELINE)),override=JSON.parse(JSON.stringify(originalTimeline[originalTimeline.length-1]));override.validFrom='0000-01-01';override.rates.ifa.baseRates.FS=21;a.w.RATES_TIMELINE=[override];compare('device rate override','both');a.w.RATES_TIMELINE=originalTimeline;
  compare('IFA only','ifa');set('-ifa-d1','2024-06-03');set('-ifa-d2','2024-06-06');compare('historic agreement','both');toggle('-ifa-px1');compare('historic paxing','both');
  set('-ifa-d1','2026-10-05');set('-ifa-d2','2026-10-08');set('-lma-iata1','NRT');set('-lma-a1','2026-10-05');set('-lma-at1','21:55');set('-lma-d1','2026-10-08');set('-lma-dt1','13:29');compare('meal before boundary','lma');set('-lma-dt1','13:30');compare('combined meal boundary','both');
  toggle('-ifa-us2');compare('direct US','both');
  set('-flight-type','Turnaround');set('-ifa-fn1','100');set('-ifa-fn2','101');set('-ifa-d1','2026-10-05');set('-ifa-d2','2026-10-05');set('-ifa-t1','04:00');set('-ifa-t2','04:00');compare('turnaround','both');
  set('-flight-type','Layover');set('-sector-count','4');for(let i=1;i<=4;i++){set('-ifa-fn'+i,String(10+i));set('-ifa-d'+i,'2026-10-0'+(i+4));set('-ifa-t'+i,'04:00');}
  const add=a.d.getElementById(aid+'-btn-add-lma');while(a.d.getElementById(aid+'-lma-sectors').querySelectorAll('.ui-input.uppercase').length<2)add.click();
  set('-lma-iata1','NRT');set('-lma-a1','2026-10-05');set('-lma-at1','21:55');set('-lma-d1','2026-10-06');set('-lma-dt1','13:30');set('-lma-iata2','LHR');set('-lma-a2','2026-10-07');set('-lma-at2','09:00');set('-lma-d2','2026-10-08');set('-lma-dt2','13:30');
  compare('four sectors and two stations','both');
  set('-lma-iata1','ZZZ');compare('unknown airport','lma');
  a.w.localStorage.setItem('crewAssist.profile',JSON.stringify({name:'Fixture',gender:'M',rank:'ZZ'}));a.w.initData();compare('missing rank','both');
  console.log(count+' test-only calculator snapshot round trips and full-result comparisons passed');
 }finally{a.w.close();b.w.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
