import {
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  LinearProgress,
  MenuItem,
  Step,
  StepLabel,
  Stepper,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import { useState } from 'react';
import { api } from '../../api/client';
import { useAction, useApi } from '../../api/hooks';
import { useAuth } from '../../auth/AuthContext';
import { useConfirm } from '../../components/ConfirmDialog';
import { DataTable } from '../../components/DataTable';
import { StatusChip } from '../../components/StatusChip';
import {
  ErrorBox,
  Hint,
  KV,
  Section,
  Stat,
  ago,
  fmtTime,
  title,
} from '../../components/ui';
import {
  RADIO_LAYERS,
  SECTORS,
  cellIds,
  siteCodeOf,
} from '../../lib/nomenclature';
import { brand } from '../../theme';

const RATS = ['NR', 'LTE', 'UMTS', 'GSM'];

function TaskDetail({
  id,
  onClose,
  onChanged,
}: {
  id: string | null;
  onClose: () => void;
  onChanged: () => void;
}) {
  const { canWrite } = useAuth();
  const { run, busy } = useAction();
  const t = useApi<any>(id ? `/smo/ran/tasks/${id}` : null);
  const x = t.data;
  const rep = x?.report ?? {};
  const after = () => {
    t.reload();
    onChanged();
  };
  return (
    <Dialog open={!!id} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>{x?.name ?? 'Task'}</DialogTitle>
      <DialogContent>
        {!x ? (
          <Typography>Loading...</Typography>
        ) : (
          <Stack spacing={2}>
            <KV
              cols={4}
              items={[
                ['Kind', title(x.kind)],
                ['RAT', x.rat],
                ['Module / type', x.module],
                ['Status', <StatusChip key="s" status={x.status} />],
                [
                  'Population',
                  (x.population?.clusters ?? []).join(', ') ||
                    (x.population?.sites ?? []).join(', ') ||
                    'All',
                ],
                [
                  'Schedule',
                  `${x.schedule?.type ?? '-'}${
                    x.schedule?.cron ? ` (${x.schedule.cron})` : ''
                  }${
                    x.schedule?.everyMinutes
                      ? ` every ${x.schedule.everyMinutes} min`
                      : ''
                  }`,
                ],
                ['Last run', x.lastRunAt ? fmtTime(x.lastRunAt) : 'never'],
                ['Created by', x.createdBy],
              ]}
            />
            <Section
              title="Execution"
              subtitle="Each run is recorded step by step"
              dense
            >
              {(x.iterations ?? []).length === 0 ? (
                <Typography variant="body2" color="text.secondary">
                  Not executed yet.
                </Typography>
              ) : (
                (x.iterations as any[]).map((i, n) => (
                  <Stack
                    key={n}
                    direction="row"
                    spacing={1.5}
                    alignItems="center"
                    sx={{ py: 0.5 }}
                  >
                    <StatusChip status={i.status} />
                    <Typography
                      variant="body2"
                      fontWeight={700}
                      sx={{ minWidth: 260 }}
                    >
                      {i.step ?? i.label}
                    </Typography>
                    <Typography variant="body2" color="text.secondary">
                      {i.detail}
                    </Typography>
                  </Stack>
                ))
              )}
            </Section>
            <Grid container spacing={2}>
              <Grid item xs={12} md={6}>
                <Section title="Optimisation report" dense>
                  {rep.optimization ? (
                    <KV
                      cols={1}
                      items={[
                        ['Module', rep.optimization.module],
                        ['Cells evaluated', rep.optimization.cellsEvaluated],
                        ['Recommendations', rep.optimization.recommendations],
                        ['Expected gain', rep.optimization.expectedGain],
                      ]}
                    />
                  ) : (
                    <Typography variant="body2" color="text.secondary">
                      No optimisation report for this task type.
                    </Typography>
                  )}
                </Section>
              </Grid>
              <Grid item xs={12} md={6}>
                <Section title="Provisioning report" dense>
                  {rep.provisioning ? (
                    <KV
                      cols={1}
                      items={[
                        ['Mode', rep.provisioning.mode],
                        ['Changes applied', rep.provisioning.applied],
                        ['Rolled back', rep.provisioning.rolledBack],
                        ['Approved by', rep.provisioning.approvedBy ?? '-'],
                      ]}
                    />
                  ) : (
                    <Typography variant="body2" color="text.secondary">
                      No provisioning report.
                    </Typography>
                  )}
                </Section>
              </Grid>
            </Grid>
            <Section title="Execution log" dense>
              <Box
                component="pre"
                sx={{
                  m: 0,
                  fontFamily: 'ui-monospace, Menlo, monospace',
                  fontSize: 12,
                  whiteSpace: 'pre-wrap',
                }}
              >
                {(rep.logs ?? []).join('\n') || 'No log yet.'}
              </Box>
            </Section>
          </Stack>
        )}
      </DialogContent>
      <DialogActions>
        {canWrite && x?.status === 'AWAITING_APPROVAL' && (
          <Button
            variant="contained"
            disabled={busy !== null}
            onClick={() =>
              run('approve', () => api.post(`/smo/ran/tasks/${x.id}/approve`), {
                success: 'Recommendations approved and provisioned',
                then: after,
              })
            }
          >
            Approve and provision
          </Button>
        )}
        {canWrite && x && x.kind !== 'ROLLOUT' && (
          <Button
            disabled={busy !== null}
            onClick={() =>
              run('run', () => api.post(`/smo/ran/tasks/${x.id}/run`), {
                success: 'Task executed',
                then: after,
              })
            }
          >
            Run now
          </Button>
        )}
        <Button onClick={onClose}>Close</Button>
      </DialogActions>
    </Dialog>
  );
}

function CreateTask({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
}) {
  const { run, busy } = useAction();
  const [step, setStep] = useState(0);
  const [f, setF] = useState<Record<string, any>>({
    kind: 'OPTIMIZATION',
    rat: 'NR',
    module: '',
    mode: 'MANUAL_APPROVAL',
    sched: 'IMMEDIATE',
    cron: '0 2 * * *',
    every: 60,
  });
  const mods = useApi<any>(open ? '/smo/ran/modules' : null, {
    params: { rat: f.rat },
  });
  const net = useApi<any>(open ? '/smo/ran/network' : null);
  const opt = f.kind === 'OPTIMIZATION';
  const steps = opt
    ? ['Properties', 'Population', 'Module', 'Schedule']
    : ['Properties', 'Operation', 'Schedule'];
  const mod = (mods.data?.modules ?? []).find((m: any) => m.key === f.module);
  const last = step === steps.length - 1;
  const submit = () => {
    const schedule =
      f.sched === 'PERIODIC'
        ? { type: 'PERIODIC', everyMinutes: Number(f.every) }
        : f.sched === 'CRON'
        ? { type: 'CRON', cron: f.cron }
        : f.sched === 'EVENT'
        ? { type: 'EVENT', event: 'NEW_CELL_DETECTED' }
        : { type: 'IMMEDIATE' };
    const params: Record<string, any> = {
      provisioningMode: f.mode,
      ...(opt
        ? Object.fromEntries(
            (mod?.params ?? []).map((p: any) => [
              p.key,
              f[`p_${p.key}`] ?? p.default,
            ])
          )
        : { vendor: f.vendor, format: f.format }),
    };
    void run(
      'create',
      () =>
        api.post('/smo/ran/tasks', {
          name: f.name,
          kind: f.kind,
          rat: f.rat,
          module: f.module,
          population: opt
            ? {
                clusters: f.clusters ?? [],
                sites: (net.data?.clusters ?? [])
                  .filter((c: any) => (f.clusters ?? []).includes(c.name))
                  .flatMap((c: any) => c.definition?.sites ?? []),
              }
            : {},
          params,
          schedule,
        }),
      {
        success: 'Task created',
        then: () => {
          onCreated();
          onClose();
          setStep(0);
        },
      }
    );
  };
  const can =
    step === 0
      ? /^[A-Za-z0-9][A-Za-z0-9 ._-]{2,60}$/.test(f.name ?? '')
      : step === 1
      ? opt
        ? true
        : !!f.module
      : step === 2
      ? !!f.module || !opt
      : true;
  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>Create task</DialogTitle>
      <DialogContent>
        <Stepper activeStep={step} sx={{ mb: 3 }}>
          {steps.map((s) => (
            <Step key={s}>
              <StepLabel>{s}</StepLabel>
            </Step>
          ))}
        </Stepper>
        {step === 0 && (
          <Stack spacing={2}>
            <TextField
              label="Task name"
              size="small"
              value={f.name ?? ''}
              onChange={(e) => setF({ ...f, name: e.target.value })}
              helperText="At least 3 characters: letters, digits, space, dot, dash, underscore"
              autoFocus
            />
            <Stack direction="row" spacing={2}>
              <TextField
                select
                label="Task kind"
                size="small"
                fullWidth
                value={f.kind}
                onChange={(e) =>
                  setF({ ...f, kind: e.target.value, module: '' })
                }
              >
                <MenuItem value="OPTIMIZATION">
                  Optimisation task (generates recommendations)
                </MenuItem>
                <MenuItem value="OPERATIONAL">
                  Operational task (CM / PM load, maintenance)
                </MenuItem>
              </TextField>
              <TextField
                select
                label="Radio access technology"
                size="small"
                fullWidth
                value={f.rat}
                onChange={(e) =>
                  setF({ ...f, rat: e.target.value, module: '' })
                }
              >
                {RATS.map((r) => (
                  <MenuItem key={r} value={r}>
                    {r}
                  </MenuItem>
                ))}
              </TextField>
            </Stack>
            <Hint>
              The list of use cases depends on the selected technology. Tasks
              can run on the entire network or on a cluster, a polygon or a
              favourite.
            </Hint>
          </Stack>
        )}
        {opt && step === 1 && (
          <Stack spacing={2}>
            <Typography variant="body2">
              Select the population: one or more clusters or polygons created in
              Network and policies.
            </Typography>
            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
              {[
                ...(net.data?.clusters ?? []),
                ...(net.data?.polygons ?? []),
              ].map((c: any) => {
                const on = (f.clusters ?? []).includes(c.name);
                return (
                  <Chip
                    key={c.id}
                    label={c.name}
                    color={on ? 'primary' : 'default'}
                    variant={on ? 'filled' : 'outlined'}
                    onClick={() =>
                      setF({
                        ...f,
                        clusters: on
                          ? f.clusters.filter((n: string) => n !== c.name)
                          : [...(f.clusters ?? []), c.name],
                      })
                    }
                  />
                );
              })}
            </Stack>
            <Typography variant="caption" color="text.secondary">
              No selection means the entire network.
            </Typography>
          </Stack>
        )}
        {opt && step === 2 && (
          <Stack spacing={2}>
            <TextField
              select
              label="Optimisation module"
              size="small"
              value={f.module}
              onChange={(e) => setF({ ...f, module: e.target.value })}
            >
              {(mods.data?.modules ?? []).map((m: any) => (
                <MenuItem key={m.key} value={m.key}>
                  {m.label}
                </MenuItem>
              ))}
            </TextField>
            {mod && <Hint>{mod.rec}</Hint>}
            <Grid container spacing={2}>
              {(mod?.params ?? []).map((p: any) => (
                <Grid item xs={12} md={6} key={p.key}>
                  <TextField
                    fullWidth
                    size="small"
                    label={p.label}
                    value={f[`p_${p.key}`] ?? p.default}
                    onChange={(e) =>
                      setF({ ...f, [`p_${p.key}`]: e.target.value })
                    }
                  />
                </Grid>
              ))}
            </Grid>
          </Stack>
        )}
        {!opt && step === 1 && (
          <Stack spacing={2}>
            <TextField
              select
              label="Operation type"
              size="small"
              value={f.module}
              onChange={(e) => setF({ ...f, module: e.target.value })}
            >
              {(mods.data?.operationalTypes ?? []).map((t: any) => (
                <MenuItem key={t.key} value={t.key}>
                  {t.label}
                </MenuItem>
              ))}
            </TextField>
            {f.module === 'STATISTICS' && (
              <Stack direction="row" spacing={2}>
                <TextField
                  select
                  label="Vendor"
                  size="small"
                  fullWidth
                  value={f.vendor ?? ''}
                  onChange={(e) =>
                    setF({ ...f, vendor: e.target.value, format: '' })
                  }
                >
                  {Object.keys(mods.data?.pmFormats ?? {}).map((v) => (
                    <MenuItem key={v} value={v}>
                      {v}
                    </MenuItem>
                  ))}
                </TextField>
                <TextField
                  select
                  label="PM file format"
                  size="small"
                  fullWidth
                  value={f.format ?? ''}
                  onChange={(e) => setF({ ...f, format: e.target.value })}
                >
                  {(mods.data?.pmFormats?.[f.vendor] ?? []).map((v: string) => (
                    <MenuItem key={v} value={v}>
                      {v}
                    </MenuItem>
                  ))}
                </TextField>
              </Stack>
            )}
            {f.module === 'MAINTENANCE' && (
              <Hint title="Maintenance and coordination procedures">
                {(mods.data?.maintenance ?? []).join('; ')}.
              </Hint>
            )}
          </Stack>
        )}
        {last && (
          <Stack spacing={2}>
            <TextField
              select
              label="Scheduling"
              size="small"
              value={f.sched}
              onChange={(e) => setF({ ...f, sched: e.target.value })}
            >
              <MenuItem value="IMMEDIATE">Run immediately</MenuItem>
              <MenuItem value="PERIODIC">Periodic</MenuItem>
              <MenuItem value="CRON">Custom (cron expression)</MenuItem>
              <MenuItem value="EVENT">
                Triggered by an event (new cell detected)
              </MenuItem>
            </TextField>
            {f.sched === 'PERIODIC' && (
              <TextField
                type="number"
                label="Repeat every (minutes)"
                size="small"
                value={f.every}
                onChange={(e) => setF({ ...f, every: e.target.value })}
              />
            )}
            {f.sched === 'CRON' && (
              <TextField
                label="Cron expression"
                size="small"
                value={f.cron}
                onChange={(e) => setF({ ...f, cron: e.target.value })}
              />
            )}
            <TextField
              select
              label="Provisioning mode"
              size="small"
              value={f.mode}
              onChange={(e) => setF({ ...f, mode: e.target.value })}
            >
              <MenuItem value="MANUAL_APPROVAL">
                Manual approval (recommendations wait for an operator)
              </MenuItem>
              <MenuItem value="AUTOMATIC">
                Automatic (applied through O1 CM after the trust gate)
              </MenuItem>
            </TextField>
          </Stack>
        )}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Cancel</Button>
        {step > 0 && <Button onClick={() => setStep(step - 1)}>Back</Button>}
        {!last ? (
          <Button
            variant="contained"
            disabled={!can}
            onClick={() => setStep(step + 1)}
          >
            Next
          </Button>
        ) : (
          <Button
            variant="contained"
            disabled={!f.module || busy !== null}
            onClick={submit}
          >
            Create task
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}

/** Optimisation and operational tasks. */
export function Tasks() {
  const { canWrite } = useAuth();
  const { run } = useAction();
  const confirm = useConfirm();
  const list = useApi<any[]>('/smo/ran/tasks', { poll: 10000 });
  const [create, setCreate] = useState(false);
  const [sel, setSel] = useState<string | null>(null);
  const rows = (list.data ?? []).filter((t) => t.kind !== 'ROLLOUT');
  const c = (s: string) => rows.filter((t) => t.status === s).length;
  return (
    <Stack spacing={2.5}>
      <ErrorBox error={list.error} onRetry={list.reload} />
      <Grid container spacing={2.5}>
        {[
          ['Tasks', rows.length],
          ['Awaiting approval', c('AWAITING_APPROVAL')],
          ['Succeeded', c('SUCCEEDED')],
          ['Ready', c('READY')],
        ].map(([k, v]) => (
          <Grid item xs={6} md={3} key={String(k)}>
            <Section>
              <Stat label={String(k)} value={v} />
            </Section>
          </Grid>
        ))}
      </Grid>
      <Hint>
        Optimisation tasks (jobs) turn network data into recommendations for a
        population of cells. Operational tasks load configuration and
        performance data from the EMS or data lake and run maintenance
        procedures. Provisioning is manual-approval or automatic, and every
        change passes the digital-twin trust gate and the conflict check.
      </Hint>
      <Section
        title="Tasks"
        actions={
          canWrite ? (
            <Button
              variant="contained"
              size="small"
              onClick={() => setCreate(true)}
            >
              Create task
            </Button>
          ) : undefined
        }
        noPad
      >
        <Box sx={{ p: 2 }}>
          <DataTable
            rows={rows}
            loading={list.loading}
            rowKey={(r: any) => r.id}
            onRowClick={(r: any) => setSel(r.id)}
            searchPlaceholder="Search tasks..."
            columns={[
              { key: 'name', header: 'Task' },
              {
                key: 'kind',
                header: 'Kind',
                value: (r: any) => title(r.kind),
                width: 110,
              },
              { key: 'rat', header: 'RAT', width: 70 },
              { key: 'module', header: 'Module / type' },
              {
                key: 'status',
                header: 'Status',
                render: (r: any) => <StatusChip status={r.status} />,
              },
              {
                key: 'progress',
                header: 'Progress',
                width: 130,
                render: (r: any) => (
                  <Stack spacing={0.25}>
                    <LinearProgress
                      variant="determinate"
                      value={r.progress}
                      sx={{
                        height: 6,
                        borderRadius: 3,
                        bgcolor: alpha(brand.blue, 0.12),
                      }}
                    />
                    <Typography variant="caption" color="text.secondary">
                      {r.progress} %
                    </Typography>
                  </Stack>
                ),
                value: (r: any) => r.progress,
              },
              {
                key: 'sch',
                header: 'Schedule',
                value: (r: any) => r.schedule?.type ?? '-',
              },
              {
                key: 'last',
                header: 'Last run',
                value: (r: any) => (r.lastRunAt ? ago(r.lastRunAt) : 'never'),
              },
              {
                key: 'act',
                header: '',
                sortable: false,
                align: 'right',
                render: (r: any) =>
                  canWrite ? (
                    <Button
                      size="small"
                      color="error"
                      onClick={async (e) => {
                        e.stopPropagation();
                        if (
                          await confirm({
                            title: `Delete ${r.name}?`,
                            confirmLabel: 'Delete',
                            danger: true,
                          })
                        )
                          void run(
                            'del',
                            () => api.del(`/smo/ran/tasks/${r.id}`),
                            { success: 'Task deleted', then: list.reload }
                          );
                      }}
                    >
                      Delete
                    </Button>
                  ) : null,
              },
            ]}
          />
        </Box>
      </Section>
      <CreateTask
        open={create}
        onClose={() => setCreate(false)}
        onCreated={list.reload}
      />
      <TaskDetail
        id={sel}
        onClose={() => setSel(null)}
        onChanged={list.reload}
      />
    </Stack>
  );
}

const KINDS = [
  {
    key: 'CLUSTER',
    label: 'Clusters',
    hint: 'A cluster is a named set of sites or cells. Select sites from the network, or import a site and cell file. Tasks run against a cluster.',
  },
  {
    key: 'POLYGON',
    label: 'Polygons',
    hint: 'A polygon is an area drawn on the map; the cells inside it form the population.',
  },
  {
    key: 'SECTOR_CONSTRAINT',
    label: 'Sector constraints',
    hint: 'Restrictions across serving sectors for a module (for example soft handover or inter-frequency handover).',
  },
  {
    key: 'WHITELIST',
    label: 'White lists',
    hint: 'Neighbour relations the system must never remove.',
  },
  {
    key: 'BLACKLIST',
    label: 'Black lists',
    hint: 'Neighbour relations the system must never create.',
  },
  {
    key: 'RECIPE',
    label: 'Recipes',
    hint: 'A recipe chains application flows so that RAN processes run in an optimal order and in the right context.',
  },
  {
    key: 'POPULATION_FILTER',
    label: 'Population filters',
    hint: 'Narrow a cluster to the cells that match an attribute, for example indoor sites only.',
  },
  {
    key: 'KPI',
    label: 'KPI definitions',
    hint: 'Add a KPI or edit the formula of an existing one (counters in a vendor-neutral expression).',
  },
];

/** Site and cell nomenclature: cell number per sector for each layer, and the C-RAN / vRAN site types. */
function Nomenclature() {
  const n = useApi<any>('/smo/nomenclature');
  return (
    <Section
      title="Site and cell nomenclature"
      subtitle="A cell is named <site code>-<cell number>; the number depends on the radio layer and the sector (A, B, C)"
    >
      <Typography variant="subtitle2" sx={{ color: brand.violetDeep, mb: 1 }}>
        Cell number per sector ({SECTORS.join(' - ')})
      </Typography>
      <Grid container spacing={1.5} sx={{ mb: 2.5 }}>
        {RADIO_LAYERS.map((l) => {
          const nr = l.key === 'NR';
          return (
            <Grid item xs={6} md={2} key={l.key}>
              <Box
                sx={{
                  p: 1.5,
                  borderRadius: 2.5,
                  textAlign: 'center',
                  bgcolor: nr ? brand.violet : alpha(brand.blue, 0.1),
                  color: nr ? '#fff' : 'text.primary',
                }}
              >
                <Typography
                  variant="subtitle2"
                  sx={{
                    fontWeight: 800,
                    color: nr ? '#fff' : brand.violetDeep,
                  }}
                >
                  {l.label}
                </Typography>
                <Typography variant="h6" sx={{ fontWeight: 800 }}>
                  {l.cells.join(' \u00B7 ')}
                </Typography>
              </Box>
            </Grid>
          );
        })}
      </Grid>
      <Grid container spacing={2}>
        {(n.data?.siteTypes ?? []).map((t: any) => (
          <Grid item xs={12} md={6} key={t.key}>
            <Box
              sx={{
                p: 2,
                borderRadius: 3,
                border: '1px solid',
                borderColor: 'divider',
                borderLeft: `5px solid ${
                  t.key === 'VRAN' ? brand.violet : brand.blue
                }`,
                height: '100%',
              }}
            >
              <Typography variant="subtitle1" fontWeight={800}>
                {t.label}{' '}
                <Typography
                  component="span"
                  variant="caption"
                  color="text.secondary"
                >
                  ({t.tag})
                </Typography>
              </Typography>
              <Typography
                variant="body2"
                color="text.secondary"
                sx={{ my: 0.5 }}
              >
                {t.description}
              </Typography>
              <Typography variant="caption">
                <b>Managed through:</b> {t.managedBy}
              </Typography>
            </Box>
          </Grid>
        ))}
      </Grid>
      {n.data && (
        <Typography variant="body2" sx={{ mt: 2 }}>
          Examples: site <b>HAN01</b> as a vRAN site is{' '}
          <b>{n.data.example.typedSites[0]}</b>; its 5G NR cells are{' '}
          <b>{n.data.example.nr.join(', ')}</b> and its 1800 MHz cells{' '}
          <b>{n.data.example.lte1800.join(', ')}</b>.
        </Typography>
      )}
    </Section>
  );
}

/** Network model (clusters, polygons) and RAN policies (constraints, lists, recipes, filters, KPIs). */
export function NetworkPolicies() {
  const { canWrite } = useAuth();
  const { run, busy } = useAction();
  const confirm = useConfirm();
  const [kind, setKind] = useState('CLUSTER');
  const items = useApi<any>('/smo/ran/items', { params: { kind } });
  const net = useApi<any>('/smo/ran/network');
  const [dlg, setDlg] = useState(false);
  const [f, setF] = useState<Record<string, string>>({});
  const k = KINDS.find((x) => x.key === kind)!;
  const rows: any[] = Array.isArray(items.data)
    ? items.data
    : items.data?.items ?? [];
  const save = () => {
    let definition: any;
    try {
      definition = f.definition ? JSON.parse(f.definition) : {};
    } catch {
      return void run('bad', async () => {
        throw new Error('The definition is not valid JSON');
      });
    }
    void run(
      'save',
      () =>
        api.post('/smo/ran/items', {
          kind,
          name: f.name,
          rat: f.rat || 'NR',
          definition,
        }),
      {
        success: 'Saved',
        then: () => {
          setDlg(false);
          items.reload();
          net.reload();
        },
      }
    );
  };
  return (
    <Stack spacing={2.5}>
      <ErrorBox error={items.error} onRetry={items.reload} />
      <Nomenclature />
      <Section
        title="RAN sites"
        subtitle="Site code, type and cells of the sites known to the EMS and O1 adapters"
        dense
      >
        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
          {(net.data?.ranSites ?? []).map((s: any) => (
            <Chip
              key={s.siteCode}
              label={`${s.siteName} - ${s.cells.join(', ')}`}
              sx={{
                fontWeight: 700,
                bgcolor: alpha(
                  s.siteType === 'VRAN' ? brand.violet : brand.blue,
                  0.12
                ),
                color: s.siteType === 'VRAN' ? brand.violet : brand.blue,
              }}
            />
          ))}
        </Stack>
      </Section>
      <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
        {KINDS.map((x) => (
          <Chip
            key={x.key}
            label={x.label}
            color={x.key === kind ? 'primary' : 'default'}
            variant={x.key === kind ? 'filled' : 'outlined'}
            onClick={() => setKind(x.key)}
          />
        ))}
      </Stack>
      <Hint>
        {k.hint} All RAN applications follow the policies defined here.
      </Hint>
      <Section
        title={k.label}
        actions={
          canWrite ? (
            <Button
              variant="contained"
              size="small"
              onClick={() => {
                setF({
                  rat: 'NR',
                  definition:
                    kind === 'CLUSTER' ? '{"sites": ["HAN-EDGE-01"]}' : '{}',
                });
                setDlg(true);
              }}
            >
              Add
            </Button>
          ) : undefined
        }
        noPad
      >
        <Box sx={{ p: 2 }}>
          <DataTable
            rows={rows}
            loading={items.loading}
            rowKey={(r: any) => r.id}
            searchPlaceholder={`Search ${k.label.toLowerCase()}...`}
            columns={[
              { key: 'name', header: 'Name' },
              { key: 'rat', header: 'RAT', width: 70 },
              {
                key: 'def',
                header: 'Definition',
                value: (r: any) => JSON.stringify(r.definition),
                render: (r: any) => (
                  <Typography
                    variant="caption"
                    sx={{ fontFamily: 'ui-monospace, Menlo, monospace' }}
                  >
                    {JSON.stringify(r.definition).slice(0, 140)}
                  </Typography>
                ),
              },
              {
                key: 'by',
                header: 'By',
                width: 80,
                value: (r: any) => r.createdBy,
              },
              {
                key: 'act',
                header: '',
                sortable: false,
                align: 'right',
                render: (r: any) =>
                  canWrite ? (
                    <Button
                      size="small"
                      color="error"
                      onClick={async () => {
                        if (
                          await confirm({
                            title: `Delete ${r.name}?`,
                            confirmLabel: 'Delete',
                            danger: true,
                          })
                        )
                          void run(
                            'del',
                            () => api.del(`/smo/ran/items/${r.id}`),
                            {
                              success: 'Deleted',
                              then: () => {
                                items.reload();
                                net.reload();
                              },
                            }
                          );
                      }}
                    >
                      Delete
                    </Button>
                  ) : null,
              },
            ]}
          />
        </Box>
      </Section>
      <Dialog open={dlg} onClose={() => setDlg(false)} maxWidth="sm" fullWidth>
        <DialogTitle>Add to {k.label.toLowerCase()}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <TextField
              label="Name"
              size="small"
              value={f.name ?? ''}
              onChange={(e) => setF({ ...f, name: e.target.value })}
              autoFocus
            />
            <TextField
              select
              label="RAT"
              size="small"
              value={f.rat ?? 'NR'}
              onChange={(e) => setF({ ...f, rat: e.target.value })}
            >
              {RATS.map((r) => (
                <MenuItem key={r} value={r}>
                  {r}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              label="Definition (JSON)"
              size="small"
              multiline
              minRows={5}
              value={f.definition ?? ''}
              onChange={(e) => setF({ ...f, definition: e.target.value })}
              InputProps={{
                sx: {
                  fontFamily: 'ui-monospace, Menlo, monospace',
                  fontSize: 12.5,
                },
              }}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDlg(false)}>Cancel</Button>
          <Button
            variant="contained"
            disabled={!f.name || busy !== null}
            onClick={save}
          >
            Save
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}

/** New-site rollout: recipe-driven, four stages. */
export function Rollout() {
  const { canWrite } = useAuth();
  const { run, busy } = useAction();
  const stages = useApi<any[]>('/smo/ran/rollout/stages');
  const recipes = useApi<any>('/smo/ran/items', { params: { kind: 'RECIPE' } });
  const runs = useApi<any[]>('/smo/ran/tasks', {
    params: { kind: 'ROLLOUT' },
    poll: 10000,
  });
  const [site, setSite] = useState('HCM03');
  const [siteType, setSiteType] = useState('VRAN');
  const [rat, setRat] = useState('NR');
  const [recipe, setRecipe] = useState('new-site-5g-standard');
  const [sel, setSel] = useState<string | null>(null);
  const rr: any[] = Array.isArray(recipes.data)
    ? recipes.data
    : recipes.data?.items ?? [];
  const detail = (runs.data ?? []).find((r) => r.id === sel);
  const palette = [brand.blue, brand.violet, brand.teal, brand.orange];
  return (
    <Stack spacing={2.5}>
      <ErrorBox error={runs.error} onRetry={runs.reload} />
      <Hint>
        When a new cell appears on the EMS message bus, the platform rolls the
        site out automatically in four stages with a recipe: it configures the
        cell and its neighbours, activates it in restricted mode for on-site
        tests, and optimises it with live performance data. This reduces a site
        rollout to a single site visit.
      </Hint>
      <Grid container spacing={1.5}>
        {(stages.data ?? []).map((s, i) => (
          <Grid item xs={12} md={3} key={s.key}>
            <Box
              sx={{
                p: 2,
                height: '100%',
                borderRadius: 3,
                border: '1px solid',
                borderColor: 'divider',
                borderTop: `4px solid ${palette[i]}`,
              }}
            >
              <Typography
                variant="overline"
                sx={{ color: palette[i], fontWeight: 800 }}
              >
                Stage {i + 1}
              </Typography>
              <Typography variant="subtitle1" fontWeight={800}>
                {s.label}
              </Typography>
              <Typography
                variant="caption"
                sx={{ display: 'block', mb: 0.5, color: 'text.secondary' }}
              >
                Microservice: {s.owner}
              </Typography>
              <Typography variant="body2" color="text.secondary">
                {s.detail}
              </Typography>
            </Box>
          </Grid>
        ))}
      </Grid>
      {canWrite && (
        <Section
          title="Roll out a new site"
          subtitle="Runs the four stages with the selected recipe (simulated durations are nominal)"
          dense
        >
          <Stack direction={{ xs: 'column', md: 'row' }} spacing={2}>
            <TextField
              label="New site code"
              size="small"
              value={site}
              onChange={(e) => setSite(e.target.value.toUpperCase())}
              sx={{ minWidth: 200 }}
              helperText={`${siteCodeOf(site)}-${siteType}: ${cellIds(
                siteCodeOf(site),
                rat === 'NR' ? 'NR' : 'L1800'
              ).join(', ')}`}
            />
            <TextField
              select
              label="Site type"
              size="small"
              value={siteType}
              onChange={(e) => setSiteType(e.target.value)}
              sx={{ minWidth: 150 }}
            >
              <MenuItem value="VRAN">vRAN site</MenuItem>
              <MenuItem value="CRAN">C-RAN site</MenuItem>
            </TextField>
            <TextField
              select
              label="Technology"
              size="small"
              value={rat}
              onChange={(e) => setRat(e.target.value)}
              sx={{ minWidth: 140 }}
            >
              <MenuItem value="NR">5G NR</MenuItem>
              <MenuItem value="LTE">4G LTE</MenuItem>
            </TextField>
            <TextField
              select
              label="Recipe"
              size="small"
              value={recipe}
              onChange={(e) => setRecipe(e.target.value)}
              sx={{ minWidth: 260 }}
            >
              {rr.map((r) => (
                <MenuItem key={r.id} value={r.name}>
                  {r.name}
                </MenuItem>
              ))}
            </TextField>
            <Button
              variant="contained"
              disabled={busy !== null || !/^[A-Za-z0-9-]{3,24}$/.test(site)}
              onClick={() =>
                run(
                  'roll',
                  () =>
                    api.post('/smo/ran/rollout/new-site', {
                      site,
                      siteType,
                      rat,
                      recipe,
                    }),
                  { success: 'New-site rollout completed', then: runs.reload }
                )
              }
            >
              Start rollout
            </Button>
          </Stack>
        </Section>
      )}
      <Section title="Rollout runs" noPad>
        <Box sx={{ p: 2 }}>
          <DataTable
            rows={runs.data}
            loading={runs.loading}
            rowKey={(r: any) => r.id}
            onRowClick={(r: any) => setSel(r.id)}
            selectedKey={sel ?? undefined}
            columns={[
              {
                key: 'site',
                header: 'Site',
                value: (r: any) =>
                  r.report?.siteName ?? r.population?.sites?.[0] ?? '-',
              },
              {
                key: 'cells',
                header: 'Cells',
                value: (r: any) => (r.report?.cellIds ?? []).join(', '),
              },
              { key: 'rat', header: 'RAT', width: 70 },
              { key: 'module', header: 'Recipe' },
              {
                key: 'status',
                header: 'Status',
                render: (r: any) => <StatusChip status={r.status} />,
              },
              {
                key: 'dur',
                header: 'Duration',
                value: (r: any) =>
                  `${Math.round((r.report?.totalSeconds ?? 0) / 60)} min`,
              },
              {
                key: 'last',
                header: 'Run',
                value: (r: any) => (r.lastRunAt ? ago(r.lastRunAt) : '-'),
              },
            ]}
          />
        </Box>
      </Section>
      {detail && (
        <Section
          title={`Rollout report - ${
            detail.report?.siteName ?? detail.population?.sites?.[0]
          }`}
          subtitle={`${detail.module}; ${detail.report?.cells} cells; ${detail.report?.provisioningReport?.applied} parameter changes applied, ${detail.report?.provisioningReport?.rolledBack} rolled back`}
        >
          {(detail.iterations as any[]).map((s, i) => (
            <Stack
              key={s.key}
              direction="row"
              spacing={1.5}
              alignItems="center"
              sx={{ py: 0.75 }}
            >
              <Chip
                size="small"
                label={i + 1}
                sx={{
                  fontWeight: 800,
                  bgcolor: alpha(palette[i], 0.15),
                  color: palette[i],
                }}
              />
              <StatusChip status={s.status} />
              <Typography
                variant="body2"
                fontWeight={700}
                sx={{ minWidth: 220 }}
              >
                {s.label}
              </Typography>
              <Typography
                variant="body2"
                color="text.secondary"
                sx={{ flex: 1 }}
              >
                {s.detail}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {Math.round(s.durationSeconds / 60)} min
              </Typography>
            </Stack>
          ))}
        </Section>
      )}
    </Stack>
  );
}
