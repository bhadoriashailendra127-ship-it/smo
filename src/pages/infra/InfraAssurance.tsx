import { Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, Grid, MenuItem, Stack, Tab, Tabs, TextField, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { useMemo, useState } from 'react';
import { useApi } from '../../api/hooks';
import { LineChart, SERIES_COLORS } from '../../components/Charts';
import { DataTable } from '../../components/DataTable';
import { StatusChip } from '../../components/StatusChip';
import { ErrorBox, Hint, KV, Loading, Section, Stat, fmtTime } from '../../components/ui';
import { brand } from '../../theme';

const SEV_COLOR: Record<string, string> = { CRITICAL: brand.red, MAJOR: brand.orange, MINOR: brand.amber, WARNING: brand.violet, CLEARED: brand.green };
const SevChip = ({ v }: { v: string }) => <Chip size="small" label={v} sx={{ fontWeight: 800, bgcolor: alpha(SEV_COLOR[v] ?? brand.slate, 0.14), color: SEV_COLOR[v] ?? brand.slate }} />;

const camel = (s: string) => s.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase());

/** Generic table for one device-inventory section. */
function SectionTable({ data }: { data: any }) {
  const cols: string[] = data.columns ?? [];
  return (
    <Stack spacing={2}>
      {data.bootMode && <KV cols={2} items={[['Boot mode', data.bootMode]]} />}
      {data.redundancyHealth && <KV cols={4} items={[['Power redundancy health', data.redundancyHealth], ['Power redundancy state', data.redundancyState], ['High efficiency mode', data.highEfficiencyMode], ['Power reading', `${data.powerReadingWatts} W`]]} />}
      {data.role && <KV cols={2} items={[['Role of the device', data.role], ['Configured on', fmtTime(data.configurationDate)], ['Kernel', data.kernel], ['Operating system', data.os], ['Cluster', data.cluster?.name], ['Nodes', (data.cluster?.nodes ?? []).map((n: any) => `${n.name} (${n.role})`).join(', ')]]} />}
      {(data.controllers ?? []).map((c: any, i: number) => <Section key={i} title="Array controller" dense><KV cols={4} items={[['Health', c.health], ['Model', c.model], ['Serial number', c.serial], ['Firmware', c.firmware], ['Location', c.location], ['Logical volumes', c.logicalVolumes], ['Physical devices', c.physicalDevices]]} /></Section>)}
      {cols.length > 0 && (
        <DataTable
          rows={data.rows}
          rowKey={(r: any) => JSON.stringify(r)}
          searchable={cols.length > 3}
          searchPlaceholder="Search..."
          pageSize={8}
          columns={cols.map((c) => ({ key: c, header: camel(c), render: (r: any) => (c === 'health' || c === 'status' || c === 'state' ? <StatusChip status={String(r[c]).toUpperCase()} /> : String(r[c] ?? '')), value: (r: any) => String(r[c] ?? '') }))}
        />
      )}
      {data.note && <Typography variant="caption" color="text.secondary">{data.note}</Typography>}
    </Stack>
  );
}

