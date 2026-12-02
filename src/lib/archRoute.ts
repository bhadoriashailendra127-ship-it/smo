/**
 * Orthogonal edge router for the architecture diagram.
 * Blocks are obstacles on a 4 px grid; an A* search with a turn penalty and a clearance cost finds lanes through the gaps
 * between the blocks. Edges of the same flow avoid each other, so parallel lines run side by side instead of on top of each other.
 */
 export interface Rect { x: number; y: number; w: number; h: number }
 export interface Pt { x: number; y: number }
 export interface Routed { d: string; pts: Pt[]; badge: Pt; len: number; end: Pt; endDir: Pt }
 
 const CELL = 4;
 type Side = 'top' | 'bottom' | 'left' | 'right';
 const DIRS: Pt[] = [{ x: 0, y: -1 }, { x: 1, y: 0 }, { x: 0, y: 1 }, { x: -1, y: 0 }];
 const SIDE_DIR: Record<Side, number> = { top: 0, right: 1, bottom: 2, left: 3 };
 
 class Heap {
   private a: Array<[number, number]> = [];
   get size() { return this.a.length; }
   push(p: number, v: number) {
     const a = this.a; a.push([p, v]); let i = a.length - 1;
     while (i > 0) { const j = (i - 1) >> 1; if (a[j][0] <= a[i][0]) break; [a[i], a[j]] = [a[j], a[i]]; i = j; }
   }
   pop(): [number, number] {
     const a = this.a; const top = a[0]; const last = a.pop()!;
     if (a.length) {
       a[0] = last; let i = 0;
       for (;;) { const l = 2 * i + 1; const r = l + 1; let m = i; if (l < a.length && a[l][0] < a[m][0]) m = l; if (r < a.length && a[r][0] < a[m][0]) m = r; if (m === i) break; [a[i], a[m]] = [a[m], a[i]]; i = m; }
     }
     return top;
   }
 }
 
 export class Router {
   private cols: number; private rows: number; private blocked: Uint8Array; private clear: Uint8Array;
   private used: Uint8Array;
 
   constructor(private w: number, private h: number, private nodes: Record<string, Rect>, blockers: Rect[]) {
     this.cols = Math.ceil(w / CELL); this.rows = Math.ceil(h / CELL);
     this.blocked = new Uint8Array(this.cols * this.rows); this.clear = new Uint8Array(this.cols * this.rows); this.used = new Uint8Array(this.cols * this.rows);
     const fill = (r: Rect, pad = 0) => {
       const x0 = Math.floor((r.x - pad) / CELL), x1 = Math.ceil((r.x + r.w + pad) / CELL), y0 = Math.floor((r.y - pad) / CELL), y1 = Math.ceil((r.y + r.h + pad) / CELL);
       for (let y = Math.max(0, y0); y < Math.min(this.rows, y1); y++) for (let x = Math.max(0, x0); x < Math.min(this.cols, x1); x++) this.blocked[y * this.cols + x] = 1;
     };
     Object.values(nodes).forEach((r) => fill(r));
     blockers.forEach((r) => fill(r));
     // clearance: distance (in cells, capped at 3) to the nearest blocked cell
     const dist = new Uint8Array(this.blocked.length).fill(9);
     const q: number[] = [];
     for (let i = 0; i < this.blocked.length; i++) if (this.blocked[i]) { dist[i] = 0; q.push(i); }
     for (let head = 0; head < q.length; head++) {
       const i = q[head]; if (dist[i] >= 3) continue;
       const cx = i % this.cols, cy = (i / this.cols) | 0;
       for (const d of DIRS) { const nx = cx + d.x, ny = cy + d.y; if (nx < 0 || ny < 0 || nx >= this.cols || ny >= this.rows) continue; const j = ny * this.cols + nx; if (dist[j] > dist[i] + 1) { dist[j] = dist[i] + 1; q.push(j); } }
     }
     for (let i = 0; i < dist.length; i++) this.clear[i] = dist[i] > 3 ? 3 : dist[i];
   }
 
   resetUsed() { this.used.fill(0); }
 
   private attach(r: Rect): Array<{ side: Side; edge: Pt; c1: number; c2: number }> {
     const out: Array<{ side: Side; edge: Pt; c1: number; c2: number }> = [];
     const cell = (x: number, y: number) => ({ cx: Math.floor(x / CELL), cy: Math.floor(y / CELL) });
     const add = (side: Side, ex: number, ey: number) => {
       const d = DIRS[SIDE_DIR[side]];
       const e = cell(ex + d.x * 2, ey + d.y * 2);
       const c1 = { x: e.cx, y: e.cy }; const c2 = { x: e.cx + d.x, y: e.cy + d.y };
       const idx = (c: { x: number; y: number }) => (c.y >= 0 && c.x >= 0 && c.y < this.rows && c.x < this.cols ? c.y * this.cols + c.x : -1);
       const i1 = idx(c1), i2 = idx(c2);
       if (i1 < 0 || i2 < 0 || this.blocked[i1] || this.blocked[i2]) return;
       out.push({ side, edge: { x: ex, y: ey }, c1: i1, c2: i2 });
     };
     const snapX = (f: number) => Math.round((r.x + r.w * f) / CELL) * CELL;
     const snapY = (f: number) => Math.round((r.y + r.h * f) / CELL) * CELL;
     for (const f of r.w > 200 ? [0.15, 0.3, 0.5, 0.7, 0.85] : [0.25, 0.5, 0.75]) { add('top', snapX(f), r.y); add('bottom', snapX(f), r.y + r.h); }
     for (const f of r.h > 80 ? [0.35, 0.5, 0.65] : [0.5]) { add('left', r.x, snapY(f)); add('right', r.x + r.w, snapY(f)); }
     return out;
   }
 
   route(fromId: string, toId: string): Routed | null {
     const a = this.nodes[fromId], b = this.nodes[toId];
     if (!a || !b) return null;
     const starts = this.attach(a), goals = this.attach(b);
     if (!starts.length || !goals.length) return null;
     const N = this.cols * this.rows;
     const goalMap = new Map<number, (typeof goals)[number]>(); goals.forEach((g) => goalMap.set(g.c2, g));
     const gcells = goals.map((g) => ({ x: g.c2 % this.cols, y: (g.c2 / this.cols) | 0 }));
     const hFn = (x: number, y: number) => { let m = 1e9; for (const g of gcells) { const d = Math.abs(g.x - x) + Math.abs(g.y - y); if (d < m) m = d; } return m; };
     const g = new Float32Array(N * 4).fill(1e9); const prev = new Int32Array(N * 4).fill(-1);
     const heap = new Heap();
     const startOf = new Map<number, (typeof starts)[number]>();
     for (const s of starts) {
       const dir = SIDE_DIR[s.side]; const st = s.c2 * 4 + dir; g[st] = 0; startOf.set(s.c2, s);
       heap.push(hFn(s.c2 % this.cols, (s.c2 / this.cols) | 0), st);
     }
     let found = -1;
     const TURN = 7;
     while (heap.size) {
       const [, st] = heap.pop(); const cell = (st / 4) | 0; const dir = st % 4;
       const cx = cell % this.cols, cy = (cell / this.cols) | 0;
       if (goalMap.has(cell)) {
         const gl = goalMap.get(cell)!; const inward = (SIDE_DIR[gl.side] + 2) % 4;
         if (dir === inward) { found = st; break; }
       }
       for (let nd = 0; nd < 4; nd++) {
         if (nd === (dir + 2) % 4) continue;
         const nx = cx + DIRS[nd].x, ny = cy + DIRS[nd].y;
         if (nx < 0 || ny < 0 || nx >= this.cols || ny >= this.rows) continue;
         const ni = ny * this.cols + nx; if (this.blocked[ni]) continue;
         const c = this.clear[ni];
         const step = 1 + (c === 1 ? 7 : c === 2 ? 3 : c === 3 ? 0.5 : 0) + (this.used[ni] ? 5 : 0) + (nd !== dir ? TURN : 0);
         const ns = ni * 4 + nd; const ng = g[st] + step;
         if (ng < g[ns]) { g[ns] = ng; prev[ns] = st; heap.push(ng + hFn(nx, ny), ns); }
       }
     }
     if (found < 0) return null;
     const cells: number[] = [];
     for (let s = found; s >= 0; s = prev[s]) cells.push((s / 4) | 0);
     cells.reverse();
     const goal = goalMap.get(cells[cells.length - 1])!;
     const start = startOf.get(cells[0])!;
     const centre = (i: number): Pt => ({ x: (i % this.cols) * CELL + CELL / 2, y: ((i / this.cols) | 0) * CELL + CELL / 2 });
     // the polyline starts at the node border, perpendicular to the side
     const sc = centre(start.c2);
     const startPt: Pt = start.side === 'top' || start.side === 'bottom' ? { x: sc.x, y: start.edge.y } : { x: start.edge.x, y: sc.y };
     const gc = centre(goal.c2);
     const endPt: Pt = goal.side === 'top' || goal.side === 'bottom' ? { x: gc.x, y: goal.edge.y } : { x: goal.edge.x, y: gc.y };
     const pts: Pt[] = [startPt, ...cells.map(centre), endPt];
     // collapse collinear points
     const simp: Pt[] = [pts[0]];
     for (let i = 1; i < pts.length - 1; i++) {
       const p = simp[simp.length - 1], c = pts[i], n = pts[i + 1];
       if ((Math.abs(p.x - c.x) < 0.01 && Math.abs(c.x - n.x) < 0.01) || (Math.abs(p.y - c.y) < 0.01 && Math.abs(c.y - n.y) < 0.01)) continue;
       simp.push(c);
     }
     simp.push(pts[pts.length - 1]);
     cells.forEach((c) => { this.used[c] = 1; });
     return this.build(simp);
   }
 
   private build(pts: Pt[]): Routed {
     const R = 9;
     let d = `M ${pts[0].x} ${pts[0].y}`;
     for (let i = 1; i < pts.length - 1; i++) {
       const p = pts[i - 1], c = pts[i], n = pts[i + 1];
       const l1 = Math.hypot(c.x - p.x, c.y - p.y), l2 = Math.hypot(n.x - c.x, n.y - c.y);
       const r = Math.min(R, l1 / 2, l2 / 2);
       const a = { x: c.x - ((c.x - p.x) / l1) * r, y: c.y - ((c.y - p.y) / l1) * r };
       const b = { x: c.x + ((n.x - c.x) / l2) * r, y: c.y + ((n.y - c.y) / l2) * r };
       d += ` L ${a.x} ${a.y} Q ${c.x} ${c.y} ${b.x} ${b.y}`;
     }
     const last = pts[pts.length - 1];
     d += ` L ${last.x} ${last.y}`;
     // badge: centre of the longest straight segment
     let best = 0, bi = 0, total = 0;
     for (let i = 0; i < pts.length - 1; i++) { const l = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y); total += l; if (l > best) { best = l; bi = i; } }
     const a = pts[bi], b = pts[bi + 1];
     const prev = pts[pts.length - 2];
     const dl = Math.hypot(last.x - prev.x, last.y - prev.y) || 1;
     return { d, pts, badge: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, len: total, end: last, endDir: { x: (last.x - prev.x) / dl, y: (last.y - prev.y) / dl } };
   }
 }
 