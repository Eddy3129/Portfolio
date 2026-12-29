"use client";

// A whole robot, seen from outside: the visitor's own arms and legs (Robot.jsx, Moviegoer.jsx) on a body in a tailored
// coat, with the head that the "turn your head" hint wears (scripts/render-head.py). Every part is fixed to one bone of
// one skinned mesh a material, so a robot is seven draws, and all of them share the one geometry.
// It faces -z in its own frame, its right hand at +x. `pose` puts it where a routine (Staff.jsx) says.
import { useMemo } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { worn } from "@/lib/centre/worn";
import { ANKLE, LEG as MODELLED } from "@/lib/centre/entrance";
import { BONES } from "@/lib/centre/fingers";
import { at as walked } from "@/lib/centre/walk";
import { across, all, bend, bone, cyl, FORE, KNUCKLE, linkAt, M, PALM, palm, put, S, setArm, setFinger, SIDES, UPPER } from "./Robot";
import { FOOT, SHIN, THIGH } from "./Moviegoer";

const NAMES = ["base", "wheel-1", "wheel1", "pelvis", "torso", "neck", "head", "jaw", "eyes", ...SIDES.flatMap((s) => ["upper", "fore", "palm", "thigh", "shin", "foot"].map((n) => n + s)), ...[0, 1, 2].flatMap((k) => Array.from({ length: 10 }, (_, i) => `finger${k}.${i}`))];
const BONE = Object.fromEntries(NAMES.map((n, i) => [n, i]));
const LEG = 0.92, HALF = LEG / 2, SHORT = LEG / MODELLED; // the visitor's legs, a little shorter
export const STAND = 0.99; // the hips' height, standing
const WAIST = 0.12, SHOULDER = [0.2, 0.345], NECK = 0.4, HEAD = 0.565, SKULL = 0.118;
const { sin, cos, abs, sign, PI, min, max } = Math, d = PI / 180;

// ---- sheets: a surface from pt(u, v, k), k shrinking it toward the middle, with an edge turned in all round ----
function sheet(pt, nu, nv, inner = 0.95) {
  const pos = [], idx = [];
  const grid = (f, a, b) => {
    const at = pos.length / 3;
    for (let j = 0; j <= b; j++) for (let i = 0; i <= a; i++) pos.push(...f(i / a, j / b));
    for (let j = 0; j < b; j++) for (let i = 0; i < a; i++) { const p = at + j * (a + 1) + i, q = p + a + 1; idx.push(p, p + 1, q + 1, p, q + 1, q); }
  };
  grid((u, v) => pt(u, v, 1), nu, nv);
  const out = idx.length;
  // the edges, each its own strip so that its corner stays sharp
  const k = (v) => 1 + (inner - 1) * v;
  grid((u, v) => pt(1 - u, 0, k(v)), nu, 1);
  grid((u, v) => pt(u, 1, k(v)), nu, 1);
  grid((u, v) => pt(0, u, k(v)), nv, 1);
  grid((u, v) => pt(1, 1 - u, k(v)), nv, 1);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  // which way round it came out: turn it if it faces in
  const n = g.attributes.normal, p = g.attributes.position;
  let facing = 0;
  for (let i = 0; i < out; i += 3) facing += n.getX(idx[i]) * p.getX(idx[i]) + n.getZ(idx[i]) * p.getZ(idx[i]);
  if (facing < 0) { for (let i = 0; i < idx.length; i += 3) [idx[i], idx[i + 1]] = [idx[i + 1], idx[i]]; g.setIndex(idx); g.computeVertexNormals(); }
  return put(g);
}

