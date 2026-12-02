import { Button, Dialog, DialogActions, DialogContent, DialogTitle, MenuItem, Stack, TextField, Tooltip } from '@mui/material';
import { useState } from 'react';
import { api } from '../api/client';
import { useAction, useApi } from '../api/hooks';
import { useAuth } from '../auth/AuthContext';
import { useConfirm } from './ConfirmDialog';
import { JsonEditorDialog } from './JsonViewer';

export interface ActionState { action: string; label: string; allowed: boolean; reason: string }
const DANGER = new Set(['delete', 'undeploy', 'archive', 'deprime', 'stop']);
const COLOR: Record<string, 'primary' | 'success' | 'warning' | 'error' | 'inherit'> = { validate: 'primary', onboard: 'primary', prime: 'primary', deploy: 'success', start: 'success', stop: 'warning', undeploy: 'warning', delete: 'error', archive: 'warning', deprime: 'warning' };

export function ActionBar({ actions, onRun, busy, size = 'small', hide = [] }: { actions: ActionState[]; onRun: (a: string) => void; busy: string | null; size?: 'small' | 'medium'; hide?: string[] }) {
  const { canWrite } = useAuth();
  return (
    <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
      {actions.filter((a) => !hide.includes(a.action)).map((a) => {
        const disabled = !a.allowed || !canWrite || (busy !== null);
        return (
          <Tooltip key={a.action} title={!canWrite ? 'Read-only role' : a.reason} arrow>
            <span>
              <Button size={size} variant={a.allowed ? 'contained' : 'outlined'} color={COLOR[a.action] ?? 'primary'} disabled={disabled} onClick={() => onRun(a.action)} sx={{ opacity: a.allowed ? 1 : 0.7 }}>
                {busy === a.action ? 'Working...' : a.label}
              </Button>
            </span>
          </Tooltip>
        );
      })}
    </Stack>
  );
}

/** Runs a package action against the API (shared by Lifecycle, Catalog and Package detail pages). */
export function usePackageActions(onDone: () => void) {
  const { run, busy } = useAction();
  const confirm = useConfirm();
  const exec = async (id: string, name: string, action: string) => {
    if (DANGER.has(action)) {
      const ok = await confirm({ title: `${action[0].toUpperCase() + action.slice(1)} ${name}?`, body: action === 'delete' ? 'This permanently removes the package record.' : 'You can continue the lifecycle afterwards.', confirmLabel: action[0].toUpperCase() + action.slice(1), danger: action === 'delete' });
      if (!ok) return;
    }
    await run(action, () => (action === 'delete' ? api.del(`/smo/rapp-packages/${id}`) : api.post(`/smo/rapp-packages/${id}/${action}`)), { success: `${name}: ${action} done`, then: onDone });
  };
  return { exec, busy };
}

