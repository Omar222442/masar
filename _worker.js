const GH = 'https://raw.githubusercontent.com/Omar222442/masar/main';
const ARA_PARTS = 19;

function b64ToBytes(text) {
  const bin = atob(text.trim());
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

async function fetchB64(path) {
  const r = await fetch(GH + path);
  if (!r.ok) return null;
  return b64ToBytes(await r.text());
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const p = url.pathname;

    // APK parts: stored base64 on GitHub, served binary here.
    const apk = p.match(/^\/apk\/part-(\d{3})$/);
    if (apk) {
      const bytes = await fetchB64('/apk-b64/part-' + apk[1] + '.b64');
      if (!bytes) return new Response('not found', {status: 404});
      return new Response(bytes, {headers: {'Content-Type': 'application/octet-stream', 'Cache-Control': 'public, max-age=86400'}});
    }

    // Role APK parts (teacher/student/supervisor): base64 on GitHub, binary here.
    const roleApk = p.match(/^\/(apk-(?:teacher|student)-v53|apk-supervisor-v4)\/part-(\d{3})$/);
    if (roleApk) {
      const bytes = await fetchB64('/' + roleApk[1] + '-b64/part-' + roleApk[2] + '.b64');
      if (!bytes) return new Response('not found', {status: 404});
      return new Response(bytes, {headers: {'Content-Type': 'application/octet-stream', 'Cache-Control': 'public, max-age=86400'}});
    }

    // Mushaf fonts: stored base64 on GitHub, served binary here.
    const font = p.match(/^\/db\/fonts\/(QCF4_[A-Za-z0-9_]+\.woff2)$/);
    if (font) {
      const bytes = await fetchB64('/fonts-b64/' + font[1] + '.b64');
      if (!bytes) return new Response('font not found', {status: 404});
      return new Response(bytes, {headers: {'Content-Type': 'font/woff2', 'Cache-Control': 'public, max-age=31536000, immutable', 'Access-Control-Allow-Origin': '*'}});
    }

    // Arabic OCR data is binary, so GitHub holds it base64 in ocr-b64/
    // (ara.traineddata.gz.part0..18.b64); serve each part binary here.
    const araPart = p.match(/^\/ocr\/ara\.traineddata\.gz\.part(\d{1,2})$/);
    if (araPart) {
      const bytes = await fetchB64('/ocr-b64/ara.traineddata.gz.part' + araPart[1] + '.b64');
      if (!bytes) return new Response('not found', {status: 404});
      return new Response(bytes, {headers: {'Content-Type': 'application/octet-stream', 'Cache-Control': 'public, max-age=86400', 'Access-Control-Allow-Origin': '*'}});
    }
    // Whole Arabic OCR data, assembled from the base64 parts.
    if (p === '/ocr/ara.traineddata.gz') {
      const chunks = await Promise.all(
        Array.from({length: ARA_PARTS}, (_, i) => fetchB64('/ocr-b64/ara.traineddata.gz.part' + i + '.b64')));
      if (chunks.some(c => !c)) return new Response('not found', {status: 404});
      const total = chunks.reduce((n, c) => n + c.length, 0);
      const bytes = new Uint8Array(total);
      let off = 0;
      for (const c of chunks) { bytes.set(c, off); off += c.length; }
      return new Response(bytes, {headers: {'Content-Type': 'application/gzip', 'Cache-Control': 'public, max-age=86400', 'Access-Control-Allow-Origin': '*'}});
    }

    // Mushaf pages and OCR scripts live on GitHub.
    if (p.startsWith('/db/') || p.startsWith('/ocr/')) {
      const r = await fetch(GH + p);
      if (!r.ok) return new Response('not found', {status: 404});
      const ct = p.endsWith('.json') ? 'application/json; charset=utf-8'
        : p.endsWith('.js') ? 'application/javascript; charset=utf-8'
        : (r.headers.get('Content-Type') || 'application/octet-stream');
      return new Response(r.body, {status: 200, headers: {'Content-Type': ct, 'Cache-Control': 'public, max-age=86400', 'Access-Control-Allow-Origin': '*'}});
    }

    const res = await env.ASSETS.fetch(request);
    // Cache rules here mirror _headers exactly (no conflicts).
    let cache = null;
    if (p === '/' || p === '/index.html' || p === '/feedback' || p === '/feedback.html' ||
        p === '/privacy' || p === '/privacy.html' || p === '/manifest.webmanifest' ||
        p === '/teacher.html' || p === '/student.html' || p === '/supervisor.html' ||
        p === '/version.json' || p === '/version-teacher.json' ||
        p === '/version-student.json' || p === '/version-supervisor.json') {
      cache = 'no-cache, must-revalidate';
    } else if (p === '/download' || p === '/download.html' || p === '/sw.js' ||
        p === '/download-teacher.html' || p === '/download-student.html' ||
        p === '/download-supervisor.html') {
      cache = 'no-cache, no-store, must-revalidate';
    }
    if (cache) {
      const h = new Headers(res.headers);
      h.set('Cache-Control', cache);
      if (p === '/sw.js') h.set('Service-Worker-Allowed', '/');
      return new Response(res.body, {status: res.status, headers: h});
    }
    return res;
  }
};
