import Add from '@mui/icons-material/Add';
import CheckCircle from '@mui/icons-material/CheckCircle';
import Delete from '@mui/icons-material/Delete';
import ErrorIcon from '@mui/icons-material/Error';
import RemoveCircleOutline from '@mui/icons-material/RemoveCircleOutline';
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Grid, IconButton, MenuItem, Stack, Tab, Tabs, TextField, Typography } from '@mui/material';
import { useEffect, useMemo, useState } from 'react';
import { api } from '../../api/client';
import { useAction, useApi } from '../../api/hooks';
import { useAuth } from '../../auth/AuthContext';
import { DataTable } from '../../components/DataTable';
import { useConfirm } from '../../components/ConfirmDialog';
import { CodeBlock, JsonView } from '../../components/JsonViewer';
import { StatusChip } from '../../components/StatusChip';
import { ErrorBox, Hint, Section, ago, fmtTime } from '../../components/ui';
import { brand } from '../../theme';
import { AdapterSelect, VendorChip } from './shared';

const SUB = ['Transaction console', 'Transactions', 'Elements and cells', 'Canonical mappings', 'Canonical model'] as const;
interface Change { cell: string; path: string; value: string; neighbour?: string }

/** Reveal steps one by one so the 5-step transaction reads as a live process. */
function StepList({ steps, animate }: { steps: any[]; animate?: boolean }) {
  const [shown, setShown] = useState(animate ? 0 : steps.length);
  useEffect(() => {
    if (!animate) { setShown(steps.length); return; }
    setShown(0);
    const t = setInterval(() => setShown((n) => { if (n >= steps.length) { clearInterval(t); return n; } return n + 1; }), 420);
    return () => clearInterval(t);
  }, [steps, animate]);
  return (
    <Stack spacing={1}>
      {steps.slice(0, shown).map((s) => (
        <Stack key={s.n} direction="row" spacing={1.5} alignItems="flex-start" sx={{ p: 1.25, borderRadius: 2.5, border: (t) => `1px solid ${t.palette.divider}` }}>
          {s.status === 'DONE' ? <CheckCircle sx={{ color: brand.green }} /> : s.status === 'FAILED' ? <ErrorIcon color="error" /> : s.status === 'ROLLED_BACK' ? <ErrorIcon sx={{ color: brand.orange }} /> : <RemoveCircleOutline sx={{ color: 'text.disabled' }} />}
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Stack direction="row" justifyContent="space-between"><Typography variant="body2" sx={{ fontWeight: 700 }}>{s.n}. {s.name}</Typography><Typography variant="caption" color="text.secondary">{s.durationMs} ms</Typography></Stack>
            <Typography variant="body2" color="text.secondary">{s.detail}</Typography>
          </Box>
        </Stack>
      ))}
    </Stack>
  );
}

