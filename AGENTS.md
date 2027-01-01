# Proyecto Silvia — Entrenamiento Personalizado Conker (`silvia-entrenos`)

Contexto permanente para **todas las conversaciones futuras** de este proyecto.

## 1. Resumen del Proyecto
- **Atleta:** Silvia (~4–6 meses entrenando en Conker / Conquer FitClub, rutina de 4 días: `LEGS_A` Pierna Anterior/Cuádriceps, `PUSH` Empuje, `PULL` Tirón, `LEGS_B` Pierna Posterior/Glúteo-Isquios).
- **Aplicación:** PWA móvil instalable 100% en español (`es-ES`), offline-first (`IndexedDB` + `localStorage` mirror + `Service Worker`), construida con **Vite 6 + React 19 + TypeScript 5 + Vanilla CSS** (SIN TailwindCSS) y desplegada en **GitHub Pages** con `base: './'` y Hash Routing (`#/...`).
- **Idioma:** Toda la interfaz, copy, coaching y documentación en español (`es-ES`).
- **Privacidad (repo público):** No incluir apellidos, correos, tokens, contraseñas, URLs privadas de Apps Script ni notas médicas sensibles en el repositorio Git ni en `public/data/`. Referirse siempre solo a `Silvia`.

## 2. Mapa de Recursos Vivos (GitHub & Google Drive)
- **App PWA (GitHub Pages):** https://miguelvelezcaceres-a11y.github.io/silvia-entrenos/
- **Repositorio GitHub:** https://github.com/miguelvelezcaceres-a11y/silvia-entrenos
- **Carpeta Google Drive (`folderId`):** `1O09dGGWo3Zb3UWKnPDXHd_qkU3kb5EmJ` — https://drive.google.com/drive/folders/1O09dGGWo3Zb3UWKnPDXHd_qkU3kb5EmJ
- **Subcarpeta respaldos móviles (`pwaSyncSubfolderId`):** `1q2qngH4G8z978kYBfDdlUDUBSzwx4FDx` — https://drive.google.com/drive/folders/1q2qngH4G8z978kYBfDdlUDUBSzwx4FDx
- **Hoja Maestra Histórica (`masterSpreadsheetId`):** `1AJdA8BWFEGbeTSvbiz9faKzfG9siTufI05uziUF5QEg` — https://docs.google.com/spreadsheets/d/1AJdA8BWFEGbeTSvbiz9faKzfG9siTufI05uziUF5QEg/edit
  - Pestañas: `Perfil_Cuestionario`, `Rutina_Activa`, `Sesiones_Entreno`, `Registro_Series`, `Feedback_Ejercicios`, `Bienestar_Diario`, `Analisis_IA_Entrenador`
- **Google Docs del proyecto:**
  - `Doc 00` Índice Maestro: `1OW00QKzRTeLP7NfPQb8n03m4FTFXu9E7hT5HnoCO-GI`
  - `Doc 01` Perfil y Cuestionario: `183vki2xlVsxL0lqRBUjpsZQq547s1f2kXy8qzJVMnRo`
  - `Doc 02` Rutina Activa 4 Días: `13k_k37cR-7I05yKUaC2prcZYlLkgu_c5fOQoPe06B20`
  - `Doc 04` Guía Agente Admin App: `1eNXiVAbyjCh1gZuBPrWMDu8UjEl5GLiyAmuS5RosxzQ`
  - `Doc 05` Playbook Agente Entrenador: `1MUSN42t7L64VnAB-oowFMCkGlmVn7bOWgZ8CaUrWvyY`
- **Registro estructurado:** `.agents/project-registry.json`

## 3. Dos Roles Separados para Futuras Conversaciones
1. **Agente Administrador de la App** → carga la skill `silvia-app-admin` (`.agents/skills/silvia-app-admin/SKILL.md`). Dueño de `src/`, estilos Vanilla CSS, Service Worker, tests, GitHub Actions y Docs `00`/`04`.
2. **Agente Entrenador Personal** → carga la skill `silvia-personal-trainer` (`.agents/skills/silvia-personal-trainer/SKILL.md`). Dueño de `public/data/routine.json`, `public/data/ai-insights.json`, `public/data/manifest.json`, `public/data/history-seed.json`, la Hoja Maestra y Docs `01`/`02`/`05`. **No** edita React/CSS ni workflows.

## 4. Comandos de Verificación y Sincronización
```bash
node scripts/sync_hub.mjs --status
node scripts/sync_hub.mjs --validate-json public/data/routine.json
npm test
npm run build
```

Al hacer consultas a Google Drive/Docs/Sheets, espaciar las llamadas y usar `batch`/`import-md` para evitar límites `RATE_LIMIT_EXCEEDED`.
