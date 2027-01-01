import type {
  AthleteProfile,
  DayCode,
  JointFlag,
  LoggingMode,
  QuestionnaireAnswer,
  RoutineProgram,
} from '../types/models';
import { parseLocaleDecimal } from './decimalParser';

const DAY_INDEX: Record<string, number> = {
  L: 0,
  M: 1,
  X: 2,
  J: 3,
  V: 4,
  S: 5,
  D: 6,
};

const WEEKDAY_LABEL: Record<string, string> = {
  L: 'Lunes',
  M: 'Martes',
  X: 'Miércoles',
  J: 'Jueves',
  V: 'Viernes',
  S: 'Sábado',
  D: 'Domingo',
};

function getAnswer(answers: QuestionnaireAnswer[], id: string): QuestionnaireAnswer | undefined {
  return answers.find((a) => a.questionId === id);
}

/**
 * Ordena los 4 días preferidos asegurando máxima separación entre LEGS_A y LEGS_B (≥48h si es posible).
 */
export function buildScheduleMapping(preferredDays: string[]): {
  dayOrder: DayCode[];
  recommendedMapping: Array<{ weekday: string; dayCode: DayCode }>;
} {
  const validDays = preferredDays
    .filter((d) => d in DAY_INDEX)
    .sort((a, b) => DAY_INDEX[a] - DAY_INDEX[b]);
  const chosen = validDays.length === 4 ? validDays : ['L', 'M', 'J', 'V'];

  const gapFirstToLast = DAY_INDEX[chosen[3]] - DAY_INDEX[chosen[0]];
  const dayOrder: DayCode[] =
    gapFirstToLast >= 3
      ? ['LEGS_A', 'PUSH', 'PULL', 'LEGS_B']
      : ['PUSH', 'LEGS_A', 'PULL', 'LEGS_B'];

  return {
    dayOrder,
    recommendedMapping: chosen.map((d, idx) => ({
      weekday: WEEKDAY_LABEL[d] ?? d,
      dayCode: dayOrder[idx],
    })),
  };
}

/**
 * Traduce de forma determinista las respuestas Q01–Q14 en el AthleteProfile y sus adaptaciones activas.
 */
