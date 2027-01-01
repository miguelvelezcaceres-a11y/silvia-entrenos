import type {
  ChartRange,
  DailyCheckInLog,
  DeclarativeAIChartSpec,
  JointComfort,
  RoutineProgram,
  SetLogEntry,
  WorkoutSessionLog,
} from '../types/models';
import { calculateAdjustedE1RM } from './progression';

export interface ExerciseProgressionPoint {
  date: string;
  sessionId: string;
  topWeightKg: number;
  bestReps: number;
  rir: number;
  e1rmKg: number;
  highRepWarning: boolean;
  volumeKg: number;
  isPr: boolean;
  jointComfort: JointComfort;
}

export interface WeeklyMuscleVolumeItem {
  muscle: string;
  labelEs: string;
  actualSets: number;
  minSets: number;
  maxSets: number;
}

export interface ReadinessPoint {
  date: string;
  energy: number | null;
  sleep: number | null;
  sessionRpe: number | null;
}

export interface ResolvedChartSeries {
  name: string;
  values: Array<number | null>;
  colorToken: 'primary' | 'secondary' | 'success' | 'warning';
}

export interface ResolvedDeclarativeChart {
  id: string;
  title: string;
  subtitle?: string;
  chartType: DeclarativeAIChartSpec['chartType'];
  unit: string;
  yDomain?: [number | 'auto', number | 'auto'];
  referenceBand?: { min: number; max: number; label: string };
  labels: string[];
  series: ResolvedChartSeries[];
  coachCommentary: string;
}

function getRangeCutoff(range: ChartRange, nowMs = Date.now()): string | null {
  if (range === 'all') return null;
  const days = range === '4w' ? 28 : 84;
  const d = new Date(nowMs - days * 86400_000);
  return d.toISOString().slice(0, 10);
}

/**
 * Construye la serie temporal de progresión para un `exerciseId` específico,
 * excluyendo estrictamente las series de calentamiento (`warmup`).
 */
export function buildExerciseProgressionSeries(
  sessions: WorkoutSessionLog[],
  exerciseId: string,
  range: ChartRange = 'all',
  nowMs = Date.now()
): ExerciseProgressionPoint[] {
  const cutoff = getRangeCutoff(range, nowMs);
  const byDate = new Map<
    string,
    {
      date: string;
      sessionId: string;
      sets: SetLogEntry[];
      jointComfort: JointComfort;
    }
  >();

  for (const session of sessions) {
    if (cutoff && session.date < cutoff) continue;
    const matching = session.sets.filter(
      (s) => s.exerciseId === exerciseId && s.setType !== 'warmup' && s.completed
    );
    if (matching.length === 0) continue;

    const comfort = session.exerciseFeedback?.[exerciseId]?.jointComfort ?? 'green';
    const existing = byDate.get(session.date);
    if (existing) {
      existing.sets.push(...matching);
      if (comfort === 'red' || (comfort === 'yellow' && existing.jointComfort === 'green')) {
        existing.jointComfort = comfort;
      }
    } else {
      byDate.set(session.date, {
        date: session.date,
        sessionId: session.id,
        sets: [...matching],
        jointComfort: comfort,
      });
    }
  }

  return Array.from(byDate.values())
    .sort((a, b) => a.date.localeCompare(b.date))
    .map((entry) => {
      let topWeightKg = 0;
      let bestReps = 0;
      let bestRir = 0;
      let maxE1rm = 0;
      let highRepWarning = false;
      let volumeKg = 0;
      let isPr = false;

      for (const s of entry.sets) {
        volumeKg += Math.max(0, s.weightKg) * Math.max(0, s.reps);
        if (s.isPr) isPr = true;
        if (s.weightKg > topWeightKg || (s.weightKg === topWeightKg && s.reps > bestReps)) {
          topWeightKg = s.weightKg;
          bestReps = s.reps;
          bestRir = s.rir ?? 0;
        }
        const e1rmRes = calculateAdjustedE1RM(s.weightKg, s.reps, s.rir ?? 0, s.setType);
        if ((e1rmRes.value ?? 0) > maxE1rm) {
          maxE1rm = e1rmRes.value ?? 0;
          highRepWarning = e1rmRes.highRepWarning;
        }
      }

      return {
        date: entry.date,
        sessionId: entry.sessionId,
        topWeightKg: Math.round(topWeightKg * 100) / 100,
        bestReps,
        rir: bestRir,
        e1rmKg: Math.round(maxE1rm * 10) / 10,
        highRepWarning,
        volumeKg: Math.round(volumeKg * 10) / 10,
        isPr,
        jointComfort: entry.jointComfort,
      };
    });
}

