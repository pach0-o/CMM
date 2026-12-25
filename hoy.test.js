// Ejecutar:  node cmm/hoy.test.js
const assert = require("assert");
const fs = require("fs");
const { situacionDe, titular, planificado, vuelta, lunesSugerido, tipoDe } = require("./hoy.js");
const { calcularRacha } = require("./racha.js");

const PLAN = [
  { fecha: "2026-12-15", titulo: "Series 4x1 km" }, { fecha: "2026-12-16", titulo: "30' Z2" },
  { fecha: "2026-12-18", titulo: "8 km suaves" }, { fecha: "2026-12-20", titulo: "Tirada larga 13 km" },
];
const en = (hoy, corridos = [], plan = PLAN) => {
  const entrenos = corridos.map((f) => ({ fecha: f, km: 5 })).reverse();
  return situacionDe({ estados: calcularRacha(plan, entrenos, hoy).estados, entrenos, hoy });
};

// Una por fila de la tabla "Hoy" del diseño
assert.equal(en("2026-12-18").tipo, "toca");
assert.equal(en("2026-12-18", ["2026-12-18"]).tipo, "hecha");
assert.equal(en("2026-12-17").tipo, "ayer");
assert.equal(en("2026-12-17").sesiones[0].titulo, "30' Z2");
assert.equal(en("2026-12-19", ["2026-12-18"]).tipo, "descanso");
assert.equal(en("2026-12-19", ["2026-12-18"]).proxima.fecha, "2026-12-20");
assert.equal(en("2026-12-18", [], []).tipo, "sin-plan");
assert.equal(en("2026-12-18", ["2026-12-18"], []).tipo, "extra");
assert.equal(en("2026-12-10").tipo, "antes");
assert.equal(en("2026-12-25").tipo, "terminado");
// Hacer hoy la de ayer la cumple; salir en un día libre no
assert.equal(en("2026-12-17", ["2026-12-17"]).tipo, "hecha");
assert.equal(en("2026-12-17", ["2026-12-16", "2026-12-17"]).tipo, "extra");
// Dos sesiones el mismo día van juntas y un entreno cumple las dos
const doble = [{ fecha: "2026-12-18", titulo: "5 km suaves" }, { fecha: "2026-12-18", titulo: "3 km de regreso" }];
assert.equal(en("2026-12-18", [], doble).sesiones.length, 2);
assert.equal(en("2026-12-18", ["2026-12-18"], doble).sesiones.length, 2);

const casos = {
  "S5 · 🏃 Calidad: 4x1 km a 5:05": ["4×1 km", "Calidad a 5:05"],
  "S2 · 🏃 Calidad: 6x800 m a 5:05": ["6×800 m", "Calidad a 5:05"],
  "S1 · 🏃 Rodaje Z2 35 min": ["35 min", "Rodaje Z2"],
  "S1 · 🏃 Tirada larga 10 km": ["10 km", "Tirada larga"],
  "8 km suaves": ["8 km", "suaves"],
  "12.5 km": ["12,5 km", ""],
  "40' Z2 + 6 strides": ["40 min", "40' Z2 + 6 strides"],
  "10' + 4×3' RC + 5'": ["4×3'", "10' + 4×3' RC + 5'"],
  "Series 6x400": ["6×400", "Series"],
  "Fartlek libre": ["Fartlek libre", ""],
  "2 km suave + 6 km ritmo + 2 km suave": ["10 km", "2 km suave + 6 km ritmo + 2 km suave"],
  "15 min + 3 km tempo + 10 min": ["Sesión mixta", "15 min + 3 km tempo + 10 min"],
  "1h 20 min suave": ["80 min", "1h 20 min suave"],
};
for (const [t, [grande, detalle]] of Object.entries(casos)) assert.deepEqual(titular(t), { grande, detalle }, t);

for (const [tipo, titulos] of Object.entries({
  larga: ["S5 · 🏃 Tirada larga 13 km", "Trote largo 16 km", "Fondo 18 km"],
  cal: ["Calidad: Umbral 3x2 km a 5:30", "Intervalos 5 de 1 km", "Pasadas de 400 m", "Progresivo 8 km con cuestas largas", "6 km a ritmo de carrera"],
  z2: ["Rodaje Z2 45 min", "Recuperacion 30 min", "5 km ritmo suave", "30 min a ritmo cómodo"],
  desc: ["Descanso"],
})) for (const t of titulos) assert.equal(tipoDe(t), tipo, t);
assert.equal(tipoDe("8 km suave + 4x100 m"), "z2", "las rectas al final no lo hacen un día de series");
assert.equal(tipoDe("Calidad: 6x800 m, trote suave entre medio"), "cal");
assert.equal(tipoDe("2 km suave + 5x1000 m"), "cal");

const p = (...titulos) => planificado(titulos.map((titulo) => ({ titulo })));
assert.deepEqual(p("Calidad: 4x1 km a 5:05"), { km: 4 });
assert.deepEqual(p("Rodaje Z2 35 min"), { minutos: 35 });
assert.deepEqual(p("5 km suaves", "3,1 km de regreso"), { km: 8.1 });
assert.equal(p("5 km suaves", "30' Z2"), null, "km y minutos no se suman");
assert.equal(p("Fartlek libre"), null, "si el plan no trae número, se pregunta");
assert.equal(p(), null);

assert.deepEqual(["2026-12-21", "2026-12-24", "2026-12-25", "2026-12-27"].map(lunesSugerido), ["2026-12-21", "2026-12-21", "2026-12-28", "2026-12-28"]);

// Dos sesiones el mismo día: el entreno se compara con las dos juntas (antes salían 167 % y 250 %)
const juntas = calcularRacha([{ fecha: "2026-12-18", titulo: "S1 · 6 km suave" }, { fecha: "2026-12-18", titulo: "S1 · 4 km regreso" }], [{ fecha: "2026-12-18", km: 10 }], "2026-12-18").estados;
assert.deepEqual(juntas.map((s) => s.delDia), Array(2).fill("S1 · 6 km suave + 4 km regreso"));

const v = vuelta(calcularRacha(PLAN, [{ fecha: "2026-12-16", km: 5 }], "2026-12-18").estados);
assert.deepEqual([v.hechas, v.total, v.faltan.length], [1, 4, 2]);

// Todo el plan real: ningún título queda vacío ni gigante
const window = {}; eval(fs.readFileSync(__dirname + "/plan.js", "utf8"));
for (const s of window.PLAN) {
  const { grande } = titular(s.titulo);
  assert.ok(grande && grande.length <= 24, s.titulo);
}
if (process.argv.includes("-v")) for (const s of window.PLAN) console.log(s.titulo, "→", titular(s.titulo), p(s.titulo));
console.log("Hoy OK: situaciones, titulares, lo planificado y la vuelta de la semana");
