import SettingsInputAntenna from '@mui/icons-material/SettingsInputAntenna';
import { Box, Button, Chip, Grid, Stack, TextField, Typography } from '@mui/material';
import { useState } from 'react';
import { api } from '../api/client';
import { useAction, useApi } from '../api/hooks';
import { useAuth } from '../auth/AuthContext';
import { JsonEditorDialog } from '../components/JsonViewer';
import { StatusChip } from '../components/StatusChip';
import { EmptyState, ErrorBox, Hint, KV, Loading, PageHeader, Section, SyntheticBadge, ago } from '../components/ui';
import { brand, ifaceColor } from '../theme';

export default function Fronthaul() {
  const { canWrite } = useAuth();
  const { run, busy } = useAction();
  const s = useApi<any[]>('/smo/fronthaul/sessions', { poll: 12_000 });
  const [edit, setEdit] = useState<{ id: string; key: 'carrierConfig' | 'beamformingConfig'; value: any } | null>(null);
  const [ver, setVer] = useState<Record<string, string>>({});

  return (
    <>
      <PageHeader title="Fronthaul and M-plane" subtitle="Open fronthaul control of the O-RUs: PTP timing (G.8275.1), carrier and beamforming configuration, and dual-bank software management over the M-plane (NETCONF)." icon={<SettingsInputAntenna />}
        badge={<Chip size="small" label="M-plane" sx={{ bgcolor: `${ifaceColor['M-PLANE']}22`, color: ifaceColor['M-PLANE'], fontWeight: 800 }} />} actions={<SyntheticBadge />} />
      <ErrorBox error={s.error} onRetry={s.reload} />
      {!s.data ? <Loading rows={4} /> : !s.data.length ? <EmptyState title="No fronthaul sessions" hint="Generate synthetic data from the EMS hub to create O-RU sessions." /> : (
        <Grid container spacing={2.5}>
          {s.data.map((x) => {
            const stagedBank = ['A', 'B'].find((b) => x.swBanks?.[b]?.state === 'STAGED');
            return (
              <Grid item xs={12} xl={6} key={x.id}>
                <Section title={x.oru?.name} subtitle={`${x.oru?.vendor} · ${x.oru?.neVersion ?? ''} · DU ${x.du?.name ?? '-'} · ${x.topologyModel}`} actions={<StatusChip status={x.status} />}>
                  <Stack spacing={2.5}>
                    <Box>
                      <Typography variant="overline" color="text.secondary">Timing</Typography>
                      <Stack direction="row" spacing={3} alignItems="center" flexWrap="wrap" useFlexGap>
                        <KV cols={3} items={[['PTP state', <StatusChip status={x.ptpState} />], ['Profile', x.ptpProfile], ['Clock offset', `${x.clockOffsetNs} ns`], ['Last sync', ago(x.lastSyncAt)]]} />
                        <Button size="small" variant="outlined" disabled={!canWrite || busy !== null} onClick={() => run('ptp', () => api.post(`/smo/fronthaul/sessions/${x.id}/ptp-resync`), { success: 'PTP re-locked', then: s.reload })}>Re-sync PTP</Button>
                      </Stack>
                      {x.ptpState !== 'LOCKED' && <Hint severity="warning" sx={{ mt: 1.5 }}>The O-RU is not locked to the grandmaster. Radio quality degrades until timing is restored.</Hint>}
                    </Box>
                    <Box>
                      <Stack direction="row" justifyContent="space-between" alignItems="center"><Typography variant="overline" color="text.secondary">Carrier and beamforming</Typography><Stack direction="row" spacing={0.5}><Button size="small" disabled={!canWrite} onClick={() => setEdit({ id: x.id, key: 'carrierConfig', value: x.carrierConfig })}>Edit carrier</Button><Button size="small" disabled={!canWrite} onClick={() => setEdit({ id: x.id, key: 'beamformingConfig', value: x.beamformingConfig })}>Edit beams</Button></Stack></Stack>
                      <KV cols={4} items={[...Object.entries(x.carrierConfig ?? {}).map(([k, v]) => [k, String(v)] as [string, string]), ...Object.entries(x.beamformingConfig ?? {}).map(([k, v]) => [`beam ${k}`, String(v)] as [string, string])]} />
                    </Box>
                    <Box>
                      <Typography variant="overline" color="text.secondary">Software banks (dual-bank)</Typography>
                      <Stack direction="row" spacing={1.5} sx={{ mt: 0.5 }}>
                        {['A', 'B'].map((b) => {
                          const bank = x.swBanks?.[b] ?? {};
                          const active = x.activeSwBank === b;
                          return (
                            <Box key={b} sx={{ flex: 1, p: 1.5, borderRadius: 2.5, border: (t) => `1.5px solid ${active ? brand.green : t.palette.divider}` }}>
                              <Stack direction="row" justifyContent="space-between"><Typography variant="subtitle2">Bank {b}</Typography><StatusChip status={bank.state ?? 'UNKNOWN'} label={active ? 'ACTIVE' : bank.state} tone={active ? 'good' : undefined} /></Stack>
                              <Typography variant="body2" color="text.secondary">Version {bank.version ?? '-'}</Typography>
                            </Box>
                          );
                        })}
                      </Stack>
                      <Stack direction="row" spacing={1} sx={{ mt: 1.5 }} alignItems="center">
                        <TextField size="small" label="New version" placeholder="2.5.0" value={ver[x.id] ?? ''} onChange={(e) => setVer({ ...ver, [x.id]: e.target.value })} sx={{ width: 140 }} />
                        <Button size="small" variant="outlined" disabled={!canWrite || busy !== null} onClick={() => run('dl', () => api.post(`/smo/fronthaul/sessions/${x.id}/sw/download`, { version: ver[x.id] || '2.5.0' }), { success: 'Software staged in the inactive bank', then: s.reload })}>Download</Button>
                        <Button size="small" variant="contained" disabled={!canWrite || busy !== null || !stagedBank} onClick={() => run('act', () => api.post(`/smo/fronthaul/sessions/${x.id}/sw/activate`), { success: 'Software activated - banks swapped', then: s.reload })}>Activate</Button>
                      </Stack>
                    </Box>
                  </Stack>
                </Section>
              </Grid>
            );
          })}
        </Grid>
      )}
      <JsonEditorDialog open={!!edit} title={edit?.key === 'carrierConfig' ? 'Carrier configuration' : 'Beamforming configuration'} initial={edit?.value} onClose={() => setEdit(null)} onSave={async (v) => { const e = edit!; await run('cfg', () => api.patch(`/smo/fronthaul/sessions/${e.id}`, { [e.key]: v }), { success: 'Configuration pushed over M-plane', then: s.reload }); }} saveLabel="Push to O-RU" />
    </>
  );
}
