import { Alert, Snackbar } from '@mui/material';
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

interface ToastApi {
  success: (m: string) => void;
  error: (m: string) => void;
  info: (m: string) => void;
}
const Ctx = createContext<ToastApi>({ success: () => undefined, error: () => undefined, info: () => undefined });
export const useToast = () => useContext(Ctx);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [item, setItem] = useState<{ msg: string; sev: 'success' | 'error' | 'info'; key: number } | null>(null);
  const push = useCallback((sev: 'success' | 'error' | 'info') => (msg: string) => setItem({ msg, sev, key: Date.now() }), []);
  const api = useMemo<ToastApi>(() => ({ success: push('success'), error: push('error'), info: push('info') }), [push]);
  return (
    <Ctx.Provider value={api}>
      {children}
      <Snackbar key={item?.key} open={!!item} autoHideDuration={item?.sev === 'error' ? 7000 : 3500} onClose={(_, r) => r !== 'clickaway' && setItem(null)} anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}>
        {item ? (
          <Alert severity={item.sev} variant="filled" onClose={() => setItem(null)} sx={{ maxWidth: 520, alignItems: 'center' }}>
            {item.msg}
          </Alert>
        ) : undefined}
      </Snackbar>
    </Ctx.Provider>
  );
}
