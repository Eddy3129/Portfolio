"use client";

// No. 05 · FinIntel (Pelita Technologies, AmBank HackLab 2.0, 2nd Runner-Up), as a market-intelligence floor in a
// Kuala Lumpur tower, the city behind the window wall. On the left, the data side: a scraper arm (Playwright)
// with a browser window for a hand takes a filing off the Bursa announcements board and feeds the ETL machine,
// whose three stages (extract, transform, load) turn it into chunks and then vectors that slide into the
// Milvus cabinet. On the right, the agent side, laid out as the team's own diagram (LangGraph): an analyst asks,
// the supervisor agent parses the intent and routes one task to each of four agents, sent as light along the floor
// tracks; they work in parallel (sentiment on the news, alerts on risks and anomalies, financial metrics, RAG
// retrieval from the Milvus drawers), and their findings come back to the evidence aggregation tray as cited
// cards. The reinforced response prints with one citation tab per agent and goes to the analyst's dashboard
// (FastAPI behind a Next.js dashboard: real-time alerts, AI copilot, company view).
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { Part, MAT, PAL, mat, brand, signTexture, Mannequin, ss, bump } from "./maquette";

// ---- the model: four agents, their findings, the timeline ----
const TOP = 0.06;
const SENTIMENT = -0.62, DE = 2.1, FILINGS = 4; // the findings the floor reports (news sentiment, debt / equity, filings retrieved)
export const AGENTS = [
  { key: "RAG", says: ["RAG", `${FILINGS} FILINGS`], x: -0.15, color: PAL.teal, rug: "#b4d0d4", job: "MILVUS RETRIEVAL" },
  { key: "SENTIMENT", says: ["SENTIMENT", `NEG ${SENTIMENT}`], x: 0.07, color: PAL.ochre, rug: "#ecd6a6", job: "NEWS SENTIMENT" },
  { key: "FINANCIAL", says: ["FINANCIAL", `D/E ${DE}x`], x: 0.29, color: PAL.navy, rug: "#b3bfd3", job: "QUANT METRICS" },
  { key: "ALERT", says: ["ALERT", "RISK FLAG"], x: 0.51, color: PAL.terracotta, rug: "#e9bfac", job: "RISKS · ANOMALIES" },
];
const AZ = -0.17, SCREEN_Z = -0.34; // the agents' row, and their screens behind them
const SUP = { x: 0.18, z: 0.07 };
const TRAY = { x: 0.07, z: 0.28 }, PRINTER = { x: 0.27, z: 0.28 }, DESK = { x: 0.52, z: 0.3 };
const BOARD = { x: -0.5, z: -0.38 }, ARM = { x: -0.37, z: -0.24 }, BELT_X = -0.56, CAB = { x: -0.55, z: 0.33 };
const STAGES = [{ z: -0.16, name: "EXTRACT", color: PAL.ochre }, { z: -0.02, name: "TRANSFORM", color: PAL.teal }, { z: 0.12, name: "LOAD", color: PAL.sage }];
const RAG_TABLE = { x: -0.235, z: -0.11 };
const T = { reach: 0.9, carry: 1.1, drop: 2.0, etl: 2.3, ask: 3.2, parse: 4.0, dispatch: 4.8, work: 5.6, back: 9.0, aggregate: 10.4, print: 10.7, deliver: 11.7, done: 12.5, cycle: 16 };
const SH = 0.07, L1 = 0.13, L2 = 0.12; // the scraper arm: shoulder height and its two links

// the supervisor's routing tracks, from the dais edge to each agent's base
const TRACKS = AGENTS.map((a) => {
  const dx = a.x - SUP.x, dz = AZ - SUP.z, len = Math.hypot(dx, dz), ux = dx / len, uz = dz / len;
  const x0 = SUP.x + ux * 0.095, z0 = SUP.z + uz * 0.095, x1 = a.x - ux * 0.05, z1 = AZ - uz * 0.05;
  return { x0, z0, x1, z1, len: Math.hypot(x1 - x0, z1 - z0), ry: Math.atan2(dx, dz), face: Math.atan2(SUP.x - a.x, SUP.z - AZ) };
});

// two-link IK for the scraper arm: yaw, shoulder and elbow angles to put its hand at a world point
function ik(px, py, pz, out) {
  const dx = px - ARM.x, dz = pz - ARM.z, h = py - (TOP + SH);
  const r = Math.hypot(dx, dz), d = Math.hypot(r, h), k = Math.min(1, (L1 + L2 - 0.003) / d);
  const c2 = THREE.MathUtils.clamp(((r * k) ** 2 + (h * k) ** 2 - L1 * L1 - L2 * L2) / (2 * L1 * L2), -1, 1);
  out[0] = Math.atan2(-dz, dx);
  out[2] = -Math.acos(c2);
  out[1] = Math.atan2(h * k, r * k) - Math.atan2(L2 * Math.sin(out[2]), L1 + L2 * Math.cos(out[2]));
  return out;
}
const fly = (out, a, b, u, lift) => out.lerpVectors(a, b, u).setY(out.y + Math.sin(u * Math.PI) * lift);
const V = new THREE.Vector3(), W2 = new THREE.Vector3(), A = new THREE.Vector3(), B = new THREE.Vector3(), Q4 = new THREE.Quaternion(), J = [0, 0, 0];
const ARM_REST = new THREE.Vector3(-0.42, TOP + 0.25, -0.2), ARM_BOARD = new THREE.Vector3(BOARD.x + 0.03, TOP + 0.22, BOARD.z + 0.03), ARM_HOPPER = new THREE.Vector3(BELT_X, TOP + 0.19, STAGES[0].z);

// ---- materials ----
const RED = brand("#e8312a", 0.25);
const GLOWS = {};
const glow = (hex, k = 0.6) => (GLOWS[hex + k] ??= new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: k, roughness: 0.4 }));
const PULSE = AGENTS.map((a) => new THREE.MeshBasicMaterial({ color: new THREE.Color(a.color).lerp(new THREE.Color("#ffffff"), 0.35) }));
const CARD = mat("#f7f3ea", 0.85);
const VEC = glow("#6fd3c6", 0.8);
const FLOOR = mat("#e6dfd2", 0.9), SLATE = mat(PAL.slate, 0.6), CAB_BODY = mat("#34495a", 0.6), BELT = mat("#2f2c2a", 0.9);
const LED = [mat("#22303a", 0.5), glow("#4fb3a6", 0.35), glow("#9ff5e6", 1.3), glow("#ff6a5e", 1.1)]; // off, idle, ingest, query
const BEACON = new THREE.MeshStandardMaterial({ color: "#ff3b30", emissive: "#ff2010", emissiveIntensity: 0, roughness: 0.4 });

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
const MONO = (px, wt = 700) => `${wt} ${px}px ui-monospace, Menlo, monospace`;

// the city behind the glass at dusk: Petronas Twin Towers with their skybridge, KL Tower, Merdeka 118
function skyline(g, w, h) {
  const sky = g.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, "#9fb9c6");
  sky.addColorStop(0.6, "#efd3b4");
  sky.addColorStop(1, "#e9b9a0");
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  const block = (x, bw, top, col, lit) => {
    g.fillStyle = col;
    g.fillRect(x, top, bw, h - top);
    if (!lit) return;
    g.fillStyle = "rgba(255,226,160,0.55)";
    for (let y = top + 8; y < h - 6; y += 12) for (let k = x + 4; k < x + bw - 5; k += 9) if ((k * 7 + y * 3) % 5 < 3) g.fillRect(k, y, 4, 5);
  };
  [[0, 90, 200], [80, 70, 230], [140, 110, 190], [400, 80, 215], [470, 60, 240], [700, 90, 205], [790, 70, 225], [930, 94, 200]].forEach(([x, bw, top]) => block(x, bw, top, "#b2bcc1", false));
  [[30, 50, 170], [210, 60, 150], [360, 44, 175], [520, 50, 160], [740, 46, 140], [900, 70, 165], [980, 44, 185]].forEach(([x, bw, top]) => block(x, bw, top, "#7d8b95", true));
  // KL Tower: shaft, pod, mast
  g.fillStyle = "#5b6770";
  g.fillRect(296, 120, 12, h - 120);
  g.beginPath();
  g.ellipse(302, 112, 22, 14, 0, 0, Math.PI * 2);
  g.fill();
  g.fillRect(300, 40, 4, 64);
  // Petronas Twin Towers: stepped tiers to a pinnacle, joined by the skybridge
  [958, 1000].forEach((cx) => {
    g.fillStyle = "#4f5b64";
    [[17, 300, 95], [15, 95, 70], [12, 70, 52], [9, 52, 38], [5, 38, 26]].forEach(([hw, y0, y1]) => g.fillRect(cx - hw, y1, hw * 2, y0 - y1));
    g.fillRect(cx - 2, 2, 4, 26);
    g.fillStyle = "rgba(255,255,255,0.18)";
    for (let k = -14; k < 14; k += 5) g.fillRect(cx + k, 96, 2, h - 96);
  });
  g.fillStyle = "#4f5b64";
  g.fillRect(973, 168, 12, 8);
  g.fillRect(970, 176, 18, 5);
  // Merdeka 118: a faceted taper and its spire
  g.fillStyle = "#5b6770";
  g.beginPath();
  g.moveTo(600, h);
  g.lineTo(612, 70);
  g.lineTo(632, 40);
  g.lineTo(652, 70);
  g.lineTo(664, h);
  g.fill();
  g.fillRect(630, 0, 4, 44);
}

