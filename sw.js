const CACHE = 'masar-web-v1.0-r17-mushaf-fonts';
const KEEP = [CACHE, 'masar-mushaf-v1', 'masar-ocr-v1'];
const CORE = ['./', './index.html', './fonts.css', './manifest.webmanifest', './app.css', './data.js', './app.js', './account-config.js', './account.js', './multitrack.css', './multitrack.js', './feedback.html', './privacy.html', './download.html', './img/html2canvas.part0', './img/html2canvas.part1', './img/html2canvas.part2', './ocr/tesseract.min.js'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => !KEEP.includes(k)).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
async function assemble(cacheName, request, contentType) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(request);
  if (hit) return hit;
  try {
    const whole = await fetch(request);
    if (whole.ok) { const res = new Response(await whole.blob(), { headers: { 'Content-Type': contentType } }); cache.put(request, res.clone()); return res; }
  } catch (e) {}
  const parts = [];
  for (let i = 0; ; i++) {
    const r = await fetch('https://masar-tan-nine.vercel.app' + new URL(request.url).pathname.replace(/^\/masar/,'') + '.part' + i);
    if (!r.ok) break;
    parts.push(await r.arrayBuffer());
  }
  if (!parts.length) return new Response('not found', { status: 404 });
  const res = new Response(new Blob(parts, { type: contentType }), { headers: { 'Content-Type': contentType } });
  cache.put(request, res.clone());
  return res;
}
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return;
  // Big local assets are stored split into <=90KB parts; assemble + cache whole.
  if (/\/ocr\/ara\.traineddata\.gz$/.test(url.pathname)) {
    e.respondWith(assemble('masar-ocr-v1', e.request, 'application/gzip'));
    return;
  }
  if (/\/db\/fonts\/[^/]+\.woff2$/.test(url.pathname)) {
    e.respondWith(assemble('masar-mushaf-v1', e.request, 'font/woff2'));
    return;
  }
  const fresh = e.request.mode === 'navigate' ||
    /\/(index\.html|data\.js|app\.js|app\.css|fonts\.css|account-config\.js|account\.js|layouts\.js|layouts\.css|multitrack\.js|multitrack\.css|feedback\.html|privacy\.html|download\.html|manifest\.webmanifest)?$/.test(url.pathname);
  if (fresh) {
    // network-first so published updates reach returning visitors immediately;
    // only navigation requests may fall back to the app shell.
    e.respondWith(fetch(e.request).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
      return res;
    }).catch(async () => {
      const hit = await caches.match(e.request);
      if (hit) return hit;
      if (e.request.mode === 'navigate') return caches.match('./index.html');
      return new Response('offline', { status: 504 });
    }));
    return;
  }
  // cache-first for mushaf pages, OCR parts, images, fonts, icons
  e.respondWith(
    caches.match(e.request).then(hit => hit || fetch(e.request).then(res => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
      return res;
    }).catch(() => new Response('offline', { status: 504 })))
  );
});
