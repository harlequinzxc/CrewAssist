const {R,boot,APP}=require('./_harness');
const fs=require('fs'),path=require('path');
(async()=>{const {w}=await boot(APP); const f=(fn,dep,arr,date,std,sta,extra={})=>({fn,dep,arr,ymd:date,stdYmd:date,staYmd:date,std,sta,...extra});
let xs=[f('1','SIN','KUL','2026-12-20','15:05','16:20'),f('2','KUL','SIN','2026-12-20','17:05','18:35'),f('3','SIN','DPS','2026-12-20','21:30','00:25',{staYmd:'2026-12-21'}),f('4','DPS','SIN','2026-12-22','07:20','10:10')];
let r=w.archWorkHours('2026-12',{'2026-12':xs}); R.eq(r.minutes,300+265+260,'KUL turnaround plus separate DPS outbound and return');
xs=[f('1','SIN','KUL','2026-12-20','06:00','07:00'),f('2','KUL','SIN','2026-12-20','08:00','09:00'),f('3','SIN','KUL','2026-12-20','11:00','12:00'),f('4','KUL','SIN','2026-12-20','13:00','14:00')];
r=w.archWorkHours('2026-12',{'2026-12':xs});R.eq(r.minutes,570,'four-sector turnaround runs continuously');
xs=[f('1','SIN','KUL','2026-12-20','10:00','11:00'),f('2','KUL','SIN','2026-12-20','14:00','15:00',{rpt:'13:00'})];
R.eq(w.archWorkHours('2026-12',{'2026-12':xs}).minutes,300,'an explicit return report starts a separate duty even after a shorter break');
R.eq(w.archPreviousJobMinutes('2024-02'),20*510,'February 2024 has 20 working weekdays, including no extra Tuesday off');
R.eq(w.archWorkFmt(w.archPreviousJobMinutes('2024-02')),'170h','20 office days at 8½ hours display 170h');
R.eq(w.archPreviousJobMinutes('2025-05'),19*510,'May 2025 includes polling day Monday in lieu');
R.eq(w.archPreviousJobMinutes('2028-01'),null,'unknown holiday years do not invent values');
for (let m=1; m<=12; m++) { const mm=String(m).padStart(2,'0'); R.ok(Number.isFinite(w.archPreviousJobMinutes('2027-'+mm)),'published 2027 holiday data supports month '+mm); for (const y of ['2028','2029']) R.eq(w.archPreviousJobMinutes(y+'-'+mm),null,y+'-'+mm+' is unavailable rather than guessed'); }
R.eq(w.archWorkHours('2026-12',{'2026-12':[f('9','SIN','KUL','2026-12-01','10:00','11:00',{pos:true})]}).minutes,0,'positioning excluded');
// A four-sector duty can cross midnight at home without becoming two duties.
xs=[f('1','SIN','KUL','2026-12-31','19:00','20:00'),f('2','KUL','SIN','2026-12-31','21:00','22:00'),f('3','SIN','KUL','2027-01-01','00:30','01:30'),f('4','KUL','SIN','2027-01-01','02:30','03:30')];
R.eq(w.archWorkHours('2026-12',{'2026-12':xs.slice(0,2),'2027-01':xs.slice(2)}).minutes,360,'connected four-sector duty includes SIN ground time through month end');
R.eq(w.archWorkHours('2027-01',{'2026-12':xs.slice(0,2),'2027-01':xs.slice(2)}).minutes,240,'connected four-sector duty continues after month boundary');
// A long flight across the Singapore month boundary is split at midnight SGT.
xs=[f('5','SIN','KUL','2026-12-31','23:30','00:30',{staYmd:'2027-01-01'})];
R.eq(w.archWorkHours('2026-12',{'2026-12':xs}).minutes,90,'December receives only work before midnight Singapore time');
R.eq(w.archWorkHours('2027-01',{'2026-12':xs}).minutes,60,'January receives only work after midnight Singapore time');
xs=[f('6','SIN','KUL','2026-12-20','10:00','11:00'),f('7','KUL','SIN','2026-12-20','11:30','12:30')];
R.eq(w.archWorkHours('2026-12',{'2026-12':xs}).minutes,240,'turnaround ground time is included without double counting');
xs=[f('8','SIN','KUL','2026-12-20','25:00','11:00')];
R.ok(w.archWorkHours('2026-12',{'2026-12':xs}).incomplete,'invalid clock marks the estimate incomplete');
xs=[f('9','SIN','ZZZ','2026-12-20','10:00','11:00')];
R.ok(w.archWorkHours('2026-12',{'2026-12':xs}).incomplete,'unknown time zone is not silently guessed');
R.eq(w.archWorkHours('2026-12',{}).minutes,null,'missing roster is not presented as zero');
R.eq(w.archPreviousJobMinutes('2027-02'),19*510,'2027 Chinese New Year Monday is not deducted twice');
let historical={}; for(let i=0;i<720;i++){let y=2000+Math.floor(i/12),mo=i%12+1,mk=y+'-'+String(mo).padStart(2,'0'),date=mk+'-10';historical[mk]=[f(String(i),'SIN','KUL',date,'10:00','11:00')];}
historical['2026-12']=[f('100','SIN','KUL','2026-12-20','10:00','11:00')];
let conversions=0,dep0=w.nfDepMs; w.nfDepMs=function(...args){conversions++;return dep0.apply(this,args)};
w.archWorkHours('2026-12',historical); R.ok(conversions<10,'older roster records skip time zone conversions');w.nfDepMs=dep0;
// Parse the owner's actual KUL turn followed by DPS layover; no hardcoded route.
const pdfjs=await import('pdfjs-dist/legacy/build/pdf.mjs');
const pdf=await pdfjs.getDocument({data:new Uint8Array(fs.readFileSync(path.join(__dirname,'../docs/_reference_rosters/Dec 2026.pdf'))),disableFontFace:true}).promise;
const items=[]; for(let i=1;i<=pdf.numPages;i++){const p=await pdf.getPage(i); for(const it of (await p.getTextContent()).items) if(it.str.trim())items.push({str:it.str.trim(),x:it.transform[4],y:it.transform[5],page:i});}
const parsed=w.rosterParse(items);w.upcomingRemember(parsed);
const real=Object.values(w.loadAllFlights()).flat().filter(f=>['116','115','948','949'].includes(f.fn));
R.eq(real.length,4,'actual KUL/DPS roster contains all four sectors');
R.eq(w.archWorkHours('2026-12',{'2026-12':real}).minutes,825,'actual KUL turn and DPS layover are separate work periods');
const {w:u,d}=await boot(APP,{now:'2026-12-16T02:00:00+08:00'});
u.localStorage.setItem('crewAssist.allFlights',JSON.stringify({'2026-12':real}));
let reads=0,load=u.loadAllFlights;u.loadAllFlights=function(...a){reads++;return load.apply(this,a)};
u.showArchiveOverlay(); d.getElementById('ca-arch-ins-toggle').click();
R.ok(!d.getElementById('ca-arch-ins-toggle').classList.contains('hidden'),'insights are available with roster but no saved earnings');
let cards=[...d.querySelectorAll('#ca-arch-insights .ca-arch-inscard')];
R.eq(cards.length,14,'month view contains 14 insight cards');
R.ok(cards[0].textContent.includes('13h 45m') && !cards[0].textContent.includes('flying'),'real work-hours card shows hours without the flying label');
R.ok(!!cards[0].querySelector('[data-lucide=plane]') && !!cards[0].querySelector('[data-lucide=briefcase]'),'work hours use plane and briefcase icons');
R.ok(!/Scheduled estimate|less|How this is calculated/.test(cards[0].textContent),'work card omits explanatory lines');
R.ok(cards[1].textContent.includes('Earnings per hour') && cards[1].textContent.includes('—'),'hourly earnings never invent saved income');
R.ok(reads<=4,'opening insights uses bounded roster reads');
const info=d.querySelector('.ca-arch-worktoggle'); info.click();
R.ok(!d.getElementById('ca-arch-sub').classList.contains('hidden') && d.getElementById('ca-arch-sub-title').textContent==='Work hours','info button opens the work-hours sub-sheet');
R.ok(d.getElementById('ca-arch-sub-body').textContent.includes('8½ working hours per weekday') && d.getElementById('ca-arch-sub-body').textContent.includes('one-hour lunch break'),'sub-sheet explains the lunch deduction');
u.closeArchSub();
R.eq(d.getElementById('ca-arch-ins-mtoggle-label').textContent,'Show all 14','month disclosure announces all 14 cards');
// Saved earnings supply the numerator; both modes retain the same hours.
const {w:v,d:dv}=await boot(APP,{now:'2026-12-16T02:00:00+08:00',seed:x=>{
 x.localStorage.setItem('crewAssist.profile',JSON.stringify({name:'T',rank:'FS',gender:'M',basicSalary:2600}));
 x.localStorage.setItem('crewAssist.allFlights',JSON.stringify({'2026-12':real}));
 x.localStorage.setItem('crewAssist.archive',JSON.stringify([{id:'x',savedAt:'2026-12-01T00:00:00Z',monthKey:'2026-12',sectorDate:'2026-12-20',amount:275,stationDisplay:'KUL',flightType:'Turnaround'}]));
}});
v.showArchiveOverlay();dv.getElementById('ca-arch-ins-toggle').click();
let cc=[...dv.querySelectorAll('#ca-arch-insights .ca-arch-inscard')];
R.ok(cc[1].textContent.includes('$20.00 / hr'),'COP hourly estimate uses selected month saved earnings and roster hours');
const comparison=cc[0].textContent;dv.querySelector('.ca-arch-seg[data-mode="salary"]').click();
cc=[...dv.querySelectorAll('#ca-arch-insights .ca-arch-inscard')];
R.eq(cc[0].textContent,comparison,'COP and Salary show identical work-hours comparison');
R.ok(cc[1].textContent.includes('/ hr')&&!cc[1].textContent.includes('$20.00 / hr'),'Salary hourly estimate uses net salary instead of COP');
const saved=JSON.parse(v.localStorage.getItem('crewAssist.archive'));
const chartUnit=v.archChartUnits(saved).items.find(x=>x.mk==='2026-12');
const salary=v.archSalaryMonth('2026-12',saved);
R.eq(chartUnit.total,salary.gross,'salary graph and its average use gross salary');
R.ok(chartUnit.total!==salary.net,'salary graph does not use net salary');
let capturePadding='unset'; const scroll=dv.getElementById('ca-arch-scroll');scroll.style.paddingBottom='500px';
v.caCapWaitSettled=async()=>true;v.caCapFontArm=async()=>{};v.buildArchShotCanvas=el=>{capturePadding=el.style.paddingBottom;return null};
await v.archCaptureYear('2026');
R.eq(capturePadding,'','year capture excludes the chart focus runway');
R.eq(scroll.style.paddingBottom,'500px','year capture restores chart focus runway afterwards');
const {w:z,d:dz}=await boot(APP,{now:'2028-01-15T12:00:00+08:00',seed:x=>{
 const date='2028-01-10';
 x.localStorage.setItem('crewAssist.allFlights',JSON.stringify({'2028-01':[f('10','SIN','KUL',date,'10:00','11:00')]}));
 x.localStorage.setItem('crewAssist.archive',JSON.stringify([{id:'z',savedAt:date,monthKey:'2028-01',sectorDate:date,amount:100,stationDisplay:'KUL'}]));
}});
z.showArchiveOverlay();dz.getElementById('ca-arch-ins-toggle').click();
const incomplete=dz.querySelectorAll('#ca-arch-insights .ca-arch-inscard')[0].textContent;
R.ok(incomplete.includes('Incomplete') && incomplete.includes('— office job'),'unknown holiday years are explicitly incomplete rather than guessed');
process.exit(R.done()?1:0)})();
