import Psychology from '@mui/icons-material/Psychology';
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Drawer,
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
import { alpha } from '@mui/material/styles';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '../../api/client';
import { useAction, useApi } from '../../api/hooks';
import { useAuth } from '../../auth/AuthContext';
import { Donut, HBars } from '../../components/Charts';
import { DataTable } from '../../components/DataTable';
import { JsonView } from '../../components/JsonViewer';
import { LifecycleStepper } from '../../components/LifecycleStepper';
import { StatusChip } from '../../components/StatusChip';
import {
  ErrorBox,
  Hint,
  KV,
  PageHeader,
  Section,
  Stat,
  SyntheticBadge,
  ago,
  fmtTime,
  title,
} from '../../components/ui';
import { brand } from '../../theme';

const TABS = [
  { key: 'overview', label: 'Overview' },
  { key: 'servers', label: 'MCP servers' },
  { key: 'gateway', label: 'Gateway' },
  { key: 'agents', label: 'Agents and access' },
  { key: 'chains', label: 'Chained actions' },
  { key: 'connectors', label: 'Connectors and admission' },
  { key: 'knowledge', label: 'Skills and knowledge' },
  { key: 'guardrails', label: 'Guardrails' },
];

export default function HarnessPage() {
  const { tab = 'overview' } = useParams();
  const nav = useNavigate();
  const current = TABS.some((t) => t.key === tab) ? tab : 'overview';
  return (
    <>
      <PageHeader
        title="AI Harness"
        subtitle="The SMO-agnostic layer between AI agents and the network: MCP servers, a deny-by-default gateway, role-scoped access, chained-action safeguards, SMO connectors, skills and memory. AI use cases are generated and governed here."
        icon={<Psychology />}
        actions={<SyntheticBadge label="Rule-based planner, no LLM" />}
      />
      <Tabs
        value={current}
        onChange={(_, v) =>
          nav(v === 'overview' ? '/harness' : `/harness/${v}`)
        }
        variant="scrollable"
        scrollButtons="auto"
        sx={{ mb: 2.5 }}
      >
        {TABS.map((t) => (
          <Tab key={t.key} value={t.key} label={t.label} />
        ))}
      </Tabs>
      {current === 'overview' && <Overview />}
      {current === 'servers' && <Servers />}
      {current === 'gateway' && <Gateway />}
      {current === 'agents' && <Agents />}
      {current === 'chains' && <Chains />}
      {current === 'connectors' && <Connectors />}
      {current === 'knowledge' && <Knowledge />}
      {current === 'guardrails' && <Guardrails />}
    </>
  );
}

function Overview() {
  const nav = useNavigate();
  const o = useApi<any>('/smo/harness/overview', { poll: 15000 });
  const cat = useApi<any>('/smo/harness/catalog');
  const d = o.data;
  return (
    <Stack spacing={2.5}>
      <ErrorBox error={o.error} onRetry={o.reload} />
      <Grid container spacing={2.5}>
        {[
          [
            'MCP servers deployed',
            d ? `${d.servers.deployed} / ${d.servers.total}` : '-',
          ],
          ['Active agents', d?.activeAgents],
          ['Gateway calls (24 h)', d?.calls24h],
          ['Pending approvals', d?.pendingApprovals],
          ['Memory entries', d?.memoryEntries],
        ].map(([k, v]) => (
          <Grid item xs={6} md={2.4} key={String(k)}>
            <Section dense>
              <Stat
                label={String(k)}
                value={(v as any) ?? '-'}
                color={
                  k === 'Pending approvals' && d?.pendingApprovals
                    ? brand.orange
                    : undefined
                }
              />
            </Section>
          </Grid>
        ))}
      </Grid>
      <Grid container spacing={2.5}>
        <Grid item xs={12} md={5}>
          <Section title="Gateway decisions (24 h)">
            <Stack direction="row" spacing={3} alignItems="center">
              <Donut
                data={[
                  {
                    label: 'allowed',
                    value: d?.decisions24h.ALLOWED ?? 0,
                    color: brand.green,
                  },
                  {
                    label: 'denied',
                    value: d?.decisions24h.DENIED ?? 0,
                    color: brand.red,
                  },
                  {
                    label: 'awaiting approval',
                    value: d?.decisions24h.PENDING_APPROVAL ?? 0,
                    color: brand.orange,
                  },
                ]}
                center={{ top: d?.calls24h ?? 0, bottom: 'calls' }}
              />
              <Typography variant="body2" color="text.secondary">
                Every agent call passes five controls: identity, scope, access
                level, rate and content checks. Anything not explicitly granted
                is denied.
              </Typography>
            </Stack>
          </Section>
        </Grid>
        <Grid item xs={12} md={7}>
          <Section
            title="How AI use cases flow through the harness"
            subtitle="Four data flows between producers and consumers"
          >
            <Stack spacing={1}>
              {(cat.data?.flows ?? []).map((f: any) => (
                <Stack
                  key={f.n}
                  direction="row"
                  spacing={1.5}
                  alignItems="center"
                >
                  <Chip size="small" label={f.n} color="primary" />
                  <Typography
                    variant="body2"
                    sx={{ fontWeight: 700, minWidth: 190 }}
                  >
                    {f.name}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {f.producer} &rarr; {f.consumer}
                  </Typography>
                </Stack>
              ))}
            </Stack>
            <Button
              size="small"
              sx={{ mt: 1.5 }}
              onClick={() => nav('/use-cases')}
            >
              Generate an AI use case
            </Button>
          </Section>
        </Grid>
      </Grid>
      <Section
        title="SMO connectors"
        subtitle="Pattern A: the SMO exposes MCP; B: REST adapter; C: R1 bridge"
      >
        <Grid container spacing={2}>
          {(d?.connectors ?? []).map((c: any) => (
            <Grid item xs={12} md={4} key={c.id}>
              <Box
                sx={{
                  p: 1.5,
                  borderRadius: 2,
                  border: (t) => `1px solid ${t.palette.divider}`,
                }}
              >
                <Stack direction="row" justifyContent="space-between">
                  <Typography variant="subtitle2">{c.name}</Typography>
                  <StatusChip status={c.status} />
                </Stack>
                <Typography variant="caption" color="text.secondary">
                  Pattern {c.pattern} · stage {c.stage} of 5
                </Typography>
              </Box>
            </Grid>
          ))}
        </Grid>
      </Section>
      {d?.plannerMode && (
        <Hint severity="warning" title="Planner mode">
          {d.plannerMode === 'RULE_BASED_SIMULATED'
            ? 'Plans, risk scores and KPI forecasts are produced by deterministic rules over synthetic data. No external language model or AI service is called.'
            : d.plannerMode}
        </Hint>
      )}
    </Stack>
  );
}

