// Roster PDF import: parser (columns/rows/echo merge/trip chaining), the confirm
// bubble, and card prefill. All rosters here are SYNTHETIC — they mirror the
// real generator's rotated-table geometry (x = row axis, y = column axis,
// 22pt row pitch) but contain no real personal data.
const H = require('./_harness');
const { R, boot, wait, APP } = H;

// --- synthetic geometry mirroring the real Crew Roster Report ---
const Y = { date: 25, day: 65, fn: 90, sector: 135, std: 359, sta: 389, ft: 421 };
const mk = (str, x, y, page = 1) => ({ str, x, y, page });

function buildRoster(rows, page2From = Infinity) {
  const items = [];
  const hdr = (page) => {
    const p = page;
    items.push(mk('Start', 150, 27, p), mk('Date', 161, 26.5, p));
    items.push(mk('Day', 150, Y.day, p));
    items.push(mk('Flight', 150, 94, p), mk('Number', 161, Y.fn, p));
    items.push(mk('Sector', 150, 138, p));
    items.push(mk('Duty', 150, 209, p));
    items.push(mk('Rpt', 150, 330, p), mk('STD', 150, Y.std, p), mk('STA', 150, Y.sta, p));
    items.push(mk('Flight', 150, Y.ft, p), mk('Time', 150, Y.ft + 0.3, p));
  };
  hdr(1);
  // junk that must be ignored: personal header line and From--To dates
  items.push(mk('From', 62, 317), mk('01Jul26', 62, 365.5), mk('--', 62, 415), mk('31Jul26', 62, 430.5));
  items.push(mk('Personal Details', 62, 60), mk('Roster Some Name', 80, 60), mk('350,737,777', 128, 130));
  rows.forEach((r, i) => {
    const page = i >= page2From ? 2 : 1;
    if (page === 2 && i === page2From) hdr(2);
    const x = 180 + (i % page2From) * 22;
    if (r.date) items.push(mk(r.date, x, Y.date, page));
    if (r.day) items.push(mk(r.day, x, Y.day, page));
    if (r.fn) items.push(mk(r.fn, x, r.fny != null ? r.fny : Y.fn, page));
    if (r.sector) items.push(mk(r.sector, x, r.secy != null ? r.secy : Y.sector, page));
    if (r.std) items.push(mk(r.std, x, Y.std, page));
    if (r.sta) items.push(mk(r.sta, x, Y.sta, page));
    if (r.ft) items.push(mk(r.ft, x, Y.ft, page));
    if (r.duty) items.push(mk(r.duty, x, 209.2, page));
  });
  return items;
}

// One rich synthetic month: layover with split overnight flight + echo,
// 4-sector shuttle day, same-day turnaround, overnight turnaround (CCU-style),
// 4-sector US layover with an echo, repeated flight number later in the month,
// and an open-ended trip at month end.
const MONTH = [
  { date: '01Jul26', day: 'Wed' },
  { fn: 'SQ 442', sector: 'SIN-KTM', std: '1914', sta: '2155', ft: '04:56' },
  { date: '02Jul26', day: 'Thu' },
  { fn: 'SQ 441', sector: 'KTM-SIN', std: '2259', ft: '05:15' },          // op: STD only
  { date: '03Jul26', day: 'Fri' },
  { fn: 'SQ 441', sector: 'KTM-SIN', sta: '0629' },                        // echo: STA only
  { date: '04Jul26', day: 'Sat', duty: 'ATDO' },
  { date: '22Jul26', day: 'Wed' },
  { fn: 'SQ 740', sector: 'SIN-HKT', std: '1912', sta: '2000', ft: '01:48' },
  { fn: 'SQ 739', sector: 'HKT-SIN', std: '2048', sta: '2340', ft: '01:52' },
  { date: '24Jul26', day: 'Fri' },
  { fn: 'SQ 134', sector: 'SIN-PEN', std: '0937', sta: '1102', ft: '01:25' },
  { fn: 'SQ 133', sector: 'PEN-SIN', std: '1153', sta: '1321', ft: '01:28' },
  { fn: 'SQ 138', sector: 'SIN-PEN', std: '1553', sta: '1719', ft: '01:26' },
  { fn: 'SQ 137', sector: 'PEN-SIN', std: '1809', sta: '1946', ft: '01:37' },
  { date: '25Jul26', day: 'Sat' },
  { fn: 'SQ 516', sector: 'SIN-CCU', std: '2040', sta: '2235', ft: '04:25' },
  { fn: 'SQ 517', sector: 'CCU-SIN', std: '2330', sta: '0430', ft: '04:30' }, // overnight T/A, STA<STD
  { date: '05Sep26', day: 'Sat' },
  { fn: 'SQ 12', sector: 'SIN-NRT', std: '0933', sta: '1727', ft: '06:54' },
  { date: '06Sep26', day: 'Sun' },
  { fn: 'SQ 12', sector: 'NRT-LAX', std: '1848', sta: '1259', ft: '10:11' },
  { date: '08Sep26', day: 'Tue' },
  { fn: 'SQ 11', sector: 'LAX-NRT', std: '1414', sta: '1703', ft: '10:49' },
  { date: '11Sep26', day: 'Fri' },
  { fn: 'SQ 11', sector: 'NRT-SIN', std: '1908', ft: '06:51' },            // op
  { date: '12Sep26', day: 'Sat' },
  { fn: 'SQ 11', sector: 'NRT-SIN', sta: '0059' },                          // echo
  { date: '10Aug26', day: 'Mon' },
  { fn: 'SQ 134', sector: 'SIN-PEN', std: '0800', sta: '0915', ft: '01:25' }, // repeat: own full times
  { fn: 'SQ 133', sector: 'PEN-SIN', std: '1000', sta: '1125', ft: '01:25' },
  { date: '31Oct26', day: 'Sat' },
  { fn: 'SQ 504', sector: 'SIN-AMD', std: '1840', sta: '2150', ft: '05:40' } // open-ended
];

