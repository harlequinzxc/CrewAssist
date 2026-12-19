// Render-scoped reuse must preserve values and never go stale after edits.
const { R, boot, APP } = require('./_harness');
(async () => {
 const { w, d } = await boot(APP, { now:'2026-12-16T12:00:00+08:00', seed:x => x.localStorage.setItem('crewAssist.profile', JSON.stringify({name:'Test', rank:'FS', basicSalary:4500})) });
 const entries=[], roster={};
 for(let i=0;i<360;i++) { const y=2024+Math.floor(i/120), m=Math.floor(i%120/10)+1, day=i%10+1, mk=y+'-'+String(m).padStart(2,'0'), date=mk+'-'+String(day).padStart(2,'0');
  entries.push({id:'e'+i,monthKey:mk,sectorDate:date,stationDisplay:'KTM',flightType:'Layover',amount:300,detail:{ifaTotal:200,lmaTotal:100,sectors:[{fn:'442',dep:'SIN',arr:'KTM',depYmd:date}]}});
  (roster[mk] ||= []).push({fn:'SQ 0442',dep:'SIN',arr:'KTM',ymd:date,stdYmd:date,rpt:'0600'});
 }
 const idx=w.archRosterIndex(roster);
 for(const e of [entries[0],entries[77],entries[359]]) R.eq(JSON.stringify(w.archAfterHours(e,roster,idx)),JSON.stringify(w.archAfterHours(e,roster)), 'indexed match agrees with full scan');
 const incoming={detail:{sectors:[{fn:'9',dep:'JFK',arr:'SIN',depYmd:'2026-12-15',sta:'2230'}]}};
 R.eq(JSON.stringify(w.archAfterHours(incoming,roster,idx)),JSON.stringify(w.archAfterHours(incoming,roster)), 'snapshot-only arrival survives index');
 w.localStorage.setItem('crewAssist.archive',JSON.stringify(entries)); w.localStorage.setItem('crewAssist.allFlights',JSON.stringify(roster));
 let reads=0, archives=0, upcoming=0;
 for(const [n,inc] of [['loadAllFlights',()=>reads++],['loadArchive',()=>archives++],['upcomingList',()=>upcoming++]]) {const orig=w[n]; w[n]=function(...a){inc();return orig.apply(this,a)};}
 w.showArchiveOverlay(); reads=archives=upcoming=0;
 d.querySelector('[data-scope="all"]').click();
 R.ok(reads<=2 && archives===1 && upcoming===1,'all-time render loads archive once, roster at most twice and upcoming once');
 R.eq(d.querySelectorAll('.ca-arch-row').length,360,'all-time still displays every entry');
 R.eq(d.querySelectorAll('.ca-arch-row [data-lucide="car-taxi-front"]').length,360,'all taxi badges still match');
 roster[entries[0].monthKey][0].rpt='1000';w.localStorage.setItem('crewAssist.allFlights',JSON.stringify(roster));
 entries[0].amount=900; w.localStorage.setItem('crewAssist.archive',JSON.stringify(entries));
 w.renderArch();
 R.ok(!d.querySelector('.ca-arch-row[data-id="e0"] [data-lucide="car-taxi-front"]'), 'next render reflects roster change');
 R.ok(d.querySelector('.ca-arch-row[data-id="e0"]').textContent.includes('900'), 'next render reflects earnings change');
 process.exit(R.done()?1:0);
})();
