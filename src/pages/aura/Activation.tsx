import Add from '@mui/icons-material/Add';
import AppsOutlined from '@mui/icons-material/AppsOutlined';
import Block from '@mui/icons-material/Block';
import CheckCircle from '@mui/icons-material/CheckCircle';
import HourglassTop from '@mui/icons-material/HourglassTop';
import Pending from '@mui/icons-material/RadioButtonUnchecked';
import PlayArrow from '@mui/icons-material/PlayArrow';
import Insights from '@mui/icons-material/InsightsOutlined';
import WarningAmber from '@mui/icons-material/WarningAmber';
import { Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, FormControl, Grid, InputLabel, MenuItem, OutlinedInput, Select, Stack, Tab, Tabs, Typography } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { useEffect, useState } from 'react';
import { api } from '../../api/client';
import { useAction, useApi } from '../../api/hooks';
import { useQs } from '../../components/AuraBits';
import { DataTable, type Column } from '../../components/DataTable';
import { GateCard, PrePostPanel, decisionColor } from '../../components/PrePost';
import { StatusChip } from '../../components/StatusChip';
import { EmptyState, ErrorBox, Hint, Loading, PageHeader, Section, SyntheticBadge, ago, fmtShort } from '../../components/ui';
import { type SiteRow } from '../../lib/aura';
import { brand } from '../../theme';

const DEFAULTS = { tab: 'activations', act: '', rapp: '', fam: '' };

function StepIcon({ s }: { s: string }) {
  if (s === 'DONE') return <CheckCircle sx={{ color: brand.green }} />;
  if (s === 'WARN') return <WarningAmber sx={{ color: brand.amber }} />;
  if (s === 'BLOCKED') return <Block sx={{ color: brand.red }} />;
  if (s === 'RUNNING') return <HourglassTop sx={{ color: brand.blue }} />;
  return <Pending sx={{ color: 'text.disabled' }} />;
}

function NewActivation({ open, onClose, rapp, onCreated }: { open: boolean; onClose: () => void; rapp: string; onCreated: (a: any) => void }) {
  const { run, busy } = useAction();
  const cat = useApi<any[]>(open ? '/smo/aura/rapps' : null);
  const sites = useApi<{ sites: SiteRow[] }>(open ? '/smo/aura/network/sites' : null);
  const [rappId, setRappId] = useState(rapp || 'mro-5');
  const [scope, setScope] = useState<string[]>(['HAN07']);
  const [mode, setMode] = useState('CLOSED_LOOP');
  const [outcome, setOutcome] = useState('IMPROVES');
  useEffect(() => { if (open && rapp) setRappId(rapp); }, [open, rapp]);
  const create = () => run('create', () => api.post<any>('/smo/aura/activations', { rappId, sites: scope, mode, outcome }), { success: (a) => `Activation ${a.id} prepared`, then: onCreated });
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>Activate an rApp</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <FormControl size="small" fullWidth><InputLabel>rApp</InputLabel>
            <Select label="rApp" value={rappId} onChange={(e) => setRappId(String(e.target.value))} MenuProps={{ PaperProps: { sx: { maxHeight: 360 } } }}>
              {(cat.data ?? []).map((r) => <MenuItem key={r.id} value={r.id}>{r.code} · {r.name} <Typography component="span" variant="caption" color="text.secondary" sx={{ ml: 1 }}>{r.family} · {r.rat}</Typography></MenuItem>)}
            </Select>
          </FormControl>
          <FormControl size="small" fullWidth><InputLabel>Sites in scope</InputLabel>
            <Select multiple label="Sites in scope" value={scope} onChange={(e) => setScope(typeof e.target.value === 'string' ? e.target.value.split(',') : e.target.value)} input={<OutlinedInput label="Sites in scope" />} renderValue={(v) => v.join(', ')} MenuProps={{ PaperProps: { sx: { maxHeight: 320 } } }}>
              {(sites.data?.sites ?? []).map((s) => <MenuItem key={s.code} value={s.code}>{s.name} · {s.town}</MenuItem>)}
            </Select>
          </FormControl>
          <FormControl size="small" fullWidth><InputLabel>Mode</InputLabel>
            <Select label="Mode" value={mode} onChange={(e) => setMode(String(e.target.value))}>
              <MenuItem value="CLOSED_LOOP">Closed loop (the rApp changes parameters; the gate can act automatically)</MenuItem>
              <MenuItem value="ADVISORY">Advisory (recommendations only; a human applies)</MenuItem>
            </Select>
          </FormControl>
          <FormControl size="small" fullWidth><InputLabel>KPI outcome to simulate</InputLabel>
            <Select label="KPI outcome to simulate" value={outcome} onChange={(e) => setOutcome(String(e.target.value))}>
              <MenuItem value="IMPROVES">Improves</MenuItem><MenuItem value="NEUTRAL">Neutral</MenuItem><MenuItem value="DEGRADES">Degrades</MenuItem>
            </Select>
          </FormControl>
          <Hint>Activation walks the rApp through readiness, A1 policy creation, the conflict check with running rApps, the digital twin gate and approval; then it observes the KPIs for 24 hours and the design gate decides.</Hint>
        </Stack>
      </DialogContent>
      <DialogActions><Button onClick={onClose}>Cancel</Button><Button variant="contained" disabled={busy === 'create' || !scope.length} onClick={create}>Prepare activation</Button></DialogActions>
    </Dialog>
  );
}

