// Owner-approved insight curation: four lead cards, remaining cards grouped.
const { R, boot, APP } = require('./_harness');
(async () => {
 const {w,d}=await boot(APP,{now:'2026-12-16T02:00:00+08:00',seed:x=>{
  x.localStorage.setItem('crewAssist.profile',JSON.stringify({name:'Test',gender:'Male',rank:'FS',basicSalary:4000}));
  x.localStorage.setItem('crewAssist.archive',JSON.stringify([
   {id:'a',monthKey:'2026-12',sectorDate:'2026-12-20',amount:300,detail:{ifaTotal:200,lmaTotal:100}},
   {id:'b',monthKey:'2026-11',sectorDate:'2026-11-20',amount:200,detail:{ifaTotal:150,lmaTotal:50}}
  ]));
  x.localStorage.setItem('crewAssist.allFlights',JSON.stringify({'2026-12':[
   {fn:'1',dep:'SIN',arr:'KUL',ymd:'2026-12-20',stdYmd:'2026-12-20',staYmd:'2026-12-20',std:'10:00',sta:'11:00'},
   {fn:'2',dep:'KUL',arr:'SIN',ymd:'2026-12-20',stdYmd:'2026-12-20',staYmd:'2026-12-20',std:'12:00',sta:'13:00'}
  ]}));
 }});
 w.showArchiveOverlay(); d.getElementById('ca-arch-ins-toggle').click();
 const labels=()=>[...d.querySelectorAll('#ca-arch-insights .ca-arch-inscard .ca-arch-inslabel')].map(x=>x.textContent.startsWith('Work hours')?'Work hours':x.textContent);
 const verify=(expected,where)=>{
  R.eq(labels().join('|'),expected.join('|'),where+' full card order');
  const box=d.getElementById('ca-arch-insights'), more=box.querySelector('.ca-arch-insmore');
  R.eq([...box.children].filter(x=>x.classList.contains('ca-arch-inscard')).length,4,where+' has four leading cards');
  R.eq(more.querySelectorAll('.ca-arch-inscard').length,expected.length-4,where+' keeps all remaining cards in disclosure');
 };
 const cm=['Work hours','Earnings per hour','Monthly average','Highest single flight','Per saved trip date','Top earning month','Lowest earning month','Busiest month','Busiest weekday','Nights away YTD','Saved trips this year','Current streak','Consecutive saved trip dates','Longest gap between saved trips'];
 const ca=['Top earning month','Monthly average','Per saved trip date','Highest single flight','Lowest earning month','Busiest month','Busiest weekday','Nights away YTD','Saved trips this year','Current streak','Consecutive saved trip dates','Longest gap between saved trips'];
 const sm=['Work hours','Earnings per hour','Average monthly net','Flying share','Net per saved trip date','CPF this year','Net vs LY','Midnight reports','Best month (net)','Lowest month (net)','Busiest month','Busiest weekday','Nights away YTD','Saved trips this year'];
 const sa=['Best month (net)','Average monthly net','Flying share','Net per saved trip date','CPF this year','Net vs LY','Midnight reports','Lowest month (net)','Busiest month','Busiest weekday','Nights away YTD','Saved trips this year'];
 verify(cm,'COP Month');
 R.ok(d.querySelector('.ca-arch-insmore').classList.contains('ca-arch-insmore-hide'),'remaining cards initially folded');
 R.eq(d.getElementById('ca-arch-ins-mtoggle-label').textContent,'Show all 14','month disclosure count unchanged');
 d.getElementById('ca-arch-ins-mtoggle').click();
 R.ok(!d.querySelector('.ca-arch-insmore').classList.contains('ca-arch-insmore-hide'),'Show all unfolds the remainder');
 d.getElementById('ca-arch-ins-mtoggle').click();
 R.ok(d.querySelector('.ca-arch-insmore').classList.contains('ca-arch-insmore-hide'),'Show less folds the remainder');
 d.querySelector('[data-scope="year"]').click();verify(ca,'COP Year');
 d.querySelector('[data-scope="all"]').click();verify(ca,'COP All');
 d.querySelector('[data-mode="salary"]').click();verify(sa,'Salary All');
 d.querySelector('[data-scope="year"]').click();verify(sa,'Salary Year');
 d.querySelector('[data-scope="month"]').click();verify(sm,'Salary Month');
 const hourly=d.querySelectorAll('#ca-arch-insights .ca-arch-inscard')[1].textContent;
 R.ok(!hourly.includes('Selected month')&&!hourly.includes('estimate')&&hourly.includes('Roster and saved earnings may differ'),'hourly card removes helper tags but keeps coverage warning');
 d.getElementById('ca-arch-chartbasis').click();
 verify(sm,'Salary Month net chart');
 R.eq(d.querySelectorAll('#ca-arch-insights .ca-arch-inscard')[1].textContent,hourly,'graph basis does not change hourly net estimate');
 R.ok(!!d.querySelector('#ca-arch-insights .ca-arch-worktoggle'),'work-hours info button remains available');
 process.exit(R.done()?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
