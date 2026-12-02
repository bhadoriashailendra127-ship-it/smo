import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { api, TRACE_EVENT, type TraceHeader } from './client';

export type Owner = 'HCLTECH' | 'THIRD_PARTY' | 'OEM';
export interface Microservice {
  key: string;
  name: string;
  owner: Owner;
  group: string;
  description: string;
}
export interface TraceEntry extends TraceHeader {
  id: number;
  method: string;
  path: string;
  status: number;
  at: number;
}

interface Ctx {
  entries: TraceEntry[];
  latest: TraceEntry | null;
  clear: () => void;
  dismissLatest: () => void;
  catalogue: Map<string, Microservice>;
}
const TraceCtx = createContext<Ctx>({
  entries: [],
  latest: null,
  clear: () => undefined,
  dismissLatest: () => undefined,
  catalogue: new Map(),
});
export const useTrace = () => useContext(TraceCtx);

let seq = 0;

/** Keeps the last 40 traces and the microservice catalogue (owner colours). Mounted inside the authenticated layout. */
export function TraceProvider({ children }: { children: ReactNode }) {
  const [entries, setEntries] = useState<TraceEntry[]>([]);
  const [latest, setLatest] = useState<TraceEntry | null>(null);
  const [catalogue, setCatalogue] = useState<Map<string, Microservice>>(
    new Map()
  );

  useEffect(() => {
    let live = true;
    api
      .get<{ microservices: Microservice[] }>('/smo/flows/microservices')
      .then(
        (m) =>
          live && setCatalogue(new Map(m.microservices.map((x) => [x.key, x])))
      )
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);

  useEffect(() => {
    const h = (ev: Event) => {
      const d = (ev as CustomEvent).detail as Omit<TraceEntry, 'id'>;
      const e: TraceEntry = { ...d, id: ++seq };
      setEntries((p) => [e, ...p].slice(0, 40));
      setLatest(e);
    };
    window.addEventListener(TRACE_EVENT, h);
    return () => window.removeEventListener(TRACE_EVENT, h);
  }, []);

  useEffect(() => {
    if (!latest) return;
    const t = setTimeout(
      () => setLatest((l) => (l && l.id === latest.id ? null : l)),
      9000
    );
    return () => clearTimeout(t);
  }, [latest]);

  const clear = useCallback(() => {
    setEntries([]);
    setLatest(null);
  }, []);
  const dismissLatest = useCallback(() => setLatest(null), []);
  const value = useMemo(
    () => ({ entries, latest, clear, dismissLatest, catalogue }),
    [entries, latest, clear, dismissLatest, catalogue]
  );
  return <TraceCtx.Provider value={value}>{children}</TraceCtx.Provider>;
}

/** Catalogue for pages outside the provider (login never needs it); falls back to an empty map. */
export function useMicroservices() {
  return useTrace().catalogue;
}
