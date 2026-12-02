import CheckCircle from '@mui/icons-material/CheckCircle';
import ErrorIcon from '@mui/icons-material/Error';
import HourglassEmpty from '@mui/icons-material/HourglassEmpty';
import RemoveCircleOutline from '@mui/icons-material/RemoveCircleOutline';
import ArrowForward from '@mui/icons-material/ArrowForward';
import { Box, Chip, Stack, Typography } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { Fragment, useMemo } from 'react';
import type { Microservice } from '../api/trace';
import { brand } from '../theme';
import { IfaceChip, KIND_COLOR, KIND_LABEL, MsChip } from './Microservice';

export interface FlowStepDef {
  n: string; title: string; microservice: string; to?: string; interface: string; kind: string; detail: string;
  nominalSec?: number; api?: string; handler?: string; phase?: string;
  substeps?: Array<{ n: string; title: string; nominalSec?: number; detail?: string }>;
}
export interface RunStep extends FlowStepDef { status?: string; output?: string; measuredMs?: number; startedAt?: string; simulated?: boolean }

export const fmtSec = (s?: number) => {
  if (!s) return '';
  if (s < 90) return `${s}s`;
  if (s < 5400) return `${Math.round(s / 60)} min`;
  return `${Math.floor(s / 3600)} h ${Math.round((s % 3600) / 60)} min`;
};

const PHASE_COLORS = [brand.blue, brand.violet, brand.violetDeep, brand.teal];

/** Chevron bar of the flow phases; with a run it shows which phase is done / active. */
export function PhaseBar({ steps }: { steps: RunStep[] }) {
  const phases = useMemo(() => {
    const out: Array<{ name: string; total: number; done: number; running: boolean; failed: boolean; count: number }> = [];
    for (const s of steps) {
      if (!s.phase) continue;
      let p = out.find((x) => x.name === s.phase);
      if (!p) { p = { name: s.phase, total: 0, done: 0, running: false, failed: false, count: 0 }; out.push(p); }
      p.total += s.nominalSec ?? 0;
      p.count++;
      if (s.status === 'DONE') p.done++;
      if (s.status === 'RUNNING') p.running = true;
      if (s.status === 'FAILED') p.failed = true;
    }
    return out;
  }, [steps]);
  if (phases.length < 2) return null;
  const hasRun = steps.some((s) => s.status);
  return (
    <Box sx={{ display: 'flex', mb: 2.5, filter: 'drop-shadow(0 3px 6px rgba(65,20,130,.18))' }}>
      {phases.map((p, i) => {
        const c = PHASE_COLORS[i % PHASE_COLORS.length];
        const pct = hasRun ? Math.round((p.done / p.count) * 100) : 0;
        return (
          <Box key={p.name} sx={{ flex: 1, minWidth: 0, ml: i ? '-14px' : 0, clipPath: i === 0 ? 'polygon(0 0, calc(100% - 22px) 0, 100% 50%, calc(100% - 22px) 100%, 0 100%)' : i === phases.length - 1 ? 'polygon(0 0, calc(100% - 0px) 0, 100% 100%, 0 100%, 22px 50%)' : 'polygon(0 0, calc(100% - 22px) 0, 100% 50%, calc(100% - 22px) 100%, 0 100%, 22px 50%)', background: `linear-gradient(90deg, ${c} ${pct}%, ${alpha(c, 0.55)} ${pct}%)`, color: '#fff', py: 1.1, pl: i ? 4 : 2.5, pr: 4, outline: p.running ? '2px solid #fff' : 'none', outlineOffset: -4 }}>
            <Typography sx={{ fontWeight: 800, fontSize: 13.5 }} noWrap>{p.name}</Typography>
            <Typography sx={{ fontSize: 11.5, opacity: 0.9 }} noWrap>{p.count} steps{p.total ? ` · about ${fmtSec(p.total)}` : ''}{hasRun ? ` · ${p.failed ? 'failed' : p.running ? 'running' : `${p.done}/${p.count} done`}` : ''}</Typography>
          </Box>
        );
      })}
    </Box>
  );
}

/** The microservices that take part, in order of first appearance; the active one is lit. */
export function ParticipantBar({ steps, catalogue, activeKey }: { steps: RunStep[]; catalogue: Map<string, Microservice>; activeKey?: string | null }) {
  const keys = useMemo(() => {
    const seen: string[] = [];
    for (const s of steps) for (const k of [s.microservice, s.to]) if (k && !seen.includes(k)) seen.push(k);
    return seen;
  }, [steps]);
  return (
    <Stack direction="row" flexWrap="wrap" useFlexGap sx={{ gap: 0.75 }} alignItems="center">
      {keys.map((k) => <MsChip key={k} name={catalogue.get(k)?.name ?? k} ms={catalogue.get(k)} active={activeKey === k} />)}
    </Stack>
  );
}

