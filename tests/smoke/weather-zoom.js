// Mobile Chromium touch zoom and menu-photo pinch checks with local fixtures.
const { startFixtureServer } = require('./fixture-server');
const assert = require('node:assert/strict');
const puppeteer = require('puppeteer-core');
process.env.LD_LIBRARY_PATH = ['/tmp/chr-libs/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
const chromium = require('@sparticuz/chromium').default;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const png = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
(async () => {
    const server = await startFixtureServer({ port: 8803 }); let browser;
    try {
        browser = await puppeteer.launch({ executablePath: await chromium.executablePath(), args: chromium.args, headless: chromium.headless, defaultViewport: { width:390, height:844, isMobile:true, hasTouch:true, deviceScaleFactor:1 } });
        const page = await browser.newPage();
        await page.setRequestInterception(true);
        page.on('request', r => r.url().startsWith('http://127.0.0.1:8803/') || r.url().startsWith('data:') ? r.continue() : r.abort());
        await page.evaluateOnNewDocument(() => {
            localStorage.setItem('crewAssist.profile', JSON.stringify({name:'Test',gender:'Male',rank:'FS'}));
            localStorage.setItem('crewAssist.wnSeen','1.74.2'); localStorage.setItem('crewAssist.spotMainDone','1'); localStorage.setItem('crewAssist.installHintDone','1');
        });
        await page.goto('http://127.0.0.1:8803/', {waitUntil:'domcontentloaded'});
        await page.waitForFunction(() => typeof isChatBusy === 'function' && !isChatBusy());
        const cdp = await page.createCDPSession();
        assert.equal(await page.$eval('#weather-title', e => e.textContent), 'Singapore Weather');
        assert.equal(await page.$eval('.weather-map-credit', e => e.textContent), '© OpenStreetMap contributors');
        assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).touchAction), 'manipulation');
        const scale = () => page.evaluate(() => visualViewport.scale);
        assert.ok(Math.abs(await scale() - 1) < .01);
        const point = (id,x,y) => ({id,x,y,radiusX:1,radiusY:1,force:1});
        await cdp.send('Input.dispatchTouchEvent', {type:'touchStart',touchPoints:[point(1,160,300),point(2,230,300)]});
        for (const delta of [45,60,75,90]) { await cdp.send('Input.dispatchTouchEvent', {type:'touchMove',touchPoints:[point(1,195-delta,300),point(2,195+delta,300)]}); await sleep(80); }
        await cdp.send('Input.dispatchTouchEvent', {type:'touchEnd',touchPoints:[]});
        await sleep(250); assert.ok(Math.abs(await scale() - 1) < .01, 'pinch does not zoom the app viewport');
        await page.touchscreen.tap(195,300); await sleep(80); await page.touchscreen.tap(195,300); await sleep(400);
        assert.ok(Math.abs(await scale() - 1) < .01, 'double tap does not zoom the app viewport');
        await page.evaluate(src => { openMenuLightbox(src); const img=document.getElementById('menu-lightbox-img'); img.style.width='200px'; img.style.height='200px'; }, png);
        await sleep(400);
        const rect = await page.$eval('#menu-lightbox-img', e => { const r=e.getBoundingClientRect(); return {x:r.x,y:r.y,w:r.width,h:r.height}; });
        const cx=rect.x+rect.w/2, cy=rect.y+rect.h/2;
        await cdp.send('Input.dispatchTouchEvent', {type:'touchStart',touchPoints:[point(1,cx-35,cy),point(2,cx+35,cy)]});
        await cdp.send('Input.dispatchTouchEvent', {type:'touchMove',touchPoints:[point(1,cx-65,cy),point(2,cx+65,cy)]});
        await sleep(80);
        const transform = await page.$eval('#menu-lightbox-img',e=>e.style.transform);
        const match = /scale\(([^)]+)\)/.exec(transform); assert.ok(match && Number(match[1])>1.1, 'photo-specific pinch still zooms the photo: '+transform);
        assert.ok(Math.abs(await scale() - 1) < .01, 'photo pinch does not zoom the page');
        await cdp.send('Input.dispatchTouchEvent', {type:'touchEnd',touchPoints:[]});
        const control = await browser.newPage();
        await control.goto('data:text/html,<meta name="viewport" content="width=device-width,initial-scale=1"><p>Pinch control</p>',{waitUntil:'domcontentloaded'});
        const probe = await control.createCDPSession();
        await probe.send('Input.dispatchTouchEvent', {type:'touchStart',touchPoints:[point(1,160,300),point(2,230,300)]});
        for (const delta of [45,60,75,90]) { await probe.send('Input.dispatchTouchEvent', {type:'touchMove',touchPoints:[point(1,195-delta,300),point(2,195+delta,300)]}); await sleep(80); }
        await probe.send('Input.dispatchTouchEvent', {type:'touchEnd',touchPoints:[]});
        await sleep(250); const controlScale=await control.evaluate(() => ({scale:visualViewport.scale,meta:document.querySelector('meta[name="viewport"]').content, width:innerWidth, touch:navigator.maxTouchPoints}));
        assert.ok(controlScale.scale>1.1, 'positive control verifies Chromium pinch can zoom: '+JSON.stringify(controlScale));
        await control.close(); console.log('Mobile Chromium page zoom and photo pinch checks passed');
    } finally { if (browser) await browser.close(); await server.stop(); }
})().catch(e => { console.error(e); process.exitCode=1; });