function paintAgent(t, i, v) {
  const g = t.image.getContext("2d"), w = t.image.width, h = t.image.height, a = AGENTS[i];
  const on = a.key === "ALERT" && v > 0;
  g.fillStyle = on ? "#b8231d" : "#151a1e";
  g.fillRect(0, 0, w, h);
  g.fillStyle = on ? "#e8312a" : a.color;
  g.fillRect(0, 0, w, 42);
  g.fillStyle = "#fff8ee";
  g.font = MONO(24);
  g.fillText(`${a.key} AGENT`, 14, 29);
  g.font = MONO(16, 600);
  g.fillStyle = on ? "#ffd6d2" : "#8fa0aa";
  g.fillText(a.job, 14, 66);
  if (a.key === "SENTIMENT") {
    [["#d0574a", 1, 1.4], ["#8a8f96", 1.4, 1.6], ["#6f9a5e", 1.6, 2]].forEach(([c, s0, s1]) => {
      g.strokeStyle = c;
      g.lineWidth = 16;
      g.beginPath();
      g.arc(170, 168, 74, s0 * Math.PI, s1 * Math.PI);
      g.stroke();
    });
    g.fillStyle = "#cfd8de";
    g.font = MONO(15);
    g.fillText("NEG", 70, 196);
    g.fillText("POS", 240, 196);
    g.font = MONO(28);
    g.fillStyle = "#ffd9a0";
    g.fillText(`${v >= 0 ? "+" : ""}${v.toFixed(2)}`, 128, 222);
  } else if (a.key === "FINANCIAL") {
    g.fillStyle = "#e6ecf5";
    g.font = MONO(30);
    g.fillText("D/E", 18, 120);
    g.fillText(`${v.toFixed(1)}x`, 18, 160);
    g.strokeStyle = "#3a4650";
    g.lineWidth = 2;
    for (let y = 80; y <= 190; y += 22) { g.beginPath(); g.moveTo(170, y); g.lineTo(320, y); g.stroke(); }
    g.fillStyle = "#cfd8de";
    g.font = MONO(18);
    g.fillText("DEBT", 178, 216);
    g.fillText("EQUITY", 252, 216);
  } else if (a.key === "RAG") {
    g.fillStyle = "#e6f4f2";
    g.font = MONO(52);
    g.fillText(`${v}/${FILINGS}`, 18, 140);
    g.font = MONO(18);
    g.fillText("FILINGS", 22, 172);
    for (let k = 0; k < v; k++) {
      g.fillStyle = "#f3efe6";
      g.fillRect(190 + k * 28, 96 - k * 6, 70, 92);
      g.fillStyle = "#4f8a96";
      for (let l = 0; l < 5; l++) g.fillRect(198 + k * 28, 110 - k * 6 + l * 14, 50, 4);
    }
  } else {
    g.fillStyle = on ? "#fff4f2" : "#8fa0aa";
    g.font = MONO(on ? 46 : 30);
    g.fillText(on ? "RISK FLAG" : "SCANNING…", 18, 140);
    g.font = MONO(18);
    g.fillText(on ? "PUSHED TO DASHBOARD" : "NEWS · FILINGS · PRICES", 18, 190);
  }
  t.needsUpdate = true;
}

function paintSup(t, line, sub) {
  const g = t.image.getContext("2d"), w = t.image.width, h = t.image.height;
  g.fillStyle = "#151a1e";
  g.fillRect(0, 0, w, h);
  g.fillStyle = "#e8312a";
  g.fillRect(0, 0, w, 44);
  g.fillStyle = "#fff4f2";
  g.font = MONO(26);
  g.fillText("SUPERVISOR AGENT", 14, 31);
  g.fillStyle = "#ffd6d2";
  g.font = MONO(36);
  g.fillText(line, 14, 102);
  g.fillStyle = "#9fb0bb";
  g.font = MONO(20, 600);
  g.fillText(sub, 14, 144);
  t.needsUpdate = true;
}

function paintTray(t, n) {
  const g = t.image.getContext("2d"), w = t.image.width, h = t.image.height;
  g.fillStyle = "#1d1915";
  g.fillRect(0, 0, w, h);
  g.fillStyle = "#e9c98f";
  g.font = MONO(34);
  g.textAlign = "center";
  g.fillText(`EVIDENCE ${n}/${AGENTS.length}`, w / 2, 62);
  g.textAlign = "left";
  t.needsUpdate = true;
}

// the analyst's dashboard: company view, copilot, real-time alert
function paintDash(t, phase, n, alert) {
  const g = t.image.getContext("2d"), w = t.image.width, h = t.image.height;
  g.fillStyle = "#11161a";
  g.fillRect(0, 0, w, h);
  g.fillStyle = "#e8312a";
  g.fillRect(0, 0, w, 40);
  g.fillStyle = "#fff4f2";
  g.font = MONO(24);
  g.fillText("FININTEL · COMPANY VIEW", 14, 28);
  // a price panel on the left
  g.fillStyle = "#1a2228";
  g.fillRect(12, 52, 200, 200);
  g.strokeStyle = "#7ee2a8";
  g.lineWidth = 3;
  g.beginPath();
  [150, 140, 152, 128, 134, 118, 126, 140, 168, 176, 190].forEach((y, k) => (k ? g.lineTo(24 + k * 18, y + 20) : g.moveTo(24, y + 20)));
  g.stroke();
  g.fillStyle = "#8fa0aa";
  g.font = MONO(16, 600);
  g.fillText("BURSA · LIVE", 22, 76);
  // the copilot on the right
  g.fillStyle = "#1a2228";
  g.fillRect(224, 52, 276, 200);
  g.fillStyle = "#8fa0aa";
  g.fillText("AI COPILOT", 236, 76);
  g.fillStyle = "#e6ecf0";
  g.font = MONO(20);
  if (phase === 0) g.fillText("ASK FININTEL…", 236, 120);
  else {
    g.fillText("Q: RISK OUTLOOK?", 236, 108);
    if (phase === 1) {
      g.fillStyle = "#ffd9a0";
      g.fillText(`AGENTS ${n}/${AGENTS.length}`, 236, 150);
    } else {
      g.fillStyle = "#e8312a";
      g.fillRect(236, 120, 150, 36);
      g.fillStyle = "#fff4f2";
      g.fillText("RISK FLAG", 246, 145);
      g.fillStyle = "#cfd8de";
      g.font = MONO(16, 600);
      g.fillText(`SENTIMENT ${SENTIMENT}`, 236, 180);
      g.fillText(`D/E ${DE}x · ${FILINGS} FILINGS`, 236, 202);
      g.fillStyle = "#e9c98f";
      g.fillRect(236, 214, 150, 28);
      g.fillStyle = "#1d1915";
      g.font = MONO(18);
      g.fillText(`${AGENTS.length} CITATIONS`, 246, 235);
    }
  }
  if (alert) {
    g.fillStyle = "#b8231d";
    g.fillRect(12, 262, 488, 46);
    g.fillStyle = "#fff4f2";
    g.font = MONO(22);
    g.fillText("▲ ALERT · RISK & ANOMALY", 26, 293);
  }
  t.needsUpdate = true;
}

