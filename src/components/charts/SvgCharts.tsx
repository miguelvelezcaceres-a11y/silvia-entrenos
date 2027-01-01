import React from 'react';
import type {
  ExerciseProgressionPoint,
  ReadinessPoint,
  ResolvedDeclarativeChart,
  WeeklyMuscleVolumeItem,
} from '../../domain/analyticsEngine';
import { formatNumberEs } from '../../domain/decimalParser';

const COLOR_MAP: Record<string, string> = {
  primary: 'hsl(14, 70%, 46%)',
  secondary: 'hsl(212, 34%, 42%)',
  success: 'hsl(154, 48%, 32%)',
  warning: 'hsl(38, 86%, 40%)',
};

interface ProgressionLineSvgProps {
  points: ExerciseProgressionPoint[];
  metric: 'top_weight' | 'e1rm' | 'volume';
}

export const ProgressionLineSvg: React.FC<ProgressionLineSvgProps> = ({ points, metric }) => {
  if (points.length === 0) {
    return (
      <div className="chart-empty">
        Aún no hay series efectivas registradas para este ejercicio en este rango.
      </div>
    );
  }

  const width = 360;
  const height = 210;
  const pad = { top: 22, right: 18, bottom: 34, left: 44 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;

  const getVal = (p: ExerciseProgressionPoint) =>
    metric === 'top_weight' ? p.topWeightKg : metric === 'e1rm' ? p.e1rmKg : p.volumeKg;

  const values = points.map(getVal);
  const rawMin = Math.min(...values);
  const rawMax = Math.max(...values);
  const minVal = Math.max(0, Math.floor((rawMin === rawMax ? rawMin * 0.85 : rawMin * 0.92)));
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

  const ticks = [minVal, Math.round(minVal + span / 2), maxVal];
  const strokeColor = COLOR_MAP.primary;

  return (
    <div className="chart-wrap">
      <svg
        data-chart-id="live-progression-chart"
        viewBox={`0 0 ${width} ${height}`}
        className="chart-svg"
        role="img"
        aria-label="Gráfica de progresión del ejercicio"
      >
        {ticks.map((t, i) => {
          const y = yAt(t);
          return (
            <g key={i}>
              <line
                x1={pad.left}
                x2={width - pad.right}
                y1={y}
                y2={y}
                stroke="hsl(35, 16%, 88%)"
                strokeWidth="1"
              />
              <text
                x={pad.left - 8}
                y={y + 4}
                textAnchor="end"
                fontSize="10"
                fill="hsl(218, 10%, 46%)"
                fontFamily="JetBrains Mono, monospace"
              >
                {formatNumberEs(t, 0)}
              </text>
            </g>
          );
        })}

        {metric === 'volume' ? (
          points.map((p, i) => {
            const val = getVal(p);
            const barW = Math.min(34, Math.max(12, innerW / Math.max(1, points.length) - 8));
            const x = xAt(i) - barW / 2;
            const y = yAt(val);
            const h = Math.max(2, pad.top + innerH - y);
            return (
              <rect
                key={p.date}
                data-point-date={p.date}
                x={x}
                y={y}
                width={barW}
                height={h}
                rx="4"
                fill={p.jointComfort === 'red' ? 'hsl(4, 70%, 46%)' : strokeColor}
                opacity="0.9"
              >
                <title>
                  {`${p.date}: ${formatNumberEs(val)} kg·reps (${p.topWeightKg} kg × ${p.bestReps})`}
                </title>
              </rect>
            );
          })
        ) : (
          <>
            {areaPath && <path d={areaPath} fill="hsla(14, 70%, 46%, 0.12)" />}
            {points.length > 1 && (
              <path
                d={linePath}
                fill="none"
                stroke={strokeColor}
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
            {points.map((p, i) => {
              const cx = xAt(i);
              const cy = yAt(getVal(p));
              const fill =
                p.jointComfort === 'red'
                  ? 'hsl(4, 70%, 46%)'
                  : p.jointComfort === 'yellow'
                    ? 'hsl(38, 86%, 44%)'
                    : p.isPr
                      ? 'hsl(154, 48%, 32%)'
                      : strokeColor;
              return (
                <g key={p.date} data-point-date={p.date}>
                  <circle cx={cx} cy={cy} r={p.isPr ? 5.5 : 4.5} fill={fill} stroke="#fff" strokeWidth="1.5">
                    <title>
                      {`${p.date}: ${formatNumberEs(getVal(p))} kg (${p.topWeightKg} kg × ${p.bestReps} @ RIR ${p.rir})${p.isPr ? ' · PR' : ''}`}
                    </title>
                  </circle>
                  {p.isPr && (
                    <text
                      x={cx}
                      y={cy - 9}
                      textAnchor="middle"
                      fontSize="9"
                      fontWeight="700"
                      fill="hsl(154, 48%, 28%)"
                    >
                      PR
                    </text>
                  )}
                </g>
              );
            })}
          </>
        )}

        {points.map((p, i) => {
          const skip = points.length > 7 && i % 2 === 1 && i !== points.length - 1;
          if (skip) return null;
          return (
            <text
              key={`lbl-${p.date}`}
              x={xAt(i)}
              y={height - 10}
              textAnchor="middle"
              fontSize="10"
              fill="hsl(218, 10%, 46%)"
              fontFamily="JetBrains Mono, monospace"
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
  const width = 360;
  const barRowH = 24;
  const pad = { top: 10, right: 34, bottom: 10, left: 102 };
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
            item.actualSets >= item.minSets && item.actualSets <= item.maxSets
              ? COLOR_MAP.success
              : item.actualSets > item.maxSets
                ? COLOR_MAP.warning
                : COLOR_MAP.primary;

          return (
            <g key={item.muscle}>
              <text
                x={pad.left - 8}
                y={y + 15}
                textAnchor="end"
                fontSize="11"
                fill="hsl(218, 20%, 24%)"
              >
                {item.labelEs}
              </text>
              <rect
                x={pad.left}
                y={y + 5}
                width={innerW}
                height={12}
                rx="4"
                fill="hsl(36, 20%, 93%)"
              />
              <rect
                x={bandX}
                y={y + 3}
                width={Math.max(4, bandW)}
                height={16}
                rx="3"
                fill="hsla(154, 48%, 32%, 0.16)"
              />
              {barW > 0 && (
                <rect x={pad.left} y={y + 5} width={barW} height={12} rx="4" fill={fill} />
              )}
              <text
                x={width - pad.right + 6}
                y={y + 15}
                fontSize="10"
                fontWeight="700"
                fill="hsl(218, 16%, 28%)"
                fontFamily="JetBrains Mono, monospace"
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
        Guarda tu check-in diario para ver cómo influyen energía y sueño en tus sesiones.
      </div>
    );
  }

  const width = 360;
  const height = 190;
  const pad = { top: 18, right: 16, bottom: 30, left: 32 };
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
      const x = xAt(idx).toFixed(1);
      const y = yAt(val).toFixed(1);
      d += d ? ` L ${x} ${y}` : `M ${x} ${y}`;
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
        aria-label="Tendencia de energía, sueño y RPE de sesión"
      >
        {[0, 5, 10].map((tick) => (
          <g key={tick}>
            <line
              x1={pad.left}
              x2={width - pad.right}
              y1={yAt(tick)}
              y2={yAt(tick)}
              stroke="hsl(35, 16%, 88%)"
            />
            <text
              x={pad.left - 6}
              y={yAt(tick) + 4}
              textAnchor="end"
              fontSize="10"
              fill="hsl(218, 10%, 46%)"
              fontFamily="JetBrains Mono, monospace"
            >
              {tick}
            </text>
          </g>
        ))}

        <path d={buildPath('energy')} fill="none" stroke={COLOR_MAP.success} strokeWidth="2.2" />
        <path d={buildPath('sleep')} fill="none" stroke={COLOR_MAP.secondary} strokeWidth="2.2" />
        <path
          d={buildPath('sessionRpe')}
          fill="none"
          stroke={COLOR_MAP.warning}
          strokeWidth="2.2"
          strokeDasharray="4 3"
        />

        {points.map((pt, i) => (
          <g key={pt.date}>
            {pt.energy !== null && (
              <circle cx={xAt(i)} cy={yAt(pt.energy)} r="3.5" fill={COLOR_MAP.success} />
            )}
            {pt.sleep !== null && (
              <circle cx={xAt(i)} cy={yAt(pt.sleep)} r="3.5" fill={COLOR_MAP.secondary} />
            )}
            {pt.sessionRpe !== null && (
              <circle cx={xAt(i)} cy={yAt(pt.sessionRpe)} r="3.5" fill={COLOR_MAP.warning} />
            )}
            {(points.length <= 6 || i % 2 === 0 || i === points.length - 1) && (
              <text
                x={xAt(i)}
                y={height - 8}
                textAnchor="middle"
                fontSize="9"
                fill="hsl(218, 10%, 46%)"
                fontFamily="JetBrains Mono, monospace"
              >
                {pt.date.slice(5)}
              </text>
            )}
          </g>
        ))}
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
        Todavía no hay datos suficientes para esta consulta en vivo. Registra tus primeras sesiones.
      </div>
    );
  }

  const width = 360;
  const height = 210;
  const pad = { top: 20, right: 16, bottom: 44, left: 38 };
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
            fill="hsla(154, 48%, 32%, 0.12)"
          />
        )}

        {[minVal, Math.round(minVal + span / 2), maxVal].map((tick, idx) => (
          <g key={idx}>
            <line
              x1={pad.left}
              x2={width - pad.right}
              y1={yAt(tick)}
              y2={yAt(tick)}
              stroke="hsl(35, 16%, 88%)"
            />
            <text
              x={pad.left - 6}
              y={yAt(tick) + 4}
              textAnchor="end"
              fontSize="9"
              fill="hsl(218, 10%, 46%)"
              fontFamily="JetBrains Mono, monospace"
            >
              {tick}
            </text>
          </g>
        ))}

        {isBar
          ? chart.labels.map((lbl, i) => {
              const sCount = chart.series.length;
              const groupW = Math.min(68, xStep * 0.72);
              const barW = Math.max(6, Math.min(54, groupW / Math.max(1, sCount) - 2));
              const groupStart = pad.left + i * xStep + (xStep - (barW * sCount + (sCount - 1) * 2)) / 2;
              return (
                <g key={`${lbl}-${i}`}>
                  {chart.series.map((s, si) => {
                    const val = s.values[i] ?? 0;
                    const y = yAt(val);
                    const h = Math.max(1, pad.top + innerH - y);
                    return (
                      <rect
                        key={s.name}
                        x={groupStart + si * (barW + 2)}
                        y={y}
                        width={barW}
                        height={h}
                        rx="3"
                        fill={COLOR_MAP[s.colorToken] ?? COLOR_MAP.primary}
                      >
                        <title>{`${lbl} · ${s.name}: ${val} ${chart.unit}`}</title>
                      </rect>
                    );
                  })}
                </g>
              );
            })
          : chart.series.map((s) => {
              let path = '';
              s.values.forEach((v, idx) => {
                if (v === null || !Number.isFinite(v)) return;
                const px = xLine(idx).toFixed(1);
                const py = yAt(v).toFixed(1);
                path += path ? ` L ${px} ${py}` : `M ${px} ${py}`;
              });
              const color = COLOR_MAP[s.colorToken] ?? COLOR_MAP.primary;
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
              fontSize="9"
              fill="hsl(218, 10%, 46%)"
              transform={count > 6 ? `rotate(-25 ${x} ${height - 16})` : undefined}
            >
              {lbl.slice(0, 10)}
            </text>
          );
        })}
      </svg>
    </div>
  );
};