export default function EmsCm() {
  const { canWrite } = useAuth();
  const { run, busy } = useAction();
  const confirm = useConfirm();
  const [sub, setSub] = useState<(typeof SUB)[number]>('Transaction console');
  const adapters = useApi<any[]>('/smo/o1/adapters');
  const elements = useApi<any[]>('/smo/o1/elements', { poll: 20_000 });
  const model = useApi<any>('/smo/o1/canonical-model');
  const txns = useApi<any[]>('/smo/o1/transactions', { poll: 15_000 });
  const cells = useApi<any[]>(sub === 'Elements and cells' ? '/smo/o1/cells' : null);
  const [mapAdapter, setMapAdapter] = useState('');
  const mappings = useApi<any[]>(sub === 'Canonical mappings' ? '/smo/o1/mappings' : null, { params: { adapterId: mapAdapter } });

  // console state
  const [elId, setElId] = useState('');
  const [changes, setChanges] = useState<Change[]>([{ cell: '', path: 'NRCellDU.configuredMaxTxPower', value: '40' }]);
  const [simulate, setSimulate] = useState('');
  const [translation, setTranslation] = useState<any | null>(null);
  const [result, setResult] = useState<any | null>(null);
  const [resultKey, setResultKey] = useState(0);
  const [art, setArt] = useState(0);
  const [detail, setDetail] = useState<any | null>(null);

  const els = elements.data ?? [];
  const el = els.find((e) => e.id === elId) ?? els.find((e) => (e.config?.cells ?? []).length) ?? null;
  useEffect(() => { if (el && !elId) setElId(el.id); }, [el, elId]);
  const elCells: any[] = el?.config?.cells ?? [];
  const attrs: any[] = model.data?.attributes ?? [];
  const attrOf = (p: string) => attrs.find((a) => a.path === p);

  const normalised = useMemo(() => changes.filter((c) => c.cell && c.path && c.value !== '').map((c) => ({ cell: c.cell, path: c.path, value: /^-?\d+(\.\d+)?$/.test(c.value) ? Number(c.value) : c.value, ...(c.neighbour ? { neighbour: c.neighbour } : {}) })), [changes]);
  const ready = !!el && normalised.length > 0 && normalised.length === changes.length;
  const setChange = (i: number, p: Partial<Change>) => setChanges((cs) => cs.map((c, j) => (j === i ? { ...c, ...p } : c)));

  const preview = () => run('translate', () => api.post<any>('/smo/o1/translate', { managedElementId: el.id, changes: normalised }), { then: (r) => { setTranslation(r); setArt(0); } });
  const exec = async (dryRun: boolean) => {
    if (!dryRun && !(await confirm({ title: `Commit to ${el.name}?`, body: 'The change is applied through the vendor adapter with automatic rollback if verification fails.', confirmLabel: 'Commit' }))) return;
    await run(dryRun ? 'dry' : 'commit', () => api.post<any>('/smo/o1/transactions', { managedElementId: el.id, changes: normalised, dryRun, ...(simulate ? { simulate } : {}) }), { then: (r) => { setResult(r); setResultKey((k) => k + 1); setTranslation(null); txns.reload(); elements.reload(); } });
  };

  return (
    <>
      <ErrorBox error={elements.error ?? model.error} onRetry={elements.reload} />
      <Tabs value={sub} onChange={(_, v) => setSub(v)} variant="scrollable" scrollButtons="auto" sx={{ mb: 2.5 }}>{SUB.map((t) => <Tab key={t} value={t} label={t} />)}</Tabs>

      {sub === 'Transaction console' && (
        <Grid container spacing={2.5}>
          <Grid item xs={12} lg={6}>
            <Section title="Configuration change" subtitle="Expressed once in the canonical 3GPP model; the adapter converts it to the vendor's language">
              <Stack spacing={2}>
                <TextField select size="small" label="Managed element" value={el?.id ?? ''} onChange={(e) => { setElId(e.target.value); setChanges([{ cell: '', path: 'NRCellDU.configuredMaxTxPower', value: '40' }]); setTranslation(null); setResult(null); }}>
                  {els.filter((e) => (e.config?.cells ?? []).length).map((e) => <MenuItem key={e.id} value={e.id}>{e.name} · {e.vendor}</MenuItem>)}
                </TextField>
                {el && <Stack direction="row" spacing={1}><VendorChip vendor={el.vendor} /><Typography variant="caption" color="text.secondary" sx={{ alignSelf: 'center' }}>via {el.adapter?.managerName ?? el.adapter?.name} · {el.ipAddress}</Typography></Stack>}
                {changes.map((c, i) => {
                  const a = attrOf(c.path);
                  const cell = elCells.find((x) => x.id === c.cell);
                  return (
                    <Stack key={i} direction={{ xs: 'column', md: 'row' }} spacing={1} alignItems={{ md: 'center' }}>
                      <TextField select size="small" label="Cell" value={c.cell} onChange={(e) => setChange(i, { cell: e.target.value })} sx={{ minWidth: 140 }}>{elCells.map((x) => <MenuItem key={x.id} value={x.id}>{x.id}</MenuItem>)}</TextField>
                      <TextField select size="small" label="Attribute" value={c.path} onChange={(e) => setChange(i, { path: e.target.value, value: '', neighbour: undefined })} sx={{ minWidth: 220 }}>{attrs.map((x) => <MenuItem key={x.path} value={x.path}>{x.path}</MenuItem>)}</TextField>
                      {c.path.startsWith('NRCellRelation') && <TextField select size="small" label="Neighbour" value={c.neighbour ?? ''} onChange={(e) => setChange(i, { neighbour: e.target.value })} sx={{ minWidth: 130 }}>{Object.keys(cell?.relations ?? {}).map((n) => <MenuItem key={n} value={n}>{n}</MenuItem>)}</TextField>}
                      {a?.type === 'enum' ? <TextField select size="small" label="Value" value={c.value} onChange={(e) => setChange(i, { value: e.target.value })} sx={{ minWidth: 130 }}>{(a.values ?? []).map((v: any) => <MenuItem key={String(v)} value={String(v)}>{String(v)}</MenuItem>)}</TextField> : <TextField size="small" label="Value" value={c.value} onChange={(e) => setChange(i, { value: e.target.value })} sx={{ width: 110 }} />}
                      <IconButton size="small" aria-label="Remove change" disabled={changes.length === 1} onClick={() => setChanges(changes.filter((_, j) => j !== i))}><Delete fontSize="small" /></IconButton>
                    </Stack>
                  );
                })}
                <Box><Button size="small" startIcon={<Add />} disabled={changes.length >= 10} onClick={() => setChanges([...changes, { cell: elCells[0]?.id ?? '', path: 'NRCellDU.administrativeState', value: '' }])}>Add change</Button></Box>
                <TextField select size="small" label="Simulate a failure (demo)" value={simulate} onChange={(e) => setSimulate(e.target.value)} helperText="Shows the automatic rollback path" sx={{ maxWidth: 320 }}>
                  <MenuItem value="">None</MenuItem><MenuItem value="validation">Schema validation error</MenuItem><MenuItem value="lock">Candidate datastore lock refused</MenuItem><MenuItem value="verify">Post-commit verification fails (auto-rollback)</MenuItem>
                </TextField>
                <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                  <Button variant="outlined" disabled={!ready || busy !== null} onClick={preview}>Preview translation</Button>
                  <Button variant="outlined" disabled={!ready || busy !== null || !canWrite} onClick={() => exec(true)}>Dry run</Button>
                  <Button variant="contained" disabled={!ready || busy !== null || !canWrite} onClick={() => exec(false)}>Commit</Button>
                </Stack>
              </Stack>
            </Section>
          </Grid>
          <Grid item xs={12} lg={6}>
            <Stack spacing={2.5}>
              {translation && (
                <Section title="Vendor translation" subtitle={translation.protocol ?? 'No vendor protocol resolved'}>
                  {translation.validationErrors?.length > 0 && <Hint severity="error" sx={{ mb: 1.5 }}>{translation.validationErrors.map((v: any) => <div key={v.path}>{v.path}: {v.message}</div>)}</Hint>}
                  {translation.artifacts?.length > 0 && (<>
                    <Tabs value={art} onChange={(_, v) => setArt(v)} sx={{ minHeight: 36 }}>{translation.artifacts.map((a: any, i: number) => <Tab key={a.name} value={i} label={a.kind.toUpperCase()} sx={{ minHeight: 36, py: 0 }} />)}</Tabs>
                    <Box sx={{ mt: 1 }}><CodeBlock title={translation.artifacts[art]?.name} text={translation.artifacts[art]?.content ?? ''} maxHeight={300} /></Box>
                  </>)}
                </Section>
              )}
              {result ? (
                <Section title={result.dryRun ? 'Dry run result' : 'Transaction result'} actions={<StatusChip status={result.status} />}>
                  <StepList key={resultKey} steps={result.steps} animate />
                  {result.rollbackReason && <Hint severity="warning" sx={{ mt: 1.5 }}>{result.rollbackReason}</Hint>}
                </Section>
              ) : !translation && <Section title="Result"><Typography variant="body2" color="text.secondary">Pick a change and run a preview, dry run or commit. Each transaction goes through intent, schema validation, candidate lock, vendor normalisation and a two-phase commit.</Typography></Section>}
            </Stack>
          </Grid>
        </Grid>
      )}

      {sub === 'Transactions' && (
        <Section noPad><Box sx={{ p: 2 }}>
          <DataTable rows={txns.data} loading={txns.loading} rowKey={(r) => r.id} onRowClick={(r) => setDetail(r)} searchPlaceholder="Search transactions..." defaultSort={{ key: 'createdAt', dir: 'desc' }} empty={{ title: 'No transactions yet' }}
            columns={[{ key: 'createdAt', header: 'When', value: (r) => r.createdAt, render: (r) => ago(r.createdAt), width: 90 }, { key: 'el', header: 'Element', value: (r) => r.managedElement?.name }, { key: 'vendor', header: 'Vendor', value: (r) => r.managedElement?.vendor, render: (r) => <VendorChip vendor={r.managedElement?.vendor} /> }, { key: 'changes', header: 'Changes', value: (r) => (r.intent?.changes ?? []).map((c: any) => `${c.cell} ${c.path}=${c.value}`).join('; ') }, { key: 'requestedBy', header: 'By' }, { key: 'status', header: 'Status', render: (r) => <StatusChip status={r.status} /> }]} />
        </Box></Section>
      )}

      {sub === 'Elements and cells' && (
        <Stack spacing={2.5}>
          <Section title="Managed elements" noPad><Box sx={{ p: 2 }}>
            <DataTable rows={elements.data} loading={elements.loading} rowKey={(r) => r.id} searchPlaceholder="Search elements..." columns={[{ key: 'name', header: 'Element' }, { key: 'vendor', header: 'Vendor', render: (r) => <VendorChip vendor={r.vendor} /> }, { key: 'elementType', header: 'Type', width: 80 }, { key: 'ratType', header: 'RAT', width: 70 }, { key: 'ipAddress', header: 'Address', mono: true }, { key: 'neVersion', header: 'SW version' }, { key: 'operationalState', header: 'State', render: (r) => <StatusChip status={r.operationalState} /> }, { key: 'lastSyncAt', header: 'Last sync', render: (r) => ago(r.lastSyncAt) },
              { key: 'act', header: '', sortable: false, render: (r) => canWrite ? <Button size="small" disabled={busy !== null} onClick={() => run('sync', () => api.post(`/smo/o1/elements/${r.id}/sync`), { success: `${r.name} synchronised`, then: elements.reload })}>Sync</Button> : null }]} />
          </Box></Section>
          <Section title="Cells (canonical view)" subtitle="NRCellDU attributes after vendor normalisation" noPad><Box sx={{ p: 2 }}>
            <DataTable rows={cells.data} loading={cells.loading} rowKey={(r) => `${r.elementId}-${r.id}`} searchPlaceholder="Search cells..." columns={[{ key: 'id', header: 'Cell', mono: true }, { key: 'element', header: 'Element' }, { key: 'vendor', header: 'Vendor', render: (r) => <VendorChip vendor={r.vendor} /> }, { key: 'nRPCI', header: 'PCI', align: 'right' }, { key: 'nRTAC', header: 'TAC', align: 'right' }, { key: 'bSChannelBwDL', header: 'DL BW (MHz)', align: 'right' }, { key: 'ssbPeriodicity', header: 'SSB (ms)', align: 'right' }, { key: 'configuredMaxTxPower', header: 'Max Tx (dBm)', align: 'right' }, { key: 'administrativeState', header: 'Admin', render: (r) => <StatusChip status={r.administrativeState === 'UNLOCKED' ? 'ENABLED' : r.administrativeState} /> }]} />
          </Box></Section>
        </Stack>
      )}

      {sub === 'Canonical mappings' && (
        <Section title="Canonical to vendor path mapping" subtitle="The same 3GPP attribute reads and writes a different path in every vendor system" noPad><Box sx={{ p: 2 }}>
          <DataTable rows={mappings.data} loading={mappings.loading} rowKey={(r) => r.id} searchPlaceholder="Search paths..." toolbar={<AdapterSelect adapters={adapters.data ?? []} value={mapAdapter} onChange={setMapAdapter} allLabel="All vendors" />}
            columns={[{ key: 'canonicalPath', header: 'Canonical path (3GPP)', mono: true }, { key: 'vendor', header: 'Vendor', value: (r) => r.adapter?.vendor, render: (r) => <VendorChip vendor={r.adapter?.vendor} /> }, { key: 'vendorPath', header: 'Vendor path', mono: true }, { key: 'vendorProtocol', header: 'Protocol' }]} />
        </Box></Section>
      )}

      {sub === 'Canonical model' && (
        <Grid container spacing={2.5}>
          <Grid item xs={12} lg={7}><Section title="Canonical configuration model" subtitle={model.data?.standard} noPad><Box sx={{ p: 2 }}>
            <DataTable searchable={false} rows={attrs} rowKey={(r: any) => r.path} columns={[{ key: 'path', header: 'Attribute', mono: true }, { key: 'type', header: 'Type', width: 70 }, { key: 'values', header: 'Allowed values', value: (r: any) => (r.values ?? []).join(', ') || 'integer' }, { key: 'usedBy', header: 'Used by use cases', value: (r: any) => (r.usedBy ?? []).join(', ').toLowerCase().replace(/_/g, ' ') }]} />
          </Box></Section></Grid>
          <Grid item xs={12} lg={5}><Section title="Canonical KPIs" subtitle="Every vendor counter maps to one of these" noPad><Box sx={{ p: 2 }}>
            <DataTable searchable={false} rows={model.data?.kpis ?? []} rowKey={(r: any) => r.key} columns={[{ key: 'key', header: 'KPI', mono: true }, { key: 'label', header: 'Name' }, { key: 'unit', header: 'Unit', width: 70 }, { key: 'agg', header: 'Agg', width: 70 }]} />
          </Box></Section></Grid>
        </Grid>
      )}

      <Dialog open={!!detail} onClose={() => setDetail(null)} maxWidth="md" fullWidth>
        <DialogTitle>Transaction on {detail?.managedElement?.name}</DialogTitle>
        <DialogContent>
          {detail && (
            <Stack spacing={2} sx={{ mt: 1 }}>
              <Stack direction="row" spacing={1.5} alignItems="center"><StatusChip status={detail.status} /><Typography variant="caption" color="text.secondary">{fmtTime(detail.createdAt)} · {detail.requestedBy} · {detail.adapter?.name}</Typography></Stack>
              <StepList steps={detail.steps ?? []} />
              {detail.rollbackReason && <Hint severity="warning">{detail.rollbackReason}</Hint>}
              <Grid container spacing={2}>
                <Grid item xs={12} md={6}><Typography variant="overline" color="text.secondary">Canonical intent</Typography><JsonView value={detail.canonicalPayload ?? detail.intent} maxHeight={220} /></Grid>
                <Grid item xs={12} md={6}><Typography variant="overline" color="text.secondary">Vendor payload</Typography><JsonView value={detail.vendorPayload} maxHeight={220} /></Grid>
              </Grid>
            </Stack>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          {detail?.status === 'COMMITTED' && canWrite && <Button color="warning" disabled={busy !== null} onClick={() => run('rb', () => api.post(`/smo/o1/transactions/${detail.id}/rollback`), { success: 'Transaction rolled back', then: () => { setDetail(null); txns.reload(); } })}>Roll back</Button>}
          <Button onClick={() => setDetail(null)}>Close</Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
