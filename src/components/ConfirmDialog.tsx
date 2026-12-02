import { Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle } from '@mui/material';
import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react';

interface Opts { title: string; body?: ReactNode; confirmLabel?: string; danger?: boolean }
type Confirm = (o: Opts) => Promise<boolean>;
const Ctx = createContext<Confirm>(async () => true);
export const useConfirm = () => useContext(Ctx);

export function ConfirmProvider({ children }: { children: ReactNode }) {
  const [opts, setOpts] = useState<Opts | null>(null);
  const resolver = useRef<(v: boolean) => void>();
  const confirm = useCallback<Confirm>((o) => new Promise((resolve) => { resolver.current = resolve; setOpts(o); }), []);
  const close = (v: boolean) => { resolver.current?.(v); setOpts(null); };
  return (
    <Ctx.Provider value={confirm}>
      {children}
      <Dialog open={!!opts} onClose={() => close(false)} maxWidth="xs" fullWidth>
        <DialogTitle>{opts?.title}</DialogTitle>
        {opts?.body && <DialogContent><DialogContentText component="div">{opts.body}</DialogContentText></DialogContent>}
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button onClick={() => close(false)}>Cancel</Button>
          <Button variant="contained" color={opts?.danger ? 'error' : 'primary'} onClick={() => close(true)} autoFocus>{opts?.confirmLabel ?? 'Confirm'}</Button>
        </DialogActions>
      </Dialog>
    </Ctx.Provider>
  );
}
