import React, { useState } from 'react';
import type {
  AthleteProfile,
  DayCode,
  MachineSettingRecord,
  RoutineExerciseSlot,
  RoutineProgram,
} from '../../types/models';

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
    <section aria-labelledby="routine-heading" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div className="page-header">
        <h1 id="routine-heading" className="page-title">
          Rutina 4 Días · Conker
        </h1>
        <p className="page-subtitle">
          {routine.title} ({routine.version}). Elige tu día, cambia máquinas ocupadas en 1 toque y
          guarda tus ajustes de asiento.
        </p>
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

      <div className="card">
        <div className="row-between">
          <div>
            <h2 className="card-title">{day.titleEs}</h2>
            <p className="card-subtitle">{day.focusEs}</p>
          </div>
          <span className="badge badge-neutral">~{day.estimatedMinutes} min</span>
        </div>
        <button
          id={`routine-start-day-btn-${day.dayCode}`}
          type="button"
          className="btn btn-primary btn-full"
          onClick={() => onStartDay(day.dayCode)}
        >
          Empezar este día en Entrenar
        </button>
      </div>

      <div id="routine-warmup-panel" className="card card-muted">
        <h3 className="card-title" style={{ fontSize: 14 }}>
          Calentamiento sin fatiga
        </h3>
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
            <div className="row-between" style={{ alignItems: 'flex-start' }}>
              <div style={{ flex: 1 }}>
                <div className="row-gap" style={{ marginBottom: 4 }}>
                  <span className="badge badge-primary tabular">{slot.slotOrder}</span>
                  <span className="badge badge-neutral">{slot.primaryMuscle.replace('_', ' ')}</span>
                  {activeVariant.id !== slot.primaryVariant.id && (
                    <span className="badge badge-warning">Alternativa</span>
                  )}
                </div>
                <h3 className="card-title">{activeVariant.nameEs}</h3>
                <p className="card-subtitle">{activeVariant.equipment}</p>
              </div>

              <button
                id={`swap-btn-${slot.slotOrder}`}
                type="button"
                className={`btn btn-sm ${peakHours ? 'btn-soft' : 'btn-secondary'}`}
                onClick={() => setOpenSwapSlot(isSwapOpen ? null : slot.slotOrder)}
              >
                {isSwapOpen ? 'Cerrar' : 'Cambiar'}
              </button>
            </div>

            <div className="grid-4" style={{ fontSize: 12 }}>
              <div className="stat-tile">
                <span className="stat-value" style={{ fontSize: 15 }}>
                  {slot.workingSets.length}
                </span>
                <span className="stat-label">Series efec.</span>
              </div>
              <div className="stat-tile">
                <span className="stat-value" style={{ fontSize: 15 }}>
                  {repRangeText}
                </span>
                <span className="stat-label">Reps</span>
              </div>
              <div className="stat-tile">
                <span className="stat-value" style={{ fontSize: 15 }}>
                  {slot.workingSets[0].targetRir}
                </span>
                <span className="stat-label">RIR obj.</span>
              </div>
              <div className="stat-tile">
                <span className="stat-value" style={{ fontSize: 15 }}>
                  {slot.restSeconds}s
                </span>
                <span className="stat-label">Descanso</span>
              </div>
            </div>

            {isSwapOpen && (
              <div className="swap-panel">
                <span className="field-label">¿Máquina ocupada? Elige alternativa (1 toque):</span>
                <button
                  type="button"
                  className={`swap-option-btn ${activeVariant.id === slot.primaryVariant.id ? 'active' : ''}`}
                  data-swap-target-id={slot.primaryVariant.id}
                  onClick={() => {
                    onSelectSlotVariant(slot.slotOrder, slot.primaryVariant.id);
                    setOpenSwapSlot(null);
                  }}
                >
                  <strong>{slot.primaryVariant.nameEs} (Titular)</strong>
                  <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    {slot.primaryVariant.equipment}
                  </span>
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
                    <strong>{sw.nameEs}</strong>
                    <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      {sw.equipment}
                      {sw.note ? ` · ${sw.note}` : ''}
                    </span>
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
                  Ajuste guardado (asiento / tope / pin)
                </label>
                <input
                  id={`machine-setup-input-${activeVariant.id}`}
                  type="text"
                  className="input"
                  style={{ minHeight: 40, fontSize: 13 }}
                  placeholder="Ej: Asiento 3, rodillo 2, polea punto 4"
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
                style={{ minHeight: 40 }}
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
