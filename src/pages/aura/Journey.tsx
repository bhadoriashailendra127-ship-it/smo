import CheckCircle from '@mui/icons-material/CheckCircle';
import Route from '@mui/icons-material/RouteOutlined';
import Pending from '@mui/icons-material/RadioButtonUnchecked';
import { Box, Button, Chip, Stack, Typography } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { useNavigate } from 'react-router-dom';
import { api } from '../../api/client';
import { useAction, useApi } from '../../api/hooks';
import { StepTag } from '../../components/AuraBits';
import { ErrorBox, Hint, Loading, PageHeader, Section } from '../../components/ui';
import { brand, gradient } from '../../theme';

export default function Journey() {
  const theme = useTheme();
  const nav = useNavigate();
  const { run, busy } = useAction();
  const j = useApi<any>('/smo/aura/journey', { poll: 20_000 });
  const steps: any[] = j.data?.steps ?? [];
  const next = steps.find((s) => !s.done);
  const pct = j.data ? Math.round((j.data.progress.done / j.data.progress.total) * 100) : 0;
  const mark = (key: string, done: boolean) => run(key, () => api.post<any>(`/smo/aura/journey/${key}`, { done }), { then: (r) => j.setData(r) });
  return (
    <>
      <PageHeader icon={<Route />} title="Activation journey" subtitle="The order in which to bring AURA into day-to-day use: platform, EMS plugin, O1 data, inventory, golden baseline, data pipelines, features, AI harness, 3rd party Near-RT RIC link and the first rApp. Each step is checked from live platform evidence." />
      <ErrorBox error={j.error} onRetry={j.reload} />
      {!j.data ? <Loading rows={8} /> : (
        <Stack spacing={2.5}>
          <Box sx={{ p: 2.5, borderRadius: 4, color: '#fff', background: gradient.hero }}>
            <Stack direction={{ xs: 'column', md: 'row' }} spacing={3} alignItems={{ md: 'center' }}>
              <Box sx={{ flex: 1 }}>
                <Typography variant="overline" sx={{ opacity: 0.85 }}>Journey progress</Typography>
                <Typography variant="h4" sx={{ fontWeight: 800 }}>{j.data.progress.done} of {j.data.progress.total} steps complete</Typography>
                <Box sx={{ mt: 1.25, height: 10, borderRadius: 99, bgcolor: alpha('#fff', 0.25), overflow: 'hidden' }}><Box sx={{ width: `${pct}%`, height: '100%', bgcolor: '#fff' }} /></Box>
              </Box>
              {next && <Box sx={{ maxWidth: 460 }}><Typography variant="caption" sx={{ opacity: 0.85 }}>NEXT STEP</Typography><Typography variant="subtitle1" sx={{ fontWeight: 800 }}>{next.n}. {next.title}</Typography><Button sx={{ mt: 1, bgcolor: '#fff', color: brand.violetDeep, '&:hover': { bgcolor: alpha('#fff', 0.9) } }} onClick={() => nav(next.page)}>Open it now</Button></Box>}
            </Stack>
          </Box>
          <Stack spacing={1.75}>
            {steps.map((s) => (
              <Box key={s.key} sx={{ p: 2.25, borderRadius: 3.5, border: `1px solid ${s.done ? alpha(brand.green, 0.45) : s.key === next?.key ? brand.blue : theme.palette.divider}`, bgcolor: s.done ? alpha(brand.green, 0.035) : 'background.paper', boxShadow: s.key === next?.key ? `0 0 0 3px ${alpha(brand.blue, 0.15)}` : undefined }}>
                <Stack direction="row" spacing={1.75} alignItems="flex-start">
                  {s.done ? <CheckCircle sx={{ color: brand.green, fontSize: 30 }} /> : <Pending sx={{ color: s.key === next?.key ? brand.blue : 'text.disabled', fontSize: 30 }} />}
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap><Typography variant="h6">{s.n}. {s.title}</Typography>{s.done && <Chip size="small" color="success" label={s.manual ? 'marked done' : 'detected'} />}</Stack>
                    <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>{s.why}</Typography>
                    <Stack spacing={0.6}>{s.actions.map((a: string, i: number) => <StepTag key={i} n={String.fromCharCode(97 + i)}>{a}</StepTag>)}</Stack>
                    <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap sx={{ mt: 1.25 }}>
                      {s.microservices.map((m: string) => <Chip key={m} size="small" variant="outlined" label={m} sx={{ height: 22 }} />)}
                      {s.interfaces.map((m: string) => <Chip key={m} size="small" label={m} color="primary" sx={{ height: 22, fontWeight: 800 }} />)}
                    </Stack>
                    <Typography variant="caption" sx={{ display: 'block', mt: 1, color: s.done ? brand.green : 'text.secondary', fontWeight: 700 }}>Evidence: {s.evidence}</Typography>
                    <Stack direction="row" spacing={1} sx={{ mt: 1.5 }} flexWrap="wrap" useFlexGap>
                      <Button size="small" variant="contained" onClick={() => nav(s.page)}>Open the page</Button>
                      {s.mop && <Button size="small" variant="outlined" onClick={() => nav(`/studio?tab=mop&activity=${s.mop}`)}>Generate the MOP</Button>}
                      {(!s.done || s.manual) && <Button size="small" disabled={busy === s.key} onClick={() => mark(s.key, !s.done)}>{s.done ? 'Mark not done' : 'Mark done'}</Button>}
                    </Stack>
                  </Box>
                </Stack>
              </Box>
            ))}
          </Stack>
          <Hint>Steps are ticked automatically when the platform shows the evidence (for example adapters connected or a plan completed). You can also tick a step by hand for work done outside the console.</Hint>
        </Stack>
      )}
    </>
  );
}
