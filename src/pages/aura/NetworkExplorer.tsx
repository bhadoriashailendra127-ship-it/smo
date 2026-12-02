import Compare from '@mui/icons-material/CompareArrows';
import Close from '@mui/icons-material/Close';
import Description from '@mui/icons-material/DescriptionOutlined';
import Download from '@mui/icons-material/FileDownloadOutlined';
import Public from '@mui/icons-material/PublicOutlined';
import Rule from '@mui/icons-material/RuleFolder';
import Tune from '@mui/icons-material/Tune';
import ViewInAr from '@mui/icons-material/ViewInAr';
import Map from '@mui/icons-material/MapOutlined';
import TableRows from '@mui/icons-material/TableRows';
import Code from '@mui/icons-material/Code';
import { Box, Button, Drawer, FormControl, Grid, IconButton, InputLabel, MenuItem, Select, Stack, TextField, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { lazy, Suspense, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApi } from '../../api/hooks';
import { AlarmBadges, HealthChip, LayerChip, StepTag, VendorTag, useQs } from '../../components/AuraBits';
import { DataTable, type Column } from '../../components/DataTable';
import { NetworkMap, type ColorBy } from '../../components/NetworkMap';
import { ErrorBox, KV, Loading, PageHeader, Section, Stat, SyntheticBadge } from '../../components/ui';
import { VENDOR_LABEL, healthColor, saveText, toCsv, type CellRow, type NetSummary, type SiteRow } from '../../lib/aura';
import { brand } from '../../theme';

const Network3D = lazy(() => import('../../components/Network3D'));

const HIER = ['circle', 'state', 'market', 'area', 'cluster', 'town'] as const;
const HIER_LABEL: Record<(typeof HIER)[number], string> = { circle: 'Circle', state: 'State', market: 'Market', area: 'Area', cluster: 'Cluster', town: 'Town' };
const DEFAULTS = { circle: '', state: '', market: '', area: '', cluster: '', town: '', rat: '', vendor: '', type: '', band: '', health: '', q: '', view: 'table', level: 'cells', site: '', color: 'health' };

function Sel({ label, value, options, onChange, width = 150 }: { label: string; value: string; options: Array<string | { value: string; label: string }>; onChange: (v: string) => void; width?: number }) {
  const norm = options.map((o) => (typeof o === 'string' ? { value: o, label: o } : o));
  return (
    <FormControl size="small" sx={{ minWidth: width }}>
      <InputLabel shrink>{label}</InputLabel>
      <Select displayEmpty notched value={value} label={label} onChange={(e) => onChange(String(e.target.value))} renderValue={(v) => (v ? norm.find((o) => o.value === v)?.label ?? String(v) : <span style={{ opacity: 0.6 }}>All</span>)}>
        <MenuItem value=""><span>All</span></MenuItem>
        {norm.map((o) => <MenuItem key={o.value} value={o.value}>{o.label}</MenuItem>)}
      </Select>
    </FormControl>
  );
}

export default function NetworkExplorer() {
  const nav = useNavigate();
  const [qs, setQs] = useQs(DEFAULTS);
  const [cellOpen, setCellOpen] = useState<string | null>(null);
  const filters = { circle: qs.circle, state: qs.state, market: qs.market, area: qs.area, cluster: qs.cluster, town: qs.town, rat: qs.rat, vendor: qs.vendor, type: qs.type, band: qs.band, health: qs.health, q: qs.q };

  const everything = useApi<{ summary: NetSummary; sites: SiteRow[] }>('/smo/aura/network/sites');
  const opts = useApi<any>('/smo/aura/network/options');
  const sitesRes = useApi<{ summary: NetSummary; sites: SiteRow[] }>('/smo/aura/network/sites', { params: filters });
  const cellsRes = useApi<{ total: number; cells: CellRow[] }>('/smo/aura/network/cells', { params: { ...filters, limit: 2000 } });
  const detail = useApi<any>(qs.site ? `/smo/aura/network/sites/${qs.site}` : null);

  const all = everything.data?.sites ?? [];
  // cascading hierarchy: each list shows only the values that exist under the choices made above it
  const hierOptions = useMemo(() => {
    const out: Record<string, string[]> = {};
    HIER.forEach((f, i) => {
      const upstream = HIER.slice(0, i).filter((u) => qs[u]);
      out[f] = [...new Set(all.filter((s) => upstream.every((u) => (s as any)[u] === qs[u])).map((s) => (s as any)[f] as string))].sort();
    });
    return out;
  }, [all, qs]);
  const setHier = (f: (typeof HIER)[number], v: string) => {
    const i = HIER.indexOf(f);
    const patch: Record<string, string> = { [f]: v, site: '' };
    HIER.slice(i + 1).forEach((d) => { patch[d] = ''; });
    setQs(patch);
  };

  const sites = sitesRes.data?.sites ?? [];
  const cells = cellsRes.data?.cells ?? [];
  const sum = sitesRes.data?.summary;
  const active = HIER.filter((h) => qs[h]).length + ['rat', 'vendor', 'type', 'band', 'health', 'q'].filter((k) => (qs as any)[k]).length;

  const siteColumns: Array<Column<SiteRow>> = [
    { key: 'name', header: 'Site name', sortable: true, render: (s) => <Box><Typography variant="body2" sx={{ fontWeight: 700 }}>{s.name}</Typography><Typography variant="caption" color="text.secondary">{s.code}</Typography></Box> },
    { key: 'type', header: 'Type', sortable: true, render: (s) => <Typography variant="body2">{s.type === 'VRAN' ? 'vRAN' : 'C-RAN'}</Typography> },
    { key: 'vendor', header: 'EMS / vendor', sortable: true, render: (s) => <VendorTag vendor={s.vendor} /> },
    { key: 'eNodeBId', header: 'eNodeB ID', sortable: true, mono: true },
    { key: 'gNodeBId', header: 'gNodeB ID', sortable: true, mono: true },
    { key: 'cellCount', header: 'Cells', sortable: true, align: 'right', render: (s) => `${s.cellCount} (${s.lteCells} 4G / ${s.nrCells} 5G)` },
    { key: 'layers', header: 'Layers', render: (s) => <Stack direction="row" spacing={0.4}>{s.layers.map((l) => <LayerChip key={l} layer={l} />)}</Stack>, value: (s) => s.layers.join(' ') },
    { key: 'town', header: 'Town', sortable: true },
    { key: 'cluster', header: 'Cluster', sortable: true },
    { key: 'area', header: 'Area', sortable: true },
    { key: 'market', header: 'Market', sortable: true },
    { key: 'state', header: 'State', sortable: true },
    { key: 'circle', header: 'Circle', sortable: true },
    { key: 'health', header: 'Health', sortable: true, render: (s) => <HealthChip health={s.health} /> },
    { key: 'alarms', header: 'Alarms', render: (s) => <AlarmBadges a={s.alarms} />, value: (s) => s.alarms.critical * 100 + s.alarms.major * 10 + s.alarms.minor },
  ];
  const cellColumns: Array<Column<CellRow>> = [
    { key: 'cellName', header: 'Cell name', sortable: true, render: (c) => <Typography variant="body2" sx={{ fontWeight: 700 }}>{c.cellName}</Typography> },
    { key: 'siteName', header: 'Site name', sortable: true, render: (c) => <Typography variant="body2" noWrap>{c.siteName}</Typography> },
    { key: 'layer', header: 'Layer', sortable: true, render: (c) => <LayerChip layer={c.layer} />, value: (c) => c.layer },
    { key: 'band', header: 'Band', sortable: true, render: (c) => <Typography variant="body2" noWrap>{c.band} · {c.freqMHz} MHz</Typography>, value: (c) => c.band },
    { key: 'eNodeBId', header: 'eNodeB ID', sortable: true, mono: true, value: (c) => c.eNodeBId ?? '' },
    { key: 'gNodeBId', header: 'gNodeB ID', sortable: true, mono: true, value: (c) => c.gNodeBId ?? '' },
    { key: 'cellId', header: 'Cell ID', sortable: true, mono: true },
    { key: 'eci', header: 'E-UTRAN cell ID (ECI)', mono: true, value: (c) => c.eci ?? '', render: (c) => c.rat === 'LTE' ? <Box><Box component="span" sx={{ fontFamily: 'ui-monospace, Menlo, monospace' }}>{c.eci}</Box><Typography variant="caption" color="text.secondary" component="div">ECGI {c.ecgi}</Typography></Box> : '-' },
    { key: 'nci', header: 'NR cell ID (NCI)', mono: true, value: (c) => c.nci ?? '', render: (c) => c.rat === 'NR' ? <Box><Box component="span" sx={{ fontFamily: 'ui-monospace, Menlo, monospace' }}>{c.nci}</Box><Typography variant="caption" color="text.secondary" component="div">NR CGI {c.nrCgi}</Typography></Box> : '-' },
    { key: 'pci', header: 'PCI', sortable: true, align: 'right' },
    { key: 'tac', header: 'TAC', sortable: true, align: 'right' },
    { key: 'town', header: 'Town', sortable: true },
    { key: 'cluster', header: 'Cluster', sortable: true },
    { key: 'state', header: 'State', sortable: true },
    { key: 'health', header: 'Health', sortable: true, render: (c) => <HealthChip health={c.health} /> },
    { key: 'prbUtilPct', header: 'PRB %', sortable: true, align: 'right', render: (c) => c.prbUtilPct.toFixed(1) },
    { key: 'dlThroughputMbps', header: 'DL Mbps', sortable: true, align: 'right', render: (c) => c.dlThroughputMbps.toFixed(1) },
  ];

  const exportCsv = () => {
    const rows = qs.level === 'sites'
      ? sites.map((s) => ({ site_name: s.name, site_code: s.code, type: s.type, vendor: s.vendor, enodeb_id: s.eNodeBId, gnodeb_id: s.gNodeBId, cells: s.cellCount, town: s.town, cluster: s.cluster, area: s.area, market: s.market, state: s.state, circle: s.circle, health: s.health }))
      : cells.map((c) => ({ cell_name: c.cellName, site_name: c.siteName, rat: c.rat, band: c.band, enodeb_id: c.eNodeBId ?? '', gnodeb_id: c.gNodeBId ?? '', cell_id: c.cellId, eci: c.eci ?? '', ecgi: c.ecgi ?? '', nci: c.nci ?? '', nr_cgi: c.nrCgi ?? '', pci: c.pci, tac: c.tac, town: c.town, cluster: c.cluster, area: c.area, market: c.market, state: c.state, circle: c.circle, health: c.health }));
    saveText(`aura-${qs.level}-inventory.csv`, toCsv(rows), 'text/csv');
  };

  const selectSite = (code: string) => setQs({ site: code });
  const colorBy = qs.color as ColorBy;
  const sel = detail.data;
  const showPanel = !!qs.site;

  return (
    <>
      <PageHeader
        icon={<Public />}
        title="Network explorer"
        subtitle="Federated inventory of every site and cell the EMS plugins report over O1: identities, geography and health in one place. Filter by circle, state, market, area, cluster and town; switch between table, map and 3D."
        badge={<SyntheticBadge />}
        actions={<Button variant="outlined" startIcon={<Download />} onClick={exportCsv}>Export CSV</Button>}
      />

      <Section sx={{ mb: 2 }} dense>
        <Stack spacing={1.5}>
          <Stack direction="row" spacing={1.25} flexWrap="wrap" useFlexGap alignItems="center">
            <Tune fontSize="small" color="primary" />
            {HIER.map((f) => <Sel key={f} label={HIER_LABEL[f]} value={qs[f]} options={hierOptions[f] ?? []} onChange={(v) => setHier(f, v)} width={140} />)}
            {active > 0 && <Button size="small" onClick={() => setQs(Object.fromEntries(Object.keys(DEFAULTS).filter((k) => !['view', 'level', 'color'].includes(k)).map((k) => [k, ''])))}>Clear filters ({active})</Button>}
          </Stack>
          <Stack direction="row" spacing={1.25} flexWrap="wrap" useFlexGap alignItems="center">
            <Sel label="Technology" value={qs.rat} options={[{ value: 'LTE', label: '4G LTE' }, { value: 'NR', label: '5G NR' }]} onChange={(v) => setQs({ rat: v })} width={130} />
            <Sel label="EMS / vendor" value={qs.vendor} options={(opts.data?.vendors ?? []).map((v: string) => ({ value: v, label: VENDOR_LABEL[v] ?? v }))} onChange={(v) => setQs({ vendor: v })} width={190} />
            <Sel label="Site type" value={qs.type} options={[{ value: 'CRAN', label: 'C-RAN' }, { value: 'VRAN', label: 'vRAN' }]} onChange={(v) => setQs({ type: v })} width={120} />
            <Sel label="Band" value={qs.band} options={opts.data?.bands ?? []} onChange={(v) => setQs({ band: v })} width={110} />
            <Sel label="Health" value={qs.health} options={['HEALTHY', 'WATCH', 'DEGRADED']} onChange={(v) => setQs({ health: v })} width={130} />
            <TextField size="small" label="Search" placeholder="cell name, site, eNodeB ID, gNodeB ID, Cell ID, ECI, NCI" value={qs.q} onChange={(e) => setQs({ q: e.target.value })} InputLabelProps={{ shrink: true }} sx={{ minWidth: 340, flex: 1 }} />
          </Stack>
        </Stack>
      </Section>

      <ErrorBox error={sitesRes.error ?? cellsRes.error} onRetry={() => { sitesRes.reload(); cellsRes.reload(); }} />

      <Section dense sx={{ mb: 2 }}>
        <Box sx={{ display: 'grid', gridTemplateColumns: { xs: 'repeat(2,1fr)', md: 'repeat(5,1fr)' }, gap: 2 }}>
          <Stat label="Sites" value={sum?.sites ?? '-'} sub={sum ? `${sum.bySiteType.CRAN ?? 0} C-RAN · ${sum.bySiteType.VRAN ?? 0} vRAN` : ''} />
          <Stat label="Cells" value={sum?.cells ?? '-'} sub={sum ? `${sum.lteCells} 4G · ${sum.nrCells} 5G` : ''} />
          <Stat label="Health" value={sum ? `${sum.byHealth.HEALTHY ?? 0} healthy` : '-'} color={brand.green} sub={sum ? `${sum.byHealth.WATCH ?? 0} watch · ${sum.byHealth.DEGRADED ?? 0} degraded` : ''} />
          <Stat label="Alarms" value={sum ? sum.alarms.critical + sum.alarms.major + sum.alarms.minor : '-'} sub={sum ? `${sum.alarms.critical} critical · ${sum.alarms.major} major · ${sum.alarms.minor} minor` : ''} />
          <Stat label="Average KPIs" value={sum ? `${sum.kpi.dlThroughputMbps} Mbps` : '-'} sub={sum ? `PRB ${sum.kpi.prbUtilPct}% · drop ${sum.kpi.dropRatePct}% · HO ${sum.kpi.hoSuccessPct}%` : ''} />
        </Box>
      </Section>

      <Stack direction="row" spacing={1.5} alignItems="center" justifyContent="space-between" flexWrap="wrap" useFlexGap sx={{ mb: 1.5 }}>
        <ToggleButtonGroup exclusive size="small" value={qs.view} onChange={(_, v) => v && setQs({ view: v })} color="primary">
          <ToggleButton value="table"><TableRows fontSize="small" sx={{ mr: 0.75 }} />Table</ToggleButton>
          <ToggleButton value="map"><Map fontSize="small" sx={{ mr: 0.75 }} />Map</ToggleButton>
          <ToggleButton value="3d"><ViewInAr fontSize="small" sx={{ mr: 0.75 }} />3D</ToggleButton>
        </ToggleButtonGroup>
        <Stack direction="row" spacing={1.5} alignItems="center">
          {qs.view === 'table' ? (
            <ToggleButtonGroup exclusive size="small" value={qs.level} onChange={(_, v) => v && setQs({ level: v })}>
              <ToggleButton value="cells">Cells ({cellsRes.data?.total ?? '-'})</ToggleButton>
              <ToggleButton value="sites">Sites ({sites.length})</ToggleButton>
            </ToggleButtonGroup>
          ) : (
            <ToggleButtonGroup exclusive size="small" value={qs.color} onChange={(_, v) => v && setQs({ color: v })}>
              <ToggleButton value="health">Colour by health</ToggleButton>
              <ToggleButton value="vendor">by vendor</ToggleButton>
              <ToggleButton value="type">by site type</ToggleButton>
            </ToggleButtonGroup>
          )}
        </Stack>
      </Stack>

      <Grid container spacing={2}>
        <Grid item xs={12} lg={showPanel ? 8 : 12}>
          {qs.view === 'table' && (
            qs.level === 'sites'
              ? <DataTable rows={sitesRes.loading && !sitesRes.data ? null : sites} columns={siteColumns} rowKey={(s) => s.code} onRowClick={(s) => selectSite(s.code)} selectedKey={qs.site} searchable={false} pageSize={12} loading={sitesRes.loading && !sitesRes.data} empty={{ title: 'No sites match these filters', hint: 'Clear a filter or widen the hierarchy.' }} />
              : <DataTable rows={cellsRes.loading && !cellsRes.data ? null : cells} columns={cellColumns} rowKey={(c) => c.cellName} onRowClick={(c) => setCellOpen(c.cellName)} selectedKey={cellOpen} searchable={false} pageSize={14} loading={cellsRes.loading && !cellsRes.data} empty={{ title: 'No cells match these filters', hint: 'Clear a filter or widen the hierarchy.' }} />
          )}
          {qs.view === 'map' && <NetworkMap sites={sites} cells={cells} selected={qs.site || null} onSelect={selectSite} colorBy={colorBy} height={640} focus={`${qs.town}|${qs.cluster}|${qs.state}`} />}
          {qs.view === '3d' && <Suspense fallback={<Loading rows={8} />}><Network3D sites={sites} cells={cells} selected={qs.site || null} onSelect={selectSite} colorBy={colorBy} height={640} /></Suspense>}
        </Grid>

        {showPanel && (
          <Grid item xs={12} lg={4}>
            <Section
              title={detail.data ? detail.data.site.name : qs.site}
              subtitle={detail.data ? `${detail.data.site.type === 'VRAN' ? 'vRAN' : 'C-RAN'} · ${detail.data.site.environment.replace('_', ' ').toLowerCase()} · commissioned ${detail.data.site.commissioned}` : undefined}
              actions={<IconButton size="small" onClick={() => setQs({ site: '' })} aria-label="Close site panel"><Close fontSize="small" /></IconButton>}
            >
              {!sel ? <Loading rows={6} /> : (
                <Stack spacing={2}>
                  <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                    <HealthChip health={sel.site.health} /><AlarmBadges a={sel.site.alarms} /><VendorTag vendor={sel.site.vendor} />
                  </Stack>
                  {sel.site.problem && <Box sx={{ p: 1.25, borderRadius: 2, bgcolor: alpha(brand.red, 0.08), border: `1px solid ${alpha(brand.red, 0.3)}` }}><Typography variant="body2">{sel.site.problem}</Typography></Box>}
                  <KV cols={2} items={[['eNodeB ID', sel.site.eNodeBId], ['gNodeB ID', sel.site.gNodeBId], ['Town', sel.site.town], ['Cluster', sel.site.cluster], ['Area', sel.site.area], ['Market', sel.site.market], ['State', sel.site.state], ['Circle', sel.site.circle], ['Latitude', sel.site.lat.toFixed(4)], ['Longitude', sel.site.lon.toFixed(4)]]} />
                  <Box>
                    <StepTag n="KPI">Site KPIs (last 24 h)</StepTag>
                    <Box sx={{ mt: 1, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1 }}>
                      {Object.entries<any>(sel.kpis).slice(0, 6).map(([k, v]) => <Box key={k} sx={{ p: 1, borderRadius: 2, bgcolor: 'action.hover' }}><Typography variant="caption" color="text.secondary" component="div" noWrap>{k}</Typography><Typography variant="subtitle2">{v.value} {v.unit}</Typography></Box>)}
                    </Box>
                  </Box>
                  <Box>
                    <StepTag n="G">Golden conformance</StepTag>
                    <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mt: 1 }}>
                      <Typography variant="h5" sx={{ color: sel.golden.mismatches ? healthColor(sel.golden.conformancePct > 95 ? 'WATCH' : 'DEGRADED') : brand.green }}>{sel.golden.conformancePct}%</Typography>
                      <Typography variant="body2" color="text.secondary">{sel.golden.mismatches} parameter mismatches against the golden baseline</Typography>
                    </Stack>
                  </Box>
                  <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                    <Button size="small" variant="contained" startIcon={<Compare />} onClick={() => nav(`/golden?ref=HAN01&target=${sel.site.code}`)}>Compare with healthy site</Button>
                    <Button size="small" variant="outlined" startIcon={<Rule />} onClick={() => nav(`/execution?new=GOLDEN_ENFORCEMENT&site=${sel.site.code}`)}>Enforce golden</Button>
                    <Button size="small" variant="outlined" startIcon={<Description />} onClick={() => nav(`/studio?tab=mop&activity=GOLDEN_ENFORCEMENT&site=${sel.site.code}`)}>MOP</Button>
                    <Button size="small" variant="outlined" startIcon={<Code />} onClick={() => nav(`/studio?tab=xml&kind=GOLDEN&site=${sel.site.code}`)}>XML</Button>
                  </Stack>
                  <Box>
                    <StepTag n={sel.cells.length}>Cells</StepTag>
                    <Box sx={{ mt: 1, display: 'grid', gap: 0.75 }}>
                      {sel.cells.map((c: CellRow) => (
                        <Stack key={c.cellName} direction="row" spacing={1} alignItems="center" onClick={() => setCellOpen(c.cellName)} sx={{ p: 0.75, borderRadius: 2, cursor: 'pointer', '&:hover': { bgcolor: 'action.hover' } }}>
                          <LayerChip layer={c.layer} />
                          <Typography variant="body2" sx={{ fontWeight: 700, flex: 1 }}>{c.cellName}</Typography>
                          <Typography variant="caption" color="text.secondary">PCI {c.pci} · {c.azimuth}°</Typography>
                          <Box sx={{ width: 9, height: 9, borderRadius: 99, bgcolor: healthColor(c.health) }} />
                        </Stack>
                      ))}
                    </Box>
                  </Box>
                  <Box>
                    <StepTag n="CFG">Node configuration</StepTag>
                    <Box sx={{ mt: 1 }}><KV cols={1} items={Object.entries<string>(sel.config).map(([k, v]) => [k, v])} /></Box>
                  </Box>
                </Stack>
              )}
            </Section>
          </Grid>
        )}
      </Grid>

      <CellDrawer name={cellOpen} onClose={() => setCellOpen(null)} />
      <Box sx={{ height: 24 }} />
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', textAlign: 'center' }}>Geography is synthetic, drawn on a real country outline. Identities follow the 3GPP structure (ECGI = PLMN + ECI, NR CGI = PLMN + NCI).</Typography>
    </>
  );
}

