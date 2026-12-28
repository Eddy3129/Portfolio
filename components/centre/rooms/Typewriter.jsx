"use client";

// Reception's typewriter: a 1930s standard machine built from its real parts. Round glass-topped keys on four
// stepped rows, each on its own key lever; the typebars fanned in their basket round the segment, every one free to
// swing up and strike the print point; the two-colour ribbon between its spools, through the vibrator; the carriage
// on its rail with the platen, knobs, paper table, paper bail, scale and the return lever; the margin bell.
// The sheet in it is the contact form: the HTML form is the source (lib/centre/letter.js lays it out), the paper is
// redrawn only when the text changes, and the carriage's column, the platen's feed, the struck typebar, the dipped
// key, the bell and the return all follow from that same model. Posting the letter rolls the sheet out, folds it in
// three, puts it in an envelope, presses a wax seal and drops it in the post tray.
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { DESK } from "@/lib/centre/world";
import { getCentre, setCentre } from "@/lib/centre/store";
import { COLS, layLetter } from "@/lib/centre/letter";
import { SFX } from "@/lib/sfx";
import { LIVE, SNAPSHOT, wake } from "@/lib/centre/bake";
import { signTexture } from "../exhibits/maquette";
import RobotHands from "./RobotHands";
import { fibres, flapGeometry, frontFace, frontGeometry, lining, POCKET, shapeFlap, shapeFront, shapeSheet, sheetGeometry } from "@/lib/centre/paper";
import { postAt, SEAL, T, TRAY as POST_TRAY } from "@/lib/centre/post";
import { stir } from "./DeskAir";
import { worn } from "@/lib/centre/worn";

// ---- the machine's measurements (metres, the typewriter's own frame: x right, y up, z toward the typist) ----
const PITCH = 0.0049; // one character's carriage step
const SHEET = { w: 0.21, h: 0.297 }; // A4 letterhead
const LEAN = 0.33; // the sheet leans back from the platen onto the paper table
const PLATEN = { y: 0.16, z: -0.083, r: 0.021, len: 0.33 };
// the print point: where the sheet leaves the platen's face, and every typebar lands
const PRINT = { y: PLATEN.y + PLATEN.r * Math.sin(LEAN), z: PLATEN.z + PLATEN.r * Math.cos(LEAN) };
const SEG = { r: 0.048, y: PRINT.y - 0.05 }; // the segment's arc of pivots, under the print point
const BARS = 34;
const BAR_L = Math.hypot(SEG.r, PRINT.y - SEG.y);
const STRIKE = Math.atan2(PRINT.y - SEG.y, -SEG.r); // a typebar's swing from flat to the platen
const REST = -0.16; // at rest the bars droop outward in the basket
// the keyboard bed's slope: y at depth z
const bedY = (z) => 0.028 + (0.165 - z) * 0.515;

// ---- the sheet's canvas: px per metre, margins and line spacing, so a column is exactly a carriage step ----
const SW = 768, SH = 1086, PXM = SW / SHEET.w, PP = PITCH * PXM;
const ML = (SW - COLS * PP) / 2;
const LH = 45, TOP = 232, K = 1.5; // baseline of the first typed line; how much finer than those pixels the sheet is drawn
const baseline = (line) => TOP + line * LH;
const carriageX = (col) => SHEET.w / 2 - ML / PXM - (col + 0.5) * PITCH;

