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
  const [restEndsAtMs, setRestEndsAtMs] = useState<number | null>(null);
  const [savedBanner, setSavedBanner] = useState<string | null>(null);

  useEffect(() => {
    if (initialDayCode && !activeSessionId) {
      setSelectedDayCode(initialDayCode);
    }
  }, [initialDayCode, activeSessionId]);

  const currentDay = routine.days.find((d) => d.dayCode === selectedDayCode) ?? routine.days[0];
  const todayCheckIn = dailyCheckIns.find((c) => c.date === sessionDate) ?? null;
  const isQuickMode = profile?.uiPreferences.loggingMode === 'quick';
  const showRirHelper = profile?.showRirHelper ?? true;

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
      advice.suggestedWeightKg !== undefined ? String(advice.suggestedWeightKg).replace('.', ',') : '';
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

    for (const slot of currentDay.exercises) {
      const chosenId =
        activeSlotSwaps[slot.slotOrder] ??
        profile?.recommendedSlotSwaps[slot.slotOrder] ??
        slot.primaryVariant.id;
      const variant = resolveActiveVariant(slot, chosenId);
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
        if (!row.completed && !options?.markCompleted) continue;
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
            ? { ...r, error: 'Introduce un número entero de repeticiones (≥1).' }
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
    setSavedBanner(
      `Sesión de ${currentDay.shortTitleEs} (${sessionDate}) guardada en tu histórico. ¡Gran trabajo hoy!`
    );
  };

  return (
    <section aria-labelledby="workout-heading" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="page-header">
        <h1 id="workout-heading" className="page-title">
          Entrenamiento de Hoy
        </h1>
        <p className="page-subtitle">
          Consulta tu objetivo de hoy, registra pesos (admite coma decimal, ej. 42,5) y guarda cómo
          te has encontrado.
        </p>
      </div>

      {!hasOnboardingSubmission && (
        <div className="banner accent">
          <strong>Personaliza tu rutina en 4 minutos</strong>
          <p style={{ margin: 0 }}>
            Completa el Test Inicial para activar sustituciones por molestias, guía visual de RIR y
            orden óptimo de tus 4 días.
          </p>
          <button
            id="open-onboarding-cta"
            type="button"
            className="btn btn-primary btn-sm"
            onClick={onOpenOnboarding}
          >
            Hacer Test Inicial
          </button>
        </div>
      )}

      {savedBanner && (
        <div id="workout-saved-banner" className="banner success" role="status">
          <strong>Sesión completada</strong>
          <span>{savedBanner}</span>
        </div>
      )}

      <div className="card">
        <div className="grid-2">
          <div className="field">
            <label className="field-label" htmlFor="workout-day-select">
              Día de rutina
            </label>
            <select
              id="workout-day-select"
              className="select"
              value={selectedDayCode}
              disabled={Boolean(activeSessionId)}
              onChange={(e) => setSelectedDayCode(e.target.value as DayCode)}
            >
              {routine.days.map((d) => (
                <option key={d.dayCode} value={d.dayCode}>
                  {d.shortTitleEs} · {d.order}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label className="field-label" htmlFor="workout-date-input">
              Fecha de la sesión
            </label>
            <input
              id="workout-date-input"
              type="date"
              className="input tabular"
              value={sessionDate}
              onChange={(e) => setSessionDate(e.target.value)}
            />
          </div>
        </div>
        {!activeSessionId ? (
          <button
            id="start-workout-btn"
            type="button"
            className="btn btn-primary btn-full"
            onClick={handleStartSession}
          >
            Empezar {currentDay.shortTitleEs}
          </button>
        ) : (
          <div className="row-between">
            <span className="badge badge-success">Sesión en curso</span>
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              onClick={() => {
                setActiveSessionId(null);
                setRestEndsAtMs(null);
              }}
            >
              Cambiar día
            </button>
          </div>
        )}
      </div>

      <DailyCheckInCard
        checkIns={dailyCheckIns}
        enableCycleTag={profile?.uiPreferences.enableCycleTag ?? false}
        onSave={onSaveDailyCheckIn}
      />

      {activeSessionId && (
        <>
          {showRirHelper && (
            <div className="banner info">
              <strong>Guía rápida de RIR (Repeticiones en Recámara):</strong>{' '}
              <span>
                RIR 2 = podrías hacer 2 más con buena técnica · RIR 1 = solo te queda 1 · RIR 0 =
                límite técnico limpio.
              </span>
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
            const fb = exerciseFeedback[variant.id] ?? {
              exerciseId: variant.id,
              slotOrder: slot.slotOrder,
              jointComfort: 'green' as JointComfort,
            };
            const machineNote = machineSettings[variant.id]?.note;
            const isSwapOpen = openSwapSlot === slot.slotOrder;

            return (
              <article
                key={slot.slotOrder}
                className="card"
                data-logger-exercise-id={variant.id}
              >
                <div className="row-between" style={{ alignItems: 'flex-start' }}>
                  <div style={{ flex: 1 }}>
                    <div className="row-gap" style={{ marginBottom: 4 }}>
                      <span className="badge badge-primary tabular">{slot.slotOrder}</span>
                      <span
                        className={`badge ${
                          advice.status === 'unlock_increase'
                            ? 'badge-success'
                            : advice.status === 'autoregulate_low_energy'
                              ? 'badge-warning'
                              : 'badge-neutral'
                        }`}
                      >
                        {advice.badgeEs}
                      </span>
                    </div>
                    <h2 className="card-title">{variant.nameEs}</h2>
                    <p className="card-subtitle">
                      {slot.workingSets[0].repMin}–{slot.workingSets[0].repMax} reps · RIR{' '}
                      {slot.workingSets[0].targetRir} · Descanso {slot.restSeconds} s
                      {machineNote ? ` · Ajuste: ${machineNote}` : ''}
                    </p>
                  </div>
                  <button
                    id={`swap-active-exercise-${slot.slotOrder}`}
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setOpenSwapSlot(isSwapOpen ? null : slot.slotOrder)}
                  >
                    {isSwapOpen ? 'Cerrar' : 'Cambiar'}
                  </button>
                </div>

                {isSwapOpen && (
                  <div className="swap-panel">
                    <button
                      type="button"
                      className={`swap-option-btn ${variant.id === slot.primaryVariant.id ? 'active' : ''}`}
                      onClick={() => handleSwapInSession(slot, slot.primaryVariant.id)}
                    >
                      <strong>{slot.primaryVariant.nameEs} (Titular)</strong>
                    </button>
                    {slot.swapVariants.map((sw) => (
                      <button
                        key={sw.id}
                        type="button"
                        className={`swap-option-btn ${variant.id === sw.id ? 'active' : ''}`}
                        onClick={() => handleSwapInSession(slot, sw.id)}
                      >
                        <strong>{sw.nameEs}</strong>
                      </button>
                    ))}
                  </div>
                )}

                <div
                  id={`target-advisor-${variant.id}`}
                  className="card-muted"
                  style={{ fontSize: 12, lineHeight: 1.45 }}
                >
                  {advice.previousSummaryEs && (
                    <div style={{ fontWeight: 700, marginBottom: 2 }}>
                      {advice.previousSummaryEs}
                    </div>
                  )}
                  <div>{advice.messageEs}</div>
                  {warmupSteps.length > 0 && (
                    <div style={{ marginTop: 4, color: 'var(--text-muted)' }}>
                      Aprox. sugeridas:{' '}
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
                      <div className="set-row-top">
                        <div className="row-gap">
                          <span className="set-index-label tabular">Serie {row.setNumber}</span>
                          {row.isPr && <span className="badge badge-success">PR</span>}
                        </div>
                        <select
                          id={`set-type-${variant.id}-${row.setNumber}`}
                          aria-label={`Tipo de serie ${row.setNumber}`}
                          className="select"
                          style={{ minHeight: 32, padding: '2px 8px', width: 'auto', fontSize: 12 }}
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
                          className={`set-check-btn ${row.completed ? 'done' : ''}`}
                          aria-label={
                            row.completed ? 'Serie completada' : 'Marcar serie completada'
                          }
                          aria-pressed={row.completed}
                          onClick={() => handleToggleComplete(slot, variant.id, row.setNumber)}
                        >
                          ✓
                        </button>
                      </div>

                      {!isQuickMode && (
                        <input
                          id={`set-note-${variant.id}-${row.setNumber}`}
                          type="text"
                          className="input"
                          style={{ minHeight: 34, fontSize: 12, padding: '6px 10px' }}
                          placeholder="Nota rápida (ej. técnica limpia, costó cerrar)"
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
                    className="btn btn-secondary btn-sm"
                    onClick={() => handleAddSet(variant.id, 'warmup')}
                  >
                    + Aprox.
                  </button>
                  <button
                    id={`add-working-set-btn-${variant.id}`}
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => handleAddSet(variant.id, 'working')}
                  >
                    + Serie efectiva
                  </button>
                </div>

                <div className="feedback-strip">
                  <div className="field">
                    <label className="field-label" htmlFor={`exercise-pump-${variant.id}`}>
                      Bombeo / Estímulo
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
                      <option value={1}>Flojo</option>
                      <option value={2}>Bueno</option>
                      <option value={3}>Muy bueno</option>
                    </select>
                  </div>
                  <div className="field">
                    <label className="field-label" htmlFor={`exercise-joint-${variant.id}`}>
                      Confort articular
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
                      <option value="green">Sin molestia</option>
                      <option value="yellow">Ligera tensión</option>
                      <option value="red">Molestia</option>
                    </select>
                  </div>
                </div>
                <input
                  id={`exercise-note-${variant.id}`}
                  type="text"
                  className="input"
                  style={{ minHeight: 38, fontSize: 13 }}
                  placeholder="Feedback del ejercicio (opcional)"
                  value={fb.note ?? ''}
                  onChange={(e) =>
                    handleFeedbackChange(variant.id, slot.slotOrder, { note: e.target.value })
                  }
                />
              </article>
            );
          })}

          <div className="card">
            <h2 className="card-title">Cierre y sensaciones del entreno</h2>
            <div className="grid-2">
              <div className="field">
                <label className="field-label" htmlFor="session-rpe-input">
                  Esfuerzo global RPE (1–10): <span className="tabular">{sessionRpe}</span>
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
                  Sensación final
                </label>
                <select
                  id="session-feeling-select"
                  className="select"
                  value={sessionFeeling}
                  onChange={(e) => setSessionFeeling(e.target.value as SessionFeeling)}
                >
                  <option value="great">Genial</option>
                  <option value="good">Cumplido / Bien</option>
                  <option value="heavy">Pesado</option>
                  <option value="discomfort">Con molestia</option>
                </select>
              </div>
            </div>
            <div className="field">
              <label className="field-label" htmlFor="session-notes-input">
                Notas del entrenamiento
              </label>
              <textarea
                id="session-notes-input"
                className="textarea"
                placeholder="¿Cómo te sentiste hoy en general?"
                value={sessionNotes}
                onChange={(e) => setSessionNotes(e.target.value)}
              />
            </div>
            <button
              id="finish-workout-btn"
              type="button"
              className="btn btn-success btn-full"
              onClick={handleFinishSession}
            >
              Guardar entrenamiento completo
            </button>
          </div>
        </>
      )}

      <RestTimerBar
        endsAtMs={restEndsAtMs}
        onAdd30={() => setRestEndsAtMs((curr) => (curr ? curr + 30_000 : Date.now() + 30_000))}
        onSkip={() => setRestEndsAtMs(null)}
      />
    </section>
  );
};
