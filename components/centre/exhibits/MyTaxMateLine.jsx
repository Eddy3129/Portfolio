"use client";

// No. 02 · MyTaxMate, as a receipt-sorting line through a freelancer's home studio. Receipts come out of the
// shoebox on the desk onto a belt and pass the stages of the real pipeline (receipt_processing_backend/main.py):
// an OCR hood reads the text (PaddleOCR) and the monitor beside it fills in the fields it extracted, a stamp
// files it under a category (the LLM's first call) and leaves a coloured tag, and an arm pulls the matching
// volume of the Income Tax Act 1967 off the shelf (the RAG check for deductibility). A flap at the end drops each
// receipt in the relief tray or the bin, the glass column beside the tray rises by every ringgit that can be
// claimed, and the assistant on the tablet answers what each receipt came to.
// The six receipts and their reliefs follow the YA2024 rules: books and a personal computer under the RM 2,500
// lifestyle relief, dental under medical expenses, an upskilling course under education; groceries and meals
// aren't claimable. Claimed in all: RM 3,050.
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { Part, MAT, PAL, mat, brand, signTexture, Mannequin, ss, bump, setMap } from "./maquette";

// ---- the model: six receipts, what the line decides for each ----
export const RECEIPTS = [
  { shop: "MPH BOOKS", what: "2 books", rm: 120, relief: "LIFESTYLE", vol: 0, cat: "BOOKS", date: "09/03/2024" },
  { shop: "JAYA GROCER", what: "groceries", rm: 86, relief: null, vol: -1, cat: "GROCERIES", date: "21/04/2024" },
  { shop: "HARVEY NORMAN", what: "laptop", rm: 2300, relief: "LIFESTYLE", vol: 0, cat: "COMPUTER", date: "15/06/2024" },
  { shop: "KLINIK GIGI", what: "dental", rm: 180, relief: "MEDICAL", vol: 1, cat: "DENTAL", date: "02/08/2024" },
  { shop: "NASI KANDAR", what: "dinner", rm: 64, relief: null, vol: -1, cat: "FOOD", date: "27/09/2024" },
  { shop: "COURSERA", what: "ML course", rm: 450, relief: "EDUCATION", vol: 2, cat: "COURSE", date: "18/11/2024" },
];
export const CLAIMED = RECEIPTS.reduce((s, r) => s + (r.relief ? r.rm : 0), 0); // 3050
const LIFESTYLE_CAP = 2500;
const VOLUMES = ["LIFESTYLE", "MEDICAL", "EDUCATION"];
const INK = [PAL.ochre, PAL.leaf, PAL.teal, PAL.rose, PAL.terracotta, "#8b79b0"]; // one tag colour per category
const fmt = (v) => v.toLocaleString("en-MY");
const mod6 = (k) => ((k % 6) + 6) % 6;

// ---- the line: geometry and timing ----
const TOP = 0.06;
const BELT = { x0: -0.34, x1: 0.34, y: TOP + 0.12, z: 0.06, w: 0.15 };
const SPAN = BELT.x1 - BELT.x0;
const STAGE = { ocr: -0.2, stamp: 0.0, rag: 0.17 };
const RW = 0.085, RL = 0.13; // a receipt, across and along z
const PERIOD = 2.4; // a receipt leaves the box every 2.4 s at full pace
const TRANSIT = 7.0; // box to tray
const CYCLE = PERIOD * RECEIPTS.length;
const BOX = new THREE.Vector3(-0.44, TOP + 0.11, 0.09);
const BELT_IN = new THREE.Vector3(BELT.x0, BELT.y + 0.002, BELT.z);
const TRAY = { x: 0.47, z: 0.24 }, BIN = { x: 0.5, z: -0.12 };
const BELT_LEN = SPAN + 0.04, BELT_REPEAT = 14, PACE = SPAN / (0.76 * TRANSIT); // belt speed, world units / s
const STAMP_UP = 0.075, STAMP_DOWN = 0.0195;
const SHELF = { x: 0.17, z: -0.25 }, ARM = { z: -0.08, y: 0.23 }, VOLX = [-0.052, 0, 0.052];
const COL_H = 0.28;
const V = new THREE.Vector3(), W = {}; // scratch
const WN = new THREE.Vector3(), WP = new THREE.Vector3(), WD = new THREE.Vector3(); // wall cutaway scratch
const WALL_OUT = [[0, 0, -1], [-1, 0, 0]]; // outward normals of the back and side walls, local

// when a receipt's centre is at belt position x, counted from the moment it leaves the box
const tAt = (x) => TRANSIT * (0.1 + (0.76 * (x - BELT.x0)) / SPAN);
// the receipt that last entered the stretch [xa, xb] of the belt, and how far through it (0..1) it is
function windowAt(t, xa, xb, out) {
  out.k = Math.floor((t - tAt(xa)) / PERIOD);
  out.r = mod6(out.k);
  out.p = out.k < 0 ? 0 : THREE.MathUtils.clamp((t - out.k * PERIOD - tAt(xa)) / (tAt(xb) - tAt(xa)), 0, 1);
  return out;
}
// where a receipt is at u ∈ [0, 1] of its transit: lifted from the box, along the belt, off the end
function place(out, u, toTray) {
  if (u < 0.1) {
    const v = ss(0, 0.1, u);
    out.lerpVectors(BOX, BELT_IN, v);
    out.y += Math.sin(v * Math.PI) * 0.07;
  } else if (u < 0.86) {
    out.set(THREE.MathUtils.lerp(BELT.x0, BELT.x1, (u - 0.1) / 0.76), BELT.y + 0.002, BELT.z);
  } else {
    const v = ss(0.86, 1, u), end = toTray ? TRAY : BIN;
    out.set(THREE.MathUtils.lerp(BELT.x1, end.x, v), THREE.MathUtils.lerp(BELT.y, TOP + 0.035, v * v), THREE.MathUtils.lerp(BELT.z, end.z, v));
  }
  return out;
}
// what the assistant says about receipt i: a running lifestyle total against its cap, and the relief so far
const SAID = RECEIPTS.map((r, i) => {
  const before = RECEIPTS.slice(0, i + 1);
  const life = before.reduce((s, x) => s + (x.relief === "LIFESTYLE" ? x.rm : 0), 0);
  const so = before.reduce((s, x) => s + (x.relief ? x.rm : 0), 0);
  const bot = r.relief === "LIFESTYLE" ? ["Yes: lifestyle relief.", `RM ${fmt(r.rm)} · RM ${fmt(life)} of ${fmt(LIFESTYLE_CAP)} cap`]
    : r.relief === "MEDICAL" ? ["Yes: medical expenses.", `RM ${fmt(r.rm)} for dental treatment`]
    : r.relief === "EDUCATION" ? ["Yes: education relief.", `RM ${fmt(r.rm)} upskilling course`]
    : ["No relief for this one.", `${r.what[0].toUpperCase() + r.what.slice(1)}: not claimable`];
  return { user: `Can I claim my ${r.what}?`, bot, so };
});

// ---- materials ----
const BLUE = brand("#4f86c6", 0.25);
const BLUE_HI = brand("#4f86c6", 0.9);
const PAPER = mat("#f6f2ea", 0.9);
const STEEL = mat("#9a948c", 0.4, { metalness: 0.6 });
const RUBBER = mat("#2f2b29", 0.9);
const CREAM = mat(PAL.cream);
const SCAN = new THREE.MeshBasicMaterial({ color: "#8fc0ff", transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
const SCAN_BAR = new THREE.MeshStandardMaterial({ color: "#bfe0ff", emissive: "#6fb2ff", emissiveIntensity: 2 });
const FLUID = new THREE.MeshStandardMaterial({ color: "#4f86c6", emissive: "#4f86c6", emissiveIntensity: 0.3, transparent: true, opacity: 0.85, roughness: 0.2 });
const led = (hex) => new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: 0.15 });
const LED = { pwr: led("#7ee2a8"), ocr: led("#6fb2ff"), stamp: led("#ffb347"), ok: led("#4fd17a"), no: led("#ff5a4f"), flap: led("#6fb2ff"), chat: led("#6fb2ff") };
LED.pwr.emissiveIntensity = 1.2;
const LAMP_BAR = new THREE.MeshStandardMaterial({ color: "#dfeeff", emissive: "#9fd0ff", emissiveIntensity: 0.2 });
const OK_DOT = mat("#4fae6a", 0.5), NO_DOT = mat("#c9574f", 0.5);
const INKM = INK.map((hex) => mat(hex, 0.6));
const BOLT_G = new THREE.CylinderGeometry(0.0042, 0.0042, 0.003, 6);
const LED_G = new THREE.SphereGeometry(0.0055, 10, 8);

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
const MONO = "ui-monospace, Menlo, monospace", SANS = "system-ui, -apple-system, Helvetica, sans-serif";

