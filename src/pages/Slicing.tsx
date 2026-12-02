import CallSplit from '@mui/icons-material/CallSplit';
import { Box, Button, Grid, LinearProgress, Stack, Tab, Tabs, Typography } from '@mui/material';
import { useState } from 'react';
import { api } from '../api/client';
import { useAction, useApi } from '../api/hooks';
import { useAuth } from '../auth/AuthContext';
import { DataTable } from '../components/DataTable';
import { StatusChip } from '../components/StatusChip';
import { ErrorBox, KV, PageHeader, Section, ago } from '../components/ui';
import { brand } from '../theme';
import SliceSchedule from './SliceSchedule';

export default function Slicing() {
  const { canWrite } = useAuth();
  const { run, busy } = useAction();
  const slices = useApi<any[]>('/smo/slices', { poll: 15_000 });
  const orders = useApi<any[]>('/smo/service-orders', { poll: 15_000 });
  const [tab, setTab] = useState(0);

  return (
    <>
      <PageHeader title="Network slicing" subtitle="NSSMF view of RAN, transport and core sub-slices with live SLA compliance, plus the service orders that activate and deactivate them (TMF641 compatible)." icon={<CallSplit />} />
      <ErrorBox error={slices.error} onRetry={slices.reload} />
      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2.5 }}><Tab label="Slices" /><Tab label="Schedule and progress" /><Tab label="Service orders" /></Tabs>
      {tab === 0 && (
        <Grid container spacing={2.5}>
          {(slices.data ?? []).map((s) => {
            const sla = s.slaCompliance ?? 0;
            return (
              <Grid item xs={12} lg={6} xl={4} key={s.id}>
                <Section title={s.name} subtitle={`S-NSSAI ${s.snssai} · ${s.serviceType}`} actions={<StatusChip status={s.status} />}>
                  <Stack spacing={2}>
                    <Box>
                      <Stack direction="row" justifyContent="space-between"><Typography variant="caption" color="text.secondary">SLA compliance</Typography><Typography variant="caption" sx={{ fontWeight: 800 }}>{sla}%</Typography></Stack>
                      <LinearProgress variant="determinate" value={Math.min(100, sla)} sx={{ height: 9, borderRadius: 5, '& .MuiLinearProgress-bar': { bgcolor: sla >= 99 ? brand.green : sla >= 95 ? brand.orange : brand.red } }} />
                    </Box>
                    <KV cols={2} items={[['Latency', `${s.currentKpis?.latencyMs ?? '-'} ms (max ${s.sla?.maxLatencyMs ?? '-'})`], ['Throughput', `${s.currentKpis?.throughputMbps ?? '-'} Mbps (min ${s.sla?.minThroughputMbps ?? '-'})`], ['RAN sub-slice', `${(s.ranSubnet?.cells ?? []).length} cell(s), PRB quota ${s.ranSubnet?.prbQuotaPct ?? '-'}%`], ['Transport', `VLAN ${s.transportSubnet?.vlan ?? '-'}, ${s.transportSubnet?.bandwidthMbps ?? '-'} Mbps`], ['Core', s.coreSubnet?.upf ?? '-'], ['Availability SLA', `${s.sla?.availabilityPct ?? '-'}%`]]} />
                    {canWrite && <Box>{s.status === 'ACTIVE' ? <Button size="small" color="warning" disabled={busy !== null} onClick={() => run('d', () => api.post(`/smo/slices/${s.id}/deactivate`), { success: `${s.name} deactivated`, then: () => { slices.reload(); orders.reload(); } })}>Deactivate</Button> : <Button size="small" variant="contained" disabled={busy !== null} onClick={() => run('a', () => api.post(`/smo/slices/${s.id}/activate`), { success: `${s.name} activated`, then: () => { slices.reload(); orders.reload(); } })}>Activate</Button>}</Box>}
                  </Stack>
                </Section>
              </Grid>
            );
          })}
        </Grid>
      )}
      {tab === 1 && <SliceSchedule slices={slices.data ?? []} />}
      {tab === 2 && <Section noPad><Box sx={{ p: 2 }}><DataTable rows={orders.data} loading={orders.loading} rowKey={(r) => r.id} empty={{ title: 'No service orders' }} columns={[{ key: 'orderNo', header: 'Order', mono: true }, { key: 'orderType', header: 'Type' }, { key: 'slice', header: 'Slice', value: (r) => r.slice?.name ?? '-' }, { key: 'state', header: 'State', render: (r) => <StatusChip status={r.state} /> }, { key: 'requestedBy', header: 'Requested by' }, { key: 'createdAt', header: 'Created', render: (r) => ago(r.createdAt) }]} /></Box></Section>}
    </>
  );
}
