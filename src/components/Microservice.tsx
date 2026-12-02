import ArrowForward from '@mui/icons-material/ArrowForward';
import { Box, Stack, Tooltip, Typography } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { Fragment } from 'react';
import type { Microservice, Owner } from '../api/trace';
import { brand, ifaceColor } from '../theme';

/** Colour coding follows the solution slide: blue = HCLTech product, light blue = third-party solution, grey = OEM / vendor system. */
export const OWNER_COLOR: Record<Owner, string> = { HCLTECH: brand.blue, THIRD_PARTY: brand.violet, OEM: brand.slate };
export const OWNER_LABEL: Record<Owner, string> = { HCLTECH: 'HCLTech', THIRD_PARTY: 'Third-party', OEM: 'OEM / vendor' };

export const KIND_COLOR: Record<string, string> = { MANUAL: brand.orange, EVENT_TRIGGERED: brand.violet, EVENT_REPORT: brand.teal, AUTOMATED: brand.blue };
export const KIND_LABEL: Record<string, string> = { MANUAL: 'Manual', EVENT_TRIGGERED: 'Event triggered', EVENT_REPORT: 'Event report', AUTOMATED: 'Automated' };
export const ifaceTone = (i: string) => ifaceColor[i.toUpperCase().replace('_', '-')] ?? ifaceColor[i.toUpperCase()] ?? (i.startsWith('O2') ? ifaceColor.O2 : i.startsWith('A1') ? ifaceColor.A1 : brand.blueDark);

export function OwnerLegend() {
  return (
    <Stack direction="row" spacing={2} flexWrap="wrap" useFlexGap alignItems="center">
      {(Object.keys(OWNER_COLOR) as Owner[]).map((o) => (
        <Stack key={o} direction="row" spacing={0.75} alignItems="center">
          <Box sx={{ width: 12, height: 12, borderRadius: 0.75, bgcolor: OWNER_COLOR[o] }} />
          <Typography variant="caption" color="text.secondary">{OWNER_LABEL[o]}</Typography>
        </Stack>
      ))}
    </Stack>
  );
}

/** A microservice as a coloured chip. `ms` may be undefined while the catalogue is loading. */
export function MsChip({ name, ms, active, small }: { name: string; ms?: Microservice; active?: boolean; small?: boolean }) {
  const theme = useTheme();
  const c = OWNER_COLOR[ms?.owner ?? 'HCLTECH'];
  const dark = theme.palette.mode === 'dark';
  return (
    <Tooltip title={ms ? `${ms.description} (${OWNER_LABEL[ms.owner]})` : name}>
      <Box sx={{ display: 'inline-flex', alignItems: 'center', px: small ? 0.9 : 1.15, py: small ? 0.2 : 0.4, borderRadius: 99, fontSize: small ? 11 : 12, fontWeight: 700, whiteSpace: 'nowrap', color: active ? '#fff' : dark ? alpha('#fff', 0.92) : c, bgcolor: active ? c : alpha(c, dark ? 0.22 : 0.1), border: `1px solid ${alpha(c, active ? 1 : 0.45)}`, boxShadow: active ? `0 0 0 3px ${alpha(c, 0.25)}` : 'none', transition: 'all .2s' }}>
        {name}
      </Box>
    </Tooltip>
  );
}

/** portal -> api-gateway -> ... chain. */
export function MsChain({ items, catalogue, small, active }: { items: Array<{ key: string; name: string }>; catalogue: Map<string, Microservice>; small?: boolean; active?: number }) {
  return (
    <Stack direction="row" flexWrap="wrap" useFlexGap alignItems="center" sx={{ gap: 0.6 }}>
      {items.map((m, i) => (
        <Fragment key={`${m.key}-${i}`}>
          <MsChip name={m.name} ms={catalogue.get(m.key)} small={small} active={active === i} />
          {i < items.length - 1 && <ArrowForward sx={{ fontSize: small ? 13 : 15, color: 'text.disabled' }} />}
        </Fragment>
      ))}
    </Stack>
  );
}

export function IfaceChip({ name }: { name: string }) {
  const c = ifaceTone(name);
  return <Box component="span" sx={{ display: 'inline-block', px: 0.9, py: 0.1, borderRadius: 1, fontSize: 11, fontWeight: 800, letterSpacing: '0.03em', color: c, bgcolor: alpha(c, 0.12), border: `1px solid ${alpha(c, 0.4)}` }}>{name}</Box>;
}
