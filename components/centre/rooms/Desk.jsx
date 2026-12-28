"use client";

// The front desk (contact): the building's reception, where a visitor writes to Eddy. A terrazzo hall with a green
// wainscot; the reception counter (walnut, fluted, a marble top) with its bell, the visitor badges and the guest
// book; behind it a credenza and the pigeonhole rack, letters waiting in the slots, under the house's name and a
// clock that keeps real time. In front of the counter stands the visitors' writing table: the typewriter (the hero,
// see Typewriter.jsx), a banker's lamp, envelopes, a pen and the post tray where a finished letter is dropped.
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { ROOMS, DESK } from "@/lib/centre/world";
import { getCentre, setCentre } from "@/lib/centre/store";
import { SFX } from "@/lib/sfx";
import { chairAt } from "@/lib/centre/sit";
import { BAKE, LIVE } from "@/lib/centre/bake";
import { CASTS, lit, picture } from "@/lib/centre/lit";
import Staff from "./Staff";
import Typewriter from "./Typewriter";
import DeskAir from "./DeskAir";
import { drawMirror, mirrored } from "@/lib/centre/mirror";
import { block, timber, turnedGrain } from "@/lib/centre/timber";
import { worn } from "@/lib/centre/worn";

const R = ROOMS.desk;
const WX = R.x0 + 0.175, WZ = R.z0 + 0.175, FZ = R.z1 - 0.175, RX = R.x1 - 0.175; // inner wall faces
const C = DESK.counter, TB = DESK.table, MC = DESK.machine;
const RACK = { x: C.x, w: 3.2, h: 1.5, d: 0.32, cols: 10, rows: 5 };

// ---- shared materials ----
const S = (color, roughness = 0.7, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
const M = {
  walnut: S("#4e3322", 0.5),
  walnutDark: S("#3a261a", 0.55),
  oak: S("#a57a4f", 0.6),
  marble: S("#d3ccbf", 0.48),
  wainscot: S("#4f6b63", 0.6),
  wainscotDark: S("#3f5751", 0.65),
  brass: S("#b8904f", 0.3, { metalness: 0.85 }),
  ink: S("#23201d", 0.6),
  leather: S("#2f4a3a", 0.7),
  cream: S("#efe6d2", 0.9),
  kraft: S("#d4b98e", 0.9),
  blue: S("#a9bccb", 0.9),
  rose: S("#d8b4a6", 0.9),
  pot: S("#b8643f", 0.8),
  potTeal: S("#4f8a96", 0.5),
  soil: S("#3a2a1e", 1),
  leaf: S("#5d8a56", 0.7, { side: THREE.DoubleSide }),
  leaf2: S("#7aa268", 0.7, { side: THREE.DoubleSide }),
  unseen: new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false }),
  shade: S("#1f5a3c", 0.15, { side: THREE.DoubleSide }),
  opal: new THREE.MeshStandardMaterial({ color: "#fff6e6", emissive: "#ffe2b0", emissiveIntensity: 1.6, roughness: 0.4 }),
  bulb: new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.4, 1.5), toneMapped: false }),
};

