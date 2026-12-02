import Policy from '@mui/icons-material/Policy';
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, Drawer, FormControlLabel, Grid, IconButton, MenuItem, Stack, Switch, Tab, Tabs, TextField, Typography } from '@mui/material';
import Close from '@mui/icons-material/Close';
import { useMemo, useState } from 'react';
import { api } from '../api/client';
import { useAction, useApi } from '../api/hooks';
import { useAuth } from '../auth/AuthContext';
import { DataTable } from '../components/DataTable';
import { useConfirm } from '../components/ConfirmDialog';
import { JsonView } from '../components/JsonViewer';
import { StatusChip } from '../components/StatusChip';
import { ErrorBox, Hint, KV, PageHeader, Section, ago, fmtTime } from '../components/ui';

const TABS = ['Policies', 'Policy types', 'Conflicts'] as const;

export default function A1Policies() {
  const { canWrite } = useAuth();
  const { run, busy } = useAction();
  const confirm = useConfirm();
  const pol = useApi<any[]>('/smo/a1/policies', { poll: 10_000 });
  const types = useApi<any[]>('/smo/a1/policy-types');
  const conflicts = useApi<any[]>('/smo/opa/conflicts', { poll: 15_000 });
  const [tab, setTab] = useState<(typeof TABS)[number]>('Policies');
  const [sel, setSel] = useState<string | null>(null);
  const detail = useApi<any>(sel ? `/smo/a1/policies/${sel}` : null);
  const [create, setCreate] = useState(false);
  const reload = () => { pol.reload(); conflicts.reload(); detail.reload(); };
  const d = detail.data;

  const doAction = async (id: string, name: string, a: 'deploy' | 'status' | 'delete') => {
    if (a === 'delete' && !(await confirm({ title: `Delete policy ${name}?`, body: 'A1-P instances are immutable once enforced; deleting sends an A1-P DELETE to the Near-RT RIC.', confirmLabel: 'Delete', danger: true }))) return;
    await run(a, () => (a === 'delete' ? api.del(`/smo/a1/policies/${id}`) : a === 'deploy' ? api.post(`/smo/a1/policies/${id}/deploy`) : api.get(`/smo/a1/policies/${id}/status`)), { success: a === 'status' ? 'Status refreshed' : `Policy ${a === 'deploy' ? 'deployed' : 'deleted'}`, then: reload });
  };

  return (
    <>
      <PageHeader title="A1 policies" subtitle="Intent-based policies pushed to the Near-RT RIC. Every policy passes the OPA conflict check and the digital-twin trust gate before it is enforced." icon={<Policy />}
        actions={<Button variant="contained" disabled={!canWrite} onClick={() => setCreate(true)}>New policy</Button>} />
      <ErrorBox error={pol.error ?? types.error} onRetry={reload} />
      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2.5 }}>{TABS.map((t) => <Tab key={t} value={t} label={t === 'Conflicts' ? `Conflicts (${(conflicts.data ?? []).filter((c) => c.status === 'DETECTED' || c.status === 'ESCALATED').length})` : t} />)}</Tabs>

      {tab === 'Policies' && (
        <Section noPad><Box sx={{ p: 2 }}>
          <DataTable rows={pol.data} loading={pol.loading} rowKey={(r) => r.id} onRowClick={(r) => setSel(r.id)} selectedKey={sel} searchPlaceholder="Search policies..." empty={{ title: 'No A1 policies', hint: 'Create one, or deploy an rApp that ships A1 policy templates.' }}
            columns={[{ key: 'name', header: 'Policy' }, { key: 'type', header: 'Type', value: (r) => r.policyType?.name ?? '' }, { key: 'goal', header: 'Goal', value: (r) => r.policyPayload?.goal ?? r.policyType?.goal ?? '-' }, { key: 'ric', header: 'Near-RT RIC', value: (r) => r.nearRtRic?.name ?? '-' }, { key: 'rapp', header: 'rApp instance', value: (r) => r.rappInstance?.name ?? 'manual' }, { key: 'status', header: 'Status', render: (r) => <StatusChip status={r.status} /> }, { key: 'updatedAt', header: 'Updated', value: (r) => r.updatedAt, render: (r) => ago(r.updatedAt) }]} defaultSort={{ key: 'updatedAt', dir: 'desc' }} />
        </Box></Section>
      )}

      {tab === 'Policy types' && (
        <Section noPad><Box sx={{ p: 2 }}>
          <DataTable rows={types.data} loading={types.loading} rowKey={(r) => r.id} searchPlaceholder="Search policy types..." columns={[{ key: 'policyTypeId', header: 'Type id', mono: true, width: 110 }, { key: 'name', header: 'Name' }, { key: 'goal', header: 'Goal' }, { key: 'ric', header: 'Near-RT RIC', value: (r) => r.nearRtRic?.name ?? '-' }, { key: 'description', header: 'Description' }]} />
        </Box></Section>
      )}

      {tab === 'Conflicts' && (
        <Section title="Policy conflicts" subtitle="Detected by the OPA rules when overlapping policies pull in different directions">
          <DataTable rows={conflicts.data} loading={conflicts.loading} rowKey={(r) => r.id} searchable={false} empty={{ title: 'No conflicts detected', hint: 'Deploy two policies with conflicting goals on the same cells to see mitigation in action.' }}
            columns={[{ key: 'description', header: 'Conflict' }, { key: 'rule', header: 'Rule', value: (r) => r.rule?.name ?? '-' }, { key: 'strategy', header: 'Strategy', value: (r) => r.rule?.strategy ?? '-' }, { key: 'pols', header: 'Policies', value: (r) => [r.policyA?.name, r.policyB?.name].filter(Boolean).join(' vs ') }, { key: 'status', header: 'Status', render: (r) => <StatusChip status={r.status} /> }, { key: 'detectedAt', header: 'Detected', value: (r) => r.detectedAt, render: (r) => ago(r.detectedAt) },
              { key: 'act', header: '', sortable: false, render: (r) => (r.status === 'DETECTED' || r.status === 'ESCALATED') && canWrite ? <Button size="small" onClick={() => run('resolve', () => api.post(`/smo/opa/conflicts/${r.id}/resolve`, { status: 'MITIGATED', resolution: 'Accepted OPA mitigation schedule' }), { success: 'Conflict marked mitigated', then: reload })}>Mitigate</Button> : null }]} />
        </Section>
      )}

      <Drawer anchor="right" open={!!sel} onClose={() => setSel(null)} PaperProps={{ sx: { width: { xs: '100%', sm: 520 }, p: 3 } }}>
        <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}><Typography variant="h6">{d?.name ?? 'Policy'}</Typography><IconButton onClick={() => setSel(null)} aria-label="Close"><Close /></IconButton></Stack>
        {d && (
          <Stack spacing={2.5}>
            <KV cols={2} items={[['Status', <StatusChip status={d.status} />], ['Policy instance id', d.policyInstanceId], ['Type', d.policyType?.name], ['Near-RT RIC', d.nearRtRic?.name], ['rApp instance', d.rappInstance?.name ?? 'manual'], ['Updated', fmtTime(d.updatedAt)]]} />
            <Box><Typography variant="overline" color="text.secondary">Enforcement</Typography>
              <KV cols={2} items={[['State', d.enforcementStatus?.state ?? '-'], ['OPA verdict', d.enforcementStatus?.opa?.verdict ?? '-'], ['Trust gate', d.enforcementStatus?.trustGate ? `${d.enforcementStatus.trustGate.verdict} (risk ${d.enforcementStatus.trustGate.riskScore})` : '-'], ['Checked', fmtTime(d.enforcementStatus?.checkedAt)]]} />
              {d.enforcementStatus?.message && <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>{d.enforcementStatus.message}</Typography>}
            </Box>
            <Box><Typography variant="overline" color="text.secondary">Policy payload</Typography><JsonView value={d.policyPayload} maxHeight={220} /></Box>
            {d.conflicts?.length > 0 && <Hint severity="warning" title={`${d.conflicts.length} conflict(s)`}>{d.conflicts.map((c: any) => <div key={c.id}>{c.description} - {c.status}</div>)}</Hint>}
            <Stack direction="row" spacing={1}>
              <Button variant="contained" disabled={!canWrite || busy !== null || !['DRAFT', 'FAILED', 'CONFLICT'].includes(d.status)} onClick={() => doAction(d.id, d.name, 'deploy')}>Deploy</Button>
              <Button variant="outlined" disabled={busy !== null} onClick={() => doAction(d.id, d.name, 'status')}>Check status</Button>
              <Button color="error" disabled={!canWrite || busy !== null || d.status === 'DELETED'} onClick={() => doAction(d.id, d.name, 'delete')}>Delete</Button>
            </Stack>
          </Stack>
        )}
      </Drawer>
      <CreatePolicy open={create} onClose={() => setCreate(false)} types={types.data ?? []} onDone={() => { setCreate(false); reload(); }} />
    </>
  );
}

