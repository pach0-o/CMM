// El quiltro de Bidii, el perro que se te suma al trote: cómo se ve y qué dice según el día. Aquí no se toca la página.
// Pruebas: node cmm/personaje.test.js

const FRASES = {
  z2: ["¿Salimos? Voy a tu paso.", "Sin apuro. Hoy vamos conversando.", "Suave. Yo paro a oler cada poste."],
  cal: ["Hoy cuesta un poco. De a una.", "Calienta bien y te sigo.", "Hoy no me distraigo con nadie."],
  larga: ["Es larga. Parte más lento de lo que quieres.", "Lleva agua. Yo busco la sombra.", "Yo te sigo hasta donde llegues."],
  descanso: ["Hoy no se corre. Yo tampoco.", "Descansar también es entrenar.", "Cinco minutos más…"],
  hecha: ["Así se hace.", "Una más al bolsillo.", "Me gané el agua."],
};
const TONO = { z2: "suave", cal: "series", larga: "larga", desc: "descanso" };
const CARA = { z2: "listo", cal: "serio", larga: "gorro", desc: "duerme" };

// Qué color, qué cara y qué frase tocan. `tipo` viene de situacionDe y `sesion` de tipoDe.
// avisado: ya dijo que hoy no podía · cuidar: ayer avisó dolor o enfermedad · anotada: acaba de anotar una sesión de otro día · molestia: 0 a 10
function escenaDe({ tipo, sesion, fecha, racha = 0, completa, molestia = 0, salidas = 0, sinPlan, avisado, cuidar, anotada, esCarrera }) {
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
    : tipo === "antes" ? { tono: "suave", cara: "listo", voz: "Ese día te espero en la puerta." }
    : tipo === "sin-plan" ? { tono: "suave", cara: "listo", voz: "Yo pongo las ganas. Tú, el plan." }
    : { tono: TONO[sesion], cara: CARA[sesion], voz: tipo === "ayer" ? "Quedó de ayer. Hoy todavía cuenta." : frase(sesion === "desc" ? "descanso" : sesion) };
  if (anotada) return molestia >= 3 ? { ...base, cara: "tranqui", voz: "Anotada. Ahora cuida esa molestia." } : { ...base, voz: `Anotada.${van || " Bien ahí."}` };
  if (avisado) return { ...base, cara: "tranqui", voz: "Pasa. Tu plan sigue aquí." };
  if (cuidar && tipo === "toca") return { ...base, cara: "tranqui", voz: "Si sigues mal, hoy descansa." };
  return base;
}

// En el pelotón cada quien tiene su quiltro: 5 pelajes × 4 accesorios alcanzan justo para los 20
const NOCHE = "#0F2038", CREMA = "#FFF5E8", ARCILLA = "#B4432A";
const PELAJES = [
  { pelo: "#E9A25B", oreja: "#B8682F", mancha: CREMA },
  { pelo: "#5E6A82", oreja: "#414C63", mancha: "#E9A25B" },
  { pelo: "#F6E7D0", oreja: "#B8682F", mancha: "#D9A066" },
  { pelo: "#A9B0BA", oreja: "#6C7685", mancha: CREMA },
  { pelo: "#9A5B38", oreja: "#6B3A22", mancha: "#D9A066" },
];
const ACCESORIOS = ["", "cintillo", "gachas", "gorro"], PANUELOS = [ARCILLA, "#7DBE9A", "#F6D264", "#8FB6E3"];
const lookDe = (i) => ({ ...PELAJES[i % 5], accesorio: ACCESORIOS[i % 4], panuelo: PANUELOS[i % 4] });

// El dibujo, en una caja de 120 × 140 con los pies en y = 132. Solo usa textos de este archivo, nunca lo que alguien escribió.
const forma = (d, color) => `<path d="${d}" fill="${color}" stroke="${NOCHE}" stroke-width="5"/>`;
const mancha = (d, color) => `<path d="${d}" fill="${color}"/>`;
const linea = (d, ancho = 5, color = NOCHE) => `<path d="${d}" fill="none" stroke="${color}" stroke-width="${ancho}"/>`;
const tubo = (d, color) => linea(d, 17) + linea(d, 8, color); // brazos, patas y cola, con su contorno
const pata = (lado, x, pelo) => `<g class="${lado}">${tubo(`M${x} 106V122`, pelo)}${forma(`M${x - 8} 132v-7q0-6 7-6h3q12 2 13 13z`, ARCILLA)}${linea(`M${x - 6} 132h19`, 4, CREMA)}</g>`;

