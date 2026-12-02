import { Box, Stack, Typography } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { StatusChip, toneColor, toneOf } from './StatusChip';
import { ago, fmtTime } from './ui';

export interface TimelineItem { id?: string; at: string | Date; title: string; message?: string; status?: string | null; actor?: string | null; detail?: string }

export function EventTimeline({ items, empty = 'No events yet.' }: { items: TimelineItem[]; empty?: string }) {
  const theme = useTheme();
  if (!items.length) return <Typography variant="body2" color="text.secondary" sx={{ py: 2 }}>{empty}</Typography>;
  return (
    <Stack spacing={0} sx={{ position: 'relative' }}>
      {items.map((e, i) => {
        const c = toneColor(toneOf(e.status ?? ''), theme.palette.mode);
        return (
          <Stack key={e.id ?? i} direction="row" spacing={1.5} sx={{ position: 'relative', pb: 2 }}>
            <Box sx={{ position: 'relative', width: 14, flexShrink: 0 }}>
              <Box sx={{ position: 'absolute', left: 3, top: 5, width: 9, height: 9, borderRadius: 99, bgcolor: c, boxShadow: `0 0 0 3px ${alpha(c, 0.2)}` }} />
              {i < items.length - 1 && <Box sx={{ position: 'absolute', left: 7, top: 18, bottom: -4, width: 2, bgcolor: theme.palette.divider }} />}
            </Box>
            <Box sx={{ minWidth: 0, flex: 1 }}>
              <Stack direction="row" spacing={1} alignItems="center" flexWrap="wrap" useFlexGap>
                <Typography variant="body2" sx={{ fontWeight: 700 }}>{e.title}</Typography>
                {e.status && <StatusChip status={e.status} />}
                <Typography variant="caption" color="text.secondary" title={fmtTime(e.at)}>{ago(e.at)}{e.actor ? ` · ${e.actor}` : ''}</Typography>
              </Stack>
              {e.message && <Typography variant="body2" color="text.secondary">{e.message}</Typography>}
              {e.detail && <Typography variant="caption" color="text.secondary" sx={{ fontFamily: 'ui-monospace, monospace' }}>{e.detail}</Typography>}
            </Box>
          </Stack>
        );
      })}
    </Stack>
  );
}
