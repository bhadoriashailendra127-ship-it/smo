import AutoAwesome from '@mui/icons-material/AutoAwesome';
import { Alert, Autocomplete, Box, Button, Chip, Grid, MenuItem, Stack, TextField, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { useEffect, useMemo, useState } from 'react';
import { Link as RouterLink, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { api } from '../api/client';
import { useAction, useApi } from '../api/hooks';
import { useMicroservices } from '../api/trace';
import { useAuth } from '../auth/AuthContext';
import { LineChart } from '../components/Charts';
import { useConfirm } from '../components/ConfirmDialog';
import { DataTable } from '../components/DataTable';
import { FlowSteps, type RunStep } from '../components/FlowView';
import { JsonEditorDialog, JsonView } from '../components/JsonViewer';
import { StatusChip } from '../components/StatusChip';
import { ErrorBox, Hint, KV, Loading, PageHeader, Section, Stat, SyntheticBadge, ago, num, title } from '../components/ui';
import { brand } from '../theme';

const OPS = ['>', '<', '>=', '<='];
const ACTION_TYPES = [
  { v: 'RECOMMEND', l: 'Recommend only (no change)' },
  { v: 'A1_POLICY', l: 'A1 policy to Near-RT RIC' },
  { v: 'CM_CHANGE', l: 'CM change over O1 (5-step transaction)' },
  { v: 'TICKET', l: 'Raise a ticket' },
  { v: 'FLOW', l: 'Run an orchestration flow' },
];
const emptyDef = { name: '', template: 'CUSTOM', category: 'Custom', description: '', scope: { vendors: [] as string[], maxCells: 10 }, dataSources: { cm: [] as string[], pm: [] as string[], fm: [] as string[] }, logic: { kpi: 'PRB_UTIL_DL', op: '>', threshold: 80, windowHours: 24, minSamples: 4 } as any, actions: [{ type: 'RECOMMEND', params: {} }] as any[], kpiTargets: {} as Record<string, number> };

const Step = ({ n, title: t, hint, children }: { n: number; title: string; hint?: string; children: React.ReactNode }) => (
  <Section title={<Stack direction="row" spacing={1.25} alignItems="center"><Box sx={{ width: 26, height: 26, borderRadius: '50%', bgcolor: brand.blue, color: '#fff', display: 'grid', placeItems: 'center', fontSize: 13, fontWeight: 800 }}>{n}</Box><span>{t}</span></Stack>} subtitle={hint}>{children}</Section>
);

export default function UseCaseEditor() {
  const { id = 'new' } = useParams();
  const [qs] = useSearchParams();
  const nav = useNavigate();
  const { canWrite } = useAuth();
  const confirm = useConfirm();
  const { run, busy } = useAction();
  const catalogue = useMicroservices();
  const isNew = id === 'new';
  const existing = useApi<any>(isNew ? null : `/smo/use-cases/${id}`);
  const tpls = useApi<any[]>('/smo/use-cases/templates');
  const cat = useApi<any>('/smo/use-cases/data-catalog');
  const [def, setDef] = useState<any>(emptyDef);
  const [dirty, setDirty] = useState(false);
  const [preview, setPreview] = useState<any | null>(null);
  const [result, setResult] = useState<any | null>(null);
  const [editAction, setEditAction] = useState<number | null>(null);

  useEffect(() => {
    if (isNew && tpls.data) {
      const t = tpls.data.find((x) => x.key === (qs.get('template') ?? 'CUSTOM')) ?? tpls.data.find((x) => x.key === 'CUSTOM')!;
      setDef({ name: qs.get('name') ?? '', template: t.key, category: t.category, description: qs.get('name') ? `${qs.get('name')}: ${t.description}` : t.description, scope: { vendors: [], maxCells: 10 }, dataSources: { cm: [], pm: [], fm: [], ...t.dataSources }, logic: { ...t.logic }, actions: JSON.parse(JSON.stringify(t.actions)), kpiTargets: { ...(t.kpiTargets ?? {}) } });
      setDirty(false);
    }
  }, [isNew, tpls.data, qs]);
  useEffect(() => {
    const u = existing.data;
    if (u) {
      setDef({ name: u.name, template: u.template, category: u.category, description: u.description ?? '', scope: { vendors: [], maxCells: 10, ...(u.scope ?? {}) }, dataSources: { cm: [], pm: [], fm: [], ...(u.dataSources ?? {}) }, logic: { ...(u.logic ?? {}) }, actions: u.actions ?? [], kpiTargets: u.kpiTargets ?? {} });
      setPreview(u.simulationResult?.kind === 'FLOW' || u.simulationResult?.series ? u.simulationResult : null);
      setDirty(false);
    }
  }, [existing.data]);

  const set = (patch: any) => { setDef((d: any) => ({ ...d, ...patch })); setDirty(true); };
  const flowAction = (def.actions as any[]).find((a) => a.type === 'FLOW');
  const isFlow = !!flowAction;
  const ai = existing.data?.aiNative ? existing.data : null;
  const harness = ai?.harness;
  const vendors = useMemo(() => Array.from(new Set(((cat.data?.adapters ?? []) as any[]).map((a) => a.vendor))), [cat.data]);
  const body = () => ({ ...def, name: def.name.trim(), category: def.category || undefined, description: def.description || undefined, logic: isFlow ? undefined : def.logic });

  const save = () => run('save', async () => (isNew ? api.post<any>('/smo/use-cases', body()) : api.put<any>(`/smo/use-cases/${id}`, body())), {
    success: 'Use case saved',
    then: (r) => { setDirty(false); if (isNew) nav(`/use-cases/${r.id}`, { replace: true }); else existing.reload(); },
  });
  const doPreview = () => run('preview', () => api.post<any>('/smo/use-cases/preview', body()), { then: setPreview });
  const doSim = () => run('sim', () => api.post<any>(`/smo/use-cases/${id}/simulate`), { success: 'Simulation stored', then: (r) => { setPreview(r.result ?? r); existing.reload(); } });
  const doRun = async () => {
    if (!(await confirm({ title: isFlow ? 'Start the flow?' : 'Run this use case?', body: isFlow ? 'The orchestration flow starts now. Every step names the microservice that acts and you can follow it live on the Flows page.' : 'Proposed changes go through the digital-twin trust gate and the A1 / O1 safeguards. Synthetic network only.', confirmLabel: 'Run' }))) return;
    await run('run', () => api.post<any>(`/smo/use-cases/${id}/run`), { success: 'Use case executed', then: (r) => { setResult(r); existing.reload(); } });
  };
  const doPkg = () => run('pkg', () => api.post<any>(`/smo/use-cases/${id}/generate-package`, { unsigned: false }), { success: 'rApp package generated', then: () => existing.reload() });
  const doClone = () => run('clone', () => api.post<any>(`/smo/use-cases/${id}/clone`), { success: 'Copy created', then: (r) => nav(`/use-cases/${r.id}`) });
  const doDelete = async () => { if (await confirm({ title: `Delete "${def.name}"?`, confirmLabel: 'Delete', danger: true })) await run('del', () => api.del(`/smo/use-cases/${id}`), { success: 'Deleted', then: () => nav('/use-cases') }); };

  const toggle = (group: 'cm' | 'pm' | 'fm', v: string) => set({ dataSources: { ...def.dataSources, [group]: def.dataSources[group].includes(v) ? def.dataSources[group].filter((x: string) => x !== v) : [...def.dataSources[group], v] } });
  const chipGroup = (group: 'cm' | 'pm' | 'fm', items: Array<{ v: string; l?: string; tip?: string }>, color: string) => (
    <Stack direction="row" flexWrap="wrap" useFlexGap spacing={0.75}>
      {items.map((i) => { const on = def.dataSources[group].includes(i.v); return <Chip key={i.v} size="small" clickable={canWrite} title={i.tip} label={i.l ?? i.v} onClick={canWrite ? () => toggle(group, i.v) : undefined} variant={on ? 'filled' : 'outlined'} sx={on ? { bgcolor: color, color: '#fff', fontWeight: 700 } : {}} />; })}
    </Stack>
  );

  if (!isNew && existing.loading && !existing.data) return <Loading rows={6} />;
  const ro = !canWrite;
  const tplFlow = (tpls.data ?? []).find((t) => t.key === def.template);
  const series = (preview?.series ?? []).map((p: any) => ({ t: new Date(p.t).getTime(), v: p.value }));
  const kind = ai ? 'AI-native (AN L4)' : isFlow ? 'Flow' : 'EMS data';

  return (
    <>
      <PageHeader title={isNew ? 'New use case' : def.name || 'Use case'} icon={<AutoAwesome />} subtitle={isNew ? `Starting from the "${tplFlow?.name ?? 'custom'}" template. Choose the EMS data, set the trigger, pick the actions, preview on synthetic history, then save.` : `${kind} use case · ${def.category ?? ''}`}
        badge={!isNew ? <StatusChip status={existing.data?.status} /> : undefined}
        actions={<Stack direction="row" spacing={1} alignItems="center"><SyntheticBadge /><Button component={RouterLink} to="/use-cases" size="small">Back</Button></Stack>} />
      <ErrorBox error={existing.error ?? cat.error} onRetry={() => { existing.reload(); cat.reload(); }} />
      {ro && <Alert severity="info" sx={{ mb: 2 }}>Read-only role: you can inspect the use case and its preview but not change it.</Alert>}
      {harness && (
        <Section title="AI harness plan (AN L4)" subtitle="How the harness interpreted the request. Planning is rule-based and simulated; no external model is called." sx={{ mb: 2.5 }}>
          <Grid container spacing={2}>
            <Grid item xs={12} md={6}><KV cols={1} items={[['Matched template', harness.plan?.matched?.name ?? harness.plan?.template ?? '-'], ['Confidence', harness.plan?.matched?.confidence !== undefined ? `${Math.round(harness.plan.matched.confidence * 100)}%` : '-'], ['Skill', harness.plan?.skill ?? '-'], ['Model', harness.plan?.model?.name ? `${harness.plan.model.name} (${harness.plan.model.type})` : '-'], ['Planner', harness.plannerMode ?? 'RULE_BASED_SIMULATED']]} /></Grid>
            <Grid item xs={12} md={6}>
              <Typography variant="overline">MCP servers</Typography>
              <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap sx={{ mb: 1 }}>{((harness.plan?.servers ?? []) as string[]).map((s) => <Chip key={s} size="small" label={s} variant="outlined" />)}</Stack>
              <Typography variant="overline">Guardrails</Typography>
              <Box component="ul" sx={{ m: 0, pl: 2.5 }}>{((harness.plan?.guardrails ?? []) as string[]).map((g) => <li key={g}><Typography variant="body2">{g}</Typography></li>)}</Box>
            </Grid>
          </Grid>
        </Section>
      )}
      <Grid container spacing={2.5}>
        <Grid item xs={12} lg={7}>
          <Stack spacing={2.5}>
            <Step n={1} title="Describe" hint="A clear name and purpose; the template decides the default rule and actions.">
              <Grid container spacing={2}>
                <Grid item xs={12} md={7}><TextField fullWidth size="small" label="Name" value={def.name} disabled={ro} onChange={(e) => set({ name: e.target.value })} helperText="At least 3 characters, unique" /></Grid>
                <Grid item xs={12} md={5}><TextField fullWidth size="small" label="Category" value={def.category ?? ''} disabled={ro} onChange={(e) => set({ category: e.target.value })} /></Grid>
                <Grid item xs={12}><TextField fullWidth size="small" multiline minRows={2} label="Description" value={def.description ?? ''} disabled={ro} onChange={(e) => set({ description: e.target.value })} /></Grid>
              </Grid>
            </Step>
            {!isFlow && (
              <Step n={2} title="Choose the EMS data" hint="The same synthetic multivendor data the O1 layer collects: configuration (CM), performance (PM) and faults (FM), normalised to one 3GPP-based model.">
                {cat.loading && !cat.data ? <Loading rows={2} /> : (
                  <Stack spacing={2}>
                    <Box><Typography variant="overline" color="text.secondary">Vendors in scope (empty = all)</Typography>
                      <ToggleButtonGroup size="small" value={def.scope.vendors} onChange={(_, v) => set({ scope: { ...def.scope, vendors: v } })} sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }} disabled={ro}>
                        {vendors.map((v) => <ToggleButton key={v} value={v} sx={{ textTransform: 'none', px: 1.25 }}>{title(v)}</ToggleButton>)}
                      </ToggleButtonGroup></Box>
                    <Box><Typography variant="overline" color="text.secondary">Performance counters (PM)</Typography>{chipGroup('pm', (cat.data?.pm ?? []).map((k: any) => ({ v: k.name, l: `${k.label} (${k.unit})`, tip: k.name })), brand.blue)}</Box>
                    <Box><Typography variant="overline" color="text.secondary">Configuration objects (CM)</Typography>{chipGroup('cm', (cat.data?.cm ?? []).map((c: any) => ({ v: c.path, tip: c.description })), brand.violet)}</Box>
                    <Box><Typography variant="overline" color="text.secondary">Fault types (FM)</Typography>{chipGroup('fm', (cat.data?.fm ?? []).map((f: any) => ({ v: f.type, l: title(f.type), tip: `Mapped from ${f.vendors.join(', ')}` })), brand.red)}</Box>
                  </Stack>
                )}
              </Step>
            )}
            {!isFlow ? (
              <Step n={3} title="Set the trigger" hint="When the rule holds for enough samples in the window, the cell is flagged.">
                <Grid container spacing={2} alignItems="center">
                  <Grid item xs={12} md={4}><TextField select fullWidth size="small" label="KPI" value={def.logic.kpi ?? ''} disabled={ro} onChange={(e) => set({ logic: { ...def.logic, kpi: e.target.value } })}>{(cat.data?.pm ?? []).map((k: any) => <MenuItem key={k.name} value={k.name}>{k.label} ({k.unit})</MenuItem>)}</TextField></Grid>
                  <Grid item xs={4} md={2}><TextField select fullWidth size="small" label="Is" value={def.logic.op ?? '>'} disabled={ro} onChange={(e) => set({ logic: { ...def.logic, op: e.target.value } })}>{OPS.map((o) => <MenuItem key={o} value={o}>{o}</MenuItem>)}</TextField></Grid>
                  <Grid item xs={8} md={2}><TextField fullWidth size="small" type="number" label="Threshold" value={def.logic.threshold ?? ''} disabled={ro} onChange={(e) => set({ logic: { ...def.logic, threshold: e.target.value === '' ? '' : Number(e.target.value) } })} /></Grid>
                  <Grid item xs={6} md={2}><TextField fullWidth size="small" type="number" label="Window (h)" value={def.logic.windowHours ?? 24} disabled={ro} onChange={(e) => set({ logic: { ...def.logic, windowHours: Number(e.target.value) } })} /></Grid>
                  <Grid item xs={6} md={2}><TextField fullWidth size="small" type="number" label="Min samples" value={def.logic.minSamples ?? 4} disabled={ro} onChange={(e) => set({ logic: { ...def.logic, minSamples: Number(e.target.value) } })} /></Grid>
                  {def.logic.secondary && <Grid item xs={12}><Hint>Secondary condition: {def.logic.secondary.kpi} {def.logic.secondary.op} {def.logic.secondary.threshold}</Hint></Grid>}
                  <Grid item xs={12} md={4}><TextField fullWidth size="small" type="number" label="Max cells to act on" value={def.scope.maxCells ?? 10} disabled={ro} onChange={(e) => set({ scope: { ...def.scope, maxCells: Number(e.target.value) } })} /></Grid>
                </Grid>
              </Step>
            ) : (
              <Step n={2} title="Flow to run" hint="This use case runs a complete orchestration flow. Each step names the microservice that acts and the interface it uses.">
                <KV cols={2} items={[['Flow', <Chip key="f" size="small" label={flowAction.params?.flowKey} sx={{ fontFamily: 'monospace' }} />], ['Parameters', <Box key="p" component="code" sx={{ fontSize: 12 }}>{JSON.stringify({ ...flowAction.params, flowKey: undefined })}</Box>]]} />
                <Button size="small" component={RouterLink} to="/flows" sx={{ mt: 1 }}>Open the Flows page</Button>
              </Step>
            )}
            <Step n={isFlow ? 3 : 4} title="Pick the actions" hint="Anything that changes the network goes through the digital-twin trust gate and the chained-action safeguards.">
              <Stack spacing={1.25}>
                {(def.actions as any[]).map((a, i) => (
                  <Stack key={i} direction={{ xs: 'column', sm: 'row' }} spacing={1.25} alignItems={{ sm: 'center' }} sx={{ p: 1.25, border: 1, borderColor: 'divider', borderRadius: 1.5 }}>
                    <TextField select size="small" sx={{ minWidth: 280 }} label={`Action ${i + 1}`} value={a.type} disabled={ro} onChange={(e) => set({ actions: def.actions.map((x: any, j: number) => (j === i ? { type: e.target.value, params: x.params ?? {} } : x)) })}>{ACTION_TYPES.map((t) => <MenuItem key={t.v} value={t.v}>{t.l}</MenuItem>)}</TextField>
                    <Typography variant="caption" color="text.secondary" sx={{ flex: 1, fontFamily: 'monospace', wordBreak: 'break-all' }}>{JSON.stringify(a.params ?? {})}</Typography>
                    <Button size="small" onClick={() => setEditAction(i)} disabled={ro}>Parameters</Button>
                    <Button size="small" color="error" disabled={ro || def.actions.length < 2} onClick={() => set({ actions: def.actions.filter((_: any, j: number) => j !== i) })}>Remove</Button>
                  </Stack>
                ))}
                {!ro && <Box><Button size="small" onClick={() => set({ actions: [...def.actions, { type: 'RECOMMEND', params: {} }] })}>Add action</Button></Box>}
              </Stack>
            </Step>
          </Stack>
        </Grid>
        <Grid item xs={12} lg={5}>
          <Stack spacing={2.5} sx={{ position: { lg: 'sticky' }, top: { lg: 84 } }}>
            <Section title="Run and review" subtitle={dirty ? 'Unsaved changes. Save before simulating or running.' : undefined}>
              <Stack spacing={1.5}>
                <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                  <Button variant="contained" disabled={ro || busy !== null || def.name.trim().length < 3 || !dirty} onClick={save}>{isNew ? 'Create use case' : 'Save changes'}</Button>
                  <Button variant="outlined" disabled={busy !== null || def.name.trim().length < 3} onClick={doPreview}>{isFlow ? 'Show flow steps' : 'Preview on synthetic data'}</Button>
                </Stack>
                {!isNew && (
                  <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                    <Button size="small" disabled={ro || busy !== null || dirty} onClick={doSim}>Simulate and store</Button>
                    <Button size="small" color="warning" variant="outlined" disabled={ro || busy !== null || dirty} onClick={doRun}>{isFlow ? 'Start flow' : 'Run'}</Button>
                    <Button size="small" disabled={ro || busy !== null || dirty || isFlow} onClick={doPkg}>Generate rApp package</Button>
                    <Button size="small" disabled={ro || busy !== null} onClick={doClone}>Clone</Button>
                    <Button size="small" color="error" disabled={ro || busy !== null} onClick={doDelete}>Delete</Button>
                  </Stack>
                )}
                {!isNew && existing.data?.generatedPackage && (
                  <Hint severity="success">rApp package <Box component={RouterLink} to={`/catalog/${existing.data.generatedPackage.id}`} sx={{ color: 'inherit', fontWeight: 700 }}>{existing.data.generatedPackage.displayName ?? existing.data.generatedPackage.name}</Box> ({existing.data.generatedPackage.status}) was generated from this use case. Take it through validation, onboarding and deployment on the Lifecycle page.</Hint>
                )}
              </Stack>
            </Section>
            {result && (
              <Section title="Last run" subtitle={result.kind === 'FLOW' ? 'Flow started' : 'Result'}>
                {result.kind === 'FLOW' ? <Hint severity="success">Flow run started. <Box component={RouterLink} to={`/flows/run/${result.flowRun?.id}`} sx={{ color: 'inherit', fontWeight: 700 }}>Follow it live</Box> to see which microservice acts at each step.</Hint> : <JsonView value={result} maxHeight={240} />}
              </Section>
            )}
            <Section title="Preview" subtitle={preview ? undefined : 'Run a preview to see what this rule would do on the last hours of synthetic data.'}>
              {!preview ? <Typography variant="body2" color="text.secondary">Nothing evaluated yet.</Typography> : preview.kind === 'FLOW' ? (
                <Stack spacing={1.5}><Hint>{preview.summary}</Hint><FlowSteps steps={(preview.flow.steps as any[]).map((s) => ({ ...s, detail: '' })) as RunStep[]} catalogue={catalogue} /></Stack>
              ) : (
                <Stack spacing={1.5}>
                  <Hint severity={preview.triggered?.length ? 'warning' : 'success'}>{preview.summary}</Hint>
                  <Grid container spacing={1}><Grid item xs={4}><Stat label="Cells checked" value={num(preview.cellsEvaluated)} /></Grid><Grid item xs={4}><Stat label="Triggered" value={num(preview.triggered?.length)} color={brand.orange} /></Grid><Grid item xs={4}><Stat label="Proposed changes" value={num(preview.proposedChanges?.length)} /></Grid></Grid>
                  {series.length > 1 && <LineChart series={[{ name: def.logic.kpi, points: series }]} height={170} thresholds={def.logic.threshold !== '' ? [{ value: Number(def.logic.threshold), label: `${def.logic.op} ${def.logic.threshold}` }] as any : []} />}
                  {preview.twin && <Hint severity={preview.twin.verdict === 'BLOCK' ? 'error' : preview.twin.verdict === 'WARN' ? 'warning' : 'success'} title={`Digital twin: ${preview.twin.verdict}`}>{preview.twin.summary ?? `Risk score ${preview.twin.riskScore ?? '-'}`}</Hint>}
                  {(preview.validationErrors?.length ?? 0) > 0 && <Alert severity="error">{(preview.validationErrors as string[]).join('; ')}</Alert>}
                </Stack>
              )}
            </Section>
          </Stack>
        </Grid>
        {preview && preview.kind !== 'FLOW' && (preview.triggered?.length ?? 0) > 0 && (
          <Grid item xs={12}>
            <Section title="Cells that would trigger" noPad>
              <Box sx={{ p: 2 }}><DataTable rows={preview.triggered} rowKey={(r: any) => r.cell} pageSize={8} searchable={false}
                columns={[{ key: 'cell', header: 'Cell', mono: true }, { key: 'element', header: 'Managed element' }, { key: 'vendor', header: 'Vendor', render: (r: any) => title(r.vendor) }, { key: 'matchedSamples', header: 'Matching samples', render: (r: any) => `${r.matchedSamples} of ${r.samples}`, align: 'right' }, { key: 'worst', header: 'Worst value', align: 'right' }, { key: 'latest', header: 'Latest', align: 'right' }]} /></Box>
            </Section>
          </Grid>
        )}
        {preview && (preview.proposedChanges?.length ?? 0) > 0 && (
          <Grid item xs={12}><Section title="Proposed changes" subtitle="Dry-run only: nothing is sent to the network until the use case is run."><JsonView value={preview.proposedChanges} maxHeight={260} /></Section></Grid>
        )}
        {existing.data?.chains?.length > 0 && (
          <Grid item xs={12}>
            <Section title="Harness chains" subtitle="Chained-action runs started by this use case" noPad>
              <Box sx={{ p: 2 }}><DataTable rows={existing.data.chains} rowKey={(r: any) => r.id} searchable={false} pageSize={5}
                columns={[{ key: 'id', header: 'Chain', mono: true, render: (r: any) => String(r.id).slice(0, 8) }, { key: 'status', header: 'Status', render: (r: any) => <StatusChip status={r.status} /> }, { key: 'createdAt', header: 'Started', render: (r: any) => ago(r.createdAt) }]} /></Box>
            </Section>
          </Grid>
        )}
      </Grid>
      <JsonEditorDialog open={editAction !== null} title="Action parameters" initial={editAction !== null ? (def.actions[editAction]?.params ?? {}) : {}} onClose={() => setEditAction(null)}
        onSave={(v) => { set({ actions: def.actions.map((x: any, j: number) => (j === editAction ? { ...x, params: v } : x)) }); setEditAction(null); }} />
    </>
  );
}
