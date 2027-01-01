import React, { useEffect, useMemo, useState } from 'react';
import {
  calculateAdjustedE1RM,
  calculateWarmupRamp,
  detectSetPR,
  evaluateDoubleProgression,
} from '../../domain/progression';
import { formatKgEs, parseLocaleDecimal, stepWeight } from '../../domain/decimalParser';
import type {
  AthleteProfile,
  DailyCheckInLog,
  DayCode,
  ExerciseFeedbackLog,
  JointComfort,
  MachineSettingRecord,
  RoutineExerciseSlot,
  RoutineProgram,
  SessionFeeling,
  SetLogEntry,
  SetType,
  WorkoutSessionLog,
} from '../../types/models';
import { generateId, todayIsoDate } from '../../utils/id';
import { IconCheck, IconFlame, IconLeaf, IconSwap } from '../ui/Icons';
import { ExerciseThumbIllustration, WeeklyProgressRing } from '../ui/MinimalIllustrations';
import { DailyCheckInCard } from './DailyCheckInCard';
import { RestTimerBar } from './RestTimerBar';

interface ActiveWorkoutViewProps {
  routine: RoutineProgram;
  profile: AthleteProfile | null;
  hasOnboardingSubmission: boolean;
  workoutSessions: WorkoutSessionLog[];
  dailyCheckIns: DailyCheckInLog[];
  activeSlotSwaps: Record<string, string>;
  machineSettings: Record<string, MachineSettingRecord>;
  initialDayCode?: DayCode | null;
  onOpenOnboarding: () => void;
  onSelectSlotVariant: (slotOrder: string, variantId: string) => void;
  onSaveDailyCheckIn: (checkIn: DailyCheckInLog) => Promise<void>;
  onSaveSession: (session: WorkoutSessionLog) => Promise<void>;
  onSessionActiveChange?: (active: boolean) => void;
}

interface DraftSetRow {
  id: string;
  setNumber: number;
  setType: SetType;
  weightText: string;
  repsText: string;
  rir: number;
  note: string;
  completed: boolean;
  isPr: boolean;
  error?: string;
}

function resolveActiveVariant(slot: RoutineExerciseSlot, selectedId?: string) {
  if (!selectedId || selectedId === slot.primaryVariant.id) return slot.primaryVariant;
  return slot.swapVariants.find((v) => v.id === selectedId) ?? slot.primaryVariant;
}

function suggestNextDay(
  routine: RoutineProgram,
  sessions: WorkoutSessionLog[],
  profile: AthleteProfile | null
): DayCode {
  const order: DayCode[] = profile?.schedule.dayOrder ?? ['LEGS_A', 'PUSH', 'PULL', 'LEGS_B'];
  if (sessions.length === 0) return order[0];
  const last = [...sessions].sort((a, b) => b.date.localeCompare(a.date))[0];
  const idx = order.indexOf(last.dayCode);
  if (idx === -1) return routine.days[0].dayCode;
  return order[(idx + 1) % order.length];
}

function getPreviousWorkingSetsForExercise(
  sessions: WorkoutSessionLog[],
  exerciseId: string,
  excludeSessionId?: string
): SetLogEntry[] {
  const sorted = [...sessions]
    .filter((s) => s.id !== excludeSessionId)
    .sort((a, b) => b.date.localeCompare(a.date));
  for (const s of sorted) {
    const sets = s.sets.filter(
      (st) => st.exerciseId === exerciseId && st.setType !== 'warmup' && st.completed
    );
    if (sets.length > 0) return sets;
  }
  return [];
}

function formatLongDateEs(isoDate: string): string {
  try {
    const [y, m, d] = isoDate.split('-').map(Number);
    const dt = new Date(y, (m || 1) - 1, d || 1);
    return dt.toLocaleDateString('es-ES', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    });
  } catch {
    return isoDate;
  }
}