// ---- shared materials ----
const S = (color, roughness = 0.6, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
const M = {
  enamel: worn(S("#2f3f39", 0.24, { metalness: 0.2 }), { print: 0.14, scratch: 0.18, grime: 0.1 }), // deep green-black enamel
  enamelDark: worn(S("#1c2420", 0.42), { print: 0.08, scratch: 0.16 }),
  chrome: worn(S("#d2d4d6", 0.16, { metalness: 0.95 }), { print: 0.12, scratch: 0.2, grime: 0.12, env: 0.55, glint: 0.6 }),
  steel: worn(S("#7c8186", 0.3, { metalness: 0.85 }), { print: 0.1, scratch: 0.25, grime: 0.2, env: 0.5, glint: 0.6 }),
  brass: worn(S("#b8904f", 0.26, { metalness: 0.9 }), { print: 0.15, grime: 0.25, env: 0.5, glint: 0.6 }),
  rubber: worn(S("#141312", 0.72), { print: 0, scratch: 0.1, grain: 0.2 }),
  ebonite: S("#1d1b19", 0.35),
  ribbon: S("#191716", 0.7),
  ribbonRed: S("#8e2f2a", 0.7),
  felt: S("#3a2a22", 1),
  paper: S("#f3eee3", 0.92),
  envelope: S("#e6d6b8", 0.9, { side: THREE.DoubleSide }),
  wax: S("#8e1f22", 0.35),
  wood: S("#6b4a30", 0.55),
  oak: S("#a57a4f", 0.6),
};

const ROWS_K = ["ZXCVBNM,./", "ASDFGHJKL;", "QWERTYUIOP", "1234567890-"];
// the keys: four stepped rows, each set a little left of the one in front, plus the shifts, lock and backspace
const KEYS = [];
ROWS_K.forEach((row, r) => {
  const z = 0.15 - r * 0.024, y = bedY(z) + 0.022;
  [...row].forEach((ch, j) => KEYS.push({ ch, x: (j - (row.length - 1) / 2) * 0.0235 - (r - 1.5) * 0.006, y, z, r: 0.0078 }));
});
{
  const row = (r) => ({ z: 0.15 - r * 0.024, y: bedY(0.15 - r * 0.024) + 0.022 });
  KEYS.push({ ch: "⇧", x: -0.146, ...row(0), r: 0.0088 }, { ch: "⇧", x: 0.146, ...row(0), r: 0.0088 });
  KEYS.push({ ch: "LOCK", x: -0.14, ...row(1), r: 0.0082 }, { ch: "←", x: 0.153, ...row(3), r: 0.0082 });
}
// every key a finger can strike, the space bar last
const STRUCK = [...KEYS, { ch: " ", x: 0, y: bedY(0.174) + 0.015, z: 0.174 }];
const KEY_OF = Object.fromEntries(KEYS.map((k, i) => [k.ch, i]));
const keyFor = (ch) => KEY_OF[ch.toUpperCase()] ?? KEY_OF[{ ":": ";", "?": "/", "!": "1", "@": "2", "'": "8", '"': "2", "(": "9", ")": "0", _: "-", "<": ",", ">": "." }[ch]] ?? -1;
const barFor = (ch) => (ch.toUpperCase().charCodeAt(0) * 7) % BARS;

function canvasTexture(w, h, draw) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
const hash = (k) => {
  const x = Math.sin(k * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const cssFont = (name, fallback) => (typeof document === "undefined" ? fallback : getComputedStyle(document.documentElement).getPropertyValue(name).trim() || fallback);

// the key tops: one atlas, 8 × 8 cells, black glass with a cream legend under a chrome rim
function keyAtlas() {
  return canvasTexture(512, 512, (g) => {
    KEYS.forEach((k, i) => {
      const x = (i % 8) * 64, y = Math.floor(i / 8) * 64;
      g.fillStyle = "#1a1918";
      g.fillRect(x, y, 64, 64);
      g.strokeStyle = "rgba(239,230,210,0.18)";
      g.lineWidth = 2;
      g.beginPath();
      g.arc(x + 32, y + 32, 27, 0, Math.PI * 2);
      g.stroke();
      g.fillStyle = "#efe6d2";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.font = k.ch.length > 1 ? "700 13px Helvetica, Arial, sans-serif" : "700 30px Helvetica, Arial, sans-serif";
      g.fillText(k.ch, x + 32, y + 34);
    });
  });
}
// each key top is a disc whose UVs point at its own cell of the atlas
function keyTopGeometry(i, r) {
  const geo = new THREE.CircleGeometry(r, 24);
  const uv = geo.attributes.uv;
  const cx = i % 8, cy = Math.floor(i / 8);
  for (let v = 0; v < uv.count; v++) uv.setXY(v, (cx + uv.getX(v)) / 8, 1 - (cy + 1 - uv.getY(v)) / 8);
  return geo;
}

// the carriage scale: graduations every column, numbered every ten
function scaleTexture() {
  return canvasTexture(1024, 32, (g, w, h) => {
    g.fillStyle = "#e9e2d2";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#1d1916";
    g.font = "600 13px Helvetica, Arial, sans-serif";
    g.textAlign = "center";
    for (let i = 0; i <= 80; i++) {
      const x = 12 + i * ((w - 24) / 80);
      g.fillRect(x - 0.75, 0, 1.5, i % 5 ? 8 : 13);
      if (i % 10 === 0) g.fillText(String(i), x, 28);
    }
  });
}

// the sheet: the letterhead printed, then every typed line, character by character on the column grid, with the
// small unevenness of real type (each strike its own weight and a hair off the line). The canvas is twice the
// sheet's height: the transparent upper half is the air above the paper while it is still in the machine.
function drawSheet(g, lay, letter) {
  const display = cssFont("--font-display", "Georgia, serif"), mono = cssFont("--font-mono", "monospace");
  g.save();
  g.scale(K, K);
  g.clearRect(0, 0, SW, SH * 2);
  g.translate(0, SH);
  g.fillStyle = "#f6f1e6";
  g.fillRect(0, 0, SW, SH);
  for (let i = 0; i < 220; i++) {
    g.fillStyle = `rgba(120, 100, 70, ${0.03 + hash(i) * 0.04})`;
    g.fillRect(hash(i + 1) * SW, hash(i + 2) * SH, 1 + hash(i + 3) * 3, 1);
  }
  // letterhead
  g.textAlign = "center";
  g.fillStyle = "#6e2f2a";
  g.font = `400 44px ${display}`;
  g.letterSpacing = "5px";
  g.fillText("THE EDDY LIM CENTRE", SW / 2, 96);
  g.fillStyle = "#8a6a3a";
  g.font = `500 12px ${mono}`;
  g.letterSpacing = "4px";
  g.fillText("RECEPTION  ·  CORRESPONDENCE", SW / 2, 128);
  g.letterSpacing = "0px";
  g.fillRect(ML, 146, SW - 2 * ML, 2);
  g.fillRect(ML, 152, SW - 2 * ML, 0.8);
  // the typed lines
  g.textAlign = "center";
  g.fillStyle = "#24212a";
  g.font = `700 ${Math.round(PP / 0.6)}px "Courier New", Courier, monospace`;
  lay.lines.forEach((l, i) => {
    for (let j = 0; j < l.text.length; j++) {
      const ch = l.text[j];
      if (ch === " ") continue;
      const k = i * 131 + j * 17 + ch.charCodeAt(0);
      g.globalAlpha = 0.72 + hash(k) * 0.26;
      g.fillText(ch, ML + (l.col + j + 0.5) * PP, baseline(i) + (hash(k + 5) - 0.5) * 1.6);
    }
  });
  g.globalAlpha = 1;
  // pencilled where nothing is typed yet: what goes there; and a red tick at the place the next letter lands
  if (letter?.field) {
    const n = lay.lines.length;
    g.textAlign = "left";
    g.fillStyle = "rgba(90, 80, 72, 0.5)";
    g.font = `italic 400 36px ${display}`;
    if (!letter.message) g.fillText("start typing your letter…", ML + 8, baseline(4));
    if (!letter.name) g.fillText("your name", ML + 8, baseline(n - 2));
    if (!letter.email) g.fillText("your email, so I can reply", ML + 8, baseline(n - 1));
    g.fillStyle = "#b0322a";
    g.fillRect(ML + lay.caret.col * PP - 1, baseline(lay.caret.line) - 26, 3, 33);
  }
  g.restore();
}

const UNSEEN = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false });
// a rod or band between two points
const UP = new THREE.Vector3(0, 1, 0);
function Rod({ a, b, r = 0.002, m, seg = 8 }) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
  const q = new THREE.Quaternion().setFromUnitVectors(UP, B.clone().sub(A).normalize());
  return (
    <mesh material={m} position={A.clone().add(B).multiplyScalar(0.5)} quaternion={q}>
      <cylinderGeometry args={[r, r, A.distanceTo(B), seg]} />
    </mesh>
  );
}
function Band({ a, b, w, t = 0.0006, m }) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
  const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(B, A, UP));
  return (
    <mesh material={m} position={A.clone().add(B).multiplyScalar(0.5)} quaternion={q}>
      <boxGeometry args={[t, w, A.distanceTo(B)]} />
    </mesh>
  );
}
const Box = ({ s, m, ...p }) => (
  <mesh material={m} {...p}>
    <boxGeometry args={s} />
  </mesh>
);
// a cylinder lying along x (platen, knobs, shafts)
const XCyl = ({ r, len, m, seg = 24, ...p }) => (
  <mesh material={m} rotation-z={Math.PI / 2} {...p}>
    <cylinderGeometry args={[r, r, len, seg]} />
  </mesh>
);

