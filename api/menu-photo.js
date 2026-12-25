// Same-origin, tightly scoped transport for official IFE dish photographs.
// Never proxy arbitrary URLs or HTML fallbacks returned for missing images.
const HOST = 'https://inflightmenu.singaporeair.com';
const MAX_BYTES = 4 * 1024 * 1024;
export default async function handler(req, res) {
    res.setHeader('Cache-Control', 'no-store');
    const fail = (status, code, error) => { res.setHeader('X-Menu-Photo-Result', code); return res.status(status).json({ error }); };
    if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
    const path = typeof (req.query || {}).path === 'string' ? req.query.path : '';
    const match = path.match(/^\/fabs\/IFE\/INFM\/(FCL|JCL|SCL|YCL)\/(HIGH|LOW)\/([A-Z]{2}\d{6}(?:-\d{3})?)_(FCL|JCL|SCL|YCL)\.png$/i);
    if (!match || match[1].toUpperCase() !== match[4].toUpperCase()) return res.status(400).json({ error: 'Invalid image path' });
    const controller = new AbortController(), timeout = setTimeout(() => controller.abort(), 10000);
    try {
        const response = await fetch(HOST + path, { signal: controller.signal, redirect: 'manual', headers: { 'Accept': 'image/png,image/*;q=0.8', 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' } });
        if (!response.ok) return fail(response.status === 404 ? 404 : 502, 'upstream-http-' + response.status, response.status === 404 ? 'Photo unavailable' : 'Photo source could not be reached');
        if (!/^image\/png(?:\s*;|$)/i.test(response.headers.get('content-type') || '')) return fail(404, 'upstream-not-png', 'Photo unavailable');
        const declared = Number(response.headers.get('content-length') || 0);
        if (declared > MAX_BYTES) return fail(413, 'too-large', 'Photo too large');
        const reader = response.body && response.body.getReader();
        if (!reader) return fail(502, 'no-body', 'Photo unavailable');
        const chunks = []; let size = 0;
        while (true) {
            const part = await reader.read(); if (part.done) break;
            size += part.value.byteLength;
            if (size > MAX_BYTES) { await reader.cancel(); return fail(413, 'too-large', 'Photo too large'); }
            chunks.push(part.value);
        }
        const bytes = Buffer.concat(chunks.map(c => Buffer.from(c)), size);
        const signature = Buffer.from([137,80,78,71,13,10,26,10]);
        if (bytes.length < 24 || !bytes.subarray(0, 8).equals(signature) || bytes.toString('ascii',12,16) !== 'IHDR') return fail(404, 'invalid-png', 'Photo unavailable');
        const width = bytes.readUInt32BE(16), height = bytes.readUInt32BE(20);
        if (!width || !height || width * height > 16000000) return fail(413, 'invalid-dimensions', 'Photo dimensions too large');
        res.setHeader('X-Menu-Photo-Result', 'ok');
        res.setHeader('Content-Type', 'image/png');
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Cache-Control', 'no-store');
        return res.status(200).send(bytes);
    } catch (e) {
        return fail(e && e.name === 'AbortError' ? 504 : 502, e && e.name === 'AbortError' ? 'upstream-timeout' : 'upstream-network-error', 'Photo unavailable');
    } finally { clearTimeout(timeout); }
}
