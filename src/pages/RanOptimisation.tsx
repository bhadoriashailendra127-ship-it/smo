import AutoGraph from '@mui/icons-material/AutoGraph';
import PlayArrow from '@mui/icons-material/PlayArrow';
import {
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Grid,
  MenuItem,
  Stack,
  Switch,
  Tab,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../api/client';
import { useAction, useApi } from '../api/hooks';
import { useAuth } from '../auth/AuthContext';
import { DataTable } from '../components/DataTable';
import { IfaceChip } from '../components/Microservice';
import { StatusChip } from '../components/StatusChip';
import {
  ErrorBox,
  Hint,
  PageHeader,
  Section,
  Stat,
  SyntheticBadge,
  ago,
  title,
} from '../components/ui';
import { brand } from '../theme';
import { NetworkPolicies, Rollout, Tasks } from './ran/RanTasks';

const TABS = [
  { key: 'son', label: 'SON optimisation' },
  { key: 'tasks', label: 'Tasks' },
  { key: 'network', label: 'Network and policies' },
  { key: 'rollout', label: 'New-site rollout' },
  { key: 'dson', label: 'd-SON orchestration' },
  { key: 'cell-site', label: 'Cell-site automation' },
  { key: 'analytics', label: 'Analytics (MDA)' },
  { key: 'trace', label: 'Trace' },
];

export default function RanOptimisation() {
  const { tab = 'son' } = useParams();
  const nav = useNavigate();
  const current = TABS.some((t) => t.key === tab) ? tab : 'son';
  return (
    <>
      <PageHeader
        title="RAN configuration and optimisation"
        subtitle="Closed-loop optimisation of the radio network: SON features, vendor d-SON coordination, cell-site automation, analytics and trace. Every change passes the digital-twin trust gate and the O1 5-step CM transaction."
        icon={<AutoGraph />}
        badge={<IfaceChip name="O1" />}
        actions={<SyntheticBadge label="Rule-based simulation" />}
      />
      <Tabs
        value={current}
        onChange={(_, v) => nav(v === 'son' ? '/ran' : `/ran/${v}`)}
        variant="scrollable"
        scrollButtons="auto"
        sx={{ mb: 2.5 }}
      >
        {TABS.map((t) => (
          <Tab key={t.key} value={t.key} label={t.label} />
        ))}
      </Tabs>
      {current === 'son' && <Son />}
      {current === 'tasks' && <Tasks />}
      {current === 'network' && <NetworkPolicies />}
      {current === 'rollout' && <Rollout />}
      {current === 'dson' && <Dson />}
      {current === 'cell-site' && <CellSite />}
      {current === 'analytics' && <Analytics />}
      {current === 'trace' && <Trace />}
    </>
  );
}

function Son() {
  const { canWrite } = useAuth();
  const { run, busy } = useAction();
  const feats = useApi<any[]>('/smo/son/features', { poll: 10000 });
  const recs = useApi<any[]>('/smo/son/recommendations', { poll: 10000 });
  const sum = useApi<any>('/smo/son/summary', { poll: 10000 });
  const refresh = () => {
    feats.reload();
    recs.reload();
    sum.reload();
  };
  const decide = (id: string, a: 'approve' | 'reject' | 'rollback') =>
    run(
      `${a}${id}`,
      () => api.post<any>(`/smo/son/recommendations/${id}/${a}`),
      {
        success: (r) =>
          `Recommendation ${String(r?.status ?? a).toLowerCase()}`,
        then: refresh,
      }
    );
  return (
    <Stack spacing={2.5}>
      <ErrorBox error={feats.error ?? recs.error} onRetry={refresh} />
      <Grid container spacing={2.5}>
        {[
          ['Features', sum.data?.features],
          ['Closed loop', sum.data?.closedLoop],
          ['Proposed', sum.data?.proposed],
          ['Applied', sum.data?.applied],
          ['Blocked by trust gate', sum.data?.blocked],
          ['Rolled back', sum.data?.rolledBack],
        ].map(([k, v]) => (
          <Grid item xs={6} md={2} key={String(k)}>
            <Section dense>
              <Stat label={String(k)} value={v ?? '-'} />
            </Section>
          </Grid>
        ))}
      </Grid>
      <Hint>
        Proposals come from a rule-based planner working on synthetic cell data
        (no external model is called). In open-loop mode an operator approves
        each change; in closed-loop mode low-risk changes are applied
        automatically. A change that the digital twin rates BLOCK is never sent
        to the network.
      </Hint>
      <Grid container spacing={2.5}>
        {(feats.data ?? []).map((f) => (
          <Grid item xs={12} md={6} xl={4} key={f.id}>
            <Section
              title={f.name}
              subtitle={`${f.key} · ${title(f.category)}`}
              actions={
                <StatusChip
                  status={
                    f.mode === 'DISABLED'
                      ? 'DISABLED'
                      : f.mode === 'CLOSED_LOOP'
                      ? 'ENABLED'
                      : 'DRAFT'
                  }
                  label={f.mode.replace('_', ' ').toLowerCase()}
                  tone={
                    f.mode === 'DISABLED'
                      ? 'neutral'
                      : f.mode === 'CLOSED_LOOP'
                      ? 'good'
                      : 'warn'
                  }
                />
              }
            >
              <Typography
                variant="body2"
                color="text.secondary"
                sx={{ mb: 1.5, minHeight: 40 }}
              >
                {f.description}
              </Typography>
              <Stack
                direction="row"
                spacing={0.75}
                flexWrap="wrap"
                useFlexGap
                sx={{ mb: 1.5 }}
              >
                <Chip size="small" label={`${f.counts.proposed} proposed`} />
                <Chip
                  size="small"
                  color="success"
                  variant="outlined"
                  label={`${f.counts.applied} applied`}
                />
                {f.counts.blocked > 0 && (
                  <Chip
                    size="small"
                    color="error"
                    variant="outlined"
                    label={`${f.counts.blocked} blocked`}
                  />
                )}
              </Stack>
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ display: 'block', mb: 1.5 }}
              >
                {f.lastRunAt
                  ? `Last run ${ago(f.lastRunAt)}: ${f.lastOutcome}`
                  : 'Never run'}
              </Typography>
              {canWrite && (
                <Stack direction="row" spacing={1} alignItems="center">
                  <TextField
                    select
                    size="small"
                    value={f.mode}
                    sx={{ minWidth: 150 }}
                    onChange={(e) =>
                      run(
                        'mode',
                        () =>
                          api.patch(`/smo/son/features/${f.id}`, {
                            mode: e.target.value,
                          }),
                        { success: 'Mode updated', then: refresh }
                      )
                    }
                  >
                    <MenuItem value="DISABLED">Disabled</MenuItem>
                    <MenuItem value="OPEN_LOOP">Open loop</MenuItem>
                    <MenuItem value="CLOSED_LOOP" disabled={f.key === 'ANR'}>
                      Closed loop
                    </MenuItem>
                  </TextField>
                  <Button
                    variant="contained"
                    size="small"
                    startIcon={<PlayArrow />}
                    disabled={busy !== null || f.mode === 'DISABLED'}
                    onClick={() =>
                      run(
                        'run',
                        () => api.post<any>(`/smo/son/features/${f.id}/run`),
                        { success: (r) => r.outcome, then: refresh }
                      )
                    }
                  >
                    Run now
                  </Button>
                </Stack>
              )}
            </Section>
          </Grid>
        ))}
      </Grid>
      <Section
        title="Recommendations"
        subtitle="Approve to push through the trust gate and the O1 transaction; roll back restores the previous values"
        noPad
      >
        <Box sx={{ p: 2 }}>
          <DataTable
            rows={recs.data}
            loading={recs.loading}
            rowKey={(r) => r.id}
            searchPlaceholder="Search by cell, feature or status..."
            defaultSort={{ key: 'createdAt', dir: 'desc' }}
            pageSize={8}
            empty={{
              title: 'No recommendations',
              hint: 'Run a feature to generate proposals.',
            }}
            columns={[
              {
                key: 'feature',
                header: 'Feature',
                value: (r) => r.feature?.key,
              },
              { key: 'cellId', header: 'Cell', mono: true },
              { key: 'summary', header: 'Proposal' },
              {
                key: 'change',
                header: 'Change',
                value: (r) => `${r.change?.path} = ${r.change?.value}`,
                mono: true,
              },
              {
                key: 'status',
                header: 'Status',
                render: (r) => <StatusChip status={r.status} />,
              },
              {
                key: 'createdAt',
                header: 'Created',
                render: (r) => ago(r.createdAt),
              },
              {
                key: 'act',
                header: '',
                sortable: false,
                render: (r) =>
                  canWrite ? (
                    <Stack direction="row" spacing={0.5}>
                      {r.status === 'PROPOSED' && (
                        <>
                          <Button
                            size="small"
                            variant="contained"
                            disabled={busy !== null}
                            onClick={() => decide(r.id, 'approve')}
                          >
                            Approve
                          </Button>
                          <Button
                            size="small"
                            disabled={busy !== null}
                            onClick={() => decide(r.id, 'reject')}
                          >
                            Reject
                          </Button>
                        </>
                      )}
                      {r.status === 'APPLIED' && (
                        <Button
                          size="small"
                          color="warning"
                          disabled={busy !== null}
                          onClick={() => decide(r.id, 'rollback')}
                        >
                          Roll back
                        </Button>
                      )}
                    </Stack>
                  ) : null,
              },
            ]}
          />
        </Box>
      </Section>
    </Stack>
  );
}

