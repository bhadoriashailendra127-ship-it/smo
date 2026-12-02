import Add from '@mui/icons-material/Add';
import MenuBook from '@mui/icons-material/MenuBookOutlined';
import Search from '@mui/icons-material/Search';
import { Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, Grid, InputAdornment, Stack, TextField, Typography } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '../../api/client';
import { useAction, useApi } from '../../api/hooks';
import { StepTag, useQs } from '../../components/AuraBits';
import { EmptyState, ErrorBox, Loading, PageHeader, Section } from '../../components/ui';
import { brand } from '../../theme';

const DEFAULTS = { q: '', cat: '', id: '' };

function AddArticle({ open, onClose, onSaved }: { open: boolean; onClose: () => void; onSaved: (a: any) => void }) {
  const { run, busy } = useAction();
  const [f, setF] = useState({ title: '', category: 'Operations', tags: '', summary: '', body: '', steps: '' });
  const ok = f.title.length >= 4 && f.summary.length >= 10 && f.body.length >= 10;
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>Share knowledge</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ pt: 1 }}>
          <TextField size="small" label="Title" value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />
          <Stack direction="row" spacing={2}><TextField size="small" fullWidth label="Category" value={f.category} onChange={(e) => setF({ ...f, category: e.target.value })} /><TextField size="small" fullWidth label="Tags (space separated)" value={f.tags} onChange={(e) => setF({ ...f, tags: e.target.value })} /></Stack>
          <TextField size="small" label="Summary (one or two sentences)" value={f.summary} onChange={(e) => setF({ ...f, summary: e.target.value })} multiline minRows={2} />
          <TextField size="small" label="Details (blank line between paragraphs)" value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} multiline minRows={4} />
          <TextField size="small" label="Steps (one per line, optional)" value={f.steps} onChange={(e) => setF({ ...f, steps: e.target.value })} multiline minRows={3} />
        </Stack>
      </DialogContent>
      <DialogActions><Button onClick={onClose}>Cancel</Button><Button variant="contained" disabled={!ok || busy === 'add'} onClick={() => run('add', () => api.post<any>('/smo/aura/knowledge', f), { success: 'Article added', then: onSaved })}>Publish</Button></DialogActions>
    </Dialog>
  );
}

export default function Knowledge() {
  const theme = useTheme();
  const nav = useNavigate();
  const [qs, setQs] = useQs(DEFAULTS);
  const [term, setTerm] = useState(qs.q);
  const [dlg, setDlg] = useState(false);
  useEffect(() => { const t = setTimeout(() => setQs({ q: term }), 300); return () => clearTimeout(t); }, [term]); // eslint-disable-line react-hooks/exhaustive-deps
  const res = useApi<any>('/smo/aura/knowledge', { params: { q: qs.q, category: qs.cat } });
  const articles: any[] = res.data?.articles ?? [];
  const sel = articles.find((a) => a.id === qs.id) ?? articles[0];
  return (
    <>
      <PageHeader icon={<MenuBook />} title="Knowledge" subtitle="How-to articles for every part of AURA, from EMS integration to the design gate. The AURA Assistant answers from the same articles, and your team can add its own." actions={<Button variant="contained" startIcon={<Add />} onClick={() => setDlg(true)}>Share knowledge</Button>} />
      <ErrorBox error={res.error} onRetry={res.reload} />
      <Stack direction={{ xs: 'column', md: 'row' }} spacing={2} sx={{ mb: 2 }} alignItems={{ md: 'center' }}>
        <TextField size="small" sx={{ minWidth: 340 }} placeholder="Search the knowledge base" value={term} onChange={(e) => setTerm(e.target.value)} InputProps={{ startAdornment: <InputAdornment position="start"><Search fontSize="small" /></InputAdornment> }} />
        <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
          <Chip label={`All (${res.data?.total ?? 0})`} clickable color={!qs.cat ? 'primary' : 'default'} onClick={() => setQs({ cat: '' })} />
          {(res.data?.categories ?? []).map((c: string) => <Chip key={c} label={c} clickable color={qs.cat === c ? 'primary' : 'default'} onClick={() => setQs({ cat: c })} />)}
        </Stack>
      </Stack>
      {!res.data ? <Loading rows={6} /> : (
        <Grid container spacing={2.5}>
          <Grid item xs={12} md={4}>
            <Section noPad title={`${articles.length} articles`}>
              {articles.length === 0 ? <EmptyState title="Nothing found" hint="Try another word, or share what you know." /> : articles.map((a) => (
                <Box key={a.id} onClick={() => setQs({ id: a.id })} sx={{ px: 2, py: 1.25, cursor: 'pointer', borderTop: `1px solid ${theme.palette.divider}`, borderLeft: `4px solid ${sel?.id === a.id ? brand.blue : 'transparent'}`, bgcolor: sel?.id === a.id ? alpha(brand.blue, 0.09) : undefined, '&:hover': { bgcolor: alpha(brand.blue, 0.05) } }}>
                  <Typography variant="body2" sx={{ fontWeight: 700 }}>{a.title}</Typography>
                  <Typography variant="caption" color="text.secondary" component="div">{a.category}{a.builtIn ? '' : ` · added by ${a.author}`}</Typography>
                </Box>
              ))}
            </Section>
          </Grid>
          <Grid item xs={12} md={8}>
            {!sel ? <EmptyState title="Select an article" /> : (
              <Section>
                <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap><Chip size="small" label={sel.category} color="primary" /><Typography variant="caption" color="text.secondary">{sel.id}</Typography>{sel.tags.map((t: string) => <Chip key={t} size="small" variant="outlined" label={t} />)}</Stack>
                <Typography variant="h5" sx={{ mt: 1 }}>{sel.title}</Typography>
                <Typography variant="body1" color="text.secondary" sx={{ mb: 1.5 }}>{sel.summary}</Typography>
                {sel.body.map((p: string, i: number) => <Typography key={i} variant="body2" sx={{ mb: 1.25, maxWidth: 820 }}>{p}</Typography>)}
                {sel.steps?.length > 0 && (
                  <Box sx={{ mt: 1.5 }}>
                    <Typography variant="subtitle2" sx={{ mb: 1 }}>Steps</Typography>
                    <Stack spacing={0.9}>{sel.steps.map((s: string, i: number) => <StepTag key={i} n={i + 1}>{s}</StepTag>)}</Stack>
                  </Box>
                )}
                {sel.links?.length > 0 && <Stack direction="row" spacing={1} sx={{ mt: 2 }} flexWrap="wrap" useFlexGap>{sel.links.map((l: any) => <Button key={l.path + l.label} size="small" variant="outlined" onClick={() => nav(l.path)}>{l.label}</Button>)}</Stack>}
              </Section>
            )}
          </Grid>
        </Grid>
      )}
      <AddArticle open={dlg} onClose={() => setDlg(false)} onSaved={(a) => { setDlg(false); res.reload(); setQs({ id: a.id }); }} />
    </>
  );
}
