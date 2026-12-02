import Checklist from '@mui/icons-material/Checklist';
import { Box, Chip, Grid, Stack, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { useApi } from '../api/hooks';
import { DataTable } from '../components/DataTable';
import { StatusChip } from '../components/StatusChip';
import { ErrorBox, Hint, PageHeader, Section, Stat, title } from '../components/ui';
import { brand } from '../theme';

export default function Capabilities() {
  const caps = useApi<any[]>('/smo/platform/capabilities');
  const reqs = useApi<any[]>('/smo/platform/requirements');
  const c = caps.data ?? [];
  const by = (s: string) => c.filter((x) => x.status === s).length;
  return (
    <>
      <PageHeader title="Capabilities and coverage" subtitle="What HCLTech AURA SMO covers against the O-RAN architecture and the requirements it was built for, with the standards behind each capability and how complete it is." icon={<Checklist />} />
      <ErrorBox error={caps.error ?? reqs.error} onRetry={() => { caps.reload(); reqs.reload(); }} />
      <Grid container spacing={2} sx={{ mb: 2.5 }}>
        {[['Capabilities', c.length, brand.navy], ['Delivered', by('IMPLEMENTED'), brand.green], ['Partial', by('PARTIAL'), brand.orange], ['Planned', by('PLANNED'), brand.blue]].map(([l, v, col]) => <Grid item xs={6} md={3} key={l as string}><Section dense sx={{ borderTop: `3px solid ${col}` }}><Stat label={l as string} value={v as number} color={col as string} /></Section></Grid>)}
      </Grid>
      <Section title="Capability coverage" noPad><Box sx={{ p: 2 }}>
        <DataTable rows={c} loading={caps.loading} rowKey={(r) => r.id} defaultSort={{ key: 'sortOrder', dir: 'asc' }} pageSize={15}
          columns={[{ key: 'title', header: 'Capability', render: (r) => <Box><Typography variant="body2" sx={{ fontWeight: 700 }}>{r.title}</Typography><Typography variant="caption" color="text.secondary">{r.description}</Typography></Box> }, { key: 'category', header: 'Area', render: (r) => title(r.category) }, { key: 'standardRefs', header: 'Standards', value: (r) => (r.standardRefs ?? []).join(' '), render: (r) => <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>{(r.standardRefs ?? []).map((s: string) => <Chip key={s} size="small" variant="outlined" label={s} sx={{ fontSize: 11 }} />)}</Stack> }, { key: 'phase', header: 'Phase' }, { key: 'status', header: 'Status', render: (r) => <StatusChip status={r.status} /> }]} />
      </Box></Section>
      <Section title="Requirement traceability" subtitle="Each requirement, what was asked and what the platform delivers" sx={{ mt: 2.5 }}>
        <Stack spacing={1.5}>
          {(reqs.data ?? []).map((r) => (
            <Box key={r.id} sx={{ p: 1.75, border: 1, borderColor: 'divider', borderLeft: `4px solid ${brand.blue}`, borderRadius: 1.5, bgcolor: alpha(brand.blue, 0.03) }}>
              <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 0.5 }}><Chip size="small" label={r.reqId} sx={{ fontFamily: 'monospace', fontWeight: 700 }} /><Typography variant="subtitle2">{r.title}</Typography>{r.badge && <Chip size="small" label={r.badge} color={/partial/i.test(r.badge) ? 'warning' : 'success'} variant="outlined" />}</Stack>
              <Typography variant="body2" color="text.secondary"><b>Ask:</b> {r.ask}</Typography>
              <Typography variant="body2" color="text.secondary"><b>Delivered:</b> {r.deliverable}</Typography>
              <Box component="ul" sx={{ m: 0, mt: 0.5, pl: 2.5 }}>{(r.bullets ?? []).map((b: string) => <li key={b}><Typography variant="caption">{b}</Typography></li>)}</Box>
            </Box>
          ))}
        </Stack>
      </Section>
      <Hint sx={{ mt: 2.5 }}>Items marked partial are explained on the requirement itself. For example, transport security for the console terminates at the ingress, and the AI planner and the SON features are rule-based simulations.</Hint>
    </>
  );
}
