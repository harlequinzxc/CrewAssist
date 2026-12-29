// Test-only prototype: the current rank rule with its profile made explicit.
// This is not loaded by the application.
function ifaRankForProfile(profile, ymd) {
    const rank = profile ? String(profile.rank || '') : '';
    if (rank !== 'FS' && rank !== 'FSS') return rank;
    const solo = profile ? String(profile.firstSoloYMD || '') : '';
    if (!/^\d{4}-\d{2}-\d{2}$/.test(solo) || !/^\d{4}-\d{2}-\d{2}$/.test(String(ymd || ''))) return rank;
    const flight = new Date(ymd + 'T00:00:00');
    const cutoff = new Date(solo + 'T00:00:00');
    if (isNaN(flight.getTime()) || isNaN(cutoff.getTime())) return rank;
    cutoff.setMonth(cutoff.getMonth() + 24);
    return flight < cutoff ? ('Jr. ' + rank) : rank;
}
module.exports={ifaRankForProfile};
