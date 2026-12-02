import SecurityIcon from '@mui/icons-material/Security';
import { Alert, Box, Button, Chip, Grid, Stack, Tab, Tabs, Typography } from '@mui/material';
import { useState } from 'react';
import { api } from '../api/client';
import { useAction, useApi } from '../api/hooks';
import { useAuth } from '../auth/AuthContext';
import { useConfirm } from '../components/ConfirmDialog';
import { DataTable } from '../components/DataTable';
import { JsonEditorDialog, JsonView } from '../components/JsonViewer';
import { StatusChip } from '../components/StatusChip';
import { ErrorBox, Hint, PageHeader, Section, Stat, fmtShort } from '../components/ui';
import { brand } from '../theme';

const SEV: Record<string, string> = { HIGH: brand.red, MEDIUM: brand.orange, LOW: brand.blue };
const NEW: Record<string, any> = {
  certificates: { name: '', usageType: 'CLIENT', description: '', privateKeyRef: 'ref:pki/example-client' },
  'transport-profiles': { name: '', protocols: ['NETCONF'], transportType: 'TLS', tlsVersionMin: 'TLS 1.2', tlsVersionMax: 'TLS 1.3', mtlsEnabled: true, verifyPeerCert: true, hostVerification: true, classification: 'INTERNAL', description: '' },
  'app-profiles': { name: '', protocolType: 'REST', authMethod: 'BASIC', classification: 'INTERNAL', description: '', config: { username: 'service-account', password: 'ref:vault/example' } },
  providers: { name: '', type: 'EMS', description: '', enabled: true },
  endpoints: { name: '', providerId: '', protocolType: 'REST', host: 'ems.example.net', port: 443, path: '/', tlsEnabled: true, enabled: true },
};

