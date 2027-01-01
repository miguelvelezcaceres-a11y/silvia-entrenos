# Silvia · Entreno Conquer FitClub Gijón (PWA)

Aplicación web móvil instalable (**PWA offline-first**) en español diseñada para el entrenamiento personal de Silvia en **Conquer FitClub Gijón** (Polígono de Roces · C/ Antonio Gaudí y Cornet, 23).

- **Aplicación en vivo (GitHub Pages):** https://miguelvelezcaceres-a11y.github.io/silvia-entrenos/
- **Diseño visual («Atardecer en la costa»):** Estética cálida, luminosa y tranquila (`Fraunces` + `Manrope`), paleta crema `#FAF3EB`, cacao `#5C3A2E`, granate `#7A2E3A`, rosa `#C99A9C`, melocotón `#E8A87C`, salvia `#7A8B6F` y microdetalles dorados `#C6A15B`, modo oscuro cacao `#241A16` opcional y navegación inferior de 4 pestañas (**Inicio**, **Rutina**, **Progreso**, **Perfil**).
- **Características principales:**
  - Rutina estructurada de **4 días** (`Pierna A Anterior`, `Push`, `Pull`, `Pierna B Posterior`) adaptada a maquinaria **Hammer Strength®, Nautilus® (Glute Drive), Fitland®, Matrix®, Hoist® y Gymleco®**, con Doble Progresión, RIR, tempos y cambio rápido por máquina ocupada (1 toque).
  - Registro atómico offline de pesos (con coma o punto decimal: `42,5` / `42.5`), repeticiones, RIR, series de aproximación, logros/PRs, temporizador de descanso resistente a bloqueo de pantalla y feedback de 3 niveles.
  - **Test Inicial** de 7 bloques y 14 preguntas (`Q01`–`Q14`) accesible desde **Perfil → Test inicial y preferencias** con adaptaciones automáticas.
  - **Progreso y Gráficas:** barras semanales, curvas SVG en tiempo real por ejercicio (sin series de calentamiento), volumen semanal por grupo muscular, tendencia bienestar/RPE y motor declarativo **Análisis IA** (`public/data/ai-insights.json`).
  - Exportación en 1 toque (**Perfil → Histórico y copias Drive**) para sincronizar el histórico con Google Drive.

## Desarrollo y Verificación

```bash
npm ci
npm test
npm run build
node scripts/sync_hub.mjs --status
```

La documentación completa de arquitectura, coaching y flujo multi-conversación está en [`docs/`](./docs/) y en la carpeta compartida de Google Drive.
