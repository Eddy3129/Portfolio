"use client";

// No. 07 · Emergency Intelligence, as a Kuala Lumpur street block on the dispatch table.
// A 999 call reaches the MERS 999 call centre: a road accident at the junction, P1. The incident pin goes up and
// the board scores every ambulance with the project's own formula (live-dispatch/services/dispatch_service.py,
// P1 weights): 0.58 × ETA score (1 − min / 30) + 0.25 × capability + 0.08 × readiness + 0.04 × agency
// + 0.05 × workload + 0.08 × SLA urgency; a unit without the capability the case needs (ALS) is rejected.
// AMB-07 wins at 6.3 min (0.950, the app's own example). Every ambulance is tracked: a GPS ring pulses under it,
// the dispatched one leaves a breadcrumb trail, and the call centre's wall map moves its dots from the same
// positions, while the board counts the ETA down from the distance left. Traffic lights turn green ahead of it
// (pre-emption), cars in the left-hand lanes pull over as it passes, the crew loads the patient at the scene,
// and it drives on to the hospital that is accepting patients and has the trauma capability.
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { Part, MAT, PAL, mat, signTexture, Mannequin, ss, bump, setMap } from "./maquette";

// ---- the model: units, scores, routes ----
const W = [0.58, 0.25, 0.08, 0.04, 0.05], SLA = 0.9;
export const UNITS = [
  { id: "AMB-03", eta: 4.9, caps: ["BLS"], status: "available", at: [-0.2, 0.17], heading: Math.PI / 2 },
  { id: "AMB-07", eta: 6.3, caps: ["ALS", "BLS"], status: "available", at: [-0.2, -0.18], heading: Math.PI / 2 },
  { id: "AMB-11", eta: 9.1, caps: ["ALS", "BLS"], status: "at_hospital", at: [0.58, -0.18], heading: -Math.PI / 2 },
];
export const score = (u, required = ["ALS"]) => {
  if (!required.every((c) => u.caps.includes(c))) return null; // rejected: missing capability
  const eta = Math.max(0, 1 - u.eta / 30), ready = u.status === "available" ? 1 : 0.75;
  return W[0] * eta + W[1] * 1 + W[2] * ready + W[3] * 1 + W[4] * 1 + SLA * 0.08;
};
const SCORES = UNITS.map((u) => score(u));
const BEST = SCORES.indexOf(Math.max(...SCORES.filter((s) => s !== null)));

const TOP = 0.06, ROAD = 0.11, LANE = 0.027;
const XS = [-0.36, 0.04, 0.42], ZS = [-0.18, 0.17]; // street centrelines
const JUNCTIONS = [[0.04, -0.18], [0.04, 0.17], [0.42, 0.17], [-0.36, -0.18]];
const INCIDENT = { x: 0.11, z: 0.26 }; // on the corner just past the junction
const T = { call: 0.4, pin: 1.2, score: 1.8, route: 3.6, go: 4.2, scene: 7.6, load: 9.6, toH: 10.2, arrive: 13.4, reset: 15.6, cycle: 16.6 };
const TO_SCENE = [UNITS[BEST].at, [0.04, -0.18], [0.04, 0.17]];
const TO_HOSP = [[0.04, 0.17], [0.42, 0.17], [0.42, 0.3], [0.5, 0.3]];

function legOf(points) {
  const segs = [];
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    const [x0, z0] = points[i - 1], [x1, z1] = points[i], len = Math.hypot(x1 - x0, z1 - z0);
    segs.push({ x0, z0, x1, z1, len, start: total, ry: Math.atan2(x1 - x0, z1 - z0) });
    total += len;
  }
  return { segs, total };
}
const LEGS = [legOf(TO_SCENE), legOf(TO_HOSP)];
const MIN_PER_UNIT = UNITS[BEST].eta / LEGS[0].total; // the drive's pace, from its own ETA
const segAt = (leg, u) => leg.segs.find((g) => THREE.MathUtils.clamp(u, 0, 1) * leg.total <= g.start + g.len + 1e-9) ?? leg.segs[leg.segs.length - 1];
// a point on a leg, with its heading, kept in the left-hand lane (Malaysia drives on the left)
function along(leg, u, out) {
  const d = THREE.MathUtils.clamp(u, 0, 1) * leg.total, s = segAt(leg, u);
  const v = s.len ? (d - s.start) / s.len : 0;
  const dx = (s.x1 - s.x0) / s.len, dz = (s.z1 - s.z0) / s.len;
  out.x = s.x0 + (s.x1 - s.x0) * v + dz * LANE;
  out.z = s.z0 + (s.z1 - s.z0) * v - dx * LANE;
  out.ry = s.ry;
  out.dx = dx;
  out.dz = dz;
  return out;
}
// background traffic: a loop round the middle block, in the left lane
const LOOP = legOf([[-0.36, -0.18], [0.42, -0.18], [0.42, 0.17], [-0.36, 0.17], [-0.36, -0.18]]);
const P = {}, Q = {};

// ---- materials ----
const BLUE = new THREE.MeshStandardMaterial({ color: "#2b6ff0", emissive: "#2b6ff0", emissiveIntensity: 0.4, roughness: 0.4 });
const TARMAC = mat("#4e4a47", 0.95);
const KERB = mat("#cfc8bb", 0.8);
const WHITE = mat("#f7f5f0", 0.5);
const TINT = new THREE.MeshStandardMaterial({ color: "#1f2a33", transparent: true, opacity: 0.55, roughness: 0.1, metalness: 0.4 });
const PIN = new THREE.MeshStandardMaterial({ color: "#e5383b", emissive: "#e5383b", emissiveIntensity: 0.45 });
const RING = new THREE.MeshBasicMaterial({ color: "#ff5a5c", transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
const GPS = new THREE.MeshBasicMaterial({ color: "#5d95ff", transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide });
const GPS_IDLE = new THREE.MeshBasicMaterial({ color: "#cfd6dd", transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide });
const CRUMB = new THREE.MeshBasicMaterial({ color: "#5d95ff", transparent: true, opacity: 0.8, depthWrite: false });
const BEACON_R = new THREE.MeshStandardMaterial({ color: "#ff3b3b", emissive: "#ff2020", emissiveIntensity: 0 });
const BEACON_B = new THREE.MeshStandardMaterial({ color: "#3b7bff", emissive: "#2060ff", emissiveIntensity: 0 });
const LAMPS = ["#ff2020", "#ff9a00", "#20e060"].map((hex, k) => [
  mat(["#5a1c1c", "#5a4a1c", "#1c4a2a"][k], 0.4),
  new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: 1.3 }),
]);

