// Pure roster grouping and saved-entry identity retain their original contract.
const {R,boot,APP}=require('./_harness'),fs=require('fs'),path=require('path'),vm=require('vm');
(async()=>{const ctx={};vm.createContext(ctx);vm.runInContext(fs.readFileSync(path.resolve(__dirname,'..','roster-matching-v1.js'),'utf8'),ctx);
const sector=(fn,dep,arr,day,std,sta)=>({fn,dep,arr,depDate:day,arrDate:day,stdHm:std,staHm:sta,ftHm:'01:00'});
const a=sector('1','SIN','KUL','2026-10-01','08:00','09:00'),b=sector('2','KUL','SIN','2026-10-01','12:00','13:00');
const trips=ctx.rosterChainTrips([a,b]);R.eq(trips.length,1,'round trip makes one duty');R.ok(trips[0].ok&&trips[0].type==='Turnaround','three-hour stop remains a turnaround');R.eq(trips[0].stations[0].code,'KUL','overseas station is retained');
const incomplete=ctx.rosterChainTrips([a]);R.ok(!incomplete[0].ok&&incomplete[0].reason.includes('does not return'),'unfinished trip remains flagged');
R.eq(ctx.archiveSignature({monthKey:'2026-10',sectorDate:'2026-10-01',flightType:'Turnaround',stationDisplay:'KUL'}),'2026-10|2026-10-01|Turnaround|KUL','saved-entry identity remains unchanged');
const {w}=await boot(APP);R.eq(w.rosterChainTrips([a,b])[0].stations[0].code,'KUL','app loads roster grouping');w.close();process.exitCode=R.done()?1:0;
})().catch(e=>{console.error(e);process.exitCode=1});
