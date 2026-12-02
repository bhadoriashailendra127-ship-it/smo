import Science from '@mui/icons-material/Science';
import { Button, Chip, Grid, Stack, Tab, Tabs, TextField, Typography } from '@mui/material';
import { useState } from 'react';
import { api } from '../api/client';
import { useAction, useApi } from '../api/hooks';
import { useAuth } from '../auth/AuthContext';
import { useConfirm } from '../components/ConfirmDialog';
import { DataTable } from '../components/DataTable';
import { Gauge } from '../components/Charts';
import { StatusChip } from '../components/StatusChip';
import { ErrorBox, Hint, PageHeader, Section, Stat, SyntheticBadge, ago, num } from '../components/ui';
import { brand } from '../theme';

export default function Aion() {
  const { canWrite } = useAuth();
  const confirm = useConfirm();
  const { run, busy } = useAction();
  const models = useApi<any[]>('/smo/aion/models', { poll: 30000 });
  const fg = useApi<any[]>('/smo/aion/feature-groups');
  const jobs = useApi<any[]>('/smo/aion/training-jobs');
  const [tab, setTab] = useState(0);
  const [dataset, setDataset] = useState('feature-store://cell-kpi-15m');
  const m = models.data ?? [];
  const reload = () => { models.reload(); jobs.reload(); };
  const drifting = m.filter((x) => (x.metrics?.driftScore ?? 0) > 0.2 || x.status === 'DRIFT_DETECTED').length;

  return (
    <>
      <PageHeader title="AION: AI/ML model management" subtitle="Models, feature groups and training jobs behind the AI-native use cases. Deployment targets, drift scores and training results here are simulated; no real model is trained or served." icon={<Science />} actions={<SyntheticBadge />} />
      <ErrorBox error={models.error ?? fg.error ?? jobs.error} onRetry={() => { models.reload(); fg.reload(); jobs.reload(); }} />
      <Grid container spacing={2} sx={{ mb: 2.5 }}>
        {[['Models', m.length, brand.navy], ['Deployed', m.filter((x) => x.status === 'DEPLOYED').length, brand.green], ['Drifting', drifting, brand.orange], ['Feature groups', fg.data?.length ?? 0, brand.violet], ['Training jobs', jobs.data?.length ?? 0, brand.blue]].map(([l, v, c]) => <Grid item xs={6} md={2.4 as any} key={l as string}><Section dense sx={{ borderTop: `3px solid ${c}` }}><Stat label={l as string} value={v as number} color={c as string} /></Section></Grid>)}
      </Grid>
      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2.5 }}><Tab label="Models" /><Tab label="Feature groups" /><Tab label="Training jobs" /></Tabs>
      {tab === 0 && (
        <Section title="Model registry" noPad>
          <DataTable rows={models.data} loading={models.loading} rowKey={(r) => r.id} defaultSort={{ key: 'name', dir: 'asc' }}
            columns={[{ key: 'name', header: 'Model' }, { key: 'version', header: 'Version', mono: true }, { key: 'modelType', header: 'Type' }, { key: 'framework', header: 'Framework' }, { key: 'status', header: 'Status', render: (r) => <StatusChip status={r.status} /> },
              { key: 'auc', header: 'Quality', value: (r) => r.metrics?.auc ?? r.metrics?.r2 ?? '', render: (r) => (r.metrics?.auc ?? r.metrics?.r2) !== undefined ? <Chip size="small" variant="outlined" label={`${r.metrics?.auc !== undefined ? 'AUC' : 'R2'} ${r.metrics?.auc ?? r.metrics?.r2}`} /> : '-' },
              { key: 'drift', header: 'Drift', value: (r) => r.metrics?.driftScore ?? 0, render: (r) => <Gauge value={Math.round((r.metrics?.driftScore ?? 0) * 100)} size={44} warn={20} crit={35} /> },
              { key: 'deployedTarget', header: 'Target', render: (r) => r.deployedTarget ?? '-' },
              { key: 'act', header: '', sortable: false, render: (r) => canWrite ? (
                <Stack direction="row" spacing={0.5}>
                  {r.status !== 'DEPLOYED' && r.status !== 'RETIRED' && <Button size="small" disabled={busy !== null} onClick={() => run('d', () => api.post(`/smo/aion/models/${r.id}/deploy`, {}), { success: 'Model deployed', then: reload })}>Deploy</Button>}
                  {r.status !== 'RETIRED' && <Button size="small" color="warning" disabled={busy !== null} onClick={async () => { if (await confirm({ title: `Retire ${r.name}?`, body: 'Use cases that depend on this model will stop using it.', confirmLabel: 'Retire', danger: true })) await run('r', () => api.post(`/smo/aion/models/${r.id}/retire`, {}), { success: 'Model retired', then: reload }); }}>Retire</Button>}
                  <Button size="small" disabled={busy !== null} onClick={() => run('t', () => api.post('/smo/aion/training-jobs', { modelId: r.id, datasetRef: dataset }), { success: 'Simulated training finished', then: reload })}>Train</Button>
                </Stack>) : null }]} />
        </Section>
      )}
      {tab === 1 && (
        <Section title="Feature groups" subtitle="Curated PM and CM features that models consume" noPad>
          <DataTable rows={fg.data} loading={fg.loading} rowKey={(r) => r.id}
            columns={[{ key: 'name', header: 'Feature group' }, { key: 'entity', header: 'Entity' }, { key: 'source', header: 'Source', mono: true }, { key: 'featureCount', header: 'Features', align: 'right' }, { key: 'rowCount', header: 'Rows', align: 'right', render: (r) => num(r.rowCount) }, { key: 'freshnessSec', header: 'Freshness', align: 'right', render: (r) => `${r.freshnessSec}s` }]} />
        </Section>
      )}
      {tab === 2 && (
        <Stack spacing={2}>
          <Hint>Training is simulated: pressing Train on a model creates a finished job with plausible metrics so the full model lifecycle can be shown. Dataset reference:</Hint>
          <TextField size="small" label="Dataset reference" value={dataset} onChange={(e) => setDataset(e.target.value)} sx={{ maxWidth: 420 }} />
          <Section title="Training jobs" noPad>
            <DataTable rows={jobs.data} loading={jobs.loading} rowKey={(r) => r.id} defaultSort={{ key: 'createdAt', dir: 'desc' }}
              columns={[{ key: 'model', header: 'Model', value: (r) => `${r.model?.name} ${r.model?.version}`, render: (r) => <Typography variant="body2">{r.model?.name} <Typography component="span" variant="caption" color="text.secondary">{r.model?.version}</Typography></Typography> }, { key: 'status', header: 'Status', render: (r) => <StatusChip status={r.status} /> }, { key: 'datasetRef', header: 'Dataset', mono: true }, { key: 'progress', header: 'Progress', align: 'right', render: (r) => `${r.progress}%` }, { key: 'metrics', header: 'Result', value: (r) => JSON.stringify(r.metrics ?? {}), render: (r) => <Typography variant="caption" sx={{ fontFamily: 'monospace' }}>{Object.entries(r.metrics ?? {}).filter(([k]) => k !== 'note').map(([k, v]) => `${k}=${v}`).join('  ')}</Typography> }, { key: 'createdAt', header: 'Created', render: (r) => ago(r.createdAt) }]} />
          </Section>
        </Stack>
      )}
    </>
  );
}