/** Device inventory detail: health, firmware, processors, PCI, OCP, memory, network, boot, UEFI, storage, power, software. */
export function InventoryDialog({ device, onClose }: { device: { id: string; name: string } | null; onClose: () => void }) {
  const secs = useApi<any[]>('/smo/infra/inventory-sections');
  const [sec, setSec] = useState('health');
  const d = useApi<any>(device ? `/smo/infra/devices/${device.id}/inventory/${sec}` : null);
  const [iface, setIface] = useState(0);
  return (
    <Dialog open={!!device} onClose={onClose} maxWidth="lg" fullWidth>
      <DialogTitle>Inventory of {device?.name}</DialogTitle>
      <DialogContent>
        <Tabs value={sec} onChange={(_, v) => { setSec(v); setIface(0); }} variant="scrollable" scrollButtons="auto" sx={{ mb: 2 }}>
          {(secs.data ?? []).map((s) => <Tab key={s.key} value={s.key} label={s.label} />)}
        </Tabs>
        <ErrorBox error={d.error} onRetry={d.reload} />
        {!d.data || d.data.section !== sec ? <Loading rows={4} /> : sec === 'network' ? (
          <Grid container spacing={2}>
            <Grid item xs={12} md={5}>
              <Stack spacing={0.75}>{(d.data.rows ?? []).map((r: any, i: number) => (
                <Box key={r.name} onClick={() => setIface(i)} sx={{ p: 1.25, borderRadius: 2, border: '1px solid', borderColor: i === iface ? 'primary.main' : 'divider', cursor: 'pointer', bgcolor: i === iface ? alpha(brand.blue, 0.06) : 'transparent' }}>
                  <Stack direction="row" justifyContent="space-between"><Typography variant="body2" fontWeight={700}>{r.name}</Typography><StatusChip status={String(r.state).toUpperCase()} /></Stack>
                  <Typography variant="caption" color="text.secondary">{r.speed} - {r.mac}</Typography>
                </Box>
              ))}</Stack>
            </Grid>
            <Grid item xs={12} md={7}>
              {(() => { const r = d.data.rows?.[iface]; return r ? <Stack spacing={1.5}>
                <Section title="General" dense><KV cols={2} items={[['Name', r.name], ['MAC address', r.mac], ['Speed', r.speed], ['State', r.state]]} /></Section>
                <Section title="IPv4" dense><KV cols={2} items={[['Address', r.ipv4.address], ['Prefix length', r.ipv4.prefix], ['Gateway', r.ipv4.gateway], ['Source', r.ipv4.source]]} /></Section>
                <Section title="IPv6" dense><KV cols={2} items={[['Address', r.ipv6.address], ['Prefix length', r.ipv6.prefix], ['Source', r.ipv6.source]]} /></Section>
                <Section title="DHCPv4 / DHCPv6" dense><KV cols={2} items={[['DHCPv4 enabled', String(r.dhcpv4.enabled)], ['Use DHCP DNS', String(r.dhcpv4.useDns)], ['Use DHCP NTP', String(r.dhcpv4.useNtp)], ['DHCPv6 enabled', String(r.dhcpv6.enabled)]]} /></Section>
              </Stack> : null; })()}
            </Grid>
          </Grid>
        ) : <SectionTable data={d.data} />}
        <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mt: 2 }}>Source: {d.data?.source ?? 'Redfish'} - synthetic data. Section availability depends on the server model.</Typography>
      </DialogContent>
      <DialogActions><Button onClick={onClose}>Close</Button></DialogActions>
    </Dialog>
  );
}

