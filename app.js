// Bidii: dibuja la app y habla con el buzón. Las reglas viven aparte y con pruebas:
// racha.js (racha), cumplimiento.js (semáforo y carga), hoy.js (qué se muestra hoy), datos.js (formato de un entreno).
// Todo cambio pasa por el estado E y termina en pintar(): la página nunca se recarga.

const BUZON = "https://bidii-buzon.pachomilo2.workers.dev";
const GUARDADO = { entrenos: "cmm.entrenos", plan: "bidii.plan", perfil: "bidii.perfil", clave: "bidii.clave", bidiis: "bidii.bidiis", movidas: "bidii.movidas", guarde: "bidii.guarde" };
const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

// --- Ayudas ---
const $ = (id) => document.getElementById(id);
function el(etiqueta, clase, texto) {
  const e = document.createElement(etiqueta);
  if (clase) e.className = clase;
  if (texto !== undefined) e.textContent = texto;
  return e;
}
function boton(clase, texto, alTocar) {
  const b = el("button", clase, texto);
  b.type = "button";
  b.addEventListener("click", alTocar);
  return b;
}
function mostrar(id, texto) { $(id).textContent = texto || ""; $(id).hidden = !texto; }
function leer(clave) { try { return JSON.parse(localStorage.getItem(clave)); } catch { return null; } }
function escribir(clave, valor) {
  try { if (valor == null) localStorage.removeItem(clave); else localStorage.setItem(clave, JSON.stringify(valor)); } catch {}
}
function leerClave() { try { return localStorage.getItem(GUARDADO.clave) || ""; } catch { return ""; } }

