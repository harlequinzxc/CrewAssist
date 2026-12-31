// Fixed, bounded weather transports. Callers cannot choose a host, path or redirect.
const SOURCES = Object.freeze({
    forecast: 'https://api2.checkweather.sg/v1/forecast',
    observations: 'https://api2.checkweather.sg/v1/observations'
});
const RADAR = 'https://api-open.data.gov.sg/v2/real-time/api/weather-radar-images/70km?date=';
const MAX_BYTES = 1024 * 1024;

async function readJson(url, signal) {
    const response = await fetch(url, { signal, redirect: 'manual', headers: { Accept: 'application/json' } });
    if (!response.ok || !/^application\/json(?:\s*;|$)/i.test(response.headers.get('content-type') || '')) throw Error('Unavailable');
    if (Number(response.headers.get('content-length') || 0) > MAX_BYTES || !response.body) throw Error('Too large');
    const reader = response.body.getReader(), chunks = []; let size = 0;
    for (;;) {
        const part = await reader.read(); if (part.done) break;
        size += part.value.byteLength;
        if (size > MAX_BYTES) { await reader.cancel(); throw Error('Too large'); }
        chunks.push(part.value);
    }
    return JSON.parse(Buffer.concat(chunks.map(chunk => Buffer.from(chunk)), size).toString('utf8'));
}
function singaporeDate(daysAgo) {
    const date = new Date(Date.now() + 28800000 - daysAgo * 86400000);
    return date.toISOString().slice(0, 10);
}
function radarRecords(payload) {
    const records = payload && payload.data && payload.data.records;
    if (!Array.isArray(records)) throw Error('Invalid radar');
    return records;
}
export default async function handler(req, res) {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
    const kind = (req.query || {}).kind;
    if (typeof kind !== 'string' || !['radar', 'forecast', 'observations'].includes(kind)) return res.status(400).json({ error: 'Invalid weather source' });
    const controller = new AbortController(), timer = setTimeout(() => controller.abort(), 10000);
    try {
        if (kind === 'radar') {
            let records = [];
            try { records = radarRecords(await readJson(RADAR + singaporeDate(0), controller.signal)); } catch (_) { /* try yesterday below */ }
            // Just after midnight, include the preceding day's latest records too.
            if (records.length < 25) {
                try { records.push(...radarRecords(await readJson(RADAR + singaporeDate(1), controller.signal))); } catch (_) { /* today's frames remain usable */ }
            }
            if (!records.length) throw Error('No radar records');
            return res.status(200).json({ records: records.slice(0, 25) });
        }
        const data = await readJson(SOURCES[kind], controller.signal);
        if (!data || typeof data !== 'object' || (kind === 'observations' ? !Array.isArray(data) : Array.isArray(data))) throw Error('Invalid response');
        return res.status(200).json(data);
    } catch (_) {
        return res.status(502).json({ error: 'Weather source unavailable' });
    } finally { clearTimeout(timer); }
}
