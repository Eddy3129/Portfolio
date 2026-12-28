"use client";

// No. 01 · SnapSolve, as a Kuala Lumpur shophouse street. A citizen photographs a pothole with a camera and posts a
// petition: the photo flies to the kiosk and becomes the petition card, a block joins the chain, and the creator's
// 0.025 SOL deposit drops into the petition's escrow vault. Neighbours walk past the kiosk and vote, one press per
// wallet (each a different person; the creator cannot vote), each staking 0.005 SOL: a coin drops into the vault,
// a cell of the tally lights and a block joins the chain. The vote that reaches the target pays the creator 0.1 SOL
// from the vault in the same transaction, and the street gets fixed: a repair van pulls up, the crew patches the
// pothole and the dark streetlamp comes back on.
// Numbers are the deployed Anchor program's (petition_program/src/lib.rs): deposit 25_000_000 lamports, vote
// 5_000_000, reward 100_000_000. The creator sets the target; this one asks for 15, the count at which the
// vault holds exactly the reward (0.025 + 15 × 0.005 = 0.1), so the vault shows it as 20 coins of 0.005.
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { Part, MAT, PAL, mat, brand, signTexture, Mannequin, ss, bump } from "./maquette";

export const DEPOSIT = 0.025, PER_VOTE = 0.005, REWARD = 0.1, TARGET = 15;
const DEP_COINS = Math.round(DEPOSIT / PER_VOTE), COINS = DEP_COINS + TARGET; // 5 + 15 = 20 coins of 0.005

// ---- the model: the cycle, in seconds at full pace ----
// flash, the photo flies to the kiosk, the card posts; 15 votes 0.8 s apart; the 15th vote's tx pays the reward;
// then the van, the crew, the patch, the van leaves
const T = { flash: 1.0, photo: 1.15, post: 2.0, vote0: 3.4, every: 0.8, pay: 15.0, van: 16.0, stop: 17.2, work: 17.5, fixed: 19.2, done: 19.6, leave: 19.9, gone: 21.0, reset: 21.0, cycle: 22.0 };
const voteAt = (i) => T.vote0 + i * T.every;
const votesBy = (t, lag = 0) => THREE.MathUtils.clamp(Math.floor((t - T.vote0 - lag) / T.every) + 1, 0, TARGET);
const COIN_FLY = 0.35; // a vote's coin, from the lectern slot into the vault
const WALKERS = 5, PITCH = WALKERS * T.every, WALK_V = 0.2; // five neighbours share the pavement, a new wallet each pass

// ---- the street plan ----
const TOP = 0.06, RD = TOP + 0.006, PV = TOP + 0.016; // board top, road surface, pavement surface
const ROAD = { z: -0.05, w: 0.22 }, NEAR = 0.005, FAR = -0.105; // lanes: repair van near, traffic far
const HOUSE_Z = -0.36, HOUSE_D = 0.15;
const POTHOLE = { x: -0.4, z: NEAR };
const REPORTER = { x: -0.4, z: 0.15 };
const VAULT = { x: -0.12, z: 0.24, r: 0.055, h: 0.15 };
const KIOSK = { x: 0.2, z: 0.19 };
const WALK_Z = KIOSK.z + 0.15;
const CHAIN = { x0: 0.13, sp: 0.08, n: 6, z: -0.222 };
const VAN_STOP = POTHOLE.x + 0.18, ZEBRA_X = 0.45;
// a palette of wallets: every voter is someone else
const WALLETS = [PAL.teal, PAL.ochre, PAL.navy, PAL.rose, PAL.sage, PAL.brick, "#7a5c8e", PAL.slate, PAL.terracotta, PAL.leaf, "#5a8fb0", "#b65a7a", "#c98a3a", "#4f7a5a", PAL.mint];

// flight points, in board space
const SLOT = new THREE.Vector3(KIOSK.x + 0.01, PV + 0.07, KIOSK.z + 0.085);
const LID = new THREE.Vector3(VAULT.x, PV + 0.19, VAULT.z);
const LID_UP = new THREE.Vector3(VAULT.x, PV + 0.27, VAULT.z);
const HAND = new THREE.Vector3(REPORTER.x - 0.014, PV + 0.07, REPORTER.z - 0.03);
const CAMW = new THREE.Vector3(REPORTER.x, PV + 0.07, REPORTER.z - 0.03);
const CARD_Y = 0.225, CARD_W = 0.26, CARD_H = 0.1;
const PHOTO_AT = new THREE.Vector3(KIOSK.x - CARD_W / 2 + CARD_H * 0.5, PV + CARD_Y, KIOSK.z + 0.012);

