import Hub from '@mui/icons-material/Hub';
import { Box, Button, Stack, Tab, Tabs, TextField, Typography } from '@mui/material';
import { useState } from 'react';
import { api } from '../api/client';
import { useAction, useApi } from '../api/hooks';
import { useAuth } from '../auth/AuthContext';
import { DataTable } from '../components/DataTable';
import { StatusChip } from '../components/StatusChip';
import { EmptyState, ErrorBox, Hint, PageHeader, Section } from '../components/ui';

export default function Sme() {
  const { canWrite } = useAuth();
  const { run, busy } = useAction();
  const apis = useApi<any[]>('/smo/sme/apis', { poll: 15_000 });
  const invokers = useApi<any[]>('/smo/sme/invokers');
  const [tab, setTab] = useState(0);
  const [q, setQ] = useState('');
  const [found, setFound] = useState<any | null>(null);

  const toggle = (a: any) => run('toggle', () => api.post(`/smo/sme/apis/${a.id}/${a.published ? 'unpublish' : 'publish'}`), { success: a.published ? 'API unpublished' : 'API published', then: apis.reload });

  return (
    <>
      <PageHeader title="Service management and exposure" subtitle="A CAPIF-style registry: providers publish service APIs, invokers discover and call them. Used for rApp-to-rApp and rApp-to-platform exposure over R1." icon={<Hub />} />
      <ErrorBox error={apis.error} onRetry={apis.reload} />
      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2.5 }}><Tab label="Service APIs" /><Tab label="Invokers" /><Tab label="Discover" /></Tabs>

      {tab === 0 && (
        <Section noPad><Box sx={{ p: 2 }}>
          <DataTable rows={apis.data} loading={apis.loading} rowKey={(r) => r.id} searchPlaceholder="Search APIs..." empty={{ title: 'No service APIs' }}
            columns={[{ key: 'name', header: 'API' }, { key: 'apiId', header: 'API id', mono: true }, { key: 'version', header: 'Version', width: 90 }, { key: 'providerName', header: 'Provider' }, { key: 'rapp', header: 'rApp', value: (r) => r.rappInstance?.name ?? 'platform' }, { key: 'status', header: 'Health', render: (r) => <StatusChip status={r.status} /> }, { key: 'published', header: 'Published', value: (r) => r.published, render: (r) => <StatusChip status={r.published ? 'PUBLISHED' : 'DRAFT'} label={r.published ? 'Published' : 'Not published'} /> },
              { key: 'act', header: '', sortable: false, render: (r) => canWrite ? <Button size="small" disabled={busy !== null} onClick={() => toggle(r)}>{r.published ? 'Unpublish' : 'Publish'}</Button> : null }]} />
        </Box></Section>
      )}
      {tab === 1 && (
        <Section noPad><Box sx={{ p: 2 }}>
          <DataTable rows={invokers.data} loading={invokers.loading} rowKey={(r) => r.id} empty={{ title: 'No API invokers' }}
            columns={[{ key: 'name', header: 'Invoker' }, { key: 'invokerId', header: 'Invoker id', mono: true }, { key: 'rapp', header: 'rApp', value: (r) => r.rappInstance?.name ?? '-' }, { key: 'apis', header: 'Allowed APIs', value: (r) => (r.allowedApis ?? []).join(', ') }, { key: 'auth', header: 'Auth', value: (r) => `${r.authProfile?.method ?? '-'}${r.authProfile?.mtls ? ' + mTLS' : ''}` }, { key: 'status', header: 'Status', render: (r) => <StatusChip status={r.status} /> }]} />
        </Box></Section>
      )}
      {tab === 2 && (
        <Section title="Discover published APIs" subtitle="What an authorised invoker sees when it queries the CAPIF discovery endpoint">
          <Stack direction="row" spacing={1.5} sx={{ mb: 2 }}>
            <TextField size="small" fullWidth placeholder="Search by name, API id or provider..." value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && run('discover', () => api.post('/smo/sme/discover', { q }), { then: setFound })} />
            <Button variant="contained" disabled={busy !== null} onClick={() => run('discover', () => api.post('/smo/sme/discover', { q }), { then: setFound })}>Discover</Button>
          </Stack>
          {!found ? <EmptyState title="Run a discovery query" hint="Leave the box empty to list every published API." /> : (
            <>
              <Typography variant="body2" sx={{ mb: 1 }}>{found.count} published API(s){found.query ? ` matching "${found.query}"` : ''}</Typography>
              <DataTable searchable={false} rows={found.apis} rowKey={(r: any) => r.id} columns={[{ key: 'name', header: 'API' }, { key: 'apiId', header: 'API id', mono: true }, { key: 'providerName', header: 'Provider' }, { key: 'endpoint', header: 'Endpoint', mono: true }]} />
            </>
          )}
          <Box sx={{ mt: 2 }}><Hint>Unpublished APIs never appear in discovery, and an invoker can only call the APIs listed in its allow-list.</Hint></Box>
        </Section>
      )}
    </>
  );
}
