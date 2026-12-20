// Saved summaries explain qualifying reports and Singapore arrivals.
const { R, boot, wait, APP } = require('./_harness');
(async () => {
  const { w, d } = await boot(APP, { now: '2026-09-20T12:00:00+08:00' });
  const detail = (fn, date, dep = 'SIN') => ({ v:1, type:'Layover', rankRate:13.5, grandTotal:100, ifaTotal:80, lmaTotal:20,
    sectors:[{fn, dep, arr:'KTM', depYmd:date, ftHm:'4H 0M', sdpHm:'6H 30M', mult:1.3, amount:80, logic:'Flight'}], stations:[] });
  const ent = (id, date, fn, dep) => ({id, monthKey:date.slice(0,7), sectorDate:date, flightType:'Layover', stationDisplay:'KTM', amount:100, detail:detail(fn,date,dep)});
  const entries = [ent('eligible','2026-09-15','442'), ent('late','2026-09-14','443'), ent('out','2026-09-13','444','KTM'), ent('unknown','2026-09-12','445'), {id:'legacy',monthKey:'2026-09',sectorDate:'2026-09-11',stationDisplay:'HKT',amount:80}];
  const legs = [
    { fn:'442', dep:'SIN', ymd:'2026-09-15', stdYmd:'2026-09-15', rpt:'0700' },
    { fn:'443', dep:'SIN', ymd:'2026-09-14', stdYmd:'2026-09-14', rpt:'0701' },
    { fn:'444', dep:'KTM', ymd:'2026-09-13', stdYmd:'2026-09-13', rpt:'0000' },
    { fn:'999', dep:'SIN', ymd:'2026-09-12', stdYmd:'2026-09-12', rpt:'0000' },
    { fn:'888', dep:'SIN', ymd:'2026-09-09', stdYmd:'2026-09-10', rpt:'0000' },
    { fn:'777', dep:'SIN', ymd:'2026-09-08', stdYmd:'2026-09-08', rpt:'0000' }
  ];
  w.localStorage.setItem('crewAssist.archive', JSON.stringify(entries));
  w.localStorage.setItem('crewAssist.allFlights', JSON.stringify({'2026-09':legs}));
  R.eq(w.archAfterHours(entries[0]).length, 1, '0700 at SIN qualifies');
  R.eq(w.archAfterHours(entries[1]).length, 0, '0701 does not qualify');
  R.eq(w.archAfterHours(entries[2]).length, 0, 'outstation report does not qualify');
  R.eq(w.archAfterHours(entries[3]).length, 0, 'same date without matching flight is not attributed');
  R.eq(w.archAfterHours(entries[4]).length, 0, 'legacy entry with no sectors is not guessed');
  R.eq(w.archAfterHours(ent('overnight','2026-09-10','888')).length, 1, 'report-day and departure-day boundary matches by departure date');
  R.eq(w.archAfterHours(ent('midnight','2026-09-08','SQ 777')).length, 1, '0000 and SQ-prefixed flight qualify');
  R.eq(w.archAfterHours(entries[0], {'2026-09':[legs[0],legs[0]]}).length, 1, 'duplicate roster legs are not double-counted');
  const incoming = (time, overrides = {}) => ({ id:'return', detail:{ sectors:[Object.assign({fn:'123', dep:'KTM', arr:'SIN', depYmd:'2026-09-15', sta:time}, overrides)] } });
  for (const t of ['2230','2359','0000','0530','05:30']) R.eq(w.archAfterHours(incoming(t), {}).length, 1, t + ' arrival qualifies inclusive');
  for (const t of ['2229','0531','2460','1260','', 'bad']) R.eq(w.archAfterHours(incoming(t), {}).length, 0, t + ' arrival does not qualify');
  R.eq(w.archAfterHours(incoming('2230', {arr:'KUL'}), {}).length, 0, 'outstation arrival does not qualify');
  const rosterReturn = {'2026-09':[{fn:'123',dep:'KTM',arr:'SIN',ymd:'2026-09-15',stdYmd:'2026-09-15',sta:'2300',staYmd:'2026-09-16'}]};
  R.eq(w.archAfterHours(incoming(''), rosterReturn)[0].time, '2300', 'missing snapshot arrival uses matched roster');
  R.eq(w.archAfterHours(incoming('1200'), rosterReturn).length, 0, 'snapshot arrival takes priority over roster');
  const both = {detail:{sectors:[entries[0].detail.sectors[0], incoming('2230').detail.sectors[0]]}};
  const bothMatches = w.archAfterHours(both, {'2026-09':legs});
  R.eq(bothMatches.length, 2, 'report and arrival count separately');
  R.eq(w.archAfterHoursText(bothMatches), 'Your report time is 0700H, within the after-hours window of 0000H to 0700H. Your flight lands in Singapore at 2230H, and you end duty at 2300H after 30 minutes of post-landing duty. Both qualify for after-hours transport.', 'overview uses approved both-times copy');
  R.eq(w.archAfterHoursText(w.archAfterHours(incoming('0530'), {})), 'Your flight lands in Singapore at 0530H. With 30 minutes of post-landing duty, you end duty at 0600H, within the after-hours window of 2300H to 0600H. After-hours transport applies.', 'arrival-only approved copy');
  R.eq(w.archAfterHoursEnd('2359'), '0029', 'post-landing duty wraps to next day');
  R.eq(w.archAfterHoursEnd('0000'), '0030', 'post-landing duty after midnight');
  R.ok(w.archAfterHoursHtml(bothMatches).includes('Report at 0700H') && w.archAfterHoursHtml(bothMatches).includes('Landed at 2230H · End duty at 2300H'), 'breakdown identifies both event times');
  const breakdown = d.createElement('div'); breakdown.innerHTML = w.archAfterHoursHtml(bothMatches);
  const notes = Array.from(breakdown.querySelectorAll('p'));
  const rateNote = notes.find(p => p.textContent === '$32 per qualifying report or end duty.');
  R.ok(!!rateNote && rateNote.nextElementSibling.textContent === 'Not included in the COP total.', 'rate and COP notes occupy separate lines');
  R.ok(w.archAfterHoursText([bothMatches[0],bothMatches[0],bothMatches[1]]).endsWith('These times qualify for after-hours transport.'), 'multiple events use plural copy');
  R.ok(w.archAfterHoursHtml(bothMatches).includes('$64.00'), 'two qualifying events total $64');
  R.eq(w.archMidnightCount('2026-09'), 4, 'monthly salary count remains report-only');
  w.showArchiveOverlay(); await wait(100);
  d.querySelector('.ca-arch-seg[data-scope="all"]').click(); await wait(100);
  const row = d.querySelector('.ca-arch-row[data-id="eligible"] .ca-arch-rowmain');
  const icon = row.querySelector('[data-lucide="car-taxi-front"]');
  R.ok(!!icon && icon.getAttribute('aria-label') === 'After-hours transport', 'eligible row has an accessible taxi icon');
  R.ok(icon && icon.previousElementSibling.textContent === 'KTM' && icon.nextElementSibling.textContent.includes('15 Sep'), 'taxi icon sits between station and date');
  R.ok(!d.querySelector('.ca-arch-row[data-id="late"] [data-lucide="car-taxi-front"]') && !d.querySelector('.ca-arch-row[data-id="legacy"] [data-lucide="car-taxi-front"]'), 'nonqualifying and unknown rows have no taxi icon');
  d.querySelector('.ca-arch-row[data-id="eligible"]').click(); await wait(100);
  const body = d.getElementById('ca-arch-sub-body');
  R.ok(body.textContent.includes('Your report time is 0700H, within the after-hours window of 0000H to 0700H. After-hours transport applies.'), 'overview mentions qualifying report time');
  const overview = Array.from(body.querySelectorAll('span')).find(el => el.textContent === 'Flight Overview').parentElement.parentElement;
  const overviewParas = overview.querySelectorAll('p');
  R.ok(overviewParas.length === 2 && overviewParas[1].textContent.startsWith('Your report time is 0700H'), 'after-hours overview starts in its own paragraph');
  R.ok(body.textContent.indexOf('Flight Overview') < body.textContent.indexOf('After-hours Transport') && body.textContent.indexOf('After-hours Transport') < body.textContent.indexOf('IFA Breakdown'), 'transport section sits between overview and IFA breakdown');
  R.ok(body.textContent.includes('Report at 0700H') && body.textContent.includes('Grand Total$100.00'), 'section shows report time without changing COP grand total');
  w.localStorage.setItem('crewAssist.allFlights', JSON.stringify({'2026-09':[]}));
  w.openArchEntry('eligible');
  R.ok(!body.textContent.includes('After-hours Transport'), 'removing roster evidence removes the badge, not a guessed allowance');
  process.exit(R.done() ? 1 : 0);
})();
