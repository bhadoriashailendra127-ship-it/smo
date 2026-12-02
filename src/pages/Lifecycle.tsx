import CheckCircle from '@mui/icons-material/CheckCircle';
import ErrorIcon from '@mui/icons-material/Error';
import PlayArrow from '@mui/icons-material/PlayArrow';
import RadioButtonUnchecked from '@mui/icons-material/RadioButtonUnchecked';
import Loop from '@mui/icons-material/Autorenew';
import { Box, Button, FormControlLabel, Grid, LinearProgress, MenuItem, Stack, Switch, TextField, Typography } from '@mui/material';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, errMsg } from '../api/client';
import { useApi } from '../api/hooks';
import { useAuth } from '../auth/AuthContext';
import { EventTimeline } from '../components/EventTimeline';
import { LifecycleStepper } from '../components/LifecycleStepper';
import { ActionBar, CreateInstanceDialog, useInstanceActions, usePackageActions } from '../components/RappActions';
import { StatusChip } from '../components/StatusChip';
import { ago, EmptyState, ErrorBox, Hint, Loading, PageHeader, Section } from '../components/ui';
import { brand } from '../theme';

interface Step { key: string; label: string; status: 'pending' | 'running' | 'done' | 'failed'; note?: string; ms?: number }
const DEMO_STEPS: Array<[string, string]> = [
  ['upload', 'Upload package (ASD + R1/A1/DME/SME/ACM definitions)'], ['validate', 'Validate package'], ['onboard', 'Onboard into the catalog'], ['prime', 'Prime the Non-RT RIC (ACM / DME / SME resources)'],
  ['instantiate', 'Instantiate with a target scope'], ['deploy', 'Deploy (A1 policy, DME job, SME API, R1 registration)'], ['scale', 'Operate: scale to 2 replicas'], ['config', 'Operate: update runtime configuration'],
  ['stop', 'Stop the instance'], ['undeploy', 'Undeploy (resources removed)'], ['delete', 'Delete the instance'], ['deprime', 'Deprime the package'], ['archive', 'Archive the package'],
];

