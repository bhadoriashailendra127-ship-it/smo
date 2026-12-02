import CenterFocusStrong from '@mui/icons-material/CenterFocusStrong';
import Sync from '@mui/icons-material/Sync';
import { Box, IconButton, Stack, Tooltip, Typography } from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { OUTLINES } from '../data/outlines';
import { LAYER_COLOR, LAYER_ORDER, MAP_H, MAP_W, healthColor, project, vendorColor, type CellRow, type SiteRow } from '../lib/aura';
import { brand } from '../theme';
import type { ColorBy } from './NetworkMap';

const TOWN_LABEL_FONT = '600 26px Aptos, "Segoe UI", Calibri, Arial, sans-serif';

function labelSprite(text: string, color: string, scale = 1): THREE.Sprite {
  const c = document.createElement('canvas');
  const ctx = c.getContext('2d')!;
  ctx.font = TOWN_LABEL_FONT;
  const w = Math.ceil(ctx.measureText(text).width) + 20;
  c.width = w; c.height = 42;
  ctx.font = TOWN_LABEL_FONT;
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(255,255,255,0.92)'; ctx.strokeText(text, 10, 22);
  ctx.fillStyle = color; ctx.fillText(text, 10, 22);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, sizeAttenuation: false });
  const s = new THREE.Sprite(mat);
  const hgt = 0.03 * scale;
  s.scale.set((w / 42) * hgt, hgt, 1);
  s.renderOrder = 10;
  return s;
}

const shapesOf = (rings: number[][][]) =>
  rings.map((ring) => {
    const sh = new THREE.Shape();
    ring.forEach(([lon, lat], i) => { const [x, y] = project(lon, lat); if (i === 0) sh.moveTo(x - MAP_W / 2, -(y - MAP_H / 2)); else sh.lineTo(x - MAP_W / 2, -(y - MAP_H / 2)); });
    return sh;
  });