const comoFecha = (iso) => new Date(iso + "T12:00:00");
const dia = (iso) => DIAS[comoFecha(iso).getDay()];
const bonita = (iso) => `${dia(iso).slice(0, 3)} ${comoFecha(iso).getDate()} ${MESES[comoFecha(iso).getMonth()]}`;
const mayuscula = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const coma = (n) => String(n).replace(".", ",");
const unDecimal = (n) => n.toLocaleString("es-CL", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const diasEntre = (desde, hasta) => Math.round((new Date(hasta + "T12:00:00Z") - new Date(desde + "T12:00:00Z")) / 86400000);
const lunesDe = (iso) => sumarDias(iso, -((new Date(iso + "T12:00:00Z").getUTCDay() + 6) % 7));
const sinPrefijo = (titulo) => titulo.replace(/^S\d+ · /, "").replace(/^🏃\s*/, "").replace(/(\d) km/g, "$1 km");
const semanaDe = (titulo) => (titulo.match(/^S(\d+)/) || [])[1];
function hoyLocal() {
  const pedido = new URLSearchParams(location.search).get("hoy"); // ?hoy=AAAA-MM-DD: solo para probar otra fecha
  if (/^\d{4}-\d{2}-\d{2}$/.test(pedido || "")) return pedido;
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
// 47.2 → "47:12"; 78 → "1:18:00"
function reloj(minutos) {
  const s = Math.round(minutos * 60), dos = (n) => String(n).padStart(2, "0");
  return `${s >= 3600 ? `${Math.floor(s / 3600)}:${dos(Math.floor(s / 60) % 60)}` : Math.floor(s / 60)}:${dos(s % 60)}`;
}

// --- Estado: lo guardado en el teléfono. El buzón es la fuente de verdad ---
const lista = (x) => (Array.isArray(x) ? x : null);
const objeto = (x) => (x && typeof x === "object" && !Array.isArray(x) ? x : null);
const E = {
  guardados: objeto(leer(GUARDADO.entrenos)) || {},
  plan: lista(leer(GUARDADO.plan)), // null = la cuenta de Pacho, que usa plan.js
  movidas: objeto(leer(GUARDADO.movidas)) || {}, // días que Pacho cambió sobre plan.js: { original: nuevo }
  perfil: objeto(leer(GUARDADO.perfil)),
  pestana: "hoy", equipo: [], imprevistos: [], conexion: "",
  reciente: null,       // fecha que se acaba de anotar aquí
  escribiendo: null,    // fecha cuyo feedback está en camino
  peloton: undefined,   // undefined = todavía no se sabe; null = no está en ninguno
  intentados: new Set(), // feedback que ya se pidió, para no gastar IA dos veces
};

// --- Calcular: todo lo que se muestra sale de aquí ---
let D = {};
// El plan propio no trae "S1 · ": la semana se cuenta desde el lunes de la primera sesión
function numerarSemanas(sesiones) {
  const orden = [...sesiones].sort((a, b) => a.fecha.localeCompare(b.fecha));
  if (!orden.length) return [];
  const inicio = lunesDe(orden[0].fecha);
  return orden.map((s) => ({ ...s, titulo: `S${Math.floor(diasEntre(inicio, s.fecha) / 7) + 1} · ${s.titulo}` }));
}
function calcular() {
  const hoy = hoyLocal();
  const entrenos = Object.values(E.guardados).sort((a, b) => b.fecha.localeCompare(a.fecha));
  const plan = E.plan ? numerarSemanas(E.plan)
    : window.PLAN.map((s) => ({ ...s, fecha: E.movidas[s.fecha] || s.fecha })).sort((a, b) => a.fecha.localeCompare(b.fecha));
  const carrera = E.perfil ? E.perfil.carrera : E.plan ? null : { nombre: "Media de Concepción", fecha: "2027-03-07" };
  const { racha, mejor, estados } = calcularRacha(plan, entrenos, hoy);
  const situacion = situacionDe({ estados, entrenos, hoy });
  const ref = situacion.sesiones[0] || estados.find((s) => s.fecha >= lunesDe(hoy) && s.fecha <= sumarDias(lunesDe(hoy), 6)) || situacion.proxima || estados[estados.length - 1];
  const conNumero = ref && (semanaDe(ref.titulo) ? ref : estados.filter((s) => semanaDe(s.titulo) && s.fecha <= ref.fecha).pop()); // la carrera no trae número: es de la última semana
  const semana = conNumero ? Number(semanaDe(conNumero.titulo)) : null;
  const sesionDe = {}; // qué sesión del plan cumplió cada entreno; los que no están son salidas extra
  for (const s of estados) if (s.entreno) sesionDe[s.entreno] = s;
  D = {
    hoy, entrenos, plan, carrera, racha, mejor, estados, situacion, semana, sesionDe,
    z2: E.perfil?.z2 ?? (E.plan ? null : 155), // sin Z2 propia no se colorea el pulso
    porFecha: E.guardados,
    semanas: Math.max(0, ...plan.map((s) => Number(semanaDe(s.titulo)) || 0)),
    deSemana: (n) => estados.filter((s) => Number(semanaDe(s.titulo)) === n),
  };
}

// --- Pestañas ---
function irA(pestana) {
  E.pestana = pestana;
  for (const p of ["hoy", "plan", "peloton", "yo"]) $(`v-${p}`).hidden = p !== pestana;
  for (const b of document.querySelectorAll("nav [data-ir]")) {
    if (b.dataset.ir === pestana) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
  }
  if (pestana === "hoy") pintarHoy(); // la pista se mide al dibujarla: tiene que estar a la vista
  if (pestana === "peloton") { pintarPeloton(); cargarPeloton(); }
  if (pestana !== "hoy") tonar();
  scrollTo(0, 0);
}
// Hoy tiene el color de la sesión; el resto de la app, el de siempre. También pinta la barra del teléfono
function tonar(tono) {
  if (tono) $("app").dataset.tono = tono; else delete $("app").dataset.tono;
  const fondo = getComputedStyle($("app").hidden ? document.body : $("app")).getPropertyValue("--papel");
  document.documentElement.style.background = fondo;
  document.querySelector("meta[name=theme-color]").content = fondo.trim();
}
$("en-personaje").innerHTML = personaje("listo");
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => tonar($("app").dataset.tono));
for (const b of document.querySelectorAll("nav [data-ir]")) b.addEventListener("click", () => irA(b.dataset.ir));

function pintar() {
  calcular();
  pintarHoy();
  pintarPlan();
  pintarYo();
}

// --- HOY: el afiche ---
const pistaVista = { semana: null, fraccion: 0 };
const MEDIA_PISTA = 75; // la mitad del ancho de la pista, en unidades del dibujo
function pintarPista(fraccion, total, cara) {
  if ($("v-hoy").hidden) return;
  const pintado = $("pintado"), largo = pintado.getTotalLength(), corredor = $("corredor");
  // El punto a `lado` de la línea central
  const junto = (f, lado) => {
    const a = pintado.getPointAtLength(largo * f - 1), b = pintado.getPointAtLength(largo * f + 1), h = Math.hypot(b.x - a.x, b.y - a.y);
    return `${((a.x + b.x) / 2 - ((b.y - a.y) / h) * lado).toFixed(1)} ${((a.y + b.y) / 2 + ((b.x - a.x) / h) * lado).toFixed(1)}`;
  };
  if (!$("carriles").childElementCount) $("carriles").append(...[-37, 0, 37].map((lado) => svg("path", { d: `M${Array.from({ length: 61 }, (_, i) => junto(i / 60, lado)).join("L")}` })));
  // Una marca entre sesión y sesión
  $("tramos").replaceChildren(...Array.from({ length: Math.max(0, total - 1) }, (_, i) => svg("path", { d: `M${junto((i + 1) / total, -MEDIA_PISTA)}L${junto((i + 1) / total, MEDIA_PISTA)}` })));
  if (corredor.dataset.cara !== cara) { // si no cambió, se deja quieto: el feedback llega después y vuelve a pintar
    corredor.dataset.cara = cara;
    corredor.innerHTML = dibujar(cara);
  }
  const poner = (f) => pintado.setAttribute("stroke-dasharray", `${f * 100} 200`);
  const desde = pistaVista.semana === D.semana ? pistaVista.fraccion : fraccion;
  Object.assign(pistaVista, { semana: D.semana, fraccion });
  if (desde === fraccion) { if (!corredor.classList.contains("corre")) poner(fraccion); return; }
  corredor.classList.remove("corre", "salta");
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return poner(fraccion);
  poner(desde);
  if (fraccion > desde) corredor.classList.add("corre");
  let inicio = null;
  requestAnimationFrame(function paso(t) {
    if (pistaVista.fraccion !== fraccion) return; // cambió otra vez: manda la animación nueva
    inicio ??= t;
    const k = Math.min(1, (t - inicio) / 1300);
    poner(desde + (fraccion - desde) * (k * k * (3 - 2 * k)));
    if (k < 1) return requestAnimationFrame(paso);
    if (corredor.classList.contains("corre") && corredor.dataset.cara === "feliz") corredor.classList.add("salta");
    corredor.classList.remove("corre");
  });
}

// Lo que se lee de lejos
function textoCentral({ tipo, sesiones, proxima, entreno }) {
  const medida = entreno && (entreno.km != null ? `${coma(entreno.km)} km` : entreno.minutos != null ? `${Math.round(entreno.minutos)} min` : "Hecho");
  if (entreno && D.carrera?.fecha === D.hoy) return [medida, `${D.carrera.nombre || "Tu carrera"}, corrida`, ""];
  const semana = !D.semana ? "" : E.plan ? `Semana ${D.semana}` : `Semana ${D.semana} de ${D.semanas}`;
  if (tipo === "hecha") {
    const { hechas, total, faltan } = vuelta(D.deSemana(D.semana));
    const detalle = faltan.length === 1 ? `Te falta la del ${dia(faltan[0].fecha)}` : faltan.length ? `Te faltan ${faltan.length} esta semana` : hechas === total ? "Semana completa" : "Semana cerrada";
    return [`${hechas} de ${total}`, detalle, ""];
  }
  if (tipo === "extra") return [medida, `${D.estados.some((x) => x.fecha <= D.hoy) ? "Salida extra, hoy" : "Hoy"} ${dia(D.hoy)}`, ""];
  if (D.carrera?.fecha === D.hoy && !sesiones.length) return [D.carrera.nombre || "Tu carrera", "Hoy es la carrera", ""];
  if (tipo === "sin-plan") {
    const n = D.entrenos.length;
    return n ? [n === 1 ? "1 salida" : `${n} salidas`, "Con tu plan verás además qué te toca cada día", ""] : ["Trae tu plan", "y aquí verás qué te toca cada día", ""];
  }
  if (tipo === "terminado") {
    const { hechas, total } = vuelta(D.estados);
    return ["Plan terminado", `Cumpliste ${hechas} de ${total} sesiones`, ""];
  }
  if (tipo === "descanso") return ["Descanso", `${mayuscula(dia(proxima.fecha))}: ${sinPrefijo(proxima.titulo)}`, semana];
  const s = sesiones[0] || proxima;
  let { grande, detalle } = titular(s.titulo);
  if (sesiones.length > 1) { grande = `${sesiones.length} sesiones`; detalle = sesiones.map((x) => sinPrefijo(x.titulo)).join(" y "); }
  if (tipo === "antes") return [`Partes el ${dia(proxima.fecha)}`, `${bonita(proxima.fecha)}: ${sinPrefijo(proxima.titulo)}`, "Hoy no te toca nada"];
  if (tipo === "ayer") return [grande, `${detalle ? `${detalle}, ` : ""}quedó de ayer`, "Si corres hoy, cuenta igual"];
  return [grande, `${detalle ? `${detalle}, ` : ""}hoy ${dia(D.hoy)}`, s.hora ? `A las ${s.hora}` : semana];
}
// La letra más grande que cabe a lo ancho (en % de la pantalla); lo largo baja a dos líneas o más
function tamanoDe(texto) {
  if (texto.length <= 8) return Math.min(20, 128 / texto.length);
  return Math.min(13, 122 / Math.max(...texto.split(" ").map((p) => p.length)));
}

const seguidas = (n) => (n === 1 ? "1 sesión" : `${n} sesiones seguidas`);
function loQueViene() {
  const p = D.situacion.proxima;
  if (!p) return "";
  const que = sinPrefijo(p.titulo);
  return diasEntre(D.hoy, p.fecha) === 1 ? `Mañana te toca: ${que}.` : `Descansa: el ${dia(p.fecha)} te toca ${que}.`;
}

function pintarHoy() {
  const s = D.situacion, { tipo, entreno } = s;
  const hecho = tipo === "hecha" || tipo === "extra";
  const anotado = E.reciente && E.guardados[E.reciente]; // se acaba de anotar, aunque la sesión fuera de ayer
  const deHoy = hecho ? entreno : anotado;
  const v = vuelta(D.deSemana(D.semana));
  // Ya avisó que no podía. Un dolor o una enfermedad de ayer también cuentan: no se le ofrece recuperarla
  const cuidar = E.imprevistos.some((i) => i.fecha === sumarDias(D.hoy, -1) && ["dolor", "enfermo"].includes(i.motivo))
    || E.guardados[sumarDias(D.hoy, -1)]?.rodilla >= 5; // o ayer anotó "harta" molestia
  const avisado = E.imprevistos.some((i) => i.fecha === D.hoy) || (tipo === "ayer" && cuidar);
  const { tono, cara, voz } = escenaDe({
    tipo, sesion: tipoDe(s.sesiones[0]?.titulo), fecha: D.hoy, racha: deHoy && !D.sesionDe[deHoy.fecha] ? 0 : D.racha, completa: v.total > 0 && v.hechas === v.total,
    molestia: deHoy?.rodilla ?? 0, salidas: D.entrenos.length, sinPlan: !D.estados.some((x) => x.fecha <= D.hoy), avisado, cuidar, anotada: !hecho && !!anotado, esCarrera: D.carrera?.fecha === D.hoy,
  });
  $("v-hoy").dataset.tipo = tipo;
  if (E.pestana === "hoy") tonar(tono);
  if ($("hoy-voz").textContent !== voz) $("hoy-voz").textContent = voz; // si es la misma, el lector de pantalla no la repite
  $("hoy-racha").textContent = D.racha > 1 ? seguidas(D.racha)
    : D.carrera && D.carrera.fecha >= D.hoy ? D.carrera.fecha === D.hoy ? "Es hoy" : diasEntre(D.hoy, D.carrera.fecha) === 1 ? "Falta 1 día" : `Faltan ${diasEntre(D.hoy, D.carrera.fecha)} días` : "";

  const [grande, detalle, nota] = textoCentral(s);
  $("hoy-grande").textContent = grande;
  $("hoy-grande").style.setProperty("--letra", tamanoDe(grande));
  $("hoy-grande").style.whiteSpace = grande.length <= 8 ? "nowrap" : "";
  $("hoy-detalle").textContent = detalle;
  $("hoy-nota").textContent = avisado && tipo === "ayer" ? "" : nota;
  $("pista-dibujo").setAttribute("aria-label", v.total ? `Llevas ${v.hechas} de ${v.total} sesiones de la semana` : "Pista sin sesiones");
  pintarPista(v.total ? v.hechas / v.total : 0, v.total, cara);

  mostrar("hoy-dicho", hecho && !(entreno.rodilla >= 5) ? loQueViene() : ""); // con harta molestia no se anuncia la próxima

  // Botones
  const principal = $("b-principal"), otras = [];
  let accion = null;
  const cambie = ["Cambié algo", () => abrirCambie({ fecha: D.hoy, sesiones: s.sesiones })];
  if ((tipo === "toca" || tipo === "ayer") && avisado) {
    otras.push(["Al final la hice", () => loHice(s.sesiones)], cambie); // ya avisó que no podía: no se le insiste
  } else if (tipo === "toca" || tipo === "ayer") {
    accion = ["Lo hice", () => loHice(s.sesiones)];
    otras.push(cambie, ["No pude", abrirNoPude]);
    const ayer = tipo === "toca" && D.estados.filter((x) => x.estado === "pendiente" && x.fecha < D.hoy);
    if (ayer && ayer.length) otras.push(["Anotar la de ayer", () => loHice(ayer)]);
  } else if (hecho) {
    if (entreno.esfuerzo == null) accion = ["¿Cómo te sentiste?", () => abrirSentir({ fecha: entreno.fecha, origen: "respuestas", entreno })];
    otras.push(["Corregir", () => corregir(entreno)]);
  } else {
    if (tipo === "terminado" && E.plan) accion = ["Traer mi próximo plan", () => traerPlan("archivo")];
    const salida = () => abrirCambie({ fecha: D.hoy, sesiones: [] });
    if (tipo === "sin-plan") { accion = ["Anotar una salida", salida]; otras.push(["Traer mi plan", () => traerPlan("archivo")]); }
    else otras.push([D.carrera?.fecha === D.hoy ? "Ya la corrí" : "Corrí igual", salida]);
  }
  // Hoy no tiene sesión propia y esta semana quedó una sin hacer: quizás corrió hoy esa
  const quedo = ["descanso", "ayer"].includes(tipo) && !cuidar && D.estados.filter((x) => x.estado === "perdida" && x.fecha >= lunesDe(D.hoy)).pop();
  if (quedo) otras.push([`Hice la del ${dia(quedo.fecha)}`, () => loHice([quedo])]);
  principal.hidden = !accion;
  if (accion) { principal.textContent = accion[0]; principal.onclick = accion[1]; }
  $("hoy-otras").replaceChildren(...otras.map(([t, f]) => boton("", t, f)));

  $("hoy-feedback").replaceChildren(...(deHoy ? burbuja(deHoy, false) : []));
  // Imprevistos: el de estos días, y los que el coach ya respondió
  const recientes = E.imprevistos.filter((i) => i.fecha >= sumarDias(D.hoy, i.respuesta_coach ? -7 : -1)).slice(0, 2);
  $("imprevistos-lista").replaceChildren(...recientes.map(imprevistoEnLista));
}

// El feedback como un mensaje, con los datos del entreno debajo
function burbuja(e, conFecha) {
  if (!e.feedback && E.escribiendo !== e.fecha && !e.comentarioCoach) return [];
  const caja = el("div", "burbuja neutro"), quien = el("div", "quien");
  quien.innerHTML = personaje(e.rodilla >= 3 ? "tranqui" : "listo");
  quien.append(conFecha ? `Bidii, ${bonita(e.fecha)}` : "Bidii");
  caja.append(quien, el("p", E.escribiendo === e.fecha ? "texto tenue" : "texto", E.escribiendo === e.fecha ? "Escribiendo tu feedback…" : e.feedback), medidasDe(e, D.sesionDe[e.fecha], D.z2));
  if (e.comentarioCoach) caja.append(el("p", "coach-dice", `Tu coach: ${e.comentarioCoach}`));
  return [caja];
}
function medidasDe(e, sesion, z2) {
  const m = el("ul", "medidas num"), poner = (texto, estado = "") => m.append(el("li", estado, texto));
  const c = sesion && !e.segunPlan && cumplimiento(sesion.delDia, e);
  if (c) poner(`${c.pct}% del plan`, { verde: "bien", amarillo: "ojo", rojo: "mal" }[c.color]);
  if (e.km != null) poner(`${coma(e.km)} km`);
  if (e.minutos != null) poner(`${Math.round(e.minutos)} min`);
  if (e.segunPlan) poner("según el plan");
  if (e.fcMedia != null) poner(`Pulso ${Math.round(e.fcMedia)}`, !z2 ? "" : e.fcMedia <= z2 ? "bien" : "ojo");
  if (e.pctSobreZ2 != null) poner(`${Math.round(e.pctSobreZ2)}% sobre Z2`, e.pctSobreZ2 <= 10 ? "bien" : e.pctSobreZ2 <= 30 ? "ojo" : "mal");
  if (e.esfuerzo != null) poner(`Esfuerzo ${e.esfuerzo}`);
  if (e.rodilla != null) poner(e.rodilla ? `Molestia ${e.rodilla}/10` : "Sin molestias", e.rodilla > 3 ? "mal" : e.rodilla > 1 ? "ojo" : "bien");
  return m;
}

// --- Una sesión en una lista: ícono por tipo, qué toca y el dato a la derecha ---
const ESTADO = { hecha: "cumplida", pendiente: "aún alcanzas", perdida: "no se pudo", futura: "" };
function filaSesion(s, e) {
  const esHoy = s.fecha === D.hoy && s.estado !== "hecha";
  const li = el("li", [esHoy && "es-hoy", s.estado === "perdida" && "no-se-pudo"].filter(Boolean).join(" "));
  const fila = el("div", "fila"), ico = el("span", `ico ${tipoDe(s.titulo)}`), txt = el("div", "fila-txt"), dato = el("div", "fila-dato num");
  ico.innerHTML = `<svg aria-hidden="true"><use href="#i-${tipoDe(s.titulo)}"/></svg>`;
  txt.append(el("b", "", sinPrefijo(s.titulo)), el("span", "", esHoy ? `hoy ${dia(s.fecha)}` : bonita(s.fecha)));
  if (s.estado === "hecha") {
    const c = !e?.segunPlan && cumplimiento(s.delDia || s.titulo, e);
    const enMinutos = e?.minutos != null && objetivoDe(s.delDia || s.titulo)?.minutos != null; // el dato va en lo mismo que pedía el plan
    dato.append(e?.km != null && !enMinutos ? unDecimal(e.km) : e?.minutos != null ? `${Math.round(e.minutos)}'` : "✓");
    dato.append(el("small", c ? { verde: "bien", amarillo: "ojo", rojo: "mal" }[c.color] : "", c ? `${c.pct}% del plan` : e?.segunPlan ? "según el plan" : e?.km != null && !enMinutos ? "km" : ESTADO.hecha));
  } else if (ESTADO[s.estado] || esHoy) {
    dato.append(el("small", "", esHoy ? "te toca" : ESTADO[s.estado]));
  }
  fila.append(ico, txt, dato);
  li.append(fila);
  return li;
}

// --- PLAN ---
function pintarPlan() {
  const { carrera, semana, estados } = D;
  const quedan = carrera ? diasEntre(D.hoy, carrera.fecha) : -1;
  $("plan-titulo").textContent = quedan > 0 ? `Faltan ${quedan} día${quedan === 1 ? "" : "s"} para ${carrera.nombre}` : quedan === 0 ? `Hoy es ${carrera.nombre}` : "Tu plan";
  $("plan-vacio").hidden = estados.length > 0;
  // Una sesión pasada que quedó sin anotar se puede anotar desde aquí
  const conAnotar = (s) => {
    const li = filaSesion(s, D.porFecha[s.entreno]);
    if (s.fecha < D.hoy && !s.entreno) li.append(boton("enlace", "La hice, anotarla", () => loHice([s])));
    return li;
  };
  const conMover = (li, s) => {
    if (s.fecha >= D.hoy && !s.entreno && s.fecha !== carrera?.fecha) li.append(boton("enlace", "Cambiar de día", () => abrirMover(s)));
    return li;
  };
  const enSemana = D.deSemana(semana), siguiente = D.deSemana(semana + 1);
  $("bloque-semana").hidden = !enSemana.length;
  $("t-semana").textContent = E.plan ? `Semana ${semana}` : `Semana ${semana} de ${D.semanas}`;
  $("semana").replaceChildren(...enSemana.map((s) => { // cada sesión, un bloque con el color de su tipo
    const li = conMover(conAnotar(s), s), tipo = tipoDe(s.titulo);
    if (s.estado !== "perdida") li.dataset.tono = TONO[tipo]; // la que no se pudo queda sin color, sin retar
    li.querySelector(".ico").outerHTML = personaje(s.estado === "hecha" ? "feliz" : s.estado === "perdida" ? "tranqui" : CARA[tipo]);
    return li;
  }));
  $("bloque-proxima").hidden = !siguiente.length;
  $("semana-proxima").replaceChildren(...siguiente.map((s) => conMover(filaSesion(s), s)));
  $("bloque-completo").hidden = !estados.length;
  $("t-plan").textContent = `Ver ${D.semanas === 1 ? "la semana" : `las ${D.semanas} semanas`}`;
  $("plan").replaceChildren(...Array.from({ length: D.semanas }, (_, i) => i + 1).filter((n) => D.deSemana(n).length).map((n) => {
    const caja = el("div", "plan-semana"), filas = el("ol", "filas");
    filas.append(...D.deSemana(n).map(conAnotar));
    caja.append(el("h3", "", `Semana ${n}`), filas);
    return caja;
  }));
  // Sesiones propias: se agregan y se quitan (la semana pasada sigue a la vista)
  $("mi-semana").hidden = !E.plan;
  const visibles = (E.plan || []).filter((s) => s.fecha >= sumarDias(D.hoy, -7)).sort((a, b) => a.fecha.localeCompare(b.fecha));
  $("mis-sesiones").replaceChildren(...visibles.map((s) => {
    const li = el("li"), fila = el("div", "fila"), txt = el("div", "fila-txt");
    txt.append(el("b", "", s.titulo), el("span", "", bonita(s.fecha)));
    const quitar = boton("enlace", "Quitar", () => guardarPlan((plan) => plan.filter((x) => x.fecha !== s.fecha || x.titulo !== s.titulo), "sesion-error"));
    quitar.setAttribute("aria-label", `Quitar ${bonita(s.fecha)}: ${s.titulo}`);
    fila.append(txt, quitar);
    li.append(fila);
    return li;
  }));
  // Lector: para el plan propio o el de un atleta
  const destinos = [...(E.plan ? [["", "Mi plan"]] : []), ...E.equipo.map((a) => [a.id, a.perfil?.nombre || "Atleta"])];
  $("lector").hidden = !destinos.length;
  $("lector-para-label").hidden = destinos.length < 2;
  const elegido = $("lector-para").value;
  $("lector-para").replaceChildren(...destinos.map(([valor, nombre]) => { const o = el("option", "", nombre); o.value = valor; return o; }));
  if (destinos.some(([v]) => v === elegido)) $("lector-para").value = elegido;
}
function traerPlan(como) {
  irA("plan");
  const mano = como === "mano";
  $(mano ? "mi-semana" : "lector").open = true;
  $(mano ? "mi-semana" : "lector").scrollIntoView({ block: "start" });
  $(mano ? "sesion-texto" : como === "texto" ? "lector-texto" : "lector-archivo").focus({ preventScroll: true });
}
// `cambiar` recibe el plan que está en la nube, no el del teléfono: el coach pudo cargar sesiones mientras tanto
let colaPlan = Promise.resolve(); // de a uno: dos cambios a la vez leían el mismo plan y volvía la sesión recién quitada
function guardarPlan(cambiar, idError) { return colaPlan = colaPlan.catch(() => {}).then(() => guardarPlanYa(cambiar, idError)); }
async function guardarPlanYa(cambiar, idError) {
  mostrar(idError, "");
  const nube = await pedir("/plan");
  if (!nube.ok || !nube.datos) { mostrar(idError, nube.error || "No pude leer tu plan. Intenta de nuevo."); return false; }
  const r = await pedir("/plan", [...cambiar(nube.datos)].sort((a, b) => a.fecha.localeCompare(b.fecha)));
  if (!r.ok) { mostrar(idError, r.error); return false; }
  E.plan = r.datos.plan;
  escribir(GUARDADO.plan, E.plan);
  pintar();
  return true;
}
// Cambia de día todo lo que toca en una fecha. Devuelve el error, o "" si quedó
function moverSesion(de, a) {
  return colaPlan = colaPlan.catch(() => {}).then(async () => {
    const r = await pedir("/plan/mover", { de, a });
    if (!r.ok || !r.datos) return r.error || "Se cortó la respuesta. Intenta de nuevo.";
    if (r.datos.plan) { E.plan = r.datos.plan; escribir(GUARDADO.plan, E.plan); }
    else { E.movidas = r.datos.movidas; escribir(GUARDADO.movidas, E.movidas); }
    escribir(GUARDADO.guarde, Date.now());
    pintar();
    return "";
  });
}
// Los días de `desde` a `hasta` sin otra sesión ni otro entreno: hay un entreno por día, y no puede cumplir dos sesiones
function diasLibres(fecha, desde, hasta) {
  const dias = [];
  for (let f = desde; f <= hasta; f = sumarDias(f, 1)) if (f === fecha || (!D.plan.some((s) => s.fecha === f) && !E.guardados[f])) dias.push(f);
  return dias;
}
function opcionesDeDia(caja, nombre, dias, elegido) {
  caja.replaceChildren(...dias.map((f) => {
    const l = el("label"), i = el("input");
    i.type = "radio"; i.name = nombre; i.value = f; i.checked = f === elegido;
    l.append(i, el("span", "", f === D.hoy ? "Hoy" : f === sumarDias(D.hoy, -1) ? "Ayer" : f === sumarDias(D.hoy, 1) ? "Mañana" : bonita(f)));
    return l;
  }));
}
let porMover = null;
function abrirMover(s) {
  porMover = s.fecha;
  const lunes = lunesDe(s.fecha), dias = diasLibres(s.fecha, lunes > D.hoy ? lunes : D.hoy, sumarDias(lunes, 6)).filter((f) => f !== s.fecha);
  $("m-que").textContent = `${D.plan.filter((x) => x.fecha === s.fecha).map((x) => sinPrefijo(x.titulo)).join(" y ")}, ${bonita(s.fecha)}`;
  opcionesDeDia($("m-dias"), "dia", dias, dias.length === 1 ? dias[0] : null);
  $("m-cuales").hidden = $("m-ok").hidden = !dias.length;
  const ayer = dias.includes(D.hoy) && D.estados.some((x) => x.estado === "pendiente" && x.fecha < D.hoy);
  $("m-nota").textContent = ayer ? "Ojo: la sesión de ayer todavía la puedes hacer hoy. Si pones esta hoy, la de ayer se pierde." : dias.length ? "Dentro de la misma semana, tu racha sigue igual." : "No quedan días libres esa semana. Mueve otra sesión primero.";
  mostrar("m-error", "");
  abrir("mover", "Cambiar de día");
}
$("f-mover").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const a = ev.target.querySelector("[name=dia]:checked")?.value, b = $("m-ok");
  if (!a) return mostrar("m-error", "Elige un día.");
  b.disabled = true; mostrar("m-error", "");
  const error = await moverSesion(porMover, a);
  b.disabled = false;
  if (error) return mostrar("m-error", error);
  hoja.close();
});
$("sesion-form").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const fecha = $("sesion-fecha").value, titulo = $("sesion-texto").value.trim();
  if (!titulo) return;
  if (await guardarPlan((plan) => [...plan, { fecha, titulo, hora: null }], "sesion-error")) {
    $("sesion-texto").value = "";
    $("sesion-fecha").value = sumarDias(fecha, 1);
  }
});

