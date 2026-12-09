"use client";

// The drafting studio (about): where a Forward Deployed Engineer works. A real room, built from small parts:
// the drafting table with the method drawn as a blueprint, the tool pegboard (the tech stack, one painted row per
// trade), the globe by the window with a pin in every place a language comes from, the corkboard of the Copenhagen
// pitch, and the things a studio collects (books, plants, a plan chest, a reading chair). Every word on a sheet, tag
// or card comes from aboutData. Motion is quiet: the globe turns, the drafting lamp breathes, a pencil draws a line.
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { ROOMS, STUDIO } from "@/lib/centre/world";
import { getCentre } from "@/lib/centre/store";
import { aboutData } from "@/components/about/aboutData";
import { signTexture } from "../exhibits/maquette";

const R = ROOMS.studio;
const WX = R.x0 + 0.175; // inner face of the left wall
const WZ = R.z0 + 0.175; // inner face of the back partition
const RX = R.x1 - 0.175; // inner face of the right partition
const FZ = R.z1 - 0.175; // inner face of the street sill
const T = STUDIO.table, P = STUDIO.pegboard, G = STUDIO.globe, C = STUDIO.cork;
const TILT = 0.42; // the drafting board's rake
// The pegboard hangs 0.95 m streetward of its anchor and is 4.5 m long: the toolkit shot looks at the anchor with the
// page's label over the right third of the frame, so this is where all five columns of tags stay in view.
const PEG = { w: 4.5, z: P.z + 0.95 };

// ---- shared materials: the whole room costs a few dozen ----
const S = (color, roughness = 0.7, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
const CACHE = {};
const col = (hex, r = 0.7) => (CACHE[hex + r] ??= S(hex, r));
const M = {
  oak: S("#b88d5c", 0.55),
  oakDark: S("#6b4a30", 0.6),
  walnut: S("#4e3322", 0.5),
  steel: S("#2e3135", 0.42, { metalness: 0.6 }),
  chrome: S("#c4c7cb", 0.22, { metalness: 0.9 }),
  brass: S("#b8904f", 0.32, { metalness: 0.8 }),
  enamel: S("#5f7d6c", 0.42),
  ink: S("#23201d", 0.6),
  paper: S("#efe8da", 0.9),
  red: S("#b3413a", 0.45),
  rubber: S("#141414", 0.9),
  chest: S("#87968a", 0.55, { metalness: 0.15 }),
  fabric: S("#4f7880", 0.95),
  pillow: S("#c99a3e", 0.95),
  pot: S("#b8643f", 0.8),
  soil: S("#3a2a1e", 1),
  leaf: S("#5d8a56", 0.7, { side: THREE.DoubleSide }),
  leaf2: S("#7aa268", 0.7, { side: THREE.DoubleSide }),
  pine: S("#d9b98a", 0.8),
  acrylic: new THREE.MeshStandardMaterial({ color: "#e4efe9", roughness: 0.08, transparent: true, opacity: 0.42, depthWrite: false }),
  amber: new THREE.MeshStandardMaterial({ color: "#e0a548", roughness: 0.1, transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide }),
  mint: new THREE.MeshStandardMaterial({ color: "#7fb39a", roughness: 0.1, transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide }),
  bulb: new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.3, 1.4), toneMapped: false }),
  shadeLit: S("#efe1c4", 0.9, { emissive: "#f3d39a", emissiveIntensity: 0.55, side: THREE.DoubleSide }),
  chalk: new THREE.MeshBasicMaterial({ color: "#e6eefa", transparent: true, opacity: 0.85 }),
};

// ---- canvas painting: every sheet, tag and card is drawn once ----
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
const loadImg = (src) =>
  new Promise((res) => {
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = () => res(null);
    i.src = src;
  });
// a texture drawn now with blanks, and drawn again once its pictures (icons, flags, the portrait) arrive
function paintWith(srcs, w, h, draw) {
  const t = paint(w, h, (g) => draw(g, w, h, []));
  Promise.all(srcs.map(loadImg)).then((imgs) => {
    draw(t.image.getContext("2d"), w, h, imgs);
    t.needsUpdate = true;
  });
  return t;
}
const SANS = "ui-sans-serif, system-ui, -apple-system, Helvetica, Arial, sans-serif";
const MONO = "ui-monospace, Menlo, monospace";
const HAND = "'Bradley Hand', 'Segoe Print', 'Marker Felt', cursive";
// write text no wider than maxW, shrinking the type until it fits
function fitText(g, text, x, y, maxW, size, weight = 600, family = SANS) {
  let s = size;
  do g.font = `${weight} ${s}px ${family}`;
  while (g.measureText(text).width > maxW && --s > 8);
  g.fillText(text, x, y);
}
// draw an image inside a box, keeping its aspect (contain) or filling it (cover)
function drawFit(g, img, x, y, w, h, cover = false) {
  const a = img.width / img.height, b = w / h;
  const k = cover ? (a > b ? h / img.height : w / img.width) : a > b ? w / img.width : h / img.height;
  const iw = img.width * k, ih = img.height * k;
  if (cover) {
    g.save();
    g.beginPath();
    g.rect(x, y, w, h);
    g.clip();
  }
  g.drawImage(img, x + (w - iw) / 2, y + (h - ih) / 2, iw, ih);
  if (cover) g.restore();
}
const arrow = (g, x0, y0, x1, y1, head = 18) => {
  const a = Math.atan2(y1 - y0, x1 - x0);
  g.beginPath();
  g.moveTo(x0, y0);
  g.lineTo(x1, y1);
  g.stroke();
  g.beginPath();
  g.moveTo(x1, y1);
  g.lineTo(x1 - head * Math.cos(a - 0.4), y1 - head * Math.sin(a - 0.4));
  g.lineTo(x1 - head * Math.cos(a + 0.4), y1 - head * Math.sin(a + 0.4));
  g.closePath();
  g.fill();
};

