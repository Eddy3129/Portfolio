"use client";

// The study's own building, after a Qing scholar's hall south of the Yangtze: a red-lacquered timber frame on stone
// drums, white limewashed walls between the posts, tall lattice leaves (隔扇) papered from behind, a coffered painted
// ceiling (井口天花) on painted beams (蘇式彩畫), and a round-mouthed screen (圓光罩) in the way to the cinema.
// The wood is all plain geometry; pattern is painted once into canvases and shared.
import { useMemo } from "react";
import * as THREE from "three";
import { finish } from "@/lib/centre/lit";
import { ROOMS } from "@/lib/centre/world";
import { BAKE } from "@/lib/centre/bake";
import { reflects } from "@/lib/centre/worn";

const R = ROOMS.studio, X0 = R.x0 + 0.175, X1 = R.x1 - 0.175, Z0 = R.z0 + 0.175, Z1 = R.z1 - 0.175;
const TOP = 4.6; // the ceiling
const mat = (color, roughness, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
const M = {
  lacquer: reflects(mat("#5c1a13", 0.36), 0.3), // the posts: iron-red lacquer
  wood: mat("#2c1610", 0.8),
  stone: mat("#8f897e", 0.85),
  gold: reflects(mat("#a9853f", 0.4, { metalness: 0.7 }), 0.4),
};
const rnd = (k) => { const x = Math.sin(k * 91.17 + 47.3) * 43758.5453; return x - Math.floor(x); };
function paint(w, h, draw, repeat) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...repeat);
  }
  return finish(t);
}