// the side frames' profile (z, y), extruded: front apron, keyboard slope, the deck, the back
function sideGeometry() {
  const s = new THREE.Shape();
  [[0.172, 0.012], [0.172, 0.036], [0.035, 0.106], [-0.02, 0.13], [-0.132, 0.13], [-0.15, 0.1], [-0.15, 0.012]].forEach(([z, y], i) => (i ? s.lineTo(z, y) : s.moveTo(z, y)));
  return new THREE.ExtrudeGeometry(s, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 2 });
}

const TRAY = new THREE.Vector3(POST_TRAY[0], 0, POST_TRAY[2]), SEAL_REST = new THREE.Vector3(...SEAL);

function Machine({ keysRef, barsRef, carriageRef, paperRef, leverRef, spoolsRef, vibratorRef, tex }) {
  const keyTops = useMemo(() => KEYS.map((k, i) => keyTopGeometry(i, k.r)), []);
  const side = useMemo(() => sideGeometry(), []);
  const keyTopMat = useMemo(() => new THREE.MeshStandardMaterial({ map: tex.keys, roughness: 0.12, metalness: 0.1 }), [tex.keys]);
  const paperMat = useMemo(() => new THREE.MeshStandardMaterial({ map: tex.paper, alphaTest: 0.5, roughness: 0.92, side: THREE.DoubleSide }), [tex.paper]);
  const scaleMat = useMemo(() => new THREE.MeshStandardMaterial({ map: tex.scale, roughness: 0.5 }), [tex.scale]);
  const decalMat = useMemo(() => new THREE.MeshStandardMaterial({ map: tex.decal, roughness: 0.35 }), [tex.decal]);
  // the key levers under the keys, one instanced mesh: each runs from its key back and down into the machine
  const levers = (el) => {
    if (!el) return;
    const o = new THREE.Object3D();
    KEYS.forEach((k, i) => {
      const a = new THREE.Vector3(k.x, k.y - 0.03, k.z), b = new THREE.Vector3(k.x * 0.55, 0.06, -0.01);
      o.position.copy(a).add(b).multiplyScalar(0.5);
      o.lookAt(b);
      o.scale.set(1, 1, a.distanceTo(b));
      o.updateMatrix();
      el.setMatrixAt(i, o.matrix);
    });
    el.instanceMatrix.needsUpdate = true;
  };
  const P = PRINT;
  return (
    <group>
      {/* the base and its four rubber feet */}
      <Box s={[0.34, 0.012, 0.31]} m={M.enamelDark} position={[0, 0.018, 0.01]} />
      {[-1, 1].map((sx) => [-1, 1].map((sz) => <mesh key={`${sx}${sz}`} material={M.rubber} position={[sx * 0.15, 0.006, 0.01 + sz * 0.13]}><cylinderGeometry args={[0.013, 0.015, 0.012, 16]} /></mesh>))}
      {/* side frames, enamel, with a brass pinstripe along the deck */}
      {[-1, 1].map((sx) => (
        <group key={sx}>
          <mesh geometry={side} material={M.enamel} position-x={sx * 0.165 + 0.006} rotation-y={-Math.PI / 2} />
          <Box s={[0.0015, 0.0015, 0.11]} m={M.brass} position={[sx * 0.1725, 0.124, -0.075]} />
        </group>
      ))}
      {/* the keyboard bed and the front apron with its decal */}
      <Box s={[0.318, 0.004, 0.146]} m={M.enamelDark} position={[0, bedY(0.1) - 0.004, 0.1]} rotation-x={Math.atan(0.515)} />
      <Box s={[0.33, 0.026, 0.006]} m={M.enamel} position={[0, 0.025, 0.171]} />
      <mesh material={decalMat} position={[0, 0.026, 0.1745]}><planeGeometry args={[0.11, 0.016]} /></mesh>
      {/* the deck either side of the basket, and its rear cross-member */}
      {[-1, 1].map((sx) => <Box key={sx} s={[0.088, 0.006, 0.16]} m={M.enamel} position={[sx * 0.117, 0.129, -0.05]} />)}
      <Box s={[0.15, 0.006, 0.04]} m={M.enamel} position={[0, 0.129, -0.13]} />
      <Box s={[0.15, 0.004, 0.17]} m={M.felt} position={[0, 0.072, -0.03]} />
      {/* the key levers, then the keys: chrome rim, glass top with its legend, on a stem */}
      <instancedMesh ref={levers} args={[undefined, undefined, KEYS.length]} material={M.steel}>
        <boxGeometry args={[0.0018, 0.004, 1]} />
      </instancedMesh>
      {KEYS.map((k, i) => (
        <group key={i} ref={(el) => el && (keysRef.current[i] = el)} position={[k.x, k.y, k.z]}>
          <mesh material={M.steel} position-y={-0.014}><cylinderGeometry args={[0.0014, 0.0014, 0.028, 6]} /></mesh>
          <mesh material={M.chrome} position-y={-0.0018}><cylinderGeometry args={[k.r + 0.0013, k.r + 0.0009, 0.0042, 24]} /></mesh>
          <mesh geometry={keyTops[i]} material={keyTopMat} rotation-x={-Math.PI / 2} position-y={0.0004} />
        </group>
      ))}
      {/* the space bar on its two arms */}
      <group ref={(el) => el && (keysRef.current[KEYS.length] = el)} position={[0, bedY(0.174) + 0.012, 0.174]}>
        <Box s={[0.2, 0.006, 0.011]} m={M.chrome} />
        {[-1, 1].map((sx) => <Box key={sx} s={[0.004, 0.004, 0.05]} m={M.steel} position={[sx * 0.09, -0.006, -0.026]} />)}
      </group>
      {/* the segment, its arc of pivots, and the typebars fanned round it */}
      <mesh material={M.brass} position={[0, SEG.y, P.z]} rotation-x={Math.PI / 2}><torusGeometry args={[SEG.r, 0.005, 8, 40, Math.PI]} /></mesh>
      {Array.from({ length: BARS }, (_, i) => {
        const a = -1.38 + (2.76 * i) / (BARS - 1);
        return (
          <group key={i} position={[Math.sin(a) * SEG.r, SEG.y, P.z + Math.cos(a) * SEG.r]} rotation-y={a}>
            <group ref={(el) => el && (barsRef.current[i] = el)} rotation-x={-REST}>
              <Box s={[0.0022, 0.003, BAR_L]} m={M.steel} position-z={BAR_L / 2} />
              <Box s={[0.0042, 0.006, 0.004]} m={M.chrome} position={[0, 0.001, BAR_L]} />
            </group>
          </group>
        );
      })}
      {/* the type guide, just under the typed line so it never hides it, and the ribbon vibrator at the print point */}
      <Box s={[0.012, 0.006, 0.0012]} m={M.chrome} position={[0, P.y - 0.005, P.z + 0.004]} rotation-x={-LEAN} />
      <group ref={vibratorRef} position={[0, P.y - 0.008, P.z + 0.006]}>
        <Box s={[0.03, 0.007, 0.0012]} m={M.chrome} />
        <Box s={[0.028, 0.005, 0.0008]} m={M.ribbon} position={[0, 0.001, 0.001]} />
        <Box s={[0.028, 0.0022, 0.0009]} m={M.ribbonRed} position={[0, -0.0025, 0.001]} />
      </group>
      {/* the ribbon spools, and the ribbon running from each through its guide to the vibrator */}
      {[-1, 1].map((sx, i) => (
        <group key={sx}>
          <group ref={(el) => el && (spoolsRef.current[i] = el)} position={[sx * 0.118, 0.138, -0.035]}>
            <mesh material={M.chrome}><cylinderGeometry args={[0.031, 0.029, 0.011, 32, 1, true]} /></mesh>
            <mesh material={M.steel} position-y={-0.005}><cylinderGeometry args={[0.03, 0.03, 0.001, 32]} /></mesh>
            <mesh material={M.ribbon}><cylinderGeometry args={[0.022, 0.022, 0.009, 28]} /></mesh>
            <mesh material={M.brass} position-y={0.004}><cylinderGeometry args={[0.005, 0.005, 0.006, 12]} /></mesh>
            {[0, 1, 2].map((s) => <Box key={s} s={[0.044, 0.0015, 0.003]} m={M.chrome} position-y={0.0053} rotation-y={(s * Math.PI) / 3} />)}
          </group>
          <Rod a={[sx * 0.075, 0.128, P.z + 0.004]} b={[sx * 0.075, 0.15, P.z + 0.004]} r={0.0018} m={M.chrome} />
          <Band a={[sx * 0.1, 0.142, -0.05]} b={[sx * 0.075, 0.147, P.z + 0.006]} w={0.012} m={M.ribbon} />
          <Band a={[sx * 0.075, 0.147, P.z + 0.006]} b={[sx * 0.015, P.y - 0.008, P.z + 0.007]} w={0.012} m={M.ribbon} />
        </group>
      ))}
      {/* the margin bell behind the deck */}
      <mesh material={M.brass} position={[-0.13, 0.132, -0.125]}><sphereGeometry args={[0.016, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2]} /></mesh>
      <mesh material={M.steel} position={[-0.13, 0.15, -0.125]}><sphereGeometry args={[0.003, 8, 6]} /></mesh>
      {/* the carriage rail (fixed) */}
      <Box s={[0.33, 0.01, 0.03]} m={M.enamel} position={[0, 0.137, PLATEN.z - 0.035]} />
      <XCyl r={0.004} len={0.36} m={M.chrome} position={[0, 0.144, PLATEN.z - 0.052]} />

      {/* the carriage: everything here travels a column left with every letter */}
      <group ref={carriageRef} position-x={carriageX(0)}>
        <XCyl r={PLATEN.r} len={PLATEN.len} m={M.rubber} seg={32} position={[0, PLATEN.y, PLATEN.z]} />
        <XCyl r={0.004} len={0.41} m={M.chrome} position={[0, PLATEN.y, PLATEN.z]} />
        {[-1, 1].map((sx) => (
          <group key={sx} position={[sx * 0.2, PLATEN.y, PLATEN.z]}>
            <XCyl r={0.017} len={0.024} m={M.ebonite} seg={28} />
            {[-0.008, 0.008].map((dx) => <XCyl key={dx} r={0.0176} len={0.003} m={M.chrome} seg={28} position-x={dx} />)}
            <XCyl r={0.006} len={0.03} m={M.chrome} position-x={sx * 0.006} />
          </group>
        ))}
        {[-1, 1].map((sx) => <Box key={sx} s={[0.006, 0.05, 0.075]} m={M.enamel} position={[sx * 0.172, PLATEN.y - 0.012, PLATEN.z - 0.012]} />)}
        <Box s={[0.35, 0.008, 0.02]} m={M.enamel} position={[0, PLATEN.y - 0.03, PLATEN.z - 0.045]} />
        {/* the scale on the front of the carriage, under the line being typed */}
        <mesh material={scaleMat} position={[0, P.y - 0.024, P.z + 0.006]} rotation-x={-0.5}><planeGeometry args={[0.3, 0.0095]} /></mesh>
        {/* the margin stops on the rear rail */}
        {[-0.1, 0.11].map((x) => <Box key={x} s={[0.006, 0.01, 0.008]} m={M.chrome} position={[x, PLATEN.y - 0.022, PLATEN.z - 0.05]} />)}
        {/* the paper table, the sheet in the platen, and the bail with its rollers holding it */}
        <group position={[0, P.y, P.z]} rotation-x={-LEAN}>
          <Box s={[0.3, 0.17, 0.002]} m={M.steel} position={[0, 0.1, -0.026]} />
          {[-0.12, 0.12].map((x) => <Box key={x} s={[0.004, 0.06, 0.006]} m={M.chrome} position={[x, 0.03, -0.022]} />)}
          <mesh ref={paperRef} material={paperMat} position={[0, SHEET.h / 2, 0.0006]}>
            <planeGeometry args={[SHEET.w, SHEET.h]} />
          </mesh>
          <XCyl r={0.0019} len={0.31} m={M.chrome} position={[0, 0.048, 0.006]} />
          {[-0.094, 0.094].map((x) => <XCyl key={x} r={0.0042} len={0.012} m={M.rubber} position={[x, 0.048, 0.005]} />)}
          {[-1, 1].map((sx) => <Rod key={sx} a={[sx * 0.155, 0.048, 0.006]} b={[sx * 0.165, -0.01, 0.012]} r={0.0016} m={M.chrome} />)}
        </group>
        {/* the carriage return and line-space lever on the left, the paper release on the right */}
        <group ref={leverRef} position={[-0.176, PLATEN.y + 0.012, PLATEN.z + 0.004]}>
          <Rod a={[0, 0, 0]} b={[-0.04, 0.014, 0.05]} r={0.0026} m={M.chrome} />
          <Rod a={[-0.04, 0.014, 0.05]} b={[-0.05, 0.02, 0.085]} r={0.0026} m={M.chrome} />
          <Box s={[0.012, 0.004, 0.028]} m={M.chrome} position={[-0.052, 0.021, 0.09]} rotation-y={0.25} />
          <mesh material={M.chrome}><sphereGeometry args={[0.005, 12, 8]} /></mesh>
        </group>
        <Rod a={[0.172, PLATEN.y + 0.01, PLATEN.z - 0.02]} b={[0.176, PLATEN.y + 0.045, PLATEN.z - 0.03]} r={0.0022} m={M.chrome} />
      </group>
    </group>
  );
}

