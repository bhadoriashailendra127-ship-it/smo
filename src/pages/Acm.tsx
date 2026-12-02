import AccountTree from '@mui/icons-material/AccountTree';
import { Box, Chip, Grid, Stack, Tab, Tabs, Typography } from '@mui/material';
import { useState } from 'react';
import { useApi } from '../api/hooks';
import { DataTable } from '../components/DataTable';
import { JsonView } from '../components/JsonViewer';
import { StatusChip } from '../components/StatusChip';
import { ErrorBox, PageHeader, Section, ago } from '../components/ui';

export default function Acm() {
  const comps = useApi<any[]>('/smo/acm/compositions');
  const insts = useApi<any[]>('/smo/acm/instances', { poll: 15_000 });
  const [tab, setTab] = useState(0);
  const [sel, setSel] = useState<any | null>(null);

  return (
    <>
      <PageHeader title="Application component management" subtitle="Automation composition: a TOSCA description of the participants (Kubernetes, Helm, policy, HTTP) that make up an rApp, and the running instances of it." icon={<AccountTree />} />
      <ErrorBox error={comps.error ?? insts.error} onRetry={() => { comps.reload(); insts.reload(); }} />
      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2.5 }}><Tab label={`Compositions (${comps.data?.length ?? 0})`} /><Tab label={`Instances (${insts.data?.length ?? 0})`} /></Tabs>
      {tab === 0 && (
        <Grid container spacing={2.5}>
          <Grid item xs={12} lg={sel ? 7 : 12}>
            <Section noPad><Box sx={{ p: 2 }}>
              <DataTable rows={comps.data} loading={comps.loading} rowKey={(r) => r.id} onRowClick={setSel} selectedKey={sel?.id} empty={{ title: 'No compositions' }}
                columns={[{ key: 'name', header: 'Composition' }, { key: 'version', header: 'Version', width: 90 }, { key: 'participants', header: 'Participants', value: (r) => (r.definition?.participants ?? []).length }, { key: 'status', header: 'Status', render: (r) => <StatusChip status={r.status} /> }, { key: 'description', header: 'Description' }]} />
            </Box></Section>
          </Grid>
          {sel && (
            <Grid item xs={12} lg={5}>
              <Section title={sel.name} subtitle="Participants and elements">
                <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap sx={{ mb: 2 }}>{(sel.definition?.participants ?? []).map((p: any) => <Chip key={p.name} size="small" label={`${p.name} · ${p.type}`} variant="outlined" />)}</Stack>
                <JsonView value={sel.definition} maxHeight={380} />
              </Section>
            </Grid>
          )}
        </Grid>
      )}
      {tab === 1 && (
        <Section noPad><Box sx={{ p: 2 }}>
          <DataTable rows={insts.data} loading={insts.loading} rowKey={(r) => r.id} empty={{ title: 'No composition instances' }}
            columns={[{ key: 'name', header: 'Instance' }, { key: 'comp', header: 'Composition', value: (r) => `${r.composition?.name ?? ''} ${r.composition?.version ?? ''}` }, { key: 'rapp', header: 'rApp', value: (r) => r.rappInstance?.name ?? '-' }, { key: 'status', header: 'Status', render: (r) => <StatusChip status={r.status} /> },
              { key: 'parts', header: 'Participants', sortable: false, render: (r) => <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>{(r.participants ?? []).map((p: any) => <Chip key={p.name} size="small" label={`${p.name}: ${p.state}`} />)}</Stack> }, { key: 'createdAt', header: 'Created', render: (r) => <Typography variant="caption">{ago(r.createdAt)}</Typography> }]} />
        </Box></Section>
      )}
    </>
  );
}
