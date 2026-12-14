import React from 'react';
import { formatTimeShort } from '../lib/export';
import type { VisitRecord } from '../types/clinical';

interface VitalsSparklineProps {
  visits: VisitRecord[];
}

interface SeriesSpec {
  id: 'bp' | 'hb' | 'rbs';
  label: string;
  unit: string;
  color: string;
  secondaryColor?: string;
  points: Array<{ label: string; value: number; secondary?: number }>;
}

function buildPolylinePoints(
  values: number[],
  width: number,
  height: number,
  minVal: number,
  maxVal: number
): string {
  const padX = 8;
  const padY = 6;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;
  const span = Math.max(1, maxVal - minVal);

  return values
    .map((val, idx) => {
      const x =
        values.length === 1
          ? width / 2
          : padX + (idx / (values.length - 1)) * innerW;
      const y = padY + innerH - ((val - minVal) / span) * innerH;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
}

export const VitalsSparkline: React.FC<VitalsSparklineProps> = ({ visits }) => {
  // Chronological oldest -> newest
  const chronological = [...visits].sort(
    (a, b) => new Date(a.recorded_at).getTime() - new Date(b.recorded_at).getTime()
  );

  const series: SeriesSpec[] = [];

  const bpPoints = chronological
    .filter((v) => v.bp_systolic !== null && v.bp_diastolic !== null)
    .map((v) => ({
      label: formatTimeShort(v.recorded_at),
      value: v.bp_systolic as number,
      secondary: v.bp_diastolic as number,
    }));
  if (bpPoints.length > 0) {
    series.push({
      id: 'bp',
      label: 'Blood Pressure',
      unit: 'mmHg',
      color: '#B42318',
      secondaryColor: '#0F4C3A',
      points: bpPoints,
    });
  }

  const hbPoints = chronological
    .filter((v) => v.hb !== null)
    .map((v) => ({
      label: formatTimeShort(v.recorded_at),
      value: v.hb as number,
    }));
  if (hbPoints.length > 0) {
    series.push({
      id: 'hb',
      label: 'Hemoglobin (Hb)',
      unit: 'g/dL',
      color: '#9D174D',
      points: hbPoints,
    });
  }

  const rbsPoints = chronological
    .filter((v) => v.rbs !== null)
    .map((v) => ({
      label: formatTimeShort(v.recorded_at),
      value: v.rbs as number,
    }));
  if (rbsPoints.length > 0) {
    series.push({
      id: 'rbs',
      label: 'Blood Sugar (RBS)',
      unit: 'mg/dL',
      color: '#B54708',
      points: rbsPoints,
    });
  }

  if (series.length === 0) return null;

  const width = 220;
  const height = 48;

  return (
    <div className="space-y-2">
      <div className="text-[10px] font-semibold uppercase tracking-wider text-ink-tertiary">
        Vitals Trend ({chronological.length} visit{chronological.length > 1 ? 's' : ''})
      </div>
      <div className="grid grid-cols-1 gap-2">
        {series.map((s) => {
          const vals = s.points.map((p) => p.value);
          const secVals = s.points
            .map((p) => p.secondary)
            .filter((x): x is number => typeof x === 'number');
          const allVals = [...vals, ...secVals];
          const minVal = Math.min(...allVals) * 0.9;
          const maxVal = Math.max(...allVals) * 1.1;

          const latest = s.points[s.points.length - 1];
          const latestText =
            s.id === 'bp' && latest.secondary !== undefined
              ? `${latest.value}/${latest.secondary} ${s.unit}`
              : `${latest.value} ${s.unit}`;

          const polyPrimary = buildPolylinePoints(vals, width, height, minVal, maxVal);
          const polySecondary =
            secVals.length === vals.length && secVals.length > 0
              ? buildPolylinePoints(secVals, width, height, minVal, maxVal)
              : null;

          return (
            <div
              key={s.id}
              className="bg-paper border border-hairline rounded-[8px] px-3 py-2 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <div className="text-[10px] font-semibold uppercase tracking-wider text-ink-secondary">
                  {s.label}
                </div>
                <div className="font-mono text-[13px] font-semibold text-ink-primary mt-0.5">
                  {latestText}
                </div>
                <div className="font-mono text-[9px] text-ink-tertiary mt-0.5">
                  {s.points.length} reading{s.points.length > 1 ? 's' : ''}
                </div>
              </div>

              <svg
                viewBox={`0 0 ${width} ${height}`}
                className="w-[150px] h-[44px] shrink-0 overflow-visible"
                aria-label={`${s.label} sparkline`}
              >
                <line
                  x1="0"
                  y1={height / 2}
                  x2={width}
                  y2={height / 2}
                  stroke="#DCD7CC"
                  strokeDasharray="3 3"
                  strokeWidth="1"
                />
                {polySecondary && (
                  <polyline
                    fill="none"
                    stroke={s.secondaryColor}
                    strokeWidth="1.75"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    points={polySecondary}
                  />
                )}
                <polyline
                  fill="none"
                  stroke={s.color}
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={polyPrimary}
                />
                {s.points.map((pt, idx) => {
                  const padX = 8;
                  const padY = 6;
                  const innerW = width - padX * 2;
                  const innerH = height - padY * 2;
                  const span = Math.max(1, maxVal - minVal);
                  const cx =
                    s.points.length === 1
                      ? width / 2
                      : padX + (idx / (s.points.length - 1)) * innerW;
                  const cy = padY + innerH - ((pt.value - minVal) / span) * innerH;
                  return (
                    <circle
                      key={idx}
                      cx={cx}
                      cy={cy}
                      r="2.8"
                      fill="#FFFFFF"
                      stroke={s.color}
                      strokeWidth="1.75"
                    />
                  );
                })}
              </svg>
            </div>
          );
        })}
      </div>
    </div>
  );
};
