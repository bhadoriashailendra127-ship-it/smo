import AccountTree from '@mui/icons-material/AccountTree';
import ArrowForward from '@mui/icons-material/ArrowForward';
import BoltOutlined from '@mui/icons-material/BoltOutlined';
import ExtensionOutlined from '@mui/icons-material/ExtensionOutlined';
import InsightsOutlined from '@mui/icons-material/InsightsOutlined';
import OpenInNew from '@mui/icons-material/OpenInNew';
import Pause from '@mui/icons-material/Pause';
import PlayArrow from '@mui/icons-material/PlayArrow';
import PsychologyOutlined from '@mui/icons-material/PsychologyOutlined';
import Replay from '@mui/icons-material/Replay';
import RocketLaunchOutlined from '@mui/icons-material/RocketLaunchOutlined';
import SkipNext from '@mui/icons-material/SkipNext';
import SkipPrevious from '@mui/icons-material/SkipPrevious';
import Stream from '@mui/icons-material/Stream';
import { Box, Button, Chip, IconButton, Stack, Tooltip, Typography } from '@mui/material';
import { alpha, lighten, useTheme } from '@mui/material/styles';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { useApi } from '../api/hooks';
import { useMicroservices } from '../api/trace';
import { useQs } from '../components/AuraBits';
import { MsChip, OWNER_COLOR, OWNER_LABEL } from '../components/Microservice';
import { StatusChip } from '../components/StatusChip';
import { ErrorBox, Hint, Section } from '../components/ui';
import { BAND, BOUNDARY, CANVAS, FLOWS, NODES, NODE_BY_ID, OVERVIEW_LINKS, ROW_PITCH, ROW_Y0, ZONES, type ArchNode, type FlowDef, type IfaceKey, type Owner, type ZoneKey } from '../data/architecture';
import { Router, type Pt, type Rect, type Routed } from '../lib/archRoute';
import { brand, gradient, ifaceColor } from '../theme';

const IFACE_COLOR: Record<IfaceKey, string> = {
  R1: ifaceColor.R1, A1: ifaceColor.A1, O1: ifaceColor.O1, O2: ifaceColor.O2, 'M-PLANE': ifaceColor['M-PLANE'], E2: ifaceColor.E2, MCP: ifaceColor.MCP, KAFKA: brand.slate, REST: '#5B7FA8',
};
const IFACE_LABEL: Record<IfaceKey, string> = { R1: 'R1', A1: 'A1', O1: 'O1', O2: 'O2', 'M-PLANE': 'M-plane', E2: 'E2', MCP: 'MCP', KAFKA: 'Event bus', REST: 'REST' };
const IFACE_ORDER: IfaceKey[] = ['R1', 'A1', 'O1', 'O2', 'M-PLANE', 'E2', 'MCP', 'KAFKA', 'REST'];
const ZONE_COLOR: Record<ZoneKey, string> = { access: brand.blueLight, ops: brand.blue, ric: brand.violet, gov: brand.purple, ai: brand.orchid, data: brand.indigo, med: '#5AA6E8' };
const ZONE_LABEL: Record<ZoneKey, [string, string]> = {
  access: ['EXPERIENCE', 'operator access'], ops: ['AURA OPERATIONS', 'plan · golden · gate'], ric: ['NON-RT RIC · R1', 'rApps and exposure'], gov: ['GOVERNANCE · A1', 'conflicts · twin · policy'],
  ai: ['AI · AN LEVEL 4', 'harness · models · SON'], data: ['DATA · INVENTORY', 'bus · lake · topology'], med: ['MEDIATION', 'O1 · M-plane · O2'],
};
const FLOW_ICON: Record<string, ReactNode> = {
  overview: <AccountTree fontSize="small" />, ingest: <Stream fontSize="small" />, harness: <PsychologyOutlined fontSize="small" />, feature: <BoltOutlined fontSize="small" />,
  rapp: <InsightsOutlined fontSize="small" />, trapp: <ExtensionOutlined fontSize="small" />, ztp: <RocketLaunchOutlined fontSize="small" />,
};

const hc = (h: string) => (h === 'HEALTHY' ? brand.green : h === 'DEGRADED' ? brand.orange : h === 'DOWN' ? brand.red : 'transparent');

interface EdgeIn { from: string; to: string; iface: IfaceKey; label: string; i: number }
interface EdgeOut extends EdgeIn { r: Routed | null; badge: Pt }

/** Pick a badge position along the routed line that does not collide with an earlier badge. */
function placeBadges(list: Array<EdgeIn & { r: Routed | null }>): EdgeOut[] {
  const placed: Pt[] = [];
  return list.map((e) => {
    if (!e.r) return { ...e, badge: { x: 0, y: 0 } };
    const segs = e.r.pts.slice(0, -1).map((p, k) => ({ a: p, b: e.r!.pts[k + 1], l: Math.hypot(e.r!.pts[k + 1].x - p.x, e.r!.pts[k + 1].y - p.y) })).sort((x, y) => y.l - x.l);
    const cands: Pt[] = [];
    for (const s of segs) for (const t of [0.5, 0.3, 0.7, 0.2, 0.8, 0.4, 0.6]) if (s.l > 28) cands.push({ x: s.a.x + (s.b.x - s.a.x) * t, y: s.a.y + (s.b.y - s.a.y) * t });
    const pick = cands.find((c) => placed.every((p) => Math.hypot(p.x - c.x, p.y - c.y) > 26)) ?? cands[0] ?? e.r.badge;
    placed.push(pick);
    return { ...e, badge: pick };
  });
}