let leidas = [];
$("lector-form").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  mostrar("lector-error", ""); mostrar("lector-ok", "");
  let archivo = $("lector-archivo").files[0]; const texto = $("lector-texto").value.trim();
  if (!archivo && !texto) return mostrar("lector-error", "Elige un archivo o pega el texto del plan.");
  const b = ev.submitter || $("lector-form").querySelector("button");
  b.textContent = "Leyendo…"; b.disabled = true;
  const nombreArchivo = archivo?.name;
  if (archivo?.type.startsWith("image/")) archivo = (await achicar(archivo, 2400)) || archivo; // una foto del iPhone pasa fácil los 5 MB
  if (archivo && archivo.size > 5_000_000) { b.textContent = "Leer plan"; b.disabled = false; return mostrar("lector-error", "El archivo pesa más de 5 MB."); }
  const parametros = new URLSearchParams({ lunes: $("lector-lunes").value, hoy: D.hoy });
  if (archivo) parametros.set("nombre", archivo.type === "image/jpeg" ? "plan.jpg" : nombreArchivo);
  const r = await pedir(`/leer-plan?${parametros}`, archivo || { texto });
  b.textContent = "Leer plan"; b.disabled = false;
  if (!r.ok) return mostrar("lector-error", r.error);
  leidas = r.datos.sesiones;
  $("lector-sesiones").replaceChildren(...leidas.map((s) => filaSesion({ ...s, estado: "futura" })));
  const planActual = E.equipo.find((a) => a.id === $("lector-para").value)?.plan || E.plan || [];
  $("lector-reemplazar-label").hidden = !planActual.some((s) => s.fecha >= D.hoy); // sin plan anterior no hay nada que cambiar
  $("lector-form").hidden = true;
  $("lector-resultado").hidden = false;
  $("lector-resultado").scrollIntoView({ block: "start" });
  $("lector-revisa").focus({ preventScroll: true });
});
function cerrarLector() { $("lector-resultado").hidden = true; $("lector-form").hidden = false; $("lector-reemplazar").checked = false; leidas = []; }
$("lector-cancelar").addEventListener("click", cerrarLector);
$("lector-guardar").addEventListener("click", async () => {
  if (!leidas.length) return; // sin nada leído, "cambia mi plan" lo dejaría vacío
  // Las sesiones leídas reemplazan las del mismo día; las demás se mantienen, salvo que pida cambiar el plan que venía
  const nuevas = leidas, reemplazar = $("lector-reemplazar").checked;
  const mezclar = (actual) => [...actual.filter((s) => !(reemplazar && s.fecha >= D.hoy) && !nuevas.some((n) => n.fecha === s.fecha)), ...nuevas];
  let atleta = E.equipo.find((a) => a.id === $("lector-para").value);
  if (atleta) {
    const equipo = await pedir("/equipo"); // su plan de ahora: pudo cambiarlo mientras esto estaba abierto
    atleta = equipo.ok && equipo.datos.find((a) => a.id === atleta.id);
    if (!atleta) return mostrar("lector-error", equipo.error || "Ese atleta ya no comparte su plan contigo.");
    const r = await pedir("/equipo/plan", { atleta: atleta.id, plan: mezclar(atleta.plan) });
    if (!r.ok) return mostrar("lector-error", r.error);
    mostrar("lector-ok", `Plan guardado para ${atleta.perfil?.nombre || "tu atleta"}.`);
    cargarEquipo();
  } else if (!(await guardarPlan(mezclar, "lector-error"))) return;
  cerrarLector();
  $("lector-form").reset();
  $("lector-lunes").value = lunesSugerido(D.hoy);
  if (!atleta) { $("lector").open = false; irA("hoy"); $("hoy-grande").focus({ preventScroll: true }); }
});

