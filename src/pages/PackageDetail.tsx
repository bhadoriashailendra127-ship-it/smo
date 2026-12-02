import CheckCircle from '@mui/icons-material/CheckCircle';
import ErrorIcon from '@mui/icons-material/Error';
import Inventory2 from '@mui/icons-material/Inventory2';
import WarningAmber from '@mui/icons-material/WarningAmber';
import { Box, Button, Chip, Grid, Stack, Tab, Tabs, Typography } from '@mui/material';
import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useApi } from '../api/hooks';
import { useAuth } from '../auth/AuthContext';
import { DataTable } from '../components/DataTable';
import { EventTimeline } from '../components/EventTimeline';
import { JsonView } from '../components/JsonViewer';
import { LifecycleStepper } from '../components/LifecycleStepper';
import { ActionBar, CreateInstanceDialog, usePackageActions } from '../components/RappActions';
import { StatusChip } from '../components/StatusChip';
import { EmptyState, ErrorBox, Hint, KV, Loading, PageHeader, Section, fmtTime } from '../components/ui';
import { brand } from '../theme';

const TABS = ['Overview', 'Descriptor', 'Validation', 'Definitions', 'Events', 'Instances'] as const;

export default function PackageDetail() {
  const { id = '' } = useParams();
  const nav = useNavigate();
  const { canWrite } = useAuth();
  const pkg = useApi<any>(`/smo/rapp-packages/${id}`, { poll: 10_000 });
  const phases = useApi<any[]>('/smo/lifecycle/phases');
  const events = useApi<any[]>(`/smo/rapp-packages/${id}/events`, { poll: 10_000 });
  const [tab, setTab] = useState<(typeof TABS)[number]>('Overview');
  const [create, setCreate] = useState(false);
  const pa = usePackageActions(() => { pkg.reload(); events.reload(); });
  const p = pkg.data;

  if (pkg.error && !p) return <><PageHeader title="Package" icon={<Inventory2 />} /><ErrorBox error={pkg.error} onRetry={pkg.reload} /><Button onClick={() => nav('/catalog')}>Back to catalog</Button></>;
  if (!p) return <><PageHeader title="Package" icon={<Inventory2 />} /><Loading rows={6} /></>;
  const report = p.validationReport;
  const d = p.descriptor ?? {};

  return (
    <>
      <PageHeader title={p.displayName} icon={<Inventory2 />} badge={<StatusChip status={p.status} />}
        subtitle={<>{p.name}:{p.version} · {p.vendor} · {p.category}</>}
        actions={<><Button onClick={() => nav('/catalog')}>Catalog</Button><Button variant="outlined" disabled={p.status !== 'PRIMED' || !canWrite} onClick={() => setCreate(true)}>Instantiate...</Button></>} />

      <Section sx={{ mb: 2.5 }}>
        <LifecycleStepper phases={phases.data ?? []} active={p.phaseIndex} failed={p.status === 'FAILED'} />
        <Box sx={{ mt: 2 }}><ActionBar actions={p.actions} busy={pa.busy} onRun={(a) => pa.exec(p.id, p.displayName, a)} size="medium" /></Box>
        {p.status === 'FAILED' && <Hint severity="error" sx={{ mt: 2 }}>Validation failed. Open the Validation tab to see which checks need attention, then fix the descriptor and validate again.</Hint>}
      </Section>

      <Tabs value={tab} onChange={(_, v) => setTab(v)} variant="scrollable" scrollButtons="auto" sx={{ mb: 2.5 }}>
        {TABS.map((t) => <Tab key={t} value={t} label={t === 'Instances' ? `Instances (${p._count?.instances ?? 0})` : t} />)}
      </Tabs>

      {tab === 'Overview' && (
        <Grid container spacing={2.5}>
          <Grid item xs={12} md={7}>
            <Section title="About this rApp">
              <Typography variant="body2" sx={{ mb: 2 }}>{p.description || 'No description.'}</Typography>
              <KV cols={3} items={[['Package type', p.packageType], ['Version', p.version], ['Vendor', p.vendor], ['Category', p.category], ['Uploaded by', p.createdBy], ['Uploaded', fmtTime(p.createdAt)], ['Onboarded', fmtTime(p.onboardedAt)], ['Primed', fmtTime(p.primedAt)], ['Helm chart', d.helm ? `${d.helm.chart}@${d.helm.version ?? '?'}` : '-']]} />
            </Section>
          </Grid>
          <Grid item xs={12} md={5}>
            <Section title="Data sources and security" subtitle="From the application descriptor">
              <KV cols={2} items={[
                ['Reads CM / PM / FM', ['cm', 'pm', 'fm'].map((k) => d.dataSources?.[k] ? k.toUpperCase() : null).filter(Boolean).join(' · ') || '-'],
                ['Vendors', Array.isArray(d.dataSources?.vendors) ? d.dataSources.vendors.join(', ') : '-'],
                ['Runs as non-root', d.security?.runAsNonRoot === false ? 'No' : 'Yes'],
                ['Read-only root FS', d.security?.readOnlyRootFilesystem ? 'Yes' : 'No'],
                ['Network policy', d.security?.networkPolicy ?? '-'],
                ['Authentication', d.security?.authentication ?? '-'],
              ]} />
              {p.packageManifest?.signature && <Box sx={{ mt: 2 }}><Chip size="small" color="success" variant="outlined" label={`Signed · ${p.packageManifest.signature.algorithm} · ${p.packageManifest.signature.signer}`} /></Box>}
            </Section>
          </Grid>
          <Grid item xs={12} md={6}>
            <Section title="R1 services consumed" subtitle="What this rApp reads from the platform">
              <DataTable rows={p.r1Services?.consumes ?? []} rowKey={(r: any) => r.name} searchable={false} columns={[{ key: 'name', header: 'Name' }, { key: 'service', header: 'Service' }, { key: 'interface', header: 'Interface', render: (r: any) => r.interface ? <Chip size="small" label={r.interface} sx={{ bgcolor: `${brand.violet}22`, color: brand.violet }} /> : '-' }, { key: 'purpose', header: 'Purpose' }]} empty={{ title: 'Nothing consumed' }} />
            </Section>
          </Grid>
          <Grid item xs={12} md={6}>
            <Section title="R1 services produced" subtitle="What this rApp offers back">
              <DataTable rows={p.r1Services?.produces ?? []} rowKey={(r: any) => r.name} searchable={false} columns={[{ key: 'name', header: 'Name' }, { key: 'serviceType', header: 'Type' }, { key: 'version', header: 'Version' }, { key: 'description', header: 'Description' }]} empty={{ title: 'Nothing produced' }} />
            </Section>
          </Grid>
        </Grid>
      )}

      {tab === 'Descriptor' && (
        <Grid container spacing={2.5}>
          <Grid item xs={12} lg={7}><Section title="Application descriptor (ASD)"><JsonView value={d} maxHeight={560} /></Section></Grid>
          <Grid item xs={12} lg={5}><Section title="Package manifest"><JsonView value={p.packageManifest ?? {}} maxHeight={560} /></Section></Grid>
        </Grid>
      )}

      {tab === 'Validation' && (
        <Section title="Validation report" subtitle={report ? `Result: ${report.valid ? 'passed' : 'failed'}` : undefined}>
          {!report ? <EmptyState title="Not validated yet" hint="Run Validate from the action bar above. The SMO checks metadata, image pinning, resource limits, Helm references, R1 declarations and A1 templates." /> : (
            <Stack spacing={1.25}>
              <Stack direction="row" spacing={3}>
                <Typography variant="body2"><b>{report.summary.passed}</b> passed</Typography>
                <Typography variant="body2"><b>{report.summary.warnings}</b> warnings</Typography>
                <Typography variant="body2"><b>{report.summary.failures}</b> failed</Typography>
              </Stack>
              {report.checks.map((c: any) => (
                <Stack key={c.id} direction="row" spacing={1.5} alignItems="flex-start" sx={{ p: 1.25, borderRadius: 2.5, border: (t) => `1px solid ${t.palette.divider}` }}>
                  {c.status === 'PASS' ? <CheckCircle sx={{ color: brand.green }} /> : c.status === 'WARN' ? <WarningAmber sx={{ color: brand.orange }} /> : <ErrorIcon color="error" />}
                  <Box><Typography variant="body2" sx={{ fontWeight: 700 }}>{c.title}</Typography><Typography variant="body2" color="text.secondary">{c.message}</Typography></Box>
                </Stack>
              ))}
            </Stack>
          )}
        </Section>
      )}

      {tab === 'Definitions' && (
        <Grid container spacing={2.5}>
          <Grid item xs={12} md={6}><Section title="A1 policy templates"><JsonView value={p.a1PolicyTemplates ?? []} maxHeight={320} /></Section></Grid>
          <Grid item xs={12} md={6}><Section title="DME information types and jobs"><JsonView value={p.dmeDefinition ?? {}} maxHeight={320} /></Section></Grid>
          <Grid item xs={12} md={6}><Section title="SME (CAPIF) service APIs"><JsonView value={p.smeDefinition ?? {}} maxHeight={320} /></Section></Grid>
          <Grid item xs={12} md={6}><Section title="ACM composition (TOSCA)"><JsonView value={p.acmDefinition ?? {}} maxHeight={320} /></Section></Grid>
          {p.mlModelDefinition && <Grid item xs={12}><Section title="AI/ML model definition"><JsonView value={p.mlModelDefinition} maxHeight={320} /></Section></Grid>}
        </Grid>
      )}

      {tab === 'Events' && (
        <Section title="Lifecycle events" subtitle="Package and instance events, newest first">
          <EventTimeline items={(events.data ?? []).map((e: any) => ({ id: e.id, at: e.createdAt, title: e.eventType.replace(/_/g, ' '), message: e.message, status: e.toStatus, actor: e.createdBy }))} empty="No events recorded for this package." />
        </Section>
      )}

      {tab === 'Instances' && (
        <Section title="Instances of this package" actions={<Button size="small" variant="contained" disabled={p.status !== 'PRIMED' || !canWrite} onClick={() => setCreate(true)}>New instance</Button>}>
          <DataTable rows={p.instances} rowKey={(r: any) => r.id} onRowClick={(r: any) => nav(`/instances/${r.id}`)} searchable={false} empty={{ title: 'No instances yet', hint: p.status === 'PRIMED' ? 'Create one to deploy this rApp.' : 'Prime the package first to be able to create instances.' }}
            columns={[{ key: 'name', header: 'Instance' }, { key: 'status', header: 'Status', render: (r: any) => <StatusChip status={r.status} /> }, { key: 'health', header: 'Health', render: (r: any) => <StatusChip status={r.health} /> }, { key: 'replicas', header: 'Replicas', align: 'right' }, { key: 'ric', header: 'Near-RT RIC', value: (r: any) => r.nearRtRic?.name ?? '-' }]} />
        </Section>
      )}
      <CreateInstanceDialog open={create} pkg={p} onClose={() => setCreate(false)} onCreated={(iid) => nav(`/instances/${iid}`)} />
    </>
  );
}
