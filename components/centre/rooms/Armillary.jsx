"use client";

// The armillary sphere (渾儀), after the Ming bronze of 1439 at the old observatory in Beijing. Four dragons coil up
// their posts and carry the horizon ring; a column of clouds stands under the meridian; inside, on the polar axis, the
// rings of the equator and the ecliptic turn with the sky, and within them the double ring that holds the sighting tube
// (窺管). The horizon is inlaid with the twenty-four directions.
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { finish } from "@/lib/centre/lit";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { LIVE } from "@/lib/centre/bake";
import Dipper from "./Dipper";
import { getCentre } from "@/lib/centre/store";
import { block } from "@/lib/centre/timber";
import { reflects } from "@/lib/centre/worn";

const KAI = '"Kaiti TC", "Kaiti SC", "House Kai", "STKaiti", "KaiTi", "Songti TC", "Songti SC", serif';
const { sin, cos, PI, max, min, pow } = Math;
const V = (x, y, z) => new THREE.Vector3(x, y, z), rnd = (k) => { const x = sin(k * 91.7 + 17.3) * 43758.5453; return x - Math.floor(x); };
const join = (...g) => mergeGeometries(g.flat().map((q) => { const n = q.index ? q.toNonIndexed() : q; for (const a of Object.keys(n.attributes)) if (!["position", "normal", "uv"].includes(a)) n.deleteAttribute(a); return n; }));
function paint(w, h, draw, repeat) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return finish(t);
}
// old bronze: brown where hands have been, green where they have not
const bronzeMap = () => paint(512, 512, (g, w) => {
  g.fillStyle = "#8d6a3b";
  g.fillRect(0, 0, w, w);
  for (let i = 0; i < 420; i++) {
    const x = rnd(i) * w, y = rnd(i + 0.31) * w, r = 8 + rnd(i + 0.62) * 54, c = g.createRadialGradient(x, y, 0, x, y, r), v = rnd(i + 0.87);
    c.addColorStop(0, v > 0.62 ? "rgba(74,112,92,0.34)" : v > 0.3 ? "rgba(58,38,20,0.3)" : "rgba(202,152,82,0.26)");
    c.addColorStop(1, "rgba(100,80,50,0)");
    g.fillStyle = c;
    for (const dx of [-w, 0, w]) for (const dy of [-w, 0, w]) g.fillRect(x - r + dx, y - r + dy, 2 * r, 2 * r);
  }
}, [3, 3]);
// a dragon's scales, overlapping, for the bump and for the dark between them
const scales = (dark) => paint(128, 128, (g, w) => {
  g.fillStyle = dark ? "#59503a" : "#000";
  g.fillRect(0, 0, w, w);
  for (let row = 4; row >= -1; row--) for (let i = -1; i < 3; i++) {
    const x = (i + (row % 2 ? 0.5 : 0)) * 64 + 32, y = row * 32 + 20, c = g.createRadialGradient(x, y - 12, 4, x, y - 6, 40);
    c.addColorStop(0, dark ? "#b98d4f" : "#fff");
    c.addColorStop(0.75, dark ? "#8b6a3c" : "#aaa");
    c.addColorStop(1, dark ? "#46402e" : "#222");
    g.fillStyle = c;
    g.beginPath(); g.ellipse(x, y, 33, 38, 0, 0, 7); g.fill();
  }
}, [4, 46]);

// ---- shapes ----
// a tapering limb along points: `r(t)` its thickness, `flat` squashes it, `n` steps round
function limb(pts, r, { steps = 24, n = 10, flat = 1, closed = true } = {}) {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => (p.isVector3 ? p : V(...p))), false, "centripetal"), f = c.computeFrenetFrames(steps, false), pos = [], uv = [], idx = [], p = V(0, 0, 0);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, q = r(t);
    c.getPointAt(t, p);
    for (let k = 0; k <= n; k++) {
      const a = (k / n) * PI * 2, x = cos(a) * q, y = sin(a) * q * flat, N = f.normals[i], B = f.binormals[i];
      pos.push(p.x + N.x * x + B.x * y, p.y + N.y * x + B.y * y, p.z + N.z * x + B.z * y);
      uv.push(k / n, t);
      if (i < steps && k < n) { const a0 = i * (n + 1) + k, b0 = a0 + n + 1; idx.push(a0, a0 + 1, b0, a0 + 1, b0 + 1, b0); }
    }
  }
  if (closed) for (const i of [0, steps]) { const m = pos.length / 3; c.getPointAt(i / steps, p); pos.push(p.x, p.y, p.z); uv.push(0, 0); for (let k = 0; k < n; k++) { const a0 = i * (n + 1) + k; if (i) idx.push(a0, a0 + 1, m); else idx.push(a0 + 1, a0, m); } }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
