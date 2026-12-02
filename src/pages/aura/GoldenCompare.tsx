import CompareArrows from '@mui/icons-material/CompareArrows';
import Download from '@mui/icons-material/FileDownloadOutlined';
import PlaylistAddCheck from '@mui/icons-material/PlaylistAddCheck';
import Verified from '@mui/icons-material/VerifiedOutlined';
import { Box, Button, Chip, FormControl, Grid, InputLabel, MenuItem, Select, Stack, Tab, Tabs, Tooltip, Typography } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../api/client';
import { useAction, useApi } from '../../api/hooks';
import { HealthChip, LayerChip, SeverityChip, StepTag, useQs } from '../../components/AuraBits';
import { DataTable, type Column } from '../../components/DataTable';
import { StatusChip } from '../../components/StatusChip';
import { ErrorBox, Hint, KV, Loading, PageHeader, Section, Stat, SyntheticBadge } from '../../components/ui';
import { saveText, toCsv, type SiteRow } from '../../lib/aura';
import { brand } from '../../theme';

const DEFAULTS = { ref: 'HAN01', target: 'HAN07', tab: 'compare', cat: '', sev: '', cell: '' };

function SitePick({ label, value, onChange, sites }: { label: string; value: string; onChange: (v: string) => void; sites: SiteRow[] }) {
  return (
    <FormControl size="small" sx={{ minWidth: 260 }}>
      <InputLabel>{label}</InputLabel>
      <Select label={label} value={value} onChange={(e) => onChange(String(e.target.value))}>
        {sites.map((s) => <MenuItem key={s.code} value={s.code}>{s.name} · {s.town}{s.health !== 'HEALTHY' ? ` · ${s.health.toLowerCase()}` : ''}</MenuItem>)}
      </Select>
    </FormControl>
  );
}

function SiteCard({ role, s }: { role: string; s: any }) {
  const theme = useTheme();
  const c = role === 'Healthy reference' ? brand.green : brand.red;
  return (
    <Box sx={{ p: 2, borderRadius: 3, border: `1px solid ${alpha(c, 0.45)}`, bgcolor: alpha(c, theme.palette.mode === 'dark' ? 0.1 : 0.04), height: '100%' }}>
      <Typography variant="caption" sx={{ fontWeight: 800, letterSpacing: '0.06em', textTransform: 'uppercase', color: c }}>{role}</Typography>
      <Stack direction="row" spacing={1} alignItems="center" sx={{ mt: 0.25 }}><Typography variant="h6">{s.name}</Typography><HealthChip health={s.health} /></Stack>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>{s.type === 'VRAN' ? 'vRAN' : 'C-RAN'} · {s.town}, {s.state} · {s.cells} cells</Typography>
      <KV cols={2} items={[['eNodeB ID', s.eNodeBId], ['gNodeB ID', s.gNodeBId], ['Area', s.area], ['Cluster', s.cluster]]} />
      {s.problem && <Typography variant="body2" sx={{ mt: 1, color: brand.red }}>{s.problem}</Typography>}
    </Box>
  );
}

