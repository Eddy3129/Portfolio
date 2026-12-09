"use client";

// The scholar's study (書房, about), after a Ming study: dark hardwood and warm plaster, an ice-crackle lattice
// window on a painted garden, a carved 落地罩 round the back doorway, silk lanterns. Its parts are the about page:
// the painting table under the 大展宏圖 scroll, with the method written out as a hand scroll and the four treasures
// beside it (the story); the 博古架 curio shelf, its hanging tablets the tech stack, one lacquered bay per group (the
// toolkit); the bronze armillary sphere by the window, its globe pinned with the spoken languages; the folding screen
// of notes from Copenhagen; and the Teochew gongfu tea set, which brews a pot, slowly, on a loop. Every word on a
// tablet, flag or slip comes from aboutData; the tea follows the Chaozhou standard's fourteen steps.
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { ROOMS, STUDIO } from "@/lib/centre/world";
import { getCentre } from "@/lib/centre/store";
import { aboutData } from "@/components/about/aboutData";

const R = ROOMS.studio;
const WX = R.x0 + 0.175; // inner face of the left wall
const WZ = R.z0 + 0.175; // inner face of the back partition
const RX = R.x1 - 0.175; // inner face of the right partition
const FZ = R.z1 - 0.175; // inner face of the street sill
const T = STUDIO.table, P = STUDIO.pegboard, G = STUDIO.globe, C = STUDIO.cork, TEA = STUDIO.tea;
const BEAM_Y = 4.3; // the lantern beam: nothing in the room stands above 4.4 m

// ---- shared materials: the whole room costs a few dozen ----
const S = (color, roughness = 0.7, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
const CACHE = {};
const col = (hex, r = 0.7) => (CACHE[hex + r] ??= S(hex, r));
const M = {
  hua: S("#8a5832", 0.42), // huanghuali: the tables, the chair, the shelf
  huaDark: S("#5c381f", 0.5),
  zitan: S("#2c1a14", 0.38), // zitan: posts, frames, the lattice
  bronze: S("#9a7444", 0.34, { metalness: 0.75 }),
  bronzeDark: S("#5c4529", 0.45, { metalness: 0.6 }),
  patina: S("#6b8a76", 0.6, { metalness: 0.2 }),
  celadon: S("#a7c2a4", 0.22),
  celadonIn: S("#a7c2a4", 0.22, { side: THREE.DoubleSide }),
  porcelain: S("#f2eee4", 0.18),
  porcelainIn: S("#f2eee4", 0.18, { side: THREE.DoubleSide }),
  blueWhite: S("#3e5f86", 0.25),
  zhuni: S("#a8482c", 0.48), // Chaozhou red clay: the pot
  zhuniIn: S("#a8482c", 0.48, { side: THREE.DoubleSide }),
  stove: S("#b55a3d", 0.85), // the red clay stove
  kettle: S("#6e3424", 0.55), // the sand kettle
  ink: S("#1a1715", 0.35),
  inkPool: S("#0b0a0a", 0.06),
  duan: S("#3e3036", 0.55), // Duan stone, purple-black
  duanLight: S("#4c3c43", 0.7),
  paper: S("#ece2c9", 0.9),
  gold: S("#b99a5a", 0.4, { metalness: 0.5 }),
  red: S("#a8352b", 0.5),
  cinnabar: S("#b8392b", 0.8),
  jade: S("#9db89a", 0.3),
  ivory: S("#e8dcc0", 0.5),
  rock: S("#8b877d", 0.95),
  soil: S("#3a2a1e", 1),
  leaf: S("#4f7a46", 0.7, { side: THREE.DoubleSide }),
  leaf2: S("#6b9156", 0.7, { side: THREE.DoubleSide }),
  bamboo: S("#7a9354", 0.55),
  bambooShaft: S("#c9a86a", 0.6),
  hair: S("#2a2522", 0.8),
  towel: S("#d8cfb9", 1),
  cushion: S("#7a3029", 0.9),
  cane: S("#b59a64", 0.85),
  pewter: S("#a3a49d", 0.35, { metalness: 0.7 }),
  feather: S("#a99f8f", 0.9, { side: THREE.DoubleSide }),
  teaLeaf: S("#4b4a2c", 0.9),
  tassel: S("#a32c26", 0.8),
  lacquer: S("#151110", 0.25), // the qin's black lacquer
  water: new THREE.MeshStandardMaterial({ color: "#dfe9e4", roughness: 0.05, transparent: true, opacity: 0.5, depthWrite: false }),
  // the olive-pit charcoal: fanning brings it up (its glow is set every frame from the fire's heat)
  ember: new THREE.MeshStandardMaterial({ color: "#2a1a14", emissive: "#ff6a22", emissiveIntensity: 1, roughness: 0.9 }),
};

// ---- canvas painting: every scroll, tablet and slip is drawn once ----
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
const SERIF = "Baskerville, 'Iowan Old Style', 'Palatino Linotype', Georgia, serif";
const BRUSH = '"Xingkai SC", "STXingkai", "Kaiti SC", "STKaiti", "KaiTi", serif'; // running script, for the brushwork
const KAI = '"Kaiti SC", "STKaiti", "KaiTi", "Songti SC", serif';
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
const mix = (a, b, t) => "#" + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString();
// aged rice paper: fibres and a little foxing
function ricePaper(g, x, y, w, h, base, seed) {
  g.fillStyle = base;
  g.fillRect(x, y, w, h);
  const n = Math.min(5000, (w * h) / 700);
  for (let i = 0; i < n; i++) {
    const k = seed * 1000 + i;
    g.fillStyle = rand(k) > 0.5 ? `rgba(255,250,235,${rand(k + 1) * 0.22})` : `rgba(140,110,60,${rand(k + 2) * 0.08})`;
    g.fillRect(x + rand(k + 3) * w, y + rand(k + 4) * h, 1 + rand(k + 5) * 16, 1 + rand(k + 6) * 2);
  }
  for (let i = 0; i < 16; i++) {
    const k = seed * 77 + i;
    g.fillStyle = `rgba(150,105,50,${0.03 + rand(k) * 0.05})`;
    g.beginPath();
    g.arc(x + rand(k + 1) * w, y + rand(k + 2) * h, 4 + rand(k + 3) * 24, 0, 7);
    g.fill();
  }
}
// silk brocade: a ground with a small woven motif
function brocade(g, x, y, w, h, base, motif, step = 22) {
  g.save();
  g.beginPath();
  g.rect(x, y, w, h);
  g.clip();
  g.fillStyle = base;
  g.fillRect(x, y, w, h);
  g.fillStyle = motif;
  for (let r = 0, yy = y + step / 2; yy < y + h + step; yy += step, r++)
    for (let xx = x + (r % 2 ? step / 2 : 0); xx < x + w + step; xx += step) {
      g.beginPath();
      g.arc(xx, yy, step * 0.15, 0, 7);
      g.fill();
      g.fillRect(xx - step * 0.32, yy - 0.8, step * 0.64, 1.6);
    }
  g.restore();
}
// a cinnabar seal: white characters cut into red (白文), or red characters in a red frame (朱文); read right column
// first, top to bottom
function seal(g, x, y, w, h, chars, white = true) {
  g.save();
  g.translate(x, y);
  g.rotate((rand(chars.charCodeAt(0)) - 0.5) * 0.05);
  const red = "#b0322a";
  g.fillStyle = red;
  g.strokeStyle = red;
  if (white) g.fillRect(-w / 2, -h / 2, w, h);
  else {
    g.lineWidth = Math.max(3, w * 0.07);
    g.strokeRect(-w / 2 + g.lineWidth / 2, -h / 2 + g.lineWidth / 2, w - g.lineWidth, h - g.lineWidth);
  }
  g.fillStyle = white ? "#f2e4cc" : red;
  g.textAlign = "center";
  g.textBaseline = "middle";
  const n = chars.length;
  const cells = n === 1 ? [[0, 0, 0.74]] : n === 2 ? [[0, -0.24, 0.44], [0, 0.24, 0.44]] : [[0.24, -0.24, 0.42], [0.24, 0.24, 0.42], [-0.24, -0.24, 0.42], [-0.24, 0.24, 0.42]];
  [...chars].forEach((c, i) => {
    const [cx, cy, s] = cells[i];
    g.font = `700 ${Math.min(w, h) * s * (n === 2 ? 1.6 : 1)}px ${KAI}`;
    g.fillText(c, cx * w, cy * h * (n === 2 ? 1.6 : 1));
  });
  // worn edges: the paste never takes everywhere
  g.fillStyle = white ? "rgba(242,228,204,0.55)" : "rgba(242,228,204,0.7)";
  for (let i = 0; i < 26; i++) {
    const k = chars.charCodeAt(0) + i * 13;
    g.fillRect(-w / 2 + rand(k) * w, -h / 2 + rand(k + 1) * h, 1 + rand(k + 2) * 4, 1 + rand(k + 3) * 3);
  }
  g.restore();
}

// ---- the calligraphy: 大展宏圖, a horizontal piece in a two-colour mount, read right to left ----
function calligraphy() {
  return paint(2400, 860, (g, w, h) => {
    brocade(g, 0, 0, w, h, "#3d585e", "rgba(214,192,140,0.2)");
    const b1 = 74, b2 = 20;
    brocade(g, b1, b1, w - 2 * b1, h - 2 * b1, "#c9b37c", "rgba(150,120,60,0.18)", 14);
    const px = b1 + b2, py = b1 + b2, pw = w - 2 * px, ph = h - 2 * py;
    ricePaper(g, px, py, pw, ph, "#e8d8b5", 3);
    // the four characters from the right: 大 展 宏 圖
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = "#15110e";
    const fs = 450, right = px + pw - 210, step = 445;
    g.font = `${fs}px ${BRUSH}`;
    ["大", "展", "宏", "圖"].forEach((c, i) => {
      g.save();
      g.shadowColor = "rgba(20,14,10,0.4)";
      g.shadowBlur = 5;
      g.fillText(c, right - step / 2 - i * step + (rand(i) - 0.5) * 18, py + ph / 2 + 10 + (rand(i + 4) - 0.5) * 30);
      g.restore();
    });
    // the leisure seal opens the piece at the right; the date and the name seal close it at the left
    seal(g, px + pw - 92, py + 140, 62, 118, "長樂", false);
    g.font = `64px ${BRUSH}`;
    "丙午冬月".split("").forEach((c, i) => g.fillText(c, px + 118, py + 120 + i * 70));
    seal(g, px + 118, py + 470, 96, 96, "林印");
    seal(g, px + 118, py + 584, 78, 78, "宏", false);
  });
}

// ---- the hand scroll on the table: the method, five stages read right to left ----
const STAGES = [
  ["DISCOVER", "探", "sit with the people,", "find the real need"],
  ["DATA", "數", "engineer the data", "the problem runs on"],
  ["AI WORKFLOWS", "智", "ML and agents", "where they pay off"],
  ["PLATFORM", "台", "built for their stack", "and their constraints"],
  ["DEPLOY", "行", "ship to production,", "measure, iterate"],
];
function handScroll() {
  return paint(3200, 700, (g, w, h) => {
    const bt = 46;
    brocade(g, 0, 0, w, h, "#4c6670", "rgba(214,192,140,0.22)", 18);
    ricePaper(g, 0, bt, w, h - 2 * bt, "#ece0c4", 5);
    g.fillStyle = "#b79b5d";
    g.fillRect(0, bt - 5, w, 5);
    g.fillRect(0, h - bt, w, 5);
    g.textAlign = "center";
    g.textBaseline = "middle";
    // the frontispiece, at the right: read first
    g.fillStyle = "#17120f";
    g.font = `210px ${BRUSH}`;
    g.fillText("方", w - 150, 215);
    g.fillText("法", w - 150, 445);
    g.font = `600 30px ${SERIF}`;
    g.fillText("THE METHOD", w - 150, 600);
    seal(g, w - 46, 120, 40, 74, "如意", false);
    g.fillStyle = "rgba(120,90,50,0.3)";
    g.fillRect(w - 310, bt, 3, h - 2 * bt);
    const sw = (w - 310 - 240) / 5;
    STAGES.forEach(([en, zh, n1, n2], i) => {
      const cx = w - 310 - sw * (i + 0.5);
      g.fillStyle = "#a8352b";
      g.font = `600 46px ${KAI}`;
      g.fillText("一二三四五"[i], cx, 104);
      g.fillStyle = "#17120f";
      g.save();
      g.shadowColor = "rgba(20,14,10,0.35)";
      g.shadowBlur = 4;
      g.font = `290px ${BRUSH}`;
      g.fillText(zh, cx, 300);
      g.restore();
      fitText(g, en, cx, 498, sw - 50, 54, 700, SERIF);
      g.fillStyle = "#4a3d30";
      g.font = `italic 400 34px ${SERIF}`;
      g.fillText(n1, cx, 556);
      g.fillText(n2, cx, 598);
      // a brushed arrow on to the next stage, leftward
      if (i < 4) {
        const x0 = cx - sw * 0.33, x1 = cx - sw * 0.67, y = 300;
        g.strokeStyle = "rgba(23,18,15,0.75)";
        g.lineCap = "round";
        g.lineWidth = 9;
        g.beginPath();
        g.moveTo(x0, y);
        g.quadraticCurveTo((x0 + x1) / 2, y - 16, x1, y);
        g.stroke();
        g.lineWidth = 7;
        g.beginPath();
        g.moveTo(x1 + 30, y - 24);
        g.lineTo(x1, y);
        g.lineTo(x1 + 30, y + 22);
        g.stroke();
      }
    });
    // the colophon at the left: the name seal
    g.fillStyle = "#17120f";
    g.font = `600 30px ${SERIF}`;
    g.fillText("E. LIM", 120, 230);
    seal(g, 120, 330, 110, 110, "林印");
  });
}

// ---- small parts ----
const UP = new THREE.Vector3(0, 1, 0);
// a rod between two points (legs, cords, brushes, pins)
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
const lathe = (pts, seg = 32) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
// a brush: bamboo shaft, a horn collar, the hair tip (at the origin, pointing -y)
function Brush({ len = 0.22, ...p }) {
  return (
    <group {...p}>
      <Cyl r={0.0055} h={len} seg={8} m={M.bambooShaft} position-y={len / 2 + 0.03} />
      <Cyl r={0.0065} h={0.012} seg={8} m={M.ink} position-y={0.03} />
      <Cyl r={0.0065} r2={0.0008} h={0.03} seg={8} m={M.hair} position-y={0.012} rotation-x={Math.PI} />
    </group>
  );
}

// the shapes made once: the mountain brush rest, the qin, the vessels on lathes
const GEO = {
  ridge: (() => {
    const s = new THREE.Shape();
    const pts = [[-0.1, 0], [-0.1, 0.026], [-0.083, 0.05], [-0.062, 0.032], [-0.036, 0.07], [-0.013, 0.042], [0, 0.086], [0.013, 0.042], [0.036, 0.07], [0.062, 0.032], [0.083, 0.05], [0.1, 0.026], [0.1, 0]];
    s.moveTo(...pts[0]);
    pts.slice(1).forEach((p) => s.lineTo(...p));
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.026, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 2 });
    g.translate(0, 0, -0.013);
    return g;
  })(),
  qin: (() => {
    // the guqin from above: head (right) with its shoulders, the waist notches, a narrower tail
    const half = [[-0.6, 0.074], [-0.06, 0.084], [-0.03, 0.074], [0.06, 0.09], [0.4, 0.104], [0.43, 0.088], [0.47, 0.1], [0.6, 0.1]];
    const s = new THREE.Shape();
    s.moveTo(-0.6, -0.074);
    half.forEach(([x, y]) => s.lineTo(x, y));
    [...half].reverse().forEach(([x, y]) => s.lineTo(x, -y));
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.032, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.012, bevelSegments: 3 });
    g.rotateX(-Math.PI / 2);
    return g;
  })(),
  stove: lathe([[0, 0], [0.07, 0], [0.072, 0.01], [0.064, 0.03], [0.06, 0.09], [0.064, 0.15], [0.07, 0.165], [0.066, 0.172], [0.05, 0.172], [0.04, 0.165], [0, 0.165]]),
  kettle: lathe([[0, 0], [0.034, 0], [0.052, 0.012], [0.062, 0.035], [0.06, 0.058], [0.048, 0.076], [0.03, 0.084], [0.03, 0.09], [0, 0.09]]),
  pot: lathe([[0, 0], [0.026, 0], [0.028, 0.004], [0.038, 0.014], [0.042, 0.026], [0.039, 0.038], [0.03, 0.046], [0.024, 0.048], [0.024, 0.05], [0, 0.05]]),
  potLid: lathe([[0, 0], [0.026, 0], [0.027, 0.004], [0.02, 0.009], [0.008, 0.011], [0.007, 0.018], [0.009, 0.021], [0, 0.022]]),
  saucer: lathe([[0, 0], [0.05, 0], [0.062, 0.006], [0.066, 0.014], [0.06, 0.012], [0.05, 0.008], [0, 0.008]], 40),
  tray: lathe([[0, 0], [0.07, 0], [0.084, 0.004], [0.09, 0.016], [0.084, 0.014], [0.072, 0.008], [0, 0.008]], 40),
  cup: lathe([[0, 0], [0.008, 0], [0.01, 0.004], [0.018, 0.012], [0.025, 0.024], [0.028, 0.03]], 28),
  bowl: lathe([[0, 0], [0.05, 0], [0.056, 0.01], [0.074, 0.04], [0.08, 0.062]], 36),
  bowlSmall: lathe([[0, 0], [0.04, 0], [0.046, 0.008], [0.058, 0.032], [0.062, 0.05]], 32),
  caddy: lathe([[0, 0], [0.03, 0], [0.032, 0.006], [0.032, 0.07], [0.026, 0.08], [0.018, 0.082], [0.018, 0.088], [0, 0.088]], 24),
  vase: lathe([[0, 0], [0.06, 0], [0.065, 0.01], [0.085, 0.07], [0.09, 0.12], [0.07, 0.2], [0.035, 0.26], [0.03, 0.3], [0.042, 0.33], [0, 0.33]]),
  jar: lathe([[0, 0], [0.07, 0], [0.11, 0.06], [0.12, 0.13], [0.1, 0.2], [0.06, 0.23], [0.06, 0.25], [0, 0.25]]),
  floorVase: lathe([[0, 0], [0.18, 0], [0.2, 0.05], [0.24, 0.25], [0.25, 0.5], [0.23, 0.62], [0.24, 0.66], [0.21, 0.66], [0.2, 0.6]], 36),
  orchidPot: lathe([[0, 0], [0.08, 0], [0.09, 0.01], [0.11, 0.12], [0.115, 0.14], [0.105, 0.14]], 28),
  bambooPot: lathe([[0, 0], [0.26, 0], [0.28, 0.04], [0.34, 0.36], [0.35, 0.42], [0.32, 0.42]], 36),
  censer: lathe([[0, 0], [0.04, 0], [0.065, 0.02], [0.07, 0.05], [0.06, 0.07], [0.064, 0.075], [0, 0.075]], 28),
  drumStool: lathe([[0, 0], [0.16, 0], [0.18, 0.02], [0.21, 0.12], [0.22, 0.24], [0.21, 0.36], [0.18, 0.44], [0.16, 0.46], [0, 0.46]], 32),
  column: lathe([[0, 0], [0.16, 0], [0.17, 0.02], [0.12, 0.06], [0.07, 0.1], [0.05, 0.2], [0.065, 0.24], [0.045, 0.3], [0.04, 0.42], [0.06, 0.46], [0.045, 0.49], [0, 0.49]]),
  rock: (() => {
    // a Lake Tai stone: an icosahedron pushed in and out until it is pitted and gnarled
    const g = new THREE.IcosahedronGeometry(1, 3), p = g.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const k = 1 + 0.22 * Math.sin(v.x * 5.1 + v.y * 2.3) * Math.cos(v.z * 4.7 - v.y * 3.1) + 0.12 * Math.sin(v.y * 11 + v.x * 7);
      p.setXYZ(i, v.x * k * 0.55, v.y * k * 1.15, v.z * k * 0.45);
    }
    g.computeVertexNormals();
    return g;
  })(),
};
// how wide a cup is at a height: for the liquor's surface
const cupR = (y) => 0.009 + (y / 0.03) * 0.018;

