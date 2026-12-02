import ErrorOutline from '@mui/icons-material/ErrorOutline';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import ScienceOutlined from '@mui/icons-material/ScienceOutlined';
import {
  Alert,
  Box,
  Card,
  CardContent,
  CircularProgress,
  Skeleton,
  Stack,
  Tooltip,
  Typography,
  type SxProps,
  type Theme,
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import type { ReactNode } from 'react';

export function PageHeader({
  title,
  subtitle,
  actions,
  icon,
  badge,
}: {
  title: string;
  subtitle?: ReactNode;
  actions?: ReactNode;
  icon?: ReactNode;
  badge?: ReactNode;
}) {
  const theme = useTheme();
  return (
    <Stack
      direction={{ xs: 'column', md: 'row' }}
      spacing={2}
      alignItems={{ md: 'center' }}
      justifyContent="space-between"
      sx={{ mb: 3 }}
    >
      <Stack
        direction="row"
        spacing={1.75}
        alignItems="center"
        sx={{ minWidth: 0 }}
      >
        {icon && (
          <Box
            sx={{
              width: 44,
              height: 44,
              borderRadius: 2.5,
              display: 'grid',
              placeItems: 'center',
              color: '#fff',
              background: `linear-gradient(135deg, ${theme.palette.primary.main}, ${theme.palette.secondary.main})`,
              boxShadow: `0 6px 16px ${alpha(
                theme.palette.primary.main,
                0.35
              )}`,
              flexShrink: 0,
            }}
          >
            {icon}
          </Box>
        )}
        <Box sx={{ minWidth: 0 }}>
          <Stack direction="row" spacing={1} alignItems="center">
            <Typography variant="h5" noWrap>
              {title}
            </Typography>
            {badge}
          </Stack>
          {subtitle && (
            <Typography
              variant="body2"
              color="text.secondary"
              sx={{ maxWidth: 860 }}
            >
              {subtitle}
            </Typography>
          )}
        </Box>
      </Stack>
      {actions && (
        <Stack
          direction="row"
          spacing={1}
          flexWrap="wrap"
          useFlexGap
          alignItems="center"
        >
          {actions}
        </Stack>
      )}
    </Stack>
  );
}

export function Section({
  title,
  subtitle,
  actions,
  children,
  sx,
  dense,
  noPad,
}: {
  title?: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  sx?: SxProps<Theme>;
  dense?: boolean;
  noPad?: boolean;
}) {
  return (
    <Card sx={sx}>
      {(title || actions) && (
        <Stack
          direction="row"
          alignItems="center"
          justifyContent="space-between"
          spacing={2}
          sx={{ px: 2.5, pt: 2, pb: subtitle ? 0.5 : 1.25 }}
        >
          <Box sx={{ minWidth: 0 }}>
            {title && (
              <Typography variant="subtitle1" noWrap>
                {title}
              </Typography>
            )}
            {subtitle && (
              <Typography variant="caption" color="text.secondary">
                {subtitle}
              </Typography>
            )}
          </Box>
          {actions && (
            <Stack direction="row" spacing={1} alignItems="center">
              {actions}
            </Stack>
          )}
        </Stack>
      )}
      <CardContent
        sx={{
          pt: title ? (subtitle ? 1 : 0.5) : undefined,
          px: noPad ? 0 : dense ? 1.5 : 2.5,
          pb: noPad ? '0 !important' : undefined,
        }}
      >
        {children}
      </CardContent>
    </Card>
  );
}

export function KV({
  items,
  cols = 2,
  mono,
}: {
  items: Array<[string, ReactNode]>;
  cols?: 1 | 2 | 3 | 4;
  mono?: boolean;
}) {
  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: {
          xs: '1fr',
          sm: `repeat(${Math.min(cols, 2)}, minmax(0,1fr))`,
          md: `repeat(${cols}, minmax(0,1fr))`,
        },
        gap: 1.75,
      }}
    >
      {items.map(([k, v]) => (
        <Box key={k} sx={{ minWidth: 0 }}>
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{
              textTransform: 'uppercase',
              letterSpacing: '0.05em',
              fontWeight: 700,
              fontSize: 10.5,
            }}
          >
            {k}
          </Typography>
          <Typography
            variant="body2"
            component="div"
            sx={{
              fontWeight: 550,
              wordBreak: 'break-word',
              fontFamily: mono ? 'ui-monospace, Menlo, monospace' : undefined,
            }}
          >
            {v ?? '-'}
          </Typography>
        </Box>
      ))}
    </Box>
  );
}

