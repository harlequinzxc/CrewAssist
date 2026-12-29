// Focused real-pointer stress check for the photo rail's final-dish resistance.
// Uses controlled data-URL photos, not the live SQ image service or a real phone.
const { spawn, execFileSync } = require('child_process');
const path = require('path');
const assert = require('assert');
const puppeteer = require('puppeteer-core');
process.env.LD_LIBRARY_PATH = ['/tmp/chr-libs/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
const chromium = require('@sparticuz/chromium').default;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const root = path.resolve(__dirname, '../..');
const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const gif = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
(async () => {
    execFileSync(process.execPath, [path.join(__dirname, 'build-app.js')], { stdio: 'inherit' });
    const server = spawn(process.execPath, [path.join(__dirname, 'server.js')], { stdio: ['ignore', 'inherit', 'inherit', 'ipc'] });
    let browser;
    try {
        await new Promise((resolve, reject) => {
            const timer = setTimeout(() => reject(Error('smoke server readiness timed out')), 15000);
            server.on('message', msg => { if (msg && msg.type === 'ready') { clearTimeout(timer); resolve(); } });
            server.once('error', e => { clearTimeout(timer); reject(e); });
            server.once('exit', code => { clearTimeout(timer); reject(Error('smoke server exited: ' + code)); });
        });
        browser = await puppeteer.launch({ executablePath: await chromium.executablePath(), args: chromium.args, headless: chromium.headless, defaultViewport: { width: 390, height: 844, hasTouch: true } });
        const page = await browser.newPage();
        await page.setRequestInterception(true);
        page.on('request', r => r.url().startsWith('http://127.0.0.1:8799/') ? r.continue() : r.abort());
        await page.evaluateOnNewDocument(() => {
            localStorage.setItem('crewAssist.profile', JSON.stringify({ name: 'Test', gender: 'M', rank: 'FS' }));
            localStorage.setItem('crewAssist.wnSeen', '99.0.0');
            localStorage.setItem('crewAssist.spotMainDone', '1');
            localStorage.setItem('crewAssist.installHintDone', '1');
        });
        await page.goto('http://127.0.0.1:8799/', { waitUntil: 'domcontentloaded' });
        await page.waitForFunction(() => typeof openMenuLightbox === 'function');
        const cdp = await page.createCDPSession();
        for (let i = 0; i < 20; i++) {
            const center = await page.evaluate((a, b) => {
                openMenuLightbox(a, [{ src: a, name: 'First' }, { src: b, name: 'Last' }]);
                const img = document.getElementById('menu-lightbox-img');
                img.style.width = '200px'; img.style.height = '200px';
                const r = img.getBoundingClientRect();
                return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) };
            }, png, gif);
            await sleep(300);
            await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...center, id: 7 }] });
            await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: center.x - 100, y: center.y, id: 7 }] });
            await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
            await sleep(700);
            const before = await page.evaluate(({ x, y }) => {
                const img = document.getElementById('menu-lightbox-img'), r = img.getBoundingClientRect();
                return { caption: document.getElementById('menu-lightbox-dish').textContent, target: (document.elementFromPoint(x, y) || {}).id, rect: { x: r.x, y: r.y, width: r.width, height: r.height }, transform: img.style.transform, flipClass: img.classList.contains('ca-lb-flip') };
            }, center);
            await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...center, id: 8 }] });
            await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: center.x - 100, y: center.y, id: 8 }] });
            await sleep(200);
            const transform = await page.evaluate(() => document.getElementById('menu-lightbox-img').style.transform);
            try { assert.strictEqual(before.caption, 'Last'); assert(/translate\(-30px, 0px\)/.test(transform)); }
            catch (e) { throw Error(`Iteration ${i + 1}: ${e.message}; before=${JSON.stringify(before)}; transform=${transform}`); }
            await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
            await sleep(500);
            await page.evaluate(() => closeMenuLightbox());
            await page.waitForFunction(() => document.getElementById('menu-lightbox').classList.contains('hidden'));
        }
        await cdp.detach();
        console.log('20/20 controlled photo-rail swipe and end-resistance sequences passed');
    } finally {
        if (browser) await browser.close();
        server.kill();
    }
})().catch(e => { console.error(e); process.exitCode = 1; });
