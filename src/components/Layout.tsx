import Close from '@mui/icons-material/Close';
import DarkMode from '@mui/icons-material/DarkModeOutlined';
import HelpOutline from '@mui/icons-material/HelpOutline';
import LightMode from '@mui/icons-material/LightModeOutlined';
import Logout from '@mui/icons-material/Logout';
import MenuIcon from '@mui/icons-material/Menu';
import Search from '@mui/icons-material/Search';
import SmartToy from '@mui/icons-material/SmartToyOutlined';
import ExpandMore from '@mui/icons-material/ExpandMore';
import ExpandLess from '@mui/icons-material/ExpandLess';
import { Avatar, Box, Chip, Divider, Drawer, IconButton, InputBase, List, ListItemButton, ListItemIcon, ListItemText, Menu, MenuItem, Stack, Tooltip, Typography, useMediaQuery } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext';
import { FLAT_NAV, NAV, titleFor } from '../lib/nav';
import { HELP } from '../lib/help';
import { brand, gradient } from '../theme';
import { TraceProvider } from '../api/trace';
import { BrandLockup } from './AuraLogo';
import { AuraAssistant } from './AuraAssistant';
import { TraceButton, TraceDrawer, TraceStrip, useTraceDrawer } from './TracePanel';

const DRAWER = 280;

function useApiHealth() {
  const [ok, setOk] = useState<boolean | null>(null);
  useEffect(() => {
    let live = true;
    const ping = () => fetch('/health').then((r) => live && setOk(r.ok)).catch(() => live && setOk(false));
    ping();
    const t = setInterval(ping, 30_000);
    return () => { live = false; clearInterval(t); };
  }, []);
  return ok;
}

function SideNav({ onNavigate }: { onNavigate?: () => void }) {
  const { pathname } = useLocation();
  const nav = useNavigate();
  const activeGroup = NAV.find((g) => g.items.some((i) => i.path === '/' ? pathname === '/' : pathname === i.path || pathname.startsWith(i.path + '/')))?.title ?? NAV[0].title;
  const [expanded, setExpanded] = useState<Record<string, boolean>>({ [activeGroup]: true });
  useEffect(() => setExpanded((v) => ({ ...v, [activeGroup]: true })), [activeGroup]);
  return (
    <Box sx={{ height: '100%', display: 'flex', flexDirection: 'column', color: '#241B49', bgcolor: '#F1F0FA', borderRight: '1px solid rgba(74, 69, 115, 0.16)' }}>
      <BrandLockup />
      <Divider sx={{ mx: 2, my: 1, borderColor: 'rgba(74, 69, 115, 0.16)' }} />
      <Box sx={{ flex: 1, overflowY: 'auto', px: 1.25, pb: 2, '&::-webkit-scrollbar-thumb': { background: 'rgba(92,75,145,.22)' } }}>
        {NAV.map((g) => {
          const isOpen = !!expanded[g.title];
          const hasActive = g.title === activeGroup;
          return (
            <Box key={g.title} sx={{ mb: 0.65 }}>
              <ListItemButton onClick={() => setExpanded((v) => ({ ...v, [g.title]: !v[g.title] }))} aria-expanded={isOpen} sx={{ borderRadius: 2, minHeight: 48, px: 1.35, py: 0.8, color: hasActive ? '#3B2B79' : '#3E3A55', bgcolor: hasActive ? 'rgba(110,76,210,.09)' : 'transparent', '&:hover': { bgcolor: 'rgba(110,76,210,.12)' } }}>
                <ListItemIcon sx={{ minWidth: 38, color: hasActive ? '#5946AA' : '#706B86', '& svg': { fontSize: 21 } }}>{g.icon}</ListItemIcon>
                <ListItemText primary={g.title} primaryTypographyProps={{ fontSize: 13.6, fontWeight: 750, letterSpacing: '-.01em' }} />
                {isOpen ? <ExpandLess sx={{ fontSize: 21, color: '#706B86' }} /> : <ExpandMore sx={{ fontSize: 21, color: '#706B86' }} />}
              </ListItemButton>
              {isOpen && <List dense disablePadding sx={{ mt: 0.25, mb: 0.8, ml: 2.35, pl: 1.1, borderLeft: '1px solid', borderColor: 'divider' }}>
                {g.items.map((i) => {
                  const active = i.path === '/' ? pathname === '/' : pathname === i.path || pathname.startsWith(i.path + '/');
                  return <ListItemButton key={i.path} selected={active} onClick={() => { nav(i.path); onNavigate?.(); }} sx={{ borderRadius: 1.7, mb: 0.2, py: 0.62, px: 1.1, minHeight: 37, color: active ? '#3B2B79' : '#706B86', '&:hover': { bgcolor: 'rgba(110,76,210,.09)', color: '#292443' }, '&.Mui-selected': { bgcolor: 'rgba(110,76,210,.14)', color: '#3B2B79', '&:hover': { bgcolor: 'rgba(110,76,210,.19)' } }, '&.Mui-selected::before': { content: '""', position: 'absolute', left: 0, top: 7, bottom: 7, width: 3, borderRadius: 2, background: gradient.signature } }}>
                    <ListItemIcon sx={{ minWidth: 30, color: active ? '#5946AA' : '#88839B', '& svg': { fontSize: 17 } }}>{i.icon}</ListItemIcon>
                    <ListItemText primary={i.label} primaryTypographyProps={{ fontSize: 12.7, fontWeight: active ? 700 : 500, lineHeight: 1.25 }} />
                  </ListItemButton>;
                })}
              </List>}
            </Box>
          );
        })}
      </Box>
      <Box sx={{ px: 2.25, py: 1.5, borderTop: '1px solid rgba(74, 69, 115, 0.16)', bgcolor: 'rgba(110,76,210,.035)' }}>
        <Typography sx={{ fontSize: 10.8, color: '#514B69', fontWeight: 600 }}>HCLTech AURA SMO v1.0</Typography>
        <Typography sx={{ fontSize: 10, color: '#716B86' }}>Autonomous RAN operations console</Typography>
      </Box>
    </Box>
  );
}

