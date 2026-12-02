import FactCheck from '@mui/icons-material/FactCheck';
import { Alert, Box, Button, Chip, Grid, Stack, TextField, Typography } from '@mui/material';
import { useState } from 'react';
import { api } from '../api/client';
import { useAction, useApi } from '../api/hooks';
import { DataTable } from '../components/DataTable';
import { JsonEditorDialog } from '../components/JsonViewer';
import { ErrorBox, PageHeader, Section, Stat, fmtTime } from '../components/ui';
import { brand } from '../theme';

export default function Audit() {
  const { run, busy } = useAction();
  const [q, setQ] = useState('');
  const [actor, setActor] = useState('');
  const [action, setAction] = useState('');
  const [view, setView] = useState<any | null>(null);
  const [verify, setVerify] = useState<any | null>(null);
  const rows = useApi<any[]>('/smo/audit', { params: { q, actor, action, limit: 300 }, poll: 30000 });
  const doVerify = () => run('v', () => api.get<any>('/smo/audit/verify'), { then: setVerify });

  return (
    <>
      <PageHeader title="Audit ledger" subtitle="Every state change, login and automated action is written to an append-only ledger. Each record carries the hash of the previous one, so any later edit breaks the chain and is detected by Verify." icon={<FactCheck />}
        actions={<Stack direction="row" spacing={1}><Button variant="contained" disabled={busy !== null} onClick={doVerify}>Verify chain</Button><Button variant="outlined" onClick={() => run('c', () => api.download('/smo/audit/export.csv', 'hcltech-aura-smo-audit.csv', { q, actor, action }), { success: 'CSV downloaded' })}>Export CSV</Button></Stack>} />
      <ErrorBox error={rows.error} onRetry={rows.reload} />
      {verify && <Alert severity={verify.valid ? 'success' : 'error'} sx={{ mb: 2.5 }}>{verify.valid ? `Chain intact: ${verify.checked} records verified.` : `Chain broken at record ${verify.brokenAtSeq}.`} Head hash <Box component="code" sx={{ fontSize: 12 }}>{String(verify.headHash ?? '').slice(0, 24)}...</Box></Alert>}
      <Grid container spacing={2} sx={{ mb: 2.5 }}>
        <Grid item xs={6} md={3}><Section dense sx={{ borderTop: `3px solid ${brand.blue}` }}><Stat label="Records shown" value={rows.data?.length ?? 0} /></Section></Grid>
        <Grid item xs={6} md={3}><Section dense sx={{ borderTop: `3px solid ${brand.violet}` }}><Stat label="Latest sequence" value={rows.data?.[0]?.seq ?? '-'} /></Section></Grid>
        <Grid item xs={6} md={3}><Section dense sx={{ borderTop: `3px solid ${brand.teal}` }}><Stat label="Distinct actors" value={new Set((rows.data ?? []).map((r) => r.actor)).size} /></Section></Grid>
        <Grid item xs={6} md={3}><Section dense sx={{ borderTop: `3px solid ${brand.green}` }}><Stat label="Integrity" value={verify ? (verify.valid ? 'Intact' : 'Broken') : 'Not checked'} color={verify ? (verify.valid ? brand.green : brand.red) : undefined} /></Section></Grid>
      </Grid>
      <Section noPad>
        <Box sx={{ p: 2 }}>
          <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5} sx={{ mb: 1.5 }}>
            <TextField size="small" label="Search text" value={q} onChange={(e) => setQ(e.target.value)} />
            <TextField size="small" label="Actor" value={actor} onChange={(e) => setActor(e.target.value)} />
            <TextField size="small" label="Action" placeholder="for example FLOW_STARTED" value={action} onChange={(e) => setAction(e.target.value.toUpperCase())} />
          </Stack>
          <DataTable rows={rows.data} loading={rows.loading} rowKey={(r) => r.id} searchable={false} pageSize={15} onRowClick={setView} defaultSort={{ key: 'seq', dir: 'desc' }}
            columns={[{ key: 'seq', header: '#', align: 'right', width: 70 }, { key: 'createdAt', header: 'Time', render: (r) => fmtTime(r.createdAt) }, { key: 'actor', header: 'Actor' }, { key: 'action', header: 'Action', render: (r) => <Chip size="small" variant="outlined" label={r.action} sx={{ fontFamily: 'monospace', fontSize: 11 }} /> }, { key: 'entityType', header: 'Entity' }, { key: 'summary', header: 'Summary', render: (r) => <Typography variant="body2" sx={{ maxWidth: 480 }}>{r.summary}</Typography> }, { key: 'hash', header: 'Hash', mono: true, render: (r) => String(r.hash).slice(0, 10) }]} />
        </Box>
      </Section>
      <JsonEditorDialog open={!!view} title={`Record #${view?.seq}`} initial={view ?? {}} onClose={() => setView(null)} onSave={() => setView(null)} saveLabel="Close" />
    </>
  );
}
