import { brand } from '../theme';

export interface SiteRow {
  code: string; name: string; type: 'CRAN' | 'VRAN'; vendor: string; adapter: string; circle: string; state: string; market: string; area: string; cluster: string; town: string; lat: number; lon: number;
  eNodeBId: number; gNodeBId: number; layers: string[]; cellCount: number; lteCells: number; nrCells: number; health: 'HEALTHY' | 'WATCH' | 'DEGRADED'; alarms: { critical: number; major: number; minor: number };
  environment: string; commissioned: string; baseband: string; problem?: string;
}
export interface CellRow {
  cellName: string; cellNumber: number; cellId: number; siteCode: string; siteName: string; sector: 'A' | 'B' | 'C'; layer: string; layerLabel: string; rat: 'LTE' | 'NR'; band: string; freqMHz: number; arfcn: number; bandwidthMHz: number;
  pci: number; tac: number; azimuth: number; tiltDeg: number; heightM: number; txPowerDbm: number; eNodeBId?: number; eci?: number; ecgi?: string; gNodeBId?: number; nci?: string; nrCgi?: string; adminState: string; operState: string;
  vendor: string; health: 'HEALTHY' | 'WATCH' | 'DEGRADED'; prbUtilPct: number; dlThroughputMbps: number; rrcUsers: number; dropRatePct: number; hoSuccessPct: number;
  circle: string; state: string; market: string; area: string; cluster: string; town: string; lat: number; lon: number;
}
export interface NetSummary { sites: number; cells: number; lteCells: number; nrCells: number; bySiteType: Record<string, number>; byVendor: Record<string, number>; byHealth: Record<string, number>; alarms: { critical: number; major: number; minor: number }; kpi: { prbUtilPct: number; dlThroughputMbps: number; dropRatePct: number; hoSuccessPct: number } }

export const healthColor = (h?: string) => (h === 'HEALTHY' ? brand.green : h === 'WATCH' ? brand.amber : h === 'DEGRADED' ? brand.red : brand.slate);
export const VENDOR_LABEL: Record<string, string> = { ERICSSON: 'Ericsson ENM', NOKIA: 'Nokia NetAct', HUAWEI: 'Huawei U2020', SAMSUNG: 'Samsung vRAN Manager', ORAN_NATIVE: 'O-RAN native' };
export const vendorColor = (v?: string) => ({ ERICSSON: brand.blue, NOKIA: brand.violetDeep, HUAWEI: brand.purple, SAMSUNG: brand.blueLight, ORAN_NATIVE: brand.violet } as Record<string, string>)[v ?? ''] ?? brand.slate;
export const LAYER_COLOR: Record<string, string> = { L800: brand.violetDeep, L1800: brand.blue, L2100: brand.blueLight, L2300: brand.violet, L2500: brand.orchid, NR: brand.purple };
export const LAYER_ORDER = ['L800', 'L1800', 'L2100', 'L2300', 'L2500', 'NR'];

/** Equirectangular projection tuned for Vietnam: returns map units (about 60 per degree of latitude). */
export const K = 60;
export const LON0 = 101.6;
export const LAT0 = 24.3;
export const COS = Math.cos((16.5 * Math.PI) / 180);
export const project = (lon: number, lat: number): [number, number] => [(lon - LON0) * COS * K, (LAT0 - lat) * K];
export const MAP_W = (112.4 - LON0) * COS * K;
export const MAP_H = (LAT0 - 8.2) * K;

export const pct = (v: number, d = 1) => `${v.toFixed(d)}%`;
export const SEVERITY_COLOR: Record<string, string> = { HIGH: brand.red, MEDIUM: brand.orange, LOW: brand.slate, NONE: brand.green };

/** Download text as a file in the browser. */
export function saveText(name: string, text: string, type = 'text/plain') {
  const blob = new Blob([text], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
}
export function toCsv(rows: Array<Record<string, unknown>>): string {
  if (!rows.length) return '';
  const cols = Object.keys(rows[0]);
  const esc = (v: unknown) => { const s = v === null || v === undefined ? '' : String(v); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  return [cols.join(','), ...rows.map((r) => cols.map((c) => esc(r[c])).join(','))].join('\n');
}
