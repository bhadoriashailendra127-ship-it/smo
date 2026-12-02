import Stream from '@mui/icons-material/Stream';
import { Box, Grid } from '@mui/material';
import { useApi } from '../api/hooks';
import { DataTable } from '../components/DataTable';
import { StatusChip } from '../components/StatusChip';
import { ErrorBox, PageHeader, Section, Stat, SyntheticBadge, num } from '../components/ui';

import { brand } from '../theme';
export default function Kafka() {
  const topics = useApi<any[]>('/smo/kafka/topics', { poll: 8_000 });
  const counters = useApi<Record<string, number>>('/smo/kafka/counters', { poll: 8_000 });
  const t = topics.data ?? [];
  return (
    <>
      <PageHeader title="Event bus" subtitle="Kafka topics that carry faults, performance data and heartbeats between the EMS adapters, the SMO and the rApps." icon={<Stream />} actions={<SyntheticBadge />} />
      <ErrorBox error={topics.error} onRetry={topics.reload} />
      <Grid container spacing={2} sx={{ mb: 2.5 }}>
        <Grid item xs={6} md={3}><Section dense><Stat label="Topics" value={t.length} /></Section></Grid>
        <Grid item xs={6} md={3}><Section dense><Stat label="Events / sec" value={num(t.reduce((a, x) => a + (x.eventsPerSec ?? 0), 0))} /></Section></Grid>
        <Grid item xs={6} md={3}><Section dense><Stat label="Consumer lag" value={num(t.reduce((a, x) => a + (x.consumerLag ?? 0), 0))} color={t.reduce((a, x) => a + (x.consumerLag ?? 0), 0) > 1000 ? brand.orange : undefined} /></Section></Grid>
        <Grid item xs={6} md={3}><Section dense><Stat label="Published since start" value={num(Object.values(counters.data ?? {}).reduce((a, b) => a + b, 0))} sub={Object.entries(counters.data ?? {}).map(([k, v]) => `${k}: ${v}`).join(' · ')} /></Section></Grid>
      </Grid>
      <Section noPad><Box sx={{ p: 2 }}>
        <DataTable rows={topics.data} loading={topics.loading} rowKey={(r) => r.id} searchPlaceholder="Search topics..." columns={[{ key: 'name', header: 'Topic', mono: true }, { key: 'partitions', header: 'Partitions', align: 'right' }, { key: 'replication', header: 'RF', align: 'right', width: 60 }, { key: 'eventsPerSec', header: 'Events/s', align: 'right', render: (r) => num(r.eventsPerSec) }, { key: 'consumerLag', header: 'Lag', align: 'right', render: (r) => num(r.consumerLag) }, { key: 'retentionHours', header: 'Retention (h)', align: 'right' }, { key: 'producers', header: 'Producers', value: (r) => (r.producers ?? []).join(', ') }, { key: 'consumers', header: 'Consumers', value: (r) => (r.consumers ?? []).join(', ') }, { key: 'status', header: 'Status', render: (r) => <StatusChip status={r.status} /> }]} />
      </Box></Section>
    </>
  );
}
