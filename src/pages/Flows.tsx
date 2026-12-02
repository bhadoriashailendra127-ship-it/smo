import ArrowBack from '@mui/icons-material/ArrowBack';
import PlayArrow from '@mui/icons-material/PlayArrow';
import Timeline from '@mui/icons-material/Timeline';
import { Alert, Box, Button, Card, CardActionArea, Chip, Dialog, DialogActions, DialogContent, DialogTitle, FormControlLabel, Grid, LinearProgress, MenuItem, Stack, Switch, Tab, Tabs, TextField, Typography } from '@mui/material';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../api/client';
import { RADIO_LAYERS, SITE_TYPES, cellIds, siteCodeOf } from '../lib/nomenclature';
import { useAction, useApi } from '../api/hooks';
import { useMicroservices } from '../api/trace';
import { useAuth } from '../auth/AuthContext';
import { useConfirm } from '../components/ConfirmDialog';
import { DataTable } from '../components/DataTable';
import { FlowSteps, ParticipantBar, PhaseBar, fmtSec, type RunStep } from '../components/FlowView';
import { JsonEditorDialog, JsonView } from '../components/JsonViewer';
import { IfaceChip, OwnerLegend } from '../components/Microservice';
import { StatusChip } from '../components/StatusChip';
import { ErrorBox, Hint, KV, Loading, PageHeader, Section, ago, fmtTime } from '../components/ui';
import { brand } from '../theme';

const CATEGORY: Record<string, string> = { ZERO_TOUCH: 'Zero-touch automation', R1: 'R1 interface', A1: 'A1 interface', O1: 'O1 interface (multivendor)', O2: 'O2 interface', E2: 'E2 interface', M_PLANE: 'Open fronthaul M-plane', USE_CASE: 'Use cases and SON', INFRA: 'Infrastructure operations', CUSTOM: 'Custom flows' };
const ORDER = ['ZERO_TOUCH', 'R1', 'O1', 'A1', 'O2', 'E2', 'M_PLANE', 'USE_CASE', 'INFRA', 'CUSTOM'];
const REGIONS = ['Hanoi', 'Da Nang', 'Ho Chi Minh City', 'Hue', 'Can Tho', 'Hai Phong'];
const stepSec = (steps: Array<{ nominalSec?: number }>) => steps.reduce((a, s) => a + (s.nominalSec ?? 0), 0);

export default function Flows() {
  const { '*': rest = '' } = useParams();
  const parts = rest.split('/').filter(Boolean);
  if (parts[0] === 'def' && parts[1]) return <FlowDetail flowKey={parts[1]} />;
  if (parts[0] === 'run' && parts[1]) return <RunView id={parts[1]} />;
  return <Catalogue tab={parts[0] === 'runs' ? 'runs' : 'catalogue'} />;
}