export function useInstanceActions(onDone: () => void) {
  const { run, busy } = useAction();
  const confirm = useConfirm();
  const [scale, setScale] = useState<{ id: string; name: string; replicas: number } | null>(null);
  const [cfg, setCfg] = useState<{ id: string; name: string; value: unknown } | null>(null);
  const [rollback, setRollback] = useState<{ id: string; name: string; history: any[]; rev: string } | null>(null);

  const exec = async (inst: { id: string; name: string; replicas?: number; runtimeConfig?: any }, action: string) => {
    if (action === 'scale') return setScale({ id: inst.id, name: inst.name, replicas: inst.replicas ?? 1 });
    if (action === 'update-config') return setCfg({ id: inst.id, name: inst.name, value: inst.runtimeConfig?.config ?? {} });
    if (action === 'rollback') return setRollback({ id: inst.id, name: inst.name, history: inst.runtimeConfig?.history ?? [], rev: '' });
    if (DANGER.has(action)) {
      const ok = await confirm({ title: `${action[0].toUpperCase() + action.slice(1)} ${inst.name}?`, body: action === 'delete' ? 'The instance record and its history are removed.' : action === 'undeploy' ? 'Workloads and exposed A1/DME/SME/ACM resources are removed.' : 'Data jobs are paused while stopped.', confirmLabel: action[0].toUpperCase() + action.slice(1), danger: action === 'delete' });
      if (!ok) return;
    }
    await run(action, () => (action === 'delete' ? api.del(`/smo/rapp-instances/${inst.id}`) : api.post(`/smo/rapp-instances/${inst.id}/${action}`)), { success: `${inst.name}: ${action} done`, then: onDone });
  };

  const dialogs = (
    <>
      <Dialog open={!!scale} onClose={() => setScale(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Scale {scale?.name}</DialogTitle>
        <DialogContent><TextField autoFocus type="number" label="Replicas (1-10)" fullWidth sx={{ mt: 1 }} value={scale?.replicas ?? 1} onChange={(e) => setScale((s) => s && { ...s, replicas: Number(e.target.value) })} inputProps={{ min: 1, max: 10 }} /></DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}><Button onClick={() => setScale(null)}>Cancel</Button><Button variant="contained" onClick={async () => { const s = scale!; setScale(null); await run('scale', () => api.post(`/smo/rapp-instances/${s.id}/scale`, { replicas: s.replicas }), { success: `${s.name} scaled to ${s.replicas}`, then: onDone }); }}>Scale</Button></DialogActions>
      </Dialog>
      <JsonEditorDialog open={!!cfg} title={`Runtime configuration - ${cfg?.name ?? ''}`} initial={cfg?.value} onClose={() => setCfg(null)} saveLabel="Apply" onSave={async (v) => { const c = cfg!; await run('update-config', () => api.put(`/smo/rapp-instances/${c.id}/runtime-config`, { config: v, comment: 'Updated from console' }), { success: 'Configuration applied', then: onDone }); }} />
      <Dialog open={!!rollback} onClose={() => setRollback(null)} maxWidth="xs" fullWidth>
        <DialogTitle>Roll back {rollback?.name}</DialogTitle>
        <DialogContent>
          <TextField select label="Target revision" fullWidth sx={{ mt: 1 }} value={rollback?.rev ?? ''} onChange={(e) => setRollback((r) => r && { ...r, rev: e.target.value })} helperText={rollback?.history.length ? 'Choose a revision to restore, or leave it on "Previous revision".' : 'No earlier revisions yet - the instance returns to its base configuration.'}>
            <MenuItem value="">Previous revision</MenuItem>
            {rollback?.history.map((h: any) => <MenuItem key={h.revision} value={String(h.revision)}>Revision {h.revision} · {h.appliedBy ?? ''}</MenuItem>)}
          </TextField>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}><Button onClick={() => setRollback(null)}>Cancel</Button><Button variant="contained" color="warning" onClick={async () => { const r = rollback!; setRollback(null); await run('rollback', () => api.post(`/smo/rapp-instances/${r.id}/rollback`, r.rev ? { revision: Number(r.rev) } : {}), { success: `${r.name} rolled back`, then: onDone }); }}>Roll back</Button></DialogActions>
      </Dialog>
    </>
  );
  return { exec, busy, dialogs };
}

/** Dialog to instantiate a PRIMED package. */
export function CreateInstanceDialog({ open, pkg, onClose, onCreated }: { open: boolean; pkg: { id: string; name: string; displayName: string } | null; onClose: () => void; onCreated: (instanceId: string) => void }) {
  const rics = useApi<any[]>(open ? '/smo/near-rt-rics' : null);
  const { run, busy } = useAction();
  const [name, setName] = useState('');
  const [ric, setRic] = useState('');
  const [cells, setCells] = useState('');
  const [replicas, setReplicas] = useState(1);
  return (
    <Dialog open={open} onClose={onClose} maxWidth="sm" fullWidth>
      <DialogTitle>Instantiate {pkg?.displayName}</DialogTitle>
      <DialogContent>
        <Stack spacing={2} sx={{ mt: 1 }}>
          <TextField label="Instance name" placeholder={`${pkg?.name}-01 (auto)`} value={name} onChange={(e) => setName(e.target.value)} helperText="Lower-case letters, digits and dashes. Leave empty to auto-name." />
          <TextField select label="Target Near-RT RIC" value={ric} onChange={(e) => setRic(e.target.value)}>
            <MenuItem value="">Any (not pinned)</MenuItem>
            {(rics.data ?? []).map((r) => <MenuItem key={r.id} value={r.id}>{r.name}</MenuItem>)}
          </TextField>
          <TextField label="Target cells (comma separated)" value={cells} onChange={(e) => setCells(e.target.value)} placeholder="HAN01-101, HAN01-102" helperText="Scope of the rApp. Leave empty for all cells." />
          <TextField type="number" label="Replicas" value={replicas} onChange={(e) => setReplicas(Number(e.target.value))} inputProps={{ min: 1, max: 10 }} />
        </Stack>
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose}>Cancel</Button>
        <Button variant="contained" disabled={busy !== null} onClick={async () => {
          const body: any = { replicas };
          if (name.trim()) body.name = name.trim();
          if (ric) body.targetNearRtRicId = ric;
          const list = cells.split(',').map((c) => c.trim()).filter(Boolean);
          if (list.length) body.targetScope = { cells: list };
          const r = await run('create', () => api.post<any>(`/smo/rapp-packages/${pkg!.id}/instances`, body), { success: 'Instance created' });
          if (r) { onClose(); onCreated(r.instance.id); }
        }}>Create instance</Button>
      </DialogActions>
    </Dialog>
  );
}
