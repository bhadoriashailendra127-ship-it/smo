import { Box, Stack, Typography } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { brand, SERIES } from '../theme';

export const SERIES_COLORS = SERIES;

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [w, setW] = useState(600);
  useLayoutEffect(() => {
    if (!ref.current) return;
    setW(ref.current.clientWidth || 600);
    const ro = new ResizeObserver(([e]) => setW(Math.max(200, Math.round(e.contentRect.width))));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, w] as const;
}

export interface Point { t: number; v: number }
export interface Series { name: string; color?: string; points: Point[]; dashed?: boolean }

const niceTicks = (min: number, max: number, n = 4) => {
  if (min === max) return [min];
  const step = (max - min) / n;
  const mag = 10 ** Math.floor(Math.log10(step));
  const nice = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= step) ?? step;
  const start = Math.floor(min / nice) * nice;
  const out: number[] = [];
  for (let v = start; v <= max + nice * 0.5; v += nice) out.push(Number(v.toFixed(6)));
  return out;
};

export function LineChart({ series, height = 220, unit = '', yMin, yMax, thresholds = [], fill = true, decimals = 1, xLabel, hoverLabel }: { xLabel?: (t: number) => string; hoverLabel?: (t: number) => string; series: Series[]; height?: number; unit?: string; yMin?: number; yMax?: number; thresholds?: Array<{ value: number; label: string; color?: string }>; fill?: boolean; decimals?: number }) {
  const theme = useTheme();
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const pad = { l: 44, r: 12, t: 10, b: 26 };
  const all = series.flatMap((s) => s.points);
  if (!all.length) return <Box ref={ref} sx={{ height, display: 'grid', placeItems: 'center', color: 'text.secondary' }}><Typography variant="body2">No data in this range yet.</Typography></Box>;
  const xs = all.map((p) => p.t);
  const x0 = Math.min(...xs), x1 = Math.max(...xs);
  const vals = all.map((p) => p.v).concat(thresholds.map((t) => t.value));
  let lo = yMin ?? Math.min(...vals), hi = yMax ?? Math.max(...vals);
  if (yMin === undefined) lo = Math.max(0, lo - (hi - lo) * 0.1) === 0 && lo >= 0 && lo < (hi - lo) * 0.3 ? 0 : lo - (hi - lo) * 0.1;
  if (yMax === undefined) hi = hi + (hi - lo) * 0.1 || hi + 1;
  const ticks = niceTicks(lo, hi);
  lo = Math.min(lo, ticks[0]); hi = Math.max(hi, ticks[ticks.length - 1]);
  const W = width, H = height;
  const sx = (t: number) => pad.l + ((t - x0) / (x1 - x0 || 1)) * (W - pad.l - pad.r);
  const sy = (v: number) => pad.t + (1 - (v - lo) / (hi - lo || 1)) * (H - pad.t - pad.b);
  const fmtT = xLabel ?? ((t: number) => new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
  const xt = [0, 0.25, 0.5, 0.75, 1].map((f) => x0 + (x1 - x0) * f);
  const grid = theme.palette.divider;
  const base = series[0].points;
  const hoverT = hover !== null ? base[Math.max(0, Math.min(base.length - 1, hover))]?.t : null;

  return (
    <Box ref={ref} sx={{ width: '100%', position: 'relative' }}>
      <svg width={W} height={H} role="img" aria-label="Line chart" onMouseLeave={() => setHover(null)} onMouseMove={(e) => {
        const r = (e.currentTarget as SVGSVGElement).getBoundingClientRect();
        const x = e.clientX - r.left;
        const t = x0 + ((x - pad.l) / (W - pad.l - pad.r)) * (x1 - x0);
        let bi = 0, bd = Infinity;
        base.forEach((p, i) => { const d = Math.abs(p.t - t); if (d < bd) { bd = d; bi = i; } });
        setHover(bi);
      }}>
        {ticks.map((tv) => (
          <g key={tv}>
            <line x1={pad.l} x2={W - pad.r} y1={sy(tv)} y2={sy(tv)} stroke={grid} strokeDasharray="3 4" />
            <text x={pad.l - 6} y={sy(tv) + 4} textAnchor="end" fontSize="10.5" fill={theme.palette.text.secondary}>{Number.isInteger(tv) ? tv : tv.toFixed(1)}</text>
          </g>
        ))}
        {xt.map((t, i) => <text key={i} x={sx(t)} y={H - 7} textAnchor={i === 0 ? 'start' : i === xt.length - 1 ? 'end' : 'middle'} fontSize="10.5" fill={theme.palette.text.secondary}>{fmtT(t)}</text>)}
        {thresholds.map((t) => (
          <g key={t.label}>
            <line x1={pad.l} x2={W - pad.r} y1={sy(t.value)} y2={sy(t.value)} stroke={t.color ?? brand.red} strokeDasharray="6 4" strokeWidth={1.3} />
            <text x={W - pad.r - 2} y={sy(t.value) - 4} textAnchor="end" fontSize="10.5" fill={t.color ?? brand.red}>{t.label}</text>
          </g>
        ))}
        {series.map((s, i) => {
          const c = s.color ?? SERIES_COLORS[i % SERIES_COLORS.length];
          const d = s.points.map((p, j) => `${j ? 'L' : 'M'}${sx(p.t).toFixed(1)},${sy(p.v).toFixed(1)}`).join(' ');
          const area = `${d} L${sx(s.points[s.points.length - 1].t).toFixed(1)},${sy(lo)} L${sx(s.points[0].t).toFixed(1)},${sy(lo)} Z`;
          return (
            <g key={s.name}>
              {fill && series.length === 1 && <path d={area} fill={alpha(c, 0.12)} />}
              <path d={d} fill="none" stroke={c} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" strokeDasharray={s.dashed ? '5 4' : undefined} />
            </g>
          );
        })}
        {hoverT !== null && (
          <g>
            <line x1={sx(hoverT)} x2={sx(hoverT)} y1={pad.t} y2={H - pad.b} stroke={theme.palette.text.secondary} strokeOpacity={0.4} />
            {series.map((s, i) => { const p = s.points.reduce((a, b) => (Math.abs(b.t - hoverT) < Math.abs(a.t - hoverT) ? b : a)); return <circle key={s.name} cx={sx(p.t)} cy={sy(p.v)} r={4} fill={s.color ?? SERIES_COLORS[i % SERIES_COLORS.length]} stroke={theme.palette.background.paper} strokeWidth={2} />; })}
          </g>
        )}
      </svg>
      {hoverT !== null && (
        <Box sx={{ position: 'absolute', top: 6, left: Math.min(Math.max(sx(hoverT) + 10, pad.l), W - 190), bgcolor: 'background.paper', border: `1px solid ${grid}`, borderRadius: 2, px: 1.25, py: 0.75, boxShadow: 3, pointerEvents: 'none', minWidth: 130, zIndex: 2 }}>
          <Typography variant="caption" color="text.secondary">{hoverLabel ? hoverLabel(hoverT) : new Date(hoverT).toLocaleString([], { month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit' })}</Typography>
          {series.map((s, i) => { const p = s.points.reduce((a, b) => (Math.abs(b.t - hoverT) < Math.abs(a.t - hoverT) ? b : a)); return <Stack key={s.name} direction="row" spacing={0.75} alignItems="center"><Box sx={{ width: 8, height: 8, borderRadius: 99, bgcolor: s.color ?? SERIES_COLORS[i % SERIES_COLORS.length] }} /><Typography variant="caption" sx={{ fontWeight: 600 }}>{s.name}: {p.v.toFixed(decimals)}{unit}</Typography></Stack>; })}
        </Box>
      )}
      {series.length > 1 && (
        <Stack direction="row" spacing={2} flexWrap="wrap" useFlexGap sx={{ pl: `${pad.l}px`, mt: 0.5 }}>
          {series.map((s, i) => <Stack key={s.name} direction="row" spacing={0.6} alignItems="center"><Box sx={{ width: 14, height: 3, borderRadius: 2, bgcolor: s.color ?? SERIES_COLORS[i % SERIES_COLORS.length] }} /><Typography variant="caption" color="text.secondary">{s.name}</Typography></Stack>)}
        </Stack>
      )}
    </Box>
  );
}

export function Sparkline({ values, color = brand.blue, width = 110, height = 32 }: { values: number[]; color?: string; width?: number; height?: number }) {
  if (values.length < 2) return <Box sx={{ width, height }} />;
  const lo = Math.min(...values), hi = Math.max(...values);
  const sx = (i: number) => (i / (values.length - 1)) * (width - 2) + 1;
  const sy = (v: number) => height - 3 - ((v - lo) / (hi - lo || 1)) * (height - 6);
  const d = values.map((v, i) => `${i ? 'L' : 'M'}${sx(i).toFixed(1)},${sy(v).toFixed(1)}`).join(' ');
  return (
    <svg width={width} height={height} aria-hidden>
      <path d={`${d} L${width - 1},${height} L1,${height} Z`} fill={alpha(color, 0.14)} />
      <path d={d} fill="none" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Donut({ data, size = 150, center, thickness = 18 }: { data: Array<{ label: string; value: number; color: string }>; size?: number; center?: { top: string | number; bottom?: string }; thickness?: number }) {
  const theme = useTheme();
  const total = data.reduce((s, d) => s + d.value, 0);
  const r = (size - thickness) / 2, c = size / 2, circ = 2 * Math.PI * r;
  let acc = 0;
  return (
    <Stack direction="row" spacing={2.5} alignItems="center" flexWrap="wrap" useFlexGap>
      <svg width={size} height={size} role="img" aria-label="Distribution chart">
        <circle cx={c} cy={c} r={r} fill="none" stroke={theme.palette.divider} strokeWidth={thickness} />
        {total > 0 && data.filter((d) => d.value > 0).map((d) => {
          const len = (d.value / total) * circ;
          const el = <circle key={d.label} cx={c} cy={c} r={r} fill="none" stroke={d.color} strokeWidth={thickness} strokeDasharray={`${Math.max(len - 2, 0)} ${circ - Math.max(len - 2, 0)}`} strokeDashoffset={-acc} transform={`rotate(-90 ${c} ${c})`} strokeLinecap="butt" />;
          acc += len;
          return el;
        })}
        {center && <>
          <text x={c} y={c + (center.bottom ? 2 : 7)} textAnchor="middle" fontSize="24" fontWeight="700" fill={theme.palette.text.primary}>{center.top}</text>
          {center.bottom && <text x={c} y={c + 19} textAnchor="middle" fontSize="11" fill={theme.palette.text.secondary}>{center.bottom}</text>}
        </>}
      </svg>
      <Stack spacing={0.6}>
        {data.map((d) => (
          <Stack key={d.label} direction="row" spacing={1} alignItems="center">
            <Box sx={{ width: 10, height: 10, borderRadius: 0.75, bgcolor: d.color }} />
            <Typography variant="body2" sx={{ minWidth: 86 }}>{d.label}</Typography>
            <Typography variant="body2" sx={{ fontWeight: 700 }}>{d.value}</Typography>
          </Stack>
        ))}
      </Stack>
    </Stack>
  );
}

export function HBars({ data, color = brand.blue, max, unit = '' }: { data: Array<{ label: string; value: number; color?: string; sub?: string }>; color?: string; max?: number; unit?: string }) {
  const theme = useTheme();
  const m = max ?? Math.max(1, ...data.map((d) => d.value));
  return (
    <Stack spacing={1.1}>
      {data.map((d) => (
        <Box key={d.label}>
          <Stack direction="row" justifyContent="space-between"><Typography variant="body2" sx={{ fontWeight: 600 }}>{d.label}</Typography><Typography variant="body2" color="text.secondary">{d.sub ?? `${d.value}${unit}`}</Typography></Stack>
          <Box sx={{ height: 8, borderRadius: 99, bgcolor: alpha(theme.palette.text.secondary, 0.14), overflow: 'hidden', mt: 0.4 }}>
            <Box sx={{ height: '100%', width: `${Math.min(100, (d.value / m) * 100)}%`, bgcolor: d.color ?? color, borderRadius: 99, transition: 'width .5s' }} />
          </Box>
        </Box>
      ))}
    </Stack>
  );
}

export function Gauge({ value, label, size = 120, warn = 70, crit = 90 }: { value: number; label?: string; size?: number; warn?: number; crit?: number }) {
  const theme = useTheme();
  const v = Math.max(0, Math.min(100, value));
  const color = v >= crit ? brand.red : v >= warn ? brand.orange : brand.green;
  const r = size / 2 - 10, c = size / 2, len = Math.PI * r;
  return (
    <svg width={size} height={size / 2 + 22} role="img" aria-label={`${label ?? 'Gauge'} ${v}%`}>
      <path d={`M ${c - r} ${c} A ${r} ${r} 0 0 1 ${c + r} ${c}`} fill="none" stroke={theme.palette.divider} strokeWidth={10} strokeLinecap="round" />
      <path d={`M ${c - r} ${c} A ${r} ${r} 0 0 1 ${c + r} ${c}`} fill="none" stroke={color} strokeWidth={10} strokeLinecap="round" strokeDasharray={`${(v / 100) * len} ${len}`} />
      <text x={c} y={c - 2} textAnchor="middle" fontSize="20" fontWeight="700" fill={theme.palette.text.primary}>{Math.round(v)}%</text>
      {label && <text x={c} y={c + 16} textAnchor="middle" fontSize="11" fill={theme.palette.text.secondary}>{label}</text>}
    </svg>
  );
}

/** Tiny "ticks" hook so charts can refresh time-relative labels without refetching. */
export function useTick(ms = 30_000) {
  const [n, setN] = useState(0);
  useEffect(() => { const t = setInterval(() => setN((x) => x + 1), ms); return () => clearInterval(t); }, [ms]);
  return n;
}
