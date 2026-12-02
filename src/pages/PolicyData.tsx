import Policy from '@mui/icons-material/Policy';
import { Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, Grid, MenuItem, Stack, Tab, Tabs, TextField, Typography } from '@mui/material';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../api/client';
import { useAction, useApi } from '../api/hooks';
import { useAuth } from '../auth/AuthContext';
import { DataTable } from '../components/DataTable';
import { JsonEditorDialog, JsonView } from '../components/JsonViewer';
import { IfaceChip } from '../components/Microservice';
import { StatusChip } from '../components/StatusChip';
import { ErrorBox, Hint, PageHeader, Section, Stat, SyntheticBadge, ago, fmtTime, num } from '../components/ui';
import { brand } from '../theme';

const TABS = [
  { key: 'pmi', label: 'Policy management (PMI)' },
  { key: 'a1-ei', label: 'A1 enrichment information' },
  { key: 'data-layer', label: 'Data layer' },
];

export default function PolicyData() {
  const { tab = 'pmi' } = useParams();
  const nav = useNavigate();
  const current = TABS.some((t) => t.key === tab) ? tab : 'pmi';
  return (
    <>
      <PageHeader title="Policy and data" subtitle="Versioned policy sets with provisioning and rollback, A1 enrichment information from the SMO to the Near-RT RIC, and the data layer that feeds analytics and rApps." icon={<Policy />} badge={<IfaceChip name="A1" />} actions={<SyntheticBadge />} />
      <Tabs value={current} onChange={(_, v) => nav(v === 'pmi' ? '/policy-data' : `/policy-data/${v}`)} variant="scrollable" scrollButtons="auto" sx={{ mb: 2.5 }}>
        {TABS.map((t) => <Tab key={t.key} value={t.key} label={t.label} />)}
      </Tabs>
      {current === 'pmi' && <Pmi />}
      {current === 'a1-ei' && <A1Ei />}
      {current === 'data-layer' && <DataLayer />}
    </>
  );
}