// The blueprint: the method, five stages left to right, with the feedback loop back to the start.
const STAGES = [
  ["DISCOVER", "sit with the people,", "find the real need"],
  ["DATA", "engineer the data", "the problem runs on"],
  ["AI WORKFLOWS", "ML and agents", "where they pay off"],
  ["PLATFORM", "built for their stack", "and their constraints"],
  ["DEPLOY", "ship to production,", "measure, iterate"],
];
function blueprint() {
  return paint(2048, 1250, (g, w, h) => {
    const bg = g.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, "#22588f");
    bg.addColorStop(1, "#1a4677");
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1600; i++) {
      g.fillStyle = `rgba(255,255,255,${rand(i) * 0.03})`;
      g.fillRect(rand(i + 1) * w, rand(i + 2) * h, 2 + rand(i + 3) * 40, 1 + rand(i + 4) * 5);
    }
    for (const [step, a] of [[32, 0.06], [160, 0.12]]) {
      g.strokeStyle = `rgba(215,232,255,${a})`;
      g.lineWidth = 1.5;
      for (let x = 0; x <= w; x += step) g.beginPath(), g.moveTo(x, 0), g.lineTo(x, h), g.stroke();
      for (let y = 0; y <= h; y += step) g.beginPath(), g.moveTo(0, y), g.lineTo(w, y), g.stroke();
    }
    const ink = "rgba(242,247,255,0.94)", faint = "rgba(242,247,255,0.6)";
    g.strokeStyle = ink;
    g.fillStyle = ink;
    g.lineWidth = 5;
    g.strokeRect(40, 40, w - 80, h - 80);
    g.lineWidth = 2;
    g.strokeRect(56, 56, w - 112, h - 112);
    // zone marks round the border
    g.font = `500 20px ${MONO}`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    for (let i = 0; i < 8; i++) {
      const x = 56 + ((w - 112) / 8) * (i + 0.5);
      g.fillText(String(i + 1), x, 48);
      g.fillText(String(i + 1), x, h - 48);
    }
    "ABCD".split("").forEach((l, i) => {
      const y = 56 + ((h - 112) / 4) * (i + 0.5);
      g.fillText(l, 48, y);
      g.fillText(l, w - 48, y);
    });
    // title
    g.textAlign = "left";
    g.textBaseline = "alphabetic";
    g.font = `700 60px ${MONO}`;
    g.fillText("THE METHOD", 112, 160);
    g.font = `500 28px ${MONO}`;
    g.fillStyle = faint;
    g.fillText("HOW A FORWARD DEPLOYED ENGINEER TAKES A REAL PROBLEM TO A SYSTEM IN PRODUCTION", 112, 206);
    g.fillStyle = ink;

    const cy = 575, bw = 270, bh = 230, xs = STAGES.map((_, i) => 245 + i * 389.5);
    // dimension line over the whole run
    g.lineWidth = 2;
    const dy = 300, xa = xs[0] - bw / 2, xb = xs[4] + bw / 2;
    arrow(g, (xa + xb) / 2 - 260, dy, xa, dy, 16);
    arrow(g, (xa + xb) / 2 + 260, dy, xb, dy, 16);
    for (const x of [xa, xb]) g.beginPath(), g.moveTo(x, dy - 22), g.lineTo(x, dy + 40), g.stroke();
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = `600 26px ${MONO}`;
    g.fillText("END TO END · EMBEDDED WITH THE TEAM", (xa + xb) / 2, dy);

    STAGES.forEach(([name, n1, n2], i) => {
      const x = xs[i];
      // the stage box with corner ticks
      g.fillStyle = "rgba(255,255,255,0.05)";
      g.fillRect(x - bw / 2, cy - bh / 2, bw, bh);
      g.fillStyle = ink;
      g.lineWidth = 3;
      g.strokeRect(x - bw / 2, cy - bh / 2, bw, bh);
      g.lineWidth = 2;
      for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        const px = x + (sx * bw) / 2, py = cy + (sy * bh) / 2;
        g.beginPath();
        g.moveTo(px + sx * 14, py);
        g.lineTo(px - sx * 0, py);
        g.lineTo(px, py + sy * 14);
        g.stroke();
      }
      // number bubble
      g.beginPath();
      g.arc(x, cy - bh / 2 - 46, 26, 0, Math.PI * 2);
      g.stroke();
      g.beginPath();
      g.moveTo(x, cy - bh / 2 - 20);
      g.lineTo(x, cy - bh / 2);
      g.stroke();
      g.font = `700 24px ${MONO}`;
      g.fillText(`0${i + 1}`, x, cy - bh / 2 - 45);
      // the icon
      g.lineWidth = 5;
      g.lineCap = g.lineJoin = "round";
      icon(g, i, x, cy);
      g.lineCap = g.lineJoin = "miter";
      // name and note
      g.font = `700 38px ${MONO}`;
      g.fillText(name, x, cy + bh / 2 + 50);
      g.font = `500 26px ${SANS}`;
      g.fillStyle = faint;
      g.fillText(n1, x, cy + bh / 2 + 94);
      g.fillText(n2, x, cy + bh / 2 + 126);
      g.fillStyle = ink;
      if (i < 4) {
        g.lineWidth = 3;
        arrow(g, x + bw / 2 + 16, cy, xs[i + 1] - bw / 2 - 16, cy, 20);
      }
    });
    // the feedback loop: deploy feeds the next discovery
    const ly = 935;
    g.lineWidth = 3;
    g.setLineDash([18, 12]);
    g.beginPath();
    g.moveTo(xs[4], cy + bh / 2 + 150);
    g.lineTo(xs[4], ly);
    g.lineTo(xs[0], ly);
    g.lineTo(xs[0], cy + bh / 2 + 165);
    g.stroke();
    g.setLineDash([]);
    arrow(g, xs[0], ly - 40, xs[0], cy + bh / 2 + 150, 20);
    g.fillStyle = "#1d4c80";
    g.fillRect((xs[0] + xs[4]) / 2 - 330, ly - 22, 660, 44);
    g.fillStyle = ink;
    g.font = `600 26px ${MONO}`;
    g.fillText("FEEDBACK · MEASURE · LEARN · ITERATE", (xs[0] + xs[4]) / 2, ly);

    // notes, bottom left
    g.textAlign = "left";
    g.font = `700 26px ${MONO}`;
    g.fillText("NOTES", 112, 1010);
    g.font = `500 23px ${MONO}`;
    ["1. EVERY PROBLEM DESERVES A WELL-THOUGHT-OUT SOLUTION.", "2. SOLVE FOR THE ACTUAL NEEDS OF THE PEOPLE INVOLVED.", "3. RESPECT REAL-WORLD CONSTRAINTS. STRATEGY BEFORE TOOLS."].forEach((t, i) =>
      g.fillText(t, 112, 1050 + i * 36)
    );
    // title block, bottom right
    const tx = 1290, ty = 985, tw = 648, th = 165;
    g.lineWidth = 3;
    g.strokeRect(tx, ty, tw, th);
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(tx, ty + 80);
    g.lineTo(tx + tw, ty + 80);
    g.moveTo(tx + 200, ty + 80);
    g.lineTo(tx + 200, ty + th);
    g.moveTo(tx + 520, ty + 80);
    g.lineTo(tx + 520, ty + th);
    g.stroke();
    g.font = `700 34px ${MONO}`;
    g.fillText("E. LIM · METHOD · SHEET 1 OF 1", tx + 22, ty + 52);
    g.font = `500 16px ${MONO}`;
    g.fillStyle = faint;
    g.fillText("DRAWN", tx + 14, ty + 104);
    g.fillText("ROLE", tx + 214, ty + 104);
    g.fillText("REV", tx + 534, ty + 104);
    g.fillStyle = ink;
    g.font = `600 24px ${MONO}`;
    g.fillText("E. LIM", tx + 14, ty + 140);
    g.fillText("FORWARD DEPLOYED ENG.", tx + 214, ty + 140);
    g.fillText("A", tx + 534, ty + 140);
  });
}
// the five line drawings on the sheet
function icon(g, i, x, y) {
  const ring = (cx, cy, r) => (g.beginPath(), g.arc(cx, cy, r, 0, Math.PI * 2), g.stroke());
  if (i === 0) {
    // a magnifier over a question
    ring(x - 18, y - 14, 58);
    g.lineWidth = 12;
    g.beginPath();
    g.moveTo(x + 24, y + 28);
    g.lineTo(x + 78, y + 82);
    g.stroke();
    g.font = `700 64px ${SANS}`;
    g.fillText("?", x - 18, y - 10);
  } else if (i === 1) {
    // a database: stacked discs
    const rx = 74, ry = 22;
    g.beginPath();
    g.ellipse(x, y - 62, rx, ry, 0, 0, Math.PI * 2);
    g.stroke();
    for (const dy of [-18, 26, 70]) {
      g.beginPath();
      g.ellipse(x, y + dy, rx, ry, 0, 0, Math.PI);
      g.stroke();
    }
    g.beginPath();
    g.moveTo(x - rx, y - 62);
    g.lineTo(x - rx, y + 70);
    g.moveTo(x + rx, y - 62);
    g.lineTo(x + rx, y + 70);
    g.stroke();
  } else if (i === 2) {
    // a workflow graph: models and agents passing work along, with a loop back
    const n = [[-82, -44], [-82, 50], [0, 2], [82, -50], [82, 46]];
    g.lineWidth = 3;
    for (const [a, b] of [[0, 2], [1, 2], [2, 3], [2, 4]]) arrow(g, x + n[a][0], y + n[a][1], x + n[b][0] - (n[b][0] - n[a][0]) * 0.22, y + n[b][1] - (n[b][1] - n[a][1]) * 0.22, 12);
    g.beginPath();
    g.arc(x, y - 52, 30, Math.PI * 0.85, Math.PI * 0.15, false);
    g.stroke();
    g.lineWidth = 5;
    n.forEach(([a, b], k) => {
      g.fillStyle = "#1f5088";
      g.beginPath();
      g.arc(x + a, y + b, k === 2 ? 24 : 16, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    });
    g.fillStyle = "rgba(242,247,255,0.94)";
  } else if (i === 3) {
    // a platform: three slabs stacked in isometric
    for (const dy of [52, 8, -36]) {
      g.fillStyle = "#1f5088";
      g.beginPath();
      g.moveTo(x - 96, y + dy);
      g.lineTo(x, y + dy - 38);
      g.lineTo(x + 96, y + dy);
      g.lineTo(x, y + dy + 38);
      g.closePath();
      g.fill();
      g.stroke();
    }
    g.fillStyle = "rgba(242,247,255,0.94)";
  } else {
    // deploy: a rocket leaving its pad
    g.beginPath();
    g.moveTo(x, y - 92);
    g.quadraticCurveTo(x + 44, y - 44, x + 30, y + 34);
    g.lineTo(x - 30, y + 34);
    g.quadraticCurveTo(x - 44, y - 44, x, y - 92);
    g.stroke();
    ring(x, y - 28, 13);
    for (const s of [-1, 1]) {
      g.beginPath();
      g.moveTo(x + s * 34, y + 4);
      g.lineTo(x + s * 58, y + 44);
      g.lineTo(x + s * 28, y + 34);
      g.stroke();
    }
    g.lineWidth = 3;
    g.setLineDash([8, 8]);
    for (const dx of [-14, 0, 14]) g.beginPath(), g.moveTo(x + dx, y + 48), g.lineTo(x + dx * 1.4, y + 88), g.stroke();
    g.setLineDash([]);
  }
}

// ---- small parts ----
const UP = new THREE.Vector3(0, 1, 0);
// a rod between two points (arms, legs, wires, pins, string)
function Rod({ a, b, r = 0.01, m, seg = 8 }) {
  const A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A);
  const len = d.length();
  const q = new THREE.Quaternion().setFromUnitVectors(UP, d.clone().normalize());
  return (
    <mesh material={m} position={A.addScaledVector(d, 0.5).toArray()} quaternion={q}>
      <cylinderGeometry args={[r, r, len, seg]} />
    </mesh>
  );
}
const Box = ({ s, m, ...p }) => (
  <mesh material={m} {...p}>
    <boxGeometry args={s} />
  </mesh>
);
const Cyl = ({ r, r2 = r, h, seg = 20, open = false, m, ...p }) => (
  <mesh material={m} {...p}>
    <cylinderGeometry args={[r, r2, h, seg, 1, open]} />
  </mesh>
);
// a pencil, tip at the origin, body up +y
function Pencil({ color, ...p }) {
  return (
    <group {...p}>
      <Cyl r={0.0045} h={0.16} seg={6} m={col(color, 0.5)} position-y={0.098} />
      <Cyl r={0.0045} r2={0.0008} h={0.018} seg={6} m={M.pine} position-y={0.009} />
      <Cyl r={0.0046} h={0.012} seg={6} m={M.brass} position-y={0.17} />
    </group>
  );
}

