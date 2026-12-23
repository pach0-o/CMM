// Ejecutar:  node cmm/sw.test.js
// La copia sin internet trae justo lo que pide index.html, con la misma versión, y todo existe
const assert = require("assert"), fs = require("fs"), path = require("path");
const leer = (f) => fs.readFileSync(path.join(__dirname, f), "utf8");
const { ARCHIVOS } = new Function("self", `${leer("sw.js")}; return { ARCHIVOS };`)({ addEventListener() {} });
const pedidos = [...leer("index.html").matchAll(/(?:<script src|<link rel="stylesheet" href)="([^"]+)"/g)].map((m) => m[1]);
assert.ok(pedidos.length > 5);
for (const f of pedidos) assert.ok(ARCHIVOS.includes(f), `${f} no está en sw.js con esa versión`);
for (const f of ARCHIVOS) assert.ok(fs.existsSync(path.join(__dirname, f.split("?")[0])), `${f} no existe`);
console.log("Copia sin internet OK: versiones y archivos");
