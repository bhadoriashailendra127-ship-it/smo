import Lan from '@mui/icons-material/Lan';
import { Box, Chip, Grid, Stack, Typography } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { useMemo, useState } from 'react';
import { useApi } from '../api/hooks';
import { StatusChip, toneColor, toneOf } from '../components/StatusChip';
import { ErrorBox, KV, PageHeader, Section, SyntheticBadge } from '../components/ui';
import { ifaceColor } from '../theme';

const TIERS: Array<{ label: string; types: string[] }> = [
  { label: 'Operator', types: ['OSS_BSS'] },
  { label: 'SMO', types: ['SMO', 'NON_RT_RIC'] },
  { label: 'rApps', types: ['RAPP'] },
  { label: 'Near-RT RIC and EMS', types: ['NEAR_RT_RIC', 'VENDOR_EMS', 'O_CLOUD'] },
  { label: 'RAN', types: ['O_CU', 'O_DU', 'LEGACY_BTS'] },
  { label: 'Radio', types: ['O_RU'] },
];
const W = 1180, ROW = 118, PAD = 46;

export default function Topology() {
  const theme = useTheme();
  const topo = useApi<{ nodes: any[]; links: any[] }>('/smo/topology', { poll: 20_000 });
  const [iface, setIface] = useState<string | null>(null);
  const [sel, setSel] = useState<string | null>(null);

  const layout = useMemo(() => {
    const pos = new Map<string, { x: number; y: number }>();
    TIERS.forEach((t, ti) => {
      const nodes = (topo.data?.nodes ?? []).filter((n) => t.types.includes(n.nodeType)).sort((a, b) => a.nodeType.localeCompare(b.nodeType) || a.name.localeCompare(b.name));
      nodes.forEach((n, i) => pos.set(n.id, { x: ((i + 0.5) / nodes.length) * (W - 2 * PAD) + PAD, y: PAD + ti * ROW }));
    });
    return pos;
  }, [topo.data]);

  const ifaces = useMemo(() => [...new Set((topo.data?.links ?? []).map((l) => l.interfaceType))], [topo.data]);
  const nameOf = (id: string) => topo.data?.nodes.find((n) => n.id === id)?.name ?? id;
  const H = PAD * 2 + (TIERS.length - 1) * ROW;
  const selected = topo.data?.nodes.find((n) => n.id === sel);
  const connected = new Set(selected ? topo.data!.links.filter((l) => l.sourceNodeId === sel || l.targetNodeId === sel).flatMap((l) => [l.sourceNodeId, l.targetNodeId]) : []);
  const colorOf = (i: string) => ifaceColor[i] ?? (i === 'OPEN_FRONTHAUL_M_PLANE' ? ifaceColor['M-PLANE'] : ifaceColor.OTHER);

  return (
    <>
      <PageHeader title="Network topology" subtitle="How the SMO, rApps, Near-RT RICs, vendor EMS and RAN nodes connect. Link colours follow the O-RAN interface." icon={<Lan />} actions={<SyntheticBadge />} />
      <ErrorBox error={topo.error} onRetry={topo.reload} />
      <Stack direction="row" spacing={0.75} sx={{ mb: 2 }} flexWrap="wrap" useFlexGap>
        <Chip clickable label="All interfaces" color={iface === null ? 'primary' : 'default'} variant={iface === null ? 'filled' : 'outlined'} onClick={() => setIface(null)} />
        {ifaces.map((i) => <Chip key={i} clickable label={i.replace(/_/g, ' ')} onClick={() => setIface(iface === i ? null : i)} variant={iface === i ? 'filled' : 'outlined'} sx={{ borderColor: colorOf(i), color: iface === i ? '#fff' : colorOf(i), bgcolor: iface === i ? colorOf(i) : 'transparent', fontWeight: 700 }} />)}
      </Stack>
      <Grid container spacing={2.5}>
        <Grid item xs={12} xl={9}>
          <Section noPad>
            <Box sx={{ overflowX: 'auto' }}>
              <svg viewBox={`0 0 ${W} ${H + 20}`} style={{ minWidth: 900, width: '100%', display: 'block' }} role="img" aria-label="Network topology diagram">
                {TIERS.map((t, i) => <g key={t.label}><rect x={0} y={PAD + i * ROW - 44} width={W} height={ROW - 8} fill={alpha(theme.palette.text.primary, i % 2 ? 0.015 : 0.035)} /><text x={10} y={PAD + i * ROW - 28} fontSize={11} fontWeight={800} fill={theme.palette.text.secondary} style={{ textTransform: 'uppercase', letterSpacing: '.06em' }}>{t.label}</text></g>)}
                {(topo.data?.links ?? []).filter((l) => !iface || l.interfaceType === iface).map((l) => {
                  const a = layout.get(l.sourceNodeId), b = layout.get(l.targetNodeId);
                  if (!a || !b) return null;
                  const dim = sel && !(l.sourceNodeId === sel || l.targetNodeId === sel);
                  const my = (a.y + b.y) / 2;
                  return <path key={l.id} d={`M${a.x},${a.y} C${a.x},${my} ${b.x},${my} ${b.x},${b.y}`} fill="none" stroke={colorOf(l.interfaceType)} strokeWidth={dim ? 1 : 2.2} strokeOpacity={dim ? 0.15 : l.status === 'DOWN' ? 0.5 : 0.8} strokeDasharray={l.status === 'DOWN' ? '5 4' : undefined}><title>{`${nameOf(l.sourceNodeId)} -> ${nameOf(l.targetNodeId)} (${l.interfaceType}${l.label ? ` · ${l.label}` : ''})`}</title></path>;
                })}
                {(topo.data?.nodes ?? []).map((n) => {
                  const p = layout.get(n.id);
                  if (!p) return null;
                  const c = toneColor(toneOf(n.health), theme.palette.mode);
                  const dim = sel && n.id !== sel && !connected.has(n.id);
                  return (
                    <g key={n.id} transform={`translate(${p.x},${p.y})`} onClick={() => setSel(sel === n.id ? null : n.id)} style={{ cursor: 'pointer' }} opacity={dim ? 0.3 : 1} role="button" aria-label={n.name}>
                      <rect x={-62} y={-17} width={124} height={34} rx={10} fill={theme.palette.background.paper} stroke={sel === n.id ? theme.palette.primary.main : c} strokeWidth={sel === n.id ? 3 : 1.6} />
                      <circle cx={-48} cy={0} r={4.5} fill={c} />
                      <text x={-38} y={4} fontSize={10.5} fontWeight={650} fill={theme.palette.text.primary}>{n.name.length > 17 ? `${n.name.slice(0, 16)}...` : n.name}</text>
                    </g>
                  );
                })}
              </svg>
            </Box>
          </Section>
        </Grid>
        <Grid item xs={12} xl={3}>
          <Section title={selected ? selected.name : 'Select a node'} subtitle={selected ? selected.nodeType.replace(/_/g, ' ') : 'Click any node in the diagram'}>
            {selected ? (
              <Stack spacing={2}>
                <KV cols={1} items={[['Health', <StatusChip status={selected.health} />], ['Vendor', selected.vendor], ['Software', selected.softwareVersion ?? '-'], ['Location', selected.location ?? '-']]} />
                <Box><Typography variant="overline" color="text.secondary">Links</Typography>
                  {(topo.data?.links ?? []).filter((l) => l.sourceNodeId === sel || l.targetNodeId === sel).map((l) => <Stack key={l.id} direction="row" spacing={1} alignItems="center" sx={{ py: 0.4 }}><Box sx={{ width: 10, height: 10, borderRadius: 99, bgcolor: colorOf(l.interfaceType) }} /><Typography variant="caption" sx={{ flex: 1 }}>{nameOf(l.sourceNodeId === sel ? l.targetNodeId : l.sourceNodeId)}</Typography><Typography variant="caption" color="text.secondary">{l.interfaceType.replace(/_/g, ' ')}</Typography></Stack>)}
                </Box>
              </Stack>
            ) : <Typography variant="body2" color="text.secondary">Selecting a node highlights its links. Dashed links are down.</Typography>}
          </Section>
        </Grid>
      </Grid>
    </>
  );
}
