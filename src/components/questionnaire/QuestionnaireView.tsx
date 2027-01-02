import React, { useMemo, useState } from 'react';
import type {
  AthleteProfile,
  QuestionAnswerValue,
  QuestionnaireAnswer,
  QuestionnaireSchema,
  QuestionnaireSubmission,
} from '../../types/models';

import { IconChevronLeft } from '../ui/Icons';

interface QuestionnaireViewProps {
  schema: QuestionnaireSchema;
  latestSubmission: QuestionnaireSubmission | null;
  profile: AthleteProfile | null;
  onSubmit: (answers: QuestionnaireAnswer[]) => Promise<void>;
  onBack?: () => void;
}

const DEFAULT_TIME_SLOTS = [
  'Mañana',
  'Mediodía',
  'Tarde punta (17–21 h)',
  'Noche',
];

function buildInitialMap(
  latestSubmission: QuestionnaireSubmission | null
): Record<string, QuestionAnswerValue> {
  const map: Record<string, QuestionAnswerValue> = {
    Q01: { branch: 'Gijón (Roces)', timeSlot: 'Tarde punta (17–21 h)' },
    Q02: ['L', 'M', 'J', 'V'],
    Q03: '60',
    Q04: '5-6',
    Q05: 2,
    Q06: {},
    Q07: ['tono_masa'],
    Q08: ['gluteo', 'cuadriceps'],
    Q09: ['ninguna'],
    Q10: ['maquinas', 'poleas'],
    Q11: {},
    Q12: { sleepHours: 7.5, stressLevel: 3, dailyActivity: 'mixta' },
    Q13: false,
    Q14: 'detailed',
  };
  if (latestSubmission) {
    for (const a of latestSubmission.answers) {
      map[a.questionId] = a.value;
    }
  }
  return map;
}