(async () => {
  // ---- parser: full synthetic month ----
  {
    const { w } = await boot(APP);
    const r = w.rosterParse(buildRoster(MONTH));
    const ok = r.trips.filter(t => t.ok);
    const flagged = r.trips.filter(t => !t.ok);
    R.eq(r.monthLabel, '2026-07', 'month label from first date anchor');
    R.eq(ok.length, 6, 'six buildable trips');
    R.eq(flagged.length, 1, 'one flagged trip');
    R.ok(/does not return to Singapore/.test(flagged[0].reason), 'open-ended trip flagged honestly');

    const ktm = ok[0];
    R.eq(ktm.type, 'Layover', 'KTM trip classified Layover');
    R.eq(ktm.sectors[1].staHm, '06:29', 'echo row merged its STA');
    R.eq(ktm.sectors[1].arrDate, '2026-07-03', 'echo row date became arrival date');
    R.eq(ktm.stations.length, 1, 'KTM trip has one station');
    R.eq(ktm.stations[0].code, 'KTM', 'station code');
    R.eq(ktm.stations[0].inTime, '21:55', 'station in time = inbound STA');
    R.eq(ktm.stations[0].outTime, '22:59', 'station out time = outbound STD');

    const hkt = ok[1];
    R.eq(hkt.type, 'Turnaround', 'same-day pair is a Turnaround');

    const pen = ok[2];
    R.eq(pen.sectors.length, 4, 'two same-day pairs merged into one 4-sector day');
    R.eq(pen.type, 'Turnaround', '4-sector shuttle day is a Turnaround');

    const ccu = ok[3];
    R.eq(ccu.type, 'Turnaround', 'overnight ground (55min) is still a Turnaround');
    R.eq(ccu.sectors[1].arrDate, '2026-07-26', 'STA < STD on same row rolls arrival date +1');

    const us = ok[4];
    R.eq(us.sectors.length, 4, 'US trip has 4 sectors');
    R.eq(us.type, 'Layover', 'US trip is a Layover');
    R.eq(us.stations.map(s => s.code).join(','), 'NRT,LAX,NRT', 'three distinct layover stops kept separate');
    R.eq(us.stations[1].inDate, '2026-09-07', 'LAX in date = next-day arrival of NRT-LAX');

    const rep = ok[5];
    R.eq(rep.sectors[0].stdHm, '08:00', 'repeated flight later in month parsed as its own operation');
    R.eq(r.flights.length, 17, '17 operating flights (echoes never double-counted)');
    R.ok(r.skippedDays >= 1, 'non-flying day counted');
  }

  // ---- parser: mid-column splits and junk must not change the answer ----
  {
    const { w } = await boot(APP);
    const clean = w.rosterParse(buildRoster(MONTH));
    // shift several sector/fn values a few points off-column (the real
    // generator does this mid-table) and re-run
    const split = buildRoster(MONTH.map((row, i) => (i % 3 === 0 && row.sector) ? { ...row, secy: Y.sector - 4.5, fny: Y.fn + 3.2 } : row));
    const messy = w.rosterParse(split);
    R.eq(messy.trips.length, clean.trips.length, 'column splits do not change trip count');
    R.eq(messy.flights.length, clean.flights.length, 'column splits do not lose flights');
    R.eq(JSON.stringify(messy.trips.map(t => t.sectors.map(s => s.dep + s.arr))), JSON.stringify(clean.trips.map(t => t.sectors.map(s => s.dep + s.arr))), 'identical routes despite splits');
  }

  // ---- parser: not a roster ----
  {
    const { w } = await boot(APP);
    const junk = w.rosterParse([
      mk('Inflight Menu', 100, 100), mk('Main Course', 100, 130), mk('Chicken Rice', 100, 160),
      mk('SQ', 100, 200), mk('2026', 100, 230), mk('From', 62, 317), mk('01Jul26', 62, 365)
    ]);
    R.eq(junk.flights.length, 0, 'menu-like PDF yields no flights');
  }

  // ---- parser: table split across two pages, op/echo pair straddling the break ----
  {
    const { w } = await boot(APP);
    const rows = [
      { date: '08Jul26', day: 'Wed' },
      { fn: 'SQ 324', sector: 'SIN-AMS', std: '0012', sta: '0742', ft: '13:30' },
      { fn: 'SQ 323', sector: 'AMS-SIN', std: '1032', ft: '12:18' },   // last row of page 1
      { date: '09Jul26', day: 'Thu' },
      { fn: 'SQ 323', sector: 'AMS-SIN', sta: '0450' }                  // echo lands on page 2
    ];
    const r = w.rosterParse(buildRoster(rows, 3));
    R.eq(r.flights.length, 2, 'cross-page echo merged, not duplicated');
    R.eq(r.trips[0].ok, true, 'cross-page trip is buildable');
    R.eq(r.trips[0].sectors[1].arrDate, '2026-07-09', 'echo on page 2 carries the landing date');
  }

  // ---- UI: paperclip, hidden input, chat command ----
  {
    const { w, d } = await boot(APP);
    const btn = d.getElementById('btn-roster');
    const inp = d.getElementById('roster-file-input');
    R.ok(!!btn, 'paperclip button exists');
    R.ok(btn.querySelector('[data-lucide="paperclip"]'), 'paperclip uses the lucide paperclip icon');
    R.ok(btn.nextElementSibling === d.getElementById('chat-input'), 'paperclip sits left of the input');
    R.ok(/pdf/.test(inp.getAttribute('accept')), 'file input accepts PDF');
    R.eq(inp.hasAttribute('multiple'), true, 'file input allows multiple PDFs');
    let opened = 0;
    w.openRosterPicker = () => { opened++; };
    w.analyzeIntent('upload my roster');
    await wait(550);
    R.eq(opened, 1, '"upload" intent opens the roster picker');
    w.analyzeIntent('roster please');
    await wait(550);
    R.eq(opened, 2, '"roster" keyword also opens the picker');
  }

  // ---- UI: non-PDF rejection bubble ----
  {
    const { w, d } = await boot(APP);
    await w.handleRosterFiles([{ name: 'notes.txt', type: 'text/plain' }]);
    await wait(1600);
    const txt = d.getElementById('chat-container').textContent;
    R.ok(/doesn't look like a PDF/.test(txt), 'non-PDF rejected with a clear bubble');
  }

  // ---- UI: regression — the live FileList bug ----
  // In browsers, input.value = '' empties e.target.files IN PLACE. The change
  // handler must snapshot the files before clearing, or "nothing happens"
  // after picking a PDF (the v1.20.0 bug on a real device).
  {
    const { w, d } = await boot(APP);
    const inp = d.getElementById('roster-file-input');
    let got = -1;
    w.handleRosterFiles = (fl) => { got = fl.length; };
    const fakeFile = { name: 'July 2026.pdf', type: 'application/pdf' };
    let chosen = true;
    const live = { get length() { return chosen ? 1 : 0; }, item: () => (chosen ? fakeFile : null), 0: fakeFile };
    Object.defineProperty(inp, 'files', { configurable: true, get: () => live });
    Object.defineProperty(inp, 'value', { configurable: true, get: () => (chosen ? 'x' : ''), set: (v) => { if (v === '') chosen = false; } });
    inp.dispatchEvent(new w.Event('change', { bubbles: true }));
    R.ok(got === 1, 'files snapshotted before the input is cleared (live FileList regression)');
    R.eq(inp.value, '', 'input reset so the same file can be re-picked');
  }

  // ---- parser + stitching: a trip crossing a month boundary ----
  // Out on 29 Jun, back on 2 Jul: open-ended in June's report, mid-trip in
  // July's, complete when both months are stitched into one timeline.
  {
    const { w, d } = await boot(APP);
    const june = buildRoster([
      { date: '29Jun26', day: 'Mon' },
      { fn: 'SQ 324', sector: 'SIN-AMS', std: '2350', sta: '0742', ft: '13:30' } // arr 30 Jun (STA < STD)
    ]);
    const july = buildRoster([
      { date: '02Jul26', day: 'Thu' },
      { fn: 'SQ 323', sector: 'AMS-SIN', std: '1030', sta: '0445', ft: '12:15' } // arr 3 Jul
    ]);
    const juneAlone = w.rosterParse(june);
    R.eq(juneAlone.trips[0].ok, false, 'June alone: boundary trip flagged');
    R.ok(/does not return to Singapore/.test(juneAlone.trips[0].reason), 'June alone: open-ended reason');
    const julyAlone = w.rosterParse(july);
    R.eq(julyAlone.trips[0].ok, false, 'July alone: fragment flagged');
    R.ok(/starts outside Singapore/.test(julyAlone.trips[0].reason), 'July alone: mid-trip reason');
    const stitched = w.rosterParse(w.rosterStitchItems([june, july]));
    R.eq(stitched.trips.length, 1, 'stitched: one trip');
    R.eq(stitched.trips[0].ok, true, 'stitched: boundary trip is buildable');
    R.eq(stitched.trips[0].type, 'Layover', 'stitched: 51h ground makes it a Layover');
    R.eq(stitched.trips[0].stations[0].code, 'AMS', 'stitched: station');
    R.eq(stitched.trips[0].stations[0].inDate, '2026-06-30', 'stitched: AMS in date');
    R.eq(stitched.trips[0].stations[0].outDate, '2026-07-02', 'stitched: AMS out date');
    R.eq(stitched.trips[0].sectors[0].depDate, '2026-06-29', 'stitched: sector 1 departs 29 Jun');
    R.eq(stitched.trips[0].sectors[1].depDate, '2026-07-02', 'stitched: sector 2 departs 2 Jul');
    w.renderRosterConfirm(stitched, 'June 2026.pdf + July 2026.pdf', 'June 2026 – July 2026');
    await wait(100);
    const btxt = d.getElementById('chat-container').lastElementChild.textContent;
    R.ok(/June 2026 – July 2026/.test(btxt), 'multi-month bubble shows the span label');
  }

  // ---- UI: handleRosterFiles orchestrates a multi-month batch ----
  // Stubbed reader; checks dedupe-by-month, ordering, and the stitched bubble.
  {
    const { w, d } = await boot(APP);
    const june = buildRoster([
      { date: '29Jun26', day: 'Mon' },
      { fn: 'SQ 324', sector: 'SIN-AMS', std: '2350', sta: '0742', ft: '13:30' }
    ]);
    const july = buildRoster([
      { date: '02Jul26', day: 'Thu' },
      { fn: 'SQ 323', sector: 'AMS-SIN', std: '1030', sta: '0445', ft: '12:15' }
    ]);
    w.rosterReadPdf = async (f) => (/July/.test(f.name) ? july : june);
    await w.handleRosterFiles([
      { name: 'July 2026.pdf', type: 'application/pdf' },
      { name: 'June 2026.pdf', type: 'application/pdf' },
      { name: 'June 2026 (1).pdf', type: 'application/pdf' }
    ]);
    await wait(1600);
    const txt = d.getElementById('chat-container').textContent;
    R.ok(/June 2026 \(1\)\.pdf covers a month already in this batch/.test(txt), 'duplicate month named in skip message');
    R.ok(/kept the first, skipped the rest/.test(txt), 'skip message explains the resolution');
    const bubble = d.getElementById('chat-container').lastElementChild;
    const bt = bubble.textContent;
    R.ok(/June 2026\.pdf \+ July 2026\.pdf/.test(bt), 'bubble names both files');
    R.ok(/June 2026 – July 2026/.test(bt), 'bubble shows the stitched span');
    R.ok(/1 trip · 2 sectors/.test(bt), 'boundary trip is complete in the stitched count');
    R.ok(!/not built/.test(bt), 'nothing flagged in the stitched timeline');
  }

  // ---- v1.44.0: the what-changed line (roster diff on re-import) ----
  {
    const { w, d } = await boot(APP);
    // pure helper: the exact approved line shapes
    const oct = (days) => days.map((n) => ({ ymd: '2026-10-' + String(n).padStart(2, '0'), kind: 'fly' }));
    R.eq(JSON.stringify(w.rosterImportDiffLines({}, oct([1, 2, 3]))), '[]', 'a first import has nothing to compare — no line, silence');
    R.eq(w.rosterImportDiffLines({ '2026-10': oct([1, 5, 17, 24, 31]) }, oct([1, 5, 17, 24])).join('|'), 'Versus the October 2026 you had: 1 removed (31 Oct) \u00b7 rest unchanged.', 'a removed day reads with its date, the kept days stay counted');
    R.eq(w.rosterImportDiffLines({ '2026-10': oct([1, 5, 17]) }, oct([1, 5, 17])).join('|'), 'Versus the October 2026 you had: no changes.', 'an identical re-import says so honestly');
    R.eq(w.rosterImportDiffLines({ '2026-10': oct([1, 5, 17]) }, oct([1, 17, 24])).join('|'), 'Versus the October 2026 you had: 1 new duty (24 Oct) \u00b7 1 removed (5 Oct) \u00b7 rest unchanged.', 'the approved shape: new duties, removed, rest unchanged');
    const many = w.rosterImportDiffLines({ '2026-10': oct([1]) }, oct([2, 3, 4, 5, 6, 7, 8])).join('|');
    R.ok(many.indexOf('7 new duties (2, 3, 4, 5 Oct +3 more)') >= 0, 'long date lists truncate honestly with a +N more tail');
    // v1.45.4 (owner report): a same-date duty change is the diff's job —
    // standby to flight was reading as "no changes"
    const mkday = (n, o) => Object.assign({ ymd: '2026-10-' + String(n).padStart(2, '0'), kind: 'fly', code: '', loc: '', fns: [], dkey: '' }, o);
    const sby12 = mkday(12, { kind: 'duty', code: 'SBY30' });
    const fly12 = mkday(12, { kind: 'fly', fns: ['231'], dkey: '2026-10-12' });
    R.eq(w.rosterImportDiffLines({ '2026-10': [sby12] }, [fly12]).join('|'), 'Versus the October 2026 you had: 1 changed (12 Oct: SBY30 \u2192 SQ231).', 'a standby that became a flight reads as changed (the owner report)');
    R.eq(w.rosterImportDiffLines({ '2026-10': [fly12] }, [sby12]).join('|'), 'Versus the October 2026 you had: 1 changed (12 Oct: SQ231 \u2192 SBY30).', 'and in reverse — a flight that became a standby');
    const fly5a = mkday(5, { fns: ['111'] });
    const fly5b = mkday(5, { fns: ['222'] });
    const fly6 = mkday(6, { fns: ['333'] });
    R.eq(w.rosterImportDiffLines({ '2026-10': [fly5a, fly6, sby12] }, [fly5b, fly6, fly12]).join('|'), 'Versus the October 2026 you had: 2 changed (5 Oct: SQ111 \u2192 SQ222, 12 Oct: SBY30 \u2192 SQ231) \u00b7 rest unchanged.', 'changed days list their dates with old duty to new, kept days still count');
    const three = w.rosterImportDiffLines({ '2026-10': [fly5a, fly6, sby12] }, [fly5b, mkday(6, { fns: ['999'] }), fly12]).join('|');
    R.ok(three.indexOf('3 changed (5 Oct: SQ111 \u2192 SQ222, 6 Oct: SQ333 \u2192 SQ999, +1 more)') >= 0, 'a long change list caps at two details with a +N more tail');
    // end-to-end: the card carries the line when the month already exists
    w.eval("localStorage.setItem('crewAssist.dutyDays', JSON.stringify({ '2026-10': " + JSON.stringify(oct([1, 5, 17]).map((x) => ({ ymd: x.ymd, kind: 'fly' }))) + " }))");
    const parsed = w.rosterParse(buildRoster(MONTH));
    w.renderRosterConfirm(parsed, 'Test Month.pdf', null, { '2026-10': oct([1, 5, 17]) });
    await wait(100);
    const bubble = d.getElementById('chat-container').lastElementChild;
    R.ok(/Versus the October 2026 you had:/.test(bubble.textContent), 'the confirm card carries the what-changed line on a re-import');
    w.renderRosterConfirm(parsed, 'First.pdf');
    await wait(100);
    R.ok(!/Versus the .* you had:/.test(d.getElementById('chat-container').lastElementChild.textContent), 'without old months the card carries no diff line');
  }

  // ---- UI: confirm bubble -> Build -> prefilled cards ----
  {
    const { w, d } = await boot(APP);
    const parsed = w.rosterParse(buildRoster(MONTH));
    w.renderRosterConfirm(parsed, 'Test Month.pdf');
    await wait(100);
    const chat = d.getElementById('chat-container');
    const bubble = chat.lastElementChild;
    const btxt = bubble.textContent;
    R.ok(/Test Month\.pdf/.test(btxt), 'bubble names the file');
    R.ok(/6 trips/.test(btxt), 'bubble reports the trip count');
    R.ok(/SIN–AMD/.test(btxt) && /not built/.test(btxt), 'flagged trip reported in the bubble');
    R.ok(/SIN–AMD \(31 Oct 2026\) — /.test(btxt), 'flagged line dates the trip to the day and year');
    const route = bubble.querySelector('.space-y-1\\.5 .font-bold');
    R.ok(!!route && !route.classList.contains('truncate') && route.parentElement.classList.contains('flex-wrap'), 'trip routes can wrap rather than being cut off');
    const buildBtn = bubble.querySelector('.roster-build-btn');
    const discardBtn = bubble.querySelector('.roster-discard-btn');
    R.ok(!!buildBtn && !!discardBtn, 'Build and Discard buttons exist');
    buildBtn.click();
    await wait(700);
    const cards = d.querySelectorAll('[data-calc-card]');
    R.eq(cards.length, 6, 'Build creates one card per buildable trip');
    R.eq(buildBtn.disabled, true, 'Build is one-shot (spent)');

    // card 1: KTM layover — IFA + LMA prefilled
    const id1 = 'calc-1';
    R.eq(d.getElementById(`${id1}-flight-type`).value, 'Layover', 'KTM card flight type');
    R.eq(d.getElementById(`${id1}-ifa-fn1`).value, '442', 'sector 1 flight number prefilled');
    R.eq(d.getElementById(`${id1}-ifa-t1`).value, '04:56', 'sector 1 flight time prefilled');
    R.eq(d.getElementById(`${id1}-ifa-d1`).value, '2026-07-01', 'sector 1 departure date prefilled');
    R.eq(d.getElementById(`${id1}-ifa-d2`).value, '2026-07-02', 'sector 2 date from STD row');
    R.eq(d.getElementById(`${id1}-lma-iata1`).value, 'KTM', 'LMA station prefilled');
    R.eq(d.getElementById(`${id1}-lma-at1`).value, '21:55', 'LMA arrival time = inbound STA');
    R.eq(d.getElementById(`${id1}-lma-a1`).value, '2026-07-01', 'LMA arrival date');
    R.eq(d.getElementById(`${id1}-lma-dt1`).value, '22:59', 'LMA departure time = outbound STD');
    R.eq(d.getElementById(`${id1}-lma-d1`).value, '2026-07-02', 'LMA departure date');
    R.eq(d.getElementById(`${id1}-btn-calc`).disabled, false, 'complete trip leaves Calculate armed');

    // card 2: HKT turnaround — LMA section hidden, 2 sectors
    const id2 = 'calc-2';
    R.eq(d.getElementById(`${id2}-flight-type`).value, 'Turnaround', 'HKT card is a Turnaround');
    R.ok(d.getElementById(`${id2}-lma-wrap`).classList.contains('hidden'), 'turnaround hides LMA section');

    // card 3: PEN 4-sector shuttle day
    const id3 = 'calc-3';
    R.eq(d.getElementById(`${id3}-sector-count`).value, '4', 'PEN day is a 4-sector card');
    R.eq(d.getElementById(`${id3}-ifa-fn4`).value, '137', 'sector 4 flight number prefilled');

    // The built-card path retains the editable block-time label in every mode.
    const tIn = d.getElementById('calc-1-ifa-t1');
    const tLab = tIn && tIn.previousElementSibling;
    R.ok(tIn && tIn.placeholder === 'HH:MM' && /Block Time/.test(tIn.closest('[data-calc-card]').textContent), 'IFA block time keeps its label and format placeholder');
    R.ok(tIn && tIn.classList.contains('hidden') && tLab && tLab.classList.contains('hidden'), 'default mode hides the block-time field AND its label');
    w.eval('setCalcUiMode("manual")');
    await wait(60);
    R.ok(!tIn.classList.contains('hidden') && !tLab.classList.contains('hidden'), 'manual mode shows the field AND its label');
    w.eval('setCalcUiMode("default")');
    await wait(60);
    R.ok(tIn.classList.contains('hidden') && tLab.classList.contains('hidden'), 'back to default, both hide again');

    // card 5: US 4-sector layover — three LMA stations
    const id5 = 'calc-5';
    R.eq(d.getElementById(`${id5}-sector-count`).value, '4', 'US trip is a 4-sector card');
    R.eq(d.getElementById(`${id5}-lma-iata1`).value, 'NRT', 'US station 1');
    R.eq(d.getElementById(`${id5}-lma-iata2`).value, 'LAX', 'US station 2');
    R.eq(d.getElementById(`${id5}-lma-iata3`).value, 'NRT', 'US station 3 (return stop kept separate)');
    R.eq(d.getElementById(`${id5}-lma-at2`).value, '12:59', 'LAX in time');
  }

  // ---- UI: Calculate all — one tap builds + calculates every trip ----
  {
    const { w, d } = await boot(APP);
    const parsed = w.rosterParse(buildRoster(MONTH));
    w.renderRosterConfirm(parsed, 'Test Month.pdf');
    await wait(100);
    const bubble = d.getElementById('chat-container').lastElementChild;
    const calcAllBtn = bubble.querySelector('.roster-calc-all-btn');
    R.ok(!!calcAllBtn, 'Calculate all button sits under Build/Discard');
    const calculated = [];
    const originalCompute = w.computeCardResults;
    w.computeCardResults = function (...args) { const r = originalCompute.apply(this, args); calculated.push(r); return r; };
    const messagesBefore = d.getElementById('chat-container').children.length;
    calcAllBtn.click();
    R.eq(calcAllBtn.getAttribute('aria-busy'), 'true', 'summary button reports that calculation is running');
    await wait(1000);
    R.eq(d.getElementById('chat-container').children.length, messagesBefore, 'calculation adds no second chat message');
    R.eq(d.querySelectorAll('#chat-container [data-calc-card]').length, 0, 'Calculate all leaves no individual cards in chat');
    // the combined summary arrives via the typed queue — wait for all six sections
    for (let i = 0; i < 120 && d.querySelectorAll('.ca-trip-head').length < 6; i++) await wait(50);
    R.ok(!d.querySelector('[data-roster-batch-calc]'), 'temporary calculator is removed after the batch');
    R.ok(!calcAllBtn.hasAttribute('aria-busy'), 'summary button clears its busy state after calculation');
    const backdrop = d.getElementById('results-backdrop');
    R.ok(!backdrop.classList.contains('hidden'), 'combined summary opens');
    const txt = d.getElementById('results-content').textContent;
    R.ok(/Grand Total — 6 trips/.test(txt), 'header totals all six trips');
    // The combined total must equal the sum of the individual card results.
    const expect = calculated.reduce((n, r) => n + r.grandTotal, 0);
    R.ok(txt.indexOf(w.formatMoney(expect)) !== -1, 'combined grand total = sum of the per-trip totals');
    R.ok(/LMA is not eligible for Turnaround flights/.test(txt), 'turnaround trips keep the honest LMA note');
    R.ok(/SIN–KTM–SIN/.test(txt), 'per-trip sections carry their routes');
    // v1.31.0: the IFA block time keeps its label; trips fold; totals pin
    R.eq(d.querySelectorAll('.ca-trip-head').length, 6, 'every trip header is a fold toggle');
    const rc = d.getElementById('results-content');
    const st0 = d.getElementById('ca-roster-sticky');
    R.ok(st0 && !st0.classList.contains('ca-on'), 'the totals bar starts quiet');
    rc.scrollTop = 300;
    rc.dispatchEvent(new w.Event('scroll'));
    R.ok(st0.classList.contains('ca-on'), 'the totals bar pins once the hero scrolls away');
    d.querySelectorAll('.ca-trip-head')[1].click();
    R.eq(d.querySelectorAll('.ca-tripsec.ca-trip-collapsed').length, 1, 'a trip folds like an archive month, the rest stay open');
    R.ok(bubble.querySelector('.roster-build-btn').disabled && bubble.querySelector('.roster-discard-btn').disabled && calcAllBtn.disabled, 'Calculate all spends the whole footer');
    // Save: one tap files every trip as its own archive entry, one-shot
    const ab = d.getElementById('btn-results-action');
    R.ok(!ab.classList.contains('hidden'), 'save action offered on the combined summary');
    ab.click();
    await wait(150);
    const rev = d.getElementById('ca-save-review');
    R.ok(rev, 'the save opens the review first');
    R.ok(rev.textContent.indexOf('6 new') !== -1, 'the review counts six new trips');
    R.eq(rev.querySelectorAll('.ca-save-revrow').length, 6, 'one review row per trip');
    d.getElementById('ca-save-confirm').click();
    await wait(150);
    const arch = JSON.parse(w.localStorage.getItem('crewAssist.archive'));
    R.eq(arch.length, 6, 'one confirmed save files six archive entries');
    R.ok(!d.getElementById('ca-arch-toast').classList.contains('hidden') && d.getElementById('ca-arch-toast').textContent.indexOf('earnings saved') !== -1, 'the combined save confirms with a toast');
    R.eq(arch.filter(e => e.monthKey === '2026-07').length, 4, 'July trips file under July');
    R.ok(arch.some(e => e.monthKey === '2026-09' && e.stationDisplay === 'NRT/LAX'), 'US trip files under its own sector-1 month');
    R.eq(ab.dataset.done, '1', 'combined save is one-shot');
    ab.click();
    await wait(50);
    R.eq(JSON.parse(w.localStorage.getItem('crewAssist.archive')).length, arch.length, 'second tap saves nothing');
    // v1.32.0 (E1, owner ruling): the whole-roster save can be taken back for ten seconds
    const toastEl = d.getElementById('ca-arch-toast');
    R.ok(!toastEl.classList.contains('hidden') && !!toastEl.querySelector('.ca-toast-undo'), 'the combined save toast carries an Undo');
    toastEl.querySelector('.ca-toast-undo').click();
    await wait(150);
    R.eq(JSON.parse(w.localStorage.getItem('crewAssist.archive')).length, 0, 'Undo takes back all six trips at once');
    R.ok(ab.dataset.done !== '1' && !ab.disabled, 'Undo re-arms the header save');
    ab.click();
    await wait(150);
    R.ok(!!d.getElementById('ca-save-review'), 'the crew can correct and re-save after an undo');
    d.getElementById('ca-save-confirm').click();
    await wait(150);
    R.eq(JSON.parse(w.localStorage.getItem('crewAssist.archive')).length, 6, 're-save after an undo files all six again');
    // v1.31.1: the pinned totals bar is a direct extension of the sheet header
    const stEl = d.getElementById('ca-roster-sticky');
    R.ok(stEl && stEl.parentElement.id === 'results-sheet' && !stEl.classList.contains('hidden'), 'the totals bar sits under the sheet header, outside the scroll area');
    d.getElementById('btn-close-results').click();
    await wait(400);
    R.ok(backdrop.classList.contains('hidden'), 'combined summary closes');
  }

  // Hidden-batch path must exactly match the existing editable calculators.
  for (const mode of ['default', 'manual']) {
    const ref = await boot(APP), fast = await boot(APP);
    ref.w.setCalcUiMode(mode); fast.w.setCalcUiMode(mode);
    const parsedRef = ref.w.rosterParse(buildRoster(MONTH));
    const parsedFast = fast.w.rosterParse(buildRoster(MONTH));
    const batch = { ids: [], built: false };
    await new Promise(resolve => ref.w.rosterBuildCards(parsedRef, batch, true, resolve));
    const reference = batch.ids.map(x => ref.w.computeCardResults(x.id, 'both'));
    let captured = null;
    fast.w.showRosterAllOverlay = (results, skipped, blocked) => { captured = { results, skipped, blocked }; };
    fast.w.rosterCalculateAll(parsedFast, { ids: [], built: false });
    for (let i = 0; i < 400 && !captured; i++) await wait(50);
    R.ok(!!captured, mode + ': background batch completes');
    R.eq(captured && captured.skipped, 0, mode + ': complete trips are not skipped');
    R.eq(captured && captured.blocked, 0, mode + ': available rates are not blocked');
    const normalize = x => JSON.stringify(x, (key, value) => key === 'id' || key === 'savedAt' ? undefined : value);
    R.eq(normalize(captured && captured.results.map(x => x.res)), normalize(reference), mode + ': every result, detail and archive payload matches the editable-card path');
    R.eq(fast.d.querySelectorAll('#chat-container [data-calc-card]').length, 0, mode + ': no calculator cards left in chat');
    R.ok(!fast.d.querySelector('[data-roster-batch-calc]'), mode + ': temporary holder is removed');
  }

  // A storage failure is visible and prevents treating the import as complete.
  for (const failedKey of ['crewAssist.upcoming', 'crewAssist.allFlights', 'crewAssist.dutyDays']) {
    const { w, d } = await boot(APP);
    const parsed = w.rosterParse(buildRoster(MONTH));
    const proto=w.Storage.prototype, original=proto.setItem;
    proto.setItem=function(k,v){if(k===failedKey) throw new Error('storage full');return original.call(this,k,v)};
    try { w.upcomingRemember(parsed); } finally { proto.setItem=original; }
    R.ok(parsed.rosterStorageError, failedKey + ': failed storage is detected');
    w.renderRosterConfirm(parsed,'Roster.pdf'); await wait(50);
    const warning=d.getElementById('chat-container').lastElementChild.textContent;
    R.ok(warning.includes('Some roster data could not be saved') && !warning.includes('Import updates the calendar'), failedKey + ': import does not falsely claim calendar was updated');
    w.upcomingRemember(parsed);
    R.ok(!parsed.rosterStorageError, failedKey + ': successful retry clears the error');
    w.close();
  }
  {
    const { w } = await boot(APP);
    const parsed = w.rosterParse(buildRoster(MONTH));
    const proto=w.Storage.prototype, original=proto.setItem;
    proto.setItem=function(k,v){if(k==='crewAssist.allFlights') return;return original.call(this,k,v)};
    try { w.upcomingRemember(parsed); } finally { proto.setItem=original; }
    R.ok(parsed.rosterStorageError,'silent write mismatch is detected');
    w.close();
  }
  {
    const { w, d } = await boot(APP);
    const parsed = w.rosterParse(buildRoster(MONTH.slice(0,-2)));
    w.upcomingRemember(parsed); parsed.rosterStorageError=true; parsed.reconcileMonths=['2026-07']; parsed.reconcileRosterSnapshot=w.rosterReconcileSnapshot();
    w.localStorage.setItem('crewAssist.archive',JSON.stringify([{id:'previous',monthKey:'2026-07',sectorDate:'2026-07-31',stationDisplay:'ZZZ',flightType:'Layover',amount:30}]));
    w.rosterCalculateAll(parsed,{ids:[],built:false});
    for(let i=0;i<400&&d.getElementById('results-backdrop').classList.contains('hidden');i++) await wait(50);
    d.getElementById('btn-results-action').click();await wait(50);
    R.eq(d.querySelectorAll('[data-archive-remove]').length,0,'failed roster storage never offers removals from saved earnings');
    w.close();
  }

  // A failed hidden calculation is reported, never offered for removal as a complete batch.
  {
    const { w, d } = await boot(APP);
    const parsed = w.rosterParse(buildRoster(MONTH));
    parsed.reconcileMonths = ['2026-07'];
    parsed.reconcileRosterSnapshot = w.rosterReconcileSnapshot();
    w.localStorage.setItem('crewAssist.archive', JSON.stringify([{ id:'old-incomplete', monthKey:'2026-07', sectorDate:'2026-07-31', flightType:'Layover', stationDisplay:'ZZZ', amount:123 }]));
    const compute = w.computeCardResults; let calls = 0;
    w.computeCardResults = function (...args) { if (calls++ === 0) throw new Error('test failure'); return compute.apply(this, args); };
    w.rosterCalculateAll(parsed, { ids: [], built: false });
    for (let i = 0; i < 400 && d.getElementById('results-backdrop').classList.contains('hidden'); i++) await wait(50);
    R.ok(d.getElementById('results-content').textContent.includes('Could not calculate') && d.getElementById('results-content').textContent.includes('not calculated'), 'background failure identifies trips omitted from the total');
    R.eq(d.querySelectorAll('.ca-trip-head').length, 5, 'other trips still calculate');
    R.ok(!d.querySelector('[data-roster-batch-calc]'), 'failed trip still cleans up the temporary holder');
    d.getElementById('btn-results-action').click(); await wait(50);
    R.eq(d.querySelectorAll('[data-archive-remove]').length, 0, 'incomplete background batch offers no removals');
    d.getElementById('ca-save-cancel').click();
    d.querySelector('#results-content .roster-review-failed').click(); await wait(700);
    R.eq(d.querySelectorAll('#chat-container [data-calc-card]').length, 1, 'review opens only the failed trip as an editable card');
    R.ok(!d.getElementById('results-backdrop').classList.contains('hidden') && !d.getElementById('btn-results-action').disabled, 'building review cards keeps the successful summary available to save');
    R.eq(JSON.parse(w.localStorage.getItem('crewAssist.archive')).length, 1, 'reviewing a failed trip never saves earnings');
  }
  {
    const { w, d } = await boot(APP);
    const parsed = w.rosterParse(buildRoster(MONTH));
    w.computeCardResults = () => ({ rateMissing: true });
    w.rosterCalculateAll(parsed, { ids: [], built: false });
    let text = '';
    for (let i = 0; i < 400 && !text.includes('No trips were calculated'); i++) { await wait(50); text = d.getElementById('chat-container').textContent; }
    R.ok(text.includes('No trips were calculated') && text.includes('Rank rate not set'), 'missing rates are reported with affected trips');
    R.ok(!d.querySelector('[data-roster-batch-calc]'), 'rate-blocked batch removes its temporary holder');
    R.ok(d.getElementById('results-backdrop').classList.contains('hidden'), 'rate-blocked batch does not open a partial summary');
    d.querySelector('#chat-container .roster-review-failed').click(); await wait(1000);
    R.eq(d.querySelectorAll('#chat-container [data-calc-card]').length, 6, 'fully blocked batch can build affected cards without reimporting');
  }

  // Replacement roster save: selected removal and whole-save undo.
  {
    const { w, d } = await boot(APP);
    const parsed = w.rosterParse(buildRoster(MONTH.slice(0, -2)));
    parsed.reconcileMonths = ['2026-07'];
    w.upcomingRemember(parsed);
    parsed.reconcileRosterSnapshot = w.rosterReconcileSnapshot();
    const old = [
      { id:'removed', monthKey:'2026-07', sectorDate:'2026-07-30', stationDisplay:'ZZZ', flightType:'Layover', amount:123 },
      { id:'manual', monthKey:'2026-07', sectorDate:'2026-07-31', stationDisplay:'MAN', flightType:'Layover', amount:234 },
      { id:'other', monthKey:'2026-06', sectorDate:'2026-06-01', stationDisplay:'LHR', flightType:'Layover', amount:345 }
    ];
    w.localStorage.setItem('crewAssist.archive', JSON.stringify(old));
    w.renderRosterConfirm(parsed, 'replacement.pdf'); await wait(100);
    const bubble = d.getElementById('chat-container').lastElementChild;
    R.ok(bubble.textContent.includes('Saved earnings may be out of date'), 'replacement warns earnings may be stale');
    bubble.querySelector('.roster-calc-all-btn').click();
    for (let i = 0; i < 140 && d.querySelectorAll('.ca-trip-head').length < 6; i++) await wait(50);
    d.getElementById('btn-results-action').click(); await wait(50);
    const rev = d.getElementById('ca-save-review');
    const choices = rev.querySelectorAll('[data-archive-remove]');
    R.eq(choices.length, 2, 'combined roster review offers unmatched same-month entries');
    R.ok(!choices[0].checked && !choices[1].checked, 'removal choices start unchecked');
    choices[0].checked = true;
    d.getElementById('ca-save-confirm').click(); await wait(50);
    const after = JSON.parse(w.localStorage.getItem('crewAssist.archive'));
    R.ok(!after.some(e => e.id === 'removed') && after.some(e => e.id === 'manual') && after.some(e => e.id === 'other'), 'confirmed save removes only selected entry and protects others');
    R.eq(after.length, 8, 'six calculated trips and two protected entries remain');
    d.querySelector('#ca-arch-toast .ca-toast-undo').click(); await wait(50);
    R.eq(w.localStorage.getItem('crewAssist.archive'), JSON.stringify(old), 'whole-save undo restores removed and updated entries');
  }

  // ---- v1.32.1: positioning sectors build pre-marked paxing ----
  {
    // The roster prints no flight time for PU/TVL positioning sectors; the
    // parser marks them paxing and the trip builds anyway. v1.40.1 (owner
    // order): the paxing sector BORROWS its Singapore leg's flight time, so
    // the card arms and prices without waiting for Fetch; an own time still
    // outranks the borrow.
    const trip = {
      type: 'Layover', ok: true, stations: [],
      sectors: [
        { fn: 'SQ366', dep: 'SIN', arr: 'FCO', stdHm: '23:55', staHm: '06:20+1', ftHm: '', depDate: '2026-10-21', arrDate: '2026-10-22', paxing: true },
        { fn: 'SQ365', dep: 'FCO', arr: 'SIN', stdHm: '23:55', staHm: '18:30', ftHm: '11h35m', depDate: '2026-10-24', arrDate: '2026-10-25' }
      ]
    };
    const { w, d } = await boot(APP);
    let id = null;
    w.eval('(function(){ window.__pxcb = null; renderCalculatorCard("both", function (cid) { window.__pxcb = cid; }); })()');
    for (let i = 0; i < 60 && !id; i++) { id = w.eval('window.__pxcb'); if (!id) await wait(20); }
    R.ok(!!id, 'the paxing card renders');
    w.rosterPrefillCard(id, trip);
    await wait(300);
    const px1 = d.getElementById(id + '-ifa-px1');
    const px2 = d.getElementById(id + '-ifa-px2');
    R.ok(px1 && px1.checked, 'the positioning sector arrives pre-ticked paxing');
    R.ok(px2 && !px2.checked, 'the operating sector stays full pay');
    R.ok(!d.getElementById(id + '-btn-calc').disabled, 'v1.40.1: the card arms — the paxing sector borrows the Singapore leg\u2019s time');
    let res = w.computeCardResults(id, 'both');
    let sec = res.detail.sectors[0];
    const rate = res.detail.rankRate;
    R.ok(sec.paxing === true, 'the computed sector records paxing');
    R.ok(sec.logic === 'Paxing Override (SDP ignored)', 'paxing ignores the SDP brackets');
    R.eq(sec.mult, 0.75, 'paxing pays the 0.75× multiplier (owner-ratified rate; fixture re-dated 2026 — B3 prices 2024 duties at the old 0.5×)');
    R.eq(sec.ftHm, '11H 35M', 'the empty paxing sector shows the borrowed Singapore-leg time (11h35m)');
    R.eq(sec.amount, Math.round(695 / 60 * rate * sec.mult * 100) / 100, 'paxing amount = borrowed 11h35m × rate × 0.75');
    // an own typed time still outranks the borrowed one
    const ft1 = d.getElementById(id + '-ifa-t1');
    ft1.value = '12h25m';
    ft1.dispatchEvent(new w.Event('input', { bubbles: true }));
    ft1.dispatchEvent(new w.Event('change', { bubbles: true }));
    await wait(250);
    R.ok(!d.getElementById(id + '-btn-calc').disabled, 'the card stays armed with an own time');
    res = w.computeCardResults(id, 'both');
    sec = res.detail.sectors[0];
    R.eq(sec.ftHm, '12H 25M', 'a typed own time outranks the borrowed one');
    R.eq(sec.amount, Math.round(745 / 60 * rate * sec.mult * 100) / 100, 'the own-time amount prices 12h25m × rate × 0.75');
    // the confirm bubble dates every positioning trip so the crew can find
    // the duty on the paper roster
    const parsedPx = { monthLabel: 'October 2026', trips: [trip], flights: trip.sectors, skippedDays: 0, flyingDays: 2 };
    w.renderRosterConfirm(parsedPx, 'Oct 2026.pdf');
    await wait(200);
    R.ok(/1 positioning trip is marked paxing \(21 Oct 2026\)/.test(d.getElementById('chat-container').textContent), 'the confirm bubble dates the paxing trip to the day and year');
    R.ok(/the Singapore leg\u2019s time is used, or Fetch fills the exact flight\./.test(d.getElementById('chat-container').textContent), 'the confirm bubble explains the v1.40.1 borrow rule');
  }

  // ---- v1.33.0: review batch — rate guard, month groups, offline hints, CSV ----
  {
    // (1) a missing rank rate refuses to calculate — never a silent $13.50
    const { w, d } = await boot(APP, { seed: (x) => {
      x.localStorage.setItem('crewAssist.profile', JSON.stringify({ name: 'Test', gender: 'M', rank: 'ZZ' }));
    }});
    const zz = {
      type: 'Layover', ok: true, stations: [],
      sectors: [
        { fn: 'SQ 442', dep: 'SIN', arr: 'KTM', stdHm: '1914', staHm: '2155', ftHm: '04:56', depDate: '2026-07-01', arrDate: '2026-07-01' },
        { fn: 'SQ 441', dep: 'KTM', arr: 'SIN', stdHm: '2259', staHm: '0629', ftHm: '05:15', depDate: '2026-07-02', arrDate: '2026-07-03' }
      ]
    };
    let zid = null;
    w.eval('(function(){ window.__zz = null; renderCalculatorCard("both", function (cid) { window.__zz = cid; }); })()');
    for (let i = 0; i < 60 && !zid; i++) { zid = w.eval('window.__zz'); if (!zid) await wait(20); }
    w.rosterPrefillCard(zid, zz);
    await wait(300);
    R.ok(!d.getElementById(zid + '-btn-calc').disabled, 'the card arms on complete inputs');
    d.getElementById(zid + '-btn-calc').click();
    await wait(250);
    R.ok(d.getElementById('results-backdrop').classList.contains('hidden'), 'no summary opens on a rate-blocked card');
    R.ok(/rank’s rate isn’t set/.test(d.getElementById(zid + '-calc-hint').textContent), 'the card hint names the missing rank rate');
    // Calculate all reports the block instead of half-calculating
    const zp = w.rosterParse(buildRoster(MONTH));
    w.renderRosterConfirm(zp, 'Test Month.pdf');
    for (let i = 0; i < 60 && !d.querySelector('.roster-build-btn'); i++) await wait(50);
    d.querySelector('.roster-build-btn').click();
    await wait(1500);
    const zBtn = d.querySelector('.roster-calc-all-btn');
    if (zBtn) zBtn.click();
    let zchat = '';
    for (let i = 0; i < 160 && !/Every card is blocked/.test(zchat); i++) { zchat = d.getElementById('chat-container').textContent; if (!/Every card is blocked/.test(zchat)) await wait(50); }
    R.ok(/Every card is blocked — your rank’s rate isn’t set/.test(zchat), 'Calculate all reports the rate block honestly');
    R.ok(d.getElementById('results-backdrop').classList.contains('hidden'), 'nothing is half-calculated into a summary');
  }
  {
    // (2) multi-month results group by month with subtotals
    const { w, d } = await boot(APP);
    const june = buildRoster([
      { date: '03Jun26', day: 'Wed' },
      { fn: 'SQ 740', sector: 'SIN-HKT', std: '1912', sta: '2000', ft: '01:48' },
      { fn: 'SQ 739', sector: 'HKT-SIN', std: '2048', sta: '2340', ft: '01:52' },
      { date: '29Jun26', day: 'Mon' },
      { fn: 'SQ 324', sector: 'SIN-AMS', std: '2350', sta: '0742', ft: '13:30' }
    ]);
    const july = buildRoster([
      { date: '02Jul26', day: 'Thu' },
      { fn: 'SQ 323', sector: 'AMS-SIN', std: '1030', sta: '0445', ft: '12:15' },
      { date: '22Jul26', day: 'Wed' },
      { fn: 'SQ 134', sector: 'SIN-PEN', std: '0937', sta: '1102', ft: '01:25' },
      { fn: 'SQ 133', sector: 'PEN-SIN', std: '1153', sta: '1321', ft: '01:28' }
    ]);
    w.rosterReadPdf = async (f) => (/July/.test(f.name) ? july : june);
    await w.handleRosterFiles([
      { name: 'July 2026.pdf', type: 'application/pdf' },
      { name: 'June 2026.pdf', type: 'application/pdf' }
    ]);
    await wait(1600);
    const calculated = [];
    const originalCompute = w.computeCardResults;
    w.computeCardResults = function (...args) { const r = originalCompute.apply(this, args); calculated.push(r); return r; };
    d.querySelector('.roster-calc-all-btn').click();
    await wait(1500);
    const txt = d.getElementById('results-content').textContent;
    R.ok(/June 2026/.test(txt) && /2 trips/.test(txt), 'June group header with its trip count');
    R.ok(/July 2026/.test(txt) && /1 trip ·/.test(txt), 'July group header with its trip count');
    const junes = [];
    for (const r of calculated) {
      if (r && r.detail && r.detail.sectors && r.detail.sectors.length && String(r.detail.sectors[0].depYmd || '').slice(0, 7) === '2026-06') junes.push(r.grandTotal);
    }
    R.eq(junes.length, 2, 'two of the built cards start in June');
    R.ok(txt.indexOf(w.formatMoney(junes.reduce((a, b) => a + b, 0))) !== -1, 'the June subtotal equals its cards\u2019 totals');
    R.ok(/Grand Total — 3 trips/.test(txt), 'the batch total still covers every trip');
  }
  {
    // (3) offline hint + (4) CSV + (5) switch label is the tap target + (6) zero-flight PDFs
    // (a profile is seeded so the boot skips onboarding and the main view is
    // visible — hints stay suppressed inside hidden blocks by design)
    const { w, d } = await boot(APP, { seed: (x) => {
      x.localStorage.setItem('crewAssist.profile', JSON.stringify({ name: 'Test', gender: 'F', rank: 'FS' }));
    }});
    w.eval('Object.defineProperty(navigator, "onLine", { configurable: true, get: function () { return window.__online !== false; } }); window.__online = false;');
    const trip = {
      type: 'Layover', ok: true, stations: [],
      sectors: [
        { fn: 'SQ366', dep: 'SIN', arr: 'FCO', stdHm: '23:55', staHm: '06:20+1', ftHm: '', depDate: '2024-10-21', arrDate: '2024-10-22' },
        { fn: 'SQ365', dep: 'FCO', arr: 'SIN', stdHm: '23:55', staHm: '18:30', ftHm: '11h35m', depDate: '2024-10-24', arrDate: '2024-10-25' }
      ]
    };
    let id = null;
    w.eval('(function(){ window.__cb33 = null; renderCalculatorCard("both", function (cid) { window.__cb33 = cid; }); })()');
    for (let i = 0; i < 60 && !id; i++) { id = w.eval('window.__cb33'); if (!id) await wait(20); }
    w.rosterPrefillCard(id, trip);
    await wait(300);
    const hint1 = d.querySelector(`#${id}-ifa-sectors [data-ifa-sector="1"] .ifa-time-hint`);
    R.ok(hint1 && !hint1.classList.contains('hidden') && /Offline — type the flight time/.test(hint1.textContent), 'an offline empty sector explains the way out');
    const hint2 = d.querySelector(`#${id}-ifa-sectors [data-ifa-sector="2"] .ifa-time-hint`);
    R.ok(!hint2 || hint2.classList.contains('hidden'), 'a filled sector stays quiet');
    w.eval('window.__online = true;');
    const t1 = d.getElementById(id + '-ifa-t1');
    t1.dispatchEvent(new w.Event('input', { bubbles: true }));
    await wait(120);
    R.ok(/Fetch fills this flight time/.test(hint1.textContent), 'back online the hint points at Fetch');
    t1.value = '12h25m';
    t1.dispatchEvent(new w.Event('input', { bubbles: true }));
    t1.dispatchEvent(new w.Event('change', { bubbles: true }));
    await wait(200);
    R.ok(hint1.classList.contains('hidden'), 'the hint clears once the time is in');
    // the switch text rides inside the label — the whole row is tappable
    const px1 = d.getElementById(id + '-ifa-px1');
    R.ok(px1 && /Paxing/.test(px1.closest('label').textContent), 'the Paxing label text is part of the tap target');
    // v1.33.2: the save payload carries the duty's landing (18:30 on 25 Oct)
    const res = w.computeCardResults(id, 'both');
    const expEnd = new Date('2024-10-25T00:00:00').getTime() + (18 * 3600 + 30 * 60) * 1000;
    R.ok(res.archivePayload && Math.abs(Number(res.archivePayload.endAt) - expEnd) < 1, 'the save payload records the duty landing time');
    // CSV: sector rows, trip total, grand total, plain numbers
    const csv = w.rosterResultsCsv([{ trip: trip, res: res }]);
    R.ok(/^Month,Date,Flight,From,To,Type,Hours,Multiplier,Paxing,Direct US,Amount USD/.test(csv), 'CSV header row');
    R.ok(csv.indexOf('SQ366') !== -1 && csv.indexOf('SIN,FCO'.replace(',', ',') ) !== -1, 'CSV carries the sector rows');
    R.ok(/TRIP TOTAL,,,,,,,/.test(csv.split('\r\n').map(l => l).join('\n')) || csv.indexOf('TRIP TOTAL') !== -1, 'CSV carries a trip-total row');
    R.ok(new RegExp('GRAND TOTAL.*' + (Number(res.grandTotal) || 0).toFixed(2)).test(csv), 'CSV grand total matches the computed total as a plain number');
    // a flightless PDF is told it is not a roster
    w.rosterReadPdf = async () => buildRoster([]);
    await w.handleRosterFiles([{ name: 'not-a-roster.pdf', type: 'application/pdf' }]);
    let zftxt = '';
    for (let i = 0; i < 140 && !/doesn't look like a Crew Roster Report/.test(zftxt); i++) { zftxt = d.getElementById('chat-container').textContent; if (!/doesn't look like a Crew Roster Report/.test(zftxt)) await wait(50); }
    R.ok(/doesn't look like a Crew Roster Report/.test(zftxt), 'a flightless PDF gets the honest message');
  }

  // ---- UI: Build first, Calculate all still available after ----
  {
    const { w, d } = await boot(APP);
    const parsed = w.rosterParse(buildRoster(MONTH));
    w.renderRosterConfirm(parsed, 'Test Month.pdf');
    await wait(100);
    const bubble = d.getElementById('chat-container').lastElementChild;
    bubble.querySelector('.roster-build-btn').click();
    await wait(700);
    R.eq(d.querySelectorAll('[data-calc-card]').length, 6, 'Build made the cards');
    const calcAllBtn = bubble.querySelector('.roster-calc-all-btn');
    R.eq(calcAllBtn.disabled, false, 'Calculate all stays available after Build');
    const edited = d.getElementById('calc-1-ifa-t1');
    edited.value = '05:30'; edited.dispatchEvent(new w.Event('input', { bubbles: true }));
    const expected = w.computeCardResults('calc-1', 'both').grandTotal;
    let firstResult = null;
    const originalOverlay = w.showRosterAllOverlay;
    w.showRosterAllOverlay = function (results, ...args) { firstResult = results[0].res.grandTotal; return originalOverlay.call(this, results, ...args); };
    calcAllBtn.click();
    await wait(1000);
    R.eq(firstResult, expected, 'Calculate all after Build uses the edited visible card');
    R.ok(!d.getElementById('results-backdrop').classList.contains('hidden'), 'combined summary opens after a manual Build');
    R.ok(/Grand Total — 6 trips/.test(d.getElementById('results-content').textContent), 'all trips included after Build');
  }

  // ---- UI: Flight Overview in the single-trip summary ----
  {
    const { w, d } = await boot(APP);
    const parsed = w.rosterParse(buildRoster(MONTH));
    w.renderRosterConfirm(parsed, 'Test Month.pdf');
    await wait(100);
    d.getElementById('chat-container').lastElementChild.querySelector('.roster-build-btn').click();
    await wait(700);
    d.getElementById('calc-1-btn-calc').click();
    await wait(400);
    const txt = d.getElementById('results-content').textContent;
    R.ok(/Flight Overview/.test(txt), 'single summary carries the Flight Overview');
    R.ok(/Kathmandu overnight/.test(txt), 'personal voice');
    R.ok(/2155H/.test(txt), 'landing time in the Sat 5th Sep 1727H format');
    R.ok(/just missing dinner/.test(txt), 'missed-meal aside with the window close time');
    R.ok(/SDPs of 7H 26M and 6H 45M/.test(txt), 'SDP kept as a term');
    R.ok(/\$13\.50\/hr/.test(txt), 'rank rate formatted to two decimals');
    R.ok(/South Asia rates/.test(txt), 'KTM maps to South Asia (NP region fix)');
    R.ok(/\$360\.72 altogether/.test(txt), 'grand total closes the paragraph');
    d.getElementById('btn-close-results').click();
    await wait(400);
  }

  // ---- UI: Flight Overview per trip in Calculate all + archive tap-through ----
  {
    const { w, d } = await boot(APP);
    const parsed = w.rosterParse(buildRoster(MONTH));
    w.renderRosterConfirm(parsed, 'Test Month.pdf');
    // the greeting bubble types in behind the confirm — never race lastElementChild
    let cab = null;
    for (let i = 0; i < 100 && !cab; i++) { cab = d.querySelector('.roster-calc-all-btn'); if (!cab) await wait(50); }
    if (cab) cab.click();
    // build → sweep → batch → overlay arrives on its own schedule
    for (let i = 0; i < 160 && d.querySelectorAll('#results-content [data-lucide="sparkles"]').length < 6; i++) await wait(50);
    R.eq(d.querySelectorAll('#results-content [data-lucide="sparkles"]').length, 6, 'one Flight Overview per trip');
    const txt = d.getElementById('results-content').textContent;
    R.ok(/The big one: Tokyo Narita and Los Angeles, Sat 5th Sep – Fri 11th Sep/.test(txt), 'multi-sector range spans to the last departure');
    R.ok(/landing Sat 5th Sep 1727H/.test(txt), 'owner-locked date-time format');
    R.ok(/no Direct US on this one/.test(txt) && /straight SIN–US–SIN/.test(txt), 'Direct US rule stated on multi-sector US trips');
    R.ok(/two Tokyo Narita stays plus Los Angeles/.test(txt), 'station list phrase groups repeats');
    R.ok(/two turnaround bonuses/.test(txt), 'bonus count in words');
    // save all, then reopen one trip from the archive
    d.getElementById('btn-results-action').click();
    // jsdom's typed queue occasionally delivers this click before the overlay
    // wires the button — re-tap until the review panel actually opens (the
    // panel render is idempotent, so a double-tap is harmless).
    for (let i = 0; i < 100 && !d.getElementById('ca-save-confirm'); i++) {
      if (i > 0 && i % 20 === 0) d.getElementById('btn-results-action').click();
      await wait(50);
    }
    d.getElementById('ca-save-confirm').click();
    await wait(200);
    const arch = JSON.parse(w.localStorage.getItem('crewAssist.archive'));
    R.ok(arch.every(e => e.detail && e.detail.sectors && e.detail.sectors.length), 'every saved entry carries its snapshot');
    R.ok(!d.getElementById('ca-arch-toast').classList.contains('hidden'), 'the save lands as a toast, not a pop-up');
    w.showArchiveOverlay();
    await wait(100);
    // v1.45.13: a fresh open lands on Month - All-time restores the
    // newest-first row order this reopen has always clicked through
    d.querySelector('.ca-arch-seg[data-scope="all"]').click();
    await wait(100);
    d.querySelectorAll('.ca-arch-row')[0].click();
    await wait(400);
    const sheet = d.getElementById('ca-arch-sub-sheet').textContent;
    R.ok(/Flight Overview/.test(sheet) && /IFA Breakdown/.test(sheet), 'archive reopen shows overview + breakdowns');
    R.ok(/The big one:/.test(sheet), 'overview regenerated from the frozen snapshot');
  }

  // Imported failure labels are text, never executable markup.
  {
    const { w, d } = await boot(APP);
    w.renderRosterConfirm({trips:[{ok:false,sectors:[{dep:'<img src=x onerror=alert(1)>',arr:'SIN',depDate:'2026-10-01'}],reason:'<b>bad</b>'}],days:[],flyingDays:0,skippedDays:0,monthLabel:'2026-10'}, 'Roster.pdf');
    const bubble=d.getElementById('chat-container').lastElementChild;
    R.ok(bubble.textContent.includes('<b>bad</b>') && !bubble.querySelector('img') && !bubble.querySelector('b b'), 'flagged routes and reasons are escaped');
    R.ok(!bubble.querySelector('.roster-trip-list'), 'no empty trip list is shown when all trips are flagged');
    const attention=bubble.querySelector('.roster-attention-list [data-inline-toggle]');
    R.ok(attention.getAttribute('aria-expanded')==='true' && attention.textContent.includes('1 trip'), 'warnings start open with an attention count');
    attention.click();R.ok(attention.getAttribute('aria-expanded')==='false' && attention.nextElementSibling.inert, 'attention details can be collapsed accessibly');
    attention.click();R.ok(attention.getAttribute('aria-expanded')==='true' && !attention.nextElementSibling.inert, 'attention details can be reopened');
    w.renderRosterConfirm({trips:[],days:[{ymd:'2026-10-01',kind:'other',code:'<img src=x>'}],flyingDays:0,skippedDays:0,monthLabel:'2026-10'}, 'Roster.pdf', '', {'2026-10':[{ymd:'2026-10-01',kind:'other',code:'OLD'}]});
    const diff=d.getElementById('chat-container').lastElementChild;
    R.ok(diff.textContent.includes('<img src=x>') && !diff.querySelector('img'), 'reimport comparison escapes roster-provided labels');
    const changes=diff.querySelector('.roster-change-list'), toggle=changes.querySelector('[data-inline-toggle]');
    R.ok(toggle && toggle.getAttribute('aria-expanded')==='false' && toggle.textContent.includes('Changes'), 'changes start compact');
    toggle.click();R.ok(toggle.getAttribute('aria-expanded')==='true' && toggle.nextElementSibling.classList.contains('is-open'), 'changes expand without spending actions');
  }

  // ---- UI: Discard builds nothing ----
  {
    const { w, d } = await boot(APP);
    const parsed = w.rosterParse(buildRoster(MONTH));
    w.renderRosterConfirm(parsed, 'Test Month.pdf');
    await wait(100);
    const bubble = d.getElementById('chat-container').lastElementChild;
    // v1.29.0: two-tap discard — the first tap arms, the second fires
    const dBtn = bubble.querySelector('.roster-discard-btn');
    R.eq(dBtn.textContent.trim(), 'Dismiss', 'dismissal describes the choices, not the already-imported roster');
    R.ok(bubble.textContent.includes('Import updates the calendar'), 'roster card distinguishes import from calculation choices');
    const tripList=bubble.querySelector('.roster-trip-list');
    const tripToggle=tripList && tripList.querySelector('.roster-trip-toggle'), tripPanel=tripList && tripList.querySelector('.roster-trip-panel');
    R.ok(tripToggle && tripToggle.getAttribute('aria-expanded')==='false' && !tripPanel.classList.contains('is-open'), 'trip list is compact and closed on import');
    R.ok(tripToggle.textContent.includes(parsed.trips.filter(t=>t.ok).length + ' trip'), 'trip list names its source and count');
    tripToggle.click();
    R.ok(tripPanel.classList.contains('is-open') && tripToggle.getAttribute('aria-expanded')==='true' && tripList.textContent.includes('SIN'), 'expanding keeps the roster routes available');
    R.ok(!bubble.querySelector('.roster-calc-all-btn').disabled, 'expanding trips does not spend calculation choices');
    dBtn.click();
    await wait(100);
    R.ok(dBtn.classList.contains('ca-twotap-armed'), 'first tap arms a red confirm instead of discarding');
    R.ok(!dBtn.disabled && !dBtn.classList.contains('pointer-events-none'), 'arming spends nothing');
    R.ok(!bubble.querySelector('.roster-build-btn').disabled, 'Build stays live while armed');
    R.ok(bubble.querySelector('.roster-discard-btn').textContent.trim() === 'Confirm', 'armed label reads simply Confirm');
    dBtn.click();
    await wait(700);
    R.eq(d.querySelectorAll('[data-calc-card]').length, 0, 'Discard builds no cards');
    R.ok(bubble.querySelector('.roster-discard-btn').classList.contains('pointer-events-none'), 'Discard is one-shot');
    R.ok(bubble.querySelector('.roster-build-btn').disabled, 'Discard spends Build');
    R.ok(bubble.querySelector('.roster-calc-all-btn').disabled, 'Discard spends Calculate all');
  }

  // ---- real-roster artifact (Jun 2025 SFO-SIN / Oct 2024 LAX-SIN): a long
  // duty is echoed across three day-rows — the op row (STD+FT, no STA), an
  // EMPTY echo row carrying only running totals, then the STA row two days
  // later. The empty row must not spawn a phantom sector or steal the
  // echo-merge key from the op row; the sector completes. ----
  {
    const { w } = await boot(APP, {});
    const spread = buildRoster([
      { date: '10Jun25', day: 'Tue' },
      { fn: 'SQ 33', sector: 'SFO-SIN', std: '2157', ft: '16:11' },
      { date: '11Jun25', day: 'Wed' },
      { fn: 'SQ 33', sector: 'SFO-SIN' },
      { date: '12Jun25', day: 'Thu' },
      { fn: 'SQ 33', sector: 'SFO-SIN', sta: '0508' },
    ]);
    const sp = w.rosterParse(spread);
    R.eq(sp.flights.length, 1, 'an empty echo row spawns no phantom sector');
    const s = sp.flights[0];
    R.eq(s.stdHm, '21:57', 'the op row keeps its STD');
    R.eq(s.staHm, '05:08', 'the two-days-later STA merges in');
    R.eq(s.ftHm, '16:11', 'the flight time carries over');
    R.eq(s.depDate, '2025-06-10', 'departure dates from the op row');
    R.eq(s.arrDate, '2025-06-12', 'arrival dates from the echo row');
  }

  process.exit(R.done());
})().catch(e => { console.error(e); process.exit(1); });
