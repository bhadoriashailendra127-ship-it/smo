import Add from '@mui/icons-material/Add';
import ArrowForward from '@mui/icons-material/ArrowForward';
import CheckCircle from '@mui/icons-material/CheckCircle';
import Pending from '@mui/icons-material/RadioButtonUnchecked';
import PlayArrow from '@mui/icons-material/PlayArrow';
import Extension from '@mui/icons-material/ExtensionOutlined';
import { Box, Button, Checkbox, Chip, Dialog, DialogActions, DialogContent, DialogTitle, FormControl, FormControlLabel, FormGroup, Grid, InputLabel, MenuItem, Select, Stack, TextField, Typography } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../api/client';
import { useAction, useApi } from '../../api/hooks';
import { useQs } from '../../components/AuraBits';
import { JsonView } from '../../components/JsonViewer';
import { StatusChip } from '../../components/StatusChip';
import { EmptyState, ErrorBox, Hint, Loading, PageHeader, Section, SyntheticBadge, ago, fmtShort } from '../../components/ui';
import { brand } from '../../theme';

const NEEDS = ['PM data (DME)', 'CM read (DME)', 'FM alarms (DME)', 'Topology (SME)', 'A1 policy (A1-P)', 'Enrichment information (A1-EI)', 'CM write over O1 (R1 OAM-CM)'];
const OWNER_COLOR: Record<string, string> = { 'Third-party developer': brand.violet, 'HCLTech AURA SMO': brand.blue, Operator: brand.purple };
const DEFAULTS = { b: '' };

function NewBuild({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (b: any) => void }) {
  const { run, busy } = useAction();
  const [f, setF] = useState({ name: 'Smart Handover Advisor', vendor: 'Orbis Analytics', description: 'Recommends handover thresholds from cell-edge statistics', rat: '4G/5G', family: 'Mobility' });
  const [needs, setNeeds] = useState<string[]>(['PM data (DME)', 'CM read (DME)', 'A1 policy (A1-P)']);
  const create = () => run('create', () => api.post<any>('/smo/aura/rapp-builds', { ...f, needs }), { success: (b) => `Project ${b.id} created`, then: onCreated });
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>New third-party rApp project</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <TextField size="small" label="rApp name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
          <TextField size="small" label="Vendor or developer" value={f.vendor} onChange={(e) => setF({ ...f, vendor: e.target.value })} />
          <TextField size="small" label="Description" value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} multiline minRows={2} />
          <Stack direction="row" spacing={2}>
            <FormControl size="small" fullWidth><InputLabel>Technology</InputLabel><Select label="Technology" value={f.rat} onChange={(e) => setF({ ...f, rat: String(e.target.value) })}>{['4G', '5G', '4G/5G'].map((r) => <MenuItem key={r} value={r}>{r}</MenuItem>)}</Select></FormControl>
            <FormControl size="small" fullWidth><InputLabel>KPI family</InputLabel><Select label="KPI family" value={f.family} onChange={(e) => setF({ ...f, family: String(e.target.value) })}>{['Mobility', 'Energy', 'Load', 'Coverage', 'PRACH', 'PCI', 'Neighbour relations', 'QoE', 'Voice', 'Slicing'].map((r) => <MenuItem key={r} value={r}>{r}</MenuItem>)}</Select></FormControl>
          </Stack>
          <Box><Typography variant="subtitle2">R1 services the rApp needs</Typography>
            <FormGroup>{NEEDS.map((n) => <FormControlLabel key={n} control={<Checkbox size="small" checked={needs.includes(n)} onChange={(e) => setNeeds(e.target.checked ? [...needs, n] : needs.filter((x) => x !== n))} />} label={n} />)}</FormGroup>
          </Box>
        </Stack>
      </DialogContent>
      <DialogActions><Button onClick={onClose}>Cancel</Button><Button variant="contained" disabled={busy === 'create' || f.name.length < 2 || f.vendor.length < 2} onClick={create}>Create project</Button></DialogActions>
    </Dialog>
  );
}

