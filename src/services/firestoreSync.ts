import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  setDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import type {
  AIInsightsBundle,
  AppDatabaseState,
  AthleteProfile,
  DailyCheckInLog,
  MachineSettingRecord,
  QuestionnaireSubmission,
  SilviaHistoricalBackup,
  WorkoutSessionLog,
} from '../types/models';
import { SCHEMA_VERSION } from '../types/models';
import { db, handleFirestoreError, OperationType } from './firebaseClient';

export interface CloudUserPreferences {
  darkMode: boolean;
  remindersEnabled: boolean;
  activeSlotSwaps: Record<string, string>;
  machineSettings: Record<string, MachineSettingRecord>;
  athleteProfile: AthleteProfile | null;
  lastExportAt?: string;
  updatedAt: string;
}

export interface CloudSyncCallbacks {
  onRemoteBackupSlice: (slice: Partial<SilviaHistoricalBackup>) => void;
  onRemotePreferences: (prefs: CloudUserPreferences) => void;
  onSyncError?: (messageEs: string) => void;
}

function safeJsonParse<T>(raw: unknown): T | null {
  if (typeof raw !== 'string' || !raw.trim()) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export async function pushUserPreferencesToCloud(
  uid: string,
  prefs: {
    darkMode: boolean;
    remindersEnabled: boolean;
    activeSlotSwaps: Record<string, string>;
    machineSettings: Record<string, MachineSettingRecord>;
    athleteProfile: AthleteProfile | null;
    lastExportAt?: string;
  }
): Promise<void> {
  if (!db) return;
  const path = `users/${uid}`;
  try {
    const payload: Record<string, unknown> = {
      uid,
      updatedAt: new Date().toISOString(),
      darkMode: Boolean(prefs.darkMode),
      remindersEnabled: Boolean(prefs.remindersEnabled),
      activeSlotSwaps: prefs.activeSlotSwaps ?? {},
      machineSettingsJson: JSON.stringify(prefs.machineSettings ?? {}),
      athleteProfileJson: prefs.athleteProfile ? JSON.stringify(prefs.athleteProfile) : '',
    };
    if (prefs.lastExportAt) {
      payload.lastExportAt = prefs.lastExportAt;
    }
    await setDoc(doc(db, 'users', uid), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function pushWorkoutSessionToCloud(
  uid: string,
  session: WorkoutSessionLog
): Promise<void> {
  if (!db) return;
  const docId = `${uid}_${session.id}`;
  const path = `workoutSessions/${docId}`;
  try {
    await setDoc(doc(db, 'workoutSessions', docId), {
      ownerId: uid,
      sessionId: session.id,
      date: session.date,
      dayCode: session.dayCode,
      updatedAt: session.updatedAt,
      payloadJson: JSON.stringify(session),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteWorkoutSessionFromCloud(
  uid: string,
  sessionId: string
): Promise<void> {
  if (!db) return;
  const docId = `${uid}_${sessionId}`;
  const path = `workoutSessions/${docId}`;
  try {
    await deleteDoc(doc(db, 'workoutSessions', docId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function pushDailyCheckInToCloud(
  uid: string,
  checkIn: DailyCheckInLog
): Promise<void> {
  if (!db) return;
  const docId = `${uid}_${checkIn.id}`;
  const path = `dailyCheckIns/${docId}`;
  try {
    await setDoc(doc(db, 'dailyCheckIns', docId), {
      ownerId: uid,
      checkInId: checkIn.id,
      date: checkIn.date,
      updatedAt: checkIn.updatedAt,
      payloadJson: JSON.stringify(checkIn),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function pushQuestionnaireSubmissionToCloud(
  uid: string,
  submission: QuestionnaireSubmission
): Promise<void> {
  if (!db) return;
  const docId = `${uid}_${submission.id}`;
  const path = `questionnaireSubmissions/${docId}`;
  try {
    await setDoc(doc(db, 'questionnaireSubmissions', docId), {
      ownerId: uid,
      submissionId: submission.id,
      submittedAt: submission.submittedAt,
      updatedAt: submission.updatedAt,
      payloadJson: JSON.stringify(submission),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function pushCustomInsightToCloud(
  uid: string,
  bundle: AIInsightsBundle
): Promise<void> {
  if (!db) return;
  const docId = `${uid}_${bundle.id}`;
  const path = `customAiInsights/${docId}`;
  try {
    await setDoc(doc(db, 'customAiInsights', docId), {
      ownerId: uid,
      insightId: bundle.id,
      generatedAt: bundle.generatedAt,
      payloadJson: JSON.stringify(bundle),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

/**
 * Sube todo el estado local del dispositivo a Firestore (útil al iniciar sesión por primera vez
 * para no perder sesiones o test inicial rellenados previamente offline).
 */
export async function pushFullLocalStateToCloud(
  uid: string,
  state: AppDatabaseState,
  prefs: { darkMode: boolean; remindersEnabled: boolean }
): Promise<void> {
  if (!db) return;
  const tasks: Promise<void>[] = [
    pushUserPreferencesToCloud(uid, {
      darkMode: prefs.darkMode,
      remindersEnabled: prefs.remindersEnabled,
      activeSlotSwaps: state.activeSlotSwaps,
      machineSettings: state.machineSettings,
      athleteProfile: state.athleteProfile,
      lastExportAt: state.lastExportAt,
    }),
  ];
  for (const s of state.workoutSessions) {
    tasks.push(pushWorkoutSessionToCloud(uid, s));
  }
  for (const c of state.dailyCheckIns) {
    tasks.push(pushDailyCheckInToCloud(uid, c));
  }
  for (const q of state.questionnaireSubmissions) {
    tasks.push(pushQuestionnaireSubmissionToCloud(uid, q));
  }
  for (const ai of state.customAiInsights) {
    tasks.push(pushCustomInsightToCloud(uid, ai));
  }
  await Promise.all(tasks);
}

/**
 * Suscripción en tiempo real a las 5 colecciones del usuario autenticado.
 * Siempre se activa únicamente dentro de onAuthStateChanged cuando user != null.
 */
export function subscribeToCloudState(
  uid: string,
  callbacks: CloudSyncCallbacks
): () => void {
  if (!db) return () => {};
  const unsubs: Unsubscribe[] = [];

  const onErr = (op: OperationType, path: string) => (err: unknown) => {
    handleFirestoreError(err, op, path);
    callbacks.onSyncError?.('No se pudo sincronizar con la nube en este momento. Tus datos locales siguen seguros.');
  };

  unsubs.push(
    onSnapshot(
      doc(db, 'users', uid),
      (snap) => {
        if (!snap.exists()) return;
        const d = snap.data();
        const machineSettings =
          safeJsonParse<Record<string, MachineSettingRecord>>(d.machineSettingsJson) ?? {};
        const athleteProfile = safeJsonParse<AthleteProfile>(d.athleteProfileJson);
        callbacks.onRemotePreferences({
          darkMode: Boolean(d.darkMode),
          remindersEnabled: d.remindersEnabled !== false,
          activeSlotSwaps:
            d.activeSlotSwaps && typeof d.activeSlotSwaps === 'object'
              ? (d.activeSlotSwaps as Record<string, string>)
              : {},
          machineSettings,
          athleteProfile,
          lastExportAt: typeof d.lastExportAt === 'string' ? d.lastExportAt : undefined,
          updatedAt: typeof d.updatedAt === 'string' ? d.updatedAt : new Date().toISOString(),
        });
      },
      onErr(OperationType.GET, `users/${uid}`)
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'workoutSessions'), where('ownerId', '==', uid)),
      (snap) => {
        const workoutSessions: WorkoutSessionLog[] = [];
        snap.forEach((docSnap) => {
          const parsed = safeJsonParse<WorkoutSessionLog>(docSnap.data().payloadJson);
          if (parsed && parsed.id) workoutSessions.push(parsed);
        });
        callbacks.onRemoteBackupSlice({
          schemaVersion: SCHEMA_VERSION,
          athleteId: 'silvia',
          workoutSessions,
        });
      },
      onErr(OperationType.LIST, 'workoutSessions')
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'dailyCheckIns'), where('ownerId', '==', uid)),
      (snap) => {
        const dailyCheckIns: DailyCheckInLog[] = [];
        snap.forEach((docSnap) => {
          const parsed = safeJsonParse<DailyCheckInLog>(docSnap.data().payloadJson);
          if (parsed && parsed.id) dailyCheckIns.push(parsed);
        });
        callbacks.onRemoteBackupSlice({
          schemaVersion: SCHEMA_VERSION,
          athleteId: 'silvia',
          dailyCheckIns,
        });
      },
      onErr(OperationType.LIST, 'dailyCheckIns')
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'questionnaireSubmissions'), where('ownerId', '==', uid)),
      (snap) => {
        const questionnaireSubmissions: QuestionnaireSubmission[] = [];
        snap.forEach((docSnap) => {
          const parsed = safeJsonParse<QuestionnaireSubmission>(docSnap.data().payloadJson);
          if (parsed && parsed.id) questionnaireSubmissions.push(parsed);
        });
        callbacks.onRemoteBackupSlice({
          schemaVersion: SCHEMA_VERSION,
          athleteId: 'silvia',
          questionnaireSubmissions,
        });
      },
      onErr(OperationType.LIST, 'questionnaireSubmissions')
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(db, 'customAiInsights'), where('ownerId', '==', uid)),
      (snap) => {
        const customAiInsights: AIInsightsBundle[] = [];
        snap.forEach((docSnap) => {
          const parsed = safeJsonParse<AIInsightsBundle>(docSnap.data().payloadJson);
          if (parsed && parsed.id) customAiInsights.push(parsed);
        });
        callbacks.onRemoteBackupSlice({
          schemaVersion: SCHEMA_VERSION,
          athleteId: 'silvia',
          customAiInsights,
        });
      },
      onErr(OperationType.LIST, 'customAiInsights')
    )
  );

  return () => {
    for (const u of unsubs) {
      u();
    }
  };
}
