import axios, { AxiosError } from 'axios';

const TOKEN_KEY = 'aura.token';
export const tokenStore = {
  get(): string | null {
    try {
      return localStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  },
  set(v: string) {
    try {
      localStorage.setItem(TOKEN_KEY, v);
    } catch {
      /* storage unavailable (private mode) - the session simply will not survive a reload */
    }
  },
  clear() {
    try {
      localStorage.removeItem(TOKEN_KEY);
    } catch {
      /* ignore */
    }
  },
};
let memoryToken: string | null = null;
export const setMemoryToken = (t: string | null) => (memoryToken = t);

export const http = axios.create({ baseURL: '/api', timeout: 30_000 });

http.interceptors.request.use((cfg) => {
  const t = memoryToken ?? tokenStore.get();
  if (t) cfg.headers.set('Authorization', `Bearer ${t}`);
  return cfg;
});

/** Components listen for this to drop the session when the API says 401 (expired or revoked token). */
export const UNAUTHORIZED_EVENT = 'aura:unauthorized';
/** Every state-changing SMO call answers with X-Aura-Trace: the microservices it went through. The UI listens for this event. */
export const TRACE_EVENT = 'aura:trace';
export interface TraceHeader { label: string; interfaces: string[]; chain: Array<{ key: string; name: string }> }
function emitTrace(headers: unknown, method: string | undefined, url: string | undefined, status: number) {
  try {
    const raw = (headers as { get?: (k: string) => string | null } | undefined)?.get?.('x-aura-trace');
    if (!raw) return;
    const t = JSON.parse(decodeURIComponent(raw)) as TraceHeader;
    window.dispatchEvent(new CustomEvent(TRACE_EVENT, { detail: { ...t, method: (method ?? 'POST').toUpperCase(), path: url ?? '', status, at: Date.now() } }));
  } catch {
    /* a malformed header must never break a request */
  }
}

http.interceptors.response.use(
  (r) => {
    emitTrace(r.headers, r.config.method, r.config.url, r.status);
    return r;
  },
  (e: AxiosError) => {
    if (e.response) emitTrace(e.response.headers, e.config?.method, e.config?.url, e.response.status);
    const url = e.config?.url ?? '';
    if (e.response?.status === 401 && !url.includes('/auth/login')) window.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
    return Promise.reject(e);
  },
);

export function errMsg(e: unknown): string {
  const ax = e as AxiosError<{ error?: string; error_description?: string; details?: unknown }>;
  if (ax?.response?.data) {
    const d = ax.response.data as unknown as string | { error?: string; error_description?: string };
    if (typeof d === 'string') return d.slice(0, 200);
    return d.error_description ?? d.error ?? `Request failed (${ax.response.status})`;
  }
  if (ax?.code === 'ECONNABORTED') return 'The request timed out.';
  if (ax?.message === 'Network Error') return 'Cannot reach the AURA SMO API. Is the backend running?';
  return (e as Error)?.message ?? 'Unexpected error';
}

type Params = Record<string, string | number | boolean | undefined | null>;
const clean = (p?: Params) => (p ? Object.fromEntries(Object.entries(p).filter(([, v]) => v !== undefined && v !== null && v !== '')) : undefined);

export const api = {
  async get<T = any>(path: string, params?: Params): Promise<T> {
    return (await http.get(path, { params: clean(params) })).data.data as T;
  },
  async post<T = any>(path: string, body?: unknown): Promise<T> {
    return (await http.post(path, body ?? {})).data.data as T;
  },
  async put<T = any>(path: string, body?: unknown): Promise<T> {
    return (await http.put(path, body ?? {})).data.data as T;
  },
  async patch<T = any>(path: string, body?: unknown): Promise<T> {
    return (await http.patch(path, body ?? {})).data.data as T;
  },
  async del<T = any>(path: string): Promise<T> {
    return (await http.delete(path)).data.data as T;
  },
  /** Authenticated file download (the audit CSV needs the bearer header, so a plain link would not work). */
  async download(path: string, filename: string, params?: Params) {
    const r = await http.get(path, { params: clean(params), responseType: 'blob' });
    const url = URL.createObjectURL(r.data);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  },
};
