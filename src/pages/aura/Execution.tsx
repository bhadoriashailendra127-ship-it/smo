import Add from '@mui/icons-material/Add';
import CheckCircle from '@mui/icons-material/CheckCircle';
import Block from '@mui/icons-material/Block';
import HourglassTop from '@mui/icons-material/HourglassTop';
import Pending from '@mui/icons-material/RadioButtonUnchecked';
import PlayArrow from '@mui/icons-material/PlayArrow';
import Undo from '@mui/icons-material/Undo';
import WarningAmber from '@mui/icons-material/WarningAmber';
import Bolt from '@mui/icons-material/BoltOutlined';
import { Alert, Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, FormControl, Grid, InputLabel, MenuItem, Radio, RadioGroup, FormControlLabel, Select, Stack, TextField, Tooltip, Typography } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { useEffect, useMemo, useState } from 'react';
import { api } from '../../api/client';
import { useAction, useApi } from '../../api/hooks';
import { SeverityChip, StepTag, useQs } from '../../components/AuraBits';
import { DataTable, type Column } from '../../components/DataTable';
import { GateCard, PrePostPanel, decisionColor } from '../../components/PrePost';
import { StatusChip } from '../../components/StatusChip';
import { EmptyState, ErrorBox, Hint, Loading, PageHeader, Section, Stat, SyntheticBadge, ago, fmtShort } from '../../components/ui';
import { type SiteRow } from '../../lib/aura';
import { brand } from '../../theme';

const TYPE_LABEL: Record<string, string> = { GOLDEN_ENFORCEMENT: 'Golden enforcement', FEATURE_ACTIVATION: 'Feature activation', NEW_SITE: 'New site', DAY2_RAPP: 'Day-2 rApp' };
const DEFAULTS = { plan: '', new: '', site: '', feature: '', tab: 'overview' };

function StageIcon({ s }: { s: string }) {
  if (s === 'DONE') return <CheckCircle sx={{ color: brand.green }} />;
  if (s === 'WARN') return <WarningAmber sx={{ color: brand.amber }} />;
  if (s === 'BLOCKED') return <Block sx={{ color: brand.red }} />;
  if (s === 'RUNNING') return <HourglassTop sx={{ color: brand.blue }} />;
  return <Pending sx={{ color: 'text.disabled' }} />;
}

/** One bar split into applied, held, deferred, failed and rolled back: the picture of "98 of 100 applied, 2 held for conflict management". */
function SplitBar({ s }: { s: any }) {
  const parts = [['Applied', s.applied, brand.green], ['Held (conflict)', s.held, brand.amber], ['Deferred', s.deferred, brand.orange], ['Failed', s.failed, brand.red], ['Rolled back', s.rolledBack, brand.slate]].filter((p) => (p[1] as number) > 0) as Array<[string, number, string]>;
  const total = Math.max(1, s.total);
  const planned = total - parts.reduce((a, p) => a + p[1], 0);
  return (
    <Box>
      <Box sx={{ display: 'flex', height: 18, borderRadius: 99, overflow: 'hidden', bgcolor: 'action.hover' }}>
        {parts.map(([l, n, c]) => <Tooltip key={l} title={`${l}: ${n}`}><Box sx={{ width: `${(n / total) * 100}%`, bgcolor: c, minWidth: n ? 6 : 0 }} /></Tooltip>)}
        {planned > 0 && <Box sx={{ width: `${(planned / total) * 100}%`, bgcolor: alpha(brand.blue, 0.25) }} />}
      </Box>
      <Stack direction="row" spacing={2} flexWrap="wrap" useFlexGap sx={{ mt: 0.75 }}>
        {parts.map(([l, n, c]) => <Stack key={l} direction="row" spacing={0.6} alignItems="center"><Box sx={{ width: 10, height: 10, borderRadius: 99, bgcolor: c }} /><Typography variant="caption"><b>{n}</b> {l.toLowerCase()}</Typography></Stack>)}
        {planned > 0 && <Stack direction="row" spacing={0.6} alignItems="center"><Box sx={{ width: 10, height: 10, borderRadius: 99, bgcolor: alpha(brand.blue, 0.4) }} /><Typography variant="caption"><b>{planned}</b> planned</Typography></Stack>}
      </Stack>
    </Box>
  );
}

