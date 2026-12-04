import React, { useMemo, useRef, useState } from 'react';
import type { WeatherSample } from '../types/weather';
import { formatTimestamp } from '../lib/weatherSync';

export interface ChartSeriesDef {
  key: string;
  label: string;
  color: string;
  dashed?: boolean;
  getValue: (sample: WeatherSample) => number | null;
}

interface TelemetryChartProps {
  title: string;
  unit: string;
  decimals: number;
  minSpan: number;
  bounds?: [number, number];
  samples: WeatherSample[];
  series: ChartSeriesDef[];
  rangeStartMs: number;
  rangeEndMs: number;
  catchUpWindow?: { startMs: number; endMs: number } | null;
  selectedTimestamp: number | null;
  onSelectSample: (sample: WeatherSample | null) => void;
}

export const TelemetryChart: React.FC<TelemetryChartProps> = ({
  title,
  unit,
  decimals,
  minSpan,
  bounds,
  samples,
  series,
  rangeStartMs,
  rangeEndMs,
  catchUpWindow,
  selectedTimestamp,
  onSelectSample,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [hoverSample, setHoverSample] = useState<WeatherSample | null>(null);

  const width = 760;
  const height = 210;
  const padL = 52;
  const padR = 16;
  const padT = 14;
  const padB = 28;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;
  const spanMs = Math.max(1, rangeEndMs - rangeStartMs);

  const { lo, hi, validSamples } = useMemo(() => {
    const valid = samples.filter((s) => series.some((sr) => sr.getValue(s) !== null));
    const values: number[] = [];
    for (const s of valid) {
      for (const sr of series) {
        const v = sr.getValue(s);
        if (v !== null) values.push(v);
      }
    }

    if (!values.length) {
      return { lo: bounds ? bounds[0] : 0, hi: bounds ? bounds[1] : 10, validSamples: valid };
    }

    let minV = Math.min(...values);
    let maxV = Math.max(...values);
    if (maxV - minV < minSpan) {
      const mid = (maxV + minV) / 2;
      minV = mid - minSpan / 2;
      maxV = mid + minSpan / 2;
    }
    const margin = (maxV - minV) * 0.1;
    minV -= margin;
    maxV += margin;
    if (bounds) {
      minV = Math.max(minV, bounds[0]);
      maxV = Math.min(maxV, bounds[1]);
    }
    if (maxV <= minV) maxV = minV + 1;

    return { lo: minV, hi: maxV, validSamples: valid };
  }, [samples, series, minSpan, bounds]);

  const toX = (ts: number) => padL + ((ts - rangeStartMs) / spanMs) * plotW;
  const toY = (v: number) => padT + (1 - (v - lo) / (hi - lo)) * plotH;

  const activeSample =
    hoverSample ??
    (selectedTimestamp !== null
      ? validSamples.find((s) => s.timestamp === selectedTimestamp) ?? null
      : null) ??
    validSamples[validSamples.length - 1] ??
    null;

  const handlePointer = (clientX: number, commitSelection: boolean) => {
    const svg = svgRef.current;
    if (!svg || !validSamples.length) return;
    const rect = svg.getBoundingClientRect();
    const relX = ((clientX - rect.left) / rect.width) * width;
    const clampedX = Math.max(padL, Math.min(padL + plotW, relX));
    const targetTs = rangeStartMs + ((clampedX - padL) / plotW) * spanMs;

    let nearest = validSamples[0];
    let bestDist = Math.abs(nearest.timestamp - targetTs);
    for (const s of validSamples) {
      const d = Math.abs(s.timestamp - targetTs);
      if (d < bestDist) {
        bestDist = d;
        nearest = s;
      }
    }
    setHoverSample(nearest);
    if (commitSelection) {
      onSelectSample(nearest);
    }
  };

  const yTicks = [0, 0.5, 1].map((frac) => {
    const val = lo + (hi - lo) * frac;
    return { val, y: toY(val) };
  });

  const xTicks = [0, 0.25, 0.5, 0.75, 1].map((frac) => {
    const ts = rangeStartMs + spanMs * frac;
    const ageHours = Math.round((rangeEndMs - ts) / 3_600_000);
    const label =
      frac === 1
        ? 'Now'
        : ageHours >= 48
          ? `-${Math.round(ageHours / 24)}d`
          : `-${ageHours}h`;
    return { frac, x: padL + frac * plotW, label };
  });

  const catchUpRect = useMemo(() => {
    if (!catchUpWindow) return null;
    const clampedStart = Math.max(rangeStartMs, catchUpWindow.startMs);
    const clampedEnd = Math.min(rangeEndMs, catchUpWindow.endMs);
    if (clampedEnd <= clampedStart) return null;
    const x1 = toX(clampedStart);
    const x2 = toX(clampedEnd);
    return { x: x1, width: Math.max(4, x2 - x1) };
  }, [catchUpWindow, rangeStartMs, rangeEndMs, spanMs]);

  const primarySeries = series[0];
  const activePrimaryVal = activeSample ? primarySeries.getValue(activeSample) : null;

  return (
    <section className="mw-card p-5">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-3">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          <h3 className="text-sm font-semibold">{title}</h3>
          <div className="mw-muted flex flex-wrap items-center gap-3 text-xs">
            {series.map((sr) => (
              <span key={sr.key} className="inline-flex items-center gap-1.5">
                <span
                  className="inline-block h-2 w-2 rounded-full"
                  style={{ backgroundColor: sr.color }}
                />
                <span>{sr.label}</span>
              </span>
            ))}
            {catchUpRect && (
              <span
                className="inline-flex items-center gap-1.5 font-medium"
                style={{ color: 'var(--mw-sync)' }}
              >
                <span
                  className="inline-block h-2.5 w-2.5 rounded-xs border"
                  style={{
                    backgroundColor: 'color-mix(in srgb, var(--mw-sync) 20%, transparent)',
                    borderColor: 'color-mix(in srgb, var(--mw-sync) 55%, transparent)',
                  }}
                />
                <span>Synced on last connect</span>
              </span>
            )}
          </div>
        </div>

        <div className="mw-muted font-mono text-xs tabular-nums">
          {activeSample && activePrimaryVal !== null ? (
            <>
              <span className="font-semibold" style={{ color: 'var(--mw-ink)' }}>
                {activePrimaryVal.toFixed(decimals)} {unit}
              </span>
              <span className="mx-1.5 opacity-60">·</span>
              <span>{formatTimestamp(activeSample.timestamp)}</span>
            </>
          ) : (
            <span>No readings in range</span>
          )}
        </div>
      </div>

      <svg
        ref={svgRef}
        viewBox={`0 0 ${width} ${height}`}
        className="block h-[210px] w-full cursor-crosshair select-none touch-pan-y"
        onPointerMove={(e) => handlePointer(e.clientX, false)}
        onPointerDown={(e) => handlePointer(e.clientX, true)}
        onPointerLeave={() => setHoverSample(null)}
        role="img"
        aria-label={title}
      >
        {catchUpRect && (
          <rect
            x={catchUpRect.x}
            y={padT}
            width={catchUpRect.width}
            height={plotH}
            style={{ fill: 'var(--mw-sync)', fillOpacity: 0.13 }}
          />
        )}

        {yTicks.map((tick, idx) => (
          <g key={idx}>
            <line
              x1={padL}
              x2={width - padR}
              y1={tick.y}
              y2={tick.y}
              style={{ stroke: 'var(--mw-border)' }}
              strokeOpacity={0.7}
              strokeWidth={1}
            />
            <text
              x={padL - 8}
              y={tick.y + 4}
              textAnchor="end"
              className="font-mono text-[11px]"
              style={{ fill: 'var(--mw-ink-muted)' }}
            >
              {tick.val.toFixed(decimals)}
            </text>
          </g>
        ))}

        {xTicks.map((tick, idx) => (
          <text
            key={idx}
            x={tick.x}
            y={height - 7}
            textAnchor={tick.frac === 0 ? 'start' : tick.frac === 1 ? 'end' : 'middle'}
            className="font-mono text-[11px]"
            style={{ fill: 'var(--mw-ink-muted)' }}
          >
            {tick.label}
          </text>
        ))}

        {validSamples.length === 0 ? (
          <text
            x={width / 2}
            y={height / 2}
            textAnchor="middle"
            className="fill-slate-400 text-xs dark:fill-slate-500"
          >
            Connect to MikeWeather Wi-Fi to download sensor history
          </text>
        ) : (
          series.map((sr, srIdx) => {
            const segments: Array<Array<[number, number]>> = [];
            let current: Array<[number, number]> | null = null;
            let prevTs: number | null = null;

            for (const s of samples) {
              const v = sr.getValue(s);
              if (v === null) {
                current = null;
                prevTs = null;
                continue;
              }
              // Break line across large telemetry gaps (> 4.5 hours for coarse or > 45m for 24h)
              const gapThreshold = spanMs <= 86_400_000 ? 45 * 60_000 : 8 * 3_600_000;
              if (prevTs !== null && s.timestamp - prevTs > gapThreshold) {
                current = null;
              }
              if (!current) {
                current = [];
                segments.push(current);
              }
              current.push([toX(s.timestamp), toY(v)]);
              prevTs = s.timestamp;
            }

            return (
              <g key={sr.key}>
                {segments.map((seg, segIdx) => {
                  if (seg.length === 1) {
                    return (
                      <circle
                        key={segIdx}
                        cx={seg[0][0]}
                        cy={seg[0][1]}
                        r={3}
                        fill={sr.color}
                      />
                    );
                  }
                  const linePath = seg
                    .map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`)
                    .join('');
                  const base = padT + plotH;
                  const areaPath = `${linePath}L${seg[seg.length - 1][0].toFixed(1)} ${base}L${seg[0][0].toFixed(1)} ${base}Z`;

                  return (
                    <g key={segIdx}>
                      {srIdx === 0 && (
                        <path d={areaPath} fill={sr.color} fillOpacity={0.08} />
                      )}
                      <path
                        d={linePath}
                        fill="none"
                        stroke={sr.color}
                        strokeWidth={srIdx === 0 ? 2 : 1.4}
                        strokeDasharray={sr.dashed ? '4 3' : undefined}
                        strokeLinejoin="round"
                        strokeLinecap="round"
                      />
                    </g>
                  );
                })}
              </g>
            );
          })
        )}

        {activeSample && validSamples.length > 0 && (
          <g>
            <line
              x1={toX(activeSample.timestamp)}
              x2={toX(activeSample.timestamp)}
              y1={padT}
              y2={padT + plotH}
              className="stroke-slate-400 dark:stroke-slate-500"
              strokeWidth={1}
              strokeDasharray="3 3"
            />
            {series.map((sr) => {
              const v = sr.getValue(activeSample);
              if (v === null) return null;
              return (
                <circle
                  key={sr.key}
                  cx={toX(activeSample.timestamp)}
                  cy={toY(v)}
                  r={4}
                  fill={sr.color}
                  stroke="#ffffff"
                  strokeWidth={1.5}
                />
              );
            })}
          </g>
        )}
      </svg>
    </section>
  );
};
