// Frozen date-display helper. Keep this URL immutable for cached app versions.
function formatLmaDay(dt) {
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const d = dt.getDate();
    const dd = (d < 10 ? '0' : '') + d;
    return dd + ' ' + months[dt.getMonth()] + ' ' + String(dt.getFullYear()).slice(-2);
}
