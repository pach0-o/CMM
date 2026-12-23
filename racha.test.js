// Autoverificación de la racha. Ejecutar:  node cmm/racha.test.js
const assert = require("assert");
const { calcularRacha } = require("./racha.js");

// Semana 1 del plan: martes 17, jueves 19, sábado 21
const plan = [{ fecha: "2026-11-17" }, { fecha: "2026-11-19" }, { fecha: "2026-11-21" }];
const corri = (...fechas) => fechas.map((fecha) => ({ fecha }));

// Corre el martes: racha 1
assert.strictEqual(calcularRacha(plan, corri("2026-11-17"), "2026-11-17").racha, 1);

// Jueves sin correr, pero el viernes sí: cuenta por la regla flexible → 2
assert.strictEqual(calcularRacha(plan, corri("2026-11-17", "2026-11-20"), "2026-11-20").racha, 2);

// Viernes sin correr todavía: el jueves sigue "pendiente", no corta
const viernes = calcularRacha(plan, corri("2026-11-17"), "2026-11-20");
assert.strictEqual(viernes.racha, 1);
assert.strictEqual(viernes.estados[1].estado, "pendiente");

// Recién el sábado: el jueves venció → se corta y el sábado suma 1; la mejor queda en 1
const sabado = calcularRacha(plan, corri("2026-11-17", "2026-11-21"), "2026-11-21");
assert.deepStrictEqual([sabado.racha, sabado.mejor, sabado.estados[1].estado], [1, 1, "perdida"]);

// Dos entrenos el mismo día no suman doble
assert.strictEqual(calcularRacha(plan, corri("2026-11-17", "2026-11-17"), "2026-11-18").racha, 1);

// Sábado + domingo de carrera: el entreno del domingo cuenta para la carrera, no se lo "roba" el sábado
const final = [{ fecha: "2027-03-06" }, { fecha: "2027-03-07" }];
const carrera = calcularRacha(final, corri("2027-03-06", "2027-03-07"), "2027-03-07");
assert.strictEqual(carrera.racha, 2);

// Sin datos: racha 0, nada perdido antes de empezar
assert.strictEqual(calcularRacha(plan, [], "2026-11-12").racha, 0);

// Pesas que se colaron (0,3 km): no cuentan para la racha; 1 km o más sí
assert.strictEqual(calcularRacha(plan, [{ fecha: "2026-11-17", km: 0.3 }], "2026-11-17").racha, 0);
assert.strictEqual(calcularRacha(plan, [{ fecha: "2026-11-17", km: 1 }], "2026-11-17").racha, 1);

// Dos sesiones el mismo día: el entreno del día cumple las dos, no corta la racha
assert.strictEqual(calcularRacha([{ fecha: "2026-11-17" }, { fecha: "2026-11-17" }], corri("2026-11-17"), "2026-11-25").racha, 2);

console.log("racha: 10 pruebas OK");

// Martes y miércoles seguidos, y se saltó el martes: al hacer el miércoles el martes ya no se salva, y la racha no promete de más
const seguidas = [{ fecha: "2026-12-20" }, { fecha: "2026-12-22" }, { fecha: "2026-12-23" }];
assert.strictEqual(calcularRacha(seguidas, corri("2026-12-20", "2026-12-23"), "2026-12-23").racha, 1);
assert.strictEqual(calcularRacha(seguidas, corri("2026-12-20"), "2026-12-23").racha, 1, "antes de salir, el martes todavía se puede anotar");
assert.strictEqual(calcularRacha(seguidas, corri("2026-12-20", "2026-12-22", "2026-12-23"), "2026-12-23").racha, 3);

// --- El formato de un entreno ---
const { numero, minutosDe, normalizar } = require("./datos.js");
const e1 = { fecha: "2026-11-17", km: "4,1 km", fc_media: "151 lpm", rodilla: "1", feedback: "Bien hecho 🔥 Z2 cumplida" };
const leido = normalizar(e1);
assert.deepStrictEqual([leido.km, leido.fcMedia, leido.rodilla], [4.1, 151, 1]);
assert.strictEqual(leido.feedback, "Bien hecho 🔥 Z2 cumplida");
assert.deepStrictEqual(["47", "47:12", "1:05:30", "1:05", "a:b", ""].map(minutosDe), [47, 47.2, 65.5, 65, null, null]);
assert.strictEqual(numero(""), null);
assert.strictEqual(normalizar({ fecha: "mañana" }), null);
console.log("datos: OK");