// ---- the drafting table ----
function DraftingTable() {
  const tex = useMemo(() => blueprint(), []);
  const setSq = useMemo(() => {
    const tri = (a, b, inset) => {
      const s = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(a, 0), new THREE.Vector2(0, b)]);
      const k = inset, ai = a - k * (1 + a / b) * 1.6, bi = b - k * (1 + b / a) * 1.6;
      s.holes.push(new THREE.Path([new THREE.Vector2(k, k), new THREE.Vector2(k + ai, k), new THREE.Vector2(k, k + bi)]));
      return new THREE.ExtrudeGeometry(s, { depth: 0.003, bevelEnabled: false });
    };
    return [tri(0.3, 0.3, 0.045), tri(0.36, 0.21, 0.04)];
  }, []);
  const pencil = useRef(), line = useRef(), light = useRef();
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    // the pencil draws along the parallel rule for 14 s, lifts, and goes back for 4 s
    const c = t % 18, x0 = -0.85, span = 1.7;
    let x, lift, len, fade;
    if (c < 14) {
      x = x0 + span * THREE.MathUtils.smootherstep(c, 0, 14);
      lift = 0;
      len = x - x0;
      fade = 1;
    } else {
      const u = THREE.MathUtils.smoothstep(c, 14.3, 17.7);
      x = x0 + span * (1 - u);
      lift = Math.sin(Math.min(1, (c - 14) / 3.8) * Math.PI) * 0.05;
      len = span;
      fade = 1 - THREE.MathUtils.smoothstep(c, 14, 15.2);
    }
    pencil.current.position.set(x, 0.024 + lift, 0.289);
    line.current.position.x = x0 + len / 2;
    line.current.scale.x = Math.max(0.001, len);
    M.chalk.opacity = 0.85 * fade;
    // the lamp breathes, as a warm filament does
    light.current.intensity = 4.2 * (1 + 0.07 * Math.sin(t * 0.9) + 0.025 * Math.sin(t * 2.3));
  });
  // the lamp: clamp at the board's top-left corner, two arms, a head over the sheet
  const P0 = [-1.08, 1.7, -0.66], P1 = [-0.86, 2.3, -0.4], P2 = [-0.42, 2.04, -0.04];
  return (
    <group position={[T.x, 0, T.z]}>
      {/* two steel trestles with a crank, braced by a stretcher */}
      {[-1, 1].map((sx) => (
        <group key={sx} position-x={sx * 0.85}>
          {[-1, 1].map((sz) => (
            <group key={sz}>
              <Rod a={[0, 0.04, sz * 0.42]} b={[0, 0.96, sz * 0.2]} r={0.02} m={M.steel} />
              <Box s={[0.065, 0.045, 0.05]} m={M.rubber} position={[0, 0.022, sz * 0.46]} />
            </group>
          ))}
          <Box s={[0.055, 0.04, 0.9]} m={M.steel} position-y={0.03} />
          <Box s={[0.04, 0.035, 0.66]} m={M.steel} position-y={0.45} />
          <Box s={[0.055, 0.5, 0.055]} m={M.steel} position-y={0.71} />
          <Box s={[0.06, 0.04, 0.5]} m={M.steel} position-y={0.975} />
          <Box s={[0.075, 0.09, 0.11]} m={M.steel} position-y={1.03} />
          <Cyl r={0.022} h={0.03} m={M.brass} rotation-z={Math.PI / 2} position={[sx * 0.05, 1.03, 0]} />
          {sx > 0 && (
            <group>
              <Box s={[0.1, 0.1, 0.1]} m={M.steel} position-y={0.62} />
              <Rod a={[0.05, 0.62, 0]} b={[0.16, 0.62, 0]} r={0.008} m={M.chrome} />
              <Rod a={[0.16, 0.62, 0]} b={[0.16, 0.52, 0.07]} r={0.008} m={M.chrome} />
              <Rod a={[0.16, 0.52, 0.07]} b={[0.23, 0.52, 0.07]} r={0.015} m={M.walnut} />
            </group>
          )}
        </group>
      ))}
      <Box s={[1.7, 0.04, 0.04]} m={M.steel} position-y={0.45} />

      {/* the board, raked toward the stool */}
      <group position-y={1.15} rotation-x={TILT}>
        <Box s={[2.2, 0.045, 1.4]} m={M.oak} />
        {[-1, 1].map((s) => <Box key={s} s={[0.06, 0.05, 1.25]} m={M.oakDark} position={[s * 0.85, -0.047, 0]} />)}
        <Box s={[2.2, 0.04, 0.04]} m={M.oakDark} position={[0, 0.03, 0.72]} />
        {/* the sheet, taped at its corners */}
        <mesh position={[0, 0.0235, -0.04]} rotation-x={-Math.PI / 2}>
          <planeGeometry args={[1.9, 1.16]} />
          <meshStandardMaterial map={tex} roughness={0.85} />
        </mesh>
        {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => (
          <mesh key={a + "" + b} material={M.paper} position={[a * 0.95, 0.025, -0.04 + b * 0.58]} rotation={[-Math.PI / 2, 0, a * b * 0.78]}>
            <planeGeometry args={[0.07, 0.03]} />
          </mesh>
        ))}
        {/* the parallel rule riding its wires over four pulleys */}
        <Box s={[2.08, 0.014, 0.075]} m={M.acrylic} position={[0, 0.031, 0.33]} />
        <Box s={[2.08, 0.016, 0.008]} m={M.ink} position={[0, 0.031, 0.2925]} />
        {[-1, 1].map((s) => (
          <group key={s}>
            <Box s={[0.04, 0.03, 0.09]} m={M.steel} position={[s * 1.06, 0.035, 0.33]} />
            <Rod a={[s * 1.075, 0.027, -0.66]} b={[s * 1.075, 0.027, 0.66]} r={0.0022} m={M.chrome} />
            {[-0.66, 0.66].map((z) => <Cyl key={z} r={0.018} h={0.012} m={M.brass} position={[s * 1.075, 0.03, z]} />)}
          </group>
        ))}
        {/* the line being drawn, and the pencil drawing it */}
        <mesh ref={line} material={M.chalk} position={[0, 0.0242, 0.289]} rotation-x={-Math.PI / 2}>
          <planeGeometry args={[1, 0.003]} />
        </mesh>
        <group ref={pencil}>
          <Pencil color="#d9a441" rotation={[0.25, 0, -0.5]} />
        </group>
        {/* T-square on the left edge, set squares resting on the blade */}
        <Box s={[0.05, 0.03, 0.55]} m={M.walnut} position={[-1.13, 0.005, 0.38]} />
        <Box s={[0.92, 0.006, 0.06]} m={M.acrylic} position={[-0.64, 0.027, 0.5]} />
        <Box s={[0.92, 0.007, 0.004]} m={M.ink} position={[-0.64, 0.027, 0.47]} />
        <mesh geometry={setSq[1]} material={M.amber} position={[-0.92, 0.026, 0.465]} rotation-x={-Math.PI / 2} />
        <mesh geometry={setSq[0]} material={M.mint} position={[0.5, 0.026, 0.55]} rotation={[-Math.PI / 2, 0, 0.42]} />
        {/* pencils on the ledge, a scale rule, an eraser and tape */}
        {[["#d9a441", 0.25], ["#5f7d6c", 0.42], ["#b9694b", 0.75]].map(([c, x], i) => (
          <Pencil key={c} color={c} position={[x, 0.03, 0.665 - i * 0.012]} rotation={[0, 0.06 * i, Math.PI / 2]} />
        ))}
        <Cyl r={0.014} h={0.3} seg={3} m={col("#e8e4da", 0.5)} position={[0.82, 0.035, 0.08]} rotation={[0, 0.1, Math.PI / 2]} />
        <Box s={[0.05, 0.016, 0.026]} m={col("#e9c9c3", 0.8)} position={[0.72, 0.031, 0.6]} rotation-y={0.3} />
        <mesh material={col("#efe6d2", 0.6)} position={[0.98, 0.034, 0.6]} rotation-x={Math.PI / 2}>
          <torusGeometry args={[0.024, 0.009, 8, 20]} />
        </mesh>
      </group>

      {/* the drafting lamp */}
      <Box s={[0.07, 0.11, 0.07]} m={M.enamel} position={[-1.08, 1.42, -0.66]} />
      <Rod a={[-1.08, 1.45, -0.66]} b={P0} r={0.012} m={M.chrome} />
      <mesh material={M.enamel} position={P0}><sphereGeometry args={[0.025, 12, 10]} /></mesh>
      {[0, 0.028].map((o) => <Rod key={o} a={[P0[0], P0[1], P0[2] + o]} b={[P1[0], P1[1], P1[2] + o]} r={0.008} m={M.chrome} />)}
      <Rod a={[P0[0] + 0.03, P0[1] + 0.06, P0[2]]} b={[P1[0] + 0.01, P1[1] - 0.12, P1[2]]} r={0.006} m={M.brass} seg={6} />
      <mesh material={M.enamel} position={P1} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.024, 0.024, 0.06, 14]} /></mesh>
      {[0, 0.028].map((o) => <Rod key={o} a={[P1[0], P1[1], P1[2] + o]} b={[P2[0], P2[1] + 0.06, P2[2] + o]} r={0.008} m={M.chrome} />)}
      <group position={P2} rotation-z={0.37}>
        <Cyl r={0.03} r2={0.038} h={0.07} m={M.enamel} position-y={0.04} />
        <Cyl r={0.04} r2={0.12} h={0.16} open m={M.enamel} position-y={-0.06} />
        <mesh material={M.bulb} position-y={-0.1} rotation-x={Math.PI / 2}><circleGeometry args={[0.07, 20]} /></mesh>
        <pointLight ref={light} position-y={-0.16} intensity={4.2} distance={4} color="#ffd29a" />
      </group>

      {/* the stool: five-star base, gas column, foot ring, leather seat */}
      <group position={[0.25, 0, 1.25]}>
        {[0, 1, 2, 3, 4].map((k) => {
          const a = (k / 5) * Math.PI * 2, c = Math.cos(a) * 0.28, s = Math.sin(a) * 0.28;
          return (
            <group key={k}>
              <Rod a={[0, 0.1, 0]} b={[c, 0.05, s]} r={0.016} m={M.steel} />
              <mesh material={M.rubber} position={[c, 0.028, s]}><sphereGeometry args={[0.026, 10, 8]} /></mesh>
            </group>
          );
        })}
        <Rod a={[0, 0.08, 0]} b={[0, 0.74, 0]} r={0.024} m={M.chrome} />
        <mesh material={M.chrome} position-y={0.4} rotation-x={Math.PI / 2}><torusGeometry args={[0.2, 0.01, 8, 32]} /></mesh>
        {[0, 2.1, 4.2].map((a) => <Rod key={a} a={[0, 0.4, 0]} b={[Math.cos(a) * 0.2, 0.4, Math.sin(a) * 0.2]} r={0.007} m={M.chrome} />)}
        <Cyl r={0.12} h={0.03} m={M.steel} position-y={0.725} />
        <Cyl r={0.2} r2={0.19} h={0.07} seg={28} m={col("#8a4a36", 0.6)} position-y={0.77} />
      </group>

      {/* a bin of rolled drawings */}
      <group position={[1.45, 0, 0.45]}>
        <Cyl r={0.14} r2={0.12} h={0.55} open seg={20} m={col("#3d4a45", 0.6)} position-y={0.275} />
        <Cyl r={0.12} h={0.01} m={col("#3d4a45", 0.6)} position-y={0.01} />
        {[[0.04, 0.02, "#2a5a8f", 0.9], [-0.05, 0.03, "#efe8da", 0.8], [0.02, -0.06, "#dfe7ef", 0.95], [-0.03, -0.02, "#2a5a8f", 0.75]].map(([x, z, c, h], i) => (
          <Rod key={i} a={[x * 0.6, 0.02, z * 0.6]} b={[x * 2.2, h, z * 2.2]} r={0.024 + i * 0.003} m={col(c, 0.85)} seg={12} />
        ))}
      </group>
    </group>
  );
}

