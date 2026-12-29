// Existing bracket lookup. Keep this versioned URL immutable.
function getBracketMultiplier(brackets, hours) {
    const list = (brackets || []).slice().sort((a, b) => {
        const am = a.maxHours == null ? Infinity : Number(a.maxHours);
        const bm = b.maxHours == null ? Infinity : Number(b.maxHours);
        return am - bm;
    });
    const h = Number(hours);
    for (let i = 0; i < list.length; i++) {
        const max = list[i].maxHours;
        if (max == null || h <= Number(max)) return Number(list[i].multiplier);
    }
    return 1;
}