// ---- parts ----
function Plant({ x, z, s = 1 }) {
  return (
    <group position={[x, TOP, z]} scale={s}>
      <Part position-y={0.025} material={mat(PAL.terracotta)} threshold={50}><cylinderGeometry args={[0.024, 0.018, 0.05, 18]} /></Part>
      <mesh position-y={0.049} material={mat("#5a4636")}><cylinderGeometry args={[0.022, 0.022, 0.002, 18]} /></mesh>
      <Part position-y={0.09} material={mat(PAL.leaf)} edges={false}><icosahedronGeometry args={[0.034, 1]} /></Part>
      <Part position={[0.018, 0.12, 0.008]} material={mat(PAL.leaf2)} edges={false}><icosahedronGeometry args={[0.024, 1]} /></Part>
      <Part position={[-0.015, 0.13, -0.01]} material={mat(PAL.sage)} edges={false}><icosahedronGeometry args={[0.02, 1]} /></Part>
    </group>
  );
}

// a low glass partition along z, slate-framed (kept low so it never hides the floor as the turntable turns)
function Partition({ x, z0, z1 }) {
  const len = z1 - z0, zc = (z0 + z1) / 2;
  return (
    <group position={[x, TOP, zc]}>
      <mesh position-y={0.05} material={MAT.glass}><boxGeometry args={[0.003, 0.09, len]} /></mesh>
      <Part position-y={0.097} material={SLATE}><boxGeometry args={[0.006, 0.006, len + 0.006]} /></Part>
      {[-len / 2, len / 2].map((dz) => (
        <Part key={dz} position={[0, 0.05, dz]} material={SLATE}><boxGeometry args={[0.007, 0.1, 0.007]} /></Part>
      ))}
    </group>
  );
}

// a robot on a wheel base: accent chest panel, shoulder pivots, and a head by kind (each agent its own)
function Robot({ x, z, face, color, kind, s = 1, head, arm, children }) {
  const C = mat(color, 0.5), E = glow(kind === "lead" ? "#fff4f2" : color, 0.9);
  return (
    <group position={[x, TOP, z]} rotation-y={face} scale={s}>
      <Part position-y={0.007} material={MAT.dark}><cylinderGeometry args={[0.036, 0.04, 0.014, 24]} /></Part>
      <mesh position-y={0.015} rotation-x={-Math.PI / 2} material={C}><torusGeometry args={[0.034, 0.003, 6, 28]} /></mesh>
      <Part position-y={0.03} material={MAT.shade}><cylinderGeometry args={[0.012, 0.016, 0.03, 14]} /></Part>
      <Part position-y={0.078} material={MAT.clay}><boxGeometry args={[0.072, 0.066, 0.05]} /></Part>
      <Part position={[0, 0.082, 0.026]} material={C}><boxGeometry args={[0.052, 0.036, 0.004]} /></Part>
      {[-0.014, 0, 0.014].map((dx) => (
        <mesh key={dx} position={[dx, 0.07, 0.0285]} material={E}><circleGeometry args={[0.003, 10]} /></mesh>
      ))}
      {[-1, 1].map((sd) => (
        <group key={sd} ref={(el) => el && arm?.(el, sd)} position={[sd * 0.043, 0.104, 0]}>
          <Part material={MAT.brass}><sphereGeometry args={[0.011, 12, 10]} /></Part>
          <Part position-y={-0.028} material={MAT.shade}><boxGeometry args={[0.012, 0.046, 0.012]} /></Part>
          <Part position-y={-0.056} material={C}><sphereGeometry args={[0.009, 10, 8]} /></Part>
        </group>
      ))}
      <Part position-y={0.117} material={MAT.shade}><cylinderGeometry args={[0.008, 0.01, 0.012, 12]} /></Part>
      <group ref={head} position-y={0.146}>
        {kind === "sphere" ? (
          <>
            <Part material={MAT.clay} threshold={60}><sphereGeometry args={[0.032, 20, 16]} /></Part>
            {[-1, 1].map((sd) => (
              <Part key={sd} position-x={sd * 0.033} rotation-z={Math.PI / 2} material={C}><cylinderGeometry args={[0.012, 0.012, 0.01, 16]} /></Part>
            ))}
          </>
        ) : kind === "dome" ? (
          <>
            <Part material={MAT.clay}><cylinderGeometry args={[0.03, 0.03, 0.042, 22]} /></Part>
            <Part position-y={0.021} material={C} threshold={60}><sphereGeometry args={[0.03, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2]} /></Part>
          </>
        ) : (
          <>
            <Part material={kind === "lead" ? RED : kind === "wide" ? C : MAT.clay}><boxGeometry args={[kind === "wide" ? 0.078 : 0.066, 0.048, 0.05]} /></Part>
            <Part position-y={0.032} material={MAT.brass}><cylinderGeometry args={[0.002, 0.002, 0.018, 6]} /></Part>
            <Part position-y={0.044} material={kind === "lead" ? MAT.brass : C}><sphereGeometry args={[0.006, 10, 8]} /></Part>
          </>
        )}
        {/* the visor and its eyes */}
        <mesh position-z={kind === "sphere" ? 0.0305 : kind === "dome" ? 0.0302 : 0.0255} material={MAT.dark}><planeGeometry args={[0.046, 0.022]} /></mesh>
        {[-0.011, 0.011].map((dx) => (
          <mesh key={dx} position={[dx, 0.001, kind === "sphere" ? 0.0315 : kind === "dome" ? 0.0312 : 0.0265]} material={E}><circleGeometry args={[0.0045, 12]} /></mesh>
        ))}
        {children}
      </group>
    </group>
  );
}

// a screen on two posts behind an agent, its finding readable from the floor
function Screen({ x, color, screenRef, tex, children }) {
  return (
    <group position={[x, TOP, SCREEN_Z]}>
      {[-0.07, 0.07].map((dx) => (
        <Part key={dx} position={[dx, 0.14, -0.006]} material={SLATE}><boxGeometry args={[0.008, 0.28, 0.008]} /></Part>
      ))}
      <Part position={[0, 0.3, -0.006]} material={MAT.dark}><boxGeometry args={[0.184, 0.128, 0.008]} /></Part>
      <Part position={[0, 0.369, -0.006]} material={mat(color, 0.5)}><boxGeometry args={[0.184, 0.008, 0.01]} /></Part>
      <mesh ref={screenRef} position={[0, 0.3, -0.0015]}><planeGeometry args={[0.17, 0.115]} /><meshStandardMaterial map={tex} emissive="#ffffff" emissiveMap={tex} emissiveIntensity={0.3} roughness={0.5} /></mesh>
      <group position={[0, 0.3, 0]}>{children}</group>
    </group>
  );
}

