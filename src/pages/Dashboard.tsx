import AutoAwesome from '@mui/icons-material/AutoAwesome';
import Bolt from '@mui/icons-material/Bolt';
import CheckCircle from '@mui/icons-material/CheckCircle';
import Psychology from '@mui/icons-material/PsychologyOutlined';
import SettingsEthernet from '@mui/icons-material/SettingsEthernet';
import SpaceDashboard from '@mui/icons-material/SpaceDashboardOutlined';
import { Box, Button, Card, CardActionArea, Grid, Stack, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApi } from '../api/hooks';
import { useAuth } from '../auth/AuthContext';
import { Donut, HBars, LineChart, Sparkline } from '../components/Charts';
import { StatusChip } from '../components/StatusChip';
import { ago, ErrorBox, Hint, Loading, PageHeader, Section, SyntheticBadge, num } from '../components/ui';
import { brand, gradient } from '../theme';

const KPI_TABS = [
  { key: 'PRB_UTIL_DL', label: 'PRB utilisation', unit: '%', color: brand.blue },
  { key: 'DL_THROUGHPUT_MBPS', label: 'DL throughput', unit: ' Mbps', color: brand.violet },
  { key: 'LATENCY_MS', label: 'Latency', unit: ' ms', color: brand.purple },
  { key: 'ENERGY_KWH', label: 'Energy', unit: ' kWh', color: brand.blueLight },
  { key: 'ACTIVE_UES', label: 'Active UEs', unit: '', color: brand.indigo },
  { key: 'RRC_SETUP_SUCC_RATE', label: 'RRC success', unit: '%', color: brand.green },
];
const SEV_COLOR: Record<string, string> = { CRITICAL: brand.red, MAJOR: brand.orange, MINOR: brand.amber, WARNING: brand.violet, INFO: brand.blueLight };
const VENDOR_COLOR: Record<string, string> = { ERICSSON: brand.blue, NOKIA: brand.violetDeep, HUAWEI: brand.purple, ORAN_NATIVE: brand.violet, SAMSUNG: brand.blueLight, ZTE: brand.indigo };

function Tile({ label, value, sub, color, onClick, spark }: { label: string; value: React.ReactNode; sub?: React.ReactNode; color: string; onClick?: () => void; spark?: number[] }) {
  const theme = useTheme();
  return (
    <Card sx={{ height: '100%', position: 'relative', overflow: 'hidden' }}>
      <CardActionArea onClick={onClick} sx={{ p: 2, height: '100%' }}>
        <Box sx={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 4, bgcolor: color }} />
        <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', fontSize: 10.5 }}>{label}</Typography>
        <Stack direction="row" justifyContent="space-between" alignItems="flex-end">
          <Typography variant="h4" sx={{ lineHeight: 1.15, color: theme.palette.text.primary }}>{value}</Typography>
          {spark && <Sparkline values={spark} color={color} />}
        </Stack>
        {sub && <Typography variant="caption" color="text.secondary">{sub}</Typography>}
      </CardActionArea>
    </Card>
  );
}