export default function RappStudio() {
  const theme = useTheme();
  const nav = useNavigate();
  const { run, busy } = useAction();
  const [qs, setQs] = useQs(DEFAULTS);
  const list = useApi<any[]>('/smo/aura/rapp-builds');
  const one = useApi<any>(qs.b ? `/smo/aura/rapp-builds/${qs.b}` : null);
  const [dlg, setDlg] = useState(false);
  const [open, setOpen] = useState<string>('');
  useEffect(() => { if (!qs.b && list.data?.length) setQs({ b: list.data[0].id }); }, [list.data]); // eslint-disable-line react-hooks/exhaustive-deps
  const b = one.data;
  const nextIdx = b ? b.steps.findIndex((s: any) => s.status === 'PENDING') : -1;
  const advance = () => run('adv', () => api.post<any>(`/smo/aura/rapp-builds/${qs.b}/advance`), { then: (r) => { one.setData(r); list.reload(); const s = r.steps.filter((x: any) => x.status === 'DONE').slice(-1)[0]; if (s) setOpen(s.key); } });
  const shown = b?.steps.find((s: any) => s.key === (open || b.steps.filter((x: any) => x.status === 'DONE').slice(-1)[0]?.key));

  return (
    <>
      <PageHeader icon={<Extension />} title="Third-party rApp studio" subtitle="Onboard an rApp from another vendor end to end: register, describe, declare scopes and policy types, package, sandbox, scan, certify, admit, deploy and activate. Each step shows the platform service, the interface and the artefact it produces." badge={<SyntheticBadge />} actions={<Button variant="contained" startIcon={<Add />} onClick={() => setDlg(true)}>New rApp project</Button>} />
      <ErrorBox error={list.error} onRetry={list.reload} />
      <Grid container spacing={2.5}>
        <Grid item xs={12} lg={3}>
          <Section title="Projects" subtitle={`${list.data?.length ?? 0} third-party rApps`} noPad>
            {!list.data ? <Loading rows={3} /> : list.data.length === 0 ? <EmptyState title="No projects" hint="Create one to walk the onboarding path." /> : list.data.map((r) => (
              <Box key={r.id} onClick={() => { setQs({ b: r.id }); setOpen(''); }} sx={{ px: 2, py: 1.5, cursor: 'pointer', borderTop: `1px solid ${theme.palette.divider}`, borderLeft: `4px solid ${qs.b === r.id ? brand.blue : 'transparent'}`, bgcolor: qs.b === r.id ? alpha(brand.blue, 0.09) : undefined }}>
                <Stack direction="row" justifyContent="space-between"><Typography variant="subtitle2">{r.id}</Typography><StatusChip status={r.done === r.total ? 'READY' : 'IN_PROGRESS'} tone={r.done === r.total ? 'good' : 'warn'} label={`${r.done} of ${r.total}`} /></Stack>
                <Typography variant="body2" sx={{ fontWeight: 600 }}>{r.name}</Typography>
                <Typography variant="caption" color="text.secondary">{r.vendor} · v{r.version} · {r.rat} · {ago(r.updatedAt)}</Typography>
              </Box>
            ))}
          </Section>
          <Box sx={{ mt: 2 }}>
            <Section title="Where a third-party rApp sits" dense>
              <Stack spacing={0.75}>
                {[['Third-party rApp', brand.violet], ['R1 (SME, DME, A1 policy)', brand.blue], ['Non-RT RIC services in the SMO', brand.purple], ['A1 policies', brand.violetDeep], ['3rd party Near-RT RIC (outside the SMO)', brand.slate]].map(([l, c], i, arr) => (
                  <Box key={l}><Box sx={{ px: 1.25, py: 0.6, borderRadius: 2, bgcolor: alpha(c, 0.12), border: `1px ${i === arr.length - 1 ? 'dashed' : 'solid'} ${alpha(c, 0.6)}`, fontSize: 12.5, fontWeight: 700 }}>{l}</Box>{i < arr.length - 1 && <Box sx={{ textAlign: 'center', color: 'text.disabled', lineHeight: 1 }}>↓</Box>}</Box>
                ))}
              </Stack>
            </Section>
          </Box>
        </Grid>
        <Grid item xs={12} lg={9}>
          {!qs.b ? <EmptyState title="Select or create a project" /> : !b ? <Loading rows={8} /> : (
            <Stack spacing={2.5}>
              <Section>
                <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} justifyContent="space-between" alignItems={{ md: 'center' }}>
                  <Box>
                    <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap><Typography variant="h6">{b.name}</Typography><Chip size="small" label={`v${b.version}`} /><Chip size="small" label={b.rat} /><Chip size="small" variant="outlined" label={b.family} /><StatusChip status={b.phase === 'READY_TO_ACTIVATE' ? 'READY' : 'IN_PROGRESS'} tone={b.phase === 'READY_TO_ACTIVATE' ? 'good' : 'warn'} label={b.phase === 'READY_TO_ACTIVATE' ? 'Ready to activate' : 'Onboarding'} /></Stack>
                    <Typography variant="body2" color="text.secondary">{b.vendor} · {b.description}</Typography>
                    <Typography variant="caption" color="text.secondary">Policy type {b.policyType} · needs: {b.needs.join(', ')}</Typography>
                  </Box>
                  <Stack direction="row" spacing={1}>
                    {nextIdx >= 0 && <Button variant="contained" startIcon={<PlayArrow />} disabled={busy === 'adv'} onClick={advance}>Run step {nextIdx + 1}: {b.steps[nextIdx].label.split(' (')[0].slice(0, 36)}</Button>}
                    {b.phase === 'READY_TO_ACTIVATE' && <Button variant="contained" endIcon={<ArrowForward />} onClick={() => nav('/activation?tab=catalogue')}>Go to rApp activation</Button>}
                  </Stack>
                </Stack>
              </Section>

              <Section title="Onboarding path" subtitle="Ten steps from registration to activation. Owner shows who acts in each step.">
                <Stack spacing={1}>
                  {b.steps.map((s: any, i: number) => {
                    const done = s.status === 'DONE';
                    const oc = OWNER_COLOR[s.owner] ?? brand.blue;
                    return (
                      <Box key={s.key} onClick={() => done && setOpen(s.key)} sx={{ p: 1.5, borderRadius: 3, cursor: done ? 'pointer' : 'default', border: `1px solid ${shown?.key === s.key ? brand.blue : done ? alpha(brand.green, 0.4) : theme.palette.divider}`, bgcolor: done ? alpha(brand.green, 0.04) : 'transparent' }}>
                        <Stack direction="row" spacing={1.5} alignItems="flex-start">
                          {done ? <CheckCircle sx={{ color: brand.green, mt: 0.2 }} /> : <Pending sx={{ color: i === nextIdx ? brand.blue : 'text.disabled', mt: 0.2 }} />}
                          <Box sx={{ flex: 1, minWidth: 0 }}>
                            <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                              <Typography variant="subtitle2">{s.n}. {s.label}</Typography>
                              <Chip size="small" label={s.owner} sx={{ height: 20, fontSize: 10.5, fontWeight: 800, bgcolor: alpha(oc, 0.14), color: oc }} />
                              <Typography variant="caption" sx={{ color: brand.blue, fontWeight: 700 }}>{s.service}</Typography>
                              <Typography variant="caption" color="text.secondary">{s.interface}</Typography>
                            </Stack>
                            {s.detail && <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>{s.detail}</Typography>}
                          </Box>
                          <Button size="small" onClick={(e) => { e.stopPropagation(); nav(s.page); }}>Open {s.page}</Button>
                        </Stack>
                      </Box>
                    );
                  })}
                </Stack>
              </Section>

              {shown?.artefact && (
                <Section title={`Artefact: ${shown.artefact.name}`} subtitle={`Produced by step ${shown.n}, ${shown.label} · ${fmtShort(shown.at)}`}>
                  <JsonView value={shown.artefact.content} maxHeight={380} />
                </Section>
              )}
              <Hint>The rApp talks only to R1. Policies it creates reach the 3rd party Near-RT RIC over A1, which sits outside the SMO boundary; the E2 link between that Near-RT RIC and the RAN is not part of the SMO.</Hint>
            </Stack>
          )}
        </Grid>
      </Grid>
      <NewBuild open={dlg} onClose={() => setDlg(false)} onCreated={(r) => { setDlg(false); list.reload(); setQs({ b: r.id }); setOpen(''); }} />
    </>
  );
}
