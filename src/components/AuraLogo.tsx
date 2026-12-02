import { Box, Stack, Typography } from '@mui/material';

export function AuraMark({ size = 36 }: { size?: number }) {
  return <Box component="img" src="/brand/aura-mark.svg" alt="" width={size} height={size} sx={{ display: 'block' }} />;
}

/** Compact brand lockup for the light operations navigation rail. */
export function BrandLockup({ compact = false }: { compact?: boolean }) {
  return (
    <Stack spacing={1.25} sx={{ px: 2.5, pt: 2.5, pb: 1.5 }}>
      <Box component="img" src="/brand/hcltech-blue.png" alt="HCLTech" sx={{ height: compact ? 16 : 20, width: 'auto', alignSelf: 'flex-start' }} />
      <Stack direction="row" spacing={1.25} alignItems="center">
        <AuraMark size={34} />
        <Box>
          <Typography sx={{ color: '#21164A', fontWeight: 800, fontSize: 17, lineHeight: 1.1, letterSpacing: '-0.01em' }}>AURA SMO</Typography>
          <Typography sx={{ color: '#6D6684', fontSize: 10.5, lineHeight: 1.25, mt: 0.25 }}>Autonomous Unified RAN Automation</Typography>
        </Box>
      </Stack>
    </Stack>
  );
}
