// CrewAssist behaviour-test harness.
// Boots the real index.html in jsdom (no build step, no browser) and hands back
// a window/document pair wired with the minimum stubs the app needs to run.
//
// Conventions (see tests/README.md):
//  - Assert OUTCOMES (what the app does), not internals (how it is written).
//  - Suites are named by feature, not by app version.
//
// Gotcha that cost us a day once: do NOT dispatch DOMContentLoaded manually.
// jsdom fires its own (exactly once) shortly after the scripts are evaluated;
// dispatching it as well double-runs bindEvents() and every listener fires
// twice (the 10-tap dev toggle toggled twice per 10 taps). Just await wait(400).

const fs = require('fs');
const path = require('path');
const { JSDOM } = require('jsdom');

// The crew lives on Singapore time: pin the test box to SGT so the app's naive
// wall math (expiry sweeps, day labels) and its zone-aware station math both
// read the same clocks as the owner's phone, whatever the host box runs.
process.env.TZ = 'Asia/Singapore';

const APP = path.resolve(__dirname, '..', 'index.html');
const RATES = fs.readFileSync(path.resolve(__dirname, '..', 'rates.json'), 'utf8');
const OPS = fs.readFileSync(path.resolve(__dirname, '..', 'ops.json'), 'utf8');

let pass = 0, fail = 0, firstFail = null;
const R = {
    eq(a, b, l) { if (a === b) pass++; else { fail++; if (!firstFail) firstFail = `${l}: got ${JSON.stringify(a)}, want ${JSON.stringify(b)}`; } },
    ok(c, l) { if (c) pass++; else { fail++; if (!firstFail) firstFail = `${l}: expected truthy, got ${JSON.stringify(c)}`; } },
    done() { console.log(`\n${pass} passed, ${fail} failed`); if (firstFail) console.log('first fail: ' + firstFail); return fail; }
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

async function boot(appPath, opts) {
    // Inline the exact first-party script in its document position; jsdom
    // outside-only does not load scripts. Do not inline the smoke browser.
    const localScripts = ['weather-v2.js', 'lma-date-format-v1.js', 'display-format-v1.js', 'input-parsing-v1.js', 'allowance-brackets-v1.js', 'roster-matching-v1.js', 'ifa-rank-v1.js'];
    let source = fs.readFileSync(APP, 'utf8');
    for (const name of localScripts) {
        const tag = '<script src="./' + name + '"></script>';
        if (!source.includes(tag)) throw new Error('Missing first-party script: ' + name);
        const helper = fs.readFileSync(path.resolve(__dirname, '..', name), 'utf8');
        source = source.replace(tag, () => '<script>' + helper + '</script>');
    }
    const html = source.replace(/<script\s+src=[^>]*><\/script>/g, '');
    const dom = new JSDOM(html, { url: 'https://crewassist.test/', pretendToBeVisual: true, runScripts: 'outside-only' });
    const w = dom.window, d = w.document;
    // The app calls lucide.createIcons() after renders; icons are cosmetic for tests.
    w.lucide = { createIcons() {} };
    // No service worker in jsdom — leave navigator.serviceWorker ABSENT. The
    // app guards registration with 'serviceWorker' in navigator; an old
    // value-undefined stub made `in` true while the read gave undefined, and
    // the TypeError inside the DOMContentLoaded handler rethrew flakily and
    // killed whole suites (v1.40.1 round: dev-ui crashed in run-all but
    // passed standalone).
    // Network: repo rates.json for the shipped-rates fetch; everything else offline.
    const origFetch = w.fetch;
    // jsdom's window has no Response constructor, so build the stubbed replies
    // with Node's global Response (same .ok/.json() surface the app reads).
    // The /api/sq branch intentionally still replies 500 offline-style —
    // suites rely on offline/error paths exercising there.
    w.fetch = async (u) => {
        const url = typeof u === 'string' ? u : u.url;
        if (url.indexOf('/rates.json') !== -1) return new Response(RATES, { status: 200, headers: { 'Content-Type': 'application/json' } });
        if (url.indexOf('/ops.json') !== -1) return new Response((w.__opsOverride != null ? w.__opsOverride : OPS), { status: 200, headers: { 'Content-Type': 'application/json' } });
        if (url.indexOf('/api/sq') !== -1 || url.indexOf('crewassist-sandpit') !== -1) { (w.__sqFetchUrls = w.__sqFetchUrls || []).push(url); return new Response(JSON.stringify({ success: false, message: 'offline in test' }), { status: 500 }); }
        return origFetch ? origFetch(u) : new Response('{}', { status: 200 });
    };
    w.open = () => null;
    w.__scrollSpy = null;
    w.Element.prototype.scrollTo = function (opts) { if (w.__scrollSpy) w.__scrollSpy(opts); };
    w.Element.prototype.scrollIntoView = function () {};
    w.scrollTo = function () {};
    // jsdom has no innerText; the app reads it in a few places.
    Object.defineProperty(w.HTMLElement.prototype, 'innerText', { configurable: true, get() { return this.textContent; }, set(v) { this.textContent = v; } });
    // Canvas: return a Proxy that absorbs any 2D-context call (charts, exports).
    const mkCtx = () => { const grad = { addColorStop() {} }; const fn = () => grad; return new Proxy({}, { get: (t, k) => (k in t ? t[k] : fn), set: (t, k, v) => { t[k] = v; return true; } }); };
    w.HTMLCanvasElement.prototype.getContext = function () { return mkCtx(); };
    // Optional fixed clock: pass { now: '2026-09-20T12:00:00+08:00' } to freeze
    // the page's Date (new Date() and Date.now()) at that instant — date-anchored
    // suites (earnings-archive's Sep 2026 seed) stay stable across real-time drift.
    if (opts && opts.now) {
        const fixed = new Date(opts.now).getTime();
        const RealDate = w.Date;
        class FixedDate extends RealDate {
            constructor(...args) { super(...(args.length ? args : [fixed])); }
            static now() { return fixed; }
        }
        w.Date = FixedDate;
    }
    // Evaluate every inline script in document order, like a browser would.
    const scripts = Array.from(d.querySelectorAll('script:not([src])')).map((s) => s.textContent);
    for (const code of scripts) { try { w.eval(code); } catch (e) { if (!/serviceWorker|tailwind/.test(String(e))) console.log('script err: ' + e); } }
    // v1.37.0: the app's one-time in-app nudges (install hint, roster-import
    // hint, Manual-mode hint) are pre-suppressed so suites stay deterministic;
    // a test that verifies a nudge clears its flag in its own seed below.
    // v1.49.1: spotMainDone joins them — the spotlight now fires for EVERY
    // crew at the chat screen, so every test boot must be a "seen" device
    // (this runs after the scripts eval but before DOMContentLoaded, so the
    // showMain check reads it). tour.test.js removes it deliberately.
    // v1.55.0 (B1): the ops override — boot({ ops: '<json>' }) serves that
    // body for ./ops.json (the shipped repo file otherwise), set before the
    // app's DOMContentLoaded fires loadOpsConfig().
    if (opts && opts.ops != null) { try { w.__opsOverride = opts.ops; } catch (e) {} }
    try {
        w.localStorage.setItem('crewAssist.installHintDone', '1');
        w.localStorage.setItem('crewAssist.nudgedRoster', '1');
        w.localStorage.setItem('crewAssist.nudgedCalcUi', '1');
        w.localStorage.setItem('crewAssist.spotMainDone', '1');
    } catch (e) {}
    // Seed hook: run before the app's DOMContentLoaded (which fires during the
    // wait below) so a suite can pre-load localStorage — profiles, rosters,
    // caches — exactly like a returning device would have them. (Re-added in
    // v1.28.0 for next-flight awareness; it is a general harness capability.)
    if (opts && opts.seed) { try { opts.seed(w, d); } catch (e) { console.log('seed err: ' + e); } }
    // jsdom fires its own DOMContentLoaded while we wait; see the header comment.
    await wait(400);
    // The what's-new sheet (fresh versions) holds the welcome chat until
    // it's closed — close it like a user would, unless a suite asks to keep
    // it open to test that deferral itself.
    if (!(opts && opts.keepWhatsNew)) {
        const wnBackdrop = d.getElementById('whatsnew-backdrop');
        const wnClose = d.getElementById('whatsnew-close');
        if (wnBackdrop && wnClose && !wnBackdrop.classList.contains('hidden')) wnClose.click();
    }
    return { w, d };
}

module.exports = { R, boot, wait, APP };
