import NotificationsActive from '@mui/icons-material/NotificationsActive';
import Close from '@mui/icons-material/Close';
import { Box, Button, Chip, Drawer, Grid, IconButton, MenuItem, Stack, Tab, Tabs, TextField, Typography } from '@mui/material';
import { useState } from 'react';
import { api } from '../api/client';
import { useAction, useApi } from '../api/hooks';
import { useAuth } from '../auth/AuthContext';
import { DataTable } from '../components/DataTable';
import { EventTimeline } from '../components/EventTimeline';
import { StatusChip } from '../components/StatusChip';
import { ErrorBox, Hint, KV, PageHeader, Section, Stat, SyntheticBadge, ago } from '../components/ui';

import { brand } from '../theme';
export default function Alarms() {
  const { canWrite } = useAuth();
  const { run, busy } = useAction();
  const [tab, setTab] = useState(0);
  const [open, setOpen] = useState(true);
  const [sev, setSev] = useState('');
  const alarms = useApi<any[]>('/smo/alarms', { params: { open: open ? 'true' : undefined, severity: sev || undefined }, poll: 10_000 });
  const incidents = useApi<any[]>('/smo/ufm/incidents', { poll: 10_000 });
  const [sel, setSel] = useState<string | null>(null);
  const inc = useApi<any>(sel ? `/smo/ufm/incidents/${sel}` : null);
  const all = useApi<any[]>('/smo/alarms', { params: { open: 'true', limit: 1000 }, poll: 15_000 });
  const reload = () => { alarms.reload(); incidents.reload(); inc.reload(); all.reload(); };
  const count = (s: string) => (all.data ?? []).filter((a) => a.severity === s).length;
  const d = inc.data;

  const act = (a: any, what: 'ack' | 'clear' | 'correlate') => run(what, () => api.post(`/smo/alarms/${a.id}/${what}`), { success: what === 'ack' ? 'Alarm acknowledged' : what === 'clear' ? 'Alarm cleared' : 'Correlation done', then: reload });

  return (
    <>
      <PageHeader title="Alarms and incidents" subtitle="Unified fault management: vendor alarms normalised from every EMS, correlated into incidents with a probable root cause and a recommended remedy." icon={<NotificationsActive />}
        actions={<><SyntheticBadge /><Button variant="contained" disabled={!canWrite || busy !== null} onClick={() => run('corr', () => api.post<any>('/smo/ufm/correlate'), { success: 'Correlation finished', then: reload })}>Correlate alarms</Button></>} />
      <ErrorBox error={alarms.error ?? incidents.error} onRetry={reload} />
      <Grid container spacing={2} sx={{ mb: 2.5 }}>
        {[['Critical', 'CRITICAL', brand.red], ['Major', 'MAJOR', brand.orange], ['Minor', 'MINOR', brand.amber], ['Warning', 'WARNING', brand.blue]].map(([l, k, c]) => <Grid item xs={6} md={2.4} key={k}><Section dense><Stat label={`${l} open`} value={count(k)} color={c} /></Section></Grid>)}
        <Grid item xs={12} md={2.4}><Section dense><Stat label="Open incidents" value={(incidents.data ?? []).filter((i) => i.status !== 'RESOLVED').length} /></Section></Grid>
      </Grid>
      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2.5 }}><Tab label="Alarms" /><Tab label="Incidents" /></Tabs>

      {tab === 0 && (
        <Section noPad><Box sx={{ p: 2 }}>
          <DataTable rows={alarms.data} loading={alarms.loading} rowKey={(r) => r.id} searchPlaceholder="Search alarms..." defaultSort={{ key: 'createdAt', dir: 'desc' }} empty={{ title: open ? 'No open alarms' : 'No alarms' }}
            toolbar={<><TextField select size="small" label="Severity" value={sev} onChange={(e) => setSev(e.target.value)} sx={{ minWidth: 130 }}><MenuItem value="">All</MenuItem>{['CRITICAL', 'MAJOR', 'MINOR', 'WARNING', 'INFO'].map((s) => <MenuItem key={s} value={s}>{s}</MenuItem>)}</TextField><Chip clickable label={open ? 'Open only' : 'All incl. cleared'} color={open ? 'primary' : 'default'} onClick={() => setOpen(!open)} /></>}
            columns={[{ key: 'severity', header: 'Severity', render: (r) => <StatusChip status={r.severity} />, width: 100 }, { key: 'title', header: 'Alarm', render: (r) => <Box><Typography variant="body2" sx={{ fontWeight: 650 }}>{r.title}</Typography><Typography variant="caption" color="text.secondary">{r.alarmId}</Typography></Box> }, { key: 'vendor', header: 'Vendor' }, { key: 'sourceId', header: 'Source', mono: true, value: (r) => r.sourceId ?? '-' }, { key: 'status', header: 'State', render: (r) => <StatusChip status={r.status} /> }, { key: 'incident', header: 'Incident', value: (r) => r.incident?.incidentNo ?? '-', render: (r) => r.incident ? <Chip size="small" clickable label={r.incident.incidentNo} onClick={() => { setSel(r.incident.id); }} /> : '-' }, { key: 'createdAt', header: 'Raised', render: (r) => ago(r.createdAt) },
              { key: 'act', header: '', sortable: false, render: (r) => canWrite && r.status !== 'CLEARED' ? <Stack direction="row" spacing={0.5}>{r.status === 'ACTIVE' && <Button size="small" disabled={busy !== null} onClick={() => act(r, 'ack')}>Ack</Button>}<Button size="small" disabled={busy !== null} onClick={() => act(r, 'clear')}>Clear</Button></Stack> : null }]} />
        </Box></Section>
      )}

      {tab === 1 && (
        <Section noPad><Box sx={{ p: 2 }}>
          <DataTable rows={incidents.data} loading={incidents.loading} rowKey={(r) => r.id} onRowClick={(r) => setSel(r.id)} selectedKey={sel} defaultSort={{ key: 'detectedAt', dir: 'desc' }} empty={{ title: 'No incidents', hint: 'Run "Correlate alarms" to group related alarms into incidents.' }}
            columns={[{ key: 'incidentNo', header: 'Incident', mono: true }, { key: 'title', header: 'Title' }, { key: 'severity', header: 'Severity', render: (r) => <StatusChip status={r.severity} /> }, { key: 'status', header: 'Status', render: (r) => <StatusChip status={r.status} /> }, { key: 'alarms', header: 'Alarms', value: (r) => r._count?.alarms ?? 0, align: 'right' }, { key: 'rootCause', header: 'Root cause' }, { key: 'detectedAt', header: 'Detected', render: (r) => ago(r.detectedAt) }]} />
        </Box></Section>
      )}

      <Drawer anchor="right" open={!!sel} onClose={() => setSel(null)} PaperProps={{ sx: { width: { xs: '100%', sm: 560 }, p: 3 } }}>
        <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}><Typography variant="h6">{d?.incidentNo ?? 'Incident'}</Typography><IconButton onClick={() => setSel(null)} aria-label="Close"><Close /></IconButton></Stack>
        {d && (
          <Stack spacing={2.5}>
            <Typography variant="subtitle1">{d.title}</Typography>
            <KV cols={2} items={[['Severity', <StatusChip status={d.severity} />], ['Status', <StatusChip status={d.status} />], ['Probable root cause', d.rootCause ?? '-'], ['Topology path', (d.topologyPath ?? []).join(' > ') || '-'], ['Remedy', d.remedyType ?? 'None yet'], ['Ticket', d.ticketRef ?? '-']]} />
            {d.status !== 'RESOLVED' && canWrite && (
              <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                <Button variant="contained" size="small" disabled={busy !== null} onClick={() => run('rem', () => api.post(`/smo/ufm/incidents/${d.id}/remediate`, {}), { success: 'Remedy applied', then: reload })}>Remediate (auto)</Button>
                <Button size="small" variant="outlined" disabled={busy !== null} onClick={() => run('tkt', () => api.post(`/smo/ufm/incidents/${d.id}/remediate`, { mode: 'TICKET' }), { success: 'Trouble ticket opened', then: reload })}>Raise ticket</Button>
                <Button size="small" disabled={busy !== null} onClick={() => run('res', () => api.post(`/smo/ufm/incidents/${d.id}/resolve`, { note: 'Resolved from console' }), { success: 'Incident resolved', then: reload })}>Resolve</Button>
              </Stack>
            )}
            <Box><Typography variant="overline" color="text.secondary">Correlated alarms</Typography>
              <Stack spacing={0.75} sx={{ mt: 0.5 }}>{(d.alarms ?? []).map((a: any) => <Stack key={a.id} direction="row" spacing={1} alignItems="center"><StatusChip status={a.severity} /><Typography variant="body2" sx={{ flex: 1 }}>{a.title}</Typography><StatusChip status={a.status} /></Stack>)}</Stack>
            </Box>
            <Box><Typography variant="overline" color="text.secondary">Timeline</Typography><EventTimeline items={(d.timeline ?? []).map((t: any) => ({ at: t.at, title: String(t.event).replace(/_/g, ' '), message: t.detail, actor: t.actor }))} /></Box>
            {d.alarms?.[0]?.recommendedAction && <Hint title="Recommended action">{d.alarms[0].recommendedAction}</Hint>}
          </Stack>
        )}
      </Drawer>
    </>
  );
}