function Servers() {
  const { canWrite } = useAuth();
  const { run, busy } = useAction();
  const servers = useApi<any[]>('/smo/harness/servers', { poll: 20000 });
  const [sel, setSel] = useState<any | null>(null);
  const [reg, setReg] = useState(false);
  const [f, setF] = useState({
    name: '',
    displayName: '',
    contextGroup: 'RAN',
    endpoint: 'https://mcp.vendor.example',
    version: '1.0.0',
    owner: 'Third party',
    description: '',
  });
  const act = (name: string, a: string) =>
    run(a, () => api.post(`/smo/harness/servers/${name}/${a}`), {
      success: `Server ${a} done`,
      then: servers.reload,
    });
  return (
    <Stack spacing={2.5}>
      <ErrorBox error={servers.error} onRetry={servers.reload} />
      <Section noPad>
        <Box sx={{ p: 2 }}>
          <DataTable
            rows={servers.data}
            loading={servers.loading}
            rowKey={(r) => r.id}
            onRowClick={setSel}
            toolbar={
              canWrite ? (
                <Button variant="contained" onClick={() => setReg(true)}>
                  Register third-party server
                </Button>
              ) : undefined
            }
            columns={[
              { key: 'displayName', header: 'Server' },
              { key: 'contextGroup', header: 'Context' },
              { key: 'location', header: 'Location' },
              {
                key: 'sourceKind',
                header: 'Source',
                value: (r) => title(r.sourceKind),
              },
              {
                key: 'lifecycle',
                header: 'Lifecycle',
                render: (r) => <StatusChip status={r.lifecycle} />,
              },
              {
                key: 'health',
                header: 'Health',
                render: (r) => <StatusChip status={r.health} />,
              },
              {
                key: 'tools',
                header: 'Tools',
                value: (r) => (r.tools as any[]).length,
                align: 'right',
              },
              { key: 'callCount', header: 'Calls', align: 'right' },
              { key: 'avgLatencyMs', header: 'Avg ms', align: 'right' },
            ]}
          />
        </Box>
      </Section>
      <Drawer
        anchor="right"
        open={!!sel}
        onClose={() => setSel(null)}
        PaperProps={{ sx: { width: { xs: '100%', sm: 560 }, p: 3 } }}
      >
        {sel && (
          <Stack spacing={2.5}>
            <Stack direction="row" justifyContent="space-between">
              <Typography variant="h6">{sel.displayName}</Typography>
              <StatusChip status={sel.lifecycle} size="medium" />
            </Stack>
            <Typography variant="body2" color="text.secondary">
              {sel.description}
            </Typography>
            <KV
              cols={2}
              items={[
                ['Name', sel.name],
                ['Version', sel.version],
                ['Transport', sel.transport],
                ['Owner', sel.owner],
                ['Produces flow', sel.producesFlow],
                ['Endpoint', sel.endpoint ?? 'in-process'],
              ]}
            />
            {canWrite && sel.sourceKind === 'THIRD_PARTY' && (
              <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                {['validate', 'approve', 'deploy', 'retire'].map((a) => (
                  <Button
                    key={a}
                    size="small"
                    variant="outlined"
                    disabled={busy !== null}
                    onClick={() => act(sel.name, a).then(() => setSel(null))}
                  >
                    {title(a)}
                  </Button>
                ))}
                <Button
                  size="small"
                  disabled={busy !== null}
                  onClick={() =>
                    run(
                      'disc',
                      () =>
                        api.post(`/smo/harness/servers/${sel.name}/discover`),
                      { success: 'Tools discovered', then: servers.reload }
                    )
                  }
                >
                  Discover tools
                </Button>
              </Stack>
            )}
            <Section title="Tools" dense>
              {(sel.tools as any[]).map((t) => (
                <Box key={t.name} sx={{ py: 0.75 }}>
                  <Stack direction="row" spacing={1} alignItems="center">
                    <Typography
                      variant="body2"
                      sx={{
                        fontFamily: 'ui-monospace, monospace',
                        fontWeight: 700,
                      }}
                    >
                      {t.name}
                    </Typography>
                    <Chip
                      size="small"
                      label={t.access}
                      color={t.access === 'READ' ? 'default' : 'warning'}
                      variant="outlined"
                    />
                  </Stack>
                  <Typography variant="caption" color="text.secondary">
                    {t.description}
                  </Typography>
                </Box>
              ))}
            </Section>
            <Section title="Resources and prompts" dense>
              <JsonView
                value={{ resources: sel.resources, prompts: sel.prompts }}
                maxHeight={200}
              />
            </Section>
          </Stack>
        )}
      </Drawer>
      <Dialog open={reg} onClose={() => setReg(false)} fullWidth maxWidth="sm">
        <DialogTitle>Register a third-party MCP server</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <Hint severity="warning">
              A new server starts in the Register stage and stays denied until
              it is validated, approved and deployed.
            </Hint>
            <TextField
              size="small"
              label="Name (lowercase, hyphens)"
              value={f.name}
              onChange={(e) => setF({ ...f, name: e.target.value })}
            />
            <TextField
              size="small"
              label="Display name"
              value={f.displayName}
              onChange={(e) => setF({ ...f, displayName: e.target.value })}
            />
            <TextField
              size="small"
              label="HTTPS endpoint"
              value={f.endpoint}
              onChange={(e) => setF({ ...f, endpoint: e.target.value })}
            />
            <TextField
              size="small"
              label="Owner"
              value={f.owner}
              onChange={(e) => setF({ ...f, owner: e.target.value })}
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setReg(false)}>Cancel</Button>
          <Button
            variant="contained"
            disabled={
              busy !== null || f.name.length < 3 || f.displayName.length < 3
            }
            onClick={() =>
              run(
                'reg',
                () => api.post('/smo/harness/servers', { ...f, tools: [] }),
                {
                  success: 'Server registered',
                  then: () => {
                    setReg(false);
                    servers.reload();
                  },
                }
              )
            }
          >
            Register
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}

