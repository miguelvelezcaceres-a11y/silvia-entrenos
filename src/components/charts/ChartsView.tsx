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
import { IconAward, IconSparkle } from '../ui/Icons';
import { AIChartRenderer } from './AIChartRenderer';
import {
  ProgressionLineSvg,
  ReadinessTrendSvg,
  WeeklyConsistencyBarSvg,
  WeeklyMuscleVolumeSvg,
} from './SvgCharts';

interface ChartsViewProps {
  routine: RoutineProgram;
  sessions: WorkoutSessionLog[];
  checkIns: DailyCheckInLog[];
  aiInsights: AIInsightsBundle;
  customAiInsights: AIInsightsBundle[];
  onImportAiInsights: (bundle: AIInsightsBundle) => Promise<void>;
  onStartWorkout?: () => void;
}

export const ChartsView: React.FC<ChartsViewProps> = ({
  routine,
  sessions,
  checkIns,
  aiInsights,
  customAiInsights,
  onImportAiInsights,
  onStartWorkout,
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

  // Barras de últimas 5 semanas (semana actual destacada en --accent)
  const weeklyBars = useMemo(() => {
    const now = new Date();
    const out: Array<{ label: string; count: number; isCurrent: boolean }> = [];
    for (let i = 4; i >= 0; i -= 1) {
      const end = new Date(now.getTime() - i * 7 * 86400_000);
      const start = new Date(end.getTime() - 6 * 86400_000);
      const startIso = start.toISOString().slice(0, 10);
      const endIso = end.toISOString().slice(0, 10);
      const count = sessions.filter((s) => s.date >= startIso && s.date <= endIso).length;
      out.push({
        label: i === 0 ? 'Ahora' : `S-${i}`,
        count,
        isCurrent: i === 0,
      });
    }
    return out;
  }, [sessions]);

  const prCount = useMemo(
    () => sessions.reduce((sum, s) => sum + s.sets.filter((st) => st.isPr).length, 0),
    [sessions]
  );

  const totalWorkingSets = useMemo(
    () =>
      sessions.reduce(
        (sum, s) => sum + s.sets.filter((st) => st.setType !== 'warmup' && st.completed).length,
        0
      ),
    [sessions]
  );

  const metricLabel =
    metric === 'top_weight'
      ? 'Peso máx. de trabajo'
      : metric === 'e1rm'
        ? '1RM estimado'
        : 'Volumen efectivo';

  return (
    <section className="view-stack" aria-labelledby="charts-heading">
      <div className="page-header">
        <span className="micro-label">Poco a poco</span>
        <h1 id="charts-heading" className="page-title">
          Progreso
        </h1>
        <p className="page-subtitle">Cada sesión suma, sin prisa.</p>
      </div>

      {/* Número grande en Fraunces + barras semanales --rose / --accent */}
      <div className="card">
        <div className="row-between" style={{ alignItems: 'flex-end' }}>
          <div>
            <span className="micro-label">Sesiones guardadas</span>
            <div className="stat-hero-num">{sessions.length}</div>
          </div>
          <span className="badge">{totalWorkingSets} series efectivas</span>
        </div>
        <WeeklyConsistencyBarSvg weeks={weeklyBars} />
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
          Por ejercicio
        </button>
        <button
          id="graficas-subtab-ai"
          type="button"
          role="tab"
          aria-selected={subTab === 'ai'}
          className={`tab-btn ${subTab === 'ai' ? 'active' : ''}`}
          onClick={() => setSubTab('ai')}
        >
          Análisis IA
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
                  <option value="top_weight">Peso máx.</option>
                  <option value="e1rm">1RM est.</option>
                  <option value="volume">Volumen</option>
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
                  <option value="4w">4 semanas</option>
                  <option value="12w">12 semanas</option>
                  <option value="all">Todo</option>
                </select>
              </div>
            </div>

            <div>
              <h2 className="card-title">{metricLabel}</h2>
              <p className="card-subtitle">Sin series de calentamiento.</p>
            </div>

            <ProgressionLineSvg points={points} metric={metric} onStartWorkout={onStartWorkout} />

            <div className="data-table-wrap">
              <table id="live-chart-summary-table" className="data-table">
                <thead>
                  <tr>
                    <th>Fecha</th>
                    <th>Peso</th>
                    <th>Reps</th>
                    <th>RIR</th>
                    <th>1RM</th>
                    <th>Vol.</th>
                    <th>PR</th>
                  </tr>
                </thead>
                <tbody>
                  {points.length === 0 ? (
                    <tr>
                      <td colSpan={7} style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
                        Sin sesiones todavía
                      </td>
                    </tr>
                  ) : (
                    points.map((p) => (
                      <tr key={p.date}>
                        <td className="tabular">{p.date.slice(5)}</td>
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

          {/* Tarjetas de logros con icono dorado sobre fondo --sand */}
          <div className="grid-2">
            <div className="card" style={{ gap: 10 }}>
              <div className="icon-circle gold">
                <IconAward size={20} />
              </div>
              <div>
                <div className="stat-value">{prCount}</div>
                <div className="card-subtitle">Récords logrados</div>
              </div>
            </div>
            <div className="card" style={{ gap: 10 }}>
              <div className="icon-circle gold">
                <IconSparkle size={20} />
              </div>
              <div>
                <div className="stat-value">{checkIns.length}</div>
                <div className="card-subtitle">Días registrados</div>
              </div>
            </div>
          </div>

          <div className="card">
            <div>
              <h2 className="card-title">Series semanales por músculo</h2>
              <p className="card-subtitle">Últimos 7 días frente a la zona salvia sugerida.</p>
            </div>
            <WeeklyMuscleVolumeSvg items={weeklyVolume} />
          </div>

          <div className="card">
            <div>
              <h2 className="card-title">Bienestar y esfuerzo</h2>
              <p className="card-subtitle">Energía, sueño y esfuerzo de sesión.</p>
            </div>
            <ReadinessTrendSvg points={readinessPoints} />
            <div className="legend-row">
              <span className="legend-item">
                <span className="legend-swatch" style={{ background: 'var(--sage)' }} />
                Energía
              </span>
              <span className="legend-item">
                <span className="legend-swatch" style={{ background: 'var(--sea)' }} />
                Sueño
              </span>
              <span className="legend-item">
                <span className="legend-swatch" style={{ background: 'var(--accent)' }} />
                Esfuerzo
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
