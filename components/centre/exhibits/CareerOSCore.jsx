"use client";

// No. 06 · CareerOS, as "two connected portals on one shared core" (the team's own words). In the middle stands
// the Career DNA: one double helix holding a candidate's skills, interests, achievements and preferences. On the
// left, the candidate's side: she hands in her résumé, the helix takes it in, and the Career Tree grows from where
// she is (Backend Engineer) to the roles nearby, each branch's gauge filling to how ready she is for it. The
// numbers are the product's own Career Path Navigator sample. On the right, the employer's side reads the same
// DNA: Talent Match ranks the candidates for a role, and the retention gauge shows a hire's flight risk.
//
// v2, as two pavilions on bridges to the glass core. Candidate (warm study nook): the Command Center on her laptop,
// the ATS résumé printed and flown into the helix, whose four labelled strands light as a scan ring parses it; the
// Career Tree with role fruit, readiness gauges and the ML role's salary tag (Fair Pay Engine); the ML role's
// bridge as stepping stones (one project, two Coursera courses) under its two missing signals; Jobby.ai, a small
// robot advisor with its chat bubble; the Applications board. Employer (cool office): her DNA crosses the bridge,
// the Career Root (the tree reversed) grows under a glass floor to candidates in adjacent fields, Talent Match
// ranks three on the podium with an explanation card each, and the retention gauge reads flight risk from
// promotion delay, pay gap and engagement; the employer dashboard on its kiosk.
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { Part, MAT, PAL, mat, brand, signTexture, Mannequin, ss, bump, setMap } from "./maquette";

// ---- the model ----
export const ROLES = [
  { name: "SENIOR PLATFORM ENG", ready: 0.82 },
  { name: "DATA PRODUCT ENG", ready: 0.64 },
  { name: "TECH CONSULTANT", ready: 0.6 },
  { name: "ENGINEERING MANAGER", ready: 0.55 },
  { name: "ML ENGINEER, ROUTING", ready: 0.48 },
];
// the sample's ML role: what's missing, what it pays, and the bridge the product proposes
export const ML_BRIDGE = { missing: ["PRODUCTION ML", "EXPERIMENTATION"], salary: ["RM 9,000 → 14,000", "PER MONTH · FAIR PAY"], steps: ["PROJECT", "COURSERA", "COURSERA"] };
// the four strands of the Career DNA, top to bottom of the helix
export const STRANDS = [
  { name: "SKILLS", hex: "#7b5cf0" },
  { name: "INTERESTS", hex: PAL.ochre },
  { name: "ACHIEVEMENTS", hex: PAL.terracotta },
  { name: "PREFERENCES", hex: PAL.teal },
];
// Talent Match, from the product's own sample (frontend/src/modules/employer/employer-data.ts, talentMatches):
// composite score and its four fits (education, skill, experience, interest). "dna" is her, arriving over the
// bridge: Nur Aina Rahman, the sample's backend engineer with route-optimisation work; the others come up from the
// Career Root's pods. The fourth pod has no sample record and never reaches the podium (illustrative, unlabelled).
export const FIT_DIMS = ["EDU", "SKILL", "EXP", "INTEREST"];
export const POOL = [
  { id: "NUR AINA", from: "dna", score: 91, fit: [0.88, 0.92, 0.89, 0.94] },
  { id: "DANIEL", from: 0, score: 86, fit: [0.79, 0.84, 0.88, 0.93] },
  { id: "SARA", from: 1, score: 83, fit: [0.76, 0.81, 0.85, 0.9] },
  { id: "POD 3", from: 2, score: 60, fit: [0.6, 0.55, 0.62, 0.6] },
];
const RANK = POOL.map((p, i) => [i, p.score]).sort((a, b) => b[1] - a[1]).map(([i]) => i);
// retention, from the same sample (retentionSignals[0], Nadia Hassan, Senior Backend Engineer): flight risk 82,
// with its three largest factors as contribution / weight: stagnation 21/25, compensation gap 22/25, engagement 16/20
export const FACTORS = [["STAGNATION", 21 / 25], ["PAY GAP", 22 / 25], ["ENGAGEMENT", 16 / 20]];
const RISK = 0.82;

// ---- the stage ----
const TOP = 0.06, FL = TOP + 0.05; // board top, both pavilions' floor
const T = { print: 0.5, fly: 1.2, land: 2.2, scan: 2.3, tree: 4.3, gap: 6.8, stones: 7.2, share: 8.9, root: 9.8, rank: 11.4, risk: 13.0, reset: 15.4, cycle: 16.4 };
const CORE = { x: 0, z: -0.04 };
const HELIX = { rungs: 28, r: 0.07, top: FL + 0.53, dy: 0.5 / 27, twist: 0.45 };
const TREE = { x: -0.46, z: -0.21 };
const FRUIT = [[-0.18, 0.4, -0.04], [0.14, 0.45, -0.15], [-0.15, 0.31, 0.17], [-0.02, 0.52, -0.2], [0.19, 0.38, 0.23]];
const ML = FRUIT[4];
const STONES = [0.42, 0.64, 0.86].map((f, k) => ({ x: TREE.x + ML[0] * f, z: TREE.z + ML[2] * f, h: 0.07 + k * 0.06 }));
const AIM = Math.atan2(ML[0], ML[2]);
const DESK = { x: -0.5, z: 0.235 };
const PRINTER = new THREE.Vector3(-0.66, FL + 0.078, 0.235);
const INTAKE = new THREE.Vector3(CORE.x, FL + 0.62, CORE.z);
const ROOT = { x: 0.47, z: -0.27 };
const PODS = [[0.29, -0.37], [0.63, -0.38], [0.31, -0.18]];
const PODIUM = { x: 0.42, z: 0.19 };
const STEPS = [[0, 0.05], [-0.06, 0.034], [0.06, 0.022]]; // rank 1, 2, 3: x offset, height
const RET = { x: 0.62, z: 0.06 };

// helix geometry: rung i at height y, angle a; one strand tube per segment and side
const RUNG = Array.from({ length: HELIX.rungs }, (_, i) => ({ y: HELIX.top - i * HELIX.dy, a: i * HELIX.twist, s: Math.floor(i / 7) }));
const STRAND_CURVES = STRANDS.flatMap((_, s) => [1, -1].map((side) => new THREE.CatmullRomCurve3(
  RUNG.filter((r, i) => r.s === s || i === s * 7 + 7).map((r) => new THREE.Vector3(side * HELIX.r * Math.cos(r.a), r.y - FL, side * HELIX.r * Math.sin(r.a))),
)));
// the tree's branches, from the trunk to each fruit
const BRANCHES = FRUIT.map(([dx, y, dz], i) => {
  const y0 = 0.15 + (i % 3) * 0.04;
  return new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, y0, 0),
    new THREE.Vector3(dx * 0.45, y0 + (y - y0) * 0.3 + 0.03, dz * 0.45),
    new THREE.Vector3(dx, y - 0.004, dz),
  ]);
});
// the Career Root: from the open role down under the glass to each pod; fine hairs between
const ROOTS = PODS.map(([px, pz], i) => {
  const dx = px - ROOT.x, dz = pz - ROOT.z, w = (i % 2 ? 1 : -1) * 0.025;
  return new THREE.CatmullRomCurve3([
    new THREE.Vector3(ROOT.x, FL - 0.004, ROOT.z),
    new THREE.Vector3(ROOT.x + dx * 0.2, TOP + 0.03, ROOT.z + dz * 0.2),
    new THREE.Vector3(ROOT.x + dx * 0.6 - dz * w * 8, TOP + 0.022, ROOT.z + dz * 0.6 + dx * w * 8),
    new THREE.Vector3(px, TOP + 0.016, pz),
  ]);
});
const HAIRS = [[0.6, 0.05, 0.4], [0.45, -0.05, 0.3], [0.7, 0.04, -0.3], [0.5, -0.04, -0.4], [0.55, 0.06, 0.1]].map(([u, ox, oz], k) => {
  const p = ROOTS[k % 3].getPoint(u);
  return new THREE.CatmullRomCurve3([p, new THREE.Vector3(p.x + ox * 0.5, p.y - 0.006, p.z + oz * 0.12), new THREE.Vector3(p.x + ox, TOP + 0.01, p.z + oz * 0.2)]);
});
const A = new THREE.Vector3(), B = new THREE.Vector3();
const ROOT_SEG = 24, ROOT_RAD = 6;