const taper = (a, b, k = 1) => (t) => a + (b - a) * pow(t, k);
const ball = (r, x, y, z, s = [1, 1, 1]) => new THREE.SphereGeometry(r, 12, 9).scale(...s).translate(x, y, z);
// a scroll of cloud (卷雲): a line that curls up into a ball at its end
const curl = (x, y, z, s, dir = 1, turn = 1.6, plane = 0) => {
  const pts = Array.from({ length: 22 }, (_, i) => { const t = i / 21, a = t * turn * 2 * PI, r = s * (1 - t * 0.86); return V(dir * (cos(a) * r - s), sin(a) * r, 0).applyAxisAngle(V(0, 1, 0), plane).add(V(x, y, z)); });
  return limb(pts, (t) => s * (0.2 + 0.16 * t), { steps: 24, n: 6 });
};
// a ring of square section, `w` deep in and `h` thick, lying flat
const hoop = (r, w, h, seg = 128) => {
  const a = [[r - w, -h / 2], [r, -h / 2], [r, h / 2], [r - w, h / 2]], pts = [];
  for (let i = 0; i < 4; i++) pts.push(a[i], a[(i + 1) % 4]);
  const g = pts.reduce((out, p, i) => (i % 2 ? out : [...out, new THREE.LatheGeometry([p, pts[i + 1]].map((q) => new THREE.Vector2(...q)), seg)]), []);
  return join(...g);
};
const upright = (g) => g.rotateX(PI / 2); // stood on its edge, facing z

