import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import type {
  AIInsightsBundle,
  AthleteProfile,
  DailyCheckInLog,
  DataManifest,
  MachineSettingRecord,
  QuestionnaireSchema,
  QuestionnaireSubmission,
  RoutineProgram,
  WorkoutSessionLog,
} from '../types/models';

const DB_NAME = 'silvia-entrenos-db';
const DB_VERSION = 1;

interface SilviaDB extends DBSchema {
  meta: {
    key: string;
    value: unknown;
  };
  sessions: {
    key: string;
    value: WorkoutSessionLog;
  };
  checkins: {
    key: string;
    value: DailyCheckInLog;
  };
  submissions: {
    key: string;
    value: QuestionnaireSubmission;
  };
  machineSettings: {
    key: string;
    value: MachineSettingRecord;
  };
  customInsights: {
    key: string;
    value: AIInsightsBundle;
  };
}

let dbPromise: Promise<IDBPDatabase<SilviaDB>> | null = null;

function getDb(): Promise<IDBPDatabase<SilviaDB>> {
  if (!dbPromise) {
    dbPromise = openDB<SilviaDB>(DB_NAME, DB_VERSION, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('meta')) {
          db.createObjectStore('meta');
        }
        if (!db.objectStoreNames.contains('sessions')) {
          db.createObjectStore('sessions', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('checkins')) {
          db.createObjectStore('checkins', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('submissions')) {
          db.createObjectStore('submissions', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('machineSettings')) {
          db.createObjectStore('machineSettings', { keyPath: 'exerciseId' });
        }
        if (!db.objectStoreNames.contains('customInsights')) {
          db.createObjectStore('customInsights', { keyPath: 'id' });
        }
      },
    });
  }
  return dbPromise;
}

export async function resetDbConnectionForTests(): Promise<void> {
  if (dbPromise) {
    const db = await dbPromise;
    db.close();
    dbPromise = null;
  }
}

export interface PersistedSnapshot {
  deviceId: string | null;
  lastStaticSyncAt?: string;
  lastExportAt?: string;
  manifest: DataManifest | null;
  routine: RoutineProgram | null;
  questionnaire: QuestionnaireSchema | null;
  aiInsights: AIInsightsBundle | null;
  athleteProfile: AthleteProfile | null;
  activeSlotSwaps: Record<string, string>;
  workoutSessions: WorkoutSessionLog[];
  dailyCheckIns: DailyCheckInLog[];
  questionnaireSubmissions: QuestionnaireSubmission[];
  machineSettings: Record<string, MachineSettingRecord>;
  customAiInsights: AIInsightsBundle[];
}

export async function readAllFromIdb(): Promise<PersistedSnapshot> {
  const db = await getDb();
  const [
    deviceId,
    lastStaticSyncAt,
    lastExportAt,
    manifest,
    routine,
    questionnaire,
    aiInsights,
    athleteProfile,
    activeSlotSwaps,
    workoutSessions,
    dailyCheckIns,
    questionnaireSubmissions,
    machineSettingsList,
    customAiInsights,
  ] = await Promise.all([
    db.get('meta', 'deviceId'),
    db.get('meta', 'lastStaticSyncAt'),
    db.get('meta', 'lastExportAt'),
    db.get('meta', 'manifest'),
    db.get('meta', 'routine'),
    db.get('meta', 'questionnaire'),
    db.get('meta', 'aiInsights'),
    db.get('meta', 'athleteProfile'),
    db.get('meta', 'activeSlotSwaps'),
    db.getAll('sessions'),
    db.getAll('checkins'),
    db.getAll('submissions'),
    db.getAll('machineSettings'),
    db.getAll('customInsights'),
  ]);

  const machineSettings: Record<string, MachineSettingRecord> = {};
  for (const rec of machineSettingsList) {
    machineSettings[rec.exerciseId] = rec;
  }

  return {
    deviceId: (deviceId as string | undefined) ?? null,
    lastStaticSyncAt: lastStaticSyncAt as string | undefined,
    lastExportAt: lastExportAt as string | undefined,
    manifest: (manifest as DataManifest | undefined) ?? null,
    routine: (routine as RoutineProgram | undefined) ?? null,
    questionnaire: (questionnaire as QuestionnaireSchema | undefined) ?? null,
    aiInsights: (aiInsights as AIInsightsBundle | undefined) ?? null,
    athleteProfile: (athleteProfile as AthleteProfile | undefined) ?? null,
    activeSlotSwaps: (activeSlotSwaps as Record<string, string> | undefined) ?? {},
    workoutSessions: workoutSessions.sort((a, b) => b.date.localeCompare(a.date)),
    dailyCheckIns: dailyCheckIns.sort((a, b) => b.date.localeCompare(a.date)),
    questionnaireSubmissions: questionnaireSubmissions.sort((a, b) =>
      b.submittedAt.localeCompare(a.submittedAt)
    ),
    machineSettings,
    customAiInsights,
  };
}

export async function putMeta(key: string, value: unknown): Promise<void> {
  const db = await getDb();
  await db.put('meta', value, key);
}

export async function putWorkoutSession(session: WorkoutSessionLog): Promise<void> {
  const db = await getDb();
  await db.put('sessions', session);
}

export async function deleteWorkoutSession(id: string): Promise<void> {
  const db = await getDb();
  await db.delete('sessions', id);
}

export async function putDailyCheckIn(checkIn: DailyCheckInLog): Promise<void> {
  const db = await getDb();
  await db.put('checkins', checkIn);
}

export async function deleteDailyCheckIn(id: string): Promise<void> {
  const db = await getDb();
  await db.delete('checkins', id);
}

export async function putQuestionnaireSubmission(
  submission: QuestionnaireSubmission
): Promise<void> {
  const db = await getDb();
  await db.put('submissions', submission);
}

export async function putMachineSetting(record: MachineSettingRecord): Promise<void> {
  const db = await getDb();
  await db.put('machineSettings', record);
}

export async function putCustomInsight(bundle: AIInsightsBundle): Promise<void> {
  const db = await getDb();
  await db.put('customInsights', bundle);
}

export async function bulkPutBackupRecords(data: {
  athleteProfile?: AthleteProfile | null;
  workoutSessions?: WorkoutSessionLog[];
  dailyCheckIns?: DailyCheckInLog[];
  questionnaireSubmissions?: QuestionnaireSubmission[];
  machineSettings?: Record<string, MachineSettingRecord>;
  customAiInsights?: AIInsightsBundle[];
}): Promise<void> {
  const db = await getDb();
  const tx = db.transaction(
    ['meta', 'sessions', 'checkins', 'submissions', 'machineSettings', 'customInsights'],
    'readwrite'
  );
  if (data.athleteProfile) {
    await tx.objectStore('meta').put(data.athleteProfile, 'athleteProfile');
  }
  for (const s of data.workoutSessions ?? []) {
    await tx.objectStore('sessions').put(s);
  }
  for (const c of data.dailyCheckIns ?? []) {
    await tx.objectStore('checkins').put(c);
  }
  for (const sub of data.questionnaireSubmissions ?? []) {
    await tx.objectStore('submissions').put(sub);
  }
  for (const rec of Object.values(data.machineSettings ?? {})) {
    await tx.objectStore('machineSettings').put(rec);
  }
  for (const bundle of data.customAiInsights ?? []) {
    await tx.objectStore('customInsights').put(bundle);
  }
  await tx.done;
}
