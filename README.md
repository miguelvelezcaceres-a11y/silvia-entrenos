# Silvia · Entreno Conker (PWA)

Aplicación web móvil instalable (**PWA offline-first**) en español diseñada para el entrenamiento personal de Silvia en Conker / Conquer FitClub.

- **Aplicación en vivo (GitHub Pages):** https://miguelvelezcaceres-a11y.github.io/silvia-entrenos/
- **Características principales:**
  - Rutina estructurada de **4 días** (`Pierna A Anterior`, `Push`, `Pull`, `Pierna B Posterior`) con Doble Progresión, RIR, tempos, claves técnicas y cambio rápido de máquina ocupada (1 toque).
  - Registro atómico offline de pesos (con coma o punto decimal: `42,5` / `42.5`), repeticiones, RIR, series de aproximación, PRs, temporizador de descanso resistente a bloqueo de pantalla y feedback de 3 niveles (serie, ejercicio y check-in diario).
  - **Test Inicial** de 7 bloques y 14 preguntas (`Q01`–`Q14`) con adaptaciones automáticas.
  - **Gráficas y Progreso:** curvas SVG en tiempo real por ejercicio (sin series de calentamiento), volumen semanal por grupo muscular, tendencia bienestar/RPE y motor declarativo **Análisis IA / Entrenador** (`public/data/ai-insights.json`).
  - Exportación en 1 toque (**Compartir copia**, JSON, CSV y código de traspaso Safari → App instalada) para sincronizar el histórico con Google Drive.

## Desarrollo y Verificación

```bash
npm ci
npm test
npm run build
node scripts/sync_hub.mjs --status
```

La documentación completa de arquitectura, coaching y flujo multi-conversación está en [`docs/`](./docs/) y en la carpeta compartida de Google Drive.
