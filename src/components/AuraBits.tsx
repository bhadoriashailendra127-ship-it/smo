import { Box, Chip, Stack, Typography } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { useCallback, useMemo, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { LAYER_COLOR, SEVERITY_COLOR, healthColor, vendorColor, VENDOR_LABEL } from '../lib/aura';
import { StatusChip } from './StatusChip';

export const HealthChip = ({ health }: { health?: string }) => <StatusChip status={health} tone={health === 'HEALTHY' ? 'good' : health === 'WATCH' ? 'warn' : health === 'DEGRADED' ? 'bad' : 'neutral'} />;

export function SeverityChip({ severity }: { severity?: string }) {
  const theme = useTheme();
  const c = SEVERITY_COLOR[severity ?? 'NONE'] ?? SEVERITY_COLOR.NONE;
  return <Chip size="small" label={severity ?? '-'} sx={{ height: 20, fontWeight: 800, fontSize: 11, bgcolor: alpha(c, theme.palette.mode === 'dark' ? 0.2 : 0.12), color: c, border: `1px solid ${alpha(c, 0.4)}` }} />;
}

export function LayerChip({ layer, label }: { layer: string; label?: string }) {
  const c = LAYER_COLOR[layer] ?? '#5F1EBE';
  return <Chip size="small" label={label ?? (layer === 'NR' ? '5G NR' : layer.slice(1))} sx={{ height: 20, fontWeight: 800, fontSize: 11, color: '#fff', bgcolor: c }} />;
}

export function VendorTag({ vendor }: { vendor?: string }) {
  const c = vendorColor(vendor);
  return <Stack direction="row" spacing={0.6} alignItems="center"><Box sx={{ width: 8, height: 8, borderRadius: 99, bgcolor: c }} /><Typography variant="body2" noWrap>{VENDOR_LABEL[vendor ?? ''] ?? vendor ?? '-'}</Typography></Stack>;
}

export function AlarmBadges({ a }: { a: { critical: number; major: number; minor: number } }) {
  const items: Array<[string, number, string]> = [['C', a.critical, '#C8203A'], ['M', a.major, '#E8590C'], ['m', a.minor, '#C98A00']];
  return <Stack direction="row" spacing={0.5}>{items.map(([l, n, c]) => <Box key={l} sx={{ minWidth: 26, textAlign: 'center', px: 0.5, borderRadius: 1, fontSize: 11, fontWeight: 800, color: n ? '#fff' : 'text.disabled', bgcolor: n ? c : 'action.hover' }}>{l}{n}</Box>)}</Stack>;
}

/** Page query string as state: values read from the URL and written back, so every view can be deep-linked from the assistant, the journey and the MOP steps. */
export function useQs<T extends Record<string, string>>(defaults: T) {
  const [sp, setSp] = useSearchParams();
  const values = useMemo(() => Object.fromEntries(Object.keys(defaults).map((k) => [k, sp.get(k) ?? defaults[k]])) as T, [sp]); // eslint-disable-line react-hooks/exhaustive-deps
  const set = useCallback((patch: Partial<Record<keyof T, string | undefined>>) => {
    setSp((prev) => {
      const n = new URLSearchParams(prev);
      for (const [k, v] of Object.entries(patch)) { if (v === undefined || v === '' || v === defaults[k]) n.delete(k); else n.set(k, v); }
      return n;
    }, { replace: true });
  }, [setSp]); // eslint-disable-line react-hooks/exhaustive-deps
  return [values, set] as const;
}

/** A small numbered header used on the operational pages: step number, title and the microservice / interface behind it. */
export function StepTag({ n, children }: { n: number | string; children: ReactNode }) {
  return (
    <Stack direction="row" spacing={1} alignItems="center">
      <Box sx={{ width: 24, height: 24, borderRadius: 99, display: 'grid', placeItems: 'center', color: '#fff', fontSize: 12, fontWeight: 800, background: 'linear-gradient(135deg,#0F5FDC,#5F1EBE)' }}>{n}</Box>
      <Typography variant="subtitle2">{children}</Typography>
    </Stack>
  );
}

export { healthColor };