// ---- the head, by longitude (0 in front) and latitude ----
const f = (v, e) => abs(v) ** e * sign(v);
function skin(lon, lat, k = 1) {
  const x = f(cos(lat), 0.82) * f(sin(lon), 0.86), y = f(sin(lat), 0.82), z = -f(cos(lat), 0.82) * f(cos(lon), 0.86);
  const chin = 1 - 0.24 * max(0, -y) ** 1.5;
  return [x * 0.8 * chin * k * SKULL, y * k * SKULL, z * 0.95 * (1 - 0.1 * max(0, -y)) * k * SKULL];
}
const plate = (lon, lat, k = 1, n = [20, 14], shape = null) => sheet((u, v, q) => {
  const a = lon[0] + (lon[1] - lon[0]) * u, b = lat[0] + (lat[1] - lat[0]) * v;
  return skin(...(shape ? shape(a, b, u, v) : [a, b]).map((t) => t * d), k * q);
}, ...n);
const visorTop = (a) => 9 + 26 * (1 - 0.42 * min(1, abs(a) / 74) ** 3), visorFoot = (a) => 9 - 28 * (1 - 0.42 * min(1, abs(a) / 74) ** 3);
const LIP = -27, HINGE = [0.04 * SKULL, 0.02 * SKULL], GAPE = 15 * d; // the upper lip's foot; where the jaw turns, in line with the ears; how far
function headParts() {
  const shell = [], side = (s, a, b) => (s > 0 ? [a, b] : [-b, -a]);
  for (const s of SIDES) {
    shell.push(plate(side(s, 1.1, 78), [0, 1], 1, [22, 18], (a, b, u, v) => [a, visorTop(a) * (1 - v) + 87 * v]));
    shell.push(plate(side(s, 80.5, 178.9), [-34, 87], 1, [22, 20]));
    shell.push(plate(side(s, 30, 78), [0, 1], 1, [14, 12], (a, b, u, v) => [a, -52 * (1 - v) + visorFoot(a) * v]));
    shell.push(put(cyl(0.185 * SKULL, 0.185 * SKULL, 0.16 * SKULL, 28), s * 0.8 * SKULL, 0.04 * SKULL, 0.02 * SKULL, 0, 0, PI / 2));
  }
  shell.push(plate([-27.5, 27.5], [LIP, -20], 1, [14, 4])); // the upper lip
  const eye = (s, r, g) => { const [x, y, z] = skin(23 * d * s, 9 * d, 0.998); return put(g, x, y, z, 0, -23 * d * s, 0); };
  return {
    shell: all(...shell),
    frame: all(plate([-180, 180], [-88, 88], 0.945, [36, 24]), ...SIDES.map((s) => put(cyl(0.25 * SKULL, 0.25 * SKULL, 0.1 * SKULL, 28), s * 0.78 * SKULL, 0.04 * SKULL, 0.02 * SKULL, 0, 0, PI / 2))),
    jaw: {
      shell: plate([-27.5, 27.5], [-60, LIP - 1.6], 1, [14, 10]),
      frame: all(...[0, 1, 2].map((i) => { const [, y, z] = skin(0, (-38 - i * 6) * d); return across(0.014 * SKULL, (0.22 - i * 0.03) * SKULL, 0, y, z, 8); })),
    },
    // a warm light in the mouth, seen as it opens
    voice: plate([-16, 16], [LIP - 6.6, LIP - 5.2], 0.955, [10, 1]),
    glass: plate([-74, 74], [0, 1], 0.985, [32, 12], (a, b, u, v) => [a, visorFoot(a) * (1 - v) + visorTop(a) * v]),
    brass: all(...SIDES.map((s) => put(cyl(0.21 * SKULL, 0.21 * SKULL, 0.13 * SKULL, 28), s * 0.8 * SKULL, 0.04 * SKULL, 0.02 * SKULL, 0, 0, PI / 2))),
    eyes: all(...SIDES.flatMap((s) => [eye(s, 1, new THREE.TorusGeometry(0.095 * SKULL, 0.017 * SKULL, 8, 28)), eye(s, 1, new THREE.CircleGeometry(0.034 * SKULL, 16).rotateY(PI))])),
  };
}
const EYE_Y = skin(23 * d, 9 * d)[1];