// --- PELOTÓN ---
const yLuego = (nombres) => nombres.length < 2 ? nombres.join("") : `${nombres.slice(0, -1).join(", ")} y ${nombres.at(-1)}`;
function svg(etiqueta, atributos, texto) {
  const e = document.createElementNS("http://www.w3.org/2000/svg", etiqueta);
  for (const [k, v] of Object.entries(atributos)) e.setAttribute(k, v);
  if (texto) e.textContent = texto;
  return e;
}
function pintarPistaGente(gente) {
  const linea = (d) => `M150 ${136 - d}H80A${56 - d} ${56 - d} 0 0 1 80 ${24 + d}H220A${56 - d} ${56 - d} 0 0 1 220 ${136 - d}H150`;
  const carriles = [-21, 7, -7, 21].map((d) => svg("path", { d: linea(d), fill: "none" }));
  const pista = $("pel-pista");
  pista.replaceChildren(svg("path", { class: "suelo", d: linea(0) }), ...[-14, 0, 14].map((d) => svg("path", { class: "raya", d: linea(d) })),
    svg("path", { class: "meta", d: "M150 108V164" }), ...carriles);
  // Quien va igual que otro toma otro carril; si no queda, se corre un poco (hacia atrás si va adelantado)
  const puestos = [];
  for (const m of gente) {
    const meta = m.total ? m.hechas / m.total : 0, paso = meta >= 0.5 ? -0.01 : 0.01;
    let p;
    for (let f = 0.03 + 0.94 * meta; !p && f > 0 && f < 1; f += paso) {
      p = carriles.map((c) => c.getPointAtLength(c.getTotalLength() * f)).find((a) => puestos.every((b) => Math.hypot(a.x - b.x, a.y - b.y) > 25));
    }
    if (!p) continue; // no cabe en la pista: igual está en la lista
    puestos.push({ x: p.x, y: p.y, m });
  }
  for (const { x, y, m } of puestos.sort((a, b) => a.y - b.y)) { // de atrás hacia adelante
    const g = svg("g", { transform: `translate(${x} ${y})` }), quien = svg("g", { transform: "translate(-20.6 -33) scale(.343)" });
    quien.innerHTML = dibujar(m.total && m.hechas >= m.total ? "feliz" : "listo", m.look); // quien completó celebra: en la meta y en la partida se veían igual
    g.append(quien);
    if (m.yo) g.append(svg("text", { y: -36 }, "TÚ"));
    pista.append(g);
  }
}
function pintarPeloton() {
  const p = E.peloton, f = $("sin-peloton");
  $("con-peloton").hidden = !p;
  f.hidden = p !== null;
  if (p === undefined) { $("pel-titulo").textContent = "Pelotón"; $("pel-bajada").textContent = E.pelotonError || "Buscando a tu gente…"; return; }
  if (!p) {
    const conCodigo = f.modo.value === "codigo", i = !f.codigo.value && E.invitacion; // la invitación viene con la cuenta; si escribe otro código, manda ese
    $("pel-entrar-txt").textContent = i ? `Entrar al de ${i.de}` : "Tengo un código";
    $("pel-titulo").textContent = i ? `${i.de} te invitó a su pelotón` : "Corre con tu gente";
    $("pel-bajada").textContent = `${i ? `Se llama “${i.peloton}”. ` : ""}Avanza quien cumple su propio plan, no quien corre más rápido.`;
    $("pel-nombre-label").hidden = conCodigo; f.peloton.required = !conCodigo;
    $("pel-codigo-label").hidden = !conCodigo; f.codigo.required = conCodigo && !E.invitacion;
    $("pel-codigo-txt").textContent = E.invitacion ? "¿Tienes otro código? (opcional)" : "Código";
    $("pel-ok").textContent = conCodigo ? "Entrar al pelotón" : "Armar pelotón";
    f.nombre.value ||= E.perfil?.nombre || "";
    return;
  }
  // Desde el 1: el 0 es el quiltro de Bidii, el que sale en Hoy
  const gente = p.miembros.map((m, i) => ({ ...m, look: lookDe(i + 1) })).sort((a, b) => !!b.yo - !!a.yo);
  const hechas = gente.reduce((a, m) => a + m.hechas, 0), total = gente.reduce((a, m) => a + m.total, 0), yo = gente.find((m) => m.yo);
  $("pel-titulo").textContent = p.nombre;
  $("pel-bajada").textContent = gente.length === 1 ? "Por ahora estás tú. Invita a alguien y aquí verán la semana de cada uno."
    : !total ? "Nadie tiene sesiones cargadas esta semana."
    : hechas === total ? `Pelotón completo: cumplieron las ${total} sesiones de la semana.`
    : `Entre todos llevan ${hechas} de ${total} sesiones esta semana.`;
  if (!$("v-peloton").hidden) pintarPistaGente(gente);
  $("pel-bidiis").hidden = !yo?.de?.length;
  if (yo?.de?.length) $("pel-bidiis").textContent = `${yLuego(yo.de)} te ${yo.de.length === 1 ? "dio" : "dieron"} un bidii por tu salida ${yo.ultimo.fecha === D.hoy ? "de hoy" : `del ${dia(yo.ultimo.fecha)}`}.`;
  $("gente").replaceChildren(...gente.map((m) => {
    const li = el("li"), ini = el("div", "ini"), txt = el("div"), u = m.ultimo;
    ini.innerHTML = personaje(m.mio ? "feliz" : "listo", m.look);
    const cuanto = u && (u.km != null ? ` ${coma(u.km)} km` : u.minutos != null ? ` ${Math.round(u.minutos)} min` : "");
    const salida = !u ? "Sin salidas estos días" : `Corrió${cuanto} ${u.fecha === D.hoy ? "hoy" : `el ${dia(u.fecha)}`}`;
    txt.append(el("b", "", `${m.yo ? "Tú" : m.nombre}, ${m.total ? `${m.hechas} de ${m.total}` : "sin plan esta semana"}`),
      el("span", "", (m.yo ? salida.replace("Corrió", "Corriste") : salida) + (m.racha > 1 ? `, ${m.racha} seguidas` : "")));
    li.append(ini, txt);
    if (m.yo) { if (m.bidiis) li.append(el("span", "recibidos num", m.bidiis === 1 ? "1 bidii" : `${m.bidiis} bidiis`)); }
    else if (u) li.append(botonBidii(m, ini));
    return li;
  }));
}
// Un bidii es un "bien ahí" por la última salida de alguien. Se ve al tiro y se mandan de a uno: el buzón los guarda juntos
let cola = Promise.resolve(), porMandar = 0;
function botonBidii(m, ini) {
  const original = E.peloton.miembros.find((x) => x.id === m.id);
  const b = boton("bidii num", "", () => {
    if (original.mandando) return; // el segundo toque espera a que llegue el primero
    original.mandando = true;
    const dar = !original.mio;
    const poner = (si) => { original.mio = si; original.bidiis += si ? 1 : -1; dibujar(); };
    poner(dar);
    ini.innerHTML = personaje(dar ? "feliz" : "listo", m.look);
    ini.classList.toggle("salta", dar);
    mostrar("gente-error", "");
    porMandar++;
    cola = cola.then(async () => {
      const r = await pedir("/peloton/bidii", { para: m.id, fecha: m.ultimo.fecha, dar });
      porMandar--;
      original.mandando = false;
      if (r.ok) return;
      poner(!dar);
      pintarPeloton(); // si cambió de pestaña, el botón que se ve es otro
      mostrar("gente-error", r.error);
      if (r.estado === 409) cargarPeloton(r.error);
    });
  });
  const dibujar = () => {
    b.textContent = original.bidiis ? `bidii ${original.bidiis}` : "bidii";
    b.setAttribute("aria-pressed", original.mio);
    b.setAttribute("aria-label", `Bidii para ${m.nombre}, ${original.bidiis}`);
  };
  dibujar();
  return b;
}
function recibirPeloton({ peloton, invitacion }, error = "") {
  const f = $("sin-peloton");
  if (invitacion && !E.invitacion) f.modo.value = "codigo";
  if (peloton && f.codigo.value) { f.codigo.value = ""; error = "Ya estás en este pelotón. Para entrar a otro, sal primero."; }
  if (peloton && E.invitacion) mostrar("aviso", ""); // ya entró: sobra "te invitó"
  E.peloton = peloton; E.invitacion = invitacion || null;
  mostrar("gente-error", error);
  pintarPeloton();
  // En Hoy se avisa una sola vez de cada bidii nuevo y de la invitación
  const yo = peloton?.miembros.find((m) => m.yo), visto = objeto(leer(GUARDADO.bidiis)) || {};
  const antes = yo?.ultimo && visto.fecha === yo.ultimo.fecha ? visto.de : [];
  const nuevos = (yo?.de || []).filter((n) => !antes.includes(n));
  if (nuevos.length) mostrar("aviso", `${yLuego(nuevos)} te ${nuevos.length === 1 ? "dio" : "dieron"} un bidii.`);
  else if (invitacion) { // queda hasta que entre: se perdía al primer cierre
    mostrar("aviso", `${invitacion.de} te invitó a su pelotón. `);
    $("aviso").append(boton("enlace", "Ver invitación", () => irA("peloton")));
  }
  escribir(GUARDADO.bidiis, { fecha: yo?.ultimo?.fecha, de: yo?.de || [] });
}
async function cargarPeloton(error) {
  await cola; // un bidii en camino todavía no está en la nube
  const r = await pedir("/peloton");
  if (porMandar) return; // tocó otro mientras llegaba la respuesta: esa versión ya es vieja
  if (r.ok) return recibirPeloton(r.datos, error);
  E.pelotonError = r.error;
  if (E.peloton === undefined) pintarPeloton();
}
$("sin-peloton").codigo.addEventListener("input", pintarPeloton);
$("sin-peloton").addEventListener("change", (ev) => { if (ev.target.name === "modo") { mostrar("pel-error", ""); pintarPeloton(); } });
$("sin-peloton").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const f = ev.target, conCodigo = f.modo.value === "codigo", b = $("pel-ok");
  mostrar("pel-error", "");
  b.disabled = true;
  const r = await pedir(conCodigo ? "/peloton/entrar" : "/peloton",
    { nombre: f.nombre.value, acepta: f.acepta.checked, ...(conCodigo ? { codigo: f.codigo.value } : { peloton: f.peloton.value }) });
  b.disabled = false;
  if (r.estado === 409 || !r.estado) cargarPeloton(); // si se cortó la respuesta, puede que ya haya entrado
  if (!r.ok) return mostrar("pel-error", r.error);
  f.reset();
  recibirPeloton(r.datos);
  scrollTo(0, 0);
});
$("pel-invitar").addEventListener("click", () => invitar("peloton", "pel-invitar"));
$("pel-salir").addEventListener("click", async () => {
  if (!confirm(`¿Salir de ${E.peloton.nombre}? Dejan de ver tu avance. Para volver necesitas otra invitación.`)) return;
  mostrar("gente-error", "");
  await cola; // un bidii que llega después de salir lo volvería a meter
  const r = await pedir("/peloton", undefined, "DELETE");
  if (!r.ok) return mostrar("gente-error", `No se pudo: sigues en el pelotón. ${r.error}`);
  recibirPeloton({ peloton: null });
  scrollTo(0, 0);
  $("pel-titulo").focus({ preventScroll: true });
});