function cabeza(cara, look, accesorio) {
  const feliz = cara === "feliz", duerme = cara === "duerme", gachas = duerme || cara === "tranqui" || accesorio === "gachas";
  const ojo = (x) => `<ellipse cx="${x}" cy="45" rx="5" ry="7.2" fill="${NOCHE}"/><circle cx="${x + 1.5}" cy="42" r="1.8" fill="#fff"/>`;
  const ojos = feliz ? linea("M37 48q7-11 14 0M70 48q7-11 14 0") : duerme ? linea("M37 45q7 7 14 0M70 45q7 7 14 0")
    : `<g class="ojos">${ojo(44)}${ojo(77)}</g>${cara === "serio" ? linea("M37 32l12 4M84 32l-12 4") : ""}`;
  const boca = feliz ? mancha("M49 64h22q-1 16-11 16T49 64z", NOCHE) + mancha("M54 75q6-7 12 0-2 4-6 4t-6-4z", "#F08A7A")
    : duerme ? `<ellipse cx="60" cy="68" rx="3.5" ry="4" fill="${NOCHE}"/>`
    : linea(cara === "serio" ? "M53 68h14" : cara === "tranqui" ? "M53 69q7 2 13-1" : "M52 65q8 9 16 0", 4.5);
  return forma("M60 15c25 0 38 14 38 33 0 20-16 31-38 31S22 68 22 48c0-19 13-33 38-33z", look.pelo)
    + mancha("M77 25c11 0 17 9 17 21s-7 18-16 18-15-8-15-19 5-20 14-20z", look.mancha)
    + `<ellipse cx="60" cy="63" rx="19" ry="13.5" fill="${CREMA}"/>`
    + forma("M35 20C20 9 5 21 7 44c1 11 12 13 17 4 3-8 7-14 15-19z", look.oreja)
    + forma(gachas ? "M85 20c15-11 30 1 28 24-1 11-12 13-17 4-3-8-7-14-15-19z" : "M78 18C82 3 92-6 101-3c9 4 12 20 7 34-3 6-9 5-12-1-4-7-10-10-18-12z", look.oreja)
    + ojos + mancha("M52 52h16q0 9-8 9t-8-9z", NOCHE) + boca
    + (accesorio === "cintillo" ? forma("M29 23q31-15 62 0l4 9q-35-15-70 0z", CREMA)
      : accesorio === "gorro" ? forma("M31 23Q36 0 60 0t29 23z", CREMA) + forma("M58 22q32-10 50 2-17 8-50 4z", ARCILLA) : "");
}
function dibujar(cara, look = lookDe(0)) {
  const { pelo } = look, accesorio = { serio: "cintillo", gorro: "gorro" }[cara] || look.accesorio;
  if (cara === "duerme") { // enrollado, con la cola encima
    return `<g class="bidi"><g class="todo">${forma("M12 126C4 98 26 78 62 78s56 24 48 48q-3 7-12 7H24q-9 0-12-7z", pelo)}<g transform="translate(-4 60) scale(.88)">${cabeza(cara, look, "")}</g>${tubo("M106 116q-8 15-30 11", pelo)}</g><text class="zz" x="102" y="52">z</text><text class="zz" x="92" y="34">z</text></g>`;
  }
  const brazos = cara === "feliz" ? tubo("M42 88L23 68", pelo) + tubo("M78 88l19-20", pelo) : tubo("M42 88l-12 15", pelo) + tubo("M78 88l12 15", pelo);
  return `<g class="bidi"><g class="todo"><g class="cola">${tubo("M80 106q22 0 23-22", pelo)}</g>${pata("izq", 48, pelo)}${pata("der", 71, pelo)}${brazos}`
    + forma("M42 72h36q9 22 4 37-4 6-22 6t-22-6q-5-15 4-37z", pelo) + `<ellipse cx="60" cy="102" rx="11" ry="10" fill="${CREMA}"/>`
    + forma("M39 76q21 8 42 0l-4 9-17 14-17-14z", look.panuelo) + cabeza(cara, look, accesorio) + "</g></g>";
}
// Suelto, como ícono
const personaje = (cara, look) => `<svg class="solo" viewBox="-4 -10 128 150" aria-hidden="true">${dibujar(cara, look)}</svg>`;

if (typeof module !== "undefined") module.exports = { escenaDe, lookDe, dibujar, personaje, FRASES };