// ---- the body: [height over the waist, half its width, half its depth], in rounded sections ----
const CHEST = [[-0.01, 0.112, 0.085], [0.06, 0.12, 0.094], [0.16, 0.146, 0.108], [0.26, 0.164, 0.112], [0.32, 0.158, 0.102], [0.365, 0.118, 0.084], [0.395, 0.066, 0.06], [0.405, 0.05, 0.05]];
const SKIRT = [[0.13, 0.121, 0.094], [0.09, 0.132, 0.1], [0.03, 0.161, 0.115], [-0.06, 0.176, 0.13], [-0.15, 0.186, 0.144]];
const through = (list) => { const c = new THREE.CatmullRomCurve3(list.map((p) => new THREE.Vector3(...p)), false, "centripetal"); return (v) => c.getPoint(v); };
const chestAt = through(CHEST), skirtAt = through(SKIRT);
const round = (p, a, grow, k = 1) => [f(sin(a), 0.84) * (p.y + grow) * k, p.x, -f(cos(a), 0.84) * (p.z + grow) * k];
// how far round from the front the coat's edge is, up its height: buttoned below, open in a V over the shirt above
const lapel = (v) => 0.05 + 0.62 * min(1, max(0, (v - 0.34) / 0.5)) ** 1.15;
const along3 = (pt, r, n = 24) => put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: n + 1 }, (_, i) => new THREE.Vector3(...pt(i / n)))), n * 2, r, 6));
function bodyParts() {
  const button = (a, v) => put(new THREE.SphereGeometry(0.0085, 14, 8).scale(1, 1, 0.5), ...round(chestAt(v), a, 0.0135), 0, -a, 0);
  const lapels = SIDES.map((s) => sheet((u, v, k) => { const t = 0.36 + 0.5 * v; return round(chestAt(t), s * (lapel(t) + (0.02 + 0.34 * sin(PI * min(1, v * 0.8 + 0.12)) ** 1.5) * u), 0.0165, k); }, 6, 16, 0.96));
  return {
    torso: {
      shell: sheet((u, v, k) => round(chestAt(v), (u * 2 - 1) * PI, 0, k), 40, 22),
      coat: all(
        sheet((u, v, k) => { const t = v * 0.93, g = lapel(t); return round(chestAt(t), g + (2 * PI - 2 * g) * u, 0.0115, k); }, 48, 24),
        ...SIDES.map((s) => put(new THREE.SphereGeometry(0.056, 28, 18).scale(0.95, 1.02, 1.05), s * 0.188, 0.338, 0))
      ),
      glass: all(...lapels, ...SIDES.map((s) => put(new THREE.ConeGeometry(0.015, 0.036, 4), s * 0.019, 0.372, -0.088, 0, 0, s * PI / 2)), put(new RoundedBoxGeometry(0.013, 0.015, 0.012, 2, 0.003), 0, 0.372, -0.09)), // satin lapels and a bow tie
      brass: all(
        ...SIDES.flatMap((s) => [0.14, 0.26, 0.38].map((v) => button(s * 0.33, v))),
        ...SIDES.map((s) => put(new THREE.TorusGeometry(0.047, 0.0042, 8, 28), s * 0.216, 0.345, 0, 0, PI / 2, 0)),
        put(new RoundedBoxGeometry(0.052, 0.015, 0.004, 2, 0.0015), ...round(chestAt(0.62), -0.62, 0.016), 0, 0.5, 0), // the name plate
        put(new THREE.TorusGeometry(0.045, 0.005, 8, 32), 0, 0.405, 0, PI / 2)
      ),
      frame: all(put(cyl(0.05, 0.075, 0.05, 28), 0, -0.02, 0), across(0.03, 0.4, 0, SHOULDER[1], 0, 20)),
    },
    pelvis: {
      coat: sheet((u, v, k) => { const g = 0.04 + 0.16 * v; return round(skirtAt(v), g + (2 * PI - 2 * g) * u, 0.006, k); }, 48, 12, 0.93),
      frame: all(put(new RoundedBoxGeometry(0.17, 0.12, 0.13, 3, 0.03), 0, 0.02, 0), across(0.045, 0.2, 0, 0, 0, 24)),
      brass: along3((u) => { const g = 0.2; return round(skirtAt(1), g + (2 * PI - 2 * g) * u, 0.0065); }, 0.0028, 40),
    },
    neck: { frame: all(put(cyl(0.034, 0.038, 0.12, 24), 0, 0.04, 0), ...[0, 1, 2].map((i) => put(new THREE.TorusGeometry(0.037, 0.005, 8, 28), 0, 0.02 + i * 0.02, 0, PI / 2))), steel: all(...SIDES.map((s) => put(cyl(0.005, 0.005, 0.1, 10), s * 0.046, 0.04, 0.008))) },
  };
}