// ---- the tool pegboard: the tech stack, one painted row per trade ----
function holes() {
  return paint(128, 128, (g, w, h) => {
    g.fillStyle = "#c6a273";
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) {
      g.fillStyle = rand(i) > 0.5 ? "rgba(255,240,210,0.06)" : "rgba(90,60,30,0.07)";
      g.fillRect(rand(i + 1) * w, rand(i + 2) * h, 2 + rand(i + 3) * 12, 1);
    }
    for (let x = 16; x < w; x += 32)
      for (let y = 16; y < h; y += 32) {
        g.fillStyle = "rgba(255,235,200,0.35)";
        g.beginPath();
        g.arc(x + 0.8, y + 1.2, 5.2, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = "#2a1d12";
        g.beginPath();
        g.arc(x, y, 4.6, 0, Math.PI * 2);
        g.fill();
      }
  }, [PEG.w / 0.2, P.h / 0.2]);
}
function tagTexture(item, color) {
  return paintWith([item.icon], 256, 232, (g, w, h, [img]) => {
    g.fillStyle = "#f1e9d8";
    g.fillRect(0, 0, w, h);
    g.fillStyle = color;
    g.fillRect(0, 0, w, 36);
    g.fillStyle = "#2a1d12";
    g.beginPath();
    g.arc(w / 2, 18, 7, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "rgba(60,40,20,0.35)";
    g.lineWidth = 3;
    g.strokeRect(1.5, 1.5, w - 3, h - 3);
    if (img) drawFit(g, img, w / 2 - 62, 50, 124, 112);
    g.fillStyle = "#2b2622";
    g.textAlign = "center";
    g.textBaseline = "middle";
    fitText(g, item.name, w / 2, 197, w - 24, 26, 650);
  });
}
function headerTexture(group, k) {
  return paint(512, 232, (g, w, h) => {
    g.fillStyle = group.color;
    g.fillRect(0, 0, w, h);
    g.fillStyle = "rgba(0,0,0,0.12)";
    g.fillRect(0, h - 14, w, 14);
    g.strokeStyle = "rgba(255,255,255,0.55)";
    g.lineWidth = 3;
    g.strokeRect(12, 12, w - 24, h - 24);
    g.fillStyle = "#fffaf0";
    g.textAlign = "left";
    g.textBaseline = "middle";
    g.font = `600 24px ${MONO}`;
    g.fillText(`NO. ${k + 1} · ${group.items.length} TOOLS`, 34, 52);
    const words = group.title.toUpperCase().split(" ");
    const lines = words.length > 2 ? [words.slice(0, 2).join(" "), words.slice(2).join(" ")] : [words.join(" ")];
    lines.forEach((l, i) => fitText(g, l, 34, lines.length > 1 ? 118 + i * 52 : 140, w - 68, 48, 800));
  });
}
function Pegboard() {
  const tex = useMemo(
    () => ({
      holes: holes(),
      rows: aboutData.techStack.map((grp, k) => ({ head: headerTexture(grp, k), tags: grp.items.map((it) => tagTexture(it, grp.color)) })),
    }),
    []
  );
  return (
    <group position={[WX, P.y, PEG.z]} rotation-y={Math.PI / 2}>
      <mesh position-z={0.045}>
        <planeGeometry args={[PEG.w, P.h]} />
        <meshStandardMaterial map={tex.holes} roughness={0.85} />
      </mesh>
      {[-1, 1].map((s) => (
        <group key={s}>
          <Box s={[PEG.w + 0.12, 0.06, 0.07]} m={M.oak} position={[0, s * (P.h / 2 + 0.03), 0.035]} />
          <Box s={[0.06, P.h, 0.07]} m={M.oak} position={[s * (PEG.w / 2 + 0.03), 0, 0.035]} />
        </group>
      ))}
      {aboutData.techStack.map((grp, k) => {
        const y = P.h / 2 - 0.325 - k * 0.65;
        return (
          <group key={grp.title} position-y={y}>
            {/* the trade's painted header and the colour band along its row */}
            <mesh position={[-PEG.w / 2 + 0.55, 0.0, 0.055]}>
              <boxGeometry args={[0.9, 0.42, 0.014]} />
              <meshStandardMaterial map={tex.rows[k].head} roughness={0.6} />
            </mesh>
            <mesh position={[0.1, -0.3, 0.047]}>
              <planeGeometry args={[PEG.w - 0.5, 0.022]} />
              <meshStandardMaterial color={grp.color} roughness={0.6} />
            </mesh>
            {grp.items.map((it, j) => {
              const x = -0.9 + j * 0.64;
              return (
                <group key={it.name} position-x={x}>
                  <Rod a={[0, 0.21, 0.045]} b={[0, 0.21, 0.12]} r={0.006} m={M.chrome} seg={6} />
                  <Rod a={[0, 0.21, 0.12]} b={[0, 0.24, 0.126]} r={0.006} m={M.chrome} seg={6} />
                  <mesh position={[0, 0.03, 0.075]} rotation-z={(rand(k * 9 + j) - 0.5) * 0.07}>
                    <boxGeometry args={[0.44, 0.4, 0.006]} />
                    <meshStandardMaterial map={tex.rows[k].tags[j]} roughness={0.7} />
                  </mesh>
                </group>
              );
            })}
          </group>
        );
      })}
    </group>
  );
}

// the plan chest under the pegboard: six flat-file drawers, and the tools left out on its top
function PlanChest() {
  const x = WX + 0.45, top = 0.92;
  return (
    <group position-z={PEG.z}>
      <Box s={[0.86, 0.06, 1.94]} m={M.ink} position={[x, 0.03, 0]} />
      <Box s={[0.9, 0.84, 2.0]} m={M.chest} position={[x, 0.48, 0]} />
      <Box s={[0.96, 0.04, 2.06]} m={M.oak} position={[x + 0.02, top, 0]} />
      {[0, 1, 2, 3, 4, 5].map((k) => {
        const y = 0.13 + k * 0.13;
        return (
          <group key={k}>
            <Box s={[0.02, 0.118, 1.92]} m={M.chest} position={[WX + 0.905, y, 0]} />
            <Rod a={[WX + 0.935, y - 0.01, -0.16]} b={[WX + 0.935, y - 0.01, 0.16]} r={0.008} m={M.brass} />
            <Box s={[0.006, 0.042, 0.13]} m={M.brass} position={[WX + 0.917, y + 0.02, 0.62]} />
            <Box s={[0.004, 0.03, 0.11]} m={M.paper} position={[WX + 0.92, y + 0.02, 0.62]} />
          </group>
        );
      })}
      {/* tape measure, a mug of pens, sketchbooks, dividers, a steel rule, a cactus */}
      <group position={[WX + 0.5, top + 0.02, -0.72]}>
        <Cyl r={0.045} h={0.04} m={col("#d9a441", 0.45)} rotation-z={Math.PI / 2} position-y={0.045} />
        <Box s={[0.042, 0.004, 0.05]} m={M.chrome} position={[0.02, 0.006, 0.05]} />
      </group>
      <group position={[WX + 0.45, top + 0.02, -0.38]}>
        <Cyl r={0.045} r2={0.042} h={0.1} m={col("#b9694b", 0.4)} position-y={0.05} />
        <mesh material={col("#b9694b", 0.4)} position={[0.045, 0.05, 0]}><torusGeometry args={[0.026, 0.007, 8, 16]} /></mesh>
        {[["#2a5a8f", 0.02, 0.01], ["#d9a441", -0.015, 0.02], ["#23201d", 0.0, -0.02], ["#5f7d6c", 0.025, -0.015], ["#b3413a", -0.02, -0.01]].map(([c, a, b]) => (
          <Rod key={c} a={[a * 0.5, 0.03, b * 0.5]} b={[a * 4, 0.2, b * 4]} r={0.0045} m={col(c, 0.5)} seg={6} />
        ))}
      </group>
      {[["#3d5c8a", 0], ["#7a3b34", 0.12], ["#8fae8b", -0.08]].map(([c, r], i) => (
        <Box key={c} s={[0.3, 0.022, 0.22]} m={col(c, 0.85)} position={[WX + 0.45, top + 0.031 + i * 0.023, 0.22]} rotation-y={r} />
      ))}
      <Rod a={[WX + 0.6, top + 0.03, 0.62]} b={[WX + 0.48, top + 0.025, 0.74]} r={0.004} m={M.chrome} />
      <Rod a={[WX + 0.6, top + 0.03, 0.62]} b={[WX + 0.72, top + 0.025, 0.72]} r={0.004} m={M.chrome} />
      <Box s={[0.025, 0.003, 0.5]} m={M.chrome} position={[WX + 0.78, top + 0.022, 0.1]} rotation-y={0.05} />
      <group position={[WX + 0.4, top + 0.02, 0.85]}>
        <Cyl r={0.05} r2={0.04} h={0.08} m={M.pot} position-y={0.04} />
        <Cyl r={0.03} r2={0.034} h={0.14} m={M.leaf} position-y={0.15} />
        <Cyl r={0.014} h={0.07} m={M.leaf} position={[0.035, 0.15, 0]} rotation-z={-0.5} />
      </group>
    </group>
  );
}

// ---- the globe of spoken languages ----
// rough coastlines as lon/lat rings: enough to read as the world at a glance, and to set the pins on land
const LAND = [
  [[-168, 66], [-162, 70], [-140, 70], [-120, 72], [-95, 72], [-80, 73], [-62, 66], [-56, 52], [-66, 45], [-70, 42], [-76, 35], [-81, 31], [-80, 25], [-84, 30], [-90, 29], [-97, 27], [-97, 22], [-92, 18], [-87, 21], [-84, 15], [-83, 10], [-78, 8], [-80, 7], [-86, 12], [-92, 15], [-105, 20], [-110, 24], [-112, 30], [-118, 34], [-124, 40], [-124, 48], [-133, 56], [-146, 61], [-158, 58], [-165, 62]],
  [[-50, 60], [-42, 60], [-22, 70], [-18, 80], [-35, 83], [-60, 82], [-72, 77], [-56, 70]],
  [[-80, 8], [-72, 12], [-62, 10], [-50, 0], [-35, -6], [-38, -13], [-40, -22], [-48, -26], [-58, -35], [-63, -40], [-66, -46], [-68, -52], [-74, -52], [-74, -42], [-71, -30], [-70, -18], [-76, -14], [-81, -5], [-80, 0], [-77, 4]],
  [[-10, 36], [-9, 43], [-2, 44], [-4, 48], [2, 51], [8, 54], [10, 57], [5, 62], [14, 67], [25, 71], [40, 68], [60, 70], [80, 73], [100, 77], [115, 73], [140, 72], [160, 70], [180, 68], [180, 62], [163, 58], [156, 51], [142, 53], [140, 46], [130, 42], [127, 38], [126, 35], [122, 37], [121, 31], [120, 26], [115, 22.4], [108, 21.5], [106, 17], [109, 12], [105, 9], [100, 13], [100.5, 10], [102, 6], [104, 2.5], [103.5, 1.3], [101, 2.6], [100.2, 5], [98.5, 8], [98, 11], [97, 16], [94, 19], [92, 22], [88, 22], [80, 15], [77, 8], [73, 17], [70, 22], [66, 25], [57, 25], [57, 23], [60, 22], [53, 17], [44, 13], [43, 17], [35, 28], [33, 31], [35, 36], [27, 37], [28, 41], [23, 40], [22, 37], [20, 40], [15, 40], [16, 38], [12, 44], [8, 44], [3, 43], [-1, 37], [-5, 36]],
  [[-17, 21], [-16, 28], [-10, 30], [-6, 36], [10, 37], [11, 33], [20, 31], [32, 31], [35, 28], [43, 12], [51, 12], [49, 6], [40, -3], [40, -15], [35, -22], [33, -27], [27, -34], [20, -35], [17, -30], [12, -18], [13, -8], [9, -1], [9, 4], [3, 6], [-8, 4], [-14, 10], [-17, 15]],
  [[35, 28], [39, 22], [43, 13], [52, 16], [59, 22], [57, 25], [51, 24], [48, 29], [36, 32]],
  [[114, -22], [122, -18], [130, -12], [137, -12], [142, -11], [146, -19], [153, -26], [150, -37], [141, -38], [135, -34], [131, -31], [118, -35], [115, -33]],
  [[-5.5, 50], [1.5, 51], [1.8, 53], [-2, 56], [-3, 58.6], [-6, 58], [-5, 55], [-3, 54], [-5, 52]],
  [[-10, 52], [-6, 52], [-6, 55], [-8, 55]],
  [[130, 31], [135, 34], [140, 36], [142, 40], [141, 45], [145, 44], [140, 41], [136, 37], [131, 35]],
  [[95, 5.5], [98, 4], [104, -2], [106, -6], [101, -3], [96, 3]],
  [[109, 1], [111, -3], [116, -4], [119, 1], [117, 7], [113, 4]],
  [[105, -6], [114, -7], [114, -8.5], [105, -7]],
  [[131, -1], [141, -3], [150, -10], [141, -9], [135, -4]],
  [[44, -25], [47, -25], [50, -15], [49, -12], [44, -17]],
  [[172, -34], [178, -38], [174, -41], [167, -46], [170, -46], [174, -41]],
  [[-24, 64], [-14, 64], [-14, 66], [-22, 66]],
  [[-180, -70], [-120, -73], [-60, -64], [-30, -76], [30, -69], [90, -66], [150, -68], [180, -70], [180, -90], [-180, -90]],
];
const LAND_TINT = ["#d8b97e", "#e7dcc0", "#c9a37f", "#b9c48f", "#d4a083", "#ccb26f", "#c7a9b5", "#d4a083", "#b9c48f", "#d8b97e", "#c9a37f", "#c9a37f", "#ccb26f", "#c7a9b5", "#d8b97e", "#b9c48f", "#d8b97e", "#eeeae0"];
function globeTexture() {
  return paint(2048, 1024, (g, w, h) => {
    const X = (lon) => ((lon + 180) / 360) * w, Y = (lat) => ((90 - lat) / 180) * h;
    const sea = g.createLinearGradient(0, 0, 0, h);
    sea.addColorStop(0, "#a9c2bd");
    sea.addColorStop(0.5, "#8fb1ad");
    sea.addColorStop(1, "#a9c2bd");
    g.fillStyle = sea;
    g.fillRect(0, 0, w, h);
    // the sea's hatching, as on an engraved map
    g.strokeStyle = "rgba(60,90,90,0.07)";
    g.lineWidth = 1;
    for (let y = 0; y < h; y += 6) g.beginPath(), g.moveTo(0, y), g.lineTo(w, y), g.stroke();
    LAND.forEach((ring, i) => {
      g.beginPath();
      ring.forEach(([lon, lat], k) => (k ? g.lineTo(X(lon), Y(lat)) : g.moveTo(X(lon), Y(lat))));
      g.closePath();
      g.fillStyle = LAND_TINT[i];
      g.fill();
      g.strokeStyle = "rgba(70,50,30,0.55)";
      g.lineWidth = 2;
      g.stroke();
    });
    // graticule, equator and tropics
    g.strokeStyle = "rgba(50,40,30,0.22)";
    g.lineWidth = 1.5;
    for (let lon = -180; lon <= 180; lon += 15) g.beginPath(), g.moveTo(X(lon), 0), g.lineTo(X(lon), h), g.stroke();
    for (let lat = -75; lat <= 75; lat += 15) g.beginPath(), g.moveTo(0, Y(lat)), g.lineTo(w, Y(lat)), g.stroke();
    g.strokeStyle = "rgba(140,50,40,0.5)";
    g.lineWidth = 2.5;
    g.setLineDash([14, 10]);
    for (const lat of [23.4, -23.4]) g.beginPath(), g.moveTo(0, Y(lat)), g.lineTo(w, Y(lat)), g.stroke();
    g.setLineDash([]);
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(0, Y(0));
    g.lineTo(w, Y(0));
    g.stroke();
    g.fillStyle = "rgba(40,70,75,0.55)";
    g.font = `italic 600 30px Georgia, serif`;
    g.textAlign = "center";
    [["PACIFIC OCEAN", -150, 8], ["ATLANTIC OCEAN", -35, 25], ["INDIAN OCEAN", 78, -22], ["PACIFIC OCEAN", 165, -20]].forEach(([t, lon, lat]) => g.fillText(t, X(lon), Y(lat)));
  });
}
function flagTexture(lang) {
  return paintWith([lang.icon], 256, 216, (g, w, h, [img]) => {
    g.fillStyle = "#f3ecdc";
    g.fillRect(0, 0, w, h);
    if (img) drawFit(g, img, 10, 10, w - 20, 142, true);
    g.strokeStyle = "rgba(40,30,20,0.6)";
    g.lineWidth = 4;
    g.strokeRect(2, 2, w - 4, h - 4);
    g.fillStyle = "#2b2622";
    g.textAlign = "center";
    g.textBaseline = "middle";
    fitText(g, lang.name.toUpperCase(), w / 2, 184, w - 20, 36, 800);
  });
}
function ringTexture() {
  return paint(512, 512, (g, w) => {
    const c = w / 2, k = c / 0.53;
    g.fillStyle = "#c9a86e";
    g.fillRect(0, 0, w, w);
    g.strokeStyle = "#3a2a1a";
    for (const r of [0.455, 0.47, 0.52]) {
      g.lineWidth = 1.5;
      g.beginPath();
      g.arc(c, c, r * k, 0, Math.PI * 2);
      g.stroke();
    }
    for (let d = 0; d < 360; d += 5) {
      const a = (d * Math.PI) / 180, r1 = d % 30 ? 0.49 : 0.5;
      g.lineWidth = d % 30 ? 1 : 2.5;
      g.beginPath();
      g.moveTo(c + Math.cos(a) * 0.47 * k, c + Math.sin(a) * 0.47 * k);
      g.lineTo(c + Math.cos(a) * r1 * k, c + Math.sin(a) * r1 * k);
      g.stroke();
    }
  });
}
// where each language is from: London, Beijing, Kuala Lumpur, Hong Kong (pins of different lengths so the three
// in Asia don't overlap)
const PINS = [[51.5, -0.13, 0.17], [39.9, 116.4, 0.26], [3.14, 101.7, 0.18], [22.3, 114.2, 0.1]];
const GR = 0.4; // globe radius
function Globe() {
  const spin = useRef();
  const tex = useMemo(() => ({ map: globeTexture(), ring: ringTexture(), flags: aboutData.spokenLanguages.map(flagTexture) }), []);
  const stand = useMemo(() => {
    const pts = [[0, 0], [0.26, 0], [0.27, 0.015], [0.26, 0.04], [0.2, 0.06], [0.12, 0.08], [0.08, 0.12], [0.06, 0.2], [0.05, 0.3], [0.065, 0.36], [0.085, 0.4], [0.065, 0.44], [0.045, 0.5], [0.04, 0.58], [0.055, 0.62], [0.075, 0.66], [0.07, 0.69], [0, 0.69]];
    return new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 32);
  }, []);
  const pins = useMemo(
    () =>
      PINS.map(([lat, lon, len]) => {
        const la = THREE.MathUtils.degToRad(lat), lo = THREE.MathUtils.degToRad(lon);
        const d = new THREE.Vector3(Math.cos(la) * Math.cos(lo), Math.sin(la), -Math.cos(la) * Math.sin(lo));
        return { pos: d.clone().multiplyScalar(GR).toArray(), q: new THREE.Quaternion().setFromUnitVectors(UP, d), len };
      }),
    []
  );
  useFrame((_, dt) => {
    spin.current.rotation.y += Math.min(dt, 0.05) * 0.22;
  });
  const Y0 = 1.12;
  return (
    <group position={[G.x, 0, G.z]}>
      <mesh geometry={stand} material={M.walnut} />
      {[0, 1, 2].map((k) => {
        const a = (k / 3) * Math.PI * 2 + 0.5;
        return <Rod key={k} a={[Math.cos(a) * 0.05, 0.68, Math.sin(a) * 0.05]} b={[Math.cos(a) * 0.49, Y0 - 0.01, Math.sin(a) * 0.49]} r={0.016} m={M.walnut} />;
      })}
      {/* the horizon ring, engraved with degrees */}
      <mesh position-y={Y0} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[0.45, 0.53, 64]} />
        <meshStandardMaterial map={tex.ring} roughness={0.55} side={THREE.DoubleSide} />
      </mesh>
      <mesh material={M.walnut} position-y={Y0} rotation-x={Math.PI / 2}><torusGeometry args={[0.53, 0.012, 8, 64]} /></mesh>
      {/* the brass meridian and the earth on its tilted axis */}
      <group position-y={Y0} rotation-z={0.41}>
        <mesh material={M.brass}><torusGeometry args={[0.44, 0.011, 8, 72]} /></mesh>
        {[-1, 1].map((s) => <mesh key={s} material={M.brass} position-y={s * 0.43}><sphereGeometry args={[0.014, 10, 8]} /></mesh>)}
        <group ref={spin} rotation-y={-1.2}>
          <mesh>
            <sphereGeometry args={[GR, 64, 48]} />
            <meshStandardMaterial map={tex.map} roughness={0.42} />
          </mesh>
          {pins.map((p, i) => (
            <group key={i} position={p.pos} quaternion={p.q}>
              <Cyl r={0.003} h={p.len} seg={6} m={M.chrome} position-y={p.len / 2} />
              <mesh material={M.red} position-y={p.len}><sphereGeometry args={[0.014, 12, 10]} /></mesh>
              {[0, Math.PI].map((r) => (
                <mesh key={r} position={[0.09, p.len - 0.075, 0]} rotation-y={r}>
                  <planeGeometry args={[0.17, 0.143]} />
                  <meshStandardMaterial map={tex.flags[i]} roughness={0.7} />
                </mesh>
              ))}
            </group>
          ))}
        </group>
      </group>
    </group>
  );
}