// --- YO ---
function pintarYo() {
  const sinPlan = !D.estados.length && D.entrenos.length; // sin plan no hay racha: se cuentan las salidas
  $("racha").textContent = sinPlan || D.racha;
  $("yo-personaje").innerHTML = personaje(sinPlan || D.racha ? "feliz" : "listo");
  $("racha-que").textContent = sinPlan ? (sinPlan === 1 ? "salida anotada" : "salidas anotadas") : D.racha === 1 ? "sesión cumplida" : "sesiones seguidas";
  $("mejor").textContent = sinPlan ? "Con un plan, aquí crece tu racha" : D.mejor > 1 ? `Tu mejor racha: ${D.mejor}` : D.mejor ? "Tu racha ya partió" : "Parte con tu primera sesión";
  // La cadena: el plan entero, una fila cada tres semanas
  const esCarrera = (s) => s.fecha === D.carrera?.fecha;
  const entrenables = D.estados.filter((s) => !esCarrera(s));
  $("bloque-cadena").hidden = !entrenables.length;
  $("cadena-cuenta").textContent = `${entrenables.filter((s) => s.estado === "hecha").length} de ${entrenables.length}`;
  $("cadena").replaceChildren(...D.estados.map((s) => {
    const c = el("li", `celda ${esCarrera(s) ? "carrera" : s.estado}${s.fecha === D.hoy ? " hoy" : ""}`);
    c.title = `${bonita(s.fecha)}: ${esCarrera(s) ? D.carrera.nombre : sinPrefijo(s.titulo)}${ESTADO[s.estado] ? `, ${ESTADO[s.estado]}` : ""}`;
    c.setAttribute("aria-label", c.title);
    return c;
  }));

  const forma = cargaConfiable(D.entrenos, D.hoy) && formaYFatiga(D.entrenos, D.hoy);
  $("carga").hidden = !forma;
  if (forma) {
    $("forma").replaceChildren(...[["Estado físico", forma.fisico], ["Fatiga", forma.fatiga], ["Forma", forma.forma]].map(([n, v]) => { const d = el("div"); d.append(el("b", "", v), n); return d; }));
    $("forma-txt").textContent = forma.forma < -20 ? "Vienes con mucha carga: cuida el descanso y el sueño."
      : forma.forma < 0 ? "Estás entrenando fuerte: es normal sentir algo de cansancio."
      : "Buen momento para una sesión exigente o para competir.";
    const semanas = cargaSemanal(D.entrenos, D.hoy), maxima = Math.max(1, ...semanas.map((x) => x.carga));
    $("barras").replaceChildren(...semanas.map((x) => { const b = el("span"); b.style.height = `${(x.carga / maxima) * 100}%`; b.title = `${bonita(x.lunes)}: ${x.carga}`; return b; }));
    $("barras-eje").replaceChildren(...semanas.map((x) => el("span", "", x.lunes.slice(8) + "/" + x.lunes.slice(5, 7))));
  }

  const ultimo = D.entrenos.find((e) => e.feedback);
  $("feedback-ultimo").hidden = !ultimo;
  $("feedback").replaceChildren(...(ultimo ? burbuja(ultimo, true) : []));

  $("historial").replaceChildren(...(D.entrenos.length ? D.entrenos.map((e) => {
    const li = filaSesion({ fecha: e.fecha, titulo: D.sesionDe[e.fecha]?.delDia || e.sesion || (D.estados.some((x) => x.fecha <= e.fecha) ? "Salida extra" : "Salida"), estado: "hecha" }, e);
    if (e.sensacion) li.append(el("p", "cita", `“${e.sensacion}”`));
    if (e.comentarioCoach) li.append(el("p", "coach-dice", `Tu coach: ${e.comentarioCoach}`));
    if (e.fecha >= sumarDias(D.hoy, -7)) li.append(boton("enlace", "Corregir", () => corregir(e)));
    return li;
  }) : [el("li", "tenue", "Aquí quedan tus entrenos a medida que los marcas.")]));

  $("clave-valor").textContent = leerClave();
  $("buzon-estado").textContent = `${E.conexion} ${D.entrenos.length} entreno${D.entrenos.length === 1 ? "" : "s"} en este teléfono.`.trim();
}
function llenarPerfil() {
  $("p-nombre").value = E.perfil?.nombre || "";
  $("p-carrera").value = D.carrera?.nombre || "";
  $("p-fecha").value = D.carrera?.fecha || "";
  $("p-z2").value = D.z2 ?? "";
  $("p-notas").value = E.perfil?.notas || "";
}
async function guardarPerfil(perfil, idError) {
  mostrar(idError, "");
  const r = await pedir("/perfil", perfil);
  if (!r.ok) { mostrar(idError, r.error); return false; }
  E.perfil = r.datos.perfil;
  escribir(GUARDADO.perfil, E.perfil);
  pintar();
  llenarPerfil();
  return true;
}
$("perfil-form").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const fecha = $("p-fecha").value;
  if (await guardarPerfil({
    nombre: $("p-nombre").value, carrera: fecha ? { nombre: $("p-carrera").value, fecha } : null,
    z2: $("p-z2").value === "" ? null : Number($("p-z2").value), notas: $("p-notas").value,
  }, "perfil-error")) $("mi-perfil").open = false;
});
async function copiar(texto, b, nodo) {
  try { await navigator.clipboard.writeText(texto); b.textContent = "Copiada"; }
  catch { getSelection().selectAllChildren(nodo); } // sin permiso: queda seleccionada para copiarla a mano
}
$("copiar-clave").addEventListener("click", () => copiar(leerClave(), $("copiar-clave"), $("clave-valor")));

// tipo: amigo · atleta · peloton. `id` es el comienzo de los ids donde se muestra el código y el botón de mandar
async function invitar(tipo, id) {
  const txt = $(`${id}-txt`), mandar = $(`${id}-mandar`);
  mandar.hidden = true;
  txt.textContent = "Pidiendo un código…";
  const r = await pedir("/invitacion", { atleta: tipo === "atleta" });
  if (!r.ok) { txt.textContent = r.error; return; }
  const { codigo } = r.datos, link = `${location.origin}${location.pathname}?i=${codigo}`;
  txt.textContent = `Código ${codigo}. Sirve para una persona y vence en 7 días.`;
  mandar.hidden = false;
  mandar.textContent = "Mandar invitación";
  mandar.onclick = async () => {
    const texto = tipo === "atleta" ? `Quiero ver tus entrenos y cargarte el plan en Bidii: ${link}`
      : tipo === "peloton" ? `Súmate a mi pelotón en Bidii: ${link}\nSi ya tienes cuenta, pon el código ${codigo} en Pelotón.`
      : `Entrena conmigo en Bidii: ${link}`;
    if (navigator.share) { try { await navigator.share({ text: texto }); } catch {} return; }
    try { await navigator.clipboard.writeText(texto); mandar.textContent = "Copiada, pégala donde quieras"; }
    catch { txt.textContent = texto; }
  };
}
$("invitar-btn").addEventListener("click", () => invitar("amigo", "invitar"));
$("invitar-atleta").addEventListener("click", () => invitar("atleta", "invitar"));

