import Cloud from '@mui/icons-material/Cloud';
import { Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, Grid, Stack, TextField, Typography } from '@mui/material';
import { useState } from 'react';
import { api } from '../api/client';
import { useAction, useApi } from '../api/hooks';
import { useAuth } from '../auth/AuthContext';
import { Gauge } from '../components/Charts';
import { DataTable } from '../components/DataTable';
import { StatusChip } from '../components/StatusChip';
import { ErrorBox, PageHeader, Section, SyntheticBadge } from '../components/ui';
import { ifaceColor } from '../theme';

export default function O2() {
  const { canWrite } = useAuth();
  const { run, busy } = useAction();
  const res = useApi<any[]>('/smo/o2/resources', { poll: 15_000 });
  const cnfs = useApi<any[]>('/smo/o2/cnfs', { poll: 15_000 });
  const [scale, setScale] = useState<any | null>(null);
  const [n, setN] = useState(2);
  const pct = (a: number, b: number) => (b ? Math.round((a / b) * 100) : 0);

  return (
    <>
      <PageHeader title="O-Cloud and O2" subtitle="Infrastructure management (O2-ims) and cloud-native function lifecycle (O2-dms): where the SMO, Near-RT RIC and RAN functions run." icon={<Cloud />}
        badge={<Chip size="small" label="O2" sx={{ bgcolor: `${ifaceColor.O2}22`, color: ifaceColor.O2, fontWeight: 800 }} />} actions={<SyntheticBadge />} />
      <ErrorBox error={res.error ?? cnfs.error} onRetry={() => { res.reload(); cnfs.reload(); }} />
      <Grid container spacing={2.5} sx={{ mb: 2.5 }}>
        {(res.data ?? []).map((r) => (
          <Grid item xs={12} md={4} key={r.id}>
            <Section title={r.name} subtitle={`${r.resourceType} · ${r.cloudRegion} · ${r.platform ?? ''}`} actions={<StatusChip status={r.status} />}>
              <Stack direction="row" justifyContent="space-around">
                <Gauge value={pct(r.cpuUsed, r.cpuTotal)} label="CPU" />
                <Gauge value={pct(r.memoryUsedGb, r.memoryTotalGb)} label="Memory" />
                <Gauge value={pct(r.storageUsedGb, r.storageTotalGb)} label="Storage" />
              </Stack>
              <Typography variant="caption" color="text.secondary">{r._count?.cnfs ?? 0} CNF(s) deployed</Typography>
            </Section>
          </Grid>
        ))}
      </Grid>
      <Section title="Cloud-native network functions" subtitle="Helm / GitOps deployments managed through O2-dms" noPad><Box sx={{ p: 2 }}>
        <DataTable rows={cnfs.data} loading={cnfs.loading} rowKey={(r) => r.id} searchPlaceholder="Search CNFs..." columns={[{ key: 'name', header: 'CNF' }, { key: 'cnfType', header: 'Type' }, { key: 'chart', header: 'Chart', value: (r) => `${r.helmChart ?? ''}@${r.chartVersion ?? ''}`, mono: true }, { key: 'cloud', header: 'O-Cloud', value: (r) => r.cloudResource?.name ?? '-' }, { key: 'replicas', header: 'Replicas', value: (r) => `${r.healthyReplicas}/${r.replicas}`, align: 'right' }, { key: 'gitops', header: 'GitOps', value: (r) => r.gitops?.sync ?? '-' }, { key: 'status', header: 'Status', render: (r) => <StatusChip status={r.status} /> },
          { key: 'act', header: '', sortable: false, render: (r) => canWrite ? <Stack direction="row" spacing={0.5}><Button size="small" disabled={busy !== null} onClick={() => { setScale(r); setN(r.replicas); }}>Scale</Button><Button size="small" disabled={busy !== null || (r.status === 'RUNNING' && r.healthyReplicas === r.replicas)} onClick={() => run('heal', () => api.post(`/smo/o2/cnfs/${r.id}/heal`), { success: `${r.name} healed`, then: cnfs.reload })}>Heal</Button></Stack> : null }]} />
      </Box></Section>
      <Dialog open={!!scale} onClose={() => setScale(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Scale {scale?.name}</DialogTitle>
        <DialogContent><TextField type="number" label="Replicas (1-20)" fullWidth sx={{ mt: 1 }} value={n} onChange={(e) => setN(Number(e.target.value))} inputProps={{ min: 1, max: 20 }} /></DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}><Button onClick={() => setScale(null)}>Cancel</Button><Button variant="contained" onClick={async () => { const c = scale; setScale(null); await run('scale', () => api.post(`/smo/o2/cnfs/${c.id}/scale`, { replicas: n }), { success: `${c.name} scaled to ${n}`, then: cnfs.reload }); }}>Scale</Button></DialogActions>
      </Dialog>
    </>
  );
}
