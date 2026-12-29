// Compare test-only snapshot replay with real roster-prefilled cards.
// Fixtures remain local; no personal roster data is emitted or copied to output.
const assert=require('assert'),fs=require('fs'),path=require('path');
const {boot,wait,APP}=require('./_harness');
const {capture,restore}=require('./helpers/calculator-snapshot-prototype');
(async()=>{
 const pdfjs=await import('pdfjs-dist/legacy/build/pdf.mjs');
 const source=await boot(APP,{now:'2026-09-20T12:00:00+08:00'}),target=await boot(APP,{now:'2026-09-20T12:00:00+08:00'});
 const norm=x=>JSON.stringify(x,(k,v)=>k==='id'||k==='savedAt'?undefined:v);let count=0;
 try{
  await wait(100);for(const x of [source,target]){x.w.localStorage.setItem('crewAssist.profile',JSON.stringify({name:'Fixture',gender:'M',rank:'FS',firstSoloYMD:'2000-01-01'}));x.w.initData();}
  for(const name of ['Dec 2026.pdf','Jan 2027.pdf','Feb 2027.pdf']){
   const data=new Uint8Array(fs.readFileSync(path.join(__dirname,'../docs/_reference_rosters',name)));
   const pdf=await pdfjs.getDocument({data,isEvalSupported:false,disableFontFace:true}).promise;const items=[];
   for(let page=1;page<=pdf.numPages;page++){const tc=await (await pdf.getPage(page)).getTextContent();for(const it of tc.items)if(it.str&&it.str.trim())items.push({str:it.str.trim(),x:it.transform[4],y:it.transform[5],page});}
   const parsed=source.w.rosterParse(items),batch={ids:[],built:false};
   await new Promise(resolve=>source.w.rosterBuildCards(parsed,batch,true,resolve));
   assert(batch.ids.length>0,name+': no complete roster trips built');
   for(const entry of batch.ids){
    const newId=await new Promise(resolve=>target.w.renderCalculatorCard('both',resolve));
    const snapshot=JSON.parse(JSON.stringify(capture(source.w,entry.id,'both')));restore(target.w,newId,snapshot);
    assert.deepStrictEqual(capture(target.w,newId,'both'),snapshot,name+': snapshot could not be replayed');
    assert.equal(norm(target.w.computeCardResults(newId,'both')),norm(source.w.computeCardResults(entry.id,'both')),name+': roster result differs');count++;
   }
  }
  console.log(count+' roster-prefilled calculator snapshot comparisons passed across three reference months');
 }finally{source.w.close();target.w.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
