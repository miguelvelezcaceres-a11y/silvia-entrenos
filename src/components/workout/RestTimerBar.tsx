import React, { useEffect, useState } from 'react';

interface RestTimerBarProps {
  endsAtMs: number | null;
  onAdd30: () => void;
  onSkip: () => void;
}

function formatSeconds(sec: number): string {
  const safe = Math.max(0, Math.ceil(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export const RestTimerBar: React.FC<RestTimerBarProps> = ({ endsAtMs, onAdd30, onSkip }) => {
  const [remainingSec, setRemainingSec] = useState(0);

  useEffect(() => {
    if (!endsAtMs) {
      setRemainingSec(0);
      return;
    }

    const compute = () => {
      const diff = (endsAtMs - Date.now()) / 1000;
      setRemainingSec(Math.max(0, diff));
    };

    compute();
    const interval = window.setInterval(compute, 250);
    const onVisibility = () => {
      if (!document.hidden) compute();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [endsAtMs]);

  if (!endsAtMs) return null;

  const done = remainingSec <= 0;

  return (
    <div id="rest-timer-bar" className="rest-timer-bar" role="timer" aria-live="polite">
      <div>
        <div style={{ fontSize: 11, opacity: 0.78, fontWeight: 600 }}>
          {done ? 'Descanso completado' : 'Descanso activo'}
        </div>
        <div id="rest-timer-remaining" className="rest-timer-time">
          {done ? '¡A por la serie!' : formatSeconds(remainingSec)}
        </div>
      </div>
      <div className="rest-timer-actions">
        <button id="rest-timer-add30-btn" type="button" onClick={onAdd30}>
          +30 s
        </button>
        <button id="rest-timer-skip-btn" type="button" onClick={onSkip}>
          {done ? 'Cerrar' : 'Saltar'}
        </button>
      </div>
    </div>
  );
};
