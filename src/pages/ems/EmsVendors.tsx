import ArrowForward from '@mui/icons-material/ArrowForward';
import { Box, Chip, Grid, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { alpha } from '@mui/material/styles';
import { useMemo, useState } from 'react';
import { useApi } from '../../api/hooks';
import { DataTable } from '../../components/DataTable';
import { ErrorBox, Hint, Section, Stat } from '../../components/ui';
import { brand, ifaceColor } from '../../theme';

const protoColor = (p: string) => (/NETCONF/i.test(p) ? ifaceColor.O1 : /REST|HTTPS/i.test(p) ? brand.teal : /SSH|TELNET/i.test(p) ? brand.orange : /SFTP/i.test(p) ? brand.violet : brand.blue);

const Protocols = ({ v }: { v: string }) => (
  <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap>{v.split(/\s*\/\s*/).map((p) => <Chip key={p} size="small" label={p} sx={{ height: 20, fontSize: 11, fontWeight: 700, bgcolor: alpha(protoColor(p), 0.13), color: protoColor(p) }} />)}</Stack>
);
const Status = ({ s, adapter }: { s: string; adapter: string | null }) => (
  <Chip size="small" variant={s === 'SIMULATED' ? 'filled' : 'outlined'} color={s === 'SIMULATED' ? 'success' : 'default'} label={s === 'SIMULATED' ? `Adapter: ${adapter!.replace('_', '-').toLowerCase()}` : 'Catalogued profile'} sx={{ fontSize: 11 }} />
);

const Box1 = ({ title, sub, color }: { title: string; sub: string; color: string }) => (
  <Box sx={{ px: 1.5, py: 1, borderRadius: 1.5, border: 2, borderColor: color, bgcolor: alpha(color, 0.07), minWidth: 128, textAlign: 'center' }}>
    <Typography variant="body2" sx={{ fontWeight: 800, color }}>{title}</Typography>
    <Typography variant="caption" color="text.secondary">{sub}</Typography>
  </Box>
);
const Arrow = ({ label }: { label: string }) => (
  <Stack alignItems="center" sx={{ px: 0.25 }}><Typography variant="caption" color="text.secondary" sx={{ fontSize: 10.5 }}>{label}</Typography><ArrowForward sx={{ color: 'text.secondary' }} /></Stack>
);

export default function EmsVendors() {
  const d = useApi<any>('/smo/o1/vendor-interfaces');
  const [vendor, setVendor] = useState('ALL');
  const [proto, setProto] = useState('ALL');
  const match = (r: any) => (vendor === 'ALL' || r.vendor === vendor) && (proto === 'ALL' || r.protocol.toUpperCase().includes(proto.toUpperCase()));
  const coll = useMemo(() => (d.data?.collection ?? []).filter(match), [d.data, vendor, proto]);
  const prov = useMemo(() => (d.data?.provisioning ?? []).filter(match), [d.data, vendor, proto]);
  const t = d.data?.totals;

  return (
    <Stack spacing={2.5}>
      <ErrorBox error={d.error} onRetry={d.reload} />
      <Grid container spacing={2}>
        {[['Vendors', t?.vendors, brand.navy], ['Collection interfaces', t?.collectionInterfaces, brand.blue], ['Provisioning interfaces', t?.provisioningInterfaces, brand.violet], ['Protocols', t?.protocols, brand.teal], ['Adapters simulated here', t?.simulated, brand.green]].map(([l, v, c]) => <Grid item xs={6} md={2.4 as any} key={l as string}><Section dense sx={{ borderTop: `3px solid ${c}` }}><Stat label={l as string} value={(v as number) ?? '-'} color={c as string} /></Section></Grid>)}
      </Grid>
      <Section title="How the data moves" subtitle="Collection on the way in, provisioning on the way out. Both go through the O1 mediation layer, so use cases never see vendor formats.">
        <Stack spacing={2}>
          <Stack direction="row" alignItems="center" flexWrap="wrap" useFlexGap spacing={0.5}>
            <Typography variant="overline" sx={{ width: 110 }}>Collection</Typography>
            <Box1 title="RAN nodes" sub="2G, 3G, 4G, 5G" color={brand.slate} /><Arrow label="vendor protocol" />
            <Box1 title="Vendor EMS" sub="ENM, NetAct, MAE, ..." color={brand.slate} /><Arrow label="REST, SFTP, NETCONF" />
            <Box1 title="O1 mediation" sub="parse and normalise" color={brand.blue} /><Arrow label="canonical 3GPP" />
            <Box1 title="Data layer" sub="DME, Kafka, PM store" color={brand.violet} /><Arrow label="R1" />
            <Box1 title="rApps and use cases" sub="vendor-neutral" color={brand.teal} />
          </Stack>
          <Stack direction="row" alignItems="center" flexWrap="wrap" useFlexGap spacing={0.5}>
            <Typography variant="overline" sx={{ width: 110 }}>Provisioning</Typography>
            <Box1 title="Use case or rApp" sub="canonical change" color={brand.teal} /><Arrow label="validate, twin gate" />
            <Box1 title="Provisioning gateway" sub="5-step CM transaction" color={brand.blue} /><Arrow label="vendor payload" />
            <Box1 title="Vendor interface" sub="REST, SSH, NETCONF, MML" color={brand.slate} /><Arrow label="apply" />
            <Box1 title="RAN nodes" sub="verify, rollback on fail" color={brand.slate} />
          </Stack>
        </Stack>
      </Section>
      <Stack direction={{ xs: 'column', md: 'row' }} spacing={1.5} alignItems={{ md: 'center' }}>
        <TextField select size="small" label="Vendor" value={vendor} onChange={(e) => setVendor(e.target.value)} sx={{ minWidth: 200 }}><MenuItem value="ALL">All vendors</MenuItem>{(d.data?.vendors ?? []).map((v: string) => <MenuItem key={v} value={v}>{v}</MenuItem>)}</TextField>
        <TextField select size="small" label="Protocol" value={proto} onChange={(e) => setProto(e.target.value)} sx={{ minWidth: 200 }}><MenuItem value="ALL">All protocols</MenuItem>{(d.data?.protocols ?? []).map((v: string) => <MenuItem key={v} value={v}>{v}</MenuItem>)}</TextField>
      </Stack>
      <Section title="Supported RAN vendor interfaces: CM and PM data collection" noPad><Box sx={{ p: 2 }}>
        <DataTable rows={coll} loading={d.loading} rowKey={(r: any) => `${r.vendor}|${r.ems}`} searchable={false} pageSize={20}
          columns={[{ key: 'vendor', header: 'Vendor' }, { key: 'ems', header: 'Vendor EMS' }, { key: 'protocol', header: 'Interface protocol', render: (r: any) => <Protocols v={r.protocol} /> }, { key: 'cmFormat', header: 'CM data format' }, { key: 'pmFormat', header: 'PM data format' }, { key: 'status', header: 'In this build', render: (r: any) => <Status s={r.status} adapter={r.adapter} /> }]} />
      </Box></Section>
      <Section title="Supported RAN vendor interfaces: provisioning gateway" subtitle="Where a configuration change leaves the SMO. The payload is built from the canonical change and sent over the interface shown." noPad><Box sx={{ p: 2 }}>
        <DataTable rows={prov} loading={d.loading} rowKey={(r: any) => `${r.vendor}|${r.ems}|${r.protocol}`} searchable={false} pageSize={20}
          columns={[{ key: 'vendor', header: 'Vendor' }, { key: 'ems', header: 'Vendor EMS interface' }, { key: 'protocol', header: 'Interface protocol', render: (r: any) => <Protocols v={r.protocol} /> }, { key: 'payload', header: 'CM payload format' }, { key: 'status', header: 'In this build', render: (r: any) => <Status s={r.status} adapter={r.adapter} /> }]} />
      </Box></Section>
      <Hint>{d.data?.note}</Hint>
    </Stack>
  );
}