// ---- materials ----
const PINK = brand("#ff007f", 0.25);
const PINK_COIN = new THREE.MeshStandardMaterial({ color: "#ff3d9a", emissive: "#ff007f", emissiveIntensity: 0.18, metalness: 0.55, roughness: 0.35 });
const GOLD = new THREE.MeshStandardMaterial({ color: "#d9b25a", metalness: 0.85, roughness: 0.28 });
const CELL_OFF = mat("#6a5a62", 0.6);
const SOL_P = brand("#8a5cf0", 0.2), SOL_G = brand("#2fc79a", 0.2);
const TARMAC = mat("#55504c", 0.95);
const KERB = mat("#cfc8bb", 0.8);
const PAVE = mat("#e3dccd", 0.85);
const WHITE = mat("#f7f5f0", 0.5);
const YELLOW = mat("#e6c34a", 0.6);
const CONE = mat("#e8742c", 0.6);
const HIVIS = mat("#e8742c", 0.7);
const HAT = mat("#f2c230", 0.5);
const PATCH = mat("#8e8981", 0.9);
const TINT = new THREE.MeshStandardMaterial({ color: "#1f2a33", transparent: true, opacity: 0.6, roughness: 0.1, metalness: 0.4 });
// the live materials (one SnapSolve in the hall, so module-level is safe)
const LAMP = new THREE.MeshStandardMaterial({ color: "#f3e7c8", emissive: "#ffd998", emissiveIntensity: 0, roughness: 0.3 });
const POOL = new THREE.MeshBasicMaterial({ color: "#ffe2a8", transparent: true, opacity: 0, depthWrite: false });
const FLASH = new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0, depthWrite: false });
const FLASHPOOL = new THREE.MeshBasicMaterial({ color: "#fff8ec", transparent: true, opacity: 0, depthWrite: false });
const CARD = new THREE.MeshStandardMaterial({ emissive: "#ffffff", emissiveIntensity: 0.12, roughness: 0.5 });
const BEACON = new THREE.MeshStandardMaterial({ color: "#ffb020", emissive: "#ff9a00", emissiveIntensity: 0 });
const VOTER = Array.from({ length: WALKERS }, () => new THREE.MeshStandardMaterial({ color: WALLETS[0], roughness: 0.8 }));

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
// a shophouse front: five-foot-way arches below, a shop sign band, louvred windows above
function shopFace(base, sign) {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    g.fillStyle = sign;
    g.fillRect(10, h * 0.5 + 2, w - 20, 18);
    g.fillStyle = "rgba(255,255,255,0.6)";
    for (let x = 24; x < w - 30; x += 22) g.fillRect(x, h * 0.5 + 8, 12, 5); // the sign's lettering, abstract
    g.fillStyle = "#2a2724";
    for (let i = 0; i < 3; i++) {
      const x = 18 + i * 80;
      g.beginPath();
      g.moveTo(x, h);
      g.lineTo(x, h * 0.74);
      g.arc(x + 30, h * 0.74, 30, Math.PI, 0);
      g.lineTo(x + 60, h);
      g.fill();
    }
    for (let i = 0; i < 3; i++) {
      const x = 22 + i * 80;
      g.fillStyle = "#f3eee4";
      g.fillRect(x - 4, h * 0.1 - 4, 60, h * 0.3 + 8);
      g.fillStyle = "#3f5f6b";
      g.fillRect(x, h * 0.1, 52, h * 0.3);
      g.fillStyle = "rgba(255,255,255,0.35)";
      for (let k = 0; k < 7; k++) g.fillRect(x, h * 0.1 + k * ((h * 0.3) / 7), 52, 2); // louvres
      g.fillStyle = "#f3eee4";
      g.fillRect(x + 25, h * 0.1, 2, h * 0.3); // the shutter split
    }
  });
}
// the reporter's snapshot: tarmac, the hole, a cone, the lane mark
function paintPhoto(g, x, y, s) {
  g.fillStyle = "#fff4fa";
  g.fillRect(x, y, s, s);
  const p = s * 0.07, q = s - 2 * p;
  g.fillStyle = "#6f6963";
  g.fillRect(x + p, y + p, q, q * 0.86);
  g.fillStyle = "#e9e1d3";
  g.fillRect(x + p + q * 0.06, y + p + q * 0.12, q * 0.3, q * 0.04);
  g.fillStyle = "#2b2622";
  g.beginPath();
  g.ellipse(x + p + q * 0.45, y + p + q * 0.5, q * 0.3, q * 0.16, -0.2, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = "#e8742c";
  g.beginPath();
  g.moveTo(x + p + q * 0.82, y + p + q * 0.3);
  g.lineTo(x + p + q * 0.92, y + p + q * 0.62);
  g.lineTo(x + p + q * 0.72, y + p + q * 0.62);
  g.closePath();
  g.fill();
}
// the kiosk's live line, redrawn only when its text changes
function drawReadout(t, text, done) {
  const g = t.image.getContext("2d"), w = t.image.width, h = t.image.height;
  g.fillStyle = done ? "#ff007f" : "#1b1418";
  g.fillRect(0, 0, w, h);
  g.fillStyle = done ? "#fff4fa" : "#ff8cc6";
  g.font = "700 38px ui-monospace, Menlo, 'JetBrains Mono', monospace";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(text, w / 2, h / 2 + 2);
  t.needsUpdate = true;
}

// ---- parts ----
function Shophouse({ x, w, h, color, face, roof, pitched, children }) {
  const d = HOUSE_D;
  return (
    <group position={[x, PV, HOUSE_Z]}>
      <Part position-y={h / 2} material={mat(color)}><boxGeometry args={[w, h, d]} /></Part>
      {[1, -1].map((s) => (
        <group key={s} rotation-y={s < 0 ? Math.PI : 0}>
          <mesh position={[0, h / 2, d / 2 + 0.0008]}><planeGeometry args={[w * 0.96, h * 0.98]} /><meshStandardMaterial map={face} roughness={0.75} /></mesh>
          {/* the floor slab over the five-foot way, and the window ledge above it */}
          <Part position={[0, h * 0.5, d / 2 + 0.006]} material={mat(PAL.cream)}><boxGeometry args={[w - 0.012, 0.006, 0.012]} /></Part>
          <Part position={[0, h * 0.88, d / 2 + 0.003]} material={mat(PAL.cream)}><boxGeometry args={[w - 0.02, 0.004, 0.006]} /></Part>
        </group>
      ))}
      {/* party walls between the houses */}
      {[-1, 1].map((s) => (
        <Part key={s} position={[s * (w / 2 - 0.004), h / 2 + 0.002, 0]} material={mat(PAL.cream)}><boxGeometry args={[0.008, h + 0.004, d + 0.014]} /></Part>
      ))}
      {pitched ? (
        <group position-y={h} scale-y={0.45}>
          <Part rotation-x={Math.PI / 4} material={mat(roof)}><boxGeometry args={[w + 0.006, d * 0.73, d * 0.73]} /></Part>
        </group>
      ) : (
        <Part position-y={h + 0.008} material={mat(roof)}><boxGeometry args={[w, 0.016, d]} /></Part>
      )}
      {children}
    </group>
  );
}

function Tree({ x, z, s = 1 }) {
  return (
    <group position={[x, PV, z]} scale={s}>
      <Part position-y={0.002} material={mat("#7a6a58")}><boxGeometry args={[0.03, 0.004, 0.03]} /></Part>
      <Part position-y={0.035} material={mat("#6b4a33")}><cylinderGeometry args={[0.003, 0.0045, 0.07, 8]} /></Part>
      <Part position-y={0.08} material={mat(PAL.leaf)}><icosahedronGeometry args={[0.028, 1]} /></Part>
      <Part position={[0.012, 0.095, 0.006]} material={mat(PAL.leaf2)}><icosahedronGeometry args={[0.02, 1]} /></Part>
      <Part position={[-0.01, 0.092, -0.008]} material={mat(PAL.sage)}><icosahedronGeometry args={[0.016, 1]} /></Part>
    </group>
  );
}

function Cone({ x, z, cones }) {
  return (
    <group position={[x, RD, z]} ref={(el) => el && !cones.current.includes(el) && cones.current.push(el)}>
      <Part position-y={0.002} material={CONE}><boxGeometry args={[0.022, 0.004, 0.022]} /></Part>
      <Part position-y={0.02} material={CONE}><cylinderGeometry args={[0.002, 0.009, 0.032, 14]} /></Part>
      <mesh position-y={0.02} material={WHITE}><cylinderGeometry args={[0.0058, 0.0066, 0.006, 14]} /></mesh>
    </group>
  );
}

function Car({ color, refFn }) {
  return (
    <group ref={refFn} scale={1.4}>
      <Part position-y={0.012} material={mat(color, 0.45)}><boxGeometry args={[0.03, 0.012, 0.058]} /></Part>
      <Part position={[0, 0.024, -0.004]} material={mat(color, 0.45)}><boxGeometry args={[0.026, 0.012, 0.03]} /></Part>
      <mesh position={[0, 0.024, 0.0115]} material={TINT}><boxGeometry args={[0.024, 0.01, 0.001]} /></mesh>
      {[-0.016, 0.016].flatMap((zz) => [-1, 1].map((sx) => (
        <mesh key={`${zz}${sx}`} position={[sx * 0.0155, 0.007, zz]} rotation-z={Math.PI / 2} material={MAT.dark}><cylinderGeometry args={[0.007, 0.007, 0.004, 12]} /></mesh>
      )))}
    </group>
  );
}

// the council's repair van: box body, cab, amber beacon, ladder rack, hazard stripe; front is +z
function Van({ side }) {
  return (
    <group>
      <mesh position-y={0.011} material={MAT.dark}><boxGeometry args={[0.052, 0.008, 0.12]} /></mesh>
      <Part position={[0, 0.042, -0.018]} material={WHITE}><boxGeometry args={[0.058, 0.05, 0.084]} /></Part>
      <Part position={[0, 0.032, 0.044]} material={WHITE}><boxGeometry args={[0.054, 0.032, 0.04]} /></Part>
      <mesh position={[0, 0.04, 0.0645]} rotation-x={-0.3} material={TINT}><planeGeometry args={[0.046, 0.016]} /></mesh>
      {[1, -1].map((s) => (
        <group key={s}>
          <mesh position={[s * 0.0292, 0.03, -0.018]} rotation-y={(s * Math.PI) / 2} material={CONE}><planeGeometry args={[0.082, 0.008]} /></mesh>
          <mesh position={[s * 0.0292, 0.048, -0.018]} rotation-y={(s * Math.PI) / 2}><planeGeometry args={[0.07, 0.018]} /><meshStandardMaterial map={side} roughness={0.6} /></mesh>
          <mesh position={[s * 0.0272, 0.039, 0.046]} rotation-y={(s * Math.PI) / 2} material={TINT}><planeGeometry args={[0.026, 0.012]} /></mesh>
          <Part position={[s * 0.012, 0.072, -0.018]} material={mat(PAL.slate)}><boxGeometry args={[0.003, 0.003, 0.08]} /></Part>
        </group>
      ))}
      {[-0.04, 0.0, 0.03].map((z) => (
        <mesh key={z} position={[0, 0.072, z - 0.018]} material={mat(PAL.slate)}><boxGeometry args={[0.024, 0.002, 0.003]} /></mesh>
      ))}
      <mesh position={[0, 0.052, 0.044]} material={BEACON}><boxGeometry args={[0.02, 0.006, 0.008]} /></mesh>
      {[-0.04, 0.046].flatMap((zz) => [-1, 1].map((sx) => (
        <group key={`${zz}${sx}`} position={[sx * 0.027, 0.011, zz]} rotation-z={Math.PI / 2}>
          <mesh material={MAT.dark}><cylinderGeometry args={[0.011, 0.011, 0.008, 16]} /></mesh>
          <mesh position-y={sx * 0.0042} material={KERB}><cylinderGeometry args={[0.005, 0.005, 0.001, 12]} /></mesh>
        </group>
      )))}
    </group>
  );
}

export default function SnapSolveStreet({ running = true, speed = 1, asleep }) {
  const clock = useRef({ t: 0, tx: 0, cells: -1, solved: null, text: "", d: 0, who: [] });
  const rep = useRef([]), voters = useRef([]), voterAt = useRef([]), crew = useRef([]), crewAt = useRef([]);
  const cam = useRef(), flash = useRef(), photo = useRef(), cards = useRef([]), cells = useRef([]), readout = useRef(), button = useRef();
  const coins = useRef([]), coin = useRef(), depCoin = useRef(), reward = useRef();
  const patch = useRef(), cones = useRef([]), van = useRef(), blocks = useRef([]), accents = useRef([]), cars = useRef([]);

  const tex = useMemo(() => ({
    open: canvasTex(520, 200, (g, w, h) => {
      g.fillStyle = "#ff007f";
      g.fillRect(0, 0, w, h);
      paintPhoto(g, 14, 14, 172);
      g.fillStyle = "#fff4fa";
      g.font = "700 40px ui-monospace, Menlo, 'JetBrains Mono', monospace";
      g.fillText("POTHOLE", 208, 62);
      g.fillText("JALAN 3", 208, 108);
      g.font = "600 26px ui-monospace, Menlo, 'JetBrains Mono', monospace";
      g.fillText(`TARGET ${TARGET} VOTES`, 208, 160);
    }),
    done: canvasTex(520, 200, (g, w, h) => {
      g.fillStyle = "#ff007f";
      g.fillRect(0, 0, w, h);
      paintPhoto(g, 14, 14, 172);
      g.fillStyle = "#fff4fa";
      g.font = "700 50px ui-monospace, Menlo, 'JetBrains Mono', monospace";
      g.fillText("SOLVED", 208, 80);
      g.font = "600 30px ui-monospace, Menlo, 'JetBrains Mono', monospace";
      g.fillText(`${REWARD} SOL PAID`, 208, 140);
    }),
    photo: canvasTex(256, 256, (g) => paintPhoto(g, 0, 0, 256)),
    readout: canvasTex(640, 96, () => {}),
    header: canvasTex(512, 64, (g, w, h) => {
      const grd = g.createLinearGradient(0, 0, w, 0);
      grd.addColorStop(0, "#ff007f");
      grd.addColorStop(1, "#7a2bd6");
      g.fillStyle = grd;
      g.fillRect(0, 0, w, h);
      g.fillStyle = "#fff4fa";
      g.font = "700 40px ui-monospace, Menlo, 'JetBrains Mono', monospace";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillText("SNAPSOLVE · PETITION", w / 2, h / 2 + 2);
    }),
    vault: signTexture(["ESCROW PDA", `1 COIN = ${PER_VOTE} SOL`], { w: 512, h: 200, font: "600 44px ui-monospace, Menlo, 'JetBrains Mono', monospace" }),
    chain: signTexture(["SOLANA · 1 BLOCK / TX"], { w: 512, h: 80, font: "600 40px ui-monospace, Menlo, 'JetBrains Mono', monospace" }),
    van: signTexture(["ROAD REPAIR"], { w: 512, h: 128, bg: "#f7f5f0", fg: "#c9541f", font: "700 62px ui-monospace, Menlo, 'JetBrains Mono', monospace" }),
    faces: [
      [PAL.mint, PAL.terracotta], [PAL.rose, PAL.navy], [PAL.ochre, PAL.brick], [PAL.sage, PAL.ochre],
      [PAL.teal, PAL.cream], [PAL.cream, PAL.teal], [PAL.terracotta, PAL.slate],
    ].map(([b, s]) => shopFace(b, s)),
  }), []);

  useFrame((_, dt) => {
    if (asleep?.current) return; // a still copy stands in for it (lib/centre/bake.js)
    const c = clock.current;
    c.t += Math.min(dt, 0.05) * (running ? 1 : 0.35) * speed;
    if (c.t >= T.cycle) Object.assign(c, { t: c.t - T.cycle, tx: 0 });
    const t = c.t;
    const votes = votesBy(t);
    const reset = ss(T.reset, T.cycle, t);

    // the reporter: camera to the eye, aims down at the pothole, the flash; later reaches for the reward
    const lift = ss(0.2, 0.7, t) * (1 - ss(1.6, 2.0, t));
    const catchR = ss(T.pay + 1.0, T.pay + 1.4, t) * (1 - reset);
    const r = rep.current[0];
    r.armR.rotation.x = -1.3 * lift - 0.9 * catchR;
    r.armL.rotation.x = -1.3 * lift;
    r.armR.rotation.z = 0.35 * lift;
    r.armL.rotation.z = -0.35 * lift;
    cam.current.position.set(0, 0.095 + 0.035 * lift, 0.022 + 0.022 * lift);
    cam.current.rotation.x = 0.5 * lift;
    const pop = bump(t, T.flash, 0.16);
    FLASH.opacity = pop;
    FLASHPOOL.opacity = pop * 0.55;
    flash.current.scale.setScalar(1 + pop);

    // the photo leaves the camera and lands on the kiosk as the petition card's picture
    const ph = ss(T.photo, T.post, t);
    photo.current.visible = ph > 0 && ph < 1;
    photo.current.position.lerpVectors(CAMW, PHOTO_AT, ph);
    photo.current.position.y += Math.sin(ph * Math.PI) * 0.16;
    photo.current.rotation.set(-0.6 * (1 - ph), (1 - ph) * Math.PI * 2, 0);
    photo.current.scale.setScalar(0.3 + 0.7 * ph);

    // the card unrolls down from the kiosk's top edge; reads SOLVED once paid
    const up = ss(T.post, T.post + 0.5, t) * (1 - reset);
    cards.current.forEach((m) => {
      m.scale.y = Math.max(0.001, up);
      m.position.y = CARD_Y + (CARD_H / 2) * (1 - up);
    });
    const solved = t >= T.pay;
    if (solved !== c.solved) {
      c.solved = solved;
      CARD.map = solved ? tex.done : tex.open;
      CARD.needsUpdate = true;
    }
    if (votes !== c.cells) {
      c.cells = votes;
      cells.current.forEach((m, i) => (m.material = i % TARGET < votes ? PINK : CELL_OFF));
    }

    // the live line: votes and the SOL in escrow, from the same count that lights the cells
    const text = t < T.post ? "SNAP · POST · VOTE" : solved ? `${TARGET} / ${TARGET} · ${REWARD} SOL PAID` : `${votes} / ${TARGET} VOTES · ${(DEPOSIT + votes * PER_VOTE).toFixed(3)} SOL`;
    if (text !== c.text) {
      c.text = text;
      drawReadout(readout.current.material.map, text, solved);
    }

    // the deposit: the reporter's 0.025 SOL, five pink coins' worth, into the vault as the card posts
    const dv = ss(T.post + 0.1, T.post + 0.7, t);
    depCoin.current.visible = dv > 0 && dv < 1;
    depCoin.current.position.lerpVectors(HAND, LID, dv);
    depCoin.current.position.y += Math.sin(dv * Math.PI) * 0.1;

    // the voters: one wallet per pass, walking in from the right, pressing, walking on
    voters.current.forEach((q, m) => {
      const k = Math.round((t - T.vote0 - m * T.every) / PITCH), i = m + WALKERS * k, s = t - voteAt(i);
      const on = i >= 0 && i < TARGET && Math.abs(s) < 2 && t < T.pay;
      const g = voterAt.current[m], a = Math.abs(s);
      g.scale.setScalar(on ? Math.max(0.001, 0.5 * (1 - ss(1.7, 2.0, a))) : 0.001);
      if (!on) return;
      if (c.who[m] !== i) {
        c.who[m] = i;
        VOTER[m].color.set(WALLETS[i]);
      }
      g.position.set(KIOSK.x + 0.01 - WALK_V * Math.sign(s) * Math.max(0, a - 0.3), PV, WALK_Z);
      const face = 1 - ss(0.15, 0.3, a), walk = ss(0.25, 0.4, a), swing = Math.sin(t * 14 + m) * 0.5 * walk;
      g.rotation.y = -Math.PI / 2 - (Math.PI / 2) * face;
      q.legL.rotation.x = swing;
      q.legR.rotation.x = -swing;
      q.armL.rotation.x = -swing * 0.6;
      q.armR.rotation.x = swing * 0.6 - bump(s, 0, 0.25) * 1.4;
    });
    const since = votes ? t - voteAt(votes - 1) : 9;
    button.current.position.y = -bump(since, 0.05, 0.12) * 0.004;

    // each vote's coin, from the lectern slot into the vault
    const cv = ss(0, COIN_FLY, since);
    coin.current.visible = since < COIN_FLY;
    coin.current.position.lerpVectors(SLOT, LID, cv);
    coin.current.position.y += Math.sin(cv * Math.PI) * 0.09;
    coin.current.rotation.x = cv * 9;

    // the vault's stack: the deposit's 5, one more per landed vote; it all leaves as the reward
    const held = (t >= T.post + 0.7 ? DEP_COINS : 0) + votesBy(t, COIN_FLY);
    const shown = Math.max(0, held - Math.floor(COINS * ss(T.pay, T.pay + 0.5, t)));
    coins.current.forEach((m, j) => (m.visible = j < shown));
    const rise = ss(T.pay + 0.1, T.pay + 0.5, t), fly = ss(T.pay + 0.5, T.pay + 1.3, t);
    reward.current.visible = rise > 0 && reset < 0.5;
    if (fly > 0) reward.current.position.lerpVectors(LID_UP, HAND, fly);
    else reward.current.position.lerpVectors(LID, LID_UP, rise);
    reward.current.position.y += Math.sin(fly * Math.PI) * 0.12;
    reward.current.rotation.y = t * 3;
    reward.current.scale.setScalar(1 - 0.45 * fly); // held in the hand at the reporter's scale

    // the repair: the van pulls up, the crew tamps the patch in, the cones go, the lamp comes back on, the van leaves
    const vx = t < T.leave ? THREE.MathUtils.lerp(0.86, VAN_STOP, ss(T.van, T.stop, t)) : THREE.MathUtils.lerp(VAN_STOP, -0.86, ss(T.leave, T.gone, t));
    van.current.position.x = vx;
    van.current.scale.setScalar(t > T.van && t < T.gone ? Math.max(0.001, 1 - ss(0.64, 0.74, Math.abs(vx))) : 0.001);
    BEACON.emissiveIntensity = t > T.van && t < T.gone ? 1.2 * (0.5 + 0.5 * Math.sin(t * 10)) : 0;
    const out = ss(T.stop, T.stop + 0.3, t) * (1 - ss(T.done, T.done + 0.3, t));
    crewAt.current.forEach((g) => g.scale.setScalar(Math.max(0.001, 0.5 * out)));
    crew.current.forEach((q, k) => {
      const tamp = t > T.work && t < T.done ? Math.sin(t * 16 + k * 2) : 0;
      q.armR.rotation.x = q.armL.rotation.x = -0.7 - 0.25 * tamp;
    });
    const fixed = ss(T.work + 0.2, T.fixed, t) * (1 - reset);
    patch.current.scale.set(Math.max(0.001, fixed), 1, Math.max(0.001, fixed));
    const coned = 1 - ss(T.fixed - 0.3, T.fixed + 0.2, t) * (1 - reset);
    cones.current.forEach((k) => k.scale.setScalar(Math.max(0.001, coned)));
    LAMP.emissiveIntensity = 1.6 * fixed;
    POOL.opacity = 0.35 * fixed;

    // traffic in the far lane
    cars.current.forEach((car, i) => {
      const x = -0.76 + ((t * 0.07 + i * 0.5) % 1) * 1.52;
      car.position.set(x, RD, FAR);
      car.rotation.y = Math.PI / 2;
      car.scale.setScalar(1.4 * Math.max(0.001, ss(-0.76, -0.64, x) * (1 - ss(0.64, 0.76, x))));
    });

    // the chain: every transaction (the post, each vote) adds a block on the right; the row steps left
    const tx = (t >= T.post ? 1 : 0) + votes;
    if (tx > c.tx) {
      c.tx = tx;
      c.d = 1;
      accents.current.forEach((a, m) => (a.material = m === CHAIN.n ? PINK : (tx + m) % 2 ? SOL_P : SOL_G));
    }
    c.d = Math.max(0, c.d - Math.min(dt, 0.05) * speed * 4);
    const d = ss(0, 1, c.d);
    blocks.current.forEach((b, m) => {
      const slot = m - 1 + (m < CHAIN.n ? d : 0);
      b.position.x = CHAIN.x0 + slot * CHAIN.sp;
      b.position.y = PV + 0.034 + (m === CHAIN.n ? d * 0.12 : 0) - (m === 0 ? (1 - d) * 0.06 : 0);
      b.scale.setScalar(m === 0 ? Math.max(0.001, d) : 1);
    });
  });

  return (
    <group>
      <Part position-y={0.03} material={MAT.wood}><boxGeometry args={[1.42, 0.06, 0.96]} /></Part>

      {/* the road: tarmac, kerbs, yellow no-parking lines, the dashed centre, a zebra crossing, drain grates */}
      <mesh position={[0, TOP + 0.003, ROAD.z]} material={TARMAC}><boxGeometry args={[1.4, 0.006, ROAD.w]} /></mesh>
      {[1, -1].map((s) => (
        <group key={s}>
          <Part position={[0, TOP + 0.008, ROAD.z + s * (ROAD.w / 2 + 0.003)]} material={KERB}><boxGeometry args={[1.4, 0.016, 0.006]} /></Part>
          <mesh position={[0, RD + 0.0004, ROAD.z + s * (ROAD.w / 2 - 0.008)]} rotation-x={-Math.PI / 2} material={YELLOW}><planeGeometry args={[1.4, 0.003]} /></mesh>
          {[-0.6, -0.15, 0.3].map((x) => (
            <mesh key={x} position={[x, RD + 0.0005, ROAD.z + s * (ROAD.w / 2 - 0.014)]} rotation-x={-Math.PI / 2} material={MAT.dark}><planeGeometry args={[0.026, 0.008]} /></mesh>
          ))}
        </group>
      ))}
      {[-0.62, -0.47, -0.32, -0.17, -0.02, 0.13, 0.28, 0.6].map((x) => (
        <mesh key={x} position={[x, RD + 0.0004, ROAD.z]} rotation-x={-Math.PI / 2} material={WHITE}><planeGeometry args={[0.07, 0.004]} /></mesh>
      ))}
      {Array.from({ length: 8 }, (_, k) => (
        <mesh key={k} position={[ZEBRA_X, RD + 0.0004, ROAD.z - ROAD.w / 2 + 0.02 + k * 0.026]} rotation-x={-Math.PI / 2} material={WHITE}><planeGeometry args={[0.055, 0.013]} /></mesh>
      ))}
      {/* the pavements: the five-foot way at the back, the wide front pavement */}
      <Part position={[0, TOP + 0.008, (ROAD.z + ROAD.w / 2 + 0.006 + 0.47) / 2]} material={PAVE}><boxGeometry args={[1.4, 0.016, 0.47 - (ROAD.z + ROAD.w / 2 + 0.006)]} /></Part>
      <Part position={[0, TOP + 0.008, (ROAD.z - ROAD.w / 2 - 0.006 - 0.47) / 2]} material={PAVE}><boxGeometry args={[1.4, 0.016, 0.47 + (ROAD.z - ROAD.w / 2 - 0.006)]} /></Part>
      {[-0.15, 0.15, 0.6].map((x) => (
        <mesh key={x} position={[x, PV + 0.0005, 0.3]} rotation-x={-Math.PI / 2} material={KERB}><planeGeometry args={[0.003, 0.36]} /></mesh>
      ))}

      {/* the shophouse terrace: painted fronts, five-foot-way arches, pitched and flat roofs */}
      {[
        [PAL.mint, PAL.terracotta, true, 0.14], [PAL.rose, PAL.brick, false, 0.16], [PAL.ochre, "#b98a5e", true, 0.15],
        [PAL.sage, PAL.slate, false, 0.13], [PAL.teal, PAL.terracotta, true, 0.17], [PAL.cream, PAL.brick, true, 0.15], [PAL.terracotta, PAL.slate, false, 0.16],
      ].map(([col, roof, pitched, h], i) => (
        <Shophouse key={i} x={-0.57 + i * 0.19} w={0.19} h={h} color={col} face={tex.faces[i]} roof={roof} pitched={pitched}>
          {i === 1 && <Part position={[0.05, 0.19, 0]} material={MAT.shade}><cylinderGeometry args={[0.018, 0.018, 0.03, 16]} /></Part>}
          {i === 3 && [-0.05, 0.03].map((x) => (
            <Part key={x} position={[x, 0.1, -HOUSE_D / 2 - 0.008]} material={MAT.shade}><boxGeometry args={[0.03, 0.018, 0.014]} /></Part>
          ))}
          {i % 2 === 0 && <Part position={[0.07, h * 0.7, HOUSE_D / 2 + 0.015]} material={mat([PAL.navy, PAL.brick, PAL.teal, PAL.terracotta][i / 2])}><boxGeometry args={[0.004, 0.03, 0.022]} /></Part>}
        </Shophouse>
      ))}
      <Tree x={-0.55} z={-0.2} />
      <Tree x={-0.2} z={-0.2} s={0.85} />

      {/* the pothole, its cracks, the patch that fills it, the cones round it */}
      <mesh position={[POTHOLE.x, RD + 0.0006, POTHOLE.z]} rotation-x={-Math.PI / 2} scale={[1.3, 0.8, 1]} material={MAT.dark}><circleGeometry args={[0.028, 20]} /></mesh>
      {[0.4, 2.2, 3.6, 5.1].map((a) => (
        <mesh key={a} position={[POTHOLE.x + Math.cos(a) * 0.045, RD + 0.0006, POTHOLE.z + Math.sin(a) * 0.03]} rotation={[-Math.PI / 2, 0, -a]} material={MAT.dark}><planeGeometry args={[0.022, 0.0016]} /></mesh>
      ))}
      <group ref={patch} position={[POTHOLE.x, RD + 0.0012, POTHOLE.z]}>
        <Part material={PATCH}><cylinderGeometry args={[0.042, 0.042, 0.0016, 24]} /></Part>
      </group>
      <Cone x={POTHOLE.x - 0.065} z={POTHOLE.z + 0.03} cones={cones} />
      <Cone x={POTHOLE.x} z={POTHOLE.z - 0.05} cones={cones} />
      <Cone x={POTHOLE.x + 0.065} z={POTHOLE.z + 0.03} cones={cones} />
      <mesh position={[POTHOLE.x, RD + 0.0015, POTHOLE.z]} rotation-x={-Math.PI / 2} material={FLASHPOOL}><circleGeometry args={[0.08, 32]} /></mesh>

      {/* the streetlamp over the pothole: dark until the street is fixed */}
      <group position={[POTHOLE.x - 0.12, PV, 0.085]} rotation-y={Math.atan2(0.12, POTHOLE.z - 0.085)}>
        <Part position-y={0.005} material={mat(PAL.slate)}><cylinderGeometry args={[0.008, 0.01, 0.01, 12]} /></Part>
        <Part position-y={0.1} material={mat(PAL.slate)}><cylinderGeometry args={[0.003, 0.004, 0.2, 10]} /></Part>
        <Part position={[0, 0.2, 0.07]} rotation-x={Math.PI / 2} material={mat(PAL.slate)}><cylinderGeometry args={[0.0025, 0.0025, 0.14, 8]} /></Part>
        <Part position={[0, 0.197, 0.14]} material={mat(PAL.slate)}><boxGeometry args={[0.022, 0.008, 0.036]} /></Part>
        <mesh position={[0, 0.192, 0.14]} material={LAMP}><boxGeometry args={[0.016, 0.003, 0.028]} /></mesh>
      </group>
      <mesh position={[POTHOLE.x, RD + 0.0018, POTHOLE.z]} rotation-x={-Math.PI / 2} material={POOL}><circleGeometry args={[0.1, 36]} /></mesh>

      {/* the reporter with a camera: it hangs at the chest, comes up to the eye, and photographs the pothole */}
      <group position={[REPORTER.x, PV, REPORTER.z]} rotation-y={Math.PI} scale={0.5}>
        <Mannequin rigs={rep} material={mat(PAL.rose)} />
        <Part position-y={0.112} rotation-x={Math.PI / 2 - 0.35} material={MAT.dark}><torusGeometry args={[0.019, 0.0013, 6, 24]} /></Part>
        <group ref={cam} position={[0, 0.095, 0.022]}>
          <Part material={MAT.dark}><boxGeometry args={[0.034, 0.02, 0.014]} /></Part>
          <Part position={[-0.006, 0.012, 0]} material={MAT.dark}><boxGeometry args={[0.012, 0.006, 0.01]} /></Part>
          <Part position-z={0.013} rotation-x={Math.PI / 2} material={MAT.shade}><cylinderGeometry args={[0.0085, 0.0095, 0.014, 18]} /></Part>
          <mesh position-z={0.0202} material={MAT.dark}><circleGeometry args={[0.0062, 18]} /></mesh>
          <mesh ref={flash} position={[0.011, 0.004, 0.0084]} material={FLASH}><circleGeometry args={[0.006, 14]} /></mesh>
        </group>
      </group>
      <mesh ref={photo} visible={false}><planeGeometry args={[CARD_H * 0.86, CARD_H * 0.86]} /><meshStandardMaterial map={tex.photo} side={THREE.DoubleSide} emissive="#ffffff" emissiveMap={tex.photo} emissiveIntensity={0.2} /></mesh>

      {/* the kiosk: the public board where the petition is posted and counted, the same on both faces */}
      <group position={[KIOSK.x, PV, KIOSK.z]}>
        {[-0.152, 0.152].map((x) => (
          <group key={x} position-x={x}>
            <Part position-y={0.15} material={mat(PAL.slate)}><boxGeometry args={[0.012, 0.3, 0.014]} /></Part>
            <Part position-y={0.004} material={mat(PAL.slate)}><boxGeometry args={[0.03, 0.008, 0.03]} /></Part>
          </group>
        ))}
        <Part position-y={0.175} material={MAT.dark}><boxGeometry args={[0.292, 0.21, 0.012]} /></Part>
        <Part position-y={0.297} material={MAT.dark}><boxGeometry args={[0.31, 0.03, 0.016]} /></Part>
        <Part position-y={0.316} material={MAT.brass}><boxGeometry args={[0.33, 0.006, 0.03]} /></Part>
        {[1, -1].map((side) => (
          <group key={side} rotation-y={side < 0 ? Math.PI : 0}>
            <mesh position={[0, 0.297, 0.0082]}><planeGeometry args={[0.3, 0.026]} /><meshStandardMaterial map={tex.header} emissive="#ffffff" emissiveMap={tex.header} emissiveIntensity={0.2} /></mesh>
            {/* the posted petition with its photo, the tally (a cell a vote), the live line */}
            <mesh ref={(el) => el && (cards.current[side > 0 ? 0 : 1] = el)} position={[0, CARD_Y, 0.0068]} material={CARD}><planeGeometry args={[CARD_W, CARD_H]} /></mesh>
            {Array.from({ length: TARGET }, (_, i) => (
              <mesh key={i} ref={(el) => el && (cells.current[i + (side > 0 ? 0 : TARGET)] = el)} position={[-0.126 + i * 0.018, 0.152, 0.0068]} material={CELL_OFF}>
                <boxGeometry args={[0.015, 0.03, 0.002]} />
              </mesh>
            ))}
            <mesh ref={side > 0 ? readout : undefined} position={[0, 0.106, 0.0066]}><planeGeometry args={[0.27, 0.04]} /><meshStandardMaterial map={tex.readout} emissive="#ffffff" emissiveMap={tex.readout} emissiveIntensity={0.3} /></mesh>
          </group>
        ))}
        {/* the vote lectern: pink button, coin slot */}
        <group position={[0.01, 0, 0.085]}>
          <Part position-y={0.03} material={mat(PAL.slate)}><boxGeometry args={[0.032, 0.06, 0.026]} /></Part>
          <Part position-y={0.062} rotation-x={0.3} material={MAT.clay}><boxGeometry args={[0.044, 0.006, 0.036]} /></Part>
          <group position={[-0.008, 0.066, 0.002]} rotation-x={0.3}>
            <group ref={button}><Part material={PINK}><cylinderGeometry args={[0.008, 0.008, 0.006, 16]} /></Part></group>
          </group>
          <mesh position={[0.012, 0.0655, 0.0]} rotation-x={0.3} material={MAT.dark}><boxGeometry args={[0.012, 0.002, 0.003]} /></mesh>
        </group>
      </group>
      <Tree x={0.56} z={0.15} s={1.1} />

      {/* the escrow vault: the petition account; each coin is 0.005 SOL, pink ones the creator's deposit */}
      <group position={[VAULT.x, PV, VAULT.z]}>
        <Part position-y={0.012} material={mat(PAL.slate)}><cylinderGeometry args={[VAULT.r + 0.016, VAULT.r + 0.02, 0.024, 32]} /></Part>
        <mesh position={[0, 0.012, VAULT.r + 0.0185]} rotation-x={-0.08}><planeGeometry args={[0.07, 0.022]} /><meshStandardMaterial map={tex.vault} roughness={0.6} /></mesh>
        {Array.from({ length: COINS }, (_, j) => (
          <mesh key={j} ref={(el) => el && (coins.current[j] = el)} position-y={0.03 + j * 0.0068} material={j < DEP_COINS ? PINK_COIN : GOLD} visible={false}>
            <cylinderGeometry args={[VAULT.r - 0.014, VAULT.r - 0.014, 0.0056, 24]} />
          </mesh>
        ))}
        <Part position-y={0.024 + VAULT.h / 2} material={MAT.glass}><cylinderGeometry args={[VAULT.r, VAULT.r, VAULT.h, 32, 1, true]} /></Part>
        {[0.026, 0.024 + VAULT.h].map((y) => (
          <Part key={y} position-y={y} rotation-x={Math.PI / 2} material={MAT.brass}><torusGeometry args={[VAULT.r, 0.004, 8, 32]} /></Part>
        ))}
        {[0, 1, 2, 3].map((k) => (
          <Part key={k} position={[Math.cos((k * Math.PI) / 2 + 0.785) * VAULT.r, 0.024 + VAULT.h / 2, Math.sin((k * Math.PI) / 2 + 0.785) * VAULT.r]} material={MAT.brass}><boxGeometry args={[0.004, VAULT.h, 0.004]} /></Part>
        ))}
        <Part position-y={0.032 + VAULT.h} material={mat(PAL.slate)}><cylinderGeometry args={[VAULT.r + 0.005, VAULT.r + 0.005, 0.012, 32]} /></Part>
        <mesh position-y={0.0385 + VAULT.h} material={PINK}><boxGeometry args={[0.03, 0.002, 0.006]} /></mesh>
      </group>
      <mesh ref={coin} material={GOLD} visible={false}><cylinderGeometry args={[0.012, 0.012, 0.004, 18]} /></mesh>
      <mesh ref={depCoin} material={PINK_COIN} visible={false}><cylinderGeometry args={[0.016, 0.016, 0.005, 18]} /></mesh>
      <group ref={reward} visible={false}>
        <Part rotation-x={Math.PI / 2} material={GOLD}><cylinderGeometry args={[0.026, 0.026, 0.006, 24]} /></Part>
        <mesh material={PINK}><torusGeometry args={[0.026, 0.0025, 6, 24]} /></mesh>
      </group>

      {/* the voters: five neighbours on the pavement, a new wallet (a new colour) every pass */}
      {VOTER.map((m, k) => (
        <group key={k} ref={(el) => el && (voterAt.current[k] = el)} scale={0.001}>
          <Mannequin rigs={voters} slot={k} material={m} />
        </group>
      ))}

      {/* the repair van in the near lane, and its crew of two in hi-vis with hard hats and a tamper */}
      <group ref={van} position={[0.86, RD, NEAR]} rotation-y={-Math.PI / 2} scale={0.001}>
        <Van side={tex.van} />
      </group>
      {[[POTHOLE.x + 0.05, NEAR - 0.045, 2.4], [POTHOLE.x - 0.05, NEAR + 0.04, -0.8]].map(([x, z, ry], k) => (
        <group key={k} ref={(el) => el && (crewAt.current[k] = el)} position={[x, RD, z]} rotation-y={ry} scale={0.001}>
          <Mannequin rigs={crew} slot={k} material={HIVIS}>
            <Part position={[0, -0.06, 0.012]} material={mat(PAL.slate)}><cylinderGeometry args={[0.002, 0.002, 0.07, 6]} /></Part>
          </Mannequin>
          <Part position-y={0.158} material={HAT}><sphereGeometry args={[0.018, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2]} /></Part>
        </group>
      ))}

      {/* traffic */}
      {[PAL.teal, PAL.ochre].map((col, i) => (
        <Car key={col} color={col} refFn={(el) => el && (cars.current[i] = el)} />
      ))}

      {/* street furniture: a bench, a bin, a hydrant, bollards at the zebra */}
      <group position={[-0.6, PV, 0.38]}>
        <Part position-y={0.022} material={MAT.wood}><boxGeometry args={[0.1, 0.005, 0.026]} /></Part>
        <Part position={[0, 0.036, -0.012]} material={MAT.wood}><boxGeometry args={[0.1, 0.02, 0.004]} /></Part>
        {[-0.042, 0.042].map((x) => (
          <Part key={x} position={[x, 0.011, 0]} material={mat(PAL.slate)}><boxGeometry args={[0.004, 0.022, 0.024]} /></Part>
        ))}
      </group>
      <Tree x={-0.62} z={0.16} s={1.1} />
      <group position={[0.4, PV, 0.1]}>
        <Part position-y={0.016} material={mat(PAL.sage)}><cylinderGeometry args={[0.01, 0.009, 0.032, 14]} /></Part>
        <Part position-y={0.034} material={mat(PAL.slate)}><cylinderGeometry args={[0.011, 0.011, 0.004, 14]} /></Part>
      </group>
      <group position={[-0.22, PV, 0.09]}>
        <Part position-y={0.012} material={mat("#c0453a")}><cylinderGeometry args={[0.006, 0.007, 0.024, 12]} /></Part>
        <Part position-y={0.026} material={HAT}><sphereGeometry args={[0.006, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2]} /></Part>
      </group>
      {[ZEBRA_X - 0.04, ZEBRA_X + 0.04].flatMap((x) => [0.08, -0.18].map((z) => (
        <Part key={`${x}${z}`} position={[x, PV + 0.012, z]} material={mat(PAL.slate)}><cylinderGeometry args={[0.003, 0.003, 0.024, 8]} /></Part>
      )))}

      {/* the chain on the five-foot way: a rail of linked blocks, one per transaction, newest in pink */}
      <group>
        <Part position={[0.37, PV + 0.006, CHAIN.z]} material={mat(PAL.slate)}><boxGeometry args={[0.56, 0.012, 0.08]} /></Part>
        <Part position={[0.37, PV + 0.013, CHAIN.z]} material={MAT.brass}><boxGeometry args={[0.52, 0.003, 0.01]} /></Part>
        <mesh position={[0.37, PV + 0.006, CHAIN.z + 0.0405]}><planeGeometry args={[0.2, 0.01]} /><meshStandardMaterial map={tex.chain} roughness={0.6} /></mesh>
        {Array.from({ length: CHAIN.n + 1 }, (_, m) => (
          <group key={m} ref={(el) => el && (blocks.current[m] = el)} position={[CHAIN.x0 + (m - 1) * CHAIN.sp, PV + 0.034, CHAIN.z]}>
            <Part><boxGeometry args={[0.048, 0.04, 0.048]} /></Part>
            <mesh ref={(el) => el && (accents.current[m] = el)} position-y={0.0205} material={SOL_G}><boxGeometry args={[0.036, 0.003, 0.036]} /></mesh>
            {[1, -1].map((s) => (
              <mesh key={s} position={[0, 0, s * 0.0245]} material={m === CHAIN.n ? PINK : MAT.shade}><boxGeometry args={[0.036, 0.006, 0.001]} /></mesh>
            ))}
            <Part position={[-0.04, 0, 0]} rotation-x={Math.PI / 2} material={MAT.brass}><torusGeometry args={[0.01, 0.0025, 6, 14]} /></Part>
          </group>
        ))}
      </group>
    </group>
  );
}