/**
 * Suma series efectivas (excluyendo calentamiento) de los últimos `lookbackDays` días por grupo muscular.
 */
export function buildWeeklyMuscleVolume(
  sessions: WorkoutSessionLog[],
  routine: RoutineProgram,
  lookbackDays = 7,
  nowMs = Date.now()
): WeeklyMuscleVolumeItem[] {
  const cutoff = new Date(nowMs - lookbackDays * 86400_000).toISOString().slice(0, 10);
  const exerciseMuscleMap = new Map<string, string>();
  for (const day of routine.days) {
    for (const slot of day.exercises) {
      exerciseMuscleMap.set(slot.primaryVariant.id, slot.primaryMuscle);
      for (const sw of slot.swapVariants) {
        exerciseMuscleMap.set(sw.id, slot.primaryMuscle);
      }
    }
  }

  const counts = new Map<string, number>();
  for (const session of sessions) {
    if (session.date < cutoff) continue;
    for (const s of session.sets) {
      if (s.setType === 'warmup' || !s.completed) continue;
      const muscle = exerciseMuscleMap.get(s.exerciseId);
      if (!muscle) continue;
      counts.set(muscle, (counts.get(muscle) ?? 0) + 1);
    }
  }

  return routine.volumeTargets.map((t) => ({
    muscle: t.muscle,
    labelEs: t.labelEs,
    actualSets: counts.get(t.muscle) ?? 0,
    minSets: t.minSets,
    maxSets: t.maxSets,
  }));
}

/**
 * Construye la serie combinada de energía/sueño diario frente a RPE de sesión.
 */
export function buildReadinessVsPerformance(
  checkIns: DailyCheckInLog[],
  sessions: WorkoutSessionLog[],
  lookbackDays = 30,
  nowMs = Date.now()
): ReadinessPoint[] {
  const cutoff = new Date(nowMs - lookbackDays * 86400_000).toISOString().slice(0, 10);
  const map = new Map<string, ReadinessPoint>();

  for (const c of checkIns) {
    if (c.date < cutoff) continue;
    map.set(c.date, {
      date: c.date,
      energy: c.energyLevel,
      sleep: c.sleepQuality,
      sessionRpe: null,
    });
  }
  for (const s of sessions) {
    if (s.date < cutoff) continue;
    const prev = map.get(s.date) ?? {
      date: s.date,
      energy: null,
      sleep: null,
      sessionRpe: null,
    };
    prev.sessionRpe = s.sessionRpe ?? prev.sessionRpe;
    map.set(s.date, prev);
  }

  return Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date));
}

export function getAllKnownExercises(
  routine: RoutineProgram,
  sessions: WorkoutSessionLog[]
): Array<{ id: string; labelEs: string; isSwap?: boolean }> {
  const map = new Map<string, { id: string; labelEs: string; isSwap?: boolean }>();
  for (const day of routine.days) {
    for (const slot of day.exercises) {
      map.set(slot.primaryVariant.id, {
        id: slot.primaryVariant.id,
        labelEs: `${slot.slotOrder} · ${slot.primaryVariant.nameEs}`,
      });
      for (const sw of slot.swapVariants) {
        map.set(sw.id, {
          id: sw.id,
          labelEs: `${slot.slotOrder} (Alt.) · ${sw.nameEs}`,
          isSwap: true,
        });
      }
    }
  }
  for (const session of sessions) {
    for (const set of session.sets) {
      if (!map.has(set.exerciseId)) {
        map.set(set.exerciseId, {
          id: set.exerciseId,
          labelEs: set.exerciseNameSnapshot || set.exerciseId,
        });
      }
    }
  }
  return Array.from(map.values());
}