// ---- the room: plaster, posts and beams, the dark floor, mats, the lattice window and the carved doorway ----
function floorTexture() {
  return paint(1024, 1024, (g, w, h) => {
    // long dark boards, each its own tone, butt joints staggered
    const bw = w / 8;
    for (let c = 0; c < 8; c++) {
      let y = -rand(c * 7) * 400;
      while (y < h) {
        const len = 300 + rand(c * 31 + y) * 420, k = c * 100 + Math.floor(y);
        g.fillStyle = `hsl(${18 + rand(k) * 6}, ${34 + rand(k + 1) * 10}%, ${15 + rand(k + 2) * 5}%)`;
        g.fillRect(c * bw, y, bw, len);
        g.fillStyle = "rgba(255,210,160,0.04)";
        for (let gr = 0; gr < 6; gr++) g.fillRect(c * bw + 8 + rand(k + gr) * (bw - 16), y, 1.5, len);
        g.fillStyle = "rgba(10,5,2,0.6)";
        g.fillRect(c * bw, y, bw, 2);
        y += len;
      }
      g.fillStyle = "rgba(10,5,2,0.55)";
      g.fillRect(c * bw, 0, 2, h);
    }
  }, [(R.x1 - R.x0) / 1.8, (R.z1 - R.z0) / 1.8]);
}
function plasterTexture() {
  return paint(256, 256, (g, w, h) => {
    g.fillStyle = "#dccfb2";
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1400; i++) {
      g.fillStyle = rand(i) > 0.5 ? `rgba(255,250,240,${rand(i + 1) * 0.12})` : `rgba(120,95,60,${rand(i + 2) * 0.08})`;
      g.fillRect(rand(i + 3) * w, rand(i + 4) * h, 2 + rand(i + 5) * 14, 2 + rand(i + 6) * 10);
    }
  }, [6, 2]);
}
// a woven cane mat: weft rows over warp, with a dark cloth border
function matTexture(wm, hm) {
  return paint(1024, Math.round((1024 * hm) / wm), (g, w, h) => {
    g.fillStyle = "#b39762";
    g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 6) {
      g.fillStyle = (y / 6) % 2 ? "rgba(255,235,190,0.18)" : "rgba(90,60,25,0.16)";
      g.fillRect(0, y, w, 3);
    }
    g.fillStyle = "rgba(80,55,25,0.22)";
    for (let x = 0; x < w; x += 18) g.fillRect(x, 0, 2, h);
    const b = 34;
    g.fillStyle = "#2b2726";
    g.fillRect(0, 0, w, b);
    g.fillRect(0, h - b, w, b);
    g.fillRect(0, 0, b, h);
    g.fillRect(w - b, 0, b, h);
    g.strokeStyle = "#8a6a3a";
    g.lineWidth = 2;
    g.strokeRect(b + 4, b + 4, w - 2 * b - 8, h - 2 * b - 8);
  });
}
// ice-crackle (冰裂紋): a pane split again and again by crooked cuts, as ice breaks
function crackle(x0, y0, w, h, seed, min) {
  const out = [];
  let k = seed;
  const area = (q) => Math.abs(q.reduce((s, u, i) => s + u[0] * q[(i + 1) % q.length][1] - q[(i + 1) % q.length][0] * u[1], 0)) / 2;
  const go = (poly) => {
    if (poly.length < 3 || area(poly) < min) return out.push(poly);
    const xs = poly.map((p) => p[0]), ys = poly.map((p) => p[1]);
    const bw = Math.max(...xs) - Math.min(...xs), bh = Math.max(...ys) - Math.min(...ys);
    const cx = xs.reduce((a, b) => a + b) / xs.length, cy = ys.reduce((a, b) => a + b) / ys.length;
    const a = (bw > bh ? Math.PI / 2 : 0) + (rand(k++) - 0.5) * 1.2, p = [cx + (rand(k++) - 0.5) * bw * 0.3, cy + (rand(k++) - 0.5) * bh * 0.3];
    const d = [Math.cos(a), Math.sin(a)], side = (v) => d[0] * (v[1] - p[1]) - d[1] * (v[0] - p[0]);
    const A = [], B = [];
    poly.forEach((u, i) => {
      const v = poly[(i + 1) % poly.length], su = side(u), sv = side(v);
      (su >= 0 ? A : B).push(u);
      if (su >= 0 !== sv >= 0) {
        const t = su / (su - sv), q = [u[0] + (v[0] - u[0]) * t, u[1] + (v[1] - u[1]) * t];
        A.push(q);
        B.push(q);
      }
    });
    if (A.length < 3 || B.length < 3) return out.push(poly);
    go(A);
    go(B);
  };
  go([[x0, y0], [x0 + w, y0], [x0 + w, y0 + h], [x0, y0 + h]]);
  return out;
}
const strokeBars = (g, polys, lw) => {
  for (const [tone, width] of [["#2a1912", lw], ["rgba(150,100,60,0.35)", lw * 0.25]]) {
    g.strokeStyle = tone;
    g.lineWidth = width;
    g.lineJoin = "round";
    for (const q of polys) {
      g.beginPath();
      q.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.closePath();
      g.stroke();
    }
  }
};
function windowLattice() {
  return paint(2048, 1320, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const leaf = w / 3;
    for (let i = 0; i < 3; i++) strokeBars(g, crackle(i * leaf, 0, leaf, h, 11 + i * 50, (leaf * h) / 26), 8);
    g.fillStyle = "#2a1912";
    for (let i = 1; i < 3; i++) g.fillRect(i * leaf - 14, 0, 28, h);
  });
}
// the 萬字 fret: a 卍 in every cell, its arms running on into the next
function fret(w, h, cell, lw) {
  return paint(w, h, (g) => {
    g.clearRect(0, 0, w, h);
    g.strokeStyle = "#2a1912";
    g.lineWidth = lw;
    g.lineCap = "square";
    const s = cell / 2;
    for (let cy = s; cy < h; cy += cell)
      for (let cx = s; cx < w; cx += cell) {
        g.beginPath();
        g.moveTo(cx - s, cy);
        g.lineTo(cx + s, cy);
        g.moveTo(cx, cy - s);
        g.lineTo(cx, cy + s);
        g.moveTo(cx, cy - s);
        g.lineTo(cx + s * 0.5, cy - s);
        g.moveTo(cx + s, cy);
        g.lineTo(cx + s, cy + s * 0.5);
        g.moveTo(cx, cy + s);
        g.lineTo(cx - s * 0.5, cy + s);
        g.moveTo(cx - s, cy);
        g.lineTo(cx - s, cy - s * 0.5);
        g.stroke();
      }
    g.lineWidth = lw * 2.2;
    g.strokeRect(0, 0, w, h);
  });
}
// the doorway's spandrel: solid carving with the curved opening of a 罩 cut out of it, and a cloud scroll
function spandrel() {
  return paint(512, 512, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = "#2a1912";
    g.fillRect(0, 0, w, h);
    g.globalCompositeOperation = "destination-out";
    g.beginPath();
    g.ellipse(w, h, w * 0.86, h * 0.82, 0, 0, Math.PI * 2);
    g.fill();
    for (const [x, y, r] of [[120, 120, 46], [230, 78, 30], [84, 230, 30]]) {
      g.beginPath();
      g.arc(x, y, r, 0, Math.PI * 2);
      g.fill();
    }
    g.globalCompositeOperation = "source-over";
    g.strokeStyle = "rgba(150,100,60,0.4)";
    g.lineWidth = 5;
    for (const [x, y, r] of [[120, 120, 46], [230, 78, 30], [84, 230, 30]]) {
      g.beginPath();
      g.arc(x, y, r + 10, 0, Math.PI * 1.5);
      g.stroke();
    }
  });
}
// the garden beyond the window: a white wall with a tiled coping, a moon gate to the next court, bamboo, a rock
function leafStroke(g, x, y, a, L, W) {
  g.save();
  g.translate(x, y);
  g.rotate(a);
  g.beginPath();
  g.moveTo(0, 0);
  g.quadraticCurveTo(L * 0.45, -W, L, 0);
  g.quadraticCurveTo(L * 0.45, W, 0, 0);
  g.fill();
  g.restore();
}
function bambooGrove(g, x0, x1, base, top, seed, tone = 1) {
  for (let i = 0; i < 14; i++) {
    const k = seed + i * 5, x = x0 + rand(k) * (x1 - x0), lean = (rand(k + 1) - 0.5) * 60, wd = 9 + rand(k + 2) * 8;
    g.strokeStyle = rand(k + 3) > 0.5 ? `rgba(86,118,62,${tone})` : `rgba(70,98,52,${tone})`;
    g.lineWidth = wd;
    g.beginPath();
    g.moveTo(x, base);
    g.quadraticCurveTo(x + lean * 0.3, (base + top) / 2, x + lean, top + rand(k + 4) * 140);
    g.stroke();
    g.strokeStyle = `rgba(40,60,30,${0.5 * tone})`;
    g.lineWidth = 2;
    for (let y = base - 60; y > top + 140; y -= 70 + rand(k + y) * 20) {
      const u = (base - y) / (base - top), xx = x + lean * u * u;
      g.beginPath();
      g.moveTo(xx - wd / 2, y);
      g.lineTo(xx + wd / 2, y);
      g.stroke();
    }
  }
  for (let i = 0; i < 420; i++) {
    const k = seed + 900 + i;
    g.fillStyle = rand(k) > 0.5 ? `rgba(58,90,48,${0.75 * tone})` : `rgba(88,122,66,${0.7 * tone})`;
    leafStroke(g, x0 - 40 + rand(k + 1) * (x1 - x0 + 80), top + rand(k + 2) * (base - top) * 0.7, Math.PI * 0.35 + (rand(k + 3) - 0.5) * 1.6, 40 + rand(k + 4) * 30, 6);
  }
}
function gardenTexture() {
  return paint(2048, 1320, (g, w, h) => {
    const sky = g.createLinearGradient(0, 0, 0, h * 0.6);
    sky.addColorStop(0, "#c4d2d0");
    sky.addColorStop(1, "#ebe4d0");
    g.fillStyle = sky;
    g.fillRect(0, 0, w, h);
    // the far hills, in ink wash
    for (const [y0, tone, amp, seed] of [[0.36, "rgba(110,130,130,0.25)", 70, 3], [0.44, "rgba(90,110,105,0.3)", 45, 9]]) {
      g.fillStyle = tone;
      g.beginPath();
      g.moveTo(0, h);
      for (let x = 0; x <= w; x += 16) g.lineTo(x, h * y0 - amp * (0.5 + 0.5 * Math.sin(x * 0.004 + seed)) - amp * 0.4 * Math.sin(x * 0.013 + seed * 2));
      g.lineTo(w, h);
      g.fill();
    }
    // the garden wall: white plaster under a dark tiled coping
    const wy = h * 0.47, wh = h * 0.37;
    g.fillStyle = "#ece6d6";
    g.fillRect(0, wy, w, wh);
    g.fillStyle = "rgba(150,140,120,0.15)";
    g.fillRect(0, wy + wh - 40, w, 40);
    g.fillStyle = "#3e4244";
    g.fillRect(0, wy - 30, w, 34);
    g.fillStyle = "#565a5c";
    for (let x = 0; x < w; x += 22) g.fillRect(x, wy - 38, 14, 10);
    g.fillStyle = "#2f3234";
    g.fillRect(0, wy - 46, w, 9);
    // the moon gate: the next court shows through it
    const mx = w * 0.36, mr = wh * 0.46, my = wy + wh - mr * 0.92;
    g.save();
    g.beginPath();
    g.arc(mx, my, mr, 0, Math.PI * 2);
    g.clip();
    const far = g.createLinearGradient(0, my - mr, 0, my + mr);
    far.addColorStop(0, "#dfe3d8");
    far.addColorStop(1, "#c9c8ae");
    g.fillStyle = far;
    g.fillRect(mx - mr, my - mr, mr * 2, mr * 2);
    bambooGrove(g, mx - mr * 0.6, mx + mr * 0.9, my + mr, my - mr, 400, 0.45);
    g.fillStyle = "#d8cfb8";
    g.beginPath();
    g.moveTo(mx - 40, my + mr);
    g.lineTo(mx - 12, my + mr * 0.35);
    g.lineTo(mx + 12, my + mr * 0.35);
    g.lineTo(mx + 60, my + mr);
    g.fill();
    g.restore();
    g.strokeStyle = "#a19d92";
    g.lineWidth = 16;
    g.beginPath();
    g.arc(mx, my, mr, 0, Math.PI * 2);
    g.stroke();
    // the near ground: moss and a pebble path to the gate
    g.fillStyle = "#93a07f";
    g.fillRect(0, wy + wh, w, h - wy - wh);
    g.fillStyle = "#cfc6b0";
    g.beginPath();
    g.moveTo(mx - 60, wy + wh);
    g.lineTo(mx + 60, wy + wh);
    g.lineTo(mx + 260, h);
    g.lineTo(mx - 180, h);
    g.fill();
    for (let i = 0; i < 260; i++) {
      g.fillStyle = `rgba(120,110,95,${0.3 + rand(i) * 0.3})`;
      const yy = wy + wh + rand(i + 1) * (h - wy - wh), spread = 60 + ((yy - wy - wh) / (h - wy - wh)) * 200;
      g.beginPath();
      g.ellipse(mx + (rand(i + 2) - 0.4) * spread * 1.6, yy, 5 + rand(i + 3) * 6, 3 + rand(i + 4) * 3, 0, 0, 7);
      g.fill();
    }
    // a Lake Tai rock, pitted and tall
    const rx = w * 0.12, rb = wy + wh + 60;
    g.fillStyle = "#8f8d86";
    g.beginPath();
    g.moveTo(rx - 90, rb);
    [[-120, -120], [-70, -260], [-110, -380], [-40, -470], [30, -440], [70, -330], [40, -230], [110, -130], [80, 0]].forEach(([dx, dy]) => g.lineTo(rx + dx, rb + dy));
    g.closePath();
    g.fill();
    g.fillStyle = "rgba(60,58,54,0.55)";
    for (const [dx, dy, a, b] of [[-40, -380, 22, 34], [10, -250, 30, 20], [-60, -170, 18, 26], [40, -90, 14, 18]]) {
      g.beginPath();
      g.ellipse(rx + dx, rb + dy, a, b, 0.3, 0, 7);
      g.fill();
    }
    g.fillStyle = "rgba(235,232,220,0.25)";
    g.fillRect(rx - 30, rb - 460, 20, 300);
    // bamboo in front of the wall, to the right
    bambooGrove(g, w * 0.62, w * 0.98, h * 0.98, h * 0.08, 77, 1);
    // a plum's flowering branch into the top left
    g.strokeStyle = "#3a2a22";
    g.lineWidth = 10;
    g.beginPath();
    g.moveTo(0, 120);
    g.quadraticCurveTo(160, 160, 330, 90);
    g.stroke();
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(190, 140);
    g.lineTo(260, 220);
    g.stroke();
    for (let i = 0; i < 26; i++) {
      g.fillStyle = rand(i) > 0.4 ? "#f1d6d4" : "#e7b9b8";
      g.beginPath();
      g.arc(20 + rand(i + 1) * 320, 70 + rand(i + 2) * 160, 6 + rand(i + 3) * 5, 0, 7);
      g.fill();
    }
  });
}

