import React from 'react';
import type {
  ExerciseProgressionPoint,
  ReadinessPoint,
  ResolvedDeclarativeChart,
  WeeklyMuscleVolumeItem,
} from '../../domain/analyticsEngine';
import { formatNumberEs } from '../../domain/decimalParser';
import { SunWavesEmptyIllustration } from '../ui/MinimalIllustrations';

const COLOR_MAP: Record<string, string> = {
  primary: '#7A2E3A',
  secondary: '#C99A9C',
  success: '#7A8B6F',
  warning: '#E8A87C',
  sea: '#4E7E7A',
};

/**
 * Gráfica semanal de barras: barras en --rose, semana actual en --accent,
 * esquinas superiores redondeadas 6px, sin rejilla dura, solo línea base --sand.
 */
export const WeeklyConsistencyBarSvg: React.FC<{
  weeks: Array<{ label: string; count: number; isCurrent: boolean }>;
}> = ({ weeks }) => {
  const width = 320;
  const height = 160;
  const pad = { top: 18, right: 10, bottom: 28, left: 10 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;
  const maxVal = Math.max(4, ...weeks.map((w) => w.count));
  const step = innerW / Math.max(1, weeks.length);
  const barW = Math.min(30, step * 0.56);

  return (
    <div className="chart-wrap">
      <svg
        data-chart-id="weekly-consistency-bars"
        viewBox={`0 0 ${width} ${height}`}
        className="chart-svg"
        role="img"
        aria-label="Sesiones por semana"
      >
        {/* Única línea base --sand, sin rejilla dura */}
        <line
          x1={pad.left}
          x2={width - pad.right}
          y1={pad.top + innerH}
          y2={pad.top + innerH}
          stroke="var(--sand)"
          strokeWidth="1.5"
        />

        {weeks.map((w, i) => {
          const cx = pad.left + i * step + step / 2;
          const x = cx - barW / 2;
          const h = w.count > 0 ? Math.max(10, (w.count / maxVal) * innerH) : 4;
          const y = pad.top + innerH - h;
          const fill = w.isCurrent
            ? 'var(--accent)'
            : w.count > 0
              ? 'var(--rose)'
              : 'var(--sand)';

          return (
            <g key={`${w.label}-${i}`}>
              <path
                className="bar-anim"
                d={
                  h >= 6
                    ? `M ${x} ${pad.top + innerH} L ${x} ${y + 6} Q ${x} ${y} ${x + 6} ${y} L ${x + barW - 6} ${y} Q ${x + barW} ${y} ${x + barW} ${y + 6} L ${x + barW} ${pad.top + innerH} Z`
                    : `M ${x} ${pad.top + innerH} L ${x} ${y} L ${x + barW} ${y} L ${x + barW} ${pad.top + innerH} Z`
                }
                fill={fill}
              >
                <title>{`${w.label}: ${w.count} sesiones`}</title>
              </path>
              {w.count > 0 && (
                <text
                  x={cx}
                  y={y - 6}
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight="600"
                  fill={w.isCurrent ? 'var(--accent)' : 'var(--text-muted)'}
                  fontFamily="Manrope, sans-serif"
                >
                  {w.count}
                </text>
              )}
              <text
                x={cx}
                y={height - 8}
                textAnchor="middle"
                fontSize="11"
                fontWeight={w.isCurrent ? '700' : '500'}
                fill={w.isCurrent ? 'var(--accent)' : 'var(--text-muted)'}
                fontFamily="Manrope, sans-serif"
              >
                {w.label}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
};

interface ProgressionLineSvgProps {
  points: ExerciseProgressionPoint[];
  metric: 'top_weight' | 'e1rm' | 'volume';
  onStartWorkout?: () => void;
}

export const ProgressionLineSvg: React.FC<ProgressionLineSvgProps> = ({
  points,
  metric,
  onStartWorkout,
}) => {
  if (points.length === 0) {
    return (
      <div className="chart-empty">
        <SunWavesEmptyIllustration />
        <p style={{ fontFamily: 'var(--font-display)', fontSize: 17, color: 'var(--text)' }}>
          Tu curva empieza aquí
        </p>
        <p className="card-subtitle">
          Cuando registres tus primeras series efectivas aparecerá tu evolución, poco a poco.
        </p>
        {onStartWorkout && (
          <button type="button" className="btn btn-secondary btn-sm" onClick={onStartWorkout}>
            Ir a mi entreno
          </button>
        )}
      </div>
    );
  }

  const width = 320;
  const height = 190;
  const pad = { top: 20, right: 14, bottom: 30, left: 38 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;

  const getVal = (p: ExerciseProgressionPoint) =>
    metric === 'top_weight' ? p.topWeightKg : metric === 'e1rm' ? p.e1rmKg : p.volumeKg;

  const values = points.map(getVal);
  const rawMin = Math.min(...values);
  const rawMax = Math.max(...values);
  const minVal = Math.max(0, Math.floor(rawMin === rawMax ? rawMin * 0.85 : rawMin * 0.92));
  const maxVal = rawMax === rawMin ? rawMax + 5 : Math.ceil(rawMax * 1.08);
  const span = Math.max(1, maxVal - minVal);

  const xAt = (idx: number) =>
    points.length === 1 ? pad.left + innerW / 2 : pad.left + (idx / (points.length - 1)) * innerW;
  const yAt = (val: number) => pad.top + innerH - ((val - minVal) / span) * innerH;

  const linePath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${xAt(i).toFixed(1)} ${yAt(getVal(p)).toFixed(1)}`)
    .join(' ');
  const areaPath =
    points.length > 1
      ? `${linePath} L ${xAt(points.length - 1).toFixed(1)} ${(pad.top + innerH).toFixed(1)} L ${xAt(0).toFixed(1)} ${(pad.top + innerH).toFixed(1)} Z`
      : '';

  return (
    <div className="chart-wrap">
      <svg
        data-chart-id="live-progression-chart"
        viewBox={`0 0 ${width} ${height}`}
        className="chart-svg"
        role="img"
        aria-label="Gráfica de progresión del ejercicio"
      >
        {/* Solo línea base suave --sand */}
        <line
          x1={pad.left}
          x2={width - pad.right}
          y1={pad.top + innerH}
          y2={pad.top + innerH}
          stroke="var(--sand)"
          strokeWidth="1.5"
        />
        <text
          x={pad.left - 8}
          y={yAt(maxVal) + 4}
          textAnchor="end"
          fontSize="10"
          fill="var(--text-muted)"
          fontFamily="Manrope, sans-serif"
        >
          {formatNumberEs(maxVal, 0)}
        </text>
        <text
          x={pad.left - 8}
          y={pad.top + innerH + 3}
          textAnchor="end"
          fontSize="10"
          fill="var(--text-muted)"
          fontFamily="Manrope, sans-serif"
        >
          {formatNumberEs(minVal, 0)}
        </text>

        {metric === 'volume' ? (
          points.map((p, i) => {
            const val = getVal(p);
            const barW = Math.min(28, Math.max(12, innerW / Math.max(1, points.length) - 8));
            const x = xAt(i) - barW / 2;
            const y = yAt(val);
            const h = Math.max(2, pad.top + innerH - y);
            const r = Math.min(6, h / 2, barW / 2);
            const base = pad.top + innerH;
            const topY = base - h;
            const isLast = i === points.length - 1;
            return (
              <path
                key={p.date}
                data-point-date={p.date}
                className="bar-anim"
                d={`M ${x} ${base} L ${x} ${topY + r} Q ${x} ${topY} ${x + r} ${topY} L ${x + barW - r} ${topY} Q ${x + barW} ${topY} ${x + barW} ${topY + r} L ${x + barW} ${base} Z`}
                fill={isLast ? 'var(--accent)' : 'var(--rose)'}
              >
                <title>{`${p.date}: ${formatNumberEs(val)} kg·reps`}</title>
              </path>
            );
          })
        ) : (
          <>
            {areaPath && <path d={areaPath} fill="var(--rose)" opacity="0.2" />}
            {points.length > 1 && (
              <path
                d={linePath}
                fill="none"
                stroke="var(--accent)"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
            {points.map((p, i) => {
              const cx = xAt(i);
              const cy = yAt(getVal(p));
              const fill = p.isPr ? 'var(--gold)' : p.jointComfort === 'red' ? 'var(--accent)' : 'var(--accent)';
              return (
                <g key={p.date} data-point-date={p.date}>
                  <circle cx={cx} cy={cy} r={p.isPr ? 5.5 : 4.5} fill={fill} stroke="var(--surface)" strokeWidth="2">
                    <title>
                      {`${p.date}: ${formatNumberEs(getVal(p))} kg (${p.topWeightKg} kg × ${p.bestReps} @ RIR ${p.rir})`}
                    </title>
                  </circle>
                </g>
              );
            })}
          </>
        )}

        {points.map((p, i) => {
          const skip = points.length > 6 && i % 2 === 1 && i !== points.length - 1;
          if (skip) return null;
          return (
            <text
              key={`lbl-${p.date}`}
              x={xAt(i)}
              y={height - 8}
              textAnchor="middle"
              fontSize="10"
              fill="var(--text-muted)"
              fontFamily="Manrope, sans-serif"
            >
              {p.date.slice(5)}
            </text>
          );
        })}
      </svg>
    </div>
  );
};

export const WeeklyMuscleVolumeSvg: React.FC<{ items: WeeklyMuscleVolumeItem[] }> = ({ items }) => {
  const width = 320;
  const barRowH = 24;
  const pad = { top: 8, right: 28, bottom: 8, left: 96 };
  const height = pad.top + pad.bottom + items.length * barRowH;
  const innerW = width - pad.left - pad.right;
  const maxVal = Math.max(14, ...items.map((i) => Math.max(i.actualSets, i.maxSets)));

  return (
    <div className="chart-wrap">
      <svg
        data-chart-id="weekly-muscle-volume-chart"
        viewBox={`0 0 ${width} ${height}`}
        className="chart-svg"
        role="img"
        aria-label="Series semanales efectivas por grupo muscular"
      >
        {items.map((item, idx) => {
          const y = pad.top + idx * barRowH;
          const barW = (item.actualSets / maxVal) * innerW;
          const bandX = pad.left + (item.minSets / maxVal) * innerW;
          const bandW = ((item.maxSets - item.minSets) / maxVal) * innerW;
          const fill =
            item.actualSets >= item.minSets ? 'var(--accent)' : 'var(--rose)';

          return (
            <g key={item.muscle}>
              <text
                x={pad.left - 8}
                y={y + 15}
                textAnchor="end"
                fontSize="11"
                fill="var(--text)"
                fontFamily="Manrope, sans-serif"
              >
                {item.labelEs}
              </text>
              <rect
                x={pad.left}
                y={y + 6}
                width={innerW}
                height={10}
                rx="5"
                fill="var(--sand)"
              />
              <rect
                x={bandX}
                y={y + 4}
                width={Math.max(4, bandW)}
                height={14}
                rx="4"
                fill="var(--sage)"
                opacity="0.28"
              />
              {barW > 0 && (
                <rect x={pad.left} y={y + 6} width={barW} height={10} rx="5" fill={fill} />
              )}
              <text
                x={width - pad.right + 6}
                y={y + 15}
                fontSize="11"
                fontWeight="600"
                fill="var(--text-muted)"
                fontFamily="Manrope, sans-serif"
              >
                {item.actualSets}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
};

export const ReadinessTrendSvg: React.FC<{ points: ReadinessPoint[] }> = ({ points }) => {
  if (points.length === 0) {
    return (
      <div className="chart-empty">
        <p className="card-subtitle">
          Guarda tu check-in diario para observar cómo acompañan tu energía y descanso.
        </p>
      </div>
    );
  }

  const width = 320;
  const height = 165;
  const pad = { top: 14, right: 12, bottom: 26, left: 26 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;

  const xAt = (i: number) =>
    points.length === 1 ? pad.left + innerW / 2 : pad.left + (i / (points.length - 1)) * innerW;
  const yAt = (v: number) => pad.top + innerH - (v / 10) * innerH;

  const buildPath = (key: 'energy' | 'sleep' | 'sessionRpe') => {
    let d = '';
    points.forEach((pt, idx) => {
      const val = pt[key];
      if (val === null || val === undefined) return;
      d += d ? ` L ${xAt(idx).toFixed(1)} ${yAt(val).toFixed(1)}` : `M ${xAt(idx).toFixed(1)} ${yAt(val).toFixed(1)}`;
    });
    return d;
  };

  return (
    <div className="chart-wrap">
      <svg
        data-chart-id="readiness-trend-chart"
        viewBox={`0 0 ${width} ${height}`}
        className="chart-svg"
        role="img"
        aria-label="Tendencia de energía, sueño y esfuerzo"
      >
        <line
          x1={pad.left}
          x2={width - pad.right}
          y1={pad.top + innerH}
          y2={pad.top + innerH}
          stroke="var(--sand)"
          strokeWidth="1.5"
        />

        <path d={buildPath('energy')} fill="none" stroke="var(--sage)" strokeWidth="2.2" strokeLinecap="round" />
        <path d={buildPath('sleep')} fill="none" stroke="var(--sea)" strokeWidth="2" strokeLinecap="round" />
        <path
          d={buildPath('sessionRpe')}
          fill="none"
          stroke="var(--accent)"
          strokeWidth="2"
          strokeDasharray="4 4"
          strokeLinecap="round"
        />

        {(() => {
          const step = Math.max(1, Math.ceil(points.length / 4));
          let lastShownIdx = -99;
          return points.map((pt, i) => {
            const isLast = i === points.length - 1;
            const showTick =
              points.length <= 5 ||
              (i % step === 0 && (!isLast ? points.length - 1 - i >= Math.max(2, Math.ceil(step * 0.6)) : true)) ||
              (isLast && i - lastShownIdx >= 2);
            if (showTick) lastShownIdx = i;
            return (
              <g key={pt.date}>
                {pt.energy !== null && <circle cx={xAt(i)} cy={yAt(pt.energy)} r="3.5" fill="var(--sage)" />}
                {pt.sleep !== null && <circle cx={xAt(i)} cy={yAt(pt.sleep)} r="3.5" fill="var(--sea)" />}
                {pt.sessionRpe !== null && (
                  <circle cx={xAt(i)} cy={yAt(pt.sessionRpe)} r="3.5" fill="var(--accent)" />
                )}
                {showTick && (
                  <text
                    x={xAt(i)}
                    y={height - 6}
                    textAnchor="middle"
                    fontSize="10"
                    fill="var(--text-muted)"
                    fontFamily="Manrope, sans-serif"
                  >
                    {pt.date.slice(5)}
                  </text>
                )}
              </g>
            );
          });
        })()}
      </svg>
    </div>
  );
};

export const DeclarativeChartSvg: React.FC<{ chart: ResolvedDeclarativeChart }> = ({ chart }) => {
  const hasData =
    chart.labels.length > 0 &&
    chart.series.some((s) => s.values.some((v) => v !== null && Number.isFinite(v)));

  if (!hasData) {
    return (
      <div className="chart-empty">
        <SunWavesEmptyIllustration />
        <p className="card-subtitle">
          Aún no hay suficientes registros para esta gráfica.
        </p>
      </div>
    );
  }

  const width = 320;
  const height = 195;
  const pad = { top: 18, right: 12, bottom: 42, left: 32 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;

  const flatNums = chart.series.flatMap((s) =>
    s.values.filter((v): v is number => v !== null && Number.isFinite(v))
  );
  const autoMin = chart.chartType === 'bar' || chart.chartType === 'grouped-bar' ? 0 : Math.min(...flatNums) * 0.9;
  const autoMax = Math.max(1, ...flatNums) * 1.12;
  const minVal =
    chart.yDomain && chart.yDomain[0] !== 'auto' ? chart.yDomain[0] : Math.max(0, Math.floor(autoMin));
  const maxVal =
    chart.yDomain && chart.yDomain[1] !== 'auto' ? chart.yDomain[1] : Math.max(minVal + 1, Math.ceil(autoMax));
  const span = Math.max(1, maxVal - minVal);
  const yAt = (v: number) => pad.top + innerH - ((v - minVal) / span) * innerH;

  const isBar = chart.chartType === 'bar' || chart.chartType === 'grouped-bar';
  const count = chart.labels.length;
  const xStep = innerW / Math.max(1, count);
  const xLine = (i: number) =>
    count === 1 ? pad.left + innerW / 2 : pad.left + (i / (count - 1)) * innerW;

  return (
    <div className="chart-wrap">
      <svg
        data-chart-id={`ai-chart-${chart.id}`}
        viewBox={`0 0 ${width} ${height}`}
        className="chart-svg"
        role="img"
        aria-label={chart.title}
      >
        {chart.referenceBand && (
          <rect
            x={pad.left}
            y={yAt(Math.min(maxVal, chart.referenceBand.max))}
            width={innerW}
            height={Math.max(
              2,
              yAt(Math.max(minVal, chart.referenceBand.min)) -
                yAt(Math.min(maxVal, chart.referenceBand.max))
            )}
            fill="var(--sage)"
            opacity="0.14"
          />
        )}

        {/* Solo línea base suave --sand */}
        <line
          x1={pad.left}
          x2={width - pad.right}
          y1={pad.top + innerH}
          y2={pad.top + innerH}
          stroke="var(--sand)"
          strokeWidth="1.5"
        />

        {isBar
          ? chart.labels.map((lbl, i) => {
              const sCount = chart.series.length;
              const groupW = Math.min(54, xStep * 0.68);
              const barW = Math.max(6, Math.min(34, groupW / Math.max(1, sCount) - 2));
              const groupStart = pad.left + i * xStep + (xStep - (barW * sCount + (sCount - 1) * 2)) / 2;
              const isLast = i === count - 1;
              return (
                <g key={`${lbl}-${i}`}>
                  {chart.series.map((s, si) => {
                    const val = s.values[i] ?? 0;
                    const y = yAt(val);
                    const h = Math.max(2, pad.top + innerH - y);
                    const r = Math.min(6, h / 2, barW / 2);
                    const base = pad.top + innerH;
                    const topY = base - h;
                    const bx = groupStart + si * (barW + 2);
                    const fill =
                      sCount === 1
                        ? isLast
                          ? 'var(--accent)'
                          : 'var(--rose)'
                        : COLOR_MAP[s.colorToken] ?? 'var(--rose)';
                    return (
                      <path
                        key={s.name}
                        className="bar-anim"
                        d={`M ${bx} ${base} L ${bx} ${topY + r} Q ${bx} ${topY} ${bx + r} ${topY} L ${bx + barW - r} ${topY} Q ${bx + barW} ${topY} ${bx + barW} ${topY + r} L ${bx + barW} ${base} Z`}
                        fill={fill}
                      >
                        <title>{`${lbl} · ${s.name}: ${val} ${chart.unit}`}</title>
                      </path>
                    );
                  })}
                </g>
              );
            })
          : chart.series.map((s) => {
              let path = '';
              s.values.forEach((v, idx) => {
                if (v === null || !Number.isFinite(v)) return;
                path += path ? ` L ${xLine(idx).toFixed(1)} ${yAt(v).toFixed(1)}` : `M ${xLine(idx).toFixed(1)} ${yAt(v).toFixed(1)}`;
              });
              const color = COLOR_MAP[s.colorToken] ?? 'var(--accent)';
              return (
                <g key={s.name}>
                  {path && (
                    <path d={path} fill="none" stroke={color} strokeWidth="2.3" strokeLinecap="round" />
                  )}
                  {s.values.map((v, idx) =>
                    v === null ? null : (
                      <circle key={idx} cx={xLine(idx)} cy={yAt(v)} r="3.5" fill={color}>
                        <title>{`${chart.labels[idx]} · ${s.name}: ${v} ${chart.unit}`}</title>
                      </circle>
                    )
                  )}
                </g>
              );
            })}

        {chart.labels.map((lbl, i) => {
          const skip = count > 8 && i % 2 === 1 && i !== count - 1;
          if (skip) return null;
          const x = isBar ? pad.left + i * xStep + xStep / 2 : xLine(i);
          return (
            <text
              key={`x-${i}`}
              x={x}
              y={height - 16}
              textAnchor="middle"
              fontSize="10"
              fill="var(--text-muted)"
              fontFamily="Manrope, sans-serif"
              transform={count > 6 ? `rotate(-24 ${x} ${height - 16})` : undefined}
            >
              {lbl.slice(0, 10)}
            </text>
          );
        })}
      </svg>
    </div>
  );
};
