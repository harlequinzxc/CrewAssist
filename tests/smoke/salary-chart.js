// Focused, isolated real-Chromium checks for the Earnings salary chart.
// Run after build-app.js; the server and browser are always cleaned up.
const { spawn } = require('child_process');
const puppeteer = require('puppeteer-core');
process.env.LD_LIBRARY_PATH = ['/tmp/chr-libs/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
const chromium = require('@sparticuz/chromium').default;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
(async () => {
    const server = spawn('node', [require.resolve('./server.js')], { stdio: 'ignore' });
    let browser;
    try {
        browser = await puppeteer.launch({ executablePath: await chromium.executablePath(), args: chromium.args, headless: chromium.headless, defaultViewport: { width: 390, height: 844, hasTouch: true } });
        const page = await browser.newPage();
        const errors = [];
        page.on('pageerror', e => errors.push(e.message));
        await page.setRequestInterception(true);
        page.on('request', r => /^http:\/\/127\.0\.0\.1:8799\//.test(r.url()) ? r.continue() : r.abort());
        await page.evaluateOnNewDocument(() => {
            const RealDate = Date, fixed = RealDate.parse('2026-10-20T04:00:00Z');
            window.Date = class extends RealDate { constructor(...a) { super(...(a.length ? a : [fixed])); } static now() { return fixed; } };
            localStorage.setItem('crewAssist.profile', JSON.stringify({ name:'Chart Test', gender:'Male', rank:'FS', basicSalary:4000 }));
            localStorage.setItem('crewAssist.wnSeen', '1.67.1');
            localStorage.setItem('crewAssist.spotMainDone', '1');
            localStorage.setItem('crewAssist.installHintDone', '1');
            localStorage.setItem('crewAssist.archive', JSON.stringify([
                {id:'oct',monthKey:'2026-10',sectorDate:'2026-10-10',amount:200,detail:{ifaTotal:150,lmaTotal:50}},
                {id:'dec',monthKey:'2026-12',sectorDate:'2026-12-10',amount:300,detail:{ifaTotal:200,lmaTotal:100}}
            ]));
            localStorage.setItem('crewAssist.dutyDays', JSON.stringify({
                '2026-10':[{ymd:'2026-10-31',kind:'fly',dkey:'2026-10-31'}],
                '2026-11':[{ymd:'2026-11-01',kind:'fly',dkey:'2026-10-31'}]
            }));
            localStorage.setItem('crewAssist.allFlights', JSON.stringify({'2026-10':[{ymd:'2026-10-31',fn:'1'}], '2026-11':[{ymd:'2026-11-01',fn:'2'}]}));
        });
        await page.goto('http://127.0.0.1:8799/', { waitUntil:'domcontentloaded', timeout:30000 });
        await page.evaluate(() => { window.lucide = { createIcons() {} }; showArchiveOverlay(); document.querySelector('[data-scope="year"]').click(); document.querySelector('[data-mode="salary"]').click(); });
        await sleep(700);
        let count = 0;
        const check = (condition, message) => { if (!condition) throw new Error(message); count++; console.log('  ok ' + message); };
        for (const width of [320,390,430]) {
            await page.setViewport({ width, height:844, hasTouch:true });
            await page.evaluate(() => document.getElementById('ca-arch-chartbasis').scrollIntoView({block:'center',behavior:'instant'}));
            await sleep(350);
            const layout = await page.evaluate(() => {
                const b=document.getElementById('ca-arch-chartbasis'), r=b.getBoundingClientRect();
                const h=document.querySelector('.ca-arch-trend-head').getBoundingClientRect(), peak=document.getElementById('ca-arch-peak').getBoundingClientRect();
                const top=document.elementFromPoint(r.left+r.width/2,r.top+2), bottom=document.elementFromPoint(r.left+r.width/2,r.bottom-2);
                return {width:r.width,height:r.height,sameLine:Math.abs(r.top+r.height/2-h.top-h.height/2)<2,peakFits:peak.left>=r.right-1 && peak.right<=h.right+1, headLeft:h.left,headRight:h.right,buttonRight:r.right,peakLeft:peak.left,peakRight:peak.right,title:document.getElementById("ca-arch-trend-title").getBoundingClientRect().toJSON(),top:b.contains(top),bottom:b.contains(bottom),topEl:top && (top.id || top.className),bottomEl:bottom && (bottom.id || bottom.className)};
            });
            check(layout.width===64 && layout.height===44 && layout.sameLine && layout.peakFits, width+'px: switch and peak fit on title line '+JSON.stringify(layout));
            check(layout.top && layout.bottom, width+'px: switch hit target works at both edges '+JSON.stringify(layout));
        }
        for (const dark of [false,true]) {
            await page.evaluate(d => document.documentElement.classList.toggle('dark',d), dark);
            await sleep(350);
            const legend = await page.evaluate(() => {
                const l=document.getElementById('ca-arch-legend');
                return {visible:l.getAttribute('aria-hidden')==='false' && l.getBoundingClientRect().height>0,text:l.textContent,sal:getComputedStyle(document.querySelector('.ca-arch-legsw-sal')).backgroundColor,fly:getComputedStyle(document.querySelector('.ca-arch-legsw-fly')).backgroundColor};
            });
            check(legend.visible && legend.text.includes('Salary + fixed') && legend.text.includes('Flying allowances') && legend.sal==='rgba(146, 94, 14, 0.45)' && legend.fly==='rgba(212, 175, 55, 0.65)', (dark?'dark':'light')+' theme: legend labels and segment colours');
        }
        const column = mk => page.$eval('#ca-arch-chart [data-mk="'+mk+'"]', e => ({label:e.getAttribute('aria-label'),height:e.querySelector('.ca-arch-bar').style.height,projected:!!e.querySelector('.ca-arch-barproj')}));
        let nov=await column('2026-11'), dec=await column('2026-12');
        check(nov.height==='0px' && nov.label.includes('No data yet') && dec.projected, 'gross: cross-boundary continuation is flat; saved future earnings remain');
        await page.evaluate(() => document.getElementById('ca-arch-chartbasis').click());
        await sleep(300);
        nov=await column('2026-11'); dec=await column('2026-12');
        check(nov.height==='0px' && nov.label.includes('No data yet') && dec.projected, 'net: unknown month remains flat and saved future earnings remain');
        check(await page.$eval('#ca-arch-chartbasis', e => e.getAttribute('aria-checked')==='true' && e.getAttribute('aria-label').includes('estimated net after CPF')), 'net switch announces its estimate');
        const painted=await page.evaluate(() => {
            const root=document.getElementById('ca-arch-trend'), track=document.querySelector('.ca-chart-track'), thumb=document.querySelector('.ca-chart-thumb');
            const colours=[getComputedStyle(track).backgroundColor,getComputedStyle(thumb).backgroundColor], seen=[false,false], original=rosterShotPaintBox;
            rosterShotPaintBox=function(ctx,x,y,w,h,st){ if(w>60&&h>=25&&st.backgroundColor===colours[0])seen[0]=true; if(w>=28&&w<=30&&h>=19&&h<=21&&st.backgroundColor===colours[1])seen[1]=true; return original.apply(this,arguments); };
            try { rosterShotPaintGrid(document.createElement('canvas').getContext('2d'),root,0,0); } finally { rosterShotPaintBox=original; }
            return seen.every(Boolean);
        });
        check(painted,'capture painter includes switch track and selected thumb');
        await page.evaluate(() => document.querySelector('[data-mode="cop"]').click());
        nov=await column('2026-11');
        check(nov.height==='0px' && nov.label.includes('No data yet'), 'COP: unknown month remains flat');
        check(!errors.length, 'zero page errors: '+errors.join('; '));
        console.log('\n'+count+' passed, 0 failed');
    } finally {
        if (browser) await browser.close();
        server.kill();
    }
})().catch(e => { console.error(e); process.exitCode=1; });
