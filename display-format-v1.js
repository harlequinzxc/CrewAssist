// Display-only helpers; keep this versioned URL immutable.
function formatHoursHM(decimalHours) {
    const totalMinutes = Math.round(Number(decimalHours) * 60);
    const hh = Math.floor(totalMinutes / 60);
    const mm = totalMinutes % 60;
    return hh + 'H ' + String(mm).padStart(2, '0') + 'M';
}

function formatMoney(n) {
    const x = Number(n);
    if (!isFinite(x)) return '$0.00';
    const sign = x < 0 ? '-' : '';
    const parts = Math.abs(x).toFixed(2).split('.');
    parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return sign + '$' + parts[0] + '.' + parts[1];
}

function archWorkFmt(mins) {
    const n = Math.round(mins), h = Math.floor(n / 60), m = n % 60;
    return h + 'h' + (m ? ' ' + m + 'm' : '');
}