// ---- materials ----
const PURPLE = brand("#7b5cf0", 0.3);
const LILAC = mat("#cfc4fb", 0.6);
const PULSE = new THREE.MeshBasicMaterial({ color: "#a08bff", transparent: true, opacity: 0, depthWrite: false });
const SCAN = new THREE.MeshBasicMaterial({ color: "#b8a8ff", transparent: true, opacity: 0, depthWrite: false });
const SEG = STRANDS.map(({ hex }) => [
  new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: 0.04, roughness: 0.45 }),
  new THREE.MeshStandardMaterial({ color: new THREE.Color(hex).lerp(new THREE.Color("#ffffff"), 0.45), emissive: hex, emissiveIntensity: 0.02, roughness: 0.5 }),
]);
const EYES = new THREE.MeshStandardMaterial({ color: "#7ee2d0", emissive: "#7ee2d0", emissiveIntensity: 0.9 });
const BULB = new THREE.MeshStandardMaterial({ color: "#7b5cf0", emissive: "#7b5cf0", emissiveIntensity: 0.4 });
const PODGLOW = PODS.map(() => new THREE.MeshStandardMaterial({ color: PAL.mint, emissive: PAL.mint, emissiveIntensity: 0, roughness: 0.5 }));
const BARK = mat("#7a573c", 0.85);
const SOIL = mat("#6b5140", 0.95);
const WHITE = mat("#f7f5f0", 0.5);
const INK = mat("#2b2724", 0.6);
const FRAME = mat(PAL.slate, 0.6);
const WARM = mat(PAL.terracotta), COOL = mat("#7d9aa3");

// ---- painted surfaces ----
const MONO = (px, w = 700) => `${w} ${px}px ui-monospace, Menlo, monospace`;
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
// an app screen: a coloured header with the page title, then its body
const screen = (title, head, body) => canvasTex(512, 320, (g, w, h) => {
  g.fillStyle = "#fbf9f4";
  g.fillRect(0, 0, w, h);
  g.fillStyle = head;
  g.fillRect(0, 0, w, 62);
  g.fillStyle = "#ffffff";
  g.font = MONO(32);
  g.textBaseline = "middle";
  g.fillText(title, 18, 32);
  body(g, w, h);
});
const bar = (g, x, y, w, h, u, col) => {
  g.fillStyle = "#e4dfd5";
  g.fillRect(x, y, w, h);
  g.fillStyle = col;
  g.fillRect(x, y, w * u, h);
};
function makeTextures() {
  const mono = (lines, bg, fg, px = 40, w = 512, h = 170) => signTexture(lines, { w, h, bg, fg, font: MONO(px) });
  return {
    floorC: canvasTex(512, 512, (g, w, h) => { // oak planks
      g.fillStyle = "#c79a6b";
      g.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 32) for (let x = -((y / 32) % 3) * 70; x < w; x += 210) {
        g.fillStyle = ["#c28f5e", "#cfa173", "#b98a5c"][(x + y) % 3 === 0 ? 0 : (y / 32) % 3];
        g.fillRect(x + 1, y + 1, 208, 30);
      }
    }),
    floorE: canvasTex(512, 512, (g, w, h) => { // carpet tiles, quarter-turned
      for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
        g.fillStyle = (i + j) % 2 ? "#8aa3ab" : "#93adb4";
        g.fillRect(i * 64, j * 64, 63, 63);
        g.fillStyle = "rgba(255,255,255,0.08)";
        for (let k = 0; k < 64; k += 8) (i + j) % 2 ? g.fillRect(i * 64 + k, j * 64, 2, 63) : g.fillRect(i * 64, j * 64 + k, 63, 2);
      }
    }),
    soil: canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = "#6b5140";
      g.fillRect(0, 0, w, h);
      for (let k = 0; k < 260; k++) {
        g.fillStyle = ["#7d6150", "#5a4334", "#8a7060"][k % 3];
        g.beginPath();
        g.arc((k * 97) % w, (k * 53 + k * k) % h, 1.5 + (k % 4), 0, Math.PI * 2);
        g.fill();
      }
    }),
    paving: canvasTex(256, 256, (g, w, h) => {
      g.fillStyle = "#e3dccd";
      g.fillRect(0, 0, w, h);
      g.strokeStyle = "#c9c0ae";
      g.lineWidth = 3;
      for (let y = 0; y < h; y += 32) for (let x = (y / 32) % 2 ? -32 : 0; x < w; x += 64) g.strokeRect(x, y, 64, 32);
    }),
    rug: canvasTex(256, 192, (g, w, h) => {
      g.fillStyle = PAL.terracotta;
      g.fillRect(0, 0, w, h);
      g.strokeStyle = PAL.cream;
      g.lineWidth = 6;
      g.strokeRect(14, 14, w - 28, h - 28);
      g.fillStyle = PAL.ochre;
      for (let k = 0; k < 5; k++) g.fillRect(40 + k * 38, h / 2 - 12, 22, 24);
    }),
    skirtC: mono(["CANDIDATE PORTAL"], PAL.terracotta, "#fbf3e6", 58, 1024, 100),
    skirtE: mono(["EMPLOYER PORTAL"], "#5f7f8a", "#eef6f7", 58, 1024, 100),
    roles: ROLES.map((r, i) => mono([r.name, `${Math.round(r.ready * 100)}% READY`], i === 4 ? "#7b5cf0" : "#2b2724", i === 4 ? "#f5f2ff" : "#f3e6c8", 38)),
    here: mono(["YOU ARE HERE", "BACKEND ENGINEER"], "#7b5cf0", "#f5f2ff", 40),
    salary: mono(ML_BRIDGE.salary, PAL.ochre, "#2b2622", 40),
    missing: ML_BRIDGE.missing.map((m) => mono(["MISSING", m], PAL.rose, "#3a2422", 40, 512, 150)),
    steps: ML_BRIDGE.steps.map((s, k) => mono([s, k ? `COURSE ${k}` : "BUILD"], k ? PAL.navy : PAL.ochre, k ? "#eef2fb" : "#2b2622", 46, 512, 220)),
    strands: STRANDS.map((s) => mono([s.name], s.hex, "#fffaf2", 52, 512, 120)),
    dna: mono(["CAREER DNA"], "#7b5cf0", "#f5f2ff", 56, 512, 120),
    brandSign: mono(["CAREEROS", "TWO PORTALS · ONE CORE"], "#7b5cf0", "#f5f2ff", 40, 512, 200),
    root: mono(["CAREER ROOT", "ADJACENT FIELDS"], "#2b2724", "#c9e6d8", 40),
    match: mono(["TALENT MATCH"], "#3d5c8a", "#eef2fb", 52, 512, 100),
    risk: mono(["FLIGHT RISK"], "#2b2724", "#f3e6c8", 52, 512, 100),
    factors: canvasTex(512, 120, (g, w, h) => {
      g.fillStyle = "#2b2724";
      g.fillRect(0, 0, w, h);
      g.fillStyle = "#f3e6c8";
      g.font = MONO(28);
      g.textAlign = "center";
      ["STALL", "PAY GAP", "ENGAGE"].forEach((s, k) => g.fillText(s, (w / 3) * (k + 0.5), h / 2 + 10));
    }),
    nums: ["1", "2", "3"].map((n) => mono([n], "#2b2724", "#f3e6c8", 120, 160, 160)),
    cards: [0, 1, 2].map((k) => canvasTex(256, 256, (g, w, h) => {
      const p = POOL[RANK[k]];
      g.fillStyle = "#fbf9f4";
      g.fillRect(0, 0, w, h);
      g.fillStyle = p.from === "dna" ? "#7b5cf0" : "#3d5c8a";
      g.fillRect(0, 0, w, 52);
      g.fillStyle = "#ffffff";
      g.font = MONO(28);
      g.fillText(`#${k + 1} ${p.id} · ${p.score}`, 12, 36);
      g.font = MONO(20, 600);
      STRANDS.forEach((s, j) => {
        g.fillStyle = "#2b2622";
        g.fillText(FIT_DIMS[j], 12, 86 + j * 46);
        bar(g, 104, 70 + j * 46, 138, 20, p.fit[j], s.hex);
      });
      g.fillStyle = "#6b6258";
      g.fillText("WHY: DNA OVERLAP", 12, 246);
    })),
    lap: {
      cmd: screen("COMMAND CENTER", "#7b5cf0", (g) => STRANDS.forEach((s, j) => {
        const x = 18 + (j % 2) * 245, y = 80 + Math.floor(j / 2) * 118;
        g.fillStyle = s.hex;
        g.fillRect(x, y, 230, 104);
        g.fillStyle = "#fff";
        g.font = MONO(26);
        g.fillText(["CAREER DNA", "MATCHES", "APPLIED", "CAREER PATH"][j], x + 14, y + 34);
      })),
      dna: screen("CANDIDATE DNA", "#7b5cf0", (g) => STRANDS.forEach((s, j) => {
        g.fillStyle = "#2b2622";
        g.font = MONO(24);
        g.fillText(s.name, 18, 98 + j * 58);
        bar(g, 250, 82 + j * 58, 240, 28, 1, s.hex);
      })),
      path: screen("CAREER PATH", "#7b5cf0", (g, w) => {
        g.strokeStyle = "#7a573c";
        g.lineWidth = 6;
        ROLES.forEach((r, i) => {
          const x = 50 + i * 100, y = 110 + (i % 2) * 50;
          g.beginPath();
          g.moveTo(w / 2, 290);
          g.lineTo(x, y);
          g.stroke();
          bar(g, x - 40, y - 34, 80, 14, r.ready, "#7b5cf0");
          g.fillStyle = i === 4 ? "#7b5cf0" : PAL.ochre;
          g.beginPath();
          g.arc(x, y, 14, 0, Math.PI * 2);
          g.fill();
        });
      }),
      jobs: screen("JOB SEARCH", "#7b5cf0", (g) => [0, 1, 2, 3].forEach((j) => {
        g.fillStyle = j ? "#efe9dc" : "#e6defc";
        g.fillRect(18, 78 + j * 58, 476, 48);
        bar(g, 330, 94 + j * 58, 150, 16, 0.9 - j * 0.15, "#7b5cf0");
        g.fillStyle = "#2b2622";
        g.font = MONO(22);
        g.fillText(`ROLE ${j + 1} · QUICK APPLY`, 30, 104 + j * 58);
      })),
    },
    map: screen("MAP VIEW", "#3d5c8a", (g, w, h) => {
      g.fillStyle = "#e8efe6";
      g.fillRect(0, 62, w, h - 62);
      g.strokeStyle = "#ffffff";
      g.lineWidth = 14;
      [[0, 140, w, 200], [120, 62, 220, h], [0, 280, w, 250], [380, 62, 340, h]].forEach(([a, b, c, d]) => { g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke(); });
      [[160, 120], [300, 230], [420, 150], [90, 250]].forEach(([x, y], k) => {
        g.fillStyle = k ? PAL.terracotta : "#7b5cf0";
        g.beginPath();
        g.arc(x, y - 18, 16, Math.PI, 0);
        g.lineTo(x, y + 6);
        g.fill();
      });
    }),
    dash: screen("EMPLOYER DASHBOARD", "#3d5c8a", (g) => ["HIRING HEALTH", "RETENTION RISK", "ONBOARDING", "AWAITING REVIEW"].forEach((s, j) => {
      const x = 18 + (j % 2) * 245, y = 80 + Math.floor(j / 2) * 118;
      g.fillStyle = "#eef2f3";
      g.fillRect(x, y, 230, 104);
      g.fillStyle = "#2b2622";
      g.font = MONO(22);
      g.fillText(s, x + 12, y + 30);
      bar(g, x + 12, y + 60, 200, 18, [0.78, RISK, 0.5, 0.35][j], [PAL.sage, PAL.terracotta, PAL.teal, PAL.ochre][j]);
    })),
    kanban: canvasTex(512, 320, (g, w, h) => {
      g.fillStyle = "#d9b98c";
      g.fillRect(0, 0, w, h);
      g.font = MONO(26);
      ["APPLIED", "INTERVIEW", "OFFER"].forEach((s, k) => {
        g.fillStyle = "#2b2622";
        g.fillText(s, 14 + k * 170, 38);
        for (let n = 0; n < 3 - k; n++) {
          g.fillStyle = [PAL.cream, PAL.rose, PAL.mint][(k + n) % 3];
          g.fillRect(14 + k * 170, 62 + n * 80, 150, 64);
        }
      });
    }),
    bubbles: [
      ["JOBBY.AI", "HI! LET'S MAP", "YOUR NEXT ROLE"],
      ["ML ENG, ROUTING", "GAPS: PRODUCTION ML", "+ EXPERIMENTATION"],
      ["YOUR BRIDGE:", "1 PROJECT +", "2 COURSERA COURSES"],
    ].map((l) => signTexture(l, { w: 512, h: 240, bg: "#fbf9f4", fg: "#3a2f6b", font: MONO(38) })),
  };
}

