import {
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Grid,
  Menu,
  MenuItem,
  Stack,
  Switch,
  TextField,
  Typography,
} from '@mui/material';
import MoreVert from '@mui/icons-material/MoreVert';
import { useState } from 'react';
import { api } from '../../api/client';
import { useAction, useApi } from '../../api/hooks';
import { useAuth } from '../../auth/AuthContext';
import { useConfirm } from '../../components/ConfirmDialog';
import { DataTable } from '../../components/DataTable';
import { StatusChip } from '../../components/StatusChip';
import { ErrorBox, Hint, Section, Stat, ago } from '../../components/ui';

/** xNF management (vDU / vCU instances, cells, clusters) and the xNF catalogue. */
export function XnfManagement() {
  const { canWrite } = useAuth();
  const { run, busy } = useAction();
  const confirm = useConfirm();
  const inst = useApi<any[]>('/smo/xnf/instances', { poll: 8000 });
  const cat = useApi<any[]>('/smo/xnf/catalog');
  const clusters = useApi<any[]>('/smo/xnf/clusters');
  const [menu, setMenu] = useState<{ el: HTMLElement; x: any } | null>(null);
  const [dlg, setDlg] = useState<
    null | 'deploy' | 'import' | 'change' | 'cells' | 'uncells' | 'devices'
  >(null);
  const [sel, setSel] = useState<any>(null);
  const [f, setF] = useState<Record<string, any>>({});
  const refresh = () => {
    inst.reload();
    cat.reload();
    clusters.reload();
  };
  const instances = (inst.data ?? []).filter(
    (x) => x.status !== 'TERMINATED' || true
  );
  const active = instances.filter((x) => x.displayStatus !== 'TERMINATED');
  const open = (kind: typeof dlg, x?: any, init: Record<string, any> = {}) => {
    setMenu(null);
    setSel(x ?? null);
    setF(init);
    setDlg(kind);
  };
  const act = (key: string, fn: () => Promise<any>, ok: string) =>
    run(key, fn, {
      success: ok,
      then: () => {
        setDlg(null);
        refresh();
      },
    });
  const onboarded = (cat.data ?? []).filter((p) => p.status === 'ONBOARDED');
  return (
    <Stack spacing={2.5}>
      <ErrorBox error={inst.error ?? cat.error} onRetry={refresh} />
      <Grid container spacing={2.5}>
        {[
          ['xNF instances', active.length],
          ['Locked', active.filter((x) => x.displayStatus === 'LOCKED').length],
          [
            'Cells deployed',
            active.reduce((a, x) => a + (x.cells?.length ?? 0), 0),
          ],
          ['Catalogue packages', (cat.data ?? []).length],
        ].map(([k, v]) => (
          <Grid item xs={6} md={3} key={String(k)}>
            <Section>
              <Stat label={String(k)} value={v} />
            </Section>
          </Grid>
        ))}
      </Grid>
      <Section
        title="xNF instances (vDU / vCU)"
        subtitle="Deploy, undeploy, change package, retry a locked instance, and deploy or remove cells. Every action is a tracked job."
        actions={
          canWrite ? (
            <Button
              variant="contained"
              size="small"
              onClick={() =>
                open('deploy', null, { nfType: 'vDU', useTemplateValues: true })
              }
            >
              Deploy xNF
            </Button>
          ) : undefined
        }
        noPad
      >
        <Box sx={{ p: 2 }}>
          <DataTable
            rows={instances}
            loading={inst.loading}
            rowKey={(r: any) => r.id}
            searchPlaceholder="Search xNF instances..."
            columns={[
              { key: 'name', header: 'xNF instance' },
              { key: 'cnfType', header: 'Type', width: 90 },
              {
                key: 'pkg',
                header: 'Package',
                value: (r: any) =>
                  `${r.helmChart ?? '-'} ${r.chartVersion ?? ''}`,
              },
              {
                key: 'cloud',
                header: 'Cluster',
                value: (r: any) => r.cloudResource?.name ?? '-',
              },
              {
                key: 'status',
                header: 'Status',
                render: (r: any) => (
                  <StatusChip
                    status={r.displayStatus}
                    tone={r.displayStatus === 'LOCKED' ? 'warn' : undefined}
                  />
                ),
                value: (r: any) => r.displayStatus,
              },
              {
                key: 'cells',
                header: 'Cells',
                width: 70,
                value: (r: any) => r.cells.length,
              },
              {
                key: 'op',
                header: 'Last operation',
                value: (r: any) =>
                  r.lastOperation
                    ? `${r.lastOperation.op} (${ago(r.lastOperation.at)})`
                    : '-',
              },
              {
                key: 'act',
                header: '',
                sortable: false,
                align: 'right',
                render: (r: any) => (
                  <Button
                    size="small"
                    aria-label={`Operations for ${r.name}`}
                    endIcon={<MoreVert />}
                    disabled={busy !== null}
                    onClick={(e) => setMenu({ el: e.currentTarget, x: r })}
                  >
                    Operations
                  </Button>
                ),
              },
            ]}
          />
        </Box>
      </Section>
      <Menu open={!!menu} anchorEl={menu?.el} onClose={() => setMenu(null)}>
        {menu && [
          <MenuItem
            key="d"
            disabled={!canWrite || menu.x.displayStatus === 'TERMINATED'}
            onClick={() =>
              open('cells', menu.x, {
                cells: 'DAD01-101, DAD01-102, DAD01-103',
              })
            }
          >
            Deploy cells
          </MenuItem>,
          <MenuItem
            key="u"
            disabled={!canWrite || !menu.x.cells.length}
            onClick={() => open('uncells', menu.x, { cellIds: '' })}
          >
            Undeploy cells
          </MenuItem>,
          <MenuItem
            key="c"
            disabled={
              !canWrite ||
              menu.x.displayStatus === 'TERMINATED' ||
              menu.x.displayStatus === 'LOCKED'
            }
            onClick={() => open('change', menu.x, { packageId: '' })}
          >
            Change xNF package
          </MenuItem>,
          <MenuItem
            key="r"
            disabled={!canWrite || menu.x.displayStatus !== 'LOCKED'}
            onClick={() => {
              const x = menu.x;
              setMenu(null);
              void act(
                `retry${x.id}`,
                () => api.post(`/smo/xnf/instances/${x.id}/retry`),
                'Last operation retried'
              );
            }}
          >
            Retry xNF operation
          </MenuItem>,
          <MenuItem key="s" onClick={() => open('devices', menu.x)}>
            Show devices of the cluster
          </MenuItem>,
          <MenuItem
            key="x"
            disabled={!canWrite || menu.x.displayStatus === 'TERMINATED'}
            sx={{ color: 'error.main' }}
            onClick={async () => {
              const x = menu.x;
              setMenu(null);
              if (
                await confirm({
                  title: `Undeploy ${x.name}?`,
                  body: 'The instance and its cells are removed from the cluster.',
                  confirmLabel: 'Undeploy',
                  danger: true,
                })
              )
                void act(
                  `un${x.id}`,
                  () => api.post(`/smo/xnf/instances/${x.id}/undeploy`),
                  'xNF undeployed'
                );
            }}
          >
            Undeploy xNF
          </MenuItem>,
        ]}
      </Menu>
      <Section
        title="xNF catalogue"
        subtitle="Vendor packages (ETSI CNF / VNF) that can be deployed. Import a ZIP package by URL, or delete one that is no longer needed."
        actions={
          canWrite ? (
            <Button
              variant="outlined"
              size="small"
              onClick={() =>
                open('import', null, {
                  url: 'https://artefacts.example.com/packages/vdu-vendor-c-5.1.0.zip',
                  vendor: '',
                })
              }
            >
              Import package
            </Button>
          ) : undefined
        }
        noPad
      >
        <Box sx={{ p: 2 }}>
          <DataTable
            rows={cat.data}
            loading={cat.loading}
            rowKey={(r: any) => r.id}
            searchPlaceholder="Search packages..."
            columns={[
              { key: 'name', header: 'Name' },
              { key: 'version', header: 'Version', width: 90 },
              { key: 'description', header: 'Description' },
              { key: 'pkgType', header: 'Type' },
              { key: 'nfType', header: 'NF', width: 80 },
              {
                key: 'status',
                header: 'Status',
                render: (r: any) => <StatusChip status={r.status} />,
              },
              { key: 'vendor', header: 'Vendor' },
              {
                key: 'upd',
                header: 'Updated',
                value: (r: any) => `${r.updatedBy} ${ago(r.updatedAt)}`,
              },
              {
                key: 'act',
                header: '',
                sortable: false,
                align: 'right',
                render: (r: any) =>
                  canWrite ? (
                    <Button
                      size="small"
                      color="error"
                      onClick={async () => {
                        if (
                          await confirm({
                            title: `Delete ${r.name} ${r.version}?`,
                            body: 'The package can no longer be used to deploy an xNF.',
                            confirmLabel: 'Delete',
                            danger: true,
                          })
                        )
                          void run(
                            `del${r.id}`,
                            () => api.del(`/smo/xnf/catalog/${r.id}`),
                            { success: 'Package deleted', then: refresh }
                          );
                      }}
                    >
                      Delete
                    </Button>
                  ) : null,
              },
            ]}
          />
        </Box>
      </Section>
      <Section
        title="Cluster operations"
        subtitle="Clusters (O-Cloud) with their devices and xNFs"
        dense
      >
        <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
          {(clusters.data ?? []).map((c) => (
            <Button
              key={c.id}
              variant="outlined"
              size="small"
              onClick={() => open('devices', { name: c.name, cluster: c })}
            >
              {c.name} - {c.devices.length} devices, {c.xnfs} xNFs
            </Button>
          ))}
        </Stack>
      </Section>
      <Section
        title="How cells and network functions are configured"
        subtitle="Two southbound paths, one northbound model"
      >
        <Grid container spacing={2}>
          <Grid item xs={12} md={6}>
            <Typography variant="subtitle2">
              O1 CM (O-RAN native vendors)
            </Typography>
            <Typography variant="body2" color="text.secondary">
              The O1 mediation microservice connects to the NETCONF server of
              the vendor. The CU and DU subscribe to configuration changes. The
              payload follows the 3GPP NRM (TS 28.541): GNBDUFunction, NRCellDU,
              NRCellRelation, GNBCUCPFunction and GNBCUUPFunction objects,
              prepared as a JSON configuration file for each CU or DU.
            </Typography>
          </Grid>
          <Grid item xs={12} md={6}>
            <Typography variant="subtitle2">
              Legacy EMS (Ericsson, Nokia, Samsung, Huawei and others)
            </Typography>
            <Typography variant="body2" color="text.secondary">
              The vendor adapter translates the canonical change into the
              proprietary EMS interface. The platform keeps one canonical model,
              applies the same trust gate, and rolls back automatically if
              post-change validation fails.
            </Typography>
          </Grid>
        </Grid>
      </Section>

      <Dialog
        open={dlg === 'deploy'}
        onClose={() => setDlg(null)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>Deploy xNF</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <TextField
              label="Instance name"
              size="small"
              value={f.name ?? ''}
              onChange={(e) => setF({ ...f, name: e.target.value })}
              helperText="Lower case letters, digits and dashes"
              autoFocus
            />
            <TextField
              select
              label="Package"
              size="small"
              value={f.packageId ?? ''}
              onChange={(e) => setF({ ...f, packageId: e.target.value })}
            >
              {onboarded.map((p) => (
                <MenuItem key={p.id} value={p.id}>
                  {p.name} {p.version}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select
              label="Type"
              size="small"
              value={f.nfType ?? 'vDU'}
              onChange={(e) => setF({ ...f, nfType: e.target.value })}
            >
              <MenuItem value="vDU">vDU</MenuItem>
              <MenuItem value="vCU">vCU</MenuItem>
            </TextField>
            <TextField
              select
              label="Cluster (O-Cloud)"
              size="small"
              value={f.cloudResourceId ?? ''}
              onChange={(e) => setF({ ...f, cloudResourceId: e.target.value })}
            >
              <MenuItem value="">Not assigned</MenuItem>
              {(clusters.data ?? []).map((c) => (
                <MenuItem key={c.id} value={c.id}>
                  {c.name}
                </MenuItem>
              ))}
            </TextField>
            <FormControlLabel
              control={
                <Switch
                  checked={!!f.useTemplateValues}
                  onChange={(e) =>
                    setF({ ...f, useTemplateValues: e.target.checked })
                  }
                />
              }
              label="Use the template values of the device deployment"
            />
            <FormControlLabel
              control={
                <Switch
                  checked={!!f.simulateFailure}
                  onChange={(e) =>
                    setF({ ...f, simulateFailure: e.target.checked })
                  }
                />
              }
              label="Simulate a failure (instance becomes LOCKED, then retry)"
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDlg(null)}>Cancel</Button>
          <Button
            variant="contained"
            disabled={!f.name || !f.packageId || busy !== null}
            onClick={() =>
              act(
                'deploy',
                () =>
                  api.post('/smo/xnf/instances', {
                    name: f.name,
                    packageId: f.packageId,
                    nfType: f.nfType,
                    cloudResourceId: f.cloudResourceId || undefined,
                    useTemplateValues: !!f.useTemplateValues,
                    simulateFailure: !!f.simulateFailure,
                  }),
                'xNF deployed'
              )
            }
          >
            Deploy
          </Button>
        </DialogActions>
      </Dialog>
      <Dialog
        open={dlg === 'import'}
        onClose={() => setDlg(null)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>Import package</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <TextField
              label="Package URL (https, ZIP only)"
              size="small"
              value={f.url ?? ''}
              onChange={(e) => setF({ ...f, url: e.target.value })}
              helperText="The platform does not download the file in this demo; name and version are read from the file name."
              autoFocus
            />
            <TextField
              label="Vendor"
              size="small"
              value={f.vendor ?? ''}
              onChange={(e) => setF({ ...f, vendor: e.target.value })}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDlg(null)}>Cancel</Button>
          <Button
            variant="contained"
            disabled={!f.url || busy !== null}
            onClick={() =>
              act(
                'import',
                () =>
                  api.post('/smo/xnf/catalog/import', {
                    url: f.url,
                    vendor: f.vendor || undefined,
                  }),
                'Package imported'
              )
            }
          >
            Import
          </Button>
        </DialogActions>
      </Dialog>
      <Dialog
        open={dlg === 'change'}
        onClose={() => setDlg(null)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>Change package of {sel?.name}</DialogTitle>
        <DialogContent>
          <TextField
            select
            fullWidth
            label="Target package"
            size="small"
            sx={{ mt: 1 }}
            value={f.packageId ?? ''}
            onChange={(e) => setF({ ...f, packageId: e.target.value })}
          >
            {onboarded.map((p) => (
              <MenuItem key={p.id} value={p.id}>
                {p.name} {p.version}
              </MenuItem>
            ))}
          </TextField>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDlg(null)}>Cancel</Button>
          <Button
            variant="contained"
            disabled={!f.packageId || busy !== null}
            onClick={() =>
              act(
                'change',
                () =>
                  api.post(`/smo/xnf/instances/${sel.id}/change-package`, {
                    packageId: f.packageId,
                  }),
                'Package changed'
              )
            }
          >
            Change
          </Button>
        </DialogActions>
      </Dialog>
      <Dialog
        open={dlg === 'cells'}
        onClose={() => setDlg(null)}
        maxWidth="sm"
        fullWidth
      >
        <DialogTitle>Deploy cells on {sel?.name}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 1 }}>
            <TextField
              label="Cell identifiers (comma separated, up to 20)"
              helperText="Format: site code and cell number, for example HAN01-101 (5G NR sectors A, B, C = 101, 102, 103)"
              size="small"
              value={f.cells ?? ''}
              onChange={(e) => setF({ ...f, cells: e.target.value })}
              autoFocus
            />
            <TextField
              label="Configuration URL (optional, one per deployment)"
              size="small"
              value={f.configUrl ?? ''}
              onChange={(e) => setF({ ...f, configUrl: e.target.value })}
            />
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDlg(null)}>Cancel</Button>
          <Button
            variant="contained"
            disabled={!f.cells || busy !== null}
            onClick={() =>
              act(
                'cells',
                () =>
                  api.post(`/smo/xnf/instances/${sel.id}/cells/deploy`, {
                    cells: String(f.cells)
                      .split(',')
                      .map((s) => s.trim())
                      .filter(Boolean)
                      .map((cellId) => ({
                        cellId,
                        configUrl: f.configUrl || undefined,
                      })),
                  }),
                'Cells deployed'
              )
            }
          >
            Deploy cells
          </Button>
        </DialogActions>
      </Dialog>
      <Dialog
        open={dlg === 'uncells'}
        onClose={() => setDlg(null)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>Undeploy cells from {sel?.name}</DialogTitle>
        <DialogContent>
          <Typography variant="body2" sx={{ mb: 1.5 }}>
            Deployed:{' '}
            {(sel?.cells ?? []).map((c: any) => c.cellId).join(', ') || 'none'}
          </Typography>
          <TextField
            fullWidth
            label="Cell identifiers to remove"
            size="small"
            value={f.cellIds ?? ''}
            onChange={(e) => setF({ ...f, cellIds: e.target.value })}
            autoFocus
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDlg(null)}>Cancel</Button>
          <Button
            variant="contained"
            color="error"
            disabled={!f.cellIds || busy !== null}
            onClick={() =>
              act(
                'uncells',
                () =>
                  api.post(`/smo/xnf/instances/${sel.id}/cells/undeploy`, {
                    cellIds: String(f.cellIds)
                      .split(',')
                      .map((s) => s.trim())
                      .filter(Boolean),
                  }),
                'Cells removed'
              )
            }
          >
            Undeploy cells
          </Button>
        </DialogActions>
      </Dialog>
      <Dialog
        open={dlg === 'devices'}
        onClose={() => setDlg(null)}
        maxWidth="xs"
        fullWidth
      >
        <DialogTitle>
          Devices of cluster{' '}
          {sel?.cluster?.name ?? sel?.cloudResource?.name ?? sel?.name}
        </DialogTitle>
        <DialogContent>
          {(() => {
            const c =
              sel?.cluster ??
              (clusters.data ?? []).find((x) => x.id === sel?.cloudResourceId);
            return c && c.devices.length ? (
              c.devices.map((d: any) => (
                <Stack
                  key={d.id}
                  direction="row"
                  spacing={1}
                  alignItems="center"
                  sx={{ py: 0.5 }}
                >
                  <Typography variant="body2" sx={{ flex: 1 }}>
                    {d.name}
                  </Typography>
                  <StatusChip status={d.status} />
                </Stack>
              ))
            ) : (
              <Hint>No servers are registered for this cluster.</Hint>
            );
          })()}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDlg(null)}>Close</Button>
        </DialogActions>
      </Dialog>
    </Stack>
  );
}
