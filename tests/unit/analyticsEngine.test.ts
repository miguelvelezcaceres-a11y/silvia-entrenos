import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  buildExerciseProgressionSeries,
  buildWeeklyMuscleVolume,
  resolveDeclarativeChart,
} from '../../src/domain/analyticsEngine';
import type { RoutineProgram, WorkoutSessionLog } from '../../src/types/models';

const routine = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, '../../public/data/routine.json'), 'utf8')
) as RoutineProgram;

const sessions: WorkoutSessionLog[] = [
  {
    id: 's1',
    date: '2027-01-01',
    startedAt: '2027-01-01T10:00:00Z',
    updatedAt: '2027-01-01T11:00:00Z',
    routineVersion: routine.version,
    dayCode: 'LEGS_A',
    dayNameSnapshot: 'Pierna A',
    activeVariants: { '1A': 'sentadilla-hack-maquina' },
    exerciseFeedback: {},
    sets: [
      {
        id: 'w1',
        sessionId: 's1',
        date: '2027-01-01',
        slotOrder: '1A',
        exerciseId: 'sentadilla-hack-maquina',
        exerciseNameSnapshot: 'Sentadilla Hack',
        setNumber: 1,
        setType: 'warmup',
        weightKg: 99,
        reps: 10,
        rir: 4,
        isPr: false,
        completed: true,
        tags: [],
        loggedAt: '2027-01-01T10:10:00Z',
      },
      {
        id: 'e1',
        sessionId: 's1',
        date: '2027-01-01',
        slotOrder: '1A',
        exerciseId: 'sentadilla-hack-maquina',
        exerciseNameSnapshot: 'Sentadilla Hack',
        setNumber: 2,
        setType: 'working',
        weightKg: 40,
        reps: 8,
        rir: 2,
        isPr: true,
        completed: true,
        tags: ['pr'],
        loggedAt: '2027-01-01T10:15:00Z',
      },
      {
        id: 'swap1',
        sessionId: 's1',
        date: '2027-01-01',
        slotOrder: '1A',
        exerciseId: 'sentadilla-multipower-adelantada',
        exerciseNameSnapshot: 'Multipower',
        setNumber: 1,
        setType: 'working',
        weightKg: 70,
        reps: 8,
        rir: 2,
        isPr: false,
        completed: true,
        tags: [],
        loggedAt: '2027-01-01T10:20:00Z',
      },
    ],
  },
];

describe('analyticsEngine', () => {
  it('excludes warmup sets and isolates machine swap variants', () => {
    const hackPts = buildExerciseProgressionSeries(sessions, 'sentadilla-hack-maquina', 'all');
    expect(hackPts).toHaveLength(1);
    expect(hackPts[0].topWeightKg).toBe(40);
    expect(hackPts[0].volumeKg).toBe(320);

    const smithPts = buildExerciseProgressionSeries(
      sessions,
      'sentadilla-multipower-adelantada',
      'all'
    );
    expect(smithPts).toHaveLength(1);
    expect(smithPts[0].topWeightKg).toBe(70);
  });

  it('computes weekly muscle volume and resolves static/live declarative charts', () => {
    const nowMs = Date.parse('2027-01-02T10:00:00Z');
    const vol = buildWeeklyMuscleVolume(sessions, routine, 7, nowMs);
    expect(vol.find((v) => v.muscle === 'cuadriceps')?.actualSets).toBe(2);

    const resolved = resolveDeclarativeChart(
      {
        id: 'c1',
        title: 'Test',
        chartType: 'bar',
        unit: 'series',
        dataSource: { type: 'live_query', query: 'weekly_muscle_sets', lookbackDays: 7 },
        coachCommentary: 'OK',
      },
      { sessions, checkIns: [], routine },
      nowMs
    );
    expect(resolved.series[0].values[0]).toBe(2);
  });
});