function ConflictCard({ c, plan, onResolved }: { c: any; plan: any; onResolved: (p: any) => void }) {
  const theme = useTheme();
  const { run, busy } = useAction();
  const [opt, setOpt] = useState<string>(c.recommended);
  const [why, setWhy] = useState('');
  const open = c.status === 'OPEN';
  const col = c.status === 'RESOLVED' ? brand.green : c.automatable ? brand.blueLight : brand.amber;
  const resolve = (mode: 'AUTOMATIC' | 'HUMAN') => run(c.id, () => api.post<any>(`/smo/aura/plans/${plan.id}/conflicts/${c.id}/resolve`, { mode, option: mode === 'HUMAN' ? opt : undefined, rationale: mode === 'HUMAN' ? why || 'Decided by the change authority' : undefined }), { success: 'Conflict resolved', then: onResolved });
  return (
    <Box sx={{ p: 2, borderRadius: 3, border: `1px solid ${alpha(col, 0.55)}`, bgcolor: alpha(col, theme.palette.mode === 'dark' ? 0.08 : 0.035) }}>
      <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap sx={{ mb: 1 }}>
        <Chip size="small" label={c.id} sx={{ fontWeight: 800 }} />
        <Typography variant="subtitle2">{c.parameter} on {c.cell}</Typography>
        <Chip size="small" label={c.automatable ? 'Can be resolved by automation' : 'Needs a human decision'} sx={{ bgcolor: alpha(col, 0.15), color: col, fontWeight: 800 }} />
        <StatusChip status={c.status} tone={c.status === 'RESOLVED' ? 'good' : 'warn'} />
      </Stack>
      <Grid container spacing={1.5}>
        {c.parties.map((p: any, i: number) => (
          <Grid item xs={12} md={6} key={i}>
            <Box sx={{ p: 1.25, borderRadius: 2, bgcolor: 'action.hover', height: '100%' }}>
              <Typography variant="caption" sx={{ fontWeight: 800, letterSpacing: '0.05em', textTransform: 'uppercase', color: 'text.secondary' }}>{p.kind === 'RAPP' ? 'rApp holds the parameter' : p.kind === 'FEATURE' ? 'Feature activation wants' : 'Golden baseline wants'} · priority {p.priority}</Typography>
              <Typography variant="body2" sx={{ fontWeight: 700 }}>{p.name}</Typography>
              <Typography variant="body2" color="text.secondary">{p.wants}</Typography>
              <Typography variant="caption" color="text.secondary">{p.kpiImpact}</Typography>
            </Box>
          </Grid>
        ))}
      </Grid>
      <Typography variant="body2" sx={{ mt: 1.25 }}><b>Why:</b> {c.reason}</Typography>
      <Typography variant="body2" color="text.secondary"><b>Digital twin:</b> {c.twin.predicted} (confidence {Math.round(c.twin.confidence * 100)}%)</Typography>
      {open ? (
        <Box sx={{ mt: 1.5 }}>
          {c.automatable ? (
            <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap" useFlexGap>
              <Button variant="contained" startIcon={<Bolt />} disabled={busy === c.id} onClick={() => resolve('AUTOMATIC')}>Resolve automatically ({c.options.find((o: any) => o.key === c.recommended)?.label.split(' (')[0]})</Button>
              <Typography variant="caption" color="text.secondary">Policy precedence applies; the decision is audited as automatic.</Typography>
            </Stack>
          ) : (
            <Stack spacing={1}>
              <RadioGroup value={opt} onChange={(e) => setOpt(e.target.value)}>
                {c.options.map((o: any) => (
                  <FormControlLabel key={o.key} value={o.key} control={<Radio size="small" />} label={<Box><Typography variant="body2" sx={{ fontWeight: 700 }}>{o.label}{o.key === c.recommended ? '  (recommended)' : ''}</Typography><Typography variant="caption" color="text.secondary">{o.effect}</Typography></Box>} sx={{ alignItems: 'flex-start', mb: 0.5 }} />
                ))}
              </RadioGroup>
              <Stack direction="row" spacing={1.5}>
                <TextField size="small" fullWidth label="Rationale for the audit ledger" value={why} onChange={(e) => setWhy(e.target.value)} />
                <Button variant="contained" color="warning" disabled={busy === c.id} onClick={() => resolve('HUMAN')} sx={{ whiteSpace: 'nowrap' }}>Decide</Button>
              </Stack>
            </Stack>
          )}
        </Box>
      ) : c.resolution && (
        <Alert severity="success" variant="outlined" sx={{ mt: 1.25 }}>
          Resolved {c.resolution.mode === 'AUTOMATIC' ? 'automatically' : 'by a human'}: <b>{c.options.find((o: any) => o.key === c.resolution.option)?.label ?? c.resolution.option}</b> · {c.resolution.policy} · {c.resolution.by} · {c.resolution.rationale}
        </Alert>
      )}
    </Box>
  );
}

