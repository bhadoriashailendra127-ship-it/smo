import Dns from '@mui/icons-material/Dns';
import MoreVert from '@mui/icons-material/MoreVert';
import PlayArrow from '@mui/icons-material/PlayArrow';
import { Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, Drawer, Grid, IconButton, LinearProgress, Menu, MenuItem, Stack, Tab, Tabs, TextField, Typography } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../api/client';
import { useAction, useApi } from '../api/hooks';
import { useAuth } from '../auth/AuthContext';
import { Donut } from '../components/Charts';
import { useConfirm } from '../components/ConfirmDialog';
import { DataTable } from '../components/DataTable';
import { JsonEditorDialog, JsonView } from '../components/JsonViewer';
import { IfaceChip } from '../components/Microservice';
import { StatusChip } from '../components/StatusChip';
import { ErrorBox, Hint, KV, PageHeader, Section, Stat, SyntheticBadge, ago } from '../components/ui';
import { brand } from '../theme';
import { AlarmsLogs, InventoryDialog, Jobs, Performance } from './infra/InfraAssurance';
import { XnfManagement } from './infra/XnfManagement';

const TABS = [
  { key: 'overview', label: 'Overview (FOCOM)' },
  { key: 'devices', label: 'Devices' },
  { key: 'sites', label: 'Sites' },
  { key: 'templates', label: 'Templates' },
  { key: 'clusters', label: 'Clusters and CNFs (NFO)' },
  { key: 'xnf', label: 'xNF management and catalogue' },
  { key: 'performance', label: 'Performance' },
  { key: 'alarms', label: 'Alarms and logs' },
  { key: 'jobs', label: 'Jobs' },
  { key: 'inventory', label: 'Inventory model' },
];
const OPS: Array<{ op: string; label: string; from: string[] }> = [
  { op: 'allocate', label: 'Allocate and discover', from: ['UNDEPLOYED'] },
  { op: 'bios-config', label: 'BIOS / UEFI configuration', from: ['DEPLOYED', 'ALLOCATED'] },
  { op: 'firmware-update', label: 'Firmware update', from: ['DEPLOYED', 'ALLOCATED'] },
  { op: 'power-cycle', label: 'Force power cycle', from: ['DEPLOYED', 'ALLOCATED'] },
  { op: 'reset', label: 'Reset', from: ['DEPLOYED', 'ALLOCATED'] },
  { op: 'decommission', label: 'Decommission', from: ['DEPLOYED', 'ALLOCATED', 'FAILED'] },
];
const STATUS_COLOR: Record<string, string> = { UNDEPLOYED: brand.slate, ALLOCATED: brand.violet, DEPLOYING: brand.orange, DEPLOYED: brand.green, FAILED: brand.red };

export default function Infrastructure() {
  const { tab = 'overview' } = useParams();
  const nav = useNavigate();
  const current = TABS.some((t) => t.key === tab) ? tab : 'overview';
  return (
    <>
      <PageHeader title="Infrastructure and cloud" subtitle="Federated O-Cloud orchestration (FOCOM) and network function orchestration (NFO): bare-metal devices, sites, templates, Kubernetes clusters and RAN CNFs, with Day-1 and Day-2 operations as tracked jobs." icon={<Dns />}
        badge={<IfaceChip name="O2-IMS / O2-DMS" />} actions={<SyntheticBadge label="Synthetic Redfish / O2" />} />
      <Tabs value={current} onChange={(_, v) => nav(v === 'overview' ? '/infra' : `/infra/${v}`)} variant="scrollable" scrollButtons="auto" sx={{ mb: 2.5 }}>
        {TABS.map((t) => <Tab key={t.key} value={t.key} label={t.label} />)}
      </Tabs>
      {current === 'overview' && <Overview />}
      {current === 'devices' && <Devices />}
      {current === 'sites' && <Sites />}
      {current === 'templates' && <Templates />}
      {current === 'clusters' && <Clusters />}
      {current === 'inventory' && <InventoryModel />}
      {current === 'xnf' && <XnfManagement />}
      {current === 'performance' && <Performance />}
      {current === 'alarms' && <AlarmsLogs />}
      {current === 'jobs' && <Jobs />}
    </>
  );
}