// ---- instead of legs: a slim column on an axle between two spoked wheels ----
export const WHEEL = { r: 0.21, x: 0.215 };
const COLUMN = STAND + 0.02 - WHEEL.r; // axle to hips
function rideParts() {
  const { r, x } = WHEEL, turnedUp = (pts, seg = 40) => put(new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(...p)), seg));
  return {
    base: {
      shell: turnedUp([[0.02, -0.105], [0.07, -0.1], [0.112, -0.07], [0.13, -0.01], [0.126, 0.06], [0.1, 0.14], [0.072, 0.22], [0.06, 0.3], [0.056, 0.36], [0.05, 0.365]]),
      frame: all(across(0.042, 0.4, 0, 0, 0, 28), put(cyl(0.036, 0.036, 0.36, 28), 0, 0.46, 0), put(cyl(0.062, 0.062, 0.03, 36), 0, 0.38, 0)),
      steel: put(cyl(0.026, 0.026, COLUMN - 0.4, 24), 0, COLUMN / 2 + 0.2, 0),
      brass: all(...[[0.1305, 0.012], [0.0605, 0.3], [0.037, 0.638]].map(([a, y]) => put(new THREE.TorusGeometry(a, 0.0045, 8, 48), 0, y, 0, PI / 2))),
      lamp: put(new THREE.TorusGeometry(0.1, 0.004, 8, 32, 1.5).rotateZ(PI / 2 - 0.75), 0, 0.142, 0, -PI / 2), // a light across the front
    },
    wheel: {
      frame: all(put(new THREE.TorusGeometry(r - 0.021, 0.021, 14, 64), 0, 0, 0, 0, PI / 2), across(0.03, 0.03, 0, 0, 0, 24)),
      brass: put(new THREE.TorusGeometry(r - 0.044, 0.006, 10, 64), 0, 0, 0, 0, PI / 2),
      steel: all(...Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * 2 * PI, l = r - 0.064; return put(cyl(0.0028, 0.0028, l, 8), (i % 2 ? 1 : -1) * 0.006, cos(a) * (l / 2 + 0.018), sin(a) * (l / 2 + 0.018), a); })),
      shell: across(0.036, 0.024, 0, 0, 0, 32),
    },
    x,
  };
}

const made = {};
function geometry(wheeled) {
  if (made[wheeled]) return made[wheeled];
  const parts = {}; // material: [geometry, ...]
  const add = (name, mat, g) => {
    const own = put(g.clone()), n = own.attributes.position.count, at = new Uint16Array(n * 4), w = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) { at[i * 4] = BONE[name]; w[i * 4] = 1; }
    own.setAttribute("skinIndex", new THREE.BufferAttribute(at, 4));
    own.setAttribute("skinWeight", new THREE.BufferAttribute(w, 4));
    (parts[mat] ??= []).push(own);
  };
  const each = (name, of, as = {}) => Object.entries(of).forEach(([m, g]) => add(name, as[m] ?? m, g));
  const body = bodyParts(), { eyes, jaw, voice, ...head } = headParts();
  for (const n of ["torso", "pelvis", "neck"]) each(n, body[n]);
  each("head", head);
  each("jaw", jaw);
  add("head", "lamp", voice);
  add("eyes", "lamp", eyes);
  const ride = wheeled && rideParts();
  if (ride) each("base", ride.base);
  const sleeve = (part, k) => ({ ...part, shell: part.shell.clone().scale(k, k, 1), ...(part.brass && { brass: part.brass.clone().scale(k, k, 1) }) });
  const fingers = [0, 1, 2].map((k) => bone(k, BONES[1][k]));
  SIDES.forEach((s, side) => {
    each(`upper${s}`, sleeve(UPPER, 1.55), { shell: "coat" });
    each(`fore${s}`, sleeve(FORE, 1.45), { shell: "coat" });
    each(`palm${s}`, palm(s));
    if (wheeled) each(`wheel${s}`, ride.wheel);
    else {
      each(`thigh${s}`, THIGH);
      each(`shin${s}`, SHIN);
      each(`foot${s}`, FOOT, { rubber: "frame" });
    }
    fingers.forEach((g, k) => { for (let n = 0; n < 5; n++) each(`finger${k}.${side * 5 + n}`, g, { skin: "shell", rubber: "frame" }); });
  });
  return (made[wheeled] = Object.fromEntries(Object.entries(parts).map(([m, list]) => [m, mergeGeometries(list)])));
}