export default function GoldenCompare() {
  const nav = useNavigate();
  const { run, busy } = useAction();
  const [qs, setQs] = useQs(DEFAULTS);
  const sites = useApi<{ sites: SiteRow[] }>('/smo/aura/network/sites');
  const list = sites.data?.sites ?? [];
  const cmp = useApi<any>(qs.tab === 'compare' ? '/smo/aura/compare' : null, { params: { ref: qs.ref, target: qs.target } });
  const cat = useApi<any>(qs.tab === 'catalogue' ? '/smo/aura/golden' : null);
  const aud = useApi<any>(qs.tab === 'audit' ? '/smo/aura/golden/audit' : null, { params: { site: qs.target } });
  const d = cmp.data;

  const mm: any[] = useMemo(() => (d?.mismatches ?? []).filter((m: any) => (!qs.cat || m.category === qs.cat) && (!qs.sev || m.severity === qs.sev) && (!qs.cell || m.cell === qs.cell)), [d, qs.cat, qs.sev, qs.cell]);

  const mmCols: Array<Column<any>> = [
    { key: 'cell', header: 'Cell', sortable: true, render: (m) => <Typography variant="body2" sx={{ fontWeight: 700 }} noWrap>{m.cell}</Typography> },
    { key: 'layer', header: 'Layer', sortable: true, render: (m) => <Typography variant="body2" noWrap>{m.layer}</Typography> },
    { key: 'parameter', header: 'Parameter', sortable: true, render: (m) => <Box><Typography variant="body2" sx={{ fontWeight: 700 }} noWrap>{m.parameter}</Typography><Typography variant="caption" color="text.secondary">{m.category}</Typography></Box> },
    { key: 'mo', header: 'MO path', mono: true, render: (m) => <Typography variant="caption" sx={{ fontFamily: 'ui-monospace, Menlo, monospace' }} noWrap>{m.mo}</Typography> },
    { key: 'refValue', header: 'Reference', sortable: true, render: (m) => `${m.refValue} ${m.unit}` },
    { key: 'targetValue', header: 'Target', sortable: true, render: (m) => <Typography variant="body2" sx={{ color: brand.red, fontWeight: 800 }}>{m.targetValue} {m.unit}</Typography> },
    { key: 'golden', header: 'Golden', sortable: true, render: (m) => `${m.golden} ${m.unit}` },
    { key: 'delta', header: 'Delta', render: (m) => <Typography variant="body2" noWrap>{m.delta}</Typography> },
    { key: 'severity', header: 'Severity', sortable: true, render: (m) => <SeverityChip severity={m.severity} /> },
    { key: 'kpi', header: 'KPI affected', render: (m) => <Tooltip title={m.impact}><Typography variant="body2" noWrap>{m.kpi}</Typography></Tooltip> },
  ];
  const cellCols: Array<Column<any>> = [
    { key: 'cell', header: 'Target cell', sortable: true, render: (c) => <Typography variant="body2" sx={{ fontWeight: 700 }}>{c.cell}</Typography> },
    { key: 'refCell', header: 'Reference cell', render: (c) => c.refCell ?? <Typography variant="caption" color="text.secondary">no match</Typography> },
    { key: 'layer', header: 'Layer', render: (c) => <LayerChip layer={c.layer.startsWith('5G') ? 'NR' : `L${c.layer.split(' ')[1]}`} label={c.layer} /> },
    { key: 'compared', header: 'Parameters', sortable: true, align: 'right' },
    { key: 'mismatches', header: 'Mismatches', sortable: true, align: 'right', render: (c) => <Typography variant="body2" sx={{ fontWeight: 800, color: c.mismatches ? brand.red : brand.green }}>{c.mismatches}</Typography> },
    { key: 'high', header: 'High', sortable: true, align: 'right' },
    { key: 'kpiRisk', header: 'KPI risk', sortable: true, render: (c) => <SeverityChip severity={c.kpiRisk === 'MEDIUM' ? 'MEDIUM' : c.kpiRisk === 'LOW' ? 'LOW' : c.kpiRisk === 'HIGH' ? 'HIGH' : 'NONE'} /> },
  ];

  const createPlan = () => run('plan', () => api.post<any>('/smo/aura/plans', { type: 'GOLDEN_ENFORCEMENT', site: qs.target }), { success: (p) => `Change plan ${p.id} created`, then: (p) => nav(`/execution?plan=${p.id}`) });

  return (
    <>
      <PageHeader
        icon={<CompareArrows />}
        title="Golden baseline and site comparison"
        subtitle="Compare a healthy site with a problem site and see every parameter, KPI and node-level difference with the likely cause and the fix. The golden baseline is the single source of truth: 100 parameters per cell."
        badge={<SyntheticBadge />}
      />
      <Tabs value={qs.tab} onChange={(_, v) => setQs({ tab: v })} sx={{ mb: 2 }}>
        <Tab value="compare" label="Site comparison" />
        <Tab value="audit" label="Site audit against golden" />
        <Tab value="catalogue" label="Golden catalogue" />
      </Tabs>

      {qs.tab === 'compare' && (
        <Stack spacing={2.5}>
          <Section dense>
            <Stack direction="row" spacing={1.5} alignItems="center" flexWrap="wrap" useFlexGap>
              <SitePick label="Healthy reference site" value={qs.ref} onChange={(v) => setQs({ ref: v, cell: '' })} sites={list} />
              <CompareArrows color="primary" />
              <SitePick label="Problem site to check" value={qs.target} onChange={(v) => setQs({ target: v, cell: '' })} sites={list} />
              <Stack direction="row" spacing={0.75} alignItems="center">
                <Typography variant="caption" color="text.secondary">Quick pick</Typography>
                {['HAN07', 'DAD04', 'SGN08'].map((c) => <Chip key={c} size="small" label={c} clickable color={qs.target === c ? 'primary' : 'default'} onClick={() => setQs({ target: c, cell: '' })} />)}
              </Stack>
            </Stack>
          </Section>
          <ErrorBox error={cmp.error} onRetry={cmp.reload} />
          {!d ? <Loading rows={6} /> : (
            <>
              <Grid container spacing={2}>
                <Grid item xs={12} md={4}><SiteCard role="Healthy reference" s={d.reference} /></Grid>
                <Grid item xs={12} md={4}><SiteCard role="Site under comparison" s={d.target} /></Grid>
                <Grid item xs={12} md={4}>
                  <Section title="Result" subtitle={`Golden ${d.goldenVersion}`} sx={{ height: '100%' }}>
                    <Stack spacing={1.25}>
                      <Stack direction="row" spacing={2}>
                        <Stat label="Mismatches" value={d.summary.mismatches} color={d.summary.mismatches ? brand.red : brand.green} sub={`of ${d.summary.parametersCompared.toLocaleString()} compared`} />
                        <Stat label="Conformance" value={`${d.summary.conformancePct}%`} sub={`${d.summary.cleanCells} of ${d.summary.cellsCompared} cells clean`} />
                      </Stack>
                      <Stack direction="row" spacing={0.75}><SeverityChip severity="HIGH" /><Typography variant="body2">{d.summary.bySeverity.HIGH}</Typography><SeverityChip severity="MEDIUM" /><Typography variant="body2">{d.summary.bySeverity.MEDIUM}</Typography><SeverityChip severity="LOW" /><Typography variant="body2">{d.summary.bySeverity.LOW}</Typography></Stack>
                      <Typography variant="body2" color="text.secondary">{d.summary.siteLevelDifferences} node-level differences (software, licences, synchronisation, fronthaul).</Typography>
                    </Stack>
                  </Section>
                </Grid>
              </Grid>

              {(d.layers.onlyInReference.length > 0 || d.layers.onlyInTarget.length > 0) && <Hint severity="warning">Layer mismatch: {d.layers.onlyInReference.length ? `only on the reference: ${d.layers.onlyInReference.join(', ')}. ` : ''}{d.layers.onlyInTarget.length ? `only on the target: ${d.layers.onlyInTarget.join(', ')}.` : ''}</Hint>}

              <Grid container spacing={2}>
                <Grid item xs={12} lg={6}>
                  <Section title="KPI comparison" subtitle="Last 24 hours, healthy reference against the site under comparison" noPad>
                    <Box component="table" sx={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, '& td, & th': { px: 2, py: 0.9, textAlign: 'left', borderBottom: (t) => `1px solid ${t.palette.divider}` }, '& th': { fontSize: 11, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: '0.05em' } }}>
                      <thead><tr><th>KPI</th><th>Reference</th><th>Target</th><th>Delta</th><th /></tr></thead>
                      <tbody>
                        {d.kpis.map((k: any) => (
                          <tr key={k.kpi}>
                            <td style={{ fontWeight: 600 }}>{k.kpi}</td>
                            <td>{k.reference} {k.unit}</td>
                            <td style={{ fontWeight: 800, color: k.status === 'WORSE' ? brand.red : k.status === 'BETTER' ? brand.green : undefined }}>{k.target} {k.unit}</td>
                            <td>{k.delta > 0 ? '+' : ''}{k.delta} ({k.deltaPct > 0 ? '+' : ''}{k.deltaPct}%)</td>
                            <td><StatusChip status={k.status} tone={k.status === 'WORSE' ? 'bad' : k.status === 'BETTER' ? 'good' : 'neutral'} /></td>
                          </tr>
                        ))}
                      </tbody>
                    </Box>
                  </Section>
                </Grid>
                <Grid item xs={12} lg={6}>
                  <Section title="Node-level configuration" subtitle="Software, licences, hardware, synchronisation, transport" noPad>
                    <Box component="table" sx={{ width: '100%', borderCollapse: 'collapse', fontSize: 13, '& td, & th': { px: 2, py: 0.9, textAlign: 'left', verticalAlign: 'top', borderBottom: (t) => `1px solid ${t.palette.divider}` }, '& th': { fontSize: 11, color: 'text.secondary', textTransform: 'uppercase', letterSpacing: '0.05em' } }}>
                      <thead><tr><th>Item</th><th>Reference</th><th>Target</th><th /></tr></thead>
                      <tbody>
                        {d.siteLevel.map((r: any) => (
                          <tr key={r.item} style={{ background: r.match ? undefined : alpha(brand.red, 0.05) }}>
                            <td style={{ fontWeight: 600 }}>{r.item}</td><td>{r.reference}</td><td style={{ color: r.match ? undefined : brand.red, fontWeight: r.match ? 400 : 800 }}>{r.target}</td>
                            <td>{r.match ? <Verified sx={{ color: brand.green, fontSize: 18 }} /> : <Tooltip title={r.note}><span><SeverityChip severity={r.severity} /></span></Tooltip>}</td>
                          </tr>
                        ))}
                      </tbody>
                    </Box>
                  </Section>
                </Grid>
              </Grid>

              <Section title="Likely root causes" subtitle="Grouped by parameter family, with the expected effect and the recommended action">
                <Grid container spacing={1.5}>
                  {d.rootCauses.length === 0 && <Grid item xs={12}><Typography variant="body2" color="text.secondary">No parameter drift found: the site matches the golden baseline.</Typography></Grid>}
                  {d.rootCauses.map((r: any, i: number) => (
                    <Grid item xs={12} md={6} key={r.category}>
                      <Box sx={{ p: 1.75, borderRadius: 3, border: (t) => `1px solid ${t.palette.divider}`, height: '100%' }}>
                        <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 0.75 }}><StepTag n={i + 1}>{r.category}</StepTag><Chip size="small" label={`${r.mismatches} mismatches`} /></Stack>
                        <Typography variant="body2" sx={{ fontWeight: 600 }}>{r.cause}</Typography>
                        <Typography variant="body2" color="text.secondary"><b>Effect:</b> {r.expectedEffect}</Typography>
                        <Typography variant="body2" color="text.secondary"><b>Action:</b> {r.recommendedAction}</Typography>
                      </Box>
                    </Grid>
                  ))}
                </Grid>
              </Section>

              <Section title="Cell-by-cell overview" subtitle="Select a cell to filter the mismatch list below" noPad>
                <DataTable rows={d.cells} columns={cellCols} rowKey={(c: any) => c.cell} onRowClick={(c: any) => setQs({ cell: qs.cell === c.cell ? '' : c.cell })} selectedKey={qs.cell || null} pageSize={8} searchable={false} defaultSort={{ key: 'mismatches', dir: 'desc' }} />
              </Section>

              <Section title={`Parameter mismatches (${mm.length})`} subtitle="Reference value, target value, golden value, delta and the KPI most likely to be affected"
                actions={<Button size="small" startIcon={<Download />} onClick={() => saveText(`compare-${qs.ref}-${qs.target}.csv`, toCsv(mm.map((m) => ({ cell: m.cell, layer: m.layer, parameter: m.parameter, category: m.category, mo: m.mo, reference: m.refValue, target: m.targetValue, golden: m.golden, delta: m.delta, severity: m.severity, kpi: m.kpi, fix: m.fix }))), 'text/csv')}>Export CSV</Button>} noPad>
                <DataTable rows={mm} columns={mmCols} rowKey={(m: any) => `${m.cell}|${m.paramId}`} pageSize={10} searchPlaceholder="Search cell, parameter, MO path..." defaultSort={{ key: 'severity', dir: 'asc' }}
                  toolbar={<Stack direction="row" spacing={1}>
                    <FormControl size="small" sx={{ minWidth: 200 }}><InputLabel shrink>Category</InputLabel><Select displayEmpty notched label="Category" value={qs.cat} onChange={(e) => setQs({ cat: String(e.target.value) })}><MenuItem value=""><span>All</span></MenuItem>{Object.keys(d.summary.byCategory).map((c) => <MenuItem key={c} value={c}>{c} ({d.summary.byCategory[c]})</MenuItem>)}</Select></FormControl>
                    <FormControl size="small" sx={{ minWidth: 120 }}><InputLabel shrink>Severity</InputLabel><Select displayEmpty notched label="Severity" value={qs.sev} onChange={(e) => setQs({ sev: String(e.target.value) })}><MenuItem value=""><span>All</span></MenuItem>{['HIGH', 'MEDIUM', 'LOW'].map((c) => <MenuItem key={c} value={c}>{c}</MenuItem>)}</Select></FormControl>
                    {qs.cell && <Chip label={`Cell ${qs.cell}`} onDelete={() => setQs({ cell: '' })} color="primary" />}
                  </Stack>} />
              </Section>

              <Section title={d.recommendation.title} subtitle="Recommended remediation, in order">
                <Stack spacing={1}>
                  {d.recommendation.steps.map((s: string, i: number) => <Stack key={i} direction="row" spacing={1.25} alignItems="flex-start"><StepTag n={i + 1}>{s}</StepTag></Stack>)}
                </Stack>
                <Stack direction="row" spacing={1} sx={{ mt: 2 }} flexWrap="wrap" useFlexGap>
                  <Button variant="contained" startIcon={<PlaylistAddCheck />} disabled={!d.summary.mismatches || busy === 'plan'} onClick={createPlan}>Create enforcement change plan ({d.recommendation.planScope.parameters} changes)</Button>
                  <Button variant="outlined" onClick={() => nav(`/studio?tab=mop&activity=GOLDEN_ENFORCEMENT&site=${qs.target}&refSite=${qs.ref}`)}>Generate MOP</Button>
                  <Button variant="outlined" onClick={() => nav(`/studio?tab=xml&kind=GOLDEN&site=${qs.target}`)}>Generate golden XML</Button>
                  <Button variant="text" onClick={() => nav(`/network?site=${qs.target}`)}>Open in network explorer</Button>
                </Stack>
              </Section>
            </>
          )}
        </Stack>
      )}

      {qs.tab === 'audit' && (
        <Stack spacing={2.5}>
          <Section dense><Stack direction="row" spacing={1.5} alignItems="center"><SitePick label="Site to audit" value={qs.target} onChange={(v) => setQs({ target: v })} sites={list} /><Typography variant="body2" color="text.secondary">Compares every cell of the site with the golden baseline and lists what differs.</Typography></Stack></Section>
          <ErrorBox error={aud.error} onRetry={aud.reload} />
          {!aud.data ? <Loading rows={5} /> : (
            <>
              <Grid container spacing={2}>
                <Grid item xs={6} md={3}><Section dense><Stat label="Parameters checked" value={aud.data.parametersChecked.toLocaleString()} sub={aud.data.goldenVersion} /></Section></Grid>
                <Grid item xs={6} md={3}><Section dense><Stat label="Mismatches" value={aud.data.mismatches} color={aud.data.mismatches ? brand.red : brand.green} /></Section></Grid>
                <Grid item xs={6} md={3}><Section dense><Stat label="Conformance" value={`${aud.data.conformancePct}%`} /></Section></Grid>
                <Grid item xs={6} md={3}><Section dense><Stat label="Site" value={aud.data.siteName} /></Section></Grid>
              </Grid>
              <Section title="Mismatches by category" dense>
                <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>{Object.entries<number>(aud.data.byCategory).map(([k, v]) => <Chip key={k} label={`${k}: ${v}`} />)}{aud.data.mismatches === 0 && <Typography variant="body2" color="text.secondary">No differences: the site is on the golden baseline.</Typography>}</Stack>
              </Section>
              <Section title="Differences" noPad>
                <DataTable rows={aud.data.items} columns={mmCols.filter((c) => !['refValue'].includes(c.key))} rowKey={(m: any) => `${m.cell}|${m.paramId}`} pageSize={12} searchPlaceholder="Search cell, parameter..." />
              </Section>
            </>
          )}
        </Stack>
      )}

      {qs.tab === 'catalogue' && (
        <Stack spacing={2.5}>
          <ErrorBox error={cat.error} onRetry={cat.reload} />
          {!cat.data ? <Loading rows={6} /> : (
            <>
              <Grid container spacing={2}>
                <Grid item xs={6} md={3}><Section dense><Stat label="Golden version" value={cat.data.version} /></Section></Grid>
                <Grid item xs={6} md={3}><Section dense><Stat label="Parameters" value={cat.data.summary.total} sub={`${cat.data.summary.critical} critical`} /></Section></Grid>
                <Grid item xs={12} md={6}><Section dense><Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>{Object.entries<number>(cat.data.summary.byCategory).map(([k, v]) => <Chip key={k} size="small" label={`${k}: ${v}`} />)}</Stack></Section></Grid>
              </Grid>
              <Section title="Golden parameter catalogue" subtitle="Value, scope, managed object, range, the KPI it protects and the conflict domain used by the conflict engine" noPad>
                <DataTable rows={cat.data.parameters} rowKey={(p: any) => p.id} pageSize={14} searchPlaceholder="Search parameter, category, KPI..."
                  columns={[
                    { key: 'name', header: 'Parameter', sortable: true, render: (p: any) => <Box><Typography variant="body2" sx={{ fontWeight: 700 }}>{p.name}</Typography><Typography variant="caption" color="text.secondary">{p.category}</Typography></Box> },
                    { key: 'rat', header: 'RAT', sortable: true },
                    { key: 'golden', header: 'Golden', sortable: true, render: (p: any) => <Tooltip title={p.byLayer ? `By layer: ${Object.entries(p.byLayer).map(([k, v]) => `${k} ${v}`).join(', ')}` : 'Same on every layer'}><span>{String(p.golden)} {p.unit}{p.byLayer ? ' *' : ''}</span></Tooltip> },
                    { key: 'range', header: 'Range', render: (p: any) => p.range ?? '-' },
                    { key: 'mo', header: 'Managed object', mono: true, render: (p: any) => <Typography variant="caption" sx={{ fontFamily: 'ui-monospace, Menlo, monospace' }}>{p.mo}</Typography> },
                    { key: 'kpi', header: 'KPI protected', sortable: true },
                    { key: 'domain', header: 'Conflict domain', sortable: true, render: (p: any) => <Chip size="small" label={p.domain} /> },
                    { key: 'critical', header: 'Critical', sortable: true, render: (p: any) => (p.critical ? <SeverityChip severity="HIGH" /> : '-'), value: (p: any) => (p.critical ? 'critical' : '') },
                  ] as Array<Column<any>>} />
              </Section>
              <Hint>An asterisk marks parameters whose golden value differs by layer (for example reference signal power on 800 MHz versus 1800 MHz). The baseline is versioned and every enforcement plan records the version it used.</Hint>
            </>
          )}
        </Stack>
      )}
    </>
  );
}
