import type {
  DailyCheckInLog,
  RoutineExerciseSlot,
  SetLogEntry,
  SetType,
} from '../types/models';

export interface E1RMResult {
  value: number | undefined;
  highRepWarning: boolean;
}

/**
 * Epley ajustado por RIR: weight * (1 + (reps + rir) / 30).
 * Excluye calentamiento y peso corporal (0 kg); marca advertencia si reps > 12.
 */
export function calculateAdjustedE1RM(
  weightKg: number,
  reps: number,
  rir = 0,
  setType: SetType = 'working'
): E1RMResult {
  if (setType === 'warmup' || !Number.isFinite(weightKg) || weightKg <= 0 || reps < 1) {
    return { value: undefined, highRepWarning: false };
  }
  const safeRir = Math.max(0, Math.min(4, Number.isFinite(rir) ? rir : 0));
  const raw = weightKg * (1 + (reps + safeRir) / 30);
  return {
    value: Math.round(raw * 10) / 10,
    highRepWarning: reps > 12,
  };
}

export interface WarmupRampStep {
  labelEs: string;
  weightKg: number;
  reps: string;
  rirLabelEs: string;
}

function roundToNearest(value: number, step = 2.5): number {
  return Math.max(0, Math.round(value / step) * step);
}

/**
 * Calcula series de aproximación sin fatiga a partir del peso efectivo previsto.
 */
export function calculateWarmupRamp(
  targetWeightKg: number,
  isHeavyLowerCompound = false
): WarmupRampStep[] {
  if (!Number.isFinite(targetWeightKg) || targetWeightKg <= 0) {
    return [];
  }
  const steps: WarmupRampStep[] = [
    {
      labelEs: 'Aprox. 1 (50%)',
      weightKg: roundToNearest(targetWeightKg * 0.5, 2.5),
      reps: '8–10',
      rirLabelEs: 'RIR 5+',
    },
    {
      labelEs: 'Aprox. 2 (75%)',
      weightKg: roundToNearest(targetWeightKg * 0.75, 2.5),
      reps: '4–5',
      rirLabelEs: 'RIR 4+',
    },
  ];
  if (isHeavyLowerCompound && targetWeightKg >= 40) {
    steps.push({
      labelEs: 'Aprox. 3 (90%)',
      weightKg: roundToNearest(targetWeightKg * 0.9, 2.5),
      reps: '1–2',
      rirLabelEs: 'Activar SNC',
    });
  }
  return steps;
}

export interface DoubleProgressionAdvice {
  status: 'calibrate' | 'unlock_increase' | 'hold_add_reps' | 'autoregulate_low_energy';
  badgeEs: string;
  messageEs: string;
  suggestedWeightKg?: number;
  previousSummaryEs?: string;
}

/**
 * Evalúa la regla de Doble Progresión + RIR y la autorregulación por baja energía/sueño.
 */