function Overview() {
  const nav = useNavigate();
  const { canWrite } = useAuth();
  const devices = useApi<any[]>('/smo/infra/devices', { poll: 8000 });
  const focom = useApi<any>('/smo/focom/overview', { poll: 15000 });
  const by = (s: string) => (devices.data ?? []).filter((d) => d.status === s).length;
  const donut = ['UNDEPLOYED', 'ALLOCATED', 'DEPLOYING', 'DEPLOYED', 'FAILED'].map((s) => ({ label: s.toLowerCase(), value: by(s), color: STATUS_COLOR[s] })).filter((x) => x.value > 0);
  return (
    <Stack spacing={2.5}>
      <ErrorBox error={devices.error ?? focom.error} onRetry={() => { devices.reload(); focom.reload(); }} />
      <Grid container spacing={2.5}>
        <Grid item xs={12} lg={5}>
          <Section title="Device pool" subtitle="Bare-metal servers known to FOCOM">
            <Stack direction="row" spacing={3} alignItems="center">
              <Donut data={donut.length ? donut : [{ label: 'none', value: 1, color: brand.mist }]} center={{ top: (devices.data ?? []).length, bottom: 'devices' }} />
              <Stack spacing={0.5}>{['UNDEPLOYED', 'ALLOCATED', 'DEPLOYING', 'DEPLOYED', 'FAILED'].map((s) => <Stack key={s} direction="row" spacing={1} alignItems="center"><Box sx={{ width: 10, height: 10, borderRadius: 0.5, bgcolor: STATUS_COLOR[s] }} /><Typography variant="body2" sx={{ minWidth: 92 }}>{s.toLowerCase()}</Typography><Typography variant="body2" sx={{ fontWeight: 800 }}>{by(s)}</Typography></Stack>)}</Stack>
            </Stack>
          </Section>
        </Grid>
        <Grid item xs={12} lg={7}>
          <Section title="Cloud footprint" subtitle="O-Cloud resources registered over O2-IMS">
            <Grid container spacing={2}>
              <Grid item xs={4}><Stat label="O-Clouds" value={focom.data?.totals.clouds ?? '-'} /></Grid>
              <Grid item xs={4}><Stat label="CNFs" value={focom.data?.totals.cnfs ?? '-'} /></Grid>
              <Grid item xs={4}><Stat label="Open infra alarms" value={focom.data?.totals.alarms ?? '-'} color={focom.data?.totals.alarms ? brand.orange : undefined} /></Grid>
            </Grid>
            <Stack spacing={1.25} sx={{ mt: 2 }}>
              {(focom.data?.resources ?? []).map((r: any) => (
                <Box key={r.id}>
                  <Stack direction="row" justifyContent="space-between"><Typography variant="body2" sx={{ fontWeight: 700 }}>{r.name} <Typography component="span" variant="caption" color="text.secondary">{r.cloudRegion} · {r.platform}</Typography></Typography><StatusChip status={r.status} /></Stack>
                  <Stack direction="row" spacing={1.5} alignItems="center"><Typography variant="caption" sx={{ width: 70 }}>CPU {r.cpuPct}%</Typography><LinearProgress variant="determinate" value={r.cpuPct} sx={{ flex: 1, height: 6, borderRadius: 3 }} /><Typography variant="caption" sx={{ width: 90 }}>Memory {r.memoryPct}%</Typography></Stack>
                </Box>
              ))}
            </Stack>
          </Section>
        </Grid>
      </Grid>
      <Section title="Zero-touch site deployment" subtitle="One trigger deploys infrastructure, CNFs and RAN configuration for a new site.">
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} alignItems={{ md: 'center' }}>
          <Typography variant="body2" sx={{ flex: 1 }}>Add a server to the pool, allocate it to a site, then start the end-to-end flow. FOCOM builds the cluster, NFO deploys the vCU / vDU CNFs and RAN configuration creates the network elements and cells. Every step names the microservice that acts.</Typography>
          <Button variant="contained" startIcon={<PlayArrow />} disabled={!canWrite} onClick={() => nav('/flows/def/ztp-e2e-site-deployment')}>Open the zero-touch flow</Button>
        </Stack>
      </Section>
      <Section title="FOCOM lifecycle" subtitle="What the infrastructure orchestrator does over O2-IMS and O2-DMS">
        <Stack component="ol" spacing={0.5} sx={{ m: 0, pl: 2.5 }}>{(focom.data?.lifecycle ?? []).map((l: string) => <li key={l}><Typography variant="body2">{l}</Typography></li>)}</Stack>
      </Section>
    </Stack>
  );
}

