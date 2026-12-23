// Ejecutar:  node cmm/personaje.test.js
const assert = require("assert");
const { escenaDe, lookDe, dibujar, FRASES } = require("./personaje.js");
const en = (datos) => escenaDe({ fecha: "2026-12-22", ...datos });

// Cada situación de situacionDe tiene color, cara y frase
for (const tipo of ["sin-plan", "hecha", "extra", "toca", "ayer", "antes", "descanso", "terminado"]) {
  for (const sesion of ["z2", "cal", "larga", "desc"]) {
    const e = en({ tipo, sesion });
    assert.ok(["suave", "series", "larga", "descanso", "hecho"].includes(e.tono) && e.cara && e.voz, `${tipo} ${sesion}`);
    assert.ok(e.voz.length <= 48, `no cabe en el globo: ${e.voz}`);
  }
}
assert.deepEqual([en({ tipo: "toca", sesion: "cal" }).tono, en({ tipo: "toca", sesion: "cal" }).cara], ["series", "serio"]);
assert.equal(en({ tipo: "descanso" }).cara, "duerme");
// Celebra, pero no cuando duele; y a quien avisó que no podía no lo reta
assert.equal(en({ tipo: "hecha", racha: 7 }).cara, "feliz");
assert.match(en({ tipo: "hecha", racha: 7 }).voz, /Ya van 7\.$/);
assert.equal(en({ tipo: "hecha", racha: 7, molestia: 3 }).cara, "tranqui");
assert.equal(en({ tipo: "hecha", completa: true, molestia: 6 }).cara, "tranqui");
assert.equal(en({ tipo: "toca", sesion: "larga", avisado: true }).cara, "tranqui");
// Ayer avisó dolor o enfermedad: hoy no lo invita a correr, salvo que ya haya corrido
assert.deepEqual([en({ tipo: "toca", sesion: "z2", cuidar: true }).cara, en({ tipo: "toca", sesion: "z2", cuidar: true }).voz], ["tranqui", "Si sigues mal, hoy descansa."]);
assert.equal(en({ tipo: "hecha", cuidar: true }).cara, "feliz");
assert.equal(en({ tipo: "toca", sesion: "z2", esCarrera: true }).tono, "larga");
assert.match(en({ tipo: "toca", sesion: "z2", anotada: true, racha: 3 }).voz, /^Anotada\. Ya van 3/);
// Sin plan no hay nada que "le tocara"; el fin del plan no tapa la carrera ni una molestia
assert.equal(en({ tipo: "extra", sinPlan: true, salidas: 1 }).voz, "Primera anotada. Bien ahí.");
assert.doesNotMatch(en({ tipo: "extra", sinPlan: true, salidas: 5 }).voz, /tocaba/);
assert.equal(en({ tipo: "hecha", esCarrera: true }).voz, "¡La corriste! Qué orgullo.");
assert.equal(en({ tipo: "terminado", esCarrera: true }).voz, "Hoy es el día. Disfrútala.");
assert.deepEqual([en({ tipo: "terminado", anotada: true, molestia: 7 }).cara, en({ tipo: "terminado", anotada: true, molestia: 7 }).voz], ["tranqui", "Anotada. Ahora cuida esa molestia."]);
// La frase es la misma todo el día y cambia al siguiente
const voz = (fecha) => escenaDe({ tipo: "toca", sesion: "z2", fecha }).voz;
assert.equal(voz("2026-12-22"), voz("2026-12-22"));
assert.equal(new Set(["2026-12-22", "2026-12-23", "2026-12-24"].map(voz)).size, FRASES.z2.length);
// 20 personas, 20 personajes distintos
assert.equal(new Set(Array.from({ length: 20 }, (_, i) => dibujar("listo", lookDe(i + 1)))).size, 20);
console.log("Personaje OK: situaciones, frases y looks");