function Catalogue({ tab }: { tab: 'catalogue' | 'runs' }) {
  const nav = useNavigate();
  const flows = useApi<any[]>('/smo/flows');
  const runs = useApi<any[]>('/smo/flows/runs', { poll: tab === 'runs' ? 4000 : undefined });
  const groups = ORDER.map((k) => ({ key: k, items: (flows.data ?? []).filter((f) => f.category === k) })).filter((g) => g.items.length);
  const ztp = (flows.data ?? []).find((f) => f.key === 'ztp-e2e-site-deployment');
  return (
    <>
      <PageHeader title="Orchestration flows" subtitle="Every end-to-end flow of the SMO (zero-touch deployment, R1, O1, A1, O2, E2, M-plane, SON) shown step by step: which microservice acts, towards which system, over which interface, and whether the step is manual, event triggered or an event report." icon={<Timeline />} />
      <Tabs value={tab} onChange={(_, v) => nav(v === 'catalogue' ? '/flows' : '/flows/runs')} sx={{ mb: 2.5 }}><Tab value="catalogue" label="Flow catalogue" /><Tab value="runs" label="Runs" /></Tabs>
      <ErrorBox error={flows.error} onRetry={flows.reload} />
      {tab === 'catalogue' && (
        <Stack spacing={3}>
          {ztp && (
            <Card sx={{ background: `linear-gradient(120deg, ${brand.night}, ${brand.violetDeep} 55%, ${brand.blue} 140%)`, color: '#fff', border: 0 }}>
              <CardActionArea onClick={() => nav(`/flows/def/${ztp.key}`)} sx={{ p: 3 }}>
                <Stack direction={{ xs: 'column', md: 'row' }} spacing={3} alignItems={{ md: 'center' }}>
                  <Box sx={{ flex: 1 }}>
                    <Typography variant="overline" sx={{ opacity: 0.8, fontWeight: 800 }}>Featured: zero-touch automation</Typography>
                    <Typography variant="h5" sx={{ mb: 0.5 }}>{ztp.name}</Typography>
                    <Typography variant="body2" sx={{ opacity: 0.88, maxWidth: 780 }}>{ztp.description}</Typography>
                  </Box>
                  <Stack spacing={0.5} alignItems={{ md: 'flex-end' }}>
                    <Typography variant="h4">{fmtSec(stepSec(ztp.steps))}</Typography>
                    <Typography variant="caption" sx={{ opacity: 0.85 }}>nominal end-to-end time</Typography>
                    <Chip label="Open and launch" color="secondary" icon={<PlayArrow />} sx={{ mt: 1, fontWeight: 700, px: 1 }} />
                  </Stack>
                </Stack>
              </CardActionArea>
            </Card>
          )}
          <OwnerLegend />
          {flows.loading && !flows.data && <Loading rows={5} />}
          {groups.map((g) => (
            <Box key={g.key}>
              <Typography variant="overline" sx={{ fontWeight: 800, color: 'text.secondary' }}>{CATEGORY[g.key] ?? g.key}</Typography>
              <Grid container spacing={2} sx={{ mt: 0 }}>
                {g.items.map((f) => (
                  <Grid item xs={12} md={6} xl={4} key={f.key}>
                    <Card sx={{ height: '100%' }}>
                      <CardActionArea onClick={() => nav(`/flows/def/${f.key}`)} sx={{ p: 2, height: '100%', alignItems: 'flex-start', display: 'flex' }}>
                        <Box sx={{ width: '100%' }}>
                          <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1}>
                            <Typography variant="subtitle1" sx={{ lineHeight: 1.25 }}>{f.name}</Typography>
                            <Chip size="small" label={f.trigger === 'EVENT' ? 'Event' : f.trigger === 'SCHEDULE' ? 'Scheduled' : 'Manual'} />
                          </Stack>
                          <Typography variant="body2" color="text.secondary" sx={{ my: 1, display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{f.description}</Typography>
                          <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap sx={{ mb: 1 }}>{(f.interfaces as string[]).map((i) => <IfaceChip key={i} name={i} />)}</Stack>
                          <Typography variant="caption" color="text.secondary">{f.steps.length} steps{stepSec(f.steps) ? ` · about ${fmtSec(stepSec(f.steps))}` : ''} · {f.runCount} run(s){f.lastRunAt ? ` · last ${ago(f.lastRunAt)}` : ''}{f.builtIn ? '' : ' · custom'}</Typography>
                        </Box>
                      </CardActionArea>
                    </Card>
                  </Grid>
                ))}
              </Grid>
            </Box>
          ))}
        </Stack>
      )}
      {tab === 'runs' && (
        <Section noPad>
          <Box sx={{ p: 2 }}>
            <DataTable rows={runs.data} loading={runs.loading} rowKey={(r) => r.id} onRowClick={(r) => nav(`/flows/run/${r.id}`)} empty={{ title: 'No runs yet', hint: 'Open a flow and press Run.' }} defaultSort={{ key: 'startedAt', dir: 'desc' }}
              columns={[{ key: 'flowName', header: 'Flow' }, { key: 'status', header: 'Status', render: (r) => <StatusChip status={r.status} /> }, { key: 'startedBy', header: 'Started by' }, { key: 'startedAt', header: 'Started', render: (r) => fmtTime(r.startedAt) }, { key: 'completedAt', header: 'Finished', render: (r) => (r.completedAt ? ago(r.completedAt) : '-') }, { key: 'error', header: 'Error', render: (r) => <Typography variant="caption" color="error">{r.error ?? ''}</Typography> }]} />
          </Box>
        </Section>
      )}
    </>
  );
}

function Launcher({ flow, onStarted }: { flow: any; onStarted: (id: string) => void }) {
  const { run, busy } = useAction();
  const ztp = flow.key === 'ztp-e2e-site-deployment';
  const [f, setF] = useState({ siteName: 'DAD-EDGE-03', region: 'Da Nang', vendor: 'SAMSUNG', cellCount: 3, siteType: 'VRAN', layer: 'NR', deviceName: '', failAt: '', ciq: false, tac: 5100, tx: 43, bw: 100 });
  const [ctx, setCtx] = useState('{}');
  const [err, setErr] = useState<string | null>(null);
  const set = (k: string, v: unknown) => setF((p) => ({ ...p, [k]: v }));
  const valid = /^[A-Za-z0-9-]{3,24}$/.test(f.siteName);
  const start = async () => {
    let body: Record<string, unknown>;
    if (ztp) {
      body = { siteName: f.siteName, region: f.region, vendor: f.vendor, cellCount: f.cellCount, siteType: f.siteType, layer: f.layer, ...(f.deviceName ? { deviceName: f.deviceName } : {}), ...(f.failAt ? { failAt: f.failAt } : {}), ...(f.ciq ? { ciq: { site: { tac: f.tac }, cell: { txPowerDbm: f.tx, bandwidthMhz: f.bw } } } : {}) };
    } else {
      try { body = JSON.parse(ctx || '{}'); setErr(null); } catch (e) { setErr((e as Error).message); return; }
    }
    await run('start', () => api.post<any>(`/smo/flows/${flow.key}/run`, body), { success: 'Flow started', then: (r) => onStarted(r.id) });
  };
  return (
    <Section title="Run this flow" subtitle={ztp ? 'Provide the site details (and optionally the CIQ values). Everything after the trigger is event driven.' : 'Optional context for the run, as JSON.'}>
      {ztp ? (
        <Stack spacing={2}>
          <Grid container spacing={2}>
            <Grid item xs={12} sm={6} md={3}><TextField fullWidth size="small" label="Site name" value={f.siteName} onChange={(e) => set('siteName', e.target.value)} error={!valid} helperText={valid ? `Site code ${siteCodeOf(f.siteName)} (${siteCodeOf(f.siteName)}-${f.siteType})` : '3-24 letters, digits or hyphens'} /></Grid>
            <Grid item xs={12} sm={6} md={3}><TextField fullWidth select size="small" label="Region" value={f.region} onChange={(e) => set('region', e.target.value)}>{REGIONS.map((r) => <MenuItem key={r} value={r}>{r}</MenuItem>)}</TextField></Grid>
            <Grid item xs={12} sm={6} md={3}><TextField fullWidth select size="small" label="RAN vendor / EMS" value={f.vendor} onChange={(e) => set('vendor', e.target.value)}>{['SAMSUNG', 'ERICSSON', 'NOKIA', 'HUAWEI', 'ORAN_NATIVE'].map((r) => <MenuItem key={r} value={r}>{r.replace('_', '-')}</MenuItem>)}</TextField></Grid>
            <Grid item xs={12} sm={6} md={3}><TextField fullWidth size="small" type="number" label="Cells" value={f.cellCount} onChange={(e) => set('cellCount', Math.min(3, Math.max(1, Number(e.target.value))))} inputProps={{ min: 1, max: 3 }} helperText={cellIds(siteCodeOf(f.siteName), f.layer, f.cellCount).join(', ')} /></Grid>
            <Grid item xs={12} sm={6} md={3}><TextField fullWidth select size="small" label="Site type" value={f.siteType} onChange={(e) => set('siteType', e.target.value)}>{SITE_TYPES.map((t) => <MenuItem key={t.key} value={t.key}>{t.label}</MenuItem>)}</TextField></Grid>
            <Grid item xs={12} sm={6} md={3}><TextField fullWidth select size="small" label="Radio layer" value={f.layer} onChange={(e) => set('layer', e.target.value)}>{RADIO_LAYERS.map((l) => <MenuItem key={l.key} value={l.key}>{l.label}</MenuItem>)}</TextField></Grid>
            <Grid item xs={12} sm={6} md={3}><TextField fullWidth size="small" label="Device name (optional)" value={f.deviceName} onChange={(e) => set('deviceName', e.target.value)} helperText="Default: edge-<site>" /></Grid>
            <Grid item xs={12} sm={6} md={5}><TextField fullWidth select size="small" label="Failure injection (test error handling)" value={f.failAt} onChange={(e) => set('failAt', e.target.value)}><MenuItem value="">None</MenuItem>{flow.steps.map((s: any) => <MenuItem key={s.n} value={s.n}>Fail at step {s.n}: {s.title}</MenuItem>)}</TextField></Grid>
            <Grid item xs={12} md={4}><FormControlLabel control={<Switch checked={f.ciq} onChange={(e) => set('ciq', e.target.checked)} />} label="Attach CIQ site and cell parameters" /></Grid>
          </Grid>
          {f.ciq && (
            <Grid container spacing={2}>
              <Grid item xs={12} sm={4}><TextField fullWidth size="small" type="number" label="Tracking area code (TAC)" value={f.tac} onChange={(e) => set('tac', Number(e.target.value))} /></Grid>
              <Grid item xs={12} sm={4}><TextField fullWidth size="small" type="number" label="Cell transmit power (dBm)" value={f.tx} onChange={(e) => set('tx', Math.min(46, Math.max(0, Number(e.target.value))))} helperText="0 to 46" /></Grid>
              <Grid item xs={12} sm={4}><TextField fullWidth select size="small" label="Bandwidth (MHz)" value={f.bw} onChange={(e) => set('bw', Number(e.target.value))}>{[20, 40, 60, 80, 100].map((b) => <MenuItem key={b} value={b}>{b}</MenuItem>)}</TextField></Grid>
            </Grid>
          )}
        </Stack>
      ) : (
        <TextField fullWidth multiline minRows={3} size="small" value={ctx} onChange={(e) => setCtx(e.target.value)} error={!!err} helperText={err ?? 'JSON object, for example {"cell":"HAN01-101"}'} InputProps={{ sx: { fontFamily: 'ui-monospace, Menlo, monospace', fontSize: 13 } }} />
      )}
      <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mt: 2 }}>
        <Button variant="contained" size="large" startIcon={<PlayArrow />} disabled={busy !== null || (ztp && !valid)} onClick={start}>{ztp ? 'Start zero-touch deployment' : 'Run flow'}</Button>
        <Typography variant="caption" color="text.secondary">Steps with a handler change real (synthetic) state; steps without one are recorded as simulated. Durations in the run are shortened.</Typography>
      </Stack>
    </Section>
  );
}

