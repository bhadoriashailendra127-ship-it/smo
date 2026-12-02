import ContentCopy from '@mui/icons-material/ContentCopy';
import Description from '@mui/icons-material/DescriptionOutlined';
import Download from '@mui/icons-material/FileDownloadOutlined';
import Save from '@mui/icons-material/SaveOutlined';
import Code from '@mui/icons-material/Code';
import Task from '@mui/icons-material/AssignmentOutlined';
import {
  Autocomplete,
  Box,
  Button,
  Chip,
  FormControl,
  Grid,
  InputLabel,
  MenuItem,
  Select,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, http } from '../../api/client';
import { useAction, useApi } from '../../api/hooks';
import { SeverityChip, StepTag, useQs } from '../../components/AuraBits';
import { CodeBlock } from '../../components/JsonViewer';
import { StatusChip } from '../../components/StatusChip';
import {
  ErrorBox,
  Hint,
  KV,
  Loading,
  PageHeader,
  Section,
  SyntheticBadge,
  fmtShort,
} from '../../components/ui';
import { VENDOR_LABEL, saveText, type SiteRow } from '../../lib/aura';
import { brand } from '../../theme';

const DEFAULTS = {
  tab: 'mop',
  activity: 'NEW_SITE',
  site: 'HAN12',
  ref: 'HAN01',
  vendor: '',
  feature: 'ENERGY_SAVING',
  rapp: 'mro-5',
  kind: 'NEW_SITE',
  format: '',
};
const PHASE_COLOR: Record<string, string> = {
  Prepare: brand.violet,
  'Pre-check': brand.blueLight,
  Execute: brand.blue,
  Verify: brand.purple,
  Close: brand.violetDeep,
};
const KINDS = [
  {
    key: 'NEW_SITE',
    label: 'New site (golden provisioning)',
    plan: 'NEW_SITE',
  },
  { key: 'FEATURE', label: 'Feature activation', plan: 'FEATURE_ACTIVATION' },
  {
    key: 'GOLDEN',
    label: 'Golden parameter set (fix drift)',
    plan: 'GOLDEN_ENFORCEMENT',
  },
  { key: 'NEIGHBOURS', label: 'Neighbour relations (4G to 5G)', plan: '' },
];

function SiteField({
  label,
  value,
  onChange,
  sites,
  helper,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  sites: SiteRow[];
  helper?: string;
}) {
  return (
    <Autocomplete
      freeSolo
      size="small"
      options={sites.map((s) => s.code)}
      value={value}
      onInputChange={(_, v) => onChange(v.toUpperCase())}
      renderOption={(p, o) => {
        const s = sites.find((x) => x.code === o);
        return (
          <li {...p} key={o}>
            {o}
            {s ? ` · ${s.name} · ${s.town}` : ''}
          </li>
        );
      }}
      renderInput={(p) => (
        <TextField {...p} label={label} helperText={helper} />
      )}
    />
  );
}