// ---- parts ----
function Label({ map, w, h, glow = 0, ...p }) {
  return (
    <mesh {...p}>
      <planeGeometry args={[w, h]} />
      <meshStandardMaterial map={map} roughness={0.6} emissive="#ffffff" emissiveMap={glow ? map : null} emissiveIntensity={glow} />
    </mesh>
  );
}
// a card readable from both faces, on a thin backing
function Card({ map, w, h, d = 0.004, material = MAT.dark, ...p }) {
  return (
    <group {...p}>
      <Part material={material}><boxGeometry args={[w + 0.004, h + 0.004, d]} /></Part>
      <Label map={map} w={w} h={h} position-z={d / 2 + 0.0006} />
      <Label map={map} w={w} h={h} position-z={-d / 2 - 0.0006} rotation-y={Math.PI} />
    </group>
  );
}
function Pawn({ material, refFn }) {
  return (
    <group ref={refFn}>
      <Part position-y={0.005} material={material}><cylinderGeometry args={[0.011, 0.014, 0.01, 16]} /></Part>
      <Part position-y={0.02} material={material}><cylinderGeometry args={[0.005, 0.009, 0.022, 14]} /></Part>
      <Part position-y={0.036} material={material} edges={false}><sphereGeometry args={[0.009, 14, 10]} /></Part>
    </group>
  );
}
function Shrub({ x, z, y = TOP, s = 1 }) {
  return (
    <group position={[x, y, z]} scale={s}>
      <Part position-y={0.012} material={WARM}><cylinderGeometry args={[0.016, 0.012, 0.024, 14]} /></Part>
      <Part position-y={0.038} material={mat(PAL.leaf)} edges={false}><icosahedronGeometry args={[0.022, 1]} /></Part>
      <Part position={[0.01, 0.05, 0.006]} material={mat(PAL.leaf2)} edges={false}><icosahedronGeometry args={[0.014, 1]} /></Part>
    </group>
  );
}
// a bridge from a pavilion into the core: deck, rails on posts, a conduit under it
function Bridge({ x0, x1, deck }) {
  const len = Math.abs(x1 - x0), cx = (x0 + x1) / 2;
  return (
    <group position={[cx, FL, CORE.z]}>
      <Part position-y={-0.004} material={deck}><boxGeometry args={[len, 0.008, 0.08]} /></Part>
      <Part position-y={-0.02} rotation-z={Math.PI / 2} material={PURPLE} edges={false}><cylinderGeometry args={[0.006, 0.006, len, 10]} /></Part>
      {[-1, 1].map((s) => (
        <group key={s} position-z={s * 0.037}>
          {[-1, 0, 1].map((k) => (
            <Part key={k} position={[(k * len) / 2.4, 0.016, 0]} material={MAT.brass}><cylinderGeometry args={[0.0018, 0.0018, 0.032, 6]} /></Part>
          ))}
          <Part position-y={0.032} rotation-z={Math.PI / 2} material={MAT.brass}><cylinderGeometry args={[0.0022, 0.0022, len, 6]} /></Part>
        </group>
      ))}
    </group>
  );
}

