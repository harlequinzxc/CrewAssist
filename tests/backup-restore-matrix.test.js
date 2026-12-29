// Exercise restore rollback at every backup-key write and deletion boundary.
// Storage failures are injected in jsdom; physical-device storage remains separate.
const { boot, APP, R } = require('./_harness');
const fs = require('fs');
const vm = require('vm');
(async () => {
    const { w } = await boot(APP);
    const ls = w.localStorage;
    const keyLiteral = fs.readFileSync(APP, 'utf8').match(/const BACKUP_KEYS\s*=\s*(\[[^\]]+\]);/);
    if (!keyLiteral) { w.close(); throw Error('Backup key list not found'); }
    const keys = Array.from(vm.runInNewContext(keyLiteral[1]));
    const proto = w.Storage.prototype;
    const realSet = proto.setItem, realRemove = proto.removeItem;
    const values = version => ({
        'crewAssist.profile': { name: version, gender: 'M', rank: 'FS' },
        'crewAssist.prefs': { marker: version },
        'crewAssist.theme': version === 'old' ? 'dark' : 'light',
        'crewAssist.calcUi': version === 'old' ? 'default' : 'manual',
        'crewAssist.motion': version === 'old' ? 'full' : 'reduced',
        'crewAssist.rates': { marker: version },
        'crewAssist.ratesUpdatedAt': version === 'old' ? '100' : '200',
        'crewAssist.archive': [{ id: version, monthKey: '2026-10', sectorDate: '2026-10-01', amount: 10 }],
        'crewAssist.dutyDays': { '2026-10': [{ ymd: '2026-10-01', kind: 'off', code: version }] },
        'crewAssist.allFlights': { '2026-10': [{ fn: version, ymd: '2026-10-01' }] },
        'crewAssist.upcoming': { '2026-10': [{ fn: version, ymd: '2026-10-01' }] },
        'crewAssist.recentFlights': [{ fn: version }],
        'crewAssist.manualCards': version
    });
    const old = values('old'), target = values('new');
    const encode = value => typeof value === 'string' ? value : JSON.stringify(value);
    R.eq(keys.length, Object.keys(old).length, 'fixture covers every current backup key');
    R.ok(keys.every(k => Object.prototype.hasOwnProperty.call(old, k)), 'fixture names match the actual backup key list');
    const seed = () => {
        keys.forEach(k => realSet.call(ls, k, encode(old[k])));
        realSet.call(ls, 'other.app', 'untouched');
        return Object.fromEntries(keys.map(k => [k, ls.getItem(k)]));
    };
    const matches = before => keys.every(k => ls.getItem(k) === before[k]) && ls.getItem('other.app') === 'untouched';
    try {
        for (const key of keys) {
            for (const kind of ['throw', 'silent']) {
                const before = seed(); let injected = false;
                proto.setItem = function(k, v) {
                    if (!injected && k === key && String(v) === encode(target[key])) {
                        injected = true;
                        if (kind === 'throw') throw Error('simulated refused write');
                        return;
                    }
                    return realSet.call(this, k, v);
                };
                let result;
                try { result = w.applyFullBackupData(target); } finally { proto.setItem = realSet; }
                R.ok(injected && !result.ok && result.recovered, `${key}: ${kind} write failure reports verified rollback`);
                R.ok(matches(before), `${key}: ${kind} write failure retains all previous backup keys and unrelated data`);
            }
            for (const kind of ['throw', 'silent']) {
                const before = seed(); let injected = false;
                const withoutKey = { ...target }; delete withoutKey[key];
                proto.removeItem = function(k) {
                    if (!injected && k === key) {
                        injected = true;
                        if (kind === 'throw') throw Error('simulated refused deletion');
                        return;
                    }
                    return realRemove.call(this, k);
                };
                let result;
                try { result = w.applyFullBackupData(withoutKey); } finally { proto.removeItem = realRemove; }
                R.ok(injected && !result.ok && result.recovered, `${key}: ${kind} deletion failure reports verified rollback`);
                R.ok(matches(before), `${key}: ${kind} deletion failure retains all previous backup keys and unrelated data`);
            }
        }
    } finally { proto.setItem = realSet; proto.removeItem = realRemove; w.close(); }
    process.exitCode = R.done() ? 1 : 0;
})().catch(e => { console.error(e); process.exit(1); });