function FlowDetail({ flowKey }: { flowKey: string }) {
  const nav = useNavigate();
  const { canWrite, isAdmin } = useAuth();
  const confirm = useConfirm();
  const cat = useMicroservices();
  const flow = useApi<any>(`/smo/flows/${flowKey}`);
  const runs = useApi<any[]>('/smo/flows/runs', { params: { flowKey, limit: 8 }, poll: 6000 });
  const templates = useApi<any[]>('/smo/use-cases/templates');
  const { run, busy } = useAction();
  const [edit, setEdit] = useState(false);
  const [ucDlg, setUcDlg] = useState(false);
  const [ucName, setUcName] = useState('');
  if (flow.error) return <><Button startIcon={<ArrowBack />} onClick={() => nav('/flows')}>Flows</Button><ErrorBox error={flow.error} onRetry={flow.reload} /></>;
  const f = flow.data;
  if (!f) return <Loading rows={6} />;
  const steps = f.steps as RunStep[];
  const tpl = (templates.data ?? []).find((t) => t.flowKey === f.key);
  const createUc = () => run('uc', () => api.post<any>('/smo/use-cases', { name: ucName, template: tpl?.key ?? 'CUSTOM', description: f.description, actions: [{ type: 'FLOW', params: { flowKey: f.key } }] }), { success: 'Use case created', then: (u) => nav(`/use-cases/${u.id}`) });
  return (
    <>
      <Button startIcon={<ArrowBack />} onClick={() => nav('/flows')} sx={{ mb: 1 }}>All flows</Button>
      <PageHeader title={f.name} subtitle={f.description} icon={<Timeline />} badge={<Chip size="small" label={`v${f.version}${f.builtIn ? ' built-in' : ' custom'}`} />}
        actions={canWrite ? (<>
          <Button variant="outlined" onClick={() => { setUcName(`${f.name} use case`); setUcDlg(true); }}>Create use case from this flow</Button>
          <Button variant="outlined" onClick={() => setEdit(true)}>Edit steps</Button>
          {f.builtIn && <Button color="warning" onClick={async () => { if (await confirm({ title: 'Reset to built-in definition?', body: 'Your edits to this flow are discarded.', confirmLabel: 'Reset' })) await run('reset', () => api.post(`/smo/flows/${f.key}/reset`), { success: 'Flow reset', then: () => flow.reload() }); }}>Reset</Button>}
          {!f.builtIn && isAdmin && <Button color="error" onClick={async () => { if (await confirm({ title: 'Delete this flow?', body: 'Past runs are kept.', confirmLabel: 'Delete', danger: true })) await run('del', () => api.del(`/smo/flows/${f.key}`), { success: 'Flow deleted', then: () => nav('/flows') }); }}>Delete</Button>}
        </>) : undefined} />
      <Stack spacing={2.5}>
        <Section>
          <Stack direction="row" spacing={3} flexWrap="wrap" useFlexGap alignItems="center">
            <KV cols={4} items={[['Trigger', f.trigger], ['Steps', String(steps.length)], ['Nominal time', fmtSec(stepSec(steps)) || '-'], ['Interfaces', <Stack key="i" direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>{(f.interfaces as string[]).map((i) => <IfaceChip key={i} name={i} />)}</Stack>]]} />
          </Stack>
        </Section>
        <Section title="Microservices in this flow" subtitle="Blue: HCLTech product, light blue: third-party solution, grey: OEM / vendor system." actions={<OwnerLegend />}>
          <ParticipantBar steps={steps} catalogue={cat} />
        </Section>
        {canWrite && <Launcher flow={f} onStarted={(id) => nav(`/flows/run/${id}`)} />}
        <Section title="Flow steps" subtitle="Left border colour shows how the step is triggered: orange manual, violet event triggered, teal event report, blue automated.">
          <PhaseBar steps={steps} />
          <FlowSteps steps={steps} catalogue={cat} />
        </Section>
        <Section title="Recent runs" noPad>
          <Box sx={{ p: 2 }}>
            <DataTable rows={runs.data} loading={runs.loading} rowKey={(r) => r.id} searchable={false} onRowClick={(r) => nav(`/flows/run/${r.id}`)} empty={{ title: 'This flow has not run yet' }}
              columns={[{ key: 'status', header: 'Status', render: (r) => <StatusChip status={r.status} /> }, { key: 'startedBy', header: 'Started by' }, { key: 'startedAt', header: 'Started', render: (r) => fmtTime(r.startedAt) }, { key: 'error', header: 'Error', render: (r) => <Typography variant="caption" color="error">{r.error ?? ''}</Typography> }]} />
          </Box>
        </Section>
      </Stack>
      <JsonEditorDialog open={edit} title={`Edit flow: ${f.name}`} initial={{ name: f.name, category: f.category, description: f.description, interfaces: f.interfaces, trigger: f.trigger, steps: f.steps }} onClose={() => setEdit(false)} saveLabel="Save new version"
        onSave={async (v) => { await run('save', () => api.put(`/smo/flows/${f.key}`, v), { success: 'Flow saved', then: () => flow.reload() }); }} />
      <Dialog open={ucDlg} onClose={() => setUcDlg(false)} fullWidth maxWidth="sm">
        <DialogTitle>Create a use case from this flow</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>The use case runs this flow as its action. You can simulate it (shows the steps and microservices), edit the parameters and run it from Use Case Studio.</Typography>
          <TextField autoFocus fullWidth label="Use case name" value={ucName} onChange={(e) => setUcName(e.target.value)} />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}><Button onClick={() => setUcDlg(false)}>Cancel</Button><Button variant="contained" disabled={ucName.trim().length < 3 || busy !== null} onClick={createUc}>Create</Button></DialogActions>
      </Dialog>
    </>
  );
}

