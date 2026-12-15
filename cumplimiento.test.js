// Autoverificación del semáforo y la carga. Ejecutar:  node cmm/cumplimiento.test.js
const assert = require("assert");
const { objetivoDe, cumplimiento, cargaDe, formaYFatiga, cargaSemanal } = require("./cumplimiento.js");

// Lo que pide cada título
assert.deepStrictEqual(objetivoDe("S3 · 🏃 5,5 km Z2"), { km: 5.5 });
assert.deepStrictEqual(objetivoDe("25' Z2 + 4 strides"), { minutos: 25 });
assert.deepStrictEqual(objetivoDe("10' + 4×3' RC + 5'"), { minutos: 27 });
assert.deepStrictEqual(objetivoDe("15' + 3x8' + 10'"), { minutos: 49 });
assert.strictEqual(objetivoDe("Descanso activo"), null);
assert.deepStrictEqual(objetivoDe("Calidad: 4x1 km a 5:05"), { km: 4 }); // series en km: el total
assert.deepStrictEqual(objetivoDe("Recuperacion 25 min"), { minutos: 25 });
assert.deepStrictEqual(objetivoDe("Rodaje Z2 40 min + 4 strides"), { minutos: 40 });

// Semáforo
assert.deepStrictEqual(cumplimiento("5 km Z2", { km: 5.2 }), { color: "verde", pct: 104 });
assert.deepStrictEqual(cumplimiento("10 km", { km: 6 }), { color: "amarillo", pct: 60 });
assert.deepStrictEqual(cumplimiento("10 km", { km: 3 }), { color: "rojo", pct: 30 });
assert.deepStrictEqual(cumplimiento("40' Z2", { km: 7, minutos: 41 }), { color: "verde", pct: 102 });
assert.deepStrictEqual(cumplimiento("4x1 km a 5:05", { km: 7.5 }), { color: "verde", pct: 100 }); // con calentamiento
assert.deepStrictEqual(cumplimiento("4x1 km a 5:05", { km: 2 }), { color: "amarillo", pct: 50 });
assert.strictEqual(cumplimiento("40' Z2", { km: 7 }), null); // pide minutos y el entreno no los trae: sin color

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