const TURNS = 2.25;
// one dragon, its post along y at the middle, its head out to +x under the ring
function dragon() {
  const around = Array.from({ length: 44 }, (_, i) => { const t = i / 43, a = -PI / 2 - 2 * PI * TURNS * (1 - t), r = 0.05 + 0.02 * sin(PI * t); return V(cos(a) * r, 0.17 + 0.7 * t, sin(a) * r); });
  const line = [...around, V(0.045, 0.915, -0.052), V(0.09, 0.965, -0.034), V(0.128, 1.012, -0.012), V(0.156, 1.05, 0)];
  const thick = (t) => 0.007 + 0.027 * pow(min(1, t / 0.45), 0.8) - 0.006 * max(0, (t - 0.8) / 0.2);
  const body = limb(line, thick, { steps: 190, n: 12 });
  const c = new THREE.CatmullRomCurve3(line, false, "centripetal"), parts = [];
  // the crest along its back: outward from the post, a row of flames
  for (let i = 4; i < 62; i++) {
    const t = i / 64, p = c.getPointAt(t), d = c.getTangentAt(t), out = V(p.x, 0, p.z).normalize().lerp(V(-0.6, 0.8, 0), max(0, (t - 0.88) / 0.12)).normalize(), h = thick(t);
    const a = p.clone().addScaledVector(out, h * 0.85), b = a.clone().addScaledVector(out, h * 0.75).addScaledVector(d, -h * 0.9);
    parts.push(limb([a, a.clone().lerp(b, 0.55).addScaledVector(out, h * 0.16), b], taper(h * 0.36, 0.0006), { steps: 5, n: 6, flat: 0.45 }));
  }
  // tail: a tuft of flame
  const tail = c.getPointAt(0);
  for (const [dx, dy, dz] of [[0.05, 0.012, 0.03], [0.055, -0.02, 0.0], [0.03, 0.035, 0.05]]) parts.push(limb([tail, tail.clone().add(V(dx * 0.5, dy + 0.012, dz * 0.5)), tail.clone().add(V(dx, dy, dz))], taper(0.008, 0.0008), { steps: 10, n: 6, flat: 0.5 }));
  // four legs, each with four claws spread on the air or the post
  const leg = (t, side, lift) => {
    const p = c.getPointAt(t), d = c.getTangentAt(t), out = V(p.x, 0, p.z).normalize(), s = d.clone().cross(out).multiplyScalar(side), k = 1.25;
    const knee = p.clone().addScaledVector(out, 0.052 * k).addScaledVector(s, 0.026).addScaledVector(d, -0.02), paw = p.clone().addScaledVector(out, 0.062 * k).addScaledVector(s, 0.06).addScaledVector(V(0, 1, 0), lift);
    parts.push(limb([p, knee, paw], (u) => 0.017 - 0.008 * u, { steps: 14, n: 9 }), ball(0.0115, paw.x, paw.y, paw.z));
    parts.push(limb([knee, knee.clone().addScaledVector(out, 0.03).addScaledVector(d, -0.02), knee.clone().addScaledVector(out, 0.036).addScaledVector(d, -0.05)], taper(0.006, 0.0006), { steps: 8, n: 6, flat: 0.5 }));
    for (let i = 0; i < 4; i++) {
      const a = (i - 1.5) * 0.62, f = V(0, 0, 0).addScaledVector(out, cos(a) * 0.03).addScaledVector(d, sin(a) * 0.03).addScaledVector(s, 0.012), m = paw.clone().add(f);
      parts.push(limb([paw, m.clone().addScaledVector(s, 0.009), m.clone().add(f.multiplyScalar(0.45)).addScaledVector(s, -0.012)], taper(0.0066, 0.0008), { steps: 8, n: 6 }));
    }
  };
  leg(0.36, 1, 0.012); leg(0.44, -1, -0.016); leg(0.7, 1, 0.026); leg(0.79, -1, 0.02);
  // the head, looking out: skull, long muzzle, open jaws, brows, horns like a stag's, ears, a mane swept back, whiskers
  const H = [], at = V(0.156, 1.05, 0);
  H.push(limb([[-0.02, -0.012, 0], [0.02, 0.012, 0], [0.056, 0.012, 0], [0.094, 0.006, 0], [0.122, 0.009, 0]], (t) => (t < 0.32 ? 0.029 + 0.03 * t : 0.0385 - 0.0265 * pow((t - 0.32) / 0.68, 0.7)), { steps: 26, n: 14, flat: 0.98 })); // skull and upper jaw
  H.push(limb([[0.018, -0.022, 0], [0.05, -0.037, 0], [0.084, -0.04, 0], [0.108, -0.03, 0]], (t) => 0.0175 - 0.0085 * t, { steps: 16, n: 10, flat: 1.25 })); // lower jaw, dropped
  H.push(limb([[0.04, -0.018, 0], [0.074, -0.024, 0], [0.104, -0.014, 0], [0.12, -0.02, 0]], taper(0.008, 0.002), { steps: 12, n: 8, flat: 1.5 })); // the tongue
  H.push(ball(0.013, 0.12, 0.018, 0, [1, 0.9, 1.5]));
  for (const s of [-1, 1]) {
    H.push(ball(0.0072, 0.124, 0.024, s * 0.0125), ball(0.0105, 0.05, 0.034, s * 0.026)); // nostril, the eye's socket
    H.push(limb([[0.03, 0.036, s * 0.03], [0.054, 0.051, s * 0.029], [0.078, 0.036, s * 0.022]], (t) => 0.0068 * sin(PI * (0.15 + 0.8 * t)) + 0.001, { steps: 12, n: 7 })); // brow
    H.push(limb([[0.012, 0.036, s * 0.017], [-0.026, 0.066, s * 0.03], [-0.074, 0.082, s * 0.044], [-0.112, 0.104, s * 0.05]], taper(0.0074, 0.0018), { steps: 20, n: 8 })); // horn
    H.push(limb([[-0.04, 0.071, s * 0.034], [-0.05, 0.094, s * 0.044], [-0.074, 0.112, s * 0.05]], taper(0.005, 0.001), { steps: 10, n: 7 })); // its tine
    H.push(limb([[0.004, 0.018, s * 0.036], [-0.02, 0.026, s * 0.058], [-0.05, 0.03, s * 0.066]], (t) => 0.0094 * sin(PI * (0.12 + 0.86 * t)) + 0.0006, { steps: 12, n: 8, flat: 0.45 })); // ear
    for (let i = 0; i < 6; i++) { const a = -0.9 + i * 0.36; H.push(limb([[-0.006, sin(a) * 0.026, s * 0.024], [-0.04, sin(a) * 0.05 + 0.006, s * (0.036 + 0.01 * (i % 2))], [-0.074 - rnd(i) * 0.03, sin(a) * 0.076 + 0.018, s * (0.04 + rnd(i + 9) * 0.02)]], (t) => 0.0078 * (1 - t) + 0.0006, { steps: 10, n: 6, flat: 0.5 })); } // mane
    H.push(limb([[0.112, 0.008, s * 0.014], [0.146, 0.002, s * 0.04], [0.128, -0.03, s * 0.066], [0.15, -0.056, s * 0.078], [0.136, -0.08, s * 0.07]], taper(0.0032, 0.0006), { steps: 26, n: 6 })); // whisker
    for (let i = 0; i < 5; i++) H.push(new THREE.ConeGeometry(0.0026, i ? 0.009 : 0.0165, 6).rotateX(PI).translate(0.106 - i * 0.012, -0.008 - (i ? 0 : 0.003), s * (0.0105 + i * 0.0024)));
    H.push(new THREE.ConeGeometry(0.0028, 0.014, 6).translate(0.099, -0.019, s * 0.0085));
    H.push(limb([[0.05, -0.05, s * 0.007], [0.044, -0.075, s * 0.012], [0.058, -0.096, s * 0.008]], taper(0.005, 0.0006), { steps: 10, n: 6 })); // beard
  }
  const turn = (g) => g.rotateZ(0.12).translate(at.x, at.y, at.z);
  const eyes = [-1, 1].map((s) => turn(ball(0.0066, 0.056, 0.0345, s * 0.0315)));
  // the post it climbs, wrapped in cloud at the foot
  const post = [new THREE.CylinderGeometry(0.02, 0.026, 1.02, 20).translate(0, 0.63, 0), new THREE.CylinderGeometry(0.04, 0.03, 0.03, 24).translate(0, 1.118, 0), new THREE.CylinderGeometry(0.05, 0.05, 0.012, 24).translate(0, 1.129, 0)];
  for (let i = 0; i < 5; i++) { const a = (i / 5) * 2 * PI; post.push(curl(cos(a) * 0.075, 0.155 + (i % 2) * 0.02, sin(a) * 0.075, 0.026, 1, 1.5, -a + PI / 2)); }
  return { body, parts: join(...parts, ...H.map(turn), ...post), eyes: join(...eyes) };
}
// the column of clouds under the meridian
function clouds() {
  const g = [new THREE.LatheGeometry([[0, 0.1], [0.12, 0.1], [0.125, 0.115], [0.095, 0.14], [0.06, 0.18], [0.045, 0.24], [0.052, 0.3], [0.04, 0.35], [0.05, 0.4], [0.062, 0.425], [0, 0.43]].map((p) => new THREE.Vector2(...p)), 48)];
  for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) {
    const a = ((i + j * 0.5) / 6) * 2 * PI, r = 0.098 - j * 0.013, s = 0.03 - j * 0.003;
    g.push(curl(cos(a) * r, 0.16 + j * 0.066, sin(a) * r, s, i % 2 ? 1 : -1, 1.5, -a + PI / 2));
  }
  return join(...g);
}
// the face of a ring, engraved: `inner` is its inside edge over its outside
const DIRECTIONS = [..."子癸丑艮寅甲卯乙辰巽巳丙午丁未坤申庚酉辛戌乾亥壬"];
function engraved(px, inner, words) {
  return paint(px, px, (g, w) => {
    const c = w / 2, R = c, W = R * (1 - inner);
    g.fillStyle = "#7a5b33";
    g.fillRect(0, 0, w, w);
    for (let i = 0; i < 160; i++) { const a = rnd(i) * 7, r = R * (inner + rnd(i + 0.4) * (1 - inner)), q = W * (0.3 + rnd(i + 0.7)), x = c + cos(a) * r, y = c + sin(a) * r, f = g.createRadialGradient(x, y, 0, x, y, q); f.addColorStop(0, rnd(i + 0.9) > 0.5 ? "rgba(66,96,78,0.3)" : "rgba(170,126,66,0.3)"); f.addColorStop(1, "rgba(0,0,0,0)"); g.fillStyle = f; g.fillRect(x - q, y - q, 2 * q, 2 * q); }
    const ring = (r, t, col) => { g.strokeStyle = col; g.lineWidth = t; g.beginPath(); g.arc(c, c, r, 0, 7); g.stroke(); };
    for (const k of words ? [0.03, 0.5, 0.97] : [0.06, 0.94]) { ring(R - W * k, max(1.5, W * 0.022), "#241a0e"); ring(R - W * k - W * 0.02, max(1, W * 0.012), "#c79a54"); }
    // 365¼ degrees, as the old sky had
    for (let d = 0; d < 365; d++) { const a = (d / 365.25) * 2 * PI, big = d % 5 === 0, r0 = words ? R - W * 0.5 : R - W * 0.08, l = W * (big ? 0.2 : 0.11) * (words ? 0.7 : 1.6); g.strokeStyle = big ? "#e0b264" : "#2a1e10"; g.lineWidth = max(1, W * (big ? 0.018 : 0.012)); g.beginPath(); g.moveTo(c + cos(a) * r0, c + sin(a) * r0); g.lineTo(c + cos(a) * (r0 - l), c + sin(a) * (r0 - l)); g.stroke(); }
    if (!words) return;
    g.textAlign = "center";
    g.textBaseline = "middle";
    const word = (t, a, r, size, col) => { g.save(); g.translate(c + cos(a) * r, c + sin(a) * r); g.rotate(a - PI / 2); g.font = `700 ${size}px ${KAI}`; g.fillStyle = "rgba(20,12,4,0.75)"; g.fillText(t, size * 0.03, size * 0.05); g.fillStyle = col; g.fillText(t, 0, 0); g.restore(); };
    DIRECTIONS.forEach((d, i) => word(d, PI / 2 + ((i - 12) / 24) * 2 * PI, R - W * 0.265, W * 0.34, "#d8a857"));
  });
}

