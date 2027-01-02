// Real Chromium weather sheet workflow with deterministic upstream fixtures.
const { startFixtureServer } = require('./fixture-server');
const puppeteer = require('puppeteer-core');
process.env.LD_LIBRARY_PATH = ['/tmp/chr-libs/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
const chromium = require('@sparticuz/chromium').default;
const assert = require('node:assert/strict');
const sleep = ms => new Promise(r => setTimeout(r, ms));
(async () => {
    const server = await startFixtureServer({ port: 8801 }); let browser;
    try {
        browser = await puppeteer.launch({ executablePath: await chromium.executablePath(), args: chromium.args, headless: chromium.headless, defaultViewport: { width: 320, height: 720, hasTouch: true } });
        const page = await browser.newPage(), errors = []; page.on('pageerror', e => errors.push(e.message));
        let calls = 0, fail = false, delayHistory = false;
        const doc = id => ({ timestamp: `${id.slice(0,4)}-${id.slice(4,6)}-${id.slice(6,8)}T${id.slice(8,10)}:${id.slice(10,12)}:00+08:00`, image: { url:'https://dgs-backend-app-assets-production.s3.ap-southeast-1.amazonaws.com/nea-rain-radar-images/png/70km/'+id+'.png' } });
        await page.setRequestInterception(true);
        page.on('request', r => {
            const u = r.url();
            if (u.includes('/api/weather?kind=')) {
                calls++; const kind = u.split('kind=')[1];
                if (kind === 'forecast' && fail) return r.respond({status: 502, contentType:'application/json', body:'{}'});
                const data = kind === 'radar' ? { records: [doc('202609151235'), doc('202609151240')] } : kind === 'observations' ? [{name:'Changi',temp_celcius:27}] : { data:{items:[{valid_period:{start:'2026-09-15T12:00:00+08:00',end:'2026-09-15T14:00:00+08:00'},forecasts:[{area:'Changi',forecast:'Cloudy'}]}]} };
                return r.respond({status:200,contentType:'application/json',body:JSON.stringify(data)});
            }
            if (u.startsWith('http://127.0.0.1:8801/')) return r.continue();
            if (u.startsWith('https://dgs-backend-app-assets-production.s3.ap-southeast-1.amazonaws.com/nea-rain-radar-images/png/70km/') || u.startsWith('https://tile.openstreetmap.org/')) {
                const reply = () => r.respond({status:200,contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==','base64')}).catch(() => {});
                if (delayHistory && u.includes('202609151235')) return setTimeout(reply, 500);
                return reply();
            }
            return r.abort();
        });
        await page.evaluateOnNewDocument(() => {
            const D = Date, fixed = D.parse('2026-09-15T04:40:00Z');
            window.Date = class extends D { constructor(...a) { super(...(a.length?a:[fixed])); } static now() { return fixed; } };
            localStorage.setItem('crewAssist.profile', JSON.stringify({name:'Test',gender:'Male',rank:'FS'}));
            localStorage.setItem('crewAssist.wnSeen','1.74.1'); localStorage.setItem('crewAssist.spotMainDone','1'); localStorage.setItem('crewAssist.installHintDone','1');
        });
        await page.goto('http://127.0.0.1:8801/', {waitUntil:'domcontentloaded'});
        await page.waitForSelector('[data-intent="weather"]');
        await page.waitForFunction(() => typeof isChatBusy === 'function' && !isChatBusy(), { timeout: 20000 });
        await page.evaluate(() => document.querySelector('[data-intent="weather"]').click());
        await page.waitForFunction(() => document.getElementById('weather-slider').max === '1');
        await page.waitForFunction(() => document.getElementById('weather-radar-image').naturalWidth > 0); await sleep(500);
        for (const dark of [false,true]) for (const width of [320,390]) {
            await page.setViewport({width,height:720,hasTouch:true});
            await page.evaluate(d => document.documentElement.classList.toggle('dark', d), dark);
            const result = await page.evaluate(() => {
                const sheet=document.getElementById('weather-sheet'), map=document.querySelector('.weather-map').getBoundingClientRect(), slider=document.getElementById('weather-slider').getBoundingClientRect();
                return {open:!sheet.classList.contains('translate-y-full'),map:map.toJSON(),slider:slider.toJSON(),scroll:sheet.scrollWidth,client:sheet.clientWidth, forecast:document.getElementById('weather-forecast-list').textContent,obs:document.getElementById('weather-observations-status').textContent, tileFilter:getComputedStyle(document.getElementById('weather-map-tiles')).filter, radarFilter:getComputedStyle(document.getElementById('weather-radar-image')).filter, timeStyle:getComputedStyle(document.getElementById('weather-frame-time')).fontVariantNumeric};
            });
            assert.ok(result.open && result.map.width>200 && result.map.right<=width+1 && result.slider.width>100 && result.scroll<=result.client+1, JSON.stringify(result));
            assert.equal(result.radarFilter, 'none'); assert.equal(result.tileFilter === 'none', !dark); assert.match(result.timeStyle, /tabular-nums/);
            assert.match(result.forecast,/Cloudy/); assert.match(result.obs,/freshness cannot be verified/);
        }
        await page.addScriptTag({ path: require.resolve('axe-core/axe.min.js') });
        for (const dark of [false,true]) {
            await page.evaluate(d => document.documentElement.classList.toggle('dark', d), dark);
            const axe = await page.evaluate(async () => (await axe.run(document.getElementById('weather-sheet'))).violations.map(v => ({id:v.id, nodes:v.nodes.map(n => ({target:n.target, summary:n.failureSummary}))})));
            assert.deepEqual(axe, [], (dark ? 'dark' : 'light') + ' weather sheet automated accessibility');
        }
        delayHistory = true;
        await page.evaluate(() => { window.__weatherNodes = [document.querySelector('.weather-group'),document.querySelector('.weather-station')]; const s=document.getElementById('weather-slider'); s.value='0'; s.dispatchEvent(new Event('input',{bubbles:true})); });
        assert.match(await page.$eval('#weather-slider', e => e.getAttribute('aria-valuetext')), /historical/);
        assert.ok(await page.$eval('#weather-radar-image', e => e.classList.contains('is-visible')), 'previous frame remains visible while the new frame loads');
        assert.match(await page.$eval('#weather-frame-time', e => e.textContent), /Latest available/, 'timestamp remains paired to the displayed frame');
        await page.waitForFunction(() => document.getElementById('weather-radar-buffer').classList.contains('is-visible'));
        assert.match(await page.$eval('#weather-frame-time', e => e.textContent), /Observed:/);
        assert.ok(await page.evaluate(() => window.__weatherNodes[0]===document.querySelector('.weather-group') && window.__weatherNodes[1]===document.querySelector('.weather-station')), 'scrubbing retains forecast and observation nodes');
        const search = await page.$('#weather-search'); await search.type('tengah');
        assert.ok(await page.$eval('.weather-station', e => e.hidden)); await search.click({clickCount:3}); await page.keyboard.press('Backspace');
        await page.$eval('.weather-expand', e=>e.click()); assert.equal(await page.$eval('.weather-areas',e=>e.hidden), false);
        await page.$eval('#weather-play', e=>e.click()); assert.equal(await page.$eval('#weather-play',e=>e.getAttribute('aria-pressed')), 'true');
        await sleep(1050); assert.equal(await page.$eval('#weather-slider',e=>e.value),'1');
        fail=true; await page.evaluate(() => window.dispatchEvent(new Event('online'))); await sleep(300);
        assert.match(await page.$eval('#weather-forecast-status',e=>e.textContent),/Unavailable/);
        await page.keyboard.press('Escape'); await sleep(400);
        assert.ok(await page.$eval('#weather-sheet',e=>e.classList.contains('translate-y-full')));
        assert.equal(await page.$eval('#weather-play',e=>e.getAttribute('aria-pressed')), 'false');
        const stoppedFrame = await page.$eval('#weather-slider',e=>e.value); await sleep(1000);
        assert.equal(await page.$eval('#weather-slider',e=>e.value), stoppedFrame, 'playback timer stops on close');
        const before=calls; await page.evaluate(() => window.dispatchEvent(new Event('online'))); await sleep(100); assert.equal(calls,before);
        assert.deepEqual(errors, []);
        console.log('Weather Chromium workflow passed');
    } finally { if (browser) await browser.close(); await server.stop(); }
})().catch(e => { console.error(e); process.exitCode=1; });
