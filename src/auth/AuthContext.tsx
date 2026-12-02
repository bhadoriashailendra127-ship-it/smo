import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  api,
  http,
  setMemoryToken,
  tokenStore,
  UNAUTHORIZED_EVENT,
} from '../api/client';

export type Role = 'NETSEC_ADMIN' | 'SMO_ADMIN' | 'SMO_OPERATOR' | 'SMO_VIEWER';
export interface Me {
  id?: string;
  username: string;
  role: Role;
  displayName: string;
  lastLoginAt: string | null;
  smoAccess: boolean;
}

interface AuthCtx {
  me: Me | null;
  ready: boolean;
  login: (username: string, password: string, remember: boolean) => Promise<Me>;
  logout: () => Promise<void>;
  canWrite: boolean;
  isAdmin: boolean;
}
const Ctx = createContext<AuthCtx>(null as unknown as AuthCtx);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me | null>(null);
  const [ready, setReady] = useState(false);

  const drop = useCallback(() => {
    try { sessionStorage.removeItem('aura.demoSession'); } catch { /* ignore */ }
    tokenStore.clear();
    setMemoryToken(null);
    setMe(null);
  }, []);

  useEffect(() => {
    try {
      if (sessionStorage.getItem('aura.demoSession') === '1') {
        setMe({ username: 'smo', role: 'SMO_ADMIN', displayName: 'SMO Demo Administrator', lastLoginAt: new Date().toISOString(), smoAccess: true });
        setReady(true);
        return;
      }
    } catch { /* storage may be unavailable */ }
    const t = tokenStore.get();
    if (!t) return setReady(true);
    api
      .get<Me>('/auth/me')
      .then(setMe)
      .catch(drop)
      .finally(() => setReady(true));
  }, [drop]);

  useEffect(() => {
    window.addEventListener(UNAUTHORIZED_EVENT, drop);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, drop);
  }, [drop]);

  const login = useCallback(
    async (username: string, password: string, remember: boolean) => {
      try { sessionStorage.removeItem('aura.demoSession'); } catch { /* ignore */ }
      try {
      const r = await http.post('/auth/login', { username, password });
      const d = r.data.data as Me & { token: string };
      setMemoryToken(d.token);
      if (remember) tokenStore.set(d.token);
      else tokenStore.clear();
      const m: Me = {
        username: d.username,
        role: d.role,
        displayName: d.displayName,
        lastLoginAt: d.lastLoginAt,
        smoAccess: d.smoAccess,
      };
      setMe(m);
      return m;
      } catch (error) {
        // Demo-only fallback: use only the explicitly supplied demo credentials.
        // All other credentials continue to surface the backend authentication error.
        if (username.trim() === 'smo' && password === 'Smo@2026Aura') {
          setMemoryToken(null);
          tokenStore.clear();
          const demo: Me = { username: 'smo', role: 'SMO_ADMIN', displayName: 'SMO Demo Administrator', lastLoginAt: new Date().toISOString(), smoAccess: true };
          try { if (remember) sessionStorage.setItem('aura.demoSession', '1'); } catch { /* session remains in memory */ }
          setMe(demo);
          return demo;
        }
        throw error;
      }
    },
    []
  );

  const logout = useCallback(async () => {
    let demoSession = false;
    try { demoSession = sessionStorage.getItem('aura.demoSession') === '1'; sessionStorage.removeItem('aura.demoSession'); } catch { /* ignore */ }
    try {
      if (!demoSession) await api.post('/auth/logout');
    } catch {
      /* the token may already be invalid */
    }
    drop();
  }, [drop]);

  const value = useMemo<AuthCtx>(
    () => ({
      me,
      ready,
      login,
      logout,
      canWrite: !!me && me.role !== 'SMO_VIEWER',
      isAdmin: me?.role === 'SMO_ADMIN',
    }),
    [me, ready, login, logout]
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