function Dson() {
  const nav = useNavigate();
  const rows = useApi<any[]>('/smo/son/dson', { poll: 15000 });
  return (
    <Stack spacing={2.5}>
      <ErrorBox error={rows.error} onRetry={rows.reload} />
      <Hint title="How d-SON orchestration works">
        Vendor SON features keep running on the vendor EMS (distributed SON).
        The SMO does not replace them: it decides when each feature may run,
        sets its time windows and thresholds through the vendor O1 / EMS
        interface, and checks the result with its own analytics. Each rApp below
        owns one SMO-side feature and maps to the vendor function it
        coordinates.
      </Hint>
      <Section
        title="Vendor function mapping"
        subtitle="SMO feature, rApp, vendor function and the setting the SMO controls"
        noPad
        actions={
          <Button
            size="small"
            onClick={() => nav('/flows/def/dson-orchestration')}
          >
            Show the flow
          </Button>
        }
      >
        <Box sx={{ p: 2 }}>
          <DataTable
            rows={rows.data}
            loading={rows.loading}
            rowKey={(r) => `${r.feature}${r.vendor}${r.vendorFunction}`}
            searchPlaceholder="Search vendor, function, rApp..."
            columns={[
              { key: 'featureName', header: 'SMO feature' },
              { key: 'rapp', header: 'rApp', mono: true },
              { key: 'vendor', header: 'Vendor' },
              { key: 'vendorFunction', header: 'Vendor function (d-SON)' },
              { key: 'smoSetting', header: 'What the SMO controls' },
              {
                key: 'smoControl',
                header: 'SMO control',
                render: (r) => (
                  <StatusChip
                    status={
                      r.smoControl.startsWith('Closed')
                        ? 'ENABLED'
                        : r.smoControl === 'Off'
                        ? 'DISABLED'
                        : 'DRAFT'
                    }
                    label={r.smoControl}
                    tone={
                      r.smoControl === 'Off'
                        ? 'neutral'
                        : r.smoControl.startsWith('Closed')
                        ? 'good'
                        : 'warn'
                    }
                  />
                ),
              },
              { key: 'elements', header: 'Elements', align: 'right' },
            ]}
          />
        </Box>
      </Section>
    </Stack>
  );
}

