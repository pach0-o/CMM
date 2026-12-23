// Cumplimiento y carga, calculados sin IA (como el semáforo de TrainingPeaks, adaptado a corredores sin potenciómetro).
// - Semáforo: compara lo que pedía la sesión (km o minutos, leídos del título) con lo que se hizo.
// - Carga sRPE: minutos × esfuerzo percibido (1-10). Forma = estado físico (promedio de 42 días) − fatiga (7 días).

const SERIE = /\d+\s*[×x]\s*\d+(?:[.,]\d+)?\s*(?:km\b|min\b|'(?!'))/i;

// Cada quien escribe distinto, y el iPhone cambia la comilla: "40’", "45 minutos", "5k", "3 series de 10 min"
function enComun(titulo) {
  return String(titulo || "").replace(/[’‘´`′]/g, "'").replace(/[”“″]/g, '"')
    .replace(/\b(ritmo|rc|pace)(\s+de)?\s+\d+\s*k\b/gi, "$1") // "a ritmo 10K" es una velocidad, no una distancia
    .replace(/(\d)\s*(?:kil[oó]metros?|kms|k)(?![a-zñáéíóú])/gi, "$1 km")
    .replace(/(\d)\s*(?:minutos?|mins)(?![a-zñáéíóú])/gi, "$1 min")
    .replace(/(\d+)\s*(?:series|veces|repeticiones|reps)\s+(?:de\s+)?(?=\d)/gi, "$1x");
}

// Lo que pide una sesión, en total: { km } ("2 km suave + 6 km ritmo + 2 km" → 10) o { minutos } ("10' + 4×3' + 5'" → 27).
// null si el título no lo dice claro (mezcla km y minutos, series en metros…): la app pregunta en vez de inventar.
function objetivoDe(titulo) {
  const num = (x) => Number(x.replace(",", "."));
  const t = enComun(titulo)
    .replace(/\(.*?\)/g, " ")
    // "1h 20 min" → "80 min"
    .replace(/\b(\d(?:[.,]\d+)?)\s*h(?:oras?|rs?)?(?![a-zñ])(?:\s*(?:y\s*)?(\d{1,2})(?!\d|\s*km)\s*(?:min\b|')?)?/gi, (_, h, m) => `${num(h) * 60 + Number(m || 0)} min `)
    // Ritmos: "5:30 min/km", "a 5:05", "5'30\"/km", "5 min/km"
    .replace(/\d+\s*(?::\s*\d{2}|'\s*\d{2})(?:\s*"|\s*min\b)?(?:\s*\/\s*km)?|\d+\s*(?:min|')\s*\/\s*km/gi, " ")
    .replace(/\d+\s*[×x]\s*\d+\s*(?:"|''|seg\b|s\b)/gi, " "); // 4x20": rectas cortas, no cambian el total
  const total = { km: 0, minutos: 0 };
  for (const entera of t.split("+")) {
    const parte = entera.replace(/\s(?:con|incluye)\s.*$/i, ""); // "12 km con 3 km a ritmo" son 12
    const serie = parte.match(/(\d+)\s*[×x]\s*(\d+(?:[.,]\d+)?)\s*(km\b|min\b|')?/i);
    if (serie) {
      if (!serie[3]) return null; // 6x800 m, 6x400
      total[/km/i.test(serie[3]) ? "km" : "minutos"] += Number(serie[1]) * num(serie[2]);
      continue;
    }
    const sueltos = [...parte.matchAll(/(\d+(?:[.,]\d+)?)\s*(km\b|min\b|')/gi)];
    if (sueltos.length > 1) return null;
    if (sueltos.length) total[/km/i.test(sueltos[0][2]) ? "km" : "minutos"] += num(sueltos[0][1]);
  }
  if ((total.km > 0) === (total.minutos > 0)) return null;
  return total.km ? { km: Math.round(total.km * 100) / 100 } : { minutos: total.minutos };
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
  // "4x1 km" o "5x3 min" no cuentan calentamiento, pausas ni vuelta a la calma: correr más que las series no es pasarse
  if (SERIE.test(enComun(titulo))) pct = Math.min(pct, 100);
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

// Los promedios parten en cero: antes de 12 semanas, o si falta la duración o el esfuerzo de algún entreno reciente,
// una carga normal parece peligrosa (o una alta, liviana). Mejor no mostrar nada.
function cargaConfiable(entrenos, hoy) {
  const conCarga = entrenos.filter((e) => cargaDe(e) != null);
  return conCarga.some((e) => e.fecha <= sumarDiasC(hoy, -84)) && entrenos.every((e) => e.fecha < sumarDiasC(hoy, -42) || cargaDe(e) != null);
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

if (typeof module !== "undefined") module.exports = { objetivoDe, enComun, cumplimiento, cargaDe, cargaConfiable, formaYFatiga, cargaSemanal };
