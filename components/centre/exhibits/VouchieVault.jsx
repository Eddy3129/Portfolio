"use client";

// No. 04 · Vouchie, as a goal on a deadline. The creator locks 10 USDC in the vault and the clock starts. Three
// friends are the squad that vouches: when the deadline comes they each raise a paddle, valid or not. The rules
// are VouchieVault.sol's: a majority of "invalid" fails the goal and a tie counts as success; on success the
// creator gets the whole stake back, on failure the protocol keeps its 10% lazy tax (lazyTaxBps = 1000) and the
// squad splits the rest equally. The model plays both endings in turn: 100 pushups done (3 valid → 10 USDC
// back), then a goal skipped (2 invalid, 1 valid → 1 USDC to the treasury, 3 USDC to each friend).
// Set in a living-room corner: the pushup mat and the sofa are the two ways the deadline can go; the vault, the
// clock, the squad's phones and paddles and the screen on the wall all read from the same model.
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { Part, MAT, PAL, mat, brand, signTexture, Mannequin, ss, bump, setMap } from "./maquette";

export const STAKE = 10, TAX_BPS = 1000, SQUAD = 3;
export const PASSES = [
  { goal: "100 PUSHUPS", votes: [1, 1, 1] },
  { goal: "100 PUSHUPS", votes: [0, 0, 1] },
];
// the contract's resolution: majority invalid fails, a tie succeeds
export const resolve = (votes) => {
  const invalid = votes.filter((v) => !v).length, valid = votes.length - invalid;
  const ok = !(invalid > valid);
  const tax = ok ? 0 : (STAKE * TAX_BPS) / 10000;
  return { ok, tax, share: ok ? 0 : (STAKE - tax) / SQUAD };
};

// ---- the scene's layout and timeline ----
const TOP = 0.06, WALL_H = 0.44;
const T = { lock: 0.2, locked: 1.6, start: 1.8, deadline: 8.4, vote: 8.7, pay: 10.2, reset: 12.8, pass: 13.6 };
const COIN = { r: 0.024, h: 0.009 };
const VAULT = { x: -0.04, z: 0.05, w: 0.24, h: 0.22, d: 0.18, plinth: 0.03 };
const VB = TOP + VAULT.plinth; // the vault's floor
const MINE = new THREE.Vector3(-0.2, TOP + 0.006, 0.37); // the creator's wallet pad
const FRIENDS = [0.3, 0.45, 0.6].map((x) => ({ x, z: -0.25 }));
const BENCH = { z: -0.07, h: 0.045 };
const THEIRS = FRIENDS.map((f) => new THREE.Vector3(f.x, TOP + BENCH.h + 0.006, BENCH.z + 0.015)); // each friend's pad
const TREASURY = new THREE.Vector3(0.52, TOP + 0.15, 0.3);
const SLOT = new THREE.Vector3(VAULT.x, VB + VAULT.h + 0.04, VAULT.z - 0.02); // just above the coin slot
const LOOKS = [
  { body: PAL.rose, hair: "#3a2a20" },
  { body: PAL.leaf, hair: "#1f1b18" },
  { body: "#8a7bb8", hair: "#8a4a2a" },
];
const A = new THREE.Vector3(), B = new THREE.Vector3(), E = new THREE.Vector3(), N = new THREE.Vector3(), W = new THREE.Vector3(); // scratch
// each wall's outward side (away from the room), in the model's frame
const WALLS = [{ n: new THREE.Vector3(0, 0, -1) }, { n: new THREE.Vector3(-1, 0, 0) }];
const DADO = 0.12; // how much of a wall stays when it is cut away

// coin i inside the vault: two stacks of five behind the glass, filled alternately
const inVault = (i, out) => out.set(VAULT.x + (i % 2 ? 0.05 : -0.05), VB + 0.016 + Math.floor(i / 2) * COIN.h + COIN.h / 2, VAULT.z - 0.01);
const inWallet = (i, out) => out.copy(MINE).setY(MINE.y + 0.003 + i * COIN.h + COIN.h / 2);
// where coin i goes when the goal resolves: all home on success; on failure coin 0 is the tax, then three per friend
function payTo(i, ok, out) {
  if (ok) return inWallet(i, out);
  if (i === 0) return out.copy(TREASURY);
  const f = Math.floor((i - 1) / 3), k = (i - 1) % 3;
  return out.copy(THEIRS[f]).setY(THEIRS[f].y + 0.002 + k * COIN.h + COIN.h / 2);
}

// ---- materials ----
const ORANGE = brand("#ff8a00", 0.2);
const ORANGE_DK = mat("#b85f08", 0.55);
const LIT = brand("#ffb347", 1.1);
const DIM = mat("#3a2f26", 0.6);
const USDC = new THREE.MeshStandardMaterial({ color: "#2775ca", metalness: 0.45, roughness: 0.32 });
const STEEL = mat("#9aa2a8", 0.35, { metalness: 0.6 });
const SKIN = mat(PAL.skin, 0.6);
const WHITE = mat("#f7f3ea", 0.6);
const INK = mat("#2b2622", 0.7);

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
const rnd = (k) => { const s = Math.sin(k * 127.1) * 43758.5453; return s - Math.floor(s); }; // fixed noise
const FONT = (px, wt = 700) => `${wt} ${px}px ui-monospace, Menlo, monospace`;

