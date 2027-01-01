import React, { useMemo, useState } from 'react';
import {
  buildExerciseProgressionSeries,
  buildReadinessVsPerformance,
  buildWeeklyMuscleVolume,
  getAllKnownExercises,
} from '../../domain/analyticsEngine';
import { formatNumberEs } from '../../domain/decimalParser';
import type {
  AIInsightsBundle,
  ChartMetric,
  ChartRange,
  DailyCheckInLog,
  RoutineProgram,
  WorkoutSessionLog,
} from '../../types/models';
import { AIChartRenderer } from './AIChartRenderer';
import {
  ProgressionLineSvg,
  ReadinessTrendSvg,
  WeeklyMuscleVolumeSvg,
} from './SvgCharts';

interface ChartsViewProps {
  routine: RoutineProgram;
  sessions: WorkoutSessionLog[];
  checkIns: DailyCheckInLog[];
  aiInsights: AIInsightsBundle;
  customAiInsights: AIInsightsBundle[];
  onImportAiInsights: (bundle: AIInsightsBundle) => Promise<void>;
}

export const ChartsView: React.FC<ChartsViewProps> = ({
  routine,
  sessions,
  checkIns,
  aiInsights,
  customAiInsights,
  onImportAiInsights,
}) => {
  const [subTab, setSubTab] = useState<'live' | 'ai'>('live');
  const exercises = useMemo(
    () => getAllKnownExercises(routine, sessions),
    [routine, sessions]
  );
  const [selectedExerciseId, setSelectedExerciseId] = useState<string>(
    exercises[0]?.id ?? 'sentadilla-hack-maquina'
  );
  const [metric, setMetric] = useState<ChartMetric>('top_weight');
  const [range, setRange] = useState<ChartRange>('all');

  const activeBundle = useMemo(() => {
    if (customAiInsights.length === 0) return aiInsights;
    return [...customAiInsights].sort((a, b) =>
      b.generatedAt.localeCompare(a.generatedAt)
    )[0];
  }, [aiInsights, customAiInsights]);

  const points = useMemo(
    () => buildExerciseProgressionSeries(sessions, selectedExerciseId, range),
    [sessions, selectedExerciseId, range]
  );
  const weeklyVolume = useMemo(
    () => buildWeeklyMuscleVolume(sessions, routine, 7),
    [sessions, routine]
  );
  const readinessPoints = useMemo(
    () => buildReadinessVsPerformance(checkIns, sessions, 30),
    [checkIns, sessions]
  );

  const metricLabel =
    metric === 'top_weight'
      ? 'Peso máx. de trabajo (kg)'
      : metric === 'e1rm'
        ? '1RM estimado ajustado por RIR (kg)'
        : 'Volumen efectivo (kg·reps)';

  return (
    <section aria-labelledby="charts-heading" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="page-header">
        <h1 id="charts-heading" className="page-title">
          Gráficas y Progreso
        </h1>
        <p className="page-subtitle">
          Sigue tu evolución ejercicio a ejercicio (sin series de calentamiento) y consulta los
          análisis del Entrenador.
        </p>
      </div>

      <div className="tabs-row" role="tablist" aria-label="Tipo de análisis">
        <button
          id="graficas-subtab-live"
          type="button"
          role="tab"
          aria-selected={subTab === 'live'}
          className={`tab-btn ${subTab === 'live' ? 'active' : ''}`}
          onClick={() => setSubTab('live')}
        >
          Mi Progresión
        </button>
        <button
          id="graficas-subtab-ai"
          type="button"
          role="tab"
          aria-selected={subTab === 'ai'}
          className={`tab-btn ${subTab === 'ai' ? 'active' : ''}`}
          onClick={() => setSubTab('ai')}
        >
          Análisis IA / Entrenador
        </button>
      </div>

      {subTab === 'live' ? (
        <>
          <div className="card">
            <div className="field">
              <label className="field-label" htmlFor="chart-exercise-select">
                Ejercicio (titular o variante)
              </label>
              <select
                id="chart-exercise-select"
                className="select"
                value={selectedExerciseId}
                onChange={(e) => setSelectedExerciseId(e.target.value)}
              >
                {exercises.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.labelEs}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid-2">
              <div className="field">
                <label className="field-label" htmlFor="chart-metric-select">
                  Métrica
                </label>
                <select
                  id="chart-metric-select"
                  className="select"
                  value={metric}
                  onChange={(e) => setMetric(e.target.value as ChartMetric)}
                >
                  <option value="top_weight">Peso máximo</option>
                  <option value="e1rm">1RM estimado</option>
                  <option value="volume">Volumen total</option>
                </select>
              </div>
              <div className="field">
                <label className="field-label" htmlFor="chart-range-select">
                  Periodo
                </label>
                <select
                  id="chart-range-select"
                  className="select"
                  value={range}
                  onChange={(e) => setRange(e.target.value as ChartRange)}
                >
                  <option value="4w">Últimas 4 sem.</option>
                  <option value="12w">Últimas 12 sem.</option>
                  <option value="all">Todo</option>
                </select>
              </div>
            </div>

            <div>
              <h2 className="card-title">{metricLabel}</h2>
              <p className="card-subtitle">
                Las variantes de máquina se muestran por separado para comparar siempre igual.
              </p>
            </div>

            <ProgressionLineSvg points={points} metric={metric} />

            {points.some((p) => p.highRepWarning) && metric === 'e1rm' && (
              <p style={{ fontSize: 12, color: 'var(--accent-warning)' }}>
                Nota: en series de más de 12 reps el 1RM estimado es orientativo; usa Peso máximo o
                Volumen para mayor precisión.
              </p>
            )}

            <div className="data-table-wrap">
              <table id="live-chart-summary-table" className="data-table">
                <thead>
                  <tr>
                    <th>Fecha</th>
                    <th>Peso máx.</th>
                    <th>Reps</th>
                    <th>RIR</th>
                    <th>1RM est.</th>
                    <th>Volumen</th>
                    <th>PR</th>
                  </tr>
                </thead>
                <tbody>
                  {points.length === 0 ? (
                    <tr>
                      <td colSpan={7} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                        Sin sesiones registradas todavía
                      </td>
                    </tr>
                  ) : (
                    points.map((p) => (
                      <tr key={p.date}>
                        <td className="tabular">{p.date}</td>
                        <td className="tabular">{formatNumberEs(p.topWeightKg)} kg</td>
                        <td className="tabular">{p.bestReps}</td>
                        <td className="tabular">{p.rir}</td>
                        <td className="tabular">{formatNumberEs(p.e1rmKg)} kg</td>
                        <td className="tabular">{formatNumberEs(p.volumeKg, 0)}</td>
                        <td>{p.isPr ? 'PR' : '—'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="card">
            <div>
              <h2 className="card-title">Series semanales por grupo muscular</h2>
              <p className="card-subtitle">
                Últimos 7 días frente a la banda objetivo (zona sombreada verde)
              </p>
            </div>
            <WeeklyMuscleVolumeSvg items={weeklyVolume} />
          </div>

          <div className="card">
            <div>
              <h2 className="card-title">Bienestar frente a Esfuerzo</h2>
              <p className="card-subtitle">Energía (1–5), sueño (1–5) y RPE de sesión (1–10)</p>
            </div>
            <ReadinessTrendSvg points={readinessPoints} />
            <div className="legend-row">
              <span className="legend-item">
                <span className="legend-swatch" style={{ background: 'hsl(154, 48%, 32%)' }} />
                Energía
              </span>
              <span className="legend-item">
                <span className="legend-swatch" style={{ background: 'hsl(212, 34%, 42%)' }} />
                Sueño
              </span>
              <span className="legend-item">
                <span className="legend-swatch" style={{ background: 'hsl(38, 86%, 40%)' }} />
                RPE sesión
              </span>
            </div>
          </div>
        </>
      ) : (
        <AIChartRenderer
          bundle={activeBundle}
          sessions={sessions}
          checkIns={checkIns}
          routine={routine}
          onImportBundle={onImportAiInsights}
        />
      )}
    </section>
  );
};
