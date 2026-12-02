import Business from '@mui/icons-material/Business';
import { Box, Chip, Grid, Stack, Tab, Tabs, Typography } from '@mui/material';
import { useEffect, useState } from 'react';
import { http } from '../api/client';
import { DataTable } from '../components/DataTable';
import { JsonEditorDialog } from '../components/JsonViewer';
import { StatusChip } from '../components/StatusChip';
import { ErrorBox, Hint, PageHeader, Section, Stat, ago } from '../components/ui';
import { brand } from '../theme';

/** TM Forum APIs return plain JSON arrays (no { success, data } envelope), so this page uses the raw client. */
function useTmf(path: string) {
  const [data, setData] = useState<any[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = () => { setError(null); http.get(path).then((r) => setData(Array.isArray(r.data) ? r.data : [])).catch((e) => setError(e?.response?.data?.error ?? e.message)); };
  useEffect(load, [path]);
  return { data, error, reload: load };
}

export default function Tmf() {
  const alarms = useTmf('/tmf-api/alarmManagement/v4/alarm?limit=100');
  const orders = useTmf('/tmf-api/serviceOrdering/v4/serviceOrder');
  const jobs = useTmf('/tmf-api/performanceManagement/v4/measurementCollectionJob');
  const [tab, setTab] = useState(0);
  const [view, setView] = useState<any | null>(null);
  return (
    <>
      <PageHeader title="OSS and BSS coexistence" subtitle="TM Forum open APIs let the existing OSS and BSS keep working while the SMO takes over RAN automation: fault (TMF642), service ordering (TMF641) and performance (TMF628) are exposed on the same data as the console." icon={<Business />} />
      <ErrorBox error={alarms.error ?? orders.error ?? jobs.error} onRetry={() => { alarms.reload(); orders.reload(); jobs.reload(); }} />
      <Grid container spacing={2} sx={{ mb: 2.5 }}>
        {[['Alarms (TMF642)', alarms.data?.length, brand.red], ['Service orders (TMF641)', orders.data?.length, brand.blue], ['Collection jobs (TMF628)', jobs.data?.length, brand.teal]].map(([l, v, c]) => <Grid item xs={12} md={4} key={l as string}><Section dense sx={{ borderTop: `3px solid ${c}` }}><Stat label={l as string} value={(v as number) ?? '-'} color={c as string} /></Section></Grid>)}
      </Grid>
      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2.5 }}><Tab label="Alarm management" /><Tab label="Service ordering" /><Tab label="Performance management" /></Tabs>
      {tab === 0 && <Section title="TMF642 alarms" noPad><Box sx={{ p: 2 }}><DataTable rows={alarms.data} rowKey={(r) => r.id} onRowClick={setView} pageSize={10} columns={[{ key: 'externalAlarmId', header: 'Alarm', mono: true }, { key: 'perceivedSeverity', header: 'Severity', render: (r) => <StatusChip status={r.perceivedSeverity} /> }, { key: 'specificProblem', header: 'Problem', render: (r) => <Typography variant="body2" sx={{ maxWidth: 460 }}>{r.specificProblem}</Typography> }, { key: 'state', header: 'State', render: (r) => <StatusChip status={r.state} /> }, { key: 'sourceSystemId', header: 'Source' }, { key: 'alarmRaisedTime', header: 'Raised', render: (r) => ago(r.alarmRaisedTime) }]} /></Box></Section>}
      {tab === 1 && <Section title="TMF641 service orders" noPad><Box sx={{ p: 2 }}><DataTable rows={orders.data} rowKey={(r) => r.id} onRowClick={setView} columns={[{ key: 'externalId', header: 'Order', mono: true }, { key: 'description', header: 'Description' }, { key: 'state', header: 'State', render: (r) => <StatusChip status={r.state} /> }, { key: 'orderDate', header: 'Ordered', render: (r) => ago(r.orderDate) }]} /></Box></Section>}
      {tab === 2 && <Section title="TMF628 measurement collection jobs" noPad><Box sx={{ p: 2 }}><DataTable rows={jobs.data} rowKey={(r) => r.id} onRowClick={setView} columns={[{ key: 'name', header: 'Job' }, { key: 'granularity', header: 'Granularity' }, { key: 'status', header: 'Status', render: (r) => <StatusChip status={r.status} /> }, { key: 'lastCollected', header: 'Last collected', render: (r) => (r.lastCollected ? ago(r.lastCollected) : '-') }]} /></Box></Section>}
      <Hint sx={{ mt: 2 }}>Base path <Chip size="small" label="/api/tmf-api" sx={{ fontFamily: 'monospace' }} />. Calls need the same bearer token as the console. Alarm acknowledgement (PATCH) and service-order creation (POST) are available on the same resources.</Hint>
      <JsonEditorDialog open={!!view} title="TM Forum resource" initial={view ?? {}} onClose={() => setView(null)} onSave={() => setView(null)} saveLabel="Close" />
      {false && <Stack />}
    </>
  );
}
