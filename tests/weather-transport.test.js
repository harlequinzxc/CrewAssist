// Test the real serverless handler without network access.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../api/weather.js'), 'utf8');
const response = () => ({ headers: {}, setHeader(k, v) { this.headers[k.toLowerCase()] = v; }, status(n) { this.code = n; return this; }, json(v) { this.value = v; return this; } });
(async () => {
    const { default: handler } = await import('data:text/javascript,' + encodeURIComponent(source));
    const oldFetch = globalThis.fetch, oldNow = Date.now;
    Date.now = () => Date.parse('2026-09-15T16:05:00Z'); // 00:05 on 16 Sep in Singapore
    let calls = [], mode = 'ok';
    globalThis.fetch = async (url, options) => {
        calls.push({ url, options });
        if (mode === 'error' || (mode === 'today-down' && url.includes('date=2026-09-16'))) throw Error('network');
        if (mode === 'redirect') return new Response('', { status: 302, headers: { Location: 'https://example.com/' } });
        if (mode === 'html') return new Response('<html>', { headers: { 'content-type': 'text/html' } });
        if (mode === 'large') return new Response('x'.repeat(1024 * 1024 + 1), { headers: { 'content-type': 'application/json' } });
        if (mode === 'invalid') return new Response('{', { headers: { 'content-type': 'application/json' } });
        return new Response(url.includes('/observations') ? '[]' : url.includes('/weather-radar-images/') ? '{"data":{"records":[{"timestamp":"x"}]}}' : '{"items":[]}', { headers: { 'content-type': 'application/json' } });
    };
    try {
        let r = await handler({ method: 'POST', query: { kind: 'radar' } }, response());
        assert.equal(r.code, 405);
        for (const kind of ['__proto__', 'https://example.com', ['radar'], undefined]) {
            r = await handler({ method: 'GET', query: { kind } }, response());
            assert.equal(r.code, 400);
        }
        assert.equal(calls.length, 0);
        for (const kind of ['radar', 'forecast', 'observations']) {
            r = await handler({ method: 'GET', query: { kind, url: 'https://example.com' } }, response());
            assert.equal(r.code, 200);
            assert.deepEqual(r.value, kind === 'observations' ? [] : kind === 'radar' ? { records: [{ timestamp: 'x' }, { timestamp: 'x' }] } : { items: [] });
            assert.equal(r.headers['cache-control'], 'no-store');
            assert.equal(calls.at(-1).options.redirect, 'manual');
            assert.ok(!calls.at(-1).url.includes('example.com'));
        }
        assert.equal(calls[0].url, 'https://api-open.data.gov.sg/v2/real-time/api/weather-radar-images/70km?date=2026-09-16');
        assert.equal(calls[1].url, 'https://api-open.data.gov.sg/v2/real-time/api/weather-radar-images/70km?date=2026-09-15');
        mode = 'today-down';
        r = await handler({ method: 'GET', query: { kind: 'radar' } }, response());
        assert.equal(r.code, 200, 'previous Singapore day remains available when today has no records');
        assert.deepEqual(r.value, { records: [{ timestamp: 'x' }] });
        for (mode of ['error', 'redirect', 'html', 'large', 'invalid']) {
            r = await handler({ method: 'GET', query: { kind: 'radar' } }, response());
            assert.equal(r.code, 502, mode);
        }
        console.log('Weather transport checks passed');
    } finally { globalThis.fetch = oldFetch; Date.now = oldNow; }
})().catch(error => { console.error(error); process.exitCode = 1; });