// ---- the window by the globe, its sill of plants ----
function skyTexture() {
  return paint(512, 340, (g, w, h) => {
    const s = g.createLinearGradient(0, 0, 0, h);
    s.addColorStop(0, "#a9c4d3");
    s.addColorStop(0.7, "#e6e4d8");
    s.addColorStop(1, "#efe3cc");
    g.fillStyle = s;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9; i++) {
      g.fillStyle = "rgba(255,255,255,0.35)";
      g.beginPath();
      g.ellipse(rand(i) * w, 40 + rand(i + 3) * 110, 40 + rand(i + 5) * 60, 10 + rand(i + 7) * 10, 0, 0, Math.PI * 2);
      g.fill();
    }
    // two layers of rooftops
    for (const [base, tone, seed] of [[300, "#b3bcba", 10], [326, "#98a3a2", 40]]) {
      g.fillStyle = tone;
      let x = 0;
      while (x < w) {
        const bw = 26 + rand(seed + x) * 50, bh = 14 + rand(seed + x + 1) * 40;
        g.fillRect(x, base - bh, bw, h);
        if (rand(seed + x + 2) > 0.5) g.fillRect(x + bw * 0.3, base - bh - 14, 8, 14);
        x += bw + 2;
      }
    }
  });
}
function Plant({ kind, ...p }) {
  return (
    <group {...p}>
      <Cyl r={0.075} r2={0.058} h={0.13} m={M.pot} position-y={0.065} />
      <Cyl r={0.07} h={0.01} m={M.soil} position-y={0.125} />
      {kind === 0 &&
        [0, 1, 2, 3, 4].map((k) => (
          <Box key={k} s={[0.035, 0.36 - k * 0.03, 0.006]} m={k % 2 ? M.leaf : M.leaf2} position={[Math.cos(k * 1.3) * 0.025, 0.3 - k * 0.015, Math.sin(k * 1.3) * 0.025]} rotation={[Math.sin(k) * 0.15, k * 1.3, Math.cos(k * 2) * 0.15]} />
        ))}
      {kind === 1 &&
        [0, 1, 2, 3, 4, 5, 6].map((k) => (
          <mesh key={k} material={k % 2 ? M.leaf : M.leaf2} position={[Math.cos(k * 0.9) * 0.04 * (k % 3), 0.15 + (k % 3) * 0.015, Math.sin(k * 0.9) * 0.04 * (k % 3)]} scale={[0.5, 1, 0.5]}>
            <sphereGeometry args={[0.04, 10, 8]} />
          </mesh>
        ))}
      {kind === 2 &&
        [0, 1, 2, 3, 4, 5].map((k) => (
          <mesh key={k} material={k % 2 ? M.leaf : M.leaf2} position={[Math.cos(k) * 0.07, 0.16 - k * 0.045, 0.06 + k * 0.012]} rotation={[0.5, k, 0]} scale={[1, 0.25, 0.7]}>
            <sphereGeometry args={[0.05, 10, 8]} />
          </mesh>
        ))}
    </group>
  );
}
function WindowBay() {
  const sky = useMemo(() => skyTexture(), []);
  const cx = -5.2, cy = 2.25, w = 4.0, h = 2.6, z = WZ;
  const frame = M.ink;
  return (
    <group position={[cx, 0, z]}>
      <mesh position={[0, cy, 0.006]}>
        <planeGeometry args={[w, h]} />
        <meshBasicMaterial map={sky} />
      </mesh>
      {[-1, 1].map((s) => (
        <group key={s}>
          <Box s={[w + 0.14, 0.07, 0.1]} m={frame} position={[0, cy + s * (h / 2 + 0.035), 0.05]} />
          <Box s={[0.07, h, 0.1]} m={frame} position={[s * (w / 2 + 0.035), cy, 0.05]} />
        </group>
      ))}
      {[-1, 0, 1].map((k) => <Box key={k} s={[0.035, h, 0.05]} m={frame} position={[k, cy, 0.04]} />)}
      {[1.6, 2.9].map((y) => <Box key={y} s={[w, 0.035, 0.05]} m={frame} position={[0, y, 0.04]} />)}
      <Box s={[w + 0.3, 0.05, 0.3]} m={M.oak} position={[0, cy - h / 2 - 0.06, 0.15]} />
      <Box s={[w + 0.1, 0.1, 0.03]} m={M.oakDark} position={[0, cy - h / 2 - 0.14, 0.03]} />
      <Plant kind={0} position={[-1.6, cy - h / 2 - 0.035, 0.15]} />
      <Plant kind={1} position={[1.25, cy - h / 2 - 0.035, 0.14]} />
      <Plant kind={2} position={[1.7, cy - h / 2 - 0.035, 0.16]} />
      <pointLight position={[0, 2.3, 0.9]} intensity={5} distance={8} color="#dde8f0" />
    </group>
  );
}

