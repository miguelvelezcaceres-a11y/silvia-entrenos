import type { AppDatabaseState, SilviaHistoricalBackup } from '../types/models';
import { SCHEMA_VERSION } from '../types/models';

const SNAPSHOT_KEY = 'silvia-entrenos-emergency-v1';

export function saveEmergencySnapshot(state: AppDatabaseState): void {
  try {
    const compact: SilviaHistoricalBackup = {
      schemaVersion: SCHEMA_VERSION,
      athleteId: 'silvia',
      exportedAt: new Date().toISOString(),
      deviceId: state.deviceId,
      athleteProfile: state.athleteProfile,
      questionnaireSubmissions: state.questionnaireSubmissions,
      workoutSessions: state.workoutSessions,
      dailyCheckIns: state.dailyCheckIns,
      machineSettings: state.machineSettings,
      customAiInsights: state.customAiInsights,
    };
    const serialized = JSON.stringify({
      ...compact,
      lastStaticSyncAt: state.lastStaticSyncAt,
      lastExportAt: state.lastExportAt,
      activeSlotSwaps: state.activeSlotSwaps,
    });
    if (serialized.length < 4_000_000) {
      window.localStorage.setItem(SNAPSHOT_KEY, serialized);
    }
  } catch {
    // Fallback silencioso si el almacenamiento está restringido
  }
}

export interface EmergencySnapshotData extends SilviaHistoricalBackup {
  lastStaticSyncAt?: string;
  lastExportAt?: string;
  activeSlotSwaps?: Record<string, string>;
}

export function loadEmergencySnapshot(): EmergencySnapshotData | null {
  try {
    const raw = window.localStorage.getItem(SNAPSHOT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as EmergencySnapshotData;
    if (parsed && parsed.schemaVersion === SCHEMA_VERSION && parsed.athleteId === 'silvia') {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function clearEmergencySnapshot(): void {
  try {
    window.localStorage.removeItem(SNAPSHOT_KEY);
  } catch {
    // Ignore
  }
}