const rand = (k) => {
  const x = Math.sin(k * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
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
  return t;
}
const display = () => getComputedStyle(document.documentElement).getPropertyValue("--font-display").trim() || "Georgia, serif";

function plaster() {
  return paint(256, 256, (g, w, h) => {
    g.fillStyle = "#ddd3c2";
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1400; i++) {
      g.fillStyle = rand(i) > 0.5 ? `rgba(255,250,240,${rand(i + 1) * 0.12})` : `rgba(120,100,70,${rand(i + 2) * 0.07})`;
      g.fillRect(rand(i + 3) * w, rand(i + 4) * h, 2 + rand(i + 5) * 14, 2 + rand(i + 6) * 10);
    }
  }, [6, 2]);
}
function rug() {
  return paint(1024, 704, (g, w, h) => {
    g.fillStyle = "#6e2f2a";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#d9a441";
    g.lineWidth = 10;
    g.strokeRect(34, 34, w - 68, h - 68);
    g.strokeStyle = "#efe6d2";
    g.lineWidth = 4;
    g.strokeRect(58, 58, w - 116, h - 116);
    g.fillStyle = "#3d5c8a";
    g.fillRect(90, 90, w - 180, h - 180);
    // a field of small medallions
    for (let x = 0; x < 7; x++) for (let y = 0; y < 4; y++) {
      const cx = 140 + x * ((w - 280) / 6), cy = 150 + y * ((h - 300) / 3);
      g.fillStyle = (x + y) % 2 ? "#d9a441" : "#c9714f";
      g.beginPath();
      g.moveTo(cx, cy - 30);
      g.lineTo(cx + 22, cy);
      g.lineTo(cx, cy + 30);
      g.lineTo(cx - 22, cy);
      g.fill();
      g.fillStyle = "#efe6d2";
      g.fillRect(cx - 4, cy - 4, 8, 8);
    }
  });
}
// the house's name over the rack: gilt letters on a dark board
function nameBoard() {
  return paint(1536, 220, (g, w, h) => {
    g.fillStyle = "#24201c";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#b8904f";
    g.lineWidth = 4;
    g.strokeRect(14, 14, w - 28, h - 28);
    g.fillStyle = "#e3c27f";
    g.textAlign = "center";
    g.letterSpacing = "14px";
    g.font = `400 92px ${display()}`;
    g.fillText("THE EDDY LIM CENTRE", w / 2, 118);
    g.letterSpacing = "10px";
    g.font = "500 30px ui-monospace, Menlo, monospace";
    g.fillText("FRONT DESK  ·  POST & ENQUIRIES", w / 2, 176);
  });
}
function clockFace() {
  return paint(256, 256, (g, w) => {
    g.fillStyle = "#f3eee3";
    g.beginPath();
    g.arc(128, 128, 126, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#23201d";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = `400 30px ${display()}`;
    ["XII", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"].forEach((n, i) => {
      const a = (i / 12) * Math.PI * 2;
      g.fillText(n, w / 2 + Math.sin(a) * 92, w / 2 - Math.cos(a) * 92);
    });
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2, r0 = i % 5 ? 116 : 110;
      g.fillRect(128 + Math.sin(a) * r0 - 1, 128 - Math.cos(a) * r0 - 1, 2, 2);
    }
  });
}
// the rack's slot labels and the badge on the counter
function rackLabels(row) {
  return paint(1024, 40, (g, w, h) => {
    g.fillStyle = "#b8904f";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#2b2622";
    g.font = "700 22px ui-monospace, Menlo, monospace";
    g.textAlign = "center";
    for (let c = 0; c < RACK.cols; c++) g.fillText(`${String.fromCharCode(65 + row)}${c + 1}`, ((c + 0.5) / RACK.cols) * w, h * 0.7);
  });
}
function badge() {
  return paint(360, 520, (g, w) => {
    g.fillStyle = "#f6f1e6";
    g.fillRect(0, 0, w, 520);
    g.fillStyle = "#6e2f2a";
    g.fillRect(0, 0, w, 120);
    g.fillStyle = "#f3e7cf";
    g.textAlign = "center";
    g.font = "700 26px ui-monospace, Menlo, monospace";
    g.letterSpacing = "8px";
    g.fillText("VISITOR", w / 2, 76);
    g.letterSpacing = "0px";
    g.fillStyle = "#2b2622";
    g.font = `400 40px ${display()}`;
    g.fillText("Write to Eddy", w / 2, 200);
    g.font = "500 17px ui-monospace, Menlo, monospace";
    ["eddylim095@protonmail.com", "github.com/Eddy3129", "linkedin.com/in/eddy-limfy"].forEach((t, i) => g.fillText(t, w / 2, 290 + i * 46));
    g.fillStyle = "#b8904f";
    g.fillRect(40, 440, w - 80, 3);
    g.fillStyle = "#8a7f74";
    g.font = "500 15px ui-monospace, Menlo, monospace";
    g.fillText("THE EDDY LIM CENTRE", w / 2, 480);
  });
}
function plate(text) {
  return paint(512, 96, (g, w, h) => {
    g.fillStyle = "#b8904f";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#2b2622";
    g.textAlign = "center";
    g.letterSpacing = "10px";
    g.font = "700 40px ui-monospace, Menlo, monospace";
    g.fillText(text, w / 2, 62);
  });
}

const Box = ({ s, m, ...p }) => (
  <mesh material={m} {...p}>
    <boxGeometry args={s} />
  </mesh>
);
const Cyl = ({ r, r2, h, m, seg = 20, ...p }) => (
  <mesh material={m} {...p}>
    <cylinderGeometry args={[r2 ?? r, r, h, seg]} />
  </mesh>
);

