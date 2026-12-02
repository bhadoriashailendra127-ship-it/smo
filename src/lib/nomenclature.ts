/** Site and cell nomenclature (mirror of backend/src/services/smo/nomenclature.ts; the API at /smo/nomenclature is the source of truth). */
export const SECTORS = ['A', 'B', 'C'] as const;
export const RADIO_LAYERS = [
  { key: 'L800', label: '800', cells: [1, 2, 3] },
  { key: 'L1800', label: '1800', cells: [11, 12, 13] },
  { key: 'L2100', label: '2100', cells: [31, 32, 33] },
  { key: 'L2300', label: '2300', cells: [41, 42, 43] },
  { key: 'L2500', label: '2500', cells: [51, 52, 53] },
  { key: 'NR', label: '5G NR', cells: [101, 102, 103] },
] as const;
export const SITE_TYPES = [
  { key: 'VRAN', label: 'vRAN site' },
  { key: 'CRAN', label: 'C-RAN site' },
] as const;

/** RAN site code from a site name: HAN-EDGE-01 -> HAN01, DAD-NEW-08 -> DAD08. */
export const siteCodeOf = (name: string): string => {
  const m = /^([A-Za-z]{3})[A-Za-z0-9-]*?-?(\d{2})$/.exec(name.trim());
  return m ? `${m[1].toUpperCase()}${m[2]}` : name.trim().toUpperCase();
};
export const cellIds = (
  site: string,
  layerKey: string,
  count = 3
): string[] => {
  const l = RADIO_LAYERS.find((x) => x.key === layerKey) ?? RADIO_LAYERS[5];
  return l.cells.slice(0, count).map((n) => `${site}-${n}`);
};