export default function Security() {
  const { isAdmin, canWrite } = useAuth();
  const confirm = useConfirm();
  const { run, busy } = useAction();
  const posture = useApi<any>('/netsec/posture');
  const certs = useApi<any[]>('/netsec/certificates');
  const tps = useApi<any[]>('/netsec/transport-profiles');
  const aps = useApi<any[]>('/netsec/app-profiles');
  const prov = useApi<any[]>('/netsec/providers');
  const eps = useApi<any[]>('/netsec/endpoints');
  const [tab, setTab] = useState(0);
  const [edit, setEdit] = useState<{ kind: string; row: any } | null>(null);
  const [test, setTest] = useState<any | null>(null);
  const [rc, setRc] = useState<any | null>(null);
  const reloadAll = () => { posture.reload(); certs.reload(); tps.reload(); aps.reload(); prov.reload(); eps.reload(); };
  const sev = (s: string) => (posture.data?.findings ?? []).filter((f: any) => f.severity === s).length;
  const canEdit = isAdmin || canWrite;

  const actions = (kind: string) => (r: any) => canEdit ? (
    <Stack direction="row" spacing={0.5}>
      <Button size="small" onClick={() => setEdit({ kind, row: r })}>Edit</Button>
      <Button size="small" color="error" onClick={async () => { if (await confirm({ title: `Delete "${r.name}"?`, body: 'Items that reference it will lose that setting.', confirmLabel: 'Delete', danger: true })) await run('d', () => api.del(`/netsec/${kind}/${r.id}`), { success: 'Deleted', then: reloadAll }); }}>Delete</Button>
    </Stack>) : null;
  const addBtn = (kind: string) => canEdit ? <Button size="small" variant="contained" onClick={() => setEdit({ kind, row: { ...NEW[kind] } })}>Add</Button> : undefined;
  const strip = (r: any) => { const o = { ...r }; for (const k of ['id', 'createdAt', 'updatedAt', 'clientCertificate', 'caBundle', '_count', 'provider', 'transportSecurityProfile', 'applicationSecurityProfile', 'defaultTransportProfile', 'defaultApplicationProfile', 'hasPrivateKey', 'certPem', 'caChainPem', 'fingerprintSha256', 'subject', 'issuer', 'validFrom', 'validTo']) delete o[k]; return o; };

  return (
    <>
      <PageHeader title="Security and southbound" subtitle="Everything that protects the connections from the SMO to EMS, Near-RT RIC, O-Cloud and O-RUs: certificates, transport (TLS, mTLS) profiles, application authentication profiles, providers and endpoints. Private keys and passwords are never stored here, only references to the secret store." icon={<SecurityIcon />} />
      <ErrorBox error={posture.error ?? certs.error ?? tps.error ?? aps.error ?? prov.error ?? eps.error} onRetry={reloadAll} />
      <Grid container spacing={2} sx={{ mb: 2.5 }}>
        {[['Certificates', posture.data?.counts.certificates, brand.blue], ['Transport profiles', posture.data?.counts.transportProfiles, brand.violet], ['Endpoints', posture.data?.counts.endpoints, brand.teal], ['High findings', sev('HIGH'), brand.red], ['Medium findings', sev('MEDIUM'), brand.orange], ['Low findings', sev('LOW'), brand.blue]].map(([l, v, c]) => <Grid item xs={6} md={2} key={l as string}><Section dense sx={{ borderTop: `3px solid ${c}` }}><Stat label={l as string} value={(v as number) ?? '-'} color={c as string} /></Section></Grid>)}
      </Grid>
      <Tabs value={tab} onChange={(_, v) => setTab(v)} variant="scrollable" scrollButtons="auto" sx={{ mb: 2.5 }}>{['Posture', 'Providers and endpoints', 'Transport profiles', 'Application profiles', 'Certificates'].map((t) => <Tab key={t} label={t} />)}</Tabs>

      {tab === 0 && (
        <Section title="Security posture" subtitle={posture.data ? `Checked ${fmtShort(posture.data.checkedAt)}` : undefined}>
          {(posture.data?.findings ?? []).length === 0 ? <Alert severity="success">No findings: certificates are valid, peers are verified and every endpoint uses TLS.</Alert> : (
            <Stack spacing={1}>{(posture.data?.findings ?? []).map((f: any, i: number) => <Alert key={i} severity={f.severity === 'HIGH' ? 'error' : f.severity === 'MEDIUM' ? 'warning' : 'info'}><b>{f.subject}</b>: {f.message}</Alert>)}</Stack>
          )}
          <Hint sx={{ mt: 2 }}>Transport security for the user-facing console terminates at the ingress; the platform enforces TLS 1.2 or higher for every southbound profile and rejects older versions.</Hint>
        </Section>
      )}
      {tab === 1 && (
        <Stack spacing={2.5}>
          <Section title="Providers" subtitle="Southbound systems: EMS, Near-RT RIC, O-Cloud, O-RU managers" actions={addBtn('providers')} noPad><Box sx={{ p: 2 }}>
            <DataTable rows={prov.data} loading={prov.loading} rowKey={(r) => r.id} onRowClick={(r) => run('rc', () => api.get<any>(`/netsec/runtime-config/providers/${r.id}`), { then: setRc })}
              columns={[{ key: 'name', header: 'Provider' }, { key: 'type', header: 'Type' }, { key: 't', header: 'Default transport', value: (r) => r.defaultTransportProfile?.name ?? '' , render: (r) => r.defaultTransportProfile?.name ?? '-' }, { key: 'a', header: 'Default authentication', value: (r) => r.defaultApplicationProfile?.name ?? '', render: (r) => r.defaultApplicationProfile?.name ?? '-' }, { key: 'n', header: 'Endpoints', value: (r) => r._count?.endpoints ?? 0, align: 'right', render: (r) => r._count?.endpoints ?? 0 }, { key: 'enabled', header: 'State', render: (r) => <StatusChip status={r.enabled ? 'ENABLED' : 'DISABLED'} /> }, { key: 'act', header: '', sortable: false, render: actions('providers') }]} />
            <Typography variant="caption" color="text.secondary">Select a provider to see the effective, secret-free runtime configuration.</Typography>
          </Box></Section>
          <Section title="Endpoints" subtitle="Run a connection test: DNS, TLS handshake, peer verification and authentication (simulated)" actions={addBtn('endpoints')} noPad><Box sx={{ p: 2 }}>
            <DataTable rows={eps.data} loading={eps.loading} rowKey={(r) => r.id}
              columns={[{ key: 'name', header: 'Endpoint' }, { key: 'provider', header: 'Provider', value: (r) => r.provider?.name ?? '', render: (r) => r.provider?.name }, { key: 'protocolType', header: 'Protocol' }, { key: 'addr', header: 'Address', mono: true, value: (r) => `${r.host}:${r.port}${r.path ?? ''}`, render: (r) => `${r.tlsEnabled ? 'https' : 'http'}://${r.host}:${r.port}${r.path ?? ''}` }, { key: 'tlsEnabled', header: 'TLS', render: (r) => <StatusChip status={r.tlsEnabled ? 'ENABLED' : 'DISABLED'} tone={r.tlsEnabled ? 'good' : 'bad'} /> },
                { key: 'act', header: '', sortable: false, render: (r) => <Stack direction="row" spacing={0.5}><Button size="small" disabled={busy !== null} onClick={() => run('t', () => api.post<any>(`/netsec/endpoints/${r.id}/test`, {}), { then: setTest })}>Test</Button>{actions('endpoints')(r)}</Stack> }]} />
          </Box></Section>
        </Stack>
      )}
      {tab === 2 && <Section title="Transport security profiles" subtitle="TLS versions, mutual TLS, cipher suites and verification" actions={addBtn('transport-profiles')} noPad><Box sx={{ p: 2 }}>
        <DataTable rows={tps.data} loading={tps.loading} rowKey={(r) => r.id} columns={[{ key: 'name', header: 'Profile' }, { key: 'protocols', header: 'Protocols', render: (r) => <Stack direction="row" spacing={0.5}>{(r.protocols ?? []).map((p: string) => <Chip key={p} size="small" label={p} />)}</Stack>, value: (r) => (r.protocols ?? []).join(' ') }, { key: 'tls', header: 'TLS', value: (r) => r.tlsVersionMin, render: (r) => `${r.tlsVersionMin} to ${r.tlsVersionMax}` }, { key: 'mtlsEnabled', header: 'mTLS', render: (r) => <StatusChip status={r.mtlsEnabled ? 'ENABLED' : 'DISABLED'} tone={r.mtlsEnabled ? 'good' : 'neutral'} /> }, { key: 'verifyPeerCert', header: 'Verify peer', render: (r) => <StatusChip status={r.verifyPeerCert ? 'YES' : 'NO'} tone={r.verifyPeerCert ? 'good' : 'bad'} /> }, { key: 'classification', header: 'Class' }, { key: 'act', header: '', sortable: false, render: actions('transport-profiles') }]} />
      </Box></Section>}
      {tab === 3 && <Section title="Application security profiles" subtitle="How the SMO authenticates to each system. Secrets are references to the secret store (for example ref:vault/name)." actions={addBtn('app-profiles')} noPad><Box sx={{ p: 2 }}>
        <DataTable rows={aps.data} loading={aps.loading} rowKey={(r) => r.id} columns={[{ key: 'name', header: 'Profile' }, { key: 'protocolType', header: 'Protocol' }, { key: 'authMethod', header: 'Authentication' }, { key: 'classification', header: 'Class' }, { key: 'cfg', header: 'Credentials', value: () => '', render: (r) => <Typography variant="caption" sx={{ fontFamily: 'monospace' }}>{Object.keys(r.config ?? {}).length ? `${Object.keys(r.config).join(', ')} (references only)` : 'none'}</Typography> }, { key: 'act', header: '', sortable: false, render: actions('app-profiles') }]} />
      </Box></Section>}
      {tab === 4 && <Section title="Certificates" subtitle="Public certificates and CA bundles. Private keys are never uploaded: only a reference to the key in the secret store." actions={addBtn('certificates')} noPad><Box sx={{ p: 2 }}>
        <DataTable rows={certs.data} loading={certs.loading} rowKey={(r) => r.id} columns={[{ key: 'name', header: 'Name' }, { key: 'usageType', header: 'Use' }, { key: 'subject', header: 'Subject' }, { key: 'validTo', header: 'Valid until', render: (r) => r.validTo ? fmtShort(r.validTo) : '-' }, { key: 'hasPrivateKey', header: 'Key held in', render: (r) => (r.hasPrivateKey ? 'Secret store' : 'n/a') }, { key: 'fingerprintSha256', header: 'Fingerprint', mono: true, render: (r) => String(r.fingerprintSha256 ?? '').slice(0, 17) }, { key: 'act', header: '', sortable: false, render: actions('certificates') }]} />
      </Box></Section>}

      <JsonEditorDialog open={!!edit} title={edit?.row?.id ? `Edit ${edit.kind.replace('-', ' ')}` : `Add ${edit?.kind.replace('-', ' ')}`} initial={edit ? (edit.row.id ? strip(edit.row) : edit.row) : {}} onClose={() => setEdit(null)}
        onSave={(v) => run('s', () => (edit!.row.id ? api.put(`/netsec/${edit!.kind}/${edit!.row.id}`, v) : api.post(`/netsec/${edit!.kind}`, v)), { success: 'Saved', then: () => { setEdit(null); reloadAll(); } })} />
      <JsonEditorDialog open={!!test} title={`Connection test: ${test?.endpoint ?? ''}`} initial={test ?? {}} onClose={() => setTest(null)} onSave={() => setTest(null)} saveLabel="Close" />
      <JsonEditorDialog open={!!rc} title={`Runtime configuration: ${rc?.provider?.name ?? ''}`} initial={rc ?? {}} onClose={() => setRc(null)} onSave={() => setRc(null)} saveLabel="Close" />
      {false && <JsonView value={null} />}
    </>
  );
}