function Plant({ big = false, m = M.pot, ...p }) {
  const n = big ? 15 : 9, s = big ? 1 : 0.6;
  return (
    <group {...p}>
      <Cyl r={0.2 * s} r2={0.25 * s} h={0.5 * s} m={m} position-y={0.25 * s} />
      <Cyl r={0.23 * s} h={0.012} m={M.soil} position-y={0.49 * s} />
      {Array.from({ length: n }, (_, k) => {
        const a = k * 2.4, y = 0.55 * s + (big ? 0.15 + k * 0.085 : k * 0.06), r = (0.12 + (k % 3) * 0.06) * s;
        return (
          <group key={k}>
            <mesh material={M.ink} position={[Math.cos(a) * r * 0.4, (y + 0.5 * s) / 2, Math.sin(a) * r * 0.4]} rotation={[0.2 * Math.sin(a), 0, 0.2 * Math.cos(a)]}>
              <cylinderGeometry args={[0.005, 0.007, y - 0.5 * s, 4]} />
            </mesh>
            <mesh material={k % 2 ? M.leaf : M.leaf2} position={[Math.cos(a) * r, y, Math.sin(a) * r]} rotation={[0.5 * Math.cos(a), -a, 0.6 * Math.sin(a)]} scale={[1, 0.16, 0.72]}>
              <sphereGeometry args={[0.15 * s, 12, 8]} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

function Room() {
  const floor = useRef();
  const tex = useMemo(() => ({ floor: lit({ map: picture("/textures/terrazzo-color.webp", { repeat: [(RX - WX) / 1.8, (FZ - WZ) / 1.8] }), color: "#d3cfc9", roughness: 0.6, exposure: 0.62, glints: true, lightMap: picture("/light/desk.webp") }), plaster: plaster(), rug: rug() }), []);
  const glow = useMemo(() => new THREE.Color("#ffb547"), []);
  useFrame((_, dt) => {
    const m = floor.current.material, on = getCentre().hoverRoom === "desk" ? 1 : 0;
    m.userData.v = (m.userData.v ?? 0) + (on - (m.userData.v ?? 0)) * (1 - Math.exp(-dt / 0.18));
    m.emissive.copy(glow).multiplyScalar(0.14 * m.userData.v);
  });
  const W = RX - WX, D = FZ - WZ, top = 4.6;
  // wall faces: [centre x, centre z, length, rotation-y]
  const walls = [
    [(WX + 6) / 2, WZ + 0.002, 6 - WX, 0],
    [(9.5 + RX) / 2, WZ + 0.002, RX - 9.5, 0],
    [WX + 0.002, (WZ - 4) / 2, -4 - WZ, Math.PI / 2],
    [WX + 0.002, (-0.5 + FZ) / 2, FZ + 0.5, Math.PI / 2],
  ];
  return (
    <group>
      <mesh ref={floor} position={[(WX + RX) / 2, 0.024, (WZ + FZ) / 2]} rotation-x={-Math.PI / 2} material={tex.floor} userData={LIVE}>
        <planeGeometry args={[W, D]} />
      </mesh>
      {walls.map(([x, z, len, ry], i) => (
        <group key={i} position={[x, 0, z]} rotation-y={ry}>
          <mesh position={[0, (top + 0.18) / 2 + 0.6, 0.001]}>
            <planeGeometry args={[len, top - 1.02]} />
            <meshStandardMaterial map={tex.plaster} roughness={0.95} />
          </mesh>
          {/* the green wainscot: a panelled dado with a brass chair rail */}
          <Box s={[len, 1.1, 0.03]} m={M.wainscot} position={[0, 0.55, 0.015]} />
          {Array.from({ length: Math.floor(len / 1.1) + 1 }, (_, k) => (
            <Box key={k} s={[0.06, 0.82, 0.02]} m={M.wainscotDark} position={[-len / 2 + 0.05 + k * ((len - 0.1) / Math.floor(len / 1.1)), 0.56, 0.035]} />
          ))}
          <Box s={[len, 0.05, 0.06]} m={M.brass} position={[0, 1.12, 0.03]} />
          <Box s={[len, 0.14, 0.045]} m={M.walnutDark} position={[0, 0.07, 0.03]} />
        </group>
      ))}
      {/* walnut linings in the doorways to the museum and the study */}
      {[6.03, 9.47].map((x) => <Box key={x} s={[0.06, top, 0.42]} m={M.walnut} position={[x, top / 2, R.z0]} />)}
      {[-3.97, -0.53].map((z) => <Box key={z} s={[0.42, top, 0.06]} m={M.walnut} position={[R.x0, top / 2, z]} />)}
      {/* the rug under the writing table */}
      <mesh position={[TB.x, 0.03, TB.z + 0.3]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[2.9, 2.0]} />
        <meshStandardMaterial map={tex.rug} roughness={1} />
      </mesh>
      {/* three opal globes on rods over the counter, and the room's light */}
      {[-2, 0, 2].map((dx) => (
        <group key={dx} position={[C.x + dx, 0, C.z]}>
          <Cyl r={0.06} h={0.03} m={M.brass} position-y={top - 0.02} />
          <Cyl r={0.008} h={top - 3.05} m={M.brass} position-y={(top + 3.05) / 2} />
          <Cyl r={0.035} h={0.06} m={M.brass} position-y={3.03} />
          <mesh material={M.opal} position-y={2.86}><sphereGeometry args={[0.17, 24, 16]} /></mesh>
        </group>
      ))}
      <pointLight position={[C.x, 2.55, C.z + 0.6]} {...CASTS} intensity={16} distance={10} color="#ffdcaa" />
      <pointLight position={[TB.x + 1.2, 3.4, TB.z + 2.2]} {...CASTS} intensity={12} distance={12} color="#ffe6c2" />
      <Plant big position={[RX - 0.5, 0, WZ + 0.5]} />
      <Plant big m={M.potTeal} position={[WX + 0.55, 0, WZ + 0.55]} />
      <Plant position={[RX - 0.6, 0, 1.6]} />
      {/* a coat stand by the street door */}
      <group position={[5.2, 0, 2.9]}>
        <Cyl r={0.2} r2={0.05} h={0.06} m={M.walnutDark} position-y={0.03} />
        <Cyl r={0.022} h={1.8} m={M.walnut} position-y={0.92} />
        <mesh material={M.walnut} position-y={1.85}><sphereGeometry args={[0.04, 12, 8]} /></mesh>
        {[0, 1, 2, 3].map((k) => (
          <Box key={k} s={[0.2, 0.018, 0.018]} m={M.brass} position={[Math.cos(k * 1.57) * 0.08, 1.72, Math.sin(k * 1.57) * 0.08]} rotation={[0, -k * 1.57, 0.5]} />
        ))}
      </group>
    </group>
  );
}

// the reception counter, the credenza, the pigeonhole rack, the name board and the clock
function Reception() {
  const tex = useMemo(() => ({ name: nameBoard(), clock: clockFace(), badge: badge(), labels: [0, 1, 2, 3, 4].map(rackLabels), plate: plate("RECEPTION") }), []);
  const hands = useRef([]);
  const tick = useRef(1);
  useFrame((_, dt) => {
    // the clock keeps the visitor's own time, read once a second
    if ((tick.current += dt) < 1) return;
    tick.current = 0;
    // it ticks, if you are in the room to hear it
    if (getCentre().here === "desk" && SFX.ready) SFX.play("clock", { tock: new Date().getSeconds() % 2 === 1 });
    const d = new Date(), m = d.getMinutes() + d.getSeconds() / 60, h = (d.getHours() % 12) + m / 60;
    if (hands.current[0]) hands.current[0].rotation.z = -(h / 12) * Math.PI * 2;
    if (hands.current[1]) hands.current[1].rotation.z = -(m / 60) * Math.PI * 2;
  });
  const L = 6, Dp = 0.72, H = C.top;
  const flutes = (el) => {
    if (!el) return;
    const o = new THREE.Object3D(), n = Math.floor(L / 0.075);
    for (let i = 0; i < n; i++) {
      o.position.set(C.x - L / 2 + 0.06 + i * ((L - 0.12) / (n - 1)), 0.56, C.z + Dp / 2 + 0.004);
      o.updateMatrix();
      el.setMatrixAt(i, o.matrix);
    }
    el.count = n;
    el.instanceMatrix.needsUpdate = true;
  };
  // the letters waiting in the rack: about half the slots, each its own colour and set
  const slots = useMemo(() => {
    const out = [];
    for (let r = 0; r < RACK.rows; r++) for (let c = 0; c < RACK.cols; c++) {
      const k = r * RACK.cols + c;
      if (rand(k) < 0.48) continue;
      out.push({ r, c, m: [M.cream, M.kraft, M.blue, M.cream, M.rose][Math.floor(rand(k + 1) * 5)], tilt: (rand(k + 2) - 0.5) * 0.25, n: 1 + Math.floor(rand(k + 3) * 3) });
    }
    return out;
  }, []);
  const cw = RACK.w / RACK.cols, rh = RACK.h / RACK.rows, rz = WZ + RACK.d / 2 + 0.01;
  return (
    <group>
      {/* the counter: walnut body, fluted front, kick plinth, marble top, brass foot rail and name plate */}
      <Box s={[L, H - 0.1, Dp]} m={M.walnut} position={[C.x, (H - 0.1) / 2 + 0.06, C.z]} />
      <Box s={[L - 0.04, 0.09, Dp - 0.06]} m={M.ink} position={[C.x, 0.045, C.z - 0.03]} />
      <instancedMesh ref={flutes} args={[undefined, undefined, 90]} material={M.walnutDark}>
        <cylinderGeometry args={[0.028, 0.028, 0.86, 10, 1, false, -Math.PI / 2, Math.PI]} />
      </instancedMesh>
      <Box s={[L, 0.04, 0.05]} m={M.walnutDark} position={[C.x, 1.0, C.z + Dp / 2 + 0.01]} />
      <Box s={[L + 0.14, 0.05, Dp + 0.16]} m={M.marble} position={[C.x, H + 0.005, C.z + 0.03]} />
      <mesh material={M.brass} position={[C.x, 0.18, C.z + Dp / 2 + 0.16]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.022, 0.022, L - 0.3, 16]} /></mesh>
      {[-2.6, -1.3, 0, 1.3, 2.6].map((dx) => <Box key={dx} s={[0.03, 0.03, 0.16]} m={M.brass} position={[C.x + dx, 0.18, C.z + Dp / 2 + 0.08]} />)}
      <mesh position={[C.x, 0.78, C.z + Dp / 2 + 0.04]}>
        <planeGeometry args={[0.56, 0.105]} />
        <meshStandardMaterial map={tex.plate} roughness={0.35} metalness={0.5} />
      </mesh>
      {/* on the counter: the service bell, the visitor badges in their stand, the guest book and a fern */}
      <group position={[C.x - 2.1, H + 0.03, C.z + 0.12]}>
        <Cyl r={0.06} h={0.025} m={M.ink} position-y={0.0125} />
        <mesh material={M.brass} position-y={0.025}><sphereGeometry args={[0.052, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} /></mesh>
        <Cyl r={0.006} h={0.03} m={M.brass} position-y={0.085} />
        <Cyl r={0.012} h={0.008} m={M.brass} position-y={0.1} />
      </group>
      <group position={[C.x - 1.15, H + 0.03, C.z + 0.14]} rotation-y={0.15}>
        <Box s={[0.34, 0.025, 0.14]} m={M.oak} position-y={0.0125} />
        {[0, 1, 2].map((k) => (
          <mesh key={k} position={[-0.1 + k * 0.1, 0.085, -0.02 - k * 0.006]} rotation-x={-0.2}>
            <planeGeometry args={[0.09, 0.13]} />
            <meshStandardMaterial map={tex.badge} roughness={0.5} />
          </mesh>
        ))}
        {[0, 1, 2].map((k) => <Box key={k} s={[0.02, 0.012, 0.004]} m={M.brass} position={[-0.1 + k * 0.1, 0.152, -0.033 - k * 0.006]} rotation-x={-0.2} />)}
      </group>
      <group position={[C.x + 0.6, H + 0.032, C.z + 0.08]} rotation-y={-0.12}>
        <Box s={[0.52, 0.012, 0.36]} m={M.ink} position-y={0.006} />
        {[-1, 1].map((s) => <Box key={s} s={[0.245, 0.016, 0.34]} m={M.cream} position={[s * 0.127, 0.02, 0]} rotation-z={-s * 0.06} />)}
        {Array.from({ length: 6 }, (_, k) => <Box key={k} s={[0.17, 0.002, 0.004]} m={M.ink} position={[-0.13, 0.03, -0.1 + k * 0.04]} />)}
        <mesh material={M.ink} position={[0.14, 0.035, 0.02]} rotation={[0, 0.5, Math.PI / 2]}><cylinderGeometry args={[0.006, 0.006, 0.15, 8]} /></mesh>
      </group>
      <Plant m={M.potTeal} position={[C.x + 2.6, H + 0.03, C.z - 0.05]} scale={0.55} />
      {/* the credenza along the back wall, four doors with brass knobs */}
      <Box s={[RACK.w + 0.4, 0.9, 0.5]} m={M.walnut} position={[RACK.x, 0.45, WZ + 0.25]} />
      <Box s={[RACK.w + 0.46, 0.04, 0.54]} m={M.marble} position={[RACK.x, 0.92, WZ + 0.27]} />
      {[-1.5, -0.5, 0.5, 1.5].map((k) => (
        <group key={k} position={[RACK.x + k * ((RACK.w + 0.3) / 4), 0.47, WZ + 0.505]}>
          <Box s={[(RACK.w + 0.3) / 4 - 0.04, 0.75, 0.02]} m={M.walnutDark} />
          <mesh material={M.brass} position={[k < 0 ? 0.3 : -0.3, 0.1, 0.02]}><sphereGeometry args={[0.018, 10, 8]} /></mesh>
        </group>
      ))}
      {/* the pigeonhole rack: oak boards, a slot for every letter, labelled by row and column */}
      <group position={[RACK.x, 0.94, rz]}>
        <Box s={[RACK.w, RACK.h, 0.02]} m={M.walnutDark} position={[0, RACK.h / 2, -RACK.d / 2]} />
        {Array.from({ length: RACK.cols + 1 }, (_, c) => <Box key={c} s={[0.02, RACK.h, RACK.d]} m={M.oak} position={[-RACK.w / 2 + c * cw, RACK.h / 2, 0]} />)}
        {Array.from({ length: RACK.rows + 1 }, (_, r) => <Box key={r} s={[RACK.w + 0.02, 0.02, RACK.d]} m={M.oak} position={[0, r * rh, 0]} />)}
        {[0, 1, 2, 3, 4].map((r) => (
          <mesh key={r} position={[0, r * rh + 0.012, RACK.d / 2 + 0.002]}>
            <planeGeometry args={[RACK.w, 0.02]} />
            <meshStandardMaterial map={tex.labels[r]} roughness={0.4} metalness={0.4} />
          </mesh>
        ))}
        {slots.map(({ r, c, m, tilt, n }) =>
          Array.from({ length: n }, (_, j) => (
            <Box key={`${r}${c}${j}`} s={[cw - 0.06, 0.2, 0.004]} m={j ? M.cream : m} position={[-RACK.w / 2 + (c + 0.5) * cw, r * rh + 0.11, -0.04 - j * 0.03]} rotation={[-0.28 - j * 0.1, 0, tilt]} />
          ))
        )}
      </group>
      {/* the house's name, and the clock */}
      <mesh position={[RACK.x, 3.05, WZ + 0.03]}>
        <planeGeometry args={[3.6, 0.52]} />
        <meshStandardMaterial map={tex.name} roughness={0.5} />
      </mesh>
      <group position={[RACK.x + 2.75, 2.45, WZ + 0.05]}>
        <mesh material={M.brass} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.3, 0.3, 0.06, 40]} /></mesh>
        <mesh position-z={0.031}>
          <circleGeometry args={[0.27, 40]} />
          <meshStandardMaterial map={tex.clock} roughness={0.5} />
        </mesh>
        <group userData={LIVE} ref={(el) => el && (hands.current[0] = el)} position-z={0.036}><Box s={[0.016, 0.15, 0.004]} m={M.ink} position-y={0.06} /></group>
        <group userData={LIVE} ref={(el) => el && (hands.current[1] = el)} position-z={0.04}><Box s={[0.01, 0.22, 0.004]} m={M.ink} position-y={0.09} /></group>
        <mesh material={M.brass} position-z={0.044} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.012, 0.012, 0.01, 12]} /></mesh>
      </group>
    </group>
  );
}

// the visitors' writing table: turned legs, a leather top, a drawer; the lamp, envelopes and a pen; the chair
const tmp = new THREE.Vector3();
// Walnut and beech from the scanned veneer, toned and French-polished: the room's HDRI lies in the polish
const FINE = {
  walnut: timber("#8fa58c", 0.3, 0.42), // the frame and the legs
  burr: timber("#65725f", 0.26, 0.5), // the drawer's front and the mouldings
  bent: timber("#4c4a3c", 0.24, 0.55), // the chair's bent beech
  brass: worn(S("#b8904f", 0.24, { metalness: 0.92 }), { print: 0.16, scratch: 0.2, env: 0.8, glint: 0.7 }),
};
const turnOn = (pts, round, seg = 36) => { const h = pts[pts.length - 1][1]; return turnedGrain(new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(...p)), seg), round, h); };
// a table leg, turned: a brass-shod foot, the long taper, a ring, the vase, and square again under the frame
const LEG = turnOn([[0, 0.05], [0.0145, 0.05], [0.0165, 0.09], [0.021, 0.24], [0.0255, 0.38], [0.0275, 0.43], [0.025, 0.452], [0.0205, 0.46], [0.031, 0.468], [0.0335, 0.476], [0.031, 0.484], [0.021, 0.492], [0.024, 0.505], [0.0315, 0.525], [0.0335, 0.545], [0.029, 0.565], [0.0215, 0.578], [0.032, 0.588], [0.032, 0.596], [0, 0.596]], 0.2);
const SHOE = new THREE.LatheGeometry([[0, 0], [0.013, 0], [0.0175, 0.004], [0.0185, 0.014], [0.0165, 0.03], [0.0172, 0.05], [0.0182, 0.054], [0.0155, 0.058]].map((p) => new THREE.Vector2(...p)), 32);
const KNOB = new THREE.LatheGeometry([[0, 0], [0.013, 0], [0.013, 0.002], [0.0055, 0.005], [0.005, 0.012], [0.011, 0.019], [0.0125, 0.024], [0.009, 0.029], [0, 0.0305]].map((p) => new THREE.Vector2(...p)), 28);
// a rod of steamed beech bent through points
const bent = (pts, r, closed = false, n = 72) => {
  const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)), closed, "centripetal"), g = new THREE.TubeGeometry(c, n, r, 14, closed), uv = g.attributes.uv, l = c.getLength();
  for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getY(i) * r * 6.28) / 1.2 + 0.3, (uv.getX(i) * l) / 2.4); // the grain runs with the bend
  return g;
};
// the café chair (after Thonet's No. 14, 1859): a hoop for the back that runs down into the rear legs, a smaller hoop
// inside it, a round seat of woven cane, splayed front legs, and a ring to brace them
const CHAIR = (() => {
  const ring = (r, y, n = 20) => Array.from({ length: n }, (_, i) => [Math.cos((i / n) * 6.2832) * r, y, Math.sin((i / n) * 6.2832) * r]);
  const both = (half) => [...half, ...half.slice(0, -1).reverse().map(([x, y, z]) => [-x, y, z])];
  return {
    back: bent(both([[0.178, 0, 0.225], [0.172, 0.2, 0.195], [0.168, 0.44, 0.172], [0.178, 0.6, 0.19], [0.19, 0.74, 0.215], [0.172, 0.86, 0.238], [0.105, 0.925, 0.25], [0, 0.942, 0.254]]), 0.0135, false, 140),
    inner: bent(both([[0.098, 0.466, 0.168], [0.106, 0.6, 0.19], [0.118, 0.7, 0.209], [0.102, 0.79, 0.226], [0.056, 0.835, 0.234], [0, 0.846, 0.236]]), 0.009, false, 90),
    front: [-1, 1].map((s) => bent([[s * 0.142, 0.435, -0.128], [s * 0.15, 0.3, -0.142], [s * 0.166, 0.12, -0.166], [s * 0.18, 0, -0.186]], 0.0135, false, 30)),
    brace: bent(ring(0.148, 0.235), 0.0075, true, 90),
    seat: bent(ring(0.192, 0.452, 24), 0.0185, true, 110),
  };
})();
// woven cane: strands both ways and on both slants, over a dark that is the gap between them
function caneMap() {
  const t = paint(256, 256, (g) => {
    g.fillStyle = "#2a1c10";
    g.fillRect(0, 0, 256, 256);
    const strand = (a, step, w, c) => { g.save(); g.translate(128, 128); g.rotate(a); for (let x = -192; x <= 192; x += step) for (const dx of [-w * 0.62, w * 0.62]) { const f = g.createLinearGradient(x + dx - w / 2, 0, x + dx + w / 2, 0); f.addColorStop(0, "#7d5a2e"); f.addColorStop(0.45, c); f.addColorStop(1, "#8a6535"); g.fillStyle = f; g.fillRect(x + dx - w / 2, -192, w, 384); } g.restore(); };
    strand(0, 32, 4.6, "#d9b678");
    strand(Math.PI / 2, 32, 4.6, "#d2ad6d");
    strand(Math.PI / 4, 45.255, 4.2, "#e2c288");
    strand(-Math.PI / 4, 45.255, 4.2, "#dbb87a");
  }, [7, 7]);
  return t;
}