function Room() {
  const floor = useRef();
  const tex = useMemo(
    () => ({
      floor: floorTexture(),
      plaster: plasterTexture(),
      mat: matTexture(4.4, 4.6),
      mat2: matTexture(2.6, 1.8),
      lattice: windowLattice(),
      garden: gardenTexture(),
      fretSide: fret(128, 1408, 64, 9),
      fretTop: fret(1664, 256, 64, 9),
      spandrel: spandrel(),
    }),
    []
  );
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
  // the window: three ice-crackle leaves in a zitan frame, the garden painted behind
  const win = { x: -5.2, y: 2.25, w: 4.2, h: 2.7 };
  // the doorway to the cinema, opened as a 落地罩: posts, a lintel, fret panels and carved spandrels
  const dx0 = -13.94, dx1 = -10.56, dz = WZ + 0.05, dW = dx1 - dx0;
  return (
    <group>
      <mesh ref={floor} position={[(WX + RX) / 2, 0.024, (WZ + FZ) / 2]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[W, D]} />
        <meshStandardMaterial map={tex.floor} roughness={0.45} emissive="#000" />
      </mesh>
      {walls.map(([x, z, len, ry, h], i) => (
        <mesh key={i} position={[x, 0.18 + h / 2, z]} rotation-y={ry}>
          <planeGeometry args={[len, h]} />
          <meshStandardMaterial map={tex.plaster} roughness={0.95} />
        </mesh>
      ))}
      {/* the timber frame: corner posts, a post each side of the window, the top beam, a dark skirting */}
      {[[WX + 0.08, WZ + 0.08], [RX - 0.08, WZ + 0.08], [WX + 0.08, FZ - 0.08], [-7.55, WZ + 0.08], [-2.85, WZ + 0.08], [WX + 0.08, -1.2]].map(([x, z]) => (
        <Box key={x + "," + z} s={[0.17, 4.3, 0.17]} m={M.zitan} position={[x, 2.15, z]} />
      ))}
      <Box s={[-14 - WX, 0.2, 0.14]} m={M.zitan} position={[(WX - 14) / 2, 4.2, WZ + 0.07]} />
      <Box s={[RX + 10.5, 0.2, 0.14]} m={M.zitan} position={[(-10.5 + RX) / 2, 4.2, WZ + 0.07]} />
      <Box s={[0.14, 0.2, D]} m={M.zitan} position={[WX + 0.07, 4.2, (WZ + FZ) / 2]} />
      <Box s={[-14 - WX, 0.14, 0.04]} m={M.zitan} position={[(WX - 14) / 2, 0.07, WZ + 0.02]} />
      <Box s={[RX + 10.5, 0.14, 0.04]} m={M.zitan} position={[(-10.5 + RX) / 2, 0.07, WZ + 0.02]} />
      <Box s={[0.04, 0.14, D]} m={M.zitan} position={[WX + 0.02, 0.07, (WZ + FZ) / 2]} />
      <Box s={[0.04, 0.14, -4 - WZ]} m={M.zitan} position={[RX - 0.02, 0.07, (WZ - 4) / 2]} />

      {/* the lattice window and its garden */}
      <mesh position={[win.x, win.y, WZ + 0.01]}>
        <planeGeometry args={[win.w, win.h]} />
        <meshBasicMaterial map={tex.garden} color="#e9e4da" />
      </mesh>
      <mesh position={[win.x, win.y, WZ + 0.09]}>
        <planeGeometry args={[win.w, win.h]} />
        <meshStandardMaterial map={tex.lattice} alphaTest={0.5} roughness={0.5} side={THREE.DoubleSide} />
      </mesh>
      {[-1, 1].map((s) => (
        <group key={s}>
          <Box s={[win.w + 0.2, 0.1, 0.16]} m={M.zitan} position={[win.x, win.y + s * (win.h / 2 + 0.05), WZ + 0.08]} />
          <Box s={[0.1, win.h, 0.16]} m={M.zitan} position={[win.x + s * (win.w / 2 + 0.05), win.y, WZ + 0.08]} />
        </group>
      ))}
      <Box s={[win.w + 0.4, 0.05, 0.24]} m={M.hua} position={[win.x, win.y - win.h / 2 - 0.12, WZ + 0.12]} />
      <Box s={[win.w + 0.2, 0.22, 0.03]} m={M.huaDark} position={[win.x, win.y - win.h / 2 - 0.25, WZ + 0.02]} />
      <pointLight position={[win.x, 2.4, WZ + 1.2]} intensity={5} distance={7} color="#e6ecea" />

      {/* the 落地罩 */}
      <group position-z={dz}>
        {[dx0, dx1].map((x) => <Box key={x} s={[0.13, 3.62, 0.13]} m={M.zitan} position={[x, 1.81, 0]} />)}
        <Box s={[dW + 0.13, 0.15, 0.14]} m={M.zitan} position={[(dx0 + dx1) / 2, 3.66, 0]} />
        <Box s={[dW, 0.06, 0.1]} m={M.zitan} position={[(dx0 + dx1) / 2, 3.0, 0]} />
        <mesh position={[(dx0 + dx1) / 2, 3.29, 0]}>
          <planeGeometry args={[dW - 0.13, 0.52]} />
          <meshStandardMaterial map={tex.fretTop} alphaTest={0.5} roughness={0.5} side={THREE.DoubleSide} />
        </mesh>
        {[-1, 1].map((s) => {
          const xe = s < 0 ? dx0 + 0.065 : dx1 - 0.065;
          return (
            <group key={s}>
              <mesh position={[xe - s * 0.17, 1.6, 0]}>
                <planeGeometry args={[0.34, 2.75]} />
                <meshStandardMaterial map={tex.fretSide} alphaTest={0.5} roughness={0.5} side={THREE.DoubleSide} />
              </mesh>
              <Box s={[0.05, 2.97, 0.08]} m={M.zitan} position={[xe - s * 0.36, 1.49, 0]} />
              <Box s={[0.36, 0.22, 0.08]} m={M.zitan} position={[xe - s * 0.18, 0.11, 0]} />
              <mesh position={[xe - s * (0.38 + 0.31), 2.66, 0]} scale-x={-s}>
                <planeGeometry args={[0.62, 0.62]} />
                <meshStandardMaterial map={tex.spandrel} alphaTest={0.5} roughness={0.5} side={THREE.DoubleSide} />
              </mesh>
            </group>
          );
        })}
        {/* the plaster over the lintel */}
        <mesh position={[(dx0 + dx1) / 2, 4.14, -0.04]}>
          <planeGeometry args={[3.5, 0.92]} />
          <meshStandardMaterial map={tex.plaster} roughness={0.95} />
        </mesh>
      </group>
      {/* zitan linings in the side doorway */}
      {[-4.03, -0.47].map((z) => <Box key={z} s={[0.42, 4.2, 0.08]} m={M.zitan} position={[R.x1, 2.1, z]} />)}
      <Box s={[0.42, 0.14, 3.62]} m={M.zitan} position={[R.x1, 4.13, -2.25]} />

      {/* the woven mats: under the painting table and the tea, and before the armillary sphere */}
      <mesh position={[-16.9, 0.03, -8.05]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[4.4, 4.6]} />
        <meshStandardMaterial map={tex.mat} roughness={0.95} />
      </mesh>
      <mesh position={[G.x - 0.6, 0.03, G.z + 0.3]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[2.6, 1.8]} />
        <meshStandardMaterial map={tex.mat2} roughness={0.95} />
      </mesh>
    </group>
  );
}

// ---- silk lanterns: a hexagonal palace lantern on a beam, and a standing lantern by the shelf ----
function silkTexture() {
  return paint(512, 256, (g, w, h) => {
    g.fillStyle = "#efcf98";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#9e3a28";
    g.fillRect(0, 0, w, 22);
    g.fillRect(0, h - 22, w, 22);
    g.strokeStyle = "#5a3a2a";
    g.lineWidth = 4;
    for (let i = 0; i < 3; i++) {
      const x = 40 + i * 170;
      g.beginPath();
      g.moveTo(x, h - 40);
      g.quadraticCurveTo(x + 40, h * 0.5, x + 110, 60);
      g.stroke();
    }
    for (let i = 0; i < 30; i++) {
      g.fillStyle = rand(i) > 0.5 ? "#c8574a" : "#e08a7a";
      g.beginPath();
      g.arc(30 + rand(i + 1) * (w - 60), 50 + rand(i + 2) * (h - 100), 5 + rand(i + 3) * 4, 0, 7);
      g.fill();
    }
  });
}
function Lantern({ silk, light = 0, ...p }) {
  return (
    <group {...p}>
      <Rod a={[0, 0.3, 0]} b={[0, BEAM_Y - p.position[1], 0]} r={0.006} m={M.ink} seg={5} />
      <Cyl r={0.025} h={0.06} m={M.gold} position-y={0.29} />
      <Cyl r={0.24} r2={0.27} h={0.07} seg={6} m={M.zitan} position-y={0.24} />
      <Cyl r={0.2} h={0.08} seg={6} m={M.zitan} position-y={0.3} />
      <mesh position-y={0} >
        <cylinderGeometry args={[0.22, 0.22, 0.42, 6, 1, true]} />
        <meshStandardMaterial map={silk} emissiveMap={silk} emissive="#ffffff" emissiveIntensity={1.15} roughness={0.9} side={THREE.DoubleSide} />
      </mesh>
      <Cyl r={0.26} r2={0.21} h={0.06} seg={6} m={M.zitan} position-y={-0.24} />
      <Cyl r={0.06} r2={0.02} h={0.08} seg={6} m={M.gold} position-y={-0.3} />
      {[0, 1, 2, 3, 4, 5].map((k) => {
        const a = (k / 6) * Math.PI * 2;
        return (
          <group key={k} position={[Math.cos(a) * 0.255, 0, Math.sin(a) * 0.255]}>
            <Box s={[0.022, 0.44, 0.022]} m={M.zitan} />
            {/* the carved hook at each top corner, and a red silk tassel under each bottom one */}
            <Box s={[0.07, 0.02, 0.02]} m={M.zitan} position={[Math.cos(a) * 0.04, 0.3, Math.sin(a) * 0.04]} rotation={[0, -a, 0.6]} />
            {k % 2 === 0 && <Cyl r={0.012} r2={0.004} h={0.22} seg={6} m={M.tassel} position-y={-0.38} />}
          </group>
        );
      })}
      {light > 0 && <pointLight intensity={light} distance={10} color="#ffcf94" position-y={-0.05} />}
    </group>
  );
}
function Lanterns() {
  const silk = useMemo(() => silkTexture(), []);
  return (
    <group>
      <Box s={[RX - WX, 0.14, 0.16]} m={M.zitan} position={[(WX + RX) / 2, BEAM_Y, -8.1]} />
      <Lantern silk={silk} light={9} position={[-15.0, 3.35, -8.1]} />
      <Lantern silk={silk} light={7} position={[-7.4, 3.45, -8.1]} />
      {/* the standing lantern by the curio shelf: a square silk shade on a post with crossed feet */}
      <group position={[-20.35, 0, -1.3]}>
        {[0, Math.PI / 2].map((r) => <Box key={r} s={[0.5, 0.05, 0.06]} m={M.zitan} position-y={0.03} rotation-y={r} />)}
        <Rod a={[0, 0.05, 0]} b={[0, 1.42, 0]} r={0.022} m={M.zitan} />
        <Box s={[0.36, 0.03, 0.36]} m={M.zitan} position-y={1.42} />
        <mesh position-y={1.62}>
          <boxGeometry args={[0.32, 0.38, 0.32]} />
          <meshStandardMaterial map={silk} emissiveMap={silk} emissive="#ffffff" emissiveIntensity={1.1} roughness={0.9} />
        </mesh>
        <Box s={[0.36, 0.03, 0.36]} m={M.zitan} position-y={1.82} />
        <pointLight position-y={1.62} intensity={3.5} distance={5.5} color="#ffcf94" />
      </group>
    </group>
  );
}

