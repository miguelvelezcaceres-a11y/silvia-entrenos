import { describe, expect, it } from 'vitest';
import { mergeHistoricalBackup } from '../../src/db/mergeEngine';
import {
  decodeTransferCode,
  encodeTransferCode,
  validateAiInsightsJson,
  validateBackupJson,
} from '../../src/services/exportImportService';
import { SCHEMA_VERSION, type SilviaHistoricalBackup, type WorkoutSessionLog } from '../../src/types/models';

const localSession: WorkoutSessionLog = {
  id: 'ses-1',
  date: '2027-01-05',
  startedAt: '2027-01-05T10:00:00Z',
  updatedAt: '2027-01-05T11:30:00Z',
  routineVersion: '2027-M01-v1.0',
  dayCode: 'LEGS_A',
  dayNameSnapshot: 'Pierna A',
  activeVariants: {},
  sets: [],
  exerciseFeedback: {},
  sessionNotes: 'Local más reciente',
};

describe('mergeEngine & exportImportService', () => {
  it('never clobbers newer local sessions while merging new remote sessions', () => {
    const olderIncoming: WorkoutSessionLog = {
      ...localSession,
      updatedAt: '2027-01-05T11:00:00Z',
      sessionNotes: 'Vieja',
    };
    const newIncoming: WorkoutSessionLog = {
      ...localSession,
      id: 'ses-2',
      date: '2027-01-07',
      updatedAt: '2027-01-07T11:00:00Z',
    };

    const res = mergeHistoricalBackup(
      {
        athleteProfile: null,
        workoutSessions: [localSession],
        dailyCheckIns: [],
        questionnaireSubmissions: [],
        machineSettings: {},
        customAiInsights: [],
      },
      { workoutSessions: [olderIncoming, newIncoming] }
    );

    expect(res.workoutSessions).toHaveLength(2);
    expect(res.workoutSessions.find((s) => s.id === 'ses-1')?.sessionNotes).toBe('Local más reciente');
    expect(res.stats.sessionsAdded).toBe(1);
    expect(res.stats.sessionsUpdated).toBe(0);
  });

  it('round-trips transfer codes and rejects malformed JSON safely', () => {
    const backup: SilviaHistoricalBackup = {
      schemaVersion: SCHEMA_VERSION,
      athleteId: 'silvia',
      exportedAt: '2027-01-05T12:00:00Z',
      deviceId: 'dev-1',
      athleteProfile: null,
      questionnaireSubmissions: [],
      workoutSessions: [localSession],
      dailyCheckIns: [],
      machineSettings: {},
      customAiInsights: [],
    };
    const code = encodeTransferCode(backup);
    const decoded = decodeTransferCode(code);
    expect(decoded.ok).toBe(true);
    if (decoded.ok) {
      expect(decoded.data.workoutSessions[0].id).toBe('ses-1');
    }

    expect(validateBackupJson('{broken').ok).toBe(false);
    expect(validateBackupJson('{"schemaVersion":"9.9.9"}').ok).toBe(false);
    expect(validateAiInsightsJson('not json').ok).toBe(false);
  });
});
