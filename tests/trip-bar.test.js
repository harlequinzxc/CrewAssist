// Trip bars: sector boxes turn green when their sector/station is fetched,
// updated in place (colour transition survives), via the real Fetch-all flow.
const H = require('./_harness');
const { R, boot, wait, APP } = H;
const fs = require('fs');
(async () => {
  // IFA
  {
    const { w, d } = await boot(APP);
    const today = w.todayLocalYMD();
    const [Y, M, D] = today.split('-').map(Number);
    const leg = () => ({ depAirport: 'SIN', arrAirport: 'JNB',
        depLocal: new Date(Y, M - 1, D, 9, 0), arrLocal: new Date(Y, M - 1, D, 15, 30),
        depUtc: new Date(Date.UTC(Y, M - 1, D, 1, 0)), arrUtc: new Date(Date.UTC(Y, M - 1, D, 7, 30)), hours: 6.5 });
    w.fetchSectorSchedule = async () => ({ ok: true, legs: [leg()] }); // global: override is seen by the card closures
    w.renderCalculatorCard('ifa');
    await wait(100);
    const route = d.querySelector('[id$="-ifa-trip-route"]');
    const node1 = route.children[2];
    R.eq(node1.textContent, '\u00b7\u00b7\u00b7', 'IFA: unfetched sector starts as dots');
    R.ok(!node1.className.includes('emerald'), 'IFA: dots box is not green');

    // the card opens with two sectors: both flight numbers arm Fetch all
    for (const suf of ['-ifa-fn1', '-ifa-fn2']) {
        const el = d.querySelector('[id$="' + suf + '"]');
        el.value = suf === '-ifa-fn1' ? '406' : '407';
        el.dispatchEvent(new w.Event('input', { bubbles: true }));
    }
    const dt = d.querySelector('[id$="-ifa-d1"]');
    dt.value = today;
    dt.dispatchEvent(new w.Event('input', { bubbles: true }));
    await wait(50);
    const allBtn = d.querySelector('[id$="-ifa-fetch-all"]');
    R.ok(!allBtn.disabled, 'IFA: Fetch all armed once flight numbers are in');
    allBtn.click();
    await wait(400);
    const node1b = route.children[2];
    R.ok(node1b === node1, 'IFA: node updated in place (colour transition survives)');
    R.eq(node1b.textContent, 'JNB', 'IFA: fetched arrival shown');
    R.ok(node1b.className.includes('emerald'), 'IFA: fetched sector box is green');
    R.ok(route.children[4].className.includes('emerald'), 'IFA: second fetched sector box is green too');
    R.ok(d.querySelector('[id$="-ifa-trip-progress"]').textContent.indexOf('2 of 2 fetched') !== -1, 'IFA: progress counts the fetches');
    const source = d.querySelector('[id$="-ifa-t1-source"]');
    R.eq(source.textContent, 'From SQ schedule', 'fetched block time identifies SQ as its source');
    const time = d.querySelector('[id$="-ifa-t1"]');time.value='06:40';time.dispatchEvent(new w.Event('input',{bubbles:true}));
    R.ok(!source.textContent.includes('SQ schedule'), 'editing clears the old schedule attribution');
    R.eq(time.getAttribute('aria-describedby'),source.id,'source is exposed to assistive technology');
  }

  // LMA
  {
    const { w, d } = await boot(APP);
    const today = w.todayLocalYMD();
    const [Y, M, D] = today.split('-').map(Number);
    const leg = () => ({ depAirport: 'SIN', arrAirport: 'JNB',
        depLocal: new Date(Y, M - 1, D, 9, 0), arrLocal: new Date(Y, M - 1, D, 15, 30),
        depUtc: new Date(Date.UTC(Y, M - 1, D, 1, 0)), arrUtc: new Date(Date.UTC(Y, M - 1, D, 7, 30)), hours: 6.5 });
    w.fetchSectorSchedule = async () => ({ ok: true, legs: [leg()] });
    w.renderCalculatorCard('lma');
    await wait(100);
    const route = d.querySelector('[id$="-lma-trip-route"]');
    const node1 = route.children[2];
    R.eq(node1.textContent, '\u00b7\u00b7\u00b7', 'LMA: unfetched station starts as dots');

    const set = (suf, v) => { const el = d.querySelector('[id$="' + suf + '"]'); el.value = v; el.dispatchEvent(new w.Event('input', { bubbles: true })); };
    set('-lma-afn1', 'SQ406');
    set('-lma-dfn1', 'SQ407');
    set('-lma-a1', today);
    set('-lma-d1', today);
    await wait(50);
    d.querySelector('[id$="-lma-fetch-all"]').click();
    await wait(500);
    const node1b = route.children[2];
    R.ok(node1b === node1, 'LMA: node updated in place');
    R.eq(node1b.textContent, 'JNB', 'LMA: fetched station shown');
    R.ok(node1b.className.includes('emerald'), 'LMA: fetched station box is green');
    R.eq(d.querySelector('[id$="-lma-at1-source"]').textContent, 'From SQ schedule','fetched arrival time identifies its source');
    R.eq(d.querySelector('[id$="-lma-a1-source"]').textContent, 'From SQ schedule','fetched arrival date identifies its source');
  }

  // The combined calculator copies fetched schedule fields into the layover.
  {
    const {w,d}=await boot(APP);const today=w.todayLocalYMD(),[Y,M,D]=today.split('-').map(Number);
    const leg={depAirport:'SIN',arrAirport:'JNB',depLocal:new Date(Y,M-1,D,9),arrLocal:new Date(Y,M-1,D,15,30),depUtc:new Date(Date.UTC(Y,M-1,D,1)),arrUtc:new Date(Date.UTC(Y,M-1,D,7,30)),hours:6.5};
    w.fetchSectorSchedule=async()=>({ok:true,legs:[leg]});w.renderCalculatorCard('both');await wait(100);
    for(const [suffix,value] of [['-ifa-fn1','406'],['-ifa-fn2','407'],['-ifa-d1',today],['-ifa-d2',today]]){const el=d.querySelector('[id$="'+suffix+'"]');el.value=value;el.dispatchEvent(new w.Event('input',{bubbles:true}));}
    d.querySelector('[id$="-ifa-fetch-all"]').click();await wait(500);
    R.eq(d.querySelector('[id$="-lma-at1-source"]').textContent,'From SQ schedule','combined card identifies the source of copied arrival time');
    R.eq(d.querySelector('[id$="-lma-iata1-source"]').textContent,'From SQ schedule','combined card identifies the source of copied station');
    w.close();
  }

  // ---- round 24 (owner diff, change 2): the shared trip-route painter ----
  // The class list and the paint logic existed as two byte-equivalent inlines
  // (LMA + IFA); the drift-guard keeps them from ever re-forming as copies.
  {
    const src = fs.readFileSync(APP, 'utf8');
    R.eq((src.match(/caPaintTripRoute\(/g) || []).length, 3, 'round 24: one caPaintTripRoute definition paints both trip bars (def + LMA + IFA call sites)');
    R.eq((src.match(/-trip-node shrink-0 px-2 py-1 rounded-lg border ca-micro font-bold transition-colors duration-200/g) || []).length, 1, 'round 24: the trip-node class list exists exactly once — inside the shared painter');
  }

  process.exit(R.done() ? 1 : 0);
})();
