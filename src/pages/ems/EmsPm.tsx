import { Box, Button, Grid, MenuItem, Stack, TextField, ToggleButton, ToggleButtonGroup } from '@mui/material';
import { useMemo, useState } from 'react';
import { api } from '../../api/client';
import { useAction, useApi } from '../../api/hooks';
import { useAuth } from '../../auth/AuthContext';
import { LineChart, type Series } from '../../components/Charts';
import { DataTable } from '../../components/DataTable';
import { StatusChip } from '../../components/StatusChip';
import { ErrorBox, Loading, Section, Stat, SyntheticBadge, ago, num } from '../../components/ui';
import { brand } from '../../theme';
import { AdapterSelect, VendorChip, vendorColor, vendorLabel } from './shared';

export default function EmsPm() {
  const { canWrite } = useAuth();
  const { run, busy } = useAction();
  const model = useApi<any>('/smo/o1/canonical-model');
  const adapters = useApi<any[]>('/smo/o1/adapters');
  const [metric, setMetric] = useState('PRB_UTIL_DL');
  const [hours, setHours] = useState(24);
  const [collectFor, setCollectFor] = useState('');
  const [ctrAdapter, setCtrAdapter] = useState('');
  const kpi = useApi<any>('/smo/o1/pm/kpis', { params: { metric, hours }, poll: 30_000 });
  const files = useApi<any[]>('/smo/o1/pm/files', { poll: 20_000 });
  const counters = useApi<any[]>('/smo/o1/counters', { params: { adapterId: ctrAdapter, canonicalKpi: metric } });

  const series: Series[] = useMemo(() => {
    if (!kpi.data) return [];
    const toPts = (a: any[]) => a.map((p) => ({ t: new Date(p.t).getTime(), v: p.value }));
    return [{ name: 'Network mean', color: brand.navy, points: toPts(kpi.data.network), dashed: true }, ...Object.entries<any[]>(kpi.data.byVendor ?? {}).map(([v, pts]) => ({ name: vendorLabel(v), color: vendorColor(v), points: toPts(pts) }))];
  }, [kpi.data]);
  const vals = (kpi.data?.network ?? []).map((p: any) => p.value);
  const avg = vals.length ? vals.reduce((a: number, b: number) => a + b, 0) / vals.length : 0;
  const unit = kpi.data?.meta?.unit ?? '';

  return (
    <>
      <ErrorBox error={kpi.error} onRetry={kpi.reload} />
      <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} sx={{ mb: 2.5 }} alignItems={{ md: 'center' }} flexWrap="wrap" useFlexGap>
        <TextField select size="small" label="Canonical KPI" value={metric} onChange={(e) => setMetric(e.target.value)} sx={{ minWidth: 280 }}>{(model.data?.kpis ?? []).map((k: any) => <MenuItem key={k.key} value={k.key}>{k.label} ({k.unit})</MenuItem>)}</TextField>
        <ToggleButtonGroup size="small" exclusive value={hours} onChange={(_, v) => v && setHours(v)}>{[6, 24, 48, 168].map((h) => <ToggleButton key={h} value={h}>{h === 168 ? '7 d' : `${h} h`}</ToggleButton>)}</ToggleButtonGroup>
        <Box sx={{ flex: 1 }} />
        <SyntheticBadge />
        <AdapterSelect adapters={adapters.data ?? []} value={collectFor} onChange={setCollectFor} allLabel="All vendors" label="Collect from" />
        <Button variant="contained" disabled={!canWrite || busy !== null} onClick={() => run('collect', () => api.post<any>('/smo/o1/pm/collect', collectFor ? { adapterId: collectFor } : {}), { success: 'PM collection complete', then: () => { files.reload(); kpi.reload(); } })}>Collect PM now</Button>
      </Stack>
      <Grid container spacing={2} sx={{ mb: 2.5 }}>
        <Grid item xs={6} md={3}><Section dense><Stat label="Latest (network)" value={`${num(vals[vals.length - 1] ?? null, 1)} ${unit}`} /></Section></Grid>
        <Grid item xs={6} md={3}><Section dense><Stat label="Average" value={`${num(avg, 1)} ${unit}`} /></Section></Grid>
        <Grid item xs={6} md={3}><Section dense><Stat label="Peak" value={`${num(vals.length ? Math.max(...vals) : null, 1)} ${unit}`} /></Section></Grid>
        <Grid item xs={6} md={3}><Section dense><Stat label="PM files (recent)" value={files.data?.length ?? '-'} sub={`${files.data?.filter((f) => f.status === 'PUBLISHED').length ?? 0} published to the feature store`} /></Section></Grid>
      </Grid>
      <Section title={kpi.data?.meta?.label ?? metric} subtitle="Same KPI from four vendors, normalised through their counter mappings" sx={{ mb: 2.5 }}>
        {!kpi.data ? <Loading /> : <LineChart series={series} height={300} unit={unit} fill={false} />}
      </Section>
      <Grid container spacing={2.5}>
        <Grid item xs={12} lg={6}>
          <Section title="Counter mappings" subtitle={`Vendor counters that feed ${metric}`} noPad><Box sx={{ p: 2 }}>
            <DataTable rows={counters.data} loading={counters.loading} rowKey={(r) => r.id} pageSize={8} searchable={false} toolbar={<AdapterSelect adapters={adapters.data ?? []} value={ctrAdapter} onChange={setCtrAdapter} allLabel="All vendors" label="Vendor" minWidth={180} />} empty={{ title: 'No counters map to this KPI for the selected vendor' }}
              columns={[{ key: 'vendorCounter', header: 'Vendor counter', mono: true }, { key: 'v', header: 'Vendor', value: (r) => r.adapter?.vendor, render: (r) => <VendorChip vendor={r.adapter?.vendor} /> }, { key: 'aggregation', header: 'Agg', width: 70 }, { key: 'granularitySec', header: 'Gran. (s)', align: 'right', width: 90 }]} />
          </Box></Section>
        </Grid>
        <Grid item xs={12} lg={6}>
          <Section title="PM files" subtitle="Collected, parsed and published to the feature store" noPad><Box sx={{ p: 2 }}>
            <DataTable rows={files.data} loading={files.loading} rowKey={(r) => r.id} pageSize={8} searchPlaceholder="Search files..." defaultSort={{ key: 'collectedAt', dir: 'desc' }}
              columns={[{ key: 'fileName', header: 'File', mono: true }, { key: 'v', header: 'Vendor', value: (r) => r.managedElement?.vendor, render: (r) => <VendorChip vendor={r.managedElement?.vendor} /> }, { key: 'format', header: 'Format' }, { key: 'counterCount', header: 'Counters', align: 'right' }, { key: 'status', header: 'Status', render: (r) => <StatusChip status={r.status} /> }, { key: 'collectedAt', header: 'Collected', render: (r) => ago(r.collectedAt) }]} />
          </Box></Section>
        </Grid>
      </Grid>
    </>
  );
}