export function evaluateDoubleProgression(
  slot: RoutineExerciseSlot,
  previousWorkingSets: SetLogEntry[],
  todayCheckIn?: DailyCheckInLog | null,
  baselineWeightKg?: number
): DoubleProgressionAdvice {
  const validPrev = previousWorkingSets
    .filter((s) => s.setType !== 'warmup' && s.completed)
    .sort((a, b) => a.setNumber - b.setNumber);

  const isLowReadiness =
    Boolean(todayCheckIn) &&
    ((todayCheckIn?.energyLevel ?? 5) <= 2 || (todayCheckIn?.sleepQuality ?? 5) <= 2);

  if (validPrev.length === 0) {
    return {
      status: 'calibrate',
      badgeEs: baselineWeightKg ? 'Referencia inicial' : 'Semana de calibración',
      messageEs: baselineWeightKg
        ? `Empieza cerca de ${baselineWeightKg} kg buscando ${slot.workingSets[0].repMin}–${slot.workingSets[0].repMax} reps a RIR ${slot.workingSets[0].targetRir}.`
        : `Encuentra hoy un peso limpio para ${slot.workingSets[0].repMin}–${slot.workingSets[0].repMax} reps quedándote a RIR ${slot.workingSets[0].targetRir}.`,
      suggestedWeightKg: baselineWeightKg,
    };
  }

  const maxPrevWeight = Math.max(...validPrev.map((s) => s.weightKg));
  const repsList = validPrev.map((s) => s.reps).join(', ');
  const avgRir =
    validPrev.reduce((sum, s) => sum + (s.rir ?? 2), 0) / Math.max(1, validPrev.length);
  const previousSummaryEs = `Última vez: ${maxPrevWeight} kg × ${repsList} (RIR medio ${avgRir.toFixed(1)})`;

  if (isLowReadiness) {
    const conservativeWeight = roundToNearest(maxPrevWeight * 0.925, slot.incrementKg.min || 1.25);
    return {
      status: 'autoregulate_low_energy',
      badgeEs: 'Día suave · Autorregulación',
      messageEs: `Hoy tu energía o sueño está bajo. Prioriza técnica y RIR 2–3; mantener ${conservativeWeight}–${maxPrevWeight} kg cuenta como sesión exitosa.`,
      suggestedWeightKg: conservativeWeight,
      previousSummaryEs,
    };
  }

  const requiredSets = slot.workingSets.length;
  const allSetsLogged = validPrev.length >= requiredSets;
  const allHitTop =
    allSetsLogged &&
    slot.workingSets.every((target, idx) => {
      const logged = validPrev[idx];
      if (!logged) return false;
      return (
        logged.reps >= target.repMax &&
        logged.weightKg >= maxPrevWeight &&
        logged.rir <= target.targetRir + 1
      );
    });

  if (allHitTop) {
    const nextWeight = Math.round((maxPrevWeight + slot.incrementKg.min) * 100) / 100;
    const isLargeJump = maxPrevWeight > 0 && slot.incrementKg.min / maxPrevWeight > 0.18;
    if (isLargeJump) {
      return {
        status: 'hold_add_reps',
        badgeEs: 'Micro-salto inteligente',
        messageEs: `Completaste el rango alto con ${maxPrevWeight} kg. Como subir a ${nextWeight} kg es un salto grande (>18%), intenta sumar +2 reps extra antes de cambiar de mancuerna.`,
        suggestedWeightKg: maxPrevWeight,
        previousSummaryEs,
      };
    }
    return {
      status: 'unlock_increase',
      badgeEs: '¡Subida desbloqueada!',
      messageEs: `Completaste el tope del rango en todas las series. Hoy prueba ${nextWeight} kg buscando ${slot.workingSets[0].repMin} reps con técnica limpia.`,
      suggestedWeightKg: nextWeight,
      previousSummaryEs,
    };
  }

  return {
    status: 'hold_add_reps',
    badgeEs: 'Mantener y sumar reps',
    messageEs: `Mantén ${maxPrevWeight} kg e intenta ganar +1 rep en alguna serie sin perder el RIR objetivo.`,
    suggestedWeightKg: maxPrevWeight,
    previousSummaryEs,
  };
}

/**
 * Comprueba si una serie efectiva marca récord personal (peso máximo, reps a ese peso o e1RM).
 */
export function detectSetPR(
  candidate: {
    weightKg: number;
    reps: number;
    rir: number;
    setType: SetType;
    exerciseId: string;
  },
  historicalWorkingSets: SetLogEntry[]
): boolean {
  if (candidate.setType === 'warmup' || !candidate.reps || candidate.reps <= 0) {
    return false;
  }
  const sameExercise = historicalWorkingSets.filter(
    (s) => s.exerciseId === candidate.exerciseId && s.setType !== 'warmup' && s.completed
  );
  if (sameExercise.length === 0) {
    return candidate.weightKg > 0 || candidate.reps > 0;
  }

  const maxPrevWeight = Math.max(...sameExercise.map((s) => s.weightKg));
  if (candidate.weightKg > maxPrevWeight) return true;

  const sameWeightMaxReps = Math.max(
    0,
    ...sameExercise
      .filter((s) => s.weightKg === candidate.weightKg)
      .map((s) => s.reps)
  );
  if (sameWeightMaxReps > 0 && candidate.reps > sameWeightMaxReps) return true;

  const candE1rm = calculateAdjustedE1RM(
    candidate.weightKg,
    candidate.reps,
    candidate.rir,
    candidate.setType
  ).value;
  const maxPrevE1rm = Math.max(
    0,
    ...sameExercise.map(
      (s) => s.estimated1RmKg ?? calculateAdjustedE1RM(s.weightKg, s.reps, s.rir, s.setType).value ?? 0
    )
  );
  return Boolean(candE1rm && candE1rm > maxPrevE1rm + 0.1);
}