function Devices() {
  const nav = useNavigate();
  const { canWrite } = useAuth();
  const confirm = useConfirm();
  const { run, busy } = useAction();
  const devices = useApi<any[]>('/smo/infra/devices', { poll: 6000 });
  const [menu, setMenu] = useState<{ el: HTMLElement; d: any } | null>(null);
  const [detail, setDetail] = useState<string | null>(null);
  const [add, setAdd] = useState(false);
  const [f, setF] = useState({ name: '', region: 'Hanoi', site: '', mgmtIp: '', vendor: 'Redfish-capable edge server', model: '1U x86 edge, 2 x 32 cores' });
  const op = async (d: any, o: (typeof OPS)[number]) => {
    setMenu(null);
    if (o.op === 'decommission' && !(await confirm({ title: `Decommission ${d.name}?`, body: 'The server is wiped and returned to the undeployed pool.', confirmLabel: 'Decommission', danger: true }))) return;
    await run(o.op, () => api.post<any>(`/smo/infra/devices/${d.id}/${o.op}`), { success: `${o.label} started`, then: (r) => nav(`/flows/run/${r.id}`) });
  };
  return (
    <>
      <ErrorBox error={devices.error} onRetry={devices.reload} />
      <Section noPad>
        <Box sx={{ p: 2 }}>
          <DataTable rows={devices.data} loading={devices.loading} rowKey={(r) => r.id} searchPlaceholder="Search devices, sites, regions..." onRowClick={(r) => setDetail(r.id)}
            toolbar={canWrite ? <Button variant="contained" onClick={() => setAdd(true)}>Onboard device</Button> : undefined} empty={{ title: 'No devices yet', hint: 'Onboard a server to start.' }}
            columns={[
              { key: 'name', header: 'Device' }, { key: 'region', header: 'Region' }, { key: 'site', header: 'Site' },
              { key: 'status', header: 'Status', render: (r) => <StatusChip status={r.status} tone={r.status === 'ALLOCATED' ? 'violet' : r.status === 'UNDEPLOYED' ? 'neutral' : undefined} /> },
              { key: 'health', header: 'Health', render: (r) => <StatusChip status={r.health} /> },
              { key: 'firmware', header: 'Firmware', mono: true }, { key: 'clusterName', header: 'Cluster', value: (r) => r.clusterName ?? '-' },
              { key: 'act', header: '', sortable: false, align: 'right', render: (r) => canWrite ? <IconButton size="small" aria-label={`Actions for ${r.name}`} onClick={(e) => { e.stopPropagation(); setMenu({ el: e.currentTarget, d: r }); }}><MoreVert /></IconButton> : null },
            ]} />
        </Box>
      </Section>
      <Menu anchorEl={menu?.el} open={!!menu} onClose={() => setMenu(null)}>
        {OPS.map((o) => {
          const ok = menu ? o.from.includes(menu.d.status) : false;
          return <MenuItem key={o.op} disabled={!ok || busy !== null} onClick={() => menu && op(menu.d, o)}>{o.label}</MenuItem>;
        })}
        <MenuItem disabled={!menu || !['UNDEPLOYED', 'FAILED'].includes(menu.d.status) || busy !== null} sx={{ color: 'error.main' }} onClick={async () => { const d = menu!.d; setMenu(null); if (await confirm({ title: `Delete ${d.name}?`, body: 'Removes the device from the inventory.', confirmLabel: 'Delete', danger: true })) await run('del', () => api.del(`/smo/infra/devices/${d.id}`), { success: 'Device deleted', then: devices.reload }); }}>Delete from inventory</MenuItem>
      </Menu>
      <DeviceDrawer id={detail} onClose={() => setDetail(null)} />
      <Dialog open={add} onClose={() => setAdd(false)} fullWidth maxWidth="sm">
        <DialogTitle>Onboard a device</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>Adds the server to the pool of undeployed devices (step 1 of the zero-touch flow). Allocate it afterwards to discover its hardware over Redfish.</Typography>
          <Grid container spacing={2}>
            <Grid item xs={12} sm={6}><TextField fullWidth size="small" label="Device name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} helperText="letters, digits, hyphens" /></Grid>
            <Grid item xs={12} sm={6}><TextField fullWidth size="small" label="Site" value={f.site} onChange={(e) => setF({ ...f, site: e.target.value })} helperText="for example HUE-EDGE-01" /></Grid>
            <Grid item xs={12} sm={6}><TextField fullWidth size="small" label="Region" value={f.region} onChange={(e) => setF({ ...f, region: e.target.value })} /></Grid>
            <Grid item xs={12} sm={6}><TextField fullWidth size="small" label="BMC management IP" value={f.mgmtIp} onChange={(e) => setF({ ...f, mgmtIp: e.target.value })} helperText="optional, IPv4 or IPv6" /></Grid>
            <Grid item xs={12} sm={6}><TextField fullWidth size="small" label="Vendor" value={f.vendor} onChange={(e) => setF({ ...f, vendor: e.target.value })} /></Grid>
            <Grid item xs={12} sm={6}><TextField fullWidth size="small" label="Model" value={f.model} onChange={(e) => setF({ ...f, model: e.target.value })} /></Grid>
          </Grid>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setAdd(false)}>Cancel</Button>
          <Button variant="contained" disabled={busy !== null || f.name.length < 3 || f.site.length < 3} onClick={() => run('add', () => api.post('/smo/infra/devices', { ...f, mgmtIp: f.mgmtIp || undefined }), { success: 'Device onboarded', then: () => { setAdd(false); devices.reload(); } })}>Onboard</Button>
        </DialogActions>
      </Dialog>
    </>
  );
}