// ---- pattern ----
// a coffer: gold beading, a malachite ground, a round field of azurite with a lotus seen from above, clouds at the corners
const BLUE = "#27466a", GREEN = "#2f5d4c", GOLD = "#b8934a", RED = "#7a2a1e", CREAM = "#d9c9a0";
function coffer(g, s) {
  g.fillStyle = "#3a1a12";
  g.fillRect(0, 0, s, s);
  g.fillStyle = GREEN;
  g.fillRect(s * 0.07, s * 0.07, s * 0.86, s * 0.86);
  g.strokeStyle = GOLD;
  g.lineWidth = s * 0.012;
  g.strokeRect(s * 0.07, s * 0.07, s * 0.86, s * 0.86);
  g.strokeRect(s * 0.1, s * 0.1, s * 0.8, s * 0.8);
  // corner clouds: three curls each
  for (const [cx, cy, a] of [[0.17, 0.17, 0], [0.83, 0.17, 1], [0.83, 0.83, 2], [0.17, 0.83, 3]]) {
    g.save();
    g.translate(cx * s, cy * s);
    g.rotate((a * Math.PI) / 2);
    for (const [x, y, r] of [[0, 0, 0.045], [0.07, -0.01, 0.03], [-0.01, 0.07, 0.03]]) {
      g.beginPath();
      g.arc(x * s, y * s, r * s, 0, Math.PI * 1.6);
      g.stroke();
    }
    g.restore();
  }
  const disc = (r, fill) => { g.beginPath(); g.arc(s / 2, s / 2, r * s, 0, 7); g.fillStyle = fill; g.fill(); g.stroke(); };
  disc(0.335, RED);
  disc(0.31, BLUE);
  for (const [n, r, len, w, tone] of [[12, 0.13, 0.13, 0.05, "#7f93a2"], [8, 0.07, 0.12, 0.05, CREAM], [6, 0.02, 0.08, 0.036, "#c98f74"]])
    for (let i = 0; i < n; i++) {
      g.save();
      g.translate(s / 2, s / 2);
      g.rotate((i / n) * Math.PI * 2 + n);
      g.beginPath();
      g.moveTo(0, -r * s);
      g.quadraticCurveTo(w * s, -(r + len * 0.45) * s, 0, -(r + len) * s);
      g.quadraticCurveTo(-w * s, -(r + len * 0.45) * s, 0, -r * s);
      g.fillStyle = tone;
      g.fill();
      g.lineWidth = s * 0.005;
      g.stroke();
      g.restore();
    }
  g.lineWidth = s * 0.012;
  disc(0.035, GOLD);
}
// a painted beam: banded ends (箍頭), a key-fret, and in the middle a cloud-edged field with distant hills on it (包袱)
function beamPaint() {
  return paint(2048, 192, (g, w, h) => {
    g.fillStyle = GREEN;
    g.fillRect(0, 0, w, h);
    const band = (x, n, c) => { g.fillStyle = c; g.fillRect(x, 0, n, h); g.fillRect(w - x - n, 0, n, h); };
    band(0, 70, RED); band(70, 10, GOLD); band(80, 60, BLUE); band(140, 10, GOLD); band(330, 8, GOLD); band(338, 50, BLUE); band(388, 8, GOLD);
    g.strokeStyle = GOLD;
    g.lineWidth = 6;
    for (const x0 of [160, w - 330]) for (let i = 0; i < 2; i++) {
      const x = x0 + i * 84 + 4;
      g.beginPath();
      for (const [px, py] of [[0, 150], [0, 42], [66, 42], [66, 122], [24, 122], [24, 76], [44, 76], [44, 98]]) g.lineTo(x + px, py);
      g.stroke();
    }
    for (let i = 0; i < 16; i++) { // scrolling lotus between
      const left = i < 8, x = (left ? 430 : w - 700) + (i % 8) * 36, y = h / 2 + (i % 2 ? 34 : -34);
      g.beginPath();
      g.arc(x, y, 24, i % 2 ? Math.PI : 0, (i % 2 ? Math.PI : 0) + Math.PI * 1.5);
      g.stroke();
    }
    const cloud = (k, c) => { g.beginPath(); for (let i = 0; i <= 14; i++) { const a = (i / 14) * Math.PI * 2; g.ellipse(w / 2 + Math.cos(a) * (270 - k), h / 2 + Math.sin(a) * (92 - k * 0.5), 62 - k * 0.3, 40 - k * 0.3, 0, 0, 7); } g.fillStyle = c; g.fill(); };
    cloud(0, GOLD); cloud(10, RED); cloud(26, GOLD); cloud(34, CREAM);
    for (let k = 0; k < 3; k++) {
      g.fillStyle = `rgba(52, 78, 86, ${0.22 + k * 0.16})`;
      g.beginPath();
      g.moveTo(w / 2 - 260, h);
      for (let x = -260; x <= 260; x += 13) g.lineTo(w / 2 + x, 78 + k * 26 - Math.abs(Math.sin(x * 0.012 * (k + 1.3) + k * 2)) * (52 - k * 12));
      g.lineTo(w / 2 + 260, h);
      g.globalCompositeOperation = "source-atop";
      g.fill();
      g.globalCompositeOperation = "source-over";
    }
  });
}
// a lattice leaf's upper light: a lamp-frame (燈籠錦) of nested rectangles tied by short bars
function latticePaint() {
  return paint(512, 1536, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.strokeStyle = "#2c1610";
    g.lineWidth = 15;
    const cw = w / 2, ch = h / 6;
    for (let r = 0; r < 6; r++) for (let c = 0; c < 2; c++) {
      const x = c * cw, y = r * ch, m = 44;
      g.strokeRect(x + m, y + m, cw - 2 * m, ch - 2 * m);
      g.beginPath();
      for (const [a, b, d, e] of [[0, 0, m, m], [cw, 0, cw - m, m], [0, ch, m, ch - m], [cw, ch, cw - m, ch - m]]) { g.moveTo(x + a, y + (b ? ch / 2 : ch / 2)); g.lineTo(x + d, y + (e < ch / 2 ? ch / 2 : ch / 2)); }
      g.moveTo(x + cw / 2, y); g.lineTo(x + cw / 2, y + m);
      g.moveTo(x + cw / 2, y + ch); g.lineTo(x + cw / 2, y + ch - m);
      g.stroke();
      g.strokeRect(x + cw / 2 - 26, y + ch / 2 - 26, 52, 52);
      g.beginPath();
      g.moveTo(x + cw / 2, y + m); g.lineTo(x + cw / 2, y + ch / 2 - 26); g.moveTo(x + cw / 2, y + ch - m); g.lineTo(x + cw / 2, y + ch / 2 + 26);
      g.moveTo(x + m, y + ch / 2); g.lineTo(x + cw / 2 - 26, y + ch / 2); g.moveTo(x + cw - m, y + ch / 2); g.lineTo(x + cw / 2 + 26, y + ch / 2);
      g.stroke();
    }
    g.lineWidth = 26;
    g.strokeRect(0, 0, w, h);
  });
}
// the paper behind it, lit from outside: fibres, a little uneven, the shadow of bamboo on the other side
function paperPaint(seed) {
  return paint(256, 768, (g, w, h) => {
    const l = g.createLinearGradient(0, 0, 0, h);
    l.addColorStop(0, "#d9b879");
    l.addColorStop(0.45, "#f0d8a2");
    l.addColorStop(1, "#b98f55");
    g.fillStyle = l;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) {
      g.strokeStyle = `rgba(${rnd(i) > 0.5 ? "255,240,205" : "120,84,40"}, 0.08)`;
      g.beginPath();
      const x = rnd(i + seed) * w, y = rnd(i + 9 + seed) * h;
      g.moveTo(x, y);
      g.lineTo(x + (rnd(i + 3) - 0.5) * 50, y + (rnd(i + 5) - 0.5) * 50);
      g.stroke();
    }
    g.filter = "blur(4px)";
    g.fillStyle = g.strokeStyle = "rgba(70, 52, 26, 0.34)";
    for (let s = 0; s < 2; s++) {
      const x = (0.2 + 0.55 * rnd(seed + s * 7)) * w;
      g.lineWidth = 7;
      g.beginPath();
      g.moveTo(x, h);
      g.quadraticCurveTo(x + 14, h * 0.5, x + (rnd(seed + s) - 0.5) * 90, 0);
      g.stroke();
      for (let i = 0; i < 13; i++) {
        const y = rnd(seed + i * 3 + s) * h * 0.85, a = 0.5 + rnd(seed + i) * 1.1, d = i % 2 ? 1 : -1, len = 55 + rnd(i + seed) * 45;
        g.beginPath();
        g.moveTo(x, y);
        g.quadraticCurveTo(x + d * len * 0.6 * Math.cos(a) + 9, y + len * 0.4, x + d * len * Math.cos(a) * 1.2, y + len * Math.sin(a));
        g.quadraticCurveTo(x + d * len * 0.4 * Math.cos(a) - 7, y + len * 0.5, x, y);
        g.fill();
      }
    }
  });
}
// the carved panel at a leaf's foot: a ruyi head in a sunk field
function panelPaint() {
  return paint(256, 384, (g, w, h) => {
    g.fillStyle = "#38190f";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#1d0c07";
    g.lineWidth = 10;
    g.strokeRect(18, 18, w - 36, h - 36);
    for (const [dx, tone, lw] of [[2, "#1a0b06", 12], [0, "#7a4a2c", 7]]) {
      g.strokeStyle = tone;
      g.lineWidth = lw;
      g.beginPath();
      g.moveTo(w / 2 + dx, h * 0.8 + dx);
      g.lineTo(w / 2 + dx, h * 0.52 + dx);
      g.moveTo(w / 2 + dx, h * 0.28 + dx);
      g.bezierCurveTo(w * 0.2, h * 0.2, w * 0.12, h * 0.5, w * 0.34, h * 0.5);
      g.arc(w * 0.35, h * 0.44, 15, 1.5, 5.6);
      g.moveTo(w / 2 + dx, h * 0.28 + dx);
      g.bezierCurveTo(w * 0.8, h * 0.2, w * 0.88, h * 0.5, w * 0.66, h * 0.5);
      g.arc(w * 0.65, h * 0.44, 15, 1.6, 3.9 + Math.PI, true);
      g.moveTo(w * 0.34, h * 0.5);
      g.quadraticCurveTo(w / 2, h * 0.62, w * 0.66, h * 0.5);
      g.stroke();
    }
  });
}
// the round-mouthed screen's lattice: cracked ice, with the mouth cut out of it
const MOUTH = 1.42, SCREEN = { w: 3.26, h: 3.5, y: 1.52 };
function screenPaint() {
  return paint(1536, Math.round((1536 * SCREEN.h) / SCREEN.w), (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.strokeStyle = "#2c1610";
    g.lineWidth = 13;
    const s = 118, n = Math.ceil(w / s) + 1, m = Math.ceil(h / s) + 1, P = (i, j) => [(i + (rnd(i * 13 + j * 7) - 0.5) * 0.75) * s, (j + (rnd(i * 5 + j * 17 + 3) - 0.5) * 0.75) * s];
    for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) {
      const p = P(i, j);
      for (const [di, dj, k] of [[1, 0, 0], [0, 1, 1], [1, 1, 2]]) {
        if (k === 2 && rnd(i * 3 + j * 11) > 0.45) continue;
        const q = P(i + di, j + dj);
        g.beginPath();
        g.moveTo(...p);
        g.lineTo(...q);
        g.stroke();
      }
    }
    g.globalCompositeOperation = "destination-out";
    g.beginPath();
    g.arc(w / 2, h * (1 - SCREEN.y / SCREEN.h), (MOUTH / SCREEN.w) * w, 0, 7);
    g.fill();
  });
}

