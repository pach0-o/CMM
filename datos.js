// Atajos puede mandar "5,23 km" o "148 lpm": se toma el primer número y la coma decimal pasa a punto
function numero(valor) {
  if (typeof valor === "number") return valor;
  const encontrado = String(valor ?? "").replace(",", ".").match(/-?\d+(\.\d+)?/);
  return encontrado ? Number(encontrado[0]) : null;
}

// Lo que alguien escribe en Minutos: "47", "47:12" o "1:05:30". Con dos partes, un primer número chico son horas ("1:05")
function minutosDe(texto) {
  if (!String(texto).includes(":")) return numero(texto);
  const p = String(texto).split(":").map(Number);
  if (p.some((n) => !(n >= 0))) return null;
  const [h, m, s] = p.length > 2 ? p : p[0] < 5 ? [p[0], p[1], 0] : [0, p[0], p[1]];
  return Math.round((h * 60 + m + s / 60) * 10) / 10;
}

// Pasa un entreno tal como lo guarda el buzón al formato de la app.
// Devuelve null si no tiene fecha válida: sin fecha no sirve para la racha.
function normalizar(e) {
  if (!e || !/^\d{4}-\d{2}-\d{2}$/.test(e.fecha)) return null;
  return {
    fecha: e.fecha,
    hora: e.hora || "",
    sesion: e.sesion || "",
    km: numero(e.km),
    fcMedia: numero(e.fc_media),
    fcMax: numero(e.fc_max),
    pctSobreZ2: numero(e.pct_sobre_z2),
    rodilla: numero(e.rodilla),
    minutos: numero(e.minutos),
    segunPlan: e.segun_plan === true,
    esfuerzo: numero(e.esfuerzo),
    sensacion: e.sensacion || "",
    feedback: e.feedback || "",
    comentarioCoach: e.comentario_coach || "",
  };
}

if (typeof module !== "undefined") module.exports = { numero, minutosDe, normalizar };
