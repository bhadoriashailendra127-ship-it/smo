import Check from '@mui/icons-material/Check';
import { Box, Stack, Tooltip, Typography } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';

export interface Phase { key: string; label: string; hint: string }

export function LifecycleStepper({ phases, active, failed, compact }: { phases: Phase[]; active: number; failed?: boolean; compact?: boolean }) {
  const theme = useTheme();
  return (
    <Box sx={{ overflowX: 'auto', pb: 0.5 }}>
      <Stack direction="row" alignItems="flex-start" sx={{ minWidth: compact ? 760 : 980 }}>
        {phases.map((p, i) => {
          const done = i < active;
          const cur = i === active;
          const col = failed && cur ? theme.palette.error.main : done || cur ? theme.palette.primary.main : theme.palette.text.secondary;
          return (
            <Tooltip key={p.key} title={p.hint} arrow placement="top">
              <Stack alignItems="center" sx={{ flex: 1, position: 'relative', minWidth: 0 }}>
                {i > 0 && <Box sx={{ position: 'absolute', top: 15, right: '50%', width: '100%', height: 3, borderRadius: 2, bgcolor: i <= active ? theme.palette.primary.main : alpha(theme.palette.text.secondary, 0.2), zIndex: 0 }} />}
                <Box sx={{ zIndex: 1, width: 32, height: 32, borderRadius: 99, display: 'grid', placeItems: 'center', fontSize: 13, fontWeight: 700, color: done || cur ? '#fff' : theme.palette.text.secondary, bgcolor: done || cur ? col : theme.palette.background.paper, border: `2px solid ${done || cur ? col : alpha(theme.palette.text.secondary, 0.35)}`, boxShadow: cur ? `0 0 0 5px ${alpha(col, 0.2)}` : 'none', transition: 'all .3s' }}>
                  {done ? <Check sx={{ fontSize: 17 }} /> : i + 1}
                </Box>
                <Typography variant="caption" sx={{ mt: 0.75, fontWeight: cur ? 800 : 600, color: cur ? col : 'text.secondary', textAlign: 'center', lineHeight: 1.2, px: 0.25 }}>{p.label}</Typography>
              </Stack>
            </Tooltip>
          );
        })}
      </Stack>
    </Box>
  );
}