// --- El panel de registro ---
const hoja = $("hoja");
let R = {}; // lo que se está anotando: { fecha, sesiones, km, minutos, fc_media, origen, entreno }
function abrir(panel, titulo) {
  for (const f of hoja.querySelectorAll("[data-panel]")) f.hidden = f.dataset.panel !== panel;
  $("hoja-titulo").textContent = titulo;
  if (!hoja.open) hoja.showModal();
  hoja.scrollTop = 0;
  $("hoja-titulo").focus({ preventScroll: true });
}
$("hoja-cerrar").addEventListener("click", () => hoja.close());
hoja.addEventListener("pointerdown", (ev) => { // tocar fuera del panel lo cierra
  const m = hoja.getBoundingClientRect();
  if (ev.clientY < m.top || ev.clientX < m.left || ev.clientX > m.right) hoja.close();
});

function loHice(sesiones) {
  const p = planificado(sesiones);
  const registro = { fecha: sesiones[0].fecha, sesiones, ...p };
  if (p) abrirSentir({ ...registro, origen: "plan" });
  else abrirCambie(registro, "Tu plan no dice cuánto era. ¿Cuánto hiciste?");
}
function corregir(e, nota = "Si saliste dos veces, pon el total del día.") {
  abrirCambie({ fecha: e.fecha, sesiones: [D.sesionDe[e.fecha]].filter(Boolean), km: e.km, minutos: e.minutos && Math.round(e.minutos), entreno: e }, nota);
}

// Paso 1 (solo si algo cambió): cuánto fue
function abrirCambie(registro, nota) {
  R = { ...registro, origen: "mano" };
  const f = $("f-cambie");
  f.fecha.max = D.hoy; f.fecha.value = R.fecha;
  f.km.value = R.km == null ? "" : coma(R.km);
  f.minutos.value = R.minutos ?? "";
  mostrar("c-nota", nota); mostrar("c-error", "");
  abrir("cambie", R.entreno ? "Corregir entreno" : R.sesiones.length ? "¿Qué hiciste al final?" : "¿Cuánto corriste?");
}
for (const b of document.querySelectorAll("[data-mas]")) b.addEventListener("click", () => {
  const [campo, n] = b.dataset.mas.split(","), i = $("f-cambie")[campo];
  i.value = coma(Math.max(1, Math.round(((numero(i.value) ?? 0) + Number(n)) * 100) / 100));
});
$("f-cambie").addEventListener("submit", (ev) => {
  ev.preventDefault();
  const f = ev.target, km = numero(f.km.value), minutos = minutosDe(f.minutos.value);
  if (km == null && minutos == null) return mostrar("c-error", "Pon los km o los minutos.");
  if (km != null && (km < 1 || km > 100)) return mostrar("c-error", "Los km van de 1 a 100.");
  if (minutos != null && (minutos < 1 || minutos > 600)) return mostrar("c-error", "Los minutos van de 1 a 600.");
  if (yaHabia(f.fecha.value)) return;
  abrirSentir({ ...R, fecha: f.fecha.value, km, minutos });
});
// Se guarda un entreno por día: si ya había uno, se corrige a la vista en vez de reemplazarlo callado
function yaHabia(fecha) {
  const e = E.guardados[fecha];
  if (e && R.entreno && R.entreno.fecha !== fecha) { mostrar("c-error", "Ese día ya tienes otro entreno."); return true; }
  if (!e || R.entreno) return false;
  corregir(e, `Ese día ya tenías ${cuanto({ km: e.km, minutos: e.minutos }) || "un entreno"}. Si saliste dos veces, pon el total.`);
  return true;
}

// Paso 2: cómo se sintió. Es el único paso cuando hizo lo que decía el plan
function cuanto({ km, minutos }) {
  return [km != null && `${coma(km)} km`, minutos != null && (Number.isInteger(minutos) ? `${minutos} min` : reloj(minutos))].filter(Boolean).join(" en ");
}
function abrirSentir(registro) {
  R = registro;
  const f = $("f-sentir"), previo = R.entreno || E.guardados[R.fecha];
  f.reset();
  // Una sesión que ya pasó se puede haber corrido ese día o cualquiera libre de esa semana (la del domingo, también el lunes)
  const tocaba = R.sesiones?.[0]?.fecha, ayer = sumarDias(D.hoy, -1);
  const limite = tocaba && [sumarDias(lunesDe(tocaba), 6), sumarDias(tocaba, 1)].sort().pop();
  const dias = tocaba && ["plan", "foto"].includes(R.origen) && !R.entreno && !R.diaDeFoto ? diasLibres(tocaba, tocaba, limite < D.hoy ? limite : D.hoy) : [];
  $("s-cuando").hidden = dias.length < 2;
  opcionesDeDia($("s-dias"), "cuando", dias, R.cuando || (tocaba === ayer ? ayer : null)); // más atrás no se supone: que lo diga
  $("s-resumen").textContent = [cuanto(R) + (R.origen === "plan" ? ", según el plan" : ""), dias.length < 2 && R.fecha !== D.hoy && bonita(R.fecha)].filter(Boolean).join(" · ");
  $("s-resumen").hidden = R.origen === "respuestas";
  if (previo?.esfuerzo != null) f.esfuerzo.value = previo.esfuerzo;
  R.rodilla = previo?.rodilla ?? 0; // al corregir se respeta el valor que había, aunque no sea uno de los tres
  f.rodilla.value = R.rodilla >= 5 ? "6" : R.rodilla >= 1 ? "3" : "0";
  f.sensacion.value = previo?.sensacion || "";
  if (R.respuestas) { // ya había contestado antes de ir a buscar la foto
    f.esfuerzo.value = R.respuestas.esfuerzo; f.sensacion.value = R.respuestas.sensacion;
    R.rodilla = R.respuestas.rodilla; f.rodilla.value = R.rodilla >= 5 ? "6" : R.rodilla >= 1 ? "3" : "0";
  }
  $("s-foto").hidden = R.origen !== "plan";
  mostrar("s-error", "");
  abrir("sentir", "¿Cómo te sentiste?");
}
$("f-sentir").addEventListener("change", (ev) => {
  if (ev.target.name === "rodilla") R.rodilla = Number(ev.target.value);
  if (ev.target.name === "cuando") R.fecha = R.cuando = ev.target.value;
  if (ev.target.name === "esfuerzo") mostrar("s-error", "");
});
$("f-sentir").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  const f = ev.target, b = f.querySelector("[type=submit]");
  if (!$("s-cuando").hidden && !f.querySelector("[name=cuando]:checked")) { mostrar("s-error", "Falta el día: ¿cuándo la hiciste?"); return f.querySelector("[name=cuando]").focus(); }
  if (!f.esfuerzo.value) { mostrar("s-error", "Falta el esfuerzo: elige del 1 al 10."); return f.esfuerzo[0].focus(); }
  const datos = { fecha: R.fecha, esfuerzo: Number(f.esfuerzo.value), rodilla: R.rodilla };
  const contado = f.sensacion.value.trim();
  if (contado || (R.entreno || E.guardados[R.fecha])?.sensacion) datos.sensacion = contado; // vacío = la borró
  if (R.origen !== "respuestas") {
    for (const campo of ["km", "minutos", "fc_media"]) if (R[campo] != null) datos[campo] = R[campo];
    if (R.entreno && R.origen === "mano") { datos.km ??= ""; datos.minutos ??= ""; } // vacío = lo borró al corregir
    datos[R.origen === "plan" ? "segun_plan" : "a_mano"] = true;
    if (R.entreno && R.entreno.fecha !== R.fecha) datos.era = R.entreno.fecha; // corrigió el día
    datos.sin_feedback = true; // primero se guarda; el feedback se pide después, sin hacer esperar
  }
  b.disabled = true; b.textContent = "Guardando…"; mostrar("s-error", "");
  // La hizo otro día de esa semana: la sesión se mueve a ese día, y así cuenta para la racha y el feedback la entiende
  const tocaba = R.sesiones?.[0]?.fecha;
  if (tocaba && (R.fecha > sumarDias(tocaba, 1) || ((R.entreno || R.movida) && R.fecha < tocaba)) && lunesDe(R.fecha) === lunesDe(tocaba) && !D.plan.some((s) => s.fecha === R.fecha)) {
    const error = await moverSesion(tocaba, R.fecha);
    if (error) { b.disabled = false; b.textContent = "Guardar"; return mostrar("s-error", error); }
    R.sesiones = R.sesiones.map((s) => ({ ...s, fecha: R.fecha })); R.movida = true; // si falla el guardado y elige otro día, se mueve desde aquí
  }
  const r = await pedir(R.origen === "respuestas" ? "/entreno/respuestas" : "/entreno", datos);
  b.disabled = false; b.textContent = "Guardar";
  if (!r.ok || !r.datos?.entreno) {
    const error = r.error || (r.datos?.ignorado ? "Menos de 1 km no se guarda." : "Se cortó la respuesta. Intenta de nuevo.");
    if (!hoja.open) { irA("hoy"); mostrar("aviso", `No se guardó el entreno del ${bonita(datos.fecha)}. ${error}`); } // cerró el panel antes de saberlo
    return mostrar("s-error", error);
  }
  mostrar("aviso", "");
  hoja.close();
  if (datos.era) delete E.guardados[datos.era];
  escribir(GUARDADO.guarde, Date.now());
  E.reciente = datos.fecha;
  E.intentados.delete(datos.fecha);
  recibir([r.datos.entreno]);
  irA("hoy");
  $("hoy-grande").focus({ preventScroll: true });
  pedirFeedback();
});

// Guarda en el teléfono lo que confirmó el buzón
function recibir(remotos) {
  const limpios = remotos.map(normalizar).filter(Boolean);
  const cambiados = limpios.filter((e) => JSON.stringify(E.guardados[e.fecha]) !== JSON.stringify(e));
  const nuevos = cambiados.filter((e) => !E.guardados[e.fecha]).length;
  for (const e of cambiados) E.guardados[e.fecha] = e;
  if (cambiados.length) escribir(GUARDADO.entrenos, E.guardados);
  pintar();
  return nuevos;
}
// Si el último entreno (hoy o ayer, o el recién anotado) quedó sin feedback, se pide. Sirve también si cerró la app antes de que llegara
async function pedirFeedback() {
  const e = E.guardados[E.reciente] || D.entrenos[0];
  if (!e || e.feedback || e.esfuerzo == null || E.escribiendo || E.intentados.has(e.fecha)) return;
  if (e.fecha !== E.reciente && e.fecha < sumarDias(D.hoy, -1)) return;
  E.intentados.add(e.fecha);
  E.escribiendo = e.fecha;
  pintarHoy();
  const r = await pedir("/entreno/respuestas", { fecha: e.fecha });
  E.escribiendo = null;
  if (r.ok && r.datos?.entreno) recibir([r.datos.entreno]); else pintar();
  pedirFeedback(); // si lo corrigió mientras tanto, falta el de los números nuevos
}

