import { Box, CircularProgress } from '@mui/material';
import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { useAuth } from './auth/AuthContext';
import { Layout } from './components/Layout';
import { Hint, PageHeader } from './components/ui';
import Login from './pages/Login';

const Dashboard = lazy(() => import('./pages/Dashboard'));
const Architecture = lazy(() => import('./pages/Architecture'));
const Lifecycle = lazy(() => import('./pages/Lifecycle'));
const Catalog = lazy(() => import('./pages/Catalog'));
const PackageDetail = lazy(() => import('./pages/PackageDetail'));
const Instances = lazy(() => import('./pages/Instances'));
const InstanceDetail = lazy(() => import('./pages/InstanceDetail'));
const A1Policies = lazy(() => import('./pages/A1Policies'));
const Dme = lazy(() => import('./pages/Dme'));
const Sme = lazy(() => import('./pages/Sme'));
const Acm = lazy(() => import('./pages/Acm'));
const R1Page = lazy(() => import('./pages/R1Page'));
const EmsPage = lazy(() => import('./pages/ems/EmsPage'));
const Fronthaul = lazy(() => import('./pages/Fronthaul'));
const O2 = lazy(() => import('./pages/O2'));
const Slicing = lazy(() => import('./pages/Slicing'));
const Kafka = lazy(() => import('./pages/Kafka'));
const Alarms = lazy(() => import('./pages/Alarms'));
const Topology = lazy(() => import('./pages/Topology'));
const UseCases = lazy(() => import('./pages/UseCases'));
const UseCaseEditor = lazy(() => import('./pages/UseCaseEditor'));
const HarnessPage = lazy(() => import('./pages/harness/HarnessPage'));
const Aion = lazy(() => import('./pages/Aion'));
const Governance = lazy(() => import('./pages/Governance'));
const Audit = lazy(() => import('./pages/Audit'));
const Security = lazy(() => import('./pages/Security'));
const Tmf = lazy(() => import('./pages/Tmf'));
const Capabilities = lazy(() => import('./pages/Capabilities'));
const Settings = lazy(() => import('./pages/Settings'));
const Flows = lazy(() => import('./pages/Flows'));
const Infrastructure = lazy(() => import('./pages/Infrastructure'));
const RanOptimisation = lazy(() => import('./pages/RanOptimisation'));
const PolicyData = lazy(() => import('./pages/PolicyData'));
const Portfolio = lazy(() => import('./pages/Portfolio'));
const NetworkExplorer = lazy(() => import('./pages/aura/NetworkExplorer'));
const GoldenCompare = lazy(() => import('./pages/aura/GoldenCompare'));
const Execution = lazy(() => import('./pages/aura/Execution'));
const Activation = lazy(() => import('./pages/aura/Activation'));
const RappStudio = lazy(() => import('./pages/aura/RappStudio'));
const Studio = lazy(() => import('./pages/aura/Studio'));
const Knowledge = lazy(() => import('./pages/aura/Knowledge'));
const Journey = lazy(() => import('./pages/aura/Journey'));

const Fallback = () => <Box sx={{ display: 'grid', placeItems: 'center', height: '50vh' }}><CircularProgress /></Box>;

function Protected({ mode, onToggleMode }: { mode: 'light' | 'dark'; onToggleMode: () => void }) {
  const { me, ready } = useAuth();
  const loc = useLocation();
  if (!ready) return <Fallback />;
  if (!me) return <Navigate to="/login" replace state={{ from: loc.pathname }} />;
  if (!me.smoAccess) {
    return (
      <Box sx={{ p: 4, maxWidth: 720, mx: 'auto' }}>
        <PageHeader title="No SMO access" subtitle={`Signed in as ${me.username} (${me.role}).`} />
        <Hint severity="warning">This account is a platform security administrator. In this environment it is limited to the Security &amp; southbound area, so the SMO console is not available. Sign in with an SMO role, or ask an SMO_ADMIN to enable access.</Hint>
      </Box>
    );
  }
  return <Layout mode={mode} onToggleMode={onToggleMode} />;
}

export default function App({ mode, onToggleMode }: { mode: 'light' | 'dark'; onToggleMode: () => void }) {
  return (
    <Suspense fallback={<Fallback />}>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route element={<Protected mode={mode} onToggleMode={onToggleMode} />}>
          <Route index element={<Dashboard />} />
          <Route path="architecture" element={<Architecture />} />
          <Route path="network" element={<NetworkExplorer />} />
          <Route path="golden" element={<GoldenCompare />} />
          <Route path="execution" element={<Execution />} />
          <Route path="activation" element={<Activation />} />
          <Route path="rapp-studio" element={<RappStudio />} />
          <Route path="studio" element={<Studio />} />
          <Route path="knowledge" element={<Knowledge />} />
          <Route path="journey" element={<Journey />} />
          <Route path="lifecycle" element={<Lifecycle />} />
          <Route path="catalog" element={<Catalog />} />
          <Route path="catalog/:id" element={<PackageDetail />} />
          <Route path="instances" element={<Instances />} />
          <Route path="instances/:id" element={<InstanceDetail />} />
          <Route path="a1" element={<A1Policies />} />
          <Route path="dme" element={<Dme />} />
          <Route path="sme" element={<Sme />} />
          <Route path="acm" element={<Acm />} />
          <Route path="r1" element={<R1Page />} />
          <Route path="ems" element={<EmsPage />} />
          <Route path="ems/:tab" element={<EmsPage />} />
          <Route path="fronthaul" element={<Fronthaul />} />
          <Route path="o2" element={<O2 />} />
          <Route path="slicing" element={<Slicing />} />
          <Route path="flows/*" element={<Flows />} />
          <Route path="infra" element={<Infrastructure />} />
          <Route path="infra/:tab" element={<Infrastructure />} />
          <Route path="ran" element={<RanOptimisation />} />
          <Route path="ran/:tab" element={<RanOptimisation />} />
          <Route path="policy-data" element={<PolicyData />} />
          <Route path="policy-data/:tab" element={<PolicyData />} />
          <Route path="portfolio" element={<Portfolio />} />
          <Route path="kafka" element={<Kafka />} />
          <Route path="alarms" element={<Alarms />} />
          <Route path="topology" element={<Topology />} />
          <Route path="use-cases" element={<UseCases />} />
          <Route path="use-cases/:id" element={<UseCaseEditor />} />
          <Route path="harness" element={<HarnessPage />} />
          <Route path="harness/:tab" element={<HarnessPage />} />
          <Route path="aion" element={<Aion />} />
          <Route path="governance" element={<Governance />} />
          <Route path="audit" element={<Audit />} />
          <Route path="security" element={<Security />} />
          <Route path="tmf" element={<Tmf />} />
          <Route path="capabilities" element={<Capabilities />} />
          <Route path="settings" element={<Settings />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </Suspense>
  );
}