function WritingTable({ active }) {
  const W = 1.6, Dp = 0.82, H = TB.top;
  const m = [MC.x - TB.x, MC.z - TB.z];
  const top = useRef();
  const cane = useMemo(() => worn(new THREE.MeshStandardMaterial({ map: caneMap(), roughness: 0.5, side: THREE.DoubleSide }), { print: 0, scratch: 0, grain: 0.1, env: 0.35 }), []);
  const lacquer = useMemo(() => mirrored(worn(new THREE.MeshStandardMaterial({ color: "#1d3a2d", roughness: 0.2 }), { print: 0.14, scratch: 0.16, grain: 0.04, size: 0.3, grime: 0.1, bump: 0.03, env: 0.16, glint: 0.12 }), { layer: 2, width: 1280, blur: 0.0035, soft: 1.2, face: 0.3, graze: 0.8 }), []);
  useFrame(({ gl, scene, camera }) => {
    const near = getCentre().here === "desk" ? THREE.MathUtils.smoothstep(4.2 - camera.position.distanceTo(tmp.set(TB.x, H, TB.z)), 0, 1.2) : 0;
    drawMirror(gl, scene, camera, top.current.material.userData.mirror, H + 0.0008, near);
  });
  return (
    <group position={[TB.x, 0, TB.z]}>
      {/* the top's frame, a bead under its edge */}
      <mesh geometry={block([W, 0.034, Dp], 0.007)} material={FINE.walnut} position-y={H - 0.017} />
      <mesh geometry={block([W - 0.03, 0.014, Dp - 0.03], 0.006)} material={FINE.burr} position-y={H - 0.04} />
      {/* the top: deep green lacquer, polished enough to hold the machine and the hands over it */}
      <mesh ref={top} userData={LIVE} material={lacquer} position-y={H + 0.0008} rotation-x={-Math.PI / 2}><planeGeometry args={[W - 0.16, Dp - 0.16]} /></mesh>
      {/* a brass line let into the frame round the lacquer */}
      {[-1, 1].flatMap((k) => [<Box key={"x" + k} s={[W - 0.152, 0.0012, 0.004]} m={FINE.brass} position={[0, H + 0.0006, k * (Dp / 2 - 0.078)]} />, <Box key={"z" + k} s={[0.004, 0.0012, Dp - 0.152]} m={FINE.brass} position={[k * (W / 2 - 0.078), H + 0.0006, 0]} />])}
      {/* the frieze, the drawer in its cock bead, a turned pull */}
      <mesh geometry={block([W - 0.16, 0.112, Dp - 0.16], 0.004)} material={FINE.walnut} position-y={H - 0.103} />
      <mesh geometry={block([0.536, 0.086, 0.012], 0.003)} material={FINE.walnut} position={[0, H - 0.103, Dp / 2 - 0.077]} />
      <mesh geometry={block([0.52, 0.07, 0.02], 0.004)} material={FINE.burr} position={[0, H - 0.103, Dp / 2 - 0.074]} />
      {[-0.13, 0.13].map((x) => <mesh key={x} geometry={KNOB} material={FINE.brass} position={[x, H - 0.103, Dp / 2 - 0.064]} rotation-x={Math.PI / 2} />)}
      {[-1, 1].map((sx) => [-1, 1].map((sz) => (
        <group key={`${sx}${sz}`} position={[sx * (W / 2 - 0.105), 0, sz * (Dp / 2 - 0.105)]}>
          <mesh geometry={LEG} material={FINE.walnut} />
          <mesh geometry={block([0.066, 0.122, 0.066], 0.004)} material={FINE.walnut} position-y={0.655} />
          <mesh geometry={SHOE} material={FINE.brass} />
        </group>
      )))}
      {/* the banker's lamp: brass base and stem, green glass shade, pull chain */}
      <group position={[m[0] - 0.56, H, m[1] - 0.16]} rotation-y={0.35}>
        <Cyl r={0.075} r2={0.06} h={0.025} m={M.brass} position-y={0.0125} />
        <Cyl r={0.009} h={0.28} m={M.brass} position-y={0.16} />
        <Box s={[0.2, 0.012, 0.012]} m={M.brass} position-y={0.3} />
        <mesh material={M.shade} position-y={0.33} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.075, 0.075, 0.27, 24, 1, true, 0, Math.PI]} /></mesh>
        <mesh material={M.bulb} position-y={0.31}><sphereGeometry args={[0.022, 12, 8]} /></mesh>
        <Cyl r={0.0012} h={0.08} m={M.brass} position={[0.04, 0.28, 0.04]} />
        <pointLight position-y={0.24} intensity={1.4} distance={2.4} color="#ffd49a" />
      </group>
      {/* envelopes ready on the left, and a fountain pen */}
      {[0, 1, 2, 3].map((k) => <Box key={k} s={[0.226, 0.0024, 0.112]} m={k % 2 ? M.kraft : M.cream} position={[m[0] - 0.47, H + 0.002 + k * 0.0026, m[1] + 0.24]} rotation-y={0.1 - k * 0.05} />)}
      <group position={[m[0] - 0.33, H + 0.006, m[1] + 0.34]} rotation-y={0.6}>
        <mesh material={M.ink} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.006, 0.005, 0.13, 10]} /></mesh>
        <mesh material={M.brass} position-x={0.07} rotation-z={-Math.PI / 2}><coneGeometry args={[0.005, 0.02, 10]} /></mesh>
        <Box s={[0.04, 0.002, 0.003]} m={M.brass} position={[-0.035, 0.006, 0]} />
      </group>
      <Chair x={m[0]} z={Dp / 2 + 0.26} active={active}>
        {[CHAIR.back, CHAIR.inner, ...CHAIR.front, CHAIR.brace, CHAIR.seat].map((g) => <mesh key={g.uuid} geometry={g} material={FINE.bent} />)}
        <mesh material={cane} position-y={0.458} rotation-x={-Math.PI / 2}><circleGeometry args={[0.182, 48]} /></mesh>
      </Chair>
    </group>
  );
}

