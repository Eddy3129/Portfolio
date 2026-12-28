// The way from one place to another over the floor plan (lib/centre/ground.js), round the furniture and through the
// doorways: A* over a coarse grid, then pulled straight. `free(x, z)`: whether one can stand there. Null if there is
// no way. Checked by scripts/check-route.mjs.
const CELL = 0.25;
export function routeOver(free, from, to, most = 40000) {
  const known = new Map(), key = (c, r) => c * 4096 + r;
  const open = (c, r) => { const k = key(c, r); if (!known.has(k)) known.set(k, free(from[0] + c * CELL, from[1] + r * CELL)); return known.get(k); };
  const gc = Math.round((to[0] - from[0]) / CELL), gr = Math.round((to[1] - from[1]) / CELL);
  const left = (c, r) => { const a = Math.abs(gc - c), b = Math.abs(gr - r); return Math.max(a, b) + 0.414 * Math.min(a, b); };
  const heap = [[left(0, 0), 0, 0]], cost = new Map([[key(0, 0), 0]]), came = new Map();
  const push = (n) => { let i = heap.push(n) - 1; while (i && heap[(i - 1) >> 1][0] > n[0]) { heap[i] = heap[(i - 1) >> 1]; i = (i - 1) >> 1; } heap[i] = n; };
  const pop = () => {
    const top = heap[0], n = heap.pop();
    if (heap.length) { let i = 0; for (;;) { let k = 2 * i + 1; if (k >= heap.length) break; if (heap[k + 1]?.[0] < heap[k][0]) k++; if (heap[k][0] >= n[0]) break; heap[i] = heap[k]; i = k; } heap[i] = n; }
    return top;
  };
  for (let n = 0; heap.length && n < most; n++) {
    const [, c, r] = pop();
    if (c === gc && r === gr) {
      const cells = [[c, r]];
      for (let k = key(c, r); came.has(k); k = key(...came.get(k))) cells.unshift(came.get(k));
      const pts = cells.map(([a, b]) => [from[0] + a * CELL, from[1] + b * CELL]);
      pts[pts.length - 1] = [...to];
      return pull(pts, free);
    }
    const g = cost.get(key(c, r));
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      if ((!a && !b) || (!(c + a === gc && r + b === gr) && !open(c + a, r + b)) || (a && b && !(open(c + a, r) && open(c, r + b)))) continue;
      const k = key(c + a, r + b), next = g + (a && b ? 1.414 : 1);
      if (next >= (cost.get(k) ?? Infinity)) continue;
      cost.set(k, next);
      came.set(k, [c, r]);
      push([next + left(c + a, r + b), c + a, r + b]);
    }
  }
  return null;
}
// every corner that can be cut without touching anything, cut
function pull(pts, free) {
  const clear = ([ax, az], [bx, bz]) => { const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.1); for (let i = 1; i < n; i++) if (!free(ax + ((bx - ax) * i) / n, az + ((bz - az) * i) / n)) return false; return true; };
  const out = [pts[0]];
  for (let i = 0; i < pts.length - 1; ) { let k = pts.length - 1; while (k > i + 1 && !clear(pts[i], pts[k])) k--; out.push(pts[k]); i = k; }
  return out;
}
// the point `d` metres along a way
export function alongWay(pts, d) {
  for (let i = 1; i < pts.length; i++) {
    const [a, b] = [pts[i - 1], pts[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (d <= l) return [a[0] + ((b[0] - a[0]) * d) / (l || 1), a[1] + ((b[1] - a[1]) * d) / (l || 1)];
    d -= l;
  }
  return pts[pts.length - 1];
}
