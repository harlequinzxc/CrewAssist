// Salary graph basis: bars and average follow the same gross/net calculation.
const {R,boot,APP}=require('./_harness');
(async()=>{
 const entries=[
  {id:'a',monthKey:'2025-03',sectorDate:'2025-03-10',savedAt:'2025-03-10',flightType:'Layover',stationDisplay:'KUL',amount:300,detail:{ifaTotal:200,lmaTotal:100}},
  {id:'b',monthKey:'2026-09',sectorDate:'2026-09-10',savedAt:'2026-09-10',flightType:'Layover',stationDisplay:'NRT',amount:500,detail:{ifaTotal:400,lmaTotal:100}},
  {id:'c',monthKey:'2026-10',sectorDate:'2026-10-25',savedAt:'2026-10-01',flightType:'Layover',stationDisplay:'LHR',amount:700,detail:{ifaTotal:500,lmaTotal:200}},
  {id:'d',monthKey:'2026-11',sectorDate:'2026-11-10',savedAt:'2026-10-01',flightType:'Turnaround',stationDisplay:'KUL',amount:200,detail:{ifaTotal:200,lmaTotal:0}}
 ];
 const {w,d}=await boot(APP,{now:'2026-10-20T12:00:00+08:00',seed:x=>{
  x.localStorage.setItem('crewAssist.profile',JSON.stringify({name:'Test',gender:'Male',rank:'FS',basicSalary:4000}));
  x.localStorage.setItem('crewAssist.archive',JSON.stringify(entries));
 }});
 const by=mk=>entries.filter(e=>e.monthKey===mk), tools=d.getElementById('ca-arch-charttools');
 const gross=tools.querySelector('[data-chart-basis="gross"]'), net=tools.querySelector('[data-chart-basis="net"]');
 w.showArchiveOverlay();
 R.eq(tools.getAttribute('aria-hidden'),'true','chart basis unavailable in COP view');
 R.ok(gross.disabled&&net.disabled,'hidden controls are not focusable');
 d.querySelector('[data-mode="salary"]').click();
 R.eq(tools.getAttribute('aria-hidden'),'false','salary view reveals chart basis');
 R.eq(gross.getAttribute('aria-pressed'),'true','gross selected initially');
 let units=w.archChartUnits(w.loadArchive()).items;
 R.eq(units.find(x=>x.mk==='2026-09').total,w.archSalaryMonth('2026-09',by('2026-09')).gross,'gross month uses existing gross formula');
 const previous=d.getElementById('ca-arch-total').textContent;
 net.click();
 R.eq(net.getAttribute('aria-pressed'),'true','net selection is accessible');
 R.ok(d.getElementById('ca-arch-chartnote').textContent.includes('Estimated net after CPF'),'net calculation is labelled estimated');
 units=w.archChartUnits(w.loadArchive()).items;
 const sep=units.find(x=>x.mk==='2026-09'), nov=units.find(x=>x.mk==='2026-11');
 R.eq(sep.total,w.archSalaryMonth('2026-09',by('2026-09')).net,'net month uses the existing CPF formula');
 R.eq(d.getElementById('ca-arch-total').textContent,previous,'graph selection does not change the salary headline');
 const complete=units.filter(x=>x.mk<'2026-10'&&x.total>0.004).map(x=>x.total);
 const expected=complete.reduce((a,b)=>a+b,0)/complete.length;
 R.eq(d.getElementById('ca-arch-avglab').textContent,'Avg '+w.archKFmt(expected),'average line uses net completed months');
 const future=d.querySelector('#ca-arch-chart [data-mk="2026-11"]');
 R.ok(future.getAttribute('aria-label').includes(w.formatMoney(nov.total)),'future known salary projection is net, not gross');
 R.ok(!future.getAttribute('aria-label').includes(w.formatMoney(nov.sal.gross)),'future projection does not leak gross into net');
 d.querySelector('[data-scope="all"]').click();
 units=w.archChartUnits(w.loadArchive()).items;
 const y=units.find(x=>x.yr==='2026');
 const sum=['2026-09','2026-10','2026-11'].reduce((n,mk)=>n+w.archSalaryMonth(mk,by(mk)).net,0);
 R.eq(Math.round(y.total*100),Math.round(sum*100),'annual net sums month-by-month net');
 R.ok(d.getElementById('ca-arch-chartnote').textContent.includes('annual projection not shown'),'unavailable annual net projection is explained');
 R.ok(!d.querySelector('#ca-arch-chart [data-yr="2026"] .ca-arch-barproj'),'annual net graph does not invent a CPF projection');
 R.ok(d.getElementById('ca-arch-leg-base').textContent.includes('after CPF')&&d.getElementById('ca-arch-leg-flying').textContent.includes('after CPF'),'net stack legend identifies after-CPF components');
 gross.click();
 R.eq(w.archChartUnits(w.loadArchive()).items.find(x=>x.yr==='2026').total,w.archSalaryAgg(['2026-09','2026-10','2026-11'],entries).gross,'gross annual chart remains unchanged');
 R.ok(d.getElementById('ca-arch-chartnote').textContent.includes('Gross before CPF'),'gross basis labelled');
 d.querySelector('[data-mode="cop"]').click();
 R.eq(tools.getAttribute('aria-hidden'),'true','controls hide when returning to COP');
 R.eq(JSON.stringify(JSON.parse(w.localStorage.getItem('crewAssist.archive'))),JSON.stringify(entries),'graph toggle does not alter saved entries');
 w.closeArchOverlay();w.showArchiveOverlay();d.querySelector('[data-mode="salary"]').click();
 R.eq(gross.getAttribute('aria-pressed'),'true','reopening Earnings resets chart to gross');
 process.exit(R.done()?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
