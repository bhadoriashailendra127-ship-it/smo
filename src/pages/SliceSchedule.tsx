import { Alert, Autocomplete, Box, Button, Chip, Grid, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { useEffect, useMemo, useState } from 'react';
import { api } from '../api/client';
import { useAction, useApi } from '../api/hooks';
import { useAuth } from '../auth/AuthContext';
import { DataTable } from '../components/DataTable';
import { LifecycleStepper } from '../components/LifecycleStepper';
import { StatusChip } from '../components/StatusChip';
import { Hint, KV, Section, fmtShort } from '../components/ui';

const PHASES = [
  { key: 'FEASIBILITY', label: 'Feasibility', hint: 'Digital-twin check of the resource share on the chosen cells' },
  { key: 'SCHEDULED', label: 'Scheduled', hint: 'Start and end time, maintenance window, resource partition' },
  { key: 'ACTIVATED', label: 'Activated', hint: 'Resource partition configured on the cells over O1' },
  { key: 'MONITORING', label: 'Monitoring', hint: 'Per-cell latency, throughput and experience against the SLA' },
  { key: 'ADAPTED', label: 'Adapted', hint: 'Cells or share changed when the SLA is at risk' },
];
const stageIndex = (s?: string) => Math.max(0, ['UNSCHEDULED', 'SCHEDULED', 'ACTIVATED', 'MONITORING', 'ADAPTED'].indexOf(s ?? '')) + (s === 'UNSCHEDULED' ? 0 : 0);
const local = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);