// ---- the corkboard: the Copenhagen pitch, pinned up with red string ----
function card(w, h, draw) {
  return paint(w, h, (g) => {
    g.textAlign = "center";
    g.textBaseline = "middle";
    draw(g, w, h);
  });
}
const CARDS = [
  // ticket from the hackathon
  { x: -1.2, y: 0.36, w: 1.0, h: 0.54, rz: 0.03, pin: "#b3413a", draw: (g, w, h) => {
    g.fillStyle = "#f1e9d8";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#c9714f";
    g.fillRect(0, 0, w * 0.78, 74);
    g.setLineDash([8, 8]);
    g.strokeStyle = "#8a6a4a";
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(w * 0.78, 0);
    g.lineTo(w * 0.78, h);
    g.stroke();
    g.setLineDash([]);
    g.fillStyle = "#fffaf0";
    fitText(g, "BLOCKCHAIN FOR GOOD", w * 0.39, 38, w * 0.72, 40, 800);
    g.fillStyle = "#2b2622";
    fitText(g, "HACKATHON", w * 0.39, 128, w * 0.7, 52, 800);
    g.fillStyle = "#6b4a30";
    fitText(g, "COPENHAGEN · DENMARK", w * 0.39, 196, w * 0.72, 30, 600, MONO);
    g.save();
    g.translate(w * 0.89, h / 2);
    g.rotate(-Math.PI / 2);
    g.fillStyle = "#c9714f";
    fitText(g, "PITCH", 0, 0, h * 0.8, 40, 800);
    g.restore();
  } },
  // the organisers
  { x: 0.05, y: 0.42, w: 0.9, h: 0.48, rz: -0.04, pin: "#3d5c8a", draw: (g, w, h) => {
    g.fillStyle = "#fbf8f1";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#3d5c8a";
    g.lineWidth = 6;
    g.strokeRect(14, 14, w - 28, h - 28);
    g.fillStyle = "#2b2622";
    fitText(g, "BYBIT × UNDP", w / 2, 70, w - 60, 54, 800);
    g.fillStyle = "#3d5c8a";
    fitText(g, "ALTFINLAB", w / 2, 132, w - 60, 46, 800);
    g.fillStyle = "#6b6157";
    fitText(g, "a joint initiative", w / 2, 188, w - 60, 28, 500);
  } },
  // the project
  { x: 1.3, y: 0.3, w: 0.86, h: 0.56, rz: 0.05, pin: "#d9a441", draw: (g, w, h) => {
    g.fillStyle = "#d9bf93";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "rgba(179,65,58,0.5)";
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(0, 62);
    g.lineTo(w, 62);
    g.stroke();
    g.strokeStyle = "rgba(61,92,138,0.25)";
    for (let y = 100; y < h; y += 34) g.beginPath(), g.moveTo(0, y), g.lineTo(w, y), g.stroke();
    g.fillStyle = "#2b2622";
    fitText(g, "GIVE PROTOCOL", w / 2, 34, w - 40, 46, 800);
    g.fillStyle = "#3d3a6a";
    fitText(g, "pitched on the global stage", w / 2, 128, w - 30, 34, 500, HAND);
    fitText(g, "Copenhagen, Denmark", w / 2, 196, w - 30, 34, 500, HAND);
  } },
  // a polaroid of the pitch, sketched
  { x: -0.5, y: -0.42, w: 0.46, h: 0.55, rz: -0.07, pin: "#5f7d6c", draw: (g, w, h) => {
    g.fillStyle = "#f6f3ec";
    g.fillRect(0, 0, w, h);
    const pw = w - 40, ph = pw;
    const bg = g.createLinearGradient(0, 20, 0, 20 + ph);
    bg.addColorStop(0, "#2b2b36");
    bg.addColorStop(1, "#4a3f3a");
    g.fillStyle = bg;
    g.fillRect(20, 20, pw, ph);
    g.fillStyle = "#ece4cf";
    g.fillRect(70, 52, pw - 100, 110);
    g.fillStyle = "#2b2622";
    fitText(g, "GIVE PROTOCOL", 20 + pw / 2, 106, pw - 130, 26, 800);
    g.fillStyle = "#6a5a4e";
    g.fillRect(20, 230, pw, 14);
    g.fillStyle = "#151515";
    g.beginPath();
    g.arc(118, 190, 12, 0, Math.PI * 2);
    g.fill();
    g.fillRect(106, 202, 24, 34);
    for (let i = 0; i < 9; i++) {
      g.beginPath();
      g.arc(34 + i * 38, 20 + ph - 20 + (i % 2) * 6, 18, 0, Math.PI * 2);
      g.fill();
    }
    g.fillStyle = "#3d3a6a";
    fitText(g, "the pitch · Copenhagen", w / 2, h - 46, w - 40, 32, 500, HAND);
  } },
  // what it was for
  { x: 0.62, y: -0.47, w: 0.86, h: 0.4, rz: 0.02, pin: "#b3413a", draw: (g, w, h) => {
    g.fillStyle = "#b9c4a2";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#2f3a2c";
    fitText(g, "ALTERNATIVE FINANCE", w / 2, 50, w - 40, 40, 800);
    fitText(g, "× SUSTAINABILITY", w / 2, 100, w - 40, 40, 800);
    g.fillStyle = "#4a5a44";
    fitText(g, "for social impact", w / 2, 150, w - 40, 30, 500, HAND);
  } },
  // hackathons, honestly
  { x: -1.75, y: -0.15, w: 0.4, h: 0.4, rz: 0, round: true, pin: null, draw: (g, w, h) => {
    g.fillStyle = "#3d5c8a";
    g.beginPath();
    g.arc(w / 2, h / 2, w / 2 - 2, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "#efe6d2";
    g.lineWidth = 6;
    g.beginPath();
    g.arc(w / 2, h / 2, w / 2 - 18, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = "#efe6d2";
    fitText(g, "HACKATHONS", w / 2, h / 2 - 34, w - 70, 34, 800);
    fitText(g, "SOME WON", w / 2, h / 2 + 12, w - 80, 28, 600, MONO);
    fitText(g, "SOME NOT", w / 2, h / 2 + 48, w - 80, 28, 600, MONO);
  } },
  // lessons, on sticky notes
  ...[["validate", "assumptions", "#e3c06a", -1.78, -0.62, 0.06], ["learn what", "doesn't work", "#d8a3a0", 1.4, -0.42, -0.05], ["learn from", "other builders", "#a9cdbf", 1.85, -0.6, 0.08]].map(
    ([a, b, c, x, y, rz]) => ({ x, y, w: 0.3, h: 0.3, rz, pin: null, draw: (g, w, h) => {
      g.fillStyle = c;
      g.fillRect(0, 0, w, h);
      g.fillStyle = "rgba(0,0,0,0.06)";
      g.fillRect(0, 0, w, 30);
      g.fillStyle = "#2b2622";
      fitText(g, a, w / 2, h / 2 - 22, w - 30, 40, 500, HAND);
      fitText(g, b, w / 2, h / 2 + 30, w - 30, 40, 500, HAND);
    } })
  ),
];
// the string runs pin to pin: Copenhagen → the organisers → the project → the photo → the cause
const STRING = [[0, 1], [1, 2], [0, 3], [3, 4], [2, 4]];
function corkTexture() {
  return paint(256, 256, (g, w, h) => {
    g.fillStyle = "#b98a5a";
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 3000; i++) {
      const r = rand(i);
      g.fillStyle = r > 0.6 ? `rgba(80,50,25,${0.15 + rand(i + 1) * 0.25})` : r > 0.3 ? `rgba(230,190,140,${0.1 + rand(i + 2) * 0.2})` : `rgba(140,95,55,0.3)`;
      g.fillRect(rand(i + 3) * w, rand(i + 4) * h, 1 + rand(i + 5) * 3, 1 + rand(i + 6) * 3);
    }
  }, [C.w / 0.8, C.h / 0.8]);
}
function Corkboard() {
  const tex = useMemo(() => ({ cork: corkTexture(), cards: CARDS.map((c) => card(Math.round(c.w * 512), Math.round(c.h * 512), c.draw)) }), []);
  const pinAt = (c) => [c.x + Math.sin(-c.rz) * (c.h / 2 - 0.04), c.y + c.h / 2 - 0.04, 0.07];
  return (
    <group position={[C.x, C.y, WZ]}>
      <mesh position-z={0.03}>
        <planeGeometry args={[C.w, C.h]} />
        <meshStandardMaterial map={tex.cork} roughness={0.95} />
      </mesh>
      <Box s={[C.w, C.h, 0.02]} m={M.oakDark} position-z={0.012} />
      {[-1, 1].map((s) => (
        <group key={s}>
          <Box s={[C.w + 0.12, 0.06, 0.06]} m={M.oak} position={[0, s * (C.h / 2 + 0.03), 0.03]} />
          <Box s={[0.06, C.h, 0.06]} m={M.oak} position={[s * (C.w / 2 + 0.03), 0, 0.03]} />
        </group>
      ))}
      {CARDS.map((c, i) => (
        <group key={i}>
          <mesh position={[c.x, c.y, 0.034 + i * 0.0015]} rotation-z={c.rz}>
            {c.round ? <circleGeometry args={[c.w / 2, 40]} /> : <planeGeometry args={[c.w, c.h]} />}
            <meshStandardMaterial map={tex.cards[i]} roughness={0.85} transparent={!!c.round} />
          </mesh>
          <mesh material={c.pin ? col(c.pin, 0.4) : M.brass} position={c.pin ? pinAt(c) : [c.x, c.y + c.h / 2 - 0.03, 0.06]} rotation-x={Math.PI / 2}>
            <cylinderGeometry args={c.pin ? [0.02, 0.016, 0.03, 14] : [0.012, 0.012, 0.01, 10]} />
          </mesh>
        </group>
      ))}
      {STRING.map(([a, b]) => <Rod key={a + "-" + b} a={pinAt(CARDS[a])} b={pinAt(CARDS[b])} r={0.0035} m={M.red} seg={5} />)}
    </group>
  );
}

// ---- books: every shelf's spines are one instanced mesh, and their gilt bands another ----
const BOOK_TONES = ["#a65a43", "#3d5c8a", "#8fae8b", "#d9a441", "#7a3b34", "#4f8a96", "#efe6d2", "#3f5e4f", "#c9714f", "#5b6770", "#d8a3a0", "#2b2724"];
// a run of books along a shelf: from a to b along the axis ("x" on the back wall, "z" on the left wall)
const RUNS = [];
for (let bay = 0; bay < 5; bay++) {
  const a = -20.2 + 0.025 + bay * 0.88;
  for (const y of [0.08, 0.64]) RUNS.push({ axis: "x", a, b: a + 0.855, y, back: WZ, out: 1, hmax: 0.5 });
}
for (const [a, b] of [[-1.8, -0.32], [-0.28, 1.2]]) for (const y of [0.08, 0.56, 1.04, 1.52, 2.0]) RUNS.push({ axis: "z", a, b, y, back: WX, out: 1, hmax: 0.44 });
const BOOKS = [];
RUNS.forEach((run, r) => {
  let u = run.a + 0.02, k = r * 97;
  while (u < run.b - 0.05) {
    k++;
    if (rand(k * 3.1) < 0.05) {
      u += 0.05 + rand(k) * 0.12;
      continue;
    }
    const t = 0.022 + rand(k * 1.7) * 0.034, hh = run.hmax * (0.6 + rand(k * 2.3) * 0.36), d = 0.17 + rand(k * 5.1) * 0.08;
    if (u + t > run.b - 0.01) break;
    BOOKS.push({ ...run, u: u + t / 2, t, h: hh, d, c: BOOK_TONES[Math.floor(rand(k * 9.3) * BOOK_TONES.length)], band: rand(k * 4.4) < 0.55 });
    u += t + 0.003;
  }
});
const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _q = new THREE.Quaternion(), _c = new THREE.Color();
const bookAt = (b, y, h, grow) => {
  const w = b.back + b.out * (0.02 + b.d / 2);
  if (b.axis === "x") _p.set(b.u, y, w), _s.set(b.t + grow, h, b.d + grow);
  else _p.set(w, y, b.u), _s.set(b.d + grow, h, b.t + grow);
  return _m.compose(_p, _q, _s);
};
function fillBooks(mesh) {
  if (!mesh) return;
  BOOKS.forEach((b, i) => {
    mesh.setMatrixAt(i, bookAt(b, b.y + b.h / 2, b.h, 0));
    mesh.setColorAt(i, _c.set(b.c));
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.instanceColor.needsUpdate = true;
  mesh.computeBoundingSphere();
}
const BANDED = BOOKS.filter((b) => b.band);
function fillBands(mesh) {
  if (!mesh) return;
  BANDED.forEach((b, i) => mesh.setMatrixAt(i, bookAt(b, b.y + b.h * 0.82, 0.012, 0.003)));
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
}
const BOOK_MAT = S("#ffffff", 0.8);
function Books() {
  return (
    <group>
      <instancedMesh ref={fillBooks} args={[undefined, BOOK_MAT, BOOKS.length]}>
        <boxGeometry />
      </instancedMesh>
      <instancedMesh ref={fillBands} args={[undefined, M.brass, BANDED.length]}>
        <boxGeometry />
      </instancedMesh>
    </group>
  );
}
// the low bookcase under the corkboard and the tall one by the reading chair
function Bookcases() {
  const d = 0.36, x0 = -20.2, x1 = -15.8, h = 1.25;
  return (
    <group>
      <group position-z={WZ + d / 2}>
        <Box s={[x1 - x0, 0.04, d]} m={M.oak} position={[(x0 + x1) / 2, 0.06, 0]} />
        <Box s={[x1 - x0, 0.03, d]} m={M.oak} position={[(x0 + x1) / 2, 0.625, 0]} />
        <Box s={[x1 - x0 + 0.04, 0.04, d + 0.02]} m={M.oak} position={[(x0 + x1) / 2, h, 0]} />
        <Box s={[x1 - x0, 0.04, 0.02]} m={M.ink} position={[(x0 + x1) / 2, 0.02, d / 2 - 0.02]} />
        {[0, 1, 2, 3, 4, 5].map((k) => <Box key={k} s={[0.025, h, d]} m={M.oak} position={[x0 + k * 0.88, h / 2, 0]} />)}
      </group>
      {/* on top: a stack of books, a brass bookend, a plant */}
      {[["#3d5c8a", 0.1], ["#efe6d2", -0.05], ["#a65a43", 0.08]].map(([c, r], i) => (
        <Box key={c} s={[0.32, 0.04, 0.24]} m={col(c, 0.85)} position={[-19.4, h + 0.04 + i * 0.041, WZ + 0.18]} rotation-y={r} />
      ))}
      <Plant kind={1} position={[-16.4, h + 0.02, WZ + 0.18]} scale={1.3} />
      <Plant kind={2} position={[-18.1, h + 0.02, WZ + 0.18]} scale={1.2} />

      <group position-x={WX + d / 2}>
        {[0.06, 0.545, 1.025, 1.505, 1.985].map((y) => <Box key={y} s={[d, 0.03, 3.0]} m={M.oakDark} position={[0, y, -0.3]} />)}
        <Box s={[d + 0.02, 0.04, 3.04]} m={M.oakDark} position={[0, 2.47, -0.3]} />
        {[-1.8, -0.3, 1.2].map((z) => <Box key={z} s={[d, 2.47, 0.03]} m={M.oakDark} position={[0, 1.235, z]} />)}
      </group>
      <Books />
    </group>
  );
}

// ---- the reading corner: armchair, side table, floor lamp, round rug ----
function ReadingCorner() {
  const rug = useMemo(
    () =>
      paint(512, 512, (g, w) => {
        const c = w / 2;
        ["#a65a43", "#efe6d2", "#4f8a96", "#d9a441", "#efe6d2", "#8fae8b", "#a65a43", "#efe6d2"].forEach((tone, i) => {
          g.fillStyle = tone;
          g.beginPath();
          g.arc(c, c, c - i * 30, 0, Math.PI * 2);
          g.fill();
        });
        g.strokeStyle = "rgba(40,25,15,0.15)";
        for (let r = 6; r < c; r += 6) g.beginPath(), g.arc(c, c, r, 0, Math.PI * 2), g.stroke();
      }),
    []
  );
  return (
    <group position={[-19.2, 0, -0.3]}>
      <mesh position-y={0.03} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[1.2, 48]} />
        <meshStandardMaterial map={rug} roughness={1} />
      </mesh>
      <group rotation-y={1.75}>
        {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, b]) => (
          <Cyl key={a + "" + b} r={0.025} r2={0.016} h={0.18} m={M.walnut} position={[a * 0.34, 0.09, b * 0.3]} />
        ))}
        <Box s={[0.82, 0.22, 0.78]} m={M.fabric} position-y={0.3} />
        <Box s={[0.6, 0.1, 0.6]} m={col("#5a868d", 0.95)} position={[0, 0.46, 0.05]} />
        <Box s={[0.82, 0.62, 0.16]} m={M.fabric} position={[0, 0.72, -0.32]} rotation-x={-0.12} />
        {[-1, 1].map((s) => <Box key={s} s={[0.12, 0.3, 0.76]} m={M.fabric} position={[s * 0.41, 0.54, 0]} />)}
        <Box s={[0.36, 0.3, 0.1]} m={M.pillow} position={[0.1, 0.66, -0.18]} rotation={[-0.15, 0, 0.18]} />
      </group>
      {/* side table with a book and a cup */}
      <group position={[-0.1, 0, 0.85]}>
        <Cyl r={0.26} h={0.03} m={M.oak} position-y={0.56} />
        <Rod a={[0, 0.02, 0]} b={[0, 0.55, 0]} r={0.025} m={M.walnut} />
        <Cyl r={0.18} r2={0.2} h={0.03} m={M.walnut} position-y={0.015} />
        <Box s={[0.2, 0.03, 0.14]} m={col("#7a3b34", 0.85)} position={[-0.04, 0.59, 0]} rotation-y={0.4} />
        <Cyl r={0.035} r2={0.03} h={0.07} m={M.paper} position={[0.12, 0.61, 0.06]} />
      </group>
      {/* the floor lamp behind */}
      <group position={[-1.0, 0, -1.0]}>
        <Cyl r={0.16} r2={0.18} h={0.03} m={M.steel} position-y={0.015} />
        <Rod a={[0, 0.03, 0]} b={[0, 1.5, 0]} r={0.012} m={M.brass} />
        <Cyl r={0.15} r2={0.22} h={0.28} open seg={28} m={M.shadeLit} position-y={1.58} />
        <pointLight position-y={1.5} intensity={3} distance={4.5} color="#ffd49a" />
      </group>
    </group>
  );
}