export function Loading({ rows = 3 }: { rows?: number }) {
  return (
    <Box sx={{ py: 1 }}>
      {Array.from({ length: rows }).map((_, i) => (
        <Skeleton key={i} variant="rounded" height={34} sx={{ mb: 1 }} />
      ))}
    </Box>
  );
}
export function Spinner({ size = 20 }: { size?: number }) {
  return <CircularProgress size={size} thickness={5} />;
}

export function ErrorBox({
  error,
  onRetry,
}: {
  error: string | null;
  onRetry?: () => void;
}) {
  if (!error) return null;
  return (
    <Alert
      severity="error"
      icon={<ErrorOutline />}
      action={
        onRetry ? (
          <Box
            component="button"
            onClick={onRetry}
            sx={{
              background: 'none',
              border: 0,
              color: 'inherit',
              cursor: 'pointer',
              fontWeight: 700,
            }}
          >
            Retry
          </Box>
        ) : undefined
      }
      sx={{ mb: 2 }}
    >
      {error}
    </Alert>
  );
}

export function EmptyState({
  title,
  hint,
  action,
  icon,
}: {
  title: string;
  hint?: string;
  action?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <Stack
      alignItems="center"
      spacing={1}
      sx={{ py: 5, textAlign: 'center', color: 'text.secondary' }}
    >
      <Box sx={{ opacity: 0.6 }}>
        {icon ?? <InfoOutlined sx={{ fontSize: 38 }} />}
      </Box>
      <Typography variant="subtitle1" color="text.primary">
        {title}
      </Typography>
      {hint && (
        <Typography variant="body2" sx={{ maxWidth: 460 }}>
          {hint}
        </Typography>
      )}
      {action}
    </Stack>
  );
}

/** Every number on the EMS / harness screens comes from the synthetic generator - say so wherever it matters. */
export function SyntheticBadge({
  label = 'Synthetic data',
}: {
  label?: string;
}) {
  const theme = useTheme();
  return (
    <Tooltip title="All values are generated by the built-in simulator. Vendor names, counters, alarm codes and paths are illustrative.">
      <Box
        sx={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 0.5,
          px: 1,
          py: 0.25,
          borderRadius: 99,
          fontSize: 11,
          fontWeight: 700,
          color: theme.palette.secondary.main,
          bgcolor: alpha(theme.palette.secondary.main, 0.12),
          border: `1px solid ${alpha(theme.palette.secondary.main, 0.35)}`,
          whiteSpace: 'nowrap',
        }}
      >
        <ScienceOutlined sx={{ fontSize: 13 }} /> {label}
      </Box>
    </Tooltip>
  );
}

export function Hint({
  children,
  severity = 'info',
  title,
  sx,
}: {
  children: ReactNode;
  severity?: 'info' | 'success' | 'warning' | 'error';
  title?: string;
  sx?: SxProps<Theme>;
}) {
  return (
    <Alert
      severity={severity}
      variant="outlined"
      sx={{ borderRadius: 2.5, ...sx }}
    >
      {title && (
        <Typography variant="subtitle2" sx={{ mb: 0.25 }}>
          {title}
        </Typography>
      )}
      <Typography variant="body2" component="div">
        {children}
      </Typography>
    </Alert>
  );
}

export function Stat({
  label,
  value,
  sub,
  color,
}: {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  color?: string;
}) {
  return (
    <Box>
      <Typography
        variant="caption"
        color="text.secondary"
        sx={{
          textTransform: 'uppercase',
          letterSpacing: '0.05em',
          fontWeight: 700,
          fontSize: 10.5,
        }}
      >
        {label}
      </Typography>
      <Typography
        variant="h5"
        sx={{ color: color ?? 'text.primary', lineHeight: 1.2 }}
      >
        {value}
      </Typography>
      {sub && (
        <Typography variant="caption" color="text.secondary">
          {sub}
        </Typography>
      )}
    </Box>
  );
}

export const fmtTime = (iso?: string | Date | null) => {
  if (!iso) return '-';
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? '-'
    : d.toLocaleString(undefined, {
        year: 'numeric',
        month: 'short',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
};
export const fmtShort = (iso?: string | Date | null) => {
  if (!iso) return '-';
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? '-'
    : d.toLocaleString(undefined, {
        month: 'short',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      });
};
export function ago(iso?: string | Date | null): string {
  if (!iso) return '-';
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return `${Math.round(s)}s ago`;
  if (s < 3600) return `${Math.round(s / 60)}m ago`;
  if (s < 86400) return `${Math.round(s / 3600)}h ago`;
  return `${Math.round(s / 86400)}d ago`;
}
export const num = (n: number | null | undefined, d = 0) =>
  n === null || n === undefined
    ? '-'
    : n.toLocaleString(undefined, {
        maximumFractionDigits: d,
        minimumFractionDigits: d,
      });
export const title = (s: string) =>
  s
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/^\w|\s\w/g, (c) => c.toUpperCase());
