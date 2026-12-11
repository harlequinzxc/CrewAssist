// Owner's updated December and January PDFs through import, calculation and review.
const { R, boot, wait, APP } = require('./_harness');
const fs = require('fs');
const path = require('path');
(async () => {
  const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
  for (const [file, month] of [['Dec 2026.pdf', '2026-12'], ['Jan 2027.pdf', '2027-01']]) {
    const bytes = new Uint8Array(fs.readFileSync(path.join(__dirname, '../docs/_reference_rosters', file)));
    const pdf = await pdfjs.getDocument({ data: bytes, isEvalSupported: false, disableFontFace: true }).promise;
    const items = [];
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i), text = await page.getTextContent();
      text.items.forEach(it => { if (it.str && it.str.trim()) items.push({ str: it.str.trim(), x: it.transform[4], y: it.transform[5], page: i }); });
      await page.cleanup();
    }
    await pdf.cleanup();
    const { w, d } = await boot(APP, { now: '2026-11-20T12:00:00+08:00' });
    const saved = [{ id:'removed-test', monthKey:month, sectorDate:month+'-28', flightType:'Layover', stationDisplay:'ZZZ', amount:123 },
      { id:'manual-test', monthKey:month, sectorDate:month+'-29', flightType:'Layover', stationDisplay:'MAN', amount:100 }];
    w.localStorage.setItem('crewAssist.archive', JSON.stringify(saved));
    w.rosterReadPdf = async () => items;
    await w.handleRosterFiles([{ name:file, type:'application/pdf' }]);
    const bubble = d.getElementById('chat-container').lastElementChild;
    R.ok(!!bubble.querySelector('.roster-calc-all-btn'), file + ': imported through picker pipeline');
    R.ok(bubble.textContent.includes('Saved earnings may be out of date'), file + ': warns of existing earnings');
    bubble.querySelector('.roster-calc-all-btn').click();
    for (let i = 0; i < 200 && d.getElementById('btn-results-action').classList.contains('hidden'); i++) await wait(50);
    const save = d.getElementById('btn-results-action');
    R.ok(!save.classList.contains('hidden'), file + ': calculated results are ready');
    save.click(); await wait(50);
    const rev = d.getElementById('ca-save-review');
    R.ok(!!rev, file + ': save opens review');
    const choices = rev ? rev.querySelectorAll('[data-archive-remove]') : [];
    R.eq(choices.length, 2, file + ': both ambiguous old entries offered unchecked');
    if (choices.length === 2) {
      R.ok(!choices[0].checked && !choices[1].checked, file + ': nothing selected by default');
      choices[0].checked = true;
      rev.querySelector('#ca-save-confirm').click(); await wait(50);
      const after = JSON.parse(w.localStorage.getItem('crewAssist.archive'));
      R.ok(!after.some(e => e.id === 'removed-test') && after.some(e => e.id === 'manual-test') && after.length > 1, file + ': selection removed, manual and calculated entries retained');
      R.eq(after.reduce((n, e) => n + w.archAfterHours(e).filter(m => m.kind === 'report').length, 0), month === '2026-12' ? 2 : 1, file + ': real imported report times match saved earnings');
      const qualifying = after.find(e => w.archAfterHours(e).length);
      if (qualifying) { w.openArchEntry(qualifying.id); R.ok(d.getElementById('ca-arch-sub-body').textContent.includes('After-hours Transport'), file + ': saved real-roster trip displays the transport breakdown'); }
      else R.ok(false, file + ': a qualifying saved trip exists');
      d.querySelector('#ca-arch-toast .ca-toast-undo').click(); await wait(50);
      R.eq(w.localStorage.getItem('crewAssist.archive'), JSON.stringify(saved), file + ': undo restores exact original earnings');
    }
    w.close();
  }
  process.exit(R.done() ? 1 : 0);
})();