const POLE = (PI / 180) * (90 - 39.9), NORTH = 0.42; // the axis set for Beijing, its north a little to one side
const Y0 = 1.15, HORIZON = 0.83, WIDE = 0.17;
export default function Armillary({ x, z }) {
  const sky = useRef(), sight = useRef(), tube = useRef(), spin = useRef(0), seen = useRef(false);
  const m = useMemo(() => {
    const map = bronzeMap(), std = (o, env) => reflects(new THREE.MeshStandardMaterial({ metalness: 0.82, roughness: 0.4, ...o }), env);
    return {
      bronze: std({ map }, 0.55),
      gilt: std({ color: "#a87c38", roughness: 0.42, metalness: 0.9 }, 0.42),
      scales: std({ map: scales(true), bumpMap: scales(false), bumpScale: 1.4, roughness: 0.42 }, 0.6),
      horizon: std({ map: engraved(2048, 1 - WIDE / HORIZON, true), roughness: 0.42, metalness: 0.6 }, 0.35),
      ring: std({ map: engraved(1024, 0.9, false), roughness: 0.42, metalness: 0.6, side: THREE.DoubleSide }, 0.35),
      stone: new THREE.MeshStandardMaterial({ color: "#4a4742", roughness: 0.62 }),
    };
  }, []);
  const g = useMemo(() => {
    const beam = [0, PI / 2].flatMap((r) => [block([1.5, 0.05, 0.15], 0.01).clone().translate(0, 0.095, 0).rotateY(r), block([1.5, 0.018, 0.03], 0.004).clone().translate(0, 0.129, 0.055).rotateY(r), block([1.5, 0.018, 0.03], 0.004).clone().translate(0, 0.129, -0.055).rotateY(r)]); // the water channels that levelled it
    const ends = [0, 1, 2, 3].flatMap((k) => { const a = (k * PI) / 2; return [curl(0.79, 0.1, 0.035, 0.036, 1, 1.5), curl(0.79, 0.1, -0.035, 0.036, 1, 1.5)].map((q) => q.rotateY(a)); });
    // the rings: on edge in pairs, clasped together at the quarters
    const pair = (r, w, h, gap) => [-1, 1].map((s) => upright(hoop(r, w, h)).translate(0, 0, s * gap));
    const clasps = (r, gap, n = 4) => Array.from({ length: n }, (_, i) => new THREE.BoxGeometry(0.05, 0.05, gap * 2 + 0.012).translate(r, 0, 0).rotateZ((i / n) * 2 * PI + PI / n));
    return {
      dragon: dragon(), clouds: clouds(), base: join(...beam, ...ends),
      horizon: join(hoop(HORIZON, WIDE, 0.03)), lip: join(hoop(HORIZON + 0.008, 0.012, 0.042), hoop(HORIZON - WIDE + 0.004, 0.012, 0.042)),
      meridian: join(...pair(0.735, 0.042, 0.011, 0.02), ...clasps(0.715, 0.02)),
      equator: hoop(0.73, 0.03, 0.03),
      inner: join(hoop(0.625, 0.03, 0.02), hoop(0.6, 0.024, 0.016).rotateX(0.41), upright(hoop(0.632, 0.026, 0.016)).rotateY(PI / 2)),
      sight: join(...pair(0.545, 0.032, 0.009, 0.026), ...clasps(0.53, 0.026, 2).map((q) => q.rotateZ(PI / 2)), new THREE.BoxGeometry(0.03, 1.04, 0.008).translate(0, 0, 0.022), new THREE.BoxGeometry(0.03, 1.04, 0.008).translate(0, 0, -0.022)),
      tube: join(new THREE.CylinderGeometry(0.0125, 0.0125, 1.02, 4, 1, true).rotateY(PI / 4), ...[-0.5, -0.25, 0.25, 0.5].map((y) => block([0.026, 0.02, 0.026], 0.003).clone().translate(0, y, 0)), new THREE.CylinderGeometry(0.03, 0.03, 0.034, 28).rotateX(PI / 2)),
      // a lotus bud at either pole
      bud: join(...[1, -1].map((k) => new THREE.LatheGeometry([[0, 0.735], [0.022, 0.738], [0.026, 0.75], [0.016, 0.758], [0.03, 0.772], [0.034, 0.79], [0.027, 0.815], [0.012, 0.838], [0, 0.852]].map((p) => new THREE.Vector2(...p)), 28).rotateX(k > 0 ? 0 : PI))),
    };
  }, []);
  // the sky goes round; the tube follows some star, stops, and finds another
  useFrame(({ clock }, dt) => {
    if (getCentre().here !== "studio" && getCentre().here) return;
    const t = clock.elapsedTime, d = min(dt, 0.05);
    // someone has come up to it: the heavens are spun, and settle
    const at = getCentre().studio === "sphere";
    spin.current = at ? (seen.current ? spin.current * Math.exp(-d / 0.9) : 3.2) : 0;
    seen.current = at;
    sky.current.rotation.y += d * (0.07 + spin.current);
    const k = Math.floor(t / 9), u = min(1, (t % 9) / 3.2), e = u * u * (3 - 2 * u), a = (n) => (rnd(n) - 0.5) * 2.4;
    sight.current.rotation.y = a(k) + (a(k + 1) - a(k)) * e + 0.6;
    tube.current.rotation.z = (a(k + 40) + (a(k + 41) - a(k + 40)) * e) * 0.42 + 0.35;
  });
  return (
    <group position={[x, 0, z]}>
      <mesh geometry={block([1.62, 0.07, 1.62], 0.018)} material={m.stone} position-y={0.05} rotation-y={PI / 4} />
      <group rotation-y={PI / 4}>
        <mesh geometry={g.base} material={m.bronze} />
        {[0, 1, 2, 3].map((k) => (
          <group key={k} rotation-y={(k * PI) / 2}>
            <group position-x={0.66}>
              <mesh geometry={g.dragon.body} material={m.scales} />
              <mesh geometry={g.dragon.parts} material={m.bronze} />
              <mesh geometry={g.dragon.eyes} material={m.gilt} />
            </group>
          </group>
        ))}
      </group>
      <Dipper y={Y0} />
      <mesh geometry={g.clouds} material={m.bronze} />
      <mesh geometry={g.horizon} material={m.bronze} position-y={Y0} />
      <mesh geometry={g.lip} material={m.gilt} position-y={Y0} />
      <mesh material={m.horizon} position-y={Y0 + 0.0162} rotation-x={-PI / 2}><ringGeometry args={[HORIZON - WIDE, HORIZON, 128]} /></mesh>
      <group position-y={Y0} rotation-y={NORTH + PI / 2}>
        <mesh geometry={g.meridian} material={m.bronze} />
        {[-1, 1].map((s) => <mesh key={s} material={m.ring} position-z={s * 0.0262}><ringGeometry args={[0.695, 0.733, 128]} /></mesh>)}
      </group>
      <group position-y={Y0} rotation={[POLE, NORTH, 0, "YXZ"]}>
        <mesh geometry={g.equator} material={m.bronze} />
        <mesh geometry={g.bud} material={m.gilt} />
        <group ref={sky} userData={LIVE}>
          <mesh geometry={g.inner} material={m.gilt} />
          <mesh material={m.ring} position-y={0.0105} rotation-x={-PI / 2}><ringGeometry args={[0.596, 0.624, 96]} /></mesh>
        </group>
        <group ref={sight} userData={LIVE}>
          <mesh geometry={g.sight} material={m.bronze} />
          <group ref={tube}><mesh geometry={g.tube} material={m.gilt} /></group>
        </group>
      </group>
    </group>
  );
}
