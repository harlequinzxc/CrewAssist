// Earlier December roster regression: never retire an airborne leg by its departure date.
const { R, boot, APP } = require('./_harness');
const fs = require('fs');
const path = require('path');
(async () => {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const data = new Uint8Array(fs.readFileSync(path.join(__dirname, 'fixtures/Dec 2026 earlier.pdf')));
  const doc = await pdfjs.getDocument({ data, isEvalSupported:false, disableFontFace:true }).promise;
  const items = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i), text = await page.getTextContent();
    text.items.forEach(it => { if (it.str && it.str.trim()) items.push({str:it.str.trim(), x:it.transform[4], y:it.transform[5], page:i}); });
    await page.cleanup();
  }
  await doc.cleanup();
  const { w, d } = await boot(APP, { now:'2026-12-16T02:00:00+08:00', seed:x => {
    x.localStorage.setItem('crewAssist.profile', JSON.stringify({name:'Test Tan', gender:'M', rank:'FS'}));
    x.localStorage.setItem('crewAssist.spotMainDone','1');
  }});
  const parsed = w.rosterParse(items), real = parsed.flights.find(f => f.fn === '23' && f.dep === 'JFK');
  R.ok(!!real && real.ymd === '2026-12-14' && real.staRowYmd === '2026-12-16', 'real roster parses JFK departure and later arrival');
  w.upcomingRemember(parsed);
  const flight = w.upcomingList().find(f => f.fn === '23');
  R.ok(!!flight && w.upcomingList()[0].fn === '23', 'SQ23 stays ahead of the later SIN-KUL duty at 0200 SGT');
  R.eq(new Date(w.nfDepMs(flight)).toISOString(), '2026-12-15T03:05:00.000Z', 'JFK departure uses New York time');
  R.eq(new Date(w.nfArrMsZone(flight)).toISOString(), '2026-12-15T22:00:00.000Z', 'SIN arrival uses Singapore time');
  R.ok(!w.nfFlightEnded(flight, Date.parse('2026-12-15T21:59:59Z')), 'one second before landing is still active');
  R.ok(w.nfFlightEnded(flight, Date.parse('2026-12-15T22:00:00Z')), 'the flight retires exactly at scheduled arrival');
  const key = 'SQ23:2026-12-14:YCL';
  w.localStorage.setItem(key, 'saved-menu');
  w.nextFlightExpirySweep();
  R.eq(w.localStorage.getItem(key), 'saved-menu', 'sweep keeps saved menu while airborne');
  w.renderNextFlightCard();
  const card = d.getElementById('ca-nextflight-card');
  R.ok(!!card && card.textContent.includes('SQ 23') && card.textContent.includes('JFK') && card.textContent.includes('In the air'), 'main chat displays SQ23 in the air');
  const upcoming = JSON.parse(w.localStorage.getItem('crewAssist.upcoming'));
  Object.keys(upcoming).forEach(m => { upcoming[m] = upcoming[m].filter(f => f.fn !== '23'); });
  w.localStorage.setItem('crewAssist.upcoming', JSON.stringify(upcoming));
  R.ok(w.upcomingList().some(f => f.fn === '23'), 'airborne flight is restored from the complete roster if older code pruned it');
  w.nextFlightExpirySweep();
  R.ok(JSON.stringify(JSON.parse(w.localStorage.getItem('crewAssist.upcoming'))).includes('"fn":"23"'), 'recovered flight persists on sweep');
  const synthetic = {fn:'9', dep:'SIN', arr:'LAX', ymd:'2026-12-14', stdYmd:'2026-12-14', staYmd:'2026-12-14', std:'20:00', sta:'18:00'};
  R.eq(new Date(w.nfArrMsZone(synthetic)).toISOString(), '2026-12-15T02:00:00.000Z', 'same calendar date with earlier destination wall clock uses destination zone, not an extra day');
  const overnight = {fn:'8', dep:'SIN', arr:'KUL', ymd:'2026-12-14', stdYmd:'2026-12-14', staYmd:'2026-12-14', std:'23:30', sta:'00:30'};
  R.eq(new Date(w.nfArrMsZone(overnight)).toISOString(), '2026-12-14T16:30:00.000Z', 'true overnight arrival advances one day');
  const unknown = {...flight, arr:'ZZZ', staYmd:'2026-12-16'};
  R.eq(w.nfArrMsZone(unknown), null, 'unknown airport timezone is not guessed');
  R.ok(!w.nfFlightEnded(unknown, w.Date.now()), 'unknown arrival zone keeps the leg through recorded arrival date');
  const positioned = {...flight, fn:'987', pos:true};
  const noPosition = w.upcomingRestoreActive({}, w.Date.now());
  w.localStorage.setItem('crewAssist.allFlights', JSON.stringify({'2026-12':[positioned]}));
  R.eq(Object.keys(w.upcomingRestoreActive({}, w.Date.now())).length, 0, 'positioning is not restored as a working leg');
  R.ok(!!noPosition, 'restore tolerates empty upcoming store');
  w.localStorage.setItem('crewAssist.allFlights', JSON.stringify({'2026-12':[{...flight, pos:false, std:'25:30'}]}));
  R.eq(Object.keys(w.upcomingRestoreActive({}, w.Date.now())).length, 0, 'malformed departure is not restored');
  const savedLeg = {...flight, pos:false};
  const landed = await boot(APP, {now:'2026-12-16T06:00:00+08:00', seed:x => {
    x.localStorage.setItem('crewAssist.upcoming', JSON.stringify({'2026-12':[savedLeg]}));
    x.localStorage.setItem('crewAssist.allFlights', JSON.stringify({'2026-12':[savedLeg]}));
    x.localStorage.setItem(key, 'saved-menu');
  }});
  const retry = await boot(APP, {now:'2026-12-16T06:00:00+08:00', seed:x => {
    x.localStorage.setItem('crewAssist.upcoming', JSON.stringify({'2026-12':[savedLeg]}));
    x.localStorage.setItem('crewAssist.allFlights', JSON.stringify({'2026-12':[savedLeg]}));
    x.localStorage.setItem(key, 'saved-menu');
  }});
  const proto=retry.w.Storage.prototype,remove=proto.removeItem;
  proto.removeItem=function(k){if(k===key)throw Error('blocked');return remove.call(this,k)};
  try{retry.w.nextFlightExpirySweep()}finally{proto.removeItem=remove}
  R.eq(retry.w.localStorage.getItem(key),'saved-menu','refused expired-menu deletion does not crash the sweep');
  R.ok(JSON.stringify(retry.w.localStorage.getItem('crewAssist.upcoming')).includes('23'),'failed cleanup keeps its retry record');
  R.ok(!retry.w.upcomingList().some(f=>f.fn==='23'),'landed flight stays hidden while cleanup waits');
  proto.removeItem=function(k){if(k===key)return;return remove.call(this,k)};
  try{retry.w.nextFlightExpirySweep()}finally{proto.removeItem=remove}
  R.eq(retry.w.localStorage.getItem(key),'saved-menu','silently refused menu deletion is detected');
  R.ok(String(retry.w.localStorage.getItem('crewAssist.upcoming')).includes('23'),'silent failure keeps the retry record');
  retry.w.nextFlightExpirySweep();
  R.eq(retry.w.localStorage.getItem(key),null,'next sweep retries expired-menu deletion');
  R.ok(!String(retry.w.localStorage.getItem('crewAssist.upcoming')).includes('23'),'successful retry retires the stored flight');
  retry.w.close();
  landed.w.nextFlightExpirySweep();
  R.ok(!landed.w.upcomingList().some(f => f.fn === '23'), 'landed flight is not reintroduced by recovery');
  R.eq(landed.w.localStorage.getItem(key), null, 'menu retires at the scheduled arrival');
  process.exit(R.done() ? 1 : 0);
})();
