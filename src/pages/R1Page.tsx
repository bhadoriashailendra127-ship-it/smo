import Cable from '@mui/icons-material/Cable';
import CheckCircle from '@mui/icons-material/CheckCircle';
import ErrorIcon from '@mui/icons-material/Error';
import { Box, Button, Chip, Grid, LinearProgress, Stack, Tab, Tabs, Typography } from '@mui/material';
import { useMemo, useState } from 'react';
import { api, errMsg, http } from '../api/client';
import { useAction, useApi } from '../api/hooks';
import { DataTable } from '../components/DataTable';
import { JsonView } from '../components/JsonViewer';
import { StatusChip } from '../components/StatusChip';
import { ErrorBox, Hint, PageHeader, Section, Stat, ago, fmtTime } from '../components/ui';
import { ifaceColor, brand } from '../theme';

const TABS = ['Services', 'Registrations', 'Requirements', 'API explorer'] as const;
const METHOD_COLOR: Record<string, string> = { get: brand.blue, post: brand.green, put: brand.purple, patch: brand.violet, delete: brand.red };

export default function R1Page() {
  const { run, busy } = useAction();
  const [tab, setTab] = useState<(typeof TABS)[number]>('Services');
  const services = useApi<any[]>('/smo/r1/services', { poll: 20_000 });
  const regs = useApi<any[]>(tab === 'Registrations' ? '/smo/r1/registrations' : null);
  const reqs = useApi<any[]>('/smo/r1/requirements');
  const routes = useApi<any[]>(tab === 'API explorer' ? '/r1/routes' : null);
  const [conf, setConf] = useState<any | null>(null);
  const [pick, setPick] = useState<any | null>(null);
  const [resp, setResp] = useState<{ status: number; body: unknown; ms: number } | null>(null);
  const [tag, setTag] = useState('ALL');

  const tags = useMemo(() => ['ALL', ...new Set((routes.data ?? []).map((r) => r.tag))], [routes.data]);
  const shown = (routes.data ?? []).filter((r) => tag === 'ALL' || r.tag === tag);
  const verifiedMap = new Map<string, boolean>((conf?.results ?? []).map((r: any) => [r.reqId, r.verified]));
  const total = reqs.data?.length ?? 0;
  const ok = reqs.data?.filter((r) => (verifiedMap.has(r.reqId) ? verifiedMap.get(r.reqId) : r.verified)).length ?? 0;

  const tryIt = async (r: any) => {
    setPick(r);
    setResp(null);
    if (String(r.method).toLowerCase() !== 'get') { setResp({ status: 0, body: { note: 'Write endpoints are not executed from the explorer. Use the OpenAPI document or an rApp client to call them.', method: String(r.method).toUpperCase(), path: r.path, summary: r.summary }, ms: 0 }); return; }
    const t0 = performance.now();
    try {
      const path = String(r.path).replace(/^\/api/, '');
      const res = await http.request({ method: r.method, url: path.replace(/:[A-Za-z]+/g, 'example'), validateStatus: () => true });
      setResp({ status: res.status, body: res.data, ms: Math.round(performance.now() - t0) });
    } catch (e) {
      setResp({ status: 0, body: { error: errMsg(e) }, ms: Math.round(performance.now() - t0) });
    }
  };

  return (
    <>
      <PageHeader title="R1 interface" subtitle="The interface between the Non-RT RIC platform and rApps: service management and exposure, data management and exposure, OAM (FM / PM / CM), AI/ML and A1 services." icon={<Cable />}
        badge={<Chip size="small" label="R1" sx={{ bgcolor: `${ifaceColor.R1}22`, color: ifaceColor.R1, fontWeight: 800 }} />}
        actions={<><Button variant="outlined" onClick={() => window.open('/api/r1/openapi.json', '_blank', 'noopener')}>OpenAPI</Button><Button variant="contained" disabled={busy !== null} onClick={() => run('conf', () => api.get<any>('/r1/conformance'), { success: (r: any) => `Conformance: ${r.verified}/${r.total} requirements verified`, then: (r) => { setConf(r); reqs.reload(); } })}>Run conformance check</Button></>} />
      <ErrorBox error={services.error} onRetry={services.reload} />
      <Grid container spacing={2} sx={{ mb: 2.5 }}>
        <Grid item xs={6} md={3}><Section dense><Stat label="R1 services" value={services.data?.length ?? '-'} /></Section></Grid>
        <Grid item xs={6} md={3}><Section dense><Stat label="Healthy" value={services.data?.filter((s) => s.status === 'HEALTHY').length ?? '-'} color={brand.green} /></Section></Grid>
        <Grid item xs={6} md={3}><Section dense><Stat label="Requirements verified" value={`${ok}/${total}`} sub={conf ? `checked ${ago(conf.checkedAt)}` : 'last stored result'} /></Section></Grid>
        <Grid item xs={6} md={3}><Section dense><Box><Typography variant="caption" color="text.secondary" sx={{ fontWeight: 700, textTransform: 'uppercase', fontSize: 10.5, letterSpacing: '.05em' }}>Coverage</Typography><LinearProgress variant="determinate" value={total ? (ok / total) * 100 : 0} sx={{ height: 10, borderRadius: 5, mt: 1.25 }} /></Box></Section></Grid>
      </Grid>
      <Tabs value={tab} onChange={(_, v) => setTab(v)} variant="scrollable" scrollButtons="auto" sx={{ mb: 2.5 }}>{TABS.map((t) => <Tab key={t} value={t} label={t} />)}</Tabs>

      {tab === 'Services' && <Section noPad><Box sx={{ p: 2 }}><DataTable rows={services.data} loading={services.loading} rowKey={(r) => r.id} searchPlaceholder="Search R1 services..." columns={[{ key: 'name', header: 'Service' }, { key: 'serviceType', header: 'Type' }, { key: 'providerType', header: 'Provider type' }, { key: 'providerName', header: 'Provider' }, { key: 'version', header: 'Version', width: 90 }, { key: 'endpoint', header: 'Endpoint', mono: true }, { key: 'status', header: 'Status', render: (r) => <StatusChip status={r.status} /> }]} /></Box></Section>}

      {tab === 'Registrations' && (
        <Stack spacing={2}>
          <Hint>Each rApp instance registers once and receives an OAuth2 client id. Secrets are issued from the instance page and are shown only once.</Hint>
          <Section noPad><Box sx={{ p: 2 }}><DataTable rows={regs.data} loading={regs.loading} rowKey={(r) => r.id} empty={{ title: 'No registrations yet', hint: 'Deploy an rApp instance to register it on R1.' }} columns={[{ key: 'name', header: 'rApp', value: (r) => r.name ?? r.instance?.name }, { key: 'clientId', header: 'Client id', mono: true }, { key: 'scopes', header: 'Scopes', value: (r) => (r.scopes ?? []).join(' ') }, { key: 'status', header: 'Status', render: (r) => <StatusChip status={r.status} /> }, { key: 'authStatus', header: 'Auth', render: (r) => <StatusChip status={r.authStatus} /> }, { key: 'lastSeenAt', header: 'Last seen', render: (r) => ago(r.lastSeenAt) }]} /></Box></Section>
        </Stack>
      )}

      {tab === 'Requirements' && (
        <Section title="Requirement traceability" subtitle={conf ? `Live check ${fmtTime(conf.checkedAt)}` : 'Run the conformance check to verify every requirement against the live route table'}>
          <DataTable rows={reqs.data} loading={reqs.loading} rowKey={(r) => r.id} searchPlaceholder="Search requirements..." pageSize={25}
            columns={[{ key: 'reqId', header: 'Requirement', mono: true }, { key: 'pillar', header: 'Pillar', width: 110 }, { key: 'title', header: 'Title' }, { key: 'implementedBy', header: 'Implemented by', mono: true },
              { key: 'verified', header: 'Verified', value: (r) => (verifiedMap.has(r.reqId) ? verifiedMap.get(r.reqId) : r.verified), render: (r) => { const v = verifiedMap.has(r.reqId) ? verifiedMap.get(r.reqId) : r.verified; const ev = conf?.results?.find((x: any) => x.reqId === r.reqId)?.evidence; return v ? <CheckCircle sx={{ color: '#12A06B', fontSize: 20 }} titleAccess={ev ?? 'Verified'} /> : <Stack direction="row" spacing={0.5} alignItems="center"><ErrorIcon sx={{ color: '#E8820C', fontSize: 20 }} /><Typography variant="caption" color="text.secondary">{r.status === 'PARTIAL' ? 'Partial' : 'Open'}</Typography></Stack>; }, width: 110 }]} />
          {conf && conf.verified < conf.total && <Box sx={{ mt: 2 }}><Hint severity="info" title="Why some items stay partial">{(conf.results ?? []).filter((r: any) => !r.verified).map((r: any) => <div key={r.reqId}><b>{r.reqId}</b>: {r.evidence}</div>)}</Hint></Box>}
        </Section>
      )}

      {tab === 'API explorer' && (
        <Grid container spacing={2.5}>
          <Grid item xs={12} lg={6}>
            <Section title="R1 endpoints" subtitle="Click one to call it with your session" actions={<Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>{tags.map((t) => <Chip key={t} size="small" clickable label={t} color={tag === t ? 'primary' : 'default'} variant={tag === t ? 'filled' : 'outlined'} onClick={() => setTag(t)} />)}</Stack>}>
              <Stack spacing={0.75} sx={{ maxHeight: 560, overflow: 'auto' }}>
                {shown.map((r) => (
                  <Stack key={`${r.method}${r.path}`} direction="row" spacing={1.25} alignItems="center" onClick={() => tryIt(r)} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && tryIt(r)} sx={{ p: 1, borderRadius: 2, cursor: 'pointer', border: (t) => `1px solid ${pick === r ? t.palette.primary.main : t.palette.divider}`, '&:hover': { borderColor: 'primary.main' } }}>
                    <Box sx={{ width: 58, textAlign: 'center', fontSize: 11, fontWeight: 800, py: 0.25, borderRadius: 1, color: '#fff', bgcolor: METHOD_COLOR[r.method] ?? '#555' }}>{String(r.method).toUpperCase()}</Box>
                    <Box sx={{ minWidth: 0 }}><Typography variant="body2" sx={{ fontFamily: 'ui-monospace, Menlo, monospace', fontSize: 12.5 }} noWrap>{r.path}</Typography><Typography variant="caption" color="text.secondary" noWrap>{r.summary}</Typography></Box>
                  </Stack>
                ))}
              </Stack>
            </Section>
          </Grid>
          <Grid item xs={12} lg={6}>
            <Section title="Response" subtitle={pick ? `${String(pick.method).toUpperCase()} ${pick.path}` : 'Pick an endpoint'}>
              {!pick ? <Typography variant="body2" color="text.secondary">GET endpoints are called with your SMO session. Endpoints that change data are listed for reference but never executed from here.</Typography> : !resp ? <LinearProgress /> : (
                <Stack spacing={1.5}>
                  <Stack direction="row" spacing={1}>{resp.status !== 0 && <StatusChip status={resp.status >= 200 && resp.status < 300 ? 'OK' : 'FAILED'} label={`HTTP ${resp.status}`} />}<Typography variant="caption" color="text.secondary">{resp.ms} ms</Typography></Stack>
                  <JsonView value={resp.body} maxHeight={440} />
                </Stack>
              )}
            </Section>
          </Grid>
        </Grid>
      )}
    </>
  );
}