// --- La foto del reloj: opcional, y siempre se revisa antes de guardar ---
let volverDeFoto = {};
for (const b of document.querySelectorAll("[data-foto]")) b.addEventListener("click", () => {
  const f = $("f-cambie");
  if (!f.hidden && f.fecha.value) R.fecha = f.fecha.value;
  const s = $("f-sentir");
  if (!s.hidden) R.respuestas = { esfuerzo: s.esfuerzo.value, rodilla: R.rodilla, sensacion: s.sensacion.value };
  if (b.id !== "foto-otra") volverDeFoto = { ...R };
  $("foto-archivo").value = "";
  $("foto-archivo").click();
});
async function achicar(archivo, lado = 1600) {
  const url = URL.createObjectURL(archivo);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const k = Math.min(1, lado / Math.max(img.naturalWidth, img.naturalHeight));
    const lienzo = el("canvas");
    lienzo.width = Math.round(img.naturalWidth * k); lienzo.height = Math.round(img.naturalHeight * k);
    lienzo.getContext("2d").drawImage(img, 0, 0, lienzo.width, lienzo.height);
    return await new Promise((ok) => lienzo.toBlob(ok, "image/jpeg", 0.85));
  } catch { return null; } finally { URL.revokeObjectURL(url); }
}
function estadoFoto(texto, d) {
  $("foto-estado").textContent = texto;
  $("foto-datos").replaceChildren(...(d ? [["Distancia", d.km != null && `${coma(d.km)} km`], ["Tiempo", d.minutos != null && reloj(d.minutos)], ["Pulso medio", d.fc_media]] : [])
    .filter(([, v]) => v).flatMap(([n, v]) => [el("dt", "", n), el("dd", "", v)]));
  const otroDia = d && d.fecha && d.fecha !== R.fecha;
  $("foto-dia").hidden = !otroDia;
  if (otroDia) { // la fecha leída es solo una pista: el modelo a veces la inventa
    $("foto-dia-txt").textContent = `En la foto leí ${bonita(d.fecha)}. ¿De qué día es?`;
    $("foto-dia-a").textContent = R.fecha === D.hoy ? "Hoy" : bonita(R.fecha);
    $("foto-dia-b").textContent = bonita(d.fecha);
    $("f-foto").dia.value = "sesion";
  }
  $("foto-ok").hidden = !d;
}
$("foto-archivo").addEventListener("change", async () => {
  const archivo = $("foto-archivo").files[0];
  if (!archivo) return;
  R = { ...volverDeFoto };
  estadoFoto("Leyendo tu foto…");
  $("foto-otra").hidden = $("foto-corregir").hidden = true;
  abrir("foto", "Foto del reloj");
  const foto = await achicar(archivo);
  const r = foto ? await pedir(`/leer-foto?hoy=${D.hoy}`, foto) : { ok: false, error: "No pude abrir esa foto. Prueba con otra." };
  if (!hoja.open || $("f-foto").hidden) return; // cerró mientras se leía
  $("foto-otra").hidden = $("foto-corregir").hidden = false;
  if (!r.ok) return estadoFoto(r.error);
  R = { ...R, ...r.datos, fecha: R.fecha, fechaFoto: r.datos.fecha, origen: "foto" };
  $("hoja-titulo").textContent = "Leí esto en tu foto";
  estadoFoto("Revisa que esté bien.", r.datos);
});
$("f-foto").addEventListener("submit", (ev) => {
  ev.preventDefault();
  if (!$("foto-dia").hidden && ev.target.dia.value === "foto") { R.fecha = R.fechaFoto; R.entreno = undefined; R.diaDeFoto = true; } // ya no corrige el que abrió: es otro día
  if (!E.guardados[R.fecha]?.segunPlan && yaHabia(R.fecha)) return; // sobre un "Lo hice", la foto trae lo medido
  abrirSentir(R);
});
$("foto-corregir").addEventListener("click", () => abrirCambie(R));

// --- No pude ---
const MOTIVO = { "no-pude": "Falta de tiempo", dolor: "Dolor", enfermo: "Enfermedad", viaje: "Viaje", otro: "Otra cosa" };
// Solo se ofrece mañana si la sesión es de hoy y mañana está libre: si no, ese entreno contaría para la de mañana
const mananaSirve = () => D.situacion.tipo === "toca" && !D.estados.some((s) => s.fecha === sumarDias(D.hoy, 1));
const AL_TIRO = {
  "no-pude": () => mananaSirve() ? "Pasa. Si puedes, hazla mañana: tu racha sigue viva un día más." : "Pasa. Suelta esta y sigue con la próxima.",
  dolor: () => "Hoy descansa y suelta esta sesión. Si el dolor sigue, consúltalo antes de volver.",
  enfermo: () => "Hoy descansa y suelta esta sesión. Vuelve cuando te sientas bien.",
  viaje: () => mananaSirve() ? "Buen viaje. Si alcanzas a trotar mañana, cuenta igual." : "Buen viaje. Suelta esta y sigue con la próxima.",
};
function abrirNoPude() {
  $("f-nopude").reset();
  $("n-otro").hidden = $("n-listo").hidden = true;
  $("n-propuesta").textContent = "";
  abrir("nopude", "¿Qué pasó?");
}
async function avisar(motivo, texto) {
  const f = $("f-nopude"), p = $("n-propuesta"), al = AL_TIRO[motivo]?.() || "";
  for (const i of f.motivo) i.disabled = true;
  p.textContent = `${al}\n\nPensando cómo seguir…`.trim();
  p.style.whiteSpace = "pre-wrap";
  const r = await pedir("/imprevisto", { fecha: D.hoy, motivo, texto });
  for (const i of f.motivo) i.disabled = false;
  if (!r.ok) { p.textContent = `${al}\n\n${r.error}`.trim(); return; }
  const i = r.datos.imprevisto;
  p.textContent = [i.propuesta || al || "Quedó anotado.", r.datos.coach && `${r.datos.coach} lo verá cuando abra Bidii.`].filter(Boolean).join("\n\n");
  $("n-listo").hidden = false;
  E.imprevistos.unshift(i);
  pintarHoy();
  if (hoja.open) $("n-listo").focus({ preventScroll: true });
}
$("f-nopude").addEventListener("change", (ev) => {
  if (ev.target.name !== "motivo") return;
  $("n-otro").hidden = ev.target.value !== "otro";
  $("n-propuesta").textContent = "";
  $("n-listo").hidden = true;
  if (ev.target.value === "otro") $("f-nopude").texto.focus(); else avisar(ev.target.value, "");
});
$("f-nopude").addEventListener("submit", (ev) => { ev.preventDefault(); avisar("otro", ev.target.texto.value.trim()); $("n-otro").hidden = true; });
$("n-listo").addEventListener("click", () => hoja.close());
function imprevistoEnLista(i) {
  const li = el("li", "neutro");
  li.append(el("b", "", `${MOTIVO[i.motivo] || "Imprevisto"}, ${bonita(i.fecha)}`));
  if (i.texto) li.append(el("p", "tenue", `“${i.texto}”`));
  if (i.propuesta) li.append(el("p", "", i.propuesta));
  if (i.respuesta_coach) li.append(el("p", "coach-dice", `Tu coach: ${i.respuesta_coach}`));
  return li;
}

// --- Buzón ---
// Un solo lugar para hablar con la nube. Sin `cuerpo` lee; con `cuerpo` (objeto o archivo) manda.
async function pedir(ruta, cuerpo, metodo = cuerpo === undefined ? "GET" : "POST", clave = leerClave()) {
  const esArchivo = cuerpo instanceof Blob;
  const cabeceras = clave ? { Authorization: `Bearer ${clave}` } : {};
  if (cuerpo !== undefined) cabeceras["Content-Type"] = esArchivo ? cuerpo.type || "application/pdf" : "application/json";
  let r;
  try {
    r = await fetch(BUZON + ruta, { method: metodo, headers: cabeceras, cache: "no-store", body: cuerpo === undefined ? undefined : esArchivo ? cuerpo : JSON.stringify(cuerpo) });
  } catch { return { ok: false, estado: 0, error: "Sin conexión. Revisa tu internet e intenta de nuevo.", datos: {} }; }
  const datos = await r.json().catch(() => null);
  return { ok: r.ok, estado: r.status, datos, error: r.ok ? "" : datos?.error || "Algo falló al guardar. Intenta de nuevo." };
}
let sincronizando = false;
async function sincronizar() {
  if (sincronizando) return;
  sincronizando = true;
  const partio = Date.now(), cambio = () => (leer(GUARDADO.guarde) || 0) >= partio;
  const [entrenos, plan, perfil, imprevistos] = await Promise.all(["/entrenos", "/plan", "/perfil", "/imprevistos"].map((r) => pedir(r)));
  sincronizando = false;
  if (entrenos.estado === 401) { // la clave ya no sirve: se olvida, junto con los datos de esa cuenta
    for (const k of Object.values(GUARDADO)) escribir(k, null);
    entrar("en-clave");
    mostrar("clave-error", "Esa clave no funciona. Revisa que esté completa.");
    return;
  }
  if (cambio()) return sincronizar(); // guardó o movió algo mientras bajaba: esto ya es viejo y lo desharía en pantalla
  E.conexion = entrenos.ok ? "Todo respaldado." : "Sin conexión: ves lo último guardado.";
  const perfilAntes = JSON.stringify(E.perfil);
  if (plan.ok) { E.plan = plan.datos; escribir(GUARDADO.plan, E.plan); } // null = la cuenta de Pacho, que usa plan.js
  if (plan.ok && !plan.datos) {
    const movidas = await pedir("/plan/mover");
    if (movidas.ok && objeto(movidas.datos) && !cambio()) { E.movidas = movidas.datos; escribir(GUARDADO.movidas, E.movidas); }
  }
  if (perfil.ok) { E.perfil = perfil.datos; escribir(GUARDADO.perfil, E.perfil); }
  if (imprevistos.ok) E.imprevistos = imprevistos.datos;
  const habia = Object.keys(E.guardados).length;
  // Lo que ya no está en la nube (se corrigió el día en otro teléfono) sale de aquí. Recién guardado no: Cloudflare demora hasta un minuto en mostrarlo
  if (entrenos.ok && Date.now() - (leer(GUARDADO.guarde) || 0) > 120000) {
    const estan = new Set(entrenos.datos.map((e) => e.fecha)), sobran = Object.keys(E.guardados).filter((f) => !estan.has(f));
    for (const f of sobran) delete E.guardados[f];
    if (sobran.length) escribir(GUARDADO.entrenos, E.guardados);
  }
  const nuevos = recibir(entrenos.ok ? entrenos.datos : []);
  if (JSON.stringify(E.perfil) !== perfilAntes) llenarPerfil(); // si no cambió, no se borra lo que esté escribiendo
  if (nuevos && habia) mostrar("aviso", nuevos === 1 ? "Llegó un entreno nuevo." : `Llegaron ${nuevos} entrenos nuevos.`);
  pedirFeedback();
  cargarEquipo();
  cargarCoach();
  cargarPeloton();
}

