const CACHE = 'masar-web-unified-r54';
const KEEP = [CACHE, 'masar-mushaf-v1', 'masar-ocr-v1'];
const CORE = ["./", "./index.html", "./teacher.html", "./student.html", "./supervisor.html", "./fonts.css", "./icon-192.png", "./icon-512.png", "./favicon-64.png", "./manifest.webmanifest", "./manifest-teacher.webmanifest", "./manifest-student.webmanifest", "./manifest-supervisor.webmanifest", "./version.json", "./version-teacher.json", "./version-student.json", "./version-supervisor.json", "./app.css", "./data.js", "./app.js", "./account-config.js", "./account.js", "./notifications.js", "./update.js", "./features.css", "./features.js", "./app-roles.js", "./account-config-roles.js", "./account-roles.js", "./notifications-roles.js", "./update-roles.js", "./instructions-roles.js", "./multitrack-roles.js", "./multitrack-roles.css", "./students.js", "./roles-features.js", "./roles-features.css", "./idlink-core.js", "./logo.png", "./mushaf-search.js", "./instructions.js", "./layouts.js", "./layouts.css", "./multitrack.js", "./multitrack.css", "./feedback.html", "./privacy.html", "./download.html", "./download-teacher.html", "./download-student.html", "./download-supervisor.html", "./img/html2canvas.part0", "./img/html2canvas.part1", "./img/html2canvas.part2", "./img/html2canvas.min.js", "./ocr/tesseract.min.js"];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => !KEEP.includes(k)).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
async function assemble(cacheName, request, contentType) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(request);
  if (hit) {
    if (contentType === 'font/woff2') {
      const b = new Uint8Array(await hit.clone().arrayBuffer());
      if (!(b[0]===0x77&&b[1]===0x4f&&b[2]===0x46&&b[3]===0x32)) await cache.delete(request);
      else return hit;
    } else return hit;
  }
  try {
    const whole = await fetch(request);
    if (whole.ok) {
      const blob = await whole.blob();
      const sig = new Uint8Array(await blob.slice(0,4).arrayBuffer());
      const isWoff2 = sig[0]===0x77&&sig[1]===0x4f&&sig[2]===0x46&&sig[3]===0x32;
      if (contentType !== 'font/woff2' || isWoff2) {
        const res = new Response(blob, { headers: { 'Content-Type': contentType } });
        cache.put(request, res.clone()); return res;
      }
      // HTML/error page masquerading as a font: fall through to parts, never cache it.
    }
  } catch (e) {}
  const parts = [];
  for (let i = 0; ; i++) {
    const r = await fetch(request.url + '.part' + i);
    if (!r.ok) break;
    parts.push(await r.arrayBuffer());
  }
  if (!parts.length) return new Response('not found', { status: 404 });
  if (contentType === 'font/woff2') {
    const sig = new Uint8Array(parts[0].slice(0,4));
    if (!(sig[0]===0x77&&sig[1]===0x4f&&sig[2]===0x46&&sig[3]===0x32))
      return new Response('invalid font', { status: 502 });
  }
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
    /\/(index\.html|teacher\.html|student\.html|data\.js|app\.js|app\.css|fonts\.css|account-config\.js|account\.js|layouts\.js|layouts\.css|multitrack\.js|multitrack\.css|instructions\.js|notifications\.js|update\.js|students\.js|instructions\.js|mushaf-search\.js|version\.json|version-teacher\.json|version-student\.json|version-supervisor\.json|supervisor\.html|download-teacher\.html|download-student\.html|download-supervisor\.html|app-roles\.js|account-roles\.js|account-config-roles\.js|instructions-roles\.js|multitrack-roles\.js|multitrack-roles\.css|notifications-roles\.js|update-roles\.js|features\.js|features\.css|roles-features\.js|roles-features\.css|idlink-core\.js|manifest-supervisor\.webmanifest|feedback\.html|privacy\.html|download\.html|manifest\.webmanifest|manifest-teacher\.webmanifest|manifest-student\.webmanifest)?$/.test(url.pathname);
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

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || './';
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) { if ('focus' in c) return c.focus(); }
    return clients.openWindow(url);
  }));
});