function receiptTexture(r) {
  return canvasTex(256, 416, (g, w) => {
    g.fillStyle = "#fbf8f1";
    g.fillRect(0, 0, w, 416);
    g.fillStyle = "#2b2622";
    g.textAlign = "center";
    g.font = `800 27px ${MONO}`;
    g.fillText(r.shop, w / 2, 46);
    g.font = `500 20px ${MONO}`;
    g.fillText(r.date, w / 2, 80);
    g.fillRect(20, 98, w - 40, 2);
    g.textAlign = "left";
    g.font = `700 22px ${MONO}`;
    g.fillText(r.what, 24, 134);
    for (let i = 0; i < 4; i++) {
      g.fillRect(24, 156 + i * 28, 80 + ((i * 41) % 70), 6);
      g.fillRect(w - 70, 156 + i * 28, 46, 6);
    }
    g.fillRect(20, 282, w - 40, 3);
    g.font = `800 26px ${MONO}`;
    g.fillText("TOTAL", 24, 326);
    g.textAlign = "right";
    g.fillText(`RM ${fmt(r.rm)}.00`, w - 24, 326);
    for (let x = 40; x < w - 40; x += 4) if ((x * 7) % 11 > 3) g.fillRect(x, 352, (x % 3) + 1, 40); // barcode
  });
}

function beltTexture() {
  const t = canvasTex(64, 16, (g) => {
    g.fillStyle = "#3a3532";
    g.fillRect(0, 0, 64, 16);
    g.fillStyle = "#4c4541";
    for (let i = 0; i < 4; i++) g.fillRect(i * 16, 0, 4, 16);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(BELT_REPEAT, 1);
  return t;
}

// oak planks, staggered
const floorTex = () => canvasTex(512, 512, (g, w, h) => {
  const tones = ["#b58a5f", "#c09468", "#a98058", "#bb8f63", "#b28660"];
  for (let i = 0; i < 16; i++) {
    const y = i * 32, off = (i * 137) % 256;
    for (let x = -off; x < w; x += 256) {
      g.fillStyle = tones[(i * 3 + Math.floor((x + off) / 256)) % tones.length];
      g.fillRect(x, y, 256, 32);
      g.fillStyle = "rgba(60,40,25,0.55)";
      g.fillRect(x, y, 2, 32);
    }
    g.fillStyle = "rgba(60,40,25,0.5)";
    g.fillRect(0, y, w, 2);
  }
});

// a terracotta rug with an ochre border, cream diamonds, a fringe
const rugTex = () => canvasTex(512, 576, (g, w, h) => {
  g.fillStyle = "#e8d9bd";
  g.fillRect(0, 0, w, h);
  g.fillStyle = PAL.terracotta;
  g.fillRect(14, 14, w - 28, h - 28);
  g.fillStyle = PAL.ochre;
  g.fillRect(34, 34, w - 68, h - 68);
  g.fillStyle = "#b8604a";
  g.fillRect(52, 52, w - 104, h - 104);
  g.fillStyle = PAL.cream;
  for (let y = 100; y < h - 80; y += 94) for (let x = 110; x < w - 80; x += 98) {
    g.beginPath();
    g.moveTo(x, y - 26);
    g.lineTo(x + 22, y);
    g.lineTo(x, y + 26);
    g.lineTo(x - 22, y);
    g.fill();
  }
  g.fillStyle = PAL.teal;
  for (let y = 100; y < h - 80; y += 94) for (let x = 110; x < w - 80; x += 98) g.fillRect(x - 6, y - 6, 12, 12);
});

// the back wall from inside: sage paint, a skirting board, the window's view of the city with half-drawn blinds
const WALL_H = 0.36;
function backWallTex() {
  return canvasTex(1024, 260, (g, w, h) => {
    g.fillStyle = "#b9ccb2";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#a9825c";
    g.fillRect(0, h - 10, w, 10);
    const X = (x) => ((x + 0.71) / 1.42) * w, Y = (y) => (1 - y / WALL_H) * h;
    const x0 = X(0.36), x1 = X(0.66), y0 = Y(0.32), y1 = Y(0.13);
    const sky = g.createLinearGradient(0, y0, 0, y1);
    sky.addColorStop(0, "#9cc3d8");
    sky.addColorStop(1, "#f2d9b6");
    g.fillStyle = sky;
    g.fillRect(x0, y0, x1 - x0, y1 - y0);
    g.fillStyle = "#7f9aa6";
    [[0, 0.5], [0.12, 0.7], [0.2, 0.42], [0.42, 0.9], [0.47, 0.9], [0.6, 0.55], [0.74, 0.66], [0.86, 0.45]].forEach(([f, ht]) => {
      g.fillRect(x0 + f * (x1 - x0), y1 - ht * (y1 - y0) * 0.75, (x1 - x0) * 0.09, ht * (y1 - y0) * 0.75);
    });
    g.fillStyle = "#6c8794";
    g.fillRect(x0 + 0.445 * (x1 - x0), y1 - 0.9 * (y1 - y0) * 0.75 - 10, 3, 10); // a spire
    g.fillStyle = "#efe6d2"; // the blind, drawn down to just under halfway
    g.fillRect(x0, y0, x1 - x0, (y1 - y0) * 0.42);
    g.fillStyle = "rgba(120,100,80,0.35)";
    for (let y = y0 + 6; y < y0 + (y1 - y0) * 0.42; y += 6) g.fillRect(x0, y, x1 - x0, 1.5);
    g.fillStyle = "#f5f1e8"; // a light switch and a wall socket
    g.fillRect(X(-0.1) - 10, Y(0.17), 20, 28);
    g.fillRect(X(-0.32), Y(0.03), 22, 16);
  });
}
// the left wall: a terracotta accent wall with its skirting
const sideWallTex = () => canvasTex(256, 200, (g, w, h) => {
  g.fillStyle = "#c98a6b";
  g.fillRect(0, 0, w, h);
  g.fillStyle = "#a9825c";
  g.fillRect(0, h - 8, w, 8);
});

// the OCR monitor: the fields extracted from the receipt under the hood, one by one, then the LLM's category
function drawMonitor(t, k, n, q) {
  const g = t.image.getContext("2d"), w = t.image.width, h = t.image.height;
  g.fillStyle = "#0f1a22";
  g.fillRect(0, 0, w, h);
  g.fillStyle = "#4f86c6";
  g.fillRect(0, 0, w, 46);
  g.fillStyle = "#f4f8ff";
  g.font = `700 24px ${MONO}`;
  g.fillText("PaddleOCR · EXTRACT", 16, 31);
  if (k < 0) {
    g.fillStyle = "#9fb6c8";
    g.fillText("WAITING FOR RECEIPT", 16, 140);
  } else {
    const r = RECEIPTS[mod6(k)];
    [["MERCHANT", r.shop], ["DATE", r.date], ["AMOUNT", `RM ${fmt(r.rm)}.00`], ["CATEGORY", r.cat]].forEach(([label, v], i) => {
      const y = 92 + i * 52;
      g.font = `600 19px ${MONO}`;
      g.fillStyle = "#7d93a6";
      g.fillText(label, 16, y);
      if (i === 3 && n > 3) {
        g.fillStyle = INK[mod6(k)];
        g.fillRect(170, y - 28, 22 + v.length * 18, 38);
        g.font = `600 14px ${MONO}`;
        g.fillStyle = "#9fb6c8";
        g.fillText("LLM", 16, y + 18);
      }
      g.font = `700 30px ${MONO}`;
      g.fillStyle = n > i ? "#f2f6ff" : "#5d7385";
      g.fillText(n > i ? v : n === i ? "···" : "", 180, y);
    });
    g.fillStyle = "#22313c";
    g.fillRect(16, h - 26, w - 32, 12);
    g.fillStyle = "#6fb2ff";
    g.fillRect(16, h - 26, ((w - 32) * q) / 10, 12);
  }
  t.needsUpdate = true;
}

// the assistant's chat screen for receipt i (or the greeting)
function chatTex(i) {
  return canvasTex(512, 340, (g, w, h) => {
    g.fillStyle = "#f4f1ea";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#4f86c6";
    g.fillRect(0, 0, w, 50);
    g.fillStyle = "#f4f8ff";
    g.font = `700 26px ${SANS}`;
    g.fillText("MyTaxMate", 18, 34);
    g.font = `500 18px ${SANS}`;
    g.fillText("tax assistant", 160, 34);
    const bubble = (x, y, bw, bh, fill) => {
      g.fillStyle = fill;
      g.beginPath();
      g.roundRect(x, y, bw, bh, 16);
      g.fill();
    };
    if (i < 0) {
      bubble(16, 74, 440, 92, "#ffffff");
      g.fillStyle = "#2b2622";
      g.font = `600 24px ${SANS}`;
      g.fillText("Snap a receipt and I'll check", 32, 110);
      g.fillText("it against the Tax Act.", 32, 144);
      return;
    }
    const s = SAID[i], r = RECEIPTS[i];
    g.font = `600 24px ${SANS}`;
    const uw = g.measureText(s.user).width + 36;
    bubble(w - 16 - uw, 66, uw, 46, "#cfe0f3");
    g.fillStyle = "#1d2b3a";
    g.fillText(s.user, w - uw, 97);
    bubble(16, 128, 470, 104, r.relief ? "#4f86c6" : "#ffffff");
    g.fillStyle = r.relief ? "#f4f8ff" : "#2b2622";
    g.font = `700 25px ${SANS}`;
    g.fillText(s.bot[0], 34, 168);
    g.font = `500 22px ${SANS}`;
    g.fillText(s.bot[1], 34, 206);
    g.fillStyle = "#2b2622";
    g.font = `700 22px ${SANS}`;
    g.fillText(`Relief so far: RM ${fmt(s.so)}`, 18, h - 30);
    g.fillStyle = INK[i];
    g.fillRect(w - 170, h - 50, 150, 28);
    g.fillStyle = "#ffffff";
    g.font = `700 17px ${MONO}`;
    g.fillText(r.cat, w - 160, h - 30);
  });
}

// the column's scale, in thousands of ringgit, from the same height map as the fluid
const scaleTex = () => canvasTex(96, 512, (g, w, h) => {
  g.fillStyle = "#1d1915";
  g.fillRect(0, 0, w, h);
  g.fillStyle = "#e9c98f";
  g.font = `700 26px ${MONO}`;
  for (let v = 0; v <= 3000; v += 500) {
    const y = h - 12 - (v / CLAIMED) * (h - 24);
    g.fillRect(0, y - 1.5, v % 1000 ? 18 : 30, 3);
    if (!(v % 1000)) g.fillText(`${v / 1000}k`, 40, y + 9);
  }
});

// ---- parts ----
const Bolt = (p) => <mesh geometry={BOLT_G} material={STEEL} {...p} />;
const Led = ({ m, ...p }) => <mesh geometry={LED_G} material={m} {...p} />;

function Plant({ position, s = 1, pot = PAL.terracotta, refFn, tall }) {
  return (
    <group position={position} scale={s}>
      <Part position-y={0.025} material={mat(pot)} threshold={50}><cylinderGeometry args={[0.028, 0.021, 0.05, 18]} /></Part>
      <mesh position-y={0.049} material={mat("#5a4030")}><cylinderGeometry args={[0.025, 0.025, 0.003, 16]} /></mesh>
      <group ref={refFn} position-y={0.05}>
        {(tall ? [[0, 0.07, 0, 0.032], [0.02, 0.11, 0.01, 0.026], [-0.022, 0.09, -0.01, 0.028], [0.0, 0.14, -0.01, 0.022], [-0.01, 0.045, 0.02, 0.024]] : [[0, 0.03, 0, 0.026], [0.016, 0.045, 0.008, 0.018], [-0.014, 0.04, -0.006, 0.02]]).map(([x, y, z, r], i) => (
          <mesh key={i} position={[x, y, z]} scale={[1, 0.62, 1]} material={mat(i % 2 ? PAL.leaf2 : PAL.leaf)}><icosahedronGeometry args={[r, 1]} /></mesh>
        ))}
        {tall && <mesh position-y={0.05} material={mat("#5f7a45")}><cylinderGeometry args={[0.002, 0.003, 0.1, 6]} /></mesh>}
      </group>
    </group>
  );
}

// a cable laid along the floor and up into a machine
const cable = (pts) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(([x, y, z]) => new THREE.Vector3(x, y, z))), 32, 0.0026, 5);