function StatusIcon({ status }: { status?: string }) {
  if (status === 'DONE') return <CheckCircle sx={{ color: brand.green }} />;
  if (status === 'FAILED') return <ErrorIcon sx={{ color: brand.red }} />;
  if (status === 'RUNNING') return <Box sx={{ width: 22, height: 22, borderRadius: '50%', border: `3px solid ${brand.blue}`, borderTopColor: 'transparent', animation: 'auraSpin 0.8s linear infinite', '@keyframes auraSpin': { to: { transform: 'rotate(360deg)' } } }} />;
  if (status === 'SKIPPED') return <RemoveCircleOutline sx={{ color: 'text.disabled' }} />;
  return <HourglassEmpty sx={{ color: 'text.disabled' }} />;
}

/** The step list: number, who acts on whom, over which interface, whether it is manual / event driven, and the run result. */
export function FlowSteps({ steps, catalogue, runMode }: { steps: RunStep[]; catalogue: Map<string, Microservice>; runMode?: boolean }) {
  const theme = useTheme();
  let lastPhase: string | undefined;
  return (
    <Stack spacing={1.25}>
      {steps.map((s) => {
        const showPhase = s.phase && s.phase !== lastPhase;
        lastPhase = s.phase ?? lastPhase;
        const kc = KIND_COLOR[s.kind] ?? brand.blue;
        const running = s.status === 'RUNNING';
        const sub = s.n.includes('.');
        return (
          <Fragment key={s.n}>
            {showPhase && <Typography variant="overline" sx={{ color: 'text.secondary', fontWeight: 800, mt: 1 }}>{s.phase}</Typography>}
            <Box sx={{ ml: sub ? 3 : 0, display: 'grid', gridTemplateColumns: '44px 1fr', gap: 1.5, p: 1.5, borderRadius: 2.5, border: `1px solid ${running ? brand.blue : s.status === 'FAILED' ? brand.red : theme.palette.divider}`, bgcolor: running ? alpha(brand.blue, 0.06) : s.status === 'FAILED' ? alpha(brand.red, 0.05) : 'background.paper', borderLeft: `5px solid ${kc}`, boxShadow: running ? `0 0 0 3px ${alpha(brand.blue, 0.18)}` : 'none', opacity: s.status === 'SKIPPED' ? 0.55 : 1, transition: 'all .25s' }}>
              <Stack alignItems="center" spacing={0.5}>
                <Box sx={{ width: 34, height: 34, borderRadius: '50%', display: 'grid', placeItems: 'center', bgcolor: alpha(kc, 0.14), color: kc, fontWeight: 800, fontSize: s.n.length > 3 ? 11 : 13, border: `1.5px solid ${alpha(kc, 0.5)}` }}>{s.n}</Box>
                {runMode && <StatusIcon status={s.status} />}
              </Stack>
              <Box sx={{ minWidth: 0 }}>
                <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap sx={{ mb: 0.5 }}>
                  <Typography variant="subtitle2" sx={{ fontSize: 14.5 }}>{s.title}</Typography>
                  <Chip size="small" label={KIND_LABEL[s.kind] ?? s.kind} sx={{ height: 20, fontSize: 10.5, fontWeight: 800, color: kc, bgcolor: alpha(kc, 0.12), border: `1px solid ${alpha(kc, 0.4)}` }} />
                  <IfaceChip name={s.interface} />
                  {s.nominalSec ? <Typography variant="caption" color="text.secondary">about {fmtSec(s.nominalSec)}</Typography> : null}
                  {runMode && s.measuredMs !== undefined && <Typography variant="caption" color="text.secondary">took {s.measuredMs} ms</Typography>}
                </Stack>
                <Stack direction="row" alignItems="center" flexWrap="wrap" useFlexGap sx={{ gap: 0.6, mb: 0.75 }}>
                  <MsChip name={catalogue.get(s.microservice)?.name ?? s.microservice} ms={catalogue.get(s.microservice)} active={running} />
                  {s.to && (<><ArrowForward sx={{ fontSize: 16, color: 'text.disabled' }} /><MsChip name={catalogue.get(s.to)?.name ?? s.to} ms={catalogue.get(s.to)} /></>)}
                </Stack>
                <Typography variant="body2" color="text.secondary">{s.detail}</Typography>
                {s.api && <Typography variant="caption" sx={{ display: 'block', mt: 0.5, fontFamily: 'ui-monospace, Menlo, monospace', color: 'text.secondary' }}>{s.api}</Typography>}
                {s.substeps && s.substeps.length > 0 && (
                  <Box component="ul" sx={{ m: 0, mt: 0.75, pl: 2.25, color: 'text.secondary', fontSize: 12.5 }}>
                    {s.substeps.map((x) => <li key={x.n}><b>{x.n}</b> {x.title}{x.nominalSec ? ` (${fmtSec(x.nominalSec)})` : ''}</li>)}
                  </Box>
                )}
                {runMode && s.output && (
                  <Box sx={{ mt: 1, p: 1, borderRadius: 1.5, fontSize: 12, fontFamily: 'ui-monospace, Menlo, monospace', bgcolor: s.status === 'FAILED' ? alpha(brand.red, 0.08) : alpha(theme.palette.text.primary, 0.04), color: s.status === 'FAILED' ? brand.red : 'text.primary', wordBreak: 'break-word' }}>
                    {s.simulated ? <b>[simulated] </b> : <b>[executed] </b>}{s.output}
                  </Box>
                )}
              </Box>
            </Box>
          </Fragment>
        );
      })}
    </Stack>
  );
}