function DeviceDrawer({ id, onClose }: { id: string | null; onClose: () => void }) {
  const nav = useNavigate();
  const [inv, setInv] = useState(false);
  const d = useApi<any>(id ? `/smo/infra/devices/${id}` : null, { poll: 5000 });
  const rel = useApi<any>(id ? '/smo/infra/relations' : null, { params: { type: 'device', id: id ?? '' } });
  const x = d.data;
  return (
    <Drawer anchor="right" open={!!id} onClose={onClose} PaperProps={{ sx: { width: { xs: '100%', sm: 560 }, p: 3 } }}>
      {!x ? <Typography>Loading...</Typography> : (
        <Stack spacing={2.5}>
          <Stack direction="row" justifyContent="space-between" alignItems="center"><Typography variant="h6">{x.name}</Typography><StatusChip status={x.status} size="medium" /></Stack>
          <KV cols={2} items={[['Region', x.region], ['Site', x.site], ['BMC interface', x.bmcInterface], ['Management IP', x.mgmtIp], ['Vendor / model', `${x.vendor} / ${x.model}`], ['Serial', x.serial], ['Firmware', x.firmware], ['BIOS profile', x.bios], ['OS image', x.osImage], ['Cluster', x.clusterName]]} />
          <Section title="Hardware inventory (collected over Redfish)" dense actions={<Button size="small" variant="outlined" onClick={() => setInv(true)}>Full inventory detail</Button>}><JsonView value={x.inventory ?? {}} maxHeight={200} /></Section>
          <Section title="Relations" subtitle="Device, cluster, CNFs and network elements" dense>
            {rel.data ? (
              <Stack spacing={1}>
                <Typography variant="body2"><b>Cluster / O-Cloud:</b> {rel.data.cloud?.name ?? 'not deployed'}</Typography>
                <Typography variant="body2"><b>CNFs:</b> {(rel.data.cnfs ?? []).map((c: any) => c.name).join(', ') || 'none'}</Typography>
                <Typography variant="body2"><b>Network elements:</b> {(rel.data.elements ?? []).map((e: any) => e.name).join(', ') || 'none'}</Typography>
              </Stack>
            ) : <Typography variant="body2" color="text.secondary">Loading...</Typography>}
          </Section>
          <Section title="Jobs on this device" dense>
            {(x.jobs ?? []).length === 0 ? <Typography variant="body2" color="text.secondary">No jobs yet.</Typography> : (x.jobs as any[]).map((j) => (
              <Stack key={j.id} direction="row" spacing={1} alignItems="center" sx={{ py: 0.5, cursor: 'pointer' }} onClick={() => nav(`/flows/run/${j.id}`)}>
                <StatusChip status={j.status} /><Typography variant="body2" sx={{ flex: 1 }}>{j.flowName}</Typography><Typography variant="caption" color="text.secondary">{ago(j.startedAt)}</Typography>
              </Stack>
            ))}
          </Section>
        </Stack>
      )}
      <InventoryDialog device={inv && x ? { id: x.id, name: x.name } : null} onClose={() => setInv(false)} />
    </Drawer>
  );
}