/**
 * Evalúa una especificación declarativa de gráfica (static_series o live_query).
 */
export function resolveDeclarativeChart(
  spec: DeclarativeAIChartSpec,
  ctx: {
    sessions: WorkoutSessionLog[];
    checkIns: DailyCheckInLog[];
    routine: RoutineProgram;
  },
  nowMs = Date.now()
): ResolvedDeclarativeChart {
  if (spec.dataSource.type === 'static_series') {
    return {
      id: spec.id,
      title: spec.title,
      subtitle: spec.subtitle,
      chartType: spec.chartType,
      unit: spec.unit,
      yDomain: spec.yDomain,
      referenceBand: spec.referenceBand,
      labels: spec.dataSource.labels,
      series: spec.dataSource.series.map((s) => ({
        name: s.name,
        values: s.values,
        colorToken: s.colorToken ?? 'primary',
      })),
      coachCommentary: spec.coachCommentary,
    };
  }

  const { query, exerciseIds = [], lookbackDays = 30 } = spec.dataSource;

  if (query === 'weekly_muscle_sets') {
    const items = buildWeeklyMuscleVolume(ctx.sessions, ctx.routine, lookbackDays || 7, nowMs);
    return {
      id: spec.id,
      title: spec.title,
      subtitle: spec.subtitle,
      chartType: spec.chartType,
      unit: spec.unit,
      yDomain: spec.yDomain,
      referenceBand: spec.referenceBand,
      labels: items.map((i) => i.labelEs),
      series: [
        {
          name: 'Series efectivas',
          values: items.map((i) => i.actualSets),
          colorToken: 'success',
        },
      ],
      coachCommentary: spec.coachCommentary,
    };
  }

  if (query === 'readiness_vs_rpe') {
    const pts = buildReadinessVsPerformance(ctx.checkIns, ctx.sessions, lookbackDays, nowMs);
    return {
      id: spec.id,
      title: spec.title,
      subtitle: spec.subtitle,
      chartType: spec.chartType,
      unit: spec.unit,
      yDomain: spec.yDomain,
      referenceBand: spec.referenceBand,
      labels: pts.map((p) => p.date.slice(5)),
      series: [
        { name: 'Energía (1–5)', values: pts.map((p) => p.energy), colorToken: 'success' },
        { name: 'Sueño (1–5)', values: pts.map((p) => p.sleep), colorToken: 'secondary' },
        { name: 'RPE Sesión (1–10)', values: pts.map((p) => p.sessionRpe), colorToken: 'warning' },
      ],
      coachCommentary: spec.coachCommentary,
    };
  }

  // Consultas de ejercicio concreto (exercise_top_weight | exercise_e1rm | exercise_volume)
  const targetId =
    exerciseIds[0] ?? ctx.routine.days[0]?.exercises[0]?.primaryVariant.id ?? '';
  const series = buildExerciseProgressionSeries(ctx.sessions, targetId, 'all', nowMs);
  const metricKey =
    query === 'exercise_top_weight'
      ? 'topWeightKg'
      : query === 'exercise_volume'
      ? 'volumeKg'
      : 'e1rmKg';
  const metricLabel =
    query === 'exercise_top_weight'
      ? 'Peso máx.'
      : query === 'exercise_volume'
      ? 'Volumen'
      : '1RM est.';

  return {
    id: spec.id,
    title: spec.title,
    subtitle: spec.subtitle,
    chartType: spec.chartType,
    unit: spec.unit,
    yDomain: spec.yDomain,
    referenceBand: spec.referenceBand,
    labels: series.map((p) => p.date.slice(5)),
    series: [
      {
        name: metricLabel,
        values: series.map((p) => p[metricKey]),
        colorToken: 'primary',
      },
    ],
    coachCommentary: spec.coachCommentary,
  };
}
