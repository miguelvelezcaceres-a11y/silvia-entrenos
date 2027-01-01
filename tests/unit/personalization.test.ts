import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { deriveAthleteProfile } from '../../src/domain/personalization';
import type { RoutineProgram } from '../../src/types/models';

const routine = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, '../../public/data/routine.json'), 'utf8')
) as RoutineProgram;

describe('personalization rules (Q01–Q14)', () => {
  it('activates peak-hour swaps, RIR helper, joint safety swaps, cycle tag, and quick mode', () => {
    const profile = deriveAthleteProfile(
      [
        { questionId: 'Q01', value: { branch: 'Gijón', timeSlot: 'Tarde punta (17–21 h)' } },
        { questionId: 'Q02', value: ['L', 'M', 'J', 'V'] },
        { questionId: 'Q03', value: '45' },
        { questionId: 'Q04', value: '5-6' },
        { questionId: 'Q05', value: 1 },
        { questionId: 'Q06', value: { 'hip-thrust-maquina': '50,5' } },
        { questionId: 'Q09', value: ['lumbar', 'rodillas', 'hombros'] },
        { questionId: 'Q11', value: { 'zancada-bulgara-mancuernas': 'dislike' } },
        { questionId: 'Q13', value: true },
        { questionId: 'Q14', value: 'quick' },
      ],
      routine
    );

    expect(profile.gymFacility.peakHoursMode).toBe(true);
    expect(profile.showRirHelper).toBe(true);
    expect(profile.calibrationModeWeek1).toBe(false);
    expect(profile.baselineWeights['hip-thrust-maquina'].weightKg).toBe(50.5);
    expect(profile.uiPreferences.enableCycleTag).toBe(true);
    expect(profile.uiPreferences.loggingMode).toBe('quick');
    expect(profile.recommendedSlotSwaps['2A']).toBe('belt-squat-maquina');
    expect(profile.recommendedSlotSwaps['1B']).toBe('press-inclinado-convergente-maquina');
    expect(profile.activeAdaptations.length).toBeGreaterThanOrEqual(7);
  });
});
