// A pure, test-only rank prototype must match the existing app rule exactly.
// No production code is switched to this implementation.
const assert=require('assert'),{boot,APP}=require('./_harness');
const {ifaRankForProfile}=require('./helpers/ifa-rank-prototype');
(async()=>{
 const {w}=await boot(APP);let comparisons=0;
 try{
  const soloDates=['','2020-01-01','2024-02-29','2025-02-28','2024-12-31','2023-02-30','bad','2026-13-01',null];
  const flightDates=['','bad',null,'2021-12-31','2022-01-01','2023-01-01','2024-02-29','2025-02-28','2026-02-27','2026-02-28','2026-03-01','2026-12-30','2026-12-31','2027-01-01','2027-02-27','2027-02-28','2027-03-01','2027-12-30','2027-12-31','2028-01-01','2023-02-30','2026-13-01'];
  const ranks=['FS','FSS','LS','LSS','CS','CSS','IFM','ZZ','',null];
  for(const rank of ranks)for(const solo of soloDates){
   const profile={name:'Fixture',gender:'M',rank,firstSoloYMD:solo};w.localStorage.setItem('crewAssist.profile',JSON.stringify(profile));w.initData();
   for(const ymd of flightDates){const expected=ifaRankForProfile(profile,ymd);assert.strictEqual(expected,w.ifaRankKeyForDate(ymd),`wrapper parity mismatch: rank=${rank}, solo=${solo}, date=${ymd}`);assert.strictEqual(expected,w.ifaRankForProfile(profile,ymd),`extracted helper mismatch: rank=${rank}, solo=${solo}, date=${ymd}`);comparisons++;}
  }
  w.localStorage.setItem('crewAssist.profile','null');w.initData();for(const ymd of flightDates){assert.strictEqual(ifaRankForProfile(null,ymd),w.ifaRankKeyForDate(ymd));comparisons++;}
  assert.strictEqual(ifaRankForProfile({rank:'FS',firstSoloYMD:'2020-01-01'},'2021-12-31'),'Jr. FS');
  assert.strictEqual(ifaRankForProfile({rank:'FS',firstSoloYMD:'2020-01-01'},'2022-01-01'),'FS');
  assert.strictEqual(ifaRankForProfile({rank:'FSS',firstSoloYMD:'2024-02-29'},'2026-02-28'),'Jr. FSS');
  assert.strictEqual(ifaRankForProfile({rank:'FSS',firstSoloYMD:'2024-02-29'},'2026-03-01'),'FSS');
  const profile={rank:'FS',firstSoloYMD:'2020-01-01'},before=JSON.stringify(profile);ifaRankForProfile(profile,'2021-12-31');assert.equal(JSON.stringify(profile),before);
  console.log(comparisons+' rank/date prototype parity cases plus independent boundaries passed');
 }finally{w.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