function Sites() {
  const theme = useTheme();
  const sites = useApi<any[]>('/smo/infra/sites', { poll: 10000 });
  const pts = sites.data ?? [];
  const box = useMemo(() => {
    if (!pts.length) return null;
    const lats = pts.map((p) => p.latitude), lons = pts.map((p) => p.longitude);
    return { minLat: Math.min(...lats) - 0.8, maxLat: Math.max(...lats) + 0.8, minLon: Math.min(...lons) - 0.8, maxLon: Math.max(...lons) + 0.8 };
  }, [pts]);
  const W = 420, H = 440;
  const pos = (p: any) => (box ? { x: 40 + ((p.longitude - box.minLon) / (box.maxLon - box.minLon)) * (W - 80), y: H - 40 - ((p.latitude - box.minLat) / (box.maxLat - box.minLat)) * (H - 80) } : { x: 0, y: 0 });
  return (
    <Grid container spacing={2.5}>
      <Grid item xs={12} md={5}>
        <Section title="Federated site map" subtitle="Sites by geography; colour shows deployment health">
          <ErrorBox error={sites.error} onRetry={sites.reload} />
          <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Site map">
            <rect x="0" y="0" width={W} height={H} rx="14" fill={alpha(theme.palette.primary.main, 0.05)} />
            {pts.map((p) => { const { x, y } = pos(p); const c = p.failed ? brand.red : p.deployed === p.devices ? brand.green : brand.orange; return (<g key={`${p.region}${p.site}`}><circle cx={x} cy={y} r="16" fill={alpha(c, 0.18)} /><circle cx={x} cy={y} r="7" fill={c} /><text x={x + 12} y={y - 12} fontSize="11" fontWeight="700" fill={theme.palette.text.primary}>{p.site}</text><text x={x + 12} y={y + 1} fontSize="10" fill={theme.palette.text.secondary}>{p.region}</text></g>); })}
          </svg>
        </Section>
      </Grid>
      <Grid item xs={12} md={7}>
        <Section title="Sites" noPad><Box sx={{ p: 2 }}>
          <DataTable rows={pts} loading={sites.loading} rowKey={(r) => `${r.region}${r.site}`} columns={[{ key: 'site', header: 'Site' }, { key: 'region', header: 'Region' }, { key: 'devices', header: 'Devices', align: 'right' }, { key: 'deployed', header: 'Deployed', align: 'right' }, { key: 'failed', header: 'Needs attention', align: 'right', render: (r) => <span style={{ color: r.failed ? brand.red : undefined, fontWeight: 700 }}>{r.failed}</span> }]} />
        </Box></Section>
      </Grid>
    </Grid>
  );
}

