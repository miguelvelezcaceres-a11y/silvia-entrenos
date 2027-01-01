import React from 'react';
import type { MuscleGroup } from '../../types/models';

export const SunWavesEmptyIllustration: React.FC = () => (
  <svg
    width="124"
    height="76"
    viewBox="0 0 124 76"
    fill="none"
    aria-hidden="true"
  >
    {/* Hojas salvia suaves */}
    <path
      d="M20 48c-5-8-12-10-12-10s1 8 8 12c2 1 4-1 4-2z"
      fill="#7A8B6F"
      opacity="0.55"
    />
    <path
      d="M104 48c5-8 12-10 12-10s-1 8-8 12c-2 1-4-1-4-2z"
      fill="#7A8B6F"
      opacity="0.55"
    />
    {/* Sol semicircular melocotón */}
    <path d="M32 50a30 30 0 0 1 60 0Z" fill="#E8A87C" opacity="0.85" />
    {/* Línea fina dorada horizonte */}
    <line x1="16" y1="50" x2="108" y2="50" stroke="#C6A15B" strokeWidth="1.2" opacity="0.7" />
    {/* Olas finas turquesa y rosa */}
    <path
      d="M22 59c10-5 20 5 30 0s20 5 30 0 14 3 20 0"
      stroke="#4E7E7A"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
    <path
      d="M30 68c9-4 18 4 27 0s18 4 27 0"
      stroke="#C99A9C"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
  </svg>
);

export const WeeklyProgressRing: React.FC<{
  completed: number;
  target: number;
}> = ({ completed, target }) => {
  const size = 84;
  const stroke = 10;
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(1, target > 0 ? completed / target : 0));
  const offset = circ * (1 - pct);

  return (
    <div className="weekly-ring-wrap" aria-label={`Progreso semanal: ${completed} de ${target}`}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--sand)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="var(--accent)"
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
          style={{ transition: 'stroke-dashoffset 320ms cubic-bezier(0.22, 1, 0.36, 1)' }}
        />
      </svg>
      <span className="weekly-ring-value">
        {completed}/{target}
      </span>
    </div>
  );
};

export const ExerciseThumbIllustration: React.FC<{ muscle: MuscleGroup }> = ({ muscle }) => {
  const isLower =
    muscle === 'cuadriceps' ||
    muscle === 'gluteo' ||
    muscle === 'isquios' ||
    muscle === 'aductores' ||
    muscle === 'gemelo';
  const isBack = muscle === 'espalda' || muscle === 'hombro_posterior' || muscle === 'biceps';
  const primary = isLower ? '#C99A9C' : isBack ? '#7A8B6F' : '#E8A87C';
  const line = isLower ? '#7A2E3A' : isBack ? '#4E7E7A' : '#5C3A2E';

  return (
    <div className="exercise-thumb" aria-hidden="true">
      <svg width="52" height="52" viewBox="0 0 52 52" fill="none">
        <rect width="52" height="52" rx="16" fill="#E8DCCB" opacity="0.55" />
        <circle cx="26" cy="24" r="11" fill={primary} opacity="0.72" />
        <path
          d="M11 36c6-4 12 4 18 0s8 3 12 0"
          stroke={line}
          strokeWidth="1.8"
          strokeLinecap="round"
          opacity="0.78"
        />
        <line x1="18" y1="42" x2="34" y2="42" stroke="#C6A15B" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
    </div>
  );
};
