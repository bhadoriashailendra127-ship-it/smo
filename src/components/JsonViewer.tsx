import ContentCopy from '@mui/icons-material/ContentCopy';
import Check from '@mui/icons-material/Check';
import { Box, Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton, TextField, Tooltip, Typography } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { useState } from 'react';

export function JsonView({ value, maxHeight = 360, title }: { value: unknown; maxHeight?: number | string; title?: string }) {
  const theme = useTheme();
  const [copied, setCopied] = useState(false);
  const text = typeof value === 'string' ? value : JSON.stringify(value, null, 2);
  const html = text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/("(?:\\.|[^"\\])*")(\s*:)?|\b(true|false|null)\b|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)/g, (m, str, colon, kw, n) => {
      const d = theme.palette.mode === 'dark';
      if (str) return colon ? `<span style="color:${d ? '#8CC8FA' : '#0F5FDC'}">${str}</span>${colon}` : `<span style="color:${d ? '#C7B2FF' : '#5F1EBE'}">${str}</span>`;
      if (kw) return `<span style="color:${d ? '#9AA0FF' : '#3A3AD6'}">${kw}</span>`;
      if (n) return `<span style="color:${d ? '#B28CF5' : '#411482'}">${n}</span>`;
      return m;
    });
  return (
    <Box sx={{ position: 'relative', border: `1px solid ${theme.palette.divider}`, borderRadius: 2.5, bgcolor: theme.palette.mode === 'dark' ? alpha('#000', 0.25) : '#F6F7FD' }}>
      {title && <Typography variant="caption" sx={{ position: 'absolute', top: 6, left: 12, color: 'text.secondary', fontWeight: 700 }}>{title}</Typography>}
      <Tooltip title={copied ? 'Copied' : 'Copy'}>
        <IconButton size="small" sx={{ position: 'absolute', top: 4, right: 4 }} aria-label="Copy JSON" onClick={() => { void navigator.clipboard?.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 1200); }}>
          {copied ? <Check fontSize="small" /> : <ContentCopy fontSize="small" />}
        </IconButton>
      </Tooltip>
      <Box component="pre" sx={{ m: 0, p: 1.75, pt: title ? 3.5 : 1.75, pr: 5, fontSize: 12.5, lineHeight: 1.55, fontFamily: 'ui-monospace, "JetBrains Mono", Menlo, monospace', overflow: 'auto', maxHeight, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }} dangerouslySetInnerHTML={{ __html: html }} />
    </Box>
  );
}

export function CodeBlock({ text, maxHeight = 280, title }: { text: string; maxHeight?: number | string; title?: string }) {
  const theme = useTheme();
  return (
    <Box sx={{ position: 'relative', border: `1px solid ${theme.palette.divider}`, borderRadius: 2.5, bgcolor: theme.palette.mode === 'dark' ? alpha('#000', 0.3) : '#1B0F4A', color: '#DCE6F0' }}>
      {title && <Typography variant="caption" sx={{ display: 'block', px: 1.75, pt: 1, color: '#8CC8FA', fontWeight: 700 }}>{title}</Typography>}
      <Box component="pre" sx={{ m: 0, p: 1.75, pt: title ? 0.75 : 1.75, fontSize: 12.5, lineHeight: 1.55, fontFamily: 'ui-monospace, "JetBrains Mono", Menlo, monospace', overflow: 'auto', maxHeight, whiteSpace: 'pre-wrap', wordBreak: 'break-word' }}>{text}</Box>
    </Box>
  );
}

/** Edit a JSON value in a dialog; validates before returning it. */
export function JsonEditorDialog({ open, title, initial, onClose, onSave, saveLabel = 'Save' }: { open: boolean; title: string; initial: unknown; onClose: () => void; onSave: (v: any) => void | Promise<void>; saveLabel?: string }) {
  const [text, setText] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // re-seed when opened
  const [seed, setSeed] = useState<unknown>(undefined);
  if (open && seed !== initial) {
    setSeed(initial);
    setText(JSON.stringify(initial ?? {}, null, 2));
    setErr(null);
  }
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="md">
      <DialogTitle>{title}</DialogTitle>
      <DialogContent>
        <TextField multiline minRows={12} maxRows={24} fullWidth value={text} onChange={(e) => setText(e.target.value)} error={!!err} helperText={err ?? 'Must be valid JSON.'} InputProps={{ sx: { fontFamily: 'ui-monospace, Menlo, monospace', fontSize: 13 } }} sx={{ mt: 1 }} />
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" disabled={busy} onClick={async () => {
          let v: unknown;
          try { v = JSON.parse(text); } catch (e) { setErr((e as Error).message); return; }
          setBusy(true);
          try { await onSave(v); onClose(); setSeed(undefined); } finally { setBusy(false); }
        }}>{saveLabel}</Button>
      </DialogActions>
    </Dialog>
  );
}
