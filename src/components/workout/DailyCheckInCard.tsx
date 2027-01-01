import React, { useEffect, useState } from 'react';
import type { DailyCheckInLog } from '../../types/models';
import { generateId, todayIsoDate } from '../../utils/id';

interface DailyCheckInCardProps {
  checkIns: DailyCheckInLog[];
  enableCycleTag: boolean;
  onSave: (checkIn: DailyCheckInLog) => Promise<void>;
}

const MUSCLE_CHIPS = ['Cuádriceps', 'Glúteo', 'Isquios', 'Espalda', 'Pecho', 'Hombros'];
const CYCLE_OPTIONS = ['', 'Folicular (energía alta)', 'Ovulación', 'Lútea (más fatiga)', 'Menstruación'];

export const DailyCheckInCard: React.FC<DailyCheckInCardProps> = ({
  checkIns,
  enableCycleTag,
  onSave,
}) => {
  const [date, setDate] = useState(todayIsoDate());
  const existingForDate = checkIns.find((c) => c.date === date);

  const [energy, setEnergy] = useState<1 | 2 | 3 | 4 | 5>(existingForDate?.energyLevel ?? 3);
  const [sleep, setSleep] = useState<1 | 2 | 3 | 4 | 5>(existingForDate?.sleepQuality ?? 3);
  const [soreness, setSoreness] = useState<1 | 2 | 3 | 4 | 5>(existingForDate?.sorenessLevel ?? 2);
  const [motivation, setMotivation] = useState<1 | 2 | 3 | 4 | 5>(
    existingForDate?.motivationLevel ?? 4
  );
  const [soreMuscles, setSoreMuscles] = useState<string[]>(existingForDate?.soreMuscles ?? []);
  const [cycleTag, setCycleTag] = useState(existingForDate?.cycleTag ?? '');
  const [notes, setNotes] = useState(existingForDate?.notes ?? '');
  const [savedFlag, setSavedFlag] = useState(false);

  useEffect(() => {
    const match = checkIns.find((c) => c.date === date);
    if (match) {
      setEnergy(match.energyLevel);
      setSleep(match.sleepQuality);
      setSoreness(match.sorenessLevel);
      setMotivation(match.motivationLevel);
      setSoreMuscles(match.soreMuscles);
      setCycleTag(match.cycleTag ?? '');
      setNotes(match.notes ?? '');
    }
  }, [date, checkIns]);

  const toggleMuscle = (m: string) => {
    setSoreMuscles((prev) => (prev.includes(m) ? prev.filter((x) => x !== m) : [...prev, m]));
  };

  const handleSave = async () => {
    const entry: DailyCheckInLog = {
      id: existingForDate?.id ?? generateId('chk'),
      date,
      updatedAt: new Date().toISOString(),
      energyLevel: energy,
      sleepQuality: sleep,
      sorenessLevel: soreness,
      soreMuscles,
      motivationLevel: motivation,
      cycleTag: enableCycleTag && cycleTag ? cycleTag : undefined,
      notes: notes.trim() || undefined,
    };
    await onSave(entry);
    setSavedFlag(true);
    setTimeout(() => setSavedFlag(false), 3000);
  };

  return (
    <div id="daily-checkin-card" className="card">
      <div className="row-between">
        <div>
          <h2 className="card-title">¿Cómo te encuentras hoy?</h2>
          <p className="card-subtitle">Check-in rápido (días de entreno o descanso)</p>
        </div>
        {(savedFlag || existingForDate) && (
          <span id="daily-checkin-saved-badge" className="badge badge-success">
            {savedFlag ? 'Guardado ahora' : 'Registrado'}
          </span>
        )}
      </div>

      <div className="grid-2">
        <div className="field">
          <label className="field-label" htmlFor="checkin-date-input">
            Fecha
          </label>
          <input
            id="checkin-date-input"
            type="date"
            className="input tabular"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </div>
        {enableCycleTag && (
          <div className="field">
            <label className="field-label" htmlFor="checkin-cycle-select">
              Fase (opcional)
            </label>
            <select
              id="checkin-cycle-select"
              className="select"
              value={cycleTag}
              onChange={(e) => setCycleTag(e.target.value)}
            >
              {CYCLE_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt || 'Sin indicar'}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      <div className="grid-2">
        <div className="field">
          <label className="field-label" htmlFor="checkin-energy-input">
            Energía (1–5): <span className="tabular">{energy}</span>
          </label>
          <input
            id="checkin-energy-input"
            type="range"
            min={1}
            max={5}
            step={1}
            value={energy}
            onChange={(e) => setEnergy(Number(e.target.value) as 1 | 2 | 3 | 4 | 5)}
          />
        </div>
        <div className="field">
          <label className="field-label" htmlFor="checkin-sleep-input">
            Sueño (1–5): <span className="tabular">{sleep}</span>
          </label>
          <input
            id="checkin-sleep-input"
            type="range"
            min={1}
            max={5}
            step={1}
            value={sleep}
            onChange={(e) => setSleep(Number(e.target.value) as 1 | 2 | 3 | 4 | 5)}
          />
        </div>
        <div className="field">
          <label className="field-label" htmlFor="checkin-soreness-input">
            Agujetas (1–5): <span className="tabular">{soreness}</span>
          </label>
          <input
            id="checkin-soreness-input"
            type="range"
            min={1}
            max={5}
            step={1}
            value={soreness}
            onChange={(e) => setSoreness(Number(e.target.value) as 1 | 2 | 3 | 4 | 5)}
          />
        </div>
        <div className="field">
          <label className="field-label" htmlFor="checkin-motivation-input">
            Motivación (1–5): <span className="tabular">{motivation}</span>
          </label>
          <input
            id="checkin-motivation-input"
            type="range"
            min={1}
            max={5}
            step={1}
            value={motivation}
            onChange={(e) => setMotivation(Number(e.target.value) as 1 | 2 | 3 | 4 | 5)}
          />
        </div>
      </div>

      <div className="chips-wrap">
        {MUSCLE_CHIPS.map((m) => (
          <button
            key={m}
            type="button"
            className={`chip ${soreMuscles.includes(m) ? 'selected' : ''}`}
            style={{ minHeight: 32, padding: '4px 10px', fontSize: 12 }}
            onClick={() => toggleMuscle(m)}
          >
            {m}
          </button>
        ))}
      </div>

      <div className="field">
        <label className="field-label" htmlFor="checkin-notes-input">
          Notas del día (opcional)
        </label>
        <input
          id="checkin-notes-input"
          type="text"
          className="input"
          placeholder="Ej: Dormí poco pero con ganas de entrenar"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />
      </div>

      <button
        id="save-daily-checkin-btn"
        type="button"
        className="btn btn-secondary btn-full"
        onClick={handleSave}
      >
        Guardar check-in diario
      </button>
    </div>
  );
};
