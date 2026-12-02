import AccountTree from '@mui/icons-material/AccountTreeOutlined';
import Close from '@mui/icons-material/Close';
import { Badge, Box, Button, Drawer, IconButton, Stack, Tooltip, Typography } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { useState } from 'react';
import { useTrace, type TraceEntry } from '../api/trace';
import { IfaceChip, MsChain, OwnerLegend } from './Microservice';
import { StatusChip } from './StatusChip';

const clock = (t: number) => new Date(t).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', second: '2-digit' });

/** After every action: which microservices were triggered, on which interfaces. Fades after a few seconds. */
export function TraceStrip({ onOpen }: { onOpen: () => void }) {
  const { latest, catalogue, dismissLatest } = useTrace();
  const theme = useTheme();
  if (!latest) return null;
  return (
    <Box role="status" aria-live="polite" sx={{ position: 'fixed', left: { xs: 12, lg: 300 }, bottom: 16, zIndex: 1300, maxWidth: { xs: 'calc(100vw - 24px)', lg: 'calc(100vw - 340px)' }, bgcolor: theme.palette.mode === 'dark' ? '#18123F' : '#fff', border: `1px solid ${alpha(theme.palette.primary.main, 0.5)}`, borderLeft: `5px solid ${theme.palette.primary.main}`, borderRadius: 2.5, boxShadow: '0 12px 36px rgba(10,31,68,.28)', px: 2, py: 1.25, animation: 'auraIn .25s ease-out', '@keyframes auraIn': { from: { opacity: 0, transform: 'translateY(10px)' }, to: { opacity: 1, transform: 'none' } } }}>
      <Stack direction="row" alignItems="center" spacing={1.25} sx={{ mb: 0.75 }}>
        <AccountTree color="primary" fontSize="small" />
        <Typography variant="subtitle2" sx={{ flex: 1 }}>Microservices triggered: {latest.label}</Typography>
        {latest.interfaces.map((i) => <IfaceChip key={i} name={i} />)}
        <Button size="small" onClick={onOpen}>History</Button>
        <IconButton size="small" onClick={dismissLatest} aria-label="Dismiss"><Close fontSize="small" /></IconButton>
      </Stack>
      <MsChain items={latest.chain} catalogue={catalogue} small />
    </Box>
  );
}

function Row({ e }: { e: TraceEntry }) {
  const { catalogue } = useTrace();
  return (
    <Box sx={{ py: 1.25, borderBottom: (t) => `1px solid ${t.palette.divider}` }}>
      <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 0.75 }}>
        <Typography variant="caption" color="text.secondary" sx={{ fontFamily: 'ui-monospace, Menlo, monospace' }}>{clock(e.at)}</Typography>
        <Typography variant="body2" sx={{ fontWeight: 700, flex: 1 }}>{e.label}</Typography>
        <StatusChip status={e.status < 400 ? 'OK' : 'FAILED'} label={String(e.status)} />
      </Stack>
      <Typography variant="caption" color="text.secondary" sx={{ display: 'block', mb: 0.75, fontFamily: 'ui-monospace, Menlo, monospace' }}>{e.method} {e.path}</Typography>
      <Stack direction="row" spacing={0.5} sx={{ mb: 0.75 }}>{e.interfaces.map((i) => <IfaceChip key={i} name={i} />)}</Stack>
      <MsChain items={e.chain} catalogue={catalogue} small />
    </Box>
  );
}

export function TraceDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { entries, clear } = useTrace();
  return (
    <Drawer anchor="right" open={open} onClose={onClose} PaperProps={{ sx: { width: { xs: '100%', sm: 520 }, p: 3 } }}>
      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 1 }}>
        <Stack direction="row" spacing={1} alignItems="center"><AccountTree color="primary" /><Typography variant="h6">Microservice activity</Typography></Stack>
        <IconButton onClick={onClose} aria-label="Close"><Close /></IconButton>
      </Stack>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>Every action you take in this console is traced to the microservices and interfaces it triggers. The most recent actions are listed first.</Typography>
      <OwnerLegend />
      <Box sx={{ mt: 1.5, flex: 1, overflowY: 'auto' }}>
        {entries.length === 0 && <Typography variant="body2" color="text.secondary" sx={{ py: 4, textAlign: 'center' }}>No actions yet. Run something (for example a policy, a CM change or a flow) and its path appears here.</Typography>}
        {entries.map((e) => <Row key={e.id} e={e} />)}
      </Box>
      {entries.length > 0 && <Button onClick={clear} sx={{ mt: 1 }}>Clear history</Button>}
    </Drawer>
  );
}

export function TraceButton({ onClick }: { onClick: () => void }) {
  const { entries } = useTrace();
  return (
    <Tooltip title="Microservice activity: what each action triggered">
      <IconButton onClick={onClick} aria-label="Open microservice activity">
        <Badge badgeContent={entries.length} color="secondary" max={40}><AccountTree /></Badge>
      </IconButton>
    </Tooltip>
  );
}

export function useTraceDrawer() {
  const [open, setOpen] = useState(false);
  return { open, show: () => setOpen(true), hide: () => setOpen(false) };
}