function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const nav = useNavigate();
  const [q, setQ] = useState('');
  const [idx, setIdx] = useState(0);
  const items = useMemo(() => {
    const t = q.trim().toLowerCase();
    return FLAT_NAV.filter((n) => !t || `${n.label} ${n.group} ${n.keywords ?? ''}`.toLowerCase().includes(t)).slice(0, 9);
  }, [q]);
  useEffect(() => { if (open) { setQ(''); setIdx(0); } }, [open]);
  useEffect(() => setIdx(0), [q]);
  const go = (p: string) => { nav(p); onClose(); };
  if (!open) return null;
  return (
    <Box role="dialog" aria-label="Quick search" onClick={onClose} sx={{ position: 'fixed', inset: 0, zIndex: 1500, bgcolor: 'rgba(27,15,74,0.55)', backdropFilter: 'blur(3px)', display: 'flex', justifyContent: 'center', pt: '12vh' }}>
      <Box onClick={(e) => e.stopPropagation()} sx={{ width: 'min(620px, 92vw)', alignSelf: 'flex-start', bgcolor: 'background.paper', borderRadius: 3, boxShadow: 24, overflow: 'hidden', border: (t) => `1px solid ${t.palette.divider}` }}>
        <Stack direction="row" alignItems="center" spacing={1.5} sx={{ px: 2, py: 1.25, borderBottom: (t) => `1px solid ${t.palette.divider}` }}>
          <Search color="primary" />
          <InputBase autoFocus fullWidth placeholder="Jump to a page - try 'ericsson', 'harness', 'alarm', 'policy'..." value={q} onChange={(e) => setQ(e.target.value)} inputProps={{ 'aria-label': 'Search pages' }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') { e.preventDefault(); setIdx((i) => Math.min(items.length - 1, i + 1)); }
              if (e.key === 'ArrowUp') { e.preventDefault(); setIdx((i) => Math.max(0, i - 1)); }
              if (e.key === 'Enter' && items[idx]) go(items[idx].path);
              if (e.key === 'Escape') onClose();
            }} />
          <Chip size="small" label="Esc" />
        </Stack>
        <List dense sx={{ py: 1, maxHeight: 400, overflowY: 'auto' }}>
          {items.map((n, i) => (
            <ListItemButton key={n.path} selected={i === idx} onMouseEnter={() => setIdx(i)} onClick={() => go(n.path)} sx={{ mx: 1, borderRadius: 2 }}>
              <ListItemIcon sx={{ minWidth: 38 }}>{n.icon}</ListItemIcon>
              <ListItemText primary={n.label} secondary={n.group} />
            </ListItemButton>
          ))}
          {!items.length && <Typography variant="body2" color="text.secondary" sx={{ p: 3, textAlign: 'center' }}>No page matches "{q}".</Typography>}
        </List>
      </Box>
    </Box>
  );
}

