import Close from '@mui/icons-material/Close';
import ContentCopy from '@mui/icons-material/ContentCopy';
import DeleteSweep from '@mui/icons-material/DeleteSweepOutlined';
import Send from '@mui/icons-material/Send';
import SmartToy from '@mui/icons-material/SmartToyOutlined';
import { Box, Button, Chip, Fab, IconButton, InputBase, Paper, Stack, Tooltip, Typography, useMediaQuery } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { api, errMsg } from '../api/client';
import { brand, gradient } from '../theme';

interface Reply {
  title: string; paragraphs: string[]; steps?: string[]; table?: { columns: string[]; rows: Array<Array<string | number>> }; code?: { language: string; text: string; caption?: string };
  actions: Array<{ label: string; path?: string }>; suggestions: string[]; intent: string; sources: Array<{ id: string; title: string }>;
}
type Msg = { id: number; role: 'user' | 'bot'; text?: string; reply?: Reply; error?: boolean };

function Dots() {
  return (
    <Stack direction="row" spacing={0.5} sx={{ p: 1.25 }}>
      {[0, 1, 2].map((i) => <Box key={i} sx={{ width: 7, height: 7, borderRadius: 99, bgcolor: brand.blueLight, animation: 'auraDot 1.1s infinite', animationDelay: `${i * 0.18}s`, '@keyframes auraDot': { '0%,80%,100%': { opacity: 0.25, transform: 'scale(0.8)' }, '40%': { opacity: 1, transform: 'scale(1.1)' } } }} />)}
    </Stack>
  );
}

function BotCard({ r, onAsk, onGo }: { r: Reply; onAsk: (s: string) => void; onGo: (p: string) => void }) {
  const theme = useTheme();
  const [copied, setCopied] = useState(false);
  return (
    <Box sx={{ maxWidth: '100%' }}>
      <Paper variant="outlined" sx={{ p: 1.75, borderRadius: 3, borderTopLeftRadius: 6, bgcolor: theme.palette.mode === 'dark' ? alpha('#fff', 0.04) : '#fff' }}>
        <Typography variant="subtitle2" sx={{ color: theme.palette.mode === 'dark' ? brand.sky : brand.violetDeep, mb: 0.5 }}>{r.title}</Typography>
        {r.paragraphs.map((p, i) => <Typography key={i} variant="body2" sx={{ mb: 0.75, lineHeight: 1.5 }}>{p}</Typography>)}
        {r.steps && r.steps.length > 0 && (
          <Stack spacing={0.6} sx={{ mt: 0.75 }}>
            {r.steps.map((s, i) => (
              <Stack key={i} direction="row" spacing={1} alignItems="flex-start">
                <Box sx={{ flexShrink: 0, width: 20, height: 20, mt: 0.1, borderRadius: 99, display: 'grid', placeItems: 'center', color: '#fff', fontSize: 11, fontWeight: 800, background: gradient.signature }}>{i + 1}</Box>
                <Typography variant="body2" sx={{ lineHeight: 1.45 }}>{s}</Typography>
              </Stack>
            ))}
          </Stack>
        )}
        {r.table && (
          <Box sx={{ mt: 1, overflow: 'auto', maxHeight: 260, border: `1px solid ${theme.palette.divider}`, borderRadius: 2 }}>
            <Box component="table" sx={{ borderCollapse: 'collapse', fontSize: 11.5, width: '100%', '& th, & td': { px: 1, py: 0.5, textAlign: 'left', borderBottom: `1px solid ${theme.palette.divider}`, verticalAlign: 'top' }, '& th': { position: 'sticky', top: 0, bgcolor: theme.palette.mode === 'dark' ? '#241a5c' : '#EEF2FF', fontWeight: 800, whiteSpace: 'nowrap' } }}>
              <thead><tr>{r.table.columns.map((c) => <th key={c}>{c}</th>)}</tr></thead>
              <tbody>{r.table.rows.map((row, i) => <tr key={i}>{row.map((c, j) => <td key={j}>{String(c)}</td>)}</tr>)}</tbody>
            </Box>
          </Box>
        )}
        {r.code && (
          <Box sx={{ mt: 1, position: 'relative' }}>
            {r.code.caption && <Typography variant="caption" color="text.secondary" component="div" sx={{ mb: 0.5 }}>{r.code.caption}</Typography>}
            <Box component="pre" sx={{ m: 0, p: 1.25, borderRadius: 2, maxHeight: 240, overflow: 'auto', fontSize: 11.5, lineHeight: 1.45, color: '#DCE6F0', bgcolor: brand.ink, fontFamily: 'ui-monospace, Menlo, Consolas, monospace' }}>{r.code.text}</Box>
            <Tooltip title={copied ? 'Copied' : 'Copy'}><IconButton size="small" sx={{ position: 'absolute', right: 4, top: r.code.caption ? 22 : 4, color: brand.sky }} onClick={() => { void navigator.clipboard?.writeText(r.code!.text); setCopied(true); setTimeout(() => setCopied(false), 1400); }}><ContentCopy sx={{ fontSize: 15 }} /></IconButton></Tooltip>
          </Box>
        )}
        {r.actions.length > 0 && <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap sx={{ mt: 1.25 }}>{r.actions.filter((a) => a.path).map((a) => <Button key={a.label + a.path} size="small" variant="contained" onClick={() => onGo(a.path!)} sx={{ py: 0.25, fontSize: 12 }}>{a.label}</Button>)}</Stack>}
        {r.sources.length > 0 && <Typography variant="caption" color="text.secondary" component="div" sx={{ mt: 1 }}>Based on: {r.sources.map((s) => s.title).join(' · ')}</Typography>}
      </Paper>
      {r.suggestions.length > 0 && <Stack direction="row" spacing={0.6} flexWrap="wrap" useFlexGap sx={{ mt: 0.75 }}>{r.suggestions.map((s) => <Chip key={s} size="small" label={s} clickable onClick={() => onAsk(s)} variant="outlined" sx={{ borderColor: alpha(brand.blue, 0.5), color: theme.palette.mode === 'dark' ? brand.sky : brand.blue, fontWeight: 600 }} />)}</Stack>}
    </Box>
  );
}

