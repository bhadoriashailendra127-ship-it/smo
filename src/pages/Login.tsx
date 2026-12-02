import ErrorOutline from '@mui/icons-material/ErrorOutline';
import Lock from '@mui/icons-material/LockOutlined';
import Person from '@mui/icons-material/PersonOutline';
import Visibility from '@mui/icons-material/Visibility';
import VisibilityOff from '@mui/icons-material/VisibilityOff';
import { Alert, Box, Button, Checkbox, CircularProgress, FormControlLabel, IconButton, InputAdornment, Stack, TextField, Typography } from '@mui/material';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { errMsg } from '../api/client';
import { useAuth } from '../auth/AuthContext';
import { AuraMark } from '../components/AuraLogo';
import { brand, gradient, ifaceColor } from '../theme';

/** Soft drifting network graph. Pure canvas, paused for reduced-motion users and when the tab is hidden. */
function NetworkBackdrop() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current!;
    const ctx = cv.getContext('2d')!;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let w = 0, h = 0, raf = 0;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    type N = { x: number; y: number; vx: number; vy: number; c: string; r: number };
    let nodes: N[] = [];
    const colors = [brand.sky, brand.violet, brand.blueLight, brand.lilac, '#fff'];
    const size = () => {
      w = cv.clientWidth; h = cv.clientHeight;
      cv.width = w * dpr; cv.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.round(Math.min(70, (w * h) / 17000));
      nodes = Array.from({ length: count }, (_, i) => ({ x: Math.random() * w, y: Math.random() * h, vx: (Math.random() - 0.5) * 0.25, vy: (Math.random() - 0.5) * 0.25, c: colors[i % colors.length], r: 1.6 + Math.random() * 2.2 }));
    };
    const draw = (t: number) => {
      ctx.clearRect(0, 0, w, h);
      for (let i = 0; i < nodes.length; i++) {
        const a = nodes[i];
        for (let j = i + 1; j < nodes.length; j++) {
          const b = nodes[j];
          const d = Math.hypot(a.x - b.x, a.y - b.y);
          if (d < 140) { ctx.strokeStyle = `rgba(185,200,255,${(1 - d / 140) * 0.3})`; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
        }
      }
      for (const n of nodes) {
        ctx.fillStyle = n.c; ctx.globalAlpha = 0.85; ctx.beginPath(); ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
        if (!reduce) { n.x += n.vx; n.y += n.vy; if (n.x < 0 || n.x > w) n.vx *= -1; if (n.y < 0 || n.y > h) n.vy *= -1; }
      }
      // expanding signal rings from the lower-left, echoing the AURA mark
      const cx = w * 0.18, cy = h * 0.86;
      for (let k = 0; k < 3; k++) {
        const p = reduce ? 0.5 : ((t / 5200 + k / 3) % 1);
        ctx.strokeStyle = `rgba(185,200,255,${0.34 * (1 - p)})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(cx, cy, 30 + p * 330, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke();
      }
      raf = reduce ? 0 : requestAnimationFrame(draw);
    };
    size();
    raf = requestAnimationFrame(draw);
    const ro = new ResizeObserver(size);
    ro.observe(cv);
    return () => { cancelAnimationFrame(raf); ro.disconnect(); };
  }, []);
  return <canvas ref={ref} aria-hidden style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />;
}

const FEATURES = [
  { t: 'Multivendor O1 mediation', d: 'Ericsson, Nokia, Huawei and native O-RAN nodes behind one canonical CM, PM and FM model.', c: ifaceColor.O1 },
  { t: 'R1, A1 and rApp lifecycle', d: 'Onboard, prime, deploy and operate rApps with policy conflict mitigation and a digital-twin trust gate.', c: ifaceColor.R1 },
  { t: 'AI Harness (MCP)', d: 'Deny-by-default gateway and ten chained-action safeguards so AI use cases act safely.', c: brand.sky },
  { t: 'Governance by design', d: 'A hash-chained audit ledger records every action across the platform.', c: brand.lilac },
];

export default function Login() {
  const { me, login } = useAuth();
  const nav = useNavigate();
  const loc = useLocation() as { state?: { from?: string } };
  const [username, setUsername] = useState(() => { try { return localStorage.getItem('aura.lastUser') ?? ''; } catch { return ''; } });
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [caps, setCaps] = useState(false);
  const [remember, setRemember] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [apiUp, setApiUp] = useState<boolean | null>(null);
  const [feature, setFeature] = useState(0);

  useEffect(() => { fetch('/health').then((r) => setApiUp(r.ok)).catch(() => setApiUp(false)); }, []);
  useEffect(() => { const t = setInterval(() => setFeature((f) => (f + 1) % FEATURES.length), 4200); return () => clearInterval(t); }, []);

  if (me) return <Navigate to={loc.state?.from ?? '/'} replace />;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (busy) return;
    setError(null);
    setBusy(true);
    try {
      await login(username.trim(), password, remember);
      try { localStorage.setItem('aura.lastUser', username.trim()); } catch { /* ignore */ }
      nav(loc.state?.from ?? '/', { replace: true });
    } catch (err) {
      setPassword('');
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Box sx={{ minHeight: '100vh', display: 'grid', gridTemplateColumns: { xs: '1fr', md: '1.15fr 1fr' }, bgcolor: 'background.default', backgroundImage: 'radial-gradient(ellipse at 100% 100%, rgba(0,190,210,.09), transparent 45%)' }}>
      <Box sx={{ position: 'relative', display: { xs: 'none', md: 'flex' }, flexDirection: 'column', justifyContent: 'space-between', p: { md: 6, lg: 8 }, color: '#fff', overflow: 'hidden', background: `radial-gradient(1100px 600px at 12% 108%, rgba(140,105,240,.5), transparent 60%), radial-gradient(900px 560px at 100% 0%, rgba(60,145,255,.55), transparent 55%), linear-gradient(150deg, ${brand.night}, ${brand.violetDeep} 55%, ${brand.blue} 150%)` }}>
        <NetworkBackdrop />
        <Box sx={{ position: 'relative' }}><Box component="img" src="/brand/hcltech-white-tagline.png" alt="HCLTech - Supercharging Progress" sx={{ height: 38 }} /></Box>
        <Box sx={{ position: 'relative', maxWidth: 620 }}>
          <Stack direction="row" spacing={2} alignItems="center" sx={{ mb: 2 }}>
            <AuraMark size={64} />
            <Box>
              <Typography sx={{ fontSize: { md: 40, lg: 48 }, fontWeight: 800, letterSpacing: '-0.03em', lineHeight: 1 }}>AURA SMO</Typography>
              <Typography sx={{ color: 'rgba(255,255,255,.75)', fontSize: 15, mt: 0.5, letterSpacing: '0.02em' }}>Autonomous Unified RAN Automation</Typography>
            </Box>
          </Stack>
          <Typography sx={{ fontSize: 20, lineHeight: 1.45, fontWeight: 500, color: 'rgba(255,255,255,.9)', mb: 3.5 }}>
            One service management and orchestration layer for every vendor, every interface and every AI-driven use case in your RAN.
          </Typography>
          <Stack spacing={1.25} sx={{ minHeight: 164 }}>
            {FEATURES.map((f, i) => (
              <Box key={f.t} sx={{ display: 'flex', gap: 1.5, alignItems: 'flex-start', p: 1.5, borderRadius: 2.5, border: '1px solid', borderColor: i === feature ? 'rgba(255,255,255,.28)' : 'rgba(255,255,255,.08)', bgcolor: i === feature ? 'rgba(255,255,255,.09)' : 'rgba(255,255,255,.03)', transition: 'all .5s', opacity: i === feature ? 1 : 0.62 }}>
                <Box sx={{ mt: 0.7, width: 10, height: 10, borderRadius: 99, bgcolor: f.c, boxShadow: `0 0 0 4px ${f.c}33`, flexShrink: 0 }} />
                <Box><Typography sx={{ fontWeight: 700, fontSize: 14.5 }}>{f.t}</Typography>{i === feature && <Typography sx={{ color: 'rgba(255,255,255,.78)', fontSize: 13.5, mt: 0.25 }}>{f.d}</Typography>}</Box>
              </Box>
            ))}
          </Stack>
        </Box>
        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ position: 'relative' }} aria-label="Supported interfaces">
          {['R1', 'A1', 'O1', 'O2', 'M-PLANE'].map((i) => (
            <Box key={i} sx={{ px: 1.5, py: 0.5, borderRadius: 99, fontSize: 12, fontWeight: 800, letterSpacing: '0.04em', color: '#fff', bgcolor: `${ifaceColor[i]}cc`, border: '1px solid rgba(255,255,255,.25)' }}>{i}</Box>
          ))}
        </Stack>
      </Box>

      <Box sx={{ display: 'grid', placeItems: 'center', p: { xs: 2.5, sm: 5 }, position: 'relative' }}>
        <Box component="form" onSubmit={submit} noValidate sx={{ width: '100%', maxWidth: 420 }}>
          <Box sx={{ display: { xs: 'flex', md: 'none' }, alignItems: 'center', gap: 1.5, mb: 3 }}>
            <AuraMark size={42} />
            <Box><Typography sx={{ fontWeight: 800, fontSize: 22, lineHeight: 1 }}>AURA SMO</Typography><Typography variant="caption" color="text.secondary">by HCLTech</Typography></Box>
          </Box>
          <Typography variant="h4" sx={{ mb: 0.5 }}>Welcome back</Typography>
          <Typography color="text.secondary" sx={{ mb: 3 }}>Sign in to the HCLTech AURA SMO console.</Typography>

          {error && <Alert severity="error" icon={<ErrorOutline />} sx={{ mb: 2 }} role="alert">{error}</Alert>}
          {apiUp === false && <Alert severity="warning" sx={{ mb: 2 }}>The AURA SMO API is not reachable right now.</Alert>}

          <Stack spacing={2}>
            <TextField label="Username" value={username} onChange={(e) => setUsername(e.target.value)} autoFocus={!username} autoComplete="username" fullWidth required InputProps={{ startAdornment: <InputAdornment position="start"><Person fontSize="small" /></InputAdornment> }} inputProps={{ maxLength: 128 }} />
            <TextField label="Password" type={show ? 'text' : 'password'} value={password} onChange={(e) => setPassword(e.target.value)} autoFocus={!!username} autoComplete="current-password" fullWidth required
              onKeyUp={(e) => setCaps(e.getModifierState?.('CapsLock') ?? false)} onKeyDown={(e) => setCaps(e.getModifierState?.('CapsLock') ?? false)}
              helperText={caps ? 'Caps Lock is on' : ' '} FormHelperTextProps={{ sx: { color: 'warning.main', mt: 0.5 } }}
              InputProps={{ startAdornment: <InputAdornment position="start"><Lock fontSize="small" /></InputAdornment>, endAdornment: <InputAdornment position="end"><IconButton aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow((s) => !s)} edge="end" size="small">{show ? <VisibilityOff fontSize="small" /> : <Visibility fontSize="small" />}</IconButton></InputAdornment> }} inputProps={{ maxLength: 256 }} />
          </Stack>
          <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mt: 0.5, mb: 2 }}>
            <FormControlLabel control={<Checkbox size="small" checked={remember} onChange={(e) => setRemember(e.target.checked)} />} label={<Typography variant="body2">Keep me signed in on this device</Typography>} />
          </Stack>
          <Button type="submit" variant="contained" size="large" fullWidth disabled={busy || !username || !password} sx={{ py: 1.4, fontSize: 15, background: gradient.signature, '&:hover': { background: `linear-gradient(135deg, ${brand.blueDark}, ${brand.violetDeep})` } }}>
            {busy ? <CircularProgress size={22} color="inherit" /> : 'Sign in'}
          </Button>

          <Box sx={{ mt: 3, p: 1.5, borderRadius: 2.5, bgcolor: (t) => (t.palette.mode === 'dark' ? 'rgba(255,255,255,.04)' : 'rgba(95,30,190,.05)'), border: (t) => `1px dashed ${t.palette.divider}` }}>
            <Typography variant="caption" color="text.secondary">
              Demo access: <b>Username</b> <code>smo</code> · <b>Password</b> <code>Smo@2026Aura</code>. If backend sign-in is unavailable, these credentials enable the local demo session. Other credentials still require backend authentication. Network, EMS and RIC data in this demo may be simulated.
            </Typography>
          </Box>
          <Stack direction="row" spacing={1} alignItems="center" justifyContent="center" sx={{ mt: 3, color: 'text.secondary' }}>
            <Box sx={{ width: 8, height: 8, borderRadius: 99, bgcolor: apiUp === null ? 'text.disabled' : apiUp ? brand.green : brand.red }} />
            <Typography variant="caption">{apiUp === null ? 'Checking API' : apiUp ? 'API online' : 'API offline'} · HCLTech AURA SMO v1.0</Typography>
          </Stack>
        </Box>
      </Box>
    </Box>
  );
}
