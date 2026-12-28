const {boot,APP,R,wait}=require('./_harness');
(async()=>{const {w,d}=await boot(APP,{});
 const ls=w.localStorage;
 ls.setItem('crewAssist.profile',JSON.stringify({name:'Old',rank:'FS'}));ls.setItem('crewAssist.archive',JSON.stringify([{id:'old',amount:20}]));ls.setItem('crewAssist.dutyDays',JSON.stringify({'2026-12':[]}));ls.setItem('other.app','preserve');
 const before={profile:ls.getItem('crewAssist.profile'),archive:ls.getItem('crewAssist.archive'),duty:ls.getItem('crewAssist.dutyDays')};
 let warning='',exported=false;const oldAlert=w.appAlert,oldExport=w.exportFile;w.appAlert=m=>{warning=String(m);return Promise.resolve()};w.exportFile=async()=>{exported=true;return 'backup.json'};
 const readProto=Object.getPrototypeOf(ls),oldGet=readProto.getItem;readProto.getItem=function(k){if(k==='crewAssist.archive')throw Error('blocked');return oldGet.call(this,k)};
 let exportedResult;try{exportedResult=await w.exportFullBackup()}finally{readProto.getItem=oldGet}
 R.ok(exportedResult===false && !exported && warning.includes('could not read'),'unreadable storage prevents backup success and explains the failure');
 R.eq(ls.getItem('crewAssist.lastBackupAt'),null,'unreadable backup never stamps a successful backup');
 warning='';w.exportFile=async()=>{throw Error('blocked')};exportedResult=await w.exportFullBackup();
 R.ok(exportedResult===false && warning.includes('could not be exported'),'failed delivery warns instead of claiming a backup');
 R.eq(ls.getItem('crewAssist.lastBackupAt'),null,'failed backup delivery does not stamp success');w.appAlert=oldAlert;w.exportFile=oldExport;

 w.__bad={'crewAssist.profile':{name:'New'},'crewAssist.archive':{not:'an array'}};
 let bad=w.applyFullBackupData(w.__bad);R.ok(!bad.ok&&bad.recovered,'invalid backup is rejected');R.eq(ls.getItem('crewAssist.profile'),before.profile,'invalid backup leaves profile unchanged');R.eq(ls.getItem('crewAssist.archive'),before.archive,'invalid backup leaves earnings unchanged');
 R.ok(!w.applyFullBackupData({}).ok,'empty full backup is rejected');
 R.ok(!w.applyFullBackupData({'crewAssist.dutyDays':{'2026-12':'bad'}}).ok,'invalid roster month is rejected');
 const target={'crewAssist.profile':{name:'New',rank:'LS'},'crewAssist.archive':[{id:'new',amount:99}]};w.__target=target;
 const proto=Object.getPrototypeOf(ls),original=proto.setItem;let failed=false;
 proto.setItem=function(k,v){if(k==='crewAssist.archive' && String(v).includes('"new"')&&!failed){failed=true;throw new Error('quota')}return original.call(this,k,v)};
 let result=w.applyFullBackupData(target);proto.setItem=original;
 R.ok(!result.ok&&result.recovered,'a failed restore reports that the rollback succeeded');
 R.eq(ls.getItem('crewAssist.profile'),before.profile,'rollback restores profile');R.eq(ls.getItem('crewAssist.archive'),before.archive,'rollback restores earnings');R.eq(ls.getItem('crewAssist.dutyDays'),before.duty,'rollback restores keys absent from new file');R.eq(ls.getItem('other.app'),'preserve','other app keys remain untouched');
 let attempts=0;proto.setItem=function(){attempts++;throw new Error('storage blocked')};result=w.applyFullBackupData(target);proto.setItem=original;
 R.ok(!result.ok&&!result.recovered&&attempts>0,'persistent write failure is reported as incomplete rollback');
 R.eq(result.recovery.data['crewAssist.profile'].name,'Old','recovery backup contains original profile');R.eq(result.recovery.data['crewAssist.archive'][0].id,'old','recovery backup contains original earnings');
 R.ok(w.applyFullBackupData(result.recovery.data).ok,'emergency backup restores once storage works');R.eq(ls.getItem('crewAssist.archive'),before.archive,'emergency backup restores old earnings');
 R.ok(w.applyFullBackupData(target).ok,'valid restore verifies and succeeds');R.eq(JSON.parse(ls.getItem('crewAssist.profile')).name,'New','valid restore replaces profile');R.eq(ls.getItem('crewAssist.dutyDays'),null,'valid restore clears absent backup keys');R.eq(ls.getItem('other.app'),'preserve','valid restore leaves unrelated keys');
 w.backupRestoreRead('invalid.json',JSON.stringify({app:'CrewAssist',v:1,data:w.__bad}));await wait(80);
 R.ok(d.getElementById('app-dialog-msg').textContent.includes('Nothing was changed'),'invalid backup displays an honest warning');
 d.getElementById('app-dialog-ok').click();await wait(40);
 // The real restore door must not reload after an unrecoverable storage error,
 // and must leave a visible way to save the in-memory emergency file.
 w.eval(`appConfirm=()=>Promise.resolve(true); appAlert=(m)=>{window.__restoreMessage=m;}; exportFile=async(b,n)=>{window.__recoveryName=n;return n;};`);
 proto.setItem=function(){throw new Error('storage blocked')};
 w.restoreFullBackup({app:'CrewAssist',v:1,data:target},{fromOnboarding:true});await wait(100);proto.setItem=original;
 R.ok(String(w.__restoreMessage).includes('could not be fully recovered'),'unrecoverable error is reported clearly');
 R.ok(!!d.getElementById('ca-restore-recovery'),'recovery button stays available on screen');
 d.getElementById('ca-restore-recovery').click();await wait(30);
 R.eq(w.__recoveryName,'crewassist-recovery.json','recovery button offers a backup file');
 R.eq(w.__caRestoreRecovery.data['crewAssist.profile'].name,'New','recovery file retains the original device data');
 w.close();process.exitCode=R.done()?1:0;
})().catch(e=>{console.error(e);process.exitCode=1});
