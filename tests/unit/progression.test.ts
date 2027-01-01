import { describe, expect, it } from 'vitest';
import {
  calculateAdjustedE1RM,
  calculateWarmupRamp,
  detectSetPR,
  evaluateDoubleProgression,
} from '../../src/domain/progression';
import type { DailyCheckInLog, RoutineExerciseSlot, SetLogEntry } from '../../src/types/models';

const sampleSlot: RoutineExerciseSlot = {
  slotOrder: '1A',
  primaryVariant: { id: 'sentadilla-hack-maquina', nameEs: 'Sentadilla Hack', equipment: 'Máquina' },
  swapVariants: [],
  primaryMuscle: 'cuadriceps',
  secondaryMuscles: ['gluteo'],
  warmupSetsCount: 2,
  workingSets: [
    { setIndex: 1, repMin: 8, repMax: 10, targetRir: 2 },
    { setIndex: 2, repMin: 8, repMax: 10, targetRir: 2 },
  ],
  restSeconds: 150,
  tempo: '3-1-1-0',
  cuesEs: [],
  incrementKg: { min: 2.5, standard: 5 },
  isHeavyLowerCompound: true,
};

function makeSet(overrides: Partial<SetLogEntry>): SetLogEntry {
  return {
    id: 's1',
    sessionId: 'ses1',
    date: '2027-01-01',
    slotOrder: '1A',
    exerciseId: 'sentadilla-hack-maquina',
    exerciseNameSnapshot: 'Sentadilla Hack',
    setNumber: 1,
    setType: 'working',
    weightKg: 40,
    reps: 10,
    rir: 2,
    isPr: false,
    completed: true,
    tags: [],
    loggedAt: '2027-01-01T10:00:00Z',
    ...overrides,
  };
}

describe('progression engine', () => {
  it('computes RIR-adjusted Epley e1RM and excludes warmup sets', () => {
    const res = calculateAdjustedE1RM(40, 10, 2, 'working');
    expect(res.value).toBeCloseTo(56, 1);
    expect(res.highRepWarning).toBe(false);

    const high = calculateAdjustedE1RM(20, 15, 1, 'working');
    expect(high.highRepWarning).toBe(true);

    expect(calculateAdjustedE1RM(40, 10, 2, 'warmup').value).toBeUndefined();
    expect(calculateAdjustedE1RM(0, 10, 2, 'working').value).toBeUndefined();
  });

  it('builds non-fatiguing warm-up ramp rounded to 2.5 kg', () => {
    const ramp = calculateWarmupRamp(80, true);
    expect(ramp).toHaveLength(3);
    expect(ramp[0].weightKg).toBe(40);
    expect(ramp[1].weightKg).toBe(60);
    expect(ramp[2].weightKg).toBe(72.5);
  });

  it('unlocks weight increase when top of rep range is reached on all sets', () => {
    const prev = [
      makeSet({ setNumber: 1, weightKg: 40, reps: 10, rir: 2 }),
      makeSet({ id: 's2', setNumber: 2, weightKg: 40, reps: 10, rir: 1 }),
    ];
    const advice = evaluateDoubleProgression(sampleSlot, prev);
    expect(advice.status).toBe('unlock_increase');
    expect(advice.suggestedWeightKg).toBe(42.5);
  });

  it('autoregulates conservatively when daily energy or sleep <= 2', () => {
    const prev = [
      makeSet({ setNumber: 1, weightKg: 40, reps: 10, rir: 2 }),
      makeSet({ id: 's2', setNumber: 2, weightKg: 40, reps: 10, rir: 2 }),
    ];
    const lowCheckIn: DailyCheckInLog = {
      id: 'c1',
      date: '2027-01-02',
      updatedAt: '2027-01-02T08:00:00Z',
      energyLevel: 2,
      sleepQuality: 3,
      sorenessLevel: 2,
      soreMuscles: [],
      motivationLevel: 3,
    };
    const advice = evaluateDoubleProgression(sampleSlot, prev, lowCheckIn);
    expect(advice.status).toBe('autoregulate_low_energy');
  });

  it('detects PRs ignoring warmup sets', () => {
    const history = [makeSet({ weightKg: 40, reps: 8, rir: 2 })];
    expect(
      detectSetPR(
        { weightKg: 60, reps: 10, rir: 2, setType: 'warmup', exerciseId: 'sentadilla-hack-maquina' },
        history
      )
    ).toBe(false);
    expect(
      detectSetPR(
        { weightKg: 42.5, reps: 8, rir: 2, setType: 'working', exerciseId: 'sentadilla-hack-maquina' },
        history
      )
    ).toBe(true);
    expect(
      detectSetPR(
        { weightKg: 40, reps: 10, rir: 2, setType: 'working', exerciseId: 'sentadilla-hack-maquina' },
        history
      )
    ).toBe(true);
  });
});