/** Performance dashboards: OS, hardware and virtualization metric groups (178 metrics in 24 groups). */
export function Performance() {
  const cat = useApi<any>('/smo/infra/metrics/catalogue');
  const devs = useApi<any[]>('/smo/infra/devices');
  const [layer, setLayer] = useState('OS');
  const [group, setGroup] = useState('os-cpu');
  const [device, setDevice] = useState('');
  const groups = useMemo(() => (cat.data?.groups ?? []).filter((g: any) => g.layer === layer), [cat.data, layer]);
  const g = (cat.data?.groups ?? []).find((x: any) => x.key === group);
  const ser = useApi<any>('/smo/infra/metrics/series', { params: { group, deviceId: device || undefined } });
  const pick = (l: string) => { setLayer(l); const first = (cat.data?.groups ?? []).find((x: any) => x.layer === l); if (first) setGroup(first.key); };
  return (
    <Stack spacing={2.5}>
      <ErrorBox error={cat.error ?? ser.error} onRetry={() => { cat.reload(); ser.reload(); }} />
      <Grid container spacing={2.5}>
        {[['Metric groups', cat.data?.groups?.length], ['Metrics', cat.data?.totalMetrics], ['Layers', 3]].map(([k, v]) => <Grid item xs={4} md={2} key={String(k)}><Section><Stat label={String(k)} value={v ?? '-'} /></Section></Grid>)}
        <Grid item xs={12} md={6}><Hint>Infrastructure performance is collected from the operating system, the hardware (Redfish) and the virtualization layer (Kubernetes) and stored as time series. Values here are synthetic.</Hint></Grid>
      </Grid>
      <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap" useFlexGap>
        <Tabs value={layer} onChange={(_, v) => pick(v)}>{['OS', 'Hardware', 'Virtualization'].map((l) => <Tab key={l} value={l} label={l === 'OS' ? 'Operating system' : l} />)}</Tabs>
        <TextField select size="small" label="Device" value={device} onChange={(e) => setDevice(e.target.value)} sx={{ minWidth: 220 }}>
          <MenuItem value="">First device</MenuItem>
          {(devs.data ?? []).map((d) => <MenuItem key={d.id} value={d.id}>{d.name}</MenuItem>)}
        </TextField>
      </Stack>
      <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
        {groups.map((x: any) => <Chip key={x.key} label={`${x.group} (${x.metrics.length})`} color={x.key === group ? 'primary' : 'default'} variant={x.key === group ? 'filled' : 'outlined'} onClick={() => setGroup(x.key)} />)}
      </Stack>
      <Section title={`${g?.group ?? ''} metrics - ${ser.data?.device ?? ''}`} subtitle="Last 24 hours, 30-minute samples (first six metrics of the group are charted)">
        {ser.loading && !ser.data ? <Loading rows={3} /> : (
          <Grid container spacing={2}>
            {(ser.data?.metrics ?? []).map((m: any, i: number) => (
              <Grid item xs={12} md={6} key={m.name}>
                <Typography variant="subtitle2">{m.name} <Typography component="span" variant="caption" color="text.secondary">({m.unit})</Typography></Typography>
                <LineChart height={130} unit={m.unit === 'NA' ? '' : m.unit} series={[{ name: m.name, color: SERIES_COLORS[i % SERIES_COLORS.length], points: m.series.map((p: any) => ({ t: Date.parse(p.t), v: p.v })) }]} />
              </Grid>
            ))}
          </Grid>
        )}
      </Section>
      <Section title={`Metric definitions - ${g?.group ?? ''}`} noPad>
        <Box sx={{ p: 2 }}><DataTable rows={g?.metrics} rowKey={(m: any) => m.name} pageSize={8} columns={[{ key: 'name', header: 'Metric name' }, { key: 'description', header: 'Description' }, { key: 'unit', header: 'Unit', width: 90 }]} /></Box>
      </Section>
    </Stack>
  );
}

