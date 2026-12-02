import SettingsIcon from '@mui/icons-material/Settings';
import { Alert, Box, Button, Chip, Grid, MenuItem, Stack, Tab, Tabs, TextField, Typography } from '@mui/material';
import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { useAction, useApi } from '../api/hooks';
import { useAuth } from '../auth/AuthContext';
import { useConfirm } from '../components/ConfirmDialog';
import { DataTable } from '../components/DataTable';
import { StatusChip } from '../components/StatusChip';
import { ErrorBox, Hint, PageHeader, Section, SyntheticBadge, ago, title } from '../components/ui';

const ROLES = ['SMO_ADMIN', 'SMO_OPERATOR', 'SMO_VIEWER', 'NETSEC_ADMIN'];
const PROFILE_FIELDS = ['name', 'operatorName', 'region', 'plmnId', 'nonRtRicEndpoint', 'a1pmsEndpoint', 'dmeEndpoint', 'smeEndpoint', 'acmEndpoint', 'o1Endpoint', 'o2Endpoint'];

export default function Settings() {
  const { isAdmin, canWrite, me } = useAuth();
  const confirm = useConfirm();
  const { run, busy } = useAction();
  const users = useApi<any[]>(isAdmin ? '/smo/users' : null);
  const profile = useApi<any>('/smo/platform/profile');
  const scen = useApi<any[]>('/smo/simulation/scenarios');
  const [tab, setTab] = useState(0);
  const [p, setP] = useState<any>({});
  const [nu, setNu] = useState({ username: '', password: '', role: 'SMO_OPERATOR', displayName: '' });
  const [reset, setReset] = useState<{ id: string; username: string; password: string } | null>(null);
  useEffect(() => { if (profile.data) setP(profile.data); }, [profile.data]);

  return (
    <>
      <PageHeader title="Settings" subtitle="Platform profile, user administration and the simulation controls used to demonstrate the SMO on synthetic data." icon={<SettingsIcon />} />
      <ErrorBox error={users.error ?? profile.error ?? scen.error} onRetry={() => { users.reload(); profile.reload(); scen.reload(); }} />
      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2.5 }}><Tab label="Platform profile" /><Tab label="Users and roles" /><Tab label="Simulation" /></Tabs>

      {tab === 0 && (
        <Section title="Platform profile" subtitle="Operator identity and the endpoints of the SMO functions. Integration runs against simulators here." actions={<SyntheticBadge label={`Integration: ${p.config?.integrationMode ?? 'mock'}`} />}>
          <Grid container spacing={2}>
            {PROFILE_FIELDS.map((k) => <Grid item xs={12} md={6} key={k}><TextField fullWidth size="small" label={title(k.replace(/([A-Z])/g, '_$1'))} value={p[k] ?? ''} disabled={!isAdmin} onChange={(e) => setP({ ...p, [k]: e.target.value })} /></Grid>)}
          </Grid>
          {isAdmin ? <Button variant="contained" sx={{ mt: 2 }} disabled={busy !== null} onClick={() => run('p', () => api.put('/smo/platform/profile', Object.fromEntries(PROFILE_FIELDS.map((k) => [k, p[k]]))), { success: 'Profile saved', then: profile.reload })}>Save profile</Button> : <Hint sx={{ mt: 2 }}>Only an SMO administrator can change the profile.</Hint>}
        </Section>
      )}

      {tab === 1 && (isAdmin ? (
        <Stack spacing={2.5}>
          <Section title="Users" noPad><Box sx={{ p: 2 }}>
            <DataTable rows={users.data} loading={users.loading} rowKey={(r) => r.id} columns={[{ key: 'username', header: 'User' }, { key: 'displayName', header: 'Name' }, { key: 'role', header: 'Role', render: (r) => <Chip size="small" label={title(r.role)} variant="outlined" /> }, { key: 'isActive', header: 'State', render: (r) => <StatusChip status={r.isActive ? 'ACTIVE' : 'DISABLED'} /> }, { key: 'lastLoginAt', header: 'Last sign-in', render: (r) => (r.lastLoginAt ? ago(r.lastLoginAt) : 'never') },
              { key: 'act', header: '', sortable: false, render: (r) => (
                <Stack direction="row" spacing={0.5}>
                  <TextField select size="small" value={r.role} onChange={(e) => run('r', () => api.put(`/smo/users/${r.id}`, { role: e.target.value }), { success: 'Role updated', then: users.reload })} sx={{ minWidth: 150 }} disabled={r.id === me?.id}>{ROLES.map((x) => <MenuItem key={x} value={x}>{title(x)}</MenuItem>)}</TextField>
                  <Button size="small" disabled={r.id === me?.id} onClick={() => run('a', () => api.put(`/smo/users/${r.id}`, { isActive: !r.isActive }), { success: r.isActive ? 'User disabled' : 'User enabled', then: users.reload })}>{r.isActive ? 'Disable' : 'Enable'}</Button>
                  <Button size="small" onClick={() => setReset({ id: r.id, username: r.username, password: '' })}>Reset password</Button>
                </Stack>) }]} />
          </Box></Section>
          {reset && (
            <Section title={`Reset password for ${reset.username}`}>
              <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5}><TextField size="small" type="password" label="New password (10 characters or more)" value={reset.password} onChange={(e) => setReset({ ...reset, password: e.target.value })} autoComplete="new-password" /><Button variant="contained" disabled={reset.password.length < 10 || busy !== null} onClick={() => run('x', () => api.post(`/smo/users/${reset.id}/reset-password`, { password: reset.password }), { success: 'Password reset', then: () => setReset(null) })}>Reset</Button><Button onClick={() => setReset(null)}>Cancel</Button></Stack>
            </Section>
          )}
          <Section title="Add a user">
            <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5}>
              <TextField size="small" label="Username" value={nu.username} onChange={(e) => setNu({ ...nu, username: e.target.value })} />
              <TextField size="small" label="Display name" value={nu.displayName} onChange={(e) => setNu({ ...nu, displayName: e.target.value })} />
              <TextField size="small" select label="Role" value={nu.role} onChange={(e) => setNu({ ...nu, role: e.target.value })} sx={{ minWidth: 180 }}>{ROLES.map((x) => <MenuItem key={x} value={x}>{title(x)}</MenuItem>)}</TextField>
              <TextField size="small" type="password" label="Password (10+ characters)" value={nu.password} onChange={(e) => setNu({ ...nu, password: e.target.value })} autoComplete="new-password" />
              <Button variant="contained" disabled={nu.username.length < 3 || nu.password.length < 10 || busy !== null} onClick={() => run('u', () => api.post('/smo/users', { ...nu, displayName: nu.displayName || undefined }), { success: 'User created', then: () => { setNu({ username: '', password: '', role: 'SMO_OPERATOR', displayName: '' }); users.reload(); } })}>Add</Button>
            </Stack>
            <Hint sx={{ mt: 1.5 }}>Roles: administrator (everything), operator (create and run), viewer (read-only), and security administrator (Security &amp; southbound only, unless the environment enables SMO access for it).</Hint>
          </Section>
        </Stack>
      ) : <Alert severity="info">User administration is available to SMO administrators.</Alert>)}

      {tab === 2 && (
        <Stack spacing={2.5}>
          <Hint>These controls drive the synthetic network so the SMO reacts visibly. They change demo data only.</Hint>
          <Section title="Simulation controls">
            <Stack direction="row" spacing={1.5} flexWrap="wrap" useFlexGap>
              <Button variant="outlined" disabled={!canWrite || busy !== null} onClick={() => run('tick', () => api.post('/smo/simulation/tick'), { success: 'One simulation step applied' })}>Advance one step</Button>
              <Button variant="outlined" disabled={!canWrite || busy !== null} onClick={() => run('rec', () => api.post('/smo/simulation/recover'), { success: 'Scenarios recovered' })}>Recover all scenarios</Button>
              {isAdmin && <Button color="error" variant="outlined" disabled={busy !== null} onClick={async () => { if (await confirm({ title: 'Rebuild all demo data?', body: 'Every use case, flow run, instance and audit record is replaced by a fresh synthetic set. Users and passwords are kept.', confirmLabel: 'Rebuild', danger: true })) await run('reset', () => api.post('/smo/simulation/reset-demo'), { success: 'Demo data rebuilt' }); }}>Rebuild demo data</Button>}
            </Stack>
          </Section>
          <Section title="Scenarios" subtitle="Inject a fault or a load event and watch the console react" noPad><Box sx={{ p: 2 }}>
            <DataTable rows={scen.data} loading={scen.loading} rowKey={(r) => r.key} searchable={false} columns={[{ key: 'name', header: 'Scenario' }, { key: 'description', header: 'What happens', render: (r) => <Typography variant="body2" sx={{ maxWidth: 560 }}>{r.description}</Typography> }, { key: 'act', header: '', sortable: false, render: (r) => <Button size="small" variant="contained" disabled={!canWrite || busy !== null} onClick={() => run('s', () => api.post(`/smo/simulation/scenarios/${r.key}/run`), { success: `${r.name} started` })}>Run</Button> }]} />
          </Box></Section>
        </Stack>
      )}
    </>
  );
}
