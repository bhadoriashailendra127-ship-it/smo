import { Chip, type ChipProps } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { brand } from '../theme';

export type Tone = 'good' | 'warn' | 'bad' | 'info' | 'neutral' | 'violet';

const GOOD = new Set('HEALTHY RUNNING ENFORCED DEPLOYED ONBOARDED PRIMED VALIDATED COMMITTED SUCCEEDED COMPLETED ENABLED REGISTERED LOCKED PASS ALLOWED DONE INDEXED CLEARED RESOLVED MITIGATED CLEAR PUBLISHED APPROVED ACTIVE OK ONLINE VERIFIED TRUE UP NORMALIZED PARSED COLLECTED SYNCED CONNECTED ANALYSED APPLIED KEEP KEPT IMPROVED PASSED'.split(' '));
const WARN = new Set('DEGRADED PENDING WAITING DEPLOYING CREATED CONFIGURED UPLOADED DRAFT STAGED HOLDOVER MINOR WARNING PENDING_APPROVAL AWAITING_APPROVAL ACKNOWLEDGED PAUSED IN_PROGRESS SCALING UPDATING ROLLING_BACK STOPPING UNDEPLOYING PRIMING VALIDATING DEPRIMING ACTIVATING SIMULATED REGISTERED_NEW DETECTED ESCALATED QUEUED TRAINING HEALING HELD CONFLICTS_OPEN GATE_PENDING EXECUTING VERIFYING HOLD EXTEND DEFERRED PREPARED OBSERVED WATCH WORSE'.split(' '));
const BAD = new Set('DOWN FAILED CRITICAL MAJOR DENIED BLOCKED REJECTED FREERUN ROLLED_BACK CONFLICT DRIFT_DETECTED FAIL ERROR OPEN SUSPENDED ROLLBACK REJECTED_PLAN'.split(' '));
const INFO = new Set('INFO DRY_RUN READ PROPOSE REQUEST ACKNOWLEDGED_INFO MEASUREMENT HEARTBEAT FAULT'.split(' '));

export function toneOf(status: string | null | undefined): Tone {
  const s = String(status ?? '').toUpperCase();
  if (GOOD.has(s)) return 'good';
  if (BAD.has(s)) return 'bad';
  if (WARN.has(s)) return 'warn';
  if (INFO.has(s)) return 'info';
  return 'neutral';
}

export function toneColor(tone: Tone, mode: 'light' | 'dark' = 'light'): string {
  const d = mode === 'dark';
  return { good: d ? '#3ECF8E' : brand.green, warn: d ? '#F5A524' : '#C26A00', bad: d ? '#FF6B81' : brand.red, info: d ? brand.sky : brand.blueLight, violet: brand.violet, neutral: d ? '#B3ABDD' : brand.slate }[tone];
}

export function StatusChip({ status, tone, label, size = 'small', sx }: { status: string | null | undefined; tone?: Tone; label?: string; size?: 'small' | 'medium'; sx?: ChipProps['sx'] }) {
  const theme = useTheme();
  const t = tone ?? toneOf(status);
  const c = toneColor(t, theme.palette.mode);
  const text = label ?? String(status ?? '-').replace(/_/g, ' ');
  return (
    <Chip
      size={size}
      label={text}
      sx={{ bgcolor: alpha(c, theme.palette.mode === 'dark' ? 0.18 : 0.12), color: c, border: `1px solid ${alpha(c, 0.35)}`, fontWeight: 700, fontSize: 11.5, letterSpacing: '0.02em', height: size === 'small' ? 22 : 28, '& .MuiChip-label': { px: 1 }, ...sx }}
    />
  );
}