const floorTex = () => canvasTex(512, 512, (g, w, h) => {
  for (let r = 0; r < 16; r++) {
    let x = -rnd(r) * 200;
    while (x < w) {
      const len = 140 + rnd(x + r * 7) * 160, k = rnd(r * 31 + x);
      g.fillStyle = `rgb(${176 + k * 22},${136 + k * 18},${96 + k * 14})`;
      g.fillRect(x, r * 32, len, 32);
      g.fillStyle = "rgba(60,36,20,0.55)";
      g.fillRect(x, r * 32, 2, 32);
      x += len;
    }
    g.fillStyle = "rgba(60,36,20,0.45)";
    g.fillRect(0, r * 32 + 30, w, 2);
  }
});
const wallTex = (w) => canvasTex(w, 320, (g, W, H) => {
  g.fillStyle = PAL.cream;
  g.fillRect(0, 0, W, H);
  g.fillStyle = "rgba(160,140,110,0.08)";
  for (let x = 0; x < W; x += 24) g.fillRect(x, 0, 12, H * 0.62);
  g.fillStyle = PAL.sage;
  g.fillRect(0, H * 0.64, W, H * 0.36); // the dado
  g.fillStyle = "#f5efe2";
  g.fillRect(0, H * 0.62, W, 7); // the chair rail
  g.strokeStyle = "rgba(255,255,255,0.35)";
  g.lineWidth = 3;
  for (let x = 14; x < W - 60; x += 92) g.strokeRect(x, H * 0.7, 76, H * 0.22);
  g.fillStyle = "#f5efe2";
  g.fillRect(0, H - 10, W, 10); // the skirting
});
const rugTex = () => canvasTex(512, 384, (g, w, h) => {
  g.fillStyle = PAL.terracotta;
  g.fillRect(0, 0, w, h);
  g.fillStyle = PAL.cream;
  g.fillRect(26, 26, w - 52, h - 52);
  g.fillStyle = PAL.ochre;
  g.fillRect(40, 40, w - 80, h - 80);
  g.fillStyle = PAL.cream;
  g.fillRect(56, 56, w - 112, h - 112);
  for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) {
    const cx = 110 + i * 73, cy = 120 + j * 72;
    g.fillStyle = (i + j) % 2 ? PAL.teal : PAL.terracotta;
    g.beginPath();
    g.moveTo(cx, cy - 26); g.lineTo(cx + 22, cy); g.lineTo(cx, cy + 26); g.lineTo(cx - 22, cy);
    g.fill();
  }
  g.fillStyle = "rgba(255,255,255,0.4)";
  for (let x = 0; x < w; x += 10) { g.fillRect(x, 0, 3, 8); g.fillRect(x, h - 8, 3, 8); } // fringe
});
const roundRugTex = () => canvasTex(256, 256, (g) => {
  [PAL.teal, PAL.mint, PAL.cream, PAL.mint, PAL.teal, PAL.cream].forEach((c, i) => {
    g.fillStyle = c;
    g.beginPath();
    g.arc(128, 128, 128 - i * 20, 0, Math.PI * 2);
    g.fill();
  });
});
const skyTex = () => canvasTex(256, 192, (g, w, h) => {
  const sky = g.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, "#8fb8d0");
  sky.addColorStop(1, "#e8e2d0");
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  g.fillStyle = "rgba(255,255,255,0.8)";
  [[60, 40, 30], [180, 60, 24], [120, 30, 18]].forEach(([x, y, r]) => {
    g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.arc(x + r, y + 6, r * 0.8, 0, Math.PI * 2); g.fill();
  });
  g.fillStyle = "#9db28f";
  for (let i = 0; i < 8; i++) { g.beginPath(); g.arc(i * 36 + 10, h - 30 + rnd(i) * 10, 26, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = "#c9b49a";
  g.fillRect(150, h - 70, 60, 50);
  g.fillStyle = PAL.terracotta;
  g.beginPath(); g.moveTo(144, h - 70); g.lineTo(180, h - 96); g.lineTo(216, h - 70); g.fill();
});
const usdcTex = () => canvasTex(128, 128, (g) => {
  g.fillStyle = "#2775ca";
  g.fillRect(0, 0, 128, 128);
  g.strokeStyle = "#ffffff";
  g.lineWidth = 7;
  g.beginPath(); g.arc(64, 64, 42, 0.35, Math.PI - 0.35); g.stroke();
  g.beginPath(); g.arc(64, 64, 42, Math.PI + 0.35, -0.35); g.stroke();
  g.fillStyle = "#ffffff";
  g.font = FONT(58, 800);
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText("$", 64, 68);
});
const clockTex = () => canvasTex(256, 256, (g) => {
  g.fillStyle = "#f6f1e6";
  g.beginPath(); g.arc(128, 128, 128, 0, Math.PI * 2); g.fill();
  g.strokeStyle = "#2b2622";
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2, r0 = i % 5 ? 112 : 100;
    g.lineWidth = i % 5 ? 2 : 6;
    g.beginPath();
    g.moveTo(128 + Math.sin(a) * r0, 128 - Math.cos(a) * r0);
    g.lineTo(128 + Math.sin(a) * 122, 128 - Math.cos(a) * 122);
    g.stroke();
  }
  g.fillStyle = "#ff8a00";
  g.beginPath(); g.moveTo(128, 6); g.lineTo(118, 26); g.lineTo(138, 26); g.fill(); // the deadline mark
  g.fillStyle = "#2b2622";
  g.font = FONT(24);
  g.textAlign = "center";
  g.fillText("DEADLINE", 128, 176);
  g.font = FONT(16, 600);
  g.fillText("VOUCHIE", 128, 200);
});
// the squad's phone, the Farcaster mini app: the goal, then that friend's vote
const phoneTex = (vote) => canvasTex(128, 224, (g, w, h) => {
  g.fillStyle = "#17131f";
  g.fillRect(0, 0, w, h);
  g.fillStyle = "#855dcd";
  g.fillRect(0, 0, w, 34);
  g.fillStyle = "#ffffff";
  g.font = FONT(17);
  g.textAlign = "center";
  g.fillText("VOUCHIE", w / 2, 23);
  g.fillStyle = "#cfc6e6";
  g.font = FONT(15, 600);
  g.fillText("100 PUSHUPS", w / 2, 62);
  g.fillText("10 USDC", w / 2, 82);
  if (vote === undefined) {
    ["#ff8a00", "#3a3346"].forEach((c, k) => {
      g.fillStyle = c;
      g.fillRect(14, 112 + k * 48, w - 28, 38);
    });
    g.fillStyle = "#fff7ec";
    g.font = FONT(18);
    g.fillText("VALID", w / 2, 137);
    g.fillText("INVALID", w / 2, 185);
  } else {
    g.fillStyle = vote ? "#ff8a00" : "#3a3346";
    g.fillRect(10, 104, w - 20, 100);
    g.fillStyle = "#fff7ec";
    g.font = FONT(54);
    g.fillText(vote ? "✓" : "✗", w / 2, 156);
    g.font = FONT(18);
    g.fillText(vote ? "VALID" : "INVALID", w / 2, 190);
  }
});

// the live readout on the wall screen and the vault's side panel, redrawn only when its text changes
function drawReadout(tex, state, head, sub, votes) {
  const g = tex.image.getContext("2d"), w = tex.image.width, h = tex.image.height;
  const bad = head.startsWith("MISSED"), good = head.startsWith("GOAL MET");
  g.fillStyle = "#15110e";
  g.fillRect(0, 0, w, h);
  g.fillStyle = "#ff8a00";
  g.fillRect(0, 0, w, 62);
  g.fillStyle = "#1a120a";
  g.font = FONT(34);
  g.textAlign = "left";
  g.fillText("VOUCHIE · BASE", 24, 44);
  g.textAlign = "right";
  g.fillText(state, w - 24, 44);
  g.textAlign = "center";
  g.fillStyle = bad ? "#ff9a8a" : good ? "#ffc070" : "#fff4e6";
  g.font = FONT(head.length > 18 ? 46 : 56);
  g.fillText(head, w / 2, 160);
  g.fillStyle = "#b7a99a";
  g.font = FONT(30, 600);
  g.fillText(sub, w / 2, 222);
  // one tile per friend, in their colour, with their vote once it is cast
  votes.forEach((v, i) => {
    const x = w / 2 - 210 + i * 150;
    g.fillStyle = LOOKS[i].body;
    g.fillRect(x, 268, 120, 120);
    g.fillStyle = "#15110e";
    g.fillRect(x + 8, 276, 104, 104);
    g.fillStyle = v === null ? "#5a5048" : v ? "#ffb347" : "#ff8a80";
    g.font = FONT(68);
    g.fillText(v === null ? "·" : v ? "✓" : "✗", x + 60, 352);
  });
  tex.needsUpdate = true;
}

