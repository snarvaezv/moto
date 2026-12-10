/* Service worker de NX-190 · Control de moto
   Guarda una copia de la app en el celular para que abra al instante, aun sin señal.
   - La app (index.html, íconos): se muestra la copia guardada y en segundo plano se baja
     la versión nueva; la actualización se ve la siguiente vez que se abre la app.
   - Fuentes de Google: se guardan la primera vez y después se usan sin internet.
   - Los datos del Sheet (Apps Script) NO pasan por aquí: los maneja index.html. */
const VERSION = 'nx190-v1';
const APP = ['./', './index.html', './manifest.webmanifest', './icon-512.png', './apple-touch-icon.png'];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(VERSION).then(c => c.addAll(APP)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if(req.method !== 'GET') return;
  const url = new URL(req.url);

  // Fuentes: primero lo guardado.
  if(url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com'){
    event.respondWith(caches.open(VERSION).then(async cache => {
      const guardada = await cache.match(req);
      if(guardada) return guardada;
      const res = await fetch(req);
      cache.put(req, res.clone());
      return res;
    }));
    return;
  }

  // Archivos de la app: copia guardada al instante + actualización en segundo plano.
  if(url.origin === self.location.origin){
    const clave = req.mode === 'navigate' ? './index.html' : req;
    event.respondWith(caches.open(VERSION).then(async cache => {
      const guardada = await cache.match(clave, { ignoreSearch: true });
      const red = fetch(req).then(res => {
        if(res.ok) cache.put(clave, res.clone());
        return res;
      });
      if(guardada){
        event.waitUntil(red.catch(() => {}));
        return guardada;
      }
      return red;
    }));
  }
});