function NewPlanDialog({ open, onClose, initial, onCreated }: { open: boolean; onClose: () => void; initial: { type: string; site: string; feature: string }; onCreated: (p: any) => void }) {
  const { run, busy } = useAction();
  const sites = useApi<{ sites: SiteRow[] }>(open ? '/smo/aura/network/sites' : null);
  const feats = useApi<any[]>(open ? '/smo/aura/features' : null);
  const pols = useApi<any>(open ? '/smo/aura/policies' : null);
  const [type, setType] = useState(initial.type || 'GOLDEN_ENFORCEMENT');
  const [site, setSite] = useState(initial.site || 'HAN07');
  const [feature, setFeature] = useState(initial.feature || 'ENERGY_SAVING');
  const [rapp, setRapp] = useState('mro-5');
  const [limit, setLimit] = useState(100);
  const [outcome, setOutcome] = useState('IMPROVES');
  useEffect(() => { if (open) { setType(initial.type || 'GOLDEN_ENFORCEMENT'); setSite(initial.site || (initial.type === 'NEW_SITE' ? 'HAN12' : 'HAN07')); setFeature(initial.feature || 'ENERGY_SAVING'); } }, [open, initial.type, initial.site, initial.feature]);
  const create = () => run('create', () => api.post<any>('/smo/aura/plans', { type, site: site.trim().toUpperCase(), feature: type === 'FEATURE_ACTIVATION' ? feature : undefined, rappId: type === 'DAY2_RAPP' ? rapp : undefined, limit: type === 'GOLDEN_ENFORCEMENT' ? limit : undefined, outcome }), { success: (p) => `Change plan ${p.id} created`, then: onCreated });
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>New change plan</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <FormControl size="small" fullWidth><InputLabel>Activity</InputLabel>
            <Select label="Activity" value={type} onChange={(e) => { setType(e.target.value); if (e.target.value === 'NEW_SITE' && !/^[A-Z]{3}1\d$/.test(site)) setSite('HAN12'); }}>
              <MenuItem value="GOLDEN_ENFORCEMENT">Golden enforcement (bring a site back to the baseline)</MenuItem>
              <MenuItem value="FEATURE_ACTIVATION">Feature activation</MenuItem>
              <MenuItem value="NEW_SITE">New site provisioning</MenuItem>
              <MenuItem value="DAY2_RAPP">Day-2 rApp tuning</MenuItem>
            </Select>
          </FormControl>
          {type === 'NEW_SITE'
            ? <TextField size="small" label="Planned site code (3-letter city + 2 digits)" value={site} onChange={(e) => setSite(e.target.value)} helperText="Example: HAN12 for the next Hanoi site. The site is not in the inventory yet; the plan provisions it with the golden baseline." />
            : <FormControl size="small" fullWidth><InputLabel>Site</InputLabel><Select label="Site" value={site} onChange={(e) => setSite(String(e.target.value))}>{(sites.data?.sites ?? []).map((s) => <MenuItem key={s.code} value={s.code}>{s.name} · {s.town}{s.health !== 'HEALTHY' ? ` · ${s.health.toLowerCase()}` : ''}</MenuItem>)}</Select></FormControl>}
          {type === 'FEATURE_ACTIVATION' && <FormControl size="small" fullWidth><InputLabel>Feature</InputLabel><Select label="Feature" value={feature} onChange={(e) => setFeature(String(e.target.value))}>{(feats.data ?? []).map((f: any) => <MenuItem key={f.key} value={f.key}>{f.name}</MenuItem>)}</Select></FormControl>}
          {type === 'DAY2_RAPP' && <FormControl size="small" fullWidth><InputLabel>rApp</InputLabel><Select label="rApp" value={rapp} onChange={(e) => setRapp(String(e.target.value))}>{(pols.data?.rapps ?? []).map((r: any) => <MenuItem key={r.rappId} value={r.rappId}>{r.name}</MenuItem>)}</Select></FormControl>}
          {type === 'GOLDEN_ENFORCEMENT' && <TextField size="small" type="number" label="Maximum parameter changes in this plan" value={limit} onChange={(e) => setLimit(Number(e.target.value))} inputProps={{ min: 1, max: 2000 }} helperText="The 100 highest-severity changes go first; the rest follow in a second plan." />}
          <FormControl size="small" fullWidth><InputLabel>KPI outcome to simulate</InputLabel>
            <Select label="KPI outcome to simulate" value={outcome} onChange={(e) => setOutcome(String(e.target.value))}>
              <MenuItem value="IMPROVES">Improves (design gate should keep)</MenuItem>
              <MenuItem value="NEUTRAL">Neutral (design gate should hold)</MenuItem>
              <MenuItem value="DEGRADES">Degrades (design gate should roll back)</MenuItem>
            </Select>
          </FormControl>
          <Hint>The KPI outcome is a simulation control for the demo: in a live network the post-change KPIs come from PM over O1 and the design gate decides on the real values.</Hint>
        </Stack>
      </DialogContent>
      <DialogActions><Button onClick={onClose}>Cancel</Button><Button variant="contained" disabled={busy === 'create' || !site} onClick={create}>Create plan</Button></DialogActions>
    </Dialog>
  );
}