// ---- carpentry ----
const box = (sx, sy, sz, x, y, z, m, key) => <mesh key={key} material={m} position={[x, y, z]}><boxGeometry args={[sx, sy, sz]} /></mesh>;
const DRUM = new THREE.LatheGeometry([[0, 0], [0.27, 0], [0.27, 0.05], [0.235, 0.07], [0.262, 0.13], [0.265, 0.17], [0.235, 0.235], [0.215, 0.25], [0.2, 0.27], [0, 0.27]].map(([r, y]) => new THREE.Vector2(r, y)), 36);
const SHAFT = new THREE.CylinderGeometry(0.158, 0.17, TOP - 0.27, 32).translate(0, 0.27 + (TOP - 0.27) / 2, 0);
// a carved bracket (雀替) under a beam, running out along +x
const BRACKET = (() => {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.lineTo(0.72, 0);
  s.quadraticCurveTo(0.7, -0.09, 0.56, -0.08);
  s.quadraticCurveTo(0.52, -0.2, 0.36, -0.17);
  s.quadraticCurveTo(0.31, -0.32, 0.15, -0.29);
  s.quadraticCurveTo(0.1, -0.4, 0, -0.42);
  s.closePath();
  const hole = new THREE.Path();
  hole.absarc(0.19, -0.13, 0.055, 0, Math.PI * 2, true);
  s.holes.push(hole);
  return new THREE.ExtrudeGeometry(s, { depth: 0.06, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 2 }).translate(0, 0, -0.03);
})();
const BEAM_X = [-16.5, -11, -5.5], ROW = -1.75, UNDER = 4.0; // the cross beams; the row of standing posts; the beams' underside
// the posts: along the back wall, along the street wall, and a row standing in the room
const BACK = [X0 + 0.2, -14.32, -10.18, -7.62, -2.78, X1 - 0.2].map((x) => [x, Z0 + 0.12]), STREET = [X0 + 0.2, ...BEAM_X, X1 - 0.2].map((x) => [x, Z1 - 0.12]), INNER = BEAM_X.map((x) => [x, ROW]);

