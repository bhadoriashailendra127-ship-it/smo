import Storage from '@mui/icons-material/Storage';
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack, Tab, Tabs, TextField } from '@mui/material';
import { useState } from 'react';
import { api } from '../api/client';
import { useAction, useApi } from '../api/hooks';
import { useAuth } from '../auth/AuthContext';
import { DataTable } from '../components/DataTable';
import { useConfirm } from '../components/ConfirmDialog';
import { StatusChip } from '../components/StatusChip';
import { ErrorBox, Hint, PageHeader, Section, ago } from '../components/ui';

const TABS = ['Jobs', 'Information types', 'Offers', 'Producers', 'Consumers', 'Requests'] as const;

export default function Dme() {
  const { canWrite } = useAuth();
  const { run, busy } = useAction();
  const confirm = useConfirm();
  const [tab, setTab] = useState<(typeof TABS)[number]>('Jobs');
  const jobs = useApi<any[]>('/smo/dme/jobs', { poll: 12_000 });
  const types = useApi<any[]>('/smo/dme/types');
  const offers = useApi<any[]>(tab === 'Offers' ? '/smo/dme/offers' : null);
  const producers = useApi<any[]>(tab === 'Producers' ? '/smo/dme/producers' : null);
  const consumers = useApi<any[]>(tab === 'Consumers' ? '/smo/dme/consumers' : null);
  const requests = useApi<any[]>(tab === 'Requests' ? '/smo/dme/requests' : null);
  const [create, setCreate] = useState(false);
  const [name, setName] = useState('');
  const [typeId, setTypeId] = useState('');
  const [params, setParams] = useState('{\n  "kpis": ["PRB_UTILIZATION", "THROUGHPUT"]\n}');
  const [err, setErr] = useState<string | null>(null);

  const job = (j: any, a: 'enable' | 'pause' | 'delete') => run(a, async () => { if (a === 'delete') { if (!(await confirm({ title: `Delete job ${j.name}?`, confirmLabel: 'Delete', danger: true }))) return null; return api.del(`/smo/dme/jobs/${j.id}`); } return api.post(`/smo/dme/jobs/${j.id}/${a}`); }, { success: `Job ${a}d`, then: jobs.reload });

  return (
    <>
      <PageHeader title="Data management and exposure" subtitle="DME connects data producers to rApp consumers through information types, offers and jobs - the data plane of the R1 interface." icon={<Storage />}
        actions={<Button variant="contained" disabled={!canWrite} onClick={() => setCreate(true)}>New information job</Button>} />
      <ErrorBox error={jobs.error} onRetry={jobs.reload} />
      <Tabs value={tab} onChange={(_, v) => setTab(v)} variant="scrollable" scrollButtons="auto" sx={{ mb: 2.5 }}>{TABS.map((t) => <Tab key={t} value={t} label={t} />)}</Tabs>
      <Section noPad><Box sx={{ p: 2 }}>
        {tab === 'Jobs' && <DataTable rows={jobs.data} loading={jobs.loading} rowKey={(r) => r.id} searchPlaceholder="Search jobs..." empty={{ title: 'No information jobs' }}
          columns={[{ key: 'name', header: 'Job' }, { key: 'type', header: 'Information type', value: (r) => r.informationType?.name ?? '-' }, { key: 'consumer', header: 'Consumer', value: (r) => r.consumer?.name ?? r.rappInstance?.name ?? '-' }, { key: 'producer', header: 'Producer', value: (r) => r.producer?.name ?? '-' }, { key: 'status', header: 'Status', render: (r) => <StatusChip status={r.status} /> }, { key: 'last', header: 'Last delivery', value: (r) => r.lastDeliveredAt, render: (r) => ago(r.lastDeliveredAt) },
            { key: 'act', header: '', sortable: false, render: (r) => canWrite && r.status !== 'DELETED' ? <Stack direction="row" spacing={0.5}>{r.status === 'ENABLED' ? <Button size="small" disabled={busy !== null} onClick={() => job(r, 'pause')}>Pause</Button> : <Button size="small" disabled={busy !== null} onClick={() => job(r, 'enable')}>Enable</Button>}<Button size="small" color="error" disabled={busy !== null} onClick={() => job(r, 'delete')}>Delete</Button></Stack> : null }]} />}
        {tab === 'Information types' && <DataTable rows={types.data} loading={types.loading} rowKey={(r) => r.id} columns={[{ key: 'name', header: 'Type' }, { key: 'version', header: 'Version', width: 90 }, { key: 'description', header: 'Description' }, { key: 'schema', header: 'Schema', sortable: false, render: (r) => <code style={{ fontSize: 12 }}>{JSON.stringify(r.schema).slice(0, 90)}</code> }]} />}
        {tab === 'Offers' && <DataTable rows={offers.data} loading={offers.loading} rowKey={(r) => r.id} columns={[{ key: 'name', header: 'Offer' }, { key: 'type', header: 'Information type', value: (r) => r.informationType?.name }, { key: 'producer', header: 'Producer', value: (r) => r.producer?.name }, { key: 'status', header: 'Status', render: (r) => <StatusChip status={r.status} /> }, { key: 'granularity', header: 'Granularity', value: (r) => r.offerParameters?.granularity ?? '-' }]} />}
        {tab === 'Producers' && <DataTable rows={producers.data} loading={producers.loading} rowKey={(r) => r.id} columns={[{ key: 'name', header: 'Producer' }, { key: 'endpoint', header: 'Endpoint', mono: true }, { key: 'types', header: 'Supported types', value: (r) => (r.supportedTypeIds ?? []).length }, { key: 'status', header: 'Status', render: (r) => <StatusChip status={r.status} /> }]} />}
        {tab === 'Consumers' && <DataTable rows={consumers.data} loading={consumers.loading} rowKey={(r) => r.id} columns={[{ key: 'name', header: 'Consumer' }, { key: 'rapp', header: 'rApp instance', value: (r) => r.rappInstance?.name ?? '-' }, { key: 'endpoint', header: 'Endpoint', mono: true }, { key: 'status', header: 'Status', render: (r) => <StatusChip status={r.status} /> }]} />}
        {tab === 'Requests' && <DataTable rows={requests.data} loading={requests.loading} rowKey={(r) => r.id} empty={{ title: 'No one-off data requests', hint: 'rApps create these through POST /api/r1/v1/dme/requests.' }} columns={[{ key: 'id', header: 'Request', mono: true }, { key: 'type', header: 'Information type', value: (r) => r.informationType?.name }, { key: 'status', header: 'Status', render: (r) => <StatusChip status={r.status} /> }, { key: 'createdAt', header: 'Created', render: (r) => ago(r.createdAt) }]} />}
      </Box></Section>
      {tab === 'Jobs' && <Box sx={{ mt: 2 }}><Hint>An information job is a subscription: the producer pushes data of one information type to the consumer's delivery endpoint.</Hint></Box>}

      <Dialog open={create} onClose={() => setCreate(false)} maxWidth="sm" fullWidth>
        <DialogTitle>New information job</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField label="Job name" value={name} onChange={(e) => setName(e.target.value)} />
            <TextField select label="Information type" value={typeId} onChange={(e) => setTypeId(e.target.value)}>{(types.data ?? []).map((t) => <MenuItem key={t.id} value={t.id}>{t.name}</MenuItem>)}</TextField>
            <TextField label="Job parameters (JSON)" multiline minRows={4} value={params} onChange={(e) => { setParams(e.target.value); setErr(null); }} error={!!err} helperText={err} InputProps={{ sx: { fontFamily: 'ui-monospace, Menlo, monospace', fontSize: 13 } }} />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}><Button onClick={() => setCreate(false)}>Cancel</Button><Button variant="contained" disabled={!name.trim() || !typeId || busy !== null} onClick={async () => {
          let p: any; try { p = JSON.parse(params); } catch (e) { setErr((e as Error).message); return; }
          const r = await run('create', () => api.post('/smo/dme/jobs', { name: name.trim(), informationTypeId: typeId, jobParameters: p, status: 'ENABLED' }), { success: 'Job created', then: jobs.reload });
          if (r) { setCreate(false); setName(''); }
        }}>Create</Button></DialogActions>
      </Dialog>
    </>
  );
}
