// Same-origin, tightly scoped transport for official IFE dish photographs.
// Never proxy arbitrary URLs or HTML fallbacks returned for missing images.
const HOST = 'https://inflightmenu.singaporeair.com';
const MAX_BYTES = 4 * 1024 * 1024;
// Keep this bounded JPEG marker parser in sync with menuPhotoJpegSize in index.html.
// Dimensions are read before decoding; a scan and end marker must also exist.
function jpegSize(bytes) {
    if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return null;
    let p = 2, frame = null;
    while (p < bytes.length) {
        if (bytes[p++] !== 0xff) return null;
        while (p < bytes.length && bytes[p] === 0xff) p++;
        if (p >= bytes.length) return null;
        const marker = bytes[p++];
        if (marker === 0x00 || marker === 0xd8 || marker === 0xd9) return null;
        if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
        if (p + 2 > bytes.length) return null;
        const length = (bytes[p] << 8) | bytes[p + 1];
        if (length < 2 || p + length > bytes.length) return null;
        if ([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(marker)) {
            if (frame || length < 8) return null;
            const components = bytes[p + 7];
            if (components < 1 || components > 4 || length !== 8 + components * 3) return null;
            frame = { height: (bytes[p + 3] << 8) | bytes[p + 4], width: (bytes[p + 5] << 8) | bytes[p + 6] };
        }
        if (marker === 0xda) {
            if (!frame || length < 8 || p + length >= bytes.length) return null;
            const components = bytes[p + 2];
            if (components < 1 || components > 4 || length !== 6 + components * 2) return null;
            for (let i = bytes.length - 2; i >= p + length; i--) if (bytes[i] === 0xff && bytes[i + 1] === 0xd9) return frame;
            return null;
        }
        p += length;
    }
    return null;
}
export default async function handler(req, res) {
    res.setHeader('Cache-Control', 'no-store');
    const fail = (status, error) => res.status(status).json({ error });
    if (req.method !== 'GET') return res.status(405).json({ error: 'Method not allowed' });
    const path = typeof (req.query || {}).path === 'string' ? req.query.path : '';
    const match = path.match(/^\/fabs\/IFE\/INFM\/(FCL|JCL|SCL|YCL)\/(HIGH|LOW)\/([A-Z]{2}\d{6}(?:-\d{3})?)_(FCL|JCL|SCL|YCL)\.png$/i);
    if (!match || match[1].toUpperCase() !== match[4].toUpperCase()) return res.status(400).json({ error: 'Invalid image path' });
    const controller = new AbortController(), timeout = setTimeout(() => controller.abort(), 10000);
    try {
        const response = await fetch(HOST + path, { signal: controller.signal, redirect: 'manual', headers: { 'Accept': 'image/png,image/*;q=0.8', 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' } });
        if (!response.ok) return fail(response.status === 404 ? 404 : 502, response.status === 404 ? 'Photo unavailable' : 'Photo source could not be reached');
        if (!/^image\/(?:png|jpeg)(?:\s*;|$)/i.test(response.headers.get('content-type') || '')) return fail(404, 'Photo unavailable');
        const declared = Number(response.headers.get('content-length') || 0);
        if (declared > MAX_BYTES) return fail(413, 'Photo too large');
        const reader = response.body && response.body.getReader();
        if (!reader) return fail(502, 'Photo unavailable');
        const chunks = []; let size = 0;
        while (true) {
            const part = await reader.read(); if (part.done) break;
            size += part.value.byteLength;
            if (size > MAX_BYTES) { await reader.cancel(); return fail(413, 'Photo too large'); }
            chunks.push(part.value);
        }
        const bytes = Buffer.concat(chunks.map(c => Buffer.from(c)), size);
        const signature = Buffer.from([137,80,78,71,13,10,26,10]);
        let dimensions, type;
        if (bytes.length >= 24 && bytes.subarray(0, 8).equals(signature) && bytes.toString('ascii',12,16) === 'IHDR') {
            dimensions = { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
            type = 'image/png';
        } else {
            dimensions = jpegSize(bytes);
            if (dimensions) type = 'image/jpeg';
        }
        if (!dimensions) return fail(404, 'Photo unavailable');
        const { width, height } = dimensions;
        if (!width || !height || width * height > 16000000) return fail(413, 'Photo dimensions too large');
        res.setHeader('Content-Type', type);
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Cache-Control', 'no-store');
        return res.status(200).send(bytes);
    } catch (e) {
        return fail(e && e.name === 'AbortError' ? 504 : 502, 'Photo unavailable');
    } finally { clearTimeout(timeout); }
}
