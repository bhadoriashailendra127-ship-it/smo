import Key from '@mui/icons-material/Key';
import Memory from '@mui/icons-material/Memory';
import { Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, Grid, Stack, Tab, Tabs, Typography } from '@mui/material';
import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../api/client';
import { useAction, useApi } from '../api/hooks';
import { useAuth } from '../auth/AuthContext';
import { LineChart, SERIES_COLORS, type Series } from '../components/Charts';
import { DataTable } from '../components/DataTable';
import { EventTimeline } from '../components/EventTimeline';
import { CodeBlock, JsonView } from '../components/JsonViewer';
import { LifecycleStepper } from '../components/LifecycleStepper';
import { ActionBar, useInstanceActions } from '../components/RappActions';
import { StatusChip } from '../components/StatusChip';
import { EmptyState, ErrorBox, Hint, KV, Loading, PageHeader, Section, Stat, SyntheticBadge, fmtTime } from '../components/ui';

const TABS = ['Overview', 'Resources', 'Configuration', 'Metrics', 'Logs', 'Events'] as const;

export default function InstanceDetail() {
  const { id = '' } = useParams();
  const nav = useNavigate();
  const { canWrite } = useAuth();
  const inst = useApi<any>(`/smo/rapp-instances/${id}`, { poll: 8_000 });
  const phases = useApi<any[]>('/smo/lifecycle/phases');
  const [tab, setTab] = useState<(typeof TABS)[number]>('Overview');
  const events = useApi<any[]>(tab === 'Events' ? `/smo/rapp-instances/${id}/events` : null, { poll: 8_000 });
  const metrics = useApi<any[]>(tab === 'Metrics' ? `/smo/rapp-instances/${id}/metrics` : null);
  const logs = useApi<any>(tab === 'Logs' ? `/smo/rapp-instances/${id}/logs` : null, { poll: 8_000 });
  const ia = useInstanceActions(() => { inst.reload(); events.reload(); });
  const { run } = useAction();
  const [secret, setSecret] = useState<any>(null);
  const i = inst.data;

  const series: Series[] = useMemo(() => {
    const by = new Map<string, Series>();
    (metrics.data ?? []).forEach((m: any) => {
      let s = by.get(m.metricName);
      if (!s) { s = { name: m.metricName, color: SERIES_COLORS[by.size % SERIES_COLORS.length], points: [] }; by.set(m.metricName, s); }
      s.points.push({ t: new Date(m.sampledAt).getTime(), v: m.metricValue });
    });
    return [...by.values()];
  }, [metrics.data]);

  if (inst.error && !i) return <><PageHeader title="Instance" icon={<Memory />} /><ErrorBox error={inst.error} onRetry={inst.reload} /><Button onClick={() => nav('/instances')}>Back to instances</Button></>;
  if (!i) return <><PageHeader title="Instance" icon={<Memory />} /><Loading rows={6} /></>;
  const registered = (i.r1Registrations ?? []).length > 0;

  return (
    <>
      <PageHeader title={i.displayName ?? i.name} icon={<Memory />} badge={<StatusChip status={i.status} />}
        subtitle={<>{i.name} · <a style={{ color: 'inherit' }} href={`/catalog/${i.package.id}`} onClick={(e) => { e.preventDefault(); nav(`/catalog/${i.package.id}`); }}>{i.package.displayName} {i.package.version}</a> · {i.nearRtRic?.name ?? 'no Near-RT RIC pinned'}</>}
        actions={<><Button onClick={() => nav('/instances')}>Instances</Button><Button variant="outlined" startIcon={<Key />} disabled={!canWrite || !registered} onClick={async () => { const r = await run('creds', () => api.post<any>(`/smo/rapp-instances/${i.id}/r1-credentials`)); if (r) setSecret(r); }}>Issue R1 credentials</Button></>} />
      <Section sx={{ mb: 2.5 }}>
        <LifecycleStepper phases={phases.data ?? []} active={i.phaseIndex} failed={i.status === 'FAILED'} />
        <Box sx={{ mt: 2 }}><ActionBar actions={i.actions} busy={ia.busy} onRun={(a) => ia.exec(i, a)} size="medium" /></Box>
        {i.status === 'DEGRADED' && <Hint severity="warning" sx={{ mt: 2 }}>Running in a degraded state - one or more A1 policies conflict with another rApp or were blocked by the digital-twin trust gate. See Resources and the Governance page.</Hint>}
      </Section>
      <Tabs value={tab} onChange={(_, v) => setTab(v)} variant="scrollable" scrollButtons="auto" sx={{ mb: 2.5 }}>{TABS.map((t) => <Tab key={t} value={t} label={t} />)}</Tabs>

      {tab === 'Overview' && (
        <Grid container spacing={2.5}>
          <Grid item xs={12} md={8}>
            <Section title="Instance">
              <KV cols={3} items={[['Status', <StatusChip status={i.status} />], ['Health', <StatusChip status={i.health} />], ['Replicas', i.replicas], ['Version', i.currentVersion ?? '-'], ['Created by', i.createdBy], ['Created', fmtTime(i.createdAt)], ['Deployed', fmtTime(i.deployedAt)], ['Started', fmtTime(i.startedAt)], ['Stopped', fmtTime(i.stoppedAt)]]} />
              <Box sx={{ mt: 2.5 }}><Typography variant="overline" color="text.secondary">Target scope</Typography><Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap sx={{ mt: 0.5 }}>{(i.targetScope?.cells ?? []).length ? i.targetScope.cells.map((c: string) => <Chip key={c} size="small" label={c} variant="outlined" />) : <Typography variant="body2" color="text.secondary">All cells in the Near-RT RIC</Typography>}</Stack></Box>
            </Section>
          </Grid>
          <Grid item xs={12} md={4}>
            <Section title="Wired resources" subtitle="Created at deployment">
              <Grid container spacing={2}>
                {[['A1 policies', i.a1Policies], ['DME jobs', i.dmeJobs], ['SME APIs', i.smeApis], ['ACM instances', i.acmInstances], ['R1 registrations', i.r1Registrations], ['R1 services', i.r1Produced]].map(([l, v]) => <Grid item xs={6} key={String(l)}><Stat label={String(l)} value={(v as any[]).length} /></Grid>)}
              </Grid>
            </Section>
          </Grid>
        </Grid>
      )}

      {tab === 'Resources' && (
        <Stack spacing={2.5}>
          <Section title="A1 policies" subtitle="Intent pushed to the Near-RT RIC"><DataTable searchable={false} rows={i.a1Policies} rowKey={(r: any) => r.id} empty={{ title: 'No A1 policies' }} columns={[{ key: 'name', header: 'Policy' }, { key: 'type', header: 'Type', value: (r: any) => r.policyType?.name ?? r.policyType?.policyTypeId }, { key: 'status', header: 'Status', render: (r: any) => <StatusChip status={r.status} /> }, { key: 'enf', header: 'Enforcement', value: (r: any) => r.enforcementStatus?.message ?? '-' }, { key: 'opa', header: 'OPA', value: (r: any) => String(r.enforcementStatus?.opa ?? '-') }]} /></Section>
          <Section title="DME data jobs"><DataTable searchable={false} rows={i.dmeJobs} rowKey={(r: any) => r.id} empty={{ title: 'No DME jobs' }} columns={[{ key: 'name', header: 'Job' }, { key: 'type', header: 'Information type', value: (r: any) => r.informationType?.name }, { key: 'status', header: 'Status', render: (r: any) => <StatusChip status={r.status} /> }, { key: 'lastDeliveredAt', header: 'Last delivery', value: (r: any) => fmtTime(r.lastDeliveredAt) }]} /></Section>
          <Section title="SME service APIs and invokers"><DataTable searchable={false} rows={[...i.smeApis.map((a: any) => ({ ...a, kind: 'API provider' })), ...i.smeInvokers.map((a: any) => ({ ...a, kind: 'API invoker' }))]} rowKey={(r: any) => r.id} empty={{ title: 'No SME resources' }} columns={[{ key: 'name', header: 'Name' }, { key: 'kind', header: 'Kind' }, { key: 'status', header: 'Status', render: (r: any) => <StatusChip status={r.status} /> }, { key: 'detail', header: 'Detail', value: (r: any) => r.endpoint ?? (r.allowedApis ?? []).join(', ') }]} /></Section>
          <Section title="ACM compositions"><DataTable searchable={false} rows={i.acmInstances} rowKey={(r: any) => r.id} empty={{ title: 'No ACM instances' }} columns={[{ key: 'name', header: 'Name' }, { key: 'composition', header: 'Composition', value: (r: any) => `${r.composition?.name ?? ''} ${r.composition?.version ?? ''}` }, { key: 'status', header: 'Status', render: (r: any) => <StatusChip status={r.status} /> }, { key: 'participants', header: 'Participants', value: (r: any) => (r.participants ?? []).map((p: any) => `${p.name}:${p.state}`).join(', ') }]} /></Section>
          <Section title="R1 registrations and produced services"><DataTable searchable={false} rows={[...i.r1Registrations.map((r: any) => ({ id: r.id, name: r.clientId, kind: 'Registration', status: r.status, detail: (r.scopes ?? []).join(' ') })), ...i.r1Produced.map((r: any) => ({ id: r.id, name: r.name, kind: 'Service', status: r.status, detail: r.endpoint }))]} rowKey={(r: any) => r.id} empty={{ title: 'No R1 resources' }} columns={[{ key: 'name', header: 'Name' }, { key: 'kind', header: 'Kind' }, { key: 'status', header: 'Status', render: (r: any) => <StatusChip status={r.status} /> }, { key: 'detail', header: 'Detail' }]} /></Section>
        </Stack>
      )}

      {tab === 'Configuration' && (
        <Grid container spacing={2.5}>
          <Grid item xs={12} md={7}>
            <Section title="Active runtime configuration" subtitle={i.runtimeConfig?.revision ? `Revision ${i.runtimeConfig.revision} · applied ${fmtTime(i.runtimeConfig.appliedAt)} by ${i.runtimeConfig.appliedBy}` : 'Not deployed yet'} actions={<><Button size="small" disabled={!canWrite} onClick={() => ia.exec(i, 'update-config')}>Edit</Button><Button size="small" color="warning" disabled={!canWrite || !(i.runtimeConfig?.history ?? []).length} onClick={() => ia.exec(i, 'rollback')}>Roll back</Button></>}>
              <JsonView value={i.runtimeConfig?.config ?? i.instanceConfig ?? {}} />
              {i.runtimeConfig?.comment && <Typography variant="caption" color="text.secondary">Comment: {i.runtimeConfig.comment}</Typography>}
            </Section>
          </Grid>
          <Grid item xs={12} md={5}>
            <Section title="Revision history" subtitle="Last 10 revisions">
              <DataTable searchable={false} rows={[...(i.runtimeConfig?.history ?? [])].reverse()} rowKey={(r: any) => String(r.revision)} empty={{ title: 'No revisions yet' }} columns={[{ key: 'revision', header: 'Rev', width: 60 }, { key: 'appliedAt', header: 'Applied', render: (r: any) => fmtTime(r.appliedAt) }, { key: 'appliedBy', header: 'By' }]} />
            </Section>
          </Grid>
          <Grid item xs={12}><Section title="Base instance configuration" subtitle="Defined at creation"><JsonView value={i.instanceConfig ?? {}} maxHeight={240} /></Section></Grid>
        </Grid>
      )}

      {tab === 'Metrics' && (
        <Section title="Runtime telemetry" subtitle="Last 6 hours" actions={<SyntheticBadge />}>
          {!metrics.data ? <Loading /> : series.length ? <LineChart series={series} height={280} fill={false} /> : <EmptyState title="No telemetry for this instance" hint="Telemetry is generated while an instance is running. Deploy it, or use Settings > Simulation to generate data." />}
        </Section>
      )}

      {tab === 'Logs' && (
        <Section title="Instance log" subtitle="Lifecycle events plus a simulated heartbeat" actions={<SyntheticBadge label="Simulated runtime" />}>
          {!logs.data ? <Loading /> : <CodeBlock text={logs.data.lines.join('\n') || 'No log lines yet.'} maxHeight={460} />}
        </Section>
      )}

      {tab === 'Events' && (
        <Section title="Lifecycle events"><EventTimeline items={(events.data ?? []).map((e: any) => ({ id: e.id, at: e.createdAt, title: e.eventType.replace(/_/g, ' '), message: e.message, status: e.toStatus, actor: e.createdBy }))} empty="No events yet." /></Section>
      )}

      {ia.dialogs}
      <Dialog open={!!secret} onClose={() => setSecret(null)} maxWidth="sm" fullWidth>
        <DialogTitle>R1 client credentials</DialogTitle>
        <DialogContent>
          <Hint severity="warning" title="Copy the secret now">It is shown only once. The SMO stores a hash, not the secret.</Hint>
          <Box sx={{ mt: 2 }}><KV cols={1} mono items={[['Client id', secret?.clientId], ['Client secret', secret?.clientSecret], ['Token URL', secret?.tokenUrl], ['Scopes', (secret?.scopes ?? []).join(' ')]]} /></Box>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}><Button onClick={() => { void navigator.clipboard?.writeText(secret?.clientSecret ?? ''); }}>Copy secret</Button><Button variant="contained" onClick={() => setSecret(null)}>I have saved it</Button></DialogActions>
      </Dialog>
    </>
  );
}
