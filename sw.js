// Service worker de Bidii: deja la app abrir sin internet.
// Primero intenta internet (así siempre ves lo último); si no hay señal, usa la copia guardada.
// Solo guarda la app (sus archivos, la marca y la fuente). El buzón NO pasa por aquí: son datos privados con clave.
const CACHE = "bidii-v2";
const ARCHIVOS = ["./", "index.html", "plan.js", "racha.js", "datos.js", "cumplimiento.js", "manifest.json", "icono.png",
  "marca/marca.css", "marca/logo-claro.svg", "marca/logo-oscuro.svg", "marca/favicon-32.png", "fuentes/archivo.woff2"];
const FUENTES = ["https://fonts.googleapis.com", "https://fonts.gstatic.com"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARCHIVOS)));
  self.skipWaiting();
});

self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  const deLaApp = url.origin === self.location.origin || FUENTES.includes(url.origin);
  if (e.request.method !== "GET" || !deLaApp) return; // el buzón y todo lo demás va directo a internet
  e.respondWith(
    fetch(e.request)
      .then((respuesta) => {
        if (respuesta.ok || respuesta.type === "opaque") {
          const copia = respuesta.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copia));
        }
        return respuesta;
      })
      .catch(() => caches.match(e.request, { ignoreSearch: true })),
  );
});