function CellSite() {
  const nav = useNavigate();
  const { canWrite } = useAuth();
  const { run, busy } = useAction();
  const drift = useApi<any[]>('/smo/son/drift', { poll: 12000 });
  const feats = useApi<any[]>('/smo/son/features');
  const dpae = (feats.data ?? []).find((f) => f.key === 'DPAE');
  return (
    <Stack spacing={2.5}>
      <ErrorBox error={drift.error} onRetry={drift.reload} />
      <Grid container spacing={2.5}>
        {[
          [
            'Parameter drift found',
            drift.data?.length ?? '-',
            (drift.data?.length ?? 0) > 0 ? brand.orange : brand.green,
          ],
          [
            'DPAE mode',
            dpae ? dpae.mode.replace('_', ' ').toLowerCase() : '-',
            undefined,
          ],
          ['Pending enforcements', dpae?.counts.proposed ?? '-', undefined],
        ].map(([k, v, c]) => (
          <Grid item xs={12} md={4} key={String(k)}>
            <Section dense>
              <Stat
                label={String(k)}
                value={v as any}
                color={c as string | undefined}
              />
            </Section>
          </Grid>
        ))}
      </Grid>
      <Hint title="Cell-site automation">
        When a new cell appears, the SMO detects it, audits its parameters
        against the compliance baseline, enforces the baseline where a value
        deviates, and then schedules the first optimisation runs. The audit
        below compares every cell with its baseline.
      </Hint>
      <Section
        title="Parameter audit (current value versus baseline)"
        noPad
        actions={
          canWrite ? (
            <Stack direction="row" spacing={1}>
              <Button
                size="small"
                variant="contained"
                startIcon={<PlayArrow />}
                disabled={busy !== null || !dpae}
                onClick={() =>
                  run(
                    'dpae',
                    () => api.post<any>(`/smo/son/features/${dpae.id}/run`),
                    {
                      success: (r) => r.outcome,
                      then: () => {
                        drift.reload();
                        feats.reload();
                      },
                    }
                  )
                }
              >
                Run audit and propose enforcement
              </Button>
              <Button
                size="small"
                onClick={() => nav('/flows/def/cell-site-automation')}
              >
                Show the flow
              </Button>
            </Stack>
          ) : undefined
        }
      >
        <Box sx={{ p: 2 }}>
          <DataTable
            rows={drift.data}
            loading={drift.loading}
            rowKey={(r) => `${r.cell}${r.attr}`}
            empty={{
              title: 'No drift',
              hint: 'Every cell matches its baseline.',
            }}
            columns={[
              { key: 'cell', header: 'Cell', mono: true },
              { key: 'attr', header: 'Parameter' },
              {
                key: 'current',
                header: 'Current',
                render: (r) => (
                  <b style={{ color: brand.orange }}>{String(r.current)}</b>
                ),
              },
              {
                key: 'baseline',
                header: 'Baseline',
                render: (r) => String(r.baseline),
              },
            ]}
          />
        </Box>
      </Section>
    </Stack>
  );
}

