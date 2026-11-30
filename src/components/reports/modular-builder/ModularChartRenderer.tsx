import React from 'react';
import type { ModularChartConfig } from '../../../types';
import { toBn } from '../../../lib/dateUtils';
import { CHART_PALETTES, ModularChartSeriesPoint } from './modularCatalog';

interface ModularChartRendererProps {
  config: ModularChartConfig;
  series: ModularChartSeriesPoint[];
  useBengaliDigits: boolean;
  scale?: number;
}

function fmtNum(val: number, useBn: boolean): string {
  const rounded = Number.isInteger(val) ? String(val) : val.toFixed(1);
  return useBn ? toBn(rounded) : rounded;
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeArcWedge(
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  startAngle: number,
  endAngle: number
): string {
  const sweep = endAngle - startAngle;
  if (sweep >= 359.99) {
    // Full circle path using two 180-deg arcs
    const p1 = polarToCartesian(cx, cy, outerR, 0);
    const p2 = polarToCartesian(cx, cy, outerR, 180);
    if (innerR <= 0) {
      return `M ${p1.x} ${p1.y} A ${outerR} ${outerR} 0 1 1 ${p2.x} ${p2.y} A ${outerR} ${outerR} 0 1 1 ${p1.x} ${p1.y} Z`;
    }
    const i1 = polarToCartesian(cx, cy, innerR, 0);
    const i2 = polarToCartesian(cx, cy, innerR, 180);
    return [
      `M ${p1.x} ${p1.y}`,
      `A ${outerR} ${outerR} 0 1 1 ${p2.x} ${p2.y}`,
      `A ${outerR} ${outerR} 0 1 1 ${p1.x} ${p1.y}`,
      `M ${i1.x} ${i1.y}`,
      `A ${innerR} ${innerR} 0 1 0 ${i2.x} ${i2.y}`,
      `A ${innerR} ${innerR} 0 1 0 ${i1.x} ${i1.y}`,
      'Z',
    ].join(' ');
  }

  const startOuter = polarToCartesian(cx, cy, outerR, endAngle);
  const endOuter = polarToCartesian(cx, cy, outerR, startAngle);
  const largeArc = sweep <= 180 ? '0' : '1';

  if (innerR <= 0) {
    return [
      `M ${cx} ${cy}`,
      `L ${endOuter.x} ${endOuter.y}`,
      `A ${outerR} ${outerR} 0 ${largeArc} 1 ${startOuter.x} ${startOuter.y}`,
      'Z',
    ].join(' ');
  }

  const startInner = polarToCartesian(cx, cy, innerR, endAngle);
  const endInner = polarToCartesian(cx, cy, innerR, startAngle);
  return [
    `M ${endOuter.x} ${endOuter.y}`,
    `A ${outerR} ${outerR} 0 ${largeArc} 1 ${startOuter.x} ${startOuter.y}`,
    `L ${startInner.x} ${startInner.y}`,
    `A ${innerR} ${innerR} 0 ${largeArc} 0 ${endInner.x} ${endInner.y}`,
    'Z',
  ].join(' ');
}

function truncateLabel(lbl: string, maxLen = 12): string {
  const s = lbl.trim();
  return s.length > maxLen ? `${s.slice(0, maxLen - 1)}…` : s;
}

export const ModularChartRenderer: React.FC<ModularChartRendererProps> = ({
  config,
  series,
  useBengaliDigits,
  scale = 1,
}) => {
  const colors = CHART_PALETTES[config.palette || 'emerald']?.colors || CHART_PALETTES.emerald.colors;
  const chartHeight = Math.max(110, Math.min(360, config.heightPx || 190));
  const titleSize = Math.round(11 * scale * 10) / 10;
  const labelSize = Math.round(9.5 * scale * 10) / 10;

  const total = series.reduce((acc, item) => acc + Math.max(0, item.value), 0);
  const maxVal = Math.max(1, ...series.map((d) => Math.max(0, d.value)));

  const renderSvg = () => {
    if (series.length === 0) {
      return (
        <div
          style={{ height: `${chartHeight}px`, color: '#64748b', fontSize: `${labelSize}px` }}
          className="flex items-center justify-center border border-dashed border-slate-300 rounded"
        >
          চার্টের জন্য কোনো তথ্য নেই
        </div>
      );
    }

    if (config.chartType === 'pie' || config.chartType === 'donut') {
      const isDonut = config.chartType === 'donut';
      const vbW = 240;
      const vbH = 160;
      const cx = vbW / 2;
      const cy = vbH / 2;
      const outerR = 66;
      const innerR = isDonut ? 36 : 0;

      let cursorAngle = 0;
      const nonZero = series.filter((d) => d.value > 0);

      return (
        <svg
          viewBox={`0 0 ${vbW} ${vbH}`}
          style={{ width: '100%', height: `${chartHeight}px`, display: 'block' }}
          role="img"
          aria-label={config.title || 'চার্ট'}
        >
          {total <= 0 ? (
            <circle cx={cx} cy={cy} r={outerR} fill="#e2e8f0" />
          ) : (
            nonZero.map((pt, idx) => {
              const frac = pt.value / total;
              const angle = frac * 360;
              const path = describeArcWedge(
                cx,
                cy,
                outerR,
                innerR,
                cursorAngle,
                cursorAngle + angle
              );
              const midAngle = cursorAngle + angle / 2;
              cursorAngle += angle;
              const color = colors[idx % colors.length];
              const pct = Math.round(frac * 100);
              const labelPos = polarToCartesian(
                cx,
                cy,
                isDonut ? (outerR + innerR) / 2 : outerR * 0.62,
                midAngle
              );
              return (
                <g key={`${pt.label}-${idx}`}>
                  <path d={path} fill={color} stroke="#ffffff" strokeWidth={1.5} />
                  {config.showValues && pct >= 7 && (
                    <text
                      x={labelPos.x}
                      y={labelPos.y}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fill="#ffffff"
                      fontSize="9"
                      fontWeight="700"
                    >
                      {fmtNum(pct, useBengaliDigits)}%
                    </text>
                  )}
                </g>
              );
            })
          )}
          {isDonut && (
            <g>
              <text
                x={cx}
                y={cy - 4}
                textAnchor="middle"
                fill="#0f172a"
                fontSize="13"
                fontWeight="700"
              >
                {fmtNum(total, useBengaliDigits)}
              </text>
              <text x={cx} y={cy + 10} textAnchor="middle" fill="#64748b" fontSize="8">
                মোট
              </text>
            </g>
          )}
        </svg>
      );
    }

    if (config.chartType === 'horizontal-bar') {
      const vbW = 340;
      const rowH = 26;
      const vbH = Math.max(120, series.length * rowH + 20);
      const leftMargin = 92;
      const rightMargin = 42;
      const plotW = vbW - leftMargin - rightMargin;

      return (
        <svg
          viewBox={`0 0 ${vbW} ${vbH}`}
          style={{ width: '100%', height: `${chartHeight}px`, display: 'block' }}
          role="img"
          aria-label={config.title || 'অনুভূমিক বার চার্ট'}
        >
          {series.map((pt, idx) => {
            const y = 10 + idx * rowH;
            const w = Math.max(2, (Math.max(0, pt.value) / maxVal) * plotW);
            const color = colors[idx % colors.length];
            return (
              <g key={`${pt.label}-${idx}`}>
                <text
                  x={leftMargin - 6}
                  y={y + 13}
                  textAnchor="end"
                  fill="#1e293b"
                  fontSize="9.5"
                  fontWeight="500"
                >
                  {truncateLabel(pt.label, 14)}
                </text>
                <rect
                  x={leftMargin}
                  y={y + 3}
                  width={plotW}
                  height={16}
                  rx={3}
                  fill="#f1f5f9"
                />
                <rect
                  x={leftMargin}
                  y={y + 3}
                  width={pt.value > 0 ? w : 0}
                  height={16}
                  rx={3}
                  fill={color}
                />
                {config.showValues && (
                  <text
                    x={leftMargin + (pt.value > 0 ? w : 0) + 5}
                    y={y + 14}
                    textAnchor="start"
                    fill="#0f172a"
                    fontSize="9.5"
                    fontWeight="700"
                  >
                    {fmtNum(pt.value, useBengaliDigits)}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      );
    }

    if (config.chartType === 'line') {
      const vbW = 340;
      const vbH = 175;
      const padL = 32;
      const padR = 18;
      const padT = 22;
      const padB = 34;
      const plotW = vbW - padL - padR;
      const plotH = vbH - padT - padB;
      const lineColor = colors[0];

      const points = series.map((pt, idx) => {
        const x =
          series.length === 1
            ? padL + plotW / 2
            : padL + (idx / (series.length - 1)) * plotW;
        const y = padT + plotH - (Math.max(0, pt.value) / maxVal) * plotH;
        return { x, y, pt };
      });
      const polyPoints = points.map((p) => `${p.x},${p.y}`).join(' ');

      return (
        <svg
          viewBox={`0 0 ${vbW} ${vbH}`}
          style={{ width: '100%', height: `${chartHeight}px`, display: 'block' }}
          role="img"
          aria-label={config.title || 'লাইন চার্ট'}
        >
          {[0, 0.5, 1].map((t) => {
            const gy = padT + plotH - t * plotH;
            return (
              <g key={t}>
                <line x1={padL} y1={gy} x2={vbW - padR} y2={gy} stroke="#e2e8f0" strokeWidth="1" />
                <text x={padL - 4} y={gy + 3} textAnchor="end" fill="#64748b" fontSize="8">
                  {fmtNum(Math.round(maxVal * t), useBengaliDigits)}
                </text>
              </g>
            );
          })}
          {points.length > 1 && (
            <polyline
              fill="none"
              stroke={lineColor}
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={polyPoints}
            />
          )}
          {points.map((p, idx) => (
            <g key={`${p.pt.label}-${idx}`}>
              <circle cx={p.x} cy={p.y} r={4} fill={lineColor} stroke="#ffffff" strokeWidth={1.5} />
              {config.showValues && (
                <text
                  x={p.x}
                  y={p.y - 8}
                  textAnchor="middle"
                  fill="#0f172a"
                  fontSize="9"
                  fontWeight="700"
                >
                  {fmtNum(p.pt.value, useBengaliDigits)}
                </text>
              )}
              <text
                x={p.x}
                y={vbH - 12}
                textAnchor="middle"
                fill="#334155"
                fontSize="8.5"
              >
                {truncateLabel(p.pt.label, 10)}
              </text>
            </g>
          ))}
        </svg>
      );
    }

    // Default: vertical bar chart
    const vbW = 340;
    const vbH = 175;
    const padL = 32;
    const padR = 14;
    const padT = 22;
    const padB = 34;
    const plotW = vbW - padL - padR;
    const plotH = vbH - padT - padB;
    const slotW = plotW / Math.max(1, series.length);
    const barW = Math.min(36, Math.max(12, slotW * 0.56));

    return (
      <svg
        viewBox={`0 0 ${vbW} ${vbH}`}
        style={{ width: '100%', height: `${chartHeight}px`, display: 'block' }}
        role="img"
        aria-label={config.title || 'বার চার্ট'}
      >
        {[0, 0.5, 1].map((t) => {
          const gy = padT + plotH - t * plotH;
          return (
            <g key={t}>
              <line x1={padL} y1={gy} x2={vbW - padR} y2={gy} stroke="#e2e8f0" strokeWidth="1" />
              <text x={padL - 4} y={gy + 3} textAnchor="end" fill="#64748b" fontSize="8">
                {fmtNum(Math.round(maxVal * t), useBengaliDigits)}
              </text>
            </g>
          );
        })}
        <line x1={padL} y1={padT + plotH} x2={vbW - padR} y2={padT + plotH} stroke="#94a3b8" strokeWidth="1" />

        {series.map((pt, idx) => {
          const cx = padL + idx * slotW + slotW / 2;
          const barH = pt.value > 0 ? Math.max(2, (pt.value / maxVal) * plotH) : 0;
          const x = cx - barW / 2;
          const y = padT + plotH - barH;
          const color = colors[idx % colors.length];
          return (
            <g key={`${pt.label}-${idx}`}>
              <rect x={x} y={y} width={barW} height={barH} rx={2.5} fill={color} />
              {config.showValues && (
                <text
                  x={cx}
                  y={Math.max(11, y - 5)}
                  textAnchor="middle"
                  fill="#0f172a"
                  fontSize="9"
                  fontWeight="700"
                >
                  {fmtNum(pt.value, useBengaliDigits)}
                </text>
              )}
              <text
                x={cx}
                y={vbH - 12}
                textAnchor="middle"
                fill="#334155"
                fontSize="8.5"
              >
                {truncateLabel(pt.label, 10)}
              </text>
            </g>
          );
        })}
      </svg>
    );
  };

  return (
    <div
      style={{
        backgroundColor: '#ffffff',
        border: '1px solid #cbd5e1',
        borderRadius: '6px',
        padding: '8px 10px',
      }}
      className="w-full text-black"
    >
      {config.title.trim() && (
        <div
          style={{ fontSize: `${titleSize}px`, color: '#0f172a' }}
          className="font-bold text-center mb-1.5 leading-snug"
        >
          {config.title.trim()}
        </div>
      )}

      {renderSvg()}

      {config.showLegend && series.length > 0 && (
        <div
          style={{ fontSize: `${Math.max(8.5, labelSize - 0.5)}px` }}
          className="mt-1.5 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-slate-700"
        >
          {series.map((pt, idx) => {
            const color = colors[idx % colors.length];
            return (
              <span key={`${pt.label}-lg-${idx}`} className="inline-flex items-center gap-1">
                <span
                  style={{
                    width: '8px',
                    height: '8px',
                    backgroundColor: color,
                    borderRadius: '2px',
                    display: 'inline-block',
                    flexShrink: 0,
                  }}
                />
                <span>
                  {pt.label}: <strong className="text-black tabular-nums">{fmtNum(pt.value, useBengaliDigits)}</strong>
                </span>
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
};
