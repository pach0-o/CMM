// Service worker de Bidii: deja la app abrir sin internet.
// Los archivos con ?v= no cambian: salen de la copia. La página se pide a internet; sin señal, o si demora 3 segundos, sale de la copia.
// Solo guarda la app (sus archivos, la marca y la fuente). El buzón NO pasa por aquí: son datos privados con clave.
// Al publicar un cambio: subir VERSION y el ?v= de index.html (sw.test.js revisa que calcen). Así nunca se mezcla
// el index nuevo con un app.js viejo, que dejaba la pantalla en blanco.
const VERSION = 12;
const CACHE = `bidii-v${VERSION}`;
const CODIGO = ["app.css", "app.js", "plan.js", "racha.js", "datos.js", "cumplimiento.js", "hoy.js", "personaje.js", "marca/marca.css"];
const ARCHIVOS = [...CODIGO.map((f) => `${f}?v=${VERSION}`), "./", "index.html", "manifest.json", "icono.png",
  "marca/logo-claro.svg", "marca/logo-oscuro.svg", "marca/favicon-32.png", "fuentes/archivo.woff2"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARCHIVOS.map((f) => new Request(f, { cache: "reload" })))));
  self.skipWaiting();
});

// Se borran las copias de versiones anteriores: sin internet el navegador abría la más vieja
self.addEventListener("activate", (e) => e.waitUntil(
  caches.keys()
    .then((llaves) => Promise.all(llaves.filter((k) => k.startsWith("bidii-") && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()),
));

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== self.location.origin) return; // el buzón y todo lo demás va directo a internet
  const copia = () => caches.match(e.request, { ignoreSearch: e.request.mode === "navigate" }); // la página abre igual con ?i=código
  const red = () => fetch(e.request).then((respuesta) => {
    if (respuesta.ok) {
      const paraGuardar = respuesta.clone();
      caches.open(CACHE).then((c) => c.put(e.request, paraGuardar));
    }
    return respuesta;
  });
  if (url.searchParams.has("v")) return e.respondWith(copia().then((c) => c || red()));
  e.respondWith(new Promise((listo, falla) => {
    setTimeout(() => copia().then((c) => c && listo(c)), 3000); // con mala señal quedaba cargando sin fin
    red().then(listo, (error) => copia().then((c) => (c ? listo(c) : falla(error))));
  }));
});
