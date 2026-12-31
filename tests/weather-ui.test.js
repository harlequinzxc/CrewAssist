// Exercise the shipping chip, sheet, live transport handling and radar slider.
const assert = require('node:assert/strict');
const { boot, wait } = require('./_harness');
const doc = id => ({ timestamp: `${id.slice(0,4)}-${id.slice(4,6)}-${id.slice(6,8)}T${id.slice(8,10)}:${id.slice(10,12)}:00+08:00`, image: { url: 'https://dgs-backend-app-assets-production.s3.ap-southeast-1.amazonaws.com/nea-rain-radar-images/png/70km/' + id + '.png' } });
(async () => {
    let radar = [doc('202609151235', '  %'), doc('202609151240', '  /')], calls = [], failForecast = false;
    const { w, d } = await boot(null, { now: '2026-09-15T04:40:00Z', seed(win) {
        const original = win.fetch;
        win.fetch = async (url, options) => {
            if (!String(url).includes('/api/weather?kind=')) return original(url, options);
            const kind = String(url).split('=')[1]; calls.push(kind);
            if (kind === 'forecast' && failForecast) throw Error('down');
            const payload = kind === 'radar' ? { records: radar } : kind === 'observations' ? [{ name: 'Changi', temp_celcius: 27, relative_humidity: 80 }] : { data: { items: [{ valid_period: { start: '2026-09-15T12:00:00+08:00', end: '2026-09-15T14:00:00+08:00' }, forecasts: [{ area: 'Changi', forecast: 'Cloudy' }] }] } };
            return new Response(JSON.stringify(payload), { status: 200, headers: { 'Content-Type': 'application/json' } });
        };
    }});
    try {
        const nativeTimeout = w.setTimeout.bind(w); let periodic;
        w.setTimeout = (fn, delay, ...args) => { if (delay === 120000) { periodic = fn; return nativeTimeout(fn, delay, ...args); } return nativeTimeout(fn, delay, ...args); };
        const chip = d.querySelector('[data-intent="weather"]');
        assert.ok(chip); chip.click(); await wait(100);
        assert.deepEqual(calls.slice(0,3).sort(), ['forecast', 'observations', 'radar']);
        assert.match(d.getElementById('weather-forecast-list').textContent, /Cloudy: Changi/);
        assert.match(d.getElementById('weather-observations-list').textContent, /Changi: 27.0/);
        assert.match(d.getElementById('weather-observations-status').textContent, /freshness cannot be verified/);
        assert.match(d.getElementById('weather-radar-image').src, /^https:\/\/dgs-backend-app-assets-production\.s3\.ap-southeast-1\.amazonaws\.com\//);
        assert.equal(typeof periodic, 'function', 'open sheet schedules an automatic refresh');
        const beforeTimer = calls.length; periodic(); await wait(100);
        assert.equal(calls.length, beforeTimer + 3, 'timer refreshes all sources');
        const slider = d.getElementById('weather-slider');
        assert.equal(slider.max, '1'); assert.equal(slider.value, '1');
        slider.value = '0'; slider.dispatchEvent(new w.Event('input', { bubbles: true }));
        assert.match(slider.getAttribute('aria-valuetext'), /historical/);
        const selected = slider.getAttribute('aria-valuetext');
        radar = [doc('202609151235','  %'), doc('202609151240','  /'), doc('202609151245','  2')];
        failForecast = true;
        w.dispatchEvent(new w.Event('online')); await wait(100);
        assert.equal(slider.max, '2'); assert.equal(slider.getAttribute('aria-valuetext'), selected);
        assert.match(d.getElementById('weather-forecast-status').textContent, /Unavailable/);
        assert.match(d.getElementById('weather-observations-list').textContent, /Changi/);
        slider.value = '2'; slider.dispatchEvent(new w.Event('input', { bubbles: true }));
        radar = [doc('202609151240','  /'), doc('202609151245','  2'), doc('202609151250','  5')];
        w.dispatchEvent(new w.Event('online')); await wait(100);
        assert.equal(slider.value, '2', 'latest follows newly available frames');
        assert.match(d.getElementById('weather-radar-status').textContent, /future/, 'future frame is not labelled current');
        Object.defineProperty(d, 'hidden', { configurable: true, value: true });
        d.dispatchEvent(new w.Event('visibilitychange')); const hiddenCalls = calls.length; await wait(20);
        assert.equal(calls.length, hiddenCalls, 'hidden sheet does not refresh');
        Object.defineProperty(d, 'hidden', { configurable: true, value: false });
        d.dispatchEvent(new w.Event('visibilitychange')); await wait(100);
        assert.equal(calls.length, hiddenCalls + 3, 'returning to the app refreshes all feeds');
        const imageBefore = d.getElementById('weather-radar-image').src;
        radar = [{ timestamp:'2026-09-15T12:50:00+08:00', image:{ url:'https://example.com/evil.png' } }];
        w.dispatchEvent(new w.Event('online')); await wait(100);
        assert.equal(d.getElementById('weather-radar-image').src, imageBefore, 'unapproved image host is rejected');
        assert.match(d.getElementById('weather-radar-status').textContent, /Refresh failed/);
        Object.defineProperty(w.navigator, 'onLine', { configurable: true, value: false });
        const offlineCalls = calls.length; w.dispatchEvent(new w.Event('offline')); await wait(20);
        assert.match(d.getElementById('weather-radar-status').textContent, /Offline/);
        assert.match(d.getElementById('weather-forecast-status').textContent, /Offline/);
        assert.equal(calls.length, offlineCalls);
        d.getElementById('weather-close').click();
        assert.ok(d.getElementById('weather-sheet').classList.contains('translate-y-full'));
        const before = calls.length; w.dispatchEvent(new w.Event('online')); await wait(50);
        assert.equal(calls.length, before, 'closed sheet does not refresh');
        console.log('Weather UI checks passed');
    } finally { w.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