async function cargarCoach() {
  const r = await pedir("/coach");
  const p = $("mi-coach");
  p.hidden = !(r.ok && r.datos);
  if (p.hidden) return;
  p.replaceChildren(`${r.datos.nombre} ve tu plan, entrenos, pulso, molestias e imprevistos. `, boton("enlace", "Dejar de compartir", async (ev) => {
    if (!confirm(`¿Dejar de compartir tus datos con ${r.datos.nombre}?`)) return;
    const b = ev.target;
    if ((await pedir("/coach", undefined, "DELETE")).ok) p.textContent = "Ya no compartes tus datos con un coach.";
    else b.textContent = "No se pudo: tu coach aún ve tus datos. Reintentar";
  }));
}

// --- Panel del coach: la semana, la racha y las alertas de cada atleta ---
async function cargarEquipo() {
  const r = await pedir("/equipo");
  if (!r.ok) return;
  E.equipo = r.datos;
  $("mi-equipo").hidden = !E.equipo.length;
  let alertas = 0;
  const responder = (etiqueta, ayuda, valor, texto, mandar) => {
    const form = el("form", "comentar"), campo = el("input"), b = el("button", "", texto);
    campo.maxLength = 500; campo.placeholder = ayuda; campo.defaultValue = valor || "";
    campo.setAttribute("aria-label", etiqueta);
    form.append(campo, b);
    form.addEventListener("submit", async (ev) => {
      ev.preventDefault();
      b.textContent = "…";
      const ok = (await mandar(campo.value)).ok;
      if (ok) campo.defaultValue = campo.value; // ya no está a medio escribir
      b.textContent = ok ? "Enviado" : "Reintentar";
    });
    return form;
  };
  if ([...$("atletas").querySelectorAll("input")].some((i) => i.value !== i.defaultValue)) return; // hay un comentario sin mandar
  const lunes = lunesDe(D.hoy), domingo = sumarDias(lunes, 6);
  $("atletas").replaceChildren(...E.equipo.map((a) => {
    const nombre = a.perfil?.nombre || "Atleta";
    const suyos = a.entrenos.map(normalizar).filter(Boolean).sort((x, y) => y.fecha.localeCompare(x.fecha));
    const suRacha = calcularRacha(numerarSemanas(a.plan), suyos, D.hoy);
    const fechas = Object.fromEntries(suyos.map((e) => [e.fecha, e]));
    const caja = el("article", "atleta"), h = el("h3", "", nombre), filas = el("ol", "filas");
    h.append(el("small", "num", `racha ${suRacha.racha}`));
    const semana = suRacha.estados.filter((s) => s.fecha >= lunes && s.fecha <= domingo);
    filas.append(...semana.map((s) => filaSesion(s, fechas[s.entreno])));
    caja.append(h, semana.length ? filas : el("p", "tenue", "Sin sesiones cargadas esta semana."));
    // Imprevistos de las últimas 2 semanas: el coach ve lo que propuso Bidii y decide
    for (const i of (a.imprevistos || []).filter((x) => x.fecha >= sumarDias(D.hoy, -14)).slice(0, 2)) {
      if (!i.respuesta_coach) alertas++;
      caja.append(el("p", "alerta", `Imprevisto del ${bonita(i.fecha)}: ${MOTIVO[i.motivo] || ""}${i.texto ? `, “${i.texto}”` : ""}`));
      if (i.propuesta) caja.append(el("p", "coach-dice", `Bidii le propuso: ${i.propuesta}`));
      caja.append(responder(`Respuesta al imprevisto de ${nombre}`, "Tu respuesta", i.respuesta_coach, i.respuesta_coach ? "Cambiar" : "Responder",
        (texto) => pedir("/equipo/respuesta", { atleta: a.id, id: i.id, texto })));
    }
    const u = suyos[0];
    if (!u) { caja.append(el("p", "tenue", "Aún no registra entrenos.")); return caja; }
    caja.append(el("p", "cita", `Último: ${bonita(u.fecha)}${u.sensacion ? `, “${u.sensacion}”` : ""}`), medidasDe(u, suRacha.estados.find((s) => s.entreno === u.fecha), a.perfil?.z2 ?? null));
    const motivos = [u.rodilla > 3 && `molestia ${u.rodilla}/10`, u.pctSobreZ2 > 30 && `${Math.round(u.pctSobreZ2)}% sobre Z2`].filter(Boolean);
    if (motivos.length) { alertas++; caja.append(el("p", "alerta", `Ojo: ${motivos.join(" y ")}`)); }
    caja.append(responder(`Comentario para ${nombre}`, "Comentario para tu atleta", u.comentarioCoach, "Enviar",
      (texto) => pedir("/equipo/comentario", { atleta: a.id, fecha: u.fecha, texto })));
    return caja;
  }));
  $("equipo-resumen").textContent = `${E.equipo.length} atleta${E.equipo.length === 1 ? "" : "s"}${alertas ? `, ${alertas} alerta${alertas === 1 ? "" : "s"}` : ""}`;
  pintarPlan(); // el lector ofrece cargar el plan de cada atleta
}

// --- Entrada: crear la cuenta con una invitación o entrar con la clave ---
function entrar(paso) {
  $("app").hidden = !!paso;
  $("entrada").hidden = !paso;
  if (paso) tonar();
  for (const p of document.querySelectorAll(".paso")) p.hidden = p.id !== paso;
  scrollTo(0, 0);
  if (paso) $(paso).querySelector("h1").focus({ preventScroll: true });
}
for (const b of document.querySelectorAll("[data-paso]")) b.addEventListener("click", () => entrar(b.dataset.paso));
function abrirApp() {
  entrar(null);
  calcular();
  llenarPerfil();
  $("sesion-fecha").value = D.hoy;
  $("lector-lunes").value = lunesSugerido(D.hoy);
  pintar();
  irA(E.pestana);
}
// 24 caracteres sin los que se confunden (0/o, 1/l/i): el mismo formato que revisa el buzón
function crearClave() {
  return [...crypto.getRandomValues(new Uint8Array(24))].map((b) => "abcdefghjkmnpqrstuvwxyz23456789"[b % 31]).join("");
}
$("en-codigo").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  mostrar("codigo-error", "");
  const b = ev.target.querySelector("[type=submit]");
  b.disabled = true;
  const nombre = $("r-nombre").value.trim(), invitacion = $("r-codigo").value.trim().toUpperCase();
  // La clave nace aquí y se guarda antes de mandarla: si se corta internet, reintentar llega a la misma cuenta
  let nueva = leer("bidii.clave-nueva");
  if (nueva?.invitacion !== invitacion) nueva = { invitacion, clave: crearClave() };
  escribir("bidii.clave-nueva", nueva);
  const r = await pedir("/registro", { invitacion, nombre, clave: nueva.clave, acepta: $("r-acepta").checked }, "POST", "");
  b.disabled = false;
  if (!r.ok || !r.datos?.clave) return mostrar("codigo-error", r.error || "No pude crear la cuenta. Intenta de nuevo.");
  try { localStorage.setItem(GUARDADO.clave, r.datos.clave); } catch {}
  escribir("bidii.clave-nueva", null);
  // Cuenta nueva: parte vacía, sin mostrar el plan de nadie
  Object.assign(E, { guardados: {}, plan: [], perfil: { nombre, carrera: null, z2: null, notas: "" }, peloton: undefined });
  escribir(GUARDADO.entrenos, {}); escribir(GUARDADO.plan, []); escribir(GUARDADO.perfil, E.perfil);
  history.replaceState(null, "", location.pathname);
  $("en-hola").textContent = `Hola, ${nombre}. ¿Qué carrera preparas?`;
  if (r.datos.coach) $("en-coach").textContent = `${r.datos.coach} podrá ver tu plan, entrenos, pulso, molestias e imprevistos. Puedes dejar de compartir cuando quieras, en Yo.`;
  $("en-carrera-fecha").min = hoyLocal();
  $("en-clave-valor").textContent = r.datos.clave;
  const instalada = navigator.standalone || matchMedia("(display-mode: standalone)").matches;
  const esApple = /iPhone|iPad/.test(navigator.userAgent);
  // En iPhone la app instalada puede no ver lo guardado en Safari: por eso la clave se copia antes
  $("en-instalar").textContent = instalada ? ""
    : `Deja Bidii a mano: toca ${esApple ? "Compartir y luego Agregar a inicio" : "el menú del navegador y luego Agregar a la pantalla principal"}. Si al abrirla desde ahí te pide entrar, pega esta clave.`;
  entrar("en-carrera");
});
$("en-carrera").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  calcular();
  if (await guardarPerfil({ ...E.perfil, carrera: { nombre: $("en-carrera-nombre").value, fecha: $("en-carrera-fecha").value } }, "carrera-error")) entrar("en-guardar");
});
$("en-copiar").addEventListener("click", () => copiar(leerClave(), $("en-copiar"), $("en-clave-valor")));
for (const b of document.querySelectorAll("[data-traer]")) b.addEventListener("click", () => {
  abrirApp();
  if (b.dataset.traer) traerPlan(b.dataset.traer);
  sincronizar();
});
$("en-clave").addEventListener("submit", async (ev) => {
  ev.preventDefault();
  mostrar("clave-error", "");
  const clave = $("buzon-clave").value.trim(), b = ev.target.querySelector("[type=submit]");
  b.disabled = true;
  // Se prueba antes de guardarla: así no se alcanza a mostrar el plan de otra cuenta
  const [plan, perfil] = await Promise.all([pedir("/plan", undefined, "GET", clave), pedir("/perfil", undefined, "GET", clave)]);
  b.disabled = false;
  if (!plan.ok || !perfil.ok) return mostrar("clave-error", plan.estado === 401 ? "Esa clave no funciona. Revisa que esté completa." : plan.error || perfil.error);
  try { localStorage.setItem(GUARDADO.clave, clave); } catch {}
  $("buzon-clave").value = "";
  Object.assign(E, { guardados: {}, plan: plan.datos, perfil: perfil.datos, peloton: undefined });
  mostrar("aviso", "");
  escribir(GUARDADO.entrenos, {}); escribir(GUARDADO.plan, E.plan); escribir(GUARDADO.perfil, E.perfil);
  abrirApp();
  sincronizar();
});

// --- Partir ---
const codigoDelLink = (new URLSearchParams(location.search).get("i") || "").toUpperCase().slice(0, 6);
if (leerClave()) {
  if (codigoDelLink) { // ya tiene cuenta: el link lo invita al pelotón
    E.pestana = "peloton";
    $("sin-peloton").modo.value = "codigo"; $("sin-peloton").codigo.value = codigoDelLink;
    history.replaceState(null, "", location.pathname);
  }
  abrirApp();
  sincronizar();
} else {
  $("r-codigo").value = codigoDelLink;
  entrar("en-codigo");
}
// La app instalada queda abierta por días: al volver se actualiza la fecha y lo que llegó
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState !== "visible" || !leerClave() || $("app").hidden) return;
  if (hoyLocal() !== D.hoy) { E.reciente = null; mostrar("aviso", ""); }
  pintar();
  sincronizar();
});

// Para que abra sin internet (ver sw.js). El buzón no se guarda ahí.
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
