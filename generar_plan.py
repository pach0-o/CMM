"""Genera cmm/plan.js (las sesiones del plan) leyendo el calendario "21k sub 2hrs!" de iCloud.

Así el plan vive en un solo lugar: si cambias una sesión en el calendario, vuelves a correr esto.
Usa la conexión a iCloud de Jarvis (jarvis-voz/.env), por eso se corre con el Python de jarvis-voz:
    jarvis-voz/.venv/Scripts/python.exe -X utf8 cmm/generar_plan.py
(Antes, hasta el 26-nov-2026, el plan salía de plan_a_calendario.py: 3 días por semana.)
"""
import json
import re
import sys
from datetime import date, datetime, timedelta
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(RAIZ / "jarvis-voz"))
from herramientas import calendarios  # noqa: E402

CALENDARIO = "21k sub 2hrs!"
DESDE, CARRERA = date(2026, 11, 23), date(2027, 3, 7)


def sesion(titulo, inicio):
    """'S2 Calidad: 6x800 m a 5:05' → {'titulo': 'S2 · 🏃 Calidad: 6x800 m a 5:05', ...} (el formato que lee Bidii)."""
    semana = re.match(r"S(\d+)\s*(.*)", titulo.strip())
    titulo = f"S{semana[1]} · 🏃 {semana[2]}" if semana else f"🏃 {titulo.strip()}"
    if isinstance(inicio, datetime):
        return {"fecha": inicio.astimezone().date().isoformat(), "titulo": titulo, "hora": inicio.astimezone().strftime("%H:%M")}
    return {"fecha": inicio.isoformat(), "titulo": titulo, "hora": None}


assert sesion("S2 Calidad: 6x800 m a 5:05", date(2026, 12, 1))["titulo"] == "S2 · 🏃 Calidad: 6x800 m a 5:05"

if __name__ == "__main__":
    cal = next(c for c in calendarios() if c.get_display_name().strip() == CALENDARIO)
    inicio = datetime.combine(DESDE, datetime.min.time()).astimezone()
    sesiones = sorted(
        (sesion(str(e.icalendar_component.get("summary", "")), e.icalendar_component.decoded("dtstart"))
         for e in cal.search(event=True, start=inicio, end=inicio + timedelta(days=(CARRERA - DESDE).days + 1), expand=True)),
        key=lambda s: (s["fecha"], s["hora"] or ""),
    )
    assert sesiones and sesiones[-1]["fecha"] <= CARRERA.isoformat(), "El calendario no trajo sesiones"

    # Se guarda como .js (no .json) para que la web app lo cargue con <script> sin depender de fetch
    destino = RAIZ / "cmm" / "plan.js"
    destino.write_text("window.PLAN = " + json.dumps(sesiones, ensure_ascii=False, indent=1) + ";\n", encoding="utf-8")
    print(f"Listo: {len(sesiones)} sesiones en {destino.name}, del {sesiones[0]['fecha']} al {sesiones[-1]['fecha']}")
