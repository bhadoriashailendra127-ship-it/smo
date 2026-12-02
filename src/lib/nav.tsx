import AltRoute from '@mui/icons-material/AltRoute';
import PublicOutlined from '@mui/icons-material/PublicOutlined';
import CompareArrows from '@mui/icons-material/CompareArrows';
import BoltOutlined from '@mui/icons-material/BoltOutlined';
import InsightsOutlined from '@mui/icons-material/InsightsOutlined';
import AssignmentOutlined from '@mui/icons-material/AssignmentOutlined';
import MenuBookOutlined from '@mui/icons-material/MenuBookOutlined';
import RouteOutlined from '@mui/icons-material/RouteOutlined';
import Apps from '@mui/icons-material/Apps';
import AutoGraph from '@mui/icons-material/AutoGraph';
import Dns from '@mui/icons-material/Dns';
import Tune from '@mui/icons-material/Tune';
import AppsOutlined from '@mui/icons-material/AppsOutlined';
import AccountTree from '@mui/icons-material/AccountTree';
import AutoAwesome from '@mui/icons-material/AutoAwesome';
import Business from '@mui/icons-material/Business';
import Cloud from '@mui/icons-material/CloudOutlined';
import CallSplit from '@mui/icons-material/CallSplit';
import Checklist from '@mui/icons-material/Checklist';
import Dashboard from '@mui/icons-material/SpaceDashboardOutlined';
import DeviceHub from '@mui/icons-material/DeviceHub';
import Extension from '@mui/icons-material/ExtensionOutlined';
import FactCheck from '@mui/icons-material/FactCheckOutlined';
import Gavel from '@mui/icons-material/Gavel';
import Hub from '@mui/icons-material/Hub';
import Loop from '@mui/icons-material/Autorenew';
import Memory from '@mui/icons-material/MemoryOutlined';
import NotificationsActive from '@mui/icons-material/NotificationsActiveOutlined';
import Policy from '@mui/icons-material/PolicyOutlined';
import Psychology from '@mui/icons-material/PsychologyOutlined';
import Router from '@mui/icons-material/RouterOutlined';
import Science from '@mui/icons-material/ScienceOutlined';
import Security from '@mui/icons-material/SecurityOutlined';
import Settings from '@mui/icons-material/SettingsOutlined';
import SettingsEthernet from '@mui/icons-material/SettingsEthernet';
import Storage from '@mui/icons-material/StorageOutlined';
import Stream from '@mui/icons-material/Stream';
import SwapHoriz from '@mui/icons-material/SwapHoriz';
import type { ReactNode } from 'react';

export interface NavItem { label: string; path: string; icon: ReactNode; keywords?: string; roles?: Array<'write' | 'admin'> }
export interface NavGroup { title: string; items: NavItem[]; icon?: ReactNode }