// The posting desk-top: the sheet once it is out of the machine, the envelope (a lined pocket and its flap), the wax
// seal, the tray. The paper's shapes are set every frame of the posting (lib/centre/paper.js)
function Post({ things, sealToolRef, tex }) {
  const { shapes, mats } = useMemo(() => {
    const typed = tex.paper.clone(), fibre = fibres(), fine = { roughness: 0.94, bumpMap: fibre, bumpScale: 0.6 };
    typed.repeat.set(1, 0.5);
    typed.offset.set(0, 0);
    const face = (o) => new THREE.MeshStandardMaterial({ ...fine, ...o }), inside = lining();
    const shapes = { sheet: sheetGeometry(), front: frontGeometry(), flap: flapGeometry() }, still = { lip: 0, fill: 0, flap: 0 };
    shapeFront(shapes.front, still);
    shapeFlap(shapes.flap, still);
    return { shapes, mats: { typed: face({ map: typed }), plain: face({ color: "#f3eee3", side: THREE.BackSide }), front: face({ map: frontFace() }), under: face({ color: "#c9b896", side: THREE.BackSide }), lined: face({ map: inside }), outer: face({ color: "#e6d6b8", side: THREE.BackSide }) } };
  }, [tex.paper]);
  useEffect(() => { Object.assign(things.current, shapes, { typed: mats.typed.map }); }, [things, shapes, mats]);
  const set = (k) => (el) => { things.current[k + "Ref"] = el; };
  const labelMat = useMemo(() => new THREE.MeshStandardMaterial({ map: tex.tray, roughness: 0.4, metalness: 0.4 }), [tex.tray]);
  const both = (g, up, down) => [up, down].map((m, k) => <mesh key={k} geometry={g} material={m} castShadow receiveShadow />);
  return (
    <group>
      <group ref={set("letter")} userData={LIVE} visible={false}>{both(shapes.sheet, mats.typed, mats.plain)}</group>
      <group ref={set("envelope")} userData={LIVE} visible={false}>
        <mesh material={mats.lined} position-y={0.0003} rotation-x={-Math.PI / 2} receiveShadow><planeGeometry args={[POCKET.w, POCKET.d]} /></mesh>
        {both(shapes.front, mats.front, mats.under)}
        {both(shapes.flap, mats.lined, mats.outer)}
        <mesh ref={set("wax")} material={M.wax} position={[0, 0.0082, 0.004]} scale={0}><cylinderGeometry args={[0.012, 0.013, 0.003, 20]} /></mesh>
      </group>
      {/* the brass wax seal on its turned handle, and a stick of sealing wax */}
      <group ref={sealToolRef} position={SEAL_REST.toArray()}>
        <mesh material={M.brass} position-y={0.007}><cylinderGeometry args={[0.011, 0.012, 0.014, 20]} /></mesh>
        <mesh material={M.wood} position-y={0.045}><cylinderGeometry args={[0.006, 0.009, 0.064, 14]} /></mesh>
        <mesh material={M.wood} position-y={0.082}><sphereGeometry args={[0.011, 14, 10]} /></mesh>
      </group>
      <mesh material={M.wax} position={[0.66, 0.006, 0.36]} rotation={[0, 0.5, Math.PI / 2]}><cylinderGeometry args={[0.006, 0.006, 0.09, 6]} /></mesh>
      {/* the post tray: an oak tray with a brass plate, two letters already waiting */}
      <group position={TRAY.toArray()}>
        <Box s={[0.26, 0.008, 0.34]} m={M.oak} position-y={0.004} />
        {[-1, 1].map((s) => <Box key={s} s={[0.012, 0.05, 0.34]} m={M.oak} position={[s * 0.124, 0.025, 0]} />)}
        {[-1, 1].map((s) => <Box key={s} s={[0.26, 0.05, 0.012]} m={M.oak} position={[0, 0.025, s * 0.164]} />)}
        <mesh material={labelMat} position={[0, 0.026, 0.1705]}><planeGeometry args={[0.08, 0.022]} /></mesh>
        <Box s={[0.226, 0.0024, 0.112]} m={M.envelope} position={[0.005, 0.0095, -0.04]} rotation-y={0.06} />
        <Box s={[0.226, 0.0024, 0.112]} m={M.paper} position={[-0.004, 0.012, 0.03]} rotation-y={-0.04} />
      </group>
    </group>
  );
}