function Analytics() {
  const { canWrite } = useAuth();
  const { run, busy } = useAction();
  const sum = useApi<any>('/smo/analytics/summary', { poll: 20000 });
  const [open, setOpen] = useState<any | null>(null);
  return (
    <Stack spacing={2.5}>
      <ErrorBox error={sum.error} onRetry={sum.reload} />
      <Hint>
        Management data analytics runs over the synthetic PM history. Results
        come from deterministic rules (forecast, thresholds), not from a trained
        model.
      </Hint>
      <Grid container spacing={2.5}>
        {(sum.data?.kinds ?? []).map((k: any) => (
          <Grid item xs={12} md={6} xl={4} key={k.kind}>
            <Section
              title={k.title}
              subtitle={
                k.latest
                  ? `Generated ${ago(k.latest.createdAt)}`
                  : 'No report yet'
              }
              actions={
                k.latest ? (
                  <Button size="small" onClick={() => setOpen(k.latest)}>
                    Findings
                  </Button>
                ) : undefined
              }
            >
              <Typography variant="body2" sx={{ minHeight: 44 }}>
                {k.latest?.summary ?? 'Generate a report to see findings.'}
              </Typography>
              {canWrite && (
                <Button
                  size="small"
                  variant="outlined"
                  sx={{ mt: 1.5 }}
                  disabled={busy !== null}
                  onClick={() =>
                    run(
                      'g',
                      () =>
                        api.post('/smo/analytics/generate', { kind: k.kind }),
                      { success: 'Report generated', then: sum.reload }
                    )
                  }
                >
                  Generate now
                </Button>
              )}
            </Section>
          </Grid>
        ))}
      </Grid>
      <Dialog
        open={!!open}
        onClose={() => setOpen(null)}
        fullWidth
        maxWidth="md"
      >
        <DialogTitle>{open?.title}</DialogTitle>
        <DialogContent>
          <Typography variant="body2" sx={{ mb: 1.5 }}>
            {open?.summary}
          </Typography>
          <DataTable
            rows={open?.findings ?? []}
            rowKey={(r) => JSON.stringify(r)}
            pageSize={8}
            columns={Object.keys(open?.findings?.[0] ?? { finding: 1 })
              .slice(0, 7)
              .map((c) => ({
                key: c,
                header: title(c),
                value: (r: any) =>
                  typeof r[c] === 'object' ? JSON.stringify(r[c]) : r[c],
              }))}
          />
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setOpen(null)}>Close</Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}