function CreatePolicy({ open, onClose, types, onDone }: { open: boolean; onClose: () => void; types: any[]; onDone: () => void }) {
  const rics = useApi<any[]>(open ? '/smo/near-rt-rics' : null);
  const { run, busy } = useAction();
  const [ric, setRic] = useState('');
  const [typeId, setTypeId] = useState('');
  const [name, setName] = useState('');
  const [payload, setPayload] = useState('{\n  "goal": "ENERGY_SAVING",\n  "scope": { "cells": ["HAN01-101"] }\n}');
  const [deploy, setDeploy] = useState(true);
  const [err, setErr] = useState<string | null>(null);
  const opts = useMemo(() => types.filter((t) => !ric || t.nearRtRicId === ric), [types, ric]);
  const ready = ric && typeId && name.trim().length >= 2;
  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>New A1 policy</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          <TextField select label="Near-RT RIC" value={ric} onChange={(e) => { setRic(e.target.value); setTypeId(''); }}>{(rics.data ?? []).map((r) => <MenuItem key={r.id} value={r.id}>{r.name}</MenuItem>)}</TextField>
          <TextField select label="Policy type" value={typeId} onChange={(e) => { setTypeId(e.target.value); const t = types.find((x) => x.id === e.target.value); if (t?.goal) setPayload((p) => { try { const j = JSON.parse(p); j.goal = t.goal; return JSON.stringify(j, null, 2); } catch { return p; } }); }} disabled={!ric} helperText={!ric ? 'Choose a Near-RT RIC first' : undefined}>{opts.map((t) => <MenuItem key={t.id} value={t.id}>{t.policyTypeId} · {t.name}</MenuItem>)}</TextField>
          <TextField label="Policy name" value={name} onChange={(e) => setName(e.target.value)} />
          <TextField label="Policy payload (JSON)" multiline minRows={6} value={payload} onChange={(e) => { setPayload(e.target.value); setErr(null); }} error={!!err} helperText={err ?? 'Must validate against the policy type schema.'} InputProps={{ sx: { fontFamily: 'ui-monospace, Menlo, monospace', fontSize: 13 } }} />
          <FormControlLabel control={<Switch checked={deploy} onChange={(e) => setDeploy(e.target.checked)} />} label="Deploy immediately (runs the OPA and trust-gate checks)" />
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" disabled={!ready || busy !== null} onClick={async () => {
          let pl: any; try { pl = JSON.parse(payload); } catch (e) { setErr((e as Error).message); return; }
          const r = await run('create', () => api.post('/smo/a1/policies', { nearRtRicId: ric, policyTypeDbId: typeId, name: name.trim(), policyPayload: pl, deploy }), { success: deploy ? 'Policy created and sent for enforcement' : 'Draft policy created' });
          if (r) onDone();
        }}>Create</Button>
      </DialogActions>
    </Dialog>
  );
}
