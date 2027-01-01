# 04 — Guía Operativa: Agente Administrador de la App

Esta guía define cómo operar en cualquier conversación futura encargada de **mantener, mejorar, depurar y desplegar la aplicación PWA** de Silvia (`silvia-entrenos`).

## 1. Arquitectura y Pila Tecnológica

- **Frontend:** Vite 6 + React 19 + TypeScript 5 (`strict: true`) + **Vanilla CSS** (estética *Warm Chalk & Charcoal Athletic Editorial*; no usar TailwindCSS).
- **Enrutamiento y despliegue:** `base: './'` + **Hash Routing** (`#/hoy`, `#/rutina`, `#/graficas`, `#/cuestionario`, `#/datos`) para evitar errores HTTP 404 en **GitHub Pages**.
- **Almacenamiento offline (Nivel 1):** `IndexedDB` (`silvia-entrenos-db` vía `idb`) + espejo compacto de emergencia en `localStorage` (`silvia-entrenos-emergency-v1`) + `Service Worker` (`public/sw.js`, Network-First con timeout 3 s para `./data/*.json` y cache-first para el shell).
- **Puente bidireccional (Nivel 2):**
  - *Agente → Móvil:* `git push` a `main` actualiza `public/data/*.json` y GitHub Actions redespliega la PWA. Al abrir con conexión, la app fusiona por `id` + `updatedAt` sin borrar jamás logs locales de Silvia.
  - *Móvil → Agente/Drive:* Botón **Compartir copia a Drive / WhatsApp** (`navigator.share` / descarga JSON o CSV) y **Código de traspaso Safari → App instalada** (`SILVIA1:...`).
- **Sincronización opcional (Nivel 3):** Conector HTTPS de Google Apps Script configurable localmente desde `Datos` (nunca guardar la URL privada del webhook en el repositorio público).

## 2. Contratos de Archivos Públicos (`public/data/`)

Todos los archivos cumplen `schemaVersion: "1.0.0"`:

| Archivo | Dueño principal | Propósito |
| :--- | :--- | :--- |
| `manifest.json` | Ambos | Controla las versiones (`routineVersion`, `questionnaireVersion`, `aiInsightsVersion`, `historySeedVersion`). |
| `routine.json` | Agente Entrenador | Prescripción de 4 días, rangos cerrados, RIR, tempos, claves técnicas y alternativas `swapVariants`. |
| `questionnaire.json` | Ambos | Esquema de los 7 bloques y 14 preguntas (`Q01`–`Q14`). |
| `ai-insights.json` | Agente Entrenador | Resumen ejecutivo, highlights y gráficas declarativas (`static_series` y `live_query`). |
| `history-seed.json` | Ambos | Histórico consolidado para restaurar o hidratar nuevos dispositivos. |

## 3. Reglas de Privacidad (Repositorio Público)

GitHub Pages gratuito exige que el repositorio sea **público**. Por seguridad:

- Referirse únicamente a **Silvia** (sin apellidos, correos, teléfonos, direcciones ni datos médicos sensibles).
- Guardar cualquier nota privada o respaldo con contexto personal en **Google Drive**, nunca dentro de `public/data/`.
- Nunca subir tokens, contraseñas ni la URL real de Google Apps Script al repositorio.

## 4. Comandos de Verificación y Despliegue

```bash
npm ci
npm test
npm run build
```

Al hacer push a `main`, el flujo `.github/workflows/deploy-pages.yml` ejecuta pruebas, compila `dist/` y publica automáticamente en GitHub Pages.

## 5. Sincronización Opcional Directa con Google Apps Script (Copy-Paste)

Si en el futuro queréis que cada pulsación en **Sincronizar ahora** escriba automáticamente en la Hoja Maestra de Google Drive:

1. Abrir la Hoja Maestra → **Extensiones → Apps Script**.
2. Pegar el siguiente código (sustituyendo `<SHEET_ID>` solo en Apps Script, nunca en GitHub):

```javascript
function doPost(e) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var payload = JSON.parse(e.postData.contents);
  var rawSheet = ss.getSheetByName('Sincronizaciones_Raw') || ss.insertSheet('Sincronizaciones_Raw');
  rawSheet.appendRow([new Date().toISOString(), payload.deviceId || '', JSON.stringify(payload)]);
  return ContentService.createTextOutput(JSON.stringify({ ok: true })).setMimeType(ContentService.MimeType.JSON);
}
```

3. Pulsar **Implementar → Nueva implementación → Aplicación web** (Ejecutar como: Yo; Acceso: Cualquier usuario) y pegar la URL `https://script.google.com/macros/s/.../exec` en el móvil de Silvia dentro de **Datos → Sincronización directa opcional**.

## 6. Límites del Rol (Agente Admin vs. Entrenador)

- **Sí puede:** Evolucionar componentes React, estilos Vanilla CSS, motor de gráficas SVG, offline/SW, scripts CLI, tests y despliegues en GitHub Pages.
- **No debe:** Alterar ejercicios, series, repeticiones, RIR ni consejos de entrenamiento de Silvia por cuenta propia sin petición expresa del usuario o del Agente Entrenador.