function HelpDrawer({ open, onClose, topicKey }: { open: boolean; onClose: () => void; topicKey: string }) {
  const topic = HELP[topicKey] ?? HELP[''];
  return (
    <Drawer anchor="right" open={open} onClose={onClose} PaperProps={{ sx: { width: { xs: '100%', sm: 400 }, p: 3 } }}>
      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
        <Stack direction="row" spacing={1} alignItems="center"><HelpOutline color="primary" /><Typography variant="h6">Guide: {topic.title}</Typography></Stack>
        <IconButton onClick={onClose} aria-label="Close guide"><Close /></IconButton>
      </Stack>
      <Typography variant="body1" sx={{ mb: 2.5 }}>{topic.summary}</Typography>
      <Typography variant="overline" color="text.secondary">Tips</Typography>
      <Stack spacing={1.25} sx={{ mt: 0.5 }}>
        {topic.tips.map((t) => (
          <Stack key={t} direction="row" spacing={1.25}>
            <Box sx={{ mt: 0.9, width: 7, height: 7, borderRadius: 99, flexShrink: 0, background: gradient.signature }} />
            <Typography variant="body2">{t}</Typography>
          </Stack>
        ))}
      </Stack>
      <Divider sx={{ my: 3 }} />
      <Typography variant="overline" color="text.secondary">Shortcuts</Typography>
      <Typography variant="body2" sx={{ mt: 0.5 }}><b>Ctrl / Cmd + K</b> opens quick search from anywhere.</Typography>
      <Divider sx={{ my: 3 }} />
      <Typography variant="caption" color="text.secondary">All network data in this environment is synthetic. Vendor names, counters and alarm codes are illustrative and no live equipment is contacted.</Typography>
    </Drawer>
  );
}

export function Layout(props: { mode: 'light' | 'dark'; onToggleMode: () => void }): ReactNode {
  return <TraceProvider><LayoutInner {...props} /></TraceProvider>;
}

