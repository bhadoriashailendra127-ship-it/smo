import AutoAwesome from '@mui/icons-material/AutoAwesome';
import {
  Alert,
  Box,
  Button,
  Card,
  CardActionArea,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import { alpha } from '@mui/material/styles';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import { useAction, useApi } from '../api/hooks';
import { useAuth } from '../auth/AuthContext';
import { useConfirm } from '../components/ConfirmDialog';
import { DataTable } from '../components/DataTable';
import { StatusChip } from '../components/StatusChip';
import {
  ErrorBox,
  Hint,
  Loading,
  PageHeader,
  Section,
  SyntheticBadge,
  ago,
  title,
} from '../components/ui';
import { brand } from '../theme';

const TABS = [
  'RAN capability catalogue',
  'AN L4 advanced use cases',
  'Zero-touch and flow use cases',
  'EMS data use cases',
];
const TONE: Record<string, string> = {
  teal: brand.teal,
  violet: brand.violet,
  orange: brand.orange,
};
const KIND_COLOR: Record<string, string> = {
  SON: brand.blue,
  PORTFOLIO: brand.violet,
  TEMPLATE: brand.blueLight,
  FLOW: brand.purple,
  AI: brand.indigo,
  PAGE: brand.slate,
  CUSTOM: brand.slate,
};

function CatalogueItem({
  it,
  depth,
  onAi,
  canWrite,
}: {
  it: any;
  depth: number;
  onAi: (key: string, name: string) => void;
  canWrite: boolean;
}) {
  const nav = useNavigate();
  const go = () => {
    if (it.action.type === 'AI') onAi(it.action.key, it.name);
    else nav(it.action.to);
  };
  const color = KIND_COLOR[it.kind] ?? brand.blue;
  return (
    <>
      <Box
        component="li"
        sx={{ listStyle: 'none', pl: depth * 2.25, py: 0.55 }}
      >
        <Stack direction="row" spacing={0.9} alignItems="flex-start">
          <Box
            sx={{
              width: 6,
              height: 6,
              borderRadius: '50%',
              bgcolor: it.highlight ? brand.blue : 'text.secondary',
              mt: '9px',
              flex: '0 0 auto',
            }}
          />
          <Box sx={{ flex: 1, minWidth: 0 }}>
            <Typography
              component="span"
              onClick={go}
              sx={{
                cursor: 'pointer',
                fontSize: depth === 0 ? 14.5 : 13.5,
                fontWeight: depth === 0 ? 600 : 500,
                color: it.highlight ? brand.blue : 'text.primary',
                '&:hover': { textDecoration: 'underline' },
              }}
            >
              {it.name}
              {it.rats ? (
                <Typography
                  component="span"
                  sx={{
                    fontSize: 'inherit',
                    fontWeight: 400,
                    color: it.highlight ? brand.blue : 'text.secondary',
                  }}
                >
                  {' '}
                  ({it.rats})
                </Typography>
              ) : null}
            </Typography>
            <Chip
              size="small"
              label={it.kindLabel}
              title={it.ref}
              onClick={go}
              disabled={it.action.type === 'AI' && !canWrite}
              sx={{
                ml: 0.75,
                height: 18,
                fontSize: 10.5,
                fontWeight: 700,
                bgcolor: alpha(color, 0.13),
                color,
                cursor: 'pointer',
                verticalAlign: 'middle',
              }}
            />
          </Box>
        </Stack>
      </Box>
      {(it.children ?? []).map((c: any) => (
        <CatalogueItem
          key={c.name}
          it={c}
          depth={depth + 1}
          onAi={onAi}
          canWrite={canWrite}
        />
      ))}
    </>
  );
}

function Catalogue({
  data,
  onAi,
  canWrite,
}: {
  data: any;
  onAi: (key: string, name: string) => void;
  canWrite: boolean;
}) {
  return (
    <Stack spacing={2}>
      <Hint>
        This is the HCLTech RAN automation catalogue. Each capability opens the
        way to build it: a SON feature, an onboarded rApp, a use-case template,
        an orchestration flow, or a console page. The AN L4 advanced (AI-native)
        use cases of the AI harness sit under the column they belong to. Items
        in blue are the 5G and O-Cloud capabilities.
      </Hint>
      <Grid container spacing={2.5}>
        {(data?.groups ?? []).map((g: any) => {
          const c = TONE[g.tone];
          return (
            <Grid item xs={12} lg={4} key={g.key}>
              <Box
                sx={{
                  height: '100%',
                  display: 'flex',
                  flexDirection: 'column',
                }}
              >
                <Box
                  sx={{
                    bgcolor: c,
                    color: '#fff',
                    px: 2,
                    py: 1.4,
                    borderRadius: '8px 8px 0 0',
                  }}
                >
                  <Typography
                    variant="h6"
                    sx={{
                      fontSize: 17,
                      fontWeight: 700,
                      textAlign: 'center',
                      color: '#fff',
                    }}
                  >
                    {g.title}
                  </Typography>
                </Box>
                <Box
                  sx={{
                    border: 2,
                    borderColor: c,
                    borderTop: 0,
                    borderRadius: '0 0 8px 8px',
                    p: 1.5,
                    flex: 1,
                    bgcolor: 'background.paper',
                  }}
                >
                  <Box component="ul" sx={{ m: 0, p: 0 }}>
                    {g.items.map((it: any) => (
                      <CatalogueItem
                        key={it.name}
                        it={it}
                        depth={0}
                        onAi={onAi}
                        canWrite={canWrite}
                      />
                    ))}
                  </Box>
                  {g.advanced.length > 0 && (
                    <Box
                      sx={{
                        mt: 2,
                        p: 1.5,
                        borderRadius: 1.5,
                        bgcolor: alpha(brand.navy, 0.06),
                        border: 1,
                        borderColor: alpha(brand.navy, 0.18),
                      }}
                    >
                      <Stack
                        direction="row"
                        spacing={1}
                        alignItems="center"
                        sx={{ mb: 0.75 }}
                      >
                        <AutoAwesome
                          sx={{ fontSize: 18, color: brand.indigo }}
                        />
                        <Typography
                          variant="subtitle2"
                          sx={{ fontWeight: 800 }}
                        >
                          Advanced use cases (AN L4, AI-native)
                        </Typography>
                      </Stack>
                      <Stack spacing={0.75}>
                        {g.advanced.map((a: any) => (
                          <Box
                            key={a.key}
                            onClick={() => canWrite && onAi(a.key, a.name)}
                            sx={{
                              p: 1,
                              borderRadius: 1,
                              bgcolor: 'background.paper',
                              border: 1,
                              borderColor: 'divider',
                              cursor: canWrite ? 'pointer' : 'default',
                              '&:hover': { borderColor: '#C2185B' },
                            }}
                          >
                            <Typography
                              variant="body2"
                              sx={{ fontWeight: 700 }}
                            >
                              {a.name}
                            </Typography>
                            <Typography
                              variant="caption"
                              color="text.secondary"
                              sx={{ display: 'block' }}
                            >
                              {a.description}
                            </Typography>
                            <Stack
                              direction="row"
                              spacing={0.5}
                              sx={{ mt: 0.5 }}
                              flexWrap="wrap"
                              useFlexGap
                            >
                              <Chip
                                size="small"
                                label={
                                  typeof a.skill === 'string'
                                    ? a.skill
                                    : a.skill?.name ?? 'skill'
                                }
                                sx={{ height: 18, fontSize: 10.5 }}
                                variant="outlined"
                              />
                              <Chip
                                size="small"
                                label={
                                  typeof a.model === 'string'
                                    ? a.model
                                    : a.model?.type ?? 'model'
                                }
                                sx={{ height: 18, fontSize: 10.5 }}
                                variant="outlined"
                              />
                            </Stack>
                          </Box>
                        ))}
                      </Stack>
                    </Box>
                  )}
                </Box>
              </Box>
            </Grid>
          );
        })}
      </Grid>
    </Stack>
  );
}

export default function UseCases() {
  const nav = useNavigate();
  const { canWrite } = useAuth();
  const confirm = useConfirm();
  const { run, busy } = useAction();
  const list = useApi<any[]>('/smo/use-cases', { poll: 20000 });
  const tpl = useApi<any[]>('/smo/use-cases/templates');
  const ai = useApi<any[]>('/smo/use-cases/ai-templates');
  const cat = useApi<any>('/smo/use-cases/catalogue');
  const [tab, setTab] = useState(0);
  const [prompt, setPrompt] = useState('');
  const [plan, setPlan] = useState<any | null>(null);
  const [name, setName] = useState('');

  const doPlan = (templateKey?: string, text?: string) =>
    run(
      'plan',
      () =>
        api.post<any>('/smo/use-cases/ai/plan', {
          prompt: text ?? prompt,
          templateKey,
        }),
      { then: (p) => setPlan({ ...p, templateKey }) }
    );
  const doGenerate = () =>
    run(
      'gen',
      () =>
        api.post<any>('/smo/use-cases/ai/generate', {
          prompt: plan.prompt,
          name: name || undefined,
          templateKey: plan.templateKey,
        }),
      {
        success: 'Use case generated',
        then: (r) => {
          setPlan(null);
          nav(`/use-cases/${r.useCase.id}`);
        },
      }
    );
  const flowTpl = (tpl.data ?? []).filter((t) => t.flowKey);
  const emsTpl = (tpl.data ?? []).filter((t) => !t.flowKey);

  const TemplateCard = ({
    t,
    onClick,
    chips,
    accent,
  }: {
    t: any;
    onClick: () => void;
    chips?: string[];
    accent: string;
  }) => (
    <Card sx={{ height: '100%', borderTop: `4px solid ${accent}` }}>
      <CardActionArea
        onClick={onClick}
        disabled={!canWrite}
        sx={{ p: 2, height: '100%', alignItems: 'flex-start', display: 'flex' }}
      >
        <Box sx={{ width: '100%' }}>
          <Typography variant="subtitle1" sx={{ lineHeight: 1.25 }}>
            {t.name}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {t.category}
          </Typography>
          <Typography
            variant="body2"
            color="text.secondary"
            sx={{
              my: 1,
              display: '-webkit-box',
              WebkitLineClamp: 3,
              WebkitBoxOrient: 'vertical',
              overflow: 'hidden',
            }}
          >
            {t.description}
          </Typography>
          <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>
            {(chips ?? []).map((c) => (
              <Chip
                key={c}
                size="small"
                label={c}
                sx={{
                  bgcolor: alpha(accent, 0.12),
                  color: accent,
                  fontWeight: 700,
                }}
              />
            ))}
          </Stack>
        </Box>
      </CardActionArea>
    </Card>
  );

  return (
    <>
      <PageHeader
        title="Use Case Studio"
        subtitle="Create automation use cases from the multivendor EMS data (CM, PM, FM), from the AN L4 AI-native templates of the AI harness, or from an orchestration flow such as zero-touch site deployment. Preview on synthetic history, run through the safeguards, and turn the result into an rApp package."
        icon={<AutoAwesome />}
        actions={<SyntheticBadge />}
      />
      <ErrorBox
        error={list.error ?? tpl.error ?? ai.error ?? cat.error}
        onRetry={() => {
          list.reload();
          tpl.reload();
          ai.reload();
          cat.reload();
        }}
      />
      <Section
        title="HCLTech RAN automation: radio management capabilities and apps catalogue"
        subtitle={
          cat.data
            ? `${cat.data.totals.capabilities} capabilities in three groups, ${cat.data.totals.advanced} advanced AN L4 use cases, ${cat.data.totals.portfolioRapps} portfolio rApps`
            : undefined
        }
      >
        <Tabs
          value={tab}
          onChange={(_, v) => setTab(v)}
          variant="scrollable"
          scrollButtons="auto"
          sx={{ mb: 2 }}
        >
          {TABS.map((t) => (
            <Tab key={t} label={t} />
          ))}
        </Tabs>
        {tab === 0 &&
          (cat.loading && !cat.data ? (
            <Loading rows={4} />
          ) : (
            <Catalogue
              data={cat.data}
              canWrite={canWrite}
              onAi={(k, n) => doPlan(k, `${n}`)}
            />
          ))}
        {tab === 1 && (
          <Stack spacing={2.5}>
            <Hint>
              The nine AN L4 templates run on the AI harness: each names the MCP
              servers it needs, the skill, the model and the guardrails. Any
              change an AI use case proposes goes through the ten chained-action
              safeguards, including human approval. Planning is rule-based and
              simulated; no external language model is called.
            </Hint>
            <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5}>
              <TextField
                fullWidth
                size="small"
                label="Describe the use case in your own words"
                placeholder="for example: save energy on lightly loaded cells at night without hurting the premium slice"
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
              />
              <Button
                variant="contained"
                sx={{ minWidth: 190 }}
                disabled={
                  !canWrite || busy !== null || prompt.trim().length < 8
                }
                onClick={() => doPlan()}
              >
                Plan with the harness
              </Button>
            </Stack>
            <Grid container spacing={2}>
              {(ai.data ?? []).map((t) => (
                <Grid item xs={12} md={6} xl={4} key={t.key}>
                  <TemplateCard
                    t={t}
                    accent={brand.violet}
                    chips={[t.action, ...(t.kpis as string[]).slice(0, 2)]}
                    onClick={() => doPlan(t.key, `${t.name}: ${t.description}`)}
                  />
                </Grid>
              ))}
            </Grid>
          </Stack>
        )}
        {tab === 2 && (
          <Stack spacing={2}>
            <Hint>
              A flow use case runs a complete orchestration flow as its action.
              Simulation shows every step and the microservice that acts;
              running it starts the flow. Your own zero-touch steps can be added
              by editing the flow.
            </Hint>
            <Grid container spacing={2}>
              {flowTpl.map((t) => (
                <Grid item xs={12} md={6} xl={4} key={t.key}>
                  <TemplateCard
                    t={t}
                    accent={brand.blue}
                    chips={['Flow', t.flowKey]}
                    onClick={() => nav(`/use-cases/new?template=${t.key}`)}
                  />
                </Grid>
              ))}
            </Grid>
          </Stack>
        )}
        {tab === 3 && (
          <Grid container spacing={2}>
            {emsTpl.map((t) => (
              <Grid item xs={12} md={6} xl={4} key={t.key}>
                <TemplateCard
                  t={t}
                  accent={brand.teal}
                  chips={[...(t.dataSources?.pm ?? []).slice(0, 3)]}
                  onClick={() => nav(`/use-cases/new?template=${t.key}`)}
                />
              </Grid>
            ))}
          </Grid>
        )}
        {!canWrite && (
          <Alert severity="info" sx={{ mt: 2 }}>
            Your role is read-only: you can browse use cases but not create
            them.
          </Alert>
        )}
      </Section>
      <Section title="Use cases" noPad sx={{ mt: 2.5 }}>
        <Box sx={{ p: 2 }}>
          <DataTable
            rows={list.data}
            loading={list.loading}
            rowKey={(r) => r.id}
            onRowClick={(r) => nav(`/use-cases/${r.id}`)}
            searchPlaceholder="Search use cases..."
            defaultSort={{ key: 'updatedAt', dir: 'desc' }}
            empty={{
              title: 'No use cases yet',
              hint: 'Pick a template above.',
            }}
            columns={[
              { key: 'name', header: 'Name' },
              {
                key: 'kind',
                header: 'Kind',
                value: (r) =>
                  r.aiNative
                    ? 'AI-native (AN L4)'
                    : (r.actions as any[]).some((a) => a.type === 'FLOW')
                    ? 'Flow'
                    : 'EMS data',
                render: (r) => (
                  <Chip
                    size="small"
                    label={
                      r.aiNative
                        ? 'AI-native (AN L4)'
                        : (r.actions as any[]).some((a) => a.type === 'FLOW')
                        ? 'Flow'
                        : 'EMS data'
                    }
                    color={r.aiNative ? 'secondary' : 'default'}
                    variant="outlined"
                  />
                ),
              },
              { key: 'category', header: 'Category' },
              {
                key: 'status',
                header: 'Status',
                render: (r) => <StatusChip status={r.status} />,
              },
              {
                key: 'generatedPackageId',
                header: 'rApp package',
                value: (r) => (r.generatedPackageId ? 'Yes' : '-'),
              },
              {
                key: 'updatedAt',
                header: 'Updated',
                render: (r) => ago(r.updatedAt),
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
                      onClick={async (e) => {
                        e.stopPropagation();
                        if (
                          await confirm({
                            title: `Delete "${r.name}"?`,
                            confirmLabel: 'Delete',
                            danger: true,
                          })
                        )
                          await run(
                            'del',
                            () => api.del(`/smo/use-cases/${r.id}`),
                            { success: 'Use case deleted', then: list.reload }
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
      <Dialog
        open={!!plan}
        onClose={() => setPlan(null)}
        fullWidth
        maxWidth="md"
      >
        <DialogTitle>Harness plan: {plan?.matched?.name}</DialogTitle>
        <DialogContent>
          {plan && (
            <Stack spacing={2} sx={{ mt: 0.5 }}>
              <Alert severity="info">{plan.note}</Alert>
              <Typography variant="body2">
                <b>Confidence:</b>{' '}
                {Math.round((plan.matched.confidence ?? 0) * 100)}% ·{' '}
                <b>Goal:</b> {title(plan.goal)} · <b>Model:</b>{' '}
                {plan.model?.name} ({plan.model?.type}) · <b>Skill:</b>{' '}
                {plan.skill}
              </Typography>
              <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
                {(plan.reasoning as string[]).map((r) => (
                  <li key={r}>
                    <Typography variant="body2">{r}</Typography>
                  </li>
                ))}
              </Box>
              <Box>
                <Typography variant="overline">
                  MCP servers and access
                </Typography>
                <Stack
                  direction="row"
                  spacing={0.75}
                  flexWrap="wrap"
                  useFlexGap
                >
                  {(plan.servers as string[]).map((s) => (
                    <Chip
                      key={s}
                      size="small"
                      label={`${s}: ${plan.access?.[s] ?? 'READ'}`}
                      variant="outlined"
                    />
                  ))}
                </Stack>
              </Box>
              <Box>
                <Typography variant="overline">Guardrails</Typography>
                <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
                  {(plan.guardrails as string[]).map((g) => (
                    <li key={g}>
                      <Typography variant="body2">{g}</Typography>
                    </li>
                  ))}
                </Box>
              </Box>
              <TextField
                size="small"
                label="Use case name"
                placeholder={plan.suggested.name}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </Stack>
          )}
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => setPlan(null)}>Cancel</Button>
          <Button
            variant="contained"
            disabled={busy !== null}
            onClick={doGenerate}
          >
            Generate use case
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