function MopTab({
  qs,
  setQs,
  sites,
}: {
  qs: typeof DEFAULTS;
  setQs: (p: Partial<Record<keyof typeof DEFAULTS, string>>) => void;
  sites: SiteRow[];
}) {
  const theme = useTheme();
  const nav = useNavigate();
  const { run, busy } = useAction();
  const acts = useApi<any[]>('/smo/aura/mop/activities');
  const feats = useApi<any[]>('/smo/aura/features');
  const cat = useApi<any[]>('/smo/aura/rapps');
  const lib = useApi<any[]>('/smo/aura/mops');
  const [mop, setMop] = useState<any | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const meta = acts.data?.find((a) => a.key === qs.activity);
  const needs: string[] = meta?.needs ?? [];
  const body = {
    activity: qs.activity,
    site: needs.includes('site') ? qs.site : undefined,
    refSite: needs.includes('refSite') ? qs.ref : undefined,
    vendor: needs.includes('vendor') ? qs.vendor || undefined : undefined,
    feature: needs.includes('feature') ? qs.feature : undefined,
    rapp: needs.includes('rapp') ? qs.rapp : undefined,
  };
  const key = JSON.stringify(body);
  useEffect(() => {
    if (!acts.data) return;
    let off = false;
    const t = setTimeout(() => {
      api
        .post<any>('/smo/aura/mops/generate', body)
        .then((m) => {
          if (!off) {
            setMop(m);
            setErr(null);
          }
        })
        .catch((e) => {
          if (!off)
            setErr(e?.response?.data?.error ?? 'Could not generate the MOP');
        });
    }, 250);
    return () => {
      off = true;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, acts.data]);
  const md = async () => {
    const r = await http.post('/smo/aura/mops/markdown', body, {
      responseType: 'text',
      transformResponse: (d) => d,
    });
    saveText(
      `${mop?.title?.replace(/\W+/g, '-').toLowerCase() ?? 'mop'}.md`,
      String(r.data),
      'text/markdown'
    );
  };
  const save = () =>
    run('save', () => api.post<any>('/smo/aura/mops', body), {
      success: (m) => `Saved as ${m.id}`,
      then: () => lib.reload(),
    });
  const planFor: Record<string, string> = {
    NEW_SITE: 'NEW_SITE',
    FEATURE_ACTIVATION: 'FEATURE_ACTIVATION',
    GOLDEN_ENFORCEMENT: 'GOLDEN_ENFORCEMENT',
  };

  return (
    <Grid container spacing={2.5}>
      <Grid item xs={12} lg={3.5}>
        <Section
          title="What do you want to do?"
          subtitle="Pick the activity; the MOP is built from the live platform steps and your site and vendor"
          dense
        >
          <Stack spacing={2}>
            <FormControl size="small" fullWidth>
              <InputLabel>Activity</InputLabel>
              <Select
                label="Activity"
                value={qs.activity}
                onChange={(e) => setQs({ activity: String(e.target.value) })}
                MenuProps={{ PaperProps: { sx: { maxHeight: 420 } } }}
              >
                {(acts.data ?? []).map((a) => (
                  <MenuItem
                    key={a.key}
                    value={a.key}
                    sx={{ whiteSpace: 'normal' }}
                  >
                    {a.label}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            {meta && (
              <Typography variant="body2" color="text.secondary">
                {meta.description}
              </Typography>
            )}
            {needs.includes('site') && (
              <SiteField
                label="Site"
                value={qs.site}
                onChange={(v) => setQs({ site: v })}
                sites={sites}
                helper="An existing site (HAN07) or a planned code (HAN12)"
              />
            )}
            {needs.includes('refSite') && (
              <SiteField
                label="Healthy reference site"
                value={qs.ref}
                onChange={(v) => setQs({ ref: v })}
                sites={sites}
              />
            )}
            {needs.includes('vendor') && (
              <FormControl size="small" fullWidth>
                <InputLabel shrink>EMS / vendor</InputLabel>
                <Select
                  notched
                  label="EMS / vendor"
                  value={qs.vendor}
                  displayEmpty
                  onChange={(e) => setQs({ vendor: String(e.target.value) })}
                >
                  <MenuItem value="">
                    <span>Vendor of the site</span>
                  </MenuItem>
                  {Object.entries(VENDOR_LABEL).map(([k, v]) => (
                    <MenuItem key={k} value={k}>
                      {v}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            )}
            {needs.includes('feature') && (
              <FormControl size="small" fullWidth>
                <InputLabel>Feature</InputLabel>
                <Select
                  label="Feature"
                  value={qs.feature}
                  onChange={(e) => setQs({ feature: String(e.target.value) })}
                >
                  {(feats.data ?? []).map((f: any) => (
                    <MenuItem key={f.key} value={f.key}>
                      {f.name}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            )}
            {needs.includes('rapp') && (
              <FormControl size="small" fullWidth>
                <InputLabel>rApp</InputLabel>
                <Select
                  label="rApp"
                  value={qs.rapp}
                  onChange={(e) => setQs({ rapp: String(e.target.value) })}
                  MenuProps={{ PaperProps: { sx: { maxHeight: 360 } } }}
                >
                  {(cat.data ?? []).map((r: any) => (
                    <MenuItem key={r.id} value={r.id}>
                      {r.code} · {r.name}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            )}
            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
              <Button
                size="small"
                variant="contained"
                startIcon={<Save />}
                disabled={!mop || busy === 'save'}
                onClick={save}
              >
                Save to library
              </Button>
              <Button
                size="small"
                variant="outlined"
                startIcon={<Download />}
                disabled={!mop}
                onClick={md}
              >
                Markdown
              </Button>
              {planFor[qs.activity] && (
                <Button
                  size="small"
                  variant="outlined"
                  onClick={() =>
                    nav(
                      `/execution?new=${planFor[qs.activity]}&site=${
                        qs.site
                      }&feature=${qs.feature}`
                    )
                  }
                >
                  Create the change plan
                </Button>
              )}
            </Stack>
          </Stack>
        </Section>
        <Box sx={{ mt: 2 }}>
          <Section title="MOP library" subtitle="Saved MOPs" dense>
            {!lib.data ? (
              <Loading rows={2} />
            ) : lib.data.length === 0 ? (
              <Typography variant="body2" color="text.secondary">
                None saved yet.
              </Typography>
            ) : (
              <Stack spacing={1}>
                {lib.data.map((m) => (
                  <Box
                    key={m.id}
                    sx={{ p: 1, borderRadius: 2, bgcolor: 'action.hover' }}
                  >
                    <Typography variant="body2" sx={{ fontWeight: 700 }}>
                      {m.id} · {m.title}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {m.steps} steps · risk {m.risk} ·{' '}
                      {fmtShort(m.generatedAt)}
                    </Typography>
                  </Box>
                ))}
              </Stack>
            )}
          </Section>
        </Box>
      </Grid>
      <Grid item xs={12} lg={8.5}>
        <ErrorBox error={err} />
        {!mop ? (
          <Loading rows={8} />
        ) : (
          <Stack spacing={2.5}>
            <Section>
              <Stack
                direction="row"
                spacing={1}
                alignItems="center"
                flexWrap="wrap"
                useFlexGap
              >
                <Typography variant="h6">{mop.title}</Typography>
                <SeverityChip
                  severity={
                    mop.risk === 'MEDIUM'
                      ? 'MEDIUM'
                      : mop.risk === 'HIGH'
                      ? 'HIGH'
                      : 'LOW'
                  }
                />
                <Chip size="small" label={`about ${mop.durationMinutes} min`} />
                <Chip size="small" variant="outlined" label={mop.window} />
                <Chip
                  size="small"
                  variant="outlined"
                  label={`Baseline ${mop.goldenVersion}`}
                />
              </Stack>
              <Typography variant="body2" sx={{ mt: 0.75 }}>
                {mop.objective}
              </Typography>
              <Box sx={{ mt: 1.5 }}>
                <KV
                  cols={3}
                  items={[
                    ['Scope', mop.scope],
                    ['Impact', mop.impact],
                    ['Roles', mop.roles.join(', ')],
                  ]}
                />
              </Box>
              <Box sx={{ mt: 1.5 }}>
                <Typography variant="subtitle2">Prerequisites</Typography>
                <Stack component="ul" sx={{ m: 0, pl: 2.5 }}>
                  {mop.prerequisites.map((p: string) => (
                    <Typography component="li" variant="body2" key={p}>
                      {p}
                    </Typography>
                  ))}
                </Stack>
              </Box>
            </Section>
            <Section
              title={`Procedure (${mop.steps.length} steps)`}
              subtitle="Do the steps in order. Where is the page in the console; API is what runs behind it."
              noPad
            >
              <Box sx={{ overflowX: 'auto' }}>
                <Box
                  component="table"
                  sx={{
                    width: '100%',
                    borderCollapse: 'collapse',
                    fontSize: 13,
                    '& td, & th': {
                      px: 1.5,
                      py: 1,
                      textAlign: 'left',
                      verticalAlign: 'top',
                      borderBottom: `1px solid ${theme.palette.divider}`,
                    },
                    '& th': {
                      fontSize: 11,
                      color: 'text.secondary',
                      textTransform: 'uppercase',
                      letterSpacing: '0.05em',
                      whiteSpace: 'nowrap',
                    },
                  }}
                >
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Phase</th>
                      <th>Action</th>
                      <th>Where</th>
                      <th>Microservice and interface</th>
                      <th>API / XML</th>
                      <th>Expected result</th>
                      <th>If it fails</th>
                      <th>Min</th>
                    </tr>
                  </thead>
                  <tbody>
                    {mop.steps.map((s: any) => (
                      <tr key={s.n}>
                        <td style={{ fontWeight: 800 }}>{s.n}</td>
                        <td>
                          <Chip
                            size="small"
                            label={s.phase}
                            sx={{
                              height: 20,
                              fontSize: 10.5,
                              fontWeight: 800,
                              color: '#fff',
                              bgcolor: PHASE_COLOR[s.phase],
                            }}
                          />
                        </td>
                        <td style={{ minWidth: 220, fontWeight: 600 }}>
                          {s.action}
                          <Typography
                            variant="caption"
                            color="text.secondary"
                            component="div"
                          >
                            {s.owner}
                          </Typography>
                        </td>
                        <td>
                          {s.where.startsWith('/') ? (
                            <Button
                              size="small"
                              sx={{ p: 0, minWidth: 0, textTransform: 'none' }}
                              onClick={() => nav(s.where)}
                            >
                              {s.where}
                            </Button>
                          ) : (
                            s.where
                          )}
                        </td>
                        <td style={{ minWidth: 160 }}>
                          <span style={{ color: brand.blue, fontWeight: 700 }}>
                            {s.service}
                          </span>
                          <Typography
                            variant="caption"
                            color="text.secondary"
                            component="div"
                          >
                            {s.interface}
                          </Typography>
                        </td>
                        <td
                          style={{
                            minWidth: 180,
                            fontFamily: 'ui-monospace, Menlo, monospace',
                            fontSize: 11.5,
                            wordBreak: 'break-word',
                          }}
                        >
                          {s.api ?? s.xml ?? ''}
                        </td>
                        <td style={{ minWidth: 200 }}>{s.expected}</td>
                        <td
                          style={{
                            minWidth: 180,
                            color: theme.palette.text.secondary,
                          }}
                        >
                          {s.onFail}
                        </td>
                        <td>{s.minutes}</td>
                      </tr>
                    ))}
                  </tbody>
                </Box>
              </Box>
            </Section>
            <Grid container spacing={2}>
              {[
                ['Post-checks', mop.postChecks, brand.green],
                ['Rollback', mop.rollback, brand.red],
                ['Approvals', mop.approvals, brand.purple],
                ['References', mop.references, brand.blueLight],
              ].map(([t, items, c]) => (
                <Grid item xs={12} md={6} key={t as string}>
                  <Box
                    sx={{
                      p: 1.75,
                      borderRadius: 3,
                      border: `1px solid ${alpha(c as string, 0.45)}`,
                      height: '100%',
                    }}
                  >
                    <Typography variant="subtitle2" sx={{ color: c as string }}>
                      {t as string}
                    </Typography>
                    <Stack component="ul" sx={{ m: 0, mt: 0.5, pl: 2.25 }}>
                      {(items as string[]).map((x) => (
                        <Typography component="li" variant="body2" key={x}>
                          {x}
                        </Typography>
                      ))}
                    </Stack>
                  </Box>
                </Grid>
              ))}
            </Grid>
          </Stack>
        )}
      </Grid>
    </Grid>
  );
}

function XmlTab({
  qs,
  setQs,
  sites,
}: {
  qs: typeof DEFAULTS;
  setQs: (p: Partial<Record<keyof typeof DEFAULTS, string>>) => void;
  sites: SiteRow[];
}) {
  const nav = useNavigate();
  const feats = useApi<any[]>('/smo/aura/features');
  const fmts = useApi<any>('/smo/aura/xml/formats');
  const [x, setX] = useState<any | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const body = {
    kind: qs.kind,
    site: qs.site,
    vendor: qs.vendor || undefined,
    feature: qs.kind === 'FEATURE' ? qs.feature : undefined,
    format: qs.format || undefined,
  };
  const key = JSON.stringify(body);
  useEffect(() => {
    let off = false;
    const t = setTimeout(() => {
      api
        .post<any>('/smo/aura/xml/generate', body)
        .then((r) => {
          if (!off) {
            setX(r);
            setErr(null);
          }
        })
        .catch((e) => {
          if (!off) {
            setErr(e?.response?.data?.error ?? 'Could not generate the XML');
          }
        });
    }, 250);
    return () => {
      off = true;
      clearTimeout(t);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  const kind = KINDS.find((k) => k.key === qs.kind);
  return (
    <Grid container spacing={2.5}>
      <Grid item xs={12} lg={3.5}>
        <Section
          title="Configuration XML"
          subtitle="Generated from the golden baseline for the vendor of the site"
          dense
        >
          <Stack spacing={2}>
            <FormControl size="small" fullWidth>
              <InputLabel>What to generate</InputLabel>
              <Select
                label="What to generate"
                value={qs.kind}
                onChange={(e) => setQs({ kind: String(e.target.value) })}
              >
                {KINDS.map((k) => (
                  <MenuItem key={k.key} value={k.key}>
                    {k.label}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <SiteField
              label="Site"
              value={qs.site}
              onChange={(v) => setQs({ site: v })}
              sites={sites}
              helper="An existing site (HAN07) or a planned code (HAN12)"
            />
            {qs.kind === 'FEATURE' && (
              <FormControl size="small" fullWidth>
                <InputLabel>Feature</InputLabel>
                <Select
                  label="Feature"
                  value={qs.feature}
                  onChange={(e) => setQs({ feature: String(e.target.value) })}
                >
                  {(feats.data ?? []).map((f: any) => (
                    <MenuItem key={f.key} value={f.key}>
                      {f.name}
                    </MenuItem>
                  ))}
                </Select>
              </FormControl>
            )}
            <FormControl size="small" fullWidth>
              <InputLabel shrink>EMS / vendor</InputLabel>
              <Select
                notched
                label="EMS / vendor"
                displayEmpty
                value={qs.vendor}
                onChange={(e) => setQs({ vendor: String(e.target.value) })}
              >
                <MenuItem value="">
                  <span>Vendor of the site</span>
                </MenuItem>
                {Object.entries(VENDOR_LABEL).map(([k, v]) => (
                  <MenuItem key={k} value={k}>
                    {v}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
            <FormControl size="small" fullWidth>
              <InputLabel shrink>File format</InputLabel>
              <Select
                notched
                label="File format"
                displayEmpty
                value={qs.format}
                onChange={(e) => setQs({ format: String(e.target.value) })}
              >
                <MenuItem value="">
                  <span>Format of the vendor</span>
                </MenuItem>
                {Object.entries<any>(fmts.data ?? {}).map(([k, v]) => (
                  <MenuItem key={k} value={k} sx={{ whiteSpace: 'normal' }}>
                    {v.label}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>
          </Stack>
        </Section>
        <Hint sx={{ mt: 2 }}>
          The XML is checked for well-formedness here. Always validate against
          the vendor release in a lab or with the EMS dry-run before you apply
          it to the live network.
        </Hint>
      </Grid>
      <Grid item xs={12} lg={8.5}>
        <ErrorBox error={err} />
        {!x ? (
          <Loading rows={8} />
        ) : (
          <Stack spacing={2.5}>
            <Section>
              <Stack
                direction="row"
                spacing={1}
                alignItems="center"
                flexWrap="wrap"
                useFlexGap
              >
                <Typography variant="h6">{x.siteName}</Typography>
                {x.planned && (
                  <Chip
                    size="small"
                    color="primary"
                    label="planned site (not on air yet)"
                  />
                )}
                <Chip size="small" label={VENDOR_LABEL[x.vendor] ?? x.vendor} />
                <StatusChip
                  status={x.check.wellFormed ? 'PASS' : 'FAIL'}
                  label={
                    x.check.wellFormed
                      ? `well-formed, ${x.check.elements} elements`
                      : 'not well-formed'
                  }
                />
              </Stack>
              <Typography variant="body2" sx={{ mt: 0.5 }}>
                {x.summary}
              </Typography>
              <Box sx={{ mt: 1.5 }}>
                <KV
                  cols={3}
                  items={[
                    ['Format', x.formatInfo.label],
                    ['Transport', x.formatInfo.protocol],
                    ['Changes in the file', x.changes],
                  ]}
                />
              </Box>
              <Typography
                variant="caption"
                color="text.secondary"
                sx={{ display: 'block', mt: 1 }}
              >
                {x.formatInfo.note}
              </Typography>
            </Section>
            <Section
              title="Configuration file"
              actions={
                <Stack direction="row" spacing={1}>
                  <Button
                    size="small"
                    startIcon={<ContentCopy />}
                    onClick={() => {
                      void navigator.clipboard?.writeText(x.xml);
                      setCopied(true);
                      setTimeout(() => setCopied(false), 1500);
                    }}
                  >
                    {copied ? 'Copied' : 'Copy'}
                  </Button>
                  <Button
                    size="small"
                    variant="contained"
                    startIcon={<Download />}
                    onClick={() =>
                      saveText(
                        `${
                          x.site
                        }-${x.kind.toLowerCase()}-${x.format.toLowerCase()}.xml`,
                        x.xml,
                        'application/xml'
                      )
                    }
                  >
                    Download .xml
                  </Button>
                </Stack>
              }
            >
              <CodeBlock text={x.xml} maxHeight={520} />
            </Section>
            <Section title="How to apply it" dense>
              <Stack spacing={0.75}>
                <StepTag n={1}>
                  Validate against the vendor release in the lab or with the EMS
                  dry-run.
                </StepTag>
                <StepTag n={2}>
                  {x.apply.note}{' '}
                  <Box
                    component="span"
                    sx={{
                      fontFamily: 'ui-monospace, Menlo, monospace',
                      fontSize: 12,
                    }}
                  >
                    {x.apply.via}
                  </Box>
                </StepTag>
                <StepTag n={3}>
                  Prefer a change plan: it adds the conflict check, digital twin
                  gate, approval, rollback point and the design gate.
                </StepTag>
              </Stack>
              <Stack
                direction="row"
                spacing={1}
                sx={{ mt: 1.5 }}
                flexWrap="wrap"
                useFlexGap
              >
                {kind?.plan && (
                  <Button
                    variant="contained"
                    onClick={() =>
                      nav(
                        `/execution?new=${kind.plan}&site=${qs.site}&feature=${qs.feature}`
                      )
                    }
                  >
                    Create the change plan
                  </Button>
                )}
                <Button
                  variant="outlined"
                  onClick={() =>
                    nav(
                      `/studio?tab=mop&activity=${
                        qs.kind === 'NEW_SITE'
                          ? 'NEW_SITE'
                          : qs.kind === 'FEATURE'
                          ? 'FEATURE_ACTIVATION'
                          : 'GOLDEN_ENFORCEMENT'
                      }&site=${qs.site}&feature=${qs.feature}`
                    )
                  }
                >
                  Generate the MOP for this
                </Button>
              </Stack>
            </Section>
          </Stack>
        )}
      </Grid>
    </Grid>
  );
}

export default function Studio() {
  const [qs, setQs] = useQs(DEFAULTS);
  const sites = useApi<{ sites: SiteRow[] }>('/smo/aura/network/sites');
  const list = sites.data?.sites ?? [];
  return (
    <>
      <PageHeader
        icon={<Task />}
        title="MOP and configuration XML studio"
        subtitle="Generate a method of procedure for any activity in AURA and the matching configuration file for a new site, a feature or the golden parameter set, in the format of the vendor EMS."
        badge={<SyntheticBadge />}
      />
      <Tabs
        value={qs.tab}
        onChange={(_, v) => setQs({ tab: v })}
        sx={{ mb: 2 }}
      >
        <Tab
          value="mop"
          icon={<Description fontSize="small" />}
          iconPosition="start"
          label="MOP generator"
        />
        <Tab
          value="xml"
          icon={<Code fontSize="small" />}
          iconPosition="start"
          label="XML generator"
        />
      </Tabs>
      {qs.tab === 'mop' ? (
        <MopTab qs={qs} setQs={setQs} sites={list} />
      ) : (
        <XmlTab qs={qs} setQs={setQs} sites={list} />
      )}
    </>
  );
}