export default function FinIntelFloor({ running = true, speed = 1, asleep }) {
  const clock = useRef({ t: 0, keys: [] });
  const arm = useRef([]), doc = useRef(), hopper = useRef(), rollers = useRef([]), press = useRef(), chunks = useRef([]);
  const leds = useRef([]), drawer = useRef(), ragDocs = useRef([]), heads = useRef([]), arms = useRef([]), supHead = useRef();
  const screens = useRef([]), supScreen = useRef(), needle = useRef(), bars = useRef([]), beacon = useRef();
  const pulses = useRef([]), cards = useRef([]), query = useRef(), report = useRef(), trayScreen = useRef(), dash = useRef();
  const people = useRef([]), alertLamp = useRef(), ticker = useRef(), wall = useRef();

  const tex = useMemo(() => ({
    sky: canvasTex(1024, 307, skyline),
    board: canvasTex(512, 320, (g, w) => {
      g.fillStyle = "#151a1e";
      g.fillRect(0, 0, w, 320);
      g.fillStyle = "#e8312a";
      g.fillRect(0, 0, w, 56);
      g.fillStyle = "#fff4f2";
      g.font = MONO(30);
      g.fillText("BURSA ANNOUNCEMENTS", 20, 38);
      ["QUARTERLY REPORT", "CHANGE IN BOARD", "MATERIAL LITIGATION", "PRIVATE PLACEMENT", "UNUSUAL MKT ACTIVITY"].forEach((l, i) => {
        if (i === 2) {
          g.fillStyle = "#3d5c8a";
          g.fillRect(8, 64 + i * 50, w - 16, 44);
        }
        g.fillStyle = i === 2 ? "#ffffff" : "#e9c98f";
        g.font = MONO(24, 600);
        g.fillText(l, 22, 95 + i * 50);
      });
    }),
    browser: canvasTex(256, 192, (g, w, h) => {
      g.fillStyle = "#f3efe6";
      g.fillRect(0, 0, w, h);
      g.fillStyle = "#d4ccbe";
      g.fillRect(0, 0, w, 40);
      ["#e5383b", "#d9a441", "#6f9a5e"].forEach((c, k) => { g.fillStyle = c; g.beginPath(); g.arc(18 + k * 20, 20, 7, 0, 7); g.fill(); });
      g.fillStyle = "#ffffff";
      g.fillRect(80, 10, 166, 20);
      g.fillStyle = "#5b6770";
      g.font = MONO(13, 600);
      g.fillText("bursamalaysia.com", 88, 25);
      g.fillStyle = "#2b6ff0";
      g.font = MONO(18);
      g.fillText("PLAYWRIGHT", 16, 72);
      g.fillStyle = "#a9a194";
      for (let k = 0; k < 6; k++) g.fillRect(16, 92 + k * 15, 120 + ((k * 53) % 90), 6);
    }),
    stages: STAGES.map((s, i) => signTexture([`${i + 1} ${s.name}`], { w: 384, h: 96, bg: s.color, fg: "#1d1915", font: MONO(48) })),
    milvus: signTexture(["MILVUS", "VECTOR INDEX"], { w: 384, h: 160, bg: "#1d1915", fg: "#9ff5e6", font: MONO(48, 600) }),
    printer: signTexture(["REINFORCED", "RESPONSE"], { w: 384, h: 160, font: MONO(46) }),
    fastapi: signTexture(["FASTAPI"], { w: 256, h: 80, bg: "#1d1915", fg: "#7ee2a8", font: MONO(48) }),
    ticker: (() => {
      const t = canvasTex(2048, 48, (g, w, h) => {
        g.fillStyle = "#e8312a";
        g.fillRect(0, 0, w, h);
        g.fillStyle = "#fff4f2";
        g.font = MONO(20);
        const line = "BURSA LIVE · ANNOUNCEMENTS · NEWS · CORPORATE DOCUMENTS · REAL-TIME ALERTS · ";
        g.fillText(line, 10, 34);
        g.fillText(line, 1034, 34);
      });
      t.wrapS = THREE.RepeatWrapping;
      return t;
    })(),
    agents: AGENTS.map(() => canvasTex(340, 230, () => {})),
    sup: canvasTex(340, 170, () => {}),
    tray: canvasTex(320, 96, () => {}),
    dash: canvasTex(512, 320, () => {}),
  }), []);

  // RAG's rail from the Milvus drawer to its side table
  const rail = useMemo(() => new THREE.CatmullRomCurve3([
    new THREE.Vector3(CAB.x + 0.045, TOP + 0.13, CAB.z + 0.1),
    new THREE.Vector3(-0.38, TOP + 0.06, 0.38),
    new THREE.Vector3(-0.3, TOP + 0.05, 0.2),
    new THREE.Vector3(-0.26, TOP + 0.05, 0.02),
    new THREE.Vector3(RAG_TABLE.x, TOP + 0.075, RAG_TABLE.z + 0.03),
  ]), []);
  const railGeo = useMemo(() => new THREE.TubeGeometry(rail, 60, 0.0035, 8, false), [rail]);

  useFrame(({ camera }, dt) => {
    if (asleep?.current) return; // a still copy stands in for it (lib/centre/bake.js)
    const c = clock.current;
    const step = Math.min(dt, 0.05) * (running ? 1 : 0.35) * speed;
    c.t += step;
    const t = c.t % T.cycle;
    const redraw = (k, key, fn) => { if (c.keys[k] !== key) { c.keys[k] = key; fn(); } };

    // the window wall cuts away when it stands between the visitor and the floor
    const wl = wall.current;
    wl.getWorldPosition(V);
    W2.set(0, 0, -1).applyQuaternion(wl.getWorldQuaternion(Q4));
    const facing = W2.dot(V.subVectors(camera.position, V)) > 0;
    wl.scale.y += ((facing ? 0.12 : 1) - wl.scale.y) * Math.min(1, step * 4);
    ticker.current.material.map.offset.x = (c.t * 0.04) % 1;

    // ---- the data side: reach the board, take the filing, feed the hopper ----
    if (t < T.reach) V.lerpVectors(ARM_REST, ARM_BOARD, ss(0, T.reach, t));
    else if (t < T.carry) V.copy(ARM_BOARD);
    else if (t < T.drop) fly(V, ARM_BOARD, ARM_HOPPER, ss(T.carry, T.drop, t), 0.05);
    else V.lerpVectors(ARM_HOPPER, ARM_REST, ss(T.drop + 0.2, T.drop + 1.1, t));
    ik(V.x, V.y, V.z, J);
    const [yaw, sh, el, wr] = arm.current;
    yaw.rotation.y = J[0];
    sh.rotation.z = J[1];
    el.rotation.z = J[2];
    wr.rotation.z = -(J[1] + J[2]);
    const fall = ss(T.drop, T.drop + 0.3, t);
    doc.current.position.set(V.x, V.y - 0.03 - fall * 0.05, V.z);
    doc.current.visible = t > T.reach && t < T.drop + 0.3;
    hopper.current.position.x = 0.002 * Math.sin(t * 70) * bump(t, T.drop + 0.35, 0.3);

    // the four pieces of the filing ride the belt: chunked by TRANSFORM, embedded by LOAD, into Milvus
    let pressDown = 0;
    chunks.current.forEach((m, i) => {
      const u = ss(T.etl + i * 0.32, T.etl + 2.4 + i * 0.32, t), z = STAGES[0].z + u * (CAB.z - 0.06 - STAGES[0].z);
      m.position.set(BELT_X + (i % 2 ? 0.01 : -0.01), TOP + 0.058, z);
      m.visible = u > 0 && u < 1;
      const small = z > STAGES[1].z;
      m.scale.set(small ? 0.55 : 1, 1, small ? 0.45 : 1);
      const want = z > STAGES[2].z ? VEC : CARD;
      if (m.material !== want) m.material = want;
      pressDown = Math.max(pressDown, bump(z, STAGES[2].z, 0.025));
    });
    press.current.position.y = 0.105 - 0.03 * pressDown;
    const rolling = t > T.etl && t < T.etl + 3.4 ? 1 : 0;
    rollers.current.forEach((r, k) => (r.rotation.x += step * 14 * rolling * (k % 2 ? -1 : 1)));

    // Milvus: index lights breathe, flash as each vector lands, and the queried drawer lights red for RAG
    const landed = chunks.current.map((_, i) => bump(t, T.etl + 2.4 + i * 0.32, 0.25));
    const querying = t > T.work && t < T.work + 2.8;
    drawer.current.position.z = 0.061 + 0.05 * ss(T.work, T.work + 0.3, t) * (1 - ss(T.work + 2.6, T.work + 3, t));
    leds.current.forEach((m, k) => {
      const d = k / 3 | 0;
      let lv = Math.sin(c.t * 2 + k * 0.7) > 0.2 ? 1 : 0;
      if (landed[d % 4] > 0.2 && d < 4) lv = 2;
      if (d === 5 && querying) lv = 3;
      if (m.material !== LED[lv]) m.material = LED[lv];
    });
    let pulled = 0;
    ragDocs.current.forEach((m, k) => {
      const u = ss(T.work + 0.25 + k * 0.55, T.work + 1.05 + k * 0.55, t);
      if (u >= 1) {
        pulled++;
        m.position.set(RAG_TABLE.x, TOP + 0.078 + k * 0.005, RAG_TABLE.z);
        m.rotation.y = k * 0.2;
      } else rail.getPointAt(u, m.position).setY(m.position.y + 0.007);
      m.visible = u > 0 && t < T.cycle - 0.4;
    });

    // ---- the agent side: the question, the parse, the routing ----
    const ask = ss(T.ask, T.parse, t);
    A.set(DESK.x - 0.02, TOP + 0.15, DESK.z + 0.02);
    B.set(SUP.x, TOP + 0.27, SUP.z);
    fly(query.current.position, A, B, ask, 0.1);
    query.current.visible = ask > 0 && ask < 1;
    const route = ss(T.dispatch, T.dispatch + 0.9, t);
    supHead.current.rotation.y = (t > T.dispatch && t < T.work + 0.3 ? 0.9 - 1.8 * route : 0) + 0.15 * Math.sin(t * 3) * bump(t, T.parse + 0.4, 0.4);

    // pulses of light out along each track, and back when the agent is done
    let back = 0;
    TRACKS.forEach((tr, i) => {
      for (let k = 0; k < 3; k++) {
        const out = ss(T.dispatch + i * 0.1 + k * 0.16, T.dispatch + 0.7 + i * 0.1 + k * 0.16, t);
        const ret = ss(T.back + i * 0.15 + k * 0.16, T.back + 0.7 + i * 0.15 + k * 0.16, t);
        const u = ret > 0 ? 1 - ret : out, m = pulses.current[i * 3 + k];
        m.position.set(tr.x0 + (tr.x1 - tr.x0) * u, TOP + 0.0045, tr.z0 + (tr.z1 - tr.z0) * u);
        m.visible = (out > 0 && out < 1) || (ret > 0 && ret < 1);
      }
      // the cited card from each agent to the evidence tray
      const fin = ss(T.back + 0.3 + i * 0.15, T.back + 1.1 + i * 0.15, t);
      const intoPrinter = ss(T.aggregate, T.print, t);
      if (fin >= 1) back++;
      A.set(AGENTS[i].x, TOP + 0.24, AZ);
      B.set(TRAY.x, TOP + 0.066 + i * 0.004, TRAY.z);
      const cd = cards.current[i];
      fly(cd.position, A, B, fin, 0.08);
      if (intoPrinter > 0) cd.position.lerp(V.set(PRINTER.x - 0.03, TOP + 0.08, PRINTER.z), intoPrinter);
      cd.visible = fin > 0 && intoPrinter < 1;
      const working = t > T.work && t < T.back;
      heads.current[i].rotation.x = working ? 0.1 + 0.05 * Math.sin(t * 6 + i) : 0;
      const ar = arms.current[i];
      if (ar) ar[1].rotation.x = working ? -0.9 + 0.25 * Math.sin(t * 5 + i) : -0.2 * bump(t, T.dispatch + 0.5, 0.4);
    });

    // each agent's finding, computed once and shown on its screen and by its moving part
    const sent = SENTIMENT * ss(T.work + 0.3, T.work + 2.6, t);
    const de = DE * ss(T.work + 0.5, T.work + 2.8, t);
    const alert = t > T.work + 2.4 && t < T.cycle - 0.4;
    needle.current.rotation.z = -sent * (Math.PI / 2);
    bars.current[0].scale.y = Math.max(0.001, de / DE);
    bars.current[0].position.y = -0.0375 + (0.06 * de) / DE / 2;
    const vals = [pulled, +sent.toFixed(2), +de.toFixed(1), alert ? 1 : 0];
    vals.forEach((v, i) => redraw(i, v, () => paintAgent(screens.current[i].material.map, i, v)));
    BEACON.emissiveIntensity = alert ? 0.6 + 0.6 * Math.max(0, Math.sin(c.t * 6)) : 0;
    beacon.current.rotation.y += step * 5 * (alert ? 1 : 0);
    alertLamp.current.material = alert ? BEACON : LED[0];

    // the supervisor's own readout, and the tray's count
    const sup = t < T.ask ? ["IDLE", "WAITING FOR A QUESTION"] : t < T.dispatch ? ["PARSE INTENT", "RISK OUTLOOK?"] : t < T.work ? ["ROUTE ×4", "PARALLEL EXECUTION"]
      : t < T.back + 1.6 ? [`WAITING ${back}/${AGENTS.length}`, "AGENTS WORKING"] : t < T.print ? ["AGGREGATE", "CITATIONS · METRICS · ALERTS"] : t < T.done ? ["REINFORCE", "STRUCTURED, CITED ANSWER"] : ["ANSWERED", `${AGENTS.length} CITATIONS`];
    redraw(4, sup[0], () => paintSup(supScreen.current.material.map, sup[0], sup[1]));
    const inTray = t > T.print ? 0 : back;
    redraw(5, inTray, () => paintTray(trayScreen.current.material.map, inTray));

    // the reinforced response prints, citation tabs and all, and goes to the analyst
    const pr = ss(T.print, T.deliver, t), del = ss(T.deliver, T.done, t);
    A.set(PRINTER.x, TOP + 0.075, PRINTER.z + 0.03 + 0.04 * pr);
    B.set(DESK.x - 0.06, TOP + 0.081, DESK.z + 0.015);
    fly(report.current.position, A, B, del, 0.1);
    report.current.scale.z = Math.max(0.001, del > 0 ? 1 : pr);
    report.current.visible = pr > 0 && t < T.cycle - 0.4;

    // the dashboard: idle, agents working, then the answer; the alert arrives as soon as the agent raises it
    const phase = t < T.ask || t > T.cycle - 0.4 ? 0 : t < T.done ? 1 : 2;
    redraw(6, `${phase}${back}${alert}`, () => paintDash(dash.current.material.map, phase, back, alert));

    // the people: the analyst types the question, a colleague by the window sips coffee
    const [an, co] = people.current;
    if (an) {
      an.armR.rotation.x = -0.9 - 0.3 * Math.abs(Math.sin(t * 9)) * bump(t, T.ask - 0.2, 0.5);
      an.armL.rotation.x = -0.9 - 0.3 * Math.abs(Math.cos(t * 9)) * bump(t, T.ask - 0.2, 0.5);
    }
    if (co) {
      co.armR.rotation.x = -0.7 - 0.9 * bump((c.t * 0.25) % 1, 0.5, 0.15);
      co.armL.rotation.x = -0.1;
    }
  });

  return (
    <group>
      <Part position-y={0.03} material={MAT.wood}><boxGeometry args={[1.42, 0.06, 0.96]} /></Part>
      <mesh position={[0, TOP + 0.001, 0]} material={FLOOR}><boxGeometry args={[1.4, 0.002, 0.94]} /></mesh>
      {/* the data side's raised-floor tiles */}
      <Part position={[-0.49, TOP + 0.003, 0]} material={mat("#cfd3d2", 0.7)} edges={false}><boxGeometry args={[0.43, 0.004, 0.92]} /></Part>
      {Array.from({ length: 4 }, (_, k) => (
        <mesh key={`x${k}`} position={[-0.6 + k * 0.09, TOP + 0.0052, 0]} material={mat("#b3b9ba")}><boxGeometry args={[0.002, 0.0005, 0.92]} /></mesh>
      ))}
      {Array.from({ length: 9 }, (_, k) => (
        <mesh key={`z${k}`} position={[-0.49, TOP + 0.0052, -0.4 + k * 0.1]} material={mat("#b3b9ba")}><boxGeometry args={[0.43, 0.0005, 0.002]} /></mesh>
      ))}

      {/* the window wall: the KL skyline at dusk behind mullions, a live ticker over it (cuts away facing the visitor) */}
      <group ref={wall} position={[0, TOP, -0.465]}>
        <Part position={[0, 0.22, -0.006]} material={MAT.clay}><boxGeometry args={[1.42, 0.44, 0.012]} /></Part>
        <mesh position={[0, 0.2, 0.0005]}><planeGeometry args={[1.4, 0.4]} /><meshStandardMaterial map={tex.sky} emissive="#ffffff" emissiveMap={tex.sky} emissiveIntensity={0.15} roughness={0.8} /></mesh>
        <mesh position={[0, 0.2, 0.008]} material={MAT.glass}><planeGeometry args={[1.4, 0.4]} /></mesh>
        {Array.from({ length: 8 }, (_, k) => (
          <Part key={k} position={[-0.7 + k * 0.2, 0.2, 0.006]} material={SLATE}><boxGeometry args={[0.008, 0.4, 0.008]} /></Part>
        ))}
        {[0.004, 0.27, 0.4].map((y) => (
          <Part key={y} position={[0, y, 0.008]} material={SLATE}><boxGeometry args={[1.42, 0.008, 0.016]} /></Part>
        ))}
        <mesh ref={ticker} position={[0, 0.425, 0.001]}><planeGeometry args={[1.4, 0.03]} /><meshStandardMaterial map={tex.ticker} emissive="#ffffff" emissiveMap={tex.ticker} emissiveIntensity={0.3} /></mesh>
      </group>

      {/* the Bursa announcements board */}
      <group position={[BOARD.x, TOP, BOARD.z]}>
        {[-0.13, 0.13].map((x) => (
          <Part key={x} position={[x, 0.15, 0]} material={SLATE}><boxGeometry args={[0.012, 0.3, 0.012]} /></Part>
        ))}
        <Part position-y={0.24} material={MAT.dark}><boxGeometry args={[0.27, 0.17, 0.014]} /></Part>
        <mesh position={[0, 0.24, 0.0075]}><planeGeometry args={[0.256, 0.16]} /><meshStandardMaterial map={tex.board} emissive="#ffffff" emissiveMap={tex.board} emissiveIntensity={0.28} /></mesh>
        <Part position-y={0.33} material={RED}><boxGeometry args={[0.28, 0.01, 0.02]} /></Part>
      </group>

      {/* the scraper (Playwright): an articulated arm whose hand is a browser window */}
      <group position={[ARM.x, TOP, ARM.z]}>
        <Part position-y={0.008} material={MAT.dark}><cylinderGeometry args={[0.04, 0.045, 0.016, 26]} /></Part>
        {Array.from({ length: 6 }, (_, k) => (
          <mesh key={k} position={[0.036 * Math.cos(k * 1.05), 0.0165, 0.036 * Math.sin(k * 1.05)]} material={MAT.brass}><cylinderGeometry args={[0.0028, 0.0028, 0.002, 8]} /></mesh>
        ))}
        <group ref={(el) => el && (arm.current[0] = el)} position-y={0.016}>
          <Part position-y={0.012} material={mat("#2b6ff0", 0.5)}><cylinderGeometry args={[0.028, 0.03, 0.024, 22]} /></Part>
          <Part position-y={0.04} material={MAT.shade}><boxGeometry args={[0.03, 0.04, 0.03]} /></Part>
          <group ref={(el) => el && (arm.current[1] = el)} position-y={SH - 0.016}>
            <Part rotation-x={Math.PI / 2} material={MAT.brass}><cylinderGeometry args={[0.014, 0.014, 0.036, 16]} /></Part>
            <Part position-x={L1 / 2}><boxGeometry args={[L1, 0.018, 0.02]} /></Part>
            <mesh position={[L1 / 2, 0.011, 0]} rotation-z={Math.PI / 2} material={MAT.dark}><cylinderGeometry args={[0.002, 0.002, L1 * 0.8, 6]} /></mesh>
            <group ref={(el) => el && (arm.current[2] = el)} position-x={L1}>
              <Part rotation-x={Math.PI / 2} material={MAT.brass}><cylinderGeometry args={[0.012, 0.012, 0.03, 16]} /></Part>
              <Part position-x={L2 / 2} material={mat("#2b6ff0", 0.5)}><boxGeometry args={[L2, 0.014, 0.016]} /></Part>
              <group ref={(el) => el && (arm.current[3] = el)} position-x={L2}>
                <Part rotation-x={Math.PI / 2} material={MAT.brass}><cylinderGeometry args={[0.009, 0.009, 0.024, 14]} /></Part>
                <Part position={[0.012, 0, 0]} material={MAT.dark}><boxGeometry args={[0.006, 0.07, 0.09]} /></Part>
                {[1, -1].map((sd) => (
                  <mesh key={sd} position={[0.012 + sd * 0.0032, 0, 0]} rotation-y={(sd * Math.PI) / 2}><planeGeometry args={[0.086, 0.064]} /><meshStandardMaterial map={tex.browser} emissive="#ffffff" emissiveMap={tex.browser} emissiveIntensity={0.15} /></mesh>
                ))}
              </group>
            </group>
          </group>
        </group>
      </group>
      <mesh ref={doc} material={CARD} visible={false}><boxGeometry args={[0.045, 0.002, 0.06]} /></mesh>

      {/* the ETL machine: a belt through three gantries (extract hopper, transform rollers, load press) */}
      <group position={[BELT_X, TOP, 0]}>
        <Part position={[0, 0.046, 0.04]} material={BELT}><boxGeometry args={[0.05, 0.004, 0.5]} /></Part>
        {[-1, 1].map((sd) => (
          <Part key={sd} position={[sd * 0.03, 0.044, 0.04]} material={SLATE}><boxGeometry args={[0.006, 0.014, 0.52]} /></Part>
        ))}
        {[-0.2, 0.04, 0.28].flatMap((z) => [-1, 1].map((sd) => (
          <Part key={`${z}${sd}`} position={[sd * 0.03, 0.019, z]} material={SLATE}><boxGeometry args={[0.006, 0.038, 0.006]} /></Part>
        )))}
        {Array.from({ length: 12 }, (_, k) => (
          <mesh key={k} position={[0, 0.0482, -0.2 + k * 0.042]} material={MAT.dark}><boxGeometry args={[0.05, 0.0006, 0.002]} /></mesh>
        ))}
        {STAGES.map((s, i) => (
          <group key={s.name} position-z={s.z}>
            {[-1, 1].map((sd) => (
              <Part key={sd} position={[sd * 0.042, 0.065, 0]} material={mat(s.color, 0.6)}><boxGeometry args={[0.012, 0.13, 0.07]} /></Part>
            ))}
            <Part position-y={0.135} material={mat(s.color, 0.6)}><boxGeometry args={[0.1, 0.03, 0.074]} /></Part>
            <mesh position={[0.0505, 0.135, 0]} rotation-y={Math.PI / 2}><planeGeometry args={[0.07, 0.024]} /><meshStandardMaterial map={tex.stages[i]} roughness={0.6} /></mesh>
            {[-0.025, 0.025].map((dz) => (
              <mesh key={dz} position={[0.049, 0.085, dz]} rotation-z={Math.PI / 2} material={MAT.brass}><cylinderGeometry args={[0.003, 0.003, 0.003, 8]} /></mesh>
            ))}
          </group>
        ))}
        {/* extract: the hopper the filing drops into */}
        <group ref={hopper} position={[0, 0.17, STAGES[0].z]}>
          <Part rotation-y={Math.PI / 4} material={mat(PAL.ochre, 0.6)}><cylinderGeometry args={[0.05, 0.022, 0.04, 4, 1, true]} /></Part>
        </group>
        {/* transform: two rollers that cut the filing into chunks, and a gear on the side */}
        {[-0.012, 0.012].map((dz, k) => (
          <group key={dz} ref={(el) => el && (rollers.current[k] = el)} position={[0, 0.162, STAGES[1].z + dz]}>
            <Part rotation-z={Math.PI / 2} material={MAT.shade}><cylinderGeometry args={[0.011, 0.011, 0.08, 6]} /></Part>
          </group>
        ))}
        <group ref={(el) => el && (rollers.current[2] = el)} position={[0.052, 0.09, STAGES[1].z]}>
          <Part rotation-z={Math.PI / 2} material={MAT.brass}><cylinderGeometry args={[0.018, 0.018, 0.004, 10]} /></Part>
        </group>
        {/* load: the press that stamps each chunk into a vector */}
        <group ref={press} position={[0, 0.105, STAGES[2].z]}>
          <Part material={MAT.shade}><cylinderGeometry args={[0.006, 0.006, 0.05, 10]} /></Part>
          <Part position-y={-0.028} material={glow("#6fd3c6", 0.4)}><boxGeometry args={[0.04, 0.008, 0.03]} /></Part>
        </group>
      </group>
      {Array.from({ length: 4 }, (_, i) => (
        <mesh key={i} ref={(el) => el && (chunks.current[i] = el)} material={CARD} visible={false}><boxGeometry args={[0.032, 0.003, 0.04]} /></mesh>
      ))}

      {/* the Milvus cabinet: eight drawers of vectors, three index lights each */}
      <group position={[CAB.x, TOP, CAB.z]}>
        <Part position-y={0.14} material={CAB_BODY}><boxGeometry args={[0.18, 0.28, 0.12]} /></Part>
        <Part position-y={0.285} material={MAT.clay}><boxGeometry args={[0.19, 0.01, 0.13]} /></Part>
        <mesh position={[0, 0.255, 0.0605]}><planeGeometry args={[0.15, 0.05]} /><meshStandardMaterial map={tex.milvus} emissive="#ffffff" emissiveMap={tex.milvus} emissiveIntensity={0.2} /></mesh>
        <mesh position={[0, 0.06, -0.0605]} rotation-y={Math.PI} material={MAT.dark}><planeGeometry args={[0.06, 0.012]} /></mesh>
        {Array.from({ length: 8 }, (_, d) => {
          const x = (d % 2 ? 0.042 : -0.042), y = 0.035 + (d >> 1) * 0.05;
          return (
            <group key={d} ref={d === 5 ? drawer : undefined} position={[x, y, 0.061]}>
              <Part material={mat(d === 5 ? "#c9e3df" : PAL.cream, 0.7)}><boxGeometry args={[0.078, 0.044, 0.006]} /></Part>
              <Part position={[0, -0.01, 0.005]} material={MAT.brass}><boxGeometry args={[0.03, 0.005, 0.005]} /></Part>
              {[0, 1, 2].map((k) => (
                <mesh key={k} ref={(el) => el && (leds.current[d * 3 + k] = el)} position={[-0.022 + k * 0.022, 0.011, 0.0035]} material={LED[1]}><circleGeometry args={[0.0042, 10]} /></mesh>
              ))}
              {d === 5 && <mesh position={[0, 0.0, -0.03]} material={MAT.dark}><boxGeometry args={[0.07, 0.035, 0.06]} /></mesh>}
            </group>
          );
        })}
      </group>
      <Part geometry={railGeo} material={MAT.brass} threshold={60} />
      {[0.25, 0.5, 0.75].map((u) => {
        const p = rail.getPointAt(u);
        return <Part key={u} position={[p.x, (p.y + TOP) / 2, p.z]} material={SLATE}><cylinderGeometry args={[0.002, 0.002, p.y - TOP, 6]} /></Part>;
      })}
      {Array.from({ length: FILINGS }, (_, k) => (
        <group key={k} ref={(el) => el && (ragDocs.current[k] = el)} visible={false}>
          <mesh material={CARD}><boxGeometry args={[0.032, 0.004, 0.042]} /></mesh>
          <mesh position={[0, 0.0025, -0.012]} material={mat(PAL.teal, 0.5)}><boxGeometry args={[0.024, 0.001, 0.006]} /></mesh>
        </group>
      ))}
      <group position={[RAG_TABLE.x, TOP, RAG_TABLE.z]}>
        <Part position-y={0.072} material={MAT.wood}><cylinderGeometry args={[0.035, 0.035, 0.006, 22]} /></Part>
        <Part position-y={0.036} material={SLATE}><cylinderGeometry args={[0.004, 0.004, 0.07, 8]} /></Part>
        <Part position-y={0.003} material={SLATE}><cylinderGeometry args={[0.018, 0.02, 0.006, 16]} /></Part>
      </group>

      {/* the agents' pods: a rug each, glass between them */}
      {AGENTS.map((a) => (
        <Part key={a.key} position={[a.x, TOP + 0.003, -0.25]} material={mat(a.rug, 0.95)}><boxGeometry args={[0.2, 0.004, 0.3]} /></Part>
      ))}
      {[-0.27, -0.04, 0.18, 0.4, 0.62].map((x) => <Partition key={x} x={x} z0={-0.44} z1={-0.14} />)}

      {/* the supervisor's dais, its routing tracks, and its readout */}
      <Part position={[SUP.x, TOP + 0.007, SUP.z]} material={mat("#efe6d2", 0.8)}><cylinderGeometry args={[0.1, 0.105, 0.014, 40]} /></Part>
      <mesh position={[SUP.x, TOP + 0.0145, SUP.z]} rotation-x={-Math.PI / 2} material={RED}><ringGeometry args={[0.085, 0.095, 40]} /></mesh>
      {TRACKS.map((tr, i) => (
        <group key={i} position={[(tr.x0 + tr.x1) / 2, TOP, (tr.z0 + tr.z1) / 2]} rotation-y={tr.ry}>
          <Part position-y={0.002} material={SLATE} edges={false}><boxGeometry args={[0.016, 0.003, tr.len]} /></Part>
          <mesh position-y={0.0036} material={mat(AGENTS[i].color, 0.5)}><boxGeometry args={[0.005, 0.0008, tr.len]} /></mesh>
        </group>
      ))}
      {Array.from({ length: 12 }, (_, k) => (
        <mesh key={k} ref={(el) => el && (pulses.current[k] = el)} material={PULSE[k / 3 | 0]} visible={false}><sphereGeometry args={[0.009, 12, 8]} /></mesh>
      ))}
      <group position-y={0.014}>
        <Robot x={SUP.x} z={SUP.z - 0.01} face={0} color="#e8312a" kind="lead" s={1.3} head={supHead} />
      </group>
      <group position={[SUP.x + 0.075, TOP, SUP.z + 0.075]} rotation-y={0.5}>
        <Part position-y={0.04} material={SLATE}><boxGeometry args={[0.012, 0.08, 0.012]} /></Part>
        <group position-y={0.09} rotation-x={-0.5}>
          <Part material={MAT.dark}><boxGeometry args={[0.13, 0.068, 0.008]} /></Part>
          <mesh ref={supScreen} position-z={0.0045}><planeGeometry args={[0.122, 0.061]} /><meshStandardMaterial map={tex.sup} emissive="#ffffff" emissiveMap={tex.sup} emissiveIntensity={0.3} /></mesh>
        </group>
      </group>
      <mesh ref={query} material={RED} visible={false}><boxGeometry args={[0.03, 0.004, 0.03]} /></mesh>

      {/* the four agents, each with its screen and the moving part that shows its finding */}
      {AGENTS.map((a, i) => (
        <Robot key={a.key} x={a.x} z={AZ} face={TRACKS[i].face} color={a.color} kind={["box", "sphere", "wide", "dome"][i]} s={1.15}
          head={(el) => el && (heads.current[i] = el)} arm={(el, sd) => ((arms.current[i] ??= [])[sd < 0 ? 0 : 1] = el)}>
          {a.key === "ALERT" && (
            <group ref={beacon} position-y={0.06}>
              <Part material={BEACON}><cylinderGeometry args={[0.012, 0.014, 0.02, 16]} /></Part>
              <mesh position-x={0.014} rotation-z={-Math.PI / 2} material={BEACON}><coneGeometry args={[0.009, 0.022, 10, 1, true]} /></mesh>
            </group>
          )}
          {a.key === "RAG" && (
            <group position={[0.03, 0.03, 0]}>
              <Part position-y={0.012} material={MAT.brass}><cylinderGeometry args={[0.0018, 0.0018, 0.024, 6]} /></Part>
              <Part position={[0.008, 0.026, 0.008]} rotation-x={0.6} material={mat(a.color, 0.5)} threshold={60}><coneGeometry args={[0.01, 0.014, 14, 1, true]} /></Part>
            </group>
          )}
        </Robot>
      ))}
      {AGENTS.map((a, i) => (
        <Screen key={a.key} x={a.x} color={a.color} tex={tex.agents[i]} screenRef={(el) => el && (screens.current[i] = el)}>
          {a.key === "SENTIMENT" && (
            <group ref={needle} position={[0, -0.025, 0.002]}>
              <mesh position-y={0.018} material={glow("#ffd9a0", 0.8)}><boxGeometry args={[0.003, 0.036, 0.002]} /></mesh>
              <mesh rotation-x={Math.PI / 2} material={MAT.brass}><cylinderGeometry args={[0.004, 0.004, 0.004, 12]} /></mesh>
            </group>
          )}
          {a.key === "FINANCIAL" && (
            <>
              <mesh ref={(el) => el && (bars.current[0] = el)} position={[0.013, -0.0375, 0.004]} material={glow("#7fa3d9", 0.5)}><boxGeometry args={[0.022, 0.06, 0.006]} /></mesh>
              <mesh position={[0.055, -0.0375 + 0.06 / DE / 2, 0.004]} material={glow(PAL.sage, 0.4)}><boxGeometry args={[0.022, 0.06 / DE, 0.006]} /></mesh>
            </>
          )}
        </Screen>
      ))}

      {/* evidence aggregation: the tray of cited cards, then the reinforced-response printer */}
      <group position={[TRAY.x, TOP, TRAY.z]}>
        <Part position-y={0.03} material={SLATE}><boxGeometry args={[0.05, 0.06, 0.05]} /></Part>
        <Part position-y={0.062} material={MAT.brass}><boxGeometry args={[0.07, 0.006, 0.07]} /></Part>
        {[-1, 1].map((sd) => (
          <Part key={sd} position={[sd * 0.034, 0.069, 0]} material={MAT.brass}><boxGeometry args={[0.003, 0.01, 0.07]} /></Part>
        ))}
        <mesh ref={trayScreen} position={[0, 0.032, 0.0255]}><planeGeometry args={[0.05, 0.015]} /><meshStandardMaterial map={tex.tray} emissive="#ffffff" emissiveMap={tex.tray} emissiveIntensity={0.25} /></mesh>
      </group>
      {AGENTS.map((a, i) => (
        <group key={a.key} ref={(el) => el && (cards.current[i] = el)} visible={false}>
          <mesh material={CARD}><boxGeometry args={[0.04, 0.003, 0.05]} /></mesh>
          <mesh position={[0.021, 0.001, -0.012]} material={mat(a.color, 0.5)}><boxGeometry args={[0.008, 0.004, 0.012]} /></mesh>
        </group>
      ))}
      <group position={[PRINTER.x, TOP, PRINTER.z]}>
        <Part position-y={0.035} material={mat(PAL.cream, 0.7)}><boxGeometry args={[0.1, 0.07, 0.07]} /></Part>
        <Part position={[0, 0.072, -0.01]} material={MAT.shade}><boxGeometry args={[0.09, 0.006, 0.05]} /></Part>
        <mesh position={[0, 0.06, 0.0355]} material={MAT.dark}><planeGeometry args={[0.07, 0.006]} /></mesh>
        <mesh position={[0, 0.035, 0.0355]}><planeGeometry args={[0.08, 0.033]} /><meshStandardMaterial map={tex.printer} roughness={0.6} /></mesh>
        <mesh position={[0.04, 0.062, 0.0355]} material={glow("#7ee2a8", 0.8)}><circleGeometry args={[0.003, 10]} /></mesh>
      </group>
      <group ref={report} visible={false}>
        <mesh position-z={0.03} material={CARD}><boxGeometry args={[0.055, 0.004, 0.06]} /></mesh>
        {AGENTS.map((a, k) => (
          <mesh key={a.key} position={[0.03, 0.001, 0.008 + k * 0.014]} material={mat(a.color, 0.5)}><boxGeometry args={[0.01, 0.005, 0.01]} /></mesh>
        ))}
        {[0, 1, 2].map((k) => (
          <mesh key={k} position={[-0.004, 0.0022, 0.016 + k * 0.012]} material={MAT.shade}><boxGeometry args={[0.038, 0.0005, 0.003]} /></mesh>
        ))}
      </group>

      {/* the analyst's standing desk and dashboard, the FastAPI server beside it */}
      <group position={[DESK.x, TOP, DESK.z]}>
        <Part position-y={0.003} material={mat(PAL.sage, 0.95)}><boxGeometry args={[0.24, 0.004, 0.2]} /></Part>
        <Part position-y={0.075} material={MAT.wood}><boxGeometry args={[0.2, 0.008, 0.09]} /></Part>
        {[-0.09, 0.09].map((x) => (
          <Part key={x} position={[x, 0.037, 0]} material={SLATE}><boxGeometry args={[0.008, 0.072, 0.07]} /></Part>
        ))}
        <Part position={[0, 0.085, -0.03]} material={MAT.dark}><boxGeometry args={[0.03, 0.014, 0.012]} /></Part>
        <Part position={[0, 0.14, -0.034]} material={MAT.dark}><boxGeometry args={[0.17, 0.11, 0.008]} /></Part>
        <mesh ref={dash} position={[0, 0.14, -0.0295]}><planeGeometry args={[0.16, 0.1]} /><meshStandardMaterial map={tex.dash} emissive="#ffffff" emissiveMap={tex.dash} emissiveIntensity={0.3} /></mesh>
        <mesh ref={alertLamp} position={[0.07, 0.2, -0.034]} material={LED[0]}><sphereGeometry args={[0.007, 12, 8]} /></mesh>
        <Part position={[0, 0.081, 0.015]} material={MAT.shade}><boxGeometry args={[0.07, 0.004, 0.022]} /></Part>
        <Part position={[0.07, 0.085, 0.01]} material={mat(PAL.rose)} threshold={60}><cylinderGeometry args={[0.007, 0.006, 0.014, 12]} /></Part>
        <group position={[0, 0, 0.075]} rotation-y={Math.PI} scale={0.8}>
          <Mannequin rigs={people} slot={0} material={mat(PAL.navy, 0.7)} />
        </group>
      </group>
      <group position={[0.66, TOP, 0.09]}>
        <Part position-y={0.08} material={mat("#2c3338", 0.6)}><boxGeometry args={[0.07, 0.16, 0.08]} /></Part>
        {Array.from({ length: 5 }, (_, k) => (
          <group key={k} position={[0, 0.03 + k * 0.026, 0.0405]}>
            <mesh material={MAT.dark}><planeGeometry args={[0.06, 0.018]} /></mesh>
            <mesh position={[-0.022, 0, 0.001]} material={glow(k % 2 ? "#7ee2a8" : "#6fd3c6", 0.9)}><circleGeometry args={[0.0025, 8]} /></mesh>
          </group>
        ))}
        <mesh position={[0, 0.172, 0.0405]}><planeGeometry args={[0.06, 0.018]} /><meshStandardMaterial map={tex.fastapi} /></mesh>
      </group>

      {/* the lounge: a sofa, a table, a colleague with coffee */}
      <group position={[-0.08, TOP, 0.4]}>
        <Part position-y={0.02} material={mat(PAL.teal, 0.85)}><boxGeometry args={[0.18, 0.03, 0.06]} /></Part>
        <Part position={[0, 0.045, 0.025]} material={mat(PAL.teal, 0.85)}><boxGeometry args={[0.18, 0.05, 0.014]} /></Part>
        {[-1, 1].map((sd) => (
          <Part key={sd} position={[sd * 0.085, 0.035, 0]} material={mat(PAL.teal, 0.85)}><boxGeometry args={[0.014, 0.04, 0.06]} /></Part>
        ))}
        {[-0.04, 0.04].map((x) => (
          <Part key={x} position={[x, 0.04, -0.004]} material={mat(PAL.ochre, 0.8)}><boxGeometry args={[0.03, 0.028, 0.01]} /></Part>
        ))}
        <Part position={[0, 0.025, -0.08]} material={MAT.wood}><cylinderGeometry args={[0.035, 0.035, 0.005, 24]} /></Part>
        <Part position={[0, 0.012, -0.08]} material={SLATE}><cylinderGeometry args={[0.004, 0.012, 0.022, 10]} /></Part>
        <group position={[0.13, 0, -0.06]} rotation-y={-2.4} scale={0.8}>
          <Mannequin rigs={people} slot={1} material={mat(PAL.rose, 0.7)}>
            <mesh position={[0, -0.06, 0.008]} material={mat(PAL.cream)}><cylinderGeometry args={[0.007, 0.006, 0.012, 10]} /></mesh>
          </Mannequin>
        </group>
      </group>

      {/* plants around the floor */}
      <Plant x={-0.32} z={0.43} />
      <Plant x={0.66} z={0.42} s={1.1} />
      <Plant x={0.66} z={-0.08} s={0.8} />
      <Plant x={-0.66} z={-0.27} s={0.8} />
      <Plant x={0.3} z={0.42} s={0.75} />
    </group>
  );
}