export const QuestionnaireView: React.FC<QuestionnaireViewProps> = ({
  schema,
  latestSubmission,
  profile,
  onSubmit,
  onBack,
}) => {
  const [answersMap, setAnswersMap] = useState<Record<string, QuestionAnswerValue>>(() =>
    buildInitialMap(latestSubmission)
  );
  const [notesMap, setNotesMap] = useState<Record<string, string>>(() => {
    const m: Record<string, string> = {};
    if (latestSubmission) {
      for (const a of latestSubmission.answers) {
        if (a.note) m[a.questionId] = a.note;
      }
    }
    return m;
  });
  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState<string | null>(null);

  const totalQuestions = useMemo(
    () => schema.blocks.reduce((sum, b) => sum + b.questions.length, 0),
    [schema]
  );

  const setValue = (qId: string, value: QuestionAnswerValue) => {
    setAnswersMap((prev) => ({ ...prev, [qId]: value }));
  };

  const toggleMulti = (qId: string, optionValue: string, maxSelect?: number) => {
    const current = Array.isArray(answersMap[qId]) ? (answersMap[qId] as string[]) : [];
    if (optionValue === 'ninguna') {
      setValue(qId, ['ninguna']);
      return;
    }
    const withoutNone = current.filter((v) => v !== 'ninguna');
    if (withoutNone.includes(optionValue)) {
      const next = withoutNone.filter((v) => v !== optionValue);
      setValue(qId, next);
      return;
    }
    if (maxSelect && withoutNone.length >= maxSelect) {
      setValue(qId, [...withoutNone.slice(1), optionValue]);
      return;
    }
    setValue(qId, [...withoutNone, optionValue]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedBanner(null);
    try {
      const payload: QuestionnaireAnswer[] = [];
      for (const block of schema.blocks) {
        for (const q of block.questions) {
          payload.push({
            questionId: q.id,
            value: answersMap[q.id] ?? '',
            note: notesMap[q.id]?.trim() || undefined,
          });
        }
      }
      await onSubmit(payload);
      setSavedBanner(
        'Test guardado en tu histórico local. Tu rutina y la interfaz ya se han adaptado a tus respuestas.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    setAnswersMap(buildInitialMap(null));
    setNotesMap({});
    setSavedBanner(null);
  };

  return (
    <section aria-labelledby="questionnaire-heading" className="view-stack">
      <div className="page-header">
        {onBack && (
          <button
            type="button"
            className="btn-ghost"
            style={{ alignSelf: 'flex-start', paddingLeft: 0, display: 'inline-flex', alignItems: 'center', gap: 4 }}
            onClick={onBack}
          >
            <IconChevronLeft size={18} />
            <span>Perfil</span>
          </button>
        )}
        <h1 id="questionnaire-heading" className="page-title">
          {schema.titleEs}
        </h1>
        <p className="page-subtitle">
          {schema.subtitleEs} ({totalQuestions} preguntas · ~{schema.estimatedMinutes} min)
        </p>
      </div>

      {savedBanner && (
        <div id="questionnaire-status-banner" className="banner success" role="status">
          <strong>Perfil actualizado</strong>
          <span>{savedBanner}</span>
        </div>
      )}

      {!savedBanner && latestSubmission && (
        <div id="questionnaire-status-banner" className="banner info" role="status">
          <strong>Último test guardado</strong>
          <span>
            Completado el {new Date(latestSubmission.submittedAt).toLocaleDateString('es-ES')}.
            Puedes actualizar cualquier respuesta cuando quieras.
          </span>
        </div>
      )}

      {profile && (
        <div id="profile-adaptations-summary" className="card">
          <div className="row-between">
            <h2 className="card-title">Adaptaciones activas</h2>
            <span className="badge badge-sage">Listo</span>
          </div>
          <p className="card-subtitle">
            Sede: <strong>{profile.gymFacility.branch}</strong> · Franja:{' '}
            <strong>{profile.gymFacility.timeSlot}</strong> · Modo:{' '}
            <strong>{profile.uiPreferences.loggingMode === 'quick' ? 'Rápido' : 'Detallado'}</strong>
          </p>
          <ul className="clean-list">
            {profile.activeAdaptations.map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        </div>
      )}

      <form id="questionnaire-form" onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {schema.blocks.map((block) => (
          <div key={block.id} className="card">
            <div>
              <h2 className="card-title">{block.titleEs}</h2>
              <p className="card-subtitle">{block.descriptionEs}</p>
            </div>

            {block.questions.map((q) => {
              const current = answersMap[q.id];
              return (
                <div key={q.id} className="question-item" data-question-id={q.id}>
                  <label className="question-prompt" htmlFor={`question-input-${q.id}`}>
                    {q.id} · {q.promptEs}
                  </label>
                  {q.helperEs && <p className="question-helper">{q.helperEs}</p>}

                  {q.type === 'branch_and_slot' && (() => {
                    const obj =
                      typeof current === 'object' && current !== null && !Array.isArray(current)
                        ? (current as Record<string, string>)
                        : { branch: 'Gijón (Roces)', timeSlot: 'Tarde punta (17–21 h)' };
                    return (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                        <div className="field">
                          <span className="field-label">Sede</span>
                          <select
                            id={`question-input-${q.id}`}
                            className="select"
                            value={obj.branch ?? 'Gijón (Roces)'}
                            onChange={(e) =>
                              setValue(q.id, { ...obj, branch: e.target.value })
                            }
                          >
                            {(q.options ?? []).map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.labelEs}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="field">
                          <span className="field-label">Franja habitual</span>
                          <select
                            id={`question-input-${q.id}-slot`}
                            className="select"
                            value={obj.timeSlot ?? DEFAULT_TIME_SLOTS[2]}
                            onChange={(e) =>
                              setValue(q.id, { ...obj, timeSlot: e.target.value })
                            }
                          >
                            {DEFAULT_TIME_SLOTS.map((slot) => (
                              <option key={slot} value={slot}>
                                {slot}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    );
                  })()}

                  {q.type === 'single_select' && (
                    <div className="chips-wrap" id={`question-input-${q.id}`}>
                      {(q.options ?? []).map((opt) => {
                        const selected = String(current ?? '') === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            className={`chip ${selected ? 'selected' : ''}`}
                            data-option-value={opt.value}
                            aria-pressed={selected}
                            onClick={() => setValue(q.id, opt.value)}
                          >
                            {opt.labelEs}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {q.type === 'multi_select' && (
                    <div className="chips-wrap" id={`question-input-${q.id}`}>
                      {(q.options ?? []).map((opt) => {
                        const selected = Array.isArray(current) && current.includes(opt.value);
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            className={`chip ${selected ? 'selected' : ''}`}
                            data-option-value={opt.value}
                            aria-pressed={selected}
                            onClick={() => toggleMulti(q.id, opt.value, q.maxSelect)}
                          >
                            {opt.labelEs}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {q.type === 'scale' && (
                    <div id={`question-input-${q.id}`} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                      <div className="scale-grid">
                        {[1, 2, 3, 4].map((num) => {
                          const selected = Number(current) === num;
                          return (
                            <button
                              key={num}
                              type="button"
                              className={`scale-btn ${selected ? 'selected' : ''}`}
                              data-option-value={String(num)}
                              aria-pressed={selected}
                              onClick={() => setValue(q.id, num)}
                            >
                              {num}
                            </button>
                          );
                        })}
                      </div>
                      <span className="question-helper">
                        {q.scaleLabels?.[String(current ?? 2)] ?? ''}
                      </span>
                    </div>
                  )}

                  {q.type === 'weights_matrix' && (() => {
                    const obj =
                      typeof current === 'object' && current !== null && !Array.isArray(current)
                        ? (current as Record<string, string>)
                        : {};
                    return (
                      <div className="grid-2" id={`question-input-${q.id}`}>
                        {(q.fields ?? []).map((f) => (
                          <div key={f.key} className="field">
                            <span className="field-label">{f.labelEs}</span>
                            <input
                              id={`question-weight-${f.key}`}
                              type="text"
                              inputMode="decimal"
                              className="input tabular"
                              placeholder={f.placeholder ?? 'kg'}
                              value={String(obj[f.key] ?? '')}
                              onChange={(e) =>
                                setValue(q.id, { ...obj, [f.key]: e.target.value })
                              }
                            />
                          </div>
                        ))}
                      </div>
                    );
                  })()}

                  {q.type === 'exercise_prefs' && (() => {
                    const obj =
                      typeof current === 'object' && current !== null && !Array.isArray(current)
                        ? (current as Record<string, string>)
                        : {};
                    return (
                      <div id={`question-input-${q.id}`}>
                        {(q.exercises ?? []).map((ex) => {
                          const pref = obj[ex.id] ?? '';
                          return (
                            <div key={ex.id} className="exercise-pref-row">
                              <span style={{ fontSize: 13, fontWeight: 600 }}>{ex.labelEs}</span>
                              <div className="pref-btn-group">
                                <button
                                  type="button"
                                  className={`chip ${pref === 'like' ? 'selected-sage' : ''}`}
                                  data-option-value={`${ex.id}:like`}
                                  onClick={() =>
                                    setValue(q.id, {
                                      ...obj,
                                      [ex.id]: pref === 'like' ? '' : 'like',
                                    })
                                  }
                                >
                                  Me gusta
                                </button>
                                <button
                                  type="button"
                                  className={`chip ${pref === 'dislike' ? 'selected' : ''}`}
                                  data-option-value={`${ex.id}:dislike`}
                                  onClick={() =>
                                    setValue(q.id, {
                                      ...obj,
                                      [ex.id]: pref === 'dislike' ? '' : 'dislike',
                                    })
                                  }
                                >
                                  Evitar
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    );
                  })()}

                  {q.type === 'recovery_sliders' && (() => {
                    const obj =
                      typeof current === 'object' && current !== null && !Array.isArray(current)
                        ? (current as Record<string, string | number>)
                        : { sleepHours: 7.5, stressLevel: 3, dailyActivity: 'mixta' };
                    return (
                      <div id={`question-input-${q.id}`} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                        <div className="range-row">
                          <div className="row-between">
                            <span className="field-label">Horas de sueño habituales</span>
                            <span className="tabular" style={{ fontSize: 13, fontWeight: 700 }}>
                              {obj.sleepHours ?? 7.5} h
                            </span>
                          </div>
                          <input
                            type="range"
                            min={5}
                            max={9.5}
                            step={0.5}
                            value={Number(obj.sleepHours ?? 7.5)}
                            onChange={(e) =>
                              setValue(q.id, { ...obj, sleepHours: Number(e.target.value) })
                            }
                          />
                        </div>
                        <div className="range-row">
                          <div className="row-between">
                            <span className="field-label">Estrés diario (1 bajo – 5 alto)</span>
                            <span className="tabular" style={{ fontSize: 13, fontWeight: 700 }}>
                              {obj.stressLevel ?? 3}/5
                            </span>
                          </div>
                          <input
                            type="range"
                            min={1}
                            max={5}
                            step={1}
                            value={Number(obj.stressLevel ?? 3)}
                            onChange={(e) =>
                              setValue(q.id, { ...obj, stressLevel: Number(e.target.value) })
                            }
                          />
                        </div>
                        <div className="field">
                          <span className="field-label">Actividad fuera del gimnasio</span>
                          <select
                            className="select"
                            value={String(obj.dailyActivity ?? 'mixta')}
                            onChange={(e) =>
                              setValue(q.id, { ...obj, dailyActivity: e.target.value })
                            }
                          >
                            <option value="sedentaria">Sedentaria (oficina / estudio)</option>
                            <option value="mixta">Mixta (camino a diario)</option>
                            <option value="muy_activa">Muy activa (de pie / deporte extra)</option>
                          </select>
                        </div>
                      </div>
                    );
                  })()}

                  {q.type === 'toggle' && (
                    <div className="chips-wrap" id={`question-input-${q.id}`}>
                      {(q.options ?? []).map((opt) => {
                        const isTrue = opt.value === 'true';
                        const selected = Boolean(current) === isTrue;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            className={`chip ${selected ? 'selected' : ''}`}
                            data-option-value={opt.value}
                            aria-pressed={selected}
                            onClick={() => setValue(q.id, isTrue)}
                          >
                            {opt.labelEs}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {q.id === 'Q09' && (
                    <input
                      id="question-note-Q09"
                      type="text"
                      className="input"
                      placeholder="Detalle opcional (ej. ligera molestia en rodilla derecha bajando profundo)"
                      value={notesMap.Q09 ?? ''}
                      onChange={(e) => setNotesMap((prev) => ({ ...prev, Q09: e.target.value }))}
                    />
                  )}
                </div>
              );
            })}
          </div>
        ))}

        <div className="row-gap">
          <button
            id="questionnaire-submit-btn"
            type="submit"
            className="btn btn-primary"
            style={{ flex: 2 }}
            disabled={saving}
          >
            {saving ? 'Guardando...' : 'Guardar Test y Personalizar'}
          </button>
          <button
            id="questionnaire-reset-btn"
            type="button"
            className="btn btn-secondary"
            style={{ flex: 1 }}
            onClick={handleReset}
          >
            Reiniciar
          </button>
        </div>
      </form>
    </section>
  );
};
