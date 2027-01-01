import React, { useState } from 'react';
import type {
  AthleteProfile,
  DayCode,
  MachineSettingRecord,
  RoutineExerciseSlot,
  RoutineProgram,
} from '../../types/models';
import { IconSwap } from '../ui/Icons';
import { ExerciseThumbIllustration } from '../ui/MinimalIllustrations';

interface RoutineViewProps {
  routine: RoutineProgram;
  profile: AthleteProfile | null;
  activeSlotSwaps: Record<string, string>;
  machineSettings: Record<string, MachineSettingRecord>;
  onSelectSlotVariant: (slotOrder: string, variantId: string) => void;
  onSaveMachineSetting: (exerciseId: string, note: string) => Promise<void>;
  onStartDay: (dayCode: DayCode) => void;
}

function getActiveVariant(slot: RoutineExerciseSlot, selectedId?: string) {
  if (!selectedId || selectedId === slot.primaryVariant.id) {
    return slot.primaryVariant;
  }
  return slot.swapVariants.find((v) => v.id === selectedId) ?? slot.primaryVariant;
}

export const RoutineView: React.FC<RoutineViewProps> = ({
  routine,
  profile,
  activeSlotSwaps,
  machineSettings,
  onSelectSlotVariant,
  onSaveMachineSetting,
  onStartDay,
}) => {
  const [selectedDayCode, setSelectedDayCode] = useState<DayCode>('LEGS_A');
  const [openSwapSlot, setOpenSwapSlot] = useState<string | null>(null);
  const [draftNotes, setDraftNotes] = useState<Record<string, string>>({});
  const [savedNoticeId, setSavedNoticeId] = useState<string | null>(null);

  const day = routine.days.find((d) => d.dayCode === selectedDayCode) ?? routine.days[0];
  const peakHours = profile?.gymFacility.peakHoursMode ?? false;

  const handleSaveNote = async (exerciseId: string) => {
    const val = draftNotes[exerciseId] ?? machineSettings[exerciseId]?.note ?? '';
    await onSaveMachineSetting(exerciseId, val.trim());
    setSavedNoticeId(exerciseId);
    setTimeout(() => setSavedNoticeId((curr) => (curr === exerciseId ? null : curr)), 2200);
  };

  return (
    <section className="view-stack" aria-labelledby="routine-heading">
      <div className="page-header">
        <span className="micro-label">Conquer FitClub · Gijón</span>
        <h1 id="routine-heading" className="page-title">
          Tu rutina
        </h1>
        <p className="page-subtitle">Cuatro días equilibrados con calma y control.</p>
      </div>

      <div className="tabs-row" role="tablist" aria-label="Días de entrenamiento">
        {routine.days.map((d) => (
          <button
            key={d.dayCode}
            id={`routine-day-tab-${d.dayCode}`}
            type="button"
            role="tab"
            aria-selected={d.dayCode === day.dayCode}
            className={`tab-btn ${d.dayCode === day.dayCode ? 'active' : ''}`}
            onClick={() => setSelectedDayCode(d.dayCode)}
          >
            {d.shortTitleEs}
          </button>
        ))}
      </div>

      <div className="photo-banner">
        <img
          src="./images/workout-light.jpg"
          alt="Espacio de entrenamiento en luz natural cálida"
        />
        <div className="photo-banner-scrim" />
        <div className="photo-banner-text">
          <span className="hero-eyebrow">~{day.estimatedMinutes} min · {day.exercises.length} ejercicios</span>
          <h2 className="photo-banner-title">{day.shortTitleEs}</h2>
          <p className="photo-banner-sub">{day.focusEs}</p>
        </div>
      </div>

      <button
        id={`routine-start-day-btn-${day.dayCode}`}
        type="button"
        className="btn btn-primary btn-full"
        onClick={() => onStartDay(day.dayCode)}
      >
        Empezar {day.shortTitleEs}
      </button>

      <div id="routine-warmup-panel" className="card-flat">
        <div className="micro-label">Calentamiento suave</div>
        <ul className="clean-list">
          {day.warmupStepsEs.map((step, i) => (
            <li key={i}>{step}</li>
          ))}
        </ul>
      </div>

      {day.exercises.map((slot) => {
        const chosenId =
          activeSlotSwaps[slot.slotOrder] ??
          profile?.recommendedSlotSwaps[slot.slotOrder] ??
          slot.primaryVariant.id;
        const activeVariant = getActiveVariant(slot, chosenId);
        const isSwapOpen = openSwapSlot === slot.slotOrder;
        const repRangeText =
          slot.workingSets[0].repMin === slot.workingSets[slot.workingSets.length - 1].repMin &&
          slot.workingSets[0].repMax === slot.workingSets[slot.workingSets.length - 1].repMax
            ? `${slot.workingSets[0].repMin}–${slot.workingSets[0].repMax}`
            : `${slot.workingSets[0].repMin}–${slot.workingSets[slot.workingSets.length - 1].repMax}`;
        const noteVal = draftNotes[activeVariant.id] ?? machineSettings[activeVariant.id]?.note ?? '';

        return (
          <article
            key={slot.slotOrder}
            className="card"
            data-exercise-slot={slot.slotOrder}
            data-active-exercise-id={activeVariant.id}
          >
            <div className="exercise-card-head">
              <ExerciseThumbIllustration muscle={slot.primaryMuscle} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="row-gap" style={{ marginBottom: 2 }}>
                  <span className="micro-label">{slot.slotOrder}</span>
                  {activeVariant.id !== slot.primaryVariant.id && (
                    <span className="badge">Alternativa</span>
                  )}
                </div>
                <h3 className="card-title">{activeVariant.nameEs}</h3>
                <p className="card-subtitle">{activeVariant.equipment}</p>
              </div>
              <button
                id={`swap-btn-${slot.slotOrder}`}
                type="button"
                className={peakHours ? 'chip selected' : 'chip'}
                style={{ padding: '0 12px', gap: 4 }}
                onClick={() => setOpenSwapSlot(isSwapOpen ? null : slot.slotOrder)}
              >
                <IconSwap size={14} />
                <span>{isSwapOpen ? 'Cerrar' : 'Cambiar'}</span>
              </button>
            </div>

            <div className="grid-4">
              <div className="stat-tile">
                <span className="stat-value">{slot.workingSets.length}</span>
                <span className="stat-label">Series</span>
              </div>
              <div className="stat-tile">
                <span className="stat-value">{repRangeText}</span>
                <span className="stat-label">Reps</span>
              </div>
              <div className="stat-tile">
                <span className="stat-value">{slot.workingSets[0].targetRir}</span>
                <span className="stat-label">RIR</span>
              </div>
              <div className="stat-tile">
                <span className="stat-value">{slot.restSeconds}s</span>
                <span className="stat-label">Pausa</span>
              </div>
            </div>

            {isSwapOpen && (
              <div className="swap-panel">
                <span className="micro-label">Alternativas en Conquer FitClub Gijón</span>
                <button
                  type="button"
                  className={`swap-option-btn ${activeVariant.id === slot.primaryVariant.id ? 'active' : ''}`}
                  data-swap-target-id={slot.primaryVariant.id}
                  onClick={() => {
                    onSelectSlotVariant(slot.slotOrder, slot.primaryVariant.id);
                    setOpenSwapSlot(null);
                  }}
                >
                  <strong style={{ fontSize: 13 }}>{slot.primaryVariant.nameEs} (Titular)</strong>
                  <span className="card-subtitle">{slot.primaryVariant.equipment}</span>
                </button>
                {slot.swapVariants.map((sw) => (
                  <button
                    key={sw.id}
                    type="button"
                    className={`swap-option-btn ${activeVariant.id === sw.id ? 'active' : ''}`}
                    data-swap-target-id={sw.id}
                    onClick={() => {
                      onSelectSlotVariant(slot.slotOrder, sw.id);
                      setOpenSwapSlot(null);
                    }}
                  >
                    <strong style={{ fontSize: 13 }}>{sw.nameEs}</strong>
                    <span className="card-subtitle">{sw.equipment}</span>
                  </button>
                ))}
              </div>
            )}

            <details className="details-block">
              <summary>
                Claves técnicas · Tempo {slot.tempo} · +{slot.incrementKg.min} kg
              </summary>
              <ul className="clean-list">
                {slot.cuesEs.map((cue, idx) => (
                  <li key={idx}>{cue}</li>
                ))}
              </ul>
            </details>

            <div className="row-gap" style={{ alignItems: 'flex-end' }}>
              <div className="field" style={{ flex: 1 }}>
                <label
                  className="field-label"
                  htmlFor={`machine-setup-input-${activeVariant.id}`}
                >
                  Ajuste guardado (marca / asiento / pin)
                </label>
                <input
                  id={`machine-setup-input-${activeVariant.id}`}
                  type="text"
                  className="input"
                  style={{ minHeight: 42, fontSize: 13 }}
                  placeholder="Ej: Nautilus asiento 3, rodillo 2"
                  value={noteVal}
                  onChange={(e) =>
                    setDraftNotes((prev) => ({ ...prev, [activeVariant.id]: e.target.value }))
                  }
                />
              </div>
              <button
                id={`machine-setup-save-${activeVariant.id}`}
                type="button"
                className="btn btn-secondary btn-sm"
                style={{ height: 42 }}
                onClick={() => handleSaveNote(activeVariant.id)}
              >
                {savedNoticeId === activeVariant.id ? 'Guardado' : 'Guardar'}
              </button>
            </div>
          </article>
        );
      })}
    </section>
  );
};
