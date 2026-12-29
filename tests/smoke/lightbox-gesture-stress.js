// Focused real-pointer stress check for the photo rail's final-dish resistance.
// Uses controlled data-URL photos, not the live SQ image service or a real phone.
const { startFixtureServer } = require('./fixture-server');
const assert = require('assert');
const puppeteer = require('puppeteer-core');
process.env.LD_LIBRARY_PATH = ['/tmp/chr-libs/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
const chromium = require('@sparticuz/chromium').default;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
const prelude = process.env.CA_TEST_GESTURE_PRELUDE === '1';
const menuContext = process.env.CA_TEST_MENU_CONTEXT === '1';
const negativeAxis = process.env.CA_TEST_SKIP_AXIS_MOVE === '1';
const iterations = negativeAxis ? 1 : (prelude ? 10 : 20);
const gif = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
(async () => {
    const server = await startFixtureServer();
    let browser;
    try {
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
        if (menuContext) {
            // Match the full smoke: a saved flight viewer is already open,
            // then the device viewport narrows before opening the photo rail.
            const date = await page.evaluate(() => {
                const dt = new Date(); dt.setDate(dt.getDate() + 7);
                const day = dt.getFullYear() + '-' + String(dt.getMonth() + 1).padStart(2, '0') + '-' + String(dt.getDate()).padStart(2, '0');
                const fd = { departureAirportCode:'SIN', departureCityName:'SINGAPORE', arrivalAirportCode:'REP', arrivalCityName:'SIEM REAP ANGKOR', departureLocalDate:day+' 09:20:00', arrivalLocalDate:day+' 10:45:00', departureUtcDate:day+' 01:20:00', arrivalUtcDate:day+' 03:45:00', flightDuration:'2h 25m' };
                localStorage.setItem('SQ836:'+day+':CABINS',JSON.stringify({timestamp:Date.now(),data:{statusCode:200,aircraftType:'787-10',cabinClasses:['JCL'],legs:[{flightDetails:fd}]}}));
                localStorage.setItem('SQ836:'+day+':JCL',JSON.stringify({timestamp:Date.now(),data:{statusCode:200,legs:[{flightDetails:fd}]}}));
                return day;
            });
            await page.evaluate(d => openNextFlightViewer('836',d),date);
            await sleep(600);
            await page.setViewport({ width:375, height:812, hasTouch:true });
            await sleep(400);
            assert(await page.evaluate(() => !document.getElementById('menu-backdrop').classList.contains('hidden') && !document.getElementById('menu-sheet').classList.contains('translate-y-full')), 'saved menu viewer is open');
        }
        const cdp = await page.createCDPSession();
        for (let i = 0; i < iterations; i++) {
            if (prelude) {
                // Reproduce the full smoke's preceding pinch, quick veil tap,
                // single-photo spring and dismiss before testing the rail.
                const pinch = async () => {
                    await page.evaluate(a => openMenuLightbox(a), png); await sleep(300);
                    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 100, y: 300, id: 1 }, { x: 260, y: 300, id: 2 }] });
                    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 60, y: 260, id: 1 }, { x: 320, y: 340, id: 2 }] });
                    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
                };
                await pinch(); await sleep(600);
                await page.evaluate(() => closeMenuLightbox());
                await page.waitForFunction(() => document.getElementById('menu-lightbox').classList.contains('hidden'));
                await pinch(); await sleep(120);
                await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 12, y: 500, id: 3 }] });
                await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
                await page.waitForFunction(() => document.getElementById('menu-lightbox').classList.contains('hidden'));
                const first = await page.evaluate((a, b) => {
                    openMenuLightbox(a, [{ src: a, name: 'First' }, { src: b, name: 'Last' }]);
                    const img = document.getElementById('menu-lightbox-img'); img.style.width = '200px'; img.style.height = '200px';
                    const r = img.getBoundingClientRect(); return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) };
                }, png, gif);
                await sleep(300);
                await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...first, id: 4 }] });
                await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(400);
                await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...first, id: 5 }] });
                await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: first.x, y: first.y + 40, id: 5 }] });
                await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(600);
                await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...first, id: 6 }] });
                await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: first.x, y: first.y + 100, id: 6 }] });
                await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
                await page.waitForFunction(() => document.getElementById('menu-lightbox').classList.contains('hidden'));
            }
            const center = await page.evaluate((a, b) => {
                openMenuLightbox(a, [{ src: a, name: 'First' }, { src: b, name: 'Last' }]);
                const img = document.getElementById('menu-lightbox-img');
                img.style.width = '200px'; img.style.height = '200px';
                const r = img.getBoundingClientRect();
                return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height / 2) };
            }, png, gif);
            await sleep(300);
            await page.evaluate(() => {
                window.__axisEvents = [];
                window.__axisObserver = e => window.__axisEvents.push({type:e.type,target:e.target && (e.target.id || e.target.tagName),x:e.clientX,y:e.clientY,pointerId:e.pointerId});
                ['pointerdown','pointermove','pointerup','pointercancel'].forEach(t=>window.addEventListener(t,window.__axisObserver,true));
            });
            await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ ...center, id: 7 }] });
            await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: center.x - 25, y: center.y + 3, id: 7 }] });
            if (!negativeAxis) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: center.x - 100, y: center.y + 220, id: 7 }] });
            await sleep(200);
            const axis = await page.evaluate(() => ({transform:document.getElementById('menu-lightbox-img').style.transform,events:window.__axisEvents}));
            assert(/^translate\(-100px, 0px\) scale\(0\.95\)$/.test(axis.transform), `Iteration ${i+1}: axis lock pose ${JSON.stringify(axis)}`);
            await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
            await page.evaluate(() => { ['pointerdown','pointermove','pointerup','pointercancel'].forEach(t=>window.removeEventListener(t,window.__axisObserver,true)); delete window.__axisObserver; delete window.__axisEvents; });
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
        console.log(`${iterations}/${iterations} controlled axis-lock, photo-rail swipe and end-resistance sequences passed${prelude ? ' with gesture prelude' : ''}${menuContext ? ' over saved menu viewer' : ''}`);
    } finally {
        if (browser) await browser.close();
        await server.stop();
    }
})().catch(e => { console.error(e); process.exitCode = 1; });
