// Existing parsers intentionally have different acceptance and failure rules.
const {R,boot,APP}=require('./_harness'),fs=require('fs'),path=require('path'),vm=require('vm');
(async()=>{const ctx={};vm.createContext(ctx);vm.runInContext(fs.readFileSync(path.resolve(__dirname,'..','input-parsing-v1.js'),'utf8'),ctx);
for(const [input,want] of [['01:30',1.5],['0130',1.5],['00:00',null],['01:60',null],['bad',null],['99:59',99+59/60]])R.eq(ctx.parseDuration(input),want,'duration '+input);
for(const [input,want] of [['1:30',90],['01:30',90],['01:99',159],['0130',null],['',null]])R.eq(ctx.parseHmToMinutes(input),want,'clock '+input);
for(const [input,want] of [['sq0802','802'],[' SIA 005A ','5'],['SQ0','0'],['x',''],['12345','']])R.eq(ctx.normSqFlight(input),want,'flight '+input);
const {w}=await boot(APP);R.eq(w.parseDuration('01:30'),1.5,'app loads duration parser');R.eq(w.normSqFlight('SQ 0802'),'802','app loads flight parser');w.close();process.exitCode=R.done()?1:0;
})().catch(e=>{console.error(e);process.exitCode=1});
