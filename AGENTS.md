# Proyecto Silvia — Entrenamiento Personalizado Conquer FitClub Gijón (`silvia-entrenos`)

Contexto permanente para **todas las conversaciones futuras** de este proyecto.

## 1. Resumen del Proyecto
- **Atleta:** Silvia (~4–6 meses entrenando en **Conquer FitClub Gijón** — C/ Antonio Gaudí y Cornet, 23, Polígono de Roces · #5 España Fit Generation 2026 · 700+ m² · 365 días `L–V 6:00–00:00 / S 8:00–23:00 / D 10:00–20:00` · maquinaria Hammer Strength, Nautilus *Glute Drive*, Fitland, Matrix, Hoist y Gymleco). Rutina de 4 días: `LEGS_A` Pierna Anterior/Cuádriceps, `PUSH` Empuje, `PULL` Tirón, `LEGS_B` Pierna Posterior/Glúteo-Isquios.
- **Aplicación:** PWA móvil instalable 100% en español (`es-ES`), offline-first (`IndexedDB` + `localStorage` mirror + `Service Worker v2`), construida con **Vite 6 + React 19 + TypeScript 5 + Vanilla CSS** (SIN TailwindCSS) y desplegada en **GitHub Pages** con `base: './'` y Hash Routing (`#/...`).
- **Sistema visual («Atardecer en la costa»):** Paleta exacta crema/cacao/granate/melocotón/salvia/dorado (`--bg: #FAF3EB`, `--surface: #FFFDF9`, `--sand: #E8DCCB`, `--primary: #5C3A2E`, `--accent: #7A2E3A`, `--rose: #C99A9C`, `--peach: #E8A87C`, `--gold: #C6A15B`, `--sage: #7A8B6F`, `--sea: #4E7E7A` ≤5%) con modo oscuro cacao (`#241A16` / `#32241E`), tipografías `Fraunces` + `Manrope`, navegación inferior de 4 destinos (`Inicio`, `Rutina`, `Progreso`, `Perfil` con punto dorado de `4px`).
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
- **Base de Datos en la Nube (Firebase Auth + Firestore):**
  - Proyecto GCP/Firebase: `silvia-entrenos-4827` (región `europe-west1`, capa gratuita diaria)
  - Base de datos Firestore Enterprise: `silvia-entrenos-db` (`firestore.rules` auditadas y desplegadas)
  - Sincronización en tiempo real entre todos los dispositivos al conectar con Google en **Perfil → Sincronización en la nube**.
- **Registro estructurado:** `.agents/project-registry.json`

## 3. Dos Roles Separados para Futuras Conversaciones
1. **Agente Administrador de la App** → carga la skill `silvia-app-admin` (`.agents/skills/silvia-app-admin/SKILL.md`). Dueño de `src/`, estilos Vanilla CSS, Service Worker, `firestore.rules`, tests, GitHub Actions y Docs `00`/`04`.
2. **Agente Entrenador Personal** → carga la skill `silvia-personal-trainer` (`.agents/skills/silvia-personal-trainer/SKILL.md`). Dueño de `public/data/routine.json`, `public/data/ai-insights.json`, `public/data/manifest.json`, `public/data/history-seed.json`, la Hoja Maestra y Docs `01`/`02`/`05`. **No** edita React/CSS ni workflows.

## 4. Comandos de Verificación y Sincronización
```bash
node scripts/sync_hub.mjs --status
node scripts/sync_firestore_to_drive.mjs --status
node scripts/sync_hub.mjs --validate-json public/data/routine.json
npm test
npm run build
```

Al hacer consultas a Google Drive/Docs/Sheets, espaciar las llamadas y usar `batch`/`import-md` para evitar límites `RATE_LIMIT_EXCEEDED`.