function RunView({ id }: { id: string }) {
  const nav = useNavigate();
  const { canWrite } = useAuth();
  const cat = useMicroservices();
  const [poll, setPoll] = useState(1500);
  const r = useApi<any>(`/smo/flows/runs/${id}`, { poll });
  const { run, busy } = useAction();
  const d = r.data;
  const running = d?.status === 'RUNNING';
  if (d && !running && poll) setPoll(0);
  if (r.error && !d) return <><Button startIcon={<ArrowBack />} onClick={() => nav('/flows/runs')}>Runs</Button><ErrorBox error={r.error} onRetry={r.reload} /></>;
  if (!d) return <Loading rows={6} />;
  const steps = d.steps as RunStep[];
  const done = steps.filter((s) => s.status === 'DONE').length;
  const active = steps.find((s) => s.status === 'RUNNING');
  const pct = Math.round((done / steps.length) * 100);
  const ctx = { ...(d.context ?? {}) } as Record<string, unknown>;
  return (
    <>
      <Button startIcon={<ArrowBack />} onClick={() => nav(`/flows/def/${d.flowKey}`)} sx={{ mb: 1 }}>{d.flowName}</Button>
      <PageHeader title={d.flowName} subtitle={`Run ${String(d.id).slice(0, 8)} started by ${d.startedBy} ${ago(d.startedAt)}`} icon={<Timeline />} badge={<StatusChip status={d.status} size="medium" />}
        actions={canWrite ? (<>
          {running && <Button color="warning" variant="outlined" disabled={busy !== null} onClick={() => run('c', () => api.post(`/smo/flows/runs/${d.id}/cancel`), { success: 'Cancel requested', then: () => { setPoll(1500); r.reload(); } })}>Cancel run</Button>}
          {(d.status === 'FAILED' || d.status === 'CANCELLED') && <Button variant="contained" disabled={busy !== null} onClick={() => run('r', () => api.post<any>(`/smo/flows/runs/${d.id}/retry`), { success: 'Retry started', then: (n) => nav(`/flows/run/${n.id}`) })}>Retry from the start</Button>}
        </>) : undefined} />
      <Stack spacing={2.5}>
        <Section>
          <Stack spacing={1.5}>
            <Stack direction="row" justifyContent="space-between"><Typography variant="body2" sx={{ fontWeight: 700 }}>{running ? (active ? `Step ${active.n}: ${active.title}` : 'Starting...') : d.status === 'COMPLETED' ? 'All steps completed' : d.status === 'CANCELLED' ? 'Run cancelled' : 'Run stopped'}</Typography><Typography variant="body2">{done} / {steps.length} steps · {pct}%</Typography></Stack>
            <LinearProgress variant="determinate" value={pct} sx={{ height: 10, borderRadius: 5, '& .MuiLinearProgress-bar': { bgcolor: d.status === 'FAILED' ? brand.red : brand.blue } }} />
            {d.error && <Alert severity="error">{d.error}</Alert>}
            {d.status === 'COMPLETED' && <Hint severity="success">Deployment finished. The resulting devices, network elements, cells and policy revisions are visible in Infrastructure, EMS integration and Policy and data.</Hint>}
          </Stack>
        </Section>
        <Section title="Microservice acting now" subtitle="The lit chip is the microservice that is executing the current step.">
          <ParticipantBar steps={steps} catalogue={cat} activeKey={active?.microservice} />
        </Section>
        <Section title="Steps">
          <PhaseBar steps={steps} />
          <FlowSteps steps={steps} catalogue={cat} runMode />
        </Section>
        <Section title="Run context" subtitle="Inputs and identifiers created by the run."><JsonView value={ctx} maxHeight={260} /></Section>
      </Stack>
    </>
  );
}