const COATS = {};
const coat = (c) => (COATS[c] ??= worn(S(c, 0.62), { print: 0, scratch: 0, grain: 0.2, grime: 0.12, bump: 0.8, env: 0.16 }));
const GLASS = worn(S("#050608", 0.1), { print: 0.12, scratch: 0.05, env: 0.7 });

const v = () => new THREE.Vector3(), Q = new THREE.Quaternion(), R = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, "YXZ"), ONE = new THREE.Vector3(1, 1, 1), UP = new THREE.Vector3(0, 0, 1);
const A = v(), B = v(), C = v(), P = v(), T = new THREE.Matrix4(), hand = new THREE.Matrix4(), back = new THREE.Matrix4();

// How it stands: `hip` [x, y, z]; the trunk's `lean` (forward), `twist` and `sway`; the head's `look` [yaw, pitch, tilt]
// over the shoulders; `eyes`, 1 open to 0 shut; `jaw`, 0 shut to 1 open; `hands` [left, right], each { at, turn: [pitch, yaw, roll] (roll: 0 palm down, -s a quarter turn palm in, on to palm up), tip (a tilt
// in the picture's plane), curl: 0 flat to 1 a fist }; `feet` [{ x, z, y, yaw, lift }] (or, for `lift`, a strider's `pitch` and `rise`), or `wheel` { tilt, spin: [left, right] }
export const rest = () => ({
  hip: [0, STAND, 0], lean: 0, twist: 0, sway: 0, look: [0, 0, 0], eyes: 1, jaw: 0,
  hands: SIDES.map((s) => ({ at: [s * 0.25, 0.83, -0.06], turn: [-1.3, 0, -s * 1.25], tip: 0, curl: 0.45 })),
  feet: SIDES.map((s) => ({ x: s * 0.095, y: 0, z: 0, yaw: -s * 0.1, lift: 0 })),
});
export function pose({ at, rig }, q) {
  const [hx, , hz] = q.hip;
  let hy = q.hip[1];
  if (q.wheel) {
    // the column tips over the axle, and carries the hips with it
    at.base.compose(A.set(0, WHEEL.r, 0), Q.setFromEuler(E.set(-q.wheel.tilt, 0, 0)), ONE);
    SIDES.forEach((s, i) => at[`wheel${s}`].compose(A.set(s * WHEEL.x, WHEEL.r, 0), Q.setFromEuler(E.set(q.wheel.spin[i], 0, 0)), ONE));
  } else for (const n of q.feet) hy = min(hy, n.y + ANKLE + (n.rise ?? 0.05 * n.lift) + Math.sqrt(max(0.1, (LEG - 0.004) ** 2 - (n.x - hx) ** 2 - (n.z - hz) ** 2)));
  at.pelvis.compose(A.set(hx, hy, hz), Q.setFromEuler(q.pelvis ? E.set(...q.pelvis) : E.set(-q.lean * 0.3, q.twist * 0.35, q.sway * 0.5)), ONE);
  if (q.wheel) at.pelvis.copy(at.base).multiply(T.compose(A.set(0, COLUMN, 0), Q.setFromEuler(E.set(-q.lean * 0.3, q.twist * 0.35, q.sway * 0.5)), ONE));
  at.torso.compose(A.set(0, WAIST, 0).applyMatrix4(at.pelvis), Q.setFromEuler(E.set(-q.lean, q.twist, q.sway)), ONE);
  at.neck.copy(at.torso).multiply(T.makeTranslation(0, NECK, 0));
  at.head.copy(at.torso).multiply(T.compose(A.set(0, HEAD, -0.012), Q.setFromEuler(E.set(q.look[1], q.look[0], q.look[2])), ONE));
  at.jaw.copy(at.head).multiply(T.makeTranslation(0, ...HINGE)).multiply(T.makeRotationX(-GAPE * q.jaw)).multiply(T.makeTranslation(0, -HINGE[0], -HINGE[1]));
  at.eyes.copy(at.head).multiply(T.makeTranslation(0, EYE_Y * (1 - q.eyes), 0)).multiply(T.makeScale(1, max(0.06, q.eyes), 1));
  q.hands.forEach((h, side) => {
    const s = SIDES[side];
    Q.setFromEuler(E.set(...h.turn));
    if (h.tip) Q.premultiply(R.setFromAxisAngle(UP, h.tip));
    // no further off than the arm is long
    C.set(s * SHOULDER[0], SHOULDER[1], 0).applyMatrix4(at.torso);
    A.set(...h.at);
    B.set(0, 0, PALM).applyQuaternion(Q).add(A).sub(C);
    const over = B.length() - 0.486;
    if (over > 0) A.addScaledVector(B.normalize(), -over);
    hand.compose(A, Q, ONE);
    back.copy(hand).invert();
    for (let n = 0; n < 5; n++) {
      const K = KNUCKLE[n], thumb = n === 4, c = min(1, h.curl + (thumb ? 0 : n * 0.03));
      B.set(K[0] * s * (thumb ? 1.35 : 1.1 - 0.15 * c), K[1] - 0.004 - (thumb ? 0.024 : 0.05) * c ** 0.8, K[2] - (thumb ? 0.06 : 0.105 - 0.09 * c)).applyMatrix4(hand);
      setFinger(rig, side, n, hand, back, B);
    }
    setArm(rig, side, hand, C, h.pole ? B.set(...h.pole) : B.set(s * (h.out ?? 0.35), -0.85, 0.4)); // elbows hang
    if (q.wheel) return;
    const n = q.feet[side], fx = -sin(n.yaw), fz = -cos(n.yaw);
    A.set(s * 0.095, 0, 0).applyMatrix4(at.pelvis);
    B.set(n.x, n.y + ANKLE + (n.rise ?? 0.055 * n.lift), n.z);
    P.set(s * 0.07 + fx, 0.25, fz); // the knees go the way the feet do
    const knee = C.copy(bend(A, B, P, HALF));
    linkAt(at[`thigh${s}`], A, knee, P, SHORT);
    linkAt(at[`shin${s}`], knee, B, P, SHORT);
    at[`foot${s}`].compose(B, Q.setFromEuler(E.set(n.pitch ?? -0.3 * n.lift, n.yaw, 0)), ONE);
  });
}

