// Weather title, required map attribution and touch page-zoom controls.
const assert = require('node:assert/strict');
const { boot } = require('./_harness');
(async () => {
    const { w, d } = await boot();
    try {
        assert.equal(d.getElementById('weather-title').textContent, 'Singapore Weather');
        const credit = d.querySelector('.weather-map-credit');
        assert.equal(credit.textContent, '© OpenStreetMap contributors');
        assert.equal(credit.href, 'https://www.openstreetmap.org/copyright');
        assert.match(d.querySelector('meta[name="viewport"]').content, /maximum-scale=1\.0, user-scalable=no/);
        assert.ok([...d.styleSheets].some(sheet => [...sheet.cssRules].some(rule => rule.selectorText === 'html' && rule.style.getPropertyValue('touch-action') === 'manipulation')));
        for (const type of ['gesturestart', 'gesturechange']) {
            let reached = false;
            const listener = () => { reached = true; };
            w.addEventListener(type, listener, { once: true });
            const event = new w.Event(type, { bubbles: true, cancelable: true });
            d.getElementById('menu-lightbox-img').dispatchEvent(event);
            assert.equal(event.defaultPrevented, true, type + ' cancels browser gesture');
            assert.equal(reached, true, type + ' remains available to other handlers');
        }
        const input = d.getElementById('chat-input');
        const ordinary = new w.Event('input', { bubbles: true, cancelable: true });
        input.dispatchEvent(ordinary); assert.equal(ordinary.defaultPrevented, false);
        console.log('Weather title and touch zoom checks passed');
    } finally { w.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