export default function Activation() {
  const theme = useTheme();
  const { run, busy } = useAction();
  const [qs, setQs] = useQs(DEFAULTS);
  const acts = useApi<any[]>('/smo/aura/activations', { poll: 15_000 });
  const cat = useApi<any[]>('/smo/aura/rapps');
  const one = useApi<any>(qs.act ? `/smo/aura/activations/${qs.act}` : null);
  const [dlg, setDlg] = useState(false);
  useEffect(() => { if (qs.rapp) setDlg(true); }, [qs.rapp]);
  useEffect(() => { if (!qs.act && acts.data?.length) setQs({ act: acts.data[0].id }); }, [acts.data]); // eslint-disable-line react-hooks/exhaustive-deps

  const a = one.data;
  const doAct = (key: string, path: string, body?: unknown, success?: string) => run(key, () => api.post<any>(`/smo/aura/activations/${qs.act}/${path}`, body ?? {}), { success, then: (r) => { one.setData(r); acts.reload(); cat.reload(); } });
  const fams = [...new Set((cat.data ?? []).map((r) => r.family))].sort();

  const catCols: Array<Column<any>> = [
    { key: 'code', header: 'rApp', sortable: true, render: (r) => <Box><Typography variant="body2" sx={{ fontWeight: 700 }}>{r.code} · {r.name}</Typography><Typography variant="caption" color="text.secondary">{r.summary}</Typography></Box> },
    { key: 'family', header: 'Family', sortable: true },
    { key: 'rat', header: 'RAT', sortable: true },
    { key: 'kpis', header: 'KPIs tracked', render: (r) => <Stack direction="row" spacing={0.4} flexWrap="wrap" useFlexGap>{r.kpis.slice(0, 3).map((k: any) => <Chip key={k.kpi} size="small" label={k.kpi.replace(/_/g, ' ').toLowerCase()} color={k.primary ? 'primary' : 'default'} variant={k.primary ? 'filled' : 'outlined'} sx={{ height: 20, fontSize: 10.5 }} />)}</Stack>, value: (r) => r.kpis.map((k: any) => k.kpi).join(' ') },
    { key: 'ownedParameters', header: 'Owns parameters', align: 'right', render: (r) => r.ownedParameters.length || '-', value: (r) => r.ownedParameters.length },
    { key: 'activation', header: 'Last activation', render: (r) => r.activation ? <Stack direction="row" spacing={0.5} alignItems="center"><Typography variant="caption">{r.activation.id}</Typography><StatusChip status={r.activation.phase} /></Stack> : <Typography variant="caption" color="text.secondary">none</Typography>, value: (r) => r.activation?.phase ?? '' },
    { key: 'act', header: '', render: (r) => <Button size="small" variant="outlined" onClick={(e) => { e.stopPropagation(); setQs({ rapp: r.id }); }}>Activate</Button> },
  ];

  const nextStep = a?.phase === 'PREPARED' ? 'run' : a?.phase === 'ACTIVE' ? 'observe' : null;

  return (
    <>
      <PageHeader icon={<Insights />} title="rApp activation and design gate" subtitle="Bring an rApp into service in a defined scope, watch the pre and post KPI statistics of the change it makes, and let the design gate keep or roll back the activity on evidence." badge={<SyntheticBadge />} actions={<Button variant="contained" startIcon={<Add />} onClick={() => setDlg(true)}>Activate an rApp</Button>} />
      <Tabs value={qs.tab} onChange={(_, v) => setQs({ tab: v })} sx={{ mb: 2 }}>
        <Tab value="activations" label={`Activations (${acts.data?.length ?? 0})`} />
        <Tab value="catalogue" icon={<AppsOutlined fontSize="small" />} iconPosition="start" label={`rApp catalogue (${cat.data?.length ?? 0})`} />
      </Tabs>
      <ErrorBox error={acts.error ?? cat.error} onRetry={() => { acts.reload(); cat.reload(); }} />

      {qs.tab === 'catalogue' && (
        <Section noPad title="Every rApp that can be activated" subtitle="First-party and third-party rApps share the same activation path: A1 policy, conflict check, twin gate, approval, observation and design gate">
          <DataTable rows={cat.data ? cat.data.filter((r) => !qs.fam || r.family === qs.fam) : null} columns={catCols} rowKey={(r: any) => r.id} pageSize={10} searchPlaceholder="Search rApp, family, KPI..." loading={!cat.data}
            toolbar={<FormControl size="small" sx={{ minWidth: 190 }}><InputLabel shrink>Family</InputLabel><Select displayEmpty notched label="Family" value={qs.fam} onChange={(e) => setQs({ fam: String(e.target.value) })}><MenuItem value=""><span>All</span></MenuItem>{fams.map((f) => <MenuItem key={f} value={f}>{f}</MenuItem>)}</Select></FormControl>} />
        </Section>
      )}

      {qs.tab === 'activations' && (
        <Grid container spacing={2.5}>
          <Grid item xs={12} lg={3}>
            <Section title="Activations" subtitle={`${acts.data?.length ?? 0} in this environment`} noPad>
              {!acts.data ? <Loading rows={4} /> : acts.data.length === 0 ? <EmptyState title="Nothing activated yet" hint="Use Activate an rApp to start." /> : acts.data.map((r) => (
                <Box key={r.id} onClick={() => setQs({ act: r.id })} sx={{ px: 2, py: 1.5, cursor: 'pointer', borderTop: `1px solid ${theme.palette.divider}`, borderLeft: `4px solid ${qs.act === r.id ? brand.blue : 'transparent'}`, bgcolor: qs.act === r.id ? alpha(brand.blue, 0.09) : undefined, '&:hover': { bgcolor: alpha(brand.blue, 0.05) } }}>
                  <Stack direction="row" justifyContent="space-between" alignItems="center"><Typography variant="subtitle2">{r.id}</Typography><StatusChip status={r.phase} /></Stack>
                  <Typography variant="body2" sx={{ fontWeight: 600 }}>{r.code} · {r.rapp}</Typography>
                  <Typography variant="caption" color="text.secondary" component="div">{r.scope} · {r.cells} cells · {ago(r.updatedAt)}</Typography>
                  {r.gate && <Typography variant="caption" sx={{ color: decisionColor(r.gate), fontWeight: 700 }}>gate {r.gate} ({r.score})</Typography>}
                </Box>
              ))}
            </Section>
          </Grid>
          <Grid item xs={12} lg={9}>
            {!qs.act ? <EmptyState title="Select an activation" hint="Pick one on the left or activate an rApp." /> : !a ? <Loading rows={8} /> : (
              <Stack spacing={2.5}>
                <Section>
                  <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} justifyContent="space-between">
                    <Box sx={{ minWidth: 0 }}>
                      <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap><Typography variant="h6">{a.id}</Typography><StatusChip status={a.phase} /><Chip size="small" label={a.mode === 'CLOSED_LOOP' ? 'Closed loop' : 'Advisory'} /><Chip size="small" variant="outlined" label={a.family} /></Stack>
                      <Typography variant="subtitle1">{a.code} · {a.rappName}</Typography>
                      <Typography variant="body2" color="text.secondary">Scope: {a.scope.label} ({a.scope.cells} cells) · created {fmtShort(a.createdAt)} by {a.createdBy}</Typography>
                    </Box>
                    <Stack direction="row" spacing={1} alignItems="flex-start" flexWrap="wrap" useFlexGap>
                      {nextStep === 'run' && <Button variant="contained" startIcon={<PlayArrow />} disabled={!!busy} onClick={() => doAct('run', 'run', {}, 'rApp activated in scope')}>Activate in scope</Button>}
                      {nextStep === 'observe' && <Button variant="contained" startIcon={<PlayArrow />} disabled={!!busy} onClick={() => doAct('observe', 'observe', {}, 'Observation window evaluated')}>Collect pre and post KPIs</Button>}
                    </Stack>
                  </Stack>
                </Section>

                <Section title="Activation steps" subtitle="Readiness, A1 policy, conflict check, twin gate, approval, activation, observation, design gate">
                  <Grid container spacing={1.25}>
                    {a.steps.map((s: any, i: number) => (
                      <Grid item xs={12} md={6} xl={3} key={s.key}>
                        <Box sx={{ p: 1.5, borderRadius: 3, height: '100%', border: `1px solid ${s.status === 'DONE' ? alpha(brand.green, 0.4) : s.status === 'WARN' ? alpha(brand.amber, 0.6) : theme.palette.divider}`, bgcolor: s.status === 'PENDING' ? 'transparent' : alpha(s.status === 'DONE' ? brand.green : brand.amber, 0.05) }}>
                          <Stack direction="row" spacing={1} alignItems="center"><StepIcon s={s.status} /><Typography variant="subtitle2">{i + 1}. {s.label}</Typography></Stack>
                          <Typography variant="caption" sx={{ display: 'block', mt: 0.5, fontWeight: 700, color: brand.blue }}>{s.service}</Typography>
                          <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>{s.interface}</Typography>
                          <Typography variant="caption" sx={{ display: 'block', mt: 0.5 }}>{s.detail}</Typography>
                        </Box>
                      </Grid>
                    ))}
                  </Grid>
                </Section>

                {a.changes.length > 0 && (
                  <Section title="Changes the rApp made" subtitle="Parameters moved over O1 inside the A1 policy guardrail; each has a rollback point" noPad>
                    <Box component="table" sx={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, '& td, & th': { px: 2, py: 0.9, textAlign: 'left', borderBottom: `1px solid ${theme.palette.divider}` }, '& th': { fontSize: 11, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: '0.05em' } }}>
                      <thead><tr><th>Parameter</th><th>Cells changed</th><th>Example</th></tr></thead>
                      <tbody>{a.changes.map((c: any) => <tr key={c.parameter}><td style={{ fontWeight: 700 }}>{c.parameter}</td><td>{c.cells}</td><td>{c.example}</td></tr>)}</tbody>
                    </Box>
                  </Section>
                )}

                {a.kpi && (
                  <Section title="Pre and post statistics" subtitle={`KPIs associated with ${a.code}: ${a.kpi.windowHours} h before against ${a.kpi.windowHours} h after`}>
                    <PrePostPanel rows={a.kpi.rows} series={a.kpi.series} windowHours={a.kpi.windowHours} />
                  </Section>
                )}

                {a.gate && (
                  <Section title="Design gate: keep or roll back" subtitle="The activity is kept only when the KPI evidence supports it">
                    <GateCard gate={a.gate} decided={a.decision} />
                    {!a.decision && (
                      <Stack direction="row" spacing={1} sx={{ mt: 1.5 }} flexWrap="wrap" useFlexGap>
                        <Button variant="contained" disabled={!!busy} onClick={() => doAct('apply', 'decision', { action: 'APPLY' }, `Gate recommendation applied: ${a.gate.decision}`)}>Apply the gate recommendation ({a.gate.decision.toLowerCase()})</Button>
                        <Button variant="outlined" color="success" disabled={!!busy} onClick={() => doAct('keep', 'decision', { action: 'KEEP', note: 'Operator override' }, 'Change kept')}>Override: keep</Button>
                        <Button variant="outlined" color="error" disabled={!!busy} onClick={() => doAct('rb', 'decision', { action: 'ROLLBACK', note: 'Operator override' }, 'Change rolled back')}>Override: roll back</Button>
                        <Button variant="outlined" disabled={!!busy} onClick={() => doAct('ext', 'decision', { action: 'EXTEND' }, 'Observation extended')}>Extend observation</Button>
                      </Stack>
                    )}
                  </Section>
                )}

                <Section title="Activity log" dense>
                  <Stack spacing={0.5}>{[...a.log].reverse().map((l: any, i: number) => <Typography key={i} variant="body2"><Box component="span" sx={{ color: 'text.secondary', fontFamily: 'ui-monospace, Menlo, monospace', fontSize: 12 }}>{fmtShort(l.at)}</Box> · <b>{l.actor}</b> · {l.message}</Typography>)}</Stack>
                </Section>
              </Stack>
            )}
          </Grid>
        </Grid>
      )}
      <NewActivation open={dlg} onClose={() => { setDlg(false); setQs({ rapp: '' }); }} rapp={qs.rapp} onCreated={(r) => { setDlg(false); acts.reload(); setQs({ rapp: '', tab: 'activations', act: r.id }); }} />
    </>
  );
}
