import ArrowDownward from '@mui/icons-material/ArrowDownward';
import ArrowUpward from '@mui/icons-material/ArrowUpward';
import CheckCircle from '@mui/icons-material/CheckCircle';
import ErrorOutline from '@mui/icons-material/ErrorOutline';
import PauseCircle from '@mui/icons-material/PauseCircle';
import { Box, Chip, Stack, Typography } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { useState } from 'react';
import { brand } from '../theme';
import { LineChart } from './Charts';
import { StatusChip } from './StatusChip';

export interface KpiRowT { kpi: string; label: string; unit: string; higherBetter: boolean; weight: number; primary: boolean; protect: boolean; pre: number; post: number; delta: number; deltaPct: number; goodPct: number; verdict: string; guardrail: { limitPct: number; breached: boolean }; significant: boolean }
export interface KpiSeriesT { kpi: string; label: string; unit: string; pre: Array<{ h: number; v: number }>; post: Array<{ h: number; v: number }> }
export interface GateT { decision: 'KEEP' | 'ROLLBACK' | 'HOLD'; score: number; confidence: number; thresholds: { keep: number; rollback: number }; breaches: string[]; contributors: Array<{ kpi: string; label: string; contribution: number; verdict: string }>; explanation: string[]; nextAction: string; autoAction: boolean; policy: string }

export const decisionColor = (d?: string) => (d === 'KEEP' || d === 'APPLY' ? brand.green : d === 'ROLLBACK' ? brand.red : d === 'HOLD' || d === 'EXTEND' ? brand.amber : brand.slate);

/** Pre-change and post-change statistics of every KPI tied to the change, with the hourly overlay of any one KPI. */
export function PrePostPanel({ rows, series, windowHours = 24 }: { rows: KpiRowT[]; series: KpiSeriesT[]; windowHours?: number }) {
  const theme = useTheme();
  const [sel, setSel] = useState<string>(rows.find((r) => r.primary)?.kpi ?? rows[0]?.kpi ?? '');
  const s = series.find((x) => x.kpi === sel);
  const r = rows.find((x) => x.kpi === sel);
  return (
    <Stack spacing={2}>
      <Box sx={{ overflowX: 'auto' }}>
        <Box component="table" sx={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, '& td, & th': { px: 1.5, py: 0.9, textAlign: 'left', whiteSpace: 'nowrap', borderBottom: `1px solid ${theme.palette.divider}` }, '& th': { fontSize: 11, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: '0.05em' } }}>
          <thead><tr><th>KPI</th><th>Pre ({windowHours} h)</th><th>Post ({windowHours} h)</th><th>Change</th><th>Verdict</th><th>Guardrail</th></tr></thead>
          <tbody>
            {rows.map((k) => {
              const good = k.goodPct > 0;
              const col = k.verdict === 'UNCHANGED' ? brand.slate : good ? brand.green : brand.red;
              return (
                <tr key={k.kpi} onClick={() => setSel(k.kpi)} style={{ cursor: 'pointer', background: sel === k.kpi ? alpha(brand.blue, 0.07) : undefined }}>
                  <td><Stack direction="row" spacing={0.75} alignItems="center"><span style={{ fontWeight: 700 }}>{k.label}</span>{k.primary && <Chip size="small" label="primary" sx={{ height: 18, fontSize: 10.5, fontWeight: 800 }} color="primary" />}{k.protect && <Chip size="small" label="protected" variant="outlined" sx={{ height: 18, fontSize: 10.5 }} />}</Stack></td>
                  <td>{k.pre} {k.unit}</td>
                  <td style={{ fontWeight: 800 }}>{k.post} {k.unit}</td>
                  <td style={{ color: col, fontWeight: 800 }}>{k.deltaPct > 0 ? <ArrowUpward sx={{ fontSize: 14, verticalAlign: -2 }} /> : k.deltaPct < 0 ? <ArrowDownward sx={{ fontSize: 14, verticalAlign: -2 }} /> : null} {k.deltaPct > 0 ? '+' : ''}{k.deltaPct}%</td>
                  <td><StatusChip status={k.verdict} tone={k.verdict === 'IMPROVED' ? 'good' : k.verdict === 'WORSE' ? 'bad' : 'neutral'} /></td>
                  <td>{k.protect ? (k.guardrail.breached ? <span style={{ color: brand.red, fontWeight: 800 }}>breached (limit {k.guardrail.limitPct}%)</span> : <span style={{ color: brand.green }}>within {k.guardrail.limitPct}%</span>) : <span style={{ opacity: 0.5 }}>-</span>}</td>
                </tr>
              );
            })}
          </tbody>
        </Box>
      </Box>
      {s && r && (
        <Box>
          <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap sx={{ mb: 0.5 }}>
            <Typography variant="subtitle2">{s.label} ({s.unit}): hour by hour, before against after the change</Typography>
            {rows.map((k) => <Chip key={k.kpi} size="small" label={k.label} clickable color={sel === k.kpi ? 'primary' : 'default'} onClick={() => setSel(k.kpi)} />)}
          </Stack>
          <LineChart height={220} unit={` ${s.unit}`} decimals={2} fill={false} xLabel={(h) => `hour ${Math.round(h)}`} hoverLabel={(h) => `Hour ${Math.round(h)} of the ${windowHours} h window`} series={[
            { name: 'Before the change', color: brand.slate, dashed: true, points: s.pre.map((p) => ({ t: p.h, v: p.v })) },
            { name: 'After the change', color: r.verdict === 'WORSE' ? brand.red : brand.blue, points: s.post.map((p) => ({ t: p.h, v: p.v })) },
          ]} />
          <Typography variant="caption" color="text.secondary">x-axis: hour of the observation window. Dashed line = same hours before the change.</Typography>
        </Box>
      )}
    </Stack>
  );
}

