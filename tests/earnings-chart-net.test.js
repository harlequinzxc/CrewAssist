// Salary graph basis: bars and average follow the same gross/net calculation.
const {R,boot,APP}=require('./_harness');
(async()=>{
 const entries=[
  {id:'a',monthKey:'2025-03',sectorDate:'2025-03-10',savedAt:'2025-03-10',flightType:'Layover',stationDisplay:'KUL',amount:300,detail:{ifaTotal:200,lmaTotal:100}},
  {id:'b',monthKey:'2026-09',sectorDate:'2026-09-10',savedAt:'2026-09-10',flightType:'Layover',stationDisplay:'NRT',amount:500,detail:{ifaTotal:400,lmaTotal:100,expense:100}},
  {id:'c',monthKey:'2026-10',sectorDate:'2026-10-25',savedAt:'2026-10-01',flightType:'Layover',stationDisplay:'LHR',amount:700,detail:{ifaTotal:500,lmaTotal:200}},
  {id:'d',monthKey:'2026-11',sectorDate:'2026-11-10',savedAt:'2026-10-01',flightType:'Turnaround',stationDisplay:'KUL',amount:200,detail:{ifaTotal:200,lmaTotal:0,expense:50}}
 ];
 const {w,d}=await boot(APP,{now:'2026-10-20T12:00:00+08:00',seed:x=>{
  x.localStorage.setItem('crewAssist.profile',JSON.stringify({name:'Test',gender:'Male',rank:'FS',basicSalary:4000}));
  x.localStorage.setItem('crewAssist.archive',JSON.stringify(entries));
 }});
 const by=mk=>entries.filter(e=>e.monthKey===mk), tools=d.getElementById('ca-arch-charttools');
 const basis=d.getElementById('ca-arch-chartbasis');
 w.showArchiveOverlay();
 R.eq(tools.getAttribute('aria-hidden'),'true','chart basis unavailable in COP view');
 R.ok(basis.disabled,'hidden controls are not focusable');
 R.ok(!!basis.querySelector('.ca-chart-track') && !!basis.querySelector('.ca-chart-thumb'),'capture painter can paint the switch track and selected thumb');
 d.querySelector('[data-mode="salary"]').click();
 R.eq(tools.getAttribute('aria-hidden'),'false','salary view reveals chart basis');
 R.eq(basis.getAttribute('aria-checked'),'false','gross selected initially');
 R.ok(!d.querySelector('.ca-arch-exp-marker'),'gross graph has no expense markers');
 let units=w.archChartUnits(w.loadArchive()).items;
 R.eq(units.find(x=>x.mk==='2026-09').total,w.archSalaryMonth('2026-09',by('2026-09')).gross,'gross month uses existing gross formula');
 const previous=d.getElementById('ca-arch-total').textContent;
 basis.click();
 R.eq(basis.getAttribute('aria-checked'),'true','net selection is accessible');
 R.ok(basis.getAttribute('aria-label').includes('estimated net after CPF'),'net calculation is labelled estimated');
 units=w.archChartUnits(w.loadArchive()).items;
 const sep=units.find(x=>x.mk==='2026-09'), nov=units.find(x=>x.mk==='2026-11');
 R.eq(sep.total,w.archSalaryMonth('2026-09',by('2026-09')).net,'net month uses the existing CPF formula');
 R.eq(d.getElementById('ca-arch-total').textContent,previous,'graph selection does not change the salary headline');
 const complete=units.filter(x=>x.mk<'2026-10'&&x.total>0.004).map(x=>x.total);
 const expected=complete.reduce((a,b)=>a+b,0)/complete.length;
 R.eq(d.getElementById('ca-arch-avglab').textContent,'Avg '+w.archKFmt(expected),'average line uses net completed months');
 const sepCol=d.querySelector('#ca-arch-chart [data-mk="2026-09"]');
 const marker=sepCol.querySelector('.ca-arch-exp-marker');
 R.ok(!!marker,'recorded monthly expense creates a marker in net view');
 R.ok(!d.getElementById('ca-arch-leg-exp').classList.contains('hidden'),'marker is explained in the legend');
 R.ok(Math.abs(parseFloat(marker.style.bottom)-100*(sep.total-100)/sep.total)<0.01,'marker position represents net after expenses');
 R.ok(sepCol.getAttribute('aria-label').includes('Expenses '+w.formatMoney(100)) && sepCol.getAttribute('aria-label').includes('Net after expenses '+w.formatMoney(sep.total-100)),'accessible bar names both expense and remaining net');
 R.ok(!d.querySelector('#ca-arch-chart [data-mk="2026-10"] .ca-arch-exp-marker'),'zero expenses do not create a marker');
 const updated=JSON.parse(w.localStorage.getItem('crewAssist.archive'));
 updated.find(e=>e.id==='b').detail.expense=sep.total+200;
 w.localStorage.setItem('crewAssist.archive',JSON.stringify(updated)); w.renderArch();
 const negative=d.querySelector('#ca-arch-chart [data-mk="2026-09"]');
 R.eq(negative.querySelector('.ca-arch-exp-marker').style.bottom,'0%','negative after-expenses amount clamps to the baseline');
 R.ok(negative.getAttribute('aria-label').includes('below zero') && negative.getAttribute('aria-label').includes(w.formatMoney(-200)),'negative remainder is announced without misrepresenting it as zero');
 w.localStorage.setItem('crewAssist.archive',JSON.stringify(entries)); w.renderArch();
 const future=d.querySelector('#ca-arch-chart [data-mk="2026-11"]');
 R.ok(!future.querySelector('.ca-arch-exp-marker'),'future projection does not show an expense marker');
 R.ok(future.getAttribute('aria-label').includes(w.formatMoney(nov.total)),'future known salary projection is net, not gross');
 R.ok(!future.getAttribute('aria-label').includes(w.formatMoney(nov.sal.gross)),'future projection does not leak gross into net');
 d.querySelector('[data-scope="all"]').click();
 units=w.archChartUnits(w.loadArchive()).items;
 const y=units.find(x=>x.yr==='2026');
 const sum=['2026-09','2026-10','2026-11'].reduce((n,mk)=>n+w.archSalaryMonth(mk,by(mk)).net,0);
 R.eq(Math.round(y.total*100),Math.round(sum*100),'annual net sums month-by-month net');
 R.ok(d.getElementById('ca-arch-chartnote').textContent.toLowerCase().includes('annual net projection not shown'),'unavailable annual net projection is explained');
 R.ok(!d.querySelector('#ca-arch-chart [data-yr="2026"] .ca-arch-barproj'),'annual net graph does not invent a CPF projection');
 R.ok(!d.querySelector('.ca-arch-exp-marker') && d.getElementById('ca-arch-leg-exp').classList.contains('hidden'),'annual graph has no monthly expense marker');
 R.ok(d.getElementById('ca-arch-leg-base').parentElement.getAttribute('aria-label')==='Salary plus fixed'&&d.getElementById('ca-arch-leg-flying').parentElement.getAttribute('aria-label')==='Flying allowances','net stack legend identifies after-CPF components');
 basis.click();
 R.eq(w.archChartUnits(w.loadArchive()).items.find(x=>x.yr==='2026').total,w.archSalaryAgg(['2026-09','2026-10','2026-11'],entries).gross,'gross annual chart remains unchanged');
 R.ok(basis.getAttribute('aria-label').includes('gross before CPF'),'gross basis labelled');
 d.querySelector('[data-mode="cop"]').click();
 R.eq(tools.getAttribute('aria-hidden'),'true','controls hide when returning to COP');
 R.eq(JSON.stringify(JSON.parse(w.localStorage.getItem('crewAssist.archive'))),JSON.stringify(entries),'graph toggle does not alter saved entries');
 w.closeArchOverlay();w.showArchiveOverlay();d.querySelector('[data-mode="salary"]').click();
 R.eq(basis.getAttribute('aria-checked'),'false','reopening Earnings resets chart to gross');
 // The roster ends in February; a March continuation is not a March PDF.
 // A separately saved April trip must remain visible without an April roster.
 const saved=[
  {id:'feb',monthKey:'2027-02',sectorDate:'2027-02-10',savedAt:'2027-02-10',amount:200,detail:{ifaTotal:150,lmaTotal:50}},
  {id:'apr',monthKey:'2027-04',sectorDate:'2027-04-10',savedAt:'2027-02-10',amount:300,detail:{ifaTotal:200,lmaTotal:100}}
 ];
 const fresh=await boot(APP,{now:'2027-02-15T12:00:00+08:00',seed:x=>{
  x.localStorage.setItem('crewAssist.profile',JSON.stringify({name:'Test',rank:'FS',basicSalary:4000}));
  x.localStorage.setItem('crewAssist.archive',JSON.stringify(saved));
  x.localStorage.setItem('crewAssist.dutyDays',JSON.stringify({
   '2027-02':[{ymd:'2027-02-28',kind:'fly',dkey:'2027-02-28'}],
   '2027-03':[{ymd:'2027-03-01',kind:'fly',dkey:'2027-02-28'},{ymd:'2027-03-02',kind:'lo',dkey:'2027-02-28'}]
  }));
  x.localStorage.setItem('crewAssist.allFlights',JSON.stringify({'2027-02':[{fn:'1',ymd:'2027-02-28'}],'2027-03':[{fn:'2',ymd:'2027-03-01'}]}));
 }});
 const z=fresh.w, q=fresh.d; z.showArchiveOverlay(); q.querySelector('[data-scope="year"]').click();
 R.eq(z.archChartLastRosterMonth(z.loadArchive()),'2027-02','cross-month duty continuation does not claim another roster');
 const col=mk=>q.querySelector('#ca-arch-chart [data-mk="'+mk+'"]');
 R.eq(col('2027-03').querySelector('.ca-arch-bar').style.height,'0px','COP month beyond roster without earnings is flat');
 R.ok(col('2027-03').getAttribute('aria-label').includes('No data yet'),'flat month is labelled no data, not zero earnings');
 R.ok(!!col('2027-04').querySelector('.ca-arch-barproj'),'saved future earnings remain visible without a later roster');
 q.querySelector('[data-mode="salary"]').click();
 R.eq(col('2027-03').querySelector('.ca-arch-bar').style.height,'0px','gross salary does not assume pay beyond the roster');
 R.ok(col('2027-03').getAttribute('aria-label').includes('No data yet'),'gross no-data month remains honest');
 R.ok(z.archChartUnits(z.loadArchive()).items.find(x=>x.mk==='2027-01').total>0,'months within coverage keep existing salary behaviour');
 q.getElementById('ca-arch-chartbasis').click();
 R.eq(col('2027-03').querySelector('.ca-arch-bar').style.height,'0px','net salary no-data month stays flat');
 R.ok(!!col('2027-04').querySelector('.ca-arch-barproj'),'net saved future earnings remain visible');
 R.eq(q.getElementById('ca-arch-legend').getAttribute('aria-hidden'),'false','salary legend visible in Year scope');
 q.querySelector('[data-mode="cop"]').click();
 R.eq(q.getElementById('ca-arch-legend').getAttribute('aria-hidden'),'true','legend hides for COP');
 R.eq(JSON.stringify(JSON.parse(z.localStorage.getItem('crewAssist.archive'))),JSON.stringify(saved),'no-data display does not change saved earnings');
 z.localStorage.setItem('crewAssist.dutyDays',JSON.stringify({'2027-05':[{ymd:'2027-05-02',kind:'leave',dkey:''}]}));
 z.localStorage.removeItem('crewAssist.allFlights');
 R.eq(z.archChartLastRosterMonth(saved),'2027-05','a roster month with non-flying duty is retained');
 z.localStorage.removeItem('crewAssist.dutyDays');
 R.eq(z.archChartLastRosterMonth(saved),'2027-04','legacy earnings determine the horizon when roster data is absent');
 z.localStorage.setItem('crewAssist.allFlights',JSON.stringify({'2027-06':[{ymd:'2027-06-12',fn:'100'}]}));
 R.eq(z.archChartLastRosterMonth(saved),'2027-06','legacy flight-only roster remains usable');
 process.exit(R.done()?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