export function deriveAthleteProfile(
  answers: QuestionnaireAnswer[],
  routine: RoutineProgram
): AthleteProfile {
  const activeAdaptations: string[] = [];
  const recommendedSlotSwaps: Record<string, string> = {};

  // Q01: Sede y franja horaria
  const q01 = getAnswer(answers, 'Q01')?.value;
  let branch = 'Conker / Conquer';
  let timeSlot = 'Tarde';
  if (typeof q01 === 'object' && q01 !== null && !Array.isArray(q01)) {
    branch = String(q01.branch ?? branch);
    timeSlot = String(q01.timeSlot ?? timeSlot);
  } else if (typeof q01 === 'string' && q01.trim()) {
    branch = q01.trim();
  }
  const peakHoursMode =
    timeSlot.toLowerCase().includes('punta') || timeSlot.includes('17') || timeSlot.includes('21');
  if (peakHoursMode) {
    activeAdaptations.push(
      'Modo Hora Punta activo (17–21 h): se destacan los botones rápidos "Máquina ocupada → Cambiar".'
    );
  }

  // Q02: 4 días preferidos
  const q02 = getAnswer(answers, 'Q02')?.value;
  const preferredDays = Array.isArray(q02) && q02.length > 0 ? q02 : ['L', 'M', 'J', 'V'];
  const { dayOrder, recommendedMapping } = buildScheduleMapping(preferredDays);
  activeAdaptations.push(
    `Calendario semanal optimizado (${recommendedMapping
      .map((m) => `${m.weekday.slice(0, 3)}: ${m.dayCode === 'LEGS_A' ? 'Pierna A' : m.dayCode === 'LEGS_B' ? 'Pierna B' : m.dayCode === 'PUSH' ? 'Push' : 'Pull'}`)
      .join(' · ')}) garantizando recuperación entre piernas.`
  );

  // Q03: Tiempo máximo
  const q03 = String(getAnswer(answers, 'Q03')?.value ?? '60');
  const maxSessionMin = Number.isFinite(Number(q03)) ? Number(q03) : 60;
  if (maxSessionMin <= 45) {
    activeAdaptations.push(
      'Modo compacto 45 min: prioriza descansos ágiles (60 s en accesorios) y agrupa los 2 últimos analíticos si vas justa de tiempo.'
    );
  }

  // Q04: Experiencia
  const q04 = String(getAnswer(answers, 'Q04')?.value ?? '5-6');
  const trainingAgeMonths = q04 === '3-4' ? 4 : q04 === '6+' ? 8 : 5;

  // Q05: Familiaridad con RIR
  const q05Raw = Number(getAnswer(answers, 'Q05')?.value ?? 2);
  const rirFamiliarityLevel = (
    q05Raw >= 1 && q05Raw <= 4 ? Math.round(q05Raw) : 2
  ) as 1 | 2 | 3 | 4;
  const showRirHelper = rirFamiliarityLevel <= 2;
  if (showRirHelper) {
    activeAdaptations.push(
      'Guía visual de RIR activada: te mostraremos pistas claras para calcular cuántas reps te quedan en recámara.'
    );
  }

  // Q06: Pesos iniciales opcionales
  const q06 = getAnswer(answers, 'Q06')?.value;
  const baselineWeights: Record<string, { weightKg: number; reps: number }> = {};
  if (typeof q06 === 'object' && q06 !== null && !Array.isArray(q06)) {
    for (const [key, raw] of Object.entries(q06)) {
      const parsed = parseLocaleDecimal(String(raw ?? ''));
      if (parsed.ok && parsed.value !== undefined && parsed.value > 0) {
        baselineWeights[key] = { weightKg: parsed.value, reps: 10 };
      }
    }
  }
  const calibrationModeWeek1 = Object.keys(baselineWeights).length === 0;
  if (calibrationModeWeek1) {
    activeAdaptations.push(
      'Semana 1 de Calibración: te guiaremos para descubrir tu peso de trabajo a RIR 2 sin prisas.'
    );
  } else {
    activeAdaptations.push(
      `Referencias iniciales guardadas para ${Object.keys(baselineWeights).length} ejercicio(s) clave.`
    );
  }

  // Q07: Objetivos
  const q07 = getAnswer(answers, 'Q07')?.value;
  const primaryGoals = Array.isArray(q07) ? q07 : ['tono_masa'];

  // Q08: Músculos prioritarios
  const q08 = getAnswer(answers, 'Q08')?.value;
  const priorityMuscles = Array.isArray(q08) ? q08 : ['gluteo', 'cuadriceps'];
  if (priorityMuscles.length > 0 && !priorityMuscles.includes('equilibrado')) {
    activeAdaptations.push(
      `Músculos prioritarios: ${priorityMuscles.join(', ')} (destacados en tus revisiones de volumen semanal).`
    );
  }

  // Q09: Salud articular (reglas de seguridad)
  const q09Ans = getAnswer(answers, 'Q09');
  const q09Areas = Array.isArray(q09Ans?.value)
    ? q09Ans.value.filter((v) => v !== 'ninguna')
    : [];
  const jointFlags: JointFlag[] = q09Areas.map((area) => ({
    area,
    severity: 'mild',
    notes: q09Ans?.note,
  }));

  if (q09Areas.includes('lumbar')) {
    recommendedSlotSwaps['2A'] = 'belt-squat-maquina';
    recommendedSlotSwaps['1D'] = 'hip-thrust-maquina';
    recommendedSlotSwaps['2D'] = 'rdl-multipower';
    activeAdaptations.push(
      'Protección lumbar activa: se prioriza Hip Thrust en máquina, Belt Squat / Prensa y Remo con apoyo en pecho.'
    );
  }
  if (q09Areas.includes('rodillas')) {
    recommendedSlotSwaps['1A'] = 'sentadilla-multipower-adelantada';
    recommendedSlotSwaps['3A'] = 'prensa-unilateral';
    activeAdaptations.push(
      'Protección de rodillas activa: tempo controlado 3-1-1-0, calienta isquios antes de Hack/Prensa y prioriza variantes estables.'
    );
  }
  if (q09Areas.includes('hombros')) {
    recommendedSlotSwaps['1B'] = 'press-inclinado-convergente-maquina';
    recommendedSlotSwaps['2B'] = 'press-hombro-mancuernas-75';
    activeAdaptations.push(
      'Protección de hombros activa: se prioriza agarre neutro/convergente y banco a 30° en lugar de empuje vertical cerrado.'
    );
  }

  // Q10: Material preferido
  const q10 = getAnswer(answers, 'Q10')?.value;
  const equipmentPreference = Array.isArray(q10) ? q10 : ['maquinas', 'poleas'];

  // Q11: Favoritos y evitados
  const q11Ans = getAnswer(answers, 'Q11');
  const favorites: string[] = [];
  const disliked: string[] = [];
  if (typeof q11Ans?.value === 'object' && q11Ans.value !== null && !Array.isArray(q11Ans.value)) {
    for (const [exerciseId, pref] of Object.entries(q11Ans.value)) {
      if (pref === 'like') favorites.push(exerciseId);
      if (pref === 'dislike') {
        disliked.push(exerciseId);
        // Sugerir primera alternativa automática para ese ejercicio en la rutina
        for (const day of routine.days) {
          for (const slot of day.exercises) {
            if (slot.primaryVariant.id === exerciseId && slot.swapVariants.length > 0) {
              recommendedSlotSwaps[slot.slotOrder] = slot.swapVariants[0].id;
            }
          }
        }
      }
    }
  }
  if (disliked.length > 0) {
    activeAdaptations.push(
      `Sustitución por preferencias: se proponen alternativas automáticas para ${disliked.length} ejercicio(s) marcados para evitar.`
    );
  }

  // Q12: Línea base de recuperación
  const q12 = getAnswer(answers, 'Q12')?.value;
  const sleepHours =
    typeof q12 === 'object' && q12 !== null && !Array.isArray(q12)
      ? Number(q12.sleepHours ?? 7.5)
      : 7.5;
  const stressLevel =
    typeof q12 === 'object' && q12 !== null && !Array.isArray(q12)
      ? Number(q12.stressLevel ?? 3)
      : 3;
  const dailyActivity =
    typeof q12 === 'object' && q12 !== null && !Array.isArray(q12)
      ? String(q12.dailyActivity ?? 'mixta')
      : 'mixta';

  // Q13: Etiqueta discreta del ciclo
  const q13 = getAnswer(answers, 'Q13')?.value;
  const enableCycleTag = q13 === true || q13 === 'true';
  if (enableCycleTag) {
    activeAdaptations.push('Etiqueta opcional de fase del ciclo habilitada en el check-in diario.');
  }

  // Q14: Densidad de registro
  const q14 = String(getAnswer(answers, 'Q14')?.value ?? 'detailed');
  const loggingMode: LoggingMode = q14 === 'quick' ? 'quick' : 'detailed';
  activeAdaptations.push(
    loggingMode === 'quick'
      ? 'Modo de registro Rápido: interfaz simplificada para anotar peso, reps y RIR en 3 toques.'
      : 'Modo de registro Detallado: notas por serie, claves técnicas y temporizador visible.'
  );

  return {
    athleteId: 'silvia',
    updatedAt: new Date().toISOString(),
    gymFacility: {
      name: 'Conker / Conquer FitClub',
      branch,
      timeSlot,
      peakHoursMode,
    },
    schedule: {
      daysPerWeek: 4,
      preferredDays,
      dayOrder,
      recommendedMapping,
      maxSessionMin,
    },
    trainingAgeMonths,
    rirFamiliarityLevel,
    showRirHelper,
    calibrationModeWeek1,
    baselineWeights,
    primaryGoals,
    priorityMuscles,
    jointFlags,
    equipmentPreference,
    exercisePreferences: {
      favorites,
      disliked,
      notes: q11Ans?.note,
    },
    recoveryBaseline: {
      sleepHours: Number.isFinite(sleepHours) ? sleepHours : 7.5,
      stressLevel: Number.isFinite(stressLevel) ? stressLevel : 3,
      dailyActivity,
    },
    uiPreferences: {
      loggingMode,
      enableCycleTag,
    },
    activeAdaptations,
    recommendedSlotSwaps,
  };
}
