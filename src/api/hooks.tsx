import { useCallback, useEffect, useRef, useState } from 'react';
import { api, errMsg } from './client';
import { useToast } from '../components/Toast';

export interface ApiState<T> {
  data: T | null;
  error: string | null;
  loading: boolean;
  reload: () => void;
  setData: (d: T | null) => void;
}

/** GET a path (null = skip). `poll` re-fetches every N ms; the previous data stays visible while reloading. */
export function useApi<T = any>(path: string | null, opts: { params?: Record<string, any>; poll?: number } = {}): ApiState<T> {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(path !== null);
  const seq = useRef(0);
  const key = JSON.stringify([path, opts.params ?? null]);

  const load = useCallback(
    async (silent: boolean) => {
      if (path === null) {
        setData(null);
        setLoading(false);
        return;
      }
      const my = ++seq.current;
      if (!silent) setLoading(true);
      try {
        const d = await api.get<T>(path, opts.params);
        if (my === seq.current) {
          setData(d);
          setError(null);
        }
      } catch (e) {
        if (my === seq.current) setError(errMsg(e));
      } finally {
        if (my === seq.current) setLoading(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key],
  );

  useEffect(() => {
    void load(false);
    if (!opts.poll) return;
    const t = setInterval(() => void load(true), opts.poll);
    return () => clearInterval(t);
  }, [load, opts.poll]);

  return { data, error, loading, reload: () => void load(true), setData };
}

/** Runs an async API action with a busy flag, success/failure toast and an optional follow-up (usually a reload). */
export function useAction() {
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const run = useCallback(
    async <T,>(key: string, fn: () => Promise<T>, o: { success?: string | ((r: T) => string); then?: (r: T) => void | Promise<void> } = {}): Promise<T | undefined> => {
      setBusy(key);
      try {
        const r = await fn();
        if (o.success) toast.success(typeof o.success === 'function' ? o.success(r) : o.success);
        if (o.then) await o.then(r);
        return r;
      } catch (e) {
        toast.error(errMsg(e));
        return undefined;
      } finally {
        setBusy(null);
      }
    },
    [toast],
  );
  return { run, busy, isBusy: (k?: string) => (k ? busy === k : busy !== null) };
}
