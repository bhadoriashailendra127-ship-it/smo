import Add from '@mui/icons-material/Add';
import CenterFocusStrong from '@mui/icons-material/CenterFocusStrong';
import Remove from '@mui/icons-material/Remove';
import { Box, IconButton, Stack, Tooltip, Typography } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { useEffect, useMemo, useRef, useState } from 'react';
import { OUTLINES } from '../data/outlines';
import { LAYER_COLOR, LAYER_ORDER, MAP_H, MAP_W, healthColor, project, vendorColor, type CellRow, type SiteRow } from '../lib/aura';
import { brand } from '../theme';

const pathOf = (rings: number[][][]) => rings.map((r) => 'M' + r.map(([lon, lat]) => project(lon, lat).map((v) => v.toFixed(1)).join(',')).join('L') + 'Z').join('');

export type ColorBy = 'health' | 'vendor' | 'type';

/** Geographic map of the network: country outline, clustered towns, site markers and, for the selected site, sector wedges per layer. */
export function NetworkMap({ sites, cells, selected, onSelect, colorBy = 'health', height = 620, focus }: { sites: SiteRow[]; cells: CellRow[]; selected?: string | null; onSelect: (code: string) => void; colorBy?: ColorBy; height?: number; focus?: string }) {
  const theme = useTheme();
  const dark = theme.palette.mode === 'dark';
  const ref = useRef<SVGSVGElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ w: 900, h: height });
  useEffect(() => { const el = box.current; if (!el) return; const ro = new ResizeObserver(([e]) => setSize({ w: Math.max(300, e.contentRect.width), h: Math.max(300, e.contentRect.height) })); ro.observe(el); return () => ro.disconnect(); }, []);
  const VH = MAP_H; const VW = VH * (size.w / size.h); const sc = size.h / VH;
  const [view, setView] = useState({ k: 1, x: 0, y: 0 });
  const drag = useRef<{ x: number; y: number; vx: number; vy: number } | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const land = useMemo(() => pathOf(OUTLINES.Vietnam), []);
  const neighbours = useMemo(() => ['Laos', 'Cambodia', 'Thailand', 'China'].map((n) => ({ n, d: pathOf(OUTLINES[n] ?? []) })), []);
  const colorOf = (s: SiteRow) => (colorBy === 'health' ? healthColor(s.health) : colorBy === 'vendor' ? vendorColor(s.vendor) : s.type === 'VRAN' ? brand.purple : brand.blue);

  // fit to the visible sites whenever the set of sites changes
  const fit = () => {
    if (!sites.length) { setView({ k: 1, x: (VW - MAP_W) / 2, y: 0 }); return; }
    const pts = sites.map((s) => project(s.lon, s.lat));
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    const w = Math.max(12, x1 - x0), h = Math.max(12, y1 - y0);
    const k = Math.max(0.9, Math.min(30, 0.8 * Math.min(VW / w, VH / h)));
    setView({ k, x: VW / 2 - ((x0 + x1) / 2) * k, y: VH / 2 - ((y0 + y1) / 2) * k });
  };
  const fitKey = sites.map((s) => s.code).join(',');
  useEffect(() => { fit(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [fitKey, focus]);

  const zoomAt = (f: number, cx = VW / 2, cy = VH / 2) => setView((v) => { const k = Math.max(0.8, Math.min(40, v.k * f)); const r = k / v.k; return { k, x: cx - (cx - v.x) * r, y: cy - (cy - v.y) * r }; });
  const toSvg = (e: { clientX: number; clientY: number }) => { const r = ref.current!.getBoundingClientRect(); const s = Math.min(r.width / VW, r.height / VH); const ox = (r.width - VW * s) / 2, oy = (r.height - VH * s) / 2; return { x: (e.clientX - r.left - ox) / s, y: (e.clientY - r.top - oy) / s, s }; };

  useEffect(() => {
    const el = ref.current; if (!el) return;
    const h = (e: WheelEvent) => { e.preventDefault(); const p = toSvg(e); zoomAt(e.deltaY < 0 ? 1.25 : 0.8, p.x, p.y); };
    el.addEventListener('wheel', h, { passive: false });
    return () => el.removeEventListener('wheel', h);
  }, []);

  const showWedges = view.k >= 4;
  const showBubbles = view.k < 2.6 && sites.length > 8;
  const groups = useMemo(() => {
    const m = new Map<string, SiteRow[]>();
    sites.forEach((s) => m.set(s.town, [...(m.get(s.town) ?? []), s]));
    return [...m.entries()].map(([town, list]) => {
      const lat = list.reduce((a, s) => a + s.lat, 0) / list.length, lon = list.reduce((a, s) => a + s.lon, 0) / list.length;
      const worst = list.some((s) => s.health === 'DEGRADED') ? 'DEGRADED' : list.some((s) => s.health === 'WATCH') ? 'WATCH' : 'HEALTHY';
      return { town, list, lat, lon, worst };
    });
  }, [sites]);
  const sel = sites.find((s) => s.code === selected);
  const selCells = useMemo(() => (sel ? cells.filter((c) => c.siteCode === sel.code) : []), [sel, cells]);
  const px = 1 / (view.k * sc);

  return (
    <Box ref={box} sx={{ position: 'relative', height, borderRadius: 3, overflow: 'hidden', border: `1px solid ${theme.palette.divider}`, background: dark ? 'linear-gradient(180deg,#120B33,#1B1148)' : 'linear-gradient(160deg,#EEF2FF 0%,#F6F3FF 55%,#E6EEFB 100%)' }}>
      <svg ref={ref} viewBox={`0 0 ${VW} ${VH}`} width="100%" height="100%" preserveAspectRatio="xMidYMid meet" style={{ cursor: drag.current ? 'grabbing' : 'grab', touchAction: 'none', display: 'block' }}
        onMouseDown={(e) => { const p = toSvg(e); drag.current = { x: p.x, y: p.y, vx: view.x, vy: view.y }; }}
        onMouseMove={(e) => { if (!drag.current) return; const p = toSvg(e); setView((v) => ({ ...v, x: drag.current!.vx + (p.x - drag.current!.x), y: drag.current!.vy + (p.y - drag.current!.y) })); }}
        onMouseUp={() => (drag.current = null)} onMouseLeave={() => (drag.current = null)}>
        <defs>
          <linearGradient id="landg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={dark ? '#3A2B8C' : '#DCE6F0'} /><stop offset="1" stopColor={dark ? '#2A1D6B' : '#C9D6FF'} /></linearGradient>
        </defs>
        <g transform={`translate(${view.x},${view.y}) scale(${view.k})`}>
          {neighbours.map((n) => <path key={n.n} d={n.d} fill={dark ? '#1D1550' : '#E9EDF7'} stroke={dark ? '#2C2563' : '#CBD3E8'} strokeWidth={0.8 * px} />)}
          <path d={land} fill="url(#landg)" stroke={brand.blue} strokeOpacity={0.55} strokeWidth={1.2 * px} strokeLinejoin="round" />
          {/* graticule */}
          {[10, 12, 14, 16, 18, 20, 22].map((lat) => { const y = project(104, lat)[1]; return <g key={lat}><line x1={-2000} x2={4000} y1={y} y2={y} stroke={brand.slate} strokeOpacity={0.12} strokeWidth={0.6 * px} /><text x={project(101.8, 10)[0]} y={y - 3 * px} fontSize={10 * px} fill={brand.slate} opacity={0.6}>{lat}°N</text></g>; })}
          {showBubbles && groups.map((g) => {
            const [x, y] = project(g.lon, g.lat);
            const r = (11 + Math.min(11, g.list.length * 1.4)) * px;
            const c = healthColor(g.worst);
            return (
              <g key={g.town} style={{ cursor: 'pointer' }} onClick={(e) => { e.stopPropagation(); setView((v) => { const k = Math.min(14, Math.max(v.k * 3.2, 6)); return { k, x: VW / 2 - x * k, y: VH / 2 - y * k }; }); }}>
                <circle cx={x} cy={y} r={r * 1.5} fill={c} opacity={0.18} />
                <circle cx={x} cy={y} r={r} fill={c} stroke="#fff" strokeWidth={1.5 * px} />
                <text x={x} y={y + 4 * px} textAnchor="middle" fontSize={11 * px} fontWeight={800} fill="#fff">{g.list.length}</text>
                <text x={x + r + 3 * px} y={y + 3.5 * px} fontSize={12 * px} fontWeight={700} fill={dark ? '#EEEBFF' : brand.ink} stroke={dark ? '#120B33' : '#fff'} strokeWidth={3 * px} paintOrder="stroke">{g.town}</text>
              </g>
            );
          })}
          {!showBubbles && sites.map((s) => {
            const [x, y] = project(s.lon, s.lat);
            const isSel = s.code === selected;
            const c = colorOf(s);
            const r = (isSel ? 8 : 6) * px;
            return (
              <g key={s.code} style={{ cursor: 'pointer' }} onClick={(e) => { e.stopPropagation(); onSelect(s.code); }} onMouseEnter={() => setHover(s.code)} onMouseLeave={() => setHover(null)}>
                {s.health === 'DEGRADED' && <circle cx={x} cy={y} r={r * 2.4} fill={c} opacity={0.2}><animate attributeName="r" values={`${r * 1.6};${r * 3};${r * 1.6}`} dur="2.4s" repeatCount="indefinite" /></circle>}
                {isSel && <circle cx={x} cy={y} r={r * 1.9} fill="none" stroke={brand.violet} strokeWidth={2 * px} />}
                {s.type === 'VRAN' ? <rect x={x - r} y={y - r} width={r * 2} height={r * 2} rx={r * 0.4} fill={c} stroke="#fff" strokeWidth={1.4 * px} /> : <circle cx={x} cy={y} r={r} fill={c} stroke="#fff" strokeWidth={1.4 * px} />}
                {(view.k >= 2.6 || isSel || hover === s.code) && <text x={x + r + 3 * px} y={y + 3.5 * px} fontSize={11 * px} fontWeight={700} fill={dark ? '#EEEBFF' : brand.ink} stroke={dark ? '#120B33' : '#fff'} strokeWidth={3 * px} paintOrder="stroke">{s.name}</text>}
              </g>
            );
          })}
          {showWedges && sel && selCells.map((c) => {
            const [cx, cy] = project(sel.lon, sel.lat);
            const li = Math.max(0, LAYER_ORDER.indexOf(c.layer));
            const r0 = (14 + li * 6) * px, r1 = r0 + 5 * px;
            const a0 = ((c.azimuth - 30 - 90) * Math.PI) / 180, a1 = ((c.azimuth + 30 - 90) * Math.PI) / 180;
            const pt = (r: number, a: number) => `${(cx + r * Math.cos(a)).toFixed(2)},${(cy + r * Math.sin(a)).toFixed(2)}`;
            const d = `M${pt(r0, a0)} A${r0},${r0} 0 0 1 ${pt(r0, a1)} L${pt(r1, a1)} A${r1},${r1} 0 0 0 ${pt(r1, a0)} Z`;
            return <path key={c.cellName} d={d} fill={LAYER_COLOR[c.layer]} opacity={c.health === 'DEGRADED' ? 1 : 0.8} stroke={c.health === 'DEGRADED' ? brand.red : '#fff'} strokeWidth={(c.health === 'DEGRADED' ? 1.6 : 0.5) * px}><title>{`${c.cellName} · ${c.layerLabel} · azimuth ${c.azimuth}° · PCI ${c.pci} · ${c.rat === 'LTE' ? 'ECI ' + c.eci : 'NCI ' + c.nci}`}</title></path>;
          })}
        </g>
      </svg>
      <Stack sx={{ position: 'absolute', right: 10, top: 10, bgcolor: alpha(theme.palette.background.paper, 0.92), borderRadius: 2, border: `1px solid ${theme.palette.divider}` }}>
        <Tooltip title="Zoom in" placement="left"><IconButton size="small" onClick={() => zoomAt(1.5)} aria-label="Zoom in"><Add fontSize="small" /></IconButton></Tooltip>
        <Tooltip title="Zoom out" placement="left"><IconButton size="small" onClick={() => zoomAt(1 / 1.5)} aria-label="Zoom out"><Remove fontSize="small" /></IconButton></Tooltip>
        <Tooltip title="Fit to the filtered sites" placement="left"><IconButton size="small" onClick={fit} aria-label="Fit"><CenterFocusStrong fontSize="small" /></IconButton></Tooltip>
      </Stack>
      <Stack spacing={0.5} sx={{ position: 'absolute', left: 10, bottom: 10, p: 1.1, bgcolor: alpha(theme.palette.background.paper, 0.92), borderRadius: 2, border: `1px solid ${theme.palette.divider}` }}>
        <Typography variant="caption" sx={{ fontWeight: 800 }}>{colorBy === 'health' ? 'Site health' : colorBy === 'vendor' ? 'Vendor' : 'Site type'}</Typography>
        {(colorBy === 'health' ? [['Healthy', brand.green], ['Watch', brand.amber], ['Degraded', brand.red]] : colorBy === 'vendor' ? [['Ericsson', brand.blue], ['Nokia', brand.violetDeep], ['Huawei', brand.purple], ['Samsung', brand.blueLight], ['O-RAN native', brand.violet]] : [['C-RAN (circle)', brand.blue], ['vRAN (square)', brand.purple]]).map(([l, c]) => (
          <Stack key={l} direction="row" spacing={0.75} alignItems="center"><Box sx={{ width: 10, height: 10, borderRadius: 99, bgcolor: c }} /><Typography variant="caption">{l}</Typography></Stack>
        ))}
        <Typography variant="caption" color="text.secondary">Square = vRAN, circle = C-RAN</Typography>
        {showWedges && sel && <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap sx={{ maxWidth: 220, pt: 0.5 }}>{LAYER_ORDER.filter((l) => sel.layers.includes(l)).map((l) => <Stack key={l} direction="row" spacing={0.4} alignItems="center"><Box sx={{ width: 9, height: 9, borderRadius: 0.5, bgcolor: LAYER_COLOR[l] }} /><Typography variant="caption">{l === 'NR' ? '5G NR' : l.slice(1)}</Typography></Stack>)}</Stack>}
      </Stack>
      <Typography variant="caption" sx={{ position: 'absolute', right: 12, bottom: 8, color: 'text.secondary' }}>Scroll to zoom, drag to pan{view.k >= 5 ? ' · select a site to see sectors' : ''}</Typography>
    </Box>
  );
}