export default function Execution() {
  const theme = useTheme();
  const { run, busy } = useAction();
  const [qs, setQs] = useQs(DEFAULTS);
  const plans = useApi<any[]>('/smo/aura/plans', { poll: 15_000 });
  const pols = useApi<any>('/smo/aura/policies');
  const plan = useApi<any>(qs.plan ? `/smo/aura/plans/${qs.plan}` : null);
  const [dlg, setDlg] = useState(false);
  const [itemFilter, setItemFilter] = useState<string>('');
  const [note, setNote] = useState('');

  useEffect(() => { if (qs.new) setDlg(true); }, [qs.new]);
  useEffect(() => { if (!qs.plan && plans.data?.length) setQs({ plan: plans.data[0].id }); }, [plans.data]); // eslint-disable-line react-hooks/exhaustive-deps

  const p = plan.data;
  const act = (key: string, path: string, body?: unknown, success?: string) => run(key, () => api.post<any>(`/smo/aura/plans/${qs.plan}/${path}`, body ?? {}), { success, then: (r) => { plan.setData(r); plans.reload(); } });
  const items = useMemo(() => (p?.items ?? []).filter((i: any) => !itemFilter || i.status === itemFilter), [p, itemFilter]);
  const itemCols: Array<Column<any>> = [
    { key: 'n', header: '#', sortable: true, width: 56 },
    { key: 'cell', header: 'Cell', sortable: true, render: (i) => <Typography variant="body2" sx={{ fontWeight: 700 }} noWrap>{i.cell}</Typography> },
    { key: 'parameter', header: 'Parameter', sortable: true, render: (i) => <Box><Typography variant="body2" sx={{ fontWeight: 700 }} noWrap>{i.parameter}</Typography><Typography variant="caption" color="text.secondary">{i.category}</Typography></Box> },
    { key: 'mo', header: 'MO path', mono: true, render: (i) => <Typography variant="caption" sx={{ fontFamily: 'ui-monospace, Menlo, monospace' }} noWrap>{i.mo}</Typography> },
    { key: 'from', header: 'Current', render: (i) => `${i.from} ${i.unit}` },
    { key: 'to', header: 'New', render: (i) => <Typography variant="body2" sx={{ fontWeight: 800 }}>{i.to} {i.unit}</Typography> },
    { key: 'severity', header: 'Severity', sortable: true, render: (i) => <SeverityChip severity={i.severity} /> },
    { key: 'status', header: 'Status', sortable: true, render: (i) => <StatusChip status={i.status} /> },
    { key: 'conflictId', header: 'Conflict', render: (i) => i.conflictId ?? '-' },
  ];

  const next = p ? p.stages.find((s: any) => s.status === 'PENDING' || s.status === 'WARN' || s.status === 'BLOCKED') : null;
  const openConf = p?.summary.openConflicts ?? 0;
  const canApprove = p && (p.status === 'AWAITING_APPROVAL' || (!p.approved && p.stages.find((s: any) => s.key === 'APPROVAL')?.status !== 'DONE' && p.status !== 'DRAFT' && p.status !== 'CONFLICTS_OPEN'));
  const gatePending = p && p.gate && !p.decision;

  return (
    <>
      <PageHeader
        icon={<Bolt />}
        title="Analytics and execution"
        subtitle="Run any day-2 activity as a change plan: collect, analyse, conflict check, digital-twin gate, approval, execute over O1, verify KPIs and let the design gate keep or roll back. Conflicts are resolved by automation where policy allows and by a human where it does not."
        badge={<SyntheticBadge />}
        actions={<Button variant="contained" startIcon={<Add />} onClick={() => setDlg(true)}>New change plan</Button>}
      />
      <ErrorBox error={plans.error} onRetry={plans.reload} />
      <Grid container spacing={2.5}>
        <Grid item xs={12} lg={3}>
          <Section title="Change plans" subtitle={`${plans.data?.length ?? 0} plans`} noPad>
            {!plans.data ? <Loading rows={5} /> : plans.data.length === 0 ? <EmptyState title="No change plans yet" hint="Create one to start." /> : (
              <Stack>
                {plans.data.map((r) => (
                  <Box key={r.id} onClick={() => setQs({ plan: r.id })} sx={{ px: 2, py: 1.5, cursor: 'pointer', borderTop: `1px solid ${theme.palette.divider}`, bgcolor: qs.plan === r.id ? alpha(brand.blue, 0.09) : undefined, borderLeft: `4px solid ${qs.plan === r.id ? brand.blue : 'transparent'}`, '&:hover': { bgcolor: alpha(brand.blue, 0.05) } }}>
                    <Stack direction="row" justifyContent="space-between" alignItems="center"><Typography variant="subtitle2">{r.id}</Typography><StatusChip status={r.status} /></Stack>
                    <Typography variant="body2" sx={{ fontWeight: 600, lineHeight: 1.3 }}>{r.title}</Typography>
                    <Typography variant="caption" color="text.secondary" component="div">{TYPE_LABEL[r.type]} · {r.sites.join(', ')} · {r.parameters} parameters · {ago(r.updatedAt)}</Typography>
                    {r.summary.total > 0 && <Typography variant="caption" sx={{ color: brand.green }}>{r.summary.applied} applied</Typography>}
                    {r.summary.held > 0 && <Typography variant="caption" sx={{ color: brand.amber }}> · {r.summary.held} held</Typography>}
                    {r.gate && <Typography variant="caption" sx={{ color: decisionColor(r.gate), fontWeight: 700 }}> · gate {r.gate}</Typography>}
                  </Box>
                ))}
              </Stack>
            )}
          </Section>
          <Box sx={{ mt: 2 }}>
            <Section title="Active rApp policies" subtitle={`Golden priority ${pols.data?.goldenPriority ?? 80}; these are the owners the conflict engine protects`} dense>
              <Stack spacing={1}>
                {(pols.data?.rapps ?? []).map((r: any) => (
                  <Box key={r.rappId}><Typography variant="body2" sx={{ fontWeight: 700 }}>{r.name}</Typography><Typography variant="caption" color="text.secondary">priority {r.priority} · {r.mode.replace('_', ' ').toLowerCase()} · owns {r.owns.length} parameters · last change {r.lastChange}</Typography></Box>
                ))}
              </Stack>
            </Section>
          </Box>
        </Grid>

        <Grid item xs={12} lg={9}>
          {!qs.plan ? <EmptyState title="Select a change plan" hint="Pick a plan on the left or create a new one." /> : !p ? <Loading rows={8} /> : (
            <Stack spacing={2.5}>
              <Section>
                <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} justifyContent="space-between">
                  <Box sx={{ minWidth: 0 }}>
                    <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap><Typography variant="h6">{p.id}</Typography><StatusChip status={p.status} /><Chip size="small" label={TYPE_LABEL[p.type]} /><Typography variant="caption" color="text.secondary">created {fmtShort(p.createdAt)} by {p.createdBy}</Typography></Stack>
                    <Typography variant="subtitle1" sx={{ mt: 0.25 }}>{p.title}</Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 760 }}>{p.objective}</Typography>
                    {p.scope.note && <Typography variant="caption" color="text.secondary">{p.scope.note}</Typography>}
                  </Box>
                  <Stack direction="row" spacing={3} sx={{ flexShrink: 0 }}>
                    <Stat label="Sites" value={p.scope.sites.join(', ')} /><Stat label="Cells" value={p.scope.cells} /><Stat label="Parameters" value={p.scope.parameters} />
                  </Stack>
                </Stack>
                <Box sx={{ mt: 2 }}><SplitBar s={p.summary} /></Box>
                {p.summary.total > 0 && p.summary.applied > 0 && p.summary.held > 0 && <Typography variant="body2" sx={{ mt: 1, fontWeight: 700 }}>{p.summary.applied} of {p.summary.total} parameters applied; {p.summary.held} held for conflict management ({p.summary.autoResolved} resolved automatically, {p.summary.humanResolved} by a human, {p.summary.openConflicts} open).</Typography>}
              </Section>

              <Section title="Execution pipeline" subtitle="Each stage runs in a platform microservice over a standard interface" actions={
                <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                  {canApprove && <Button size="small" variant="contained" color="success" disabled={!!busy} onClick={() => act('approve', 'approve', { note: note || 'Approved' }, 'Plan approved')}>Approve</Button>}
                  {next && p.status !== 'COMPLETED' && p.status !== 'ROLLED_BACK' && <Button size="small" variant="outlined" startIcon={<PlayArrow />} disabled={!!busy} onClick={() => act('advance', 'advance', {}, 'Stage executed')}>Run next stage</Button>}
                  {next && p.status !== 'COMPLETED' && p.status !== 'ROLLED_BACK' && <Button size="small" variant="contained" startIcon={<PlayArrow />} disabled={!!busy} onClick={() => act('run', 'run', {}, 'Plan advanced')}>Run until a gate</Button>}
                  {['EXECUTING', 'VERIFYING', 'GATE_PENDING', 'COMPLETED'].includes(p.status) && <Button size="small" color="error" variant="outlined" startIcon={<Undo />} disabled={!!busy} onClick={() => act('rollback', 'rollback', { reason: 'Operator rollback from the console' }, 'Rolled back to the stored pre-change values')}>Roll back</Button>}
                </Stack>}>
                <Grid container spacing={1.25}>
                  {p.stages.map((s: any, i: number) => (
                    <Grid item xs={12} md={6} xl={3} key={s.key}>
                      <Box sx={{ p: 1.5, borderRadius: 3, height: '100%', border: `1px solid ${s.status === 'DONE' ? alpha(brand.green, 0.4) : s.status === 'WARN' ? alpha(brand.amber, 0.6) : s.status === 'BLOCKED' ? alpha(brand.red, 0.6) : theme.palette.divider}`, bgcolor: s.status === 'PENDING' ? 'transparent' : alpha(s.status === 'DONE' ? brand.green : s.status === 'WARN' ? brand.amber : brand.red, 0.05) }}>
                        <Stack direction="row" spacing={1} alignItems="center"><StageIcon s={s.status} /><Typography variant="subtitle2">{i + 1}. {s.label}</Typography></Stack>
                        <Typography variant="caption" sx={{ display: 'block', mt: 0.5, fontWeight: 700, color: brand.blue }}>{s.service}</Typography>
                        <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>{s.interface}</Typography>
                        <Typography variant="caption" sx={{ display: 'block', mt: 0.5 }}>{s.detail}</Typography>
                        {s.metrics && <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap sx={{ mt: 0.75 }}>{Object.entries<any>(s.metrics).map(([k, v]) => <Chip key={k} size="small" variant="outlined" label={`${k}: ${v}`} sx={{ height: 20, fontSize: 10.5 }} />)}</Stack>}
                      </Box>
                    </Grid>
                  ))}
                </Grid>
                {canApprove && <TextField size="small" fullWidth sx={{ mt: 1.5 }} label="Approval note (recorded in the audit ledger)" value={note} onChange={(e) => setNote(e.target.value)} />}
              </Section>

              {p.conflicts.length > 0 && (
                <Section title={`Conflict management (${p.conflicts.length})`} subtitle="Parameters that another owner (an active rApp policy) also controls. They are held out of the run until resolved.">
                  <Stack spacing={1.5}>
                    {p.conflicts.map((c: any) => <ConflictCard key={c.id} c={c} plan={p} onResolved={(r) => { plan.setData(r); plans.reload(); }} />)}
                  </Stack>
                  {openConf > 0 && <Hint severity="warning" sx={{ mt: 1.5 }}>{openConf} conflict{openConf > 1 ? 's' : ''} open: the plan cannot finish until each is resolved. Resolve automatically where the policy allows; the rest need a human decision.</Hint>}
                </Section>
              )}

              {p.kpi && (
                <Section title="Pre and post statistics" subtitle={`KPIs tied to this change, ${p.kpi.windowHours} h before against ${p.kpi.windowHours} h after`}>
                  <PrePostPanel rows={p.kpi.rows} series={p.kpi.series} windowHours={p.kpi.windowHours} />
                </Section>
              )}

              {p.gate && (
                <Section title="Design gate: keep or roll back" subtitle="Decision on the evidence of the KPIs above">
                  <GateCard gate={p.gate} decided={p.decision} />
                  {gatePending && (
                    <Stack direction="row" spacing={1} sx={{ mt: 1.5 }} flexWrap="wrap" useFlexGap>
                      <Button variant="contained" color="success" disabled={!!busy} onClick={() => act('keep', 'decision', { action: 'KEEP', note: 'Operator confirmed' }, 'Change kept')}>Keep the change</Button>
                      <Button variant="contained" color="error" disabled={!!busy} onClick={() => act('rb', 'decision', { action: 'ROLLBACK', note: 'Operator confirmed' }, 'Change rolled back')}>Roll back</Button>
                      <Button variant="outlined" disabled={!!busy} onClick={() => act('ext', 'decision', { action: 'EXTEND', note: 'Observe 24 h more' }, 'Observation extended')}>Extend observation</Button>
                    </Stack>
                  )}
                </Section>
              )}

              <Section title={`Parameter changes (${p.items.length})`} subtitle="Every change with its managed object, current value, new value and state" noPad
                actions={<Stack direction="row" spacing={0.5}>{['', 'APPLIED', 'HELD', 'PLANNED', 'DEFERRED'].map((s) => <Chip key={s || 'all'} size="small" label={s ? s.toLowerCase() : 'all'} clickable color={itemFilter === s ? 'primary' : 'default'} onClick={() => setItemFilter(s)} />)}</Stack>}>
                <DataTable rows={items} columns={itemCols} rowKey={(i: any) => String(i.n)} pageSize={10} searchPlaceholder="Search cell, parameter, MO path..." />
              </Section>

              <Section title="Activity log" dense>
                <Stack spacing={0.5}>{[...p.log].reverse().slice(0, 14).map((l: any, i: number) => <Typography key={i} variant="body2"><Box component="span" sx={{ color: 'text.secondary', fontFamily: 'ui-monospace, Menlo, monospace', fontSize: 12 }}>{fmtShort(l.at)}</Box> · <b>{l.actor}</b> · {l.message}</Typography>)}</Stack>
              </Section>
              <StepTag n="i">Every action above is written to the hash-chained audit ledger and traced through the microservices it used.</StepTag>
            </Stack>
          )}
        </Grid>
      </Grid>
      <NewPlanDialog open={dlg} onClose={() => { setDlg(false); setQs({ new: '', site: '', feature: '' }); }} initial={{ type: qs.new, site: qs.site, feature: qs.feature }} onCreated={(r) => { setDlg(false); plans.reload(); setQs({ plan: r.id, new: '', site: '', feature: '' }); }} />
    </>
  );
}