function CellDrawer({ name, onClose }: { name: string | null; onClose: () => void }) {
  const nav = useNavigate();
  const d = useApi<any>(name ? `/smo/aura/network/cells/${name}` : null);
  const [onlyDiff, setOnlyDiff] = useState(false);
  const c = d.data?.cell;
  const params: any[] = (d.data?.params ?? []).filter((p: any) => !onlyDiff || !p.conforms);
  return (
    <Drawer anchor="right" open={!!name} onClose={onClose} PaperProps={{ sx: { width: { xs: '100%', md: 640 }, p: 2.5 } }}>
      <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 1.5 }}>
        <Box><Typography variant="h6">{name}</Typography><Typography variant="caption" color="text.secondary">Cell detail: identities, radio configuration and parameters against the golden baseline</Typography></Box>
        <IconButton onClick={onClose} aria-label="Close"><Close /></IconButton>
      </Stack>
      {!c ? <Loading rows={8} /> : (
        <Stack spacing={2.25}>
          <Stack direction="row" spacing={1} alignItems="center"><LayerChip layer={c.layer} label={c.layerLabel} /><HealthChip health={c.health} /><Typography variant="body2" color="text.secondary">{c.siteName} · {c.town}</Typography></Stack>
          <Section title="Identities" dense>
            <KV cols={2} mono items={[['Cell name', c.cellName], ['Site name', c.siteName], ['eNodeB ID', c.eNodeBId ?? '-'], ['gNodeB ID', c.gNodeBId ?? '-'], ['Cell ID', c.cellId], ['Cell number', c.cellNumber], ['E-UTRAN cell ID (ECI)', c.eci ?? '-'], ['ECGI', c.ecgi ?? '-'], ['NR cell ID (NCI)', c.nci ?? '-'], ['NR CGI', c.nrCgi ?? '-'], ['PCI', c.pci], ['TAC', c.tac]]} />
          </Section>
          <Section title="Radio configuration" dense>
            <KV cols={3} items={[['Band', c.band], ['Frequency', `${c.freqMHz} MHz`], ['ARFCN', c.arfcn], ['Bandwidth', `${c.bandwidthMHz} MHz`], ['Azimuth', `${c.azimuth}°`], ['Electrical tilt', `${c.tiltDeg}°`], ['Height', `${c.heightM} m`], ['Tx power', `${c.txPowerDbm} dBm`], ['Admin / oper', `${c.adminState} / ${c.operState}`]]} />
          </Section>
          <Section title="Live KPIs" dense>
            <KV cols={4} items={[['PRB use', `${c.prbUtilPct}%`], ['DL throughput', `${c.dlThroughputMbps} Mbps`], ['RRC users', c.rrcUsers], ['Drop rate', `${c.dropRatePct}%`], ['HO success', `${c.hoSuccessPct}%`]]} />
          </Section>
          <Section title={`Parameters: ${d.data.conforming} of ${d.data.total} on golden`} actions={<Stack direction="row" spacing={1}><Button size="small" onClick={() => setOnlyDiff((v) => !v)}>{onlyDiff ? 'Show all' : 'Only differences'}</Button><Button size="small" variant="outlined" onClick={() => { onClose(); nav(`/execution?new=GOLDEN_ENFORCEMENT&site=${c.siteCode}`); }}>Enforce golden</Button></Stack>} noPad>
            <Box sx={{ maxHeight: 420, overflow: 'auto' }}>
              <Box component="table" sx={{ width: '100%', borderCollapse: 'collapse', fontSize: 12.5, '& td, & th': { px: 1.25, py: 0.6, textAlign: 'left', borderBottom: (t) => `1px solid ${t.palette.divider}` } }}>
                <thead><tr><th>Parameter</th><th>Golden</th><th>Actual</th><th /></tr></thead>
                <tbody>
                  {params.map((p) => (
                    <tr key={p.id}>
                      <td><Typography variant="body2" sx={{ fontWeight: 600 }}>{p.name}</Typography><Typography variant="caption" color="text.secondary" sx={{ fontFamily: 'ui-monospace, Menlo, monospace', wordBreak: 'break-all' }}>{p.mo}</Typography></td>
                      <td>{p.golden} {p.unit}</td>
                      <td style={{ color: p.conforms ? undefined : brand.red, fontWeight: p.conforms ? 400 : 800 }}>{p.actual} {p.unit}</td>
                      <td>{p.conforms ? <Typography variant="caption" sx={{ color: brand.green, fontWeight: 700 }}>OK</Typography> : <Typography variant="caption" sx={{ color: brand.red, fontWeight: 800 }}>DIFF</Typography>}</td>
                    </tr>
                  ))}
                </tbody>
              </Box>
            </Box>
          </Section>
        </Stack>
      )}
    </Drawer>
  );
}
