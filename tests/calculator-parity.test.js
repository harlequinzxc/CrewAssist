// Golden outputs from the inline calculator before any future extraction.
// Regenerate only after reviewing an intentional behaviour change separately.
const fs=require('fs'),path=require('path');
const {boot,wait,APP}=require('./_harness');
const fixture=path.join(__dirname,'fixtures','calculator-parity.json');
(async()=>{
 const {w,d}=await boot(APP,{now:'2026-09-20T12:00:00+08:00'});await wait(100);
 const set=(id,v)=>{const e=d.getElementById(id);if(!e)throw Error('Missing '+id);e.value=v;e.dispatchEvent(new w.Event('input',{bubbles:true}));e.dispatchEvent(new w.Event('change',{bubbles:true}))};
 const check=(id)=>{const e=d.getElementById(id);if(!e)throw Error('Missing '+id);e.checked=true;e.dispatchEvent(new w.Event('change',{bubbles:true}))};
 const results={};
 try{
  w.localStorage.setItem('crewAssist.profile',JSON.stringify({name:'Fixture',gender:'M',rank:'FS',firstSoloYMD:'2000-01-01'}));w.initData();
  w.renderCalculatorCard('both');await wait(150);
  const card=d.querySelector('#chat-container [data-calc-card]:last-of-type'),id=card.querySelector('input[id$="-ifa-fn1"]').id.slice(0,-'-ifa-fn1'.length);
  const put=(suffix,v)=>set(id+suffix,v),flag=suffix=>check(id+suffix);
  put('-flight-type','Layover');put('-ifa-fn1','3');put('-ifa-fn2','4');put('-ifa-t1','08:00');put('-ifa-t2','07:30');
  put('-ifa-d1','2026-10-05');put('-ifa-d2','2026-10-08');
  const capture=(name,mode)=>{const before=w.eval('JSON.stringify(snapshotEngineRates())');const value=w.computeCardResults(id,mode);const after=w.eval('JSON.stringify(snapshotEngineRates())');if(before!==after)throw Error(name+': engine rates were not restored');results[name]=JSON.parse(JSON.stringify(value,(key,val)=>key==='id'||key==='savedAt'?undefined:val));};
  capture('current-layover','both');capture('ifa-only','ifa');
  put('-ifa-d1','2024-06-03');put('-ifa-d2','2024-06-06');capture('historical-layover','both');
  flag('-ifa-px1');capture('historical-paxing','both');
  put('-ifa-d1','2026-10-05');put('-ifa-d2','2026-10-08');capture('current-paxing','both');
  put('-lma-iata1','NRT');put('-lma-a1','2026-10-05');put('-lma-at1','21:55');put('-lma-d1','2026-10-08');put('-lma-dt1','13:29');capture('lma-before-lunch-boundary','lma');
  put('-lma-dt1','13:30');capture('lma-at-lunch-boundary','lma');capture('combined-layover','both');
  flag('-ifa-us2');capture('direct-us-layover','both');
  put('-flight-type','Turnaround');put('-ifa-d2','2026-10-05');capture('turnaround','both');
  put('-lma-iata1','ZZZ');capture('unknown-airport','lma');
  // A profile without a known rank rate must not produce a saveable payload.
  w.localStorage.setItem('crewAssist.profile',JSON.stringify({name:'Fixture',gender:'M',rank:'ZZ'}));w.initData();capture('missing-rank-rate','both');
  if(!results['missing-rank-rate'].rateMissing)throw Error('Missing-rank fixture did not exercise the guard');
  const realCore=w.computeCardResultsCore, beforeThrow=w.eval('JSON.stringify(snapshotEngineRates())');let raised=false;
  w.computeCardResultsCore=()=>{throw Error('deliberate failure')};
  try{w.computeCardResults(id,'both')}catch(e){raised=e.message==='deliberate failure'}finally{w.computeCardResultsCore=realCore}
  if(!raised || w.eval('JSON.stringify(snapshotEngineRates())')!==beforeThrow)throw Error('Engine was not restored after calculation exception');
  if(results['historical-layover'].ifaTotal!==209.25 || results['lma-before-lunch-boundary'].lmaTotal!==576 || results['lma-at-lunch-boundary'].lmaTotal!==668)throw Error('Independent reference cases did not match');
  const actual=JSON.stringify(results,null,2)+'\n';
  if(process.argv.includes('--record')){fs.writeFileSync(fixture,actual);console.log('Recorded pre-extraction calculator outputs');}
  else if(!fs.existsSync(fixture)||fs.readFileSync(fixture,'utf8')!==actual){throw Error('Calculator outputs differ from the pre-extraction baseline. Review differences; do not automatically re-record.');}
  else console.log(Object.keys(results).length+' full calculator output comparisons and success/error rate restoration passed');
 }finally{w.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