/** The design gate: weighted KPI score against the keep and rollback thresholds, the evidence behind it and the recommended action. */
export function GateCard({ gate, decided }: { gate: GateT; decided?: { action: string; by: string; mode: string } | null }) {
  const theme = useTheme();
  const c = decisionColor(gate.decision);
  const pos = (v: number) => `${((v + 1) / 2) * 100}%`;
  const Icon = gate.decision === 'KEEP' ? CheckCircle : gate.decision === 'ROLLBACK' ? ErrorOutline : PauseCircle;
  return (
    <Box sx={{ p: 2.25, borderRadius: 3, border: `1px solid ${alpha(c, 0.5)}`, bgcolor: alpha(c, theme.palette.mode === 'dark' ? 0.1 : 0.045) }}>
      <Stack direction={{ xs: 'column', md: 'row' }} spacing={2.5} alignItems={{ md: 'center' }}>
        <Stack direction="row" spacing={1.5} alignItems="center" sx={{ minWidth: 230 }}>
          <Icon sx={{ fontSize: 44, color: c }} />
          <Box>
            <Typography variant="caption" sx={{ fontWeight: 800, letterSpacing: '0.06em', color: 'text.secondary' }}>DESIGN GATE RECOMMENDS</Typography>
            <Typography variant="h5" sx={{ color: c, fontWeight: 800, lineHeight: 1.1 }}>{gate.decision === 'KEEP' ? 'Keep the change' : gate.decision === 'ROLLBACK' ? 'Roll back' : 'Hold and extend'}</Typography>
            <Typography variant="caption" color="text.secondary">score {gate.score} · confidence {Math.round(gate.confidence * 100)}%</Typography>
          </Box>
        </Stack>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Box sx={{ position: 'relative', height: 14, borderRadius: 99, background: `linear-gradient(90deg, ${brand.red} 0%, ${brand.red} ${((gate.thresholds.rollback + 1) / 2) * 100}%, ${brand.amber} ${((gate.thresholds.rollback + 1) / 2) * 100}%, ${brand.amber} ${((gate.thresholds.keep + 1) / 2) * 100}%, ${brand.green} ${((gate.thresholds.keep + 1) / 2) * 100}%, ${brand.green} 100%)`, opacity: 0.85 }}>
            <Box sx={{ position: 'absolute', top: -5, left: pos(gate.score), transform: 'translateX(-50%)', width: 6, height: 24, borderRadius: 3, bgcolor: 'text.primary', border: '2px solid #fff' }} />
          </Box>
          <Stack direction="row" justifyContent="space-between" sx={{ mt: 0.5 }}>
            <Typography variant="caption" color="text.secondary">-1 roll back</Typography>
            <Typography variant="caption" color="text.secondary">rollback at {gate.thresholds.rollback} · keep at {gate.thresholds.keep}</Typography>
            <Typography variant="caption" color="text.secondary">+1 keep</Typography>
          </Stack>
        </Box>
      </Stack>
      <Stack spacing={0.5} sx={{ mt: 1.5 }}>
        {gate.explanation.map((e, i) => <Typography key={i} variant="body2">• {e}</Typography>)}
      </Stack>
      {gate.contributors.length > 0 && (
        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mt: 1.25 }}>
          {gate.contributors.map((x) => <Chip key={x.kpi} size="small" label={`${x.label}: ${x.contribution > 0 ? '+' : ''}${x.contribution}`} sx={{ bgcolor: alpha(x.contribution >= 0 ? brand.green : brand.red, 0.12), color: x.contribution >= 0 ? brand.green : brand.red, fontWeight: 700 }} />)}
        </Stack>
      )}
      <Typography variant="body2" sx={{ mt: 1.25, fontWeight: 700 }}>Next action: {gate.nextAction}</Typography>
      <Typography variant="caption" color="text.secondary">{gate.policy}</Typography>
      {decided && <Typography variant="body2" sx={{ mt: 1, fontWeight: 800, color: decisionColor(decided.action) }}>Decision recorded: {decided.action} by {decided.by} ({decided.mode.toLowerCase()})</Typography>}
    </Box>
  );
}