// ---- parts ----
function Plant({ x, z, s = 1, y = TOP }) {
  return (
    <group position={[x, y, z]} scale={s}>
      <Part position-y={0.022} material={mat(PAL.terracotta)}><cylinderGeometry args={[0.024, 0.018, 0.044, 16]} /></Part>
      <Part position-y={0.045} material={mat(PAL.terracotta)}><cylinderGeometry args={[0.027, 0.027, 0.006, 16]} /></Part>
      <mesh position-y={0.047} material={mat("#4a3426")}><cylinderGeometry args={[0.022, 0.022, 0.002, 14]} /></mesh>
      {[0, 1.3, 2.5, 3.8, 5.1].map((a, k) => (
        <group key={a} position-y={0.05} rotation-y={a}>
          <mesh position={[0, 0.03 + (k % 2) * 0.02, 0.014]} rotation-x={0.25} material={mat("#5f7f4a")}><cylinderGeometry args={[0.0014, 0.0014, 0.06, 5]} /></mesh>
          <mesh position={[0, 0.06 + (k % 2) * 0.02, 0.036]} rotation-x={0.6} scale={[1, 0.22, 1.4]} material={mat(k % 2 ? PAL.leaf : PAL.leaf2)}><sphereGeometry args={[0.022, 12, 8]} /></mesh>
        </group>
      ))}
    </group>
  );
}

// a person at room scale: the gallery mannequin in their colours, with a head of hair; `extra` rides on the head
function Person({ rigs, slot = 0, body, hair, children, extra }) {
  return (
    <group scale={0.8}>
      <Mannequin rigs={rigs} slot={slot} material={mat(body, 0.75)}>{children}</Mannequin>
      <mesh position-y={0.148} scale={[0.94, 1.08, 1.02]} material={SKIN}><sphereGeometry args={[0.0165, 18, 14]} /></mesh>
      <mesh position={[0, 0.152, -0.002]} material={mat(hair, 0.85)}><sphereGeometry args={[0.0175, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2]} /></mesh>
      {extra}
    </group>
  );
}

function Dumbbell({ x, z, ry = 0 }) {
  return (
    <group position={[x, TOP + 0.012, z]} rotation={[0, ry, Math.PI / 2]}>
      <mesh material={STEEL}><cylinderGeometry args={[0.004, 0.004, 0.06, 8]} /></mesh>
      {[-0.024, 0.024].map((y) => (
        <Part key={y} position-y={y} material={MAT.dark} threshold={40}><cylinderGeometry args={[0.012, 0.012, 0.012, 6]} /></Part>
      ))}
    </group>
  );
}

