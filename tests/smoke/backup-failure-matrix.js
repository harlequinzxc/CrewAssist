// Real-Chromium fault injection for backup restore's most important storage keys.
// Uses sample data in a fresh browser profile; never touches a real device.
const { startFixtureServer } = require('./fixture-server');
const assert = require('assert');
const puppeteer = require('puppeteer-core');
process.env.LD_LIBRARY_PATH = ['/tmp/chr-libs/lib', process.env.LD_LIBRARY_PATH].filter(Boolean).join(':');
const chromium = require('@sparticuz/chromium').default;
(async () => {
    const server = await startFixtureServer();
    let browser;
    try {
        browser = await puppeteer.launch({ executablePath: await chromium.executablePath(), args: chromium.args, headless: chromium.headless, defaultViewport: { width: 390, height: 844 } });
        const page = await browser.newPage();
        const errors = [];
        page.on('pageerror', e => errors.push(e.message));
        await page.setRequestInterception(true);
        page.on('request', r => r.url().startsWith('http://127.0.0.1:8799/') ? r.continue() : r.abort());
        await page.evaluateOnNewDocument(() => {
            localStorage.setItem('crewAssist.profile', JSON.stringify({ name: 'Test', gender: 'M', rank: 'FS' }));
            localStorage.setItem('crewAssist.wnSeen', '99.0.0');
            localStorage.setItem('crewAssist.spotMainDone', '1');
            localStorage.setItem('crewAssist.installHintDone', '1');
        });
        await page.goto('http://127.0.0.1:8799/', { waitUntil: 'domcontentloaded' });
        await page.waitForFunction(() => typeof applyFullBackupData === 'function');
        const failures = await page.evaluate(() => {
            const keys = Array.from(BACKUP_KEYS), storage = localStorage;
            const proto = Storage.prototype, set = proto.setItem, remove = proto.removeItem;
            const make = version => ({
                'crewAssist.profile': { name: version, gender: 'M', rank: 'FS' },
                'crewAssist.archive': [{ id: version, monthKey: '2026-10', sectorDate: '2026-10-01', amount: 10 }],
                'crewAssist.dutyDays': { '2026-10': [{ ymd: '2026-10-01', kind: 'off', code: version }] }
            });
            const old = make('old'), next = make('new'), issues = [];
            const encode = v => typeof v === 'string' ? v : JSON.stringify(v);
            const seed = () => {
                keys.forEach(k => remove.call(storage, k));
                Object.entries(old).forEach(([k,v]) => set.call(storage, k, encode(v)));
                set.call(storage, 'other.app', 'untouched');
                return Object.fromEntries(keys.map(k => [k, storage.getItem(k)]));
            };
            for (const key of Object.keys(old)) for (const operation of ['write', 'delete']) for (const kind of ['throw', 'silent']) {
                const before = seed(); let injected = false, result;
                const target = { ...next }; if (operation === 'delete') delete target[key];
                try {
                    if (operation === 'write') proto.setItem = function(k,v) {
                        if (!injected && k === key && String(v) === encode(next[key])) { injected = true; if (kind === 'throw') throw Error('refused write'); return; }
                        return set.call(this,k,v);
                    };
                    else proto.removeItem = function(k) {
                        if (!injected && k === key) { injected = true; if (kind === 'throw') throw Error('refused deletion'); return; }
                        return remove.call(this,k);
                    };
                    result = applyFullBackupData(target);
                } finally { proto.setItem = set; proto.removeItem = remove; }
                if (!injected || result.ok || !result.recovered || !keys.every(k => storage.getItem(k) === before[k]) || storage.getItem('other.app') !== 'untouched') issues.push(`${key} ${operation} ${kind}`);
            }
            return issues;
        });
        const exportFailures = await page.evaluate(async () => {
            const keys=Array.from(BACKUP_KEYS), p=Storage.prototype, get=p.getItem, issues=[];
            let warnings=[], exports=0;
            window.appAlert=m=>{warnings.push(String(m));return Promise.resolve()};
            window.archToast=()=>{}; window.exportFile=async()=>{exports++;return true};
            keys.forEach((key,i)=>localStorage.setItem(key,JSON.stringify({fixture:i})));
            localStorage.setItem('crewAssist.lastBackupAt','123');
            const before=Object.fromEntries(keys.map(k=>[k,get.call(localStorage,k)]));
            for(const key of keys){
                let hit=false;warnings=[];exports=0;
                p.getItem=function(k){if(k===key&&!hit){hit=true;throw Error('read failed')}return get.call(this,k)};
                let result;try{result=await exportFullBackup()}finally{p.getItem=get}
                if(!hit || result!==false || exports || !warnings.some(x=>x.includes('No backup was exported')) || !keys.every(k=>get.call(localStorage,k)===before[k]) || get.call(localStorage,'crewAssist.lastBackupAt')!=='123')issues.push(key);
            }
            return issues;
        });
        assert.deepStrictEqual(exportFailures, [], 'all backup-key read failures prevent partial export');
        assert.deepStrictEqual(failures, [], 'all 12 injected browser storage failures are verified and rolled back');
        assert.deepStrictEqual(errors, [], 'no browser page errors');
        console.log('12/12 real-browser backup rollback and all backup-key export-read scenarios passed');
    } finally { if (browser) await browser.close(); await server.stop(); }
})().catch(e => { console.error(e); process.exitCode = 1; });
