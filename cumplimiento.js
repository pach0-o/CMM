// Cumplimiento y carga, calculados sin IA (como el semáforo de TrainingPeaks, adaptado a corredores sin potenciómetro).
// - Semáforo: compara lo que pedía la sesión (km o minutos, leídos del título) con lo que se hizo.
// - Carga sRPE: minutos × esfuerzo percibido (1-10). Forma = estado físico (promedio de 42 días) − fatiga (7 días).

const SERIE_KM = /(\d+)\s*[×x]\s*(\d+(?:[.,]\d+)?)\s*km/i;

// Lo que pide una sesión: { km } si el título trae distancia ("5,5 km"), si no { minutos } ("40' Z2", "10' + 4×3' + 5'")
function objetivoDe(titulo) {
  const t = String(titulo || "");
  const num = (x) => Number(x.replace(",", "."));
  // Series en km ("4x1 km"): cuenta el total, no el largo de una serie
  const serieKm = t.match(SERIE_KM);
  if (serieKm) return { km: Number(serieKm[1]) * num(serieKm[2]) };
  const km = t.match(/(\d+(?:[.,]\d+)?)\s*km/i);
  if (km) return { km: num(km[1]) };
  let minutos = 0;
  // Minutos con ' o "min". Series "4×3'" o "4x3 min": se multiplican; lo que queda suelto ("10'") se suma
  const MIN = "\\s*(?:'|min\\b)";
  const resto = t.replace(new RegExp(`(\\d+)\\s*[×x]\\s*(\\d+(?:[.,]\\d+)?)${MIN}`, "gi"), (_, n, m) => { minutos += Number(n) * num(m); return ""; });
  for (const m of resto.matchAll(new RegExp(`(\\d+(?:[.,]\\d+)?)${MIN}`, "gi"))) minutos += num(m[1]);
  return minutos > 0 ? { minutos } : null;
}

// Color de una sesión hecha. Devuelve { color, pct } o null si no hay cómo comparar (falta el dato).
// verde 80-120 %, amarillo 50-79 o 121-150 %, rojo fuera de eso (los mismos cortes que usa TrainingPeaks)
function cumplimiento(titulo, entreno) {
  const objetivo = objetivoDe(titulo);
  if (!objetivo || !entreno) return null;
  const hecho = objetivo.km != null ? entreno.km : entreno.minutos;
  const meta = objetivo.km ?? objetivo.minutos;
  if (hecho == null || !(meta > 0)) return null;
  let pct = Math.round((hecho / meta) * 100);
  // "4x1 km" no cuenta calentamiento, pausas ni vuelta a la calma: correr más que las series no es pasarse
  if (SERIE_KM.test(titulo)) pct = Math.min(pct, 100);
  const color = pct >= 80 && pct <= 120 ? "verde" : pct >= 50 && pct <= 150 ? "amarillo" : "rojo";
  return { color, pct };
}

// Carga de un entreno (sRPE). null si falta la duración o el esfuerzo
function cargaDe(e) {
  if (e?.minutos == null || e?.esfuerzo == null) return null;
  return Math.round(e.minutos * e.esfuerzo);
}

function sumarDiasC(fechaIso, dias) {
  const d = new Date(fechaIso + "T12:00:00Z");
  d.setUTCDate(d.getUTCDate() + dias);
  return d.toISOString().slice(0, 10);
}

// Estado físico (42 días) y fatiga (7 días) con promedios exponenciales, como el gráfico de TrainingPeaks.
// Devuelve null si ningún entreno trae carga. Los días sin entreno cuentan como carga 0.
function formaYFatiga(entrenos, hoy) {
  const cargas = {};
  for (const e of entrenos) { const c = cargaDe(e); if (c != null) cargas[e.fecha] = (cargas[e.fecha] || 0) + c; }
  const fechas = Object.keys(cargas).sort();
  if (!fechas.length) return null;
  let fisico = 0, fatiga = 0;
  for (let f = fechas[0]; f <= hoy; f = sumarDiasC(f, 1)) {
    const c = cargas[f] || 0;
    fisico += (c - fisico) / 42;
    fatiga += (c - fatiga) / 7;
  }
  return { fisico: Math.round(fisico), fatiga: Math.round(fatiga), forma: Math.round(fisico - fatiga) };
}

// Carga sumada por semana (lunes a domingo), las últimas n semanas hasta hoy: [{ lunes, carga }]
function cargaSemanal(entrenos, hoy, n = 8) {
  const lunesHoy = sumarDiasC(hoy, -((new Date(hoy + "T12:00:00Z").getUTCDay() + 6) % 7));
  const semanas = [];
  for (let i = n - 1; i >= 0; i--) semanas.push({ lunes: sumarDiasC(lunesHoy, -7 * i), carga: 0 });
  for (const e of entrenos) {
    const c = cargaDe(e);
    if (c == null) continue;
    const s = semanas.find((x) => e.fecha >= x.lunes && e.fecha < sumarDiasC(x.lunes, 7));
    if (s) s.carga += c;
  }
  return semanas;
}

if (typeof module !== "undefined") module.exports = { objetivoDe, cumplimiento, cargaDe, formaYFatiga, cargaSemanal };
