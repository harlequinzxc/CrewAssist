// Chromium fault-injection checks for roster storage warnings and safe review.
const { startFixtureServer } = require('./fixture-server');
const assert = require('assert');
const puppeteer = require('puppeteer-core');
process.env.LD_LIBRARY_PATH = ['/tmp/chr-libs/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
const chromium = require('@sparticuz/chromium').default;
(async () => {
    const server = await startFixtureServer(); let browser;
    try {
        browser = await puppeteer.launch({ executablePath: await chromium.executablePath(), args: chromium.args, headless: chromium.headless, defaultViewport: { width:390, height:844 } });
        const page = await browser.newPage(), errors = [];
        page.on('pageerror', e => errors.push(e.message));
        await page.setRequestInterception(true);
        page.on('request', r => r.url().startsWith('http://127.0.0.1:8799/') ? r.continue() : r.abort());
        await page.evaluateOnNewDocument(() => {
            const D=Date, now=D.parse('2026-11-20T12:00:00+08:00');
            window.Date=class extends D { constructor(...args){super(...(args.length ? args : [now]));} static now(){return now;} };
            localStorage.setItem('crewAssist.profile',JSON.stringify({name:'Test',gender:'M',rank:'FS'}));
            localStorage.setItem('crewAssist.wnSeen','99.0.0'); localStorage.setItem('crewAssist.spotMainDone','1'); localStorage.setItem('crewAssist.installHintDone','1');
        });
        await page.goto('http://127.0.0.1:8799/', { waitUntil:'domcontentloaded' });
        await page.waitForFunction(() => typeof upcomingRemember === 'function');
        const failures=await page.evaluate(() => {
            const keys=['crewAssist.upcoming','crewAssist.allFlights','crewAssist.dutyDays'], p=Storage.prototype, set=p.setItem, get=p.getItem, issues=[];
            const old=JSON.stringify({'2026-12':[{ymd:'2026-12-01',fn:'old',kind:'off'}],'2027-01':[{ymd:'2027-01-10',fn:'keep',kind:'off'}]});
            const archive=JSON.stringify([{id:'old',monthKey:'2026-12',sectorDate:'2026-12-01',flightType:'Layover',stationDisplay:'ZZZ',amount:55}]);
            const make=()=>({trips:[],days:[{ymd:'2026-12-05',kind:'fly',code:'NEW',fns:['123']}],flights:[{fn:'123',ymd:'2026-12-05',depDate:'2026-12-05',arrDate:'2026-12-05',dep:'SIN',arr:'KUL',stdHm:'09:00',staHm:'10:00',ft:'01:00'}],flyingDays:1,skippedDays:0,monthLabel:'2026-12',reconcileMonths:['2026-12']});
            for(const key of keys) for(const kind of ['throw','silent']) {
                keys.forEach(k=>set.call(localStorage,k,old));set.call(localStorage,'crewAssist.archive',archive);
                const parsed=make();let injected=false;
                p.setItem=function(k,v){if(k===key){injected=true;if(kind==='throw')throw Error('refused');return;}return set.call(this,k,v)};
                try{upcomingRemember(parsed);}finally{p.setItem=set;}
                renderRosterConfirm(parsed,'Roster.pdf');
                const text=document.getElementById('chat-container').lastElementChild.textContent;
                if(!injected || !parsed.rosterStorageError || localStorage.getItem(key)!==old || localStorage.getItem('crewAssist.archive')!==archive || !text.includes('Some roster data could not be saved'))issues.push(key+' '+kind);
                // Retry the real partial state, rather than starting from a fresh seed.
                upcomingRemember(parsed);
                const values=keys.map(k=>JSON.parse(get.call(localStorage,k)));
                if(parsed.rosterStorageError || values.some((v,i)=>!Array.isArray(v['2026-12']) || v['2026-12'].length!==1 || (i===2 ? v['2026-12'][0].code!=='NEW' : v['2026-12'][0].fn!=='123') || JSON.stringify(v['2027-01'])!==JSON.stringify(JSON.parse(old)['2027-01'])) || get.call(localStorage,'crewAssist.archive')!==archive)issues.push(key+' '+kind+' retry');
            }
            for(const key of keys) for(const scenario of ['read-error','corrupt-json','invalid-array','empty-value']) {
                keys.forEach(k=>set.call(localStorage,k,old));set.call(localStorage,'crewAssist.archive',archive);
                if(scenario!=='read-error')set.call(localStorage,key,scenario==='corrupt-json'?'{broken':scenario==='invalid-array'?'[]':'');
                const before=get.call(localStorage,key),parsed=make();let injected=false;
                if(scenario==='read-error')p.getItem=function(k){if(k===key&&!injected){injected=true;throw Error('read failed');}return get.call(this,k)};
                try{upcomingRemember(parsed);}finally{p.getItem=get;}
                renderRosterConfirm(parsed,'Roster.pdf');
                const text=document.getElementById('chat-container').lastElementChild.textContent;
                if((scenario==='read-error'&&!injected)||!parsed.rosterStorageError||get.call(localStorage,key)!==before||get.call(localStorage,'crewAssist.archive')!==archive||!text.includes('Some roster data could not be saved'))issues.push(key+' '+scenario);
            }
            for(const scenario of ['read-error','corrupt-json']) {
                keys.forEach(k=>set.call(localStorage,k,old));if(scenario==='corrupt-json')set.call(localStorage,keys[0],'{broken');
                const before=get.call(localStorage,keys[0]);let injected=false;
                if(scenario==='read-error')p.getItem=function(k){if(k===keys[0]&&!injected){injected=true;throw Error('read failed');}return get.call(this,k)};
                try{nextFlightExpirySweep();}finally{p.getItem=get;}
                if(get.call(localStorage,keys[0])!==before)issues.push('background sweep '+scenario);
            }
            const trip={ok:true,type:'Layover',sectors:[{dep:'SIN',arr:'KUL',depDate:'2026-12-05',arrDate:'2026-12-05'}]};
            const payload={id:'new',monthKey:'2026-12',sectorDate:'2026-12-05',flightType:'Layover',stationDisplay:'KUL',amount:40};
            const results=[{trip,res:{grandTotal:40,detail:{sectors:[]},ifaDetails:[],lmaDetails:[],isTurnaround:false,archivePayload:payload}}];
            const parsed=make();parsed.trips=[trip];parsed.rosterStorageError=true;parsed.reconcileRosterSnapshot=rosterReconcileSnapshot();
            showRosterAllOverlay(results,0,0,parsed,true,[]);document.getElementById('btn-results-action').click();
            const review=document.getElementById('ca-save-review');
            if(!review || review.querySelectorAll('[data-archive-remove]').length || !review.textContent.includes('No removals are offered') || localStorage.getItem('crewAssist.archive')!==archive)issues.push('incomplete save review');
            return issues;
        });
        assert.deepStrictEqual(failures, [], 'storage read/write refusals and incomplete save review are safe');
        assert.deepStrictEqual(errors, [], 'no page errors');
        console.log('18/18 roster read/write scenarios, six partial-state retries, two sweep cases and incomplete-review safeguard passed in Chromium');
    } finally { if (browser) await browser.close(); await server.stop(); }
})().catch(e => { console.error(e); process.exitCode=1; });