function Templates() {
  const { canWrite } = useAuth();
  const confirm = useConfirm();
  const { run } = useAction();
  const tpl = useApi<any[]>('/smo/infra/templates');
  const [edit, setEdit] = useState<{ id?: string; value: any } | null>(null);
  return (
    <Stack spacing={2.5}>
      <ErrorBox error={tpl.error} onRetry={tpl.reload} />
      <Hint>Templates describe a device or cluster once (device settings, special cards, networking at several layers, monitoring) and are applied to many servers. A template can be edited in place and reused by the infrastructure flows.</Hint>
      {canWrite && <Box><Button variant="contained" onClick={() => setEdit({ value: { name: '', kind: 'CLUSTER', topology: '3 masters + 3 workers', description: '', sections: { device: {}, networking: {}, monitoring: {} }, values: {} } })}>New template</Button></Box>}
      <Grid container spacing={2.5}>
        {(tpl.data ?? []).map((t) => (
          <Grid item xs={12} md={6} key={t.id}>
            <Section title={t.name} subtitle={`${t.kind} · ${t.topology} · v${t.version}`} actions={canWrite ? <><Button size="small" onClick={() => setEdit({ id: t.id, value: { name: t.name, kind: t.kind, topology: t.topology, description: t.description, sections: t.sections, values: t.values } })}>Edit</Button><Button size="small" color="error" onClick={async () => { if (await confirm({ title: `Delete ${t.name}?`, confirmLabel: 'Delete', danger: true })) await run('d', () => api.del(`/smo/infra/templates/${t.id}`), { success: 'Template deleted', then: tpl.reload }); }}>Delete</Button></> : undefined}>
              <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>{t.description}</Typography>
              <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap sx={{ mb: 1.5 }}>{Object.keys(t.sections ?? {}).map((s) => <Chip key={s} size="small" label={s} />)}</Stack>
              <JsonView value={t.values} maxHeight={150} />
            </Section>
          </Grid>
        ))}
      </Grid>
      <JsonEditorDialog open={!!edit} title={edit?.id ? 'Edit template' : 'New template'} initial={edit?.value} onClose={() => setEdit(null)}
        onSave={async (v) => { await run('s', () => (edit?.id ? api.put(`/smo/infra/templates/${edit.id}`, v) : api.post('/smo/infra/templates', v)), { success: 'Template saved', then: tpl.reload }); }} />
    </Stack>
  );
}

