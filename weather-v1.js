/* Singapore weather sheet, informed by Check Weather SG:
 * https://github.com/cheeaun/checkweather-sg
 * Copyright © 2026 Lim Chee Aun, http://cheeaun.com/
 *
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the “Software”), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 *
 * The above copyright notice and this permission notice shall be included in
 * all copies or substantial portions of the Software.
 *
 * THE SOFTWARE IS PROVIDED “AS IS”, WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
 * THE SOFTWARE.
 * Weather data and map tiles have separate terms; see the sheet attribution. */
(function () {
    'use strict';
    const WEST = 103.565, EAST = 104.13, SOUTH = 1.156, NORTH = 1.475;
    const state = { open: false, frames: [], selected: null, timer: null, controller: null, generation: 0, status: {} };
    const el = id => document.getElementById('weather-' + id);
    const fmt = t => new Intl.DateTimeFormat('en-SG', { timeZone: 'Asia/Singapore', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true }).format(new Date(t)) + ' SGT';
    function parseRadar(data) {
        if (!data || !Array.isArray(data.records) || data.records.length > 25) throw Error('Invalid radar');
        const result = [], seen = new Set();
        data.records.forEach(record => {
            const id = record && record.timestamp, time = Date.parse(id), image = record && record.image;
            if (typeof id !== 'string' || !Number.isFinite(time) || seen.has(id) || !image || typeof image.url !== 'string' || image.url.length > 8192) return;
            let url;
            try { url = new URL(image.url); } catch (_) { return; }
            if (url.protocol !== 'https:' || url.hostname !== 'dgs-backend-app-assets-production.s3.ap-southeast-1.amazonaws.com' || !url.pathname.startsWith('/nea-rain-radar-images/png/70km/')) return;
            seen.add(id); result.push({ id, time, url: url.href });
        });
        result.sort((a,b) => a.time-b.time);
        if (!result.length) throw Error('No radar frames');
        return result;
    }
    function tileX(lng) { return (lng + 180) / 360 * 2048; }
    function tileY(lat) { const r = lat * Math.PI / 180; return (1 - Math.asinh(Math.tan(r)) / Math.PI) / 2 * 2048; }
    function addMap() {
        const map = el('map-tiles');
        if (map.childNodes.length) return;
        const left = tileX(WEST), right = tileX(EAST), top = tileY(NORTH), bottom = tileY(SOUTH);
        // NEA's 70 km radar bounding box, overlaid on the fixed Singapore view.
        const radar = el('radar-image');
        const rx = tileX(103.342685), ry = tileY(1.97854);
        radar.style.left = ((rx-left)/(right-left)*100) + '%';
        radar.style.top = ((ry-top)/(bottom-top)*100) + '%';
        radar.style.width = ((tileX(104.602315)-rx)/(right-left)*100) + '%';
        radar.style.height = ((tileY(0.719515)-ry)/(bottom-top)*100) + '%';
        for (let x=Math.floor(left); x<=Math.floor(right); x++) for (let y=Math.floor(top); y<=Math.floor(bottom); y++) {
            const img = document.createElement('img');
            img.alt = ''; img.draggable = false;
            img.onerror = () => { el('map-status').textContent = 'Map background unavailable; radar is still shown if loaded.'; };
            img.style.left = ((x-left)/(right-left)*100) + '%';
            img.style.top = ((y-top)/(bottom-top)*100) + '%';
            img.style.width = (100/(right-left)) + '%';
            img.style.height = (100/(bottom-top)) + '%';
            img.src = 'https://tile.openstreetmap.org/11/' + x + '/' + y + '.png';
            map.appendChild(img);
        }
    }
    function status(name, text) { el(name + '-status').textContent = text; }
    function updateRadar() {
        const frames = state.frames, slider = el('slider');
        if (!frames.length) { slider.disabled = true; return; }
        let index = frames.findIndex(f => f.id === state.selected);
        if (index < 0) index = frames.length-1;
        state.selected = frames[index].id;
        slider.disabled = frames.length < 2;
        slider.max = String(frames.length-1); slider.value = String(index);
        const frame = frames[index], latest = frames[frames.length-1];
        slider.setAttribute('aria-valuetext', fmt(frame.time) + (index === frames.length-1 ? ', latest available' : ', historical'));
        el('frame-time').textContent = (index === frames.length-1 ? 'Latest available: ' : 'Observed: ') + fmt(frame.time);
        const age = Date.now()-latest.time;
        const freshness = age < -300000 ? 'Timestamp is in the future; verify your device clock.' : age > 1800000 ? 'Latest frame is stale.' : 'Latest frame: ' + fmt(latest.time);
        status('radar', (navigator.onLine === false ? 'Offline. ' : state.status.radar === 'error' ? 'Refresh failed. ' : '') + (state.historyExpired ? 'That older frame is no longer available; showing the oldest available. ' : '') + freshness);
        const image = el('radar-image');
        if (image.dataset.frame !== frame.url) {
            image.dataset.frame = frame.url;
            image.style.visibility = 'hidden';
            el('image-status').textContent = 'Loading radar image…';
            image.src = frame.url;
        }
    }
    function renderForecast(data) {
        const item = data && data.data && Array.isArray(data.data.items) && data.data.items[0];
        const period = item && item.valid_period, list = item && item.forecasts;
        const start = Date.parse(period && period.start), end = Date.parse(period && period.end);
        if (!Number.isFinite(start) || !Number.isFinite(end) || !Array.isArray(list) || !list.length) throw Error('Invalid forecast');
        const groups = new Map();
        list.slice(0,100).forEach(f => { if (f && typeof f.forecast === 'string' && typeof f.area === 'string') { if (!groups.has(f.forecast)) groups.set(f.forecast, []); groups.get(f.forecast).push(f.area); } });
        if (!groups.size) throw Error('Invalid forecast');
        const node = el('forecast-list'); node.replaceChildren();
        groups.forEach((areas, text) => { const p = document.createElement('p'), strong = document.createElement('strong'); strong.textContent = text + ': '; p.append(strong, document.createTextNode(areas.join(', '))); node.appendChild(p); });
        el('forecast-period').textContent = 'Valid ' + fmt(start) + ' – ' + fmt(end);
        status('forecast', Date.now() > end ? 'Forecast expired.' : Date.now() < start ? 'Forecast not yet valid.' : '');
    }
    function renderObservations(data) {
        if (!Array.isArray(data)) throw Error('Invalid observations');
        const entries = data.filter(x => x && typeof x.name === 'string' && typeof x.temp_celcius === 'number' && Number.isFinite(x.temp_celcius)).slice(0,50);
        if (!entries.length) throw Error('No observations');
        const node = el('observations-list'); node.replaceChildren();
        entries.forEach(x => { const p = document.createElement('p'); p.textContent = x.name + ': ' + x.temp_celcius.toFixed(1) + ' °C' + (typeof x.relative_humidity === 'number' && Number.isFinite(x.relative_humidity) ? ' · ' + Math.round(x.relative_humidity) + '% humidity' : ''); node.appendChild(p); });
        status('observations', 'Observation times are not supplied by the source; freshness cannot be verified.');
    }
    function cancel() { state.generation++; if (state.timer) clearTimeout(state.timer); state.timer = null; if (state.controller) state.controller.abort(); state.controller = null; }
    async function refresh() {
        cancel();
        if (!state.open || document.hidden || navigator.onLine === false) return;
        const generation = state.generation, controller = new AbortController(); state.controller = controller;
        status('forecast', 'Refreshing — previous information may be out of date.');
        status('observations', 'Refreshing — observation times are not supplied by the source.');
        if (!state.frames.length) status('radar', 'Loading radar…'); else updateRadar();
        const timeout = setTimeout(() => controller.abort(), 15000);
        await Promise.all(['radar','forecast','observations'].map(async name => {
            try {
                const response = await fetch('/api/weather?kind=' + name, { signal: controller.signal, cache: 'no-store' });
                if (!response.ok) throw Error('Unavailable');
                const data = await response.json();
                if (generation !== state.generation) return;
                if (name === 'radar') {
                    const wasLatest = !state.selected || !state.frames.length || state.selected === state.frames[state.frames.length-1].id;
                    const old = state.selected, frames = parseRadar(data);
                    state.historyExpired = !wasLatest && !frames.some(f => f.id === old);
                    state.frames = frames; state.selected = wasLatest ? frames[frames.length-1].id : (state.historyExpired ? frames[0].id : old);
                    state.status.radar = 'ok'; el('data-access').textContent = 'Radar data accessed ' + fmt(Date.now()) + '.'; updateRadar();
                } else if (name === 'forecast') { renderForecast(data); state.status.forecast = 'ok'; }
                else { renderObservations(data); state.status.observations = 'ok'; }
            } catch (error) {
                if (generation !== state.generation) return;
                state.status[name] = 'error';
                if (name === 'radar' && state.frames.length) updateRadar();
                else status(name, 'Unavailable' + (el(name + '-list') && el(name + '-list').childNodes.length ? ' — previously loaded information may be out of date.' : '.') );
            }
        }));
        clearTimeout(timeout);
        if (generation !== state.generation || !state.open || document.hidden || navigator.onLine === false) return;
        state.controller = null; state.timer = setTimeout(refresh, 120000);
    }
    window.openSingaporeWeather = function () {
        const sheet = el('sheet'), backdrop = el('backdrop');
        state.open = true; caSheetHideCancel(backdrop); backdrop.classList.remove('hidden'); caSheetFocusIn(sheet); caSheetGlideArm(sheet, backdrop);
        addMap();
        if (navigator.onLine === false) { ['radar','forecast','observations'].forEach(n => status(n, 'Offline — weather cannot be refreshed.')); if (state.frames.length) updateRadar(); }
        else refresh();
    };
    window.closeSingaporeWeather = function () {
        state.open = false; cancel();
        const sheet = el('sheet'), backdrop = el('backdrop');
        caSheetFocusOut(sheet); backdrop.classList.add('opacity-0'); caSheetGlideCancel(sheet); sheet.classList.add('translate-y-full'); caSheetHideArm(backdrop);
    };
    document.addEventListener('DOMContentLoaded', () => {
        el('radar-image').addEventListener('load', () => { el('radar-image').style.visibility = 'visible'; el('image-status').textContent = ''; });
        el('radar-image').addEventListener('error', () => { el('radar-image').style.visibility = 'hidden'; el('image-status').textContent = 'Radar image unavailable. Reopen or reconnect to refresh.'; });
        el('close').addEventListener('click', window.closeSingaporeWeather);
        el('backdrop').addEventListener('click', window.closeSingaporeWeather);
        el('slider').addEventListener('input', e => { const frame = state.frames[Number(e.target.value)]; if (frame) { state.historyExpired = false; state.selected = frame.id; updateRadar(); } });
        document.addEventListener('visibilitychange', () => { if (!state.open) return; if (document.hidden) cancel(); else if (navigator.onLine !== false) refresh(); });
        window.addEventListener('offline', () => { if (!state.open) return; cancel(); ['radar','forecast','observations'].forEach(n => status(n, 'Offline — weather cannot be refreshed.')); if (state.frames.length) updateRadar(); });
        window.addEventListener('online', () => { if (state.open && !document.hidden) refresh(); });
    });
}());
