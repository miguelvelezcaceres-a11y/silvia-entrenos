import React, { useState } from 'react';
import { resolveDeclarativeChart } from '../../domain/analyticsEngine';
import { validateAiInsightsJson } from '../../services/exportImportService';
import type {
  AIInsightsBundle,
  DailyCheckInLog,
  RoutineProgram,
  WorkoutSessionLog,
} from '../../types/models';
import { DeclarativeChartSvg } from './SvgCharts';

interface AIChartRendererProps {
  bundle: AIInsightsBundle;
  sessions: WorkoutSessionLog[];
  checkIns: DailyCheckInLog[];
  routine: RoutineProgram;
  onImportBundle: (bundle: AIInsightsBundle) => Promise<void>;
}

const COLOR_HEX: Record<string, string> = {
  primary: 'hsl(14, 70%, 46%)',
  secondary: 'hsl(212, 34%, 42%)',
  success: 'hsl(154, 48%, 32%)',
  warning: 'hsl(38, 86%, 40%)',
};

export const AIChartRenderer: React.FC<AIChartRendererProps> = ({
  bundle,
  sessions,
  checkIns,
  routine,
  onImportBundle,
}) => {
  const [importError, setImportError] = useState<string | null>(null);
  const [importSuccess, setImportSuccess] = useState<string | null>(null);

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setImportError(null);
    setImportSuccess(null);
    const text = await file.text();
    const res = validateAiInsightsJson(text);
    if (!res.ok) {
      setImportError(res.error);
      return;
    }
    await onImportBundle(res.data);
    setImportSuccess(`Análisis "${res.data.periodLabel}" cargado y guardado en tu móvil.`);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div id="ai-insights-summary-card" className="card">
        <div className="row-between">
          <span className="badge badge-primary">{bundle.periodLabel}</span>
          <span style={{ fontSize: 11, color: 'var(--text-muted)' }}>
            {new Date(bundle.generatedAt).toLocaleDateString('es-ES')}
          </span>
        </div>
        <h2 className="card-title">{bundle.generatedBy}</h2>
        <p style={{ fontSize: 14, color: 'var(--text-secondary)', lineHeight: 1.5 }}>
          {bundle.executiveSummary}
        </p>

        {bundle.highlights.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {bundle.highlights.map((hl) => (
              <div
                key={hl.id}
                className={`banner ${
                  hl.tone === 'positive'
                    ? 'success'
                    : hl.tone === 'attention'
                      ? 'warning'
                      : 'info'
                }`}
                style={{ padding: '10px 12px', gap: 2 }}
              >
                <strong style={{ fontSize: 13 }}>{hl.title}</strong>
                <span style={{ fontSize: 12 }}>{hl.detail}</span>
              </div>
            ))}
          </div>
        )}

        {bundle.actionItems.length > 0 && (
          <div>
            <h3 className="section-heading" style={{ marginBottom: 6 }}>
              Siguientes pasos sugeridos
            </h3>
            <ul className="clean-list">
              {bundle.actionItems.map((act, i) => (
                <li key={i}>{act}</li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {bundle.charts.map((spec) => {
        const resolved = resolveDeclarativeChart(spec, { sessions, checkIns, routine });
        return (
          <article key={spec.id} className="card" data-ai-chart-id={spec.id}>
            <div>
              <h3 className="card-title">{resolved.title}</h3>
              {resolved.subtitle && <p className="card-subtitle">{resolved.subtitle}</p>}
            </div>

            <DeclarativeChartSvg chart={resolved} />

            <div className="legend-row">
              {resolved.series.map((s) => (
                <span key={s.name} className="legend-item">
                  <span
                    className="legend-swatch"
                    style={{ background: COLOR_HEX[s.colorToken] ?? COLOR_HEX.primary }}
                  />
                  <span>{s.name}</span>
                </span>
              ))}
              {resolved.referenceBand && (
                <span className="legend-item">
                  <span
                    className="legend-swatch"
                    style={{ background: 'hsla(154, 48%, 32%, 0.25)' }}
                  />
                  <span>{resolved.referenceBand.label}</span>
                </span>
              )}
            </div>

            <p
              data-ai-commentary-id={spec.id}
              className="card-muted"
              style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.48 }}
            >
              {resolved.coachCommentary}
            </p>
          </article>
        );
      })}

      <div className="card card-muted">
        <h3 className="card-title" style={{ fontSize: 14 }}>
          Cargar nuevo análisis IA / Entrenador (JSON)
        </h3>
        <p className="card-subtitle">
          Cuando el Agente Entrenador genere un nuevo archivo de gráficas en otra conversación,
          puedes importarlo aquí al instante.
        </p>
        <label htmlFor="import-ai-insights-input" className="btn btn-secondary btn-sm file-label-btn">
          Importar paquete de gráficas (.json)
        </label>
        <input
          id="import-ai-insights-input"
          type="file"
          accept=".json,application/json"
          className="file-input-hidden"
          onChange={handleFile}
        />
        {importError && (
          <div id="import-ai-insights-error" className="banner danger" role="alert">
            {importError}
          </div>
        )}
        {importSuccess && (
          <div className="banner success" role="status">
            {importSuccess}
          </div>
        )}
      </div>
    </div>
  );
};