// Walking, all but the feet: puts into `q` how the recorded walker (lib/centre/walk.js) held the rest at `u` of the
// stride, `big` (0 to 1) of it. Standing still it leaves `q` as it was
const mix = (a, b, k) => a + (b - a) * k, SH = new THREE.Matrix4(), HP = new THREE.Matrix4();
export function gait(q, u, big) {
  const w = (n) => walked(n, u);
  q.hip = [mix(q.hip[0], w("hipX"), big), mix(q.hip[1], ANKLE + w("hipY"), big), mix(q.hip[2], w("hipZ"), big)];
  q.pelvis = [mix(-q.lean * 0.3, -0.04, big), mix(q.twist * 0.35, w("pelvisYaw"), big), mix(q.sway * 0.5, w("pelvisRoll") * 0.6, big)];
  q.lean = mix(q.lean, 0.055 + w("lean"), big);
  q.twist = mix(q.twist, w("yaw") * 1.15, big);
  q.sway = mix(q.sway, w("roll"), big);
  // the arms swing from wherever the shoulders have got to
  HP.compose(A.set(...q.hip), Q.setFromEuler(E.set(...q.pelvis)), ONE);
  SH.compose(A.set(0, WAIST, 0).applyMatrix4(HP), Q.setFromEuler(E.set(-q.lean, q.twist, q.sway)), ONE);
  q.hands = q.hands.map((h, i) => {
    const s = SIDES[i], v = u + i * 0.5, fore = walked("fore", v);
    C.set(s * SHOULDER[0], SHOULDER[1], 0).applyMatrix4(SH);
    const wrist = [C.x - s * (walked("handX", v) - 0.03), C.y + walked("handY", v), C.z + walked("handZ", v)];
    const to = [wrist[0], wrist[1] + sin(fore) * PALM, wrist[2] - cos(fore) * PALM], turn = [fore, 0, -s * 1.3];
    return { ...h, at: h.at.map((x, n) => mix(x, to[n], big)), turn: h.turn.map((x, n) => mix(x, turn[n], big)), curl: mix(h.curl, 0.42, big), pole: [s * 0.3, -0.5, 0.35 + 0.75 * big] };
  });
}