/** Place the active-step label beside its badge where it covers the fewest blocks. */
function placeLabel(b: Pt, lw: number): { x: number; y: number } {
  const cands = [{ x: b.x + 17, y: b.y - 10 }, { x: b.x - 17 - lw, y: b.y - 10 }, { x: b.x - lw / 2, y: b.y - 36 }, { x: b.x - lw / 2, y: b.y + 16 }];
  const cover = (c: { x: number; y: number }) => {
    let a = 0;
    for (const n of NODES) { const ox = Math.max(0, Math.min(c.x + lw, n.x + n.w) - Math.max(c.x, n.x)); const oy = Math.max(0, Math.min(c.y + 20, n.y + n.h) - Math.max(c.y, n.y)); a += ox * oy; }
    if (c.x < 6 || c.x + lw > CANVAS.w - 6) a += 5000;
    return a;
  };
  return cands.map((c) => ({ c, a: cover(c) })).sort((p, q) => p.a - q.a)[0].c;
}

export default function Architecture() {
  const theme = useTheme();
  const dark = theme.palette.mode === 'dark';
  const cat = useMicroservices();
  const ov = useApi<any>('/smo/architecture/overview', { poll: 30_000 });
  const [qs, setQs] = useQs({ flow: 'overview', step: '1' });
  const [playing, setPlaying] = useState(false);
  const [focusNode, setFocusNode] = useState<string | null>(null);
  const [iface, setIface] = useState<IfaceKey | null>(null);

  const flow: FlowDef | null = FLOWS.find((f) => f.key === qs.flow) ?? null;
  const stepCount = flow?.steps.length ?? 0;
  const step = flow ? Math.min(Math.max(parseInt(qs.step, 10) || 1, 1), stepCount) - 1 : -1;
  const setStep = (i: number) => setQs({ step: String(i + 1) });
  const pickFlow = (key: string) => { setQs({ flow: key, step: '1' }); setFocusNode(null); setIface(null); setPlaying(false); };

  const comps: any[] = ov.data?.components ?? [];
  const counters = ov.data?.counters;
  const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  useEffect(() => {
    if (!playing || !flow) return undefined;
    const t = setInterval(() => setQs({ step: String(((step + 1) % stepCount) + 1) }), 3600);
    return () => clearInterval(t);
  }, [playing, flow, step, stepCount]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- live health per node -------------------------------------------------------------------------------------------
  const health = (n: ArchNode) => {
    const live = n.types ? comps.filter((x) => n.types!.includes(x.type)) : [];
    const h = !live.length ? 'UNKNOWN' : live.some((x) => x.health === 'DOWN') ? 'DOWN' : live.some((x) => x.health === 'DEGRADED') ? 'DEGRADED' : 'HEALTHY';
    return { live, h };
  };
  const ownerOf = (n: ArchNode): Owner => n.owner ?? ((n.ms ? cat.get(n.ms)?.owner : undefined) as Owner | undefined) ?? 'HCLTECH';

  // ---- routing ----------------------------------------------------------------------------------------------------------
  const router = useMemo(() => {
    const rects: Record<string, Rect> = Object.fromEntries(NODES.map((n) => [n.id, { x: n.x, y: n.y, w: n.w, h: n.h }]));
    const blockers: Rect[] = [
      ...ZONES.map((z) => ({ x: 28, y: ROW_Y0 + z.row * ROW_PITCH - 4, w: 114, h: 60 })),
      { x: 24, y: 60, w: 470, h: 30 }, { x: 24, y: 684, w: 124, h: 56 }, { x: 1010, y: 60, w: 250, h: 30 },
    ];
    return new Router(CANVAS.w, CANVAS.h, rects, blockers);
  }, []);
  const edges: EdgeOut[] = useMemo(() => {
    router.resetUsed();
    const list: EdgeIn[] = flow
      ? flow.steps.map((s, i) => ({ from: s.from, to: s.to, iface: s.iface, label: s.proto, i }))
      : OVERVIEW_LINKS.map((l, i) => ({ from: l.from, to: l.to, iface: l.iface, label: l.label, i }));
    return placeBadges(list.map((e) => ({ ...e, r: router.route(e.from, e.to) })));
  }, [router, flow]);

  const touched = useMemo(() => new Set(edges.flatMap((e) => [e.from, e.to])), [edges]);
  const activeEdge = flow && step >= 0 ? edges[step] : null;

  // ---- colours ------------------------------------------------------------------------------------------------------------
  const tc = (c: string) => (dark ? lighten(c, 0.6) : c); // text colour that stays readable on the dark surface
  const paper = theme.palette.background.paper;
  const ink = theme.palette.text.primary;
  const ink2 = theme.palette.text.secondary;

  const selNode = focusNode ? NODE_BY_ID[focusNode] : null;
  const stepDef = flow && step >= 0 ? flow.steps[step] : null;

  return (
    <Box>
      {/* ---------- hero ---------- */}
      <Box sx={{ position: 'relative', overflow: 'hidden', borderRadius: 4, color: '#fff', background: gradient.hero, p: { xs: 2.25, md: 3 }, mb: 2.5 }}>
        <Box sx={{ position: 'absolute', right: -80, top: -120, width: 360, height: 360, borderRadius: '50%', background: `radial-gradient(circle, ${alpha(brand.blueLight, 0.55)}, transparent 68%)` }} />
        <Box sx={{ position: 'absolute', right: 180, bottom: -160, width: 320, height: 320, borderRadius: '50%', background: `radial-gradient(circle, ${alpha(brand.violet, 0.5)}, transparent 68%)` }} />
        <Stack spacing={2} sx={{ position: 'relative' }}>
          <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} alignItems={{ md: 'center' }} justifyContent="space-between">
            <Box sx={{ minWidth: 0 }}>
              <Stack direction="row" spacing={1.25} alignItems="center" sx={{ mb: 0.75 }}>
                <Box component="img" src="/brand/hcltech-white.png" alt="HCLTech" sx={{ height: 18, width: 'auto' }} />
                <Box sx={{ width: '1px', height: 18, bgcolor: alpha('#fff', 0.35) }} />
                <Typography sx={{ fontSize: 12, fontWeight: 700, letterSpacing: '0.12em', color: alpha('#fff', 0.85) }}>AURA SMO ARCHITECTURE</Typography>
              </Stack>
              <Typography variant="h4" sx={{ fontWeight: 800, letterSpacing: '-0.02em' }}>One platform, six flows, every interface in order</Typography>
              <Typography sx={{ mt: 0.75, maxWidth: 880, color: alpha('#fff', 0.88) }}>
                Pick a flow and follow it step by step: where the data comes from, which microservice and interface carries it, and where it ends. The 3rd party Near-RT RIC sits outside the SMO and is reached over A1 only.
              </Typography>
            </Box>
            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ maxWidth: { md: 420 }, justifyContent: { md: 'flex-end' } }}>
              {([
                ['Components healthy', ov.data ? `${comps.filter((x) => x.health === 'HEALTHY').length} / ${comps.length}` : '-'],
                ['rApps running', counters?.rappRunning ?? '-'], ['A1 policies', counters?.a1Policies ?? '-'], ['MCP servers', counters?.mcpServers ?? '-'], ['Active alarms', counters?.activeAlarms ?? '-'],
              ] as Array<[string, ReactNode]>).map(([l, v]) => (
                <Box key={l} sx={{ px: 1.5, py: 0.9, borderRadius: 2.5, bgcolor: alpha('#fff', 0.12), border: `1px solid ${alpha('#fff', 0.22)}`, backdropFilter: 'blur(4px)', minWidth: 104 }}>
                  <Typography sx={{ fontSize: 20, fontWeight: 800, lineHeight: 1.1 }}>{v}</Typography>
                  <Typography sx={{ fontSize: 10.5, letterSpacing: '0.04em', color: alpha('#fff', 0.8) }}>{l}</Typography>
                </Box>
              ))}
            </Stack>
          </Stack>
        </Stack>
      </Box>
      <ErrorBox error={ov.error} onRetry={ov.reload} />

      {/* ---------- flow selector ---------- */}
      <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2, 1fr)', md: 'repeat(4, 1fr)', xl: 'repeat(7, 1fr)' }, gap: 1.25, mb: 2.5 }}>
        {[{ key: 'overview', title: 'Interface overview', short: 'every interface at a glance', n: 0 }, ...FLOWS.map((f) => ({ key: f.key, title: f.title, short: f.short, n: f.steps.length }))].map((f, idx) => {
          const on = qs.flow === f.key;
          return (
            <Box key={f.key} role="button" tabIndex={0} onClick={() => pickFlow(f.key)} onKeyDown={(e) => e.key === 'Enter' && pickFlow(f.key)}
              sx={{
                cursor: 'pointer', p: 1.5, borderRadius: 3, position: 'relative', overflow: 'hidden', transition: 'transform .15s, box-shadow .15s',
                color: on ? '#fff' : 'text.primary', background: on ? gradient.signature : paper, border: 1, borderColor: on ? 'transparent' : 'divider',
                boxShadow: on ? `0 10px 24px ${alpha(brand.purple, 0.35)}` : 'none', '&:hover': { transform: 'translateY(-2px)', boxShadow: `0 8px 20px ${alpha(brand.blue, 0.22)}` },
              }}>
              <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 0.75 }}>
                <Box sx={{ width: 30, height: 30, borderRadius: 2, display: 'grid', placeItems: 'center', bgcolor: on ? alpha('#fff', 0.2) : alpha(brand.blue, 0.1), color: on ? '#fff' : brand.blue }}>{FLOW_ICON[f.key]}</Box>
                <Typography sx={{ fontSize: 11, fontWeight: 800, letterSpacing: '0.08em', color: on ? alpha('#fff', 0.85) : 'text.secondary' }}>{idx === 0 ? 'OVERVIEW' : `FLOW ${idx}`}</Typography>
              </Stack>
              <Typography sx={{ fontWeight: 800, fontSize: 14, lineHeight: 1.2 }}>{f.title}</Typography>
              <Typography sx={{ fontSize: 11.5, mt: 0.25, color: on ? alpha('#fff', 0.85) : 'text.secondary' }}>{f.short}{f.n ? ` · ${f.n} steps` : ''}</Typography>
            </Box>
          );
        })}
      </Box>

      {/* ---------- diagram ---------- */}
      <Section noPad sx={{ overflow: 'hidden', mb: 2.5 }}>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5} alignItems={{ md: 'center' }} justifyContent="space-between" sx={{ px: 2.5, pt: 2, pb: 1.25 }}>
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="h6" sx={{ fontWeight: 800 }}>{flow ? flow.title : 'Interface overview'}</Typography>
            <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 820 }}>{flow ? flow.blurb : 'The building blocks of the SMO and the interface between each pair. Choose an interface to focus on it, or pick a flow above to see the order in which the blocks work together.'}</Typography>
          </Box>
          {flow && (
            <Stack direction="row" spacing={0.5} alignItems="center">
              <Tooltip title="Previous step"><span><IconButton size="small" onClick={() => { setPlaying(false); setStep(Math.max(0, step - 1)); }} disabled={step <= 0}><SkipPrevious /></IconButton></span></Tooltip>
              <Button size="small" variant="contained" startIcon={playing ? <Pause /> : <PlayArrow />} onClick={() => setPlaying((p) => !p)} sx={{ minWidth: 104 }}>{playing ? 'Pause' : 'Play flow'}</Button>
              <Tooltip title="Next step"><span><IconButton size="small" onClick={() => { setPlaying(false); setStep(Math.min(stepCount - 1, step + 1)); }} disabled={step >= stepCount - 1}><SkipNext /></IconButton></span></Tooltip>
              <Tooltip title="Back to step 1"><IconButton size="small" onClick={() => { setPlaying(false); setStep(0); }}><Replay /></IconButton></Tooltip>
              <Chip size="small" label={`Step ${step + 1} of ${stepCount}`} sx={{ fontWeight: 800, ml: 0.5 }} />
            </Stack>
          )}
        </Stack>

        <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap alignItems="center" sx={{ px: 2.5, pb: 1.25 }}>
          {IFACE_ORDER.filter((k) => flow ? edges.some((e) => e.iface === k) || k === 'A1' || k === 'E2' : true).map((k) => (
            <Chip key={k} size="small" label={IFACE_LABEL[k]} onClick={!flow ? () => setIface(iface === k ? null : k) : undefined}
              sx={{ fontWeight: 800, color: '#fff', bgcolor: IFACE_COLOR[k], opacity: !flow && iface && iface !== k ? 0.3 : 1, '&:hover': { bgcolor: IFACE_COLOR[k], filter: 'brightness(1.08)' } }} />
          ))}
          {iface && !flow && <Chip size="small" variant="outlined" label="Clear" onClick={() => setIface(null)} />}
          <Box sx={{ flex: 1 }} />
          {(['HCLTECH', 'THIRD_PARTY', 'OEM'] as Owner[]).map((o) => (
            <Stack key={o} direction="row" spacing={0.6} alignItems="center">
              <Box sx={{ width: 11, height: 11, borderRadius: 0.6, bgcolor: OWNER_COLOR[o] }} />
              <Typography variant="caption" color="text.secondary">{OWNER_LABEL[o]}</Typography>
            </Stack>
          ))}
        </Stack>

        <Box sx={{ px: { xs: 0.5, md: 1.5 }, pb: 1.5, overflowX: 'auto' }}>
          <Box component="svg" viewBox={`0 44 ${CANVAS.w} ${CANVAS.h - 50}`} role="img" aria-label="HCLTech AURA SMO architecture" sx={{ width: '100%', minWidth: 940, height: 'auto', display: 'block', fontFamily: theme.typography.fontFamily }}>
            <defs>
              <linearGradient id="gSig" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={brand.blue} /><stop offset="1" stopColor={brand.purple} /></linearGradient>
              <linearGradient id="gBoundary" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={alpha(brand.blue, dark ? 0.16 : 0.07)} /><stop offset="1" stopColor={alpha(brand.purple, dark ? 0.2 : 0.09)} /></linearGradient>
              <filter id="shadow" x="-10%" y="-20%" width="120%" height="150%"><feDropShadow dx="0" dy="1.5" stdDeviation="2" floodColor="#1B0F4A" floodOpacity={dark ? 0.5 : 0.14} /></filter>
              <filter id="glow" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="3.5" result="b" /><feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge></filter>
              {IFACE_ORDER.map((k) => <marker key={k} id={`ar-${k}`} viewBox="0 0 12 12" refX="10" refY="6" markerWidth="11" markerHeight="11" markerUnits="userSpaceOnUse" orient="auto"><path d="M1.5 1.5 L10.5 6 L1.5 10.5 Z" fill={IFACE_COLOR[k]} /></marker>)}
              <style>{`@keyframes aura-flow { to { stroke-dashoffset: -26; } } .aura-flow { animation: aura-flow 1.1s linear infinite; } @media (prefers-reduced-motion: reduce) { .aura-flow { animation: none; } }`}</style>
            </defs>

            {/* SMO boundary */}
            <rect x={BOUNDARY.x} y={BOUNDARY.y} width={BOUNDARY.w} height={BOUNDARY.h} rx={22} fill="url(#gBoundary)" stroke="url(#gSig)" strokeWidth={2.5} />
            <rect x={28} y={62} width={436} height={26} rx={13} fill="url(#gSig)" />
            <text x={42} y={79.5} fontSize={12.5} fontWeight={800} fill="#fff" letterSpacing={0.4}>HCLTech AURA SMO · Autonomous Unified RAN Automation</text>
            <text x={976} y={79} fontSize={10.5} textAnchor="end" fontWeight={700} fill={ink2}>SMO BOUNDARY</text>

            {/* zone rows */}
            {ZONES.map((z) => {
              const y = ROW_Y0 + z.row * ROW_PITCH; const c = ZONE_COLOR[z.key];
              return (
                <g key={z.key}>
                  <rect x={BAND.x} y={y - 8} width={BAND.w} height={68} rx={13} fill={alpha(c, dark ? 0.1 : 0.06)} stroke={alpha(c, 0.28)} strokeWidth={1} />
                  <rect x={BAND.x} y={y - 8} width={5} height={68} rx={2.5} fill={c} />
                  <text x={38} y={y + 20} fontSize={9.5} fontWeight={800} letterSpacing={0.5} fill={tc(c)}>{ZONE_LABEL[z.key][0]}</text>
                  <text x={38} y={y + 35} fontSize={9.5} fill={ink2}>{ZONE_LABEL[z.key][1]}</text>
                </g>
              );
            })}

            {/* third-party zone */}
            <rect x={1004} y={56} width={264} height={584} rx={22} fill={alpha(brand.violet, dark ? 0.08 : 0.04)} stroke={alpha(brand.violet, 0.7)} strokeWidth={2} strokeDasharray="9 7" />
            <text x={1022} y={79} fontSize={10.5} fontWeight={800} letterSpacing={0.6} fill={brand.violet}>THIRD PARTY · OUTSIDE THE SMO</text>

            {/* southern band */}
            <rect x={16} y={654} width={1248} height={98} rx={18} fill={alpha(brand.slate, dark ? 0.12 : 0.06)} stroke={alpha(brand.slate, 0.35)} strokeWidth={1} strokeDasharray="3 5" />
            <text x={30} y={700} fontSize={9.5} fontWeight={800} letterSpacing={0.5} fill={brand.slate}>EMS · CLOUD · RAN</text>
            <text x={30} y={714} fontSize={9.5} fill={ink2}>vendor and OEM systems</text>

            {/* edges */}
            {edges.map((e) => {
              if (!e.r) return null;
              const col = IFACE_COLOR[e.iface];
              const isAct = !!flow && e.i === step; const isDone = !!flow && e.i < step; const isTodo = !!flow && e.i > step;
              const dim = !flow && iface !== null && iface !== e.iface;
              const ghost = e.iface === 'E2';
              return (
                <g key={`${qs.flow}-${e.i}`} opacity={dim ? 0.1 : 1}>
                  {isAct && <path d={e.r.d} fill="none" stroke={col} strokeWidth={11} strokeLinecap="round" opacity={0.18} />}
                  <path d={e.r.d} fill="none" stroke={col} strokeWidth={isAct ? 3.6 : isTodo ? 1.8 : 2.4} strokeLinecap="round" strokeLinejoin="round"
                    strokeDasharray={isTodo || ghost ? '6 6' : undefined} opacity={isTodo ? 0.45 : isDone ? 0.85 : 1} markerEnd={`url(#ar-${e.iface})`} />
                  {isAct && !reduced && <path d={e.r.d} className="aura-flow" fill="none" stroke="#fff" strokeWidth={1.6} strokeLinecap="round" strokeDasharray="4 22" opacity={0.95} />}
                  {isAct && !reduced && (
                    <circle r={5.5} fill="#fff" stroke={col} strokeWidth={2.5} filter="url(#glow)">
                      <animateMotion dur={`${Math.max(1.8, e.r.len / 100)}s`} repeatCount="indefinite" path={e.r.d} />
                    </circle>
                  )}
                </g>
              );
            })}

            {/* nodes */}
            {NODES.map((n) => {
              const o = ownerOf(n); const c = OWNER_COLOR[o]; const { h } = health(n);
              const dimmed = flow ? !touched.has(n.id) : iface !== null && !(n.ifaces ?? []).includes(iface);
              const isEnd = activeEdge && (activeEdge.from === n.id || activeEdge.to === n.id);
              const picked = focusNode === n.id;
              const big = n.id === 'nrtric';
              return (
                <g key={n.id} opacity={dimmed ? 0.3 : 1} style={{ cursor: 'pointer' }} onClick={() => setFocusNode(picked ? null : n.id)}>
                  <title>{`${n.label}: ${n.sub}`}</title>
                  {isEnd && <rect x={n.x - 4} y={n.y - 4} width={n.w + 8} height={n.h + 8} rx={14} fill="none" stroke="url(#gSig)" strokeWidth={3} filter="url(#glow)" />}
                  <rect x={n.x} y={n.y} width={n.w} height={n.h} rx={11} fill={n.dashed ? alpha(brand.violet, dark ? 0.16 : 0.07) : paper} stroke={picked ? brand.purple : alpha(c, n.dashed ? 0.9 : 0.5)} strokeWidth={picked ? 2.6 : n.dashed ? 2 : 1.3}
                    strokeDasharray={n.dashed ? '8 5' : undefined} filter="url(#shadow)" />
                  {!big && <rect x={n.x + 7} y={n.y + 10} width={4} height={n.h - 20} rx={2} fill={c} />}
                  {big ? (
                    <>
                      <text x={n.x + 16} y={n.y + 22} fontSize={9.5} fontWeight={800} letterSpacing={0.6} fill={brand.violet}>{n.tag}</text>
                      <text x={n.x + 16} y={n.y + 46} fontSize={15.5} fontWeight={800} fill={ink}>{n.label}</text>
                      <text x={n.x + 16} y={n.y + 63} fontSize={11} fill={ink2}>{n.sub}</text>
                      {['xApp 1', 'xApp 2', 'xApp 3'].map((t, i) => (
                        <g key={t}><rect x={n.x + 16 + i * 70} y={n.y + 76} width={62} height={20} rx={10} fill={alpha(brand.violet, 0.16)} stroke={alpha(brand.violet, 0.5)} /><text x={n.x + 47 + i * 70} y={n.y + 90} fontSize={10} fontWeight={700} textAnchor="middle" fill={brand.violet}>{t}</text></g>
                      ))}
                      <text x={n.x + 16} y={n.y + 118} fontSize={10.5} fontWeight={700} fill={tc(IFACE_COLOR.A1)}>A1 from the SMO</text>
                      <text x={n.x + n.w - 16} y={n.y + 118} fontSize={10.5} fontWeight={700} textAnchor="end" fill={tc(IFACE_COLOR.E2)}>E2 to the RAN</text>
                    </>
                  ) : (
                    <>
                      <text x={n.x + 19} y={n.y + (n.h > 54 ? 25 : 22)} fontSize={n.w > 300 ? 13.5 : 12} fontWeight={800} fill={ink}>{n.label}</text>
                      <text x={n.x + 19} y={n.y + (n.h > 54 ? 43 : 39)} fontSize={n.w > 300 ? 11 : 10} fill={ink2}>{n.sub}</text>
                      {n.tag && <text x={n.x + n.w - 12} y={n.y + 16} fontSize={8.5} fontWeight={800} letterSpacing={0.5} textAnchor="end" fill={brand.violet}>{n.tag}</text>}
                    </>
                  )}
                  {h !== 'UNKNOWN' && <circle cx={n.x + n.w - 11} cy={n.y + 11} r={4.5} fill={hc(h)} stroke={paper} strokeWidth={1.5} />}
                </g>
              );
            })}

            {/* badges and the label of the active step */}
            {edges.map((e) => {
              if (!e.r || !flow) return null;
              const isAct = e.i === step; const isDone = e.i < step; const col = IFACE_COLOR[e.iface];
              const lab = e.label; const lw = lab.length * 5.7 + 14;
              const lp = isAct ? placeLabel(e.badge, lw) : { x: 0, y: 0 };
              return (
                <g key={`b-${e.i}`} style={{ cursor: 'pointer' }} onClick={() => { setPlaying(false); setStep(e.i); setFocusNode(null); }} opacity={e.iface === 'E2' && !isAct ? 0.75 : 1}>
                  {isAct && (
                    <g>
                      <rect x={lp.x} y={lp.y} width={lw} height={20} rx={10} fill={paper} stroke={col} strokeWidth={1.4} filter="url(#shadow)" />
                      <text x={lp.x + lw / 2} y={lp.y + 13.8} fontSize={10} fontWeight={800} textAnchor="middle" fill={tc(col)}>{lab}</text>
                    </g>
                  )}
                  <circle cx={e.badge.x} cy={e.badge.y} r={isAct ? 13 : 11} fill={isAct ? 'url(#gSig)' : isDone ? col : paper} stroke={isAct ? '#fff' : col} strokeWidth={isAct ? 2.5 : 1.6} filter={isAct ? 'url(#glow)' : undefined} />
                  <text x={e.badge.x} y={e.badge.y + 4} fontSize={isAct ? 12 : 11} fontWeight={800} textAnchor="middle" fill={isAct || isDone ? '#fff' : tc(col)}>{e.i + 1}</text>
                </g>
              );
            })}
            {!flow && edges.map((e) => e.r && e.label ? (
              <g key={`l-${e.i}`} opacity={iface !== null && iface !== e.iface ? 0.1 : 1}>
                <rect x={e.badge.x - (e.label.length * 2.9 + 7)} y={e.badge.y - 8} width={e.label.length * 5.8 + 14} height={16} rx={8} fill={paper} stroke={IFACE_COLOR[e.iface]} strokeWidth={1} />
                <text x={e.badge.x} y={e.badge.y + 3.6} fontSize={9.5} fontWeight={800} textAnchor="middle" fill={tc(IFACE_COLOR[e.iface])}>{e.label}</text>
              </g>
            ) : null)}

            {/* E2 note */}
            {['E2 sits between the', 'Near-RT RIC and the', 'RAN. It is not part', 'of the SMO.'].map((t, i) => <text key={t} x={1160} y={470 + i * 14} fontSize={10} fontWeight={700} fill={ink2}>{t}</text>)}
          </Box>
        </Box>
      </Section>

      {/* ---------- steps and detail ---------- */}
      {flow ? (
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 5fr) minmax(0, 7fr)' }, gap: 2.5 }}>
          <Section title="Steps in order" subtitle={flow.proves}>
            <Stack spacing={0.75}>
              {flow.steps.map((s, i) => {
                const on = i === step; const col = IFACE_COLOR[s.iface];
                return (
                  <Box key={i} role="button" tabIndex={0} onClick={() => { setPlaying(false); setStep(i); setFocusNode(null); }} onKeyDown={(e) => e.key === 'Enter' && setStep(i)}
                    sx={{ display: 'flex', gap: 1.25, alignItems: 'flex-start', p: 1.1, borderRadius: 2.5, cursor: 'pointer', border: 1, borderColor: on ? alpha(brand.blue, 0.7) : 'divider', bgcolor: on ? alpha(brand.blue, dark ? 0.16 : 0.06) : 'transparent', '&:hover': { bgcolor: alpha(brand.blue, dark ? 0.12 : 0.045) } }}>
                    <Box sx={{ flex: '0 0 auto', width: 26, height: 26, borderRadius: '50%', display: 'grid', placeItems: 'center', fontSize: 12.5, fontWeight: 800, color: i <= step ? '#fff' : tc(col), background: on ? gradient.signature : i < step ? col : 'transparent', border: `1.5px solid ${on ? 'transparent' : col}` }}>{i + 1}</Box>
                    <Box sx={{ minWidth: 0, flex: 1 }}>
                      <Typography sx={{ fontWeight: on ? 800 : 650, fontSize: 13.5, lineHeight: 1.3 }}>{s.title}</Typography>
                      <Stack direction="row" spacing={0.75} alignItems="center" sx={{ mt: 0.4 }} flexWrap="wrap" useFlexGap>
                        <Typography variant="caption" color="text.secondary">{NODE_BY_ID[s.from].label}</Typography>
                        <ArrowForward sx={{ fontSize: 12, color: 'text.disabled' }} />
                        <Typography variant="caption" color="text.secondary">{NODE_BY_ID[s.to].label}</Typography>
                        <Box component="span" sx={{ px: 0.8, borderRadius: 1, fontSize: 10.5, fontWeight: 800, color: tc(col), bgcolor: alpha(col, 0.12), border: `1px solid ${alpha(col, 0.4)}` }}>{IFACE_LABEL[s.iface]}</Box>
                      </Stack>
                    </Box>
                  </Box>
                );
              })}
            </Stack>
          </Section>

          <Stack spacing={2.5}>
            {selNode ? <NodeDetail node={selNode} owner={ownerOf(selNode)} live={health(selNode)} onClose={() => setFocusNode(null)} onJump={(f, i) => { pickFlow(f); setStep(i); }} /> : stepDef && (
              <Section sx={{ borderTop: `4px solid ${IFACE_COLOR[stepDef.iface]}` }}>
                <Stack spacing={1.5}>
                  <Stack direction="row" spacing={1.25} alignItems="center">
                    <Box sx={{ width: 34, height: 34, borderRadius: '50%', display: 'grid', placeItems: 'center', color: '#fff', fontWeight: 800, background: gradient.signature }}>{step + 1}</Box>
                    <Box sx={{ minWidth: 0 }}>
                      <Typography variant="h6" sx={{ fontWeight: 800, lineHeight: 1.25 }}>{stepDef.title}</Typography>
                      <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap sx={{ mt: 0.25 }}>
                        <Typography variant="body2" sx={{ fontWeight: 700 }}>{NODE_BY_ID[stepDef.from].label}</Typography>
                        <ArrowForward sx={{ fontSize: 15, color: 'text.disabled' }} />
                        <Typography variant="body2" sx={{ fontWeight: 700 }}>{NODE_BY_ID[stepDef.to].label}</Typography>
                      </Stack>
                    </Box>
                  </Stack>
                  <Typography variant="body1" sx={{ lineHeight: 1.6 }}>{stepDef.detail}</Typography>
                  <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap alignItems="center">
                    <Chip size="small" label={`${IFACE_LABEL[stepDef.iface]} · ${stepDef.proto}`} sx={{ fontWeight: 800, color: '#fff', bgcolor: IFACE_COLOR[stepDef.iface] }} />
                    {[...new Set([NODE_BY_ID[stepDef.from].ms, NODE_BY_ID[stepDef.to].ms].filter(Boolean) as string[])].map((k) => <MsChip key={k} name={cat.get(k)?.name ?? k} ms={cat.get(k)} />)}
                    {(stepDef.from === 'trapps' || stepDef.to === 'nrtric' || stepDef.from === 'nrtric') && <Chip size="small" variant="outlined" color="secondary" label="third party" />}
                  </Stack>
                  <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                    {stepDef.link && <Button size="small" variant="contained" endIcon={<OpenInNew />} component={RouterLink} to={stepDef.link.to}>Open {stepDef.link.label}</Button>}
                    <Button size="small" variant="outlined" onClick={() => setFocusNode(stepDef.from)}>About {NODE_BY_ID[stepDef.from].label}</Button>
                    <Button size="small" variant="outlined" onClick={() => setFocusNode(stepDef.to)}>About {NODE_BY_ID[stepDef.to].label}</Button>
                  </Stack>
                </Stack>
              </Section>
            )}
            <Hint severity="info" title="Outside the SMO">
              The 3rd party Near-RT RIC (with its xApps) is not part of the HCLTech AURA SMO. The SMO sends A1 policies and enrichment information to it and reads the status back. E2 between that Near-RT RIC and the RAN is also outside the SMO.
            </Hint>
          </Stack>
        </Box>
      ) : (
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', lg: 'minmax(0, 7fr) minmax(0, 5fr)' }, gap: 2.5 }}>
          {selNode ? <NodeDetail node={selNode} owner={ownerOf(selNode)} live={health(selNode)} onClose={() => setFocusNode(null)} onJump={(f, i) => { pickFlow(f); setStep(i); }} /> : (
            <Section title="Read the picture" subtitle="Click any block for its microservice, health, interfaces and the flows that use it.">
              <Stack spacing={1.25}>
                <Typography variant="body2" color="text.secondary">Rows run from the operator at the top to the vendor EMS, the O-Cloud and the RAN at the bottom. Each coloured line is one O-RAN interface; the legend above gives the colours.</Typography>
                <Typography variant="body2" color="text.secondary">The dashed violet area on the right is outside the SMO. The 3rd party Near-RT RIC is connected only by A1. Choose one of the six flows above to watch the same blocks work in sequence.</Typography>
              </Stack>
            </Section>
          )}
          <Section title="Interfaces" subtitle="Where each one is used in the SMO">
            <Stack spacing={0.9}>
              {([
                ['R1', 'rApps to SMO services: exposure (SME / CAPIF) and data (DME / ICS)'], ['A1', 'SMO to the 3rd party Near-RT RIC: policies and enrichment information'], ['O1', 'SMO to vendor EMS and nodes: CM, FM, PM, trace'],
                ['O2', 'SMO to the O-Cloud: infrastructure (IMS) and CNF deployment (DMS)'], ['M-PLANE', 'open fronthaul management of the O-RU'], ['E2', 'Near-RT RIC to the RAN, outside the SMO'], ['MCP', 'AI agents to tools, through the harness gateway'],
              ] as Array<[IfaceKey, string]>).map(([k, t]) => (
                <Stack key={k} direction="row" spacing={1.25} alignItems="center">
                  <Chip size="small" label={IFACE_LABEL[k]} sx={{ minWidth: 70, fontWeight: 800, color: '#fff', bgcolor: IFACE_COLOR[k] }} />
                  <Typography variant="body2">{t}</Typography>
                </Stack>
              ))}
            </Stack>
          </Section>
        </Box>
      )}
    </Box>
  );
}