/** Three-dimensional view of the network: extruded country, towers coloured by health, and a layer-by-layer sector stack for the selected site. */
export function Network3D({ sites, cells, selected, onSelect, colorBy = 'health', height = 620 }: { sites: SiteRow[]; cells: CellRow[]; selected?: string | null; onSelect: (code: string) => void; colorBy?: ColorBy; height?: number }) {
  const theme = useTheme();
  const dark = theme.palette.mode === 'dark';
  const host = useRef<HTMLDivElement>(null);
  const api = useRef<{ fit: () => void; setAuto: (v: boolean) => void } | null>(null);
  const [tip, setTip] = useState<{ x: number; y: number; site: SiteRow } | null>(null);
  const [auto, setAuto] = useState(false);
  const stateRef = useRef({ sites, cells, selected, colorBy, onSelect });
  stateRef.current = { sites, cells, selected, colorBy, onSelect };

  const colorOf = (s: SiteRow) => (colorBy === 'health' ? healthColor(s.health) : colorBy === 'vendor' ? vendorColor(s.vendor) : s.type === 'VRAN' ? brand.purple : brand.blue);
  const sitesKey = useMemo(() => sites.map((s) => `${s.code}:${colorOf(s)}`).join(',') + `|${selected ?? ''}|${cells.length}`, [sites, selected, cells, colorBy]); // eslint-disable-line react-hooks/exhaustive-deps

  // scene (built once per mount)
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const w = el.clientWidth || 800, h = el.clientHeight || height;
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.setSize(w, h);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    el.appendChild(renderer.domElement);
    renderer.domElement.style.display = 'block';

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, w / h, 1, 6000);
    camera.position.set(0, 760, 760);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true; controls.dampingFactor = 0.08; controls.maxPolarAngle = Math.PI * 0.48; controls.minDistance = 40; controls.maxDistance = 2600; controls.screenSpacePanning = false;
    controls.autoRotateSpeed = 0.9;

    scene.add(new THREE.HemisphereLight(0xffffff, dark ? 0x2a1d6b : 0xb9c8ff, dark ? 0.85 : 1.05));
    const sun = new THREE.DirectionalLight(0xffffff, dark ? 0.8 : 1.0);
    sun.position.set(-300, 600, 200); scene.add(sun);
    const rim = new THREE.DirectionalLight(0x8c69f0, 0.35); rim.position.set(300, 200, -400); scene.add(rim);

    // ground, neighbours and Vietnam
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(4200, 4200), new THREE.MeshBasicMaterial({ color: dark ? 0x120b33 : 0xe9eefb, transparent: true, opacity: 0.0 }));
    ground.rotation.x = -Math.PI / 2; ground.position.y = -2; scene.add(ground);
    const grid = new THREE.GridHelper(2400, 48, dark ? 0x4b3aa8 : 0xb9c8ff, dark ? 0x2a1d6b : 0xd5def2); (grid.material as THREE.Material).transparent = true; (grid.material as THREE.Material).opacity = 0.55; grid.position.y = -1; scene.add(grid);
    const landGroup = new THREE.Group(); scene.add(landGroup);
    const mkLand = (rings: number[][][], depth: number, color: number, opacity = 1) => {
      const geo = new THREE.ExtrudeGeometry(shapesOf(rings), { depth, bevelEnabled: false, curveSegments: 1 });
      geo.rotateX(-Math.PI / 2);
      const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0.05, transparent: opacity < 1, opacity }));
      const edge = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 25), new THREE.LineBasicMaterial({ color: new THREE.Color(brand.blue), transparent: true, opacity: 0.5 }));
      mesh.add(edge);
      landGroup.add(mesh);
    };
    for (const n of ['Laos', 'Cambodia', 'Thailand', 'China']) if (OUTLINES[n]) mkLand(OUTLINES[n], 2, dark ? 0x241a5c : 0xdfe6f4, 1);
    mkLand(OUTLINES.Vietnam, 7, dark ? 0x4a3aa8 : 0xc4d3f7, 1);

    // towns
    const towns = new Map<string, { lat: number; lon: number }>();
    stateRef.current.sites.forEach((s) => { const t = towns.get(s.town); if (!t) towns.set(s.town, { lat: s.lat, lon: s.lon }); });

    const siteGroup = new THREE.Group(); scene.add(siteGroup);
    const stackGroup = new THREE.Group(); scene.add(stackGroup);
    const labelGroup = new THREE.Group(); scene.add(labelGroup);
    const pickables: THREE.Object3D[] = [];
    const pos = (lon: number, lat: number) => { const [x, y] = project(lon, lat); return new THREE.Vector3(x - MAP_W / 2, 7, y - MAP_H / 2); };

    const disposeGroup = (g: THREE.Group) => {
      g.children.slice().forEach((o) => {
        g.remove(o);
        o.traverse((c) => {
          const m = c as THREE.Mesh;
          m.geometry?.dispose?.();
          const mat = m.material as THREE.Material | THREE.Material[] | undefined;
          (Array.isArray(mat) ? mat : mat ? [mat] : []).forEach((x) => { (x as THREE.SpriteMaterial).map?.dispose?.(); x.dispose(); });
        });
      });
    };

    const rebuild = () => {
      const st = stateRef.current;
      disposeGroup(siteGroup); disposeGroup(stackGroup); disposeGroup(labelGroup); pickables.length = 0;
      const colorFor = (s: SiteRow) => (st.colorBy === 'health' ? healthColor(s.health) : st.colorBy === 'vendor' ? vendorColor(s.vendor) : s.type === 'VRAN' ? brand.purple : brand.blue);
      const byTown = new Map<string, SiteRow[]>();
      st.sites.forEach((s) => byTown.set(s.town, [...(byTown.get(s.town) ?? []), s]));
      byTown.forEach((list, town) => {
        const lat = list.reduce((a, s) => a + s.lat, 0) / list.length, lon = list.reduce((a, s) => a + s.lon, 0) / list.length;
        const sp = labelSprite(town, dark ? '#EEEBFF' : '#17122E'); const p = pos(lon, lat); sp.position.set(p.x + 6, 44, p.z - 2); labelGroup.add(sp);
      });
      for (const s of st.sites) {
        const p = pos(s.lon, s.lat);
        const hgt = 14 + s.cellCount * 1.9;
        const col = new THREE.Color(colorFor(s));
        const isSel = s.code === st.selected;
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(s.type === 'VRAN' ? 2.6 : 1.8, s.type === 'VRAN' ? 3.4 : 2.4, hgt, s.type === 'VRAN' ? 4 : 12), new THREE.MeshStandardMaterial({ color: col, roughness: 0.45, metalness: 0.2, emissive: col, emissiveIntensity: isSel ? 0.6 : s.health === 'DEGRADED' ? 0.45 : 0.12 }));
        pole.position.set(p.x, p.y + hgt / 2, p.z);
        pole.userData.code = s.code; pickables.push(pole);
        const cap = new THREE.Mesh(new THREE.SphereGeometry(isSel ? 4.8 : 3.4, 16, 12), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.5 }));
        cap.position.set(p.x, p.y + hgt + 2, p.z); cap.userData.code = s.code; pickables.push(cap);
        siteGroup.add(pole, cap);
        if (s.health === 'DEGRADED') {
          const ring = new THREE.Mesh(new THREE.RingGeometry(8, 10, 40), new THREE.MeshBasicMaterial({ color: new THREE.Color(brand.red), transparent: true, opacity: 0.6, side: THREE.DoubleSide }));
          ring.rotation.x = -Math.PI / 2; ring.position.set(p.x, p.y + 0.4, p.z); siteGroup.add(ring);
        }
      }
      // layer-by-layer sector stack for the selected site
      const sel = st.sites.find((s) => s.code === st.selected);
      if (sel) {
        const p = pos(sel.lon, sel.lat);
        const cs = st.cells.filter((c) => c.siteCode === sel.code);
        const layers = LAYER_ORDER.filter((l) => cs.some((c) => c.layer === l));
        const base = new THREE.Mesh(new THREE.CylinderGeometry(18, 19, 2, 48), new THREE.MeshStandardMaterial({ color: new THREE.Color(brand.violetDeep), transparent: true, opacity: 0.35 }));
        base.position.set(p.x, p.y + 0.6, p.z); stackGroup.add(base);
        for (const c of cs) {
          const li = layers.indexOf(c.layer);
          const half = (50 * Math.PI) / 360; // 50 degree wedge
          const centre = Math.PI - (c.azimuth * Math.PI) / 180;
          const geo = new THREE.CylinderGeometry(15, 15, 3.8, 20, 1, false, centre - half, half * 2);
          const col = new THREE.Color(LAYER_COLOR[c.layer] ?? brand.blue);
          const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: col, roughness: 0.4, metalness: 0.2, emissive: c.health === 'DEGRADED' ? new THREE.Color(brand.red) : col, emissiveIntensity: c.health === 'DEGRADED' ? 0.55 : 0.12 }));
          m.position.set(p.x, p.y + 6 + li * 5.2, p.z);
          const edge = new THREE.LineSegments(new THREE.EdgesGeometry(geo), new THREE.LineBasicMaterial({ color: new THREE.Color(c.health === 'DEGRADED' ? brand.red : 0xffffff) }));
          m.add(edge); m.userData.cell = c.cellName; stackGroup.add(m);
        }
        const lab = labelSprite(`${sel.name} · ${cs.length} cells`, dark ? '#FFFFFF' : '#411482', 1.1); lab.position.set(p.x, p.y + 6 + layers.length * 5.2 + 12, p.z); stackGroup.add(lab);
      }
    };

    const fit = () => {
      const st = stateRef.current;
      const pts = (st.sites.length ? st.sites : []).map((s) => pos(s.lon, s.lat));
      if (!pts.length) { controls.target.set(0, 0, 0); camera.position.set(0, 820, 780); controls.update(); return; }
      const box = new THREE.Box3().setFromPoints(pts);
      const c = box.getCenter(new THREE.Vector3()); const sz = box.getSize(new THREE.Vector3());
      const span = Math.max(sz.x * 1.1, sz.z * 0.8, 90);
      const dist = Math.min(2200, Math.max(170, span / (2 * Math.tan((camera.fov * Math.PI) / 360)) * 1.15));
      controls.target.copy(c);
      camera.position.set(c.x, c.y + dist * 0.82, c.z + dist * 0.72);
      controls.update();
    };

    rebuild(); fit();
    api.current = { fit, setAuto: (v) => { controls.autoRotate = v; } };
    (el as HTMLDivElement & { __rebuild?: () => void; __fit?: () => void }).__rebuild = rebuild;
    (el as HTMLDivElement & { __rebuild?: () => void; __fit?: () => void }).__fit = fit;

    // interaction
    const ray = new THREE.Raycaster();
    const mouse = new THREE.Vector2();
    let down: { x: number; y: number } | null = null;
    const pick = (e: PointerEvent) => {
      const r = renderer.domElement.getBoundingClientRect();
      mouse.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(mouse, camera);
      const hit = ray.intersectObjects(pickables, false)[0];
      return hit ? String(hit.object.userData.code) : null;
    };
    const onMove = (e: PointerEvent) => {
      const code = pick(e);
      renderer.domElement.style.cursor = code ? 'pointer' : 'grab';
      if (!code) { setTip(null); return; }
      const s = stateRef.current.sites.find((x) => x.code === code);
      const r = el.getBoundingClientRect();
      if (s) setTip({ x: e.clientX - r.left, y: e.clientY - r.top, site: s });
    };
    const onDown = (e: PointerEvent) => { down = { x: e.clientX, y: e.clientY }; };
    const onUp = (e: PointerEvent) => {
      if (!down) return;
      const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5; down = null;
      if (moved) return;
      const code = pick(e); if (code) stateRef.current.onSelect(code);
    };
    renderer.domElement.addEventListener('pointermove', onMove);
    renderer.domElement.addEventListener('pointerdown', onDown);
    renderer.domElement.addEventListener('pointerup', onUp);
    renderer.domElement.addEventListener('pointerleave', () => setTip(null));

    const ro = new ResizeObserver(() => { const W = el.clientWidth, H = el.clientHeight; if (!W || !H) return; renderer.setSize(W, H); camera.aspect = W / H; camera.updateProjectionMatrix(); });
    ro.observe(el);

    let raf = 0;
    const loop = () => { raf = requestAnimationFrame(loop); controls.update(); renderer.render(scene, camera); };
    loop();

    return () => {
      cancelAnimationFrame(raf); ro.disconnect(); controls.dispose();
      renderer.domElement.removeEventListener('pointermove', onMove); renderer.domElement.removeEventListener('pointerdown', onDown); renderer.domElement.removeEventListener('pointerup', onUp);
      disposeGroup(siteGroup); disposeGroup(stackGroup); disposeGroup(labelGroup);
      scene.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose?.(); const mat = m.material as THREE.Material | THREE.Material[] | undefined; (Array.isArray(mat) ? mat : mat ? [mat] : []).forEach((x) => x.dispose()); });
      renderer.dispose(); renderer.domElement.remove(); api.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dark]);

  // refresh towers / stack when filters, selection or colouring change
  useEffect(() => {
    const el = host.current as (HTMLDivElement & { __rebuild?: () => void }) | null;
    el?.__rebuild?.();
  }, [sitesKey]);
  // re-fit only when the set of sites changes (not when the selection does)
  const fitKey = useMemo(() => sites.map((s) => s.code).join(','), [sites]);
  useEffect(() => { (host.current as (HTMLDivElement & { __fit?: () => void }) | null)?.__fit?.(); }, [fitKey]);
  useEffect(() => { api.current?.setAuto(auto); }, [auto]);

  return (
    <Box sx={{ position: 'relative', height, borderRadius: 3, overflow: 'hidden', border: `1px solid ${theme.palette.divider}`, background: dark ? 'linear-gradient(180deg,#0E0A26,#1B1148 70%,#2A1D6B)' : 'linear-gradient(180deg,#F3F6FF 0%,#E8EEFF 55%,#DCE6F0 100%)' }}>
      <div ref={host} style={{ position: 'absolute', inset: 0 }} />
      <Stack sx={{ position: 'absolute', right: 10, top: 10, bgcolor: alpha(theme.palette.background.paper, 0.92), borderRadius: 2, border: `1px solid ${theme.palette.divider}` }}>
        <Tooltip title="Fit to the filtered sites" placement="left"><IconButton size="small" onClick={() => api.current?.fit()} aria-label="Fit"><CenterFocusStrong fontSize="small" /></IconButton></Tooltip>
        <Tooltip title={auto ? 'Stop rotating' : 'Rotate automatically'} placement="left"><IconButton size="small" color={auto ? 'primary' : 'default'} onClick={() => setAuto((v) => !v)} aria-label="Rotate"><Sync fontSize="small" /></IconButton></Tooltip>
      </Stack>
      <Stack spacing={0.5} sx={{ position: 'absolute', left: 10, bottom: 10, p: 1.1, bgcolor: alpha(theme.palette.background.paper, 0.92), borderRadius: 2, border: `1px solid ${theme.palette.divider}` }}>
        <Typography variant="caption" sx={{ fontWeight: 800 }}>3D view</Typography>
        <Typography variant="caption" color="text.secondary">Tower height = number of cells</Typography>
        <Typography variant="caption" color="text.secondary">Square mast = vRAN, round mast = C-RAN</Typography>
        <Typography variant="caption" color="text.secondary">Select a site to open its layer stack</Typography>
        <Stack direction="row" spacing={0.6} flexWrap="wrap" useFlexGap sx={{ maxWidth: 230 }}>
          {LAYER_ORDER.map((l) => <Stack key={l} direction="row" spacing={0.4} alignItems="center"><Box sx={{ width: 9, height: 9, borderRadius: 0.5, bgcolor: (LAYER_COLOR as Record<string, string>)[l] }} /><Typography variant="caption">{l === 'NR' ? '5G NR' : l.slice(1)}</Typography></Stack>)}
        </Stack>
      </Stack>
      <Typography variant="caption" sx={{ position: 'absolute', right: 12, bottom: 8, color: 'text.secondary' }}>Drag to rotate · right-drag to pan · scroll to zoom</Typography>
      {tip && (
        <Box sx={{ position: 'absolute', left: Math.min(tip.x + 14, 9999), top: tip.y + 14, pointerEvents: 'none', px: 1.25, py: 0.75, borderRadius: 2, bgcolor: alpha(theme.palette.background.paper, 0.97), border: `1px solid ${theme.palette.divider}`, boxShadow: theme.shadows[4], zIndex: 3 }}>
          <Typography variant="subtitle2">{tip.site.name}</Typography>
          <Typography variant="caption" color="text.secondary" component="div">{tip.site.town} · {tip.site.state} · {tip.site.cellCount} cells</Typography>
          <Typography variant="caption" component="div">eNodeB {tip.site.eNodeBId} · gNodeB {tip.site.gNodeBId}</Typography>
          <Typography variant="caption" sx={{ color: healthColor(tip.site.health), fontWeight: 700 }}>{tip.site.health}</Typography>
        </Box>
      )}
    </Box>
  );
}

export default Network3D;
