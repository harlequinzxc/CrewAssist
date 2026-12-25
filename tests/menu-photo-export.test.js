// Menu image selections preserve service, cabin and source-dish identity.
const {R,boot,APP,wait}=require('./_harness');
(async()=>{
 const data={statusCode:200,legs:[{flightDetails:{departureAirportCode:'SIN',arrivalAirportCode:'LHR'},menu:{language:{EN_UK:{meals:[
  {mealServiceName:'Lunch',selectionDetails:[{name:'International',mealCourses:[{category:'Main course',items:[{id:'DH021259-v3-JCL',name:'Chicken & rice',description:'Sauce and vegetables'},{id:'DH026749-001-JCL',name:'Fish',description:'With rice'}]}]}]},
  {mealServiceName:'Dinner',selectionDetails:[{mealCourses:[{category:'Main course',items:[{id:'DH011111-v1-JCL',name:'Beef',description:'Potato'}]}]}]}
 ]}}}},{flightDetails:{departureAirportCode:'LHR',arrivalAirportCode:'FRA'},menu:{language:{EN_UK:{meals:[{mealServiceName:'Breakfast',selectionDetails:[{mealCourses:[{category:'Main',items:[{id:'DH012345-v1-JCL',name:'Egg'}]}]}]}]}}}}]};
 const {w,d}=await boot(APP,{now:'2026-11-30T08:00:00+08:00',seed:x=>{x.localStorage.setItem('crewAssist.profile',JSON.stringify({name:'Test',gender:'M',rank:'FS'}));x.localStorage.setItem('crewAssist.upcoming',JSON.stringify({'2026-12':[{fn:'123',dep:'SIN',arr:'LHR',ymd:'2026-12-01',std:'22:00',sta:'06:00',staYmd:'2026-12-02'}]}));x.localStorage.setItem('SQ123:2026-12-01:CABINS',JSON.stringify({timestamp:x.Date.now(),data:{statusCode:200,cabinClasses:['JCL'],aircraftType:'A350'}}));x.localStorage.setItem('SQ123:2026-12-01:JCL',JSON.stringify({timestamp:x.Date.now(),data}));}});
 const fs=require('fs'),path=require('path');
 const jpeg=fs.readFileSync(path.join(__dirname,'fixtures/menu-photo-jpeg.jpg')),progressive=fs.readFileSync(path.join(__dirname,'fixtures/menu-photo-progressive.jpg'));
 for (const fixture of [jpeg,progressive]) { const size=w.menuPhotoJpegSize(fixture); R.ok(size && size.width===8 && size.height===6,'bounded JPEG parser reads genuine baseline and progressive fixture dimensions'); }
 R.eq(w.menuPhotoJpegSize(jpeg.subarray(0,jpeg.length-2)),null,'JPEG parser rejects a missing end marker');
 R.eq(w.menuPhotoJpegSize(Buffer.from('<html>not an image</html>')),null,'JPEG parser rejects HTML');
 const paths=w.menuPhotoPaths({id:'DH021259-v3-JCL'},'JCL');
 R.eq(paths[0],'/fabs/IFE/INFM/JCL/LOW/DH021259_JCL.png','constructs from this dish ID and cabin');
 R.eq(paths.length,2,'high and low alternatives');
 R.eq(w.menuPhotoPaths({id:'DH021259-v3-FCL'},'JCL').length,0,'does not reuse another cabin ID');
 R.eq(w.menuPhotoPaths({name:'Chicken',imagePathIfeHigh:'https://evil.test/a.png'},'JCL').length,0,'does not accept an external image host');
 R.eq(w.menuPhotoPaths({name:'Chicken'},'JCL').length,0,'does not guess a same-name image');
 let photoCalls=0;const originalFetch=w.fetch;w.fetch=async()=>{photoCalls++;throw Error('not expected')};
 R.eq(await w.menuPhotoLoad(paths,w.Date.now()-1),null,'expired photo deadline returns unavailable');
 R.eq(photoCalls,0,'deadline does not start extra network requests');
 R.eq(await w.menuPhotoLoad(['/fabs/IFE/INFM/JCL/HIGH/DH021259_FCL.png'],w.Date.now()+30000),null,'transport rejects mismatched cabin paths');R.eq(photoCalls,0,'invalid cabin path is never fetched');
 let report={failed:false};await w.menuPhotoLoad(paths,w.Date.now()-1,report);R.ok(report.failed,'deadline expiry is reported as a fetch failure');
 Object.defineProperty(w.navigator,'onLine',{configurable:true,value:false});R.eq(await w.menuPhotoLoad(paths,w.Date.now()+30000),null,'offline photo is honestly unavailable');R.eq(photoCalls,0,'offline skips photo requests');
 Object.defineProperty(w.navigator,'onLine',{configurable:true,value:true});w.fetch=originalFetch;

 const req=[{fn:'123',ymd:'2026-12-01',cabins:['JCL'],sectors:['SIN-LHR'],aircraft:'A350'}];
 const groups=w.menuPhotoGroups(req,[{requestIndex:0,cabin:'JCL',data}]);
 R.eq(groups.length,2,'selected sector produces separate lunch and dinner groups');
 R.eq(groups[0].items.length,2,'lunch retains both dishes');
 R.eq(groups[0].items[0].desc,'Sauce and vegetables','full description preserved');
 const viewed=d.createElement('img');viewed.setAttribute('data-photo-key',encodeURIComponent(groups[0].items[0].viewKey));viewed.setAttribute('data-dish','Chicken & rice');viewed.src='https://inflightmenu.singaporeair.com/fabs/IFE/INFM/JCL/HIGH/DH021259_JCL.png';w.menuThumbRemember(viewed);
 let observed=w.menuPhotoObserved(groups[0].items[0]);R.ok(observed.shown && observed.verified,'exact viewer row is recognised as the same dish and cabin');
 R.eq(observed.paths[0],'/fabs/IFE/INFM/JCL/HIGH/DH021259_JCL.png','verified displayed image is tried before alternatives');
 const anotherDate=w.menuPhotoGroups([{...req[0],ymd:'2026-12-02'}],[{requestIndex:0,cabin:'JCL',data}]);R.ok(!w.menuPhotoObserved(anotherDate[0].items[0]).shown,'photo identity never leaks across flight dates');
 w.currentMenuSearch.flightNumber='123';w.currentMenuSearch.date='2026-12-01';w.currentMenuSearch.selectedCabin='JCL';w.currentMenuSearch.selectedSector='SIN-LHR';
 const fishKey=groups[0].items[1].viewKey;
 const first='https://inflightmenu.singaporeair.com/fabs/IFE/INFM/JCL/HIGH/DH026749-001_JCL.png', cross='https://inflightmenu.singaporeair.com/fabs/IFE/INFM/FCL/HIGH/DH026749-001_FCL.png';
 w.menuItemRow('Fish','','',[first,cross],fishKey);
 let viewerGroup=w.menuPhotoGroups([{...req[0],viewerCabin:'JCL',viewerSector:'SIN-LHR'}],[{requestIndex:0,cabin:'JCL',data}]);
 R.eq(JSON.stringify(w.menuPhotoObserved(viewerGroup[0].items[1]).paths),JSON.stringify(['/fabs/IFE/INFM/JCL/HIGH/DH026749-001_JCL.png','/fabs/IFE/INFM/FCL/HIGH/DH026749-001_FCL.png']),'unobserved row retains viewer candidate order, including cross-cabin fallback');
 R.eq(groups[0].items[1].viewerPaths,null,'chat entry does not borrow viewer candidate guesses');
 w.menuItemRow('Fish','','',['https://evil.test/a.png',cross],fishKey);
 viewerGroup=w.menuPhotoGroups([{...req[0],viewerCabin:'JCL',viewerSector:'SIN-LHR'}],[{requestIndex:0,cabin:'JCL',data}]);
 R.eq(w.menuPhotoObserved(viewerGroup[0].items[1]).paths.length,0,'unsupported first viewer source is not skipped or proxied');
 const altered=JSON.parse(JSON.stringify(data));altered.legs[0].menu.language.EN_UK.meals[0].selectionDetails[0].mealCourses[0].items[0].id='DH099999-v1-JCL';
 const changed=w.menuPhotoGroups(req,[{requestIndex:0,cabin:'JCL',data:altered}]);R.ok(!w.menuPhotoObserved(changed[0].items[0]).shown,'changed dish ID cannot inherit an older row photo');

 const otherSector=w.menuPhotoGroups([{...req[0],sectors:[]}],[{requestIndex:0,cabin:'JCL',data}])[2];R.ok(!w.menuPhotoObserved(otherSector.items[0]).shown,'viewer photo is scoped to the exact flight and sector and item');
 viewed.setAttribute('data-photo-key',encodeURIComponent(groups[0].items[1].viewKey));viewed.src='https://inflightmenu.singaporeair.com/fabs/IFE/INFM/FCL/HIGH/DH026749-001_FCL.png';w.menuThumbRemember(viewed);
 observed=w.menuPhotoObserved(groups[0].items[1]);R.ok(observed.shown && !observed.verified && observed.paths.length===1 && observed.paths[0].includes('/FCL/'),'exact viewed cross-cabin photo is chosen and marked unverified');
 viewed.src='https://evil.test/fabs/IFE/INFM/FCL/HIGH/DH026749-001_FCL.png';w.menuThumbRemember(viewed);observed=w.menuPhotoObserved(groups[0].items[1]);R.ok(observed.shown && !observed.verified && observed.paths.length===0,'untrusted viewer host never enters export transport');R.eq(observed.unsupported,'host','unsupported host gets only a safe reason category');
 viewed.src='https://inflightmenu.singaporeair.com/fabs/IFE/INFM/FCL/HIGH/DH026749-001_FCL.png?variant=1';w.menuThumbRemember(viewed);observed=w.menuPhotoObserved(groups[0].items[1]);R.ok(observed.paths.length===0,'unhandled URL variations do not silently change the viewer photo');R.eq(observed.unsupported,'query-or-fragment','URL variation is diagnosed without exposing it');

 R.eq(groups[0].sector,'SIN-LHR','sector attached to image group');
 R.ok(w.menuPhotoVisible({filterFlight:'123|2026-12-01',filterSector:'SIN-LHR',selectedCabins:new Set(['JCL'])},groups[0]),'matching flight, sector and cabin included');
 R.ok(!w.menuPhotoVisible({filterFlight:'',filterSector:'LHR-FRA',filterCabin:''},groups[0]),'filtered sectors are not exported');
 R.eq(groups[0].cabinName,'Business Class','cabin attached to image group');
 R.eq(w.menuPhotoGroups([{...req[0],sectors:['XXX-YYY']}],[{requestIndex:0,cabin:'JCL',data}]).length,0,'unmatched sector never silently exports another sector');
 await w.openMenuPhotoPicker(req);
 R.eq(d.getElementById('ca-arch-sub-title').textContent,'Menu Images','entry opens image selector');
 R.eq(d.querySelectorAll('[data-mi-group]').length,2,'one selectable group per meal service');
 R.eq(d.querySelectorAll('[data-mi-item]').length,3,'each dish selectable');
 d.querySelector('[data-mi-item="0:0"]').click();R.ok(d.querySelector('[data-mi-group="0"]').indeterminate,'partial group visibly marked');
 d.querySelector('[data-mi-group="1"]').click();R.ok(!d.querySelector('[data-mi-item="1:0"]').checked,'unticking service removes its dishes');
 d.querySelector('[data-mi-group="0"]').click(); // clear the remaining selected dish
 R.ok(d.getElementById('ca-mi-preview').disabled,'cannot preview an empty selection');
 w.closeArchSub();
 w.localStorage.setItem('SQ123:2026-12-01:FCL',JSON.stringify({timestamp:w.Date.now(),data}));
 await w.openMenuPhotoPicker([{...req[0],cabins:['JCL','FCL']}]);
 R.eq(d.querySelectorAll('[data-mi-cabin]').length,2,'separate cabin checkboxes');
 R.ok([...d.querySelectorAll('[data-mi-cabin]')].every(x=>x.checked),'cabins selected initially');
 d.querySelector('[data-mi-item="0:0"]').click();
 d.querySelector('[data-mi-cabin="JCL"]').click();
 R.eq(d.querySelectorAll('[data-mi-group]').length,2,'unticked cabin services are hidden');
 d.querySelector('[data-mi-cabin="FCL"]').click();R.ok(d.getElementById('ca-mi-preview').disabled,'no selected cabin disables preview');
 d.querySelector('[data-mi-cabin="JCL"]').click();R.ok(!d.querySelector('[data-mi-item="0:0"]').checked,'cabin toggle preserves dish selections');
 w.closeArchSub();
 await w.openMenuPhotoPicker([{...req[0],sectors:[]}]);
 const filter=d.getElementById('ca-mi-filter-sector');filter.value='LHR-FRA';filter.dispatchEvent(new w.Event('change'));
 R.eq(d.querySelectorAll('[data-mi-group]').length,1,'sector filter shows only matching service');
 R.ok(d.getElementById('ca-arch-sub-body').textContent.includes('Breakfast') && !d.getElementById('ca-arch-sub-body').textContent.includes('Lunch'),'filtered services match what will be exported');
 w.closeArchSub();
 R.eq(JSON.parse(w.localStorage.getItem('SQ123:2026-12-01:JCL')).data.legs.length,2,'selection does not mutate cached menu');
 w.renderNextFlightCard();
 R.ok(!!d.getElementById('ca-nf-image'),'saved flight card offers menu image action');
 R.eq(d.getElementById('ca-nf-image').textContent.trim(),'Images','chat action uses short label');
 R.eq(d.getElementById('ca-nf-image').getAttribute('aria-label'),'Save Menu Images','short label has descriptive accessible name');
 if(d.getElementById('ca-nf-image')) d.getElementById('ca-nf-image').click(); await wait(50);
 R.eq(d.querySelectorAll('[data-mi-group]').length,3,'flight card opens all saved sectors and services');
 w.closeArchSub();
 w.renderFlightVerificationCard('menu');
 const field=d.querySelector('[id^="fv-flight-"]'), id=field.id.slice('fv-flight-'.length); field.value='123';d.getElementById('fv-selected-date-'+id).value='2026-12-01';
 const area=d.getElementById('fv-action-area-'+id);area.innerHTML='<div id="fv-cabins-container-'+id+'"><button class="selected-cabin" data-cabin="JCL"></button></div><div id="fv-sectors-container-'+id+'"><button class="selected-sector" data-sector="SIN-LHR"></button></div><button data-fv-act="images" data-fv-id="'+id+'">Save Menu Images</button>';
 area.querySelector('[data-fv-act="images"]').click();await wait(50);
 R.eq(d.querySelectorAll('[data-mi-group]').length,2,'search card passes selected cabin and sector to the same picker');

 process.exit(R.done()?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