function Gateway() {
  const { canWrite } = useAuth();
  const { run, busy } = useAction();
  const stats = useApi<any>('/smo/harness/gateway/stats', { poll: 10000 });
  const calls = useApi<any[]>('/smo/harness/gateway/calls', { poll: 10000 });
  const agents = useApi<any[]>('/smo/harness/agents');
  const servers = useApi<any[]>('/smo/harness/servers');
  const [t, setT] = useState({ agent: '', server: '', tool: '', args: '{}' });
  const [res, setRes] = useState<any | null>(null);
  const srv = (servers.data ?? []).find((s) => s.name === t.server);
  const call = async () => {
    let args: unknown;
    try {
      args = JSON.parse(t.args || '{}');
    } catch {
      return;
    }
    const r = await run(
      'call',
      () =>
        api.post<any>('/smo/harness/gateway/call', {
          agentName: t.agent,
          serverName: t.server,
          toolName: t.tool,
          args,
        }),
      {
        then: () => {
          calls.reload();
          stats.reload();
        },
      }
    );
    if (r) setRes(r);
  };
  return (
    <Stack spacing={2.5}>
      <ErrorBox
        error={stats.error ?? calls.error}
        onRetry={() => {
          stats.reload();
          calls.reload();
        }}
      />
      <Grid container spacing={2.5}>
        <Grid item xs={12} md={5}>
          <Section title="Calls by server">
            <HBars
              data={Object.entries(stats.data?.byServer ?? {}).map(
                ([label, value]) => ({ label, value: value as number })
              )}
            />
          </Section>
        </Grid>
        <Grid item xs={12} md={7}>
          <Section
            title="Try a call"
            subtitle="Send a tool call as an agent and see which controls allow or deny it"
          >
            <Grid container spacing={1.5}>
              <Grid item xs={12} sm={4}>
                <TextField
                  fullWidth
                  select
                  size="small"
                  label="Agent"
                  value={t.agent}
                  onChange={(e) => setT({ ...t, agent: e.target.value })}
                >
                  {(agents.data ?? []).map((a) => (
                    <MenuItem key={a.id} value={a.name}>
                      {a.name}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
              <Grid item xs={12} sm={4}>
                <TextField
                  fullWidth
                  select
                  size="small"
                  label="MCP server"
                  value={t.server}
                  onChange={(e) =>
                    setT({ ...t, server: e.target.value, tool: '' })
                  }
                >
                  {(servers.data ?? []).map((s) => (
                    <MenuItem key={s.id} value={s.name}>
                      {s.displayName}
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
              <Grid item xs={12} sm={4}>
                <TextField
                  fullWidth
                  select
                  size="small"
                  label="Tool"
                  value={t.tool}
                  onChange={(e) => setT({ ...t, tool: e.target.value })}
                  disabled={!srv}
                >
                  {((srv?.tools ?? []) as any[]).map((x) => (
                    <MenuItem key={x.name} value={x.name}>
                      {x.name} ({x.access})
                    </MenuItem>
                  ))}
                </TextField>
              </Grid>
              <Grid item xs={12}>
                <TextField
                  fullWidth
                  multiline
                  minRows={2}
                  size="small"
                  label="Arguments (JSON)"
                  value={t.args}
                  onChange={(e) => setT({ ...t, args: e.target.value })}
                  InputProps={{
                    sx: { fontFamily: 'ui-monospace, monospace', fontSize: 13 },
                  }}
                />
              </Grid>
            </Grid>
            <Button
              sx={{ mt: 1.5 }}
              variant="contained"
              disabled={
                !canWrite || busy !== null || !t.agent || !t.server || !t.tool
              }
              onClick={call}
            >
              Send call
            </Button>
            {res && (
              <Alert
                severity={
                  res.decision === 'ALLOWED'
                    ? 'success'
                    : res.decision === 'DENIED'
                    ? 'error'
                    : 'warning'
                }
                sx={{ mt: 1.5 }}
              >
                <b>{res.decision}</b>
                {res.reason ? `: ${res.reason}` : ''}
                <Box component="ul" sx={{ m: 0, mt: 0.5, pl: 2 }}>
                  {(res.controls ?? []).map((c: any) => (
                    <li key={c.key}>
                      {c.name}: {c.status}
                    </li>
                  ))}
                </Box>
              </Alert>
            )}
          </Section>
        </Grid>
      </Grid>
      <Section title="Recent gateway calls" noPad>
        <Box sx={{ p: 2 }}>
          <DataTable
            rows={calls.data}
            loading={calls.loading}
            rowKey={(r) => r.id}
            defaultSort={{ key: 'createdAt', dir: 'desc' }}
            pageSize={8}
            columns={[
              {
                key: 'createdAt',
                header: 'Time',
                render: (r) => ago(r.createdAt),
              },
              { key: 'agentName', header: 'Agent' },
              { key: 'serverName', header: 'Server' },
              { key: 'toolName', header: 'Tool', mono: true },
              { key: 'accessType', header: 'Access' },
              {
                key: 'decision',
                header: 'Decision',
                render: (r) => (
                  <StatusChip
                    status={r.decision}
                    tone={
                      r.decision === 'ALLOWED'
                        ? 'good'
                        : r.decision === 'DENIED'
                        ? 'bad'
                        : 'warn'
                    }
                  />
                ),
              },
              { key: 'reason', header: 'Reason' },
              { key: 'latencyMs', header: 'ms', align: 'right' },
            ]}
          />
        </Box>
      </Section>
    </Stack>
  );
}

function Agents() {
  const { canWrite } = useAuth();
  const { run, busy } = useAction();
  const agents = useApi<any[]>('/smo/harness/agents', { poll: 20000 });
  const matrix = useApi<any>('/smo/harness/access-matrix');
  const [reg, setReg] = useState(false);
  const [f, setF] = useState({
    name: '',
    agentType: 'THIRD_PARTY_RAPP',
    owner: 'Third party',
    description: '',
  });
  const lv = matrix.data?.levelLabels ?? {};
  return (
    <Stack spacing={2.5}>
      <ErrorBox
        error={agents.error ?? matrix.error}
        onRetry={() => {
          agents.reload();
          matrix.reload();
        }}
      />
      <Section
        title="Agents"
        subtitle="rApps and services that call MCP servers through the gateway"
        noPad
      >
        <Box sx={{ p: 2 }}>
          <DataTable
            rows={agents.data}
            loading={agents.loading}
            rowKey={(r) => r.id}
            toolbar={
              canWrite ? (
                <Button variant="contained" onClick={() => setReg(true)}>
                  Register agent
                </Button>
              ) : undefined
            }
            columns={[
              { key: 'name', header: 'Agent' },
              {
                key: 'agentType',
                header: 'Type',
                value: (r) => title(r.agentType),
              },
              { key: 'owner', header: 'Owner' },
              {
                key: 'status',
                header: 'Status',
                render: (r) => <StatusChip status={r.status} />,
              },
              { key: 'rateLimitPerMin', header: 'Rate / min', align: 'right' },
              { key: 'callCount', header: 'Calls', align: 'right' },
              {
                key: 'lastCallAt',
                header: 'Last call',
                render: (r) => (r.lastCallAt ? ago(r.lastCallAt) : '-'),
              },
              {
                key: 'act',
                header: '',
                sortable: false,
                render: (r) =>
                  canWrite ? (
                    <Button
                      size="small"
                      color={r.status === 'ACTIVE' ? 'warning' : 'primary'}
                      disabled={busy !== null}
                      onClick={() =>
                        run(
                          's',
                          () =>
                            api.post(
                              `/smo/harness/agents/${r.id}/${
                                r.status === 'ACTIVE' ? 'suspend' : 'activate'
                              }`
                            ),
                          { success: 'Agent updated', then: agents.reload }
                        )
                      }
                    >
                      {r.status === 'ACTIVE' ? 'Suspend' : 'Activate'}
                    </Button>
                  ) : null,
              },
            ]}
          />
        </Box>
      </Section>
      <Section
        title="Access matrix"
        subtitle={
          matrix.data?.denyByDefault
            ? 'Deny by default: a server not listed for an agent type is not reachable'
            : ''
        }
        noPad
      >
        <Box sx={{ p: 2 }}>
          <DataTable
            rows={matrix.data?.matrix as any[] | undefined}
            loading={matrix.loading}
            rowKey={(r) => r.server}
            searchable={false}
            columns={[
              { key: 'server', header: 'MCP server' },
              {
                key: 'hclTechRapp',
                header: 'HCLTech rApp',
                render: (r) => (
                  <Chip
                    size="small"
                    label={lv[r.hclTechRapp] ?? r.hclTechRapp}
                    color={r.hclTechRapp === 'NONE' ? 'default' : 'primary'}
                    variant="outlined"
                  />
                ),
              },
              {
                key: 'thirdPartyRapp',
                header: 'Third-party rApp',
                render: (r) => (
                  <Chip
                    size="small"
                    label={lv[r.thirdPartyRapp] ?? r.thirdPartyRapp}
                    color={
                      r.thirdPartyRapp === 'NONE' ? 'default' : 'secondary'
                    }
                    variant="outlined"
                  />
                ),
              },
            ]}
          />
        </Box>
      </Section>
      <Dialog open={reg} onClose={() => setReg(false)} fullWidth maxWidth="xs">
        <DialogTitle>Register an agent</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <TextField
              size="small"
              label="Name (lowercase, hyphens)"
              value={f.name}
              onChange={(e) => setF({ ...f, name: e.target.value })}
            />
            <TextField
              select
              size="small"
              label="Type"
              value={f.agentType}
              onChange={(e) => setF({ ...f, agentType: e.target.value })}
            >
              <MenuItem value="THIRD_PARTY_RAPP">Third-party rApp</MenuItem>
              <MenuItem value="HCLTECH_RAPP">HCLTech rApp</MenuItem>
              <MenuItem value="INTERNAL">Internal</MenuItem>
            </TextField>
            <TextField
              size="small"
              label="Owner"
              value={f.owner}
              onChange={(e) => setF({ ...f, owner: e.target.value })}
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setReg(false)}>Cancel</Button>
          <Button
            variant="contained"
            disabled={busy !== null || !/^[a-z0-9][a-z0-9-]{2,}$/.test(f.name)}
            onClick={() =>
              run('r', () => api.post('/smo/harness/agents', f), {
                success: 'Agent registered',
                then: () => {
                  setReg(false);
                  agents.reload();
                },
              })
            }
          >
            Register
          </Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}

function Chains() {
  const { canWrite } = useAuth();
  const { run, busy } = useAction();
  const chains = useApi<any[]>('/smo/harness/chains', { poll: 8000 });
  const cat = useApi<any>('/smo/harness/catalog');
  const [sel, setSel] = useState<string | null>(null);
  const detail = (chains.data ?? []).find((c) => c.id === sel);
  const [breach, setBreach] = useState(false);
  const act = (a: string, body?: unknown) =>
    run(a, () => api.post(`/smo/harness/chains/${sel}/${a}`, body), {
      success: `Chain ${a} done`,
      then: chains.reload,
    });
  return (
    <Stack spacing={2.5}>
      <ErrorBox error={chains.error} onRetry={chains.reload} />
      <Hint>
        Every AI-proposed change runs through ten safeguards in order: scope,
        guardrails, conflict check, digital-twin trust gate, human approval,
        execution through the O1 transaction, KPI watch and automatic rollback.
      </Hint>
      <Section title="Chained actions" noPad>
        <Box sx={{ p: 2 }}>
          <DataTable
            rows={chains.data}
            loading={chains.loading}
            rowKey={(r) => r.id}
            onRowClick={(r) => setSel(r.id)}
            selectedKey={sel}
            defaultSort={{ key: 'createdAt', dir: 'desc' }}
            pageSize={8}
            columns={[
              { key: 'name', header: 'Chain' },
              { key: 'agentName', header: 'Agent' },
              { key: 'goal', header: 'Goal' },
              {
                key: 'changes',
                header: 'Changes',
                value: (r) => (r.changes as any[]).length,
                align: 'right',
              },
              {
                key: 'status',
                header: 'Status',
                render: (r) => (
                  <StatusChip
                    status={r.status}
                    tone={
                      r.status === 'AWAITING_APPROVAL'
                        ? 'warn'
                        : r.status === 'COMPLETED'
                        ? 'good'
                        : r.status === 'ROLLED_BACK' || r.status === 'BLOCKED'
                        ? 'bad'
                        : undefined
                    }
                  />
                ),
              },
              {
                key: 'riskScore',
                header: 'Risk',
                align: 'right',
                render: (r) => (r.riskScore ?? 0).toFixed(2),
              },
              {
                key: 'createdAt',
                header: 'Created',
                render: (r) => ago(r.createdAt),
              },
            ]}
          />
        </Box>
      </Section>
      <Drawer
        anchor="right"
        open={!!detail}
        onClose={() => setSel(null)}
        PaperProps={{ sx: { width: { xs: '100%', sm: 580 }, p: 3 } }}
      >
        {detail && (
          <Stack spacing={2}>
            <Stack direction="row" justifyContent="space-between">
              <Typography variant="h6">{detail.name}</Typography>
              <StatusChip status={detail.status} size="medium" />
            </Stack>
            <KV
              cols={2}
              items={[
                ['Agent', detail.agentName],
                ['Goal', detail.goal],
                ['Requested by', detail.requestedBy],
                ['Approved by', detail.approvedBy ?? '-'],
                ['Risk score', (detail.riskScore ?? 0).toFixed(2)],
                ['Blocked at step', detail.blockedAtStep ?? '-'],
              ]}
            />
            <Section title="Safeguard steps" dense>
              <Stack spacing={0.75}>
                {(detail.steps as any[]).map((s) => (
                  <Stack
                    key={s.n}
                    direction="row"
                    spacing={1.25}
                    alignItems="flex-start"
                  >
                    <Box
                      sx={{
                        width: 24,
                        height: 24,
                        borderRadius: '50%',
                        display: 'grid',
                        placeItems: 'center',
                        fontSize: 12,
                        fontWeight: 800,
                        flexShrink: 0,
                        bgcolor: alpha(
                          s.status === 'PASSED' || s.status === 'DONE'
                            ? brand.green
                            : s.status === 'FAILED' || s.status === 'BLOCKED'
                            ? brand.red
                            : brand.orange,
                          0.18
                        ),
                      }}
                    >
                      {s.n}
                    </Box>
                    <Box>
                      <Typography variant="body2" sx={{ fontWeight: 700 }}>
                        {s.name} <StatusChip status={s.status} />
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {s.message}
                      </Typography>
                    </Box>
                  </Stack>
                ))}
              </Stack>
            </Section>
            <Section title="Proposed changes" dense>
              <JsonView value={detail.changes} maxHeight={200} />
            </Section>
            {canWrite && detail.status === 'AWAITING_APPROVAL' && (
              <Stack spacing={1}>
                <FormControlLabel
                  control={
                    <Switch
                      checked={breach}
                      onChange={(e) => setBreach(e.target.checked)}
                    />
                  }
                  label="Simulate a KPI breach after execution (shows automatic rollback)"
                />
                <Stack direction="row" spacing={1}>
                  <Button
                    variant="contained"
                    disabled={busy !== null}
                    onClick={() => act('approve', { simulateBreach: breach })}
                  >
                    Approve and execute
                  </Button>
                  <Button
                    color="warning"
                    disabled={busy !== null}
                    onClick={() =>
                      act('reject', { reason: 'Rejected by operator' })
                    }
                  >
                    Reject
                  </Button>
                </Stack>
              </Stack>
            )}
            {canWrite &&
              ['AWAITING_APPROVAL', 'RUNNING'].includes(detail.status) && (
                <Button
                  color="error"
                  disabled={busy !== null}
                  onClick={() => act('stop')}
                >
                  Stop chain
                </Button>
              )}
          </Stack>
        )}
      </Drawer>
      <Section title="The ten safeguards" dense>
        <Stack direction="row" flexWrap="wrap" useFlexGap spacing={0.75}>
          {(cat.data?.chainSteps ?? []).map((s: any) => (
            <Chip
              key={s.n}
              size="small"
              label={`${s.n}. ${s.name}`}
              variant="outlined"
            />
          ))}
        </Stack>
      </Section>
    </Stack>
  );
}

function Connectors() {
  const { canWrite } = useAuth();
  const { run, busy } = useAction();
  const con = useApi<any[]>('/smo/harness/connectors', { poll: 15000 });
  const adm = useApi<any[]>('/smo/harness/admissions', { poll: 15000 });
  const refresh = () => {
    con.reload();
    adm.reload();
  };
  return (
    <Stack spacing={2.5}>
      <ErrorBox error={con.error ?? adm.error} onRetry={refresh} />
      <Typography
        variant="overline"
        sx={{ fontWeight: 800, color: 'text.secondary' }}
      >
        SMO connectors
      </Typography>
      <Grid container spacing={2.5}>
        {(con.data ?? []).map((c) => (
          <Grid item xs={12} lg={6} key={c.id}>
            <Section
              title={c.name}
              subtitle={`${c.vendor} · pattern ${c.pattern} · ${c.apiStyle}`}
              actions={<StatusChip status={c.status} />}
            >
              <LifecycleStepper
                phases={(c.stageStates as any[]).map((s) => ({
                  key: s.key,
                  label: s.name,
                  hint: s.detail,
                }))}
                active={c.stage}
                compact
              />
              <Stack
                direction="row"
                spacing={1}
                alignItems="center"
                sx={{ mt: 1.5 }}
              >
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ flex: 1 }}
                >
                  Ontology coverage {c.ontologyCoverage?.percent ?? 0}% ·{' '}
                  {c.ingest?.recordsPerMin ?? 0} records per minute
                </Typography>
                {canWrite && c.stage < 5 && (
                  <Button
                    size="small"
                    variant="contained"
                    disabled={busy !== null}
                    onClick={() =>
                      run(
                        'adv',
                        () =>
                          api.post(`/smo/harness/connectors/${c.id}/advance`),
                        { success: 'Connector advanced', then: refresh }
                      )
                    }
                  >
                    Advance stage
                  </Button>
                )}
              </Stack>
            </Section>
          </Grid>
        ))}
      </Grid>
      <Typography
        variant="overline"
        sx={{ fontWeight: 800, color: 'text.secondary' }}
      >
        rApp admission pipelines
      </Typography>
      <Section noPad>
        <Box sx={{ p: 2 }}>
          <DataTable
            rows={adm.data}
            loading={adm.loading}
            rowKey={(r) => r.id}
            empty={{ title: 'No admissions' }}
            columns={[
              { key: 'rappName', header: 'rApp' },
              { key: 'vendor', header: 'Vendor' },
              {
                key: 'direction',
                header: 'Direction',
                value: (r) => title(r.direction),
              },
              { key: 'goal', header: 'Goal' },
              {
                key: 'stage',
                header: 'Stage',
                render: (r) => `${r.stage} / ${(r.stages as any[]).length}`,
              },
              {
                key: 'status',
                header: 'Status',
                render: (r) => <StatusChip status={r.status} />,
              },
              {
                key: 'act',
                header: '',
                sortable: false,
                render: (r) =>
                  canWrite &&
                  !['DEPLOYED', 'REJECTED', 'RETIRED'].includes(r.status) ? (
                    <Stack direction="row" spacing={0.5}>
                      {r.status === 'AWAITING_APPROVAL' ? (
                        <>
                          <Button
                            size="small"
                            variant="contained"
                            disabled={busy !== null}
                            onClick={() =>
                              run(
                                'ap',
                                () =>
                                  api.post(
                                    `/smo/harness/admissions/${r.id}/approve`
                                  ),
                                { success: 'Approved', then: refresh }
                              )
                            }
                          >
                            Approve
                          </Button>
                          <Button
                            size="small"
                            color="warning"
                            disabled={busy !== null}
                            onClick={() =>
                              run(
                                'rj',
                                () =>
                                  api.post(
                                    `/smo/harness/admissions/${r.id}/reject`
                                  ),
                                { success: 'Rejected', then: refresh }
                              )
                            }
                          >
                            Reject
                          </Button>
                        </>
                      ) : (
                        <Button
                          size="small"
                          disabled={busy !== null}
                          onClick={() =>
                            run(
                              'ad',
                              () =>
                                api.post(
                                  `/smo/harness/admissions/${r.id}/advance`
                                ),
                              { success: 'Stage advanced', then: refresh }
                            )
                          }
                        >
                          Advance
                        </Button>
                      )}
                    </Stack>
                  ) : r.status === 'DEPLOYED' && canWrite ? (
                    <Button
                      size="small"
                      color="warning"
                      onClick={() =>
                        run(
                          'rt',
                          () =>
                            api.post(`/smo/harness/admissions/${r.id}/retire`),
                          { success: 'Retired', then: refresh }
                        )
                      }
                    >
                      Retire
                    </Button>
                  ) : null,
              },
            ]}
          />
        </Box>
      </Section>
    </Stack>
  );
}

function Knowledge() {
  const { canWrite } = useAuth();
  const { run, busy } = useAction();
  const skills = useApi<any[]>('/smo/harness/skills');
  const onto = useApi<any[]>('/smo/harness/ontology');
  const know = useApi<any[]>('/smo/harness/knowledge');
  const mem = useApi<any[]>('/smo/harness/memory');
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<any | null>(null);
  const [skill, setSkill] = useState<any | null>(null);
  return (
    <Stack spacing={2.5}>
      <ErrorBox
        error={skills.error ?? onto.error ?? know.error ?? mem.error}
        onRetry={() => {
          skills.reload();
          know.reload();
          mem.reload();
          onto.reload();
        }}
      />
      <Section
        title="Ask the knowledge base"
        subtitle="Simulated retrieval: keyword scoring over knowledge sources, skills, ontology and memory"
      >
        <Stack direction="row" spacing={1}>
          <TextField
            fullWidth
            size="small"
            placeholder="for example: energy saving at night"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) =>
              e.key === 'Enter' &&
              q.length > 2 &&
              run('rag', () =>
                api.post('/smo/harness/rag/query', { query: q })
              ).then((r) => r && setHits(r))
            }
          />
          <Button
            variant="contained"
            disabled={busy !== null || q.length < 3}
            onClick={() =>
              run('rag', () =>
                api.post('/smo/harness/rag/query', { query: q })
              ).then((r) => r && setHits(r))
            }
          >
            Search
          </Button>
        </Stack>
        {hits && (
          <Box sx={{ mt: 1.5 }}>
            <Typography variant="caption" color="text.secondary">
              {hits.note}
            </Typography>
            {hits.hits.length === 0 ? (
              <Typography variant="body2" sx={{ mt: 1 }}>
                No match.
              </Typography>
            ) : (
              hits.hits.map((h: any, i: number) => (
                <Stack
                  key={i}
                  direction="row"
                  spacing={1}
                  sx={{ py: 0.5 }}
                  alignItems="center"
                >
                  <Chip size="small" label={h.kind} />
                  <Typography variant="body2" sx={{ fontWeight: 700 }}>
                    {h.title}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    relevance {h.relevance}
                  </Typography>
                </Stack>
              ))
            )}
          </Box>
        )}
      </Section>
      <Section
        title="Skills library"
        subtitle="Reusable, versioned procedures an agent can run (needs the listed MCP servers)"
        noPad
      >
        <Box sx={{ p: 2 }}>
          <DataTable
            rows={skills.data}
            loading={skills.loading}
            rowKey={(r) => r.id}
            onRowClick={setSkill}
            columns={[
              { key: 'name', header: 'Skill' },
              { key: 'category', header: 'Category' },
              { key: 'version', header: 'Version' },
              {
                key: 'requiredServers',
                header: 'Needs',
                value: (r) => (r.requiredServers as string[]).join(', '),
              },
              {
                key: 'status',
                header: 'Status',
                render: (r) => <StatusChip status={r.status} />,
              },
              { key: 'usageCount', header: 'Uses', align: 'right' },
            ]}
          />
        </Box>
      </Section>
      <Grid container spacing={2.5}>
        <Grid item xs={12} lg={6}>
          <Section
            title="Ontology"
            subtitle="Vendor-neutral classes mapped to vendor terms"
            noPad
          >
            <Box sx={{ p: 2 }}>
              <DataTable
                rows={onto.data}
                loading={onto.loading}
                rowKey={(r) => r.id}
                pageSize={6}
                columns={[
                  { key: 'name', header: 'Class' },
                  {
                    key: 'parent',
                    header: 'Parent',
                    value: (r) => r.parent ?? '-',
                  },
                  { key: 'instanceCount', header: 'Instances', align: 'right' },
                ]}
              />
            </Box>
          </Section>
        </Grid>
        <Grid item xs={12} lg={6}>
          <Section title="Knowledge sources" noPad>
            <Box sx={{ p: 2 }}>
              <DataTable
                rows={know.data}
                loading={know.loading}
                rowKey={(r) => r.id}
                pageSize={6}
                columns={[
                  { key: 'name', header: 'Source' },
                  { key: 'sourceType', header: 'Type' },
                  { key: 'chunks', header: 'Chunks', align: 'right' },
                  {
                    key: 'status',
                    header: 'Status',
                    render: (r) => <StatusChip status={r.status} />,
                  },
                  {
                    key: 'act',
                    header: '',
                    sortable: false,
                    render: (r) =>
                      canWrite ? (
                        <Button
                          size="small"
                          disabled={busy !== null}
                          onClick={() =>
                            run(
                              'ri',
                              () =>
                                api.post(
                                  `/smo/harness/knowledge/${r.id}/reindex`
                                ),
                              {
                                success: 'Re-indexed (simulated)',
                                then: know.reload,
                              }
                            )
                          }
                        >
                          Re-index
                        </Button>
                      ) : null,
                  },
                ]}
              />
            </Box>
          </Section>
        </Grid>
      </Grid>
      <Section
        title="Agent memory"
        subtitle="Outcomes the harness remembers and reuses"
        noPad
      >
        <Box sx={{ p: 2 }}>
          <DataTable
            rows={mem.data}
            loading={mem.loading}
            rowKey={(r) => r.id}
            pageSize={6}
            columns={[
              { key: 'kind', header: 'Kind' },
              { key: 'subject', header: 'Subject' },
              { key: 'summary', header: 'Summary' },
              {
                key: 'createdAt',
                header: 'When',
                render: (r) => fmtTime(r.createdAt),
              },
              {
                key: 'act',
                header: '',
                sortable: false,
                render: (r) =>
                  canWrite ? (
                    <Button
                      size="small"
                      color="error"
                      onClick={() =>
                        run(
                          'dm',
                          () => api.del(`/smo/harness/memory/${r.id}`),
                          { success: 'Memory entry deleted', then: mem.reload }
                        )
                      }
                    >
                      Forget
                    </Button>
                  ) : null,
              },
            ]}
          />
        </Box>
      </Section>
      <Dialog
        open={!!skill}
        onClose={() => setSkill(null)}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>
          {skill?.name} v{skill?.version}
        </DialogTitle>
        <DialogContent>
          <Typography variant="body2" sx={{ mb: 1.5 }}>
            {skill?.description}
          </Typography>
          <Typography variant="overline">Steps</Typography>
          <Box component="ol" sx={{ m: 0, pl: 2.5 }}>
            {(skill?.steps ?? []).map((s: string) => (
              <li key={s}>
                <Typography variant="body2">{s}</Typography>
              </li>
            ))}
          </Box>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setSkill(null)}>Close</Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}

function Guardrails() {
  const { isAdmin } = useAuth();
  const { run, busy } = useAction();
  const g = useApi<any>('/smo/harness/settings/guardrails');
  const [f, setF] = useState<any | null>(null);
  const d = f ?? g.data;
  if (!d) return <ErrorBox error={g.error} onRetry={g.reload} />;
  const set = (k: string, v: unknown) => setF({ ...d, [k]: v });
  const kpi = d.kpiGuardrails ?? {};
  const save = () =>
    run(
      's',
      () =>
        api.put('/smo/harness/settings/guardrails', {
          requireHumanApproval: d.requireHumanApproval,
          maxChainSteps: d.maxChainSteps,
          maxCellsPerChange: d.maxCellsPerChange,
          maxChangesPerHour: d.maxChangesPerHour,
          maxChainSeconds: d.maxChainSeconds,
          kpiGuardrails: kpi,
        }),
      {
        success: 'Guardrails saved',
        then: () => {
          setF(null);
          g.reload();
        },
      }
    );
  const num = (k: string, label: string, min: number, max: number) => (
    <Grid item xs={12} sm={6} md={4} key={k}>
      <TextField
        fullWidth
        size="small"
        type="number"
        label={label}
        value={d[k]}
        inputProps={{ min, max }}
        disabled={!isAdmin}
        onChange={(e) => set(k, Number(e.target.value))}
        helperText={`${min} to ${max}`}
      />
    </Grid>
  );
  return (
    <Stack spacing={2.5}>
      <Hint>
        Guardrails apply to every chained action. Deny-by-default and the
        prompt-injection guard are always on and cannot be switched off here.
      </Hint>
      <Section title="Chain limits">
        <Grid container spacing={2}>
          {num('maxChainSteps', 'Maximum chain steps', 1, 10)}
          {num('maxCellsPerChange', 'Maximum cells per change', 1, 500)}
          {num('maxChangesPerHour', 'Maximum changes per hour', 1, 1000)}
          {num('maxChainSeconds', 'Maximum chain duration (s)', 10, 3600)}
          <Grid item xs={12} md={8}>
            <FormControlLabel
              control={
                <Switch
                  checked={!!d.requireHumanApproval}
                  disabled={!isAdmin}
                  onChange={(e) =>
                    set('requireHumanApproval', e.target.checked)
                  }
                />
              }
              label="Require human approval before executing a change"
            />
          </Grid>
        </Grid>
      </Section>
      <Section
        title="KPI watch thresholds (percent)"
        subtitle="After execution, a breach rolls the change back automatically"
      >
        <Grid container spacing={2}>
          {Object.entries(kpi).map(([k, v]) => (
            <Grid item xs={12} sm={4} key={k}>
              <TextField
                fullWidth
                size="small"
                type="number"
                label={title(k.replace(/([A-Z])/g, '_$1'))}
                value={v as number}
                disabled={!isAdmin}
                onChange={(e) =>
                  set('kpiGuardrails', { ...kpi, [k]: Number(e.target.value) })
                }
              />
            </Grid>
          ))}
        </Grid>
      </Section>
      {isAdmin ? (
        <Box>
          <Button
            variant="contained"
            disabled={busy !== null || !f}
            onClick={save}
          >
            Save guardrails
          </Button>
        </Box>
      ) : (
        <Typography variant="caption" color="text.secondary">
          Only an SMO administrator can change guardrails.
        </Typography>
      )}
    </Stack>
  );
}
