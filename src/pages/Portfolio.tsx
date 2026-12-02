import Apps from '@mui/icons-material/AppsOutlined';
import { Box, Button, Card, CardContent, Chip, Grid, Stack, TextField, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { useMemo, useState } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { useApi } from '../api/hooks';
import { StatusChip } from '../components/StatusChip';
import { ErrorBox, Hint, PageHeader, Section, Stat, SyntheticBadge } from '../components/ui';
import { brand } from '../theme';

const RAT_COLOR: Record<string, string> = { '4G': brand.teal, '5G': brand.blue, '4G/5G': brand.violet };

const linkFor = (c?: { kind: string; key: string }) => {
  if (!c) return null;
  if (c.kind === 'SON') return { to: '/ran', label: `Run as SON feature (${c.key})` };
  if (c.kind === 'AI_TEMPLATE') return { to: '/use-cases', label: 'Open AN L4 AI use cases' };
  if (c.kind === 'FLOW') return { to: '/flows', label: 'Open the flow' };
  return { to: `/use-cases/new?template=${c.key}`, label: 'Create as a use case' };
};

export default function Portfolio() {
  const p = useApi<{ total: number; items: any[]; families: string[] }>('/smo/portfolio');
  const [rat, setRat] = useState('ALL');
  const [family, setFamily] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const all = p.data?.items ?? [];
  const items = useMemo(() => all.filter((i) => (rat === 'ALL' || i.rat === rat || (rat !== '4G/5G' && i.rat === '4G/5G')) && (!family || i.family === family) && (!q || `${i.code} ${i.name} ${i.family} ${i.summary}`.toLowerCase().includes(q.toLowerCase()))), [all, rat, family, q]);
  const count = (r: string) => all.filter((i) => i.rat === r).length;

  return (
    <>
      <PageHeader title="HCLTech rApp portfolio" subtitle="The complete HCLTech portfolio of 4G and 5G optimisation rApps in one view. Every rApp is onboarded in the catalog as an HCLTech package; the ones with a link run on the synthetic multivendor data in this console as SON features, use-case templates or AN L4 AI use cases." icon={<Apps />} actions={<SyntheticBadge />} />
      <ErrorBox error={p.error} onRetry={p.reload} />
      <Grid container spacing={2} sx={{ mb: 2.5 }}>
        {[
          { l: 'rApps in the portfolio', v: all.length, c: brand.navy },
          { l: '4G', v: count('4G'), c: RAT_COLOR['4G'] },
          { l: '5G', v: count('5G'), c: RAT_COLOR['5G'] },
          { l: '4G and 5G', v: count('4G/5G'), c: RAT_COLOR['4G/5G'] },
          { l: 'Runnable in this console', v: all.filter((i) => i.simulated).length, c: brand.orange },
          { l: 'Onboarded packages', v: all.filter((i) => i.package?.status === 'ONBOARDED').length, c: brand.green },
        ].map((s) => <Grid item xs={6} md={4} lg={2} key={s.l}><Section dense sx={{ borderTop: `3px solid ${s.c}` }}><Stat label={s.l} value={s.v} color={s.c} /></Section></Grid>)}
      </Grid>
      <Section sx={{ mb: 2.5 }}>
        <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5} alignItems={{ md: 'center' }}>
          <ToggleButtonGroup size="small" exclusive value={rat} onChange={(_, v) => v && setRat(v)}>
            {['ALL', '4G', '5G', '4G/5G'].map((r) => <ToggleButton key={r} value={r} sx={{ px: 2, textTransform: 'none', fontWeight: 700 }}>{r === 'ALL' ? 'All' : r}</ToggleButton>)}
          </ToggleButtonGroup>
          <TextField size="small" placeholder="Search by code, name or function..." value={q} onChange={(e) => setQ(e.target.value)} sx={{ minWidth: 280 }} />
          <Typography variant="caption" color="text.secondary" sx={{ ml: { md: 'auto' } }}>{items.length} of {all.length} shown</Typography>
        </Stack>
        <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap sx={{ mt: 1.5 }}>
          <Chip size="small" label="All functions" clickable color={family ? 'default' : 'primary'} onClick={() => setFamily(null)} />
          {(p.data?.families ?? []).map((f) => <Chip key={f} size="small" label={f} clickable variant={family === f ? 'filled' : 'outlined'} color={family === f ? 'primary' : 'default'} onClick={() => setFamily(family === f ? null : f)} />)}
        </Stack>
      </Section>
      <Grid container spacing={2}>
        {items.map((i) => {
          const c = RAT_COLOR[i.rat] ?? brand.blue;
          const link = linkFor(i.capability);
          return (
            <Grid item xs={12} sm={6} lg={4} xl={3} key={i.id}>
              <Card sx={{ height: '100%', borderTop: `4px solid ${c}` }}>
                <CardContent sx={{ display: 'flex', flexDirection: 'column', height: '100%', gap: 1 }}>
                  <Stack direction="row" spacing={1} alignItems="center" justifyContent="space-between">
                    <Chip size="small" label={i.code} sx={{ bgcolor: alpha(c, 0.14), color: c, fontWeight: 800 }} />
                    <Chip size="small" variant="outlined" label={i.rat} sx={{ fontWeight: 700 }} />
                  </Stack>
                  <Typography variant="subtitle1" sx={{ lineHeight: 1.25 }}>{i.name}</Typography>
                  <Typography variant="caption" color="text.secondary">{i.family}</Typography>
                  <Typography variant="body2" color="text.secondary" sx={{ flex: 1 }}>{i.summary}</Typography>
                  <Box sx={{ pt: 1, borderTop: 1, borderColor: 'divider' }}>
                    <Stack direction="row" spacing={1} alignItems="center" justifyContent="space-between" flexWrap="wrap" useFlexGap>
                      {i.package ? <Button size="small" component={RouterLink} to={`/catalog/${i.package.id}`} sx={{ textTransform: 'none', fontFamily: 'monospace', fontSize: 12, px: 0.5 }}>{i.package.name}</Button> : <Typography variant="caption" color="text.secondary">Not packaged</Typography>}
                      {i.package && <StatusChip status={i.package.status} />}
                    </Stack>
                    {link && <Button size="small" variant="outlined" component={RouterLink} to={link.to} sx={{ mt: 0.75 }} fullWidth>{link.label}</Button>}
                  </Box>
                </CardContent>
              </Card>
            </Grid>
          );
        })}
      </Grid>
      {!p.loading && items.length === 0 && <Hint sx={{ mt: 2 }}>No rApp matches this filter.</Hint>}
      <Hint sx={{ mt: 3 }}>The catalog packages are HCLTech rApp descriptors generated from this portfolio: they pass validation and onboarding here, and can be primed, instantiated and deployed from the Lifecycle page. Only the rApps that carry a link have simulated behaviour on the synthetic network; the others are catalogued so the lifecycle, R1 access and governance can be demonstrated for the whole portfolio.</Hint>
    </>
  );
}
