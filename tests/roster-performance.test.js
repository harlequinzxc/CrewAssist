// Multi-year performance: shared snapshots must retain original results.
const {R,boot,APP}=require('./_harness');
(async()=>{
 const {w,d}=await boot(APP,{now:'2026-12-16T02:00:00+08:00'});
 const flights={}, days={};
 for(let i=0;i<360;i++) { const y=2024+Math.floor(i/120),m=Math.floor(i%120/10)+1,day=i%10+1,mk=y+'-'+String(m).padStart(2,'0'),date=mk+'-'+String(day).padStart(2,'0');
  (flights[mk] ||= []).push({fn:String(100+i),dep:'SIN',arr:'KUL',ymd:date,stdYmd:date,staYmd:date,std:'10:00',sta:'11:00',ft:'01:00',pos:false});
  (days[mk] ||= []).push({ymd:date,kind:'fly',dkey:date,fns:[String(100+i)]});
 }
 w.localStorage.setItem('crewAssist.allFlights',JSON.stringify(flights));w.localStorage.setItem('crewAssist.dutyDays',JSON.stringify(days));
 const snapshot=w.rosterCalSortedFlights();
 for(const day of ['2024-01-01','2025-06-03','2026-12-10']) R.eq(JSON.stringify(w.rosterCalDutyFlights(day,snapshot)),JSON.stringify(w.rosterCalDutyFlights(day)),'calendar snapshot matches independent lookup '+day);
 let reads=0;const orig=w.loadAllFlights;w.loadAllFlights=function(...a){reads++;return orig.apply(this,a)};
 w.rosterCalTimelineInit();R.eq(reads,1,'calendar timeline reads and sorts full roster once');
 reads=0;w.renderRcPod(false,false,false);R.eq(reads,1,'passport render shares one roster snapshot');
 const stats1=w.rcPodStats('2025'),stats2=w.rcPodStats('2025',flights);R.eq(JSON.stringify(stats1),JSON.stringify(stats2),'passport stats match independent load');
 R.eq(JSON.stringify(w.rcPodYears()),JSON.stringify(w.rcPodYears(flights)),'passport year filters match independent load');
 const active={fn:'999',dep:'JFK',arr:'SIN',ymd:'2026-12-14',stdYmd:'2026-12-14',staYmd:'2026-12-16',std:'22:05',sta:'06:00',pos:false};
 const delayed={...active,fn:'998',ymd:'2026-11-30',stdYmd:'2026-11-30',staYmd:'2026-12-16'};
 const dateline={fn:'997',dep:'SIN',arr:'LAX',ymd:'2026-12-15',stdYmd:'2026-12-15',staYmd:'2026-12-15',std:'20:00',sta:'18:00',pos:false};
 flights['2026-12'].push(active,delayed,dateline);w.localStorage.setItem('crewAssist.allFlights',JSON.stringify(flights));
 let conversions=0;const dep=w.nfDepMs;w.nfDepMs=function(...a){conversions++;return dep.apply(this,a)};
 const now=w.Date.now(), found=w.upcomingRestoreActive({},now);const legs=Object.values(found).flat();
 R.ok(legs.some(x=>x.fn==='999') && legs.some(x=>x.fn==='998'),'long and cross-month active flights remain recoverable');
 R.ok(legs.some(x=>x.fn==='997'),'date-line crossing active flight remains recoverable');
 R.ok(conversions<20,'old flight history avoids time-zone conversions');
 flights['2026-12'].push({...active,fn:'996',std:'25:00'});w.localStorage.setItem('crewAssist.allFlights',JSON.stringify(flights));
 R.ok(!Object.values(w.upcomingRestoreActive({},now)).flat().some(f=>f.fn==='996'),'invalid clocks do not become recovery candidates');
 process.exit(R.done()?1:0);
})();
