import ArrowForward from '@mui/icons-material/ArrowForward';
import { Box, Button, Chip, Grid, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { useState } from 'react';
import { api } from '../../api/client';
import { useAction, useApi } from '../../api/hooks';
import { useAuth } from '../../auth/AuthContext';
import { DataTable } from '../../components/DataTable';
import { JsonView } from '../../components/JsonViewer';
import { StatusChip } from '../../components/StatusChip';
import { ErrorBox, Hint, Loading, Section, Stat, ago, num } from '../../components/ui';
import { brand } from '../../theme';
import { AdapterSelect, VendorChip, vendorColor } from './shared';

const FLOWS = [
  { domain: 'CM', color: brand.blue, steps: ['Vendor config API (NETCONF, Bulk CM, REST, MML)', 'Adapter translates the canonical change', 'YANG schema validation (3GPP TS 28.541)', 'Candidate lock, edit, 2-phase commit', 'R1 OAM-CM for rApps'] },
  { domain: 'PM', color: brand.teal, steps: ['Counter files or streams (XML, CSV, REST)', 'Adapter parses vendor counters', 'Counter mapping to 10 canonical KPIs', 'Kafka ran-pm and feature store', 'R1 OAM-PM and DME for rApps'] },
  { domain: 'FM', color: brand.orange, steps: ['Vendor alarms (SNMP, VES, REST, MML)', 'Adapter maps alarm codes', 'Normalised to VES 7.x fault events', 'Kafka ran-faults and UFM correlation', 'R1 OAM-FM and TMF642 for OSS'] },
];

export default function EmsHub() {
  const theme = useTheme();
  const { canWrite } = useAuth();
  const { run, busy } = useAction();
  const ov = useApi<any>('/smo/o1/overview', { poll: 15_000 });
  const [sAdapter, setSAdapter] = useState('');
  const [sDomain, setSDomain] = useState<'CM' | 'PM' | 'FM'>('CM');
  const [sCount, setSCount] = useState(3);
  const [preview, setPreview] = useState<any | null>(null);
  const [out, setOut] = useState<any | null>(null);
  const adapters: any[] = ov.data?.adapters ?? [];
  const adapterId = sAdapter || adapters[0]?.id || '';

  const body = { adapterId, domain: sDomain, count: sCount };
  return (
    <>
      <ErrorBox error={ov.error} onRetry={ov.reload} />
      {!ov.data ? <Loading rows={5} /> : (
        <Stack spacing={2.5}>
          <Grid container spacing={2}>
            <Grid item xs={6} md={3}><Section dense><Stat label="Vendor adapters" value={adapters.length} sub={`${adapters.filter((a) => a.status === 'HEALTHY').length} healthy`} /></Section></Grid>
            <Grid item xs={6} md={3}><Section dense><Stat label="Managed elements" value={adapters.reduce((a, x) => a + x.elements, 0)} sub={`${adapters.reduce((a, x) => a + x.mappingCount, 0)} CM mappings`} /></Section></Grid>
            <Grid item xs={6} md={3}><Section dense><Stat label="VES events (24 h)" value={num(Object.values<number>(ov.data.ves24h ?? {}).reduce((a, b) => a + b, 0))} sub={Object.entries<number>(ov.data.ves24h ?? {}).map(([k, v]) => `${k.toLowerCase().replace('_', ' ')} ${v}`).join(' · ')} /></Section></Grid>
            <Grid item xs={6} md={3}><Section dense><Stat label="CM transactions" value={Object.values<number>(ov.data.transactions ?? {}).reduce((a, b) => a + b, 0)} sub={Object.entries<number>(ov.data.transactions ?? {}).map(([k, v]) => `${k.toLowerCase().replace('_', ' ')} ${v}`).join(' · ')} /></Section></Grid>
          </Grid>

          <Section title="How the data flows" subtitle="One canonical model, three management domains">
            <Stack spacing={1.5}>
              {FLOWS.map((f) => (
                <Stack key={f.domain} direction={{ xs: 'column', lg: 'row' }} spacing={1} alignItems={{ lg: 'stretch' }}>
                  <Box sx={{ minWidth: 54, display: 'grid', placeItems: 'center', borderRadius: 2, bgcolor: f.color, color: '#fff', fontWeight: 800, px: 1.5, py: 0.75 }}>{f.domain}</Box>
                  {f.steps.map((s, i) => (
                    <Stack key={s} direction="row" alignItems="center" spacing={1} sx={{ flex: 1 }}>
                      <Box sx={{ flex: 1, p: 1.25, borderRadius: 2.5, border: `1px solid ${alpha(f.color, 0.4)}`, bgcolor: alpha(f.color, theme.palette.mode === 'dark' ? 0.12 : 0.06), fontSize: 12.5, fontWeight: 600, lineHeight: 1.3, height: '100%' }}>{s}</Box>
                      {i < f.steps.length - 1 && <ArrowForward sx={{ color: f.color, display: { xs: 'none', lg: 'block' }, fontSize: 18 }} />}
                    </Stack>
                  ))}
                </Stack>
              ))}
            </Stack>
          </Section>

          <Grid container spacing={2.5}>
            {adapters.map((a) => (
              <Grid item xs={12} md={6} xl={3} key={a.id}>
                <Section sx={{ height: '100%', borderTop: `4px solid ${vendorColor(a.vendor)}` }} title={a.managerName ?? a.name} subtitle={a.northboundModel} actions={<StatusChip status={a.status} />}>
                  <Stack spacing={1.5}>
                    <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap><VendorChip vendor={a.vendor} />{(a.protocols ?? []).map((p: string) => <Chip key={p} size="small" variant="outlined" label={p} />)}</Stack>
                    <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1 }}>
                      <Stat label="Elements" value={a.elements} /><Stat label="Open alarms" value={a.openAlarms} color={a.openAlarms ? brand.red : undefined} />
                      <Stat label="Counters" value={a.counterCount} /><Stat label="Alarm maps" value={a.alarmMappingCount} />
                    </Box>
                    <Typography variant="caption" color="text.secondary" component="div">
                      CM: {a.cmMethod ?? '-'}<br />PM: {a.pmMethod ?? '-'}<br />FM: {a.fmMethod ?? '-'}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">Last sync · CM {ago(a.lastCmSyncAt)} · PM {ago(a.lastPmCollectAt)} · FM {ago(a.lastFmSyncAt)}</Typography>
                    {canWrite && (
                      <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
                        <Button size="small" variant="outlined" disabled={busy !== null} onClick={() => run('test', () => api.post<any>(`/smo/o1/adapters/${a.id}/test`), { success: `${a.managerName ?? a.name}: connectivity test finished`, then: ov.reload })}>Test</Button>
                        {(['cm', 'pm', 'fm'] as const).map((d) => <Button key={d} size="small" disabled={busy !== null} onClick={() => run(d, () => api.post<any>(`/smo/o1/adapters/${a.id}/sync/${d}`, {}), { success: `${d.toUpperCase()} sync complete`, then: ov.reload })}>Sync {d.toUpperCase()}</Button>)}
                      </Stack>
                    )}
                  </Stack>
                </Section>
              </Grid>
            ))}
          </Grid>

          <Grid container spacing={2.5}>
            <Grid item xs={12} lg={5}>
              <Section title="Synthetic data generator" subtitle="Create realistic CM, PM or FM data for any adapter" sx={{ height: '100%' }}>
                <Stack spacing={2}>
                  <AdapterSelect adapters={adapters} value={adapterId} onChange={(v) => { setSAdapter(v); setPreview(null); }} minWidth={0} />
                  <Stack direction="row" spacing={2}>
                    <TextField select size="small" label="Domain" value={sDomain} onChange={(e) => { setSDomain(e.target.value as any); setPreview(null); }} sx={{ minWidth: 150 }}>{['CM', 'PM', 'FM'].map((d) => <MenuItem key={d} value={d}>{d}</MenuItem>)}</TextField>
                    <TextField size="small" type="number" label="Count" value={sCount} onChange={(e) => setSCount(Number(e.target.value))} inputProps={{ min: 1, max: 20 }} sx={{ width: 110 }} />
                  </Stack>
                  <Stack direction="row" spacing={1}>
                    <Button variant="outlined" disabled={!adapterId || busy !== null} onClick={() => run('prev', () => api.post<any>('/smo/synthetic/preview', body), { then: setPreview })}>Preview</Button>
                    <Button variant="contained" disabled={!canWrite || !adapterId || busy !== null} onClick={() => run('gen', () => api.post<any>('/smo/synthetic/generate', body), { success: 'Synthetic data generated', then: (r) => { setOut(r); ov.reload(); } })}>Generate</Button>
                  </Stack>
                  {preview && <Hint>{preview.description}</Hint>}
                  {out && <JsonView value={out} maxHeight={200} title="Result" />}
                </Stack>
              </Section>
            </Grid>
            <Grid item xs={12} lg={7}>
              <Section title="Recent synchronisation jobs" noPad><Box sx={{ p: 2 }}>
                <DataTable rows={ov.data.recentSyncJobs} rowKey={(r: any) => r.id} searchable={false} pageSize={6} empty={{ title: 'No sync jobs yet' }}
                  columns={[{ key: 'adapter', header: 'Adapter', value: (r: any) => r.adapter?.name }, { key: 'domain', header: 'Domain', width: 80 }, { key: 'mode', header: 'Mode', width: 110 }, { key: 'status', header: 'Status', render: (r: any) => <StatusChip status={r.status} /> }, { key: 'objectsProcessed', header: 'Objects', align: 'right', width: 80 }, { key: 'createdAt', header: 'When', render: (r: any) => ago(r.createdAt), width: 90 }]} />
              </Box></Section>
            </Grid>
          </Grid>
        </Stack>
      )}
    </>
  );
}
