import { useRef, useState } from 'react';
import type { MouseEvent as ReactMouseEvent } from 'react';
import { inr } from '../lib/format';

const fmtDay = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

function niceMax(v: number) {
  if (v <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  const n = v / p;
  return (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * p;
}

const compact = (n: number) => (n >= 1e5 ? `₹${(n / 1e5).toFixed(n >= 1e6 ? 0 : 1)}L` : n >= 1000 ? `₹${Math.round(n / 1000)}k` : `₹${n}`);

/** Single-series area/line chart with a crosshair tooltip. */
export function TrendChart({ data, valueKey, label, money = true, height = 240 }: { data: { date: string; [k: string]: number | string }[]; valueKey: string; label: string; money?: boolean; height?: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const ref = useRef<SVGSVGElement>(null);
  const W = 720;
  const H = height;
  const pad = { l: 52, r: 16, t: 16, b: 28 };
  const vals = data.map((d) => Number(d[valueKey]));
  const max = niceMax(Math.max(...vals, 0));
  const x = (i: number) => pad.l + (i / Math.max(1, data.length - 1)) * (W - pad.l - pad.r);
  const y = (v: number) => pad.t + (1 - v / max) * (H - pad.t - pad.b);
  const line = data.map((d, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(vals[i]).toFixed(1)}`).join(' ');
  const area = `${line} L${x(data.length - 1)} ${H - pad.b} L${x(0)} ${H - pad.b} Z`;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((t) => t * max);
  const fmt = (v: number) => (money ? compact(v) : String(Math.round(v)));
  const labelEvery = Math.ceil(data.length / 6);

  const onMove = (e: ReactMouseEvent) => {
    const r = ref.current!.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    const i = Math.round(((px - pad.l) / (W - pad.l - pad.r)) * (data.length - 1));
    setHover(Math.max(0, Math.min(data.length - 1, i)));
  };

  const last = data.length - 1;
  return (
    <div className="relative">
      <svg ref={ref} viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`${label} over the last ${data.length} days`} onMouseMove={onMove} onMouseLeave={() => setHover(null)}>
        <defs>
          <linearGradient id={`fill-${valueKey}`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="var(--accent)" stopOpacity="0.22" />
            <stop offset="1" stopColor="var(--accent)" stopOpacity="0" />
          </linearGradient>
        </defs>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="var(--line)" strokeDasharray={t ? '3 4' : undefined} />
            <text x={pad.l - 8} y={y(t) + 4} textAnchor="end" fontSize="11" fill="var(--muted)" className="tnum">
              {fmt(t)}
            </text>
          </g>
        ))}
        {data.map((d, i) =>
          i % labelEvery === 0 || i === last ? (
            <text key={d.date} x={x(i)} y={H - 8} textAnchor={i === 0 ? 'start' : i === last ? 'end' : 'middle'} fontSize="11" fill="var(--muted)">
              {fmtDay(d.date)}
            </text>
          ) : null,
        )}
        <path d={area} fill={`url(#fill-${valueKey})`} />
        <path d={line} fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinejoin="round" />
        <circle cx={x(last)} cy={y(vals[last] ?? 0)} r="4" fill="var(--accent)" stroke="var(--surface)" strokeWidth="2" />
        {hover !== null && (
          <g>
            <line x1={x(hover)} x2={x(hover)} y1={pad.t} y2={H - pad.b} stroke="var(--ink)" strokeOpacity="0.25" />
            <circle cx={x(hover)} cy={y(vals[hover])} r="5" fill="var(--accent)" stroke="var(--surface)" strokeWidth="2" />
          </g>
        )}
        <rect x={pad.l} y={pad.t} width={W - pad.l - pad.r} height={H - pad.t - pad.b} fill="transparent" />
      </svg>
      {hover !== null && (
        <div className="pointer-events-none absolute top-2 rounded-lg border border-line bg-surface px-3 py-2 text-sm shadow-lg" style={{ left: `clamp(0px, calc(${(x(hover) / W) * 100}% - 70px), calc(100% - 150px))` }}>
          <p className="text-xs text-muted">{fmtDay(data[hover].date)}</p>
          <p className="tnum font-bold">{money ? inr(vals[hover]) : `${vals[hover]} ${label.toLowerCase()}`}</p>
        </div>
      )}
    </div>
  );
}

/** Daily bar chart (orders per day) with per-bar tooltip. */
export function BarChart({ data, valueKey, label, height = 200 }: { data: { date: string; [k: string]: number | string }[]; valueKey: string; label: string; height?: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 720;
  const H = height;
  const pad = { l: 36, r: 8, t: 12, b: 28 };
  const vals = data.map((d) => Number(d[valueKey]));
  const max = niceMax(Math.max(...vals, 1));
  const bw = (W - pad.l - pad.r) / data.length;
  const y = (v: number) => pad.t + (1 - v / max) * (H - pad.t - pad.b);
  const labelEvery = Math.ceil(data.length / 6);
  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`${label} per day`} onMouseLeave={() => setHover(null)}>
        {[0, 0.5, 1].map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t * max)} y2={y(t * max)} stroke="var(--line)" strokeDasharray={t ? '3 4' : undefined} />
            <text x={pad.l - 6} y={y(t * max) + 4} textAnchor="end" fontSize="11" fill="var(--muted)">
              {Math.round(t * max)}
            </text>
          </g>
        ))}
        {data.map((d, i) => {
          const h = Math.max(0, H - pad.b - y(vals[i]));
          const bx = pad.l + i * bw + Math.min(2, bw * 0.15);
          const w = Math.max(1, bw - Math.min(4, bw * 0.3));
          return (
            <g key={d.date} onMouseEnter={() => setHover(i)}>
              <rect x={pad.l + i * bw} y={pad.t} width={bw} height={H - pad.t - pad.b} fill="transparent" />
              {h > 0 && <path d={`M${bx} ${H - pad.b} V${H - pad.b - h + Math.min(3, h)} q0 -3 3 -3 h${Math.max(0, w - 6)} q3 0 3 3 V${H - pad.b} Z`} fill="var(--accent)" opacity={hover === null || hover === i ? 0.9 : 0.45} />}
              {(i % labelEvery === 0 || i === data.length - 1) && (
                <text x={pad.l + i * bw + bw / 2} y={H - 8} textAnchor="middle" fontSize="11" fill="var(--muted)">
                  {fmtDay(d.date)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      {hover !== null && (
        <div className="pointer-events-none absolute top-0 rounded-lg border border-line bg-surface px-3 py-2 text-sm shadow-lg" style={{ left: `clamp(0px, calc(${((pad.l + hover * bw) / W) * 100}% - 50px), calc(100% - 130px))` }}>
          <p className="text-xs text-muted">{fmtDay(data[hover].date)}</p>
          <p className="tnum font-bold">
            {vals[hover]} {label.toLowerCase()}
          </p>
        </div>
      )}
    </div>
  );
}

/** Horizontal ranked bars, single hue, value labels in text colour. */
export function RankBars({ rows }: { rows: { label: string; value: number; sub?: string }[] }) {
  const max = Math.max(...rows.map((r) => r.value), 1);
  return (
    <ul className="space-y-3.5">
      {rows.map((r) => (
        <li key={r.label} title={`${r.label}: ${inr(r.value)}`}>
          <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
            <span className="truncate font-medium">{r.label}</span>
            <span className="tnum shrink-0 text-ink-2">
              {inr(r.value)}
              {r.sub && <span className="ml-1.5 text-muted">{r.sub}</span>}
            </span>
          </div>
          <div className="h-2 rounded-full bg-sunken">
            <div className="h-full rounded-full bg-accent" style={{ width: `${(r.value / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}