export default function VouchieVault({ running = true, speed = 1, asleep }) {
  const clock = useRef({ t: 0, pass: -1, key: "" });
  const coins = useRef([]), hand = useRef(), door = useRef(), dial = useRef(), bells = useRef(), body = useRef(), who = useRef();
  const creator = useRef([]), phone = useRef(), count = useRef(), screen = useRef(), gauge = useRef([]), ticks = useRef([]);
  const walls = useRef([]), mounts = useRef([]);
  const friends = useRef([]), paddles = useRef([]), faces = useRef([]), phones = useRef([]), pads = useRef([]);

  const tex = useMemo(() => {
    const paddle = (ok) => signTexture([ok ? "✓" : "✗", ok ? "VALID" : "INVALID"], { w: 256, h: 256, bg: ok ? "#ff8a00" : "#2b2622", fg: "#fff7ec", font: FONT(64) });
    const coinFace = new THREE.MeshStandardMaterial({ map: usdcTex(), metalness: 0.3, roughness: 0.35 });
    return {
      valid: paddle(true),
      invalid: paddle(false),
      phone: [phoneTex(), phoneTex(0), phoneTex(1)],
      clock: clockTex(),
      floor: floorTex(),
      backWall: wallTex(1024),
      sideWall: wallTex(672),
      rug: rugTex(),
      roundRug: roundRugTex(),
      sky: skyTex(),
      readout: canvasTex(768, 432, () => {}),
      coin: [USDC, coinFace, coinFace],
      goal: signTexture(["GOAL", "100 PUSHUPS"], { w: 384, h: 192, bg: "#ff8a00", fg: "#fff7ec", font: FONT(50) }),
      vault: signTexture(["VOUCHIE VAULT · USDC"], { w: 768, h: 96, bg: "#2b2622", fg: "#ffb347", font: FONT(52) }),
      side: signTexture(["VOUCHIE"], { w: 512, h: 128, bg: "#ff8a00", fg: "#2b1606", font: FONT(80, 800) }),
      treasury: signTexture(["TREASURY", "10% LAZY TAX"], { w: 384, h: 192, font: FONT(44) }),
      wallet: signTexture(["CREATOR"], { w: 256, h: 64, bg: "#3a3f47", fg: "#ffb347", font: FONT(40) }),
      squad: LOOKS.map((_, i) => signTexture([`SQUAD ${i + 1}`], { w: 256, h: 64, bg: "#2b2622", fg: "#efe6d2", font: FONT(40) })),
      reps: Array.from({ length: 11 }, (_, i) => signTexture([`${i * 10}`], { w: 192, h: 128, bg: "#120e0b", fg: "#ffb347", font: FONT(84) })),
    };
  }, []);

  useFrame(({ camera }, dt) => {
    if (asleep?.current) return; // a still copy stands in for it (lib/centre/bake.js)
    const c = clock.current;
    // the cutaway: a wall whose back is to the camera sinks to its dado, and rises again as the turntable turns on
    walls.current.forEach((w, i) => {
      N.copy(WALLS[i].n).transformDirection(w.parent.matrixWorld);
      W.setFromMatrixPosition(w.parent.matrixWorld); // judged from the model's centre, so a wall seen edge-on near the camera still goes
      const want = N.dot(W.subVectors(camera.position, W)) > 0 ? DADO : 1;
      w.scale.y += (want - w.scale.y) * (1 - Math.exp(-dt * 6));
      mounts.current[i].visible = w.scale.y > 0.55;
    });
    c.t += Math.min(dt, 0.05) * (running ? 1 : 0.35) * speed;
    const pass = Math.floor(c.t / T.pass) % PASSES.length, t = c.t % T.pass;
    const p = PASSES[pass], r = resolve(p.votes);
    const reset = ss(T.reset, T.pass, t);
    const working = r.ok; // the creator who did the pushups is the one the squad vouches for

    // the stake: from the wallet over the vault, edge-on through the slot, onto the stacks; out through the door
    let inside = 0;
    for (let i = 0; i < STAKE; i++) {
      const coin = coins.current[i];
      const lockU = ss(T.lock + i * 0.1, T.lock + 0.55 + i * 0.1, t);
      const payU = ss(T.pay + i * 0.12, T.pay + 0.8 + i * 0.12, t);
      coin.rotation.x = 0;
      if (payU > 0) {
        inVault(i, A);
        E.set(A.x, A.y + 0.02, VAULT.z + VAULT.d / 2 + 0.06);
        if (payU < 0.3) coin.position.lerpVectors(A, E, payU / 0.3);
        else {
          const v = (payU - 0.3) / 0.7;
          payTo(i, r.ok, B);
          coin.position.lerpVectors(E, B, v);
          coin.position.y += Math.sin(v * Math.PI) * 0.14;
        }
      } else if (lockU < 0.75) {
        const v = lockU / 0.75;
        inWallet(i, A);
        coin.position.lerpVectors(A, SLOT, v);
        coin.position.y += Math.sin(v * Math.PI) * 0.1;
        coin.rotation.x = (Math.PI / 2) * ss(0.4, 0.9, v);
      } else {
        inVault(i, B);
        coin.position.lerpVectors(SLOT, B, (lockU - 0.75) / 0.25);
        coin.rotation.x = (Math.PI / 2) * (1 - ss(0.9, 1, lockU));
      }
      coin.scale.setScalar(Math.max(0.001, 1 - reset));
      if (lockU > 0.99 && payU < 0.01) inside++;
    }
    // the vault's own gauge: one lamp per coin held
    gauge.current.forEach((m, k) => {
      const want = k < inside ? LIT : DIM;
      if (m.material !== want) m.material = want;
    });
    // the dial spins the bolts home after the lock and back before the door opens; the door swings at the payout
    dial.current.rotation.z = Math.PI * 2 * (ss(T.locked - 0.1, T.start + 0.2, t) - ss(T.pay - 1, T.pay - 0.4, t));
    door.current.rotation.y = -1.9 * ss(T.pay - 0.4, T.pay, t) * (1 - ss(T.reset - 0.5, T.reset, t));

    // the deadline clock: one turn from the start to the deadline, a lamp lit per hour; the bells ring at the end
    const frac = ss(T.start, T.deadline, t);
    hand.current.rotation.z = -Math.PI * 2 * frac;
    ticks.current.forEach((m, k) => {
      const want = frac > (k + 1) / 12 - 1e-6 && t < T.reset ? LIT : DIM;
      if (m.material !== want) m.material = want;
    });
    bells.current.rotation.z = 0.12 * Math.sin(t * 70) * bump(t, T.deadline + 0.3, 0.45);

    // the creator: pushups on the mat on the first pass; on the second, slumped on the sofa with a phone
    if (c.pass !== pass) {
      c.pass = pass;
      if (working) {
        who.current.position.set(-0.6, TOP + 0.006, 0.2);
        who.current.rotation.y = Math.PI / 2;
      } else {
        who.current.position.set(-0.48, TOP + 0.052 - 0.048, -0.3);
        who.current.rotation.y = 0;
      }
      phone.current.visible = !working;
      faces.current.forEach((m, i) => (setMap(m.material, p.votes[i] ? tex.valid : tex.invalid)));
    }
    const q = creator.current[0];
    const live = t > T.start && t < T.deadline;
    if (working) {
      const pumps = live ? (t - T.start) * 1.5 : 0;
      const plank = 0.25 + 0.18 * (0.5 + 0.5 * Math.cos(pumps * Math.PI * 2));
      const down = ss(T.start - 0.4, T.start, t) * (1 - ss(T.deadline, T.deadline + 0.4, t));
      const th = (Math.PI / 2 - plank) * down;
      body.current.rotation.x = th;
      const cheer = 2.9 * ss(T.pay + 0.4, T.pay + 0.9, t) * (1 - ss(T.reset - 0.4, T.reset, t));
      q.armL.rotation.x = q.armR.rotation.x = -th - cheer;
      q.armL.rotation.z = -0.25 * cheer / 2.9;
      q.armR.rotation.z = 0.25 * cheer / 2.9;
      q.legL.rotation.x = q.legR.rotation.x = 0;
    } else {
      body.current.rotation.x = -0.28;
      q.legL.rotation.x = q.legR.rotation.x = -Math.PI / 2 + 0.28;
      q.armR.rotation.x = -1.25 + 0.06 * Math.sin(t * 1.3); // scrolling
      q.armR.rotation.z = 0.2;
      q.armL.rotation.x = 0.1;
      q.armL.rotation.z = -0.5; // along the armrest
    }
    const reps = working ? Math.min(10, Math.floor(frac * 10.0001)) : 0;
    if (count.current.userData.n !== reps) {
      count.current.userData.n = reps;
      setMap(count.current.material, tex.reps[reps]);
    }

    // the squad votes after the deadline, one by one: the phone shows the vote, the paddle goes up
    const shown = p.votes.map((v, i) => (t > T.vote + i * 0.4 + 0.3 && t < T.reset ? v : null));
    friends.current.forEach((f, i) => {
      const up = ss(T.vote + i * 0.4, T.vote + 0.4 + i * 0.4, t) * (1 - ss(T.reset - 0.6, T.reset, t));
      f.armR.rotation.x = -2.7 * up;
      f.armL.rotation.x = -0.5 * (1 - up) - 0.1 * Math.sin(t * 1.1 + i);
      paddles.current[i].scale.setScalar(Math.max(0.001, up));
      const want = tex.phone[shown[i] === null ? 0 : shown[i] + 1];
      if (phones.current[i].material.map !== want) setMap(phones.current[i].material, want);
      pads.current[i].material = !r.ok && t > T.pay + 0.6 && t < T.reset ? LIT : mat(LOOKS[i].body, 0.6);
    });

    // the readout, from the same numbers
    const cast = p.votes.map((v, i) => (t > T.vote + i * 0.4 + 0.3 ? v : null)); // the readout keeps the votes to the end
    const valid = cast.filter((v) => v === 1).length, invalid = cast.filter((v) => v === 0).length;
    let state = "LOCK", head = `LOCKING ${inside} / ${STAKE} USDC`, sub = `GOAL · ${p.goal}`;
    if (t >= T.locked && t < T.deadline) [state, head, sub] = ["LIVE", `${STAKE} USDC LOCKED`, `${p.goal} · ${reps * 10} DONE`];
    else if (t >= T.deadline && t < T.pay) [state, head, sub] = ["VOTE", "DEADLINE · SQUAD VOTES", `VALID ${valid} · INVALID ${invalid}`];
    else if (t >= T.pay) {
      state = "PAID";
      head = r.ok ? `GOAL MET · ${STAKE} BACK` : `MISSED · TAX ${r.tax} · ${r.share} EACH`;
      sub = r.ok ? `VALID ${valid} · INVALID ${invalid} · 100% BACK` : `VALID ${valid} · INVALID ${invalid} · ${TAX_BPS / 100}% LAZY TAX`;
    }
    const key = state + head + sub + cast.join();
    if (key !== c.key) {
      c.key = key;
      drawReadout(screen.current.material.map, state, head, sub, cast);
    }
  });

  const VX = VAULT.x, VZ = VAULT.z, hw = VAULT.w / 2, hd = VAULT.d / 2, cy = VB + VAULT.h / 2;
  return (
    <group>
      <Part position-y={0.03} material={MAT.wood}><boxGeometry args={[1.42, 0.06, 0.96]} /></Part>

      {/* the room: oak boards, a sage dado and cream walls, cut away like a doll's house */}
      <mesh position-y={TOP + 0.0006} rotation-x={-Math.PI / 2}><planeGeometry args={[1.4, 0.94]} /><meshStandardMaterial map={tex.floor} roughness={0.7} /></mesh>

      {/* the walls, each with what hangs on it; a wall between the viewer and the room drops to its dado */}
      <group ref={(el) => el && (walls.current[0] = el)} position-y={TOP}>
        <group position-y={-TOP}>
          <Part position={[0, TOP + WALL_H / 2, -0.47]}><boxGeometry args={[1.42, WALL_H, 0.02]} /></Part>
          <mesh position={[0, TOP + WALL_H / 2, -0.4595]}><planeGeometry args={[1.4, WALL_H]} /><meshStandardMaterial map={tex.backWall} roughness={0.9} /></mesh>
          <Part position={[0, TOP + WALL_H + 0.004, -0.47]} material={MAT.shade}><boxGeometry args={[1.43, 0.008, 0.026]} /></Part>
          <group ref={(el) => el && (mounts.current[0] = el)}>
            {/* the window over the sofa: frame, sill, mullions, curtains, a plant on the sill */}
            <group position={[-0.4, TOP + 0.28, -0.458]}>
              <mesh position-z={0.001}><planeGeometry args={[0.26, 0.18]} /><meshStandardMaterial map={tex.sky} roughness={0.4} /></mesh>
              {[[0, 0.094, 0.28, 0.012], [0, -0.094, 0.28, 0.012], [-0.134, 0, 0.012, 0.2], [0.134, 0, 0.012, 0.2], [0, 0, 0.006, 0.18], [0, 0.02, 0.26, 0.006]].map(([x, y, w, h]) => (
                <Part key={`${x}${y}${w}`} position={[x, y, 0.006]} material={WHITE}><boxGeometry args={[w, h, 0.01]} /></Part>
              ))}
              <Part position={[0, -0.104, 0.018]} material={WHITE}><boxGeometry args={[0.3, 0.008, 0.036]} /></Part>
              <Part position={[0, 0.118, 0.014]} rotation-z={Math.PI / 2} material={STEEL}><cylinderGeometry args={[0.003, 0.003, 0.4, 8]} /></Part>
              {[-1, 1].map((s) => (
                <group key={s} position={[s * 0.175, 0, 0.02]}>
                  {[-0.016, 0, 0.016].map((dx, k) => (
                    <Part key={dx} position={[dx, -0.01, k === 1 ? 0.006 : 0]} material={mat(PAL.rose, 0.95)} threshold={40}><cylinderGeometry args={[0.009, 0.012, 0.25, 10]} /></Part>
                  ))}
                </group>
              ))}
              <Plant x={0.07} z={0.02} y={-0.1} s={0.6} />
            </group>
            {/* the deadline clock: a twin-bell alarm on a wall shelf, a lamp lit for each twelfth of the time used */}
            <group position={[0.02, TOP + 0.2, -0.46]}>
              <Part position={[0, -0.004, 0.035]} material={MAT.wood}><boxGeometry args={[0.2, 0.008, 0.07]} /></Part>
              {[-0.07, 0.07].map((x) => (
                <Part key={x} position={[x, -0.025, 0.015]} material={MAT.dark}><boxGeometry args={[0.006, 0.035, 0.03]} /></Part>
              ))}
              {[-1, 1].map((s) => (
                <Part key={s} position={[s * 0.05, 0.008, 0.04]} rotation-z={s * 0.3} material={MAT.brass}><cylinderGeometry args={[0.003, 0.004, 0.02, 6]} /></Part>
              ))}
              <group position={[0, 0.1, 0.04]}>
                <Part rotation-x={Math.PI / 2} material={ORANGE}><cylinderGeometry args={[0.09, 0.09, 0.03, 48]} /></Part>
                <Part position-z={0.015} material={MAT.brass}><torusGeometry args={[0.087, 0.005, 8, 48]} /></Part>
                <mesh position-z={0.0152}><circleGeometry args={[0.084, 48]} /><meshStandardMaterial map={tex.clock} roughness={0.6} /></mesh>
                {Array.from({ length: 12 }, (_, k) => {
                  const a = ((k + 1) / 12) * Math.PI * 2;
                  return <mesh key={k} ref={(el) => el && (ticks.current[k] = el)} position={[Math.sin(a) * 0.062, Math.cos(a) * 0.062, 0.016]} material={DIM}><circleGeometry args={[0.0055, 12]} /></mesh>;
                })}
                <group ref={hand} position-z={0.018}>
                  <Part position-y={0.03} material={MAT.dark}><boxGeometry args={[0.006, 0.07, 0.002]} /></Part>
                  <mesh position-y={0.068} rotation-z={Math.PI / 4} material={ORANGE}><boxGeometry args={[0.009, 0.009, 0.002]} /></mesh>
                </group>
                <Part position-z={0.02} rotation-x={Math.PI / 2} material={MAT.brass}><cylinderGeometry args={[0.007, 0.007, 0.005, 16]} /></Part>
                <group ref={bells} position-y={0.08}>
                  {[-1, 1].map((s) => (
                    <Part key={s} position={[s * 0.052, 0.012, 0]} rotation-z={-s * 0.45} material={MAT.brass}><sphereGeometry args={[0.026, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2]} /></Part>
                  ))}
                  <mesh position-y={0.03} material={MAT.brass}><boxGeometry args={[0.004, 0.03, 0.004]} /></mesh>
                  <Part position-y={0.042} rotation-z={Math.PI / 2} material={MAT.brass}><torusGeometry args={[0.012, 0.0025, 6, 16, Math.PI]} /></Part>
                </group>
              </group>
            </group>
            {/* the wall screen over the media console: the same live readout, large */}
            <group position={[0.45, TOP, -0.46]}>
              <Part position={[0, 0.27, 0.012]} material={MAT.dark}><boxGeometry args={[0.33, 0.19, 0.012]} /></Part>
              <mesh position={[0, 0.27, 0.0185]}><planeGeometry args={[0.316, 0.178]} /><meshStandardMaterial map={tex.readout} emissive="#ffffff" emissiveMap={tex.readout} emissiveIntensity={0.4} roughness={0.5} /></mesh>
            </group>
          </group>
        </group>
      </group>

      <group ref={(el) => el && (walls.current[1] = el)} position-y={TOP}>
        <group position-y={-TOP}>
          <Part position={[-0.7, TOP + WALL_H / 2, 0.01]}><boxGeometry args={[0.02, WALL_H, 0.94]} /></Part>
          <mesh position={[-0.6895, TOP + WALL_H / 2, 0.01]} rotation-y={Math.PI / 2}><planeGeometry args={[0.92, WALL_H]} /><meshStandardMaterial map={tex.sideWall} roughness={0.9} /></mesh>
          <Part position={[-0.7, TOP + WALL_H + 0.004, 0.01]} material={MAT.shade}><boxGeometry args={[0.026, 0.008, 0.95]} /></Part>
          <group ref={(el) => el && (mounts.current[1] = el)}>
            {/* the left wall: shelves with books, a trophy and a plant; the goal board and the rep counter by the mat */}
            <group position={[-0.69, TOP, -0.16]} rotation-y={Math.PI / 2}>
              {[0.2, 0.3].map((y) => (
                <Part key={y} position={[0, y, 0.026]} material={MAT.wood}><boxGeometry args={[0.24, 0.008, 0.05]} /></Part>
              ))}
              {[PAL.terracotta, PAL.navy, PAL.ochre, PAL.teal, PAL.rose, PAL.sage].map((col, k) => (
                <Part key={col} position={[-0.1 + k * 0.018, 0.229 - (k % 3) * 0.004, 0.026]} rotation-z={k === 5 ? -0.3 : 0} material={mat(col)}><boxGeometry args={[0.014, 0.05 - (k % 3) * 0.008, 0.038]} /></Part>
              ))}
              <group position={[0.06, 0.304, 0.026]}>
                <Part position-y={0.006} material={MAT.dark}><boxGeometry args={[0.02, 0.012, 0.02]} /></Part>
                <Part position-y={0.026} material={MAT.brass}><cylinderGeometry args={[0.012, 0.004, 0.024, 14]} /></Part>
              </group>
              <Plant x={-0.06} z={0.026} y={0.304} s={0.55} />
              {[-0.04, 0.04, 0.1].map((x) => (
                <Part key={x} position={[x, 0.354 - (x > 0 ? 0.004 : 0), 0.026]} material={mat(x > 0 ? PAL.slate : PAL.brick)}><boxGeometry args={[0.016, 0.04, 0.036]} /></Part>
              ))}
            </group>
            <group position={[-0.69, TOP, 0.2]} rotation-y={Math.PI / 2}>
              <Part position={[0, 0.25, 0.006]} material={MAT.dark}><boxGeometry args={[0.21, 0.11, 0.008]} /></Part>
              <mesh position={[0, 0.25, 0.0105]}><planeGeometry args={[0.2, 0.1]} /><meshStandardMaterial map={tex.goal} roughness={0.6} /></mesh>
              <Part position={[0, 0.16, 0.01]} material={MAT.dark}><boxGeometry args={[0.1, 0.055, 0.016]} /></Part>
              <mesh ref={count} position={[0, 0.16, 0.0185]}><planeGeometry args={[0.088, 0.045]} /><meshStandardMaterial map={tex.reps[0]} emissive="#ffffff" emissiveMap={tex.reps[0]} emissiveIntensity={0.25} roughness={0.6} /></mesh>
              <mesh position={[0.06, 0.13, 0.003]} material={INK}><cylinderGeometry args={[0.001, 0.001, 0.06, 4]} /></mesh>
            </group>
          </group>
        </group>
      </group>

      {/* the sofa the creator slumps on, a floor lamp, a tall plant in the corner */}
      <group position={[-0.48, TOP, -0.33]}>
        <Part position-y={0.03} material={mat(PAL.ochre, 0.9)}><boxGeometry args={[0.34, 0.04, 0.15]} /></Part>
        <Part position={[0, 0.085, -0.06]} material={mat(PAL.ochre, 0.9)}><boxGeometry args={[0.34, 0.1, 0.03]} /></Part>
        {[-1, 1].map((s) => (
          <Part key={s} position={[s * 0.16, 0.065, 0]} material={mat(PAL.ochre, 0.9)}><boxGeometry args={[0.03, 0.05, 0.15]} /></Part>
        ))}
        {[-0.072, 0.072].map((x) => (
          <Part key={x} position={[x, 0.058, 0.01]} material={mat("#e0b25a", 0.95)}><boxGeometry args={[0.14, 0.016, 0.12]} /></Part>
        ))}
        {[[-0.12, PAL.teal, 0.3], [0.12, PAL.rose, -0.3]].map(([x, col, rz]) => (
          <Part key={x} position={[x, 0.085, -0.035]} rotation={[-0.25, 0, rz]} material={mat(col, 0.95)} threshold={40}><boxGeometry args={[0.05, 0.05, 0.016]} /></Part>
        ))}
        {[-0.15, 0.15].flatMap((x) => [-0.06, 0.06].map((z) => (
          <mesh key={`${x}${z}`} position={[x, 0.005, z]} material={MAT.wood}><cylinderGeometry args={[0.004, 0.003, 0.01, 6]} /></mesh>
        )))}
      </group>
      <group position={[-0.25, TOP, -0.41]}>
        <Part position-y={0.003} material={MAT.dark}><cylinderGeometry args={[0.022, 0.022, 0.006, 16]} /></Part>
        <Part position-y={0.12} material={MAT.brass}><cylinderGeometry args={[0.002, 0.002, 0.24, 6]} /></Part>
        <Part position-y={0.245} material={mat("#fff1d6", 0.8, { emissive: "#ffcf8a", emissiveIntensity: 0.5 })}><cylinderGeometry args={[0.022, 0.034, 0.04, 18, 1, true]} /></Part>
      </group>
      <Plant x={-0.13} z={-0.41} s={1.3} />
      <Plant x={0.66} z={-0.4} s={1.1} />

      {/* the home gym: the mat, a towel, dumbbells, a kettlebell and a water bottle */}
      <Part position={[-0.44, TOP + 0.003, 0.2]} material={mat(PAL.teal, 0.95)}><boxGeometry args={[0.38, 0.006, 0.14]} /></Part>
      {[-0.06, 0.06].map((dz) => (
        <mesh key={dz} position={[-0.44, TOP + 0.0063, 0.2 + dz]} rotation-x={-Math.PI / 2} material={mat(PAL.mint)}><planeGeometry args={[0.36, 0.004]} /></mesh>
      ))}
      <Part position={[-0.28, TOP + 0.008, 0.26]} rotation-y={0.3} material={mat(PAL.cream, 0.95)}><boxGeometry args={[0.05, 0.006, 0.03]} /></Part>
      <Dumbbell x={-0.6} z={0.38} ry={0.2} />
      <Dumbbell x={-0.6} z={0.42} ry={0.1} />
      <group position={[-0.3, TOP, 0.06]}>
        <Part position-y={0.024} material={MAT.dark} threshold={50}><sphereGeometry args={[0.024, 20, 14]} /></Part>
        <Part position-y={0.05} rotation-x={Math.PI / 2} material={MAT.dark}><torusGeometry args={[0.013, 0.004, 8, 18, Math.PI]} /></Part>
        <mesh position-y={0.024} rotation-x={Math.PI / 2} material={ORANGE_DK}><torusGeometry args={[0.0242, 0.002, 6, 24]} /></mesh>
      </group>
      <group position={[-0.24, TOP, 0.15]}>
        <Part position-y={0.025} material={mat(PAL.navy, 0.4)}><cylinderGeometry args={[0.009, 0.009, 0.05, 14]} /></Part>
        <Part position-y={0.054} material={MAT.dark}><cylinderGeometry args={[0.005, 0.006, 0.008, 10]} /></Part>
      </group>

      {/* the creator, in charcoal with an orange headband; a phone in hand on the sofa */}
      <group ref={who} position={[-0.6, TOP + 0.006, 0.2]} rotation-y={Math.PI / 2}>
        <group ref={body}>
          <Person rigs={creator} body="#3a3f47" hair="#2b2622"
            extra={<mesh position-y={0.152} rotation-x={Math.PI / 2} material={ORANGE}><torusGeometry args={[0.0168, 0.003, 6, 20]} /></mesh>}>
            <group ref={phone} position={[0, -0.05, 0.006]} rotation-x={-0.4}>
              <mesh material={MAT.dark}><boxGeometry args={[0.014, 0.024, 0.003]} /></mesh>
              <mesh position-z={0.0016} material={mat("#855dcd", 0.4, { emissive: "#855dcd", emissiveIntensity: 0.6 })}><planeGeometry args={[0.012, 0.02]} /></mesh>
            </group>
          </Person>
        </group>
      </group>
      {/* the creator's wallet pad, where the stake comes from and goes home to */}
      <group position={[MINE.x, TOP, MINE.z]}>
        <Part position-y={0.003} material={mat("#3a3f47", 0.6)}><cylinderGeometry args={[0.036, 0.036, 0.006, 28]} /></Part>
        <mesh position-y={0.0062} rotation-x={-Math.PI / 2} material={ORANGE}><ringGeometry args={[0.03, 0.034, 28]} /></mesh>
        <mesh position={[0, 0.003, 0.0365]}><planeGeometry args={[0.05, 0.012]} /><meshStandardMaterial map={tex.wallet} /></mesh>
      </group>

      {/* the vault, on its rug: orange steel, a glass door on two hinges with the dial and handle, a coin slot on
          top, a lamp per coin on the side and the live readout */}
      <mesh position={[VX, TOP + 0.0012, VZ + 0.03]} rotation-x={-Math.PI / 2}><planeGeometry args={[0.5, 0.38]} /><meshStandardMaterial map={tex.rug} roughness={0.95} /></mesh>
      <group position={[VX, TOP, VZ]}>
        <Part position-y={VAULT.plinth / 2} material={MAT.dark}><boxGeometry args={[VAULT.w + 0.02, VAULT.plinth, VAULT.d + 0.02]} /></Part>
        <mesh position={[0, VAULT.plinth / 2, hd + 0.0102]}><planeGeometry args={[VAULT.w, 0.022]} /><meshStandardMaterial map={tex.vault} /></mesh>
        {[-1, 1].flatMap((sx) => [-1, 1].map((sz) => (
          <mesh key={`${sx}${sz}`} position={[sx * (hw - 0.01), 0.002, sz * (hd - 0.01)]} material={ORANGE_DK}><boxGeometry args={[0.02, 0.004, 0.02]} /></mesh>
        )))}
      </group>
      <group position={[VX, cy, VZ]}>
        {/* the shell: back, sides, top, floor, dark lining inside */}
        <Part position-z={-hd + 0.007} material={ORANGE}><boxGeometry args={[VAULT.w, VAULT.h, 0.014]} /></Part>
        {[-1, 1].map((s) => (
          <Part key={s} position-x={s * (hw - 0.007)} material={ORANGE}><boxGeometry args={[0.014, VAULT.h, VAULT.d]} /></Part>
        ))}
        <Part position-y={VAULT.h / 2 - 0.007} material={ORANGE}><boxGeometry args={[VAULT.w, 0.014, VAULT.d]} /></Part>
        <Part position-y={-VAULT.h / 2 + 0.007} material={ORANGE}><boxGeometry args={[VAULT.w, 0.014, VAULT.d]} /></Part>
        <mesh position-z={-hd + 0.0145} material={mat("#2a221c", 0.9)}><planeGeometry args={[VAULT.w - 0.028, VAULT.h - 0.028]} /></mesh>
        {/* the coin rests, one per stack */}
        {[-0.05, 0.05].map((x) => (
          <Part key={x} position={[x, -VAULT.h / 2 + 0.015, -0.01]} material={MAT.brass}><cylinderGeometry args={[0.03, 0.03, 0.002, 24]} /></Part>
        ))}
        {/* the front frame and its rivets */}
        {[[0, VAULT.h / 2 - 0.006, VAULT.w, 0.012], [0, -VAULT.h / 2 + 0.006, VAULT.w, 0.012], [-hw + 0.006, 0, 0.012, VAULT.h], [hw - 0.006, 0, 0.012, VAULT.h]].map(([x, y, w, h]) => (
          <Part key={`${x}${y}`} position={[x, y, hd + 0.002]} material={ORANGE_DK}><boxGeometry args={[w, h, 0.006]} /></Part>
        ))}
        {[-1, 1].flatMap((sx) => [-1, 1].map((sy) => (
          <mesh key={`${sx}${sy}`} position={[sx * (hw - 0.006), sy * (VAULT.h / 2 - 0.006), hd + 0.006]} material={MAT.brass}><sphereGeometry args={[0.0035, 8, 6]} /></mesh>
        )))}
        {/* the coin slot on top, ringed in brass */}
        <Part position={[0, VAULT.h / 2 + 0.002, -0.02]} material={MAT.brass}><boxGeometry args={[0.07, 0.004, 0.02]} /></Part>
        <mesh position={[0, VAULT.h / 2 + 0.0042, -0.02]} rotation-x={-Math.PI / 2} material={MAT.dark}><planeGeometry args={[0.056, 0.008]} /></mesh>
        {/* the right side: the brand, the lamp per coin, the readout panel */}
        <mesh position={[hw + 0.0005, 0.07, 0]} rotation-y={Math.PI / 2}><planeGeometry args={[0.15, 0.037]} /><meshStandardMaterial map={tex.side} roughness={0.5} /></mesh>
        <Part position={[hw + 0.003, -0.005, 0]} material={MAT.dark}><boxGeometry args={[0.004, 0.09, 0.15]} /></Part>
        <mesh ref={screen} position={[hw + 0.0052, -0.005, 0]} rotation-y={Math.PI / 2}><planeGeometry args={[0.142, 0.08]} /><meshStandardMaterial map={tex.readout} emissive="#ffffff" emissiveMap={tex.readout} emissiveIntensity={0.35} roughness={0.5} /></mesh>
        {Array.from({ length: STAKE }, (_, k) => (
          <mesh key={k} ref={(el) => el && (gauge.current[k] = el)} position={[hw + 0.002, -0.075, -0.068 + k * 0.0151]} material={DIM}><boxGeometry args={[0.004, 0.016, 0.011]} /></mesh>
        ))}
        {/* the hinges on the left of the door */}
        {[-0.06, 0.06].map((y) => (
          <Part key={y} position={[-hw - 0.002, y, hd + 0.004]} material={MAT.brass}><cylinderGeometry args={[0.006, 0.006, 0.03, 12]} /></Part>
        ))}
        {/* the door, hung on its hinge line: steel frame, glass, the dial and the three-spoke handle, the bolts */}
        <group ref={door} position={[-hw, 0, hd + 0.006]}>
          {[[hw, VAULT.h / 2 - 0.022, VAULT.w - 0.03, 0.016], [hw, -VAULT.h / 2 + 0.022, VAULT.w - 0.03, 0.016], [0.023, 0, 0.016, VAULT.h - 0.03], [VAULT.w - 0.023, 0, 0.016, VAULT.h - 0.03]].map(([x, y, w, h]) => (
            <Part key={`${x}${y}`} position={[x, y, 0]} material={ORANGE}><boxGeometry args={[w, h, 0.01]} /></Part>
          ))}
          <Part position={[hw, 0, 0]} material={MAT.glass} threshold={60}><boxGeometry args={[VAULT.w - 0.05, VAULT.h - 0.05, 0.003]} /></Part>
          {[-1, 1].map((s) => (
            <mesh key={s} position={[VAULT.w - 0.023, s * 0.05, 0.002]} rotation-z={Math.PI / 2} material={STEEL}><cylinderGeometry args={[0.0035, 0.0035, 0.026, 8]} /></mesh>
          ))}
          <group position={[VAULT.w - 0.023, 0, 0.007]}>
            <Part rotation-x={Math.PI / 2} material={MAT.dark}><cylinderGeometry args={[0.024, 0.024, 0.004, 28]} /></Part>
            <group ref={dial}>
              <Part position-z={0.004} rotation-x={Math.PI / 2} material={MAT.brass}><cylinderGeometry args={[0.018, 0.02, 0.006, 28]} /></Part>
              {[0, 1, 2].map((k) => (
                <mesh key={k} position-z={0.008} rotation-z={(k * Math.PI * 2) / 3} material={MAT.brass}>
                  <boxGeometry args={[0.003, 0.05, 0.003]} />
                </mesh>
              ))}
              {[0, 1, 2].map((k) => (
                <mesh key={k} position={[Math.sin((k * Math.PI * 2) / 3) * 0.025, Math.cos((k * Math.PI * 2) / 3) * 0.025, 0.008]} material={MAT.brass}><sphereGeometry args={[0.004, 8, 6]} /></mesh>
              ))}
              <mesh position={[0, 0.014, 0.0072]} material={ORANGE}><boxGeometry args={[0.002, 0.006, 0.001]} /></mesh>
            </group>
          </group>
        </group>
      </group>

      {/* the media console under the wall screen */}
      <group position={[0.45, TOP, -0.46]}>
        <Part position={[0, 0.03, 0.04]} material={MAT.wood}><boxGeometry args={[0.4, 0.06, 0.07]} /></Part>
        {[-0.1, 0.1].map((x) => (
          <mesh key={x} position={[x, 0.03, 0.0752]} material={mat("#8a6646")}><planeGeometry args={[0.18, 0.045]} /></mesh>
        ))}
        <Part position={[-0.15, 0.07, 0.04]} material={MAT.dark}><boxGeometry args={[0.03, 0.02, 0.03]} /></Part>
      </group>

      {/* the squad on their round rug, behind a low bench: each friend's pad and phone in their colour */}
      <mesh position={[0.45, TOP + 0.0012, -0.18]} rotation-x={-Math.PI / 2} scale={[1.35, 0.85, 1]}><circleGeometry args={[0.18, 48]} /><meshStandardMaterial map={tex.roundRug} roughness={0.95} /></mesh>
      <group position={[0.45, TOP, BENCH.z]}>
        <Part position-y={BENCH.h - 0.005} material={MAT.wood}><boxGeometry args={[0.44, 0.01, 0.1]} /></Part>
        {[-0.2, 0.2].map((x) => (
          <Part key={x} position={[x, (BENCH.h - 0.01) / 2, 0]} material={mat("#7a5a3e")}><boxGeometry args={[0.012, BENCH.h - 0.01, 0.09]} /></Part>
        ))}
      </group>
      {FRIENDS.map((f, i) => (
        <group key={i}>
          <group position={[f.x, TOP + 0.002, f.z]} rotation-y={-0.2 + i * 0.05}>
            <Person rigs={friends} slot={i} body={LOOKS[i].body} hair={LOOKS[i].hair}>
              <group ref={(el) => el && (paddles.current[i] = el)}>
                <Part position-y={-0.065} material={MAT.wood}><cylinderGeometry args={[0.003, 0.003, 0.04, 8]} /></Part>
                <mesh position-y={-0.11} rotation-y={Math.PI} material={MAT.dark}><circleGeometry args={[0.05, 28]} /></mesh>
                <mesh ref={(el) => el && (faces.current[i] = el)} position={[0, -0.11, -0.001]} rotation-y={Math.PI}>
                  <circleGeometry args={[0.046, 28]} />
                  <meshStandardMaterial map={tex.valid} roughness={0.6} />
                </mesh>
              </group>
            </Person>
          </group>
          {/* the pad the friend's share lands on, rimmed in their colour, with their name tag */}
          <group position={[f.x, TOP + BENCH.h, BENCH.z + 0.015]}>
            <Part position-y={0.003} material={MAT.dark}><cylinderGeometry args={[0.032, 0.032, 0.004, 24]} /></Part>
            <mesh ref={(el) => el && (pads.current[i] = el)} position-y={0.0052} rotation-x={-Math.PI / 2} material={mat(LOOKS[i].body, 0.6)}><ringGeometry args={[0.024, 0.032, 28]} /></mesh>
            <mesh position={[0, -0.012, 0.0355]}><planeGeometry args={[0.06, 0.015]} /><meshStandardMaterial map={tex.squad[i]} /></mesh>
          </group>
          {/* the phone on its stand, showing the Farcaster mini app */}
          <group position={[f.x + 0.045, TOP + BENCH.h, BENCH.z - 0.02]} rotation={[-0.25, -0.15, 0]}>
            <Part position={[0, 0.006, 0.01]} material={mat(LOOKS[i].body, 0.6)}><boxGeometry args={[0.03, 0.012, 0.02]} /></Part>
            <Part position-y={0.036} material={MAT.dark}><boxGeometry args={[0.034, 0.06, 0.005]} /></Part>
            <mesh ref={(el) => el && (phones.current[i] = el)} position={[0, 0.036, 0.0027]}><planeGeometry args={[0.03, 0.054]} /><meshStandardMaterial map={tex.phone[0]} emissive="#ffffff" emissiveMap={tex.phone[0]} emissiveIntensity={0.3} roughness={0.4} /></mesh>
          </group>
        </group>
      ))}

      {/* the protocol treasury, where the lazy tax goes */}
      <group position={[TREASURY.x, TOP, TREASURY.z]}>
        <Part position-y={0.03} material={mat(PAL.slate, 0.7)}><boxGeometry args={[0.07, 0.06, 0.07]} /></Part>
        <Part position-y={0.1} material={MAT.dark}><boxGeometry args={[0.1, 0.08, 0.09]} /></Part>
        <Part position-y={0.142} material={MAT.brass}><boxGeometry args={[0.07, 0.004, 0.05]} /></Part>
        <mesh position={[0, 0.1445, 0]} rotation-x={-Math.PI / 2} material={ORANGE}><planeGeometry args={[0.04, 0.006]} /></mesh>
        <mesh position={[0, 0.1, 0.0455]}><planeGeometry args={[0.09, 0.045]} /><meshStandardMaterial map={tex.treasury} /></mesh>
        {[-1, 1].map((s) => (
          <mesh key={s} position={[s * 0.051, 0.1, 0.02]} material={MAT.brass}><boxGeometry args={[0.002, 0.03, 0.01]} /></mesh>
        ))}
      </group>

      {/* the ten USDC */}
      {Array.from({ length: STAKE }, (_, i) => (
        <mesh key={i} ref={(el) => el && (coins.current[i] = el)} material={tex.coin}><cylinderGeometry args={[COIN.r, COIN.r, COIN.h, 28]} /></mesh>
      ))}
    </group>
  );
}