export default function SliceSchedule({ slices }: { slices: any[] }) {
  const { canWrite } = useAuth();
  const { run, busy } = useAction();
  const els = useApi<any[]>('/smo/o1/elements');
  const [sid, setSid] = useState<string>('');
  const [cells, setCells] = useState<string[]>([]);
  const [startAt, setStartAt] = useState(local(new Date()));
  const [endAt, setEndAt] = useState(local(new Date(Date.now() + 14 * 86_400_000)));
  const [mw, setMw] = useState('00:00-04:00');
  const [share, setShare] = useState(15);
  const [fiveQi, setFiveQi] = useState(9);
  const [arp, setArp] = useState(8);
  const [feas, setFeas] = useState<any | null>(null);
  useEffect(() => { if (!sid && slices.length) setSid(slices[0].id); }, [slices, sid]);
  const prog = useApi<any>(sid ? `/smo/slices/${sid}/progress` : null, { poll: 15000 });
  const nrCells = useMemo(() => (els.data ?? []).filter((e) => String(e.ratType).startsWith('5G')).flatMap((e) => ((e.config?.cells ?? []) as any[]).map((c) => c.id as string)), [els.data]);
  useEffect(() => { const c = prog.data?.cells?.map((x: any) => x.cell); if (c?.length) setCells(c); }, [prog.data?.slice?.id]);

  const schedule = () => run('s', () => api.post<any>(`/smo/slices/${sid}/schedule`, { cells, startAt: new Date(startAt).toISOString(), endAt: new Date(endAt).toISOString(), maintenanceWindow: mw, resourceSharePct: share, fiveQi, arp }), { success: 'Slice scheduled', then: (r) => { setFeas(r.feasibility); prog.reload(); } });
  const p = prog.data;
  const stage = p?.stage ?? 'UNSCHEDULED';

  return (
    <Stack spacing={2.5}>
      <Hint>Schedule a slice on NR cells, check feasibility on the digital twin, then follow it per cell and adapt it when the SLA is at risk. The resource reservation (RRP) shows the partition, 5QI and ARP applied on each cell.</Hint>
      <TextField select size="small" label="Slice" value={sid} onChange={(e) => { setSid(e.target.value); setFeas(null); }} sx={{ maxWidth: 380 }}>{slices.map((s) => <MenuItem key={s.id} value={s.id}>{s.name} ({s.snssai})</MenuItem>)}</TextField>
      <Section title="Slice life cycle" subtitle={p ? `${p.slice.name}: ${stage.toLowerCase()}` : undefined}>
        <LifecycleStepper phases={PHASES} active={stage === 'UNSCHEDULED' ? 0 : stageIndex(stage)} />
      </Section>
      <Grid container spacing={2.5}>
        <Grid item xs={12} lg={5}>
          <Section title="Schedule" subtitle="Feasibility is checked before anything is stored">
            <Stack spacing={1.5}>
              <Autocomplete multiple size="small" options={nrCells} value={cells} onChange={(_, v) => setCells(v)} disabled={!canWrite} renderInput={(params) => <TextField {...params} label="NR cells" placeholder="Select cells" />} renderTags={(v, getTagProps) => v.map((o, i) => <Chip size="small" label={o} {...getTagProps({ index: i })} key={o} />)} />
              <Stack direction="row" spacing={1.5}><TextField fullWidth size="small" type="datetime-local" label="Start" value={startAt} onChange={(e) => setStartAt(e.target.value)} InputLabelProps={{ shrink: true }} disabled={!canWrite} /><TextField fullWidth size="small" type="datetime-local" label="End" value={endAt} onChange={(e) => setEndAt(e.target.value)} InputLabelProps={{ shrink: true }} disabled={!canWrite} /></Stack>
              <Stack direction="row" spacing={1.5}><TextField fullWidth size="small" label="Maintenance window" value={mw} onChange={(e) => setMw(e.target.value)} disabled={!canWrite} /><TextField fullWidth size="small" type="number" label="Resource share (%)" value={share} onChange={(e) => setShare(Number(e.target.value))} disabled={!canWrite} /></Stack>
              <Stack direction="row" spacing={1.5}><TextField fullWidth size="small" type="number" label="5QI" value={fiveQi} onChange={(e) => setFiveQi(Number(e.target.value))} disabled={!canWrite} /><TextField fullWidth size="small" type="number" label="ARP" value={arp} onChange={(e) => setArp(Number(e.target.value))} disabled={!canWrite} /></Stack>
              <Button variant="contained" disabled={!canWrite || !sid || cells.length === 0 || busy !== null} onClick={schedule}>Check feasibility and schedule</Button>
              {feas && <Alert severity={feas.verdict === 'PASS' ? 'success' : 'warning'}><b>Feasibility {feas.verdict}</b> (risk {feas.riskScore}). {(feas.reasons ?? []).join(' ')}</Alert>}
            </Stack>
          </Section>
        </Grid>
        <Grid item xs={12} lg={7}>
          <Stack spacing={2.5}>
            <Section title="Resource reservation (RRP)" actions={canWrite && p && stage !== 'UNSCHEDULED' ? <Button size="small" variant="outlined" disabled={busy !== null} onClick={() => run('a', () => api.post(`/smo/slices/${sid}/adapt`, {}), { success: 'Slice adapted', then: prog.reload })}>Adapt slice</Button> : undefined}>
              {p?.rrp ? (
                <Stack spacing={1.5}>
                  <KV cols={3} items={[['Partition', p.rrp.resourcePartition], ['5QI', `${p.rrp.fiveQi} (${p.rrp.fiveQiTableRef})`], ['ARP', p.rrp.arp]]} />
                  <DataTable rows={p.rrp.members} rowKey={(r: any) => r.cell} searchable={false} pageSize={6} columns={[{ key: 'cell', header: 'Cell', mono: true }, { key: 'sharePct', header: 'Share', align: 'right', render: (r: any) => `${r.sharePct}%` }, { key: 'endpointResourceRef', header: 'Endpoint resource', mono: true }]} />
                </Stack>
              ) : <Typography variant="body2" color="text.secondary">No reservation yet. Schedule the slice to create one.</Typography>}
              {p?.schedule && <Typography variant="caption" color="text.secondary">Scheduled {fmtShort(p.schedule.startAt)} to {fmtShort(p.schedule.endAt)}, maintenance window {p.schedule.maintenanceWindow}, feasibility {p.schedule.feasibility?.verdict}.</Typography>}
            </Section>
            <Section title="Progress per cell" subtitle="Synthetic measurements against the SLA" noPad><Box sx={{ p: 2 }}>
              <DataTable rows={p?.cells} loading={prog.loading} rowKey={(r: any) => r.cell} searchable={false} pageSize={6} empty={{ title: 'No cells in this slice yet' }}
                columns={[{ key: 'cell', header: 'Cell', mono: true }, { key: 'latencyMs', header: 'Latency', align: 'right', render: (r: any) => `${r.latencyMs} ms` }, { key: 'throughputMbps', header: 'Throughput', align: 'right', render: (r: any) => `${r.throughputMbps} Mbps` }, { key: 'prbUtilPct', header: 'PRB use', align: 'right', render: (r: any) => `${r.prbUtilPct}%` }, { key: 'qoe', header: 'Experience', render: (r: any) => <StatusChip status={r.qoe} /> }]} />
            </Box></Section>
          </Stack>
        </Grid>
      </Grid>
    </Stack>
  );
}
