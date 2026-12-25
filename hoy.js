// Reglas de la pantalla Hoy, sin nada de pantalla: qué se muestra y con qué se registra un entreno.
// Pruebas: node cmm/hoy.test.js

// Qué está pasando hoy. `estados` viene de calcularRacha; `entrenos`, del más nuevo al más antiguo.
// tipo: sin-plan · hecha · extra (salió sin que le tocara) · toca · ayer (quedó pendiente) · antes (el plan no parte) · descanso · terminado
function situacionDe({ estados, entrenos, hoy }) {
  const entreno = entrenos.find((e) => e.fecha === hoy) || null;
  const proxima = estados.find((s) => s.fecha > hoy) || null;
  const con = (tipo, sesiones = []) => ({ tipo, sesiones, proxima, entreno });
  const hechas = estados.filter((s) => s.entreno === hoy);
  if (hechas.length) return con("hecha", hechas);
  if (entreno) return con("extra");
  if (!estados.length) return con("sin-plan");
  const deHoy = estados.filter((s) => s.fecha === hoy);
  if (deHoy.length) return con("toca", deHoy);
  const pendientes = estados.filter((s) => s.estado === "pendiente");
  if (pendientes.length) return con("ayer", pendientes);
  if (!proxima) return con("terminado");
  return con(hoy < estados[0].fecha ? "antes" : "descanso");
}

// De qué tipo es una sesión según su título: decide el color, la cara y el consejo del día
function tipoDe(titulo) {
  let t = titulo || "";
  if (/suave|\bz2\b|rodaje/i.test(t)) t = t.replace(/\d+\s*[×x]\s*(?:[5-9]\d|1[0-5]\d)\s*m\b/gi, ""); // "8 km suave + 4x100 m": las rectas no lo hacen un día de series
  if (/tirada|larg[ao]\b|fondo/i.test(t)) return "larga";
  if (/calidad|serie|intervalo|pasada|progresiv|\d\s*[×x]\s*\d|\bRC\b|tempo|fartlek|cuesta|umbral|ritmo(?! (suave|c[oó]modo|f[aá]cil))/i.test(t)) return "cal";
  return /descanso/i.test(t) ? "desc" : "z2";
}

// Separa el título en lo que se lee de lejos y el resto:
// "Calidad: 4x1 km a 5:05" → { grande: "4×1 km", detalle: "Calidad a 5:05" }
function titular(titulo) {
  const limpio = enComun(titulo).replace(/^S\d+ · /, "").replace(/^🏃\s*/, "").trim();
  const serie = limpio.match(/(\d+)\s*[x×]\s*(\d+(?:[.,]\d+)?)\s*(km\b|min\b|m\b|'|seg\b|s\b|")?/i);
  const simple = limpio.match(/(\d+(?:[.,]\d+)?)\s*(km\b|min\b|')/i);
  const hallado = serie || simple;
  if (!hallado) return { grande: limpio, detalle: "" };
  if (!serie) { // de lejos se lee el total de la sesión, el mismo que guarda "Lo hice"
    const o = objetivoDe(limpio);
    if (!o) return limpio.length <= 24 ? { grande: limpio, detalle: "" } : { grande: "Sesión mixta", detalle: limpio };
    if ((o.km ?? o.minutos) !== Number(simple[1].replace(",", "."))) {
      return { grande: o.km ? `${String(o.km).replace(".", ",")} km` : `${o.minutos} min`, detalle: limpio };
    }
  }
  const unidad = (hallado[serie ? 3 : 2] || "").toLowerCase();
  const pegada = unidad === "'" || unidad === '"';
  // "10' + 4×3' + 5'" o "40' Z2 + 6 strides": se muestra lo principal, y el título completo debajo
  const compuesto = limpio.includes("+");
  const grande = serie ? `${serie[1]}×${serie[2]}${pegada ? unidad : unidad && ` ${unidad}`}` : `${simple[1].replace(".", ",")} ${pegada ? "min" : unidad}`;
  const detalle = compuesto ? limpio
    : limpio.replace(hallado[0], " ").replace(/\s*:\s*/g, (m, i, t) => (/\d$/.test(t.slice(0, i)) ? ":" : " ")).replace(/\s+/g, " ").replace(/^[\s·,-]+|[\s·,-]+$/g, "");
  return { grande, detalle: detalle === grande ? "" : detalle };
}

// Con cuánto se registra "Lo hice". null = el plan no lo dice (o son dos sesiones que no se pueden sumar): se pregunta
function planificado(sesiones) {
  const objetivos = sesiones.map((s) => objetivoDe(s.titulo));
  if (!objetivos.length || objetivos.some((o) => !o)) return null;
  for (const campo of ["km", "minutos"]) {
    if (objetivos.every((o) => o[campo] != null)) return { [campo]: Math.round(objetivos.reduce((a, o) => a + o[campo], 0) * 100) / 100 };
  }
  return null;
}

// Un plan sin fechas ("lunes, miércoles…"): de lunes a jueves es el de esta semana; de viernes a domingo, el de la próxima
function lunesSugerido(hoy) {
  const desdeLunes = (new Date(hoy + "T12:00:00Z").getUTCDay() + 6) % 7;
  return sumarDias(hoy, (desdeLunes < 4 ? 0 : 7) - desdeLunes);
}

// La semana como una vuelta a la pista: cada sesión cumplida pinta un tramo
function vuelta(sesionesSemana) {
  return {
    total: sesionesSemana.length,
    hechas: sesionesSemana.filter((s) => s.estado === "hecha").length,
    faltan: sesionesSemana.filter((s) => s.estado === "futura" || s.estado === "pendiente"),
  };
}

if (typeof module !== "undefined") {
  globalThis.objetivoDe ||= require("./cumplimiento.js").objetivoDe;
  globalThis.enComun ||= require("./cumplimiento.js").enComun;
  globalThis.sumarDias ||= require("./racha.js").sumarDias;
  module.exports = { situacionDe, titular, planificado, vuelta, lunesSugerido, tipoDe };
}