export default function Dashboard() {
  const nav = useNavigate();
  const theme = useTheme();
  const { me } = useAuth();
  const [range, setRange] = useState('24h');
  const [kpi, setKpi] = useState('PRB_UTIL_DL');
  const sum = useApi<any>('/smo/dashboard/summary', { poll: 30_000 });
  const kp = useApi<any>('/smo/dashboard/kpis', { params: { range }, poll: 60_000 });
  const audit = useApi<any[]>('/smo/audit', { params: { limit: 8 }, poll: 30_000 });
  const s = sum.data;
  const tab = KPI_TABS.find((t) => t.key === kpi)!;
  const series = (kp.data?.network?.[kpi] ?? []).map((p: any) => ({ t: new Date(p.t).getTime(), v: p.value }));
  const kpiNow = series.length ? series[series.length - 1].v : null;

  const healthy = s ? (s.platform.components.HEALTHY ?? 0) : 0;
  const total = s?.platform.componentTotal ?? 0;
  const crit = s?.alarms.bySeverity.CRITICAL ?? 0;
  const allGood = s && healthy === total && crit === 0;

  return (
    <>
      <PageHeader title={`Welcome, ${me?.displayName?.split(' ')[0] ?? 'there'}`} subtitle="HCLTech AURA SMO - Autonomous Unified RAN Automation. Here is what is happening across your multivendor RAN right now." icon={<SpaceDashboard />} badge={<SyntheticBadge />}
        actions={<><Button variant="outlined" startIcon={<SettingsEthernet />} onClick={() => nav('/ems')}>EMS integration</Button><Button variant="contained" startIcon={<AutoAwesome />} onClick={() => nav('/use-cases')}>Create a use case</Button></>} />
      <ErrorBox error={sum.error} onRetry={sum.reload} />
      {!s ? <Loading rows={6} /> : (
        <Stack spacing={2.5}>
          <Box sx={{ p: 2.25, borderRadius: 3, color: '#fff', display: 'flex', alignItems: 'center', gap: 2, flexWrap: 'wrap', background: allGood ? gradient.hero : `linear-gradient(100deg, ${brand.night}, #8A1E3C)` }}>
            <CheckCircle sx={{ fontSize: 30, color: allGood ? '#9DE8C6' : '#FFB4C0' }} />
            <Box sx={{ flex: 1, minWidth: 220 }}>
              <Typography sx={{ fontWeight: 800, fontSize: 18 }}>{allGood ? 'All systems healthy' : `${crit} critical alarm${crit === 1 ? '' : 's'} need attention`}</Typography>
              <Typography sx={{ opacity: 0.8, fontSize: 13.5 }}>{healthy}/{total} SMO components healthy · {s.rapps.running} rApps running · {s.alarms.active} open alarms · audit ledger {s.governance.auditChain.valid ? 'verified' : 'BROKEN'}</Typography>
            </Box>
            <Button size="small" variant="contained" color="inherit" sx={{ color: brand.navy, bgcolor: '#fff', '&:hover': { bgcolor: brand.mist } }} onClick={() => nav(crit ? '/alarms' : '/lifecycle')} startIcon={<Bolt />}>{crit ? 'Open alarms' : 'Run demo lifecycle'}</Button>
          </Box>

          <Grid container spacing={2}>
            <Grid item xs={6} md={4} lg={2}><Tile label="SMO components" value={`${healthy}/${total}`} sub={`${s.platform.nearRics.length} Near-RT RICs`} color={brand.green} onClick={() => nav('/architecture')} /></Grid>
            <Grid item xs={6} md={4} lg={2}><Tile label="rApps running" value={s.rapps.running} sub={`${Object.values(s.rapps.packages).reduce((a: number, b: any) => a + b, 0)} packages`} color={brand.violet} onClick={() => nav('/instances')} /></Grid>
            <Grid item xs={6} md={4} lg={2}><Tile label="Open alarms" value={s.alarms.active} sub={`${crit} critical · ${s.alarms.bySeverity.MAJOR ?? 0} major`} color={crit ? brand.red : brand.amber} onClick={() => nav('/alarms')} /></Grid>
            <Grid item xs={6} md={4} lg={2}><Tile label="A1 policies" value={s.a1.policies.ENFORCED ?? 0} sub={`${s.a1.policies.CONFLICT ?? 0} in conflict`} color={brand.blue} onClick={() => nav('/a1')} /></Grid>
            <Grid item xs={6} md={4} lg={2}><Tile label="EMS elements" value={Object.values(s.ems.elementsByVendor).reduce((a: number, b: any) => a + b, 0)} sub={`${s.ems.adapters.length} vendor adapters`} color={brand.teal} onClick={() => nav('/ems')} /></Grid>
            <Grid item xs={6} md={4} lg={2}><Tile label="AI harness" value={Object.values(s.harness.calls24h).reduce((a: number, b: any) => a + b, 0)} sub={`calls 24h · ${s.harness.pendingApprovals} awaiting approval`} color={brand.orange} onClick={() => nav('/harness')} /></Grid>
          </Grid>

          <Grid container spacing={2.5}>
            <Grid item xs={12} lg={8}>
              <Section title="Network KPIs" subtitle="Mean across all cells (sum for throughput, energy and UEs)" actions={
                <ToggleButtonGroup size="small" exclusive value={range} onChange={(_, v) => v && setRange(v)}>{['1h', '6h', '24h', '7d'].map((r) => <ToggleButton key={r} value={r} sx={{ px: 1.25, py: 0.25 }}>{r}</ToggleButton>)}</ToggleButtonGroup>}>
                <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mb: 1.5 }}>
                  {KPI_TABS.map((t) => (
                    <Box key={t.key} onClick={() => setKpi(t.key)} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && setKpi(t.key)} sx={{ px: 1.5, py: 0.5, borderRadius: 99, cursor: 'pointer', fontSize: 12.5, fontWeight: 700, border: `1px solid ${kpi === t.key ? t.color : theme.palette.divider}`, color: kpi === t.key ? t.color : 'text.secondary', bgcolor: kpi === t.key ? alpha(t.color, 0.1) : 'transparent' }}>{t.label}</Box>
                  ))}
                  {kpiNow !== null && <Typography variant="h6" sx={{ ml: 'auto !important', color: tab.color }}>{num(kpiNow, 1)}{tab.unit}</Typography>}
                </Stack>
                {kp.loading && !kp.data ? <Loading rows={4} /> : <LineChart series={[{ name: tab.label, color: tab.color, points: series }]} unit={tab.unit} height={250} thresholds={kpi === 'PRB_UTIL_DL' ? [{ value: 85, label: 'congestion 85%' }] : kpi === 'LATENCY_MS' ? [{ value: 20, label: 'SLA 20 ms' }] : []} />}
              </Section>
            </Grid>
            <Grid item xs={12} lg={4}>
              <Section title="Alarms by severity" actions={<Button size="small" onClick={() => nav('/alarms')}>Open</Button>} sx={{ height: '100%' }}>
                <Donut center={{ top: s.alarms.active, bottom: 'open alarms' }} data={['CRITICAL', 'MAJOR', 'MINOR', 'WARNING'].map((k) => ({ label: k[0] + k.slice(1).toLowerCase(), value: s.alarms.bySeverity[k] ?? 0, color: SEV_COLOR[k] }))} />
                <Box sx={{ mt: 2 }}>
                  <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em' }}>UFM incidents</Typography>
                  <Stack direction="row" spacing={1} sx={{ mt: 0.75 }} flexWrap="wrap" useFlexGap>{Object.entries(s.alarms.incidents).length ? Object.entries(s.alarms.incidents).map(([k, v]) => <Stack key={k} direction="row" spacing={0.5} alignItems="center"><StatusChip status={k} /><b>{v as number}</b></Stack>) : <Typography variant="body2" color="text.secondary">No incidents.</Typography>}</Stack>
                </Box>
              </Section>
            </Grid>
          </Grid>

          <Grid container spacing={2.5}>
            <Grid item xs={12} md={6} lg={4}>
              <Section title="Multivendor estate" subtitle="Managed elements per vendor" actions={<Button size="small" onClick={() => nav('/ems')}>EMS hub</Button>} sx={{ height: '100%' }}>
                <HBars data={Object.entries(s.ems.elementsByVendor).map(([k, v]) => ({ label: k.replace('_', ' '), value: v as number, color: VENDOR_COLOR[k] ?? brand.blue }))} />
                <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mt: 2 }}>{s.ems.adapters.map((a: any) => <Stack key={a.id} direction="row" spacing={0.5} alignItems="center"><StatusChip status={a.status} /><Typography variant="caption">{a.name}</Typography></Stack>)}</Stack>
              </Section>
            </Grid>
            <Grid item xs={12} md={6} lg={4}>
              <Section title="CM transactions & governance" sx={{ height: '100%' }}>
                <Donut size={130} data={[{ label: 'Committed', value: s.ems.cmTransactions.COMMITTED ?? 0, color: brand.green }, { label: 'Rolled back', value: s.ems.cmTransactions.ROLLED_BACK ?? 0, color: brand.orange }, { label: 'Failed', value: s.ems.cmTransactions.FAILED ?? 0, color: brand.red }]} center={{ top: Object.values(s.ems.cmTransactions).reduce((a: number, b: any) => a + b, 0) as number, bottom: 'transactions' }} />
                <Stack spacing={0.75} sx={{ mt: 2 }}>
                  <Stack direction="row" justifyContent="space-between"><Typography variant="body2">Audit ledger</Typography><StatusChip status={s.governance.auditChain.valid ? 'VERIFIED' : 'FAILED'} label={`${s.governance.auditChain.entries} entries · ${s.governance.auditChain.valid ? 'verified' : 'broken'}`} /></Stack>
                  <Stack direction="row" justifyContent="space-between"><Typography variant="body2">Digital twin</Typography><Typography variant="body2" sx={{ fontWeight: 700 }}>{s.governance.twinRuns.PASS ?? 0} pass · {s.governance.twinRuns.WARN ?? 0} warn · {s.governance.twinRuns.BLOCK ?? 0} block</Typography></Stack>
                  <Stack direction="row" justifyContent="space-between"><Typography variant="body2">Policy conflicts</Typography><Typography variant="body2" sx={{ fontWeight: 700 }}>{Object.values(s.a1.conflicts).reduce((a: number, b: any) => a + b, 0) as number} recorded</Typography></Stack>
                </Stack>
              </Section>
            </Grid>
            <Grid item xs={12} lg={4}>
              <Section title="Recent activity" actions={<Button size="small" onClick={() => nav('/audit')}>Audit ledger</Button>} sx={{ height: '100%' }}>
                {!audit.data ? <Loading /> : (
                  <Stack spacing={1.1}>
                    {audit.data.slice(0, 7).map((a) => (
                      <Stack key={a.id} direction="row" spacing={1.25} alignItems="flex-start">
                        <Box sx={{ mt: 0.8, width: 7, height: 7, borderRadius: 99, bgcolor: brand.blueLight, flexShrink: 0 }} />
                        <Box sx={{ minWidth: 0 }}><Typography variant="body2" sx={{ fontWeight: 600, lineHeight: 1.3 }} noWrap title={a.summary}>{a.summary ?? a.action}</Typography><Typography variant="caption" color="text.secondary">{a.actor} · {ago(a.createdAt)}</Typography></Box>
                      </Stack>
                    ))}
                  </Stack>
                )}
              </Section>
            </Grid>
          </Grid>

          <Section title="Start here" subtitle="A five-minute tour of what makes AURA SMO different" >
            <Grid container spacing={2}>
              {[
                { n: 1, t: 'See the multivendor estate', d: 'Ericsson, Nokia, Huawei and O-RAN nodes in one model.', to: '/ems', icon: <SettingsEthernet /> },
                { n: 2, t: 'Make a CM change', d: 'Translate to each vendor, commit, auto-rollback on failure.', to: '/ems/cm', icon: <Bolt /> },
                { n: 3, t: 'Run the rApp lifecycle', d: 'Package to archive in one click, every step visible.', to: '/lifecycle', icon: <SpaceDashboard /> },
                { n: 4, t: 'Create a use case', d: 'From EMS CM/PM/FM data, or just describe it to the AI generator.', to: '/use-cases', icon: <AutoAwesome /> },
                { n: 5, t: 'Try the AI Harness', d: 'Watch the gateway and ten safeguards allow, deny and approve.', to: '/harness', icon: <Psychology /> },
              ].map((x) => (
                <Grid item xs={12} sm={6} lg key={x.n}>
                  <Card sx={{ height: '100%', '&:hover': { borderColor: 'primary.main' } }}>
                    <CardActionArea onClick={() => nav(x.to)} sx={{ p: 2, height: '100%' }}>
                      <Stack direction="row" spacing={1.25} alignItems="center" sx={{ mb: 0.75 }}><Box sx={{ width: 28, height: 28, borderRadius: 99, display: 'grid', placeItems: 'center', color: '#fff', fontWeight: 800, fontSize: 13, background: `linear-gradient(135deg, ${brand.blue}, ${brand.violet})` }}>{x.n}</Box><Typography variant="subtitle2">{x.t}</Typography></Stack>
                      <Typography variant="body2" color="text.secondary">{x.d}</Typography>
                    </CardActionArea>
                  </Card>
                </Grid>
              ))}
            </Grid>
          </Section>
          <Hint>All metrics, alarms and events are generated by the built-in simulator, which ticks every minute. Use <b>Settings &gt; Simulation</b> to trigger scenarios such as a cell outage or fronthaul timing loss.</Hint>
        </Stack>
      )}
    </>
  );
}