export const ActiveWorkoutView: React.FC<ActiveWorkoutViewProps> = ({
  routine,
  profile,
  hasOnboardingSubmission,
  workoutSessions,
  dailyCheckIns,
  activeSlotSwaps,
  machineSettings,
  initialDayCode,
  onOpenOnboarding,
  onSelectSlotVariant,
  onSaveDailyCheckIn,
  onSaveSession,
  onSessionActiveChange,
}) => {
  const defaultDay = useMemo(
    () => initialDayCode ?? suggestNextDay(routine, workoutSessions, profile),
    [initialDayCode, routine, workoutSessions, profile]
  );

  const [selectedDayCode, setSelectedDayCode] = useState<DayCode>(defaultDay);
  const [sessionDate, setSessionDate] = useState(todayIsoDate());
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [startedAt, setStartedAt] = useState<string | null>(null);
  const [setsByExercise, setSetsByExercise] = useState<Record<string, DraftSetRow[]>>({});
  const [exerciseFeedback, setExerciseFeedback] = useState<Record<string, ExerciseFeedbackLog>>({});
  const [sessionRpe, setSessionRpe] = useState<number>(7);
  const [sessionFeeling, setSessionFeeling] = useState<SessionFeeling>('good');
  const [sessionNotes, setSessionNotes] = useState('');
  const [openSwapSlot, setOpenSwapSlot] = useState<string | null>(null);
  const [expandedExerciseId, setExpandedExerciseId] = useState<string | null>(null);
  const [restEndsAtMs, setRestEndsAtMs] = useState<number | null>(null);
  const [savedBanner, setSavedBanner] = useState<string | null>(null);

  useEffect(() => {
    if (initialDayCode && !activeSessionId) {
      setSelectedDayCode(initialDayCode);
    }
  }, [initialDayCode, activeSessionId]);

  useEffect(() => {
    onSessionActiveChange?.(Boolean(activeSessionId));
    return () => onSessionActiveChange?.(false);
  }, [activeSessionId, onSessionActiveChange]);

  const currentDay = routine.days.find((d) => d.dayCode === selectedDayCode) ?? routine.days[0];
  const todayCheckIn = dailyCheckIns.find((c) => c.date === sessionDate) ?? null;
  const isQuickMode = profile?.uiPreferences.loggingMode === 'quick';
  const showRirHelper = profile?.showRirHelper ?? false;

  // Estadísticas semanales para el Anillo de Inicio
  const sessionsLast7Days = useMemo(() => {
    const cutoff = new Date(Date.now() - 7 * 86400_000).toISOString().slice(0, 10);
    return workoutSessions.filter((s) => s.date >= cutoff).length;
  }, [workoutSessions]);

  const streakWeeks = useMemo(() => {
    if (workoutSessions.length === 0) return 0;
    const uniqueWeeks = new Set<string>();
    for (const s of workoutSessions) {
      const dt = new Date(s.date + 'T12:00:00');
      const weekNum = Math.floor(dt.getTime() / (7 * 86400_000));
      uniqueWeeks.add(String(weekNum));
    }
    return uniqueWeeks.size;
  }, [workoutSessions]);

  const muscleChips = useMemo(() => {
    const muscleLabels: Record<string, string> = {
      cuadriceps: 'Cuádriceps',
      gluteo: 'Glúteo',
      isquios: 'Isquios',
      espalda: 'Espalda',
      pecho: 'Pecho',
      hombro_anterior: 'Hombro',
      hombro_lateral: 'Hombro lateral',
      hombro_posterior: 'Hombro post.',
      biceps: 'Bíceps',
      triceps: 'Tríceps',
      aductores: 'Aductores',
      gemelo: 'Gemelo',
      core: 'Core',
    };
    const seen = new Set<string>();
    for (const slot of currentDay.exercises) {
      seen.add(muscleLabels[slot.primaryMuscle] ?? slot.primaryMuscle.replace('_', ' '));
    }
    return Array.from(seen);
  }, [currentDay]);

  const historicalWorkingSets = useMemo(() => {
    const out: SetLogEntry[] = [];
    for (const s of workoutSessions) {
      if (s.id === activeSessionId) continue;
      for (const st of s.sets) {
        if (st.setType !== 'warmup' && st.completed) out.push(st);
      }
    }
    return out;
  }, [workoutSessions, activeSessionId]);

  const buildInitialRowsForSlot = (
    slot: RoutineExerciseSlot,
    exerciseId: string
  ): DraftSetRow[] => {
    const prevSets = getPreviousWorkingSetsForExercise(workoutSessions, exerciseId);
    const baseline = profile?.baselineWeights[exerciseId]?.weightKg;
    const advice = evaluateDoubleProgression(slot, prevSets, todayCheckIn, baseline);
    const preWeight =
      advice.suggestedWeightKg !== undefined
        ? String(advice.suggestedWeightKg).replace('.', ',')
        : '';
    return slot.workingSets.map((ws, idx) => ({
      id: generateId('set'),
      setNumber: idx + 1,
      setType: 'working',
      weightText: preWeight,
      repsText: String(ws.repMin),
      rir: ws.targetRir,
      note: '',
      completed: false,
      isPr: false,
    }));
  };

  const handleStartSession = () => {
    const newId = generateId('ses');
    const nowIso = new Date().toISOString();
    const initialSets: Record<string, DraftSetRow[]> = {};
    const initialFb: Record<string, ExerciseFeedbackLog> = {};

    let firstVariantId: string | null = null;
    for (const slot of currentDay.exercises) {
      const chosenId =
        activeSlotSwaps[slot.slotOrder] ??
        profile?.recommendedSlotSwaps[slot.slotOrder] ??
        slot.primaryVariant.id;
      const variant = resolveActiveVariant(slot, chosenId);
      if (!firstVariantId) firstVariantId = variant.id;
      initialSets[variant.id] = buildInitialRowsForSlot(slot, variant.id);
      initialFb[variant.id] = {
        exerciseId: variant.id,
        slotOrder: slot.slotOrder,
        jointComfort: 'green',
      };
    }

    setActiveSessionId(newId);
    setStartedAt(nowIso);
    setSetsByExercise(initialSets);
    setExerciseFeedback(initialFb);
    setExpandedExerciseId(firstVariantId);
    setSavedBanner(null);
  };

  const serializeAndPersist = async (
    nextSetsMap: Record<string, DraftSetRow[]>,
    nextFbMap: Record<string, ExerciseFeedbackLog>,
    options?: { markCompleted?: boolean }
  ) => {
    if (!activeSessionId || !startedAt) return;
    const activeVariants: Record<string, string> = {};
    const flatSets: SetLogEntry[] = [];
    const nowIso = new Date().toISOString();

    for (const slot of currentDay.exercises) {
      const chosenId =
        activeSlotSwaps[slot.slotOrder] ??
        profile?.recommendedSlotSwaps[slot.slotOrder] ??
        slot.primaryVariant.id;
      const variant = resolveActiveVariant(slot, chosenId);
      activeVariants[slot.slotOrder] = variant.id;
      const rows = nextSetsMap[variant.id] ?? [];

      for (const row of rows) {
        if (!row.completed) continue;
        const parsedW = parseLocaleDecimal(row.weightText);
        const weightKg = parsedW.ok ? parsedW.value ?? 0 : 0;
        const reps = Math.max(0, Math.round(Number(row.repsText) || 0));
        const e1rmRes = calculateAdjustedE1RM(weightKg, reps, row.rir, row.setType);
        flatSets.push({
          id: row.id,
          sessionId: activeSessionId,
          date: sessionDate,
          slotOrder: slot.slotOrder,
          exerciseId: variant.id,
          exerciseNameSnapshot: variant.nameEs,
          setNumber: row.setNumber,
          setType: row.setType,
          weightKg,
          reps,
          rir: row.rir,
          estimated1RmKg: e1rmRes.value,
          highRepWarning: e1rmRes.highRepWarning,
          isPr: row.isPr,
          completed: true,
          tags: row.isPr ? ['pr'] : [],
          note: row.note.trim() || undefined,
          loggedAt: nowIso,
        });
      }
    }

    const durationMin = Math.max(
      1,
      Math.round((Date.now() - Date.parse(startedAt)) / 60_000)
    );
    const sessionRecord: WorkoutSessionLog = {
      id: activeSessionId,
      date: sessionDate,
      startedAt,
      completedAt: options?.markCompleted ? nowIso : undefined,
      updatedAt: nowIso,
      routineVersion: routine.version,
      dayCode: currentDay.dayCode,
      dayNameSnapshot: currentDay.titleEs,
      durationMin,
      sessionRpe: options?.markCompleted ? sessionRpe : undefined,
      overallFeeling: options?.markCompleted ? sessionFeeling : undefined,
      sessionNotes: options?.markCompleted ? sessionNotes.trim() || undefined : undefined,
      activeVariants,
      sets: flatSets,
      exerciseFeedback: nextFbMap,
    };

    await onSaveSession(sessionRecord);
  };

  const updateSetRow = (
    exerciseId: string,
    setNumber: number,
    patch: Partial<DraftSetRow>
  ) => {
    setSetsByExercise((prev) => ({
      ...prev,
      [exerciseId]: (prev[exerciseId] ?? []).map((r) =>
        r.setNumber === setNumber ? { ...r, ...patch, error: undefined } : r
      ),
    }));
  };

  const handleStepWeight = (
    exerciseId: string,
    setNumber: number,
    delta: number
  ) => {
    const row = (setsByExercise[exerciseId] ?? []).find((r) => r.setNumber === setNumber);
    if (!row) return;
    const parsed = parseLocaleDecimal(row.weightText);
    const base = parsed.ok ? parsed.value ?? 0 : 0;
    const next = stepWeight(base, delta);
    updateSetRow(exerciseId, setNumber, {
      weightText: String(next).replace('.', ','),
    });
  };

  const handleToggleComplete = async (
    slot: RoutineExerciseSlot,
    exerciseId: string,
    setNumber: number
  ) => {
    const rows = setsByExercise[exerciseId] ?? [];
    const target = rows.find((r) => r.setNumber === setNumber);
    if (!target) return;

    if (target.completed) {
      const nextRows = rows.map((r) =>
        r.setNumber === setNumber ? { ...r, completed: false, isPr: false } : r
      );
      const nextMap = { ...setsByExercise, [exerciseId]: nextRows };
      setSetsByExercise(nextMap);
      await serializeAndPersist(nextMap, exerciseFeedback);
      return;
    }

    const parsedWeight = parseLocaleDecimal(target.weightText);
    if (!parsedWeight.ok || parsedWeight.value === undefined) {
      setSetsByExercise((prev) => ({
        ...prev,
        [exerciseId]: (prev[exerciseId] ?? []).map((r) =>
          r.setNumber === setNumber ? { ...r, error: parsedWeight.error } : r
        ),
      }));
      return;
    }

    const repsNum = Math.round(Number(target.repsText));
    if (!Number.isFinite(repsNum) || repsNum < 1) {
      setSetsByExercise((prev) => ({
        ...prev,
        [exerciseId]: (prev[exerciseId] ?? []).map((r) =>
          r.setNumber === setNumber
            ? { ...r, error: 'Introduce repeticiones válidas (≥1).' }
            : r
        ),
      }));
      return;
    }

    const isPr = detectSetPR(
      {
        weightKg: parsedWeight.value,
        reps: repsNum,
        rir: target.rir,
        setType: target.setType,
        exerciseId,
      },
      historicalWorkingSets
    );

    const nextRows = rows.map((r) =>
      r.setNumber === setNumber ? { ...r, completed: true, isPr, error: undefined } : r
    );
    const nextMap = { ...setsByExercise, [exerciseId]: nextRows };
    setSetsByExercise(nextMap);
    await serializeAndPersist(nextMap, exerciseFeedback);

    if (target.setType !== 'warmup') {
      setRestEndsAtMs(Date.now() + slot.restSeconds * 1000);
    }
  };

  const handleToggleExerciseDone = async (slot: RoutineExerciseSlot, exerciseId: string) => {
    const rows = setsByExercise[exerciseId] ?? [];
    const working = rows.filter((r) => r.setType !== 'warmup');
    const allDone = working.length > 0 && working.every((r) => r.completed);
    const nextRows = rows.map((r) => {
      if (r.setType === 'warmup') return r;
      if (allDone) return { ...r, completed: false, isPr: false };
      const parsed = parseLocaleDecimal(r.weightText);
      return {
        ...r,
        weightText: parsed.ok ? r.weightText : '0',
        completed: true,
        error: undefined,
      };
    });
    const nextMap = { ...setsByExercise, [exerciseId]: nextRows };
    setSetsByExercise(nextMap);
    await serializeAndPersist(nextMap, exerciseFeedback);
    if (!allDone) {
      setExpandedExerciseId(null);
      setRestEndsAtMs(Date.now() + slot.restSeconds * 1000);
    }
  };

  const handleAddSet = (exerciseId: string, setType: SetType) => {
    setSetsByExercise((prev) => {
      const existing = prev[exerciseId] ?? [];
      const last = existing[existing.length - 1];
      const nextNum = existing.length + 1;
      return {
        ...prev,
        [exerciseId]: [
          ...existing,
          {
            id: generateId('set'),
            setNumber: nextNum,
            setType,
            weightText: last?.weightText ?? '',
            repsText: setType === 'warmup' ? '8' : last?.repsText ?? '10',
            rir: setType === 'warmup' ? 4 : 2,
            note: '',
            completed: false,
            isPr: false,
          },
        ],
      };
    });
  };

  const handleSwapInSession = (slot: RoutineExerciseSlot, newVariantId: string) => {
    onSelectSlotVariant(slot.slotOrder, newVariantId);
    setSetsByExercise((prev) => {
      if (prev[newVariantId]) return prev;
      return {
        ...prev,
        [newVariantId]: buildInitialRowsForSlot(slot, newVariantId),
      };
    });
    setExerciseFeedback((prev) => ({
      ...prev,
      [newVariantId]: prev[newVariantId] ?? {
        exerciseId: newVariantId,
        slotOrder: slot.slotOrder,
        jointComfort: 'green',
      },
    }));
    setExpandedExerciseId(newVariantId);
    setOpenSwapSlot(null);
  };

  const handleFeedbackChange = (
    exerciseId: string,
    slotOrder: string,
    patch: Partial<ExerciseFeedbackLog>
  ) => {
    setExerciseFeedback((prev) => ({
      ...prev,
      [exerciseId]: {
        ...(prev[exerciseId] ?? { exerciseId, slotOrder, jointComfort: 'green' }),
        ...patch,
      },
    }));
  };

  const handleFinishSession = async () => {
    await serializeAndPersist(setsByExercise, exerciseFeedback, { markCompleted: true });
    setRestEndsAtMs(null);
    setSavedBanner(`Bien hecho, Silvia. Tu sesión de ${currentDay.shortTitleEs} ha quedado guardada.`);
  };

  // PANTALLA 1: INICIO (cuando no hay sesión activa abierta)
  if (!activeSessionId) {
    const pctWeek = Math.min(100, Math.round((sessionsLast7Days / 4) * 100));
    return (
      <section className="view-stack" aria-labelledby="workout-heading">
        <div className="page-header">
          <span className="micro-label">{formatLongDateEs(sessionDate)}</span>
          <h1 id="workout-heading" className="page-title">
            Hola, Silvia
          </h1>
          <p className="page-subtitle">Tu momento de hoy, poco a poco.</p>
        </div>

        {savedBanner && (
          <div id="workout-saved-banner" className="banner success" role="status">
            <strong>Sesión guardada</strong>
            <span>{savedBanner}</span>
          </div>
        )}

        {/* Tarjeta protagonista con degradado firma y foto de atardecer costero */}
        <article className="hero-signature-card">
          <img
            src="./images/sunset-coast.jpg"
            alt=""
            className="hero-bg-photo"
            aria-hidden="true"
          />
          <div className="hero-scrim" aria-hidden="true" />
          <div className="hero-content">
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <span className="hero-eyebrow">Entrenamiento de hoy</span>
              <h2 className="hero-title">{currentDay.shortTitleEs}</h2>
              <p className="hero-meta">
                {currentDay.focusEs} · ~{currentDay.estimatedMinutes} min
              </p>
            </div>

            <div className="hero-controls-row">
              <select
                id="workout-day-select"
                aria-label="Seleccionar día de rutina"
                className="hero-select"
                value={selectedDayCode}
                onChange={(e) => setSelectedDayCode(e.target.value as DayCode)}
              >
                {routine.days.map((d) => (
                  <option key={d.dayCode} value={d.dayCode}>
                    {d.shortTitleEs}
                  </option>
                ))}
              </select>
              <input
                id="workout-date-input"
                aria-label="Fecha de la sesión"
                type="date"
                className="hero-date tabular"
                value={sessionDate}
                onChange={(e) => setSessionDate(e.target.value)}
              />
            </div>

            <button
              id="start-workout-btn"
              type="button"
              className="hero-btn"
              onClick={handleStartSession}
            >
              Empezar
            </button>
          </div>
        </article>

        {/* Anillo de progreso semanal */}
        <div className="card">
          <div className="ring-card-row">
            <WeeklyProgressRing completed={Math.min(4, sessionsLast7Days)} target={4} />
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 8 }}>
              <div>
                <h2 className="card-title">Tu semana</h2>
                <p className="card-subtitle">
                  {sessionsLast7Days >= 4
                    ? 'Semana completada, bien hecho.'
                    : Math.max(0, 4 - sessionsLast7Days) === 1
                      ? '1 sesión para cerrar el ciclo.'
                      : `${Math.max(0, 4 - sessionsLast7Days)} sesiones para cerrar el ciclo.`}
                </p>
              </div>
              <div className="progress-track" aria-hidden="true">
                <div className="progress-fill" style={{ width: `${pctWeek}%` }} />
              </div>
            </div>
          </div>
        </div>

        {/* Dos tarjetas pequeñas: Racha y Próximo descanso */}
        <div className="grid-2">
          <div className="card" style={{ gap: 10 }}>
            <div className="icon-circle gold">
              <IconFlame size={20} />
            </div>
            <div>
              <div className="stat-value">
                {streakWeeks} {streakWeeks === 1 ? 'sem.' : 'sem.'}
              </div>
              <div className="card-subtitle">Racha activa</div>
            </div>
          </div>
          <div className="card" style={{ gap: 10 }}>
            <div className="icon-circle sage">
              <IconLeaf size={20} />
            </div>
            <div>
              <div className="stat-value">Miércoles</div>
              <div className="card-subtitle">Próximo descanso</div>
            </div>
          </div>
        </div>

        {!hasOnboardingSubmission && (
          <div className="card-flat">
            <h2 className="card-title">Cuéntanos un poco sobre ti</h2>
            <p className="card-subtitle">
              Un test tranquilo de 4 minutos para ajustar tu rutina a tus preferencias en Conquer
              FitClub Gijón.
            </p>
            <button
              id="open-onboarding-cta"
              type="button"
              className="btn btn-secondary btn-full"
              onClick={onOpenOnboarding}
            >
              Hacer Test Inicial
            </button>
          </div>
        )}

        <DailyCheckInCard
          checkIns={dailyCheckIns}
          enableCycleTag={profile?.uiPreferences.enableCycleTag ?? false}
          onSave={onSaveDailyCheckIn}
        />
      </section>
    );
  }

  // PANTALLA 2: ENTRENAMIENTO DEL DÍA (sesión activa)
  return (
    <section className="view-stack" aria-labelledby="workout-heading">
      <div className="photo-banner">
        <img
          src="./images/workout-light.jpg"
          alt="Rincón luminoso de entrenamiento en luz natural de atardecer"
        />
        <div className="photo-banner-scrim" />
        <div className="photo-banner-text">
          <span className="hero-eyebrow" style={{ marginBottom: 2 }}>
            {formatLongDateEs(sessionDate)} · ~{currentDay.estimatedMinutes} min
          </span>
          <h1 id="workout-heading" className="photo-banner-title">
            {currentDay.shortTitleEs}
          </h1>
          <p className="photo-banner-sub">Conquer FitClub Gijón · Poco a poco</p>
        </div>
      </div>

      <div className="row-between">
        <div className="chips-scroll" aria-label="Grupos musculares de la sesión">
          {muscleChips.map((m, idx) => (
            <span key={m} className={`chip ${idx === 0 ? 'selected' : ''}`}>
              {m.charAt(0).toUpperCase() + m.slice(1)}
            </span>
          ))}
        </div>
        <button
          type="button"
          className="btn-ghost"
          onClick={() => {
            setActiveSessionId(null);
            setRestEndsAtMs(null);
          }}
        >
          Volver
        </button>
      </div>

      {savedBanner && (
        <div id="workout-saved-banner" className="banner success" role="status">
          <strong>Sesión guardada</strong>
          <span>{savedBanner}</span>
        </div>
      )}

      {showRirHelper && (
        <div className="banner info">
          <strong>Guía suave de RIR:</strong> RIR 2 significa poder hacer 2 repeticiones más con
          buena técnica; RIR 1, solo una más.
        </div>
      )}

      {currentDay.exercises.map((slot) => {
        const chosenId =
          activeSlotSwaps[slot.slotOrder] ??
          profile?.recommendedSlotSwaps[slot.slotOrder] ??
          slot.primaryVariant.id;
        const variant = resolveActiveVariant(slot, chosenId);
        const prevSets = getPreviousWorkingSetsForExercise(
          workoutSessions,
          variant.id,
          activeSessionId
        );
        const baselineKg = profile?.baselineWeights[variant.id]?.weightKg;
        const advice = evaluateDoubleProgression(slot, prevSets, todayCheckIn, baselineKg);
        const warmupSteps = advice.suggestedWeightKg
          ? calculateWarmupRamp(advice.suggestedWeightKg, slot.isHeavyLowerCompound)
          : [];
        const rows = setsByExercise[variant.id] ?? [];
        const workingRows = rows.filter((r) => r.setType !== 'warmup');
        const allExerciseDone =
          workingRows.length > 0 && workingRows.every((r) => r.completed);
        const fb = exerciseFeedback[variant.id] ?? {
          exerciseId: variant.id,
          slotOrder: slot.slotOrder,
          jointComfort: 'green' as JointComfort,
        };
        const machineNote = machineSettings[variant.id]?.note;
        const isSwapOpen = openSwapSlot === slot.slotOrder;
        const isExpanded = expandedExerciseId === variant.id;

        return (
          <article
            key={slot.slotOrder}
            className="card"
            data-logger-exercise-id={variant.id}
          >
            <div className="exercise-card-head">
              <ExerciseThumbIllustration muscle={slot.primaryMuscle} />
              <div
                style={{ flex: 1, minWidth: 0, cursor: 'pointer' }}
                onClick={() =>
                  setExpandedExerciseId(expandedExerciseId === variant.id ? null : variant.id)
                }
              >
                <h2 className={`card-title ${allExerciseDone ? 'done-text' : ''}`}>
                  {variant.nameEs}
                </h2>
                <p className="card-subtitle">
                  {slot.workingSets.length} × {slot.workingSets[0].repMin}–
                  {slot.workingSets[0].repMax} reps · RIR {slot.workingSets[0].targetRir} ·{' '}
                  {slot.restSeconds}s
                  {machineNote ? ` · ${machineNote}` : ''}
                </p>
              </div>
              <button
                type="button"
                className={`exercise-check ${allExerciseDone ? 'done' : ''}`}
                aria-label={
                  allExerciseDone
                    ? `Desmarcar ${variant.nameEs}`
                    : `Marcar ${variant.nameEs} completado`
                }
                aria-pressed={allExerciseDone}
                onClick={() => handleToggleExerciseDone(slot, variant.id)}
              >
                {allExerciseDone && (
                  <span style={{ color: '#FFFDF9', display: 'grid' }}>
                    <IconCheck size={16} />
                  </span>
                )}
              </button>
            </div>

            {isExpanded && (
              <>
                <div className="row-between">
                  <span
                    className={`badge ${
                      advice.status === 'unlock_increase' ? 'badge-sage' : ''
                    }`}
                  >
                    {advice.badgeEs}
                  </span>
                  <button
                    id={`swap-active-exercise-${slot.slotOrder}`}
                    type="button"
                    className="btn-ghost"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
                    onClick={() => setOpenSwapSlot(isSwapOpen ? null : slot.slotOrder)}
                  >
                    <IconSwap size={16} />
                    <span>{isSwapOpen ? 'Cerrar' : 'Cambiar'}</span>
                  </button>
                </div>

                {isSwapOpen && (
                  <div className="swap-panel">
                    <button
                      type="button"
                      className={`swap-option-btn ${variant.id === slot.primaryVariant.id ? 'active' : ''}`}
                      onClick={() => handleSwapInSession(slot, slot.primaryVariant.id)}
                    >
                      <strong style={{ fontSize: 13 }}>{slot.primaryVariant.nameEs} (Titular)</strong>
                    </button>
                    {slot.swapVariants.map((sw) => (
                      <button
                        key={sw.id}
                        type="button"
                        className={`swap-option-btn ${variant.id === sw.id ? 'active' : ''}`}
                        onClick={() => handleSwapInSession(slot, sw.id)}
                      >
                        <strong style={{ fontSize: 13 }}>{sw.nameEs}</strong>
                      </button>
                    ))}
                  </div>
                )}

                <div id={`target-advisor-${variant.id}`} className="card-muted" style={{ fontSize: 12 }}>
                  {advice.previousSummaryEs && (
                    <div style={{ fontWeight: 600, marginBottom: 2 }}>
                      {advice.previousSummaryEs}
                    </div>
                  )}
                  <div style={{ color: 'var(--text-muted)' }}>{advice.messageEs}</div>
                  {warmupSteps.length > 0 && (
                    <div style={{ marginTop: 4, color: 'var(--text-muted)' }}>
                      Aprox.:{' '}
                      {warmupSteps
                        .map((st) => `${formatKgEs(st.weightKg)} × ${st.reps}`)
                        .join(' · ')}
                    </div>
                  )}
                </div>

                <div className="set-list">
                  {rows.map((row) => (
                    <div
                      key={row.id}
                      className={`set-row ${row.completed ? 'completed' : ''}`}
                      data-set-row={`${variant.id}-${row.setNumber}`}
                    >
                      <div className="row-between">
                        <div className="row-gap">
                          <span className="micro-label">Serie {row.setNumber}</span>
                          {row.isPr && <span className="badge badge-gold">Logro</span>}
                        </div>
                        <select
                          id={`set-type-${variant.id}-${row.setNumber}`}
                          aria-label={`Tipo de serie ${row.setNumber}`}
                          className="select"
                          style={{ minHeight: 32, padding: '2px 10px', width: 'auto', fontSize: 12 }}
                          value={row.setType}
                          onChange={(e) =>
                            updateSetRow(variant.id, row.setNumber, {
                              setType: e.target.value as SetType,
                            })
                          }
                        >
                          <option value="warmup">Aprox.</option>
                          <option value="working">Efectiva</option>
                          <option value="top">Top Set</option>
                          <option value="backoff">Back-off</option>
                        </select>
                      </div>

                      <div className="set-controls">
                        <div className="field">
                          <span className="field-label">Peso (kg)</span>
                          <div className="weight-stepper">
                            <button
                              id={`set-weight-dec-${variant.id}-${row.setNumber}`}
                              type="button"
                              aria-label="Bajar peso"
                              onClick={() =>
                                handleStepWeight(
                                  variant.id,
                                  row.setNumber,
                                  -(slot.incrementKg.min || 1.25)
                                )
                              }
                            >
                              −
                            </button>
                            <input
                              id={`set-weight-${variant.id}-${row.setNumber}`}
                              type="text"
                              inputMode="decimal"
                              placeholder="0"
                              value={row.weightText}
                              onChange={(e) =>
                                updateSetRow(variant.id, row.setNumber, {
                                  weightText: e.target.value,
                                })
                              }
                            />
                            <button
                              id={`set-weight-inc-${variant.id}-${row.setNumber}`}
                              type="button"
                              aria-label="Subir peso"
                              onClick={() =>
                                handleStepWeight(
                                  variant.id,
                                  row.setNumber,
                                  slot.incrementKg.min || 1.25
                                )
                              }
                            >
                              +
                            </button>
                          </div>
                        </div>

                        <div className="field">
                          <span className="field-label">Reps</span>
                          <input
                            id={`set-reps-${variant.id}-${row.setNumber}`}
                            type="number"
                            min={1}
                            max={100}
                            className="compact-input"
                            value={row.repsText}
                            onChange={(e) =>
                              updateSetRow(variant.id, row.setNumber, {
                                repsText: e.target.value,
                              })
                            }
                          />
                        </div>

                        <div className="field">
                          <span className="field-label">RIR</span>
                          <select
                            id={`set-rir-${variant.id}-${row.setNumber}`}
                            className="compact-input"
                            value={row.rir}
                            onChange={(e) =>
                              updateSetRow(variant.id, row.setNumber, {
                                rir: Number(e.target.value),
                              })
                            }
                          >
                            {[0, 1, 2, 3, 4].map((v) => (
                              <option key={v} value={v}>
                                {v}
                              </option>
                            ))}
                          </select>
                        </div>

                        <button
                          id={`set-complete-${variant.id}-${row.setNumber}`}
                          type="button"
                          className={`exercise-check ${row.completed ? 'done' : ''}`}
                          style={{ marginBottom: 7 }}
                          aria-label={
                            row.completed ? 'Serie completada' : 'Marcar serie completada'
                          }
                          aria-pressed={row.completed}
                          onClick={() => handleToggleComplete(slot, variant.id, row.setNumber)}
                        >
                          {row.completed && (
                            <span style={{ color: '#FFFDF9', display: 'grid' }}>
                              <IconCheck size={15} />
                            </span>
                          )}
                        </button>
                      </div>

                      {!isQuickMode && (
                        <input
                          id={`set-note-${variant.id}-${row.setNumber}`}
                          type="text"
                          className="input"
                          style={{ minHeight: 36, fontSize: 12, padding: '6px 12px' }}
                          placeholder="Nota breve opcional"
                          value={row.note}
                          onChange={(e) =>
                            updateSetRow(variant.id, row.setNumber, { note: e.target.value })
                          }
                        />
                      )}

                      {row.error && <div className="set-error-text">{row.error}</div>}
                    </div>
                  ))}
                </div>

                <div className="row-gap">
                  <button
                    id={`add-warmup-set-btn-${variant.id}`}
                    type="button"
                    className="chip"
                    onClick={() => handleAddSet(variant.id, 'warmup')}
                  >
                    + Aproximación
                  </button>
                  <button
                    id={`add-working-set-btn-${variant.id}`}
                    type="button"
                    className="chip"
                    onClick={() => handleAddSet(variant.id, 'working')}
                  >
                    + Serie efectiva
                  </button>
                </div>

                <div className="feedback-strip">
                  <div className="field">
                    <label className="field-label" htmlFor={`exercise-pump-${variant.id}`}>
                      Estímulo
                    </label>
                    <select
                      id={`exercise-pump-${variant.id}`}
                      className="select"
                      style={{ minHeight: 38, fontSize: 13 }}
                      value={fb.pumpScore ?? 2}
                      onChange={(e) =>
                        handleFeedbackChange(variant.id, slot.slotOrder, {
                          pumpScore: Number(e.target.value) as 1 | 2 | 3,
                        })
                      }
                    >
                      <option value={1}>Suave</option>
                      <option value={2}>Bueno</option>
                      <option value={3}>Muy bueno</option>
                    </select>
                  </div>
                  <div className="field">
                    <label className="field-label" htmlFor={`exercise-joint-${variant.id}`}>
                      Confort
                    </label>
                    <select
                      id={`exercise-joint-${variant.id}`}
                      className="select"
                      style={{ minHeight: 38, fontSize: 13 }}
                      value={fb.jointComfort}
                      onChange={(e) =>
                        handleFeedbackChange(variant.id, slot.slotOrder, {
                          jointComfort: e.target.value as JointComfort,
                        })
                      }
                    >
                      <option value="green">Cómodo</option>
                      <option value="yellow">Tensión leve</option>
                      <option value="red">Molestia</option>
                    </select>
                  </div>
                </div>
                <input
                  id={`exercise-note-${variant.id}`}
                  type="text"
                  className="input"
                  style={{ minHeight: 38, fontSize: 13 }}
                  placeholder="Sensación en este ejercicio (opcional)"
                  value={fb.note ?? ''}
                  onChange={(e) =>
                    handleFeedbackChange(variant.id, slot.slotOrder, { note: e.target.value })
                  }
                />
              </>
            )}
          </article>
        );
      })}

      {/* Cierre de sesión */}
      <div className="card">
        <h2 className="card-title">Cómo te sentiste hoy</h2>
        <div className="grid-2">
          <div className="field">
            <label className="field-label" htmlFor="session-rpe-input">
              Esfuerzo (1–10): <span className="tabular">{sessionRpe}</span>
            </label>
            <input
              id="session-rpe-input"
              type="range"
              min={1}
              max={10}
              step={1}
              value={sessionRpe}
              onChange={(e) => setSessionRpe(Number(e.target.value))}
            />
          </div>
          <div className="field">
            <label className="field-label" htmlFor="session-feeling-select">
              Sensación
            </label>
            <select
              id="session-feeling-select"
              className="select"
              value={sessionFeeling}
              onChange={(e) => setSessionFeeling(e.target.value as SessionFeeling)}
            >
              <option value="great">Estupenda</option>
              <option value="good">Tranquila y bien</option>
              <option value="heavy">Pesada</option>
              <option value="discomfort">Con molestia</option>
            </select>
          </div>
        </div>
        <div className="field">
          <label className="field-label" htmlFor="session-notes-input">
            Notas del día
          </label>
          <textarea
            id="session-notes-input"
            className="textarea"
            placeholder="Un recuerdo breve de la sesión..."
            value={sessionNotes}
            onChange={(e) => setSessionNotes(e.target.value)}
          />
        </div>
      </div>

      <RestTimerBar
        endsAtMs={restEndsAtMs}
        onAdd30={() => setRestEndsAtMs((curr) => (curr ? curr + 30_000 : Date.now() + 30_000))}
        onSkip={() => setRestEndsAtMs(null)}
      />

      {/* Botón principal fijo encima de BottomNav */}
      <div className="sticky-finish-bar">
        <button
          id="finish-workout-btn"
          type="button"
          className="btn btn-primary btn-full"
          style={{ boxShadow: 'var(--shadow-card)' }}
          onClick={handleFinishSession}
        >
          Terminar entrenamiento
        </button>
      </div>
    </section>
  );
};
