// Static server for the smoke rig: the real app (app.html), its compiled
// stylesheet, the repo rates.json, the repo ops.json, and the real sw.js for
// stamp checks.
const http = require('http');
const fs = require('fs');
const path = require('path');

const repo = path.resolve(__dirname, '..', '..');
const types = { '.html': 'text/html', '.css': 'text/css', '.js': 'text/javascript', '.json': 'application/json' };

http.createServer((req, res) => {
    const url = req.url.split('?')[0];
    const file = (url === '/' || url === '/app.html') ? path.join(__dirname, 'app.html')
        : url === '/tw.css' ? path.join(__dirname, 'tw.css')
        : url === '/rates.json' ? path.join(repo, 'rates.json')
        : url === '/ops.json' ? path.join(repo, 'ops.json')
        : url === '/sw.js' ? path.join(repo, 'sw.js')
        : url === '/weather-v2.js' ? path.join(repo, 'weather-v2.js')
        : url === '/weather-v1.js' ? path.join(repo, 'weather-v1.js')
        : url === '/lma-date-format-v1.js' ? path.join(repo, 'lma-date-format-v1.js')
        : url === '/display-format-v1.js' ? path.join(repo, 'display-format-v1.js')
        : url === '/input-parsing-v1.js' ? path.join(repo, 'input-parsing-v1.js')
        : url === '/allowance-brackets-v1.js' ? path.join(repo, 'allowance-brackets-v1.js')
        : url === '/roster-matching-v1.js' ? path.join(repo, 'roster-matching-v1.js')
        : url === '/ifa-rank-v1.js' ? path.join(repo, 'ifa-rank-v1.js')
        : url === '/vendor/html2canvas.min.js' ? path.join(repo, 'vendor', 'html2canvas.min.js')
        : /^\/vendor\/fonts\/[a-z0-9-]+\.woff2$/.test(url) ? path.join(repo, 'vendor', 'fonts', url.split('/').pop())
        : null;
    // v1.52.0: the menus walk's button step runs the app's own SQ fetch.
    // The rig has no SQ backend, so the endpoint answers the way an offline
    // upstream does — a clean 200 carrying an error payload. The app's own
    // saved-schedule fallback handles it (the seeded cabin cache renders
    // the card), and no resource-failure noise hits the console watchdog.
    // Fixture only: one known photo and one missing photo for the export rig.
    if (url === '/api/menu-photo') {
        const p = new URL(req.url, 'http://localhost').searchParams.get('path') || '';
        if (p.includes('DH099999_JCL.png')) { res.writeHead(502, {'Content-Type':'application/json'}); res.end('{"error":"source failed"}'); }
        else if (p.includes('DH026749-001_FCL.png')) {
            // Real proxy normalises a JPEG served by SQ under a .png URL.
            res.writeHead(200, { 'Content-Type':'image/jpeg' });
            res.end(fs.readFileSync(path.join(repo,'tests/fixtures/menu-photo-jpeg.jpg')));
        } else if (p.includes('DH021259_JCL.png')) {
            res.writeHead(200, { 'Content-Type':'image/png' });
            res.end(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==','base64'));
        } else { res.writeHead(404, {'Content-Type':'application/json'}); res.end('{"error":"Photo unavailable"}'); }
        return;
    }
    if (url === '/api/sq') { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ error: 'offline in the smoke rig' })); return; }
    if (!file || !fs.existsSync(file)) { res.writeHead(404).end('nope'); return; }
    res.writeHead(200, { 'Content-Type': types[path.extname(file)] || 'text/plain' });
    res.end(fs.readFileSync(file));
}).listen(Number(process.env.CA_TEST_SMOKE_PORT || 8799), '0.0.0.0', function () {
    console.log('smoke server on ' + this.address().port);
    if (process.send) process.send({ type: 'ready', port: this.address().port });
});