// a soft shade under the feet: the lamps' own shadows are drawn once and kept, so nothing that moves has one
let shade = null;
function shadeMap() {
  if (shade) return shade;
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d"), r = g.createRadialGradient(64, 64, 4, 64, 64, 63);
  r.addColorStop(0, "rgba(0,0,0,0.62)");
  r.addColorStop(0.45, "rgba(0,0,0,0.3)");
  r.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  return (shade = new THREE.CanvasTexture(c));
}

// a body in a coat of some colour, for `pose` to move: { at, rig } go into `bodyRef`
export function Android({ bodyRef, colour, wheeled = false, children }) {
  const { skeleton, lamp } = useMemo(() => {
    const bones = NAMES.map(() => { const b = new THREE.Bone(); b.matrixAutoUpdate = b.matrixWorldAutoUpdate = false; return b; });
    return { skeleton: new THREE.Skeleton(bones, bones.map(() => new THREE.Matrix4())), lamp: new THREE.MeshBasicMaterial({ color: "#ffb547", toneMapped: false }) };
  }, []);
  const mats = { ...M, coat: coat(colour), glass: GLASS, lamp };
  const hold = (el) => {
    if (!el || bodyRef.current) return;
    // the bones' matrices are kept in the robot's own frame, and the meshes carry the frame about
    const at = Object.fromEntries(NAMES.map((n, i) => [n, skeleton.bones[i].matrixWorld]));
    const parts = Object.fromEntries(NAMES.map((n) => [n, { matrix: at[n] }]));
    const bones = [0, 1, 2].map((k) => [{ setMatrixAt: (i, m) => at[`finger${k}.${i}`].copy(m) }]);
    bodyRef.current = { at, rig: { parts, bones }, el };
    pose(bodyRef.current, rest());
  };
  return (
    <group ref={hold}>
      {Object.entries(geometry(wheeled)).map(([m, g]) => (
        <skinnedMesh key={m} args={[g, mats[m]]} frustumCulled={false} bindMode="detached" raycast={() => null}
          ref={(el) => { if (el && !el.skeleton) el.bind(skeleton, new THREE.Matrix4()); }} />
      ))}
      <mesh position-y={0.034} rotation-x={-PI / 2} raycast={() => null}>
        <planeGeometry args={[0.95, 0.95]} />
        <meshBasicMaterial map={shadeMap()} transparent depthWrite={false} toneMapped={false} />
      </mesh>
      {children}
    </group>
  );
}
