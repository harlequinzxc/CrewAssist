const { startFixtureServer } = require('./fixture-server');
// Real-Chromium plating-reference workflow with controlled menu and photo fixtures.
const {spawn}=require('child_process');const fs=require('fs'),path=require('path');const puppeteer=require('puppeteer-core');
const jpegFixture=fs.readFileSync(path.join(__dirname,'../fixtures/menu-photo-jpeg.jpg'));
process.env.LD_LIBRARY_PATH=['/tmp/chr-libs/lib',process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
const chromium=require('@sparticuz/chromium').default;const sleep=ms=>new Promise(r=>setTimeout(r,ms));
(async()=>{const server=await startFixtureServer();let browser;
 try{
  browser=await puppeteer.launch({executablePath:await chromium.executablePath(),args:chromium.args,headless:chromium.headless,defaultViewport:{width:390,height:844,hasTouch:true}});const page=await browser.newPage(),errors=[];let photoRequests=0,photoPaths=[];page.on('pageerror',e=>errors.push(e.stack));
  await page.setRequestInterception(true);page.on('request',r=>{if(r.url().includes('/api/menu-photo?')){photoRequests++;photoPaths.push(new URL(r.url()).searchParams.get('path'));}if(r.url().startsWith('https://inflightmenu.singaporeair.com/') && r.url().includes('DH026749-001_FCL.png'))return r.respond({status:200,contentType:'image/png',headers:{'access-control-allow-origin':'*'},body:jpegFixture});if(r.url().startsWith('https://inflightmenu.singaporeair.com/') && r.url().includes('DH021259_JCL.png'))return r.respond({status:200,contentType:'image/png',headers:{'access-control-allow-origin':'*'},body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==','base64')});if(r.url().includes('DH044444_JCL.png'))return r.respond({status:200,contentType:'image/png',headers:{'access-control-allow-origin':'*'},body:Buffer.alloc(40)});if(r.url().startsWith('https://inflightmenu.singaporeair.com/') && r.url().includes('DH033333_JCL.png'))return r.respond({status:200,contentType:'image/png',headers:{'access-control-allow-origin':'*'},body:jpegFixture});if(r.url().includes('DH099999_JCL.png'))return r.respond({status:200,contentType:'image/png',headers:{'access-control-allow-origin':'*'},body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==','base64')});return /^http:\/\/127\.0\.0\.1:8799\//.test(r.url())?r.continue():r.abort()});
  await page.evaluateOnNewDocument(()=>{const D=Date,f=D.parse('2026-11-30T08:00:00+08:00');window.Date=class extends D{constructor(...a){super(...(a.length?a:[f]))}static now(){return f}};localStorage.setItem('crewAssist.profile',JSON.stringify({name:'Test',gender:'M',rank:'FS'}));localStorage.setItem('crewAssist.wnSeen','1.72.19');localStorage.setItem('crewAssist.spotMainDone','1');localStorage.setItem('crewAssist.installHintDone','1');
   const data={statusCode:200,legs:[{flightDetails:{departureAirportCode:'SIN',arrivalAirportCode:'LHR',departureLocalDate:'2026-12-01 22:00:00',arrivalLocalDate:'2026-12-02 06:00:00'},menu:{language:{EN_UK:{meals:[{mealServiceName:'Lunch',selectionDetails:[{mealCourses:[{category:'Main',items:[{id:'DH021259-v3-JCL',name:'Chicken rice',description:'Served with vegetables and sauce'},{id:'DH026749-001-JCL',name:'Fish',description:'Steamed rice'}]}]}]},{mealServiceName:'Dinner',selectionDetails:[{mealCourses:[{category:'Dessert',items:[{name:'Cake',description:'Chocolate'}]}]}]}]}}}}]};
   localStorage.setItem('SQ123:2026-12-01:JCL',JSON.stringify({timestamp:Date.now(),data}));
   localStorage.setItem('SQ123:2026-12-01:CABINS',JSON.stringify({timestamp:Date.now(),data:{statusCode:200,cabinClasses:['JCL'],aircraftType:'A350',legs:[{flightDetails:{departureAirportCode:'SIN',arrivalAirportCode:'LHR'}}]}}));
   localStorage.setItem('crewAssist.upcoming',JSON.stringify({'2026-12':[{fn:'123',dep:'SIN',arr:'LHR',ymd:'2026-12-01',std:'22:00',sta:'06:00',staYmd:'2026-12-02'}]}));
  });
  await page.goto('http://127.0.0.1:8799/',{waitUntil:'domcontentloaded'});await sleep(800);
  let n=0;const check=(v,s)=>{if(!v)throw Error(s);n++;console.log('ok '+s)};
  const wrap=await page.evaluate(()=>{const h=document.createElement('h2'),p=document.createElement('p'),b=document.createElement('button');h.textContent='A short sample heading';p.textContent='A representative paragraph for text wrapping';b.className='whitespace-nowrap';b.textContent='One line button';document.body.append(h,p,b);const r={supported:CSS.supports('text-wrap','balance')&&CSS.supports('text-wrap','pretty'),heading:getComputedStyle(h).textWrapStyle,paragraph:getComputedStyle(p).textWrapStyle,buttonSpace:getComputedStyle(b).whiteSpace};h.remove();p.remove();b.remove();return r;});
  check(!wrap.supported || (wrap.heading==='balance' && wrap.paragraph==='pretty' && wrap.buttonSpace==='nowrap'),'headings balance and copy uses pretty wrapping without breaking nowrap controls '+JSON.stringify(wrap));

  await page.evaluate(()=>renderNextFlightCard());
  check(await page.$('#ca-nf-image')!==null,'saved flight card exposes image action');
  const dim=await page.evaluate(()=>{const b=document.getElementById('ca-nf-image'),p=b.parentElement,cs=getComputedStyle(p);return {width:b.getBoundingClientRect().width,parent:p.getBoundingClientRect().width,pad:parseFloat(cs.paddingLeft)+parseFloat(cs.paddingRight),center:getComputedStyle(b).justifyContent}});check(Math.abs(dim.width-(dim.parent-dim.pad))<3 && dim.center==='center','chat image action fills card and centers its contents '+JSON.stringify(dim));
  await page.evaluate(()=>document.getElementById('ca-nf-image').click());await page.waitForSelector('[data-mi-group="0"]');
  check(await page.$$eval('[data-mi-group]',x=>x.length===2),'flight-card action opens saved services');
  check(await page.$eval('#ca-arch-sub-title',e=>e.textContent==='Menu Images'),'image overlay title uses requested capitalization');

  await page.evaluate(()=>closeArchSub());await sleep(400);
  const id=await page.evaluate(async()=>{renderFlightVerificationCard('menu');const f=Array.from(document.querySelectorAll('[id^="fv-flight-"]')).pop(),id=f.id.slice('fv-flight-'.length);f.value='123';document.getElementById('fv-selected-date-'+id).value='2026-12-01';await executeFetchCabins(id,'123','2026-12-01','menu',true);return id;});
  check(await page.$('[data-fv-act="images"][data-fv-id="'+id+'"]')!==null,'search card exposes image action');
  await page.evaluate(id=>document.querySelector('#fv-cabins-container-'+id+' [data-cabin="JCL"]').click(),id);
  await page.evaluate(id=>document.querySelector('[data-fv-act="images"][data-fv-id="'+id+'"]').click(),id);await page.waitForSelector('[data-mi-group="0"]');await sleep(450);
  check(await page.$$eval('[data-mi-group]',x=>x.length===2),'search-card action opens selected cabin and sector');
  check(await page.$$eval('[data-mi-group]',x=>x.length===2),'services shown separately');
  await page.click('[data-mi-dishes="0"] summary');await sleep(150);
  check(await page.evaluate(()=>!document.querySelector('[data-mi-dishes="0"]').open && document.querySelector('[data-mi-group="0"]').checked),'service dishes collapse without changing selections');
  await page.evaluate(()=>document.querySelector('[data-mi-cabin="JCL"]').click());await page.evaluate(()=>document.querySelector('[data-mi-cabin="JCL"]').click());await sleep(150);
  check(await page.evaluate(()=>!document.querySelector('[data-mi-dishes="0"]').open && document.querySelector('[data-mi-group="0"]').checked),'collapsed service state survives cabin filters');
  await page.click('[data-mi-dishes="0"] summary');await sleep(150);
  check(await page.evaluate(()=>document.querySelector('[data-mi-dishes="0"]').open),'service dishes expand again');
  for(const width of [320,390,430]){await page.setViewport({width,height:720,hasTouch:true});await sleep(100);check(await page.evaluate(()=>{const b=document.getElementById('ca-arch-sub-body'),t=document.getElementById('ca-mi-cabins-title'),box=t.parentElement,first=box.querySelector('input');const r=t.getBoundingClientRect(),g=box.getBoundingClientRect(),c=first.getBoundingClientRect();return b.scrollWidth<=b.clientWidth+1 && r.left>=g.left && r.right<=g.right && r.top>=g.top && r.bottom<=c.top+1 && r.bottom<=g.bottom}),width+'px selection fits and Cabins stays inside its box');}
  check(await page.evaluate(async()=>{const img=await menuPhotoLoad(['/fabs/IFE/INFM/JCL/HIGH/DH033333_JCL.png'],Date.now()+30000);return !!img && img.naturalWidth===8 && img.naturalHeight===6;}),'direct CORS fallback decodes validated JPEG bytes despite a PNG MIME');
  check(await page.evaluate(async()=>{const img=await menuPhotoLoad(['/fabs/IFE/INFM/JCL/HIGH/DH099999_JCL.png'],Date.now()+30000);return !!img;}),'same-photo CORS fallback recovers from a proxy error without a false warning');
  check(await page.evaluate(async()=>!await menuPhotoLoad(['/fabs/IFE/INFM/JCL/HIGH/DH044444_JCL.png'],Date.now()+30000,{})),'direct fallback rejects a falsely labelled PNG');
  const unsafe=Buffer.from(jpegFixture),sof=unsafe.indexOf(Buffer.from([0xff,0xc0]));unsafe.writeUInt16BE(5000,sof+5);unsafe.writeUInt16BE(5000,sof+7);
  check(await page.evaluate(async arr=>{const oldFetch=window.fetch,oldImage=window.Image;let decodes=0;try{window.fetch=async()=>new Response(Uint8Array.from(arr),{status:200,headers:{'content-type':'image/png'}});window.Image=function(){decodes++;return new oldImage()};const img=await menuPhotoLoad(['/fabs/IFE/INFM/JCL/HIGH/DH044444_JCL.png'],Date.now()+30000);return !img && !decodes;}finally{window.fetch=oldFetch;window.Image=oldImage;}},Array.from(unsafe)),'oversized JPEG is rejected before the browser decoder on both transports');
  const grid=await page.evaluate(async()=>{
    const P=CanvasRenderingContext2D.prototype,rect=P.fillRect,text=P.fillText,ops=[];
    P.fillRect=function(x,y,w,h){ops.push({kind:'rect',color:this.fillStyle,x,y,w,h,canvasH:this.canvas.height});return rect.call(this,x,y,w,h)};
    P.fillText=function(t,x,y,...rest){ops.push({kind:'text',text:t,x,y,baseline:this.textBaseline,font:this.font,canvasH:this.canvas.height});return text.call(this,t,x,y,...rest)};
    try {
      const img=new Image();img.src='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';await img.decode();
      const g={flight:'123',date:'2026-12-01',sector:'SIN-LHR',cabin:'JCL',cabinName:'Business',service:'Lunch'};
      const items=[{name:'Short dish',desc:'LEFTSTART '+('many flavorful ingredients '.repeat(30))+'LEFTEND'},
        {name:'A very long and elaborate dish name with several words and seasonal accompaniments for this meal',desc:'RIGHTSTART brief description'}];
      const output=await menuPhotoRender(g,items,[null,img],[false,true]);
      const photos=ops.filter(o=>o.kind==='rect'&&o.color==='#f3f4f5');
      const placeholder=ops.find(o=>o.text==='Photo unavailable');
      const left=ops.find(o=>o.text&&o.text.startsWith('LEFTSTART'));
      const right=ops.find(o=>o.text&&o.text.startsWith('RIGHTSTART'));
      const ending=ops.find(o=>o.text&&o.text.includes('LEFTEND'));
      const longTitle=ops.filter(o=>o.kind==='text'&&o.x>600&&o.font.includes('34px')&&o.y<photos[1].y);
      return {photoCount:photos.length,photoY:photos.map(o=>o.y),placeholder:placeholder&&{y:placeholder.y,baseline:placeholder.baseline},photoH:photos[0]&&photos[0].h,left:left&&left.y,right:right&&right.y,ending:ending&&{y:ending.y,canvasH:ending.canvasH},titleLines:longTitle.length,unverified:ops.some(o=>o.text==='Photo: viewer/dish/cabin unverified'),output:output.length};
    } finally { P.fillRect=rect;P.fillText=text; }
  });
  check(grid.photoCount===2 && grid.titleLines>=3 && grid.photoY[0]===grid.photoY[1], 'different title lengths keep both photo boxes aligned '+JSON.stringify(grid));
  check(grid.left===grid.right && grid.unverified && grid.ending && grid.ending.y<grid.ending.canvasH && grid.output===1, 'descriptions align despite a warning and the long description stays complete');
  check(grid.placeholder && grid.placeholder.baseline==='middle' && grid.placeholder.y===grid.photoY[0]+grid.photoH/2, 'unavailable-photo text is vertically centered');
  const balancedTitle=await page.evaluate(async()=>{
    const ctx=document.createElement('canvas').getContext('2d');ctx.font='700 34px "Plus Jakarta Sans", sans-serif';
    const width=(1200-88-30)/2-24;let title='',before=[],after=[];
    for(let n=2;n<=30;n++) {const v=Array(n).fill('chicken').join(' ')+' sauce',a=menuPhotoWrap(ctx,v,width),b=menuPhotoBalanceTitle(ctx,v,width);if(a.length>1 && a[a.length-1]==='sauce' && b[b.length-1].split(' ').length>1){title=v;before=a;after=b;break;}}
    if(!title)return null;
    const P=CanvasRenderingContext2D.prototype,original=P.fillText,drawn=[];
    P.fillText=function(t,x,y,...rest){if(this.font.includes('34px'))drawn.push({text:t,width:this.measureText(t).width});return original.call(this,t,x,y,...rest)};
    try {const out=await menuPhotoRender({flight:'123',date:'2026-12-01',sector:'SIN-LHR',cabin:'JCL',cabinName:'Business',service:'Lunch'},[{name:title,desc:'description'}],[null]);return {title,before,after,drawn,width,output:out.length};}
    finally {P.fillText=original;}
  });
  check(!!balancedTitle && balancedTitle.before.at(-1)==='sauce' && balancedTitle.after.at(-1).split(' ').length>1 && balancedTitle.after.length===balancedTitle.before.length, 'real-font title balances without adding a line');
  check(balancedTitle && balancedTitle.drawn.map(x=>x.text).join(' ')===balancedTitle.title && balancedTitle.drawn.every(x=>x.width<=balancedTitle.width) && balancedTitle.output===1, 'generated image draws the complete balanced title without clipping');
  await page.evaluate(()=>{window.__photoText=[];window.__draw=[];const original=CanvasRenderingContext2D.prototype.fillText,draw=CanvasRenderingContext2D.prototype.drawImage;CanvasRenderingContext2D.prototype.fillText=function(text,...args){window.__photoText.push(text);window.__draw.push({type:'text',text,x:args[0],y:args[1]});return original.call(this,text,...args)};CanvasRenderingContext2D.prototype.drawImage=function(image,...args){window.__draw.push({type:'image',x:args[0],y:args[1],w:args[2],h:args[3],naturalWidth:image.naturalWidth,naturalHeight:image.naturalHeight});return draw.call(this,image,...args)}});
  await page.evaluate(()=>{window.__miProgress=[];const body=document.getElementById('ca-arch-sub-body');const observer=new MutationObserver(()=>{const s=document.getElementById('ca-mi-progress');if(s)window.__miProgress.push(s.textContent)});observer.observe(body,{childList:true,subtree:true,characterData:true});window.__miObserver=observer;document.getElementById('ca-mi-preview').click();});await page.waitForSelector('[data-mi-save="0"]',{timeout:30000});
  check(await page.evaluate(()=>{window.__miObserver.disconnect();return window.__miProgress.some(x=>x.includes('Checking photos:')) && window.__miProgress.some(x=>x.includes('Preparing service'));}),'progress reports photo checks and service preparation');
  check(await page.$$eval('[data-mi-save]',x=>x.length===2),'one image per service');
  check(await page.evaluate(()=>window.__photoText.includes('Chicken rice')&&!window.__photoText.includes('Main')&&!window.__photoText.includes('Dessert')),'generated images show dish title without course labels');
  check(await page.evaluate(()=>{const t=window.__draw.find(x=>x.type==='text' && x.text==='Chicken rice'),pic=window.__draw.find(x=>x.type==='image'),d=window.__draw.find(x=>x.type==='text' && x.text.includes('Served with vegetables'));return t && pic && d && t.y < pic.y && d.y > pic.y+pic.h;}),'dish title appears above photo and description below');

  check(await page.evaluate(()=>window.__photoText.includes('Photo unavailable') && Array.from(document.querySelectorAll('.ca-mi-preview')).some(e=>e.alt.includes('unavailable photos'))),'missing photo labelled in the image and accessible preview');
  check(await page.evaluate(()=>{const body=document.getElementById('ca-arch-sub-body');return body.querySelectorAll(':scope > .ca-mi-note').length===1 && body.querySelector(':scope > .ca-mi-note').textContent==='Check photos before saving.' && !body.querySelector('#ca-mi-diagnostic') && !body.querySelector('.ca-mi-group .ca-mi-note');}),'preview has one short line and no diagnostic or extra notices');
  check(await page.$$eval('.ca-mi-preview',x=>x.every(i=>i.complete&&i.naturalWidth===1200)),'actual PNG previews load at full width');
  check(await page.evaluate(()=>!!document.getElementById('ca-mi-save-all')),'save all is offered for multiple images');
  await page.evaluate(()=>{window.__saved=[];Object.defineProperty(navigator,'canShare',{configurable:true,value:()=>true});Object.defineProperty(navigator,'share',{configurable:true,value:async x=>{window.__saved=x.files.map(f=>f.name)}});document.getElementById('ca-mi-save-all').click()});await sleep(200);
  check(await page.evaluate(()=>window.__saved.length===2&&window.__saved.some(n=>n.includes('Lunch'))&&window.__saved.some(n=>n.includes('Dinner'))),'save all shares distinct files');
  const beforeRepeat=photoRequests;
  await page.evaluate(()=>document.getElementById('ca-mi-edit').click());await page.evaluate(()=>document.querySelector('[data-mi-group="1"]').click());await page.evaluate(()=>document.getElementById('ca-mi-preview').click());await page.waitForSelector('[data-mi-save="0"]',{timeout:30000});
  check(await page.$$eval('[data-mi-save]',x=>x.length===1),'omitted service is absent from output');
  check(photoRequests-beforeRepeat===2,'successful photo is reused on repeated preview while failures can retry');
  const pages=await page.evaluate(async()=>{const g={flight:'123',date:'2026-12-01',sector:'SIN-LHR',cabin:'JCL',cabinName:'Business',service:'Lunch'},items=Array.from({length:24},(_,i)=>({name:'Dish '+i,desc:'A generous description served with rice and vegetables.',course:'Main'}));const out=await menuPhotoRender(g,items,items.map(()=>null));return out.map(x=>({name:x.name,label:x.label,size:x.blob.size}))});
  check(pages.length>1&&pages.every(x=>x.size>0)&&pages[0].label.includes('1 /'),'long services split into numbered nonempty image files');
  await page.evaluate(()=>closeArchSub());await sleep(400);
  await page.evaluate(()=>{const c=JSON.parse(localStorage.getItem('SQ123:2026-12-01:CABINS'));c.data.cabinClasses=['FCL','JCL'];localStorage.setItem('SQ123:2026-12-01:CABINS',JSON.stringify(c));const f=JSON.parse(localStorage.getItem('SQ123:2026-12-01:JCL'));f.data.legs[0].menu.language.EN_UK.meals[0].selectionDetails[0].mealCourses[0].items[0].name='First class dish';localStorage.setItem('SQ123:2026-12-01:FCL',JSON.stringify(f));currentMenuSearch.flightNumber='123';currentMenuSearch.date='2026-12-01';currentMenuSearch.fromSearch=true;currentMenuSearch.cabins=['JCL','FCL'];currentMenuSearch.selectedSectors=['SIN-LHR'];openMenuViewerForCabins('123','2026-12-01',['JCL']);});await sleep(500);
  check(await page.$eval('#btn-menu-to-images',e=>e.getAttribute('aria-label')==='Save Menu Images'),'viewer has labelled image button beside print');
  await page.waitForFunction(()=>{const img=document.querySelector('img[data-dish="Chicken rice"]');return img && img.complete && img.naturalWidth>0;},{timeout:10000});
  check(await page.evaluate(()=>{const data=JSON.parse(localStorage.getItem('SQ123:2026-12-01:JCL')).data;const r=[{fn:'123',ymd:'2026-12-01',sectors:['SIN-LHR'],aircraft:'A350'}],g=menuPhotoGroups(r,[{requestIndex:0,cabin:'JCL',data}]);const o=menuPhotoObserved(g[0].items[0]);return o.shown&&o.verified&&o.paths[0].includes('/HIGH/');}),'actual loaded viewer photo is paired with the exact dish and tried first');
  await page.waitForFunction(()=>{const img=document.querySelector('img[data-dish="Fish"]');return img && img.complete && img.naturalWidth>0 && img.currentSrc.includes('/FCL/');},{timeout:10000});
  check(await page.evaluate(()=>{const img=document.querySelector('img[data-dish="Fish"]');return img && img.currentSrc.includes('/FCL/');}),'viewer really shows the cross-cabin fixture photo for the JCL dish');
  const opening=await page.evaluate(()=>{document.querySelector('img[data-dish="Fish"]').closest('button').click();const d=document.getElementById('menu-lightbox-dim'),b=document.getElementById('menu-lightbox'),s=getComputedStyle(d);return {visible:s.display!=='none',opacity:s.opacity,filter:s.backdropFilter||s.webkitBackdropFilter,outside:!b.contains(d),photoFading:b.classList.contains('opacity-0')};});
  check(opening.visible && opening.opacity==='1' && opening.filter.includes('blur(16px)') && opening.outside && opening.photoFading,'blur is fully visible immediately, independently of the photo fade '+JSON.stringify(opening));
  await page.evaluate(()=>{closeMenuLightbox();openMenuLightbox('data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7');});await sleep(400);
  check(await page.evaluate(()=>!document.getElementById('menu-lightbox').classList.contains('hidden') && getComputedStyle(document.getElementById('menu-lightbox-dim')).opacity==='1'),'a quick reopen cancels the pending close and restores the blur');
  await page.evaluate(()=>closeMenuLightbox());await sleep(400);
  check(await page.evaluate(()=>getComputedStyle(document.getElementById('menu-lightbox-dim')).display==='none'),'closing the photo also removes the backdrop');
  const center=await page.evaluate(()=>{const a='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',b='data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';openMenuLightbox(a,[{src:a,name:'First'},{src:b,name:'Last'}]);const img=document.getElementById('menu-lightbox-img');img.style.width='200px';img.style.height='200px';const r=img.getBoundingClientRect();return {x:Math.round(r.left+r.width/2),y:Math.round(r.top+r.height/2)};});
  await sleep(350);const cdp=await page.createCDPSession();
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...center,id:70}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:center.x-100,y:center.y,id:70}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await sleep(900);
  check(await page.evaluate(()=>document.getElementById('menu-lightbox-dish').textContent==='Last'),'swiping still opens the next dish');
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{...center,id:71}]});await cdp.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:center.x-100,y:center.y,id:71}]});await sleep(250);
  check(await page.evaluate(()=>/translate\(-30px, 0px\)/.test(document.getElementById('menu-lightbox-img').style.transform)),'last-dish swipe retains its resisted drag');
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});await sleep(500);await page.evaluate(()=>{closeMenuLightbox();const i=document.getElementById('menu-lightbox-img');i.style.width='';i.style.height='';});await sleep(400);await cdp.detach();

  for(const width of [320,390,430]){await page.setViewport({width,height:720,hasTouch:true});check(await page.evaluate(()=>{const h=document.querySelector('#btn-menu-to-images').parentElement.parentElement,r=h.getBoundingClientRect();return h.scrollWidth<=h.clientWidth+1&&r.right<=innerWidth+1;}),width+'px viewer header fits');}

  await page.evaluate(()=>menuViewedPhotoUrls.clear());
  await page.click('#btn-menu-to-images');await page.waitForSelector('[data-mi-group="0"]');await sleep(400);
  check(await page.evaluate(()=>{const img=document.querySelector('img[data-dish="Fish"]');return img && menuViewedPhotoUrls.get(decodeURIComponent(img.dataset.photoKey))===img.currentSrc;}),'opening Images records an already-loaded thumbnail even when its prior observation is missing');
  check(await page.evaluate(()=>document.querySelector('#ca-arch-sub-title').textContent==='Menu Images' && document.querySelectorAll('[data-mi-group]').length===4),'viewer button opens all available cabins for the current flight and sector');
  check(await page.evaluate(()=>Array.from(document.querySelectorAll('[data-mi-cabin]')).length===2 && Array.from(document.querySelectorAll('[data-mi-cabin]')).every(x=>x.checked)),'both cabin choices start selected');
  await page.waitForFunction(()=>document.getElementById('ca-arch-sub-sheet').getBoundingClientRect().top<100,{timeout:5000});
  await page.waitForSelector('[data-mi-cabin="FCL"]',{visible:true,timeout:10000});await page.evaluate(()=>document.querySelector('[data-mi-cabin="FCL"]').scrollIntoView({block:'center',behavior:'instant'}));await page.click('[data-mi-cabin="FCL"]');
  await page.evaluate(()=>menuViewedPhotoUrls.clear());
  photoPaths=[];await page.evaluate(()=>{window.__photoText=[]});await page.click('#ca-mi-preview');await page.waitForSelector('[data-mi-save="0"]',{timeout:30000});
  check(photoPaths.includes('/fabs/IFE/INFM/FCL/HIGH/DH026749-001_FCL.png'),'when the observation is missing, the viewer candidate sequence finds the cross-cabin photo');
  check(await page.evaluate(()=>window.__photoText.includes('Photo: viewer/dish/cabin unverified')),'unobserved viewer candidates are flagged in the saved PNG');
  await page.click('#ca-mi-edit');
  await page.evaluate(()=>{const data=JSON.parse(localStorage.getItem('SQ123:2026-12-01:JCL')).data;const g=menuPhotoGroups([{fn:'123',ymd:'2026-12-01',sectors:['SIN-LHR'],aircraft:'A350'}],[{requestIndex:0,cabin:'JCL',data}]);const fake=document.createElement('img');fake.setAttribute('data-photo-key',encodeURIComponent(g[0].items[1].viewKey));fake.src='https://inflightmenu.singaporeair.com/fabs/IFE/INFM/JCL/HIGH/DH026749-001_JCL.png';menuThumbRemember(fake);});
  photoPaths=[];await page.evaluate(()=>{window.__photoText=[]});await page.click('#ca-mi-preview');await page.waitForSelector('[data-mi-save="0"]',{timeout:30000});
  check(await page.evaluate(()=>window.__photoText.includes('Photo unavailable')),'unavailable viewer photo is labelled in the output');
  check(photoPaths.includes('/fabs/IFE/INFM/JCL/HIGH/DH026749-001_JCL.png')&&!photoPaths.includes('/fabs/IFE/INFM/JCL/LOW/DH026749-001_JCL.png'),'a failed viewer photo is not silently replaced with a different source');
  await page.click('#ca-mi-edit');
  await page.evaluate(()=>menuThumbRemember(document.querySelector('img[data-dish="Fish"]')));
  photoPaths=[];await page.evaluate(()=>{window.__photoText=[];window.__draw=[]});await page.click('#ca-mi-preview');await page.waitForSelector('[data-mi-save="0"]',{timeout:30000});
  check(photoPaths.includes('/fabs/IFE/INFM/FCL/HIGH/DH026749-001_FCL.png'),'export fetches the same cross-cabin photo shown by the viewer');
  check(await page.evaluate(()=>window.__draw.some(x=>x.type==='image' && x.naturalWidth===8 && x.naturalHeight===6)),'viewer-shown JPEG is decoded and painted into the saved PNG');
  check(await page.evaluate(()=>Array.from(document.querySelectorAll('.ca-mi-preview')).some(e=>e.alt.includes('unverified photos'))),'preview announces unverified photos accessibly');
  check(await page.evaluate(()=>window.__photoText.includes('Photo: viewer/dish/cabin unverified')),'saved image itself carries the unverified flag');
  await page.click('#ca-mi-edit');await page.click('[data-mi-cabin="FCL"]');

  await page.click('[data-mi-cabin="FCL"]');
  check(await page.evaluate(()=>document.querySelectorAll('[data-mi-group]').length===2 && !document.getElementById('ca-arch-sub-body').textContent.includes('First class dish')),'unticking First removes only First services');
  await page.click('[data-mi-cabin="JCL"]');check(await page.$eval('#ca-mi-preview',e=>e.disabled),'no selected cabins disables preview');
  await page.click('[data-mi-cabin="FCL"]');check(await page.evaluate(()=>document.getElementById('ca-arch-sub-body').textContent.includes('First class dish')),'First can be selected without leaving the overlay');
  await page.click('#ca-mi-preview');await page.waitForSelector('[data-mi-save="0"]',{timeout:30000});
  check(await page.$$eval('.ca-mi-group strong',els=>els.length===2 && els.every(e=>e.textContent.includes('First'))),'only selected cabin produces separate image previews');

  await page.evaluate(()=>closeArchSub());await sleep(400);
  await page.click('#btn-menu-to-print');await sleep(500);await page.click('#btn-close-print');await sleep(500);
  check(await page.evaluate(()=>!document.getElementById('menu-sheet').classList.contains('translate-y-full') && currentMenuSearch.flightNumber==='123' && currentMenuSearch.selectedCabin==='JCL' && currentMenuSearch.selectedSector==='SIN-LHR'),'printer X returns to the same viewer flight, cabin and sector');
  await page.click('#btn-menu-to-print');await sleep(500);await page.mouse.click(8,10);await sleep(500);
  check(await page.evaluate(()=>!document.getElementById('menu-sheet').classList.contains('translate-y-full') && currentMenuSearch.flightNumber==='123'),'outside printer tap returns to the same viewer');
  await page.evaluate(()=>closeMenuViewer(true));await sleep(450);await page.evaluate(()=>openMenuPrinter('123','2026-12-01',['JCL']));await sleep(500);await page.click('#btn-close-print');await sleep(500);
  check(await page.evaluate(()=>document.getElementById('menu-sheet').classList.contains('translate-y-full')),'printer opened directly still closes to chat');
  // A separate saved fixture exercises the real picker and an opted-in snack.
  await page.evaluate(async()=>{
    const data={statusCode:200,legs:[{flightDetails:{departureAirportCode:'SIN',arrivalAirportCode:'LHR'},menu:{language:{EN_UK:{meals:[{mealServiceName:'Lunch',selectionDetails:[{mealCourses:[{category:'Main',items:[{name:'Lunch dish'}]}]}]}]}}},drySnack:{category:{subcategories:[{name:'Snacks',items:[{name:'Packed snack'},{name:'Another snack'}]}]}}}]};
    const saved=JSON.stringify({timestamp:Date.now(),data});localStorage.setItem('SQ999:2026-12-01:JCL',saved);window.__snackSaved=saved;
    await openMenuPhotoPicker([{fn:'999',ymd:'2026-12-01',cabins:['JCL'],sectors:['SIN-LHR'],aircraft:'A350'}]);
  });
  await page.waitForSelector('[data-mi-group="1"]');
  check(await page.evaluate(()=>document.querySelector('[data-mi-group="0"]').checked && !document.querySelector('[data-mi-group="1"]').checked && !document.querySelector('[data-mi-item="1:0"]').checked),'normal meal is selected while dry snacks start unchecked');
  check(await page.$eval('#ca-mi-count',e=>e.textContent==='1 service · 1 dish selected'),'selection count reflects only selected dishes');
  await page.evaluate(()=>document.querySelector('[data-mi-item="1:0"]').click());
  check(await page.evaluate(()=>document.querySelector('[data-mi-group="1"]').indeterminate && document.querySelector('[data-mi-item="1:0"]').checked && !document.querySelector('[data-mi-item="1:1"]').checked),'a single snack can be opted in independently');
  check(await page.$eval('#ca-mi-count',e=>e.textContent==='2 services · 2 dishes selected'),'selection count updates after opting into a snack');
  await page.evaluate(()=>document.getElementById('ca-mi-preview').click());await page.waitForSelector('[data-mi-save="1"]',{timeout:30000});
  check(await page.evaluate(()=>Array.from(document.querySelectorAll('.ca-mi-group strong')).some(x=>x.textContent.includes('Snacks'))),'selected snack produces its own preview');
  await page.evaluate(()=>document.getElementById('ca-mi-edit').click());
  check(await page.evaluate(()=>document.querySelector('[data-mi-item="1:0"]').checked && !document.querySelector('[data-mi-item="1:1"]').checked && localStorage.getItem('SQ999:2026-12-01:JCL')===window.__snackSaved),'editing keeps the choice without changing the saved menu');
  await page.evaluate(()=>closeArchSub());
  check(errors.length===0,'no page errors '+errors.join('; '));console.log(n+' focused photo-export checks passed');
 }finally{if(browser)await browser.close();await server.stop()}
})().catch(e=>{console.error(e);process.exit(1)});