// ---- the portrait, the room's plaster, floorboards, rug, pendants, doorway linings, a big plant ----
function Portrait() {
  const tex = useMemo(
    () => ({
      photo: paintWith([aboutData.profile.avatar], 448, 560, (g, w, h, [img]) => {
        g.fillStyle = "#3a332c";
        g.fillRect(0, 0, w, h);
        if (img) drawFit(g, img, 0, 0, w, h, true);
      }),
      plaque: signTexture([aboutData.profile.name.toUpperCase(), aboutData.profile.role.toUpperCase()], { w: 512, h: 140, font: `600 34px ${MONO}` }),
    }),
    []
  );
  const x = -8.85, y = 2.2;
  return (
    <group position={[x, y, WZ]}>
      <Box s={[0.8, 0.98, 0.05]} m={M.walnut} position-z={0.025} />
      <mesh material={M.paper} position-z={0.052}><planeGeometry args={[0.68, 0.86]} /></mesh>
      <mesh position-z={0.054}>
        <planeGeometry args={[0.5, 0.625]} />
        <meshStandardMaterial map={tex.photo} roughness={0.6} />
      </mesh>
      <Rod a={[0, 0.52, 0.0]} b={[0, 0.6, 0.14]} r={0.008} m={M.brass} />
      <Rod a={[-0.22, 0.6, 0.14]} b={[0.22, 0.6, 0.14]} r={0.022} m={M.brass} seg={12} />
      <mesh position={[0, -0.66, 0.01]}>
        <planeGeometry args={[0.44, 0.12]} />
        <meshStandardMaterial map={tex.plaque} roughness={0.5} metalness={0.3} />
      </mesh>
    </group>
  );
}
function floorTexture() {
  return paint(1024, 1024, (g, w, h) => {
    // long oak boards, each its own tone, butt joints staggered
    const bw = w / 8;
    for (let c = 0; c < 8; c++) {
      let y = -rand(c * 7) * 400;
      while (y < h) {
        const len = 260 + rand(c * 31 + y) * 420, k = c * 100 + Math.floor(y);
        g.fillStyle = `hsl(${26 + rand(k) * 6}, ${32 + rand(k + 1) * 10}%, ${25 + rand(k + 2) * 7}%)`;
        g.fillRect(c * bw, y, bw, len);
        g.fillStyle = "rgba(255,220,170,0.05)";
        for (let gr = 0; gr < 6; gr++) g.fillRect(c * bw + 8 + rand(k + gr) * (bw - 16), y, 1.5, len);
        g.fillStyle = "rgba(20,10,4,0.6)";
        g.fillRect(c * bw, y, bw, 2);
        y += len;
      }
      g.fillStyle = "rgba(20,10,4,0.55)";
      g.fillRect(c * bw, 0, 2, h);
    }
  }, [(R.x1 - R.x0) / 1.6, (R.z1 - R.z0) / 1.6]);
}
function plasterTexture() {
  return paint(256, 256, (g, w, h) => {
    g.fillStyle = "#d9cdb6";
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1400; i++) {
      g.fillStyle = rand(i) > 0.5 ? `rgba(255,250,240,${rand(i + 1) * 0.12})` : `rgba(120,100,70,${rand(i + 2) * 0.08})`;
      g.fillRect(rand(i + 3) * w, rand(i + 4) * h, 2 + rand(i + 5) * 14, 2 + rand(i + 6) * 10);
    }
  }, [6, 2]);
}
function kilim() {
  return paint(1024, 640, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const f = 40; // fringe each end
    g.fillStyle = "#efe6d2";
    for (let y = 6; y < h; y += 10) g.fillRect(0, y, f, 4), g.fillRect(w - f, y, f, 4);
    g.fillStyle = "#7a3b34";
    g.fillRect(f, 0, w - 2 * f, h);
    g.fillStyle = "#efe6d2";
    g.fillRect(f + 24, 24, w - 2 * f - 48, h - 48);
    g.fillStyle = "#a65a43";
    g.fillRect(f + 44, 44, w - 2 * f - 88, h - 88);
    // a row of lozenges, stepped as a woven pattern would be
    const cols = ["#d9a441", "#3d5c8a", "#efe6d2", "#8fae8b"];
    for (let i = 0; i < 5; i++) {
      const cx = f + 44 + ((w - 2 * f - 88) / 5) * (i + 0.5), cy = h / 2;
      for (let s = 5; s > 0; s--) {
        g.fillStyle = cols[(s + i) % 4];
        g.beginPath();
        g.moveTo(cx, cy - s * 40);
        g.lineTo(cx + s * 28, cy);
        g.lineTo(cx, cy + s * 40);
        g.lineTo(cx - s * 28, cy);
        g.closePath();
        g.fill();
      }
    }
    g.fillStyle = "#d9a441";
    for (let x = f + 60; x < w - f - 60; x += 30) g.fillRect(x, 60, 14, 14), g.fillRect(x, h - 74, 14, 14);
  });
}
function Room() {
  const floor = useRef();
  const tex = useMemo(() => ({ floor: floorTexture(), plaster: plasterTexture(), rug: kilim() }), []);
  const glow = useMemo(() => new THREE.Color("#ffb547"), []);
  // the floor takes the lobby's hover glow, as the plain floor under it would
  useFrame((_, dt) => {
    const m = floor.current.material, on = getCentre().hoverRoom === "studio" ? 1 : 0;
    m.userData.v = (m.userData.v ?? 0) + (on - (m.userData.v ?? 0)) * (1 - Math.exp(-dt / 0.18));
    m.emissive.copy(glow).multiplyScalar(0.14 * m.userData.v);
  });
  const W = RX - WX, D = FZ - WZ, top = 4.6;
  const walls = [
    // [centre x, centre z, length, rotation-y, height]
    [WX + 0.002, (WZ + FZ) / 2, D, Math.PI / 2, top - 0.18],
    [(WX - 14) / 2, WZ + 0.002, -14 - WX, 0, top - 0.18],
    [(-10.5 + RX) / 2, WZ + 0.002, RX + 10.5, 0, top - 0.18],
    [RX - 0.002, (WZ - 4) / 2, -4 - WZ, -Math.PI / 2, top - 0.18],
    [RX - 0.002, (-0.5 + FZ) / 2, FZ + 0.5, -Math.PI / 2, top - 0.18],
    [(WX + RX) / 2, FZ - 0.002, W, Math.PI, 0.92],
  ];
  return (
    <group>
      <mesh ref={floor} position={[(WX + RX) / 2, 0.024, (WZ + FZ) / 2]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[W, D]} />
        <meshStandardMaterial map={tex.floor} roughness={0.5} emissive="#000" />
      </mesh>
      {walls.map(([x, z, len, ry, h], i) => (
        <mesh key={i} position={[x, 0.18 + h / 2, z]} rotation-y={ry}>
          <planeGeometry args={[len, h]} />
          <meshStandardMaterial map={tex.plaster} roughness={0.95} />
        </mesh>
      ))}
      {/* oak linings in the two doorways */}
      {[-13.97, -10.53].map((x) => <Box key={x} s={[0.06, top, 0.42]} m={M.oak} position={[x, top / 2, R.z0]} />)}
      {[-4.03, -0.47].map((z) => <Box key={z} s={[0.42, top, 0.06]} m={M.oak} position={[R.x1, top / 2, z]} />)}
      {/* the kilim under the drafting table */}
      <mesh position={[T.x, 0.03, T.z + 0.35]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[4.6, 2.9]} />
        <meshStandardMaterial map={tex.rug} roughness={1} alphaTest={0.5} />
      </mesh>
      {/* two enamel pendants on a wire strung wall to wall */}
      <Rod a={[WX, 4.4, T.z]} b={[RX, 4.4, T.z]} r={0.006} m={M.ink} seg={5} />
      {[-0.75, 0.75].map((dx) => (
        <group key={dx} position={[T.x + dx, 0, T.z]}>
          <Cyl r={0.018} h={0.05} m={M.ink} position-y={4.38} />
          <Rod a={[0, 4.36, 0]} b={[0, 3.32, 0]} r={0.004} m={M.ink} seg={5} />
          <Cyl r={0.03} h={0.07} m={M.brass} position-y={3.3} />
          <Cyl r={0.06} r2={0.25} h={0.2} open seg={28} m={M.enamel} position-y={3.18} />
          <mesh material={M.bulb} position-y={3.12}><sphereGeometry args={[0.05, 14, 10]} /></mesh>
        </group>
      ))}
      <pointLight position={[T.x, 2.95, T.z]} intensity={14} distance={12} color="#ffdcaa" />
      {/* a fiddle-leaf fig in the back-right corner */}
      <group position={[-1.0, 0, -10.9]}>
        <Cyl r={0.22} r2={0.17} h={0.45} m={col("#4f8a96", 0.5)} position-y={0.225} />
        <Cyl r={0.2} h={0.01} m={M.soil} position-y={0.44} />
        <Rod a={[0, 0.44, 0]} b={[0.05, 1.75, 0.02]} r={0.022} m={M.walnut} />
        {Array.from({ length: 13 }, (_, k) => {
          const a = k * 2.4, y = 0.9 + k * 0.07, r = 0.12 + (k % 3) * 0.04;
          return (
            <mesh key={k} material={k % 2 ? M.leaf : M.leaf2} position={[Math.cos(a) * r + 0.03, y, Math.sin(a) * r]} rotation={[0.5 * Math.cos(a), -a, 0.6 * Math.sin(a)]} scale={[1, 0.18, 0.7]}>
              <sphereGeometry args={[0.13, 12, 8]} />
            </mesh>
          );
        })}
      </group>
    </group>
  );
}

export default function Studio() {
  return (
    <group>
      <Room />
      <DraftingTable />
      <Pegboard />
      <PlanChest />
      <Globe />
      <WindowBay />
      <Corkboard />
      <Bookcases />
      <ReadingCorner />
      <Portrait />
    </group>
  );
}