export default function MyTaxMateLine({ running = true, speed = 1, asleep }) {
  const clock = useRef({ t: 0, k: [-2, -2, -2], shown: -1, said: -2, mon: "" });
  const slips = useRef([]), mats = useRef([]), tags = useRef([]), marks = useRef([]), belt = useRef(), rollers = useRef([]);
  const sheet = useRef(), sheetPlane = useRef(), bar = useRef(), monitor = useRef(), plunger = useRef(), ink = useRef(), carts = useRef([]);
  const arm = useRef(), rod = useRef(), books = useRef([]), flap = useRef(), fluid = useRef(), trayStack = useRef(), binStack = useRef();
  const person = useRef([]), walls = useRef([]), readout = useRef(), screen = useRef(), fan = useRef(), hands = useRef([]), plants = useRef([]);

  const tex = useMemo(() => ({
    receipts: RECEIPTS.map(receiptTexture),
    belt: beltTexture(),
    floor: floorTex(),
    rug: rugTex(),
    wall: backWallTex(),
    side: sideWallTex(),
    monitor: canvasTex(512, 320, () => {}),
    chat: [chatTex(-1), ...RECEIPTS.map((_, i) => chatTex(i))],
    scale: scaleTex(),
    // the column's readout, one texture per running total
    totals: RECEIPTS.reduce((a, r) => [...a, a[a.length - 1] + (r.relief ? r.rm : 0)], [0]).filter((v, i, a) => a.indexOf(v) === i)
      .map((v) => [v, signTexture([`RM ${fmt(v)}`], { w: 384, h: 128, font: `700 64px ${MONO}` })]),
    act: signTexture(["INCOME TAX ACT 1967"], { w: 768, h: 112, bg: "#1d1915", fg: "#e9c98f", font: `700 52px ${MONO}` }),
    vols: VOLUMES.map((v) => signTexture([v], { w: 256, h: 64, bg: "#4f86c6", fg: "#f4f8ff", font: `700 34px ${MONO}` })),
    ocr: signTexture(["PaddleOCR"], { w: 384, h: 112, bg: "#1d1915", fg: "#9fd0ff", font: `700 56px ${MONO}` }),
    llm: signTexture(["LLM · CATEGORY"], { w: 512, h: 96, bg: "#1d1915", fg: "#ffcf8a", font: `700 50px ${MONO}` }),
    rag: signTexture(["RAG CHECK"], { w: 384, h: 96, bg: "#1d1915", fg: "#9fe8b8", font: `700 52px ${MONO}` }),
    tray: signTexture(["RELIEF"], { w: 384, h: 128, bg: "#4f86c6", fg: "#f4f8ff", font: `700 64px ${MONO}` }),
    bin: signTexture(["NOT CLAIMABLE"], { w: 384, h: 112, font: `600 42px ${MONO}` }),
    clock: canvasTex(128, 128, (g) => {
      g.fillStyle = "#f7f3ea";
      g.beginPath();
      g.arc(64, 64, 62, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = "#2b2622";
      for (let i = 0; i < 12; i++) g.fillRect(64 + Math.sin((i * Math.PI) / 6) * 50 - 2, 64 - Math.cos((i * Math.PI) / 6) * 50 - 2, 4, i % 3 ? 4 : 9);
    }),
    print: canvasTex(128, 160, (g, w, h) => {
      g.fillStyle = "#f2ead8";
      g.fillRect(0, 0, w, h);
      g.fillStyle = PAL.ochre;
      g.beginPath();
      g.arc(46, 58, 30, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = PAL.teal;
      g.fillRect(56, 80, 52, 58);
      g.fillStyle = PAL.terracotta;
      g.fillRect(20, 104, 40, 34);
    }),
  }), []);

  const cables = useMemo(() => {
    const y = TOP + 0.003, strip = [-0.05, y, -0.43];
    return [
      cable([[STAGE.ocr, y, -0.03], [STAGE.ocr, y, -0.25], [-0.1, y, -0.38], strip]),
      cable([[STAGE.ocr - 0.02, y, -0.13], [-0.16, y, -0.34], [-0.07, y, -0.42]]),
      cable([[0, y, -0.035], [0.0, y, -0.3], [-0.03, y, -0.42]]),
      cable([[SHELF.x, y, ARM.z], [0.03, y, -0.13], [-0.01, y, -0.36], [-0.03, y, -0.43]]),
      // the data line from the OCR camera up to the monitor
      cable([[STAGE.ocr + 0.03, BELT.y + 0.15, BELT.z - 0.06], [STAGE.ocr + 0.05, BELT.y + 0.2, -0.06], [STAGE.ocr + 0.06, TOP + 0.27, -0.14]]),
    ];
  }, []);

  useFrame((state, dt) => {
    if (asleep?.current) return; // a still copy stands in for it (lib/centre/bake.js)
    const c = clock.current;
    const step = Math.min(dt, 0.05) * (running ? 1 : 0.35) * speed;
    c.t += step;
    const t = c.t;

    // cutaway: a wall whose outside faces the camera sinks to a dado, pivoting at the floor, and rises again
    walls.current.forEach((g, i) => {
      WN.set(...WALL_OUT[i]).transformDirection(g.matrixWorld);
      WP.setFromMatrixPosition(g.matrixWorld);
      const want = WN.dot(WD.subVectors(state.camera.position, WP)) > 0 ? 0.12 : 1;
      g.scale.y += (want - g.scale.y) * Math.min(1, Math.min(dt, 0.05) * 4);
    });

    // the belt runs at the receipts' own pace; the rollers turn with it
    belt.current.material.map.offset.x -= (step * PACE * BELT_REPEAT) / BELT_LEN;
    rollers.current.forEach((r) => (r.rotation.z -= (step * PACE) / r.userData.r));

    // three slips in flight; slip m carries receipts m, m+3, ... and changes its print when it takes the next one
    for (let m = 0; m < 3; m++) {
      const k = Math.floor((t - m * PERIOD) / (3 * PERIOD)) * 3 + m;
      const u = (t - k * PERIOD) / TRANSIT;
      const i = mod6(k), r = RECEIPTS[i];
      const slip = slips.current[m];
      slip.visible = k >= 0 && u >= 0 && u <= 1;
      if (k !== c.k[m]) {
        c.k[m] = k;
        mats.current[m].map = tex.receipts[i];
        mats.current[m].needsUpdate = true;
        tags.current[m].material = INKM[i];
        marks.current[m].material = r.relief ? OK_DOT : NO_DOT;
      }
      if (!slip.visible) continue;
      const v = place(V, u, !!r.relief);
      slip.position.copy(v);
      slip.rotation.z = u > 0.86 ? (u - 0.86) * 6 : 0;
      tags.current[m].visible = v.x > STAGE.stamp || u > 0.86;
      marks.current[m].visible = v.x > STAGE.rag + 0.04 || u > 0.86;
    }

    // stage 1, OCR: the scan line sweeps the receipt top to bottom; the monitor fills in field by field
    windowAt(t, STAGE.ocr - 0.06, STAGE.ocr + 0.1, W);
    const scanning = W.k >= 0 && W.p > 0 && W.p < 0.6;
    const s = Math.min(1, W.p / 0.6);
    if (scanning) {
      const rx = place(V, (t - W.k * PERIOD) / TRANSIT, true).x;
      const bz = BELT.z - RL / 2 + RL * s, h = 0.08, dz = bz - BELT.z;
      bar.current.position.set(rx - STAGE.ocr, 0.0045, dz);
      sheet.current.position.x = rx - STAGE.ocr;
      sheet.current.rotation.x = Math.atan2(-dz, h);
      sheetPlane.current.scale.y = Math.hypot(h, dz);
      sheetPlane.current.position.y = -Math.hypot(h, dz) / 2;
    }
    bar.current.visible = scanning;
    SCAN.opacity = scanning ? 0.42 : 0;
    LAMP_BAR.emissiveIntensity = scanning ? 1.4 : 0.2;
    LED.ocr.emissiveIntensity = scanning ? 1.8 : 0.15;
    const n = W.k < 0 ? 0 : W.p < 0.12 ? 0 : W.p < 0.3 ? 1 : W.p < 0.48 ? 2 : W.p < 0.85 ? 3 : 4;
    const q = Math.round(s * 10), key = `${W.k}|${n}|${q}`;
    if (key !== c.mon) {
      c.mon = key;
      drawMonitor(monitor.current.material.map, W.k, n, q);
    }

    // stage 2, the category stamp: inked in the category's colour, its cartridge dips, it presses the tag on
    windowAt(t, STAGE.stamp - 0.045, STAGE.stamp + 0.045, W);
    const press = W.k >= 0 ? bump(W.p, 0.5, 0.42) : 0;
    plunger.current.position.y = STAMP_UP - (STAMP_UP - STAMP_DOWN) * ss(0, 1, press * 1.4);
    if (W.k >= 0 && ink.current.material !== INKM[W.r]) ink.current.material = INKM[W.r];
    carts.current.forEach((m, i) => (m.position.y = -0.012 * (W.k >= 0 && i === W.r ? ss(0, 0.25, W.p) * (1 - ss(0.6, 0.9, W.p)) : 0)));
    LED.stamp.emissiveIntensity = press > 0.3 ? 1.8 : 0.15;

    // stage 3, the Act: the arm turns to the relief's volume, reaches in and draws it out; the lamp gives the verdict
    windowAt(t, STAGE.rag - 0.08, STAGE.rag + 0.08, W);
    const rr = RECEIPTS[W.r], active = W.k >= 0 && W.p > 0 && W.p < 1;
    const dx = rr.vol >= 0 ? VOLX[rr.vol] : 0, reachIn = Math.hypot(dx, SHELF.z + 0.04 - ARM.z) - 0.055;
    const back = 1 - ss(0.82, 1, W.p);
    const ext = active ? (reachIn * ss(0.1, 0.3, W.p) * (rr.vol >= 0 ? 1 : 0.45) - (rr.vol >= 0 ? 0.03 * ss(0.35, 0.55, W.p) : 0)) * back : 0;
    const aim = active ? -Math.atan2(dx, -(SHELF.z + 0.04 - ARM.z)) : 0;
    arm.current.rotation.y += (aim - arm.current.rotation.y) * Math.min(1, step * 6);
    rod.current.position.z = -0.055 - Math.max(0, ext);
    books.current.forEach((b, i) => {
      const out = active && rr.vol === i ? 0.03 * ss(0.35, 0.55, W.p) * back : 0;
      b.position.z = out;
      const want = out > 0.004 ? BLUE_HI : BLUE;
      if (b.material !== want) b.material = want;
    });
    const verdict = active && W.p > 0.5;
    LED.ok.emissiveIntensity = verdict && rr.relief ? 2 : 0.15;
    LED.no.emissiveIntensity = verdict && !rr.relief ? 2 : 0.15;

    // the flap tips towards the tray for a relief, towards the bin for the rest
    windowAt(t, BELT.x1 - 0.2, BELT.x1, W);
    const tip = W.k < 0 ? 0 : RECEIPTS[W.r].relief ? 0.42 : -0.42;
    flap.current.rotation.x += (tip - flap.current.rotation.x) * Math.min(1, step * 8);
    LED.flap.emissiveIntensity = W.k >= 0 && RECEIPTS[W.r].relief ? 1.6 : 0.15;

    // what has landed in this pass: the stacks and the column empty as the first receipt of the next pass lands
    const tl = t < TRANSIT ? -1 : (t - TRANSIT) % CYCLE;
    let landed = 0, claimed = 0, inTray = 0;
    for (let k = 0; k < RECEIPTS.length; k++) if (tl >= k * PERIOD) {
      landed++;
      if (RECEIPTS[k].relief) {
        claimed += RECEIPTS[k].rm;
        inTray++;
      }
    }
    trayStack.current.scale.y = Math.max(0.01, inTray);
    binStack.current.scale.y = Math.max(0.01, landed - inTray);
    fluid.current.scale.y = Math.max(0.01, claimed / CLAIMED);
    fluid.current.position.y = TOP + 0.03 + (COL_H / 2) * (claimed / CLAIMED);
    if (claimed !== c.shown) {
      c.shown = claimed;
      const m = readout.current.material, t = tex.totals.find(([v]) => v === claimed)[1];
      m.map = m.emissiveMap = t; // both layers, or the old total glows through
    }

    // the assistant answers once a receipt has been checked against the Act
    const kc = Math.floor((t - tAt(STAGE.rag + 0.08)) / PERIOD);
    const say = kc < 0 ? 0 : mod6(kc) + 1;
    if (say !== c.said) {
      c.said = say;
      setMap(screen.current.material, tex.chat[say]);
      screen.current.material.emissiveMap = tex.chat[say];
    }
    LED.chat.emissiveIntensity = kc < 0 ? 0.15 : 0.2 + 1.8 * (1 - ss(0, 0.7, t - kc * PERIOD - tAt(STAGE.rag + 0.08)));

    // the freelancer, seated, reaches into the shoebox as each receipt leaves it; the room's slow life
    const p = person.current[0];
    const reach = bump(((t + 0.35) % PERIOD) / PERIOD, 0.12, 0.14);
    p.legL.rotation.x = p.legR.rotation.x = -Math.PI / 2;
    p.armR.rotation.x = -0.9 - 0.6 * reach;
    p.armR.rotation.z = 0.25 * reach;
    p.armL.rotation.x = -1.05 + 0.05 * Math.sin(t * 5);
    fan.current.rotation.z += step * 14;
    hands.current[0].rotation.z = -t * 0.5;
    hands.current[1].rotation.z = -t * 0.04;
    plants.current.forEach((pl, i) => (pl.rotation.z = 0.04 * Math.sin(t * 0.7 + i * 1.7)));
  });

  const H = BELT.y - TOP; // belt height above the floor
  return (
    <group>
      <Part position-y={0.03} material={MAT.wood}><boxGeometry args={[1.42, 0.06, 0.96]} /></Part>
      <mesh position-y={TOP + 0.001} rotation-x={-Math.PI / 2}><planeGeometry args={[1.4, 0.94]} /><meshStandardMaterial map={tex.floor} roughness={0.7} /></mesh>
      <mesh position={[-0.5, TOP + 0.0022, 0.1]} rotation-x={-Math.PI / 2}><planeGeometry args={[0.38, 0.44]} /><meshStandardMaterial map={tex.rug} roughness={0.95} /></mesh>

      {/* ---- the room: a sage back wall with the window, a terracotta side wall with shelving; each wall
           (and what hangs on it) drops to a dado when the turntable brings its outside round to the viewer ---- */}
      <group ref={(el) => el && (walls.current[0] = el)} position={[0, TOP, -0.47]}>
      <group position={[0, -TOP, 0.47]}>
      <Part position={[0, TOP + WALL_H / 2, -0.474]} material={CREAM}><boxGeometry args={[1.42, WALL_H, 0.012]} /></Part>
      <mesh position={[0, TOP + WALL_H / 2, -0.4676]}><planeGeometry args={[1.42, WALL_H]} /><meshStandardMaterial map={tex.wall} roughness={0.85} /></mesh>
      {/* the window: frame, mullion, sill, the blind's headrail, bottom bar and cord, two pots on the sill */}
      <group position={[0.51, TOP, -0.462]}>
        {[[0, 0.325, 0.32, 0.012], [0, 0.125, 0.32, 0.012], [-0.154, 0.225, 0.012, 0.2], [0.154, 0.225, 0.012, 0.2], [0, 0.225, 0.008, 0.19]].map(([x, y, w, h], i) => (
          <Part key={i} position={[x, y, 0.002]} material={mat("#f5f1e8", 0.6)}><boxGeometry args={[w, h, 0.008]} /></Part>
        ))}
        <Part position={[0, 0.116, 0.016]} material={mat("#f5f1e8", 0.6)}><boxGeometry args={[0.34, 0.008, 0.036]} /></Part>
        <Part position={[0, 0.322, 0.012]} material={mat("#e8dfcc")}><boxGeometry args={[0.31, 0.012, 0.014]} /></Part>
        <Part position={[0, 0.24, 0.01]} material={mat("#e8dfcc")}><boxGeometry args={[0.3, 0.005, 0.008]} /></Part>
        <mesh position={[0.135, 0.22, 0.014]} material={mat("#d8cbb0")}><cylinderGeometry args={[0.0012, 0.0012, 0.1, 4]} /></mesh>
        <Plant position={[-0.09, 0.12, 0.018]} s={0.45} pot={PAL.teal} />
        <Plant position={[0.08, 0.12, 0.018]} s={0.4} pot={PAL.ochre} />
      </group>
      {/* the wall clock and a framed print */}
      <group position={[0.0, TOP + 0.29, -0.465]}>
        <Part material={mat(PAL.slate)} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.036, 0.036, 0.008, 28]} /></Part>
        <mesh position-z={0.0045}><circleGeometry args={[0.032, 28]} /><meshStandardMaterial map={tex.clock} /></mesh>
        <group ref={(el) => el && (hands.current[0] = el)} position-z={0.006}><mesh position-y={0.012} material={MAT.dark}><boxGeometry args={[0.002, 0.026, 0.001]} /></mesh></group>
        <group ref={(el) => el && (hands.current[1] = el)} position-z={0.0065}><mesh position-y={0.008} material={MAT.dark}><boxGeometry args={[0.003, 0.018, 0.001]} /></mesh></group>
      </group>
      <group position={[-0.47, TOP + 0.27, -0.464]}>
        <Part material={MAT.wood}><boxGeometry args={[0.09, 0.11, 0.006]} /></Part>
        <mesh position-z={0.0032}><planeGeometry args={[0.076, 0.096]} /><meshStandardMaterial map={tex.print} /></mesh>
      </group>
      {/* outside the back wall: the air-con compressor on its brackets, its pipes, the drainpipe */}
      <group position={[0.2, TOP, -0.48]}>
        <Part position={[0, 0.07, -0.03]} material={mat("#e9e4da")}><boxGeometry args={[0.16, 0.1, 0.05]} /></Part>
        <mesh position={[-0.025, 0.07, -0.0555]} rotation-x={Math.PI / 2} material={MAT.dark}><cylinderGeometry args={[0.035, 0.035, 0.002, 24]} /></mesh>
        {[-0.05, 0.05].map((x) => <Part key={x} position={[x, 0.016, -0.03]} material={mat(PAL.slate)}><boxGeometry args={[0.008, 0.008, 0.05]} /></Part>)}
        <mesh position={[0.07, 0.17, -0.01]} material={STEEL}><cylinderGeometry args={[0.003, 0.003, 0.15, 6]} /></mesh>
        <mesh position={[-0.5, 0.17, -0.012]} material={mat(PAL.slate)}><cylinderGeometry args={[0.007, 0.007, 0.34, 10]} /></mesh>
      </group>
      </group>
      </group>
      <group ref={(el) => el && (walls.current[1] = el)} position={[-0.704, TOP, -0.3]}>
        <group position={[0.704, -TOP, 0.3]}>
          <Part position={[-0.704, TOP + 0.15, -0.3]} material={CREAM}><boxGeometry args={[0.012, 0.3, 0.36]} /></Part>
          <mesh position={[-0.6976, TOP + 0.15, -0.3]} rotation-y={Math.PI / 2}><planeGeometry args={[0.36, 0.3]} /><meshStandardMaterial map={tex.side} roughness={0.85} /></mesh>
        </group>
      </group>
      {/* shelving on the side wall: binders by year, box files, a trailing plant */}
      <group position={[-0.665, TOP, -0.29]}>
        {[-0.13, 0.13].map((z) => <Part key={z} position={[0, 0.13, z]} material={MAT.wood}><boxGeometry args={[0.06, 0.26, 0.01]} /></Part>)}
        {[0.06, 0.14, 0.22].map((y) => <Part key={y} position-y={y} material={MAT.wood}><boxGeometry args={[0.06, 0.008, 0.27]} /></Part>)}
        {[PAL.navy, PAL.ochre, PAL.teal, PAL.brick, PAL.sage, PAL.rose].map((col, i) => (
          <Part key={col} position={[0.002, 0.1, -0.1 + i * 0.022]} material={mat(col)}><boxGeometry args={[0.048, 0.07, 0.018]} /></Part>
        ))}
        {[PAL.cream, PAL.mint, PAL.terracotta].map((col, i) => (
          <Part key={col} position={[0, 0.178, -0.1 + i * 0.04]} material={mat(col)}><boxGeometry args={[0.05, 0.068, 0.036]} /></Part>
        ))}
        <Plant position={[0, 0.226, 0.07]} s={0.5} pot={PAL.cream} refFn={(el) => el && (plants.current[0] = el)} />
        <Plant position={[0, 0.064, 0.09]} s={0.4} pot={PAL.slate} />
      </group>
      {/* the filing cabinet for the year's claims */}
      <group position={[-0.46, TOP, -0.39]}>
        <Part position-y={0.085} material={mat(PAL.sage)}><boxGeometry args={[0.13, 0.17, 0.11]} /></Part>
        {[0.04, 0.12].map((y) => (
          <group key={y} position={[0, y, 0.056]}>
            <Part material={mat("#9dbb98")}><boxGeometry args={[0.118, 0.07, 0.004]} /></Part>
            <Part position={[0, 0.014, 0.004]} material={MAT.brass}><boxGeometry args={[0.04, 0.006, 0.006]} /></Part>
            <mesh position={[0, -0.012, 0.0025]} material={PAPER}><planeGeometry args={[0.035, 0.016]} /></mesh>
          </group>
        ))}
      </group>
      <Plant position={[0.63, TOP, -0.38]} s={1.15} pot={PAL.terracotta} tall refFn={(el) => el && (plants.current[1] = el)} />

      {/* ---- the freelancer's desk: shoebox of receipts, laptop, lamp, fan, mug, pens; the chair ---- */}
      <group position={[-0.52, TOP, 0.12]}>
        <Part position-y={0.075} material={MAT.wood}><boxGeometry args={[0.3, 0.01, 0.17]} /></Part>
        {[[0.14, -0.075], [0.14, 0.075]].map(([x, z]) => (
          <Part key={`${x}${z}`} position={[x, 0.035, z]} material={mat(PAL.slate)}><boxGeometry args={[0.01, 0.07, 0.01]} /></Part>
        ))}
        <Part position={[-0.11, 0.035, 0]} material={mat(PAL.cream)}><boxGeometry args={[0.07, 0.07, 0.16]} /></Part>
        {[0.018, 0.05].map((y) => <Part key={y} position={[-0.11, y, 0.081]} material={MAT.brass}><boxGeometry args={[0.03, 0.004, 0.004]} /></Part>)}
        {/* the shoebox, lid propped behind it, receipts standing in it */}
        <group position={[0.08, 0.08, -0.03]}>
          <Part position-y={0.017} material={mat(PAL.rose)}><boxGeometry args={[0.085, 0.034, 0.06]} /></Part>
          <mesh position-y={0.0345} material={MAT.dark}><boxGeometry args={[0.077, 0.001, 0.052]} /></mesh>
          <Part position={[0, 0.03, -0.036]} rotation-x={-0.35} material={mat("#c88f8b")}><boxGeometry args={[0.089, 0.06, 0.004]} /></Part>
          {[-0.016, 0, 0.016].map((z) => <mesh key={z} position={[0, 0.042, z]} rotation-x={-0.22} material={PAPER}><boxGeometry args={[0.06, 0.03, 0.001]} /></mesh>)}
        </group>
        {/* the laptop faces the freelancer */}
        <group position={[-0.03, 0.08, 0.0]}>
          <Part position-y={0.002} material={mat("#c9c4bc", 0.4)}><boxGeometry args={[0.09, 0.004, 0.06]} /></Part>
          <group position={[0, 0.004, 0.03]} rotation-x={0.3}>
            <Part position-y={0.03} material={mat("#c9c4bc", 0.4)}><boxGeometry args={[0.09, 0.06, 0.003]} /></Part>
            <mesh position={[0, 0.03, 0.0016]} material={BLUE}><circleGeometry args={[0.008, 16]} /></mesh>
          </group>
        </group>
        {/* the lamp, the desk fan (it is KL), a mug and a pen cup */}
        <group position={[-0.12, 0.08, 0.05]}>
          <Part position-y={0.004} material={MAT.brass}><cylinderGeometry args={[0.014, 0.016, 0.008, 18]} /></Part>
          <Part position={[0.008, 0.035, 0]} rotation-z={-0.3} material={MAT.brass}><cylinderGeometry args={[0.0025, 0.0025, 0.065, 8]} /></Part>
          <Part position={[0.03, 0.066, 0]} rotation-z={1.0} material={mat(PAL.ochre)}><coneGeometry args={[0.016, 0.026, 18, 1, true]} /></Part>
        </group>
        <group position={[-0.12, 0.08, -0.05]}>
          <Part position-y={0.003} material={mat(PAL.mint)}><cylinderGeometry args={[0.014, 0.016, 0.006, 16]} /></Part>
          <Part position-y={0.02} material={mat(PAL.mint)}><cylinderGeometry args={[0.003, 0.003, 0.03, 8]} /></Part>
          <group position-y={0.042} rotation-y={0.4}>
            <Part material={mat(PAL.mint)} rotation-x={Math.PI / 2} threshold={60}><torusGeometry args={[0.02, 0.0015, 6, 24]} /></Part>
            <group ref={fan}>
              {[0, 1, 2].map((k) => <mesh key={k} rotation-z={(k * Math.PI * 2) / 3} position-z={0.002} material={CREAM}><boxGeometry args={[0.008, 0.034, 0.001]} /></mesh>)}
            </group>
          </group>
        </group>
        <Part position={[0.04, 0.093, 0.06]} material={mat(PAL.teal)}><cylinderGeometry args={[0.009, 0.008, 0.024, 14]} /></Part>
        <Part position={[0.11, 0.092, 0.06]} material={mat(PAL.terracotta)}><cylinderGeometry args={[0.008, 0.008, 0.022, 12]} /></Part>
        {[-0.003, 0.003].map((x) => <mesh key={x} position={[0.11 + x, 0.108, 0.06]} rotation-z={x * 40} material={mat(x < 0 ? PAL.navy : PAL.brick)}><cylinderGeometry args={[0.0012, 0.0012, 0.024, 5]} /></mesh>)}
      </group>
      <group position={[-0.53, TOP, -0.005]}>
        <Part position-y={0.022} material={STEEL}><cylinderGeometry args={[0.004, 0.004, 0.036, 8]} /></Part>
        {[0, 1, 2, 3, 4].map((k) => <mesh key={k} position={[Math.sin(k * 1.257) * 0.02, 0.004, Math.cos(k * 1.257) * 0.02]} rotation-y={k * 1.257} material={RUBBER}><boxGeometry args={[0.004, 0.004, 0.04]} /></mesh>)}
        <Part position-y={0.042} material={mat(PAL.navy)}><boxGeometry args={[0.07, 0.01, 0.065]} /></Part>
        <Part position={[0, 0.09, -0.036]} rotation-x={-0.1} material={mat(PAL.navy)}><boxGeometry args={[0.07, 0.08, 0.01]} /></Part>
        <group position-y={-0.004} scale={0.8}>
          <Mannequin rigs={person} material={mat(PAL.ochre)} />
        </group>
      </group>
      <group position={[-0.66, TOP, 0.4]}>
        <Part position-y={0.004} material={MAT.dark}><cylinderGeometry args={[0.022, 0.024, 0.008, 18]} /></Part>
        <Part position-y={0.13} material={MAT.brass}><cylinderGeometry args={[0.0028, 0.0028, 0.25, 8]} /></Part>
        <Part position-y={0.265} material={mat(PAL.cream)} threshold={50}><cylinderGeometry args={[0.022, 0.034, 0.04, 20, 1, true]} /></Part>
      </group>
      <Plant position={[-0.4, TOP, 0.4]} s={0.9} pot={PAL.navy} tall refFn={(el) => el && (plants.current[2] = el)} />

      {/* ---- the belt: guarded side rails, bolts, legs on feet, idler rollers, the drive motor, the running surface ---- */}
      <group>
        {[-1, 1].map((s) => (
          <group key={s}>
            <Part position={[0, BELT.y + 0.004, BELT.z + s * (BELT.w / 2 + 0.006)]} material={mat(PAL.ochre)}><boxGeometry args={[SPAN + 0.07, 0.03, 0.008]} /></Part>
            {Array.from({ length: 8 }, (_, i) => (
              <Bolt key={i} position={[BELT.x0 - 0.01 + i * 0.1, BELT.y + 0.004, BELT.z + s * (BELT.w / 2 + 0.0115)]} rotation-x={Math.PI / 2} />
            ))}
          </group>
        ))}
        {[BELT.x0 - 0.02, BELT.x1 + 0.02, ...[-0.24, -0.12, 0.0, 0.12, 0.24]].map((x, i) => (
          <group key={x} position={[x, BELT.y - (i < 2 ? 0.012 : 0.016), BELT.z]}>
            <group ref={(el) => el && (rollers.current[i] = el) && (el.userData.r = i < 2 ? 0.012 : 0.006)}>
              <mesh rotation-x={Math.PI / 2} material={STEEL}><cylinderGeometry args={[i < 2 ? 0.012 : 0.006, i < 2 ? 0.012 : 0.006, BELT.w + 0.004, 14]} /></mesh>
              {i < 2 && <mesh position-x={0.006} rotation-x={Math.PI / 2} material={MAT.dark}><boxGeometry args={[0.003, 0.002, BELT.w + 0.006]} /></mesh>}
            </group>
          </group>
        ))}
        {[BELT.x0 + 0.02, 0.07, BELT.x1 - 0.02].flatMap((x) => [-1, 1].map((s) => (
          <group key={`${x}${s}`} position={[x, TOP, BELT.z + s * (BELT.w / 2 + 0.012)]}>
            <Part position-y={H / 2} material={mat(PAL.slate)}><boxGeometry args={[0.012, H - 0.01, 0.012]} /></Part>
            <Part position-y={0.003} material={RUBBER}><boxGeometry args={[0.026, 0.006, 0.022]} /></Part>
          </group>
        )))}
        {[BELT.x0 + 0.02, 0.07, BELT.x1 - 0.02].map((x) => (
          <Part key={x} position={[x, TOP + H * 0.35, BELT.z]} material={mat(PAL.slate)}><boxGeometry args={[0.008, 0.008, BELT.w + 0.03]} /></Part>
        ))}
        {/* the drive motor under the infeed, its pulley and belt up to the roller */}
        <group position={[BELT.x0 + 0.05, TOP + 0.04, BELT.z - 0.035]}>
          <Part rotation-x={Math.PI / 2} material={mat(PAL.teal)}><cylinderGeometry args={[0.022, 0.022, 0.05, 18]} /></Part>
          {[-1, 1].map((s) => <Part key={s} position={[0, -0.027, s * 0.018]} material={mat(PAL.slate)}><boxGeometry args={[0.04, 0.012, 0.008]} /></Part>)}
          <mesh position={[0, 0, 0.027]} rotation-x={Math.PI / 2} material={STEEL}><cylinderGeometry args={[0.01, 0.01, 0.006, 14]} /></mesh>
          <mesh position={[-0.035, 0.035, 0.03]} rotation-z={0.85} material={RUBBER}><boxGeometry args={[0.003, 0.1, 0.003]} /></mesh>
          <Led m={LED.pwr} position={[0.018, 0.012, 0.02]} />
        </group>
        <mesh ref={belt} position={[0, BELT.y, BELT.z]} rotation-x={-Math.PI / 2}>
          <planeGeometry args={[BELT_LEN, BELT.w]} />
          <meshStandardMaterial map={tex.belt} roughness={0.8} />
        </mesh>
        <mesh position={[0, BELT.y - 0.025, BELT.z]} rotation-x={Math.PI / 2} material={RUBBER}><planeGeometry args={[BELT_LEN, BELT.w]} /></mesh>
      </group>

      {/* ---- stage 1: the OCR hood, a camera over the belt with light bars; its scan line and light sheet ---- */}
      <group position={[STAGE.ocr, BELT.y, BELT.z]}>
        {[-1, 1].map((s) => (
          <group key={s} position-z={s * 0.105}>
            <Part position-y={0.005} material={CREAM}><boxGeometry args={[0.06, 0.25, 0.03]} /></Part>
            <Part position={[0, 0.03, s * 0.0155]} material={mat(PAL.teal)}><boxGeometry args={[0.044, 0.12, 0.002]} /></Part>
            {[0, 1, 2, 3].map((k) => <mesh key={k} position={[0, 0.07 - k * 0.012, s * 0.0168]} material={MAT.dark}><boxGeometry args={[0.03, 0.003, 0.001]} /></mesh>)}
            {[-1, 1].map((sx) => <Bolt key={sx} position={[sx * 0.024, -0.112, s * 0.016]} rotation-x={Math.PI / 2} />)}
            {s > 0 && <Led m={LED.ocr} position={[-0.012, 0.005, 0.017]} />}
            {s > 0 && <Led m={LED.pwr} position={[0.012, 0.005, 0.017]} />}
          </group>
        ))}
        <Part position-y={0.145} material={mat(PAL.teal)}><boxGeometry args={[0.09, 0.04, 0.25]} /></Part>
        <Part position-y={0.168} material={CREAM}><boxGeometry args={[0.07, 0.008, 0.2]} /></Part>
        <mesh position={[0, 0.145, 0.1255]}><planeGeometry args={[0.08, 0.026]} /><meshStandardMaterial map={tex.ocr} emissive="#ffffff" emissiveMap={tex.ocr} emissiveIntensity={0.3} /></mesh>
        {[-1, 1].map((sx) => <mesh key={sx} position={[sx * 0.032, 0.124, 0]} material={LAMP_BAR}><boxGeometry args={[0.008, 0.004, 0.18]} /></mesh>)}
        <Part position-y={0.112} material={MAT.dark}><boxGeometry args={[0.036, 0.024, 0.036]} /></Part>
        <Part position-y={0.093} material={MAT.dark}><cylinderGeometry args={[0.012, 0.014, 0.016, 18]} /></Part>
        <mesh position-y={0.0848} rotation-x={Math.PI / 2} material={mat("#6fa8d6", 0.1, { metalness: 0.5 })}><circleGeometry args={[0.009, 18]} /></mesh>
        <group ref={sheet} position-y={0.0845}>
          <mesh ref={sheetPlane} material={SCAN}><planeGeometry args={[RW, 1]} /></mesh>
        </group>
        <mesh ref={bar} material={SCAN_BAR} visible={false}><boxGeometry args={[RW + 0.008, 0.002, 0.004]} /></mesh>
      </group>
      {/* the monitor beside the hood: what the OCR pulled off the receipt, field by field */}
      <group position={[STAGE.ocr, TOP, -0.14]}>
        <Part position-y={0.004} material={MAT.dark}><boxGeometry args={[0.07, 0.008, 0.05]} /></Part>
        <Part position-y={0.12} material={mat(PAL.slate)}><boxGeometry args={[0.014, 0.23, 0.012]} /></Part>
        <group position-y={0.3} rotation-x={0.08}>
          <Part material={MAT.dark}><boxGeometry args={[0.24, 0.155, 0.014]} /></Part>
          <mesh ref={monitor} position-z={0.0075}><planeGeometry args={[0.226, 0.141]} /><meshStandardMaterial map={tex.monitor} emissive="#ffffff" emissiveMap={tex.monitor} emissiveIntensity={0.45} /></mesh>
          <Led m={LED.ocr} position={[0.11, -0.072, 0.008]} />
        </group>
      </group>

      {/* ---- stage 2: the category stamp: gantry, air cylinder, plunger, ink pad, the six-colour tag cartridge ---- */}
      <group position={[STAGE.stamp, BELT.y, BELT.z]}>
        {[-1, 1].map((s) => (
          <group key={s} position-z={s * 0.1}>
            <Part position-y={0.015} material={mat(PAL.ochre)}><boxGeometry args={[0.02, 0.27, 0.02]} /></Part>
            <Part position-y={-0.117} material={mat(PAL.slate)}><boxGeometry args={[0.04, 0.006, 0.036]} /></Part>
            {[-1, 1].map((sx) => <Bolt key={sx} position={[sx * 0.014, -0.113, 0.012]} />)}
          </group>
        ))}
        <Part position-y={0.16} material={mat(PAL.slate)}><boxGeometry args={[0.045, 0.025, 0.23]} /></Part>
        <Part position-y={0.2} material={MAT.brass}><cylinderGeometry args={[0.014, 0.014, 0.055, 16]} /></Part>
        <Part position-y={0.23} material={MAT.dark}><cylinderGeometry args={[0.016, 0.016, 0.006, 16]} /></Part>
        <mesh position={[0, 0.16, 0.1155]}><planeGeometry args={[0.044, 0.009]} /><meshStandardMaterial map={tex.llm} /></mesh>
        <Led m={LED.stamp} position={[0.012, 0.1, 0.111]} />
        <group ref={plunger} position-y={STAMP_UP}>
          <mesh position-y={0.08} material={STEEL}><cylinderGeometry args={[0.004, 0.004, 0.14, 8]} /></mesh>
          <Part position-y={0.0} material={MAT.wood}><boxGeometry args={[0.05, 0.02, 0.075]} /></Part>
          <Part position-y={-0.013} ref={ink} material={INKM[0]}><boxGeometry args={[0.046, 0.005, 0.07]} /></Part>
        </group>
        {/* the cartridge on the gantry's face: one stack of tags per category, the chosen one dips */}
        <Part position={[0.033, 0.16, 0]} material={MAT.dark}><boxGeometry args={[0.004, 0.006, 0.16]} /></Part>
        {INK.map((hex, i) => (
          <group key={hex} position={[0.036, 0.14, -0.065 + i * 0.026]}>
            <group ref={(el) => el && (carts.current[i] = el)}>
              <Part material={INKM[i]}><boxGeometry args={[0.01, 0.03, 0.018]} /></Part>
            </group>
          </group>
        ))}
      </group>

      {/* ---- stage 3: the Income Tax Act 1967 on its shelves, and the arm that draws the volume a receipt needs ---- */}
      <group position={[SHELF.x, TOP, SHELF.z]}>
        <Part position={[0, 0.15, -0.036]} material={mat(PAL.cream)}><boxGeometry args={[0.26, 0.3, 0.008]} /></Part>
        {[-1, 1].map((sx) => <Part key={sx} position={[sx * 0.126, 0.15, 0]} material={MAT.wood}><boxGeometry args={[0.008, 0.3, 0.08]} /></Part>)}
        {[0.004, 0.1, 0.19, 0.296].map((y) => <Part key={y} position={[0, y, 0.002]} material={MAT.wood}><boxGeometry args={[0.26, 0.008, 0.078]} /></Part>)}
        {[0.008, 0.104].flatMap((y, row) => Array.from({ length: 9 }, (_, i) => {
          const h = 0.06 + ((i * 7 + row * 3) % 5) * 0.006;
          return (
            <Part key={`${row}${i}`} position={[-0.104 + i * 0.026, y + h / 2, 0]} material={mat([PAL.brick, PAL.navy, PAL.oak, PAL.sage, PAL.slate, PAL.teal][(i + row * 2) % 6])}>
              <boxGeometry args={[0.022, h, 0.06]} />
            </Part>
          );
        }))}
        {Array.from({ length: 9 }, (_, i) => i).filter((i) => i % 2 || i === 0 || i === 8).map((i) => (
          <Part key={i} position={[-0.104 + i * 0.026, 0.194 + 0.035, 0]} material={mat(i % 4 === 1 ? PAL.brick : PAL.cream)}><boxGeometry args={[0.022, 0.07, 0.06]} /></Part>
        ))}
        {VOLX.map((x, i) => (
          <group key={x} position={[x, 0.194 + 0.035, 0]}>
            <Part ref={(el) => el && (books.current[i] = el)} material={BLUE}><boxGeometry args={[0.024, 0.07, 0.06]} /></Part>
          </group>
        ))}
        {VOLX.map((x, i) => (
          <mesh key={x} position={[x, 0.19, 0.0415]}><planeGeometry args={[0.05, 0.0125]} /><meshStandardMaterial map={tex.vols[i]} /></mesh>
        ))}
        <mesh position={[0, 0.322, 0.02]} rotation-x={-0.2}><planeGeometry args={[0.24, 0.035]} /><meshStandardMaterial map={tex.act} /></mesh>
        {[-0.1, 0.1].map((x) => <Part key={x} position={[x, 0.31, 0.016]} material={MAT.brass}><boxGeometry args={[0.004, 0.024, 0.004]} /></Part>)}
      </group>
      {/* the arm on its post: base, verdict lamps, shoulder, sleeve, telescoping rod, gripper */}
      <group position={[SHELF.x, TOP, ARM.z]}>
        <Part position-y={0.008} material={mat(PAL.slate)}><cylinderGeometry args={[0.026, 0.03, 0.016, 22]} /></Part>
        {[0, 1, 2, 3].map((k) => <Bolt key={k} position={[Math.sin(k * 1.57 + 0.78) * 0.022, 0.0175, Math.cos(k * 1.57 + 0.78) * 0.022]} />)}
        <Part position-y={0.12} material={STEEL}><cylinderGeometry args={[0.007, 0.007, 0.22, 12]} /></Part>
        <group position={[0, 0.13, 0.012]}>
          <Part material={MAT.dark}><boxGeometry args={[0.05, 0.03, 0.012]} /></Part>
          <Led m={LED.ok} position={[-0.012, 0.004, 0.007]} scale={1.4} />
          <Led m={LED.no} position={[0.012, 0.004, 0.007]} scale={1.4} />
          <mesh position={[0, -0.009, 0.0062]}><planeGeometry args={[0.044, 0.009]} /><meshStandardMaterial map={tex.rag} /></mesh>
        </group>
        <group ref={arm} position-y={ARM.y}>
          <Part material={mat(PAL.teal)}><sphereGeometry args={[0.013, 16, 12]} /></Part>
          <Part position-z={-0.03} rotation-x={Math.PI / 2} material={mat(PAL.teal)}><cylinderGeometry args={[0.008, 0.008, 0.05, 12]} /></Part>
          <group ref={rod} position-z={-0.055}>
            <mesh position-z={0.02} rotation-x={Math.PI / 2} material={STEEL}><cylinderGeometry args={[0.0045, 0.0045, 0.05, 10]} /></mesh>
            <Part material={MAT.dark}><boxGeometry args={[0.024, 0.01, 0.008]} /></Part>
            {[-1, 1].map((s) => <Part key={s} position={[s * 0.01, 0, -0.01]} material={MAT.brass}><boxGeometry args={[0.003, 0.012, 0.016]} /></Part>)}
          </group>
        </group>
      </group>

      {/* ---- the flap at the belt's end, the relief tray and the bin ---- */}
      <group position={[BELT.x1 + 0.065, BELT.y - 0.035, BELT.z]}>
        <Part position-y={-(H - 0.035) / 2} material={mat(PAL.slate)}><boxGeometry args={[0.016, H - 0.035, 0.016]} /></Part>
        <Part position-y={-(H - 0.035) + 0.003} material={RUBBER}><boxGeometry args={[0.04, 0.006, 0.04]} /></Part>
        <Part rotation-z={Math.PI / 2} material={mat(PAL.ochre)}><cylinderGeometry args={[0.011, 0.011, 0.03, 14]} /></Part>
        <mesh position={[0.02, -0.04, 0.0]} rotation-z={0.5} material={MAT.brass}><cylinderGeometry args={[0.004, 0.004, 0.05, 8]} /></mesh>
        <Led m={LED.flap} position={[0.0, -0.03, 0.01]} />
        <group ref={flap}>
          <Part position-y={0.006} material={BLUE}><boxGeometry args={[0.09, 0.004, 0.16]} /></Part>
          {[-1, 1].map((s) => <Part key={s} position={[s * 0.043, 0.014, 0]} material={mat("#3f6ea6")}><boxGeometry args={[0.004, 0.012, 0.16]} /></Part>)}
        </group>
      </group>
      <group position={[TRAY.x, TOP, TRAY.z]}>
        <Part position-y={0.008} material={mat("#dfe8f2")}><boxGeometry args={[0.15, 0.016, 0.13]} /></Part>
        {[-1, 1].map((s) => <Part key={s} position={[s * 0.072, 0.028, 0]} material={mat("#dfe8f2")}><boxGeometry args={[0.006, 0.026, 0.13]} /></Part>)}
        <Part position={[0, 0.028, -0.062]} material={mat("#dfe8f2")}><boxGeometry args={[0.15, 0.026, 0.006]} /></Part>
        <mesh ref={trayStack} position-y={0.0165} material={PAPER} scale-y={0.01}><boxGeometry args={[RW, 0.004, RL]} /></mesh>
        <mesh position={[0, 0.03, 0.0655]}><planeGeometry args={[0.12, 0.038]} /><meshStandardMaterial map={tex.tray} emissive="#4f86c6" emissiveIntensity={0.15} /></mesh>
      </group>
      <group position={[BIN.x, TOP, BIN.z]}>
        <Part position-y={0.045} material={mat(PAL.slate)} threshold={50}><cylinderGeometry args={[0.058, 0.046, 0.09, 28, 1, true]} /></Part>
        <Part position-y={0.003} material={mat(PAL.slate)}><cylinderGeometry args={[0.046, 0.046, 0.006, 28]} /></Part>
        <Part position-y={0.09} rotation-x={Math.PI / 2} material={mat("#4a545c")} threshold={60}><torusGeometry args={[0.058, 0.003, 6, 28]} /></Part>
        <mesh ref={binStack} position-y={0.008} material={PAPER} scale-y={0.01}><cylinderGeometry args={[0.042, 0.042, 0.008, 20]} /></mesh>
        <mesh position={[0, 0.055, 0.054]} rotation-x={-0.12}><planeGeometry args={[0.09, 0.026]} /><meshStandardMaterial map={tex.bin} /></mesh>
      </group>

      {/* ---- the relief column: every claimable ringgit raises it, to RM 3,050 ---- */}
      <group position={[0.625, 0, 0.24]}>
        <Part position-y={TOP + 0.012} material={mat(PAL.slate)}><cylinderGeometry args={[0.042, 0.048, 0.024, 28]} /></Part>
        {[0, 1, 2, 3].map((k) => <Bolt key={k} position={[Math.sin(k * 1.57) * 0.038, TOP + 0.0255, Math.cos(k * 1.57) * 0.038]} />)}
        <mesh ref={fluid} position-y={TOP + 0.03} material={FLUID}><cylinderGeometry args={[0.024, 0.024, COL_H, 24]} /></mesh>
        <Part position-y={TOP + 0.03 + COL_H / 2} material={MAT.glass} threshold={60}><cylinderGeometry args={[0.03, 0.03, COL_H + 0.01, 28, 1, true]} /></Part>
        {[0.026, 0.036 + COL_H].map((y) => <Part key={y} position-y={TOP + y} rotation-x={Math.PI / 2} material={MAT.brass}><torusGeometry args={[0.031, 0.004, 8, 28]} /></Part>)}
        <mesh position={[0.045, TOP + 0.03 + COL_H / 2, 0]} rotation-y={0.4}><planeGeometry args={[0.026, COL_H + 0.01]} /><meshStandardMaterial map={tex.scale} /></mesh>
        <Part position={[0, TOP + COL_H + 0.06, 0]} material={MAT.brass}><boxGeometry args={[0.15, 0.052, 0.008]} /></Part>
        <mesh ref={readout} position={[0, TOP + COL_H + 0.06, 0.0045]}>
          <planeGeometry args={[0.14, 0.044]} />
          <meshStandardMaterial map={tex.totals[0][1]} emissive="#ffffff" emissiveMap={tex.totals[0][1]} emissiveIntensity={0.2} />
        </mesh>
        <mesh position={[0, TOP + COL_H + 0.06, -0.0045]} rotation-y={Math.PI}><planeGeometry args={[0.14, 0.044]} /><meshStandardMaterial map={tex.tray} /></mesh>
      </group>

      {/* ---- the tax assistant: a tablet on a stand on the coffee table, its chat the latest verdict ---- */}
      <group position={[0.21, TOP, 0.39]} rotation-y={-0.28} scale={0.85}>
        <Part position-y={0.05} material={MAT.wood}><boxGeometry args={[0.32, 0.01, 0.13]} /></Part>
        {[[-0.14, -0.05], [0.14, -0.05], [-0.14, 0.05], [0.14, 0.05]].map(([x, z]) => (
          <Part key={`${x}${z}`} position={[x, 0.023, z]} material={mat(PAL.oak)}><cylinderGeometry args={[0.005, 0.004, 0.046, 8]} /></Part>
        ))}
        <Part position={[0, 0.057, -0.02]} material={mat(PAL.slate)}><boxGeometry args={[0.08, 0.004, 0.05]} /></Part>
        <Part position={[0, 0.07, -0.035]} rotation-x={-0.4} material={mat(PAL.slate)}><boxGeometry args={[0.03, 0.03, 0.004]} /></Part>
        <group position={[0, 0.062, 0]} rotation-x={-0.6}>
          <Part position-y={0.085} material={mat("#2a2d31", 0.4)}><boxGeometry args={[0.26, 0.17, 0.01]} /></Part>
          <mesh ref={screen} position={[0, 0.085, 0.0052]}><planeGeometry args={[0.245, 0.155]} /><meshStandardMaterial map={tex.chat[0]} emissive="#ffffff" emissiveMap={tex.chat[0]} emissiveIntensity={0.35} /></mesh>
          <Led m={LED.chat} position={[0, 0.165, 0.005]} scale={0.6} />
        </group>
        <mesh position={[0.11, 0.0565, 0.03]} rotation-x={-Math.PI / 2} material={mat(PAL.teal)}><circleGeometry args={[0.014, 16]} /></mesh>
        <Part position={[0.11, 0.065, 0.03]} material={CREAM}><cylinderGeometry args={[0.009, 0.008, 0.016, 12]} /></Part>
      </group>
      <Plant position={[-0.06, TOP, 0.41]} s={0.6} pot={PAL.ochre} />

      {/* the cables, laid along the floor to the power strip by the wall */}
      {cables.map((g, i) => <mesh key={i} geometry={g} material={RUBBER} />)}
      <group position={[-0.05, TOP, -0.435]}>
        <Part position-y={0.006} material={CREAM}><boxGeometry args={[0.1, 0.012, 0.024]} /></Part>
        {[-0.03, -0.01, 0.01, 0.03].map((x) => <mesh key={x} position={[x, 0.0125, 0]} material={MAT.dark}><boxGeometry args={[0.01, 0.001, 0.008]} /></mesh>)}
        <Led m={LED.pwr} position={[0.045, 0.012, 0.006]} scale={0.7} />
      </group>

      {/* ---- the receipts in flight: printed slips, a category tag once stamped, a verdict dot once checked ---- */}
      {[0, 1, 2].map((m) => (
        <group key={m} ref={(el) => el && (slips.current[m] = el)} visible={false}>
          <mesh material={PAPER}><boxGeometry args={[RW, 0.002, RL]} /></mesh>
          <mesh position-y={0.0011} rotation-x={-Math.PI / 2}>
            <planeGeometry args={[RW, RL]} />
            <meshStandardMaterial ref={(el) => el && (mats.current[m] = el)} map={tex.receipts[0]} roughness={0.9} />
          </mesh>
          <mesh ref={(el) => el && (tags.current[m] = el)} position={[RW / 2 + 0.004, 0.0015, -RL / 2 + 0.022]} material={INKM[0]}><boxGeometry args={[0.022, 0.003, 0.026]} /></mesh>
          <mesh ref={(el) => el && (marks.current[m] = el)} position={[-RW / 2 + 0.012, 0.0025, -RL / 2 + 0.012]} material={OK_DOT}><cylinderGeometry args={[0.008, 0.008, 0.002, 14]} /></mesh>
        </group>
      ))}
    </group>
  );
}