export default function CareerOSCore({ running = true, speed = 1, asleep }) {
  const clock = useRef({ t: 0, lap: null, bub: null });
  const helix = useRef(), scan = useRef(), card = useRef(), lap = useRef(), bubs = useRef([]), jobby = useRef();
  const fills = useRef([]), fruit = useRef([]), tags = useRef([]), stones = useRef([]), pulses = useRef([[], []]);
  const roots = useRef([]), pawns = useRef([]), cards = useRef([]), factorBars = useRef([]), needle = useRef();
  const cand = useRef([]), boss = useRef([]), analyst = useRef([]);
  const tex = useMemo(() => makeTextures(), []);

  useFrame((_, dt) => {
    if (asleep?.current) return; // a still copy stands in for it (lib/centre/bake.js)
    const c = clock.current;
    const step = Math.min(dt, 0.05) * (running ? 1 : 0.35) * speed;
    c.t += step;
    const t = c.t % T.cycle;
    const reset = ss(T.reset, T.cycle, t), keep = 1 - reset;

    // the laptop follows her through the product; Jobby's bubble follows the advice
    const l = t < T.print ? "cmd" : t < T.tree ? "dna" : t < T.share ? "path" : t < T.reset ? "jobs" : "cmd";
    if (l !== c.lap) {
      c.lap = l;
      setMap(lap.current.material, tex.lap[l]);
      lap.current.material.emissiveMap = tex.lap[l];
    }
    const b = t < T.gap ? 0 : t < T.stones + 0.3 ? 1 : t < T.reset ? 2 : 0;
    if (b !== c.bub) {
      c.bub = b;
      bubs.current.forEach((m) => (setMap(m.material, tex.bubbles[b])));
    }
    jobby.current.rotation.y = 0.12 * Math.sin(t * 1.3) + 0.3 * bump(t, T.gap + 0.4, 0.6);
    BULB.emissiveIntensity = 0.3 + 0.9 * (t > T.gap - 0.2 && t < T.stones + 1.6 ? 0.5 + 0.5 * Math.sin(t * 9) : 0);

    // the ATS résumé: out of the printer, over the bridge in an arc, down into the core's intake
    const rise = ss(T.print, T.fly, t), fly = ss(T.fly, T.land, t);
    A.copy(PRINTER).setY(PRINTER.y + 0.03 * rise);
    card.current.position.lerpVectors(A, INTAKE, fly);
    card.current.position.y += Math.sin(fly * Math.PI) * 0.18;
    card.current.rotation.set(-0.3 * (1 - fly), fly * 3, 0);
    card.current.visible = t > T.print && t < T.land + 0.15;
    card.current.scale.setScalar(Math.max(0.001, 1 - ss(T.land - 0.05, T.land + 0.15, t)));

    // parsing: a scan ring runs down the column; each strand lights as it passes and stays lit
    const sc = ss(T.scan, T.scan + 1.8, t);
    scan.current.position.y = HELIX.top - FL + 0.01 - sc * 0.52;
    SCAN.opacity = 0.85 * (sc > 0 && sc < 1 ? 1 : 0);
    const share = bump(t, T.share + 0.5, 0.6);
    SEG.forEach(([m, p], s) => {
      const lit = ss(T.scan + s * 0.45, T.scan + s * 0.45 + 0.3, t) * keep;
      m.emissiveIntensity = 0.04 + 0.5 * lit + 0.3 * share;
      p.emissiveIntensity = 0.02 + 0.3 * lit + 0.2 * share;
    });
    helix.current.rotation.y += step * (0.3 + 1.6 * (sc > 0 && sc < 1 ? 1 : 0) + 1.2 * share);

    // data over the bridges: in from the candidate while parsing, out to the employer when the DNA is shared
    const flows = [[-0.2, -0.13, ss(T.fly, T.fly + 0.3, t) * (1 - ss(T.scan + 1.8, T.scan + 2.1, t))], [0.13, 0.2, ss(T.share, T.share + 0.2, t) * (1 - ss(T.share + 1, T.share + 1.3, t))]];
    PULSE.opacity = 0.9 * Math.max(flows[0][2], flows[1][2]);
    pulses.current.forEach((row, k) => row.forEach((m, j) => {
      const u = (t * 0.9 + j / row.length) % 1;
      m.position.x = flows[k][0] + (flows[k][1] - flows[k][0]) * u;
      m.visible = flows[k][2] > 0.01;
    }));

    // the Career Tree: each fruit's gauge fills to her readiness, one after another
    ROLES.forEach((r, i) => {
      const u = ss(T.tree + i * 0.45, T.tree + (i + 1) * 0.45, t) * keep;
      fills.current[i].scale.x = Math.max(0.001, r.ready * u);
      fills.current[i].position.x = -0.055 + 0.055 * r.ready * u;
      fruit.current[i].scale.setScalar(0.6 + 0.4 * u + 0.15 * bump(t, T.tree + (i + 1) * 0.45, 0.25));
    });
    // the ML role: its salary and missing signals hang down, then the bridge rises stone by stone
    tags.current.forEach((g, k) => g.scale.setScalar(Math.max(0.001, ss(T.gap + k * 0.2, T.gap + 0.3 + k * 0.2, t) * keep)));
    stones.current.forEach((g, k) => (g.scale.y = Math.max(0.001, ss(T.stones + k * 0.45, T.stones + 0.4 + k * 0.45, t) * keep)));

    // the Career Root grows under the glass to each pod; a pod lights as its root arrives
    ROOTS.forEach((_, i) => {
      const u = ss(T.root + i * 0.15, T.root + 0.9 + i * 0.15, t) * keep;
      roots.current[i].geometry.setDrawRange(0, Math.floor(u * ROOT_SEG) * ROOT_RAD * 6);
      PODGLOW[i].emissiveIntensity = 0.5 * ss(0.85, 1, u);
    });

    // Talent Match: her pawn crosses the bridge, two pods' pawns rise through the glass, all step up in rank order
    const show = ss(0, 0.4, t) * (1 - ss(T.reset, T.reset + 0.5, t));
    POOL.forEach((p, i) => {
      const g = pawns.current[i], k = RANK.indexOf(i), ranked = k < 3;
      if (p.from === "dna") {
        const u = ss(T.share, T.share + 0.9, t);
        A.set(CORE.x + 0.11 + 0.12 * u, FL, CORE.z);
      } else {
        const [px, pz] = PODS[p.from], u = ranked ? ss(T.root + 1.1, T.root + 1.5, t) : 0;
        A.set(px, TOP + 0.004 + (FL - TOP - 0.004) * u, pz);
      }
      if (ranked) {
        const u = ss(T.rank + k * 0.45, T.rank + 0.45 + k * 0.45, t);
        B.set(PODIUM.x + STEPS[k][0], FL + STEPS[k][1], PODIUM.z);
        g.position.lerpVectors(A, B, u);
        g.position.y += Math.sin(u * Math.PI) * 0.06;
        cards.current[k].rotation.x = -Math.PI / 2 * (1 - ss(T.rank + 0.3 + k * 0.45, T.rank + 0.7 + k * 0.45, t) * keep);
      } else g.position.copy(A);
      g.scale.setScalar(Math.max(0.001, show));
    });

    // retention: the three factors fill, then the needle swings to the flight-risk score and breathes there
    FACTORS.forEach(([, v], f) => {
      const u = ss(T.risk + f * 0.3, T.risk + 0.4 + f * 0.3, t) * keep;
      factorBars.current[f].scale.y = Math.max(0.001, v * u);
      factorBars.current[f].position.y = 0.002 + 0.02 * v * u;
    });
    const r = RISK * ss(T.risk + 0.9, T.risk + 1.6, t) * keep;
    needle.current.rotation.z = Math.PI / 2 - r * Math.PI + (r > 0.01 ? 0.03 * Math.sin(t * 2.5) : 0);

    // people: she types and turns to Jobby; the manager inspects the top match; the analyst checks the dashboard
    const p = cand.current[0], e = boss.current[0], a = analyst.current[0];
    p.armL.rotation.x = -1.05 + 0.06 * Math.sin(t * 11);
    p.armR.rotation.x = -1.05 + 0.06 * Math.sin(t * 11 + 2) - 0.4 * bump(t, T.print, 0.5);
    p.legL.rotation.x = p.legR.rotation.x = -1.25;
    e.armR.rotation.x = -0.3 - 1.0 * ss(T.rank + 0.6, T.rank + 1.2, t) * keep;
    e.armL.rotation.x = -0.15;
    a.armR.rotation.x = -0.2 - 1.1 * bump(t, T.risk + 1.8, 0.8);
  });

  const fruitAt = (i) => [TREE.x + FRUIT[i][0], FL + FRUIT[i][1], TREE.z + FRUIT[i][2]];

  return (
    <group>
      <Part position-y={0.03} material={MAT.wood}><boxGeometry args={[1.42, 0.06, 0.96]} /></Part>

      {/* ---- the grounds between the pavilions: a sage lawn round the core, a paved forecourt, shrubs ---- */}
      <mesh position={[0, TOP + 0.0015, 0]} rotation-x={-Math.PI / 2} material={mat(PAL.sage, 0.95)}><planeGeometry args={[0.4, 0.92]} /></mesh>
      <mesh position={[0, TOP + 0.0025, 0.3]} rotation-x={-Math.PI / 2}><planeGeometry args={[0.36, 0.3]} /><meshStandardMaterial map={tex.paving} roughness={0.9} /></mesh>
      <group position={[0, TOP, 0.25]}>
        {[-0.022, 0.022].map((x) => <Part key={x} position={[x, 0.04, 0]} material={FRAME}><boxGeometry args={[0.006, 0.08, 0.006]} /></Part>)}
        <Card map={tex.brandSign} w={0.13} h={0.05} position-y={0.1} material={PURPLE} />
      </group>
      <group position={[0, TOP, 0.4]}>
        <Part position-y={0.02} material={MAT.wood}><boxGeometry args={[0.12, 0.006, 0.03]} /></Part>
        {[-0.05, 0.05].map((x) => <Part key={x} position={[x, 0.009, 0]} material={FRAME}><boxGeometry args={[0.006, 0.018, 0.026]} /></Part>)}
      </group>
      <Shrub x={-0.15} z={0.42} />
      <Shrub x={0.15} z={0.42} s={0.85} />
      <Shrub x={-0.13} z={-0.38} s={0.9} />
      <Shrub x={0.13} z={-0.4} />
      {[-0.15, 0.15].map((x) => (
        <group key={x} position={[x, TOP, 0.17]}>
          <Part position-y={0.05} material={FRAME}><cylinderGeometry args={[0.002, 0.003, 0.1, 6]} /></Part>
          <mesh position-y={0.102} material={WHITE}><sphereGeometry args={[0.008, 12, 8]} /></mesh>
        </group>
      ))}

      {/* ---- the core: the Career DNA in a glass column on a plinth ---- */}
      <group position={[CORE.x, TOP, CORE.z]}>
        <Part position-y={0.025} material={mat(PAL.cream)}><cylinderGeometry args={[0.135, 0.14, 0.05, 48]} /></Part>
        <Part position-y={0.05} rotation-x={Math.PI / 2} material={MAT.brass}><torusGeometry args={[0.135, 0.003, 6, 48]} /></Part>
        {[0, 1, 2, 3].map((k) => (
          <Label key={k} map={tex.dna} w={0.09} h={0.022} position={[Math.sin((k * Math.PI) / 2) * 0.1405, 0.025, Math.cos((k * Math.PI) / 2) * 0.1405]} rotation-y={(k * Math.PI) / 2} glow={0.2} />
        ))}
      </group>
      <group position={[CORE.x, FL, CORE.z]}>
        <Part position-y={0.006} material={mat(PAL.slate)}><cylinderGeometry args={[0.115, 0.115, 0.012, 40]} /></Part>
        <Part position-y={0.29} material={MAT.glass} threshold={60}><cylinderGeometry args={[0.105, 0.105, 0.56, 40, 1, true]} /></Part>
        {[0, 1, 2, 3].map((k) => (
          <Part key={k} position={[Math.sin((k * Math.PI) / 2 + 0.4) * 0.106, 0.29, Math.cos((k * Math.PI) / 2 + 0.4) * 0.106]} material={MAT.brass}><boxGeometry args={[0.004, 0.56, 0.004]} /></Part>
        ))}
        {[0.012, 0.57].map((y) => <Part key={y} position-y={y} rotation-x={Math.PI / 2} material={MAT.brass}><torusGeometry args={[0.107, 0.004, 8, 40]} /></Part>)}
        <Part position-y={0.585} material={mat(PAL.cream)}><cylinderGeometry args={[0.112, 0.115, 0.024, 40]} /></Part>
        {/* the intake slot on the cap, where the résumé goes in */}
        <Part position-y={0.6} material={MAT.dark}><boxGeometry args={[0.06, 0.008, 0.012]} /></Part>
        <Part position-y={0.612} material={PURPLE}><cylinderGeometry args={[0.02, 0.026, 0.018, 20]} /></Part>
        <mesh ref={scan} rotation-x={Math.PI / 2} material={SCAN}><torusGeometry args={[0.095, 0.004, 6, 40]} /></mesh>
        <group ref={helix}>
          <Part position-y={0.29} material={MAT.brass} edges={false}><cylinderGeometry args={[0.003, 0.003, 0.54, 8]} /></Part>
          {STRAND_CURVES.map((curve, k) => (
            <mesh key={k} material={SEG[Math.floor(k / 2)][k % 2]}><tubeGeometry args={[curve, 40, 0.0055, 8, false]} /></mesh>
          ))}
          {RUNG.map(({ y, a, s }, i) => (
            <group key={i} position-y={y - FL} rotation-y={-a}>
              <mesh position-x={HELIX.r / 2} rotation-z={Math.PI / 2} material={SEG[s][0]}><cylinderGeometry args={[0.003, 0.003, HELIX.r, 6]} /></mesh>
              <mesh position-x={-HELIX.r / 2} rotation-z={Math.PI / 2} material={SEG[s][1]}><cylinderGeometry args={[0.003, 0.003, HELIX.r, 6]} /></mesh>
            </group>
          ))}
        </group>
        {/* the four strands' name tags on brass arms, two per strand on opposite sides, spiralling round */}
        {STRANDS.map((s, k) => {
          const y = HELIX.top - FL - (k * 7 + 3) * HELIX.dy;
          return [0, Math.PI].map((o) => {
            const ang = k * 0.8 + o;
            return (
              <group key={`${k}${o}`} position-y={y} rotation-y={ang}>
                <Part position-z={0.112} rotation-x={Math.PI / 2} material={MAT.brass}><cylinderGeometry args={[0.0018, 0.0018, 0.016, 6]} /></Part>
                <Card map={tex.strands[k]} w={0.085} h={0.02} d={0.003} position-z={0.122} material={SEG[k][0]} />
                <mesh position={[0.05, 0, 0.122]} material={SEG[k][0]}><sphereGeometry args={[0.005, 10, 8]} /></mesh>
              </group>
            );
          });
        })}
      </group>
      <Bridge x0={-0.205} x1={-0.12} deck={mat(PAL.oak, 0.7)} />
      <Bridge x0={0.12} x1={0.205} deck={FRAME} />
      {[0, 1].map((k) => [0, 1, 2, 3].map((j) => (
        <mesh key={`${k}${j}`} ref={(el) => el && (pulses.current[k][j] = el)} position={[0, FL + 0.007, CORE.z]} material={PULSE} visible={false}><sphereGeometry args={[0.006, 10, 8]} /></mesh>
      )))}

      {/* ---- the candidate's pavilion: a warm study nook on an oak deck ---- */}
      <Part position={[-0.45, TOP + 0.025, 0]} material={WARM}><boxGeometry args={[0.5, 0.05, 0.9]} /></Part>
      <mesh position={[-0.45, FL + 0.0006, 0]} rotation-x={-Math.PI / 2}><planeGeometry args={[0.49, 0.89]} /><meshStandardMaterial map={tex.floorC} roughness={0.7} /></mesh>
      {[1, -1].map((s) => <Label key={s} map={tex.skirtC} w={0.4} h={0.04} position={[-0.45, TOP + 0.025, s * 0.4506]} rotation-y={s < 0 ? Math.PI : 0} />)}
      <mesh position={[-0.5, FL + 0.0012, 0.29]} rotation-x={-Math.PI / 2}><planeGeometry args={[0.3, 0.22]} /><meshStandardMaterial map={tex.rug} roughness={0.95} /></mesh>

      {/* the Career Tree: planter, trunk, branches to each role's fruit, leaves */}
      <group position={[TREE.x, FL, TREE.z]}>
        <Part position-y={0.018} material={mat(PAL.cream)}><cylinderGeometry args={[0.058, 0.05, 0.036, 32]} /></Part>
        <mesh position-y={0.0365} rotation-x={-Math.PI / 2} material={SOIL}><circleGeometry args={[0.052, 32]} /></mesh>
        <Part position-y={0.13} material={BARK}><cylinderGeometry args={[0.018, 0.028, 0.2, 12]} /></Part>
        {[0, 2.1, 4.2].map((a) => (
          <Part key={a} position={[Math.sin(a) * 0.02, 0.042, Math.cos(a) * 0.02]} rotation={[Math.cos(a) * 0.9, 0, -Math.sin(a) * 0.9]} material={BARK} edges={false}><cylinderGeometry args={[0.004, 0.008, 0.03, 6]} /></Part>
        ))}
        {BRANCHES.map((curve, i) => (
          <group key={i}>
            <mesh material={BARK}><tubeGeometry args={[curve, 16, 0.0065, 6, false]} /></mesh>
            <Part position={curve.getPoint(0.55).add(new THREE.Vector3(0, 0.014, 0))} material={mat(i % 2 ? PAL.leaf : PAL.leaf2)} edges={false}><icosahedronGeometry args={[0.032, 1]} /></Part>
            <Part position={curve.getPoint(0.3).add(new THREE.Vector3(0.012, 0.01, 0))} material={mat(i % 2 ? PAL.leaf2 : PAL.leaf)} edges={false}><icosahedronGeometry args={[0.022, 1]} /></Part>
          </group>
        ))}
        {[[0, 0.25, 0, 0.045, PAL.leaf], [0.03, 0.22, 0.02, 0.03, PAL.leaf2], [-0.03, 0.23, -0.015, 0.032, PAL.sage], [0.01, 0.29, -0.02, 0.028, PAL.leaf2]].map(([x, y, z, r, c]) => (
          <Part key={`${x}${y}`} position={[x, y, z]} material={mat(c)} edges={false}><icosahedronGeometry args={[r, 1]} /></Part>
        ))}
        {/* where she is: on the trunk, facing the ML branch */}
        <group rotation-y={AIM} position-y={0.08}>
          <Card map={tex.here} w={0.1} h={0.033} position-z={0.026} material={PURPLE} />
        </group>
      </group>
      {ROLES.map((r, i) => (
        <group key={r.name} position={fruitAt(i)} rotation-y={Math.atan2(FRUIT[i][0], FRUIT[i][2])}>
          <group ref={(el) => el && (fruit.current[i] = el)}>
            <Part material={i === 4 ? PURPLE : mat(PAL.ochre, 0.5)} edges={false}><sphereGeometry args={[0.016, 16, 12]} /></Part>
            <Part position={[0.006, 0.016, 0]} rotation-z={-0.5} material={mat(PAL.leaf)} edges={false}><boxGeometry args={[0.012, 0.002, 0.007]} /></Part>
          </group>
          <Part position-y={0.024} material={MAT.brass}><cylinderGeometry args={[0.0015, 0.0015, 0.02, 6]} /></Part>
          <Card map={tex.roles[i]} w={0.14} h={0.046} position-y={0.064} material={i === 4 ? PURPLE : MAT.dark} />
          {/* the readiness gauge under the card: a track and its fill */}
          <mesh position={[0, 0.033, 0]} material={INK}><boxGeometry args={[0.116, 0.009, 0.006]} /></mesh>
          <mesh ref={(el) => el && (fills.current[i] = el)} position={[-0.055, 0.033, 0]} material={i === 4 ? mat(PAL.ochre, 0.5) : PURPLE}><boxGeometry args={[0.11, 0.007, 0.008]} /></mesh>
        </group>
      ))}
      {/* the ML role's tags hang under its fruit: the salary band, then its two missing signals */}
      <group position={fruitAt(4)} rotation-y={AIM}>
        {[tex.salary, ...tex.missing].map((m, k) => (
          <group key={k} position-y={-0.014 - k * 0.034} ref={(el) => el && (tags.current[k] = el)}>
            <Part position-y={-0.006} material={INK} edges={false}><cylinderGeometry args={[0.0008, 0.0008, 0.012, 4]} /></Part>
            <Card map={m} w={0.09} h={k ? 0.026 : 0.03} d={0.002} position-y={-0.024} material={k ? mat(PAL.rose) : mat(PAL.ochre)} />
          </group>
        ))}
      </group>
      {/* the bridge to it, as stepping stones: a project, then two Coursera courses */}
      {STONES.map((s, k) => (
        <group key={k} position={[s.x, FL, s.z]} rotation-y={AIM} ref={(el) => el && (stones.current[k] = el)}>
          <Part position-y={s.h / 2} material={MAT.brass}><cylinderGeometry args={[0.003, 0.004, s.h, 8]} /></Part>
          <Part position-y={0.003} material={MAT.brass}><cylinderGeometry args={[0.012, 0.012, 0.006, 16]} /></Part>
          <group position-y={s.h + 0.011} rotation-y={Math.PI / 2}>
            <Part material={k ? mat(PAL.navy) : mat(PAL.ochre)}><boxGeometry args={[0.052, 0.022, 0.032]} /></Part>
            {[1, -1].map((d) => <Label key={d} map={tex.steps[k]} w={0.05} h={0.021} position-z={d * 0.0166} rotation-y={d < 0 ? Math.PI : 0} />)}
          </group>
        </group>
      ))}

      {/* her desk: laptop on the Command Center, the job-search map, lamp, mug, notes */}
      <group position={[DESK.x, FL, DESK.z]}>
        <Part position-y={0.05} material={mat(PAL.oak, 0.6)}><boxGeometry args={[0.2, 0.006, 0.085]} /></Part>
        {[-0.092, 0.092].flatMap((x) => [-0.036, 0.036].map((z) => (
          <Part key={`${x}${z}`} position={[x, 0.024, z]} material={FRAME}><boxGeometry args={[0.005, 0.048, 0.005]} /></Part>
        )))}
        <group position={[-0.02, 0.054, 0.005]}>
          <Part position-y={0.0015} material={mat("#b9bcc2", 0.4)}><boxGeometry args={[0.058, 0.003, 0.038]} /></Part>
          <group position={[0, 0.003, -0.019]} rotation-x={-0.22}>
            <Part position-y={0.019} material={mat("#b9bcc2", 0.4)}><boxGeometry args={[0.058, 0.038, 0.002]} /></Part>
            <mesh ref={lap} position={[0, 0.019, 0.0012]}><planeGeometry args={[0.054, 0.034]} /><meshStandardMaterial map={tex.lap.cmd} emissive="#ffffff" emissiveMap={tex.lap.cmd} emissiveIntensity={0.35} /></mesh>
          </group>
        </group>
        <group position={[0.06, 0.053, -0.022]} rotation-y={-0.25}>
          <Part position-y={0.002} material={FRAME}><boxGeometry args={[0.024, 0.004, 0.016]} /></Part>
          <Part position-y={0.014} material={FRAME}><boxGeometry args={[0.004, 0.024, 0.004]} /></Part>
          <Part position-y={0.042} material={MAT.dark}><boxGeometry args={[0.076, 0.048, 0.004]} /></Part>
          <Label map={tex.map} w={0.072} h={0.044} position={[0, 0.042, 0.0022]} glow={0.3} />
        </group>
        <group position={[-0.08, 0.053, -0.025]}>
          <Part position-y={0.002} material={mat(PAL.ochre)}><cylinderGeometry args={[0.009, 0.01, 0.004, 14]} /></Part>
          <Part position={[0, 0.02, 0.006]} rotation-x={0.4} material={mat(PAL.ochre)}><cylinderGeometry args={[0.0015, 0.0015, 0.036, 6]} /></Part>
          <Part position={[0, 0.036, 0.016]} rotation-x={0.9} material={mat(PAL.ochre)}><coneGeometry args={[0.01, 0.012, 14, 1, true]} /></Part>
        </group>
        <Part position={[0.03, 0.06, 0.022]} material={mat(PAL.teal)}><cylinderGeometry args={[0.0055, 0.005, 0.012, 12]} /></Part>
        <Part position={[0.065, 0.0545, 0.02]} rotation-y={0.3} material={mat(PAL.rose)}><boxGeometry args={[0.026, 0.003, 0.034]} /></Part>
        <Part position={[-0.085, 0.06, 0.02]} material={WARM}><cylinderGeometry args={[0.006, 0.005, 0.012, 10]} /></Part>
        <Part position={[-0.085, 0.072, 0.02]} material={mat(PAL.leaf2)} edges={false}><icosahedronGeometry args={[0.009, 0]} /></Part>
      </group>
      {/* her chair, and her, typing */}
      <group position={[DESK.x - 0.02, FL, DESK.z + 0.08]}>
        <Part position-y={0.031} material={mat(PAL.ochre)}><boxGeometry args={[0.042, 0.006, 0.04]} /></Part>
        <Part position={[0, 0.058, 0.02]} rotation-x={-0.12} material={mat(PAL.ochre)}><boxGeometry args={[0.042, 0.05, 0.006]} /></Part>
        <Part position-y={0.015} material={FRAME}><cylinderGeometry args={[0.003, 0.003, 0.03, 6]} /></Part>
        {[0, 1, 2, 3, 4].map((k) => (
          <Part key={k} position={[Math.sin(k * 1.257) * 0.012, 0.002, Math.cos(k * 1.257) * 0.012]} rotation-y={k * 1.257} material={FRAME}><boxGeometry args={[0.003, 0.003, 0.024]} /></Part>
        ))}
        <group position-y={0.002} rotation-y={Math.PI} scale={0.65}>
          <Mannequin rigs={cand} material={mat(PAL.rose)} />
        </group>
      </group>
      {/* the printer cabinet, where the ATS résumé comes out */}
      <group position={[PRINTER.x, FL, PRINTER.z]}>
        <Part position-y={0.025} material={mat(PAL.cream)}><boxGeometry args={[0.07, 0.05, 0.07]} /></Part>
        {[0.015, 0.035].map((y) => <mesh key={y} position={[0, y, 0.0352]} material={INK}><boxGeometry args={[0.03, 0.002, 0.001]} /></mesh>)}
        <Part position-y={0.06} material={mat(PAL.slate)}><boxGeometry args={[0.056, 0.02, 0.044]} /></Part>
        <Part position={[0, 0.071, 0.012]} rotation-x={-0.3} material={WHITE}><boxGeometry args={[0.04, 0.002, 0.02]} /></Part>
      </group>
      <mesh ref={card} visible={false}><boxGeometry args={[0.04, 0.002, 0.054]} /><meshStandardMaterial color="#f5f2ff" emissive="#7b5cf0" emissiveIntensity={0.2} roughness={0.7} /></mesh>

      {/* Jobby.ai: a small robot advisor by her desk, with its chat bubble */}
      <group position={[-0.31, FL, 0.3]} rotation-y={-1.45}>
        <group ref={jobby}>
          {[-1, 1].map((s) => <Part key={s} position={[s * 0.014, 0.006, 0]} rotation-z={Math.PI / 2} material={MAT.dark}><cylinderGeometry args={[0.006, 0.006, 0.005, 12]} /></Part>)}
          <Part position-y={0.026} material={mat(PAL.cream, 0.5)}><capsuleGeometry args={[0.012, 0.016, 4, 12]} /></Part>
          {[-1, 1].map((s) => <Part key={s} position={[s * 0.016, 0.028, 0]} rotation-z={s * 0.4} material={mat(PAL.slate)}><capsuleGeometry args={[0.003, 0.012, 4, 6]} /></Part>)}
          <Part position-y={0.058} material={mat(PAL.cream, 0.5)}><boxGeometry args={[0.032, 0.024, 0.024]} /></Part>
          <mesh position={[0, 0.058, 0.0122]} material={MAT.dark}><planeGeometry args={[0.026, 0.017]} /></mesh>
          {[-1, 1].map((s) => <mesh key={s} position={[s * 0.006, 0.06, 0.0128]} material={EYES}><circleGeometry args={[0.0028, 12]} /></mesh>)}
          <Part position-y={0.078} material={MAT.brass}><cylinderGeometry args={[0.001, 0.001, 0.016, 4]} /></Part>
          <mesh position-y={0.088} material={BULB}><sphereGeometry args={[0.0045, 10, 8]} /></mesh>
        </group>
      </group>
      <group position={[-0.31, FL + 0.135, 0.3]}>
        <Part material={mat("#fbf9f4", 0.6)}><boxGeometry args={[0.104, 0.05, 0.003]} /></Part>
        {[1, -1].map((s, k) => (
          <mesh key={s} ref={(el) => el && (bubs.current[k] = el)} position-z={s * 0.0018} rotation-y={s < 0 ? Math.PI : 0}><planeGeometry args={[0.1, 0.047]} /><meshStandardMaterial map={tex.bubbles[0]} roughness={0.6} /></mesh>
        ))}
        <Part position={[-0.03, -0.03, 0]} rotation-z={Math.PI} material={mat("#fbf9f4", 0.6)}><coneGeometry args={[0.008, 0.014, 3]} /></Part>
      </group>

      {/* the Applications tracker on an easel; a bookcase of colourful spines; a floor lamp and a plant */}
      <group position={[-0.27, FL, -0.38]} rotation-y={-0.35}>
        {[-1, 1].map((s) => <Part key={s} position={[s * 0.05, 0.05, -0.008]} rotation-x={-0.12} material={MAT.wood}><boxGeometry args={[0.004, 0.1, 0.004]} /></Part>)}
        <Part position-y={0.07} material={mat("#a87b4f")}><boxGeometry args={[0.13, 0.082, 0.004]} /></Part>
        <Label map={tex.kanban} w={0.124} h={0.076} position={[0, 0.07, 0.0022]} />
      </group>
      <group position={[-0.58, FL, -0.415]}>
        <Part position-y={0.032} material={mat(PAL.cream)}><boxGeometry args={[0.18, 0.064, 0.04]} /></Part>
        <Part position={[0, 0.032, 0.004]} material={mat("#d9cfbb")}><boxGeometry args={[0.17, 0.004, 0.034]} /></Part>
        {Array.from({ length: 14 }, (_, k) => (
          <Part key={k} position={[-0.078 + k * 0.0118 + (k > 6 ? 0.002 : 0), (k > 6 ? 0.048 : 0.016) + 0, 0.004]} rotation-z={k === 6 ? 0.25 : 0} material={mat([PAL.terracotta, PAL.teal, PAL.ochre, PAL.navy, PAL.sage, PAL.rose, PAL.brick][k % 7])} edges={false}>
            <boxGeometry args={[0.009, 0.024 - (k % 3) * 0.002, 0.026]} />
          </Part>
        ))}
      </group>
      <group position={[-0.675, FL, 0.41]}>
        <Part position-y={0.003} material={MAT.dark}><cylinderGeometry args={[0.012, 0.014, 0.006, 16]} /></Part>
        <Part position-y={0.06} material={FRAME}><cylinderGeometry args={[0.0025, 0.0025, 0.12, 6]} /></Part>
        <Part position-y={0.122} material={mat(PAL.ochre, 0.7, { emissive: PAL.ochre, emissiveIntensity: 0.25 })}><cylinderGeometry args={[0.012, 0.02, 0.022, 16, 1, true]} /></Part>
      </group>
      <Shrub x={-0.24} z={0.41} y={FL} s={1.3} />
      <Shrub x={-0.67} z={-0.1} y={FL} s={1.1} />

      {/* ---- the employer's pavilion: a cool office on a deck; at the back the deck is glass over the root pit ---- */}
      <Part position={[0.45, TOP + 0.025, 0.165]} material={COOL}><boxGeometry args={[0.5, 0.05, 0.57]} /></Part>
      <mesh position={[0.45, FL + 0.0006, 0.165]} rotation-x={-Math.PI / 2}><planeGeometry args={[0.49, 0.56]} /><meshStandardMaterial map={tex.floorE} roughness={0.9} /></mesh>
      <Label map={tex.skirtE} w={0.4} h={0.04} position={[0.45, TOP + 0.025, 0.4506]} />
      <Label map={tex.skirtE} w={0.4} h={0.04} position={[0.45, TOP + 0.04, -0.4532]} rotation-y={Math.PI} />
      {/* the pit: soil bed, glass sides and top on slate mullions */}
      <mesh position={[0.45, TOP + 0.002, -0.285]} rotation-x={-Math.PI / 2}><planeGeometry args={[0.5, 0.33]} /><meshStandardMaterial map={tex.soil} roughness={1} /></mesh>
      <Part position={[0.45, FL - 0.002, -0.285]} material={MAT.glass} threshold={60}><boxGeometry args={[0.5, 0.004, 0.33]} /></Part>
      <Part position={[0.45, TOP + 0.025, -0.45]} material={MAT.glass} threshold={60}><boxGeometry args={[0.5, 0.05, 0.003]} /></Part>
      {[0.2, 0.7].map((x) => <Part key={x} position={[x, TOP + 0.025, -0.285]} material={MAT.glass} threshold={60}><boxGeometry args={[0.003, 0.05, 0.33]} /></Part>)}
      {[0.2, 0.45, 0.7].map((x) => <Part key={x} position={[x, FL - 0.001, -0.285]} material={FRAME}><boxGeometry args={[0.008, 0.006, 0.33]} /></Part>)}
      {[-0.45, -0.285].map((z) => <Part key={z} position={[0.45, FL - 0.001, z]} material={FRAME}><boxGeometry args={[0.5, 0.006, 0.008]} /></Part>)}
      {[0.2, 0.7].flatMap((x) => [-0.45].map((z) => <Part key={`${x}${z}`} position={[x, TOP + 0.025, z]} material={FRAME}><boxGeometry args={[0.008, 0.05, 0.008]} /></Part>))}
      {/* the Career Root: the open role above the glass, its roots below reaching to candidates in adjacent fields */}
      <group position={[ROOT.x, FL, ROOT.z]}>
        <Part position-y={0.012} material={BARK}><cylinderGeometry args={[0.014, 0.018, 0.024, 12]} /></Part>
        <Part position-y={0.05} material={FRAME}><cylinderGeometry args={[0.002, 0.002, 0.06, 6]} /></Part>
        <Card map={tex.root} w={0.1} h={0.034} position-y={0.09} material={mat(PAL.leaf)} />
      </group>
      {ROOTS.map((curve, i) => (
        <mesh key={i} ref={(el) => el && (roots.current[i] = el)} material={BARK}><tubeGeometry args={[curve, ROOT_SEG, 0.0045, ROOT_RAD, false]} /></mesh>
      ))}
      {HAIRS.map((curve, k) => <mesh key={k} material={BARK}><tubeGeometry args={[curve, 8, 0.0018, 4, false]} /></mesh>)}
      {PODS.map(([x, z], i) => (
        <group key={i} position={[x, TOP + 0.002, z]}>
          <Part position-y={0.002} material={PODGLOW[i]}><cylinderGeometry args={[0.024, 0.026, 0.004, 24]} /></Part>
          <mesh position-y={0.0045} rotation-x={-Math.PI / 2} material={MAT.brass}><ringGeometry args={[0.026, 0.029, 24]} /></mesh>
        </group>
      ))}
      {POOL.map((p, i) => (
        <Pawn key={p.id} material={p.from === "dna" ? PURPLE : mat([PAL.mint, PAL.rose, PAL.ochre][p.from])} refFn={(el) => el && (pawns.current[i] = el)} />
      ))}

      {/* Talent Match: the podium, an explanation card behind each step, the sign over them */}
      <group position={[PODIUM.x, FL, PODIUM.z]}>
        {STEPS.map(([x, h], k) => (
          <group key={k} position-x={x}>
            <Part position-y={h / 2} material={[mat(PAL.cream), mat("#dfe6e8"), mat("#cdd8db")][k]}><boxGeometry args={[0.056, h, 0.06]} /></Part>
            <Label map={tex.nums[k]} w={0.014} h={0.014} position={[0, h / 2, 0.0306]} />
            <Part position={[0, 0.04, -0.05]} material={FRAME}><boxGeometry args={[0.003, 0.08, 0.003]} /></Part>
            <group ref={(el) => el && (cards.current[k] = el)} position={[0, 0.08, -0.05]}>
              <Card map={tex.cards[k]} w={0.054} h={0.054} d={0.003} position-y={0.028} material={mat("#fbf9f4")} />
            </group>
          </group>
        ))}
        {[-0.1, 0.1].map((x) => <Part key={x} position={[x, 0.09, -0.07]} material={FRAME}><boxGeometry args={[0.005, 0.18, 0.005]} /></Part>)}
        <Card map={tex.match} w={0.15} h={0.03} position={[0, 0.17, -0.07]} material={mat(PAL.navy)} />
      </group>
      {/* the hiring manager inspects the top match's DNA through a lens */}
      <group position={[0.27, FL, 0.32]} rotation-y={2.36} scale={0.65}>
        <Mannequin rigs={boss} material={mat(PAL.navy)}>
          <group position={[0, -0.05, 0.004]}>
            <Part material={MAT.brass}><torusGeometry args={[0.012, 0.002, 6, 20]} /></Part>
            <mesh material={MAT.glass}><circleGeometry args={[0.012, 20]} /></mesh>
          </group>
        </Mannequin>
      </group>

      {/* retention: a lectern with the three factor bars, the flight-risk dial above */}
      <group position={[RET.x, FL, RET.z]} rotation-y={-0.5}>
        <Part position-y={0.03} material={mat(PAL.slate)}><boxGeometry args={[0.1, 0.06, 0.05]} /></Part>
        <group position={[0, 0.012, 0.0256]}>
          {FACTORS.map((_, f) => (
            <group key={f} position-x={(f - 1) * 0.03}>
              <mesh position-y={0.022} material={INK}><boxGeometry args={[0.014, 0.042, 0.001]} /></mesh>
              <mesh ref={(el) => el && (factorBars.current[f] = el)} position-z={0.001} material={mat([PAL.terracotta, PAL.ochre, PAL.teal][f], 0.5)}><boxGeometry args={[0.012, 0.04, 0.001]} /></mesh>
            </group>
          ))}
        </group>
        <Label map={tex.factors} w={0.094} h={0.022} position={[0, 0.003, 0.0262]} />
        <Part position-y={0.08} material={FRAME}><boxGeometry args={[0.008, 0.04, 0.008]} /></Part>
        <group position-y={0.13}>
          <Part rotation-x={Math.PI / 2} material={MAT.brass}><cylinderGeometry args={[0.062, 0.062, 0.012, 36, 1, false, -Math.PI / 2, Math.PI]} /></Part>
          <mesh position-z={0.0065}><circleGeometry args={[0.056, 36, 0, Math.PI]} /><meshStandardMaterial color="#f3eee4" roughness={0.6} /></mesh>
          {[PAL.sage, PAL.ochre, PAL.terracotta].map((col, k) => (
            <mesh key={col} position-z={0.007}><ringGeometry args={[0.04, 0.054, 16, 1, Math.PI - ((k + 1) * Math.PI) / 3, Math.PI / 3]} /><meshStandardMaterial color={col} roughness={0.5} /></mesh>
          ))}
          {Array.from({ length: 7 }, (_, k) => {
            const a = (k / 6) * Math.PI;
            return <mesh key={k} position={[Math.cos(a) * 0.035, Math.sin(a) * 0.035, 0.0075]} rotation-z={a} material={INK}><boxGeometry args={[0.007, 0.0015, 0.001]} /></mesh>;
          })}
          <group ref={needle} position-z={0.009}>
            <mesh position-y={0.022} material={INK}><boxGeometry args={[0.003, 0.045, 0.002]} /></mesh>
          </group>
          <Part position-z={0.01} rotation-x={Math.PI / 2} material={MAT.brass}><cylinderGeometry args={[0.005, 0.005, 0.004, 12]} /></Part>
          <Label map={tex.risk} w={0.09} h={0.018} position={[0, -0.012, 0.0068]} />
        </group>
      </group>
      {/* the employer dashboard: a kiosk screen, both faces, and the analyst reading it */}
      <group position={[0.6, FL, 0.36]} rotation-y={-0.3}>
        <Part position-y={0.003} material={FRAME}><boxGeometry args={[0.05, 0.006, 0.03]} /></Part>
        <Part position-y={0.05} material={FRAME}><boxGeometry args={[0.008, 0.1, 0.008]} /></Part>
        <Part position-y={0.115} material={MAT.dark}><boxGeometry args={[0.13, 0.08, 0.008]} /></Part>
        {[1, -1].map((s) => <Label key={s} map={tex.dash} w={0.124} h={0.075} position={[0, 0.115, s * 0.0045]} rotation-y={s < 0 ? Math.PI : 0} glow={0.3} />)}
      </group>
      <group position={[0.47, FL, 0.4]} rotation-y={1.9} scale={0.65}>
        <Mannequin rigs={analyst} material={mat(PAL.teal)} />
      </group>
      <Shrub x={0.67} z={-0.08} y={FL} s={1.2} />
      <Shrub x={0.24} z={0.42} y={FL} />
    </group>
  );
}