const LEAF = { w: 0.66, h: 3.36, sill: 0.17, foot: 0.92 };
function Leaf({ x, z, ry, t }) {
  const { w, h, sill, foot } = LEAF, top = h - foot - 0.14, mid = foot + top / 2 + 0.05;
  return (
    <group position={[x, sill, z]} rotation-y={ry}>
      {[-1, 1].map((s) => box(0.05, h, 0.06, s * (w / 2 - 0.025), h / 2, 0, M.wood, s))}
      {[0.03, foot - 0.16, foot, h - 0.03].map((y) => box(w - 0.1, 0.06, 0.052, 0, y, 0, M.wood, y))}
      <mesh material={t.panel} position={[0, (foot - 0.16) / 2 + 0.015, -0.004]}><planeGeometry args={[w - 0.1, foot - 0.22]} /></mesh>
      <mesh material={M.wood} position={[0, foot - 0.08, -0.004]}><planeGeometry args={[w - 0.1, 0.12]} /></mesh>
      <mesh material={t.paper} position={[0, mid, -0.016]}><planeGeometry args={[w - 0.1, top]} /></mesh>
      <mesh material={t.lattice} position={[0, mid, 0.008]}><planeGeometry args={[w - 0.1, top]} /></mesh>
    </group>
  );
}
// a run of leaves along a wall between a and b, in their frame. `wall`: z of the back or street wall, or x of a side one
function Leaves({ a, b, wall, side = 0, face, t }) {
  const n = Math.floor((b - a - 0.1) / LEAF.w), start = (a + b) / 2 - ((n - 1) * LEAF.w) / 2, len = n * LEAF.w + 0.1, c = (a + b) / 2, top = LEAF.sill + LEAF.h;
  const ry = side ? (face > 0 ? Math.PI / 2 : -Math.PI / 2) : face > 0 ? 0 : Math.PI, put = (u, off) => (side ? [wall + face * off, u] : [u, wall + face * off]);
  const rail = (y, h, d) => { const [x, z] = put(c, d / 2); return box(side ? d : len, h, side ? len : d, x, y, z, M.wood, y); };
  return (
    <group>
      {Array.from({ length: n }, (_, i) => { const [x, z] = put(start + i * LEAF.w, 0.05); return <Leaf key={i} x={x} z={z} ry={ry} t={{ ...t, paper: t.papers[i % t.papers.length] }} />; })}
      {rail(LEAF.sill / 2, LEAF.sill, 0.15)}
      {rail(top + 0.04, 0.09, 0.12)}
    </group>
  );
}