/** Alarms (Redfish/SNMP events mapped to X.733) and logs (syslog). */
export function AlarmsLogs() {
  const [view, setView] = useState<'alarms' | 'logs'>('alarms');
  const [days, setDays] = useState(7);
  const [sev, setSev] = useState('');
  const from = useMemo(() => new Date(Date.now() - days * 86400_000).toISOString(), [days]);
  const al = useApi<any>(view === 'alarms' ? '/smo/infra/alarms' : null, { params: { from, severity: sev || undefined } });
  const lg = useApi<any>(view === 'logs' ? '/smo/infra/logs' : null, { params: { from, level: sev || undefined } });
  return (
    <Stack spacing={2.5}>
      <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap" useFlexGap>
        <Tabs value={view} onChange={(_, v) => { setView(v); setSev(''); }}><Tab value="alarms" label="Alarms" /><Tab value="logs" label="Logs" /></Tabs>
        <TextField select size="small" label="Period" value={days} onChange={(e) => setDays(Number(e.target.value))} sx={{ minWidth: 140 }}>{[1, 3, 7].map((d) => <MenuItem key={d} value={d}>Last {d} day{d > 1 ? 's' : ''}</MenuItem>)}</TextField>
        <TextField select size="small" label={view === 'alarms' ? 'Severity' : 'Level'} value={sev} onChange={(e) => setSev(e.target.value)} sx={{ minWidth: 150 }}>
          <MenuItem value="">All</MenuItem>
          {(view === 'alarms' ? ['CRITICAL', 'MAJOR', 'MINOR', 'WARNING'] : ['info', 'notice', 'warning', 'err']).map((s) => <MenuItem key={s} value={s}>{s}</MenuItem>)}
        </TextField>
      </Stack>
      <Hint>{view === 'alarms' ? 'Alarms come from hardware Redfish events and SNMP operating-system events. A dedicated mapping converts each event to the ITU-T X.733 alarm format (event type, probable cause, perceived severity).' : 'Logs are syslog messages collected from the devices over the selected period.'}</Hint>
      <ErrorBox error={al.error ?? lg.error} />
      {view === 'alarms' ? (
        <DataTable rows={al.data?.alarms} loading={al.loading} rowKey={(r: any) => r.id} defaultSort={{ key: 'raisedAt', dir: 'desc' }} searchPlaceholder="Search alarms, devices, causes..."
          columns={[{ key: 'raisedAt', header: 'Raised', render: (r: any) => fmtTime(r.raisedAt), value: (r: any) => r.raisedAt }, { key: 'device', header: 'Device' }, { key: 'site', header: 'Site' }, { key: 'source', header: 'Source', width: 90 }, { key: 'event', header: 'Event' },
            { key: 'sev', header: 'Severity', render: (r: any) => <SevChip v={r.x733.perceivedSeverity} />, value: (r: any) => r.x733.perceivedSeverity }, { key: 'type', header: 'X.733 event type', value: (r: any) => r.x733.eventType }, { key: 'cause', header: 'Probable cause', value: (r: any) => r.x733.probableCause },
            { key: 'state', header: 'State', render: (r: any) => <StatusChip status={r.state} /> }]} />
      ) : (
        <DataTable rows={lg.data?.logs} loading={lg.loading} rowKey={(r: any) => `${r.time}${r.host}${r.message}`} defaultSort={{ key: 'time', dir: 'desc' }} searchPlaceholder="Search logs..."
          columns={[{ key: 'time', header: 'Time', render: (r: any) => fmtTime(r.time), value: (r: any) => r.time }, { key: 'host', header: 'Host' }, { key: 'facility', header: 'Facility', width: 90 }, { key: 'level', header: 'Level', width: 90 }, { key: 'program', header: 'Program' }, { key: 'message', header: 'Message' }]} />
      )}
    </Stack>
  );
}

/** Job management: operations on devices, xNFs, cells, clusters and sites. */
export function Jobs() {
  const [entity, setEntity] = useState('');
  const j = useApi<any>('/smo/jobs', { params: { entity: entity || undefined }, poll: 8000 });
  return (
    <Stack spacing={2.5}>
      <Stack direction="row" spacing={1.5} alignItems="center">
        <TextField select size="small" label="Entity" value={entity} onChange={(e) => setEntity(e.target.value)} sx={{ minWidth: 180 }}>
          <MenuItem value="">All</MenuItem>{['Device', 'Site', 'xNF', 'Flow', 'RAN task'].map((s) => <MenuItem key={s} value={s}>{s}</MenuItem>)}
        </TextField>
        <Typography variant="body2" color="text.secondary">{j.data?.total ?? 0} jobs</Typography>
      </Stack>
      <Hint>Every operation is a tracked job: device operations, xNF and cell operations, zero-touch flows and RAN tasks. Flow jobs open in the flow viewer, which shows the microservice that acts on each step.</Hint>
      <ErrorBox error={j.error} onRetry={j.reload} />
      <DataTable rows={j.data?.jobs} loading={j.loading} rowKey={(r: any) => r.id} defaultSort={{ key: 'startedAt', dir: 'desc' }} searchPlaceholder="Search jobs..."
        columns={[{ key: 'startedAt', header: 'Started', render: (r: any) => fmtTime(r.startedAt), value: (r: any) => r.startedAt }, { key: 'entity', header: 'Entity', width: 100 }, { key: 'operation', header: 'Operation' }, { key: 'target', header: 'Target' }, { key: 'status', header: 'Status', render: (r: any) => <StatusChip status={r.status} /> }, { key: 'startedBy', header: 'By', width: 100 }, { key: 'detail', header: 'Detail' }]} />
    </Stack>
  );
}
