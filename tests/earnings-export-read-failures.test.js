// Earnings-only exports must not offer an empty or partial file on read failure.
const {boot,APP,R}=require('./_harness');
(async()=>{
 const {w}=await boot(APP),ls=w.localStorage,p=w.Storage.prototype,get=p.getItem,key='crewAssist.archive';
 const old=JSON.stringify([{id:'old',monthKey:'2026-09',sectorDate:'2026-09-01',flightType:'Layover',stationDisplay:'LHR',amount:55}]);
 let alerts=[],files=[];w.appAlert=m=>{alerts.push(String(m));return Promise.resolve()};w.archShareOrDownload=(blob,name)=>files.push({blob,name});w.closeArchSub=()=>{};
 try{
  for(const kind of ['json','csv']) for(const mode of ['read-error','corrupt','wrong-shape','empty']){
   ls.setItem(key,mode==='corrupt'?'{broken':mode==='wrong-shape'?'{}':mode==='empty'?'':old);const before=get.call(ls,key);alerts=[];files=[];let hit=false;
   if(mode==='read-error')p.getItem=function(k){if(k===key&&!hit){hit=true;throw Error('unavailable')}return get.call(this,k)};
   try{w.archDoExport(kind)}finally{p.getItem=get}
   R.ok((mode!=='read-error'||hit)&&files.length===0&&alerts.some(x=>x.includes('No earnings file was exported')),`${kind} ${mode} refuses misleading export and warns`);
   R.eq(get.call(ls,key),before,`${kind} ${mode} preserves original bytes`);
  }
  ls.setItem(key,old);alerts=[];files=[];w.archDoExport('json');w.archDoExport('csv');
  R.ok(files.length===2 && files[0].name.endsWith('.json') && files[1].name.endsWith('.csv') && !alerts.length,'successful JSON and CSV exports remain available');
  R.eq(ls.getItem(key),old,'normal exports do not change saved earnings');
  const readBlob=blob=>new Promise((resolve,reject)=>{const reader=new w.FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsText(blob)});
  R.ok(JSON.parse(await readBlob(files[0].blob)).some(x=>x.id==='old') && (await readBlob(files[1].blob)).includes('LHR'),'both export formats contain the selected saved entry');
  let reads=0;files=[];p.getItem=function(k){if(k===key && ++reads>1)throw Error('second read fails');return get.call(this,k)};
  try{w.archDoExport('json')}finally{p.getItem=get}
  R.ok(reads===1 && files.length===1 && JSON.parse(await readBlob(files[0].blob)).some(x=>x.id==='old'),'filter and filename share one checked archive snapshot');
 }finally{p.getItem=get;w.close()}
 process.exit(R.done()?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
