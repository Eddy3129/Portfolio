// The letter's sheet and its envelope as surfaces that bend: their shapes are worked out in post.js (`bend`) and written
// into the geometry as they change.
import * as THREE from "three";
import { ROWS } from "./post.js";

const COLS = 7, clamp = THREE.MathUtils.clamp, smooth = THREE.MathUtils.smoothstep;
function grid(rows, cols) {
  const g = new THREE.BufferGeometry(), index = [], uv = [];
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) uv.push(j / (cols - 1), i / (rows - 1));
  for (let i = 0; i < rows - 1; i++) for (let j = 0; j < cols - 1; j++) {
    const a = i * cols + j, b = a + cols;
    index.push(a, a + 1, b, b, a + 1, b + 1);
  }
  g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(rows * cols * 3), 3));
  g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(rows * cols * 3), 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 0.25); // whatever it is bent to
  return g;
}
const changed = (g) => {
  g.attributes.position.needsUpdate = true;
  g.computeVertexNormals();
};

// ---- the sheet: y up it, z off its typed face ----
export function sheetGeometry() {
  const g = grid(ROWS.length, COLS), uv = g.attributes.uv;
  ROWS.forEach((s, i) => { for (let j = 0; j < COLS; j++) uv.setY(i * COLS + j, s / 0.297 + 0.5); });
  return g;
}
export function shapeSheet(g, shape, width, cup) {
  const p = g.attributes.position;
  shape.forEach(([y, z, a], i) => {
    for (let j = 0; j < COLS; j++) {
      const x = (j / (COLS - 1) - 0.5) * 2, off = cup * (x * x - 0.33); // held by its edges it cups between the hands
      p.setXYZ(i * COLS + j, (x * width) / 2, y - Math.sin(a) * off, z + Math.cos(a) * off);
    }
  });
  changed(g);
}

// ---- the envelope: x across, y up off the desk, z from its mouth (-) to its foot (+) ----
export const POCKET = { w: 0.226, d: 0.112, flap: 0.066 };
const P = POCKET;
// how high the front stands at a point: at the lip where it is pinched up, and everywhere over what is in it, which it
// lies on like a cloth, with a slope beyond the letter's edge
export const height = (x, z, { lip, fill, under }) => {
  const u = clamp((z + P.d / 2) / P.d, 0, 1), q = Math.abs(x) / (P.w / 2);
  let over = 0;
  if (under && under.edge > -P.d / 2) {
    const past = z - under.edge, top = under.top + 0.0006 + Math.max(0, -past) * under.rise;
    over = top * (past > 0 ? 1 - smooth(past, 0, Math.max(0.004, Math.min(0.03, P.d / 2 - under.edge))) : 1) * (1 - smooth(Math.abs(x), 0.1062, P.w / 2));
  }
  return Math.max(over, 0.001 + fill * 0.0052 * (1 - q ** 8) * (1 - smooth(u, 0.88, 1)) * smooth(u, -0.2, 0.12) + lip * Math.exp(-u / 0.2) * (1 - 0.9 * Math.abs(x / (P.w / 2) + 0.25) ** 2.2 / 1.63)); // highest toward the hand that holds it
};
const FOOT = 30; // rows from foot to mouth
// columns, close together at the sides where it comes down off the letter
const EDGE = [-0.113, -0.1115, -0.11, -0.108, -0.1062, ...Array.from({ length: 15 }, (_, i) => (i - 7) * 0.0142), 0.1062, 0.108, 0.11, 0.1115, 0.113];
export function frontGeometry() {
  const g = grid(FOOT, 25), uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setX(i, EDGE[i % 25] / P.w + 0.5);
  return g;
}
export function shapeFront(g, env) {
  const p = g.attributes.position;
  for (let i = 0; i < FOOT; i++) for (let j = 0; j < 25; j++) {
    const x = EDGE[j], dip = 0.013 * (1 - Math.abs(x) / (P.w / 2)), z = P.d / 2 - (i / (FOOT - 1)) * (P.d - dip); // rows from the foot up to the mouth, which dips to a shallow V
    p.setXYZ(i * 25 + j, x, height(x, z, env), z);
  }
  changed(g);
}
export const flapGeometry = () => grid(16, 11);
export function shapeFlap(g, env) {
  const p = g.attributes.position, turn = env.flap, k = clamp((turn / Math.PI - 0.6) / 0.4, 0, 1), L = P.flap * 0.8 * (1 - k * k * (3 - 2 * k)) + 0.006;
  let y = 0.0008, z = -P.d / 2;
  for (let i = 0; i < 16; i++) {
    const t = i / 15, half = (P.w / 2) * (1 - t) ** 0.92 + 0.006 * Math.sin(t * Math.PI) + (i === 15 ? 0.003 : 0);
    if (i) for (let n = 0; n < 6; n++) {
      const a = turn * clamp(((i - 1 + (n + 0.5) / 6) * P.flap) / 15 / L, 0, 1), ds = P.flap / 90;
      y += Math.sin(a) * ds;
      z -= Math.cos(a) * ds;
    }
    for (let j = 0; j < 11; j++) {
      const x = (j / 5 - 1) * half;
      // turned down, it lies on the front and takes its shape
      p.setXYZ(i * 11 + j, x, turn > 1.6 && z > -P.d / 2 ? Math.max(y, height(x, z, env) + 0.0009) : y, z);
    }
  }
  changed(g);
}

// ---- their faces ----
function paint(w, h, draw, colour = true) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  if (colour) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
const rnd = (k) => { const x = Math.sin(k * 127.1 + 74.7) * 43758.5453; return x - Math.floor(x); };
// laid fibres, for the bump: what makes paper paper when the light is low across it
export const fibres = () => paint(512, 512, (g, w, h) => {
  g.fillStyle = "#808080";
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 5200; i++) {
    const x = rnd(i) * w, y = rnd(i + 0.31) * h, a = rnd(i + 0.62) * 6.3, l = 4 + rnd(i + 0.9) * 13;
    g.strokeStyle = rnd(i + 0.77) > 0.5 ? "rgba(255,255,255,0.13)" : "rgba(0,0,0,0.13)";
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + 2, y + Math.sin(a) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l);
    g.stroke();
  }
}, false);
// the front: the side flaps and the foot meeting on the diagonals, each edge with its thin shadow
export const frontFace = () => paint(1024, 512, (g, w, h) => {
  g.fillStyle = "#e6d6b8";
  g.fillRect(0, 0, w, h);
  const seam = (pts) => {
    for (const [d, c, lw] of [[5, "rgba(96,72,40,0.22)", 9], [2, "rgba(96,72,40,0.4)", 3], [-1, "rgba(255,246,222,0.7)", 2]]) {
      g.strokeStyle = c;
      g.lineWidth = lw;
      g.beginPath();
      pts.forEach(([x, y], i) => (i ? g.lineTo(x * w, y * h + d) : g.moveTo(x * w, y * h + d)));
      g.stroke();
    }
  };
  seam([[0, 1], [0.44, 0.42], [0.5, 0.37], [0.56, 0.42], [1, 1]]);
});
export const lining = () => paint(512, 512, (g, w, h) => {
  g.fillStyle = "#3c5a63";
  g.fillRect(0, 0, w, h);
  g.strokeStyle = "rgba(226, 214, 186, 0.5)";
  g.lineWidth = 2;
  for (let r = 0; r < 17; r++) for (let c = 0; c < 17; c++) for (const q of [15, 10, 5]) {
    g.beginPath();
    g.arc(c * 32 + (r % 2) * 16, r * 32, q, Math.PI, 0);
    g.stroke();
  }
});
