// Input parsers; keep this versioned URL immutable.
function parseDuration(str) {
    if (!str) return null;
    const match = str.match(/^(\d{1,2}):?(\d{2})$/);
    if (!match) return null;
    const h = parseInt(match[1], 10);
    const m = parseInt(match[2], 10);
    if (m > 59) return null;
    const hours = h + (m / 60);
    return hours > 0 ? hours : null;
}

function parseHmToMinutes(s) {
    const m = String(s || '').match(/^(\d{1,2}):(\d{2})$/);
    if (!m) return null;
    return parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
}

function normSqFlight(raw) {
    const m = String(raw || '').trim().toUpperCase().replace(/\s+/g, '').match(/^(?:SQ|SIA)?0*(\d{1,4})[A-Z]?$/);
    return m ? m[1] : '';
}
