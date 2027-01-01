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
    const state = { open: false, frames: [], selected: null, timer: null, controller: null, generation: 0, status: {}, activeLayer: -1, imageRequest: 0, loadingFrame: false, playback: null };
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
        const rx = tileX(103.342685), ry = tileY(1.97854);
        [el('radar-image'), el('radar-buffer')].forEach(radar => {
            radar.style.left = ((rx-left)/(right-left)*100) + '%';
            radar.style.top = ((ry-top)/(bottom-top)*100) + '%';
            radar.style.width = ((tileX(104.602315)-rx)/(right-left)*100) + '%';
            radar.style.height = ((tileY(0.719515)-ry)/(bottom-top)*100) + '%';
        });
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
    function showRadarFrame(index) {
        const frame = state.frames[index], slider = el('slider');
        if (!frame) return;
        state.selected = frame.id;
        const label = (index === state.frames.length - 1 ? 'Latest available: ' : 'Observed: ') + fmt(frame.time);
        slider.setAttribute('aria-valuetext', fmt(frame.time) + (index === state.frames.length - 1 ? ', latest available' : ', historical'));
        const layers = [el('radar-image'), el('radar-buffer')];
        const current = layers[state.activeLayer];
        if (current && current.dataset.frame === frame.url) { state.imageRequest++; state.loadingFrame = false; el('frame-time').textContent = label; return; }
        const targetIndex = state.activeLayer === 0 ? 1 : 0, target = layers[targetIndex], request = ++state.imageRequest;
        state.loadingFrame = true;
        target.onload = () => {
            if (request !== state.imageRequest || !state.open || (target.currentSrc && target.currentSrc !== frame.url)) return;
            if (current) current.classList.remove('is-visible');
            target.classList.add('is-visible'); state.activeLayer = targetIndex; state.loadingFrame = false;
            el('frame-time').textContent = label;
            if (el('image-status').textContent) el('image-status').textContent = '';
        };
        target.onerror = () => {
            if (request !== state.imageRequest || !state.open) return;
            state.loadingFrame = false;
            el('image-status').textContent = state.activeLayer < 0 ? 'Radar image unavailable.' : 'Radar image unavailable. The last displayed frame is retained.';
            stopPlayback();
        };
        target.dataset.frame = frame.url; target.src = frame.url;
    }
    function updateRadar(skipImage) {
        const frames = state.frames, slider = el('slider');
        if (!frames.length) { slider.disabled = true; el('play').disabled = true; stopPlayback(); return; }
        let index = frames.findIndex(f => f.id === state.selected);
        if (index < 0) index = frames.length-1;
        slider.disabled = frames.length < 2; el('play').disabled = frames.length < 2 || navigator.onLine === false;
        if (frames.length < 2) stopPlayback();
        slider.max = String(frames.length-1); slider.value = String(index);
        const latest = frames[frames.length-1], age = Date.now()-latest.time;
        const freshness = age < -300000 ? 'Timestamp is in the future; verify your device clock.' : age > 1800000 ? 'Latest frame is stale.' : 'Latest frame: ' + fmt(latest.time);
        status('radar', (navigator.onLine === false ? 'Offline. ' : state.status.radar === 'error' ? 'Refresh failed. ' : '') + (state.historyExpired ? 'That older frame is no longer available; showing the oldest available. ' : '') + freshness);
        if (!skipImage) showRadarFrame(index);
    }
    function cancelFrameLoad() {
        if (!state.loadingFrame) return;
        state.imageRequest++; state.loadingFrame = false;
        const target = state.activeLayer === 0 ? el('radar-buffer') : el('radar-image');
        target.onload = null; target.onerror = null; target.removeAttribute('src'); delete target.dataset.frame;
    }
    function stopPlayback() {
        if (state.playback !== null) clearInterval(state.playback);
        state.playback = null;
        const button = el('play'); if (button) { button.textContent = 'Play'; button.setAttribute('aria-label', 'Play radar history'); button.setAttribute('aria-pressed', 'false'); }
        const time = el('frame-time'); if (time) time.setAttribute('aria-live', 'polite');
    }
    function renderForecast(data) {
        const item = data && data.data && Array.isArray(data.data.items) && data.data.items[0];
        const period = item && item.valid_period, list = item && item.forecasts;
        const start = Date.parse(period && period.start), end = Date.parse(period && period.end);
        if (!Number.isFinite(start) || !Number.isFinite(end) || !Array.isArray(list) || !list.length) throw Error('Invalid forecast');
        const groups = new Map();
        list.slice(0,100).forEach(f => { if (f && typeof f.forecast === 'string' && typeof f.area === 'string') { if (!groups.has(f.forecast)) groups.set(f.forecast, []); groups.get(f.forecast).push(f.area); } });
        if (!groups.size) throw Error('Invalid forecast');
        const node = el('forecast-list'), fragment = document.createDocumentFragment(), expanded = new Set(); let number = 0, focused = null, replacementFocus = null;
        node.querySelectorAll('.weather-group').forEach(group => { const button = group.querySelector('.weather-expand'); if (button && button.getAttribute('aria-expanded') === 'true') expanded.add(group.dataset.condition); if (button === document.activeElement) focused = group.dataset.condition; });
        groups.forEach((areas, text) => {
            const group = document.createElement('div'), head = document.createElement('div'), badge = document.createElement('span');
            const places = document.createElement('span'), toggle = document.createElement('button');
            group.className = 'weather-group'; group.dataset.condition = text; head.className = 'weather-group-head'; badge.className = 'weather-condition';
            badge.textContent = text + ': '; places.className = 'weather-areas'; places.id = 'weather-areas-' + number++;
            places.hidden = !expanded.has(text); places.textContent = areas.join(', ');
            toggle.type = 'button'; toggle.className = 'weather-expand'; toggle.textContent = areas.length + (areas.length === 1 ? ' area' : ' areas');
            toggle.setAttribute('aria-expanded', String(!places.hidden)); toggle.setAttribute('aria-controls', places.id);
            toggle.setAttribute('aria-label', text + ', ' + toggle.textContent);
            if (focused === text) replacementFocus = toggle;
            toggle.addEventListener('click', () => { places.hidden = !places.hidden; toggle.setAttribute('aria-expanded', String(!places.hidden)); });
            head.append(badge, places, toggle); group.appendChild(head); fragment.appendChild(group);
        });
        node.replaceChildren(fragment);
        if (replacementFocus && state.open) { try { replacementFocus.focus({ preventScroll: true }); } catch (_) { replacementFocus.focus(); } }
        el('forecast-period').textContent = 'Valid ' + fmt(start) + ' – ' + fmt(end);
        status('forecast', Date.now() > end ? 'Forecast expired.' : Date.now() < start ? 'Forecast not yet valid.' : '');
    }
    function renderObservations(data) {
        if (!Array.isArray(data)) throw Error('Invalid observations');
        const entries = data.filter(x => x && typeof x.name === 'string' && typeof x.temp_celcius === 'number' && Number.isFinite(x.temp_celcius)).slice(0,50);
        if (!entries.length) throw Error('No observations');
        const node = el('observations-list'), fragment = document.createDocumentFragment();
        entries.forEach(x => {
            const row = document.createElement('p'), name = document.createElement('span'), metric = document.createElement('span');
            row.className = 'weather-station'; row.dataset.station = x.name.toLocaleLowerCase();
            name.textContent = x.name + ': '; metric.className = 'weather-metric';
            metric.textContent = x.temp_celcius.toFixed(1) + '\u00a0°C' + (typeof x.relative_humidity === 'number' && Number.isFinite(x.relative_humidity) ? ' · ' + Math.round(x.relative_humidity) + '\u00a0% humidity' : '');
            row.append(name, metric); fragment.appendChild(row);
        });
        node.replaceChildren(fragment); filterStations();
        status('observations', 'Observation times are not supplied by the source; freshness cannot be verified.');
    }
    function filterStations() {
        const query = el('search').value.trim().toLocaleLowerCase(), rows = el('observations-list').querySelectorAll('.weather-station'); let visible = 0;
        rows.forEach(row => { row.hidden = !row.dataset.station.includes(query); if (!row.hidden) visible++; });
        el('search-empty').hidden = !query || visible > 0 || !rows.length;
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
        if (navigator.onLine === false) { ['radar','forecast','observations'].forEach(n => status(n, 'Offline — weather cannot be refreshed.')); if (state.frames.length) updateRadar(true); }
        else refresh();
    };
    window.closeSingaporeWeather = function () {
        state.open = false; cancelFrameLoad(); state.imageRequest++; stopPlayback(); cancel();
        const sheet = el('sheet'), backdrop = el('backdrop');
        caSheetFocusOut(sheet); backdrop.classList.add('opacity-0'); caSheetGlideCancel(sheet); sheet.classList.add('translate-y-full'); caSheetHideArm(backdrop);
    };
    document.addEventListener('DOMContentLoaded', () => {
        el('close').addEventListener('click', window.closeSingaporeWeather);
        el('backdrop').addEventListener('click', window.closeSingaporeWeather);
        el('search').addEventListener('input', filterStations);
        el('slider').addEventListener('input', e => { if (state.playback !== null) stopPlayback(); state.historyExpired = false; showRadarFrame(Number(e.target.value)); });
        el('play').addEventListener('click', () => {
            if (state.playback !== null) { stopPlayback(); return; }
            if (!state.open || state.frames.length < 2) return;
            el('play').textContent = 'Pause'; el('play').setAttribute('aria-label', 'Pause radar history'); el('play').setAttribute('aria-pressed', 'true'); el('frame-time').setAttribute('aria-live', 'off');
            state.playback = setInterval(() => {
                if (!state.open || document.hidden) { stopPlayback(); return; }
                if (state.loadingFrame) return;
                const slider = el('slider'), next = (Number(slider.value) + 1) % state.frames.length;
                slider.value = String(next); state.historyExpired = false; showRadarFrame(next);
            }, 900);
        });
        document.addEventListener('visibilitychange', () => { if (!state.open) return; if (document.hidden) { stopPlayback(); cancelFrameLoad(); cancel(); } else if (navigator.onLine !== false) refresh(); });
        window.addEventListener('offline', () => { if (!state.open) return; stopPlayback(); cancelFrameLoad(); cancel(); ['radar','forecast','observations'].forEach(n => status(n, 'Offline — weather cannot be refreshed.')); if (state.frames.length) updateRadar(true); });
        window.addEventListener('online', () => { if (state.open && !document.hidden) refresh(); });
    });
}());
