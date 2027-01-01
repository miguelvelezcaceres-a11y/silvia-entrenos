# 00 — Índice Maestro: Proyecto Silvia (App + Entrenamiento Conker)

Este documento centraliza todos los enlaces, componentes y protocolos del ecosistema de entrenamiento personalizado de **Silvia** (4–6 meses de experiencia en Conker / Conquer FitClub, rutina de 4 días). **Todo agente en cualquier conversación nueva debe empezar leyendo este índice.**

## 1. Enlaces Principales del Ecosistema

| Recurso | Tipo | Enlace Directo | Propósito |
| :--- | :--- | :--- | :--- |
| **App Móvil (PWA)** | GitHub Pages | [Abrir Silvia · Entreno Conker](https://miguelvelezcaceres-a11y.github.io/silvia-entrenos/) | Web instalable en móvil (iOS/Android), offline-first, rutina, pesos, RIR, feedback, test y gráficas. |
| **Repositorio de Código** | GitHub (público) | [miguelvelezcaceres-a11y/silvia-entrenos](https://github.com/miguelvelezcaceres-a11y/silvia-entrenos) | Código fuente React/Vite/TS/Vanilla CSS, workflow GitHub Pages, `public/data/` y skills de rol. |
| **Carpeta Compartida** | Google Drive | [Silvia — Entrenamiento & App (Conker)](https://drive.google.com/drive/folders/1O09dGGWo3Zb3UWKnPDXHd_qkU3kb5EmJ) | Hub documental compartido entre todas las conversaciones y aplicaciones. |
| **Buzón de Copias Móviles** | Subcarpeta Drive | [Sincronizaciones PWA](https://drive.google.com/drive/folders/1q2qngH4G8z978kYBfDdlUDUBSzwx4FDx) | Donde Silvia comparte sus respaldos JSON (`silvia-historico-YYYY-MM-DD.json`) desde el móvil. |
| **Base de Datos Histórica** | Google Sheets | [Silvia — Base de Datos Histórica de Entrenamiento](https://docs.google.com/spreadsheets/d/1AJdA8BWFEGbeTSvbiz9faKzfG9siTufI05uziUF5QEg/edit) | 7 pestañas estructuradas (`Perfil_Cuestionario`, `Rutina_Activa`, `Sesiones_Entreno`, `Registro_Series`, `Feedback_Ejercicios`, `Bienestar_Diario`, `Analisis_IA_Entrenador`). |

## 2. Documentos de Conocimiento Compartido

- **[01 — Perfil de Silvia y Cuestionario Inicial (Conker)](https://docs.google.com/document/d/183vki2xlVsxL0lqRBUjpsZQq547s1f2kXy8qzJVMnRo/edit):** Perfil base v1.0, las 14 preguntas del Test Inicial en 7 bloques y las reglas deterministas de personalización.
- **[02 — Rutina Activa 4 Días Conker (v1.0) y Guía de Progresión](https://docs.google.com/document/d/13k_k37cR-7I05yKUaC2prcZYlLkgu_c5fOQoPe06B20/edit):** Prescripción completa `LEGS_A`, `PUSH`, `PULL` y `LEGS_B` (24 ejercicios con alternativas 1-tap, series, reps, RIR, descansos, tempos y Doble Progresión).
- **[04 — Guía Operativa Agente Administrador de la App](https://docs.google.com/document/d/1eNXiVAbyjCh1gZuBPrWMDu8UjEl5GLiyAmuS5RosxzQ/edit):** Arquitectura técnica PWA, contratos JSON, despliegue en GitHub Pages y script opcional de Google Apps Script.
- **[05 — Playbook Agente Entrenador Personal de Silvia](https://docs.google.com/document/d/1MUSN42t7L64VnAB-oowFMCkGlmVn7bOWgZ8CaUrWvyY/edit):** Protocolo de revisión histórica, árbol de decisiones ante molestias/estancamiento y guía para publicar gráficas declarativas en **Análisis IA / Entrenador**.

## 3. Flujo de Trabajo Multi-Conversación (2 Roles Separados)

Para mantener el proyecto limpio y ordenado, recomendamos dividir las próximas conversaciones en dos perfiles especializados (configurados automáticamente en cada nueva conversación mediante `AGENTS.md`, `env-setup.sh` y las dos skills del repositorio):

| Rol de Conversación | Skill que se activa | Qué puede editar | Qué NO debe tocar |
| :--- | :--- | :--- | :--- |
| **Agente Administrador de la App** | `silvia-app-admin` | Código React/TS/Vanilla CSS, Service Worker, tests, despliegue Pages, Doc 00 y Doc 04. | No altera ejercicios, series, RIR ni prescripción deportiva sin petición expresa. |
| **Agente Entrenador Personal** | `silvia-personal-trainer` | `public/data/routine.json`, `public/data/ai-insights.json`, `public/data/manifest.json`, `public/data/history-seed.json`, Hoja Maestra, Doc 01, Doc 02 y Doc 05. | No edita componentes React, CSS ni workflows de despliegue. |

## 4. Ciclo Completo Móvil ↔ Drive ↔ Agentes

1. **Silvia en el gimnasio:** Usa la PWA instalada en su móvil (funciona 100% offline). Marca sus series efectivas, peso (admite coma decimal `42,5`), reps, RIR, confort articular y check-in diario.
2. **Móvil → Google Drive:** Cada semana o antes de una revisión, pulsa **Datos → Compartir copia a Drive / WhatsApp** y guarda el JSON en la carpeta **Sincronizaciones PWA**.
3. **Análisis y nuevas gráficas:** En una conversación de Entrenador basta pedir: *«Revisa el último respaldo de Silvia en Drive, actualiza la Hoja Maestra y créame nuevas gráficas en el apartado Gráficas de la app»*. El agente actualiza `ai-insights.json` y hace push a GitHub; la app de Silvia descarga las nuevas gráficas automáticamente.

## 5. Estado Actual del Proyecto (2027-01-01)

- **Versión de rutina activa:** `2027-M01-v1.0`
- **Versión de contratos de datos:** `schemaVersion 1.0.0`
- **Pruebas:** 14/14 Vitest unit/integration + 7/7 escenarios E2E Playwright móvil (`390×844`, subruta y modo offline).
- **Siguiente paso sugerido:** Instalar la PWA en el móvil de Silvia y completar el **Test Inicial** (14 preguntas) dentro de la pestaña **Test**.
