"use client";

// The people of reception, all robots. The receptionist stands at the counter: writes in the ledger while nobody
// needs anything, looks up and waves when you come in, follows you with the eyes, and points the way when asked. A
// guest reads the paper in the lounge. What they say is in lib/centre/crowd.js, and is shown by components/centre/Talk.jsx.
import { useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { LIVE } from "@/lib/centre/bake";
import { crowd, mouth } from "@/lib/centre/crowd";
import { getCentre, setCentre } from "@/lib/centre/store";
import { DESK, ROOMS } from "@/lib/centre/world";
import { SFX } from "@/lib/sfx";
import { Android, pose, rest, STAND } from "./Android";

const { sin, cos, min, max, abs, PI, hypot, atan2 } = Math;
const clamp = (x, a = 0, b = 1) => min(b, max(a, x)), mix = (a, b, k) => a + (b - a) * k, S = (a, b, t) => { const x = clamp((t - a) / (b - a)); return x * x * (3 - 2 * x); };
const wrap = (a) => atan2(sin(a), cos(a));
const COUNTER = DESK.counter.top + 0.03; // its marble

// numbers drawn to others as by a damped spring: they gather speed and settle, where plain easing sets off with a jerk.
// `slow`: about how far behind they run, in seconds
function spring(x, to, dt, slow) {
  const w = 2 / slow, v = (x.v ??= x.map(() => 0));
  for (let n = Math.ceil(dt * w * 2), i = 0, h = dt / n; i < n; i++) to.forEach((t, k) => { v[k] += (w * w * (t - x[k]) - 2 * w * v[k]) * h; x[k] += v[k] * h; });
}
// a whole pose drawn toward another: the hands by springs, the rest more simply
export function ease(q, to, dt, slow = 0.16) {
  const k = 1 - Math.exp(-dt / slow), quick = 1 - Math.exp(-dt / 0.11);
  const list = (a, b, r) => b.forEach((v, i) => { a[i] += (v - a[i]) * r; });
  list(q.hip, to.hip, k);
  for (const n of ["lean", "twist", "sway"]) q[n] += (to[n] - q[n]) * k;
  list(q.look, to.look, quick);
  q.eyes = to.eyes;
  q.jaw += (to.jaw - q.jaw) * (1 - Math.exp(-dt / (to.jaw > q.jaw ? 0.03 : 0.06))); // opens quicker than it shuts
  q.pelvis = to.pelvis;
  q.hands.forEach((h, i) => { const t = to.hands[i]; spring(h.at, t.at, dt, slow); spring(h.turn, t.turn, dt, slow); spring((h.more ??= [h.tip, h.curl]), [t.tip, t.curl], dt, slow); [h.tip, h.curl] = h.more; h.out = t.out; h.pole = t.pole; });
  q.feet = to.feet;
}
// eyes that blink now and then
export const blink = (t, seed) => { const u = (t + seed * 1.7) % (3.7 + seed * 0.6); return u < 0.16 ? abs(u - 0.08) / 0.08 : 1; };
const talking = (who) => getCentre().talk?.who === who;
export const jawOf = (who) => (mouth.who === who ? mouth.open : 0);
// the head's turn toward a point of the room, for a body at x, z turned `yaw`; the neck goes only so far
export function lookAt(x, z, yaw, to, y = 1.6, eye = 1.64) {
  const dx = to[0] - x, dz = to[1] - z;
  return [clamp(wrap(atan2(-dx, -dz) - yaw), -1.15, 1.15), clamp(atan2(y - eye, hypot(dx, dz)), -0.7, 0.35), 0];
}

// where the visitor is, if they are in this room and not in the air on the way
const you = { x: 0, z: 0, in: false, y: 1.6 };

function Receptionist({ reduced }) {
  const body = useRef(null), pen = useRef(), q = useRef(rest()), m = useRef({ hi: -9, seen: false, last: 0, pace: 0.27 });
  const X = crowd.reception.x, Z = crowd.reception.z;
  useFrame(({ clock }, dtRaw) => {
    const b = body.current;
    if (!b || b.el.children[0].layers.mask === 0) return;
    const t = clock.elapsedTime, dt = min(dtRaw, 0.05), s = m.current, { talk, desk } = getCentre();
    const far = hypot(you.x - X, you.z - Z), near = you.in && far < 8, chat = talk?.who === "reception";
    // someone new: up from the ledger, and a wave
    if (near && !s.seen) { s.seen = true; s.hi = t + 0.7; }
    if (!near && !you.in) s.seen = false;
    const wave = S(0, 0.6, t - s.hi) * (1 - S(2.4, 3.1, t - s.hi)), point = chat && talk.to ? talk.to : null;
    if (chat || wave > 0) s.last = t;
    const busy = !chat && desk !== "posted" && t - s.last > 4.5 && far > 2.6; // back to the ledger, with a glance up now and then
    const glance = busy && near && t % 8.5 < 1.9;
    const to = rest(), breath = reduced ? 0 : sin(t * 1.5);
    to.hip = [reduced ? 0 : sin(t * 0.37) * 0.012, STAND + breath * 0.0025, 0];
    to.lean = busy ? 0.2 : 0.07 + breath * 0.006;
    to.sway = reduced ? 0 : sin(t * 0.37) * 0.012;
    // the hands on the marble; the right one writes
    to.hands = [
      { at: [-0.19, COUNTER + 0.024, -0.36], turn: [0, -0.35, 0], tip: 0, curl: 0.3 },
      { at: [0.19, COUNTER + 0.024, -0.36], turn: [0, 0.35, 0], tip: 0, curl: 0.3 + (reduced ? 0 : 0.12 * max(0, sin(t * 9)) * S(0.7, 1, sin(t * 0.6))) }, // a drum of the fingers
    ];
    if (busy) {
      const line = (t * 0.32) % 1, stop = S(0.86, 1, line);
      to.hands[1] = { at: [mix(0.0, 0.1, line - stop * line) + sin(t * 17) * 0.0025, COUNTER + 0.042 + stop * 0.018, -0.33 + sin(t * 23) * 0.002 + (Math.floor(t * 0.32) % 5) * 0.012], turn: [-0.3, 0.45, -0.7], tip: 0, curl: 0.72 };
      to.hands[0].at = [-0.14, COUNTER + 0.024, -0.35];
    }
    if (wave > 0) {
      const w = to.hands[1], tip = reduced ? 0 : -0.1 + sin((t - s.hi) * 8) * 0.32;
      w.at = w.at.map((v, i) => mix(v, [0.33 - sin(tip) * 0.24, 1.63, -0.22][i], wave));
      w.turn = [mix(w.turn[0], PI / 2 - 0.12, wave), mix(w.turn[1], 0, wave), 0];
      w.tip = tip * wave;
      w.curl = mix(w.curl, 0.05, wave);
    }
    // she faces the room (+z): the way there, in her own frame
    if (point) {
      const dx = X - point[0], dz = Z - point[1], a = atan2(dx, -dz), side = dx > 0 ? 1 : 0, sgn = side ? 1 : -1, reach = clamp(a, -1.75, 1.75);
      to.twist = -clamp(a, -1, 1) * 0.35;
      to.hands[side] = { at: [sgn * 0.2 + sin(reach) * 0.42, 1.27, -cos(reach) * 0.42], turn: [0.1, -reach, -sgn * 2.2], tip: 0, curl: 0.12 };
    }
    const watch = chat || wave > 0 || glance || (near && !busy);
    to.look = point && t % 3 < 1.1 ? lookAt(X, Z, PI, point) : watch ? lookAt(X, Z, PI, [you.x, you.z], you.y) : busy ? [-0.06 + sin(t * 0.8) * 0.05, -0.55, 0] : [sin(t * 0.3) * 0.5, -0.05, 0];
    to.look[0] -= q.current.twist;
    to.look[1] += to.lean;
    if (chat && !reduced) { to.look[1] += sin(t * 5.2) * 0.022; to.look[2] = 0.05 * sin(t * 0.9); }
    if (wave > 0) to.look[2] = 0.09 * wave;
    to.eyes = blink(t, 1);
    to.jaw = jawOf("reception");
    // large gestures take their time; the pen and the wave have to keep up
    s.pace += ((wave > 0.9 ? 0.1 : busy && t - s.last > 5.6 ? 0.09 : 0.27) - s.pace) * (1 - Math.exp(-dt / 0.25));
    ease(q.current, to, dt, s.pace);
    pose(b, q.current);
    pen.current.visible = busy;
    pen.current.matrix.copy(b.at.palm1);
  });
  return (
    <group position={[X, 0, Z]} rotation-y={PI}>
      <Android bodyRef={body} colour="#1d3a30">
        <group ref={pen} matrixAutoUpdate={false} visible={false}>
          <mesh position={[-0.024, -0.03, -0.036]} rotation={[-0.75, 0, 0.35]} raycast={() => null}><cylinderGeometry args={[0.0042, 0.003, 0.135, 12]} /><meshStandardMaterial color="#17130f" roughness={0.25} /></mesh>
        </group>
      </Android>
    </group>
  );
}

// the paper the guest reads: the house's own, two leaves; the small print is only rules
function paperMap(front) {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 720;
  const g = c.getContext("2d");
  g.fillStyle = "#d9d0ba";
  g.fillRect(0, 0, 512, 720);
  g.fillStyle = "#1d1a16";
  g.textAlign = "center";
  let y = 40;
  if (front) {
    g.font = "700 45px Baskerville, Georgia, serif";
    g.fillText("The Centre Times", 256, 66);
    g.fillRect(28, 88, 456, 3);
    g.fillRect(28, 95, 456, 1);
    g.font = "700 34px Baskerville, Georgia, serif";
    g.fillText("NOW SHOWING", 256, 140);
    g.font = "italic 24px Baskerville, Georgia, serif";
    g.fillText("Cinema · Museum · Study Room", 256, 174);
    y = 200;
  }
  g.fillStyle = "rgba(40,34,28,0.5)";
  for (let col = 0; col < 3; col++) for (let k = 0; y + k * 11 < 690; k++) {
    if ((k * 7 + col * 5) % 17 === 0) continue;
    if (!front && col === 1 && k > 8 && k < 26) continue;
    g.fillRect(30 + col * 156, y + k * 11, (k * 7 + col * 5) % 17 === 16 ? 80 : 138, 3.6);
  }
  if (!front) { g.fillStyle = "#8f866f"; g.fillRect(186, y + 98, 138, 180); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
// a leaf of it, hinged at the fold, bowed a little as held paper is
function leaf(s, outside = false) {
  const g = new THREE.PlaneGeometry(0.29, 0.41, 10, 1).translate(s * 0.145, 0, 0), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, sin((abs(p.getX(i)) / 0.29) * PI) * 0.022);
  if (outside) for (let i = 0, uv = g.attributes.uv; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i)); // read from the other side
  g.computeVertexNormals();
  return g;
}
const FOLD = 0.42; // how far each half of it is folded toward the reader
function Guest({ reduced }) {
  const body = useRef(null), news = useRef(), page = useRef(), q = useRef(rest());
  const { x: X, z: Z } = crowd.guest;
  const paper = useMemo(() => {
    const inner = paperMap(false), m = (map, side) => new THREE.MeshStandardMaterial({ map, roughness: 0.95, side });
    return { page: m(inner, THREE.DoubleSide), front: m(paperMap(true), THREE.BackSide), back: m(inner, THREE.BackSide), inside: m(inner, THREE.FrontSide), left: leaf(-1), right: leaf(1), leftOut: leaf(-1, true), rightOut: leaf(1, true) };
  }, []);
  useFrame(({ clock }, dtRaw) => {
    const b = body.current;
    if (!b || b.el.children[0].layers.mask === 0) return;
    const t = clock.elapsedTime, dt = min(dtRaw, 0.05), chat = talking("guest"), far = hypot(you.x - X, you.z - Z);
    const up = chat || (you.in && far < 3.1 && you.z > Z + 0.3 && t % 14 < 9), down = (q.current.low ?? 0) + ((up ? 1 : 0) - (q.current.low ?? 0)) * (1 - Math.exp(-dt / 0.3));
    q.current.low = down;
    const turn = reduced ? 0 : S(0, 1.3, (t % 17) - 4), turning = turn > 0 && turn < 1;
    if (turning && !q.current.heard && far < 4 && you.in && SFX.ready) SFX.play("page");
    q.current.heard = turning;
    const to = rest();
    to.hip = [0, 0.605 + sin(t * 1.4) * 0.0015, 0.02];
    to.lean = -0.13 + down * 0.05;
    // one ankle over the other
    to.feet = [{ x: -0.1, y: 0, z: -0.5, yaw: 0.08, lift: 0 }, { x: 0.12, y: 0, z: -0.56 , yaw: -0.16, lift: reduced ? 0 : 0.25 * max(0, sin(t * 2.6)) * S(0.2, 0.6, sin(t * 0.31)) }]; // the foot taps, now and then
    // the paper is held by its two outer edges, which come toward the reader; to turn a page the right hand takes its
    // edge over to the other side, lets go, and comes back
    const y = mix(1.1, 0.95, down), z = mix(-0.4, -0.38, down), tilt = -mix(0.2, 0.62, down), side = turning ? mix(FOLD, PI - FOLD, turn) : FOLD;
    news.current.position.set(0, y, z);
    news.current.rotation.x = tilt;
    page.current.rotation.y = -side;
    page.current.visible = turning;
    const back = S(0.62, 1, turn) * (turning ? 1 : 0), over = mix(turning ? min(side, 1.9) : FOLD, FOLD, back);
    to.hands = to.hands.map((h, i) => {
      const s = i ? 1 : -1, a = i ? over : FOLD, px = s * 0.285 * cos(a), py = -0.07, pz = 0.285 * sin(a) + 0.02 + 0.05 * sin(PI * back);
      return { at: [px, y + py * cos(tilt) - pz * sin(tilt), z + py * sin(tilt) + pz * cos(tilt)], turn: [0.45 + tilt * 0.5, s * (a - 0.1), -s * 1.45], tip: 0, curl: 0.5, out: 0.6 };
    });
    to.look = up ? lookAt(X, Z, PI, [you.x, you.z], you.y, 1.27) : [sin(t * 0.7) * 0.16, -0.26 + sin(t * 0.21) * 0.08, 0];
    to.look[1] += to.lean;
    if (up && !chat) to.look[1] -= 0.16 * sin(PI * S(0.4, 1.2, t % 14)); // a nod
    to.eyes = blink(t, 3);
    to.jaw = jawOf("guest");
    ease(q.current, to, dt, 0.13);
    pose(b, q.current);
  });
  return (
    <group position={[X, 0, Z]} rotation-y={PI}>
      <Android bodyRef={body} colour="#233350">
        <group ref={news}>
          {/* held open toward the reader, its front page to the room */}
          {[[paper.left, paper.leftOut, paper.front, FOLD], [paper.right, paper.rightOut, paper.back, -FOLD]].map(([inside, out, face, turn]) => (
            <group key={turn} rotation-y={turn}>
              <mesh geometry={inside} material={paper.inside} raycast={() => null} />
              <mesh geometry={out} material={face} raycast={() => null} />
            </group>
          ))}
          <mesh ref={page} geometry={paper.right} material={paper.page} visible={false} raycast={() => null} />
        </group>
      </Android>
    </group>
  );
}

export default function Staff({ reduced = false }) {
  const { camera } = useThree();
  // before the others: where you are, and whether you have walked off from whoever you were talking to
  useFrame(() => {
    const { x, y, z } = camera.position, { here, talk } = getCentre();
    Object.assign(you, { x, y, z, in: here === "desk" && y < 2.4 && x > 0.2 && z > -11.9 && z < ROOMS.desk.z1 });
    if (!talk) return;
    const p = crowd[talk.who], far = hypot(p.x - x, p.z - z);
    if (["guide", "visitor"].includes(talk.who) ? !getCentre().onFoot || far > max(4.5, talk.from + 1) : !you.in || getCentre().desk !== "lobby" || (talk.from && far > max(3.6, talk.from + 0.9))) setCentre({ talk: null });
    else if (talk.from === 0) setCentre({ talk: { ...talk, from: far } });
  });
  return (
    <group userData={LIVE}>
      <Receptionist reduced={reduced} />
      <Guest reduced={reduced} />
      {/* the receptionist's ledger, open on the marble */}
      <group position={[crowd.reception.x - 0.03, COUNTER + 0.006, crowd.reception.z + 0.38]} raycast={() => null}>
        <mesh><boxGeometry args={[0.36, 0.01, 0.25]} /><meshStandardMaterial color="#2a1410" roughness={0.6} /></mesh>
        {[-1, 1].map((s) => <mesh key={s} position={[s * 0.086, 0.009, 0]} rotation-z={-s * 0.05}><boxGeometry args={[0.168, 0.01, 0.235]} /><meshStandardMaterial color="#ddd2b8" roughness={0.92} /></mesh>)}
      </group>
    </group>
  );
}
