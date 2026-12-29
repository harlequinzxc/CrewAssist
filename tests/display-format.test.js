// Display-only helpers keep their existing spelling and edge-case behaviour.
const {R,boot,APP}=require('./_harness');
const fs=require('fs'),path=require('path'),vm=require('vm');
(async()=>{
 const ctx={};vm.createContext(ctx);vm.runInContext(fs.readFileSync(path.resolve(__dirname,'..','display-format-v1.js'),'utf8'),ctx);
 for(const [input,want] of [[0,'$0.00'],[12.5,'$12.50'],[1234567.89,'$1,234,567.89'],[-250.5,'-$250.50'],[NaN,'$0.00'],[Infinity,'$0.00'],['12.34','$12.34']]) R.eq(ctx.formatMoney(input),want,'money '+String(input));
 for(const [input,want] of [[0,'0H 00M'],[1.5,'1H 30M'],[1.999,'2H 00M'],[13.25,'13H 15M']]) R.eq(ctx.formatHoursHM(input),want,'hours '+input);
 for(const [input,want] of [[0,'0h'],[61,'1h 1m'],[90,'1h 30m'],[119.6,'2h']]) R.eq(ctx.archWorkFmt(input),want,'work '+input);
 const {w}=await boot(APP);R.eq(w.formatMoney(1234.5),'$1,234.50','app loads extracted money formatter');R.eq(w.formatHoursHM(1.5),'1H 30M','app loads extracted duration formatter');w.close();process.exitCode=R.done()?1:0;
})().catch(e=>{console.error(e);process.exitCode=1});