function Pmi() {
  const { canWrite } = useAuth();
  const { run, busy } = useAction();
  const sets = useApi<any[]>('/smo/pmi/sets', { poll: 15000 });
  const [sel, setSel] = useState<string | null>(null);
  const detail = useApi<any>(sel ? `/smo/pmi/sets/${sel}` : null);
  const [prov, setProv] = useState(false);
  const [create, setCreate] = useState(false);
  const [nf, setNf] = useState({ name: '', domain: 'A1', description: '' });
  const refresh = () => { sets.reload(); detail.reload(); };
  return (
    <Stack spacing={2.5}>
      <ErrorBox error={sets.error} onRetry={sets.reload} />
      <Hint>A policy set holds the content that governs a domain (A1, CM, slice, energy, security). Each provisioning creates a new numbered revision; rolling back creates a new revision with the old content, so the history is never rewritten.</Hint>
      <Grid container spacing={2.5}>
        <Grid item xs={12} lg={6}>
          <Section title="Policy sets" noPad actions={canWrite ? <Button size="small" variant="contained" onClick={() => setCreate(true)}>New set</Button> : undefined}>
            <Box sx={{ p: 2 }}>
              <DataTable rows={sets.data} loading={sets.loading} rowKey={(r) => r.id} onRowClick={(r) => setSel(r.id)} selectedKey={sel}
                columns={[{ key: 'name', header: 'Set' }, { key: 'domain', header: 'Domain' }, { key: 'currentRevision', header: 'Revision', render: (r) => `r${r.currentRevision}`, align: 'right' }, { key: 'status', header: 'Status', render: (r) => <StatusChip status={r.status} /> }, { key: 'updatedAt', header: 'Updated', render: (r) => ago(r.updatedAt) }]} />
            </Box>
          </Section>
        </Grid>
        <Grid item xs={12} lg={6}>
          <Section title={detail.data ? detail.data.name : 'Revision history'} subtitle={detail.data?.description} actions={canWrite && detail.data ? <Button size="small" variant="contained" onClick={() => setProv(true)}>Provision new revision</Button> : undefined}>
            {!detail.data ? <Typography variant="body2" color="text.secondary">Select a policy set to see its revisions.</Typography> : (
              <Stack spacing={1.5}>
                {(detail.data.revisions as any[]).map((r) => (
                  <Box key={r.id} sx={{ p: 1.5, borderRadius: 2, border: (t) => `1px solid ${t.palette.divider}` }}>
                    <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 0.75 }}>
                      <Chip size="small" label={`r${r.revision}`} color={r.status === 'ACTIVE' ? 'primary' : 'default'} />
                      <StatusChip status={r.status} />
                      <Typography variant="caption" color="text.secondary" sx={{ flex: 1 }}>{r.provisionedBy} · {fmtTime(r.provisionedAt)}</Typography>
                      {canWrite && r.status !== 'ACTIVE' && <Button size="small" color="warning" disabled={busy !== null} onClick={() => run('rb', () => api.post(`/smo/pmi/sets/${detail.data.id}/rollback`, { revision: r.revision }), { success: `Rolled back to r${r.revision}`, then: refresh })}>Roll back to this</Button>}
                    </Stack>
                    {r.comment && <Typography variant="body2" sx={{ mb: 0.75 }}>{r.comment}</Typography>}
                    <JsonView value={r.content} maxHeight={140} />
                  </Box>
                ))}
              </Stack>
            )}
          </Section>
        </Grid>
      </Grid>
      <JsonEditorDialog open={prov} title="Provision a new revision" initial={{ content: detail.data?.revisions?.[0]?.content ?? {}, comment: '' }} saveLabel="Provision" onClose={() => setProv(false)}
        onSave={async (v) => { await run('p', () => api.post(`/smo/pmi/sets/${sel}/provision`, { content: v.content ?? {}, comment: v.comment ?? '' }), { success: 'New revision provisioned', then: refresh }); }} />
      <Dialog open={create} onClose={() => setCreate(false)} fullWidth maxWidth="xs">
        <DialogTitle>New policy set</DialogTitle>
        <DialogContent><Stack spacing={2} sx={{ mt: 1 }}>
          <TextField size="small" label="Name" value={nf.name} onChange={(e) => setNf({ ...nf, name: e.target.value })} />
          <TextField select size="small" label="Domain" value={nf.domain} onChange={(e) => setNf({ ...nf, domain: e.target.value })}>{['A1', 'CM', 'SLICE', 'ENERGY', 'SECURITY'].map((d) => <MenuItem key={d} value={d}>{d}</MenuItem>)}</TextField>
          <TextField size="small" label="Description" multiline minRows={2} value={nf.description} onChange={(e) => setNf({ ...nf, description: e.target.value })} />
        </Stack></DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}><Button onClick={() => setCreate(false)}>Cancel</Button><Button variant="contained" disabled={nf.name.length < 3 || busy !== null} onClick={() => run('c', () => api.post('/smo/pmi/sets', nf), { success: 'Policy set created', then: () => { setCreate(false); sets.reload(); } })}>Create</Button></DialogActions>
      </Dialog>
    </Stack>
  );
}

function A1Ei() {
  const { canWrite } = useAuth();
  const { run, busy } = useAction();
  const types = useApi<any[]>('/smo/a1-ei/types', { poll: 15000 });
  const jobs = useApi<any[]>('/smo/a1-ei/jobs', { poll: 8000 });
  const refresh = () => { types.reload(); jobs.reload(); };
  const act = (id: string, a: 'enable' | 'disable' | 'deliver') => run(a + id, () => api.post(`/smo/a1-ei/jobs/${id}/${a}`), { success: a === 'deliver' ? 'Enrichment information delivered' : `Job ${a}d`, then: refresh });
  return (
    <Stack spacing={2.5}>
      <ErrorBox error={types.error ?? jobs.error} onRetry={refresh} />
      <Hint>A1 enrichment information (A1-EI) carries data the SMO produces (forecasts, hints) down to xApps on the Near-RT RIC. A producer registers an information type; a consumer creates a job on it.</Hint>
      <Section title="Information types" noPad><Box sx={{ p: 2 }}>
        <DataTable rows={types.data} loading={types.loading} rowKey={(r) => r.id} columns={[{ key: 'name', header: 'Type' }, { key: 'eiTypeId', header: 'ID', mono: true }, { key: 'producerName', header: 'Producer' }, { key: 'status', header: 'Status', render: (r) => <StatusChip status={r.status} /> }, { key: 'jobs', header: 'Jobs', value: (r) => r._count?.jobs ?? 0, align: 'right' }]} />
      </Box></Section>
      <Section title="Information jobs" noPad><Box sx={{ p: 2 }}>
        <DataTable rows={jobs.data} loading={jobs.loading} rowKey={(r) => r.id} columns={[{ key: 'name', header: 'Job' }, { key: 'type', header: 'Type', value: (r) => r.eiType?.name }, { key: 'consumerName', header: 'Consumer' }, { key: 'status', header: 'Status', render: (r) => <StatusChip status={r.status} /> }, { key: 'deliveredCount', header: 'Delivered', align: 'right', render: (r) => num(r.deliveredCount) }, { key: 'lastDeliveredAt', header: 'Last delivery', render: (r) => (r.lastDeliveredAt ? ago(r.lastDeliveredAt) : '-') },
          { key: 'act', header: '', sortable: false, render: (r) => canWrite ? <Stack direction="row" spacing={0.5}>{r.status === 'ENABLED' ? <><Button size="small" disabled={busy !== null} onClick={() => act(r.id, 'deliver')}>Deliver now</Button><Button size="small" color="warning" disabled={busy !== null} onClick={() => act(r.id, 'disable')}>Disable</Button></> : <Button size="small" variant="contained" disabled={busy !== null} onClick={() => act(r.id, 'enable')}>Enable</Button>}</Stack> : null }]} />
      </Box></Section>
    </Stack>
  );
}