function Clusters() {
  const { canWrite } = useAuth();
  const { run, busy } = useAction();
  const nfo = useApi<any>('/smo/nfo/overview', { poll: 10000 });
  const [sel, setSel] = useState<any | null>(null);
  const rel = useApi<any>(sel ? '/smo/infra/relations' : null, { params: { type: 'cnf', id: sel?.id ?? '' } });
  const s = nfo.data?.summary;
  return (
    <Stack spacing={2.5}>
      <ErrorBox error={nfo.error} onRetry={nfo.reload} />
      <Grid container spacing={2.5}>
        {[['CNFs', s?.total], ['Running', s?.running], ['Out of sync', s?.outOfSync], ['Degraded', s?.degraded]].map(([k, v]) => <Grid item xs={6} md={3} key={String(k)}><Section><Stat label={String(k)} value={v ?? '-'} /></Section></Grid>)}
      </Grid>
      <Section title="RAN network functions (vCU / vDU)" subtitle="Deployed through O2-DMS (Helm / GitOps); click a row to see where it runs" noPad>
        <Box sx={{ p: 2 }}>
          <DataTable rows={nfo.data?.cnfs} loading={nfo.loading} rowKey={(r) => r.id} onRowClick={setSel} selectedKey={sel?.id}
            columns={[{ key: 'name', header: 'CNF' }, { key: 'cnfType', header: 'Type' }, { key: 'cloud', header: 'O-Cloud', value: (r) => r.cloudResource?.name ?? '-' }, { key: 'status', header: 'Status', render: (r) => <StatusChip status={r.status} /> }, { key: 'replicas', header: 'Replicas', render: (r) => `${r.healthyReplicas}/${r.replicas}` }, { key: 'sync', header: 'GitOps', value: (r) => r.gitops?.sync ?? '-' },
              { key: 'act', header: '', sortable: false, render: (r) => canWrite ? <Button size="small" disabled={busy !== null} onClick={(e) => { e.stopPropagation(); void run('heal', () => api.post(`/smo/o2/cnfs/${r.id}/heal`), { success: `Heal requested for ${r.name}`, then: nfo.reload }); }}>Heal</Button> : null }]} />
        </Box>
      </Section>
      {sel && (
        <Section title={`Relations of ${sel.name}`} subtitle="Federated topology: CNF to cluster to server">
          {rel.data ? <Typography variant="body2">Runs on <b>{rel.data.cloud?.name ?? 'unknown'}</b>. Servers: {(rel.data.devices ?? []).map((d: any) => `${d.name} (${d.status.toLowerCase()})`).join(', ') || 'none registered'}.</Typography> : <Typography variant="body2" color="text.secondary">Loading...</Typography>}
        </Section>
      )}
      <Section title="CNF packages" subtitle="Onboarded descriptors (CSAR + NFD, ETSI SOL001)"><Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>{(nfo.data?.packages ?? []).map((p: any) => <Chip key={p.name} label={`${p.name} ${p.version} · ${p.format}`} />)}</Stack></Section>
    </Stack>
  );
}

function InventoryModel() {
  const m = useApi<any>('/smo/infra/inventory-model');
  return (
    <Stack spacing={2.5}>
      <ErrorBox error={m.error} onRetry={m.reload} />
      <Hint title="Common inventory model">{m.data?.note ?? 'Hardware, cloud and radio resources are related so that a Cell ID can be traced back to the cluster and the server it runs on.'}</Hint>
      <Grid container spacing={2.5}>
        {(m.data?.groups ?? []).map((g: any) => (
          <Grid item xs={12} md={4} key={g.name}>
            <Section title={g.name} sx={{ borderTop: `4px solid ${g.color}` }}>
              <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>{g.entities.map((e: string) => <Chip key={e} size="small" label={e} sx={{ bgcolor: alpha(g.color, 0.12), color: g.color, fontWeight: 700 }} />)}</Stack>
            </Section>
          </Grid>
        ))}
      </Grid>
      <Section title="Correlation keys"><Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>{(m.data?.keys ?? []).map((k: string) => <Chip key={k} label={k} color="primary" variant="outlined" />)}</Stack></Section>
      <Section title="Security and operations principles" subtitle="How infrastructure management is designed">
        <Stack component="ul" spacing={0.75} sx={{ m: 0, pl: 2.5 }}>
          {['Device and cluster credentials are held in a secret store; they are never shown in the UI or written to the inventory.', 'Redfish, O2-IMS and O2-DMS calls are made only by the FOCOM / NFO microservices, over TLS 1.2 or higher.', 'Every operation runs as a tracked job with a start, an end and a result, and is recorded in the hash-chained audit ledger.', 'Day-2 operations (BIOS, firmware, power cycle, reset, decommission) are blocked while another job runs on the same device.', 'Federated topology and inventory are event based: they are updated from FOCOM, NFO, EMS and O1 events, not edited by hand.'].map((t) => <li key={t}><Typography variant="body2">{t}</Typography></li>)}
        </Stack>
      </Section>
    </Stack>
  );
}
