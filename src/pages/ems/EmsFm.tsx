import { Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, Grid, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { useEffect, useMemo, useState } from 'react';
import { api } from '../../api/client';
import { useAction, useApi } from '../../api/hooks';
import { useAuth } from '../../auth/AuthContext';
import { DataTable } from '../../components/DataTable';
import { JsonView } from '../../components/JsonViewer';
import { StatusChip } from '../../components/StatusChip';
import { ErrorBox, Hint, Section, ago } from '../../components/ui';
import { AdapterSelect, VendorChip } from './shared';

const PRESETS = ['Fault raised', 'Fault cleared', 'Measurement', 'State change', 'Heartbeat', 'PNF registration'] as const;
const DOMAINS = ['', 'FAULT', 'MEASUREMENT', 'STATE_CHANGE', 'HEARTBEAT', 'PNF_REGISTRATION', 'SYSLOG'];

function build(preset: (typeof PRESETS)[number], source: string, cond: string, cell: string) {
  const id = `ui-${Math.random().toString(36).slice(2, 8)}`;
  const hdr = (domain: string, name: string, priority = 'Normal') => ({ domain, eventId: id, eventName: name, sourceName: source, priority, sequence: 1, version: '4.1', vesEventListenerVersion: '7.2.1', startEpochMicrosec: Date.now() * 1000, lastEpochMicrosec: Date.now() * 1000, reportingEntityName: 'aura-ui' });
  switch (preset) {
    case 'Fault raised': return { event: { commonEventHeader: hdr('fault', `Fault_${cond}`, 'High'), faultFields: { faultFieldsVersion: '4.0', alarmCondition: cond, eventSeverity: 'MAJOR', eventSourceType: 'o-ran-radio', specificProblem: `${cond} reported by ${source}`, vfStatus: 'Active' } } };
    case 'Fault cleared': return { event: { commonEventHeader: hdr('fault', `Fault_${cond}_Clear`), faultFields: { faultFieldsVersion: '4.0', alarmCondition: cond, eventSeverity: 'NORMAL', eventSourceType: 'o-ran-radio', specificProblem: `${cond} cleared`, vfStatus: 'Idle' } } };
    case 'Measurement': return { event: { commonEventHeader: hdr('measurement', 'PM_Report'), measurementFields: { measurementFieldsVersion: '4.0', measurementInterval: 900, additionalFields: { cell, PRB_UTIL_DL: '71.5', DL_THROUGHPUT_MBPS: '412.8', LATENCY_MS: '9.4' } } } };
    case 'State change': return { event: { commonEventHeader: hdr('stateChange', 'StateChange'), stateChangeFields: { stateChangeFieldsVersion: '4.0', oldState: 'inService', newState: 'inService', stateInterface: 'o1' } } };
    case 'Heartbeat': return { event: { commonEventHeader: hdr('heartbeat', 'Heartbeat'), heartbeatFields: { heartbeatFieldsVersion: '3.0', heartbeatInterval: 60 } } };
    default: return { event: { commonEventHeader: hdr('pnfRegistration', 'pnfRegistration'), pnfRegistrationFields: { pnfRegistrationFieldsVersion: '2.1', serialNumber: 'SN-0001', vendorName: 'Synthetic', modelNumber: 'ORU-X' } } };
  }
}

export default function EmsFm() {
  const { canWrite } = useAuth();
  const { run, busy } = useAction();
  const adapters = useApi<any[]>('/smo/o1/adapters');
  const elements = useApi<any[]>('/smo/o1/elements');
  const [domain, setDomain] = useState('');
  const events = useApi<any[]>('/smo/o1/ves/events', { params: { domain, limit: 150 }, poll: 10_000 });
  const [mapAdapter, setMapAdapter] = useState('');
  const maps = useApi<any[]>('/smo/o1/alarm-mappings', { params: { adapterId: mapAdapter } });
  const allMaps = useApi<any[]>('/smo/o1/alarm-mappings');
  const [preset, setPreset] = useState<(typeof PRESETS)[number]>('Fault raised');
  const [elId, setElId] = useState('');
  const [cond, setCond] = useState('');
  const [text, setText] = useState('');
  const [resp, setResp] = useState<any | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [detail, setDetail] = useState<any | null>(null);

  const els = elements.data ?? [];
  const el = els.find((e) => e.id === elId) ?? els[0];
  const codes = useMemo(() => (allMaps.data ?? []).filter((m) => m.adapterId === el?.adapterId), [allMaps.data, el]);
  useEffect(() => { if (el && !elId) setElId(el.id); }, [el, elId]);
  useEffect(() => { if (codes.length && !codes.some((c) => c.vendorAlarmCode === cond)) setCond(codes[0].vendorAlarmCode); }, [codes, cond]);
  useEffect(() => { if (el) setText(JSON.stringify(build(preset, el.name, cond || 'LINK_FAILURE', el.config?.cells?.[0]?.id ?? el.name), null, 2)); }, [preset, el, cond]);

  const send = async () => {
    let body: any; try { body = JSON.parse(text); } catch (e) { setErr((e as Error).message); return; }
    setErr(null);
    await run('ves', () => api.post<any>('/smo/o1/ves/eventListener/v7', body), { success: 'Event accepted by the VES listener', then: (r) => { setResp(r); events.reload(); } });
  };

  return (
    <>
      <ErrorBox error={events.error} onRetry={events.reload} />
      <Grid container spacing={2.5} sx={{ mb: 2.5 }}>
        <Grid item xs={12} lg={6}>
          <Section title="VES 7.x event tester" subtitle="Send a vendor-neutral event exactly as an EMS or node would" sx={{ height: '100%' }}>
            <Stack spacing={2}>
              <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>{PRESETS.map((p) => <Chip key={p} clickable label={p} color={preset === p ? 'primary' : 'default'} variant={preset === p ? 'filled' : 'outlined'} onClick={() => setPreset(p)} />)}</Stack>
              <Stack direction={{ xs: 'column', sm: 'row' }} spacing={1.5}>
                <TextField select size="small" label="Source element" value={el?.id ?? ''} onChange={(e) => setElId(e.target.value)} sx={{ flex: 1 }}>{els.map((e) => <MenuItem key={e.id} value={e.id}>{e.name} · {e.vendor}</MenuItem>)}</TextField>
                {preset.startsWith('Fault') && <TextField select size="small" label="Vendor alarm code" value={cond} onChange={(e) => setCond(e.target.value)} sx={{ flex: 1 }}>{codes.map((c) => <MenuItem key={c.id} value={c.vendorAlarmCode}>{c.vendorAlarmCode} · {c.vendorAlarmName}</MenuItem>)}</TextField>}
              </Stack>
              <TextField multiline minRows={10} maxRows={18} label="Event payload" value={text} onChange={(e) => setText(e.target.value)} error={!!err} helperText={err} InputProps={{ sx: { fontFamily: 'ui-monospace, Menlo, monospace', fontSize: 12.5 } }} />
              <Stack direction="row" spacing={1}><Button variant="contained" disabled={!canWrite || busy !== null} onClick={send}>Send to listener</Button><Typography variant="caption" color="text.secondary" sx={{ alignSelf: 'center' }}>POST /api/smo/o1/ves/eventListener/v7</Typography></Stack>
              {resp && <JsonView value={resp} maxHeight={200} title="Listener response" />}
            </Stack>
          </Section>
        </Grid>
        <Grid item xs={12} lg={6}>
          <Section title="What happens to an event" sx={{ height: '100%' }}>
            <Stack spacing={1.25}>
              {[['1', 'Received', 'The listener validates the VES common event header.'], ['2', 'Mapped', 'Vendor alarm codes become canonical alarm types, severities and probable causes.'], ['3', 'Published', 'The event is placed on a Kafka topic (ran-faults, ran-pm, ran-heartbeat ...).'], ['4', 'Correlated', 'New alarms are correlated by UFM into incidents with a root cause.'], ['5', 'Exposed', 'rApps read them over R1 OAM-FM; an OSS reads them over TMF642.']].map(([n, t, d]) => (
                <Stack key={n} direction="row" spacing={1.5}><Box sx={{ width: 28, height: 28, borderRadius: 99, bgcolor: 'primary.main', color: '#fff', display: 'grid', placeItems: 'center', fontWeight: 800, fontSize: 13, flexShrink: 0 }}>{n}</Box><Box><Typography variant="body2" sx={{ fontWeight: 700 }}>{t}</Typography><Typography variant="body2" color="text.secondary">{d}</Typography></Box></Stack>
              ))}
              <Hint>Raise a fault, then open Alarms and incidents to see the alarm and its correlation. Send the same code with severity NORMAL to clear it.</Hint>
            </Stack>
          </Section>
        </Grid>
      </Grid>

      <Section title="Received events" sx={{ mb: 2.5 }} noPad><Box sx={{ p: 2 }}>
        <DataTable rows={events.data} loading={events.loading} rowKey={(r) => r.id} onRowClick={setDetail} searchPlaceholder="Search events..." defaultSort={{ key: 'receivedAt', dir: 'desc' }} empty={{ title: 'No events received' }}
          toolbar={<TextField select size="small" label="Domain" value={domain} onChange={(e) => setDomain(e.target.value)} sx={{ minWidth: 190 }}>{DOMAINS.map((d) => <MenuItem key={d} value={d}>{d ? d.replace('_', ' ') : 'All domains'}</MenuItem>)}</TextField>}
          columns={[{ key: 'receivedAt', header: 'Received', render: (r) => ago(r.receivedAt), width: 90 }, { key: 'domain', header: 'Domain', render: (r) => <StatusChip status={r.domain === 'FAULT' ? 'FAULT' : 'INFO'} label={r.domain} tone={r.domain === 'FAULT' ? 'bad' : 'info'} /> }, { key: 'eventName', header: 'Event' }, { key: 'sourceName', header: 'Source', mono: true }, { key: 'v', header: 'Vendor', value: (r) => r.managedElement?.vendor, render: (r) => r.managedElement ? <VendorChip vendor={r.managedElement.vendor} /> : '-' }, { key: 'priority', header: 'Priority', width: 90 }, { key: 'kafkaTopic', header: 'Topic', mono: true }]} />
      </Box></Section>

      <Section title="Vendor alarm mappings" subtitle="How each vendor's alarm codes become canonical alarms" noPad><Box sx={{ p: 2 }}>
        <DataTable rows={maps.data} loading={maps.loading} rowKey={(r) => r.id} searchPlaceholder="Search alarm codes..." toolbar={<AdapterSelect adapters={adapters.data ?? []} value={mapAdapter} onChange={setMapAdapter} allLabel="All vendors" label="Vendor" minWidth={180} />}
          columns={[{ key: 'vendorAlarmCode', header: 'Vendor code', mono: true }, { key: 'v', header: 'Vendor', value: (r) => r.adapter?.vendor, render: (r) => <VendorChip vendor={r.adapter?.vendor} /> }, { key: 'vendorAlarmName', header: 'Vendor alarm' }, { key: 'canonicalType', header: 'Canonical type' }, { key: 'perceivedSeverity', header: 'Severity', render: (r) => <StatusChip status={r.perceivedSeverity} /> }, { key: 'probableCause', header: 'Probable cause' }, { key: 'autoHeal', header: 'Auto-heal', value: (r) => r.autoHeal, render: (r) => (r.autoHeal ? 'Yes' : 'No'), width: 90 }]} />
      </Box></Section>

      <Dialog open={!!detail} onClose={() => setDetail(null)} maxWidth="md" fullWidth>
        <DialogTitle>{detail?.eventName}</DialogTitle>
        <DialogContent>{detail && <Stack spacing={1.5} sx={{ mt: 1 }}><Typography variant="caption" color="text.secondary">{detail.sourceName} · topic {detail.kafkaTopic}{detail.alarmId ? ' · raised an alarm' : ''}</Typography><JsonView value={detail.payload} maxHeight={460} /></Stack>}</DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}><Button onClick={() => setDetail(null)}>Close</Button></DialogActions>
      </Dialog>
    </>
  );
}
