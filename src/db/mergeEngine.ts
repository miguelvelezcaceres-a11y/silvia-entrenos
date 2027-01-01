import type {
  AIInsightsBundle,
  AthleteProfile,
  DailyCheckInLog,
  MachineSettingRecord,
  QuestionnaireSubmission,
  SilviaHistoricalBackup,
  WorkoutSessionLog,
} from '../types/models';

interface TimestampedEntity {
  id: string;
  updatedAt?: string;
}

/**
 * Fusiona dos listas por ID eligiendo siempre el registro con `updatedAt` más reciente.
 * Nunca elimina registros locales.
 */
export function mergeByIdAndUpdatedAt<T extends TimestampedEntity>(
  localItems: T[],
  incomingItems: T[]
): { merged: T[]; addedCount: number; updatedCount: number } {
  const map = new Map<string, T>();
  for (const item of localItems) {
    map.set(item.id, item);
  }

  let addedCount = 0;
  let updatedCount = 0;

  for (const inc of incomingItems) {
    const existing = map.get(inc.id);
    if (!existing) {
      map.set(inc.id, inc);
      addedCount += 1;
      continue;
    }
    const existingTs = existing.updatedAt ? Date.parse(existing.updatedAt) : 0;
    const incomingTs = inc.updatedAt ? Date.parse(inc.updatedAt) : 0;
    if (incomingTs > existingTs) {
      map.set(inc.id, inc);
      updatedCount += 1;
    }
  }

  return {
    merged: Array.from(map.values()),
    addedCount,
    updatedCount,
  };
}

export interface MergeResultSummary {
  workoutSessions: WorkoutSessionLog[];
  dailyCheckIns: DailyCheckInLog[];
  questionnaireSubmissions: QuestionnaireSubmission[];
  machineSettings: Record<string, MachineSettingRecord>;
  athleteProfile: AthleteProfile | null;
  customAiInsights: AIInsightsBundle[];
  stats: {
    sessionsAdded: number;
    sessionsUpdated: number;
    checkInsAdded: number;
    submissionsAdded: number;
    insightsAdded: number;
  };
}

/**
 * Fusión idempotente y no destructiva de un respaldo externo (history-seed.json o backup importado)
 * sobre el estado local actual. Nunca sobrescribe sesiones locales más recientes.
 */
export function mergeHistoricalBackup(
  local: {
    athleteProfile: AthleteProfile | null;
    workoutSessions: WorkoutSessionLog[];
    dailyCheckIns: DailyCheckInLog[];
    questionnaireSubmissions: QuestionnaireSubmission[];
    machineSettings: Record<string, MachineSettingRecord>;
    customAiInsights: AIInsightsBundle[];
  },
  incoming: Partial<SilviaHistoricalBackup>
): MergeResultSummary {
  const sessRes = mergeByIdAndUpdatedAt(local.workoutSessions, incoming.workoutSessions ?? []);
  const checkRes = mergeByIdAndUpdatedAt(local.dailyCheckIns, incoming.dailyCheckIns ?? []);
  const subRes = mergeByIdAndUpdatedAt(
    local.questionnaireSubmissions,
    incoming.questionnaireSubmissions ?? []
  );

  // Merge machine settings por updatedAt
  const machineSettings: Record<string, MachineSettingRecord> = { ...local.machineSettings };
  for (const [exId, incRec] of Object.entries(incoming.machineSettings ?? {})) {
    const existing = machineSettings[exId];
    if (
      !existing ||
      Date.parse(incRec.updatedAt || '0') > Date.parse(existing.updatedAt || '0')
    ) {
      machineSettings[exId] = incRec;
    }
  }

  // Merge insights por id + generatedAt
  const insightsMap = new Map<string, AIInsightsBundle>();
  for (const b of local.customAiInsights) insightsMap.set(b.id, b);
  let insightsAdded = 0;
  for (const b of incoming.customAiInsights ?? []) {
    const existing = insightsMap.get(b.id);
    if (!existing) {
      insightsMap.set(b.id, b);
      insightsAdded += 1;
    } else if (Date.parse(b.generatedAt || '0') > Date.parse(existing.generatedAt || '0')) {
      insightsMap.set(b.id, b);
    }
  }

  // Perfil más reciente sin perder el local si es posterior
  let athleteProfile = local.athleteProfile;
  if (incoming.athleteProfile) {
    if (!local.athleteProfile) {
      athleteProfile = incoming.athleteProfile;
    } else if (
      Date.parse(incoming.athleteProfile.updatedAt || '0') >
      Date.parse(local.athleteProfile.updatedAt || '0')
    ) {
      athleteProfile = incoming.athleteProfile;
    }
  }

  return {
    workoutSessions: sessRes.merged.sort((a, b) => b.date.localeCompare(a.date)),
    dailyCheckIns: checkRes.merged.sort((a, b) => b.date.localeCompare(a.date)),
    questionnaireSubmissions: subRes.merged.sort((a, b) =>
      b.submittedAt.localeCompare(a.submittedAt)
    ),
    machineSettings,
    athleteProfile,
    customAiInsights: Array.from(insightsMap.values()),
    stats: {
      sessionsAdded: sessRes.addedCount,
      sessionsUpdated: sessRes.updatedCount,
      checkInsAdded: checkRes.addedCount,
      submissionsAdded: subRes.addedCount,
      insightsAdded,
    },
  };
}
