// The independently loaded, pure date formatter retains the legacy output.
const {R,boot,APP}=require('./_harness');
const fs=require('fs'),path=require('path'),vm=require('vm');
(async()=>{
 const helper=fs.readFileSync(path.resolve(__dirname,'..','lma-date-format-v1.js'),'utf8');
 const ctx={};vm.createContext(ctx);vm.runInContext(helper,ctx);
 for(const [y,m,d,want] of [[2026,0,1,'01 Jan 26'],[2024,1,29,'29 Feb 24'],[2027,11,31,'31 Dec 27'],[2000,8,9,'09 Sep 00']])
  R.eq(ctx.formatLmaDay(new Date(y,m,d,12)),want,'standalone formatter '+want);
 const {w}=await boot(APP);R.eq(w.formatLmaDay(new w.Date(2026,9,6,12)),'06 Oct 26','app loads the same helper before its inline scripts');
 w.close();process.exitCode=R.done()?1:0;
})().catch(e=>{console.error(e);process.exitCode=1});
