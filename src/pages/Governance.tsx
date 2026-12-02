import Gavel from '@mui/icons-material/Gavel';
import { Alert, Box, Button, Chip, Grid, MenuItem, Stack, Tab, Tabs, TextField, Typography } from '@mui/material';
import { useState } from 'react';
import { api } from '../api/client';
import { useAction, useApi } from '../api/hooks';
import { useAuth } from '../auth/AuthContext';
import { useConfirm } from '../components/ConfirmDialog';
import { DataTable } from '../components/DataTable';
import { JsonEditorDialog, JsonView } from '../components/JsonViewer';
import { StatusChip } from '../components/StatusChip';
import { ErrorBox, Hint, PageHeader, Section, Stat, SyntheticBadge, ago, title } from '../components/ui';
import { brand } from '../theme';

const GOALS = ['ENERGY_SAVING', 'TRAFFIC_STEERING', 'SLICE_SLA', 'ANOMALY_MITIGATION', 'FRONTHAUL_RECOVERY', 'CELL_OUTAGE_COMPENSATION', 'MOBILITY_OPTIMIZATION', 'COVERAGE_CAPACITY'];
const VERDICT_COLOR: Record<string, string> = { PASS: brand.green, WARN: brand.orange, BLOCK: brand.red };

export default function Governance() {
  const { canWrite, isAdmin } = useAuth();
  const confirm = useConfirm();
  const { run, busy } = useAction();
  const rules = useApi<any[]>('/smo/opa/rules');
  const conflicts = useApi<any[]>('/smo/opa/conflicts', { poll: 20000 });
  const twin = useApi<any[]>('/smo/digital-twin/runs', { poll: 30000 });
  const [tab, setTab] = useState(0);
  const [goal, setGoal] = useState('ENERGY_SAVING');
  const [cells, setCells] = useState('');
  const [evalRes, setEvalRes] = useState<any | null>(null);
  const [twinRes, setTwinRes] = useState<any | null>(null);
  const [editRule, setEditRule] = useState<any | null>(null);
  const [view, setView] = useState<any | null>(null);
  const scope = () => ({ cells: cells.split(',').map((s) => s.trim()).filter(Boolean) });
  const open = (conflicts.data ?? []).filter((c) => c.status === 'DETECTED').length;

  return (
    <>
      <PageHeader title="Governance: conflict mitigation and digital twin" subtitle="Two checks stand between a proposal and the network. OPA rules detect and mitigate conflicting goals between rApps; the digital twin predicts the effect of a change and returns PASS, WARN or BLOCK." icon={<Gavel />} actions={<SyntheticBadge />} />
      <ErrorBox error={rules.error ?? conflicts.error ?? twin.error} onRetry={() => { rules.reload(); conflicts.reload(); twin.reload(); }} />
      <Grid container spacing={2} sx={{ mb: 2.5 }}>
        {[['Active rules', (rules.data ?? []).filter((r) => r.enabled).length, brand.blue], ['Open conflicts', open, brand.orange], ['Twin runs', twin.data?.length ?? 0, brand.violet], ['Blocked by twin', (twin.data ?? []).filter((t) => (t.verdict ?? t.predictedKpis?.verdict) === 'BLOCK').length, brand.red]].map(([l, v, c]) => <Grid item xs={6} md={3} key={l as string}><Section dense sx={{ borderTop: `3px solid ${c}` }}><Stat label={l as string} value={v as number} color={c as string} /></Section></Grid>)}
      </Grid>
      <Tabs value={tab} onChange={(_, v) => setTab(v)} variant="scrollable" scrollButtons="auto" sx={{ mb: 2.5 }}><Tab label="Conflicts" /><Tab label="Rules" /><Tab label="What-if checks" /><Tab label="Twin history" /></Tabs>

      {tab === 0 && (
        <Section title="Detected policy conflicts" subtitle="Two rApps asking for opposite things on the same cells or slices" noPad>
          <Box sx={{ p: 2 }}>
            <DataTable rows={conflicts.data} loading={conflicts.loading} rowKey={(r) => r.id} defaultSort={{ key: 'detectedAt', dir: 'desc' }} empty={{ title: 'No conflicts detected' }}
              columns={[{ key: 'description', header: 'Conflict', render: (r) => <Typography variant="body2" sx={{ maxWidth: 520 }}>{r.description}</Typography> }, { key: 'rule', header: 'Rule', value: (r) => r.rule?.name ?? '', render: (r) => <Chip size="small" variant="outlined" label={r.rule?.name ?? '-'} /> }, { key: 'strategy', header: 'Strategy', value: (r) => r.rule?.strategy ?? '', render: (r) => title(r.rule?.strategy ?? '-') }, { key: 'status', header: 'Status', render: (r) => <StatusChip status={r.status} /> }, { key: 'detectedAt', header: 'Detected', render: (r) => ago(r.detectedAt) },
                { key: 'act', header: '', sortable: false, render: (r) => canWrite && r.status === 'DETECTED' ? (
                  <Stack direction="row" spacing={0.5}>
                    <Button size="small" disabled={busy !== null} onClick={(e) => { e.stopPropagation(); run('m', () => api.post(`/smo/opa/conflicts/${r.id}/resolve`, { status: 'MITIGATED', resolution: 'Mitigation accepted by operator' }), { success: 'Marked mitigated', then: conflicts.reload }); }}>Mitigate</Button>
                    <Button size="small" color="warning" disabled={busy !== null} onClick={(e) => { e.stopPropagation(); run('e', () => api.post(`/smo/opa/conflicts/${r.id}/resolve`, { status: 'ESCALATED', resolution: 'Escalated to the policy owner' }), { success: 'Escalated', then: conflicts.reload }); }}>Escalate</Button>
                    <Button size="small" color="inherit" disabled={busy !== null} onClick={(e) => { e.stopPropagation(); run('x', () => api.post(`/smo/opa/conflicts/${r.id}/resolve`, { status: 'DISMISSED', resolution: 'Dismissed: not a real conflict' }), { success: 'Dismissed', then: conflicts.reload }); }}>Dismiss</Button>
                  </Stack>) : null }]}
              onRowClick={setView} />
          </Box>
        </Section>
      )}

      {tab === 1 && (
        <Section title="Conflict rules" subtitle="Pairs of goals that must not run together without a strategy" actions={isAdmin ? <Button size="small" variant="contained" onClick={() => setEditRule({ name: '', description: '', goalA: 'ENERGY_SAVING', goalB: 'TRAFFIC_STEERING', strategy: 'PRIORITY', priority: 100, enabled: true })}>Add rule</Button> : undefined} noPad>
          <Box sx={{ p: 2 }}>
            <DataTable rows={rules.data} loading={rules.loading} rowKey={(r) => r.id} defaultSort={{ key: 'priority', dir: 'asc' }}
              columns={[{ key: 'name', header: 'Rule' }, { key: 'goals', header: 'Goals', value: (r) => `${r.goalA} ${r.goalB}`, render: (r) => <Stack direction="row" spacing={0.5}><Chip size="small" label={title(r.goalA)} /><Chip size="small" label={title(r.goalB)} /></Stack> }, { key: 'strategy', header: 'Strategy', render: (r) => title(r.strategy) }, { key: 'priority', header: 'Priority', align: 'right' }, { key: 'evaluations', header: 'Evaluations', align: 'right' }, { key: 'enabled', header: 'Enabled', render: (r) => <StatusChip status={r.enabled ? 'ACTIVE' : 'DISABLED'} /> },
                { key: 'act', header: '', sortable: false, render: (r) => isAdmin ? (
                  <Stack direction="row" spacing={0.5}>
                    <Button size="small" onClick={() => setEditRule(r)}>Edit</Button>
                    <Button size="small" onClick={() => run('t', () => api.put(`/smo/opa/rules/${r.id}`, { enabled: !r.enabled }), { success: r.enabled ? 'Rule disabled' : 'Rule enabled', then: rules.reload })}>{r.enabled ? 'Disable' : 'Enable'}</Button>
                    <Button size="small" color="error" onClick={async () => { if (await confirm({ title: `Delete rule "${r.name}"?`, confirmLabel: 'Delete', danger: true })) await run('d', () => api.del(`/smo/opa/rules/${r.id}`), { success: 'Rule deleted', then: rules.reload }); }}>Delete</Button>
                  </Stack>) : null }]} />
          </Box>
        </Section>
      )}

      {tab === 2 && (
        <Grid container spacing={2.5}>
          <Grid item xs={12} md={5}>
            <Section title="Check a proposal" subtitle="Evaluate a goal against the policies that are active now, or ask the digital twin for a prediction">
              <Stack spacing={1.5}>
                <TextField select size="small" label="Goal" value={goal} onChange={(e) => setGoal(e.target.value)}>{GOALS.map((g) => <MenuItem key={g} value={g}>{title(g)}</MenuItem>)}</TextField>
                <TextField size="small" label="Cells in scope (comma separated, empty = all)" placeholder="HAN01-101, HAN01-102" value={cells} onChange={(e) => setCells(e.target.value)} />
                <Stack direction="row" spacing={1}>
                  <Button variant="outlined" disabled={busy !== null} onClick={() => run('e', () => api.post<any>('/smo/opa/evaluate', { goal, scope: scope() }), { then: setEvalRes })}>Check conflicts (OPA)</Button>
                  <Button variant="contained" disabled={busy !== null} onClick={() => run('t', () => api.post<any>('/smo/digital-twin/preview', { goal, scope: scope(), payload: {}, name: `What-if: ${goal}` }), { then: setTwinRes })}>Predict (digital twin)</Button>
                </Stack>
              </Stack>
            </Section>
          </Grid>
          <Grid item xs={12} md={7}>
            <Stack spacing={2.5}>
              {evalRes && <Section title="OPA result"><Hint severity={evalRes.conflictFree ? 'success' : 'warning'} title={evalRes.conflictFree ? 'No conflict' : `Conflicts found: ${evalRes.verdict}`}>{evalRes.conflictFree ? 'No active policy asks for the opposite of this goal.' : `${evalRes.findings?.length ?? 0} finding(s). The strategy of each rule decides who wins.`}</Hint>
                {(evalRes.findings ?? []).map((f: any) => <Alert key={f.ruleId + f.otherPolicyId} severity="warning" sx={{ mt: 1 }}><b>{f.ruleName}</b> ({title(f.strategy)}): {f.description}</Alert>)}</Section>}
              {twinRes && (
                <Section title="Digital twin prediction" subtitle="Predicted from the synthetic baseline; nothing is changed in the network">
                  <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mb: 1.5 }}><Chip label={twinRes.verdict} sx={{ bgcolor: VERDICT_COLOR[twinRes.verdict], color: '#fff', fontWeight: 800 }} /><Typography variant="body2">Risk score {twinRes.riskScore}</Typography></Stack>
                  <Box component="ul" sx={{ m: 0, pl: 2.5 }}>{(twinRes.reasons ?? []).map((r: string) => <li key={r}><Typography variant="body2">{r}</Typography></li>)}</Box>
                  <Grid container spacing={1} sx={{ mt: 1 }}>{Object.entries(twinRes.deltaPct ?? {}).map(([k, v]) => <Grid item xs={3} key={k}><Stat label={title(k)} value={`${(v as number) > 0 ? '+' : ''}${v}%`} /></Grid>)}</Grid>
                </Section>
              )}
              {!evalRes && !twinRes && <Hint>Pick a goal and run one of the checks.</Hint>}
            </Stack>
          </Grid>
        </Grid>
      )}

      {tab === 3 && (
        <Section title="Digital twin runs" subtitle="Every proposal that went through the trust gate" noPad>
          <Box sx={{ p: 2 }}>
            <DataTable rows={twin.data} loading={twin.loading} rowKey={(r) => r.id} onRowClick={setView} defaultSort={{ key: 'startedAt', dir: 'desc' }}
              columns={[{ key: 'name', header: 'Run' }, { key: 'subjectType', header: 'Source', render: (r) => title(r.subjectType) }, { key: 'goal', header: 'Goal', value: (r) => r.scenario?.goal ?? '', render: (r) => title(r.scenario?.goal ?? '-') }, { key: 'verdict', header: 'Verdict', value: (r) => r.verdict ?? r.predictedKpis?.verdict ?? '', render: (r) => { const v = r.verdict ?? r.predictedKpis?.verdict; return v ? <Chip size="small" label={v} sx={{ bgcolor: VERDICT_COLOR[v], color: '#fff', fontWeight: 800 }} /> : '-'; } }, { key: 'riskScore', header: 'Risk', align: 'right' }, { key: 'startedAt', header: 'When', render: (r) => ago(r.startedAt) }]} />
          </Box>
        </Section>
      )}
      <JsonEditorDialog open={!!view} title="Details" initial={view ?? {}} onClose={() => setView(null)} onSave={() => setView(null)} saveLabel="Close" />
      <JsonEditorDialog open={!!editRule} title={editRule?.id ? 'Edit rule' : 'New rule'} initial={editRule ? { name: editRule.name, description: editRule.description, goalA: editRule.goalA, goalB: editRule.goalB, strategy: editRule.strategy, priority: editRule.priority, enabled: editRule.enabled } : {}} onClose={() => setEditRule(null)}
        onSave={(v) => run('s', () => (editRule?.id ? api.put(`/smo/opa/rules/${editRule.id}`, v) : api.post('/smo/opa/rules', v)), { success: 'Rule saved', then: () => { setEditRule(null); rules.reload(); } })} />
      {false && <JsonView value={null} />}
    </>
  );
}