// One canonical item registry; categories below provide a predictable operator workflow.
const ITEMS: NavItem[] = [
  { label: 'Dashboard', path: '/', icon: <Dashboard />, keywords: 'home kpi summary health' },
  { label: 'Architecture', path: '/architecture', icon: <AccountTree />, keywords: 'diagram canvas smo non-rt ric interfaces' },
  { label: 'Network explorer', path: '/network', icon: <PublicOutlined />, keywords: 'inventory sites cells enodeb gnodeb cell id map cluster' },
  { label: 'Topology & inventory', path: '/topology', icon: <DeviceHub />, keywords: 'nodes links vendors network map' },
  { label: 'Infrastructure', path: '/infra', icon: <Dns />, keywords: 'servers devices redfish bmc cluster openshift cnf inventory package metrics alarms logs jobs firmware provisioning' },
  { label: 'EMS integration', path: '/ems', icon: <SettingsEthernet />, keywords: 'cm pm fm ericsson nokia huawei netconf ves o1 adapters' },
  { label: 'Fronthaul M-plane', path: '/fronthaul', icon: <Router />, keywords: 'o-ru ptp netconf software carrier beamforming' },
  { label: 'O2 & CNFs', path: '/o2', icon: <Cloud />, keywords: 'o-cloud ims dms helm cnf scale heal' },
  { label: 'Network slicing', path: '/slicing', icon: <CallSplit />, keywords: 'slice nssmf service orders sla' },
  { label: 'rApp catalog', path: '/catalog', icon: <Apps />, keywords: 'packages upload asd csar descriptor' },
  { label: 'rApp instances', path: '/instances', icon: <Memory />, keywords: 'deploy start stop scale rollback runtime' },
  { label: 'Lifecycle', path: '/lifecycle', icon: <Loop />, keywords: 'package validate onboard prime instantiate deploy' },
  { label: 'Third-party rApp studio', path: '/rapp-studio', icon: <Extension />, keywords: 'third party rapp onboard register descriptor package sandbox security certify' },
  { label: 'rApp portfolio', path: '/portfolio', icon: <AppsOutlined />, keywords: '4g 5g rapps portfolio catalogue' },
  { label: 'Use Case Studio', path: '/use-cases', icon: <AutoAwesome />, keywords: 'create use case rapp generator wizard ai energy traffic steering' },
  { label: 'Flows and zero-touch', path: '/flows', icon: <AltRoute />, keywords: 'ztp zero touch site deployment e2e flow orchestration microservice retry template' },
  { label: 'Analytics and execution', path: '/execution', icon: <BoltOutlined />, keywords: 'change plan execute feature new site day 2 conflict management design gate rollback' },
  { label: 'rApp activation', path: '/activation', icon: <InsightsOutlined />, keywords: 'activate rapp pre post statistics kpi design gate rollback observation a1 policy' },
  { label: 'MOP and XML studio', path: '/studio', icon: <AssignmentOutlined />, keywords: 'mop method of procedure xml configuration golden netconf bulk cm' },
  { label: 'Activation journey', path: '/journey', icon: <RouteOutlined />, keywords: 'steps order getting started ems o1 inventory golden' },
  { label: 'Golden and compare', path: '/golden', icon: <CompareArrows />, keywords: 'golden baseline parameters compare healthy mismatch audit drift conformance' },
  { label: 'RAN optimisation', path: '/ran', icon: <AutoGraph />, keywords: 'son pci anr mro cco mlb energy d-son cell site automation parameter optimisation' },
  { label: 'Policy and data', path: '/policy-data', icon: <Tune />, keywords: 'policy management pmi a1-ei enrichment data layer analytics pm mda' },
  { label: 'A1 policies', path: '/a1', icon: <Policy />, keywords: 'policy types near-rt ric a1-p intent' },
  { label: 'DME / data', path: '/dme', icon: <Storage />, keywords: 'data management exposure information types jobs ics' },
  { label: 'SME / services', path: '/sme', icon: <Hub />, keywords: 'service management exposure capif api invoker' },
  { label: 'ACM', path: '/acm', icon: <Extension />, keywords: 'application component management composition participants' },
  { label: 'R1 interface', path: '/r1', icon: <SwapHoriz />, keywords: 'r1 oauth openapi conformance explorer rapp services' },
  { label: 'Alarms & UFM', path: '/alarms', icon: <NotificationsActive />, keywords: 'fault incidents correlation root cause remediation' },
  { label: 'Event bus', path: '/kafka', icon: <Stream />, keywords: 'kafka topics lag throughput' },
  { label: 'AION models', path: '/aion', icon: <Science />, keywords: 'ai ml models training features drift' },
  { label: 'AI Harness', path: '/harness', icon: <Psychology />, keywords: 'mcp gateway agents safeguards chains admission connectors llm' },
  { label: 'Knowledge', path: '/knowledge', icon: <MenuBookOutlined />, keywords: 'how to guide articles share knowledge search' },
  { label: 'OPA & digital twin', path: '/governance', icon: <Gavel />, keywords: 'conflict mitigation trust gate policy rules risk' },
  { label: 'Audit ledger', path: '/audit', icon: <FactCheck />, keywords: 'audit hash chain verify export csv' },
  { label: 'Security & southbound', path: '/security', icon: <Security />, keywords: 'tls mtls certificates providers endpoints profiles' },
  { label: 'OSS coexistence', path: '/tmf', icon: <Business />, keywords: 'tmf 628 641 642 oss bss facade' },
  { label: 'Capabilities', path: '/capabilities', icon: <Checklist />, keywords: 'roadmap requirements standards coverage' },
  { label: 'Settings', path: '/settings', icon: <Settings />, keywords: 'users roles simulation reset profile' },
];
const byPath = new Map(ITEMS.map((item) => [item.path, item]));
const group = (title: string, icon: ReactNode, paths: string[]): NavGroup => ({ title, icon, items: paths.map((path) => byPath.get(path)!).filter(Boolean) });
export const NAV: NavGroup[] = [
  group('Infrastructure Management', <Dns />, ['/', '/architecture', '/network', '/topology', '/infra', '/ems', '/fronthaul', '/o2', '/slicing', '/kafka']),
  group('xNF Management', <Memory />, ['/catalog', '/instances', '/lifecycle', '/rapp-studio', '/portfolio', '/use-cases']),
  group('Jobs Management', <AssignmentOutlined />, ['/flows', '/execution', '/activation', '/studio', '/journey', '/golden']),
  group('RAN Management', <Router />, ['/ran', '/policy-data', '/a1', '/dme', '/sme', '/acm', '/r1', '/alarms']),
  group('AI, Assurance & Governance', <Psychology />, ['/aion', '/harness', '/knowledge', '/governance', '/audit']),
  group('Administration', <Security />, ['/security', '/tmf', '/capabilities', '/settings']),
];
export const FLAT_NAV = NAV.flatMap((g) => g.items.map((i) => ({ ...i, group: g.title })));
export function titleFor(pathname: string): string {
  const hit = [...FLAT_NAV].sort((a, b) => b.path.length - a.path.length).find((n) => (n.path === '/' ? pathname === '/' : pathname === n.path || pathname.startsWith(n.path + '/')));
  return hit?.label ?? 'AURA SMO';
}
