import Add from '@mui/icons-material/Add';
import Inventory2 from '@mui/icons-material/Inventory2';
import { Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, Grid, MenuItem, Step, StepLabel, Stepper, Stack, TextField, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import { useAction, useApi } from '../api/hooks';
import { useAuth } from '../auth/AuthContext';
import { DataTable, type Column } from '../components/DataTable';
import { ActionBar, usePackageActions } from '../components/RappActions';
import { StatusChip } from '../components/StatusChip';
import { EmptyState, ErrorBox, Hint, Loading, PageHeader, Section, fmtShort } from '../components/ui';
import { brand } from '../theme';

const CATEGORIES = ['Optimization', 'Energy Saving', 'Assurance', 'Slicing', 'Mobility', 'Traffic Steering', 'Anomaly Detection', 'Capacity', 'AI/ML'];
const STATUS_FILTERS = ['ALL', 'UPLOADED', 'VALIDATED', 'ONBOARDED', 'PRIMED', 'FAILED', 'ARCHIVED'];

export default function Catalog() {
  const nav = useNavigate();
  const theme = useTheme();
  const { canWrite } = useAuth();
  const pkgs = useApi<any[]>('/smo/rapp-packages', { poll: 20_000 });
  const [view, setView] = useState<'cards' | 'table'>('cards');
  const [filter, setFilter] = useState('ALL');
  const [wizard, setWizard] = useState(false);
  const pa = usePackageActions(() => pkgs.reload());

  const rows = useMemo(() => (pkgs.data ?? []).filter((p) => filter === 'ALL' || p.status === filter), [pkgs.data, filter]);
  const counts = useMemo(() => Object.fromEntries(STATUS_FILTERS.map((s) => [s, s === 'ALL' ? pkgs.data?.length ?? 0 : (pkgs.data ?? []).filter((p) => p.status === s).length])), [pkgs.data]);

  const cols: Array<Column<any>> = [
    { key: 'displayName', header: 'rApp', render: (p) => <Box><Typography variant="body2" sx={{ fontWeight: 700 }}>{p.displayName}</Typography><Typography variant="caption" color="text.secondary">{p.name}</Typography></Box> },
    { key: 'version', header: 'Version', width: 90 },
    { key: 'category', header: 'Category' },
    { key: 'vendor', header: 'Vendor' },
    { key: 'status', header: 'Status', render: (p) => <StatusChip status={p.status} /> },
    { key: 'instances', header: 'Instances', value: (p) => p._count?.instances ?? 0, align: 'right', width: 90 },
    { key: 'createdAt', header: 'Uploaded', value: (p) => p.createdAt, render: (p) => fmtShort(p.createdAt), width: 150 },
  ];

  return (
    <>
      <PageHeader title="rApp catalog" subtitle="Every rApp package known to the SMO. Open a package to see its descriptor, validation report and R1 / A1 / DME / SME / ACM definitions." icon={<Inventory2 />}
        actions={<><ToggleButtonGroup size="small" exclusive value={view} onChange={(_, v) => v && setView(v)}><ToggleButton value="cards">Cards</ToggleButton><ToggleButton value="table">Table</ToggleButton></ToggleButtonGroup><Button variant="contained" startIcon={<Add />} disabled={!canWrite} onClick={() => setWizard(true)}>Upload rApp package</Button></>} />
      <ErrorBox error={pkgs.error} onRetry={pkgs.reload} />
      <Stack direction="row" spacing={1} sx={{ mb: 2 }} flexWrap="wrap" useFlexGap>
        {STATUS_FILTERS.map((s) => <Chip key={s} clickable label={`${s === 'ALL' ? 'All' : s.charAt(0) + s.slice(1).toLowerCase()} · ${counts[s] ?? 0}`} color={filter === s ? 'primary' : 'default'} variant={filter === s ? 'filled' : 'outlined'} onClick={() => setFilter(s)} />)}
      </Stack>
      {!pkgs.data ? <Loading rows={5} /> : view === 'table' ? (
        <Section noPad><Box sx={{ p: 2 }}><DataTable rows={rows} columns={cols} rowKey={(p) => p.id} onRowClick={(p) => nav(`/catalog/${p.id}`)} defaultSort={{ key: 'createdAt', dir: 'desc' }} searchPlaceholder="Search rApps..." empty={{ title: 'No packages match this filter' }} /></Box></Section>
      ) : rows.length === 0 ? <EmptyState title="No packages match this filter" hint="Try another status, or upload a new package." /> : (
        <Grid container spacing={2.25}>
          {rows.map((p) => (
            <Grid item xs={12} sm={6} xl={4} key={p.id}>
              <Box sx={{ height: '100%', borderRadius: 3.5, border: `1px solid ${theme.palette.divider}`, bgcolor: 'background.paper', p: 2.25, display: 'flex', flexDirection: 'column', transition: 'all .2s', '&:hover': { borderColor: 'primary.main', boxShadow: `0 10px 28px ${alpha(brand.blue, 0.16)}`, transform: 'translateY(-2px)' } }}>
                <Stack direction="row" justifyContent="space-between" alignItems="flex-start" spacing={1}>
                  <Box sx={{ minWidth: 0, cursor: 'pointer' }} onClick={() => nav(`/catalog/${p.id}`)}>
                    <Typography variant="subtitle1" sx={{ fontWeight: 800 }} noWrap>{p.displayName}</Typography>
                    <Typography variant="caption" color="text.secondary">{p.name}:{p.version} · {p.vendor}</Typography>
                  </Box>
                  <StatusChip status={p.status} />
                </Stack>
                <Typography variant="body2" color="text.secondary" sx={{ my: 1.25, flex: 1, display: '-webkit-box', WebkitLineClamp: 3, WebkitBoxOrient: 'vertical', overflow: 'hidden', cursor: 'pointer' }} onClick={() => nav(`/catalog/${p.id}`)}>{p.description || 'No description.'}</Typography>
                <Stack direction="row" spacing={0.75} sx={{ mb: 1.5 }} flexWrap="wrap" useFlexGap>
                  <Chip size="small" label={p.category} variant="outlined" />
                  <Chip size="small" label={`${p._count?.instances ?? 0} instance(s)`} variant="outlined" />
                </Stack>
                <PackageCardActions p={p} onReload={pkgs.reload} busy={pa.busy} exec={pa.exec} />
              </Box>
            </Grid>
          ))}
        </Grid>
      )}
      <UploadWizard open={wizard} onClose={() => setWizard(false)} onCreated={(id) => { setWizard(false); pkgs.reload(); nav(`/catalog/${id}`); }} />
    </>
  );
}

/** Card footer: fetch the allowed next action lazily so the catalog list stays light. */
function PackageCardActions({ p, onReload, busy, exec }: { p: any; onReload: () => void; busy: string | null; exec: (id: string, name: string, a: string) => Promise<void> }) {
  const lc = useApi<any>(`/smo/rapp-packages/${p.id}/lifecycle`);
  const nav = useNavigate();
  void onReload;
  const next = lc.data?.actions?.find((a: any) => a.allowed && ['validate', 'onboard', 'prime'].includes(a.action));
  return (
    <Stack direction="row" spacing={1}>
      <Button size="small" variant="outlined" onClick={() => nav(`/catalog/${p.id}`)}>Details</Button>
      {next && <ActionBar actions={[next]} busy={busy} onRun={(a) => exec(p.id, p.displayName, a)} />}
    </Stack>
  );
}

const STEPS = ['Identity', 'Workload', 'R1 and A1'];

function UploadWizard({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (id: string) => void }) {
  const { run, busy } = useAction();
  const [step, setStep] = useState(0);
  const [f, setF] = useState({
    name: '', displayName: '', version: '1.0.0', category: 'Optimization', description: '',
    image: '', cpu: '500m', memory: '512Mi', port: 8080, chartVersion: '1.0.0',
    consumes: 'OAM-PM:cell-pm, OAM-CM:cell-config', produces: '', goal: 'ENERGY_SAVING', policyTypeId: '20008', cells: 'HAN01-101',
  });
  const set = (k: string, v: any) => setF((x) => ({ ...x, [k]: v }));
  const nameOk = /^[a-z][a-z0-9-]{1,62}$/.test(f.name);
  const imageOk = /^[^\s:@]+(:[^\s:@]+)$/.test(f.image) && !f.image.endsWith(':latest');
  const valid = [nameOk && f.displayName.trim().length >= 2 && !!f.version.trim(), imageOk && !!f.chartVersion.trim() && f.port > 0, true];
  const reset = () => { setStep(0); setF((x) => ({ ...x, name: '', displayName: '', description: '', image: '', produces: '' })); };

  const submit = async () => {
    const pairs = (s: string) => s.split(',').map((x) => x.trim()).filter(Boolean).map((x) => { const [service, name] = x.split(':').map((y) => y.trim()); return { service, name: name || service.toLowerCase() }; });
    const cells = f.cells.split(',').map((c) => c.trim()).filter(Boolean);
    const body = {
      name: f.name, displayName: f.displayName, version: f.version, category: f.category, description: f.description, chartVersion: f.chartVersion,
      images: [{ name: 'main', image: f.image, cpu: f.cpu, memory: f.memory, port: Number(f.port) }],
      r1Consumes: pairs(f.consumes),
      r1Produces: f.produces.split(',').map((x) => x.trim()).filter(Boolean).map((n) => ({ name: n, serviceType: 'insight' })),
      a1Templates: [{ policyTypeId: f.policyTypeId, goal: f.goal, name: `${f.name}-policy`, scope: { cells }, payload: { goal: f.goal, scope: { cells } } }],
    };
    const r = await run('upload', () => api.post<any>('/smo/rapp-packages', body), { success: 'Package uploaded. Validate it next.' });
    if (r) { onCreated(r.id); reset(); }
  };

  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Upload rApp package</DialogTitle>
      <DialogContent>
        <Stepper activeStep={step} sx={{ my: 1.5 }}>{STEPS.map((s) => <Step key={s}><StepLabel>{s}</StepLabel></Step>)}</Stepper>
        {step === 0 && (
          <Stack spacing={2} sx={{ mt: 2 }}>
            <TextField label="Package name" value={f.name} onChange={(e) => set('name', e.target.value.toLowerCase())} error={!!f.name && !nameOk} helperText={f.name && !nameOk ? 'Lower-case letters, digits and dashes; start with a letter.' : 'For example: cell-energy-saver'} autoFocus />
            <TextField label="Display name" value={f.displayName} onChange={(e) => set('displayName', e.target.value)} />
            <Stack direction="row" spacing={2}>
              <TextField label="Version" value={f.version} onChange={(e) => set('version', e.target.value)} sx={{ width: 140 }} />
              <TextField select label="Category" value={f.category} onChange={(e) => set('category', e.target.value)} fullWidth>{CATEGORIES.map((c) => <MenuItem key={c} value={c}>{c}</MenuItem>)}</TextField>
            </Stack>
            <TextField label="Description" multiline minRows={2} value={f.description} onChange={(e) => set('description', e.target.value)} />
          </Stack>
        )}
        {step === 1 && (
          <Stack spacing={2} sx={{ mt: 2 }}>
            <TextField label="Container image (pinned tag)" value={f.image} onChange={(e) => set('image', e.target.value)} placeholder="registry.hcltech.example/aura/rapps/my-rapp:1.0.0" error={!!f.image && !imageOk} helperText={f.image && !imageOk ? 'Use name:tag. The ":latest" tag is rejected at onboarding.' : 'Images must be pinned to an immutable version.'} autoFocus />
            <Stack direction="row" spacing={2}>
              <TextField label="CPU" value={f.cpu} onChange={(e) => set('cpu', e.target.value)} />
              <TextField label="Memory" value={f.memory} onChange={(e) => set('memory', e.target.value)} />
              <TextField label="Port" type="number" value={f.port} onChange={(e) => set('port', Number(e.target.value))} />
            </Stack>
            <TextField label="Helm chart version" value={f.chartVersion} onChange={(e) => set('chartVersion', e.target.value)} helperText="The chart reference is generated; the version must be pinned." />
          </Stack>
        )}
        {step === 2 && (
          <Stack spacing={2} sx={{ mt: 2 }}>
            <TextField label="R1 services consumed" value={f.consumes} onChange={(e) => set('consumes', e.target.value)} helperText="Comma separated service:name pairs, e.g. OAM-PM:cell-pm, DME:data-job" />
            <TextField label="R1 services produced" value={f.produces} onChange={(e) => set('produces', e.target.value)} helperText="Comma separated names of insights this rApp publishes (optional)." />
            <Stack direction="row" spacing={2}>
              <TextField label="A1 goal" value={f.goal} onChange={(e) => set('goal', e.target.value)} />
              <TextField label="A1 policy type id" value={f.policyTypeId} onChange={(e) => set('policyTypeId', e.target.value)} />
            </Stack>
            <TextField label="Policy scope (cells)" value={f.cells} onChange={(e) => set('cells', e.target.value)} />
            <Hint>A DME information job, an SME API and an ACM composition are generated from these declarations. Review them on the package page after upload.</Hint>
          </Stack>
        )}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose}>Cancel</Button>
        <Box sx={{ flex: 1 }} />
        <Button disabled={step === 0} onClick={() => setStep(step - 1)}>Back</Button>
        {step < 2 ? <Button variant="contained" disabled={!valid[step]} onClick={() => setStep(step + 1)}>Next</Button> : <Button variant="contained" disabled={busy !== null || !valid[0] || !valid[1]} onClick={submit}>Upload package</Button>}
      </DialogActions>
    </Dialog>
  );
}
