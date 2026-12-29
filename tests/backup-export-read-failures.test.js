// Backup export must not claim success or produce a partial file after a read error.
const {boot,APP,R}=require('./_harness');
const fs=require('fs'),vm=require('vm');
(async()=>{
 const {w}=await boot(APP),ls=w.localStorage,p=w.Storage.prototype,get=p.getItem;
 const match=fs.readFileSync(APP,'utf8').match(/const BACKUP_KEYS\s*=\s*(\[[^\]]+\]);/);
 if(!match)throw Error('Backup keys not found');const keys=Array.from(vm.runInNewContext(match[1]));
 let warnings=[],exports=0;w.appAlert=m=>{warnings.push(String(m));return Promise.resolve()};w.archToast=()=>{};w.exportFile=async()=>{exports++;return true};
 try{
  keys.forEach((key,i)=>ls.setItem(key,JSON.stringify({fixture:i})));
  ls.setItem('crewAssist.lastBackupAt','123');ls.setItem('other.app','untouched');
  const before=Object.fromEntries(keys.map(k=>[k,get.call(ls,k)]));
  for(const key of keys){
   let injected=false;warnings=[];exports=0;p.getItem=function(k){if(k===key&&!injected){injected=true;throw Error('read failed')}return get.call(this,k)};
   let result;try{result=await w.exportFullBackup()}finally{p.getItem=get}
   R.ok(injected && result===false && exports===0,`${key}: failed read never exports a partial backup`);
   R.ok(warnings.some(x=>x.includes('No backup was exported')),`${key}: read failure warns`);
   R.ok(keys.every(k=>get.call(ls,k)===before[k]) && ls.getItem('other.app')==='untouched' && ls.getItem('crewAssist.lastBackupAt')==='123',`${key}: read failure leaves device data and backup timestamp unchanged`);
  }
  warnings=[];exports=0;const backup=w.buildFullBackup();
  R.ok(keys.every(k=>Object.prototype.hasOwnProperty.call(backup.data,k)),'normal backup includes all seeded keys');
  R.ok(await w.exportFullBackup() && exports===1 && !warnings.length,'normal export remains available');
  ls.removeItem(keys[0]);R.ok(!Object.prototype.hasOwnProperty.call(w.buildFullBackup().data,keys[0]),'genuinely absent keys stay absent');
 }finally{p.getItem=get;w.close()}
 process.exit(R.done()?1:0);
})().catch(e=>{console.error(e);process.exit(1)});
