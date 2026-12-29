// Roster grouping and saved-entry signatures; keep this URL immutable.
function rosterChainTrips(flights) {
    const raw = [];
    let cur = null;
    flights.forEach(f => {
        if (!cur) { cur = { sectors: [], startOk: f.dep === 'SIN' }; raw.push(cur); }
        cur.sectors.push(f);
        if (f.arr === 'SIN') cur = null;
    });
    // same-day back-to-back turnarounds at SIN are one 4-sector day
    const merged = [];
    raw.forEach(t => {
        const prev = merged[merged.length - 1];
        if (prev && prev.sectors.length + t.sectors.length <= 4 &&
            prev.sectors[prev.sectors.length - 1].arrDate === t.sectors[0].depDate &&
            prev.sectors[0].dep === 'SIN' && t.sectors[t.sectors.length - 1].arr === 'SIN') {
            prev.sectors = prev.sectors.concat(t.sectors);
        } else merged.push(t);
    });
    return merged.map(t => {
        const last = t.sectors[t.sectors.length - 1];
        const trip = { sectors: t.sectors, type: 'Layover', stations: [], ok: true, reason: '' };
        if (!t.startOk) { trip.ok = false; trip.reason = 'starts outside Singapore (roster begins mid-trip)'; }
        else if (last.arr !== 'SIN') { trip.ok = false; trip.reason = 'does not return to Singapore before the roster ends'; }
        else if (t.sectors.length !== 2 && t.sectors.length !== 4) { trip.ok = false; trip.reason = t.sectors.length + ' sectors (calculator supports 2 or 4)'; }
        if (t.sectors.some(s => !s.stdHm || !s.staHm || (!s.ftHm && !s.paxing) || !s.depDate || !s.arrDate)) {
            trip.ok = false; trip.reason = (trip.reason ? trip.reason + '; ' : '') + 'some times could not be read';
        }
        // v1.43.0 hotfix: the Layover/Turnaround call moves ABOVE the
        // ok-return — the calendar tags 3-sector stops (SIN-KUL-PEN-SIN)
        // and the calculator's 2-or-4 support must not freeze them as
        // default-Layover. Values for priced trips are unchanged.
        let maxGround = -1;
        for (let i = 0; i < t.sectors.length - 1; i++) {
            const a = t.sectors[i], b = t.sectors[i + 1];
            const am = a.arrDate && a.staHm ? new Date(a.arrDate + 'T' + a.staHm + ':00') : null;
            const bm = b.depDate && b.stdHm ? new Date(b.depDate + 'T' + b.stdHm + ':00') : null;
            const g = am && bm ? (bm - am) / 60000 : 99999;
            if (g > maxGround) maxGround = g;
        }
        trip.type = maxGround <= 360 ? 'Turnaround' : 'Layover';
        if (!trip.ok) return trip;
        for (let i = 0; i < t.sectors.length - 1; i++) {
            const a = t.sectors[i], b = t.sectors[i + 1];
            if (a.arr === 'SIN') continue;
            // v1.40.0: stations are per-VISIT ground time. The old
            // builder merged a double shuttle's two stays into one
            // first-in-last-out record (PEN 1102-1809), a phantom
            // 7-hour "presence" that counted the SIN out-and-back in
            // the middle — harmless while turnarounds never earned
            // LMA, but under Clause 36(4) it would buy a lunch the
            // crew never sat through. Each stay is its own station.
            trip.stations.push({ code: a.arr, inDate: a.arrDate, inTime: a.staHm, inFn: a.fn, outDate: b.depDate, outTime: b.stdHm, outFn: b.fn });
        }
        return trip;
    });
}

function archiveSignature(e) {
    return [e.monthKey, e.sectorDate, e.flightType, e.stationDisplay].join('|');
}