// ---- painted surfaces ----
function canvasTex(w, h, paint) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  paint(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
// a façade, by kind: shophouse (five-foot-way arches, louvred upper windows), glass office bands, condo
// balconies, hospital ribbon windows, ambulance station roller doors
function facade(kind, base) {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    const dark = "#2a2724", glass = "#3f5f6b";
    if (kind === "shop") {
      g.fillStyle = "rgba(255,255,255,0.22)";
      g.fillRect(0, h * 0.5 - 6, w, 6); // the cornice between floors
      g.fillStyle = dark;
      for (let i = 0; i < 3; i++) {
        const x = 18 + i * 80;
        g.beginPath();
        g.moveTo(x, h);
        g.lineTo(x, h * 0.72);
        g.arc(x + 30, h * 0.72, 30, Math.PI, 0);
        g.lineTo(x + 60, h);
        g.fill();
      }
      for (let i = 0; i < 3; i++) {
        const x = 22 + i * 80;
        g.fillStyle = "#f3eee4";
        g.fillRect(x - 4, h * 0.14 - 4, 60, h * 0.28 + 8);
        g.fillStyle = glass;
        g.fillRect(x, h * 0.14, 52, h * 0.28);
        g.fillStyle = "rgba(255,255,255,0.35)";
        for (let k = 0; k < 6; k++) g.fillRect(x, h * 0.14 + k * ((h * 0.28) / 6), 52, 2); // louvres
      }
    } else if (kind === "glass") {
      for (let y = 8; y < h; y += 22) {
        g.fillStyle = glass;
        g.fillRect(0, y, w, 14);
        g.fillStyle = "rgba(255,255,255,0.2)";
        for (let x = 0; x < w; x += 32) g.fillRect(x, y, 2, 14);
      }
    } else if (kind === "condo") {
      for (let y = 10; y < h; y += 28) {
        g.fillStyle = glass;
        g.fillRect(10, y, w - 20, 14);
        g.fillStyle = "rgba(255,255,255,0.75)";
        g.fillRect(6, y + 14, w - 12, 5); // balcony slab
        g.fillStyle = "rgba(255,255,255,0.4)";
        for (let x = 10; x < w - 10; x += 8) g.fillRect(x, y + 6, 1, 8);
      }
    } else if (kind === "hospital") {
      for (let y = 20; y < h - 30; y += 34) {
        g.fillStyle = glass;
        g.fillRect(12, y, w - 24, 16);
      }
      g.fillStyle = "#d63b3b";
      g.fillRect(0, h - 22, w, 6);
    } else if (kind === "station") {
      for (let i = 0; i < 3; i++) {
        g.fillStyle = "#d9d4ca";
        g.fillRect(14 + i * 80, h * 0.35, 66, h * 0.65);
        g.fillStyle = "rgba(0,0,0,0.25)";
        for (let y = h * 0.35; y < h; y += 7) g.fillRect(14 + i * 80, y, 66, 1.5);
      }
      g.fillStyle = "#d63b3b";
      g.fillRect(0, h * 0.24, w, 10);
    }
  });
}

// the board: every unit's score, and the dispatched unit's live ETA
function drawBoard(t, eta) {
  const g = t.image.getContext("2d"), w = t.image.width;
  g.fillStyle = "#0f1a22";
  g.fillRect(0, 0, w, t.image.height);
  g.font = "700 30px ui-monospace, Menlo, 'JetBrains Mono', monospace";
  g.fillStyle = "#9fb6c8";
  g.fillText("UNIT    ETA   SCORE", 18, 40);
  UNITS.forEach((u, i) => {
    const y = 92 + i * 56;
    if (i === BEST) {
      g.fillStyle = "#2b6ff0";
      g.fillRect(8, y - 36, w - 16, 50);
    }
    g.fillStyle = SCORES[i] === null ? "#ff8a80" : "#f2f6ff";
    g.fillText(`${u.id}  ${u.eta.toFixed(1)}  ${SCORES[i] === null ? "NO ALS" : SCORES[i].toFixed(3)}`, 18, y);
  });
  g.fillStyle = "#7ee2a8";
  g.fillText(eta, 18, 280);
  t.needsUpdate = true;
}

// ---- parts ----
function Building({ x, z, w, d, h, color, face, roof, children }) {
  return (
    <group position={[x, TOP + 0.008, z]}>
      <Part position-y={h / 2} material={mat(color)}><boxGeometry args={[w, h, d]} /></Part>
      {face && [1, -1].map((s) => (
        <mesh key={s} position={[0, h / 2, s * (d / 2 + 0.0008)]} rotation-y={s < 0 ? Math.PI : 0}>
          <planeGeometry args={[w * 0.98, h * 0.98]} />
          <meshStandardMaterial map={face} roughness={0.75} />
        </mesh>
      ))}
      <Part position-y={h + 0.004} material={mat(roof ?? "#e4dccb")}><boxGeometry args={[w + 0.006, 0.008, d + 0.006]} /></Part>
      {children}
    </group>
  );
}

function Tree({ x, z, s = 1 }) {
  return (
    <group position={[x, TOP + 0.008, z]} scale={s}>
      <Part position-y={0.003} material={KERB}><cylinderGeometry args={[0.012, 0.012, 0.004, 12]} /></Part>
      <Part position-y={0.025} material={mat("#6b4a33")}><cylinderGeometry args={[0.0025, 0.0035, 0.05, 8]} /></Part>
      <Part position-y={0.058} material={mat(PAL.leaf)}><icosahedronGeometry args={[0.02, 1]} /></Part>
      <Part position={[0.008, 0.07, 0.004]} material={mat(PAL.leaf2)}><icosahedronGeometry args={[0.014, 1]} /></Part>
    </group>
  );
}

