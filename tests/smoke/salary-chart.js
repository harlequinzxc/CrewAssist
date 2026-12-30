const { startFixtureServer } = require('./fixture-server');
// Focused, isolated real-Chromium checks for the Earnings salary chart.
// Run after build-app.js; the server and browser are always cleaned up.
const { spawn } = require('child_process');
const puppeteer = require('puppeteer-core');
process.env.LD_LIBRARY_PATH = ['/tmp/chr-libs/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
const chromium = require('@sparticuz/chromium').default;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
(async () => {
    const server = await startFixtureServer();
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
            localStorage.setItem('crewAssist.wnSeen', '1.73.0');
            localStorage.setItem('crewAssist.spotMainDone', '1');
            localStorage.setItem('crewAssist.installHintDone', '1');
            localStorage.setItem('crewAssist.archive', JSON.stringify([
                {id:'oct',monthKey:'2026-10',sectorDate:'2026-10-10',amount:200,detail:{ifaTotal:150,lmaTotal:50,expense:500}},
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
                const h=document.querySelector('.ca-arch-trend-head').getBoundingClientRect(), heading=document.querySelector('.ca-arch-trend-heading').getBoundingClientRect(), peak=document.getElementById('ca-arch-peak').getBoundingClientRect();
                const top=document.elementFromPoint(r.left+r.width/2,r.top+2), bottom=document.elementFromPoint(r.left+r.width/2,r.bottom-2);
                return {width:r.width,height:r.height,sameLine:Math.abs(r.top+r.height/2-h.top-h.height/2)<2,peakFits:peak.left>=r.right-1 && peak.right<=h.right+1, headLeft:h.left,headRight:h.right,buttonRight:r.right,peakLeft:peak.left,peakRight:peak.right,leftGap:r.left-heading.right,rightGap:peak.left-r.right,title:document.getElementById("ca-arch-trend-title").getBoundingClientRect().toJSON(),top:b.contains(top),bottom:b.contains(bottom),topEl:top && (top.id || top.className),bottomEl:bottom && (bottom.id || bottom.className)};
            });
            check(layout.width===64 && layout.height===44 && layout.sameLine && layout.peakFits, width+'px: switch and peak fit on title line '+JSON.stringify(layout));
            check(layout.top && layout.bottom, width+'px: switch hit target works at both edges '+JSON.stringify(layout));
            if (width >= 390) check(Math.abs(layout.leftGap-layout.rightGap)<2 && layout.leftGap>=0, width+'px: equal gaps between title, switch and peak '+JSON.stringify(layout));
        }
        // Exercise the title variants and keep the basis through scope changes.
        await page.setViewport({ width:390, height:844, hasTouch:true });
        await sleep(300);
        for (const scope of ['month','year','all']) {
            await page.evaluate(s => document.querySelector('[data-scope="'+s+'"]').click(), scope);
            await sleep(300);
            const spacing=await page.evaluate(() => {
                const a=document.querySelector('.ca-arch-trend-heading').getBoundingClientRect(), b=document.getElementById('ca-arch-chartbasis').getBoundingClientRect(), p=document.getElementById('ca-arch-peak').getBoundingClientRect();
                return {left:b.left-a.right,right:p.left-b.right,center:Math.abs((b.top+b.bottom)/2-(a.top+a.bottom)/2)};
            });
            check(spacing.left>=0 && spacing.right>=0 && Math.abs(spacing.left-spacing.right)<2 && spacing.center<2, scope+' scope: equal horizontal gaps and vertical alignment '+JSON.stringify(spacing));
        }
        await page.evaluate(() => document.querySelector('[data-scope="year"]').click());
        await sleep(300);
        for (const dark of [false,true]) {
            await page.evaluate(d => document.documentElement.classList.toggle('dark',d), dark);
            await sleep(350);
            const legend = await page.evaluate(() => {
                const l=document.getElementById('ca-arch-legend');
                const sal=document.querySelector('.ca-arch-legsw-sal'), fly=document.querySelector('.ca-arch-legsw-fly');
                return {visible:l.getAttribute('aria-hidden')==='false' && l.getBoundingClientRect().height>0,text:l.textContent,sal:getComputedStyle(sal).backgroundColor,fly:getComputedStyle(fly).backgroundColor,salBase:getComputedStyle(sal.parentElement).backgroundColor,flyBase:getComputedStyle(fly.parentElement).backgroundColor};
            });
            check(legend.visible && legend.text.includes('Salary + fixed') && legend.text.includes('Flying allowances') && legend.sal==='rgba(146, 94, 14, 0.45)' && legend.fly==='rgba(212, 175, 55, 0.65)' && legend.salBase===legend.fly && legend.flyBase===legend.fly, (dark?'dark':'light')+' theme: legend labels and segment colours');
            // Compare rendered pixels, not just raw RGBA values: each bar
            // slice is translucent over the bar's own translucent base.
            const points = await page.evaluate(() => {
                const center = sel => { const e=document.querySelector(sel); if (!e) return null; const r=e.getBoundingClientRect(); return r.width>2 && r.height>2 ? {x:Math.floor(r.left+r.width/2),y:Math.floor(r.top+r.height/2)} : null; };
                return [center('.ca-arch-legsw-sal'),center('.ca-arch-barcol[data-mk="2026-10"] .ca-arch-barsal'),center('.ca-arch-legsw-fly'),center('.ca-arch-barcol[data-mk="2026-10"] .ca-arch-barfly')];
            });
            check(points.every(Boolean), (dark?'dark':'light')+' theme: both bar slices and swatches have visible sample points');
            const png=(await page.screenshot({encoding:'base64'}));
            const pixels=await page.evaluate(async ({png,points}) => {
                const bytes=Uint8Array.from(atob(png), c => c.charCodeAt(0));
                const bitmap=await createImageBitmap(new Blob([bytes],{type:'image/png'}));
                const canvas=document.createElement('canvas'); canvas.width=bitmap.width; canvas.height=bitmap.height;
                const ctx=canvas.getContext('2d'); ctx.drawImage(bitmap,0,0);
                return points.map(p=>Array.from(ctx.getImageData(p.x,p.y,1,1).data).slice(0,3));
            }, {png,points});
            const close=(a,b)=>a.every((v,i)=>Math.abs(v-b[i])<=2);
            check(close(pixels[0],pixels[1]) && close(pixels[2],pixels[3]), (dark?'dark':'light')+' theme: rendered swatch pixels match the unselected bar slices '+JSON.stringify(pixels));
        }
        const column = mk => page.$eval('#ca-arch-chart [data-mk="'+mk+'"]', e => ({label:e.getAttribute('aria-label'),height:e.querySelector('.ca-arch-bar').style.height,projected:!!e.querySelector('.ca-arch-barproj')}));
        let nov=await column('2026-11'), dec=await column('2026-12');
        check(nov.height==='0px' && nov.label.includes('No data yet') && dec.projected, 'gross: cross-boundary continuation is flat; saved future earnings remain');
        await page.evaluate(() => document.getElementById('ca-arch-chartbasis').click());
        await sleep(300);
        nov=await column('2026-11'); dec=await column('2026-12');
        check(nov.height==='0px' && nov.label.includes('No data yet') && dec.projected, 'net: unknown month remains flat and saved future earnings remain');
        check(await page.$eval('#ca-arch-chartbasis', e => e.getAttribute('aria-checked')==='true' && e.getAttribute('aria-label').includes('estimated net after CPF')), 'net switch announces its estimate');
        for (const width of [320,390]) for (const dark of [false,true]) {
            await page.setViewport({width,height:844,hasTouch:true});
            await page.evaluate(d => document.documentElement.classList.toggle('dark',d),dark);
            await sleep(450);
            const marker=await page.evaluate(() => {
                const col=document.querySelector('#ca-arch-chart [data-mk="2026-10"]'), bar=col.querySelector('.ca-arch-bar'), line=col.querySelector('.ca-arch-exp-marker');
                const unit=archChartUnits(loadArchive()).items.find(x=>x.mk==='2026-10');
                const r=bar.getBoundingClientRect(), m=line.getBoundingClientRect(), legend=document.getElementById('ca-arch-leg-exp').getBoundingClientRect();
                return {height:r.height,width:m.width,actual:r.bottom-(m.top+m.height/2),expected:r.height*(unit.total-500)/unit.total,label:col.getAttribute('aria-label'),legend:legend.width>0 && legend.height>0,barWidth:r.width};
            });
            check(marker.legend && marker.width>0 && Math.abs(marker.width-marker.barWidth)<1 && Math.abs(marker.actual-marker.expected)<2 && marker.label.includes('Expenses $500.00') && marker.label.includes('Net after expenses'), width+'px '+(dark?'dark':'light')+': expense marker and accessible amount '+JSON.stringify(marker));
        }
        await page.evaluate(() => document.querySelector('[data-scope="all"]').click());
        check(await page.evaluate(() => !document.querySelector('.ca-arch-exp-marker') && document.getElementById('ca-arch-leg-exp').classList.contains('hidden')), 'annual graph has no monthly marker');
        await page.evaluate(() => document.querySelector('[data-scope="year"]').click());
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
        // The four leading insights are visible; Show all retains the rest.
        await page.evaluate(() => { document.querySelector('[data-scope="month"]').click(); document.getElementById('ca-arch-ins-toggle').click(); });
        await sleep(400);
        const leads=()=>page.evaluate(() => [...document.getElementById('ca-arch-insights').children].filter(n=>n.classList.contains('ca-arch-inscard')).map(n=>n.querySelector('.ca-arch-inslabel').textContent.trim().replace(/^Work hours.*/, 'Work hours')).join('|'));
        check(await leads()==='Work hours|Earnings per hour|Monthly average|Highest single flight','COP Month shows the approved first four');
        await page.evaluate(() => document.querySelector('[data-mode="salary"]').click());
        await sleep(300);
        check(await leads()==='Work hours|Earnings per hour|Average monthly net|Flying share','Salary Month shows the approved first four');
        await page.evaluate(() => document.getElementById('ca-arch-ins-mtoggle').click());
        await sleep(350);
        check(await page.evaluate(() => !document.querySelector('.ca-arch-insmore').classList.contains('ca-arch-insmore-hide') && document.querySelectorAll('.ca-arch-insmore .ca-arch-inscard').length===10),'Show all reveals the remaining ten salary cards');
        await page.setViewport({width:320,height:844,hasTouch:true});await sleep(450);
        check(await page.evaluate(()=>Array.from(document.querySelectorAll('.ca-arch-inscard')).every(c=>{const r=c.getBoundingClientRect(),t=c.querySelector('.ca-arch-inslabel').getBoundingClientRect();return c.scrollWidth<=c.clientWidth+1 && t.left>=r.left-1 && t.right<=r.right+1 && t.bottom<=r.bottom+1;})),'saved-trip insight labels fit in 320px cards');
        await page.setViewport({width:390,height:844,hasTouch:true});await sleep(450);
        await page.evaluate(() => document.querySelector('[data-scope="year"]').click());
        await sleep(300);
        check(await leads()==='Best month (net)|Average monthly net|Flying share|Net per saved trip date','Salary Year retains the first four in order');
        await page.evaluate(() => document.querySelector('[data-mode="cop"]').click());
        await sleep(300);
        check(await leads()==='Top earning month|Monthly average|Per saved trip date|Highest single flight','COP Year retains the first four in order');
        check(!errors.length, 'zero page errors: '+errors.join('; '));
        console.log('\n'+count+' passed, 0 failed');
    } finally {
        if (browser) await browser.close();
        await server.stop();
    }
})().catch(e => { console.error(e); process.exitCode=1; });