export default function Typewriter({ active, reduced }) {
  const tex = useMemo(
    () => ({
      keys: keyAtlas(),
      scale: scaleTexture(),
      paper: (() => {
        const t = canvasTexture(SW * K, SH * 2 * K, (g) => drawSheet(g, layLetter({})));
        t.repeat.set(1, 0.5);
        return t;
      })(),
      decal: signTexture(["THE CENTRE · No. 5"], { w: 512, h: 76, bg: "#2f3f39", fg: "#d9b56a", font: "600 34px Georgia, serif" }),
      tray: signTexture(["POST"], { w: 256, h: 72, bg: "#b8904f", fg: "#2b2622", font: "700 40px Georgia, serif" }),
    }),
    []
  );
  const keysRef = useRef([]), barsRef = useRef([]), spoolsRef = useRef([]), things = useRef({});
  const machine = useRef();
  const carriageRef = useRef(), paperRef = useRef(), leverRef = useRef(), vibratorRef = useRef();
  const sealToolRef = useRef();

  // the machine's moving state, all of it derived from the letter as it changes
  const s = useRef({ letter: undefined, lay: null, field: "message", col: 0, feed: 0, strike: new Float32Array(BARS + 1), ret: 0, post: 0, mode: "lobby", spool: 0 });
  const dip = useRef(new Float32Array(KEYS.length + 1)), presses = useRef([]), task = useRef(null);
  // the canvas's fonts load after the first paint: draw the sheet again once they are in
  useEffect(() => {
    document.fonts?.ready.then(() => (s.current.letter = undefined));
  }, []);

  const press = (k) => {
    dip.current[k] = 1;
    presses.current.push(k);
    stir.at = performance.now() / 1000;
  };
  useFrame((_, dtRaw) => {
    const st = s.current, c = getCentre(), dt = Math.min(dtRaw, 0.05);
    // three hundred moving parts, wanted only by whoever is typing on them
    wake(machine.current, c.desk !== "lobby");
    const carriage = carriageRef.current, paper = paperRef.current;
    if (!carriage || !paper) return;
    const posting = c.desk === "posting" || c.desk === "posted";

    // a new letter (a keystroke in the form): redraw the sheet, and work out what the machine did
    if (c.letter !== st.letter && !posting) {
      const prev = st.lay, prevLetter = st.letter;
      st.letter = c.letter;
      st.lay = layLetter(c.letter ?? {});
      drawSheet(paper.material.map.image.getContext("2d"), st.lay, c.letter);
      paper.material.map.needsUpdate = true;
      const f = c.letter?.field ?? "message";
      if (prev && prevLetter && active && c.desk === "typing" && f === st.field) {
        const before = prevLetter[f] ?? "", now = c.letter[f] ?? "";
        const { line, col } = st.lay.caret;
        if (now.length > before.length) {
          const ch = now[(c.letter.at ?? now.length) - 1] ?? now[now.length - 1];
          if (line > prev.caret.line) {
            // Enter, or the line ran out: the return lever throws the carriage home and feeds a line
            st.ret = 1;
            SFX.play("carriage");
          } else if (ch !== " " && ch !== "\n") {
            const b = barFor(ch);
            st.strike[b] = 1;
            SFX.play("type");
          } else SFX.play("space");
          const k = ch === " " ? KEYS.length : keyFor(ch);
          if (k >= 0) press(k);
          // a capital: the other hand's little finger holds the shift
          if (ch !== ch.toLowerCase() && k < 40) press(k % 10 < 5 ? 41 : 40);
          if (col >= COLS - 5 && prev.caret.col < COLS - 5 && line === prev.caret.line) SFX.play("ding");
          st.spool += 0.25;
        } else if (now.length < before.length) {
          press(KEY_OF["←"]);
          SFX.play("space");
        }
      }
      st.field = f;
    }
    const lay = st.lay;
    if (!lay) return;

    // the carriage steps to the caret's column (fast), and sweeps home on a return (slower); the platen feeds
    const kCar = reduced ? 1 : 1 - Math.exp(-dt / (st.col > lay.caret.col + 2 ? 0.09 : 0.035));
    st.col += (lay.caret.col - st.col) * kCar;
    st.feed += (lay.caret.line - st.feed) * (reduced ? 1 : 1 - Math.exp(-dt / 0.09));

    // posting: a clock that runs through the fold and holds at the envelope until the letter is sent
    if (posting) {
      const end = c.desk === "posted" ? T.end : T.shut;
      const was = st.post;
      // ponytail: the fold runs on wall time (a slow frame doesn't stretch it), capped so a stalled tab doesn't skip it
      st.post = reduced ? end : Math.min(end, st.post + Math.min(dtRaw, 0.25));
      if (!reduced) {
        for (const [when, what] of [[0.35, "reel"], [T.roll + 0.3, "page"], [T.down + 0.3, "page"], [T.up + 0.3, "page"], [T.over + 0.4, "page"], [T.over + 0.8, "page"], [T.over + 1.5, "page"], [T.in + 0.3, "page"], [T.shut + 1.15, "thunk"], [T.sealed + 0.35, "page"], [T.end - 0.35, "thunk"]]) if (was < when && st.post >= when) SFX.play(what);
      }
      if (st.mode !== "posting" && st.mode !== "posted") {
        // the letter is final: the loose sheet shows it from here on
        drawSheet(paper.material.map.image.getContext("2d"), layLetter({ ...c.letter, field: undefined })); // the pencil marks rubbed out
        paper.material.map.needsUpdate = true;
        things.current.typed.needsUpdate = true;
      }
    } else st.post = 0;
    st.mode = c.desk;
    const t = st.post;

    carriage.position.x = carriageX(st.col);
    // what the hands do with the letter, and everything that moves with them (lib/centre/post.js)
    const at = postAt(t, { x: carriage.position.x, print: [PRINT.y, PRINT.z], lean: LEAN });
    task.current = posting && t < T.end && !reduced ? at.hands : null;
    // the paper's window: its bottom edge is the platen, the typed line just above it; rolling out feeds to the end
    const bottom = THREE.MathUtils.lerp(baseline(st.feed) + 12, SH + 2, at.roll);
    paper.material.map.offset.y = 1 - (bottom + SH) / (2 * SH);
    paper.visible = at.paper;
    const { letterRef: letter, envelopeRef: env, waxRef: wax, sheet, front, flap } = things.current;
    letter.visible = posting && at.letter.show;
    letter.position.set(...at.letter.at);
    letter.rotation.x = at.letter.tilt;
    if (letter.visible) shapeSheet(sheet, at.letter.shape, SHEET.w, t < T.down ? 0.006 * Math.sin(Math.PI * Math.min(1, t / T.down)) : 0);
    env.visible = c.desk !== "lobby"; // one lies ready
    env.position.set(...at.env.at);
    env.rotation.y = at.env.turn;
    if (posting || st.shaped) {
      shapeFront(front, at.env);
      shapeFlap(flap, at.env);
      st.shaped = posting; // and once more after, to lie flat again
    }
    wax.scale.setScalar(at.wax ? 1 : 0);
    sealToolRef.current.position.set(...at.tool);

    // typebars strike and fall back; keys dip and spring up; the vibrator lifts the ribbon to each strike
    let lift = 0;
    for (let i = 0; i < BARS; i++) {
      if (!st.strike[i]) continue;
      st.strike[i] = Math.max(0, st.strike[i] - dt / 0.16);
      const p = reduced ? 0 : Math.sin(st.strike[i] * Math.PI);
      barsRef.current[i].rotation.x = -(REST + (STRIKE - REST) * p);
      lift = Math.max(lift, p);
    }
    vibratorRef.current.position.y = PRINT.y - 0.019 + lift * 0.018; // at rest below the line, so the last letters can be read
    for (let i = 0; i <= KEYS.length; i++) {
      const down = dip.current;
      if (!down[i]) continue;
      down[i] = Math.max(0, down[i] - dt / 0.14);
      const k = keysRef.current[i];
      const base = i < KEYS.length ? KEYS[i].y : bedY(0.174) + 0.012;
      k.position.y = base - (reduced ? 0 : Math.sin(down[i] * Math.PI) * 0.006);
    }
    // the return lever throws and springs back; the spools take up a little ribbon per letter
    st.ret = Math.max(0, st.ret - dt / 0.35);
    leverRef.current.rotation.y = reduced ? 0 : -Math.sin(st.ret * Math.PI) * 0.55;
    if (!reduced) spoolsRef.current.forEach((sp, i) => (sp.rotation.y += (i ? 1 : -1) * Math.min(st.spool, dt * 3)));
    st.spool = Math.max(0, st.spool - dt * 3);
  });

  const refocus = (e) => {
    const c = getCentre();
    if (!active || c.desk !== "typing") return;
    e.stopPropagation();
    document.getElementById(`letter-${c.letter?.field ?? "message"}`)?.focus();
  };
  const m = DESK.machine;
  return (
    <group position={[m.x, m.y, m.z]}>
      <group ref={machine} userData={SNAPSHOT}>
        <Machine keysRef={keysRef} barsRef={barsRef} carriageRef={carriageRef} paperRef={paperRef} leverRef={leverRef} spoolsRef={spoolsRef} vibratorRef={vibratorRef} tex={tex} />
      </group>
      <RobotHands keys={STRUCK} presses={presses} dip={dip} task={task} reduced={reduced} />
      {/* seated, a click on the machine puts you back in the letter. (Standing, it does nothing: a click there is
          someone taking the mouse to look round. Sitting is the chair, or the prompt.) */}
      <mesh position={[0, 0.16, 0]} material={UNSEEN} onClick={refocus}><boxGeometry args={[0.44, 0.34, 0.36]} /></mesh>
      <Post things={things} sealToolRef={sealToolRef} tex={tex} />
    </group>
  );
}
