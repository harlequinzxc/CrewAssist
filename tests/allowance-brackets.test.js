// Pure lookup is identical at boundaries and does not mutate custom rates.
const {R,boot,APP}=require('./_harness'),fs=require('fs'),path=require('path'),vm=require('vm');
(async()=>{const ctx={};vm.createContext(ctx);vm.runInContext(fs.readFileSync(path.resolve(__dirname,'..','allowance-brackets-v1.js'),'utf8'),ctx);
const brackets=[{maxHours:null,multiplier:3},{maxHours:8,multiplier:2},{maxHours:4,multiplier:1.5}],before=JSON.stringify(brackets);
for(const [hours,want] of [[0,1.5],[4,1.5],[4.0001,2],[8,2],[8.0001,3],['3',1.5]])R.eq(ctx.getBracketMultiplier(brackets,hours),want,'bracket '+hours);
R.eq(JSON.stringify(brackets),before,'input bracket order is not mutated');R.eq(ctx.getBracketMultiplier([],5),1,'no matching bracket keeps existing fallback');
const {w}=await boot(APP);R.eq(w.getBracketMultiplier(brackets,8),2,'app uses extracted lookup');w.close();process.exitCode=R.done()?1:0;
})().catch(e=>{console.error(e);process.exitCode=1});
