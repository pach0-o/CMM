# Bidii (antes CMM · Coach Media Maratón)

La marca es **Bidii** (ver `docs/marca-y-negocio.md`); la carpeta, el repo y los atajos del iPhone siguen llamándose CMM.

Web app en **https://pach0-o.github.io/CMM/** (GitHub Pages, repo público `pach0-o/CMM`).
El código fuente vive en la carpeta `cmm/` del proyecto privado `claude-pruebas`; el repo CMM es solo una copia publicada.

## Publicar un cambio

Desde la carpeta de `claude-pruebas`, con el cambio ya en un commit:

```bash
git subtree split --prefix cmm -b cmm-pages
git push https://github.com/pach0-o/CMM.git cmm-pages:main
```

GitHub Pages tarda ~1 minuto en mostrar la versión nueva.

## Antes de publicar

- **Cambió el plan** (se edita en el calendario de iCloud "21k sub 2hrs!"): corre `jarvis-voz/.venv/Scripts/python.exe -X utf8 cmm/generar_plan.py` para regenerar `plan.js`. Usa la conexión a iCloud de Jarvis, así que solo funciona en el PC, no en el repo CMM.
- **Cambió la lógica o la pantalla:** corre todos los `cmm/*.test.js`, `node buzon/worker.test.mjs` y `node buzon/lectura.test.mjs`, y recorre la app con `node buzon/servidor-prueba.mjs`. Si cambian los archivos, sube `VERSION` en `sw.js` y el `?v=` de `index.html` (`node cmm/sw.test.js` revisa que calcen).
- **Si Pacho cambia un día desde la app**, queda en la llave `movidas` del buzón y no en el calendario de iCloud (Tabia sigue mostrando el día original). Solo se aplica si `plan.js` todavía trae la sesión en la fecha original.
- **Cambió el perfil de Pacho para el feedback** (cómo se responde está en `COACH_GENERAL`, en `worker.js`): se edita en `buzon/coach.txt` (privado) y se sube desde `buzon/` con `npx wrangler kv key put instrucciones --path coach.txt --binding BUZON --remote`.