function NodeDetail({ node, owner, live, onClose, onJump }: { node: ArchNode; owner: Owner; live: { live: any[]; h: string }; onClose: () => void; onJump: (flow: string, step: number) => void }) {
  const cat = useMicroservices();
  const m = node.ms ? cat.get(node.ms) : undefined;
  const uses = FLOWS.flatMap((f) => f.steps.map((s, i) => ({ f, i, s })).filter((x) => x.s.from === node.id || x.s.to === node.id));
  return (
    <Section title={node.label} subtitle={node.sub} actions={<Button size="small" onClick={onClose}>Close</Button>}>
      <Stack spacing={1.5}>
        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap alignItems="center">
          <Chip size="small" label={OWNER_LABEL[owner]} sx={{ bgcolor: OWNER_COLOR[owner], color: '#fff', fontWeight: 700 }} />
          {m && <Chip size="small" variant="outlined" label={m.name} />}
          {live.h !== 'UNKNOWN' && <StatusChip status={live.h} />}
          {node.outside && node.id === 'nrtric' && <Chip size="small" color="secondary" variant="outlined" label="outside the SMO boundary" />}
        </Stack>
        <Typography variant="body2" color="text.secondary">{node.desc ?? m?.description ?? 'Part of the HCLTech AURA SMO.'}</Typography>
        {(node.ifaces ?? []).length > 0 && (
          <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>{node.ifaces!.map((i) => <Chip key={i} size="small" label={IFACE_LABEL[i]} sx={{ color: '#fff', bgcolor: IFACE_COLOR[i], fontWeight: 700 }} />)}</Stack>
        )}
        {live.live.length > 0 && (
          <Stack spacing={0.5}>{live.live.map((x) => <Stack key={x.id} direction="row" spacing={1} alignItems="center"><StatusChip status={x.health} /><Typography variant="caption" color="text.secondary">{x.name}</Typography></Stack>)}</Stack>
        )}
        {uses.length > 0 && (
          <Box>
            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 800, letterSpacing: '0.05em' }}>USED IN</Typography>
            <Stack direction="row" spacing={0.6} flexWrap="wrap" useFlexGap sx={{ mt: 0.5 }}>
              {uses.slice(0, 10).map((u) => <Chip key={`${u.f.key}-${u.i}`} size="small" variant="outlined" clickable onClick={() => onJump(u.f.key, u.i)} label={`${u.f.title} · step ${u.i + 1}`} />)}
            </Stack>
          </Box>
        )}
        {(node.pages ?? []).length > 0 && <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>{node.pages!.map((p) => <Button key={p.to} size="small" variant="outlined" component={RouterLink} to={p.to}>{p.label}</Button>)}</Stack>}
      </Stack>
    </Section>
  );
}
