// Roster import writes three independent stores; exercise each refused write.
// It is deliberately not an atomic transaction: successful sibling writes may remain.
const { boot, APP, R } = require('./_harness');
(async () => {
    const { w, d } = await boot(APP, { now: '2026-11-20T12:00:00+08:00' });
    const ls = w.localStorage, proto = w.Storage.prototype, realSet = proto.setItem, realGet = proto.getItem;
    const keys = ['crewAssist.upcoming', 'crewAssist.allFlights', 'crewAssist.dutyDays'];
    const oldLeg = { fn:'old', dep:'SIN', arr:'KUL', ymd:'2026-12-01', std:'09:00', sta:'10:00', stdYmd:'2026-12-01', staYmd:'2026-12-01' };
    const keepLeg = { fn:'keep', dep:'SIN', arr:'HKG', ymd:'2027-01-10', std:'09:00', sta:'13:00', stdYmd:'2027-01-10', staYmd:'2027-01-10' };
    const oldDay = { ymd:'2026-12-01', kind:'off', code:'OLD', loc:'', fns:[] };
    const keepDay = { ymd:'2027-01-10', kind:'off', code:'KEEP', loc:'', fns:[] };
    const archive = JSON.stringify([{ id:'saved', monthKey:'2026-12', sectorDate:'2026-12-01', flightType:'Layover', stationDisplay:'ZZZ', amount:55 }]);
    const seed = () => {
        realSet.call(ls, keys[0], JSON.stringify({'2026-12':[oldLeg], '2027-01':[keepLeg]}));
        realSet.call(ls, keys[1], JSON.stringify({'2026-12':[oldLeg], '2027-01':[keepLeg]}));
        realSet.call(ls, keys[2], JSON.stringify({'2026-12':[oldDay], '2027-01':[keepDay]}));
        realSet.call(ls, 'crewAssist.archive', archive);
        return Object.fromEntries(keys.map(k => [k, ls.getItem(k)]));
    };
    const parsed = () => ({ trips:[], days:[{ymd:'2026-12-05',kind:'fly',code:'NEW',loc:'',fns:['123']}], flights:[{fn:'123',ymd:'2026-12-05',depDate:'2026-12-05',arrDate:'2026-12-05',dep:'SIN',arr:'KUL',stdHm:'09:00',staHm:'10:00',ft:'01:00'}], flyingDays:1, skippedDays:0, monthLabel:'2026-12', reconcileMonths:['2026-12'] });
    try {
        for (const key of keys) for (const kind of ['throw', 'silent']) {
            const before = seed(), p = parsed(); let injected = false;
            proto.setItem = function(k,v) {
                if (k === key) { injected = true; if (kind === 'throw') throw Error('refused write'); return; }
                return realSet.call(this,k,v);
            };
            try { w.upcomingRemember(p); } finally { proto.setItem = realSet; }
            R.ok(injected && p.rosterStorageError, `${key}: ${kind} refusal marks import incomplete`);
            R.eq(ls.getItem(key), before[key], `${key}: ${kind} refusal leaves the refused store intact`);
            R.eq(ls.getItem('crewAssist.archive'), archive, `${key}: ${kind} refusal never touches saved earnings`);
            R.ok(keys.filter(k => k !== key).every(k => ls.getItem(k) !== before[k]), `${key}: successful sibling stores can still change; no atomicity is assumed`);
            R.ok(keys.every(k => JSON.parse(ls.getItem(k))['2027-01'].length === 1), `${key}: unrelated future month remains present`);
            w.renderRosterConfirm(p, 'Roster.pdf');
            const card = d.getElementById('chat-container').lastElementChild.textContent;
            R.ok(card.includes('Some roster data could not be saved') && card.includes('Calendar and next-flight details may be incomplete'), `${key}: ${kind} refusal warns on the import card`);
            // Retry against the actual partially-updated state, without reseeding.
            w.upcomingRemember(p);
            R.ok(!p.rosterStorageError, `${key}: ${kind} partial import is retryable`);
            R.ok(keys.every(k => {
                const value=JSON.parse(ls.getItem(k)), dec=value['2026-12'];
                return Array.isArray(dec) && dec.length===1 && (k===keys[2] ? dec[0].ymd==='2026-12-05' && dec[0].code==='NEW' : dec[0].ymd==='2026-12-05' && dec[0].fn==='123');
            }), `${key}: ${kind} retry reconciles all three stores to the imported month`);
            R.ok(keys.every(k=>JSON.stringify(JSON.parse(ls.getItem(k))['2027-01'])===JSON.stringify(JSON.parse(before[k])['2027-01'])), `${key}: ${kind} retry preserves future-month values exactly`);
            R.eq(ls.getItem('crewAssist.archive'),archive,`${key}: ${kind} retry does not touch saved earnings`);
        }
        for (const key of keys) for (const scenario of ['read-error','corrupt-json','invalid-array','empty-value']) {
            seed();
            if (scenario !== 'read-error') realSet.call(ls,key,scenario === 'corrupt-json' ? '{broken' : scenario === 'invalid-array' ? '[]' : '');
            const before=realGet.call(ls,key), p=parsed(); let injected=false;
            if (scenario === 'read-error') proto.getItem=function(k) { if(k===key && !injected){injected=true;throw Error('temporary read error');} return realGet.call(this,k); };
            try { w.upcomingRemember(p); } finally { proto.getItem=realGet; }
            R.ok((scenario !== 'read-error' || injected) && p.rosterStorageError, `${key}: ${scenario} marks import incomplete`);
            R.eq(realGet.call(ls,key),before,`${key}: ${scenario} does not overwrite existing bytes`);
            R.eq(realGet.call(ls,'crewAssist.archive'),archive,`${key}: ${scenario} leaves saved earnings alone`);
            w.renderRosterConfirm(p,'Roster.pdf');
            R.ok(d.getElementById('chat-container').lastElementChild.textContent.includes('Some roster data could not be saved'),`${key}: ${scenario} produces an honest warning`);
        }
        // A failed or corrupt read during the background sweep must not write
        // a synthetic empty list over an existing upcoming-flight store.
        for (const scenario of ['read-error','corrupt-json']) {
            seed(); if(scenario==='corrupt-json') realSet.call(ls,keys[0],'{broken');
            const before=realGet.call(ls,keys[0]);let injected=false;
            if(scenario==='read-error')proto.getItem=function(k){if(k===keys[0]&&!injected){injected=true;throw Error('temporary read error');}return realGet.call(this,k)};
            try { w.nextFlightExpirySweep(); } finally { proto.getItem=realGet; }
            R.eq(realGet.call(ls,keys[0]),before,`background sweep preserves upcoming store on ${scenario}`);
        }
        // Exercise the real summary-to-review handoff: an incomplete storage
        // write must prohibit removals even when the calculated trip is valid.
        seed();
        const trip={ok:true,type:'Layover',sectors:[{dep:'SIN',arr:'KUL',depDate:'2026-12-05',arrDate:'2026-12-05'}]};
        const payload={id:'new',monthKey:'2026-12',sectorDate:'2026-12-05',flightType:'Layover',stationDisplay:'KUL',amount:40};
        const results=[{trip,res:{grandTotal:40,detail:{sectors:[]},ifaDetails:[],lmaDetails:[],isTurnaround:false,archivePayload:payload}}];
        const runReview = failed => {
            const p=parsed(); p.trips=[trip]; p.rosterStorageError=failed; p.reconcileRosterSnapshot=w.rosterReconcileSnapshot();
            w.showRosterAllOverlay(results,0,0,p,true,[]);
            d.getElementById('btn-results-action').click();
            return d.getElementById('ca-save-review');
        };
        let review=runReview(true);
        R.ok(!!review && review.querySelectorAll('[data-archive-remove]').length===0 && review.textContent.includes('No removals are offered'), 'storage failure suppresses all removal choices in the actual save-review handoff');
        R.eq(ls.getItem('crewAssist.archive'),archive,'opening incomplete review does not change saved earnings');
        d.getElementById('ca-save-cancel').click();
        review=runReview(false);
        R.eq(review.querySelectorAll('[data-archive-remove]').length,1,'complete control offers the unmatched entry for explicit review');
        R.ok(!review.querySelector('[data-archive-remove]').checked,'complete control leaves removal unchecked');
        d.getElementById('ca-save-cancel').click();
        seed(); const p = parsed(); p.rosterStorageError = true; w.upcomingRemember(p);
        R.eq(p.rosterStorageError, false, 'successful retry clears the prior failure flag');
        R.eq(ls.getItem('crewAssist.archive'), archive, 'successful roster import does not modify saved earnings');
        w.renderRosterConfirm(p, 'Roster.pdf');
        R.ok(!d.getElementById('chat-container').lastElementChild.textContent.includes('Some roster data could not be saved'), 'successful retry no longer shows storage warning');
    } finally { proto.setItem = realSet; proto.getItem = realGet; w.close(); }
    process.exitCode = R.done() ? 1 : 0;
})().catch(e => { console.error(e); process.exit(1); });
