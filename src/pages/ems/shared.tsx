import { Chip, MenuItem, TextField } from '@mui/material';
import { brand } from '../../theme';

export const VENDOR: Record<string, { label: string; color: string }> = {
  ERICSSON: { label: 'Ericsson ENM', color: brand.blue },
  NOKIA: { label: 'Nokia NetAct', color: brand.violetDeep },
  HUAWEI: { label: 'Huawei U2020', color: brand.purple },
  SAMSUNG: { label: 'Samsung', color: brand.blueLight },
  ORAN_NATIVE: { label: 'O-RAN native', color: brand.violet },
};
export const vendorLabel = (v?: string) => VENDOR[v ?? '']?.label ?? v ?? '-';
export const vendorColor = (v?: string) =>
  VENDOR[v ?? '']?.color ?? brand.slate;

export function VendorChip({ vendor }: { vendor?: string }) {
  const c = vendorColor(vendor);
  return (
    <Chip
      size="small"
      label={vendorLabel(vendor)}
      sx={{
        bgcolor: `${c}1F`,
        color: c,
        border: `1px solid ${c}55`,
        fontWeight: 700,
        fontSize: 11.5,
      }}
    />
  );
}

export function AdapterSelect({
  adapters,
  value,
  onChange,
  label = 'EMS adapter',
  allLabel,
  minWidth = 220,
}: {
  adapters: any[];
  value: string;
  onChange: (v: string) => void;
  label?: string;
  allLabel?: string;
  minWidth?: number;
}) {
  return (
    <TextField
      select
      size="small"
      label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      sx={{ minWidth }}
    >
      {allLabel && <MenuItem value="">{allLabel}</MenuItem>}
      {adapters.map((a) => (
        <MenuItem key={a.id} value={a.id}>
          {a.managerName ?? a.name}
        </MenuItem>
      ))}
    </TextField>
  );
}