// ---- the painting table (畫案) under the scroll, its four treasures, the method as a hand scroll, the chair ----
function PaintingTable() {
  const tex = useMemo(() => ({ scroll: handScroll(), callig: calligraphy() }), []);
  const H = 0.82;
  return (
    <group>
      {/* 大展宏圖 on the back wall, on its cord */}
      <group position={[T.x, 2.95, WZ + 0.03]}>
        <mesh position-z={0.01}>
          <planeGeometry args={[2.6, 0.93]} />
          <meshStandardMaterial map={tex.callig} roughness={0.85} />
        </mesh>
        {[-1, 1].map((s) => (
          <group key={s} position-x={s * 1.315}>
            <Cyl r={0.022} h={0.98} m={M.zitan} position-z={0.02} />
            {[-1, 1].map((t) => <Cyl key={t} r={0.03} h={0.04} m={M.ivory} position={[0, t * 0.51, 0.02]} />)}
          </group>
        ))}
        <Rod a={[-1.0, 0.46, 0.02]} b={[0, 0.8, 0.0]} r={0.004} m={M.ink} seg={4} />
        <Rod a={[1.0, 0.46, 0.02]} b={[0, 0.8, 0.0]} r={0.004} m={M.ink} seg={4} />
        <Cyl r={0.012} h={0.05} m={M.bronze} position={[0, 0.81, 0.01]} rotation-x={Math.PI / 2} />
      </group>

      <group position={[T.x, 0, T.z]}>
        {/* the table: a thick top on recessed legs, aprons with spandrels, paired side stretchers */}
        <Box s={[2.1, 0.05, 0.85]} m={M.hua} position-y={H - 0.025} />
        <Box s={[2.08, 0.025, 0.83]} m={M.huaDark} position-y={H - 0.062} />
        {[-1, 1].map((sx) => (
          <group key={sx} position-x={sx * 0.86}>
            {[-1, 1].map((sz) => <Box key={sz} s={[0.06, H - 0.07, 0.06]} m={M.hua} position={[0, (H - 0.07) / 2, sz * 0.34]} rotation-z={sx * 0.03} />)}
            {[0.18, 0.3].map((y) => <Box key={y} s={[0.035, 0.04, 0.66]} m={M.hua} position-y={y} />)}
            {[-1, 1].map((sz) =>
              [-1, 1].map((side) => <Box key={sz + "," + side} s={[0.14, 0.1, 0.022]} m={M.huaDark} position={[side * 0.1, H - 0.14, sz * 0.375]} />)
            )}
          </group>
        ))}
        {[-1, 1].map((sz) => <Box key={sz} s={[1.96, 0.06, 0.025]} m={M.hua} position={[0, H - 0.1, sz * 0.375]} />)}

        <group position-y={H}>
          {/* the hand scroll, unrolled from the right: its stave at the right, the rest still rolled at the left */}
          <mesh position={[0.02, 0.002, 0.06]} rotation-x={-Math.PI / 2}>
            <planeGeometry args={[1.55, 0.34]} />
            <meshStandardMaterial map={tex.scroll} roughness={0.85} />
          </mesh>
          <Box s={[0.014, 0.01, 0.35]} m={M.zitan} position={[0.8, 0.006, 0.06]} />
          <group position={[-0.78, 0.035, 0.06]} rotation-x={Math.PI / 2}>
            <Cyl r={0.034} h={0.34} m={M.paper} />
            <Cyl r={0.036} h={0.012} m={col("#4c6670", 0.8)} position-y={0.165} />
            <Cyl r={0.036} h={0.012} m={col("#4c6670", 0.8)} position-y={-0.165} />
            {[-1, 1].map((s) => <Cyl key={s} r={0.022} h={0.03} m={M.jade} position-y={s * 0.185} />)}
          </group>
          {/* two zitan paperweights hold the far edge */}
          {[-0.45, 0.45].map((x) => <Box key={x} s={[0.3, 0.02, 0.028]} m={M.zitan} position={[x, 0.012, -0.095]} />)}

          {/* the Duan inkstone with its ink well, and the ink stick */}
          <group position={[-0.78, 0, -0.24]} rotation-y={0.15}>
            <Box s={[0.17, 0.035, 0.24]} m={M.duan} position-y={0.0175} />
            <Box s={[0.13, 0.002, 0.13]} m={M.duanLight} position={[0, 0.036, 0.035]} />
            <Box s={[0.13, 0.002, 0.06]} m={M.inkPool} position={[0, 0.036, -0.075]} />
            <group position={[0.02, 0.045, 0.03]} rotation={[0, 0.6, 0.12]}>
              <Box s={[0.024, 0.016, 0.1]} m={M.ink} />
              <Box s={[0.016, 0.017, 0.03]} m={M.gold} position-z={0.01} />
            </group>
          </group>
          {/* the mountain brush rest, two brushes laid across it */}
          <group position={[-0.42, 0, -0.3]}>
            <mesh geometry={GEO.ridge} material={M.zitan} />
            {[-0.05, 0.05].map((x) => <Brush key={x} position={[x, 0.044, 0.1]} rotation={[-Math.PI / 2, 0, 0]} len={0.18} />)}
          </group>
          {/* the brush pot, carved huanghuali, brushes standing tip up */}
          <group position={[0.8, 0, -0.26]}>
            <Cyl r={0.065} r2={0.062} h={0.16} seg={24} m={M.huaDark} position-y={0.08} />
            <Cyl r={0.058} h={0.005} m={M.ink} position-y={0.158} />
            {[[0.02, 0.01, 0.24], [-0.02, 0.02, 0.27], [0.0, -0.025, 0.22], [0.025, -0.015, 0.3], [-0.025, -0.01, 0.25]].map(([x, z, l], i) => (
              <Brush key={i} len={l} position={[x * 2.2, 0.06 + l + 0.03, z * 2.2]} rotation={[Math.PI + z * 2, 0, x * 2]} />
            ))}
          </group>
          {/* the seal paste box, open, its lid beside it, and three seals */}
          <group position={[0.52, 0, -0.27]}>
            <Cyl r={0.036} h={0.022} seg={24} m={M.porcelain} position-y={0.011} />
            <Cyl r={0.03} h={0.003} seg={24} m={M.cinnabar} position-y={0.022} />
            <Cyl r={0.037} h={0.016} seg={24} m={M.blueWhite} position={[0.08, 0.008, 0.02]} />
            {[["#c98d5a", -0.05], ["#d9c7a0", -0.085], ["#8a5a4a", -0.12]].map(([c, z], i) => (
              <group key={c} position={[0.02 - i * 0.03, 0, z + 0.02]}>
                <Box s={[0.024, 0.05, 0.024]} m={col(c, 0.35)} position-y={0.025} />
                <mesh material={col(c, 0.35)} position-y={0.056}><sphereGeometry args={[0.012, 10, 8]} /></mesh>
              </group>
            ))}
          </group>
          {/* the water dropper and the brush washer, both celadon */}
          <group position={[-0.2, 0, -0.29]}>
            <mesh material={M.celadon} position-y={0.022} scale={[1, 0.7, 1]}><sphereGeometry args={[0.034, 18, 12]} /></mesh>
            <Cyl r={0.005} r2={0.004} h={0.035} m={M.celadon} position={[0.035, 0.035, 0]} rotation-z={-0.9} />
            <Cyl r={0.01} h={0.008} m={M.celadon} position-y={0.046} />
          </group>
          <group position={[0.25, 0, -0.27]}>
            <mesh geometry={GEO.bowlSmall} material={M.celadonIn} scale={[1.1, 0.7, 1.1]} />
            <mesh material={M.water} position-y={0.026} rotation-x={-Math.PI / 2}><circleGeometry args={[0.058, 28]} /></mesh>
          </group>
          {/* a stack of blank paper */}
          <Box s={[0.36, 0.012, 0.26]} m={M.paper} position={[0.62, 0.006, 0.27]} rotation-y={0.06} />
        </group>

        {/* the official's hat chair (官帽椅), behind the table, facing the room */}
        <group position={[0, 0, -0.92]}>
          <Box s={[0.6, 0.05, 0.48]} m={M.hua} position-y={0.5} />
          <Box s={[0.5, 0.052, 0.38]} m={M.cane} position-y={0.5} />
          {[-1, 1].map((s) => (
            <group key={s}>
              <Rod a={[s * 0.27, 0, 0.21]} b={[s * 0.27, 0.72, 0.21]} r={0.018} m={M.hua} />
              <Rod a={[s * 0.27, 0, -0.21]} b={[s * 0.26, 1.13, -0.26]} r={0.019} m={M.hua} />
              <Rod a={[s * 0.27, 0.72, 0.28]} b={[s * 0.265, 0.74, -0.23]} r={0.016} m={M.hua} />
              <Rod a={[s * 0.27, 0.52, 0.02]} b={[s * 0.27, 0.73, 0.04]} r={0.008} m={M.hua} />
              <Rod a={[s * 0.27, 0.16, 0.21]} b={[s * 0.27, 0.16, -0.21]} r={0.012} m={M.hua} />
            </group>
          ))}
          <Box s={[0.76, 0.04, 0.05]} m={M.hua} position={[0, 1.145, -0.26]} />
          <Box s={[0.2, 0.56, 0.02]} m={M.hua} position={[0, 0.84, -0.235]} rotation-x={-0.12} />
          <mesh material={M.huaDark} position={[0, 0.95, -0.22]} rotation-x={Math.PI / 2 - 0.12}><cylinderGeometry args={[0.055, 0.055, 0.008, 20]} /></mesh>
          <Box s={[0.56, 0.035, 0.05]} m={M.hua} position={[0, 0.1, 0.21]} />
          <Box s={[0.56, 0.06, 0.02]} m={M.huaDark} position={[0, 0.445, 0.225]} />
          <Rod a={[-0.27, 0.22, -0.21]} b={[0.27, 0.22, -0.21]} r={0.012} m={M.hua} />
        </group>
      </group>
    </group>
  );
}

// ---- the 博古架 curio shelf: the tech stack as hanging tablets, one lacquered bay per group ----
function tabletTexture(item) {
  return paintWith([item.icon], 256, 300, (g, w, h, [img]) => {
    g.fillStyle = "#d6b483";
    g.fillRect(0, 0, w, h);
    const s = item.name.length;
    for (let i = 0; i < 36; i++) {
      g.strokeStyle = `rgba(120,80,40,${0.05 + rand(i * 3 + s) * 0.08})`;
      g.lineWidth = 1 + rand(i + s) * 2;
      const x = rand(i * 7 + s) * w;
      g.beginPath();
      g.moveTo(x, 0);
      g.bezierCurveTo(x + 8, h * 0.3, x - 8, h * 0.7, x + 4, h);
      g.stroke();
    }
    g.strokeStyle = "rgba(70,40,20,0.55)";
    g.lineWidth = 5;
    g.strokeRect(12, 12, w - 24, h - 24);
    g.strokeStyle = "rgba(255,240,210,0.5)";
    g.lineWidth = 2;
    g.strokeRect(18, 18, w - 36, h - 36);
    g.fillStyle = "#2a1a10";
    g.beginPath();
    g.arc(w / 2, 32, 7, 0, 7);
    g.fill();
    g.fillStyle = "#f3ead8";
    g.fillRect(36, 52, w - 72, 160);
    if (img) drawFit(g, img, 50, 62, w - 100, 140);
    g.fillStyle = "#3b2414";
    g.textAlign = "center";
    g.textBaseline = "middle";
    fitText(g, item.name, w / 2, 252, w - 36, 34, 700, SERIF);
  });
}
function bayLabel(group, k) {
  return paint(1024, 100, (g, w, h) => {
    g.fillStyle = mix(group.color, "#1d120c", 0.25);
    g.fillRect(0, 0, w, h);
    const gl = g.createLinearGradient(0, 0, 0, h);
    gl.addColorStop(0, "rgba(255,255,255,0.2)");
    gl.addColorStop(0.45, "rgba(255,255,255,0.02)");
    gl.addColorStop(1, "rgba(0,0,0,0.3)");
    g.fillStyle = gl;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "rgba(236,208,140,0.85)";
    g.lineWidth = 3;
    g.strokeRect(9, 9, w - 18, h - 18);
    g.fillStyle = "#f4dfa8";
    g.textBaseline = "middle";
    g.textAlign = "left";
    fitText(g, group.title.toUpperCase(), 36, h / 2 + 3, w * 0.72, 52, 700, SERIF);
    g.textAlign = "right";
    fitText(g, `${"壹貳參肆"[k]} · ${group.items.length}`, w - 36, h / 2 + 3, 220, 46, 600, KAI);
  });
}
// the shelf in its own frame: x along the wall (to the visitor's right), y up from the shelf's middle, z out
const SH = { w: P.w, h: P.h, d: 0.36, rowH: 0.775, top: 1.6 };
const BAYS = aboutData.techStack.map((grp, k) => {
  const left = k % 2 === 0; // tablets left in rows one and three, right in two and four: the 博古 stagger
  return { grp, y1: SH.top - k * SH.rowH, x0: left ? -SH.w / 2 : -SH.w / 2 + 1.0, x1: left ? SH.w / 2 - 1.0 : SH.w / 2 };
});
function CurioShelf() {
  const tex = useMemo(() => BAYS.map((b, k) => ({ label: bayLabel(b.grp, k), tablets: b.grp.items.map(tabletTexture) })), []);
  const { w, h, d } = SH;
  return (
    <group position={[WX, P.y, P.z]} rotation-y={Math.PI / 2}>
      {/* the carcase: sides, top crest, plinth, the back, three row boards */}
      <Box s={[w, h, 0.02]} m={M.huaDark} position-z={0.01} />
      {[-1, 1].map((s) => <Box key={s} s={[0.05, h, d]} m={M.zitan} position={[s * (w / 2 - 0.025), 0, d / 2]} />)}
      <Box s={[w + 0.06, 0.06, d + 0.04]} m={M.zitan} position={[0, h / 2 - 0.03, d / 2]} />
      <Box s={[w, 0.15, d]} m={M.zitan} position={[0, -h / 2 + 0.075, d / 2]} />
      <Box s={[w - 0.2, 0.05, 0.02]} m={M.huaDark} position={[0, -h / 2 + 0.17, d + 0.005]} />
      {[1, 2, 3].map((k) => <Box key={k} s={[w, 0.035, d]} m={M.zitan} position={[0, SH.top - k * SH.rowH, d / 2]} />)}
      {BAYS.map((b, k) => {
        const bw = b.x1 - b.x0, cx = (b.x0 + b.x1) / 2, yTop = b.y1 - 0.02, split = k % 2 === 0 ? b.x1 : b.x0;
        const cur = k % 2 === 0 ? [b.x1, SH.w / 2] : [-SH.w / 2, b.x0];
        return (
          <group key={b.grp.title}>
            {/* the bay: lacquered back in the group's colour, a label board, a rail the tablets hang from */}
            <Box s={[0.035, SH.rowH, d]} m={M.zitan} position={[split, b.y1 - SH.rowH / 2, d / 2]} />
            <mesh position={[cx, b.y1 - SH.rowH / 2, 0.025]}>
              <planeGeometry args={[bw - 0.04, SH.rowH - 0.04]} />
              <meshStandardMaterial color={mix(b.grp.color, "#2a1a12", 0.74)} roughness={0.35} />
            </mesh>
            <mesh position={[cx, yTop - 0.065, d - 0.02]}>
              <boxGeometry args={[bw - 0.1, 0.1, 0.015]} />
              <meshStandardMaterial map={tex[k].label} roughness={0.3} />
            </mesh>
            <Rod a={[b.x0 + 0.04, yTop - 0.14, d - 0.08]} b={[b.x1 - 0.04, yTop - 0.14, d - 0.08]} r={0.008} m={M.bronze} />
            {b.grp.items.map((it, j) => {
              const x = b.x0 + 0.05 + (bw - 0.1) * ((j + 0.5) / 5);
              return (
                <group key={it.name} position={[x, yTop - 0.14, d - 0.08]}>
                  <Rod a={[0, 0, 0]} b={[0, -0.07, 0.006]} r={0.004} m={col(b.grp.color, 0.8)} seg={5} />
                  <mesh position={[0, -0.3, 0.008]} rotation-z={(rand(k * 9 + j) - 0.5) * 0.06}>
                    <boxGeometry args={[0.4, 0.46, 0.012]} />
                    <meshStandardMaterial map={tex[k].tablets[j]} roughness={0.6} />
                  </mesh>
                  <Cyl r={0.008} r2={0.003} h={0.05} m={col(b.grp.color, 0.8)} position={[0.16, -0.56, 0.01]} />
                </group>
              );
            })}
            {/* the curio compartment beside the bay, split once more */}
            <Box s={[0.03, SH.rowH * 0.55, d]} m={M.zitan} position={[(cur[0] + cur[1]) / 2 + (k % 2 ? 0.1 : -0.1), b.y1 - SH.rowH * 0.275, d / 2]} />
            <Box s={[(cur[1] - cur[0]) / 2, 0.03, d]} m={M.zitan} position={[(cur[0] + cur[1]) / 2 + (k % 2 ? 0.27 : -0.27) , b.y1 - SH.rowH * 0.55, d / 2]} />
            <Curios k={k} x0={cur[0]} x1={cur[1]} y0={b.y1 - SH.rowH} y1={b.y1} />
          </group>
        );
      })}
    </group>
  );
}
// the things a scholar keeps on the shelf, one set per compartment
function Curios({ k, x0, x1, y0 }) {
  const cx = (x0 + x1) / 2, z = SH.d / 2 + 0.02, fl = y0 + 0.02;
  if (k === 0)
    return (
      <group>
        {/* a scholar's rock on its carved stand, and a celadon vase */}
        <group position={[cx + 0.2, fl, z]}>
          <Cyl r={0.12} r2={0.13} h={0.04} seg={10} m={M.zitan} position-y={0.02} />
          <mesh geometry={GEO.rock} material={M.rock} position-y={0.24} scale={0.18} />
        </group>
        <mesh geometry={GEO.vase} material={M.celadon} position={[cx - 0.27, fl, z]} scale={0.9} />
      </group>
    );
  if (k === 1)
    return (
      <group>
        {/* thread-bound books in their blue cloth cases, a bronze censer */}
        {[["#2f4560", 0.05, 0.08], ["#3b5878", 0.045, -0.06], ["#6b4a32", 0.05, 0.04]].map(([c, t, r], i) => (
          <group key={c} position={[cx - 0.2, fl + 0.025 + i * 0.052, z]} rotation-y={r}>
            <Box s={[0.26, t, 0.3]} m={col(c, 0.9)} />
            {[-0.06, 0.06].map((x) => <Box key={x} s={[0.012, 0.016, 0.01]} m={M.ivory} position={[x, 0, 0.152]} />)}
          </group>
        ))}
        <group position={[cx + 0.27, fl, z]}>
          <mesh geometry={GEO.censer} material={M.bronze} scale={1.3} />
          {[-1, 1].map((s) => <Box key={s} s={[0.02, 0.04, 0.012]} m={M.bronze} position={[s * 0.09, 0.1, 0]} />)}
          <mesh material={M.patina} position-y={0.11}><sphereGeometry args={[0.03, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]} /></mesh>
        </group>
      </group>
    );
  if (k === 2)
    return (
      <group>
        {/* a blue-and-white jar, a small pine in a tray */}
        <mesh geometry={GEO.jar} material={M.blueWhite} position={[cx - 0.22, fl, z]} />
        <mesh material={M.porcelain} position={[cx - 0.22, fl + 0.12, z + 0.0]} scale={[1.01, 0.25, 1.01]}><sphereGeometry args={[0.12, 20, 10]} /></mesh>
        <group position={[cx + 0.25, fl, z]}>
          <Box s={[0.26, 0.04, 0.16]} m={M.celadon} position-y={0.02} />
          <Rod a={[0, 0.04, 0]} b={[0.04, 0.2, 0]} r={0.012} m={M.huaDark} />
          {[[0.04, 0.22, 0], [-0.05, 0.17, 0.02], [0.1, 0.16, -0.02]].map(([x, y, zz], i) => (
            <mesh key={i} material={M.leaf} position={[x, y, zz]} scale={[1, 0.35, 0.7]}><sphereGeometry args={[0.07, 12, 8]} /></mesh>
          ))}
        </group>
      </group>
    );
  return (
    <group>
      {/* a scroll box with a ruyi sceptre on it, and a small blue cloth case */}
      <Box s={[0.4, 0.09, 0.12]} m={M.hua} position={[cx - 0.18, fl + 0.045, z]} />
      <Box s={[0.08, 0.091, 0.121]} m={M.ivory} position={[cx - 0.18, fl + 0.045, z]} />
      <Rod a={[cx - 0.36, fl + 0.1, z]} b={[cx - 0.02, fl + 0.11, z + 0.02]} r={0.012} m={M.jade} />
      <mesh material={M.jade} position={[cx - 0.02, fl + 0.12, z + 0.02]} scale={[1, 0.5, 1]}><sphereGeometry args={[0.035, 12, 8]} /></mesh>
      <Box s={[0.2, 0.06, 0.26]} m={col("#26384d", 0.9)} position={[cx + 0.28, fl + 0.03, z]} rotation-y={-0.1} />
    </group>
  );
}