export default function Lifecycle() {
  const nav = useNavigate();
  const { canWrite } = useAuth();
  const pkgs = useApi<any[]>('/smo/rapp-packages', { poll: 15_000 });
  const phases = useApi<any[]>('/smo/lifecycle/phases');
  const [pid, setPid] = useState<string>('');
  const detail = useApi<any>(pid ? `/smo/rapp-packages/${pid}` : null, { poll: 8_000 });
  const events = useApi<any[]>(pid ? `/smo/rapp-packages/${pid}/events` : null, { poll: 8_000 });
  const [iid, setIid] = useState<string>('');
  const inst = useApi<any>(iid ? `/smo/rapp-instances/${iid}` : null, { poll: 8_000 });
  const [create, setCreate] = useState(false);

  useEffect(() => { if (!pid && pkgs.data?.length) setPid((pkgs.data.find((p) => p.status !== 'ARCHIVED') ?? pkgs.data[0]).id); }, [pkgs.data, pid]);
  useEffect(() => { const list = detail.data?.instances; if (list?.length && !list.some((i: any) => i.id === iid)) setIid(list[0].id); if (list && !list.length) setIid(''); }, [detail.data, iid]);

  const reloadAll = () => { pkgs.reload(); detail.reload(); events.reload(); inst.reload(); };
  const pa = usePackageActions(reloadAll);
  const ia = useInstanceActions(reloadAll);
  const d = detail.data;
  const activeIndex = inst.data ? inst.data.phaseIndex : d?.phaseIndex ?? 0;

  // ---- one-click demo ------------------------------------------------------------------------------------------
  const [steps, setSteps] = useState<Step[]>([]);
  const [running, setRunning] = useState(false);
  const [teardown, setTeardown] = useState(true);
  const set = (i: number, p: Partial<Step>) => setSteps((s) => s.map((x, j) => (j === i ? { ...x, ...p } : x)));

  const runDemo = async () => {
    setRunning(true);
    setSteps(DEMO_STEPS.map(([key, label]) => ({ key, label, status: 'pending' })));
    const tag = Date.now().toString(36).slice(-5);
    const name = `demo-rapp-${tag}`;
    let packageId = '', instanceId = '';
    const rics = await api.get<any[]>('/smo/near-rt-rics').catch(() => []);
    const plan: Array<() => Promise<string>> = [
      async () => { const p = await api.post<any>('/smo/rapp-packages', { name, displayName: `Demo rApp ${tag}`, version: '1.0.0', category: 'Optimization', description: 'Created by the one-click lifecycle demo.', chartVersion: '1.0.0', images: [{ name: 'main', image: `registry.hcltech.example/aura/rapps/${name}:1.0.0`, cpu: '500m', memory: '512Mi', port: 8080 }], r1Consumes: [{ service: 'OAM-PM', name: 'cell-pm' }, { service: 'A1', name: 'a1-policy' }], r1Produces: [{ name: `${name}-insights`, serviceType: 'insight' }], a1Templates: [{ policyTypeId: '20008', goal: 'ENERGY_SAVING', name: `${name}-policy`, scope: { cells: ['HAN01-101'] }, payload: { goal: 'ENERGY_SAVING', scope: { cells: ['HAN01-101'] } } }] }); packageId = p.id; setPid(p.id); return `${p.displayName} (${p.status})`; },
      async () => { const r = await api.post<any>(`/smo/rapp-packages/${packageId}/validate`); return `${r.report.summary.passed} checks passed, ${r.report.summary.warnings} warnings`; },
      async () => { await api.post(`/smo/rapp-packages/${packageId}/onboard`); return 'Package ONBOARDED'; },
      async () => { await api.post(`/smo/rapp-packages/${packageId}/prime`); return 'Package PRIMED'; },
      async () => { const r = await api.post<any>(`/smo/rapp-packages/${packageId}/instances`, { targetNearRtRicId: rics[0]?.id, targetScope: { cells: ['HAN01-101'] } }); instanceId = r.instance.id; setIid(instanceId); return `Instance ${r.instance.name} CREATED`; },
      async () => { const r = await api.post<any>(`/smo/rapp-instances/${instanceId}/deploy`); return `Instance ${r.instance.status}`; },
      async () => { await api.post(`/smo/rapp-instances/${instanceId}/scale`, { replicas: 2 }); return 'Now 2 replicas'; },
      async () => { await api.put(`/smo/rapp-instances/${instanceId}/runtime-config`, { config: { threshold: 30, mode: 'balanced' }, comment: 'demo' }); return 'Configuration revision applied'; },
      async () => { await api.post(`/smo/rapp-instances/${instanceId}/stop`); return 'Instance STOPPED'; },
      async () => { await api.post(`/smo/rapp-instances/${instanceId}/undeploy`); return 'Instance UNDEPLOYED'; },
      async () => { await api.del(`/smo/rapp-instances/${instanceId}`); setIid(''); return 'Instance deleted'; },
      async () => { await api.post(`/smo/rapp-packages/${packageId}/deprime`); return 'Package DEPRIMED'; },
      async () => { await api.post(`/smo/rapp-packages/${packageId}/archive`); return 'Package ARCHIVED'; },
    ];
    const last = teardown ? plan.length : 6; // without teardown, stop once the instance is deployed and running
    for (let i = 0; i < last; i++) {
      set(i, { status: 'running' });
      const t0 = performance.now();
      try {
        const note = await plan[i]();
        set(i, { status: 'done', note, ms: Math.round(performance.now() - t0) });
      } catch (e) {
        set(i, { status: 'failed', note: errMsg(e), ms: Math.round(performance.now() - t0) });
        break;
      }
      pkgs.reload();
      await new Promise((r) => setTimeout(r, 350));
    }
    setRunning(false);
    reloadAll();
  };
  const doneCount = steps.filter((s) => s.status === 'done').length;

  return (
    <>
      <PageHeader title="rApp lifecycle" subtitle="From package to archive: validate, onboard, prime, instantiate, deploy, operate, stop, undeploy, deprime. Every action is checked against the state machine." icon={<Loop />}
        actions={<Button variant="contained" size="large" startIcon={<PlayArrow />} disabled={running || !canWrite} onClick={runDemo}>{running ? 'Running demo...' : 'Run demo lifecycle'}</Button>} />
      <ErrorBox error={pkgs.error} onRetry={pkgs.reload} />

      {steps.length > 0 && (
        <Section title="Demo run" subtitle="Executed against the live API, step by step" sx={{ mb: 2.5 }} actions={<FormControlLabel control={<Switch size="small" checked={teardown} onChange={(e) => setTeardown(e.target.checked)} disabled={running} />} label="Tear down at the end" />}>
          {running && <LinearProgress variant="determinate" value={(doneCount / steps.length) * 100} sx={{ mb: 1.5, borderRadius: 2, height: 6 }} />}
          <Grid container spacing={0.5}>
            {steps.map((s, i) => (
              <Grid item xs={12} md={6} key={s.key}>
                <Stack direction="row" spacing={1.25} alignItems="flex-start" sx={{ py: 0.6 }}>
                  {s.status === 'done' ? <CheckCircle sx={{ color: brand.green, fontSize: 20 }} /> : s.status === 'failed' ? <ErrorIcon color="error" sx={{ fontSize: 20 }} /> : s.status === 'running' ? <Box sx={{ width: 20, height: 20, display: 'grid', placeItems: 'center' }}><Loop sx={{ fontSize: 18, color: 'primary.main', animation: 'spin 1s linear infinite', '@keyframes spin': { to: { transform: 'rotate(360deg)' } } }} /></Box> : <RadioButtonUnchecked sx={{ fontSize: 20, color: 'text.disabled' }} />}
                  <Box sx={{ minWidth: 0 }}>
                    <Typography variant="body2" sx={{ fontWeight: 650, color: s.status === 'pending' ? 'text.secondary' : 'text.primary' }}>{i + 1}. {s.label}</Typography>
                    {s.note && <Typography variant="caption" color={s.status === 'failed' ? 'error' : 'text.secondary'}>{s.note}{s.ms !== undefined ? ` · ${s.ms} ms` : ''}</Typography>}
                  </Box>
                </Stack>
              </Grid>
            ))}
          </Grid>
          {!running && steps.every((s) => s.status === 'done' || s.status === 'pending') && doneCount > 0 && <Hint severity="success" sx={{ mt: 1.5 }}>Lifecycle completed. {teardown ? 'The demo package is archived and kept in the catalog for reference.' : 'The instance is left running - open it from Instances.'}</Hint>}
        </Section>
      )}

      <Grid container spacing={2.5}>
        <Grid item xs={12} lg={4}>
          <Section title="Packages" subtitle="Select one to control its lifecycle" sx={{ height: '100%' }} actions={<Button size="small" onClick={() => nav('/catalog')}>Catalog</Button>}>
            {!pkgs.data ? <Loading /> : (
              <Stack spacing={1}>
                {pkgs.data.map((p) => (
                  <Box key={p.id} onClick={() => setPid(p.id)} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && setPid(p.id)} sx={{ p: 1.5, borderRadius: 2.5, cursor: 'pointer', border: (t) => `1.5px solid ${pid === p.id ? t.palette.primary.main : t.palette.divider}`, bgcolor: (t) => (pid === p.id ? `${t.palette.primary.main}12` : 'transparent'), '&:hover': { borderColor: 'primary.main' } }}>
                    <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1}>
                      <Box sx={{ minWidth: 0 }}><Typography variant="body2" sx={{ fontWeight: 700 }} noWrap>{p.displayName}</Typography><Typography variant="caption" color="text.secondary">{p.name}:{p.version} · {p._count?.instances ?? 0} instance(s)</Typography></Box>
                      <StatusChip status={p.status} />
                    </Stack>
                  </Box>
                ))}
                {!pkgs.data.length && <EmptyState title="No packages yet" hint="Run the demo lifecycle or upload a package in the catalog." />}
              </Stack>
            )}
          </Section>
        </Grid>
        <Grid item xs={12} lg={8}>
          <Stack spacing={2.5}>
            <Section title={d ? `${d.displayName} ${d.version}` : 'Select a package'} subtitle={inst.data ? `Instance: ${inst.data.name}` : d ? 'Package lifecycle' : undefined}>
              {!d ? <EmptyState title="Pick a package on the left" /> : (
                <Stack spacing={2.5}>
                  <LifecycleStepper phases={phases.data ?? []} active={activeIndex} failed={d.status === 'FAILED' || inst.data?.status === 'FAILED'} />
                  <Box>
                    <Typography variant="overline" color="text.secondary">Package · <StatusChip status={d.status} /></Typography>
                    <Box sx={{ mt: 0.75 }}><ActionBar actions={d.actions} busy={pa.busy} onRun={(a) => pa.exec(d.id, d.displayName, a)} /></Box>
                    <Box sx={{ mt: 1 }}><Button size="small" variant="outlined" disabled={d.status !== 'PRIMED' || !canWrite} onClick={() => setCreate(true)}>Instantiate...</Button><Button size="small" sx={{ ml: 1 }} onClick={() => nav(`/catalog/${d.id}`)}>Open package</Button></Box>
                  </Box>
                  {d.instances.length > 0 && (
                    <Box>
                      <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap" useFlexGap>
                        <Typography variant="overline" color="text.secondary">Instance</Typography>
                        <TextField select size="small" value={iid} onChange={(e) => setIid(e.target.value)} sx={{ minWidth: 220 }}>{d.instances.map((i: any) => <MenuItem key={i.id} value={i.id}>{i.name} ({i.status})</MenuItem>)}</TextField>
                        {inst.data && <><StatusChip status={inst.data.status} /><StatusChip status={inst.data.health} /></>}
                        {inst.data && <Button size="small" onClick={() => nav(`/instances/${inst.data.id}`)}>Open instance</Button>}
                      </Stack>
                      {inst.data && <Box sx={{ mt: 1 }}><ActionBar actions={inst.data.actions} busy={ia.busy} onRun={(a) => ia.exec(inst.data, a)} /></Box>}
                    </Box>
                  )}
                </Stack>
              )}
            </Section>
            <Section title="Lifecycle events" subtitle="Newest first">
              <EventTimeline items={(events.data ?? []).slice(0, 12).map((e: any) => ({ id: e.id, at: e.createdAt, title: e.eventType.replace(/_/g, ' '), message: e.message, status: e.toStatus, actor: e.createdBy }))} empty="No events for this package yet." />
              {events.data && events.data[0] && <Typography variant="caption" color="text.secondary">Last event {ago(events.data[0].createdAt)}</Typography>}
            </Section>
          </Stack>
        </Grid>
      </Grid>
      {ia.dialogs}
      <CreateInstanceDialog open={create} pkg={d} onClose={() => setCreate(false)} onCreated={(id) => { setIid(id); reloadAll(); }} />
    </>
  );
}