// The bentwood chair, drawn up to the typewriter. It is the way in: under the pointer it shifts out a little; clicked,
// it is drawn back and the visitor sits. Its part in that is played out with the eyes' (lib/centre/sit.js).
function Chair({ x, z, active, children }) {
  const g = useRef(), hot = useRef(0), shift = useRef(0);
  useFrame((_, dt) => {
    shift.current += (hot.current * 0.09 - shift.current) * (1 - Math.exp(-Math.min(dt, 0.05) / 0.12));
    g.current.position.set(x + chairAt.x, 0, z + chairAt.z + shift.current);
    g.current.rotation.y = chairAt.yaw;
  });
  const hover = (on) => {
    if (!active) return;
    hot.current = on && getCentre().desk === "lobby" ? 1 : 0;
    document.body.style.cursor = hot.current ? "pointer" : "";
  };
  return (
    <group
      ref={g}
      userData={LIVE}
      position={[x, 0, z]}
      onPointerOver={() => hover(true)}
      onPointerOut={() => hover(false)}
      onClick={(e) => {
        if (!active || getCentre().desk !== "lobby") return;
        e.stopPropagation();
        hover(false);
        setCentre({ desk: "typing" });
      }}
    >
      {children}
      {/* a generous, unseen target round the thin bentwood */}
      <mesh position={[0, 0.5, 0.05]} material={M.unseen}><boxGeometry args={[0.5, 1, 0.5]} /></mesh>
    </group>
  );
}

export default function Desk({ active = false, reduced = false }) {
  return (
    <group>
      <group userData={BAKE}>
        <Room />
        <Reception />
        <WritingTable active={active} />
      </group>
      <Typewriter active={active} reduced={reduced} />
      <Staff reduced={reduced} />
      <DeskAir reduced={reduced} />
    </group>
  );
}
