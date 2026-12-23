// El sol de Bidii: cómo se ve y qué dice según el día. Aquí no se toca la página.
// Pruebas: node cmm/personaje.test.js

const FRASES = {
  z2: ["Suave. Si puedes conversar, vas bien.", "Sin apuro. Hoy se junta base.", "Más lento de lo que crees. En serio."],
  cal: ["Hoy cuesta un poco. De a una.", "Calienta bien y vamos.", "No las ganes todas en la primera."],
  larga: ["Es larga. Parte más lento de lo que quieres.", "Lleva agua y paciencia.", "La larga se corre con calma."],
  descanso: ["Hoy no se corre. Yo tampoco.", "Descansar también es entrenar.", "Cinco minutos más…"],
  hecha: ["Así se hace.", "Una más al bolsillo.", "Bien ahí."],
};
const TONO = { z2: "suave", cal: "series", larga: "larga", desc: "descanso" };
const CARA = { z2: "listo", cal: "serio", larga: "gorro", desc: "duerme" };

// Qué color, qué cara y qué frase tocan. `tipo` viene de situacionDe y `sesion` de tipoDe.
// avisado: ya dijo que hoy no podía · anotada: acaba de anotar una sesión de otro día · molestia: 0 a 10
function escenaDe({ tipo, sesion, fecha, racha = 0, completa, molestia = 0, salidas = 0, sinPlan, avisado, anotada, esCarrera }) {
  const dia = Math.round(Date.parse(fecha + "T12:00:00Z") / 86400000);
  const frase = (cual) => FRASES[cual][dia % FRASES[cual].length]; // cambia cada día, no cada vez que se dibuja
  const van = racha > 1 ? ` Ya van ${racha}.` : "";
  if (tipo === "hecha" || tipo === "extra") {
    if (molestia >= 3) return { tono: "hecho", cara: "tranqui", voz: "Hecho. Ahora cuida esa molestia." }; // con dolor no se celebra
    if (esCarrera) return { tono: "hecho", cara: "feliz", voz: "¡La corriste! Qué orgullo." };
    if (sinPlan) return { tono: "hecho", cara: "feliz", voz: salidas === 1 ? "Primera anotada. Bien ahí." : frase("hecha") };
    if (tipo === "extra") return { tono: "hecho", cara: "feliz", voz: "No te tocaba y saliste igual. Bien ahí." };
    return { tono: "hecho", cara: "feliz", voz: completa ? "Semana completa. Qué gusto." : frase("hecha") + van };
  }
  const base = esCarrera ? { tono: "larga", cara: "gorro", voz: "Hoy es el día. Disfrútala." }
    : tipo === "terminado" ? { tono: "hecho", cara: "feliz", voz: "Se acabó este plan. ¿Vamos por otro?" }
    : tipo === "descanso" ? { tono: "descanso", cara: "duerme", voz: frase("descanso") }
    : tipo === "antes" ? { tono: "suave", cara: "listo", voz: "Yo ya estoy listo. ¿Y tú?" }
    : tipo === "sin-plan" ? { tono: "suave", cara: "listo", voz: "Yo pongo las ganas. Tú, el plan." }
    : { tono: TONO[sesion], cara: CARA[sesion], voz: tipo === "ayer" ? "Quedó de ayer. Hoy todavía cuenta." : frase(sesion === "desc" ? "descanso" : sesion) };
  if (anotada) return molestia >= 3 ? { ...base, cara: "tranqui", voz: "Anotada. Ahora cuida esa molestia." } : { ...base, voz: `Anotada.${van || " Bien ahí."}` };
  if (avisado) return { ...base, cara: "tranqui", voz: "Pasa. Tu plan sigue aquí." };
  return base;
}

// En el pelotón cada uno es un personaje distinto: 5 colores × 4 accesorios alcanzan justo para los 20
const COLORES = ["#FF8A3D", "#7DBE9A", "#8FB6E3", "#F4A6A0", "#F6D264"], ACCESORIOS = ["", "mono", "cintillo", "gorro"];
const lookDe = (i) => ({ color: COLORES[i % COLORES.length], accesorio: ACCESORIOS[i % ACCESORIOS.length] });

// El dibujo, en una caja de 120 × 140 con los pies en y = 132. Solo usa textos de este archivo, nunca lo que alguien escribió.
const DIBUJO_ACCESORIO = {
  cintillo: '<path class="tela" d="M20 38q40-15 80 0l3 11q-43-14-86 0z"/><path class="cara" d="M19 42L3 34M19 45L5 52"/>',
  gorro: '<path class="tela" d="M21 38Q28 11 60 11t39 27z"/><path class="tela roja" d="M62 38q36-9 55 3-18 7-55 3z"/>',
  mono: '<circle class="tela azul" cx="60" cy="9" r="11"/>',
};
function dibujar(cara, { color = COLORES[0], accesorio = "" } = {}) {
  const feliz = cara === "feliz", duerme = cara === "duerme";
  accesorio = { serio: "cintillo", gorro: "gorro" }[cara] || accesorio;
  const ojos = feliz ? '<path class="cara" d="M36 54q8-12 16 0M68 54q8-12 16 0"/>'
    : duerme ? '<path class="cara" d="M36 52q8 8 16 0M68 52q8 8 16 0"/>'
    : '<g class="ojos"><ellipse cx="46" cy="54" rx="5.5" ry="8.5"/><ellipse cx="76" cy="54" rx="5.5" ry="8.5"/></g>';
  const boca = feliz ? '<path class="boca" d="M44 67h32q-2 19-16 19T44 67z"/><path class="lengua" d="M52 81q8-8 17 0-4 5-9 5t-8-5z"/>'
    : duerme ? '<ellipse class="boca" cx="60" cy="68" rx="4.5" ry="5.5"/>'
    : `<path class="cara" d="${{ serio: "M51 74h20M37 42l14 5M85 42l-14 5", tranqui: "M53 74q8 3 15-1" }[cara] || "M49 70q12 11 24 0"}"/>`;
  const cuerpo = duerme ? "" : `<path class="pata" d="${feliz ? "M20 48L4 26M100 48l16-22" : "M18 68L5 82M102 68l13 14"}"/><path class="pata izq" d="M46 98v30h10"/><path class="pata der" d="M74 98v30h10"/>`;
  const manta = duerme ? '<path class="tela roja" d="M8 74q52-16 104 0l5 52q-57 12-114 0z"/><path class="franja" d="M7 88q53-14 106 0"/>' : "";
  const zetas = duerme ? '<text class="zz" x="104" y="26">z</text><text class="zz" x="92" y="10">z</text>' : "";
  return `<g class="bidi"><g class="todo">${cuerpo}<circle class="cuerpo" cx="60" cy="58" r="44" fill="${color}"/>${ojos}${boca}${DIBUJO_ACCESORIO[accesorio] || ""}${manta}</g>${zetas}</g>`;
}
// Suelto, como ícono
const personaje = (cara, look) => `<svg class="solo" viewBox="-4 -10 128 150" aria-hidden="true">${dibujar(cara, look)}</svg>`;

if (typeof module !== "undefined") module.exports = { escenaDe, lookDe, dibujar, personaje, FRASES };