// ---- books: thread-bound volumes in cloth cases (函套), stacked flat; all of them two instanced meshes ----
const CASE_TONES = ["#2f4560", "#3b5878", "#26384d", "#6b4a32", "#4f3a2c", "#56708a", "#2f4560", "#7a5a3a"];
const BC = { z0: -9.3, z1: -6.7, d: 0.4, h: 2.5, ys: [0.12, 0.6, 1.08, 1.56, 2.04] };
const CASES = [], SCROLLS = [];
BC.ys.forEach((y, r) => {
  for (const [a, b] of [[BC.z0 + 0.04, (BC.z0 + BC.z1) / 2 - 0.03], [(BC.z0 + BC.z1) / 2 + 0.03, BC.z1 - 0.04]]) {
    let u = a, k = r * 131 + Math.round(a * 10);
    while (u < b - 0.17) {
      k++;
      if (rand(k * 2.7) < 0.2 && b - u > 0.2) {
        // a bundle of rolled scrolls, laid front to back
        for (const [du, dy] of [[0.03, 0.026], [0.084, 0.026], [0.057, 0.074]]) SCROLLS.push({ u: u + du, y: y + dy });
        u += 0.15;
        continue;
      }
      const L = 0.19 + rand(k) * 0.08, n = 2 + Math.floor(rand(k * 1.3) * 5), d = 0.26 + rand(k * 1.9) * 0.06;
      let yy = y;
      for (let j = 0; j < n && yy < y + 0.36; j++) {
        const t = 0.035 + rand(k * 7 + j) * 0.03;
        CASES.push({ u: u + L / 2 + (rand(k + j) - 0.5) * 0.014, y: yy + t / 2, L, t, d, c: CASE_TONES[Math.floor(rand(k * 9.3 + j) * CASE_TONES.length)], r: (rand(k * 5 + j) - 0.5) * 0.08 });
        yy += t + 0.002;
      }
      u += L + 0.025 + rand(k * 3) * 0.06;
    }
  }
});
const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _c = new THREE.Color();
function fillCases(mesh) {
  if (!mesh) return;
  CASES.forEach((b, i) => {
    _q.setFromEuler(_e.set(0, b.r, 0));
    mesh.setMatrixAt(i, _m.compose(_p.set(WX + 0.06 + b.d / 2, b.y, b.u), _q, _s.set(b.d, b.t, b.L)));
    mesh.setColorAt(i, _c.set(b.c));
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.instanceColor.needsUpdate = true;
  mesh.computeBoundingSphere();
}
// the bone clasps that close each case, two on its front edge
function fillClasps(mesh) {
  if (!mesh) return;
  _q.identity();
  CASES.forEach((b, i) => {
    for (const s of [0, 1]) mesh.setMatrixAt(i * 2 + s, _m.compose(_p.set(WX + 0.065 + b.d, b.y, b.u + (s ? 0.25 : -0.25) * b.L), _q, _s.set(0.008, Math.min(0.02, b.t * 0.6), 0.014)));
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
}
function fillScrolls(mesh) {
  if (!mesh) return;
  _q.setFromEuler(_e.set(0, 0, Math.PI / 2));
  SCROLLS.forEach((s, i) => mesh.setMatrixAt(i, _m.compose(_p.set(WX + 0.22, s.y, s.u), _q, _s.set(1, 1, 1))));
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
}
const CASE_MAT = S("#ffffff", 0.9);
function Bookcase() {
  const { z0, z1, d, h } = BC, zc = (z0 + z1) / 2, x = WX + 0.05 + d / 2;
  return (
    <group>
      <Box s={[0.02, h, z1 - z0]} m={M.huaDark} position={[WX + 0.04, h / 2, zc]} />
      {[z0, zc, z1].map((z) => <Box key={z} s={[d, h, 0.04]} m={M.hua} position={[x, h / 2, z]} />)}
      {[...BC.ys, h].map((y) => <Box key={y} s={[d, 0.03, z1 - z0]} m={M.hua} position={[x, y - 0.015, zc]} />)}
      <Box s={[d + 0.04, 0.05, z1 - z0 + 0.08]} m={M.zitan} position={[x, h + 0.025, zc]} />
      <Box s={[0.02, 0.08, z1 - z0 - 0.1]} m={M.huaDark} position={[x + d / 2, 0.05, zc]} />
      <instancedMesh ref={fillCases} args={[undefined, CASE_MAT, CASES.length]} frustumCulled={false}>
        <boxGeometry />
      </instancedMesh>
      <instancedMesh ref={fillClasps} args={[undefined, M.ivory, CASES.length * 2]} frustumCulled={false}>
        <boxGeometry />
      </instancedMesh>
      <instancedMesh ref={fillScrolls} args={[undefined, M.paper, SCROLLS.length]} frustumCulled={false}>
        <cylinderGeometry args={[0.024, 0.024, 0.34, 12]} />
      </instancedMesh>
      {/* on top: two scroll boxes and an incense box */}
      {[[-0.5, 0.06], [-0.1, -0.04]].map(([dz, r]) => <Box key={dz} s={[0.12, 0.1, 0.7]} m={M.hua} position={[x, h + 0.1, zc + dz]} rotation-y={r} />)}
      <Box s={[0.18, 0.08, 0.18]} m={M.lacquer} position={[x, h + 0.09, zc + 0.7]} />
    </group>
  );
}

// ---- the armillary sphere (渾天儀): bronze rings on a cross base, the pinned globe turning inside ----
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
    sea.addColorStop(0, "#a3bbb2");
    sea.addColorStop(0.5, "#8faba3");
    sea.addColorStop(1, "#a3bbb2");
    g.fillStyle = sea;
    g.fillRect(0, 0, w, h);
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
    g.strokeStyle = "rgba(50,40,30,0.22)";
    g.lineWidth = 1.5;
    for (let lon = -180; lon <= 180; lon += 15) g.beginPath(), g.moveTo(X(lon), 0), g.lineTo(X(lon), h), g.stroke();
    for (let lat = -75; lat <= 75; lat += 15) g.beginPath(), g.moveTo(0, Y(lat)), g.lineTo(w, Y(lat)), g.stroke();
    g.strokeStyle = "rgba(140,50,40,0.5)";
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(0, Y(0));
    g.lineTo(w, Y(0));
    g.stroke();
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
// the horizon ring, engraved with degrees and the twenty-four directions' ticks
function ringTexture() {
  return paint(512, 512, (g, w) => {
    const c = w / 2, k = c / 0.74;
    g.fillStyle = "#a88250";
    g.fillRect(0, 0, w, w);
    g.strokeStyle = "#3a2a1a";
    for (const r of [0.63, 0.645, 0.735]) {
      g.lineWidth = 1.5;
      g.beginPath();
      g.arc(c, c, r * k, 0, Math.PI * 2);
      g.stroke();
    }
    for (let d = 0; d < 360; d += 5) {
      const a = (d * Math.PI) / 180, r1 = d % 15 ? 0.67 : 0.7;
      g.lineWidth = d % 15 ? 1 : 2.5;
      g.beginPath();
      g.moveTo(c + Math.cos(a) * 0.645 * k, c + Math.sin(a) * 0.645 * k);
      g.lineTo(c + Math.cos(a) * r1 * k, c + Math.sin(a) * r1 * k);
      g.stroke();
    }
  });
}
// where each language is from: London, Beijing, Kuala Lumpur, Hong Kong (pins of different lengths so the three
// in Asia don't overlap)
const PINS = [[51.5, -0.13, 0.16], [39.9, 116.4, 0.22], [3.14, 101.7, 0.16], [22.3, 114.2, 0.1]];
const GR = 0.26; // globe radius
// the polar axis set for Beijing (39.9°N), home of the Ming armillary, and turned so its north faces the visitor
const POLE = (Math.PI / 180) * (90 - 39.9), NORTH = 0.48;
function Armillary() {
  const spin = useRef();
  const tex = useMemo(() => ({ map: globeTexture(), ring: ringTexture(), flags: aboutData.spokenLanguages.map(flagTexture) }), []);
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
    spin.current.rotation.y += Math.min(dt, 0.05) * 0.2;
  });
  const Y0 = 1.15, RO = 0.72, RI = 0.62;
  return (
    <group position={[G.x, 0, G.z]}>
      {/* the cross base with cloud feet, four bronze pillars to the horizon ring, a column under the meridian */}
      <group rotation-y={Math.PI / 4}>
        {[0, Math.PI / 2].map((r) => <Box key={r} s={[1.36, 0.07, 0.11]} m={M.bronzeDark} position-y={0.07} rotation-y={r} />)}
        {[0, 1, 2, 3].map((k) => {
          const a = (k * Math.PI) / 2, x = Math.cos(a) * 0.62, z = Math.sin(a) * 0.62;
          return (
            <group key={k}>
              <mesh material={M.patina} position={[x, 0.05, z]} scale={[1, 0.55, 1]}><sphereGeometry args={[0.08, 14, 10]} /></mesh>
              <Rod a={[x, 0.1, z]} b={[x * 1.13, Y0 - 0.02, z * 1.13]} r={0.022} m={M.bronze} />
              <mesh material={M.patina} position={[x * 1.02, Y0 * 0.55, z * 1.02]} rotation-x={Math.PI / 2}><torusGeometry args={[0.034, 0.012, 8, 16]} /></mesh>
            </group>
          );
        })}
      </group>
      <mesh geometry={GEO.column} material={M.bronzeDark} position-y={0.04} />
      {/* the horizon ring, engraved */}
      <mesh position-y={Y0} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[0.68, 0.8, 72]} />
        <meshStandardMaterial map={tex.ring} roughness={0.4} metalness={0.6} side={THREE.DoubleSide} />
      </mesh>
      <mesh material={M.bronze} position-y={Y0} rotation-x={Math.PI / 2}><torusGeometry args={[0.8, 0.012, 6, 72]} /></mesh>
      {/* the meridian, fixed, and inside it the polar axis set to Beijing's latitude */}
      <mesh material={M.bronze} position-y={Y0} rotation-y={NORTH + Math.PI / 2}><torusGeometry args={[RO, 0.016, 6, 96]} /></mesh>
      <group position-y={Y0} rotation={[POLE, NORTH, 0, "YXZ"]}>
        <Rod a={[0, -RO, 0]} b={[0, RO, 0]} r={0.006} m={M.bronze} />
        {[-1, 1].map((s) => <mesh key={s} material={M.bronze} position-y={s * RO}><sphereGeometry args={[0.024, 10, 8]} /></mesh>)}
        {/* the rings that turn with the sky: equator, ecliptic, a colure; and the globe at the centre */}
        <group ref={spin}>
          <mesh material={M.bronze} rotation-x={Math.PI / 2}><torusGeometry args={[RI, 0.011, 6, 96]} /></mesh>
          <mesh material={M.bronze} rotation-x={Math.PI / 2 + 0.409}><torusGeometry args={[RI - 0.02, 0.009, 6, 96]} /></mesh>
          <mesh material={M.bronze}><torusGeometry args={[RI + 0.02, 0.009, 6, 96]} /></mesh>
          <mesh>
            <sphereGeometry args={[GR, 48, 32]} />
            <meshStandardMaterial map={tex.map} roughness={0.42} />
          </mesh>
          {pins.map((p, i) => (
            <group key={i} position={p.pos} quaternion={p.q}>
              <Cyl r={0.0025} h={p.len} seg={6} m={M.pewter} position-y={p.len / 2} />
              <mesh material={M.red} position-y={p.len}><sphereGeometry args={[0.011, 10, 8]} /></mesh>
              {[0, Math.PI].map((r) => (
                <mesh key={r} position={[0.085, p.len - 0.072, 0]} rotation-y={r}>
                  <planeGeometry args={[0.16, 0.135]} />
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

// ---- the qin table under the window: the guqin, a censer, an orchid ----
function qinTop() {
  return paint(1024, 180, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    // the seven silk strings, and the thirteen mother-of-pearl hui along the near side
    g.strokeStyle = "rgba(236,226,196,0.85)";
    for (let i = 0; i < 7; i++) {
      g.lineWidth = 3 - i * 0.25;
      const y = 50 + i * 14;
      g.beginPath();
      g.moveTo(40, y);
      g.lineTo(w - 70, 66 + i * 8);
      g.stroke();
    }
    const ratios = [1 / 8, 1 / 6, 1 / 5, 1 / 4, 1 / 3, 2 / 5, 1 / 2, 3 / 5, 2 / 3, 3 / 4, 4 / 5, 5 / 6, 7 / 8];
    g.fillStyle = "#e8e2d2";
    for (const r of ratios) {
      g.beginPath();
      g.arc(w - 70 - r * (w - 110), 158, 6, 0, 7);
      g.fill();
    }
  });
}
function QinTable() {
  const top = useMemo(() => qinTop(), []);
  const x = -3.95, z = WZ + 0.42, H = 0.7;
  return (
    <group position={[x, 0, z]}>
      <Box s={[1.4, 0.04, 0.42]} m={M.hua} position-y={H - 0.02} />
      <Box s={[1.3, 0.06, 0.38]} m={M.huaDark} position-y={H - 0.07} />
      {[-1, 1].map((sx) => [-1, 1].map((sz) => <Box key={sx + "," + sz} s={[0.045, H - 0.04, 0.045]} m={M.hua} position={[sx * 0.64, (H - 0.04) / 2, sz * 0.17]} />))}
      {[-1, 1].map((sx) => <Box key={sx} s={[0.03, 0.035, 0.34]} m={M.hua} position={[sx * 0.64, 0.12, 0]} />)}
      {/* the guqin: black lacquer, head to the right, its tassel hanging */}
      <group position={[-0.05, H + 0.016, 0.02]}>
        <mesh geometry={GEO.qin} material={M.lacquer} />
        <mesh position={[0, 0.047, 0]} rotation-x={-Math.PI / 2}>
          <planeGeometry args={[1.2, 0.21]} />
          <meshStandardMaterial map={top} transparent alphaTest={0.3} roughness={0.5} />
        </mesh>
        <Box s={[0.012, 0.012, 0.17]} m={M.ivory} position={[0.53, 0.048, 0]} />
        <Rod a={[0.6, 0.02, 0.05]} b={[0.66, -0.2, 0.08]} r={0.006} m={M.tassel} />
        <Cyl r={0.014} r2={0.004} h={0.1} m={M.tassel} position={[0.67, -0.26, 0.08]} />
      </group>
      {/* a bronze censer and an orchid at the left end */}
      <group position={[-0.5, H, -0.08]}>
        <mesh geometry={GEO.censer} material={M.bronze} />
        {[0, 1, 2].map((k) => {
          const a = (k / 3) * Math.PI * 2;
          return <Cyl key={k} r={0.007} r2={0.004} h={0.03} m={M.bronze} position={[Math.cos(a) * 0.04, -0.012, Math.sin(a) * 0.04]} />;
        })}
      </group>
    </group>
  );
}

// ---- plants: an orchid, a potted bamboo ----
function Orchid(p) {
  return (
    <group {...p}>
      <mesh geometry={GEO.orchidPot} material={M.blueWhite} />
      <Cyl r={0.1} h={0.01} m={M.soil} position-y={0.13} />
      {[0, 1, 2, 3, 4, 5, 6, 7].map((k) => {
        const a = k * 0.8 + 0.3, lean = 0.5 + (k % 3) * 0.25;
        return (
          <group key={k} position-y={0.13} rotation={[0, a, 0]}>
            <mesh material={k % 2 ? M.leaf : M.leaf2} position={[0.11 * lean, 0.16, 0]} rotation-z={-lean * 0.9} scale={[0.012, 0.22 + (k % 3) * 0.04, 0.004]}>
              <sphereGeometry args={[1, 8, 6]} />
            </mesh>
          </group>
        );
      })}
      <Rod a={[0.02, 0.13, 0]} b={[0.08, 0.44, 0.04]} r={0.003} m={M.leaf} seg={4} />
      {[0.3, 0.36, 0.42].map((y, i) => (
        <mesh key={y} material={col(i % 2 ? "#efe6d2" : "#e2d2e6", 0.6)} position={[0.04 + i * 0.02, y, 0.02 + i * 0.01]} scale={[1, 0.6, 1]}>
          <sphereGeometry args={[0.018, 10, 8]} />
        </mesh>
      ))}
    </group>
  );
}
const LEAVES = [];
for (let c = 0; c < 7; c++) {
  const a = c * 2.4, r = 0.05 + (c % 3) * 0.06, h = 2.5 + rand(c * 3) * 1.3, lean = [Math.cos(a) * 0.2, Math.sin(a) * 0.2];
  for (let i = 0; i < 26; i++) {
    const k = c * 50 + i, u = 0.4 + rand(k) * 0.6;
    LEAVES.push({ x: Math.cos(a) * r + lean[0] * u + (rand(k + 1) - 0.5) * 0.5, y: 0.42 + h * u, z: Math.sin(a) * r + lean[1] * u + (rand(k + 2) - 0.5) * 0.5, ry: rand(k + 3) * 6.3, rz: -0.4 - rand(k + 4) * 0.6 });
  }
}
function fillLeaves(mesh) {
  if (!mesh) return;
  LEAVES.forEach((l, i) => {
    _q.setFromEuler(_e.set(0, l.ry, l.rz));
    mesh.setMatrixAt(i, _m.compose(_p.set(l.x, l.y, l.z), _q, _s.set(0.2, 0.035, 1)));
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
}
function Bamboo(p) {
  return (
    <group {...p}>
      <mesh geometry={GEO.bambooPot} material={col("#3f5a52", 0.3)} />
      <Cyl r={0.32} h={0.01} m={M.soil} position-y={0.41} />
      {[0, 1, 2, 3, 4, 5, 6].map((c) => {
        const a = c * 2.4, r = 0.05 + (c % 3) * 0.06, h = 2.5 + rand(c * 3) * 1.3;
        return <Rod key={c} a={[Math.cos(a) * r, 0.42, Math.sin(a) * r]} b={[Math.cos(a) * (r + 0.2), 0.42 + h, Math.sin(a) * (r + 0.2)]} r={0.016} m={M.bamboo} seg={8} />;
      })}
      <instancedMesh ref={fillLeaves} args={[undefined, M.leaf, LEAVES.length]} frustumCulled={false}>
        <planeGeometry />
      </instancedMesh>
    </group>
  );
}

// ---- the folding screen (屏風): four paper panels with a plum branch across them, and the true notes pinned on ----
const SLIPS = [
  { tag: "哥本哈根", title: ["BLOCKCHAIN", "FOR GOOD"], lines: ["Hackathon", "Copenhagen, Denmark", "pitched on the", "global stage"] },
  { tag: "", title: ["BYBIT × UNDP", "ALTFINLAB"], lines: ["a joint initiative:", "alternative finance", "× sustainability,", "for social impact"] },
  { tag: "", title: ["GIVE", "PROTOCOL"], lines: ["the highlight:", "the project", "I pitched in", "Copenhagen"] },
  { tag: "", title: ["HACKATHONS"], lines: ["some won, some not;", "validate assumptions", "learn what doesn't work", "collaborate better", "learn from other builders"] },
];
function screenPanel(i) {
  return paint(512, 1400, (g, w, h) => {
    ricePaper(g, 0, 0, w, h, "#e6d9b9", 20 + i);
    // the plum branch runs across all four panels
    g.save();
    g.translate(-i * w, 0);
    g.strokeStyle = "#2d211b";
    g.lineCap = "round";
    for (const [pts, lw] of [[[[0, 1260], [600, 1100], [1100, 760], [1700, 520], [2048, 180]], 26], [[[1100, 760], [1300, 980], [1500, 1060]], 12], [[[600, 1100], [760, 880], [820, 700]], 10], [[[1700, 520], [1800, 700]], 9]]) {
      g.lineWidth = lw;
      g.beginPath();
      pts.forEach(([x, y], k) => (k ? g.lineTo(x, y) : g.moveTo(x, y)));
      g.stroke();
    }
    for (let k = 0; k < 90; k++) {
      const x = rand(k * 3) * 2048, y = 1250 - (x / 2048) * 1050 + (rand(k * 5) - 0.5) * 420;
      g.fillStyle = rand(k) > 0.4 ? "rgba(214,120,120,0.85)" : "rgba(240,210,205,0.9)";
      for (let p = 0; p < 5; p++) {
        const a = (p / 5) * Math.PI * 2;
        g.beginPath();
        g.arc(x + Math.cos(a) * 9, y + Math.sin(a) * 9, 7, 0, 7);
        g.fill();
      }
      g.fillStyle = "#c79a3a";
      g.beginPath();
      g.arc(x, y, 3, 0, 7);
      g.fill();
    }
    g.restore();
    // the slip: paper pinned with a bronze pin, the note brushed and printed
    const s = SLIPS[i], sx = 60, sy = 150, sw = w - 120, sh = 640;
    g.fillStyle = "rgba(40,25,10,0.25)";
    g.fillRect(sx + 8, sy + 10, sw, sh);
    ricePaper(g, sx, sy, sw, sh, ["#f3ead6", "#efe2c4", "#f1e6cf", "#ece6d2"][i], 40 + i);
    g.fillStyle = "#8a6a3a";
    g.beginPath();
    g.arc(w / 2, sy + 22, 9, 0, 7);
    g.fill();
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = "#1d1714";
    s.title.forEach((t, k) => fitText(g, t, w / 2, sy + 90 + k * 64, sw - 40, 56, 700, SERIF));
    g.fillStyle = "#a8352b";
    g.fillRect(w / 2 - 60, sy + 90 + s.title.length * 64 - 18, 120, 4);
    g.fillStyle = "#3a2e26";
    s.lines.forEach((t, k) => fitText(g, t, w / 2, sy + 130 + s.title.length * 64 + k * 54, sw - 40, 38, 400, SERIF));
    if (s.tag) {
      g.fillStyle = "#1d1714";
      g.font = `64px ${BRUSH}`;
      [...s.tag].forEach((c, k) => g.fillText(c, w - 90, sy + sh + 90 + k * 76));
    }
    seal(g, sx + 70, sy + sh - 70, 66, 66, ["記", "聯", "施", "學"][i]);
  });
}
function skirtTexture() {
  return paint(256, 128, (g, w, h) => {
    g.fillStyle = "#3a2519";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "rgba(170,120,70,0.5)";
    g.lineWidth = 3;
    g.strokeRect(14, 14, w - 28, h - 28);
    // a 回 fret round the panel's field
    g.strokeStyle = "rgba(20,10,5,0.8)";
    for (let x = 26; x < w - 30; x += 24) {
      g.strokeRect(x, 26, 16, 16);
      g.strokeRect(x, h - 42, 16, 16);
    }
  });
}
function FoldingScreen() {
  const tex = useMemo(() => ({ panels: [0, 1, 2, 3].map(screenPanel), skirt: skirtTexture() }), []);
  const PW = 0.56, PH = 1.9, fold = 0.32;
  // the panels zigzag: each turned alternately about its hinge with the last
  const panels = [];
  let hx = -((4 * PW * Math.cos(fold)) / 2), hz = 0;
  for (let i = 0; i < 4; i++) {
    const a = i % 2 ? -fold : fold;
    panels.push({ x: hx + (Math.cos(a) * PW) / 2, z: hz - (Math.sin(a) * PW) / 2, a });
    hx += Math.cos(a) * PW;
    hz -= Math.sin(a) * PW;
  }
  return (
    <group position={[C.x, 0, C.z]}>
      {panels.map((p, i) => (
        <group key={i} position={[p.x, 0, p.z]} rotation-y={p.a}>
          {[-1, 1].map((s) => <Box key={s} s={[0.035, PH, 0.035]} m={M.zitan} position={[s * (PW / 2 - 0.0175), 0.06 + PH / 2, 0]} />)}
          {[0.08, 0.4, PH + 0.04].map((y) => <Box key={y} s={[PW, 0.035, 0.035]} m={M.zitan} position-y={y} />)}
          <mesh position-y={(0.42 + PH + 0.02) / 2}>
            <planeGeometry args={[PW - 0.035, PH + 0.02 - 0.42]} />
            <meshStandardMaterial map={tex.panels[i]} roughness={0.9} side={THREE.DoubleSide} />
          </mesh>
          <mesh position-y={0.24}>
            <planeGeometry args={[PW - 0.035, 0.29]} />
            <meshStandardMaterial map={tex.skirt} roughness={0.7} side={THREE.DoubleSide} />
          </mesh>
          {[-1, 1].map((s) => <Box key={s} s={[0.05, 0.06, 0.16]} m={M.zitan} position={[s * (PW / 2 - 0.03), 0.03, 0]} />)}
        </group>
      ))}
    </group>
  );
}

// ---- ink landscapes (山水) as hanging scrolls: one beside the calligraphy, one on the right wall ----
function landscape() {
  return paint(400, 1100, (g, w, h) => {
    brocade(g, 0, 0, w, h, "#5a6b6e", "rgba(214,192,140,0.18)", 16);
    g.fillStyle = "#c9b37c";
    g.fillRect(24, 170, w - 48, 780);
    ricePaper(g, 36, 182, w - 72, 756, "#e6dabd", 13);
    // three ranges in ink wash, mist between, a pavilion and a boat
    for (const [y0, a, amp, seed] of [[420, 0.22, 170, 1], [640, 0.34, 120, 4], [840, 0.5, 70, 8]]) {
      const gr = g.createLinearGradient(0, y0 - amp, 0, y0 + 80);
      gr.addColorStop(0, `rgba(30,32,30,${a})`);
      gr.addColorStop(1, "rgba(30,32,30,0)");
      g.fillStyle = gr;
      g.beginPath();
      g.moveTo(36, y0 + 80);
      for (let x = 36; x <= w - 36; x += 6) g.lineTo(x, y0 - amp * Math.abs(Math.sin(x * 0.012 + seed)) * (0.6 + 0.4 * Math.sin(x * 0.05 + seed)));
      g.lineTo(w - 36, y0 + 80);
      g.fill();
    }
    g.fillStyle = "rgba(30,26,22,0.8)";
    g.fillRect(250, 700, 26, 3);
    g.fillRect(256, 682, 14, 18);
    g.beginPath();
    g.moveTo(244, 684);
    g.lineTo(263, 670);
    g.lineTo(282, 684);
    g.fill();
    g.beginPath();
    g.moveTo(110, 900);
    g.quadraticCurveTo(130, 910, 160, 900);
    g.lineTo(150, 906);
    g.lineTo(120, 906);
    g.fill();
    seal(g, w - 70, 250, 30, 30, "林");
  });
}
function Landscape(props) {
  const tex = useMemo(() => landscape(), []);
  return (
    <group {...props}>
      <mesh>
        <planeGeometry args={[0.66, 1.82]} />
        <meshStandardMaterial map={tex} roughness={0.85} />
      </mesh>
      <Cyl r={0.018} h={0.76} m={M.zitan} position={[0, -0.92, 0.02]} rotation-z={Math.PI / 2} />
      <Box s={[0.68, 0.02, 0.02]} m={M.zitan} position={[0, 0.91, 0.01]} />
    </group>
  );
}

// ---- the Teochew gongfu tea set (潮州工夫茶), brewing on a loop ----
// The set is built life size in its own frame (x along the table, z toward the guest, y up from the table top) and
// shown 1.6× so it reads from across the room. The brewer sits on the -z side: the towel, the pot on its saucer and
// the cup tray in one line from them; the tea wash to their left (+x), the pot wash and the stove to their right.
const K = 1.6, TEA_H = 0.46;
const STOVE_AT = [-0.36, -0.02], STOVE_H = 0.172, MAT_AT = [-0.2, -0.17];
const POT_AT = [0, -0.1], SAUCER_H = 0.008, POT_H = 0.05;
const TRAY_AT = [0, 0.08], TRAY_H = 0.008, CUP_H = 0.03;
const CUP_AT = [[0, 0.045], [-0.038, 0.107], [0.038, 0.107]]; // the 品 triangle
const TOWEL_AT = [0, -0.215], LIDREST_AT = [0.12, -0.17];
const WASH_AT = [0.27, 0.04], POTWASH_AT = [-0.18, 0.1], CADDY_AT = [0.3, -0.17], PAPER_AT = [0.18, -0.1], FAN_AT = [-0.32, 0.18];
const KET_TIP = [0.1, 0.072], POT_TIP = [0.072, 0.045]; // spout tips, each in its own vessel's frame (spout along +x)
// the fourteen steps, in the standard's order (DB4451/T 4-2023), on the ceremony's clock (seconds)
const STEPS = [
  [0, 5.5, "01", "生火", "fan the charcoal till it glows"],
  [5.5, 8, "02", "傾茶", "tip the leaves onto the paper"],
  [8, 11, "03", "炙茶", "warm the leaves over the stove"],
  [11, 14, "04", "溫壺", "fill the pot to warm it"],
  [14, 20, "05", "溫杯", "warm the cups, roll each in another"],
  [20, 23, "06", "納茶", "fill the pot with leaves"],
  [23, 25.4, "07", "潤茶", "first fill with boiling water"],
  [25.4, 27.4, "08", "刮沫", "scrape the foam, pour over the lid"],
  [27.4, 30, "09", "燙杯", "the first liquor over the cups"],
  [30, 33.2, "10", "高沖", "pour high, steady"],
  [33.2, 37.6, "11", "滾杯", "roll the cups while it steeps"],
  [37.6, 41.6, "12", "低篩", "關公巡城 · round the cups, low"],
  [41.6, 43.6, "13", "點茶", "韓信點兵 · share the last drops"],
  [43.6, 49, "14", "請茶", "serve"],
];
const SLOW = 1.2, END = 54; // one ceremony second is 1.2 s; after 請茶 a pause, then it starts again
// kettle pours: start, end, how high the spout hangs over the target, onto the lid
const KET_POURS = [[11.1, 13.7, 0.05, false], [23.1, 25.0, 0.06, false], [26.2, 27.4, 0.04, true], [30.1, 33.0, 0.17, false]];
// pot pours: start, end, what, how high, how far it tips (rad)
const POT_POURS = [[14.1, 16.9, "warm", 0.03, 1.25], [27.5, 29.9, "over", 0.036, 1.36], [37.7, 41.5, "serve", 0.026, 1.22], [41.6, 43.5, "drops", 0.02, 1.75]];
const LID_OFF = [[10.9, 13.0], [20.2, 25.8], [29.9, 32.4]];
const ROLLS = [17.1, 33.6];
const ORDER = [2, 0, 1]; // the cups, round: right, near, left
const ss = (a, b, x) => THREE.MathUtils.smoothstep(x, a, b);
const lerp = THREE.MathUtils.lerp;
const clamp = THREE.MathUtils.clamp;
// the liquor's colour by strength: pale water, straw, gold, amber
const STOPS = [[0, [214, 232, 236]], [0.12, [236, 222, 170]], [0.4, [228, 186, 92]], [0.7, [214, 150, 44]], [1, [172, 96, 26]]];
function liquor(s, out) {
  s = clamp(s, 0, 1);
  for (let i = 1; i < STOPS.length; i++)
    if (s <= STOPS[i][0]) {
      const [a, ca] = STOPS[i - 1], [b, cb] = STOPS[i], f = (s - a) / (b - a);
      return out.setRGB(lerp(ca[0], cb[0], f) / 255, lerp(ca[1], cb[1], f) / 255, lerp(ca[2], cb[2], f) / 255, THREE.SRGBColorSpace);
    }
  return out;
}
// the 38 s steep from the high pour, shown about five times faster; the leaves give up their colour as 1 - e^(-t/30)
const steepOf = (t) => (t < 30 ? 0 : t < 37.6 ? ((t - 30) / 7.6) * 38 : 38 + (t - 37.6) * 2);
const strength = (t) => 1 - 0.9 * Math.exp(-steepOf(t) / 30);
const stepAt = (t) => STEPS.findIndex(([a, b]) => t >= a && t < b);

// scratch poses, written each frame
const KP = { x: 0, y: 0, z: 0, tilt: 0, pour: 0, ty: 0 };
const PP = { x: 0, y: 0, z: 0, yaw: 0, tilt: 0, pour: 0, mode: "", tx: 0, ty: 0, tz: 0, cup: -1, tipY: 0, drop: 0 };
const LP = { x: 0, y: 0, z: 0, yaw: 0, tilt: 0, spin: 0 };
const CP = [0, 1, 2].map(() => ({ x: 0, y: 0, z: 0, yaw: 0, tip: 0, spin: 0, drain: false }));
const _col = new THREE.Color();
const tipAt = (tip, th) => [tip[0] * Math.cos(th) + tip[1] * Math.sin(th), -tip[0] * Math.sin(th) + tip[1] * Math.cos(th)];

function kettlePose(t) {
  // on the stove, except while the leaves are warmed over it (8–14.2 s): then on its mat
  const onMat = ss(8, 8.6, t) - ss(13.7, 14.2, t);
  KP.x = lerp(STOVE_AT[0], MAT_AT[0], onMat);
  KP.z = lerp(STOVE_AT[1], MAT_AT[1], onMat);
  KP.y = lerp(STOVE_H, 0.004, onMat) + 4 * onMat * (1 - onMat) * 0.08;
  KP.tilt = 0;
  KP.pour = 0;
  for (const [a, b, h, lid] of KET_POURS) {
    if (t <= a || t >= b) continue;
    const Ld = Math.min(0.6, 0.26 * (b - a)), Td = Math.min(0.45, 0.2 * (b - a));
    const k = ss(a, a + Ld, t) - ss(b - Ld, b, t);
    const ramp = ss(a + Ld, a + Ld + Td, t) - ss(b - Ld - Td, b - Ld, t);
    const th = ramp * (h > 0.1 ? 0.95 : 0.85);
    // the jet circles the inside wall, then holds near the rim; or it runs over the lid
    const u = t - a, r = lid ? 0 : 0.012 * (1 - ss(a + Ld + Td + 0.6, a + Ld + Td + 0.9, t));
    const tx = POT_AT[0] - 0.008 + Math.cos(u * 6) * r, tz = POT_AT[1] + Math.sin(u * 6) * r;
    KP.ty = SAUCER_H + POT_H + (lid ? 0.02 : -0.004);
    const [px, py] = tipAt(KET_TIP, th);
    KP.x = lerp(KP.x, tx - px, k);
    KP.y = lerp(KP.y, KP.ty + h - py, k) + 4 * k * (1 - k) * 0.06;
    KP.z = lerp(KP.z, tz, k);
    KP.tilt = th;
    KP.pour = ss(0.45, 0.85, ramp);
  }
}
function potPose(t) {
  PP.x = POT_AT[0];
  PP.y = SAUCER_H;
  PP.z = POT_AT[1];
  PP.yaw = 0;
  PP.tilt = 0;
  PP.pour = 0;
  PP.drop = 0;
  PP.cup = -1;
  PP.mode = "";
  for (const [a, b, mode, h, tilt] of POT_POURS) {
    if (t <= a || t >= b) continue;
    const u = Math.max(0, t - a - 0.9);
    let tx, tz;
    if (mode === "warm" || mode === "serve") {
      // 關公巡城: round the cups from the right, pausing over each
      const per = mode === "serve" ? 0.5 : 0.55, k2 = Math.floor(u / per), f = (u / per) % 1, g2 = ss(0.7, 1, f);
      const i0 = ORDER[k2 % 3], i1 = ORDER[(k2 + 1) % 3];
      tx = lerp(CUP_AT[i0][0], CUP_AT[i1][0], g2);
      tz = lerp(CUP_AT[i0][1], CUP_AT[i1][1], g2);
      PP.cup = g2 < 0.15 ? i0 : g2 > 0.85 ? i1 : -1;
    } else if (mode === "over") {
      // the first liquor is poured over and between the cups, to scald them
      const ang = u * 3.4;
      tx = TRAY_AT[0] + 0.037 * Math.cos(ang);
      tz = TRAY_AT[1] + 0.037 * Math.sin(ang);
      PP.cup = CUP_AT.findIndex(([x, z]) => Math.hypot(x - tx, z - tz) < 0.02);
    } else {
      // 韓信點兵: the last drops, one cup at a time
      const i = ORDER[Math.floor(u / 0.32) % 3];
      tx = CUP_AT[i][0];
      tz = CUP_AT[i][1];
      PP.cup = i;
    }
    const ty = TRAY_H + CUP_H;
    const dab = ss(a, a + 0.35, t), go = ss(a + 0.35, a + 0.8, t), back = ss(b - 0.45, b, t);
    const th = (ss(a + 0.8, a + 1.1, t) - ss(b - 0.75, b - 0.45, t)) * tilt;
    // the pot turned spout to the cups (yaw −90°): its tip then lies straight toward +z
    const [px, py] = tipAt(POT_TIP, th);
    const hx = tx, hy = ty + h - py, hz = tz - px;
    const [qx, qy] = tipAt(POT_TIP, 0);
    const hover = [tx, ty + h - qy + 0.03, tz - qx];
    if (dab < 1) {
      PP.x = lerp(POT_AT[0], TOWEL_AT[0], dab);
      PP.z = lerp(POT_AT[1], TOWEL_AT[1], dab);
      PP.y = SAUCER_H + 4 * dab * (1 - dab) * 0.03;
      PP.yaw = (-Math.PI / 4) * dab;
    } else if (go < 1) {
      PP.x = lerp(TOWEL_AT[0], hover[0], go);
      PP.y = lerp(0.002, hover[1], go) + 4 * go * (1 - go) * 0.04;
      PP.z = lerp(TOWEL_AT[1], hover[2], go);
      PP.yaw = lerp(-Math.PI / 4, -Math.PI / 2, go);
    } else if (back > 0) {
      PP.x = lerp(hover[0], POT_AT[0], back);
      PP.y = lerp(hover[1], SAUCER_H, back) + 4 * back * (1 - back) * 0.03;
      PP.z = lerp(hover[2], POT_AT[1], back);
      PP.yaw = lerp(-Math.PI / 2, 0, back);
    } else {
      const f = th / tilt;
      PP.x = hx;
      PP.y = lerp(hover[1], hy, f);
      PP.z = lerp(hover[2], hz, f);
      PP.yaw = -Math.PI / 2;
      PP.tilt = th;
      PP.tx = tx;
      PP.ty = ty;
      PP.tz = tz;
      PP.tipY = PP.y + py;
      PP.mode = mode;
      if (mode === "drops") PP.drop = f > 0.92 ? 1 : 0;
      else PP.pour = ss(0.55, 0.85, f);
    }
  }
  // 納茶: the pot turned a quarter so the spout faces in while the leaves go in
  if (t > 19.8 && t < 23) PP.yaw = (ss(19.8, 20.3, t) - ss(22.4, 22.9, t)) * (Math.PI / 2);
}
function lidPose(t) {
  // on the pot, turning and tipping with it
  const [ox, oy] = tipAt([0, POT_H], PP.tilt);
  LP.x = PP.x + ox * Math.cos(PP.yaw);
  LP.y = PP.y + oy;
  LP.z = PP.z - ox * Math.sin(PP.yaw);
  LP.yaw = PP.yaw;
  LP.tilt = PP.tilt;
  LP.spin = 0;
  for (const [a, b] of LID_OFF) {
    if (t < a || t > b + 0.6) continue;
    const off = ss(a, a + 0.5, t), on = ss(b, b + 0.6, t), topY = SAUCER_H + POT_H;
    const rest = [LIDREST_AT[0], 0.004, LIDREST_AT[1]];
    LP.tilt = 0;
    if (on > 0 && a === 20.2) {
      // 刮沫: the lid sweeps once round the mouth, skimming the foam, then settles
      const ang = on * Math.PI * 2, r = 0.03 * (1 - on);
      LP.x = POT_AT[0] + Math.cos(ang) * r;
      LP.z = POT_AT[1] + Math.sin(ang) * r;
      LP.y = topY + (1 - on) * 0.008;
      LP.spin = ang;
    } else {
      const k = on > 0 ? 1 - on : off;
      LP.x = lerp(POT_AT[0], rest[0], k);
      LP.y = lerp(topY, rest[1], k) + 4 * k * (1 - k) * 0.04;
      LP.z = lerp(POT_AT[1], rest[2], k);
    }
  }
}
function cupPose(t, i, o) {
  o.x = CUP_AT[i][0];
  o.y = TRAY_H;
  o.z = CUP_AT[i][1];
  o.yaw = 0;
  o.tip = 0;
  o.spin = 0;
  o.drain = false;
  // 滾杯: each cup in turn is tipped mouth-in onto the next, rolled once round against its rim, and set back
  for (const a0 of ROLLS) {
    const k2 = ORDER.indexOf(i), j = ORDER[(k2 + 1) % 3], a = a0 + k2, b = a + 1;
    if (t <= a || t >= b) continue;
    const dx = CUP_AT[j][0] - o.x, dz = CUP_AT[j][1] - o.z;
    const k = ss(a, a + 0.26, t) * (1 - ss(a + 0.72, b, t));
    o.yaw = Math.atan2(-dz, dx);
    o.tip = k * 1.1;
    o.spin = clamp((t - a - 0.26) / 0.4, 0, 1) * Math.PI * 2;
    o.x += dx * 0.42 * k;
    o.z += dz * 0.42 * k;
    o.y += 0.032 * k;
    o.drain = k > 0.9;
  }
  // 請茶: each cup is set before its guest; after the pause, back to the tray
  const serve = ss(43.7 + i * 0.4, 44.5 + i * 0.4, t) * (1 - ss(51.5, 53, t));
  o.z += serve * 0.1;
  o.y += 4 * serve * (1 - serve) * 0.02 - serve * TRAY_H;
}

function stepTexture() {
  return paint(512, 300, () => {});
}
function drawStep(g, w, h, si, steep) {
  g.fillStyle = "#1c1410";
  g.fillRect(0, 0, w, h);
  g.strokeStyle = "rgba(201,170,110,0.8)";
  g.lineWidth = 4;
  g.strokeRect(12, 12, w - 24, h - 24);
  g.textAlign = "center";
  g.textBaseline = "middle";
  if (si < 0) {
    g.fillStyle = "#efdcae";
    g.font = `80px ${BRUSH}`;
    g.fillText("工夫茶", w / 2, 120);
    g.font = `italic 30px ${SERIF}`;
    g.fillStyle = "#c9b48a";
    g.fillText("Teochew gongfu tea", w / 2, 205);
    return;
  }
  const [, , no, zh, en] = STEPS[si];
  g.fillStyle = "#c9a86e";
  g.font = `600 34px ${SERIF}`;
  g.fillText(`${no} / 14`, w / 2, 56);
  g.fillStyle = "#f3e2b4";
  g.font = `110px ${BRUSH}`;
  g.fillText(zh, w / 2, 140);
  g.fillStyle = "#d9c49a";
  fitText(g, steep > 0 ? `steeping ${steep} s of 38` : en, w / 2, 236, w - 50, 32, 400, SERIF);
}

function TeaSet() {
  const p = useRef({ cups: [[], [], []], steam: [], levels: [0, 0, 0], tint: [0, 0, 0], last: 0, key: "" });
  const set = (k, i, j) => (el) => {
    if (!el) return;
    if (i === undefined) p.current[k] = el;
    else if (j === undefined) p.current[k][i] = el;
    else p.current[k][i][j] = el;
  };
  const steamTex = useMemo(
    () =>
      paint(128, 128, (g, w) => {
        const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
        gr.addColorStop(0, "rgba(255,255,255,0.9)");
        gr.addColorStop(1, "rgba(255,255,255,0)");
        g.fillStyle = gr;
        g.fillRect(0, 0, w, w);
      }),
    []
  );
  const paperTex = useMemo(
    () =>
      paint(256, 200, (g, w, h) => {
        ricePaper(g, 0, 0, w, h, "#f1e8d2", 31);
      }),
    []
  );
  const plaque = useMemo(() => stepTexture(), []);

  useFrame(({ clock }, dt) => {
    const r = p.current, T0 = clock.elapsedTime, t = (T0 % (END * SLOW)) / SLOW, dtc = Math.min(dt, 0.05) / SLOW;
    if (t < r.last) {
      r.levels.fill(0);
      r.tint.fill(0);
    }
    r.last = t;

    // the fire: fanning brings it up; it eases off again as the guests drink
    const fan = ss(0.2, 0.7, t) - ss(4.8, 5.3, t);
    const heat = 0.3 + 0.7 * ss(0.3, 5, t) - 0.4 * ss(44, 53, t), flick = 1 + 0.08 * Math.sin(T0 * 13) * Math.sin(T0 * 5.3) + 0.1 * fan * Math.sin(T0 * 22);
    r.ember.material.emissiveIntensity = 0.4 + 2.0 * heat * flick; // the shared charcoal material, reached through one of its meshes
    r.fire.intensity = 0.15 + 0.8 * heat * flick;
    r.fan.position.set(lerp(FAN_AT[0], STOVE_AT[0] + 0.03, fan), lerp(0.004, 0.07, fan), lerp(FAN_AT[1], STOVE_AT[1] + 0.17, fan));
    r.fan.rotation.set(lerp(-Math.PI / 2, -0.2, fan), Math.sin(T0 * 11) * 0.5 * fan, lerp(0.6, 0, fan));

    // the kettle and its jet
    kettlePose(t);
    r.kettle.position.set(KP.x, KP.y, KP.z);
    r.kettle.rotation.z = -KP.tilt;
    const [kx, ky] = tipAt(KET_TIP, KP.tilt);
    const jet = r.ketJet;
    jet.visible = KP.pour > 0.02;
    if (jet.visible) {
      const top = KP.y + ky, len = Math.max(0.001, top - KP.ty);
      jet.position.set(KP.x + kx, KP.ty + len / 2, KP.z);
      jet.scale.set(0.0055 * KP.pour, len, 0.0055 * KP.pour);
    }

    // the pot, its lid, the jet into the cups and the last drops
    potPose(t);
    r.pot.position.set(PP.x, PP.y, PP.z);
    r.pot.rotation.y = PP.yaw;
    r.potTilt.rotation.z = -PP.tilt;
    lidPose(t);
    r.lid.position.set(LP.x, LP.y, LP.z);
    r.lid.rotation.y = LP.yaw + LP.spin;
    r.lidTilt.rotation.z = -LP.tilt;
    const s = strength(t), pourS = PP.mode === "warm" ? 0 : PP.mode === "over" ? 0.1 : s;
    const pj = r.potJet;
    pj.visible = PP.pour > 0.02;
    if (pj.visible) {
      const len = Math.max(0.001, PP.tipY - PP.ty);
      pj.position.set(PP.tx, PP.ty + len / 2, PP.tz);
      pj.scale.set(0.0042 * PP.pour, len, 0.0042 * PP.pour);
      liquor(pourS, pj.material.color);
    }
    const drop = r.drop;
    drop.visible = PP.drop > 0;
    if (drop.visible) {
      const f = ((t * 1000) % 320) / 320;
      drop.position.set(PP.tx, PP.tipY - f * f * (PP.tipY - PP.ty), PP.tz);
      liquor(s * 1.1, drop.material.color);
    }

    // the cups: rolled, filled, drunk
    for (let i = 0; i < 3; i++) {
      const o = CP[i], [g0, g1, g2, liq] = r.cups[i];
      cupPose(t, i, o);
      g0.position.set(o.x, o.y, o.z);
      g0.rotation.y = o.yaw;
      g1.rotation.z = -o.tip;
      g2.rotation.y = o.spin;
      let lv = r.levels[i];
      if (PP.cup === i && PP.pour > 0.5) {
        const rate = PP.mode === "serve" ? 0.95 : PP.mode === "warm" ? 1.4 : 0.7;
        lv = Math.min(1, lv + dtc * rate);
        r.tint[i] = lerp(r.tint[i], pourS, 0.25);
      }
      if (PP.cup === i && PP.drop > 0) lv = Math.min(1, lv + dtc * 0.08);
      if (o.drain) lv = Math.max(0, lv - dtc * 3);
      if (t > 45.6 + i * 0.25) lv = Math.max(0.15, lv - dtc * 0.07); // three sips: 喝 · 飲 · 品
      if (t > 51) lv = Math.max(0, lv - dtc * 0.5);
      r.levels[i] = lv;
      liq.visible = lv > 0.03;
      const y = 0.004 + lv * 0.022;
      liq.position.y = y;
      liq.scale.setScalar(cupR(y) - 0.0015);
      liquor(r.tint[i], liq.material.color);
    }

    // the tea paper: the leaves tipped onto it, warmed over the stove, slid into the pot
    const roast = ss(8.2, 8.9, t) - ss(10.4, 11, t), into = ss(20.3, 20.9, t) - ss(22.3, 22.9, t), ang = (t - 8.9) * 2.6;
    r.paper.position.set(
      lerp(lerp(PAPER_AT[0], STOVE_AT[0] + Math.cos(ang) * 0.02, roast), POT_AT[0] - 0.06, into),
      lerp(lerp(0.003, STOVE_H + 0.12, roast), SAUCER_H + POT_H + 0.035, into),
      lerp(lerp(PAPER_AT[1], STOVE_AT[1] + Math.sin(ang) * 0.02, roast), POT_AT[1], into)
    );
    r.paper.rotation.set(0, -0.5 * (1 - into), -(ss(20.9, 21.6, t) - ss(21.9, 22.3, t)) * 0.5);
    r.leaves.scale.setScalar(Math.max(0.001, ss(6.3, 7.2, t) * (1 - ss(21.2, 22.1, t))));
    r.leaves.position.x = ss(21.2, 22.1, t) * 0.03;
    // the caddy: lid off, tipped over the paper, lid on
    const tip = ss(5.9, 6.35, t) - ss(7.4, 7.7, t);
    r.caddy.position.set(lerp(CADDY_AT[0], PAPER_AT[0] + 0.07, tip), tip * 0.05, lerp(CADDY_AT[1], PAPER_AT[1] - 0.02, tip));
    r.caddy.rotation.z = (ss(6.35, 6.75, t) - ss(7.15, 7.4, t)) * 1.5;
    r.caddyLid.position.set(CADDY_AT[0] - (ss(5.6, 5.9, t) - ss(7.7, 8, t)) * 0.07, 0.088 * (1 - (ss(5.6, 5.9, t) - ss(7.7, 8, t))) + 0.002, CADDY_AT[1]);

    // steam: off the kettle once it is near the boil, off the served cups while they are warm
    const ketSteam = ss(2.5, 5, t) * (1 - KP.pour) * (KP.tilt < 0.05 ? 1 : 0.3);
    for (let i = 0; i < 6; i++) {
      const sp = r.steam[i], ph = (T0 * 0.35 + i / 3) % 1;
      let a, x, y, z;
      if (i < 3) {
        a = ketSteam;
        x = KP.x + 0.01;
        y = KP.y + 0.095;
        z = KP.z;
      } else {
        const o = CP[i - 3];
        a = ss(43.8, 45, t) * (1 - ss(49, 52, t)) * (r.levels[i - 3] > 0.1 ? 1 : 0);
        x = o.x;
        y = o.y + CUP_H;
        z = o.z;
      }
      sp.visible = a > 0.01;
      sp.position.set(x + Math.sin(ph * 5 + i) * 0.012, y + ph * 0.12, z + Math.cos(ph * 4 + i) * 0.008);
      sp.scale.setScalar(0.02 + ph * 0.05);
      sp.material.opacity = a * Math.sin(Math.PI * ph) * 0.32;
    }

    // the step plaque, redrawn only when the step (or the steep's second) changes
    const si = stepAt(t), steep = si >= 9 && si <= 10 ? Math.min(38, Math.round(steepOf(t))) : 0, key = si + "|" + steep;
    if (key !== r.key) {
      r.key = key;
      const m = r.plaque.material;
      drawStep(m.map.image.getContext("2d"), 512, 300, si, steep);
      m.map.needsUpdate = true;
    }
  });

  const tt = TRAY_H;
  return (
    <group position={[TEA.x, 0, TEA.z]}>
      {/* the low tea table: a thick top, a beaded apron, horse-hoof feet */}
      <Box s={[1.6, 0.045, 0.8]} m={M.hua} position-y={TEA_H - 0.0225} />
      {[-1, 1].map((s) => <Box key={s} s={[1.5, 0.06, 0.02]} m={M.huaDark} position={[0, TEA_H - 0.075, s * 0.37]} />)}
      {[-1, 1].map((s) => <Box key={s} s={[0.02, 0.06, 0.72]} m={M.huaDark} position={[s * 0.76, TEA_H - 0.075, 0]} />)}
      {[-1, 1].map((sx) =>
        [-1, 1].map((sz) => (
          <group key={sx + "," + sz} position={[sx * 0.74, 0, sz * 0.36]}>
            <Box s={[0.055, TEA_H - 0.05, 0.055]} m={M.hua} position-y={(TEA_H - 0.05) / 2 + 0.02} />
            <Box s={[0.07, 0.03, 0.07]} m={M.hua} position={[sx * 0.012, 0.015, sz * 0.012]} />
          </group>
        ))
      )}
      {/* the brewer's cushion behind, a porcelain drum stool for the guest */}
      <Box s={[0.55, 0.1, 0.5]} m={M.cushion} position={[0, 0.08, -0.8]} />
      <Box s={[0.57, 0.02, 0.52]} m={col("#c9a050", 0.7)} position={[0, 0.035, -0.8]} />
      <mesh geometry={GEO.drumStool} material={M.blueWhite} position={[1.2, 0.02, 0.1]} />
      <Cyl r={0.165} h={0.012} m={M.porcelain} position={[1.2, 0.485, 0.1]} />

      <group position-y={TEA_H} scale={K}>
        {/* the red clay stove on its tile: the fire door shows the olive-pit charcoal */}
        <group position={[STOVE_AT[0], 0, STOVE_AT[1]]}>
          <Box s={[0.17, 0.012, 0.17]} m={col("#6d6a63", 0.9)} position-y={0.006} />
          <mesh geometry={GEO.stove} material={M.stove} position-y={0.012} />
          <Box s={[0.05, 0.045, 0.02]} m={M.ink} position={[0, 0.06, 0.058]} />
          {[[-0.012, 0.052], [0.01, 0.055], [0, 0.068], [0.014, 0.066], [-0.014, 0.07]].map(([x, y], i) => (
            <mesh key={i} material={M.ember} position={[x, y, 0.064]} scale={[1, 0.7, 0.8]}><sphereGeometry args={[0.009, 8, 6]} /></mesh>
          ))}
          <Box s={[0.064, 0.006, 0.012]} m={M.stove} position={[0, 0.085, 0.066]} />
          <mesh ref={set("ember")} material={M.ember} position-y={0.178} rotation-x={-Math.PI / 2}><circleGeometry args={[0.04, 20]} /></mesh>
          {[0, 1, 2].map((k) => {
            const a = (k / 3) * Math.PI * 2 + 0.5;
            return <Box key={k} s={[0.014, 0.01, 0.014]} m={M.stove} position={[Math.cos(a) * 0.046, 0.181, Math.sin(a) * 0.046]} />;
          })}
          <pointLight ref={set("fire")} position={[0, 0.32, 0.3]} intensity={0.5} distance={2.4} color="#ff8a3c" />
        </group>
        {/* the kettle's mat, the fire chopsticks */}
        <Cyl r={0.06} h={0.004} m={M.cane} position={[MAT_AT[0], 0.002, MAT_AT[1]]} />
        {[0, 0.012].map((d) => <Rod key={d} a={[-0.25 + d, 0.004, -0.2]} b={[-0.42 + d, 0.004, -0.14]} r={0.0025} m={M.bronzeDark} seg={5} />)}

        {/* the sand kettle (砂銚): flat round body, a short spout to +x, the straight side handle to the brewer */}
        <group ref={set("kettle")}>
          <mesh geometry={GEO.kettle} material={M.kettle} />
          <Cyl r={0.03} r2={0.032} h={0.008} m={M.kettle} position-y={0.094} />
          <mesh material={M.kettle} position-y={0.104}><sphereGeometry args={[0.008, 10, 8]} /></mesh>
          <Rod a={[0.05, 0.035, 0]} b={[KET_TIP[0], KET_TIP[1], 0]} r={0.008} m={M.kettle} />
          <Rod a={[0, 0.05, -0.055]} b={[0, 0.07, -0.135]} r={0.009} m={M.kettle} />
        </group>
        <mesh ref={set("ketJet")} material={M.water} visible={false}>
          <cylinderGeometry args={[1, 1, 1, 8]} />
        </mesh>

        {/* the pot's saucer, the cup tray, the towel, the two washes */}
        <mesh geometry={GEO.saucer} material={M.porcelain} position={[POT_AT[0], 0, POT_AT[1]]} />
        <mesh geometry={GEO.tray} material={M.porcelain} position={[TRAY_AT[0], 0, TRAY_AT[1]]} />
        <mesh material={M.blueWhite} position={[TRAY_AT[0], tt + 0.0005, TRAY_AT[1]]} rotation-x={-Math.PI / 2}><ringGeometry args={[0.055, 0.062, 40]} /></mesh>
        <Box s={[0.09, 0.012, 0.06]} m={M.towel} position={[TOWEL_AT[0], 0.006, TOWEL_AT[1]]} />
        <Box s={[0.09, 0.002, 0.02]} m={col("#c9bfa6", 1)} position={[TOWEL_AT[0], 0.0125, TOWEL_AT[1] + 0.012]} />
        <group position={[WASH_AT[0], 0, WASH_AT[1]]}>
          <mesh geometry={GEO.bowl} material={M.porcelainIn} />
          <mesh material={M.blueWhite} position-y={0.045} rotation-x={-Math.PI / 2}><ringGeometry args={[0.066, 0.075, 36]} /></mesh>
          <mesh material={M.water} position-y={0.03} rotation-x={-Math.PI / 2}><circleGeometry args={[0.064, 28]} /></mesh>
        </group>
        <mesh geometry={GEO.bowlSmall} material={M.porcelainIn} position={[POTWASH_AT[0], 0, POTWASH_AT[1]]} />
        <Cyl r={0.022} h={0.004} m={M.porcelain} position={[LIDREST_AT[0], 0.002, LIDREST_AT[1]]} />

        {/* the pot (孟臣罐): body, spout, ring handle; the lid rides separately */}
        <group ref={set("pot")}>
          <group ref={set("potTilt")}>
            <mesh geometry={GEO.pot} material={M.zhuni} />
            <Rod a={[0.034, 0.016, 0]} b={[POT_TIP[0], POT_TIP[1], 0]} r={0.0055} m={M.zhuni} />
            <mesh material={M.zhuni} position={[-0.05, 0.028, 0]}><torusGeometry args={[0.016, 0.0045, 8, 18]} /></mesh>
          </group>
        </group>
        <group ref={set("lid")}>
          <group ref={set("lidTilt")}>
            <mesh geometry={GEO.potLid} material={M.zhuni} />
          </group>
        </group>
        <mesh ref={set("potJet")} visible={false}>
          <cylinderGeometry args={[1, 1, 1, 8]} />
          <meshStandardMaterial color="#e4ba5c" roughness={0.1} transparent opacity={0.85} depthWrite={false} />
        </mesh>
        <mesh ref={set("drop")} visible={false}>
          <sphereGeometry args={[0.0035, 8, 6]} />
          <meshStandardMaterial color="#d99a3a" roughness={0.1} />
        </mesh>

        {/* the three white cups (若琛杯), each with a blue mark so its roll shows, and its liquor */}
        {[0, 1, 2].map((i) => (
          <group key={i} ref={set("cups", i, 0)}>
            <group ref={set("cups", i, 1)}>
              <group ref={set("cups", i, 2)}>
                <mesh geometry={GEO.cup} material={M.porcelainIn} />
                <Box s={[0.006, 0.008, 0.002]} m={M.blueWhite} position={[0, 0.018, 0.0222]} />
                <mesh ref={set("cups", i, 3)} rotation-x={-Math.PI / 2} visible={false}>
                  <circleGeometry args={[1, 24]} />
                  <meshStandardMaterial color="#e4ba5c" roughness={0.08} />
                </mesh>
              </group>
            </group>
          </group>
        ))}

        {/* the pewter caddy and the tea paper with its leaves */}
        <group ref={set("caddy")}>
          <mesh geometry={GEO.caddy} material={M.pewter} />
        </group>
        <Cyl ref={set("caddyLid")} r={0.033} h={0.012} m={M.pewter} />
        <group ref={set("paper")}>
          <mesh rotation-x={-Math.PI / 2}>
            <planeGeometry args={[0.1, 0.075]} />
            <meshStandardMaterial map={paperTex} roughness={0.9} side={THREE.DoubleSide} />
          </mesh>
          <group ref={set("leaves")}>
            {[[-0.02, 0.01], [0.005, -0.012], [0.02, 0.008], [-0.004, 0.016], [0.012, 0.0]].map(([x, z], i) => (
              <mesh key={i} material={M.teaLeaf} position={[x, 0.004, z]} rotation-y={i} scale={[0.016, 0.004, 0.007]}><sphereGeometry args={[1, 6, 4]} /></mesh>
            ))}
          </group>
        </group>
        {/* the feather fan */}
        <group ref={set("fan")}>
          <Rod a={[0, 0, 0]} b={[0, 0.085, 0]} r={0.004} m={M.zitan} />
          <mesh material={M.feather} position-y={0.15} scale={[1, 1.15, 1]}><circleGeometry args={[0.065, 20]} /></mesh>
          <Rod a={[0, 0.085, 0.001]} b={[0, 0.21, 0.001]} r={0.0015} m={M.zitan} seg={4} />
        </group>
        {/* steam */}
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <sprite key={i} ref={set("steam", i)} visible={false}>
            <spriteMaterial map={steamTex} transparent depthWrite={false} opacity={0} />
          </sprite>
        ))}
        {/* the step plaque: a small table screen naming the step in hand */}
        <group position={[0.42, 0, -0.17]} rotation-y={-0.15}>
          <Box s={[0.15, 0.012, 0.04]} m={M.zitan} position-y={0.006} />
          {[-1, 1].map((s) => <Box key={s} s={[0.008, 0.1, 0.008]} m={M.zitan} position={[s * 0.07, 0.06, 0]} />)}
          <mesh ref={set("plaque")} position-y={0.065}>
            <planeGeometry args={[0.13, 0.076]} />
            <meshStandardMaterial map={plaque} roughness={0.6} emissiveMap={plaque} emissive="#ffffff" emissiveIntensity={0.25} />
          </mesh>
        </group>
      </group>
    </group>
  );
}

export default function Studio() {
  return (
    <group>
      <Room />
      <Lanterns />
      <PaintingTable />
      <CurioShelf />
      <Bookcase />
      <Armillary />
      <QinTable />
      <FoldingScreen />
      <Landscape position={[-15.15, 2.45, WZ + 0.03]} scale={0.72} />
      <Landscape position={[RX - 0.03, 2.35, -8.4]} rotation-y={-Math.PI / 2} />
      <TeaSet />
      <Orchid position={[-4.55, 0.7, WZ + 0.36]} />
      <Bamboo position={[-1.0, 0, -10.9]} />
      {/* the back-left corner: a tall celadon vase of rolled paintings */}
      <group position={[-21.1, 0, -11.1]}>
        <mesh geometry={GEO.floorVase} material={M.celadonIn} />
        {[[0.06, 0.03, 0.9], [-0.05, 0.05, 0.85], [0.0, -0.06, 0.95], [-0.07, -0.03, 0.8], [0.08, -0.05, 0.88]].map(([x, z, h], i) => (
          <Rod key={i} a={[x * 0.6, 0.1, z * 0.6]} b={[x * 2.2, h, z * 2.2]} r={0.024} m={i % 2 ? M.paper : col("#c9b37c", 0.8)} seg={10} />
        ))}
      </group>
    </group>
  );
}
