// Rank comparisons are read-only; roster-grouped airport changes remain one duty.
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const { boot, APP } = require('./_harness');
(async () => {
  const { w, d } = await boot(APP, {});
  const pdf = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const doc = await pdf.getDocument({ data: new Uint8Array(fs.readFileSync(path.join(__dirname, '../docs/_reference_rosters/Dec 2026.pdf'))), isEvalSupported: false, disableFontFace: true }).promise;
  const items = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const tc = await (await doc.getPage(p)).getTextContent();
    tc.items.forEach(i => { if (i.str && i.str.trim()) items.push({ str: i.str.trim(), x: i.transform[4], y: i.transform[5], page: p }); });
  }
  const parsed = w.rosterParse(items);
  // Cache an empty result before import, as on an already-open calendar.
  assert.equal(w.rcDutyLegs('2026-12-26').length, 0);
  w.upcomingRemember(parsed);
  const day = w.loadDutyDays()['2026-12'].find(x => x.ymd === '2026-12-27');
  assert.equal(w.rcDutyLegs(day.dkey).length, 2);
  assert(w.rosterCalDayRow(day, true).includes('9212'));
  const flights = [
    {fn:'A',dep:'SIN',arr:'AAA',ymd:'2027-03-01',stdYmd:'2027-03-01',staYmd:'2027-03-01',pos:true},
    {fn:'B',dep:'BBB',arr:'SIN',ymd:'2027-03-02',stdYmd:'2027-03-02',staYmd:'2027-03-02',pos:false}
  ];
  const days = [
    {ymd:'2027-03-01',kind:'fly',dkey:'2027-03-01',fns:['A']},
    {ymd:'2027-03-02',kind:'fly',dkey:'2027-03-01',fns:['B']}
  ];
  w.localStorage.setItem('crewAssist.dutyDays',JSON.stringify({'2027-03':days}));
  assert.equal(w.rosterCalDutyFlights('2027-03-01',flights).length,2);
  days[1].dkey='2027-03-02';
  w.localStorage.setItem('crewAssist.dutyDays',JSON.stringify({'2027-03':days}));
  assert.equal(w.rosterCalDutyFlights('2027-03-01',flights).length,1);
  const entry={id:'compare',sectorDate:'2026-12-26',monthKey:'2026-12',amount:100,detail:{type:'Layover',sectorCount:1,rankRate:13.5,ifaTotal:27,lmaTotal:30,bonusAmount:0,grandTotal:57,sectors:[{fn:'123',ftHm:'2H 00M',sdpHm:'4H 30M',mult:1,amount:27}],stations:[]}};
  w.localStorage.setItem('crewAssist.archive',JSON.stringify([entry]));
  const before=w.localStorage.getItem('crewAssist.archive');
  w.openArchEntry('compare');
  const button=d.getElementById('ca-rank-compare-btn'); assert(button); button.click();
  const select=d.getElementById('ca-rank-compare-select'); select.value='LS'; select.dispatchEvent(new w.Event('change'));
  const cmp=w.archRankComparison(entry);
  assert.equal(d.getElementById('ca-rank-compare-total').textContent,w.formatMoney(2*cmp.rates.LS+30));
  assert.equal(w.localStorage.getItem('crewAssist.archive'),before);
  const multi={...entry,detail:{...entry.detail,sectorCount:2,bonusAmount:90,lmaTotal:25,sectors:[{ftHm:'2H 30M',mult:1.5},{ftHm:'1H 15M',mult:0.75}]}};
  const multiCmp=w.archRankComparison(multi);
  assert.equal(multiCmp.weightedHours,2.5*1.5+1.25*0.75);
  assert.equal(multiCmp.fixed,115);
  assert.equal(w.archRankComparison({...entry,sectorDate:''}),null);
  assert.equal(w.archRankComparison({...entry,detail:{...entry.detail,sectorCount:2}}),null);
  assert.equal(w.archRankComparison({...entry,detail:{...entry.detail,sectors:[{mult:1}]}}),null);
  w.close(); console.log('Rank and duty regression passed');
})().catch(e => { console.error(e); process.exitCode=1; });