function LayoutInner({ mode, onToggleMode }: { mode: 'light' | 'dark'; onToggleMode: () => void }): ReactNode {
  const trace = useTraceDrawer();
  const theme = useTheme();
  const wide = useMediaQuery(theme.breakpoints.up('lg'));
  const [mobileOpen, setMobileOpen] = useState(false);
  const [palette, setPalette] = useState(false);
  const [help, setHelp] = useState(false);
  const [menu, setMenu] = useState<HTMLElement | null>(null);
  const { me, logout } = useAuth();
  const { pathname } = useLocation();
  const health = useApiHealth();
  const topic = pathname === '/' ? '' : pathname.split('/')[1];

  useEffect(() => {
    const h = (e: KeyboardEvent) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPalette((p) => !p); } };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);

  return (
    <Box sx={{ display: 'flex', minHeight: '100vh', bgcolor: 'background.default', backgroundImage: theme.palette.mode === 'dark' ? 'radial-gradient(ellipse at 8% 0%, rgba(140,105,240,.14), transparent 42%), radial-gradient(ellipse at 100% 100%, rgba(0,190,210,.10), transparent 45%)' : 'radial-gradient(ellipse at 4% 0%, rgba(140,105,240,.10), transparent 38%), radial-gradient(ellipse at 100% 100%, rgba(0,190,210,.11), transparent 42%)', backgroundAttachment: 'fixed' }}>
      {wide ? (
        <Drawer variant="permanent" PaperProps={{ sx: { width: DRAWER, border: 0 } }} sx={{ width: DRAWER, flexShrink: 0 }}><SideNav /></Drawer>
      ) : (
        <Drawer open={mobileOpen} onClose={() => setMobileOpen(false)} PaperProps={{ sx: { width: DRAWER, border: 0 } }} ModalProps={{ keepMounted: true }}><SideNav onNavigate={() => setMobileOpen(false)} /></Drawer>
      )}
      <Box sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column' }}>
        <Box component="header" sx={{ '--header-gradient': 'linear-gradient(135deg, rgb(74, 118, 217) 0%, rgb(59, 90, 199) 28%, rgb(90, 61, 184) 58%, rgb(104, 48, 176) 82%, rgb(90, 47, 160) 100%)', position: 'sticky', top: 0, zIndex: 20, display: 'flex', alignItems: 'center', gap: 1.5, px: { xs: 1.5, md: 3 }, height: 62, color: '#fff', background: 'var(--header-gradient)', backgroundImage: 'linear-gradient(135deg, rgb(74, 118, 217) 0%, rgb(59, 90, 199) 28%, rgb(90, 61, 184) 58%, rgb(104, 48, 176) 82%, rgb(90, 47, 160) 100%)', borderBottom: '1px solid rgba(255,255,255,0.18)', '& .MuiIconButton-root': { color: 'inherit' }, '& .MuiIconButton-root:hover': { bgcolor: 'rgba(255,255,255,0.14)' } }}>
          {!wide && <IconButton onClick={() => setMobileOpen(true)} aria-label="Open navigation"><MenuIcon /></IconButton>}
          <Typography variant="subtitle1" sx={{ fontWeight: 700, display: { xs: 'none', sm: 'block' } }}>{titleFor(pathname)}</Typography>
          <Box sx={{ flex: 1 }} />
          <Box onClick={() => setPalette(true)} role="button" tabIndex={0} aria-label="Open quick search" onKeyDown={(e) => e.key === 'Enter' && setPalette(true)} sx={{ display: 'flex', alignItems: 'center', gap: 1, px: 1.5, py: 0.75, minWidth: { xs: 40, md: 300 }, cursor: 'pointer', borderRadius: 2.5, border: '1px solid rgba(255,255,255,0.42)', color: 'rgba(255,255,255,0.92)', bgcolor: 'rgba(255,255,255,0.12)', '&:hover': { borderColor: 'rgba(255,255,255,0.8)', bgcolor: 'rgba(255,255,255,0.18)' } }}>
            <Search fontSize="small" />
            <Typography variant="body2" sx={{ flex: 1, display: { xs: 'none', md: 'block' } }}>Search or jump to a page...</Typography>
            <Chip size="small" label="Ctrl K" sx={{ display: { xs: 'none', md: 'inline-flex' }, height: 20, fontSize: 10.5 }} />
          </Box>
          <Tooltip title={health === null ? 'Checking API...' : health ? 'API healthy' : 'API unreachable'}>
            <Box sx={{ width: 10, height: 10, borderRadius: 99, bgcolor: health === null ? 'text.disabled' : health ? brand.green : brand.red, boxShadow: health ? `0 0 0 4px ${alpha(brand.green, 0.2)}` : 'none' }} />
          </Tooltip>
          <Tooltip title="AURA Assistant (Ctrl J)"><IconButton onClick={() => window.dispatchEvent(new Event('aura:assistant'))} aria-label="Open the AURA Assistant"><SmartToy /></IconButton></Tooltip>
          <TraceButton onClick={trace.show} />
          <Tooltip title="Page guide"><IconButton onClick={() => setHelp(true)} aria-label="Open page guide"><HelpOutline /></IconButton></Tooltip>
          <Tooltip title={mode === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}><IconButton onClick={onToggleMode} aria-label="Toggle theme">{mode === 'dark' ? <LightMode /> : <DarkMode />}</IconButton></Tooltip>
          <Stack direction="row" spacing={1} alignItems="center" onClick={(e) => setMenu(e.currentTarget)} sx={{ cursor: 'pointer', pl: 0.5 }} role="button" aria-label="Account menu" tabIndex={0}>
            <Avatar sx={{ width: 34, height: 34, bgcolor: 'rgba(255,255,255,0.2)', color: '#fff', border: '1px solid rgba(255,255,255,0.55)', fontSize: 14, fontWeight: 700 }}>{(me?.displayName ?? '?').slice(0, 1).toUpperCase()}</Avatar>
            <Box sx={{ display: { xs: 'none', md: 'block' }, lineHeight: 1.15 }}>
              <Typography variant="body2" sx={{ fontWeight: 700 }}>{me?.displayName}</Typography>
              <Typography variant="caption" sx={{ color: 'rgba(255,255,255,0.78)' }}>{me?.role.replace('SMO_', '').replace('_', ' ')}</Typography>
            </Box>
          </Stack>
          <Menu anchorEl={menu} open={!!menu} onClose={() => setMenu(null)}>
            <Box sx={{ px: 2, py: 1 }}><Typography variant="body2" sx={{ fontWeight: 700 }}>{me?.username}</Typography><Typography variant="caption" color="text.secondary">{me?.role}</Typography></Box>
            <Divider />
            <MenuItem onClick={() => { setMenu(null); void logout(); }}><ListItemIcon><Logout fontSize="small" /></ListItemIcon>Sign out</MenuItem>
          </Menu>
        </Box>
        <Box component="main" sx={{ flex: 1, px: { xs: 1.5, md: 3.5 }, py: { xs: 2, md: 3.5 }, maxWidth: 1680, width: '100%', mx: 'auto' }}>
          <Outlet />
        </Box>
      </Box>
      <CommandPalette open={palette} onClose={() => setPalette(false)} />
      <TraceStrip onOpen={trace.show} />
      <TraceDrawer open={trace.open} onClose={trace.hide} />
      <HelpDrawer open={help} onClose={() => setHelp(false)} topicKey={topic} />
      <AuraAssistant />
    </Box>
  );
}