function DataLayer() {
  const { canWrite } = useAuth();
  const { run, busy } = useAction();
  const ov = useApi<{ sources: any[]; pipeline: string[] }>('/smo/data-layer/overview', { poll: 15000 });
  const total = (ov.data?.sources ?? []).reduce((a, s) => a + s.sizeGb, 0);
  return (
    <Stack spacing={2.5}>
      <ErrorBox error={ov.error} onRetry={ov.reload} />
      <Grid container spacing={2.5}>
        <Grid item xs={6} md={3}><Section dense><Stat label="Sources" value={ov.data?.sources.length ?? '-'} /></Section></Grid>
        <Grid item xs={6} md={3}><Section dense><Stat label="Stored (GB)" value={num(total, 0)} /></Section></Grid>
        <Grid item xs={6} md={3}><Section dense><Stat label="Healthy" value={(ov.data?.sources ?? []).filter((s) => s.status === 'HEALTHY').length} color={brand.green} /></Section></Grid>
        <Grid item xs={6} md={3}><Section dense><Stat label="Degraded" value={(ov.data?.sources ?? []).filter((s) => s.status !== 'HEALTHY').length} color={brand.orange} /></Section></Grid>
      </Grid>
      <Section title="Data pipeline">
        <Stack direction="row" flexWrap="wrap" useFlexGap spacing={1} alignItems="center">
          {(ov.data?.pipeline ?? []).map((p, i, a) => (<Stack key={p} direction="row" spacing={1} alignItems="center"><Chip label={p} sx={{ fontWeight: 600 }} color="primary" variant="outlined" />{i < a.length - 1 && <Typography color="text.disabled">&rarr;</Typography>}</Stack>))}
        </Stack>
      </Section>
      <Section title="Sources" subtitle="Planning and physical data, CM / FM / PM stores, feature store, datalake and external lakes" noPad><Box sx={{ p: 2 }}>
        <DataTable rows={ov.data?.sources} loading={ov.loading} rowKey={(r) => r.id} columns={[{ key: 'name', header: 'Source' }, { key: 'kind', header: 'Kind' }, { key: 'owner', header: 'Owner' }, { key: 'format', header: 'Format' }, { key: 'records', header: 'Records', align: 'right', render: (r) => num(r.records) }, { key: 'sizeGb', header: 'GB', align: 'right', render: (r) => num(r.sizeGb, 1) }, { key: 'freshnessMin', header: 'Freshness', render: (r) => `${r.freshnessMin} min` }, { key: 'status', header: 'Status', render: (r) => <StatusChip status={r.status} /> },
          { key: 'act', header: '', sortable: false, render: (r) => canWrite ? <Button size="small" disabled={busy !== null} onClick={() => run('i', () => api.post<any>(`/smo/data-layer/sources/${r.id}/ingest`), { success: (x) => `Ingested ${num(x.added)} records`, then: ov.reload })}>Ingest now</Button> : null }]} />
      </Box></Section>
    </Stack>
  );
}
