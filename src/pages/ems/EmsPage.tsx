import Dns from '@mui/icons-material/Dns';
import { Chip, Tab, Tabs } from '@mui/material';
import { useNavigate, useParams } from 'react-router-dom';
import { PageHeader, SyntheticBadge } from '../../components/ui';
import { ifaceColor } from '../../theme';
import EmsCm from './EmsCm';
import EmsFm from './EmsFm';
import EmsHub from './EmsHub';
import EmsPm from './EmsPm';
import EmsVendors from './EmsVendors';

const TABS = [
  { key: 'hub', label: 'Integration hub' },
  { key: 'cm', label: 'Configuration (CM)' },
  { key: 'pm', label: 'Performance (PM)' },
  { key: 'fm', label: 'Faults (FM)' },
  { key: 'vendors', label: 'Vendor interfaces' },
];

export default function EmsPage() {
  const { tab = 'hub' } = useParams();
  const nav = useNavigate();
  const current = TABS.some((t) => t.key === tab) ? tab : 'hub';
  return (
    <>
      <PageHeader
        title="EMS integration and O1"
        subtitle="Multivendor O1 mediation: Ericsson, Nokia, Huawei and O-RAN native managers are normalised to one 3GPP-based model for configuration, performance and fault management."
        icon={<Dns />}
        badge={
          <Chip
            size="small"
            label="O1"
            sx={{
              bgcolor: `${ifaceColor.O1}22`,
              color: ifaceColor.O1,
              fontWeight: 800,
            }}
          />
        }
        actions={<SyntheticBadge />}
      />
      <Tabs
        value={current}
        onChange={(_, v) => nav(v === 'hub' ? '/ems' : `/ems/${v}`)}
        variant="scrollable"
        scrollButtons="auto"
        sx={{ mb: 2.5 }}
      >
        {TABS.map((t) => (
          <Tab key={t.key} value={t.key} label={t.label} />
        ))}
      </Tabs>
      {current === 'hub' && <EmsHub />}
      {current === 'cm' && <EmsCm />}
      {current === 'pm' && <EmsPm />}
      {current === 'fm' && <EmsFm />}
      {current === 'vendors' && <EmsVendors />}
    </>
  );
}
