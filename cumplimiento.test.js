// Autoverificación del semáforo y la carga. Ejecutar:  node cmm/cumplimiento.test.js
const assert = require("assert");
const { objetivoDe, cumplimiento, cargaDe, formaYFatiga, cargaSemanal, cargaConfiable } = require("./cumplimiento.js");

// Lo que pide cada título
assert.deepStrictEqual(objetivoDe("S3 · 🏃 5,5 km Z2"), { km: 5.5 });
assert.deepStrictEqual(objetivoDe("25' Z2 + 4 strides"), { minutos: 25 });
assert.deepStrictEqual(objetivoDe("10' + 4×3' RC + 5'"), { minutos: 27 });
assert.deepStrictEqual(objetivoDe("15' + 3x8' + 10'"), { minutos: 49 });
assert.strictEqual(objetivoDe("Descanso activo"), null);
assert.deepStrictEqual(objetivoDe("Calidad: 4x1 km a 5:05"), { km: 4 }); // series en km: el total
assert.deepStrictEqual(objetivoDe("Recuperacion 25 min"), { minutos: 25 });
assert.deepStrictEqual(objetivoDe("Rodaje Z2 40 min + 4 strides"), { minutos: 40 });

// Títulos como los escribe cualquier coach (antes guardaban 2 km, 3 km, 20 min, 70 min y 2 min)
for (const [titulo, pide] of [
  ["2 km suave + 6 km ritmo + 2 km suave", { km: 10 }],
  ["2 km + 4x1 km a 4:50 + 2 km", { km: 8 }],
  ["1h 20 min suave", { minutos: 80 }], ["1h20", { minutos: 80 }], ["Fondo 1 hora", { minutos: 60 }], ["1,5 h suave", { minutos: 90 }],
  ["40 min a 5:30 min/km", { minutos: 40 }], ["8 km a 5'30\"/km", { km: 8 }], ["8 km a 5 min/km", { km: 8 }],
  ["12 km con 3 km a ritmo", { km: 12 }], ["8 km (2 suaves + 4 ritmo + 2)", { km: 8 }],
  ["4x3' con 2' rec", { minutos: 12 }], ["30' + 4x20\"", { minutos: 30 }],
  ["15 min + 3 km tempo + 10 min", null], ["6x800 m rec 2'", null], ["2 km + 6x400 + 2 km", null], ["12 km, últimos 3 km fuerte", null],
]) assert.deepStrictEqual(objetivoDe(titulo), pide, titulo);

// Semáforo
assert.deepStrictEqual(cumplimiento("5 km Z2", { km: 5.2 }), { color: "verde", pct: 104 });
assert.deepStrictEqual(cumplimiento("10 km", { km: 6 }), { color: "amarillo", pct: 60 });
assert.deepStrictEqual(cumplimiento("10 km", { km: 3 }), { color: "rojo", pct: 30 });
assert.deepStrictEqual(cumplimiento("40' Z2", { km: 7, minutos: 41 }), { color: "verde", pct: 102 });
assert.deepStrictEqual(cumplimiento("4x1 km a 5:05", { km: 7.5 }), { color: "verde", pct: 100 }); // con calentamiento
assert.deepStrictEqual(cumplimiento("4x1 km a 5:05", { km: 2 }), { color: "amarillo", pct: 50 });
assert.strictEqual(cumplimiento("40' Z2", { km: 7 }), null); // pide minutos y el entreno no los trae: sin color

// Como lo escribe la gente (y la comilla que pone el iPhone)
for (const [titulo, pide] of [["40’ Z2 + 6 strides", { minutos: 40 }], ["45 minutos suave", { minutos: 45 }], ["30 mins", { minutos: 30 }], ["trotar 5k", { km: 5 }], ["10K", { km: 10 }],
  ["8 kms", { km: 8 }], ["8 kilómetros", { km: 8 }], ["3 series de 10 min", { minutos: 30 }], ["40 min a ritmo 10K", { minutos: 40 }], ["6 km a ritmo + 2 km", { km: 8 }], ["6x400", null]]) assert.deepStrictEqual(objetivoDe(titulo), pide, titulo);
assert.deepStrictEqual(cumplimiento("10' + 4×3' RC + 5'", { minutos: 33 }), { color: "verde", pct: 100 }); // con las pausas
assert.strictEqual(cumplimiento("20' + 4x20'' + 10'", { minutos: 60 }).color, "rojo"); // rectas cortas: no es una sesión de series

// La carga solo se muestra con 12 semanas y todos los datos
const parejo = Array.from({ length: 13 }, (_, i) => ({ fecha: new Date(Date.UTC(2026, 8, 1 + i * 7)).toISOString().slice(0, 10), minutos: 40, esfuerzo: 4 }));
assert.strictEqual(cargaConfiable(parejo, "2026-11-25"), true);
assert.strictEqual(cargaConfiable(parejo.slice(4), "2026-11-25"), false, "muy pocas semanas");
assert.strictEqual(cargaConfiable([...parejo, { fecha: "2026-11-20", km: 12, esfuerzo: 6 }], "2026-11-25"), false, "falta la duración de una reciente");

// Carga sRPE
assert.strictEqual(cargaDe({ minutos: 40, esfuerzo: 5 }), 200);
assert.strictEqual(cargaDe({ minutos: 40 }), null);

// Forma y fatiga: tras una semana fuerte la fatiga supera al estado físico (forma negativa)
const semanaFuerte = ["2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04"].map((fecha) => ({ fecha, minutos: 60, esfuerzo: 7 }));
const f = formaYFatiga(semanaFuerte, "2026-12-05");
assert.ok(f.fatiga > f.fisico && f.forma < 0);
assert.strictEqual(formaYFatiga([{ fecha: "2026-12-01", km: 5 }], "2026-12-05"), null);

// Carga por semana: el sábado 5-dic cae en la semana que parte el lunes 30-nov
const semanas = cargaSemanal([{ fecha: "2026-12-05", minutos: 30, esfuerzo: 4 }, { fecha: "2026-11-24", minutos: 10, esfuerzo: 2 }], "2026-12-06", 2);
assert.deepStrictEqual(semanas, [{ lunes: "2026-11-23", carga: 20 }, { lunes: "2026-11-30", carga: 120 }]);

console.log("Cumplimiento OK: semáforo, carga y forma");
