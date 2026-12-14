"""Kit de la marca Bidii: logos en SVG, ícono del iPhone, favicon y foto de perfil.

Uso:  .venv/Scripts/python.exe -X utf8 cmm/marca/generar_marca.py
Sale: en cmm/marca/ simbolo-*.svg, logo-*.svg, perfil.png (1080) y favicon-32.png;
      en cmm/ icono.png (180) e icono-512.png, los que usa la app instalada en el iPhone.
El símbolo es la pista vista desde arriba; el sol es el corredor dando la vuelta.
"BIDII" se dibuja con trazos de Archivo (900, ancho 125), así el logo se ve igual aunque la fuente no cargue.
Necesita fonttools, brotli y Pillow (en el .venv del repo) y Microsoft Edge para sacar los PNG.
"""
import subprocess
import tempfile
from pathlib import Path

from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont
from PIL import Image

MARCA = Path(__file__).resolve().parent
APP = MARCA.parent
EDGE = r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"

NOCHE, SOL, CREMA = "#0F2038", "#FF8A3D", "#FFF5E8"
OSCURO = CREMA   # trazo sobre noche
CLARO = NOCHE    # trazo sobre crema o blanco


def simbolo(trazo, grosor=4.5):
    """La pista (dos carriles) y el sol, en coordenadas 0..64. Ocupa x 3.75..60.25, y 12..50.25."""
    return (f'<rect x="6" y="16" width="52" height="32" rx="16" fill="none" stroke="{trazo}" stroke-width="{grosor}"/>'
            f'<rect x="15" y="24" width="34" height="16" rx="8" fill="none" stroke="{trazo}" stroke-width="{grosor * 2 / 3:.2f}" opacity=".45"/>'
            f'<circle cx="49" cy="18.5" r="6.5" fill="{SOL}"/>')


def _fuente():
    fuente = TTFont(APP / "fuentes" / "archivo.woff2")
    return instantiateVariableFont(fuente, {"wght": 900, "wdth": 125})


FUENTE = _fuente()


def _dibujar(texto, tamano, pen):
    """Pasa los trazos de `texto` a `pen`, con la línea base en y=0. Devuelve el ancho."""
    glifos, mapa = FUENTE.getGlyphSet(), FUENTE.getBestCmap()
    escala, x = tamano / FUENTE["head"].unitsPerEm, 0
    for letra in texto:
        g = glifos[mapa[ord(letra)]]
        g.draw(TransformPen(pen, (escala, 0, 0, -escala, x, 0)))  # la fuente tiene y hacia arriba; el SVG hacia abajo
        x += g.width * escala
    return x


def palabra(texto, tamano):
    pen = SVGPathPen(FUENTE.getGlyphSet())
    ancho = _dibujar(texto, tamano, pen)
    bordes = BoundsPen(FUENTE.getGlyphSet())
    _dibujar(texto, tamano, bordes)
    return pen.getCommands(), ancho, bordes.bounds  # bounds: (x_min, y_min, x_max, y_max), y hacia abajo


def logo_horizontal(trazo):
    """Símbolo + BIDII. El símbolo (sol incluido) mide un 15 % más que las mayúsculas y va centrado con ellas."""
    tamano = 44
    d, ancho, (_, y_min, _, y_max) = palabra("BIDII", tamano)
    alto_letras = y_max - y_min
    escala = alto_letras * 1.15 / 38.25               # el símbolo mide 38.25 de alto (y 12..50.25) y 56.5 de ancho
    sy = (y_min + y_max) / 2 - 31.125 * escala        # 31.125 = centro del símbolo
    x = 56.5 * escala + alto_letras * 0.4             # la palabra parte después de la pista, con aire
    arriba = min(y_min, sy + 12 * escala) - 1
    abajo = max(y_max, sy + 50.25 * escala) + 1
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 {arriba:.1f} {x + ancho + 1:.1f} {abajo - arriba:.1f}" role="img" aria-label="Bidii">'
            f'<g transform="translate({-3.75 * escala:.2f} {sy:.2f}) scale({escala:.4f})">{simbolo(trazo)}</g>'
            f'<path transform="translate({x:.1f} 0)" fill="{trazo}" d="{d}"/></svg>')


def svg_simbolo(trazo):
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="2 10 60 42" role="img" aria-label="Bidii">{simbolo(trazo)}</svg>'


def foto(ruta, lado, grosor=4.5, relleno=0.7):
    """Símbolo crema y sol sobre noche, cuadrado. Edge lo dibuja grande y Pillow lo achica."""
    grande = max(lado, 512)
    html = (f'<html><body style="margin:0;background:{NOCHE};display:flex;align-items:center;justify-content:center;height:{grande}px">'
            f'<svg viewBox="2 10 60 42" width="{grande * relleno:.0f}">{simbolo(OSCURO, grosor)}</svg></body></html>')
    with tempfile.TemporaryDirectory() as carpeta:
        pagina = Path(carpeta) / "foto.html"
        pagina.write_text(html, encoding="utf-8")
        captura = Path(carpeta) / "foto.png"
        subprocess.run([EDGE, "--headless", "--disable-gpu", "--hide-scrollbars", f"--window-size={grande},{grande}",
                        f"--screenshot={captura}", pagina.as_uri()], check=True, capture_output=True, timeout=60)
        Image.open(captura).convert("RGB").resize((lado, lado), Image.LANCZOS).save(ruta)


def main():
    archivos = {
        "simbolo-oscuro.svg": svg_simbolo(OSCURO),
        "simbolo-claro.svg": svg_simbolo(CLARO),
        "logo-oscuro.svg": logo_horizontal(OSCURO),
        "logo-claro.svg": logo_horizontal(CLARO),
    }
    for nombre, contenido in archivos.items():
        (MARCA / nombre).write_text(contenido, encoding="utf-8")
    salidas = [MARCA / n for n in archivos]
    for ruta, lado, grosor, relleno in [(MARCA / "perfil.png", 1080, 4.5, 0.62), (APP / "icono.png", 180, 4.5, 0.7),
                                        (APP / "icono-512.png", 512, 4.5, 0.7),
                                        (MARCA / "favicon-32.png", 32, 7, 0.92)]:  # a 32 px el trazo normal se pierde
        foto(ruta, lado, grosor, relleno)
        salidas.append(ruta)
    for ruta in salidas:
        assert ruta.exists() and ruta.stat().st_size > 300, f"no se generó bien {ruta.name}"
        print("listo:", ruta.relative_to(APP))


if __name__ == "__main__":
    main()
