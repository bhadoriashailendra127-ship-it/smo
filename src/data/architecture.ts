/**
 * Architecture model for the flow-driven diagram: node geometry, the sequential flows and the interface links.
 * Everything is laid out on a 4 px grid so the router in lib/archRoute.ts can run orthogonal lanes between the blocks.
 *
 * Boundary rule: the 3rd party Near-RT RIC (and its xApps) is NOT part of the HCLTech AURA SMO. It is drawn outside the boundary
 * and is reached over A1 only. E2 exists between that Near-RT RIC and the RAN, also outside the SMO.
 */
 export type Owner = 'HCLTECH' | 'THIRD_PARTY' | 'OEM';
 export type IfaceKey = 'R1' | 'A1' | 'O1' | 'O2' | 'M-PLANE' | 'E2' | 'MCP' | 'KAFKA' | 'REST';
 export type ZoneKey = 'access' | 'ops' | 'ric' | 'gov' | 'ai' | 'data' | 'med';
 
 export const CANVAS = { w: 1280, h: 760 };
 export const BOUNDARY = { x: 16, y: 56, w: 976, h: 572 };
 export const ROW_Y0 = 100;
 export const ROW_PITCH = 76;
 export const NODE_H = 52;
 export const COL_X0 = 152;
 export const COL_PITCH = 168;
 export const NODE_W = 148;
 export const BAND = { x: 24, w: 960 };
 
 export const ZONES: Array<{ key: ZoneKey; row: number; title: string; sub: string }> = [
   { key: 'access', row: 0, title: 'EXPERIENCE', sub: 'operator access' },
   { key: 'ops', row: 1, title: 'AURA OPERATIONS', sub: 'plan · golden · gate' },
   { key: 'ric', row: 2, title: 'NON-RT RIC AND R1', sub: 'rApps and exposure' },
   { key: 'gov', row: 3, title: 'GOVERNANCE AND A1', sub: 'conflicts · twin · policy' },
   { key: 'ai', row: 4, title: 'AI HARNESS (AN L4)', sub: 'agents · models · SON' },
   { key: 'data', row: 5, title: 'DATA AND INVENTORY', sub: 'bus · lake · topology' },
   { key: 'med', row: 6, title: 'MEDIATION', sub: 'O1 · M-plane · O2' },
 ];
 
 export interface ArchNode {
   id: string; label: string; sub: string; ms?: string; types?: string[]; zone?: ZoneKey; owner?: Owner;
   x: number; y: number; w: number; h: number; outside?: boolean; dashed?: boolean; tag?: string;
   desc?: string; ifaces?: IfaceKey[]; pages?: Array<{ label: string; to: string }>;
 }
 
 const col = (c: number) => COL_X0 + c * COL_PITCH;
 const row = (r: number) => ROW_Y0 + r * ROW_PITCH;
 const N = (id: string, zone: ZoneKey, r: number, c: number, label: string, sub: string, ms: string | undefined, extra: Partial<ArchNode> = {}): ArchNode => ({
   id, zone, label, sub, ms, x: col(c), y: row(r), w: NODE_W, h: NODE_H, ...extra,
 });
 
 export const NODES: ArchNode[] = [
   // experience
   N('portal', 'access', 0, 0, 'AURA Console', 'HCLTech UI · map · 3D', 'portal', { types: ['USER_INTERFACE'], ifaces: ['REST'], pages: [{ label: 'Dashboard', to: '/' }, { label: 'Network explorer', to: '/network' }], desc: 'The HCLTech AURA SMO console. Every action names the microservices it touches in the trace strip at the top.' }),
   N('assistant', 'access', 0, 1, 'AURA Assistant', 'guides every step', 'assistant', { ifaces: ['REST'], pages: [{ label: 'Activation journey', to: '/journey' }], desc: 'Rule-based guide over platform data and the knowledge base: EMS integration, inventory, alarms, MOP and XML, golden compare, rApp activation. Open it from anywhere with Ctrl J.' }),
   N('gateway', 'access', 0, 2, 'API gateway', 'authN/Z · routing', 'api-gateway', { types: ['API_GATEWAY'], ifaces: ['REST'], desc: 'North-bound REST gateway: authentication, role checks, rate limits and routing to the SMO services.' }),
   N('knowledge', 'access', 0, 3, 'Knowledge base', 'runbooks · how-tos', 'knowledge', { ifaces: ['REST'], pages: [{ label: 'Knowledge', to: '/knowledge' }], desc: 'Runbooks and operator-contributed articles. The Assistant and the AI harness (RAG) read from here.' }),
   N('smos', 'access', 0, 4, 'SMOS framework', 'registry · discovery', 'smos', { types: ['SMOS_FRAMEWORK'], ifaces: ['R1'], desc: 'Service registration, discovery, authentication and authorisation for every SMO service and rApp.' }),
   // operations
   N('golden', 'ops', 1, 0, 'Golden baseline', '100 params · compare', 'golden', { ifaces: ['REST'], pages: [{ label: 'Golden and compare', to: '/golden' }], desc: 'The 100-parameter golden baseline, the audit per site and cell, and the healthy-versus-problem site comparison with every mismatch.' }),
   N('plan', 'ops', 1, 1, 'Change plan engine', 'feature · site · Day 2', 'change-plan', { ifaces: ['REST', 'O1'], pages: [{ label: 'Analytics and execution', to: '/execution' }], desc: 'One engine for feature, golden, new-site and Day-2 changes: stages, conflict management (automatic or human), execution over O1 and KPI evidence.' }),
   N('mop', 'ops', 1, 2, 'MOP and XML studio', 'vendor config XML', 'mop-xml', { ifaces: ['REST'], pages: [{ label: 'MOP and XML studio', to: '/studio' }], desc: 'Method of procedure and vendor configuration XML for any activity, built from the nomenclature and the golden baseline.' }),
   N('gate', 'ops', 1, 3, 'Design gate', 'keep or roll back', 'design-gate', { ifaces: ['REST'], pages: [{ label: 'rApp activation', to: '/activation' }], desc: 'Captures the pre and post KPI windows for a change or an rApp and decides KEEP, ROLLBACK or HOLD. Guardrail breaches force a rollback.' }),
   N('flow', 'ops', 1, 4, 'Flow engine', 'zero-touch flows', 'flow-engine', { ifaces: ['REST'], pages: [{ label: 'Flows and zero-touch', to: '/flows' }], desc: 'Runs and records orchestration flows such as the end-to-end zero-touch site deployment.' }),
   // Non-RT RIC and R1
   N('sme', 'ric', 2, 0, 'SME / CAPIF', 'service exposure', 'sme', { types: ['SME_CAPIF'], ifaces: ['R1'], pages: [{ label: 'SME', to: '/sme' }], desc: 'Service Management and Exposure: providers publish APIs, invokers discover and call them with scoped tokens.' }),
   N('r1', 'ric', 2, 1, 'R1 services', 'OAM · A1 · AI/ML · DME', 'r1-gateway', { types: ['R1_GATEWAY'], ifaces: ['R1'], pages: [{ label: 'R1 interface', to: '/r1' }], desc: 'The R1 service gateway exposed to rApps.' }),
   N('dme', 'ric', 2, 2, 'DME / ICS', 'data exposure', 'dme', { types: ['DME_ICS'], ifaces: ['R1'], pages: [{ label: 'DME', to: '/dme' }], desc: 'Data Management and Exposure: information types, producers, consumers and jobs.' }),
   N('rappm', 'ric', 2, 3, 'rApp manager', 'onboard · lifecycle', 'rapp-manager', { types: ['RAPP_MANAGER'], ifaces: ['R1'], pages: [{ label: 'Lifecycle', to: '/lifecycle' }, { label: 'rApp catalog', to: '/catalog' }], desc: 'rApp packaging, onboarding and lifecycle management for HCLTech and third-party rApps.' }),
   N('nonrt', 'ric', 2, 4, 'Non-RT RIC', 'rApp runtime', 'non-rt-ric', { types: ['NON_RT_RIC'], ifaces: ['R1', 'A1'], pages: [{ label: 'Portfolio', to: '/portfolio' }], desc: 'The rApp framework and runtime. HCLTech rApps (39 in the 4G and 5G portfolio) run here.' }),
   // governance and A1
   N('opa', 'gov', 3, 0, 'Conflict engine', 'competing goals', 'opa', { types: ['OPA_ENGINE'], ifaces: ['REST'], pages: [{ label: 'Governance', to: '/governance' }], desc: 'Policy conflict evaluation between competing goals, for example energy saving against capacity.' }),
   N('twin', 'gov', 3, 1, 'Digital twin', 'PASS · WARN · BLOCK', 'twin', { types: ['DIGITAL_TWIN'], ifaces: ['REST'], pages: [{ label: 'Governance', to: '/governance' }], desc: 'Predicts the KPI impact before a change or policy is pushed and returns PASS, WARN or BLOCK.' }),
   N('audit', 'gov', 3, 2, 'Audit ledger', 'hash-chained', 'audit', { ifaces: ['REST'], pages: [{ label: 'Audit', to: '/audit' }], desc: 'Hash-chained audit trail of every request, decision, approval and outcome.' }),
   N('acm', 'gov', 3, 3, 'Composition (ACM)', 'rApps and services', 'acm', { types: ['ACM'], ifaces: ['REST'], pages: [{ label: 'ACM', to: '/acm' }], desc: 'Automation composition of rApps and microservices.' }),
   N('a1', 'gov', 3, 4, 'A1 policy mgmt', 'A1-P · A1-EI', 'a1pms', { types: ['A1_POLICY_MANAGEMENT_SERVICE', 'A1_EI_MANAGEMENT'], ifaces: ['A1'], pages: [{ label: 'A1 policies', to: '/a1' }], desc: 'Policy types and instances (A1-P) and enrichment information jobs (A1-EI) towards the 3rd party Near-RT RIC. This is the only door to it.' }),
   // AI harness
   N('mcp', 'ai', 4, 0, 'Harness gateway', 'MCP · deny by default', 'mcp-gateway', { ifaces: ['MCP'], pages: [{ label: 'AI Harness', to: '/harness' }], desc: 'Gateway in front of the MCP servers. Ten safeguards apply to every agent call.' }),
   N('harness', 'ai', 4, 1, 'AI Harness', 'skills · memory · RAG', 'harness', { types: ['AI_HARNESS'], ifaces: ['MCP', 'R1'], pages: [{ label: 'AI Harness', to: '/harness' }], desc: 'SMO-agnostic harness for autonomous-network level 4: skills library, memory, RAG, guardrails and human in the loop.' }),
   N('aion', 'ai', 4, 2, 'AION AI/ML', 'train · serve', 'aion', { types: ['AION'], ifaces: ['R1'], pages: [{ label: 'AION', to: '/aion' }], desc: 'Models, feature groups, training and serving.' }),
   N('mda', 'ai', 4, 3, 'RAN analytics', 'forecast · anomaly', 'mda', { types: ['RAN_ANALYTICS'], ifaces: ['R1', 'O1'], pages: [{ label: 'RAN analytics', to: '/ran/analytics' }], desc: 'Management data analytics: forecast, anomaly, coverage, energy and QoE.' }),
   N('son', 'ai', 4, 4, 'SON optimisation', 'PCI · ANR · MRO · MLB', 'son', { types: ['SON_OPTIMISATION'], ifaces: ['O1', 'A1'], pages: [{ label: 'RAN optimisation', to: '/ran' }], desc: 'Closed-loop optimisation: PCI, ANR, MRO, MLB, energy saving and CCO.' }),
   // data and inventory
   N('kafka', 'data', 5, 0, 'Event bus', 'cm · fm · pm topics', 'kafka', { types: ['KAFKA_BUS'], ifaces: ['KAFKA'], pages: [{ label: 'Event bus', to: '/kafka' }], desc: 'Event streaming between services (third-party component).' }),
   N('lake', 'data', 5, 1, 'Data layer', 'CM · FM · PM datalake', 'data-layer', { types: ['DATA_LAYER'], ifaces: ['R1'], pages: [{ label: 'Policy and data', to: '/policy-data' }], desc: 'Planning and physical data, CM, FM and PM data and the centralised datalake.' }),
   N('teiv', 'data', 5, 2, 'Federated inventory', 'sites · cells · ids', 'teiv', { types: ['TEIV'], ifaces: ['O1', 'O2'], pages: [{ label: 'Network explorer', to: '/network' }, { label: 'Topology', to: '/topology' }], desc: 'Federated topology and inventory with the nomenclature: site code, cell id, eNodeB id, gNodeB id, eUTRA and NR ids, town, cluster, state, market area and circle.' }),
   N('pmi', 'data', 5, 3, 'Policy mgmt (PMI)', 'versions · rollback', 'pmi', { types: ['PMI'], pages: [{ label: 'Policy and data', to: '/policy-data' }], desc: 'Versioned policy sets with provisioning and rollback.' }),
   N('ufm', 'data', 5, 4, 'Fault mgmt (UFM)', 'alarm correlation', 'ufm', { types: ['UFM'], ifaces: ['O1'], pages: [{ label: 'Alarms', to: '/alarms' }], desc: 'Alarm correlation into incidents and the federated alarm check.' }),
   // mediation
   N('o1med', 'med', 6, 0, 'O1 mediation', 'multivendor NETCONF', 'o1-mediation', { types: ['O1_MEDIATION', 'O1_ADAPTER'], ifaces: ['O1'], pages: [{ label: 'EMS integration', to: '/ems' }, { label: 'Vendor interfaces', to: '/ems/vendors' }], desc: 'Multivendor O1 adapters (Ericsson ENM, Nokia NetAct, Huawei U2020, Samsung), the canonical 3GPP model and the 5-step CM transaction.' }),
   N('oam', 'med', 6, 1, 'RAN NF OAM', 'CM · FM · PM · trace', 'ran-nf-oam', { types: ['RAN_NF_OAM', 'RAN_PM'], ifaces: ['O1'], pages: [{ label: 'EMS integration', to: '/ems' }], desc: 'Configuration, fault, performance and trace management for the RAN.' }),
   N('mplane', 'med', 6, 2, 'M-plane', 'open fronthaul', 'o1-mediation', { ifaces: ['M-PLANE'], pages: [{ label: 'Fronthaul', to: '/fronthaul' }], desc: 'Open-fronthaul management of the O-RU.' }),
   N('focom', 'med', 6, 3, 'FOCOM · O2-IMS', 'O-Cloud infrastructure', 'focom', { types: ['FOCOM', 'O2_ADAPTER'], ifaces: ['O2'], pages: [{ label: 'Infrastructure', to: '/infra' }], desc: 'Federated O-Cloud orchestration: servers, clusters and infrastructure lifecycle over O2-IMS (Redfish).' }),
   N('nfo', 'med', 6, 4, 'NFO · O2-DMS', 'vDU and vCU CNFs', 'nfo', { types: ['NFO'], ifaces: ['O2'], pages: [{ label: 'O2 and CNFs', to: '/o2' }], desc: 'Network function orchestration: vDU and vCU CNF lifecycle through O2-DMS.' }),
   // outside the SMO boundary
   { id: 'trapps', label: '3rd-party rApps', sub: 'partner rApps over R1', ms: undefined, owner: 'THIRD_PARTY', x: 1024, y: 100, w: 240, h: 52, outside: true, tag: 'THIRD PARTY', ifaces: ['R1'], pages: [{ label: 'Third-party rApp studio', to: '/rapp-studio' }], desc: 'Partner rApps follow the same R1 services, scopes and safeguards as HCLTech rApps. The studio walks through every onboarding step.' },
   { id: 'nrtric', label: '3rd party Near-RT RIC', sub: 'xApps · E2 termination', ms: 'near-rt-ric', owner: 'THIRD_PARTY', x: 1024, y: 288, w: 240, h: 132, outside: true, dashed: true, tag: 'OUTSIDE THE SMO BOUNDARY', ifaces: ['A1', 'E2'], pages: [{ label: 'A1 policies', to: '/a1' }], desc: 'A third-party solution, not part of the HCLTech AURA SMO. The SMO reaches it over A1 only (policy and enrichment information). E2 runs between the Near-RT RIC and the RAN and is also outside the SMO.' },
   { id: 'ems', label: 'Vendor EMS', sub: 'ENM · NetAct · U2020 · Samsung', ms: 'vendor-ems', owner: 'OEM', x: 152, y: 684, w: 316, h: 56, outside: true, ifaces: ['O1'], pages: [{ label: 'Vendor interfaces', to: '/ems/vendors' }], desc: 'Vendor element management systems that own the radio nodes. Each is integrated through its plugin.' },
   { id: 'ocloud', label: 'O-Cloud', sub: 'servers · Kubernetes', ms: 'o-cloud', owner: 'OEM', x: 484, y: 684, w: 212, h: 56, outside: true, ifaces: ['O2'], pages: [{ label: 'Infrastructure', to: '/infra' }], desc: 'Bare-metal servers (Redfish) and the Kubernetes cluster that host the vDU and vCU.' },
   { id: 'ran', label: 'RAN nodes', sub: '4G eNodeB · 5G gNodeB · O-CU · O-DU · O-RU', ms: 'o-ran-nodes', owner: 'OEM', x: 712, y: 684, w: 552, h: 56, outside: true, ifaces: ['O1', 'M-PLANE', 'E2'], pages: [{ label: 'Fronthaul', to: '/fronthaul' }], desc: 'The radio network: LTE and NR nodes, vendor or O-RAN based.' },
 ];
 
 export const NODE_BY_ID: Record<string, ArchNode> = Object.fromEntries(NODES.map((n) => [n.id, n]));
 
 export interface FlowStep { from: string; to: string; iface: IfaceKey; proto: string; title: string; detail: string; link?: { label: string; to: string } }
 export interface FlowDef { key: string; title: string; short: string; blurb: string; proves: string; steps: FlowStep[]; page: { label: string; to: string } }
 
 const S = (from: string, to: string, iface: IfaceKey, proto: string, title: string, detail: string, link?: { label: string; to: string }): FlowStep => ({ from, to, iface, proto, title, detail, link });
 
 export const FLOWS: FlowDef[] = [
   {
     key: 'ingest', title: 'FCAPS data ingestion', short: 'CM · FM · PM',
     blurb: 'How configuration, fault and performance data leaves the vendor EMS and becomes usable by rApps, the design gate and the AI harness.',
     proves: 'Read before write: data must flow cleanly before any change is made.', page: { label: 'EMS integration', to: '/ems' },
     steps: [
       S('ems', 'o1med', 'O1', 'O1 · NETCONF · VES · PM files', 'The vendor EMS exposes CM, FM and PM', 'Each EMS plugin (Ericsson ENM, Nokia NetAct, Huawei U2020, Samsung vRAN Manager) is registered once. CM is read over NETCONF, FM arrives as VES events and PM as 15-minute files or streams.', { label: 'EMS integration', to: '/ems' }),
       S('o1med', 'oam', 'O1', 'canonical 3GPP model', 'Mediation normalises every vendor', 'The adapter maps each vendor model to one canonical 3GPP model (ManagedElement, GNBDUFunction, EUtranCell, NR cell) so every later step speaks one language.'),
       S('o1med', 'teiv', 'O1', 'CM discovery', 'Topology is discovered into the federated inventory', 'Sites, eNodeB and gNodeB ids and cells (cell id = site code plus cell number, eUTRA id, NR id) are merged into one inventory with town, cluster, state, market area and circle.', { label: 'Network explorer', to: '/network' }),
       S('oam', 'kafka', 'KAFKA', 'ran-cm · ran-fm · ran-pm', 'RAN NF OAM publishes events to the bus', 'CM change notifications, FM alarms and PM counters are published to Kafka topics, keyed by cell id, so any consumer can subscribe without touching the EMS.', { label: 'Event bus', to: '/kafka' }),
       S('kafka', 'ufm', 'KAFKA', 'ran-fm', 'Alarms are correlated in Unified Fault Management', 'UFM de-duplicates and correlates alarms into incidents. The federated alarm check across vendors uses this view before any change.', { label: 'Alarms', to: '/alarms' }),
       S('kafka', 'lake', 'KAFKA', 'ran-pm · ran-cm', 'CM and PM land in the data layer', 'Normalised CM, PM and planning data are stored in the datalake and described as information types, with retention set by the data policy.', { label: 'Policy and data', to: '/policy-data' }),
       S('lake', 'dme', 'R1', 'information types and jobs', 'DME exposes the data over R1', 'Information jobs let a consumer subscribe to exactly the CM, PM or FM it needs, with producers, consumers and access control recorded.', { label: 'DME', to: '/dme' }),
       S('dme', 'nonrt', 'R1', 'R1 data services', 'rApps, the design gate and the AI harness consume it', 'HCLTech and third-party rApps read through R1. The design gate reads the same PM for pre and post windows. The AI harness reads it through read-only MCP tools.'),
     ],
   },
   {
     key: 'harness', title: 'AI harness data use', short: 'autonomous network L4',
     blurb: 'How an operator intent turns into a safe, explained and audited network change through the AI harness.',
     proves: 'Agents never touch the network directly: every call crosses the gateway, the twin, the conflict engine and the ledger.', page: { label: 'AI Harness', to: '/harness' },
     steps: [
       S('portal', 'gateway', 'REST', 'REST', 'The operator states an intent', 'For example "reduce energy at HAN07 overnight". The console or the AURA Assistant sends it with the operator role.'),
       S('gateway', 'mcp', 'MCP', 'MCP · REST · R1', 'The harness gateway applies the safeguards', 'Deny by default: identity, scopes, rate limits, prompt screening and a tool allow-list. Ten safeguards apply to every call.', { label: 'Harness gateway', to: '/harness' }),
       S('mcp', 'harness', 'MCP', 'MCP', 'The harness plans with skills, memory and RAG', 'The skills library selects the playbook, memory brings site history and RAG pulls knowledge-base articles. The agent plans; it does not act.'),
       S('harness', 'lake', 'MCP', 'read-only MCP tools', 'It reads CM, FM and PM context', 'Read-only MCP servers expose the datalake, the golden baseline and the inventory, scoped to the cells in the intent.'),
       S('harness', 'aion', 'R1', 'R1 AI/ML services', 'Models forecast and score', 'AION serves anomaly, forecast and QoE models; features come from the same datalake as feature groups.', { label: 'AION', to: '/aion' }),
       S('harness', 'twin', 'REST', 'REST', 'The digital twin predicts the KPI impact', 'The trust gate returns PASS, WARN or BLOCK with predicted KPI deltas before anything is proposed.', { label: 'Governance', to: '/governance' }),
       S('twin', 'opa', 'REST', 'REST', 'The conflict engine checks competing goals', 'OPA evaluates the recommendation against running policies and rApps, for example energy saving against capacity.'),
       S('opa', 'plan', 'REST', 'REST', 'The approved recommendation becomes a change plan', 'A person approves WARN items. The change plan engine then runs the stages: conflict management, execution over O1 and the design gate.', { label: 'Analytics and execution', to: '/execution' }),
       S('plan', 'audit', 'REST', 'REST', 'Everything is written to the audit ledger', 'Prompt, tool calls, twin result, approval and outcome are chained into the hash-chained ledger.', { label: 'Audit', to: '/audit' }),
     ],
   },
   {
     key: 'feature', title: 'Feature activation', short: 'EMS plugin → O1 → network',
     blurb: 'The sequence from registering an EMS plugin to switching a feature on and proving it with KPI evidence.',
     proves: 'Every feature is a controlled change: golden check, plan, O1 transaction, KPI evidence, keep or roll back.', page: { label: 'Activation journey', to: '/journey' },
     steps: [
       S('portal', 'gateway', 'REST', 'REST', 'Register the EMS plugin', 'In EMS integration choose the vendor plugin (ENM, NetAct, U2020, Samsung), enter the endpoint and credentials. The vendor adapter is instantiated.', { label: 'EMS integration', to: '/ems' }),
       S('gateway', 'o1med', 'REST', 'REST', 'The adapter is created and tested', 'AURA validates reachability, the capability exchange (YANG modules) and the user rights on the EMS.'),
       S('o1med', 'ems', 'O1', 'O1 · NETCONF', 'The O1 session proves CM, PM and FM', 'CM sync, PM collection and FM subscription are proved one after the other before any write is allowed.'),
       S('o1med', 'teiv', 'O1', 'CM discovery', 'Inventory is discovered', 'Sites, cells and node ids are reconciled into the federated inventory, ready for filtering by town, cluster, state, market area and circle.', { label: 'Network explorer', to: '/network' }),
       S('teiv', 'golden', 'REST', 'REST', 'Compare with the golden baseline', 'The 100 parameters are compared per cell type. The conformance score and every mismatch by site, cell and layer are listed.', { label: 'Golden and compare', to: '/golden' }),
       S('golden', 'plan', 'REST', 'REST', 'The feature becomes a change plan', 'Scope, parameter set and stages are fixed: analyse, conflict check, twin, execute, KPI, design gate.', { label: 'Analytics and execution', to: '/execution' }),
       S('plan', 'o1med', 'O1', 'O1 · NETCONF 5-step', 'The CM change runs as a 5-step O1 transaction', 'Validate, lock, apply, verify and unlock, one adapter and one canonical model. The XML and the MOP come from the MOP and XML studio.', { label: 'MOP and XML studio', to: '/studio' }),
       S('ems', 'ran', 'O1', 'vendor EMS to node', 'The EMS applies the change to the nodes', 'The vendor EMS pushes the configuration to the eNodeB and gNodeB. The result is read back and compared with the plan.'),
       S('lake', 'gate', 'KAFKA', 'ran-pm', 'Pre and post KPIs reach the design gate', 'The same PM is read before and after the change for the same cells and hours, so the comparison is fair.'),
       S('gate', 'audit', 'REST', 'REST', 'KEEP, ROLLBACK or HOLD is decided and recorded', 'The score decides; guardrail breaches force a rollback. The decision, evidence and operator are written to the ledger.', { label: 'Audit', to: '/audit' }),
     ],
   },
   {
     key: 'rapp', title: 'rApp activation and design gate', short: 'pre / post KPIs · keep or roll back',
     blurb: 'What happens from the moment an operator activates a running rApp until the design gate keeps or rolls back its changes.',
     proves: 'A policy is only kept when the post-window KPIs prove it helped.', page: { label: 'rApp activation', to: '/activation' },
     steps: [
       S('portal', 'gateway', 'REST', 'REST', 'Choose the rApp and the scope', 'Pick the rApp, the cells (by town, cluster, circle or site) and the observation window. The pre-statistics preview is shown.', { label: 'rApp activation', to: '/activation' }),
       S('gateway', 'rappm', 'R1', 'R1', 'The activation request reaches the rApp manager', 'Admission checks the descriptor, the scope, the policy type and the version.'),
       S('rappm', 'gate', 'REST', 'pre window', 'The pre-statistics window is captured', 'Baseline KPIs (throughput, PRB utilisation, drop rate, accessibility, energy) are recorded for the target cells.'),
       S('rappm', 'opa', 'REST', 'REST', 'Conflicts are checked', 'OPA checks the proposed policy against the rApps and policies already running on the same cells.'),
       S('opa', 'twin', 'REST', 'REST', 'The digital twin trust gate runs', 'PASS, WARN or BLOCK. BLOCK stops here; WARN waits for a person.'),
       S('twin', 'a1', 'A1', 'A1-P', 'The A1 policy is created', 'A1 policy management creates the policy instance for the policy type and the scope.', { label: 'A1 policies', to: '/a1' }),
       S('a1', 'nrtric', 'A1', 'A1-P (only door)', 'The policy goes to the 3rd party Near-RT RIC', 'A1 is the only interface to it. The Near-RT RIC is outside the SMO boundary, and policy status is read back over A1.'),
       S('nrtric', 'ran', 'E2', 'E2 (not part of the SMO)', 'The Near-RT RIC acts on the RAN over E2', 'This leg belongs to the third-party solution and is shown only so the whole path is visible.'),
       S('oam', 'gate', 'KAFKA', 'post window', 'The post-statistics window is collected', 'After the observation window the same KPIs are read from PM for the same cells and hours.'),
       S('gate', 'a1', 'A1', 'keep or roll back', 'The design gate decides KEEP, ROLLBACK or HOLD', 'Score in [-1, 1]: keep at 0.18 or more, roll back at -0.08 or less, a guardrail breach forces a rollback. Rollback deletes the A1 policy.', { label: 'rApp activation', to: '/activation' }),
     ],
   },
   {
     key: 'trapp', title: 'Third-party rApp onboarding', short: 'register → certify → deploy → activate',
     blurb: 'Every step a partner follows from registering as a developer to a running, KPI-watched rApp.',
     proves: 'A third-party rApp gets the same R1 services, scopes and safeguards as an HCLTech rApp.', page: { label: 'Third-party rApp studio', to: '/rapp-studio' },
     steps: [
       S('trapps', 'sme', 'R1', 'R1 · CAPIF', 'Register the developer and the rApp', 'The API invoker is onboarded in CAPIF and client credentials are issued. The secret is shown once and held in the vault.', { label: 'Third-party rApp studio', to: '/rapp-studio' }),
       S('trapps', 'rappm', 'R1', 'R1', 'Submit the descriptor and the signed package', 'The rApp Package Descriptor (id, version, resources, required R1 services, produced policy types) and the signed container image and manifest are uploaded.'),
       S('sme', 'r1', 'R1', 'R1 · CAPIF', 'Declare the R1 services and scopes', 'DME, A1 and OAM scopes are requested and granted at least privilege by SME and CAPIF.'),
       S('rappm', 'twin', 'REST', 'sandbox', 'Run in the sandbox against synthetic data', 'The rApp runs against synthetic data on the digital twin so unsafe behaviour is seen before it meets a network.'),
       S('rappm', 'smos', 'R1', 'REST', 'Security scan and certification', 'Image, dependency, SBOM and secret scans, then API conformance, policy conformance and resource limits.', { label: 'Security', to: '/security' }),
       S('portal', 'rappm', 'REST', 'REST', 'The operator approves admission', 'A person reviews the scan and certificate and admits the rApp in rApp lifecycle.', { label: 'Lifecycle', to: '/lifecycle' }),
       S('rappm', 'nonrt', 'R1', 'R1', 'Deploy and prime the instance', 'The instance is deployed on the Non-RT RIC and primed with its data subscriptions.', { label: 'Instances', to: '/instances' }),
       S('nonrt', 'a1', 'A1', 'A1-P', 'Activate in a scope', 'The rApp produces its A1 policy for the chosen cells. The policy is forwarded to the 3rd party Near-RT RIC over A1.'),
       S('a1', 'gate', 'REST', 'pre / post KPIs', 'The design gate watches the KPIs', 'Pre and post windows are compared and the decision is KEEP, ROLLBACK or HOLD.', { label: 'rApp activation', to: '/activation' }),
     ],
   },
   {
     key: 'ztp', title: 'Zero-touch new site', short: 'plan → MOP → O2 → O1 → gate',
     blurb: 'A new site from plan to carrying traffic with no manual configuration step.',
     proves: 'Names, ids, golden values and the configuration XML are generated, not typed.', page: { label: 'Flows and zero-touch', to: '/flows' },
     steps: [
       S('portal', 'gateway', 'REST', 'REST', 'Plan the site', 'Choose the site code (three-letter city plus two digits, for example HAN12), the type (VRAN or CRAN), the bands and the cells. Cell ids follow the nomenclature: 800 uses 1, 2, 3; 1800 uses 11, 12, 13; NR uses 101, 102, 103.', { label: 'Network explorer', to: '/network' }),
       S('gateway', 'plan', 'REST', 'REST', 'A change plan is created', 'Ids are reserved, the golden profile is selected and conflicts and approvals are set up.', { label: 'Analytics and execution', to: '/execution' }),
       S('plan', 'mop', 'REST', 'REST', 'The MOP and the vendor XML are generated', 'The method of procedure and the configuration XML (NETCONF or bulk CM) use the names and ids from the nomenclature.', { label: 'MOP and XML studio', to: '/studio' }),
       S('mop', 'golden', 'REST', 'REST', 'Golden parameters are applied', 'The 100-parameter baseline sets each value for the cell type, so any deviation is explicit.'),
       S('plan', 'flow', 'REST', 'REST', 'The zero-touch flow starts', 'The flow engine runs the end-to-end site deployment: infrastructure, O-Cloud, CNFs, radio.', { label: 'Flows and zero-touch', to: '/flows' }),
       S('flow', 'focom', 'O2', 'O2-IMS · Redfish', 'Infrastructure is brought up', 'FOCOM discovers the servers, sets firmware and BIOS and builds the O-Cloud cluster.', { label: 'Infrastructure', to: '/infra' }),
       S('focom', 'nfo', 'O2', 'O2-DMS · Helm', 'The vDU and vCU CNFs are deployed', 'NFO deploys O-CU-CP, O-CU-UP and O-DU through O2-DMS and checks the pods.', { label: 'O2 and CNFs', to: '/o2' }),
       S('plan', 'o1med', 'O1', 'O1 · NETCONF 5-step', 'Configuration is pushed over O1', 'The 5-step transaction applies the cell configuration through the vendor adapter and reads it back.'),
       S('mplane', 'ran', 'M-PLANE', 'M-plane', 'The O-RU is onboarded over M-plane', 'The open-fronthaul O-RU is discovered, configured and brought into service.', { label: 'Fronthaul', to: '/fronthaul' }),
       S('lake', 'gate', 'KAFKA', 'ran-pm', 'The design gate verifies the new site', 'Early KPIs are compared with the neighbours; the site is kept, or the change is rolled back.'),
     ],
   },
 ];
 
 /** Structural links shown in the overview mode, one colour per interface. */
 export const OVERVIEW_LINKS: Array<{ from: string; to: string; iface: IfaceKey; label: string }> = [
   { from: 'portal', to: 'gateway', iface: 'REST', label: 'REST' },
   { from: 'trapps', to: 'sme', iface: 'R1', label: 'R1 · CAPIF' },
   { from: 'rappm', to: 'nonrt', iface: 'R1', label: 'R1' },
   { from: 'sme', to: 'r1', iface: 'R1', label: 'R1' },
   { from: 'lake', to: 'dme', iface: 'R1', label: 'R1' },
   { from: 'nonrt', to: 'a1', iface: 'A1', label: 'A1' },
   { from: 'a1', to: 'nrtric', iface: 'A1', label: 'A1' },
   { from: 'gateway', to: 'mcp', iface: 'MCP', label: 'MCP' },
   { from: 'mcp', to: 'harness', iface: 'MCP', label: 'MCP' },
   { from: 'oam', to: 'kafka', iface: 'KAFKA', label: 'events' },
   { from: 'o1med', to: 'ems', iface: 'O1', label: 'O1' },
   { from: 'mplane', to: 'ran', iface: 'M-PLANE', label: 'M-plane' },
   { from: 'focom', to: 'ocloud', iface: 'O2', label: 'O2-IMS' },
   { from: 'nfo', to: 'ocloud', iface: 'O2', label: 'O2-DMS' },
   { from: 'nrtric', to: 'ran', iface: 'E2', label: 'E2 (outside the SMO)' },
 ];
 