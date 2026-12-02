import Memory from '@mui/icons-material/Memory';
import { Box, Chip, Grid, Stack, Typography } from '@mui/material';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useApi } from '../api/hooks';
import { DataTable, type Column } from '../components/DataTable';
import { StatusChip } from '../components/StatusChip';
import { ErrorBox, PageHeader, Section, Stat, ago } from '../components/ui';

import { brand } from '../theme';
const FILTERS = ['ALL', 'RUNNING', 'DEGRADED', 'DEPLOYED', 'STOPPED', 'CREATED', 'FAILED', 'UNDEPLOYED'];

export default function Instances() {
  const nav = useNavigate();
  const inst = useApi<any[]>('/smo/rapp-instances', { poll: 10_000 });
  const [filter, setFilter] = useState('ALL');
  const all = inst.data ?? [];
  const rows = useMemo(() => all.filter((i) => filter === 'ALL' || i.status === filter), [all, filter]);
  const count = (s: string) => (s === 'ALL' ? all.length : all.filter((i) => i.status === s).length);

  const cols: Array<Column<any>> = [
    { key: 'name', header: 'Instance', render: (i) => <Box><Typography variant="body2" sx={{ fontWeight: 700 }}>{i.displayName ?? i.name}</Typography><Typography variant="caption" color="text.secondary">{i.name}</Typography></Box> },
    { key: 'package', header: 'Package', value: (i) => `${i.package?.displayName ?? ''} ${i.package?.version ?? ''}`, render: (i) => <Typography variant="body2">{i.package?.displayName} <Typography component="span" variant="caption" color="text.secondary">{i.package?.version}</Typography></Typography> },
    { key: 'status', header: 'Status', render: (i) => <StatusChip status={i.status} /> },
    { key: 'health', header: 'Health', render: (i) => <StatusChip status={i.health} /> },
    { key: 'replicas', header: 'Replicas', align: 'right', width: 90 },
    { key: 'ric', header: 'Near-RT RIC', value: (i) => i.nearRtRic?.name ?? '-' },
    { key: 'scope', header: 'Scope', value: (i) => (i.targetScope?.cells ?? []).join(', '), render: (i) => <Typography variant="caption" color="text.secondary">{(i.targetScope?.cells ?? []).length ? `${i.targetScope.cells.length} cell(s)` : 'All cells'}</Typography> },
    { key: 'lastTransitionAt', header: 'Last change', value: (i) => i.lastTransitionAt, render: (i) => ago(i.lastTransitionAt), width: 110 },
  ];

  return (
    <>
      <PageHeader title="rApp instances" subtitle="Running and prepared rApp deployments. Open one to operate it: scale, change configuration, roll back, stop or undeploy." icon={<Memory />} />
      <ErrorBox error={inst.error} onRetry={inst.reload} />
      <Grid container spacing={2} sx={{ mb: 2.5 }}>
        {[['Total', count('ALL'), undefined], ['Running', count('RUNNING'), brand.green], ['Degraded', count('DEGRADED'), brand.orange], ['Stopped / undeployed', count('STOPPED') + count('UNDEPLOYED'), undefined], ['Failed', count('FAILED'), '#D92D4A']].map(([l, v, c]) => (
          <Grid item xs={6} md={2.4} key={String(l)}><Section dense><Stat label={String(l)} value={v as number} color={c as string | undefined} /></Section></Grid>
        ))}
      </Grid>
      <Stack direction="row" spacing={1} sx={{ mb: 2 }} flexWrap="wrap" useFlexGap>
        {FILTERS.map((s) => <Chip key={s} clickable label={`${s === 'ALL' ? 'All' : s.charAt(0) + s.slice(1).toLowerCase()} · ${count(s)}`} color={filter === s ? 'primary' : 'default'} variant={filter === s ? 'filled' : 'outlined'} onClick={() => setFilter(s)} />)}
      </Stack>
      <Section noPad><Box sx={{ p: 2 }}>
        <DataTable rows={inst.data ? rows : null} loading={inst.loading} columns={cols} rowKey={(i) => i.id} onRowClick={(i) => nav(`/instances/${i.id}`)} defaultSort={{ key: 'lastTransitionAt', dir: 'desc' }} searchPlaceholder="Search instances..." empty={{ title: 'No instances', hint: 'Prime a package in the catalog, then create an instance.' }} />
      </Box></Section>
    </>
  );
}