function Trace() {
  const { canWrite } = useAuth();
  const { run, busy } = useAction();
  const jobs = useApi<{ types: string[]; jobs: any[] }>('/smo/trace/jobs', {
    poll: 5000,
  });
  const els = useApi<any[]>('/smo/o1/elements');
  const [dlg, setDlg] = useState(false);
  const [f, setF] = useState({
    name: '',
    traceType: 'UE_TRACE',
    managedElementId: '',
    imsi: '001010000000001',
    durationMin: 15,
    start: true,
  });
  const create = () =>
    run(
      'c',
      () =>
        api.post('/smo/trace/jobs', {
          name: f.name,
          traceType: f.traceType,
          managedElementId: f.managedElementId,
          durationMin: f.durationMin,
          start: f.start,
          target: f.traceType === 'UE_TRACE' ? { imsi: f.imsi } : {},
        }),
      {
        success: 'Trace job created',
        then: () => {
          setDlg(false);
          jobs.reload();
        },
      }
    );
  return (
    <Stack spacing={2.5}>
      <ErrorBox error={jobs.error} onRetry={jobs.reload} />
      <Hint>
        Trace jobs are created on a managed element through O1. The identifiers
        used here are synthetic (for example IMSI 001010000000001); collected
        events are counted, not stored.
      </Hint>
      <Section noPad>
        <Box sx={{ p: 2 }}>
          <DataTable
            rows={jobs.data?.jobs}
            loading={jobs.loading}
            rowKey={(r) => r.id}
            toolbar={
              canWrite ? (
                <Button variant="contained" onClick={() => setDlg(true)}>
                  New trace job
                </Button>
              ) : undefined
            }
            empty={{ title: 'No trace jobs' }}
            columns={[
              { key: 'name', header: 'Job' },
              { key: 'traceType', header: 'Type' },
              {
                key: 'element',
                header: 'Element',
                value: (r) => r.element?.name ?? '-',
              },
              {
                key: 'status',
                header: 'Status',
                render: (r) => (
                  <StatusChip
                    status={r.status}
                    tone={
                      r.status === 'RUNNING'
                        ? 'good'
                        : r.status === 'CREATED'
                        ? 'neutral'
                        : 'info'
                    }
                  />
                ),
              },
              { key: 'eventsCollected', header: 'Events', align: 'right' },
              { key: 'durationMin', header: 'Minutes', align: 'right' },
              {
                key: 'act',
                header: '',
                sortable: false,
                render: (r) =>
                  canWrite ? (
                    <Stack direction="row" spacing={0.5}>
                      {r.status === 'RUNNING' ? (
                        <Button
                          size="small"
                          color="warning"
                          disabled={busy !== null}
                          onClick={() =>
                            run(
                              's',
                              () => api.post(`/smo/trace/jobs/${r.id}/stop`),
                              { success: 'Trace stopped', then: jobs.reload }
                            )
                          }
                        >
                          Stop
                        </Button>
                      ) : (
                        <>
                          <Button
                            size="small"
                            disabled={busy !== null}
                            onClick={() =>
                              run(
                                's',
                                () => api.post(`/smo/trace/jobs/${r.id}/start`),
                                { success: 'Trace started', then: jobs.reload }
                              )
                            }
                          >
                            Start
                          </Button>
                          <Button
                            size="small"
                            color="error"
                            disabled={busy !== null}
                            onClick={() =>
                              run(
                                'd',
                                () => api.del(`/smo/trace/jobs/${r.id}`),
                                { success: 'Deleted', then: jobs.reload }
                              )
                            }
                          >
                            Delete
                          </Button>
                        </>
                      )}
                    </Stack>
                  ) : null,
              },
            ]}
          />
        </Box>
      </Section>
      <Dialog open={dlg} onClose={() => setDlg(false)} fullWidth maxWidth="sm">
        <DialogTitle>New trace job</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField
              size="small"
              label="Job name"
              value={f.name}
              onChange={(e) => setF({ ...f, name: e.target.value })}
            />
            <TextField
              select
              size="small"
              label="Trace type"
              value={f.traceType}
              onChange={(e) => setF({ ...f, traceType: e.target.value })}
            >
              {(jobs.data?.types ?? ['UE_TRACE']).map((t) => (
                <MenuItem key={t} value={t}>
                  {title(t)}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select
              size="small"
              label="Managed element"
              value={f.managedElementId}
              onChange={(e) => setF({ ...f, managedElementId: e.target.value })}
            >
              {(els.data ?? []).map((e) => (
                <MenuItem key={e.id} value={e.id}>
                  {e.name} ({e.vendor})
                </MenuItem>
              ))}
            </TextField>
            {f.traceType === 'UE_TRACE' && (
              <TextField
                size="small"
                label="Target IMSI (synthetic)"
                value={f.imsi}
                onChange={(e) => setF({ ...f, imsi: e.target.value })}
              />
            )}
            <TextField
              size="small"
              type="number"
              label="Duration (minutes)"
              value={f.durationMin}
              onChange={(e) =>
                setF({
                  ...f,
                  durationMin: Math.min(
                    240,
                    Math.max(1, Number(e.target.value))
                  ),
                })
              }
            />
            <FormControlLabel
              control={
                <Switch
                  checked={f.start}
                  onChange={(e) => setF({ ...f, start: e.target.checked })}
                />
              }
              label="Start immediately"
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setDlg(false)}>Cancel</Button>
          <Button
            variant="contained"
            disabled={busy !== null || f.name.length < 3 || !f.managedElementId}
            onClick={create}
          >
            Create
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
