# ScanFace FICCT

Página educativa sobre criptoactivos y riesgos de fraude digital, hecha para estudiantes de la FICCT · UAGRM (Bolivia).

**Todo se procesa en el navegador**: no hay backend, almacenamiento, analítica ni conexión a bancos.

## Qué incluye

- **Verificador de QR**: revisa el contenido de un QR (cámara o imagen) con reglas locales.
- **Detecta la estafa**: test de 8 escenarios con explicación.
- **Tipos de fraude**: 9 modalidades y sus señales de alerta.
- **Control antilavado (simulación)**: reglas educativas con datos ficticios.
- **Guía de seguridad** y **¿Fuiste víctima?** con fuentes oficiales de Bolivia.

## Estructura

```
index.html
assets/
  favicon.svg
  css/styles.css
  js/risk-engine.js      # reglas AML, análisis de QR, fraudes y escenarios
  js/app.js              # interfaz e interacciones
  js/vendor/jsQR.js      # lector de QR (jsQR 1.4.0, Apache-2.0)
```

## Ver la página en tu computadora

```bash
python3 -m http.server 8000
```

Abre <http://localhost:8000>. La cámara solo funciona en `localhost` o en HTTPS.

## Publicar en GitHub Pages

1. Sube estos archivos a la raíz del repositorio.
2. En el repositorio: **Settings → Pages**.
3. En **Build and deployment**, elige **Deploy from a branch**, rama `main` y carpeta `/ (root)`.
4. Espera un minuto: la página queda en `https://TU-USUARIO.github.io/NOMBRE-DEL-REPO/`.

## Personalizar

- Reglas AML: edita `AML_CONFIG.rules` en `assets/js/risk-engine.js`.
- Escenarios del test: agrega objetos a `SCENARIOS` en el mismo archivo.
- Colores: variables CSS en `:root` de `assets/css/styles.css`.

## Aviso

Material educativo. No es asesoramiento financiero ni legal, y ningún puntaje prueba un delito.

## Licencias

El código de ScanFace: agrega aquí la licencia que elija tu equipo.
jsQR (`assets/js/vendor/`, https://github.com/cozmo/jsQR) usa licencia Apache-2.0 (ver `LICENSE-jsQR.txt`).
