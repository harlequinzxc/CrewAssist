// Canvas title balancing and snack defaults preserve explicit user selections.
const {R,boot,APP}=require('./_harness');
(async()=>{
 const {w,d}=await boot(APP,{now:'2026-11-30T08:00:00+08:00'});
 const ctx={measureText:s=>({width:String(s).length})};
 const title='Seared chicken with sauce';
 const original=Array.from(w.menuPhotoWrap(ctx,title,20));
 const balanced=Array.from(w.menuPhotoBalanceTitle(ctx,title,20));
 R.eq(original[original.length-1],'sauce','fixture starts with a single-word last line');
 R.eq(balanced.length,original.length,'balancing keeps the original line count');
 R.eq(balanced.join(' '),title,'balancing preserves title words and punctuation');
 R.ok(balanced.every(s=>s.length<=20) && balanced.at(-1).split(' ').length>1,'balanced title fits and avoids the last-word runt');
 const impossible='alpha abcdefghijkl';
 R.eq(Array.from(w.menuPhotoBalanceTitle(ctx,impossible,12)).join(' '),impossible,'impossible balance preserves the title without guessing');
 const oversized='averylongunbrokenword';
 R.eq(Array.from(w.menuPhotoBalanceTitle(ctx,oversized,7)).join(''),oversized,'long unbroken words keep the existing safe wrapping');
 R.eq(Array.from(w.menuPhotoBalanceTitle(ctx,'Éclair & tea',20)).join(' '),'Éclair & tea','single-line accented title remains intact');
 const many=Array(81).fill('dish').join(' ');
 R.eq(Array.from(w.menuPhotoBalanceTitle(ctx,many,20)).join(' '),many,'exceptionally long titles retain the bounded fallback');
 const data={statusCode:200,legs:[{flightDetails:{departureAirportCode:'SIN',arrivalAirportCode:'LHR'},
  menu:{language:{EN_UK:{meals:[
   {mealServiceName:'Lunch',selectionDetails:[{mealCourses:[{category:'Main',items:[{name:'Lunch main'}]}]}]},
   {mealServiceName:'Delectables',selectionDetails:[{mealCourses:[{category:'Snacks',items:[{name:'Snack course'}]},{category:'Light Bites',items:[{name:'Light bite'}]}],breadDetails:[{name:'Bread'}]}]}
  ]}}},drySnack:{category:{subcategories:[{name:'Snacks',items:[{name:'Packed snack'},{name:'Second snack'}]}]}}}]};
 const req=[{fn:'123',ymd:'2026-12-01',cabins:['JCL'],sectors:['SIN-LHR'],aircraft:'A350'}];
 const unchanged=JSON.stringify(data);
 const groups=w.menuPhotoGroups(req,[{requestIndex:0,cabin:'JCL',data}]);
 R.eq(groups.length,3,'meal, mixed delectable service and dry snacks are distinct');
 R.ok(groups[0].selected && groups[0].items[0].selected,'normal meal remains selected');
 R.ok(groups[1].selected && !groups[1].items[0].selected && groups[1].items[1].selected && !groups[1].items[2].selected,'snack service follows compact printer light-bite and bread defaults');
 R.ok(!groups[2].selected && groups[2].items.every(i=>!i.selected),'dry snack group and all its items start unchecked');
 const printer=w.collectPrintMeals(data.legs[0],'JCL');
 const pcs=printer.services.find(s=>s.name==='Delectables').courses;
 R.eq(groups[1].items[0].selected,!pcs[0].hiddenCompact,'delectable snack matches compact printer');
 R.eq(groups[1].items[1].selected,!pcs[1].hiddenCompact,'light bite exception matches compact printer');
 R.ok(w.collectPrintSnacks(data.legs[0]).every(i=>i.hiddenCompact),'dry snack default matches compact printer');
 const saved=JSON.stringify({timestamp:w.Date.now(),data});
 w.localStorage.setItem('SQ123:2026-12-01:JCL',saved);
 await w.openMenuPhotoPicker(req);
 const group0=d.querySelector('[data-mi-group="0"]'),group1=d.querySelector('[data-mi-group="1"]'),group2=d.querySelector('[data-mi-group="2"]');
 R.ok(group0.checked && group1.indeterminate && !group2.checked,'picker shows selected meal, mixed service and unchecked snacks');
 R.eq(d.getElementById('ca-mi-count').textContent,'2 services · 2 dishes selected','selection summary counts only chosen services and dishes');
 R.ok(!d.querySelector('[data-mi-item="2:0"]').checked && !d.querySelector('[data-mi-item="2:1"]').checked,'snack checkboxes are initially off');
 group0.click();d.querySelector('[data-mi-item="1:1"]').click();
 R.ok(d.getElementById('ca-mi-preview').disabled,'no selection disables preview');
 R.eq(d.getElementById('ca-mi-count').textContent,'0 services · 0 dishes selected','summary updates when all dishes are unchecked');
 group2.click();
 R.ok(group2.checked && d.querySelector('[data-mi-item="2:0"]').checked && d.querySelector('[data-mi-item="2:1"]').checked && !d.getElementById('ca-mi-preview').disabled,'checking snacks selects them and enables preview');
 R.eq(d.getElementById('ca-mi-count').textContent,'1 service · 2 dishes selected','summary updates when snack service is selected');
 d.querySelector('[data-mi-item="2:0"]').click();
 R.ok(group2.indeterminate && !d.querySelector('[data-mi-item="2:0"]').checked && d.querySelector('[data-mi-item="2:1"]').checked,'one chosen snack leaves an indeterminate group');
 d.querySelector('[data-mi-cabin="JCL"]').click();
 R.eq(d.getElementById('ca-mi-count').textContent,'0 services · 0 dishes selected','hidden cabin selections are excluded from summary');
 d.querySelector('[data-mi-cabin="JCL"]').click();
 R.ok(!d.querySelector('[data-mi-item="2:0"]').checked && d.querySelector('[data-mi-item="2:1"]').checked,'cabin toggle preserves deliberate snack selection');
 R.eq(w.localStorage.getItem('SQ123:2026-12-01:JCL'),saved,'picker leaves the saved menu untouched');
 R.eq(JSON.stringify(data),unchanged,'creating selection state never mutates source data');
 w.close();process.exit(R.done()?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