/** Global AURA Assistant: a guided, rule-based helper that answers from platform data and the knowledge base and links every answer to the page that does the work. */
export function AuraAssistant() {
  const theme = useTheme();
  const nav = useNavigate();
  const { pathname } = useLocation();
  const narrow = useMediaQuery(theme.breakpoints.down('sm'));
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const seq = useRef(1);
  const end = useRef<HTMLDivElement>(null);

  const ask = useCallback(async (message: string, hidden = false) => {
    const q = message.trim();
    if (!q && !hidden) return;
    if (!hidden) setMsgs((m) => [...m, { id: seq.current++, role: 'user', text: q }]);
    setBusy(true);
    try {
      const reply = await api.post<Reply>('/smo/aura/assistant', { message: q, page: pathname });
      setMsgs((m) => [...m, { id: seq.current++, role: 'bot', reply }]);
    } catch (e) {
      setMsgs((m) => [...m, { id: seq.current++, role: 'bot', error: true, text: errMsg(e) }]);
    } finally { setBusy(false); }
  }, [pathname]);

  useEffect(() => { if (open && msgs.length === 0) void ask('', true); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    // a new answer is read from its first line; a question or the typing indicator keeps the list at the bottom
    const last = msgs[msgs.length - 1];
    const el = last && last.role === 'bot' && !busy && msgs.length > 1 ? document.getElementById(`aura-msg-${last.id}`) : null;
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    else end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [msgs, busy, open]);
  useEffect(() => {
    const h = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'j') { e.preventDefault(); setOpen((o) => !o); } };
    window.addEventListener('keydown', h);
    const o = () => setOpen(true);
    window.addEventListener('aura:assistant', o);
    return () => { window.removeEventListener('keydown', h); window.removeEventListener('aura:assistant', o); };
  }, []);

  const go = (p: string) => { nav(p); if (narrow) setOpen(false); };
  const send = () => { const t = text; setText(''); void ask(t); };

  return (
    <>
      {!open && (
        <Tooltip title="Ask the AURA Assistant (Ctrl J)" placement="left">
          <Fab aria-label="Open the AURA Assistant" onClick={() => setOpen(true)} sx={{ position: 'fixed', right: 24, bottom: 24, zIndex: 1400, color: '#fff', background: gradient.signature, boxShadow: `0 10px 28px ${alpha(brand.purple, 0.45)}`, '&:hover': { background: gradient.signature, filter: 'brightness(1.08)' }, width: 62, height: 62 }}>
            <SmartToy sx={{ fontSize: 30 }} />
          </Fab>
        </Tooltip>
      )}
      {open && (
        <Paper elevation={12} role="dialog" aria-label="AURA Assistant" sx={{ position: 'fixed', zIndex: 1400, right: narrow ? 0 : 24, bottom: narrow ? 0 : 24, width: narrow ? '100%' : 460, height: narrow ? '100%' : 'min(720px, calc(100vh - 48px))', display: 'flex', flexDirection: 'column', overflow: 'hidden', borderRadius: narrow ? 0 : 4, border: `1px solid ${theme.palette.divider}` }}>
          <Box sx={{ px: 2, py: 1.5, color: '#fff', background: gradient.hero, display: 'flex', alignItems: 'center', gap: 1.5 }}>
            <Box sx={{ width: 38, height: 38, borderRadius: 2.5, display: 'grid', placeItems: 'center', bgcolor: alpha('#fff', 0.18) }}><SmartToy /></Box>
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography variant="subtitle1" sx={{ fontWeight: 800, lineHeight: 1.15 }}>AURA Assistant</Typography>
              <Typography variant="caption" sx={{ opacity: 0.88 }}>Guides you through every step in HCLTech AURA SMO</Typography>
            </Box>
            <Tooltip title="Start a new conversation"><IconButton size="small" sx={{ color: '#fff' }} onClick={() => { setMsgs([]); void ask('', true); }} aria-label="New conversation"><DeleteSweep fontSize="small" /></IconButton></Tooltip>
            <IconButton size="small" sx={{ color: '#fff' }} onClick={() => setOpen(false)} aria-label="Close the assistant"><Close fontSize="small" /></IconButton>
          </Box>
          <Box sx={{ flex: 1, overflowY: 'auto', px: 1.75, py: 1.5, bgcolor: theme.palette.mode === 'dark' ? alpha('#000', 0.18) : '#F6F7FD' }}>
            <Stack spacing={1.5}>
              {msgs.map((m) => m.role === 'user' ? (
                <Box key={m.id} sx={{ alignSelf: 'flex-end', maxWidth: '85%', px: 1.5, py: 1, color: '#fff', borderRadius: 3, borderTopRightRadius: 6, background: gradient.signature }}><Typography variant="body2">{m.text}</Typography></Box>
              ) : m.error ? (
                <Paper key={m.id} variant="outlined" sx={{ p: 1.5, borderRadius: 3, borderColor: brand.red }}><Typography variant="body2" color="error">{m.text}</Typography></Paper>
              ) : (
                <Box key={m.id} id={`aura-msg-${m.id}`}><BotCard r={m.reply!} onAsk={(s) => void ask(s)} onGo={go} /></Box>
              ))}
              {busy && <Dots />}
              <div ref={end} />
            </Stack>
          </Box>
          <Box sx={{ p: 1.25, borderTop: `1px solid ${theme.palette.divider}`, bgcolor: 'background.paper' }}>
            <Stack direction="row" spacing={1} alignItems="center" sx={{ px: 1.5, py: 0.5, borderRadius: 3, border: `1px solid ${theme.palette.divider}`, '&:focus-within': { borderColor: brand.blue, boxShadow: `0 0 0 3px ${alpha(brand.blue, 0.15)}` } }}>
              <InputBase fullWidth autoFocus placeholder="Ask: how do I integrate an EMS? compare HAN01 with HAN07..." value={text} onChange={(e) => setText(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }} inputProps={{ 'aria-label': 'Message to the AURA Assistant' }} sx={{ fontSize: 14 }} />
              <IconButton color="primary" disabled={!text.trim() || busy} onClick={send} aria-label="Send"><Send fontSize="small" /></IconButton>
            </Stack>
            <Typography variant="caption" color="text.secondary" sx={{ display: 'block', textAlign: 'center', mt: 0.5, fontSize: 10.5 }}>Rule-based guide using platform data and the knowledge base, not a general-purpose AI model. Synthetic data.</Typography>
          </Box>
        </Paper>
      )}
    </>
  );
}