export default function TimberHall() {
  const t = useMemo(() => {
    const cell = 0.92, w = X1 - X0, d = Z1 - Z0;
    const paper = (k) => { const map = paperPaint(k * 31 + 5); return mat("#8a7550", 0.95, { map, emissive: "#ffffff", emissiveMap: map, emissiveIntensity: 0.42 }); };
    const sky = paint(512, 512, (g, s) => coffer(g, s), [Math.round(w / cell), Math.round(d / cell)]), painted = beamPaint();
    return {
      // ceilings face down, away from the lamps in the model; a real one is lit by the floor, so it holds some light
      ceiling: mat("#ffffff", 0.9, { map: sky, emissive: "#ffffff", emissiveMap: sky, emissiveIntensity: 0.16 }),
      beam: mat("#ffffff", 0.7, { map: painted, emissive: "#ffffff", emissiveMap: painted, emissiveIntensity: 0.1 }),
      lattice: mat("#ffffff", 0.5, { map: latticePaint(), alphaTest: 0.5 }),
      panel: mat("#ffffff", 0.5, { map: panelPaint() }),
      papers: [paper(1), paper(2), paper(3)],
      screen: mat("#ffffff", 0.5, { map: screenPaint(), alphaTest: 0.5, side: THREE.DoubleSide }),
    };
  }, []);
  const W = X1 - X0, D = Z1 - Z0, cx = (X0 + X1) / 2, cz = (Z0 + Z1) / 2;
  const door = -12.25, dz = Z0 + 0.13, ring = (from, to, key) => <mesh key={key} material={M.lacquer} position={[door, SCREEN.y, dz]} rotation-z={from}><torusGeometry args={[MOUTH, 0.055, 12, 48, to - from]} /></mesh>;
  const low = Math.asin(0.22 / MOUTH), foot = -Math.asin((SCREEN.y - 0.24) / MOUTH); // the ring in parts, so that what is over head or underfoot is no wall to walk into
  return (
    <group userData={BAKE}>
      <mesh material={t.ceiling} position={[cx, TOP, cz]} rotation-x={Math.PI / 2}><planeGeometry args={[W, D]} /></mesh>
      {/* painted beams across the hall and along it, on red posts with carved brackets */}
      {BEAM_X.map((x) => box(0.3, TOP - UNDER, D, x, (TOP + UNDER) / 2, cz, M.wood, x))}
      {BEAM_X.flatMap((x) => [-1, 1].flatMap((s) => [[Z0, ROW], [ROW, Z1]].map(([a, b]) => (
        <mesh key={`${x}${s}${a}`} material={t.beam} position={[x + s * 0.153, (TOP + UNDER) / 2, (a + b) / 2]} rotation-y={(s * Math.PI) / 2}><planeGeometry args={[b - a, TOP - UNDER - 0.06]} /></mesh>
      ))))}
      {box(W, 0.34, 0.24, cx, TOP - 0.17, ROW, M.wood, "row")}
      {[X0, ...BEAM_X].map((x, i) => [-1, 1].map((s) => {
        const b = [...BEAM_X, X1][i];
        return <mesh key={`${x}${s}`} material={t.beam} position={[(x + b) / 2, TOP - 0.17, ROW + s * 0.123]} rotation-y={s > 0 ? 0 : Math.PI}><planeGeometry args={[b - x, 0.3]} /></mesh>;
      }))}
      {[...BACK, ...STREET, ...INNER].map(([x, z]) => (
        <group key={`${x},${z}`} position={[x, 0, z]}>
          <mesh geometry={DRUM} material={M.stone} />
          <mesh geometry={SHAFT} material={M.lacquer} />
          <mesh material={M.gold} position-y={0.31} rotation-x={Math.PI / 2}><torusGeometry args={[0.17, 0.011, 8, 32]} /></mesh>
        </group>
      ))}
      {INNER.map(([x, z]) => (
        <group key={x} position={[x, 0, z]}>
          {[0, Math.PI].map((r) => <mesh key={r} geometry={BRACKET} material={M.lacquer} position-y={TOP - 0.34} rotation-y={r} />)}
          {[Math.PI / 2, -Math.PI / 2].map((r) => <mesh key={r} geometry={BRACKET} material={M.lacquer} position-y={UNDER} rotation-y={r} />)}
        </group>
      ))}
      {STREET.slice(1, -1).map(([x, z]) => <mesh key={x} geometry={BRACKET} material={M.lacquer} position={[x, UNDER, z]} rotation-y={Math.PI / 2} />)}

      {/* lattice leaves, papered: the length of the wall to reception, either side of the shelves, along the street */}
      <Leaves a={-11.2} b={-4.15} wall={X1} side={1} face={-1} t={t} />
      <Leaves a={-0.35} b={3.3} wall={X1} side={1} face={-1} t={t} />
      <Leaves a={-11.2} b={-6.25} wall={X0} side={1} face={1} t={t} />
      <Leaves a={-2.1} b={3.3} wall={X0} side={1} face={1} t={t} />
      <Leaves a={-16.2} b={-13.4} wall={Z1} face={-1} t={t} />
      <Leaves a={-10.7} b={-6.9} wall={Z1} face={-1} t={t} />

      {/* the round mouth to the cinema */}
      <mesh material={t.screen} position={[door, SCREEN.h / 2 + 0.01, dz]}><planeGeometry args={[SCREEN.w, SCREEN.h]} /></mesh>
      {ring(low, Math.PI - low, "over")}
      {ring(foot, low, "right")}
      {ring(Math.PI - low, Math.PI - foot, "left")}
      {ring(Math.PI - foot, 2 * Math.PI + foot, "under")}
    </group>
  );
}