function StreetLamp({ x, z, ry }) {
  return (
    <group position={[x, TOP + 0.008, z]} rotation-y={ry}>
      <Part position-y={0.04} material={mat(PAL.slate)}><cylinderGeometry args={[0.0018, 0.0024, 0.08, 6]} /></Part>
      <Part position={[0, 0.08, 0.012]} material={mat(PAL.slate)}><boxGeometry args={[0.003, 0.003, 0.026]} /></Part>
      <mesh position={[0, 0.077, 0.024]} material={WHITE}><boxGeometry args={[0.008, 0.003, 0.012]} /></mesh>
    </group>
  );
}

// a signal head on a pole at a junction corner; onLamp(k, mesh) hands back its three lamps
function TrafficLight({ x, z, ry, onLamp }) {
  return (
    <group position={[x, TOP + 0.008, z]} rotation-y={ry}>
      <Part position-y={0.04} material={mat(PAL.slate)}><cylinderGeometry args={[0.002, 0.0025, 0.08, 6]} /></Part>
      <Part position-y={0.085} material={mat("#22262a")}><boxGeometry args={[0.012, 0.03, 0.008]} /></Part>
      {[0, 1, 2].map((k) => (
        <mesh key={k} ref={(el) => onLamp(k, el)} position={[0, 0.095 - k * 0.0095, 0.0045]} material={LAMPS[k][0]}><circleGeometry args={[0.0035, 12]} /></mesh>
      ))}
    </group>
  );
}

function Car({ color, refFn }) {
  return (
    <group ref={refFn}>
      <Part position-y={0.012} material={mat(color, 0.45)}><boxGeometry args={[0.03, 0.012, 0.058]} /></Part>
      <Part position={[0, 0.024, -0.004]} material={mat(color, 0.45)}><boxGeometry args={[0.026, 0.012, 0.03]} /></Part>
      <mesh position={[0, 0.024, 0.0115]} material={TINT}><boxGeometry args={[0.024, 0.01, 0.001]} /></mesh>
      {[-0.016, 0.016].flatMap((zz) => [-1, 1].map((sx) => (
        <mesh key={`${zz}${sx}`} position={[sx * 0.0155, 0.007, zz]} rotation-z={Math.PI / 2} material={MAT.dark}><cylinderGeometry args={[0.007, 0.007, 0.004, 12]} /></mesh>
      )))}
    </group>
  );
}

// Ambulance: rear box module, cab with a driver behind tinted glass, Battenburg sides, beacons, GPS puck,
// call sign on the roof. Front is +z; about 13 cm long at maquette scale.
function Ambulance({ refFn, roof, side, crew, chosen }) {
  return (
    <group ref={refFn}>
      <mesh position-y={0.01} material={MAT.dark}><boxGeometry args={[0.05, 0.008, 0.124]} /></mesh>
      <Part position={[0, 0.042, -0.02]} material={WHITE}><boxGeometry args={[0.056, 0.05, 0.084]} /></Part>
      {[1, -1].map((s) => (
        <group key={s}>
          <mesh position={[s * 0.0282, 0.034, -0.02]} rotation-y={(s * Math.PI) / 2}><planeGeometry args={[0.082, 0.016]} /><meshStandardMaterial map={side} roughness={0.5} /></mesh>
          <mesh position={[s * 0.0282, 0.054, -0.006]} rotation-y={(s * Math.PI) / 2} material={TINT}><planeGeometry args={[0.02, 0.012]} /></mesh>
          <Part position={[s * 0.031, 0.04, 0.05]} material={MAT.dark}><boxGeometry args={[0.006, 0.008, 0.003]} /></Part>
        </group>
      ))}
      {/* split rear doors with their windows */}
      <mesh position={[0, 0.042, -0.0622]} rotation-y={Math.PI} material={MAT.dark}><planeGeometry args={[0.0012, 0.046]} /></mesh>
      {[-0.012, 0.012].map((x) => (
        <mesh key={x} position={[x, 0.054, -0.0623]} rotation-y={Math.PI} material={TINT}><planeGeometry args={[0.016, 0.012]} /></mesh>
      ))}
      {/* the cab, the bonnet and the windscreen; the driver inside */}
      <Part position={[0, 0.031, 0.044]} material={WHITE}><boxGeometry args={[0.052, 0.034, 0.042]} /></Part>
      <Part position={[0, 0.024, 0.07]} material={WHITE}><boxGeometry args={[0.05, 0.02, 0.016]} /></Part>
      <mesh position={[0, 0.042, 0.0652]} rotation-x={-0.35} material={TINT}><planeGeometry args={[0.046, 0.016]} /></mesh>
      {[1, -1].map((s) => (
        <mesh key={s} position={[s * 0.0262, 0.04, 0.046]} rotation-y={(s * Math.PI) / 2} material={TINT}><planeGeometry args={[0.03, 0.013]} /></mesh>
      ))}
      <group ref={crew} position={[0.011, 0.026, 0.045]}>
        <mesh position-y={0.006} material={mat("#3d5c8a")}><boxGeometry args={[0.012, 0.012, 0.008]} /></mesh>
        <mesh position-y={0.018} material={mat("#c69c7a", 0.6)}><sphereGeometry args={[0.005, 10, 8]} /></mesh>
      </group>
      {/* the beacons, the GPS puck and antenna, the call sign */}
      <mesh position={[-0.012, 0.05, 0.05]} material={BEACON_R}><boxGeometry args={[0.018, 0.005, 0.008]} /></mesh>
      <mesh position={[0.012, 0.05, 0.05]} material={BEACON_B}><boxGeometry args={[0.018, 0.005, 0.008]} /></mesh>
      <mesh position={[0.016, 0.0685, -0.045]} material={chosen ? BLUE : MAT.dark}><cylinderGeometry args={[0.005, 0.006, 0.003, 14]} /></mesh>
      <mesh position={[-0.018, 0.076, -0.05]} material={MAT.dark}><cylinderGeometry args={[0.0008, 0.0008, 0.018, 5]} /></mesh>
      <mesh position={[0, 0.0672, -0.016]} rotation-x={-Math.PI / 2}><planeGeometry args={[0.05, 0.05]} /><meshStandardMaterial map={roof} roughness={0.6} /></mesh>
      {/* wheels with hubs */}
      {[-0.042, 0.048].flatMap((zz) => [-1, 1].map((sx) => (
        <group key={`${zz}${sx}`} position={[sx * 0.026, 0.011, zz]} rotation-z={Math.PI / 2}>
          <mesh material={MAT.dark}><cylinderGeometry args={[0.011, 0.011, 0.008, 16]} /></mesh>
          <mesh position-y={sx * 0.0042} material={KERB}><cylinderGeometry args={[0.005, 0.005, 0.001, 12]} /></mesh>
        </group>
      )))}
    </group>
  );
}

export default function EmergencyDispatch({ running = true, speed = 1, asleep }) {
  const clock = useRef({ t: 0, eta: "", lastCrumb: -1, crumb: 0 });
  const amb = useRef([]), crews = useRef([]), rings = useRef([]), crumbs = useRef([]), cars = useRef([]), dots = useRef([]);
  const pin = useRef(), ring = useRef(), bars = useRef([]), routes = useRef([[], []]), ops = useRef([]), screen = useRef(), board = useRef();
  const patient = useRef(), medic = useRef([]), medicAt = useRef(), stretcher = useRef(), lights = useRef([[], [], [], []]), patientRig = useRef([]);

  const tex = useMemo(() => {
    const roofSign = (id) => signTexture([id], { w: 256, h: 256, bg: "#f7f5f0", fg: "#d63b3b", font: "700 64px ui-monospace, Menlo, 'JetBrains Mono', monospace" });
    return {
      roofs: UNITS.map((u) => roofSign(u.id)),
      batten: canvasTex(256, 64, (g) => {
        for (let i = 0; i < 16; i++) for (let j = 0; j < 2; j++) {
          g.fillStyle = (i + j) % 2 ? "#2a7a3a" : "#ffd21f";
          g.fillRect(i * 16, j * 32, 16, 32);
        }
      }),
      map: canvasTex(512, 346, (g, w, h) => {
        g.fillStyle = "#0f1a22";
        g.fillRect(0, 0, w, h);
        g.strokeStyle = "#2e4a5c";
        g.lineWidth = (ROAD / 1.42) * w;
        const X = (x) => ((x + 0.71) / 1.42) * w, Z = (z) => ((z + 0.48) / 0.96) * h;
        XS.forEach((x) => { g.beginPath(); g.moveTo(X(x), 0); g.lineTo(X(x), h); g.stroke(); });
        ZS.forEach((z) => { g.beginPath(); g.moveTo(0, Z(z)); g.lineTo(w, Z(z)); g.stroke(); });
        g.fillStyle = "#1b2b36";
        g.fillRect(X(0.5), Z(0.23), X(0.7) - X(0.5), Z(0.44) - Z(0.23)); // the hospital
        g.fillStyle = "#7da6c4";
        g.font = "600 18px ui-monospace, Menlo, 'JetBrains Mono', monospace";
        g.fillText("MERS 999 · LIVE UNITS", 12, 22);
      }),
      board: canvasTex(512, 300, () => {}),
      calm: signTexture(["MERS 999", "NO OPEN CALLS"], { w: 512, h: 256, bg: "#0f1a22", fg: "#9fb6c8", font: "600 46px ui-monospace, Menlo, 'JetBrains Mono', monospace" }),
      call: signTexture(["999 · P1", "ROAD ACCIDENT"], { w: 512, h: 256, bg: "#e5383b", fg: "#fff4f2", font: "700 50px ui-monospace, Menlo, 'JetBrains Mono', monospace" }),
      sent: signTexture([`${UNITS[BEST].id} EN ROUTE`, "TRACKING LIVE"], { w: 512, h: 256, bg: "#2b6ff0", fg: "#f2f6ff", font: "700 44px ui-monospace, Menlo, 'JetBrains Mono', monospace" }),
      hosp: signTexture(["EMERGENCY"], { w: 512, h: 96, bg: "#d63b3b", fg: "#ffffff", font: "700 60px ui-monospace, Menlo, 'JetBrains Mono', monospace" }),
      beds: signTexture(["ER BEDS 3 / 12", "TRAUMA · ACCEPTING"], { w: 512, h: 160, bg: "#0f1a22", fg: "#7ee2a8", font: "700 40px ui-monospace, Menlo, 'JetBrains Mono', monospace" }),
      full: signTexture(["KLINIK", "NOT ACCEPTING"], { w: 512, h: 160, bg: "#0f1a22", fg: "#ff8a80", font: "700 40px ui-monospace, Menlo, 'JetBrains Mono', monospace" }),
      centre: signTexture(["MERS 999"], { w: 512, h: 110, bg: "#d63b3b", fg: "#ffffff", font: "700 60px ui-monospace, Menlo, 'JetBrains Mono', monospace" }),
      station: signTexture(["AMBULANS"], { w: 512, h: 110, bg: "#f7f5f0", fg: "#d63b3b", font: "700 60px ui-monospace, Menlo, 'JetBrains Mono', monospace" }),
      faces: {
        shop: [PAL.mint, PAL.rose, PAL.ochre, PAL.sage, PAL.cream].map((c) => facade("shop", c)),
        glass: facade("glass", "#b9cfd3"),
        condo: facade("condo", PAL.cream),
        hospital: facade("hospital", "#f2ede3"),
        station: facade("station", "#f2ede3"),
      },
    };
  }, []);

  // the blocks between the streets, each a raised pavement
  const blocks = useMemo(() => {
    const xs = [-0.71, ...XS, 0.71], zs = [-0.48, ...ZS, 0.48], out = [];
    for (let a = 0; a < xs.length - 1; a++) for (let b = 0; b < zs.length - 1; b++) {
      const x0 = xs[a] + (a ? ROAD / 2 : 0.01), x1 = xs[a + 1] - (a < xs.length - 2 ? ROAD / 2 : 0.01);
      const z0 = zs[b] + (b ? ROAD / 2 : 0.01), z1 = zs[b + 1] - (b < zs.length - 2 ? ROAD / 2 : 0.01);
      out.push({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0 });
    }
    return out;
  }, []);

  useFrame((_, dt) => {
    if (asleep?.current) return; // a still copy stands in for it (lib/centre/bake.js)
    const c = clock.current;
    const step = Math.min(dt, 0.05) * (running ? 1 : 0.35) * speed;
    c.t += step;
    const t = c.t % T.cycle;
    const reset = ss(T.reset, T.cycle, t);

    // the call, the pin and its ring
    const show = ss(T.pin, T.pin + 0.4, t) * (1 - ss(T.load, T.load + 0.5, t));
    pin.current.scale.setScalar(Math.max(0.001, show));
    const pulse = (t * 0.8) % 1;
    ring.current.scale.setScalar(0.4 + pulse * 1.6);
    RING.opacity = (1 - pulse) * 0.7 * show;
    const s = t < T.call ? tex.calm : t < T.route ? tex.call : t < T.reset ? tex.sent : tex.calm;
    if (screen.current.material.map !== s) setMap(screen.current.material, s);
    ops.current.forEach((o, i) => {
      if (!o) return;
      o.armR.rotation.x = -0.6 - (i ? 0.2 * Math.sin(t * 3) : 1.2 * bump(t, T.call + 0.3, 0.6));
      o.armL.rotation.x = -0.6;
    });

    // the scoring bars
    bars.current.forEach((b, i) => {
      const u = ss(T.score + i * 0.4, T.score + 0.5 + i * 0.4, t) * (1 - reset);
      const v = SCORES[i] ?? 0.03;
      b.scale.x = Math.max(0.001, v * u);
      b.position.x = -0.1 + 0.1 * v * u;
    });

    // the dispatched unit: to the scene, the crew loads, on to the hospital, back to the station at the reset
    let u0 = 0, onLeg = 0;
    if (t < T.scene) u0 = ss(T.go, T.scene, t);
    else if (t < T.toH) u0 = 1;
    else { onLeg = 1; u0 = ss(T.toH, T.arrive, t); }
    if (t > T.reset) { onLeg = 0; u0 = 0; }
    along(LEGS[onLeg], u0, P);
    const a = amb.current[BEST];
    a.position.set(P.x, TOP + 0.004, P.z);
    a.rotation.y = P.ry;
    const fade = t > T.arrive + 1.2 && t < T.reset ? 1 - ss(T.arrive + 1.2, T.reset, t) : t >= T.reset ? reset : 1;
    a.scale.setScalar(Math.max(0.001, fade));
    const lit = t > T.go && t < T.arrive;
    BEACON_R.emissiveIntensity = lit ? 1.4 * (0.5 + 0.5 * Math.sin(t * 14)) : 0;
    BEACON_B.emissiveIntensity = lit ? 1.4 * (0.5 - 0.5 * Math.sin(t * 14)) : 0;

    // the live ETA on the board, from the distance left on the leg at the drive's own pace
    let eta = "STANDING BY";
    if (t > T.route && t < T.scene) eta = `${UNITS[BEST].id} ETA ${((1 - u0) * LEGS[0].total * MIN_PER_UNIT).toFixed(1)} MIN`;
    else if (t >= T.scene && t < T.toH) eta = `${UNITS[BEST].id} ON SCENE`;
    else if (t >= T.toH && t < T.arrive) eta = `TO HOSPITAL ${((1 - u0) * LEGS[1].total * MIN_PER_UNIT).toFixed(1)} MIN`;
    else if (t >= T.arrive && t < T.reset) eta = "PATIENT HANDED OVER";
    if (eta !== c.eta) {
      c.eta = eta;
      drawBoard(board.current.material.map, eta);
    }

    // tracking: a GPS ring under every unit, dots on the wall map from the same positions, crumbs behind the one
    UNITS.forEach((un, i) => {
      const m = amb.current[i], r = rings.current[i], k = (t * 0.9 + i * 0.3) % 1;
      r.position.set(m.position.x, TOP + 0.0065, m.position.z);
      r.scale.setScalar(Math.max(0.001, (0.6 + k * 1.4) * m.scale.x));
      dots.current[i].position.set((m.position.x / 1.42) * 0.26, (-m.position.z / 0.96) * 0.176, 0.002);
    });
    GPS.opacity = 0.55 * (1 - ((t * 0.9) % 1));
    if (t < c.lastCrumb) c.lastCrumb = -1;
    if (lit && t - c.lastCrumb > 0.22) {
      c.lastCrumb = t;
      const cr = crumbs.current[c.crumb++ % crumbs.current.length];
      cr.position.set(P.x, TOP + 0.0068, P.z);
      cr.userData.born = t;
    }
    crumbs.current.forEach((cr) => {
      const age = t - (cr.userData.born ?? -99);
      cr.visible = age >= 0 && age < 2.6 && t < T.reset;
      cr.scale.setScalar(Math.max(0.001, 1 - age / 2.6));
    });

    // the routes draw on, segment by segment, in the lane
    LEGS.forEach((leg, k) => {
      const u = ss(k ? T.load + 0.1 : T.route, k ? T.toH : T.go, t) * (1 - reset);
      routes.current[k].forEach((m, j) => {
        const g = leg.segs[j], f = THREE.MathUtils.clamp((u * leg.total - g.start) / g.len, 0, 1);
        const dx = (g.x1 - g.x0) / g.len, dz = (g.z1 - g.z0) / g.len;
        m.scale.z = Math.max(0.001, f);
        m.position.set(g.x0 + (g.x1 - g.x0) * f * 0.5 + dz * LANE, TOP + 0.0062, g.z0 + (g.z1 - g.z0) * f * 0.5 - dx * LANE);
      });
    });

    // traffic: three cars round the middle block; they slow and pull to the kerb when the ambulance is near
    cars.current.forEach((car, i) => {
      const ud = car.userData;
      ud.u = ((ud.u ?? i / 3) + step * 0.035 * (ud.slow ?? 1)) % 1;
      along(LOOP, ud.u, Q);
      const near = lit ? Math.hypot(Q.x - P.x, Q.z - P.z) : 9;
      const yieldK = 1 - ss(0.08, 0.22, near);
      ud.slow = 1 - 0.85 * yieldK;
      ud.pull = (ud.pull ?? 0) + (yieldK - (ud.pull ?? 0)) * Math.min(1, step * 6);
      car.position.set(Q.x + Q.dz * 0.02 * ud.pull, TOP + 0.004, Q.z - Q.dx * 0.02 * ud.pull);
      car.rotation.y = Q.ry;
    });

    // traffic lights: a slow cycle, pre-empted to green as the ambulance comes up to the junction
    lights.current.forEach((heads, j) => {
      const [jx, jz] = JUNCTIONS[j];
      const pre = lit && Math.hypot(P.x - jx, P.z - jz) < 0.25;
      const phase = (t * 0.25 + j * 0.37) % 1;
      const on = pre ? 2 : phase < 0.45 ? 2 : phase < 0.55 ? 1 : 0;
      heads.forEach((m, k) => {
        const want = LAMPS[k][k === on ? 1 : 0];
        if (m && m.material !== want) m.material = want;
      });
    });

    // the scene: a paramedic with the stretcher; the patient goes aboard
    const crewOut = ss(T.scene, T.scene + 0.5, t) * (1 - ss(T.load, T.load + 0.4, t));
    medicAt.current.scale.setScalar(Math.max(0.001, crewOut));
    stretcher.current.scale.setScalar(Math.max(0.001, crewOut));
    stretcher.current.position.z = INCIDENT.z + 0.01 - 0.05 * ss(T.load - 0.8, T.load, t);
    patient.current.visible = t < T.load - 0.6;
    if (medic.current[0]) medic.current[0].armR.rotation.x = medic.current[0].armL.rotation.x = -0.9;
    crews.current.forEach((cr, i) => cr && (cr.visible = i !== BEST || !(t > T.scene && t < T.toH)));
  });

  return (
    <group>
      <Part position-y={0.03} material={MAT.wood}><boxGeometry args={[1.42, 0.06, 0.96]} /></Part>
      {/* tarmac under everything, pavements on top, lane lines and zebra crossings on the streets */}
      <mesh position={[0, TOP + 0.002, 0]} material={TARMAC}><boxGeometry args={[1.4, 0.004, 0.94]} /></mesh>
      {blocks.map((b, i) => (
        <Part key={i} position={[b.x, TOP + 0.006, b.z]} material={KERB}><boxGeometry args={[b.w, 0.008, b.d]} /></Part>
      ))}
      {XS.map((x) => [-0.4, -0.02, 0.36].map((z) => (
        <mesh key={`${x}${z}`} position={[x, TOP + 0.0042, z]} rotation-x={-Math.PI / 2} material={WHITE}><planeGeometry args={[0.003, 0.06]} /></mesh>
      )))}
      {ZS.map((z) => [-0.58, -0.16, 0.23, 0.6].map((x) => (
        <mesh key={`${x}${z}`} position={[x, TOP + 0.0042, z]} rotation-x={-Math.PI / 2} material={WHITE}><planeGeometry args={[0.06, 0.003]} /></mesh>
      )))}
      {JUNCTIONS.slice(0, 3).map(([jx, jz]) => (
        <group key={`${jx}${jz}`}>
          {Array.from({ length: 6 }, (_, k) => (
            <mesh key={k} position={[jx - ROAD / 2 + 0.01 + k * 0.018, TOP + 0.0043, jz - ROAD / 2 - 0.016]} rotation-x={-Math.PI / 2} material={WHITE}><planeGeometry args={[0.009, 0.024]} /></mesh>
          ))}
        </group>
      ))}

      {/* back left: the klinik that is not accepting */}
      <Building x={-0.55} z={-0.36} w={0.22} d={0.14} h={0.1} color="#efe6d2" face={tex.faces.hospital}>
        <mesh position={[0, 0.07, 0.0715]}><planeGeometry args={[0.15, 0.047]} /><meshStandardMaterial map={tex.full} emissive="#ffffff" emissiveMap={tex.full} emissiveIntensity={0.3} /></mesh>
      </Building>
      <Tree x={-0.66} z={-0.27} />
      <Tree x={-0.44} z={-0.27} s={0.8} />

      {/* back middle: the ambulance station, roller doors to the street, its flag */}
      <Building x={-0.17} z={-0.37} w={0.3} d={0.14} h={0.08} color="#f2ede3" face={tex.faces.station} roof={PAL.terracotta}>
        <mesh position={[0, 0.095, 0.0715]}><planeGeometry args={[0.14, 0.03]} /><meshStandardMaterial map={tex.station} /></mesh>
        <Part position={[0.13, 0.08, 0.06]} material={KERB}><cylinderGeometry args={[0.0015, 0.0015, 0.16, 6]} /></Part>
        <mesh position={[0.143, 0.145, 0.06]} material={mat("#d63b3b", 0.6, { side: THREE.DoubleSide })}><planeGeometry args={[0.024, 0.014]} /></mesh>
      </Building>

      {/* back right: a teal glass office tower, an ochre annexe and a condo slab */}
      <Building x={0.18} z={-0.36} w={0.16} d={0.14} h={0.3} color="#9fbcc2" face={tex.faces.glass} roof={PAL.slate}>
        <Part position={[0.03, 0.315, 0.02]} material={mat(PAL.slate)}><boxGeometry args={[0.05, 0.02, 0.04]} /></Part>
        <Part position={[-0.04, 0.33, -0.03]} material={KERB}><cylinderGeometry args={[0.012, 0.012, 0.035, 14]} /></Part>
      </Building>
      <Building x={0.36} z={-0.37} w={0.08} d={0.12} h={0.18} color={PAL.ochre} face={tex.faces.glass} />
      <Building x={0.58} z={-0.37} w={0.2} d={0.12} h={0.22} color={PAL.cream} face={tex.faces.condo} roof={PAL.terracotta} />

      {/* middle row: shophouses, each its own colour, and a small square with trees round a fountain */}
      {[PAL.mint, PAL.rose, PAL.ochre, PAL.sage, PAL.cream].map((col, i) => (
        <Building key={col} x={-0.655 + i * 0.0496} z={0.045} w={0.048} d={0.12} h={0.085 + (i % 2) * 0.014} color={col} face={tex.faces.shop[i]} roof={[PAL.terracotta, PAL.brick, "#b98a5e"][i % 3]} />
      ))}
      {[[-0.2, -0.07], [-0.06, 0.07], [-0.2, 0.07], [-0.06, -0.07]].map(([x, z]) => <Tree key={`${x}${z}`} x={x} z={z} />)}
      <Part position={[-0.13, TOP + 0.012, 0]} material={mat(PAL.sage)}><cylinderGeometry args={[0.04, 0.04, 0.006, 28]} /></Part>
      <Part position={[-0.13, TOP + 0.024, 0]} material={KERB}><cylinderGeometry args={[0.006, 0.01, 0.02, 14]} /></Part>
      {/* two terraces back to back, one facing each street, roofs in three clays */}
      {[PAL.rose, PAL.teal, PAL.ochre, PAL.mint].flatMap((col, i) => [0.06, -0.06].map((z, r) => (
        <Building key={`${col}${z}`} x={0.12 + i * 0.065} z={z} w={0.063} d={0.105} h={0.08 + ((i + r) % 2) * 0.016} color={r ? [PAL.sage, PAL.cream, PAL.rose, PAL.ochre][i] : col} face={tex.faces.shop[(i + 2 + r) % 5]} roof={[PAL.terracotta, PAL.brick, "#b98a5e", PAL.slate][(i + r) % 4]} />
      )))}
      <Building x={0.58} z={0.0} w={0.2} d={0.18} h={0.14} color={PAL.teal} face={tex.faces.glass} roof={PAL.slate} />

      {/* front left: the MERS 999 call centre, cut open: two operators, the wall map with live dots */}
      <group position={[-0.56, TOP + 0.008, 0.33]}>
        <Part position={[0, 0.002, 0]} material={mat("#d8d2c6")}><boxGeometry args={[0.26, 0.004, 0.2]} /></Part>
        <Part position={[0, 0.07, -0.098]} material={mat(PAL.cream)}><boxGeometry args={[0.26, 0.14, 0.006]} /></Part>
        <Part position={[-0.128, 0.07, 0]} material={mat(PAL.cream)}><boxGeometry args={[0.006, 0.14, 0.2]} /></Part>
        <mesh position={[-0.09, 0.15, -0.0945]}><planeGeometry args={[0.07, 0.016]} /><meshStandardMaterial map={tex.centre} /></mesh>
        <group position={[0.03, 0.08, -0.094]}>
          <Part position-z={-0.002} material={MAT.dark}><boxGeometry args={[0.27, 0.185, 0.004]} /></Part>
          <mesh><planeGeometry args={[0.26, 0.176]} /><meshStandardMaterial map={tex.map} emissive="#ffffff" emissiveMap={tex.map} emissiveIntensity={0.35} /></mesh>
          {UNITS.map((u, i) => (
            <mesh key={u.id} ref={(el) => el && (dots.current[i] = el)} material={i === BEST ? BLUE : mat(SCORES[i] === null ? "#8a8f96" : "#cfd6dd")}><circleGeometry args={[0.006, 14]} /></mesh>
          ))}
          <mesh position={[(INCIDENT.x / 1.42) * 0.26, (-INCIDENT.z / 0.96) * 0.176, 0.002]} material={PIN}><circleGeometry args={[0.007, 14]} /></mesh>
        </group>
        {[-0.06, 0.05].map((x, i) => (
          <group key={x} position={[x, 0, 0]}>
            <Part position={[0, 0.045, -0.02]} material={MAT.wood}><boxGeometry args={[0.09, 0.006, 0.04]} /></Part>
            {[-0.04, 0.04].map((dx) => (
              <Part key={dx} position={[dx, 0.022, -0.02]} material={mat(PAL.slate)}><boxGeometry args={[0.004, 0.044, 0.036]} /></Part>
            ))}
            <Part position={[0, 0.068, -0.03]} material={MAT.dark}><boxGeometry args={[0.05, 0.03, 0.003]} /></Part>
            {i === 0 && <mesh ref={screen} position={[0, 0.068, -0.0283]}><planeGeometry args={[0.046, 0.026]} /><meshStandardMaterial map={tex.calm} emissive="#ffffff" emissiveMap={tex.calm} emissiveIntensity={0.3} /></mesh>}
            <group position={[0, 0, 0.03]} rotation-y={Math.PI} scale={0.5}>
              <Mannequin rigs={ops} slot={i} material={mat(i ? "#3d5c8a" : PAL.rose)} />
              <Part position-y={0.15} rotation-x={Math.PI / 2} material={MAT.dark}><torusGeometry args={[0.017, 0.002, 6, 20, Math.PI]} /></Part>
            </group>
          </group>
        ))}
      </group>

      {/* front middle: the dispatch board, every unit's score and the live ETA */}
      <group position={[-0.2, TOP + 0.008, 0.38]}>
        {[-0.11, 0.11].map((x) => (
          <Part key={x} position={[x, 0.09, 0]} material={mat(PAL.slate)}><boxGeometry args={[0.01, 0.18, 0.01]} /></Part>
        ))}
        <Part position-y={0.13} material={MAT.dark}><boxGeometry args={[0.23, 0.14, 0.01]} /></Part>
        <mesh ref={board} position={[0, 0.13, 0.0055]}><planeGeometry args={[0.22, 0.129]} /><meshStandardMaterial map={tex.board} emissive="#ffffff" emissiveMap={tex.board} emissiveIntensity={0.3} /></mesh>
        {UNITS.map((u, i) => (
          <mesh key={u.id} ref={(el) => el && (bars.current[i] = el)} position={[-0.1, 0.054 - i * 0.008, 0.0065]} material={i === BEST ? BLUE : mat("#8a8f96")}><boxGeometry args={[0.2, 0.005, 0.001]} /></mesh>
        ))}
      </group>
      <Tree x={-0.04} z={0.42} />

      {/* the crash on the corner past the junction, the pin over it, the patient, the paramedic, the stretcher */}
      <group position={[INCIDENT.x, TOP + 0.008, INCIDENT.z]}>
        <group position={[-0.03, 0, -0.02]} rotation-y={0.5}><Car color={PAL.ochre} /></group>
        <group position={[0.025, 0, 0.012]} rotation-y={-1.1}><Car color={PAL.slate} /></group>
        {[[0.0, 0.02], [0.01, -0.01], [-0.01, 0.0]].map(([x, z]) => (
          <mesh key={`${x}${z}`} position={[x, 0.002, z]} rotation-x={-Math.PI / 2} material={WHITE}><circleGeometry args={[0.002, 6]} /></mesh>
        ))}
        <group ref={patient} position={[-0.06, 0.004, 0.04]} rotation-z={Math.PI / 2} scale={0.4}><Mannequin rigs={patientRig} /></group>
        <group ref={medicAt} position={[-0.085, 0, 0.0]} rotation-y={1.2} scale={0.45}><Mannequin rigs={medic} material={mat("#e86f2c")} /></group>
      </group>
      <group ref={stretcher} position={[INCIDENT.x - 0.065, TOP + 0.008, INCIDENT.z + 0.01]}>
        <Part position-y={0.016} material={WHITE}><boxGeometry args={[0.022, 0.004, 0.06]} /></Part>
        {[-0.022, 0.022].map((z) => (
          <Part key={z} position={[0, 0.008, z]} material={mat(PAL.slate)}><boxGeometry args={[0.018, 0.012, 0.002]} /></Part>
        ))}
      </group>
      <group ref={pin} position={[INCIDENT.x, TOP + 0.008, INCIDENT.z]}>
        <Part position-y={0.13} material={PIN}><sphereGeometry args={[0.018, 16, 12]} /></Part>
        <Part position-y={0.095} rotation-x={Math.PI} material={PIN}><coneGeometry args={[0.013, 0.055, 14]} /></Part>
        <mesh ref={ring} rotation-x={-Math.PI / 2} position-y={0.001} material={RING}><ringGeometry args={[0.035, 0.042, 40]} /></mesh>
      </group>

      {/* front right: the hospital, an ER canopy over the ambulance bay with its bed readiness, a helipad */}
      <Building x={0.6} z={0.34} w={0.2} d={0.2} h={0.16} color="#f2ede3" face={tex.faces.hospital}>
        <Part position={[0.03, 0.2, -0.02]} material={mat("#f2ede3")}><boxGeometry args={[0.12, 0.08, 0.12]} /></Part>
        <Part position={[0.03, 0.242, -0.02]} material={mat(PAL.slate)}><cylinderGeometry args={[0.045, 0.045, 0.004, 28]} /></Part>
        <mesh position={[0.03, 0.2445, -0.02]} rotation-x={-Math.PI / 2}><ringGeometry args={[0.032, 0.036, 28]} /><meshBasicMaterial color="#ffd21f" /></mesh>
        <mesh position={[0.03, 0.2446, -0.02]} rotation-x={-Math.PI / 2} material={WHITE}><planeGeometry args={[0.006, 0.03]} /></mesh>
        <mesh position={[0.03, 0.2446, -0.02]} rotation-x={-Math.PI / 2} rotation-z={Math.PI / 2} material={WHITE}><planeGeometry args={[0.006, 0.026]} /></mesh>
        <mesh position={[0.06, 0.13, 0.1012]} material={mat("#d63b3b", 0.5)}><planeGeometry args={[0.01, 0.034]} /></mesh>
        <mesh position={[0.06, 0.13, 0.1012]} material={mat("#d63b3b", 0.5)}><planeGeometry args={[0.034, 0.01]} /></mesh>
      </Building>
      <group position={[0.5, TOP + 0.008, 0.3]}>
        <Part position-y={0.07} material={WHITE}><boxGeometry args={[0.1, 0.008, 0.09]} /></Part>
        {[-0.04, 0.04].map((z) => (
          <Part key={z} position={[-0.045, 0.035, z]} material={mat(PAL.slate)}><cylinderGeometry args={[0.002, 0.002, 0.07, 6]} /></Part>
        ))}
        <mesh position={[-0.051, 0.07, 0]} rotation-y={-Math.PI / 2}><planeGeometry args={[0.09, 0.016]} /><meshStandardMaterial map={tex.hosp} /></mesh>
        <mesh position={[0.0, 0.105, -0.046]}><planeGeometry args={[0.09, 0.028]} /><meshStandardMaterial map={tex.beds} emissive="#ffffff" emissiveMap={tex.beds} emissiveIntensity={0.3} /></mesh>
        <Part position={[0, 0.088, -0.046]} material={mat(PAL.slate)}><boxGeometry args={[0.004, 0.026, 0.004]} /></Part>
      </group>
      <Tree x={0.67} z={0.21} s={0.9} />

      {/* street furniture: lamps along the streets, traffic lights at the junctions */}
      {[[-0.58, -0.25], [-0.2, -0.25], [0.24, -0.25], [-0.58, 0.24], [0.24, 0.24], [-0.29, 0.07], [0.49, 0.06], [0.11, -0.09]].map(([x, z]) => (
        <StreetLamp key={`${x}${z}`} x={x} z={z} ry={z < 0 ? Math.PI : 0} />
      ))}
      {JUNCTIONS.map(([jx, jz], j) => (
        <TrafficLight key={j} x={jx + ROAD / 2 + 0.008} z={jz + ROAD / 2 + 0.008} ry={0.8} onLamp={(k, el) => el && (lights.current[j][k] = el)} />
      ))}

      {/* the routes, blue in the lane */}
      {LEGS.map((leg, k) => leg.segs.map((g, j) => (
        <mesh key={`${k}${j}`} ref={(el) => el && (routes.current[k][j] = el)} rotation-y={g.ry} material={BLUE}>
          <boxGeometry args={[0.012, 0.0015, g.len]} />
        </mesh>
      )))}

      {/* the units, their GPS rings, the breadcrumb trail */}
      {UNITS.map((u, i) => (
        <group key={u.id}>
          <group position={[u.at[0] + Math.cos(u.heading) * LANE, TOP + 0.004, u.at[1] - Math.sin(u.heading) * LANE]} rotation-y={u.heading} ref={(el) => el && (amb.current[i] = el)}>
            <Ambulance roof={tex.roofs[i]} side={tex.batten} crew={(el) => el && (crews.current[i] = el)} chosen={i === BEST} />
          </group>
          <mesh ref={(el) => el && (rings.current[i] = el)} rotation-x={-Math.PI / 2} material={i === BEST ? GPS : GPS_IDLE}><ringGeometry args={[0.07, 0.076, 40]} /></mesh>
        </group>
      ))}
      {Array.from({ length: 12 }, (_, k) => (
        <mesh key={k} ref={(el) => el && (crumbs.current[k] = el)} rotation-x={-Math.PI / 2} material={CRUMB} visible={false}><circleGeometry args={[0.005, 10]} /></mesh>
      ))}
      {[PAL.terracotta, PAL.teal, PAL.ochre].map((col, i) => (
        <Car key={col} color={col} refFn={(el) => el && (cars.current[i] = el)} />
      ))}
    </group>
  );
}
