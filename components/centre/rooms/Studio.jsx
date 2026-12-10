"use client";

// The scholar's study (書房, about), after a Qing hall: grey-green damask walls, dark red-brown hardwood, pierced
// fretwork and brass, palace lanterns, a carved 落地罩 round the back doorway. The back wall is laid out as a 中堂,
// strictly symmetric: the 大展宏圖 plaque above, an ink landscape (山水) hanging in the middle, Lin Zexu's couplet
// either side, the long everted-flange table (翹頭案) below with its pairs of vases and cased books, and a 博古架 at
// each end. In front of it stands the writing desk with Eddy's own account tied up as a hand scroll, a 太師椅 either
// side (the story: click the desk and it unrolls); nearer the door the Teochew gongfu tea set brews a pot, slowly, on
// a loop; the painting table under the lattice window holds the method as a hand scroll; the curio shelf on the left
// wall hangs the tech stack as tablets (the toolkit); the bronze armillary sphere carries the spoken languages; the
// folding screen, the notes from Copenhagen. The desk, the shelf and the sphere take the visitor's click. Every word
// on a tablet, flag or slip comes from aboutData; the tea follows the Chaozhou standard's fourteen steps.
import { use, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { ROOMS, STUDIO, DESK_SCROLL } from "@/lib/centre/world";
import { getCentre, setCentre } from "@/lib/centre/store";
import { SFX } from "@/lib/sfx";
import { aboutData } from "@/components/about/aboutData";
import { BRUSH, KAI, calligraphyFonts } from "@/lib/centre/fonts";

const R = ROOMS.studio;
const WX = R.x0 + 0.175; // inner face of the left wall
const WZ = R.z0 + 0.175; // inner face of the back partition
const RX = R.x1 - 0.175; // inner face of the right partition
const FZ = R.z1 - 0.175; // inner face of the street sill
// the bio hand scroll on the writing desk: the head (stave) at the left, opening rightward. The tie loosens and the
// head lifts off the roll (TIE s), then the roll travels right (UNROLL s). The roll is the bare roller (R_CORE) with
// the whole scroll wound on it (R_FULL); WRAP is the wrapper silk (包首) at the head, all a rolled scroll shows
const SCROLL_W = DESK_SCROLL.w, TIE = 0.35, UNROLL = 1.1, R_CORE = 0.011, R_FULL = 0.034, WRAP = 0.018, STRAP = 0.2;
const T = STUDIO.table, P = STUDIO.pegboard, G = STUDIO.globe, C = STUDIO.cork, TEA = STUDIO.tea, HX = STUDIO.hall.x;
const BEAM_Y = 4.3; // the lantern beam: nothing in the room stands above 4.4 m

// ---- clay: three bodies, each a fine grain painted once into a colour map and a matching bump map ----
// 朱泥 Chaozhou red clay (the pot): very fine, a "pear-skin" scatter of light specks, burnished to a soft sheen.
// 砂 sand clay (the kettle): coarser grit, darker, matte. The stove: coarse red clay, pitted, dry.
function clayMaps({ base, light, dark, grains, specks, speckSize, pits = 0, size = 512, repeat = [6, 3], seed = 1 }) {
  const rnd = (k) => {
    const x = Math.sin(k * 12.9898 + seed * 78.233) * 43758.5453;
    return x - Math.floor(x);
  };
  const make = (draw) => {
    const c = document.createElement("canvas");
    c.width = c.height = size;
    draw(c.getContext("2d"));
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...repeat);
    t.anisotropy = 8;
    return t;
  };
  const scatter = (g, n, r0, r1, colours, k0) => {
    for (let i = 0; i < n; i++) {
      const k = k0 + i * 3;
      g.fillStyle = colours[i % colours.length];
      g.globalAlpha = 0.25 + rnd(k + 2) * 0.55;
      g.beginPath();
      g.arc(rnd(k) * size, rnd(k + 1) * size, r0 + rnd(k + 2) * (r1 - r0), 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
  };
  const map = make((g) => {
    g.fillStyle = base;
    g.fillRect(0, 0, size, size);
    scatter(g, grains, 0.4, 1.1, [light, dark], 1); // the body's grain
    scatter(g, specks, speckSize * 0.5, speckSize, ["#e7c39a", "#2b140c"], 50000); // sand specks
    for (let i = 0; i < pits; i++) scatter(g, 1, 1.5, 3.5, ["#3a160c"], 90000 + i * 5);
  });
  map.colorSpace = THREE.SRGBColorSpace;
  const bump = make((g) => {
    g.fillStyle = "#808080";
    g.fillRect(0, 0, size, size);
    scatter(g, grains, 0.4, 1.1, ["#9a9a9a", "#666"], 1);
    scatter(g, specks, speckSize * 0.5, speckSize, ["#c8c8c8"], 50000);
    for (let i = 0; i < pits; i++) scatter(g, 1, 1.5, 3.5, ["#202020"], 90000 + i * 5);
  });
  return { map, bump };
}
// drawn once on the client (the module also loads on the server, where there is no canvas)
const CLAY = typeof document === "undefined" ? {} : {
  zhuni: clayMaps({ base: "#a8482c", light: "#c2603e", dark: "#8a3720", grains: 26000, specks: 900, speckSize: 1.3, seed: 1 }),
  sand: clayMaps({ base: "#6e3424", light: "#8c4a35", dark: "#4f2116", grains: 22000, specks: 2600, speckSize: 2.1, repeat: [5, 3], seed: 2 }),
  stove: clayMaps({ base: "#b55a3d", light: "#cf7553", dark: "#8f3f27", grains: 18000, specks: 1800, speckSize: 2.4, pits: 260, repeat: [4, 2], seed: 3 }),
};
const clay = (k, color, roughness, bumpScale, extra = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, map: CLAY[k]?.map ?? null, bumpMap: CLAY[k]?.bump ?? null, bumpScale, ...extra });

// ---- shared materials: the whole room costs a few dozen ----
const S = (color, roughness = 0.7, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
const CACHE = {};
const col = (hex, r = 0.7) => (CACHE[hex + r] ??= S(hex, r));
const M = {
  hua: S("#5a2a1d", 0.42), // hongmu (紅木), dark red-brown: the tables, chairs, shelves
  huaDark: S("#3b1a12", 0.5),
  zitan: S("#24130f", 0.38), // zitan (紫檀), near black: posts, frames, the lattice
  brass: S("#b08a4e", 0.32, { metalness: 0.8 }), // the hardware: plates, pulls, corner mounts
  bronze: S("#9a7444", 0.34, { metalness: 0.75 }),
  bronzeDark: S("#5c4529", 0.45, { metalness: 0.6 }),
  patina: S("#6b8a76", 0.6, { metalness: 0.2 }),
  celadon: S("#a7c2a4", 0.22),
  celadonIn: S("#a7c2a4", 0.22, { side: THREE.DoubleSide }),
  porcelain: S("#f2eee4", 0.18),
  porcelainIn: S("#f2eee4", 0.18, { side: THREE.DoubleSide }),
  blueWhite: S("#3e5f86", 0.25),
  zhuni: clay("zhuni", "#ffffff", 0.38, 0.6), // Chaozhou red clay, burnished: the pot
  zhuniIn: clay("zhuni", "#ffffff", 0.38, 0.6, { side: THREE.DoubleSide }),
  stove: clay("stove", "#ffffff", 0.92, 1.6), // the red clay stove, coarse and dry
  stoveDark: S("#6e2f1f", 0.9),
  tile: S("#5d4a40", 0.9),
  kettle: clay("sand", "#ffffff", 0.7, 1.1), // the sand kettle, gritty and matte
  kettleIn: clay("sand", "#ffffff", 0.7, 1.1, { side: THREE.DoubleSide }),
  cup: S("#f6f3ec", 0.12, { side: THREE.DoubleSide }), // eggshell porcelain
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
  joss: S("#3a1a12", 0.9, { emissive: "#ff5a1a", emissiveIntensity: 1.6 }), // the incense stick's lit tip
  lacquerRed: S("#6e1c16", 0.28), // cinnabar lacquer: the seal box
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
// a soft round pool of warm light: the halo that lifts whatever in the study is under the pointer
const GLOW = typeof document === "undefined" ? null : paint(256, 256, (g, w) => {
  const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
  gr.addColorStop(0, "rgba(255,214,150,1)");
  gr.addColorStop(0.55, "rgba(255,190,110,0.45)");
  gr.addColorStop(1, "rgba(255,170,80,0)");
  g.fillStyle = gr;
  g.fillRect(0, 0, w, w);
});
const SANS = "ui-sans-serif, system-ui, -apple-system, Helvetica, Arial, sans-serif";
const SERIF = "Baskerville, 'Iowan Old Style', 'Palatino Linotype', Georgia, serif";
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

// one character written with a loaded brush, as it sits in rice paper: the glyph (a real brush face) laid down in
// ink that is never flat (wetter, paler ink pooled where the brush paused, the paper's fibres showing through the
// body of a stroke), the dry-brush streaks (飛白) where the bristles ran short and split into tracks, and the ink's
// bleed (洇) into the paper round every edge. Each character is set a little off the line and a touch turned, as a
// hand writes. bleed is for ink on absorbent paper (gold paint on sized paper hardly spreads); weight thickens a
// face that is too light with a round pen, as a fraction of the size
function brushChar(g, ch, x, y, fs, ink, seed, { weight = 0, dry = 1, bleed = 1, wobble = 1 } = {}) {
  const s = Math.ceil(fs * 1.5), c = document.createElement("canvas");
  c.width = c.height = s;
  const k = c.getContext("2d");
  k.font = `${fs}px ${BRUSH}`;
  k.textAlign = "center";
  k.textBaseline = "middle";
  k.fillStyle = k.strokeStyle = ink;
  k.lineJoin = k.lineCap = "round";
  k.fillText(ch, s / 2, s / 2);
  if (weight) {
    k.lineWidth = fs * weight;
    k.strokeText(ch, s / 2, s / 2);
  }
  // the ink's tone, painted only where there is ink: watery pools, then the paper's grain through the strokes
  k.globalCompositeOperation = "source-atop";
  for (let i = 0; i < 7; i++) {
    const q = seed * 53 + i * 11, r = fs * (0.12 + rand(q) * 0.3), px = s * (0.2 + rand(q + 1) * 0.6), py = s * (0.2 + rand(q + 2) * 0.6);
    const gr = k.createRadialGradient(px, py, 0, px, py, r);
    const pale = rand(q + 3) > 0.35;
    gr.addColorStop(0, pale ? `rgba(255,248,232,${0.06 + rand(q + 4) * 0.1})` : `rgba(0,0,0,${0.12 + rand(q + 4) * 0.15})`);
    gr.addColorStop(1, "rgba(0,0,0,0)");
    k.fillStyle = gr;
    k.fillRect(px - r, py - r, 2 * r, 2 * r);
  }
  const grains = Math.min(5000, (s * s) / 90);
  for (let i = 0; i < grains; i++) {
    const q = seed * 7919 + i;
    k.fillStyle = `rgba(255,246,226,${0.03 + rand(q) * 0.08})`;
    k.fillRect(rand(q + 1) * s, rand(q + 2) * s, 1 + rand(q + 3) * fs * 0.03, 1 + rand(q + 4) * 1.5);
  }
  // 飛白: a few strokes break into bristle tracks, parallel hairlines scraped out along the brush's run
  k.globalCompositeOperation = "destination-out";
  k.lineCap = "round";
  const runs = Math.round(6 * dry);
  for (let i = 0; i < runs; i++) {
    const q = seed * 31 + i * 17;
    // brushes run mostly across (rising slightly to the right) or down
    const a = rand(q) > 0.4 ? -0.12 + (rand(q + 1) - 0.5) * 0.3 : Math.PI / 2 + (rand(q + 1) - 0.5) * 0.3;
    const cx = s * (0.2 + rand(q + 2) * 0.6), cy = s * (0.2 + rand(q + 3) * 0.6), L = fs * (0.1 + rand(q + 4) * 0.22);
    const width = fs * (0.03 + rand(q + 5) * 0.05), n = 5 + Math.floor(rand(q + 6) * 6);
    const ca = Math.cos(a), sa = Math.sin(a);
    for (let j = 0; j < n; j++) {
      const o = (j / (n - 1) - 0.5) * width, t0 = rand(q + j + 7) * 0.45, t1 = 0.55 + rand(q + j + 8) * 0.45;
      k.globalAlpha = 0.35 + rand(q + j + 9) * 0.6;
      k.lineWidth = 0.6 + rand(q + j + 10) * fs * 0.006;
      k.beginPath();
      k.moveTo(cx + ca * L * (t0 - 0.5) * 2 - sa * o, cy + sa * L * (t0 - 0.5) * 2 + ca * o);
      k.lineTo(cx + ca * L * (t1 - 0.5) * 2 - sa * o, cy + sa * L * (t1 - 0.5) * 2 + ca * o);
      k.stroke();
    }
  }
  k.globalAlpha = 1;
  // the bleed: the character's own soft halo, drawn under it (a shadow cast from far off, so only the blur lands)
  let halo = null;
  if (bleed > 0) {
    halo = document.createElement("canvas");
    halo.width = halo.height = s;
    const h = halo.getContext("2d");
    h.shadowColor = ink;
    h.shadowBlur = Math.max(2, fs * 0.022);
    h.shadowOffsetX = s;
    h.drawImage(c, -s, 0);
  }
  g.save();
  g.translate(x, y);
  g.rotate((rand(seed * 3 + 1) - 0.5) * 0.06 * wobble);
  const sc = 1 + (rand(seed * 3 + 2) - 0.5) * 0.06 * wobble;
  g.scale(sc, sc);
  if (halo) {
    g.globalAlpha = 0.45 * bleed;
    g.drawImage(halo, -s / 2, -s / 2);
    g.globalAlpha = 1;
  }
  g.drawImage(c, -s / 2, -s / 2);
  g.restore();
}

// a column (or row) of small brushed characters: an inscription, a signature
function brushLine(g, text, x, y, fs, step, ink, seed, vertical = true) {
  [...text].forEach((c, i) => brushChar(g, c, vertical ? x : x + i * step, vertical ? y + i * step : y, fs, ink, seed + i, { dry: 0.3, bleed: 0.6 }));
}

// ---- the plaque: 大展宏圖 on old paper in a carved frame, read right to left, the traditional 圖 ----
function plaqueTexture() {
  return paint(2400, 760, (g, w, h) => {
    brocade(g, 0, 0, w, h, "#7c6a44", "rgba(40,28,12,0.25)", 16);
    const px = 34, py = 34, pw = w - 68, ph = h - 68;
    ricePaper(g, px, py, pw, ph, "#e2cfa4", 3);
    // a faint tea-stain of age toward the edges
    const vg = g.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, w * 0.6);
    vg.addColorStop(0, "rgba(120,80,30,0)");
    vg.addColorStop(1, "rgba(120,80,30,0.22)");
    g.fillStyle = vg;
    g.fillRect(px, py, pw, ph);
    // big characters written in one breath: the first loaded brush is the wettest, the last runs driest
    const fs = 480, step = 492, right = w - 250;
    ["大", "展", "宏", "圖"].forEach((c, i) => brushChar(g, c, right - step / 2 - i * step + (rand(i) - 0.5) * 20, h / 2 + 8 + (rand(i + 4) - 0.5) * 28, fs, "#120e0b", i + 1, { weight: 0.018, dry: 0.6 + i * 0.35, bleed: 1.2 - i * 0.15 }));
    // the leisure seal opens the piece at the right; the date and the name seals close it at the left
    seal(g, w - 120, 150, 66, 124, "長樂", false);
    brushLine(g, "丙午冬月林書", 140, 110, 58, 64, "#1a1410", 60);
    seal(g, 140, 540, 88, 88, "林印");
    seal(g, 140, 650, 70, 70, "宏", false);
  });
}

// ---- the couplet (對聯): Lin Zexu's lines in gold on red paper flecked with gold (灑金), read top to bottom ----
const COUPLET = { right: "海納百川有容乃大", left: "壁立千仞無欲則剛" }; // 上聯 hangs at the right, 下聯 at the left
function coupletTexture(side) {
  return paint(320, 2240, (g, w, h) => {
    brocade(g, 0, 0, w, h, "#3e2a1e", "rgba(200,160,90,0.16)", 14);
    const px = 20, py = 150, pw = w - 40, ph = h - 260;
    g.fillStyle = "#6d1d15";
    g.fillRect(px, py, pw, ph);
    for (let i = 0; i < 900; i++) {
      const k = side.length * 1000 + i;
      g.fillStyle = `rgba(${rand(k) > 0.3 ? "222,180,90" : "90,20,12"},${0.25 + rand(k + 1) * 0.5})`;
      g.fillRect(px + rand(k + 2) * pw, py + rand(k + 3) * ph, 1 + rand(k + 4) * 5, 1 + rand(k + 5) * 4);
    }
    const text = COUPLET[side], fs = 196, step = (ph - 120) / 8;
    [...text].forEach((c, i) => {
      g.save();
      g.shadowColor = "rgba(40,8,4,0.55)";
      g.shadowBlur = 6;
      brushChar(g, c, w / 2 + (rand(i + side.length) - 0.5) * 8, py + 70 + step * (i + 0.5), fs, "#d9b35a", i + (side === "left" ? 20 : 0), { dry: 0.5, bleed: 0.15 });
      g.restore();
    });
    // the 上聯 names the lines' author at its head; the 下聯 is signed at its foot, with the name seals
    if (side === "right") brushLine(g, "林文忠公句", w - 36, py + 34, 26, 28, "#d9b35a", 70);
    else {
      brushLine(g, "後學林書", 36, py + ph - 230, 26, 28, "#d9b35a", 80);
      seal(g, 36, py + ph - 92, 34, 34, "林");
      seal(g, 36, py + ph - 50, 30, 30, "宏", false);
    }
  });
}

// ---- the 中堂: an ink landscape (山水) on old silk, mounted with a tall heaven band and two 驚燕 ribbons ----
const INK = (a) => `rgba(24,24,22,${a})`;
// a range of peaks: the ridge is the highest of several pointed humps, roughened; filled in ink graded from the
// crest down into a band of blank mist, worked over with hemp-fibre texture strokes (披麻皴) and moss dots (苔點)
function range(g, x0, x1, base, peaks, seed, o = {}) {
  const { ink = 0.5, cun = 1, tint = null, mist = 90, dots = 1 } = o;
  const top = (x) => {
    let hh = 0;
    for (const [px, ph, half] of peaks) hh = Math.max(hh, ph * Math.pow(Math.max(0, 1 - Math.abs(x - px) / half), 1.25));
    return base - hh * (1 + 0.07 * Math.sin(x * 0.07 + seed) + 0.05 * Math.sin(x * 0.19 + seed * 3) + 0.03 * Math.sin(x * 0.5 + seed));
  };
  const hi = Math.min(...peaks.map(([, ph]) => base - ph));
  const path = () => {
    g.beginPath();
    g.moveTo(x0, base + mist);
    for (let x = x0; x <= x1; x += 3) g.lineTo(x, top(x));
    g.lineTo(x1, base + mist);
    g.closePath();
  };
  const gr = g.createLinearGradient(0, hi, 0, base + mist);
  gr.addColorStop(0, INK(ink * 0.55));
  gr.addColorStop(0.55, INK(ink * 0.3));
  gr.addColorStop(1, INK(0));
  path();
  g.fillStyle = gr;
  g.fill();
  if (tint) {
    const tg = g.createLinearGradient(0, hi, 0, base + mist);
    tg.addColorStop(0, tint);
    tg.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = tg;
    g.fill();
  }
  g.save();
  path();
  g.clip();
  g.lineCap = "round";
  const n = Math.round(((x1 - x0) * (base - hi)) / 260 * cun);
  for (let i = 0; i < n; i++) {
    const k = seed * 1000 + i, x = x0 + rand(k) * (x1 - x0), t = top(x), d = Math.pow(rand(k + 1), 1.6), y = t + d * (base + mist * 0.4 - t);
    const slope = (top(x + 4) - top(x - 4)) / 8, L = 14 + rand(k + 2) * 36, dir = slope > 0 ? 1 : -1;
    g.strokeStyle = INK(ink * (0.85 - d * 0.75) * (0.5 + rand(k + 3) * 0.5));
    g.lineWidth = 1 + rand(k + 4) * 2.4;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + dir * L * 0.15, y + L * 0.5, x + dir * L * 0.35 * Math.abs(slope) + (rand(k + 5) - 0.5) * 6, y + L);
    g.stroke();
  }
  g.restore();
  // the ridge line, dry and broken, heavier on the near ranges
  g.lineCap = "round";
  for (let x = x0; x < x1; x += 7) {
    const k = seed * 77 + x;
    if (rand(k) < 0.12) continue;
    g.strokeStyle = INK(ink * (0.6 + rand(k + 1) * 0.4));
    g.lineWidth = 1.5 + rand(k + 2) * 3.5 * ink;
    g.beginPath();
    g.moveTo(x, top(x) + 1);
    g.lineTo(x + 8, top(x + 8) + 1);
    g.stroke();
  }
  // moss dots along the crests
  for (let i = 0; i < 70 * dots; i++) {
    const k = seed * 313 + i, x = x0 + rand(k) * (x1 - x0), y = top(x) + rand(k + 1) * 10;
    if (base - top(x) < 20) continue;
    g.fillStyle = INK(ink * (0.7 + rand(k + 2) * 0.3));
    g.beginPath();
    g.ellipse(x, y, 2 + rand(k + 3) * 3.5, 1.5 + rand(k + 4) * 2, rand(k + 5), 0, 7);
    g.fill();
  }
  return top;
}
// a pine: a leaning trunk with scaly bark, crooked boughs ending in fans of needles
function pine(g, x, y, h, lean, seed) {
  const pt = (u) => [x + lean * h * u * u + Math.sin(u * 5 + seed) * h * 0.03, y - h * u];
  g.lineCap = "round";
  for (let i = 0; i < 24; i++) {
    const u0 = i / 24, u1 = (i + 1) / 24, [ax, ay] = pt(u0), [bx, by] = pt(u1);
    g.strokeStyle = INK(0.85);
    g.lineWidth = 12 * (1 - u0 * 0.7) * (h / 400);
    g.beginPath();
    g.moveTo(ax, ay);
    g.lineTo(bx, by);
    g.stroke();
  }
  g.strokeStyle = "rgba(216,199,159,0.6)";
  g.lineWidth = 1.2;
  for (let i = 0; i < 18; i++) {
    const [bx, by] = pt(0.05 + rand(seed + i) * 0.8);
    g.beginPath();
    g.ellipse(bx, by, 3, 2, 0, 0, 7);
    g.stroke();
  }
  for (let b = 0; b < 6; b++) {
    const k = seed * 17 + b, u = 0.45 + b * 0.1, [bx, by] = pt(u), side = b % 2 ? 1 : -1, len = h * (0.22 + rand(k) * 0.16) * (1.1 - u * 0.5);
    const ex = bx + side * len, ey = by - len * 0.12 + (rand(k + 1) - 0.5) * 20;
    g.strokeStyle = INK(0.8);
    g.lineWidth = 4 * (h / 400);
    g.beginPath();
    g.moveTo(bx, by);
    g.quadraticCurveTo((bx + ex) / 2, by + 10, ex, ey);
    g.stroke();
    // needle fans: a soft green wash under, then the dark radiating strokes
    for (let c = 0; c < 4; c++) {
      const cx = bx + (ex - bx) * (0.35 + c * 0.22), cy = by + (ey - by) * (0.35 + c * 0.22) - 4, r = h * 0.07;
      g.fillStyle = "rgba(70,95,70,0.22)";
      g.beginPath();
      g.ellipse(cx, cy - r * 0.2, r * 1.2, r * 0.55, 0, 0, 7);
      g.fill();
      g.strokeStyle = INK(0.75);
      g.lineWidth = 1.3;
      for (let n = 0; n < 15; n++) {
        const a = Math.PI + (n / 14) * Math.PI;
        g.beginPath();
        g.moveTo(cx, cy);
        g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.55);
        g.stroke();
      }
    }
  }
}
function shanshui() {
  const W = 1024, H = 2560;
  return paint(W, H, (g) => {
    brocade(g, 0, 0, W, H, "#8f9a8e", "rgba(236,232,214,0.2)", 26);
    // the 驚燕 ribbons hang from the heaven band
    for (const x of [W * 0.37, W * 0.63]) {
      g.fillStyle = "#b9ad8a";
      g.fillRect(x - 15, 0, 30, 400);
      g.fillStyle = "rgba(60,48,28,0.4)";
      g.fillRect(x - 15, 0, 2, 400);
      g.fillRect(x + 13, 0, 2, 400);
    }
    const px = 96, py = 500, pw = W - 2 * px, ph = 1820;
    brocade(g, px - 30, py - 64, pw + 60, 64, "#b89c60", "rgba(110,80,36,0.28)", 14);
    brocade(g, px - 30, py + ph, pw + 60, 54, "#b89c60", "rgba(110,80,36,0.28)", 14);
    g.fillStyle = "#c2ad7c";
    g.fillRect(px - 30, py, 30, ph);
    g.fillRect(px + pw, py, 30, ph);
    ricePaper(g, px, py, pw, ph, "#d6c49a", 61);
    g.save();
    g.beginPath();
    g.rect(px, py, pw, ph);
    g.clip();
    g.translate(px, py);
    const w = pw;
    // far: the master peak and its attendants in pale ink with an indigo wash, mist below
    range(g, 0, w, 560, [[w * 0.6, 470, w * 0.3], [w * 0.36, 300, w * 0.22], [w * 0.86, 330, w * 0.2], [w * 0.12, 190, w * 0.18]], 3, { ink: 0.4, tint: "rgba(60,90,112,0.22)", mist: 110, cun: 0.9 });
    // middle: cliffs either side of a gorge; the waterfall drops between them
    const mid = range(g, 0, w * 0.6, 1080, [[w * 0.22, 420, w * 0.26], [w * 0.46, 330, w * 0.16]], 9, { ink: 0.7, tint: "rgba(150,100,55,0.16)", mist: 100, cun: 1.3 });
    range(g, w * 0.66, w, 1100, [[w * 0.84, 470, w * 0.2], [w * 0.72, 300, w * 0.1]], 13, { ink: 0.62, tint: "rgba(150,100,55,0.12)", mist: 100, cun: 1.2 });
    // the waterfall: blank paper between the cliffs, a few falling lines, spray at its foot
    g.strokeStyle = INK(0.18);
    g.lineWidth = 1.5;
    for (let i = 0; i < 7; i++) {
      const x = w * 0.615 + i * 5;
      g.beginPath();
      g.moveTo(x, 720 + i * 6);
      g.lineTo(x + (rand(i) - 0.5) * 6, 1060);
      g.stroke();
    }
    const spray = g.createRadialGradient(w * 0.63, 1090, 4, w * 0.63, 1090, 90);
    spray.addColorStop(0, "rgba(236,226,200,0.9)");
    spray.addColorStop(1, "rgba(236,226,200,0)");
    g.fillStyle = spray;
    g.fillRect(w * 0.63 - 90, 1000, 180, 180);
    // a pavilion on the left cliff's ledge, among pines
    const lx = w * 0.2, ly = mid(w * 0.2) + 150;
    g.fillStyle = INK(0.85);
    g.fillRect(lx - 26, ly - 3, 52, 5);
    for (const dx of [-18, -6, 6, 18]) g.fillRect(lx + dx - 1.5, ly - 30, 3, 28);
    g.beginPath();
    g.moveTo(lx - 40, ly - 30);
    g.quadraticCurveTo(lx - 20, ly - 34, lx, ly - 56);
    g.quadraticCurveTo(lx + 20, ly - 34, lx + 40, ly - 30);
    g.quadraticCurveTo(lx + 44, ly - 38, lx + 46, ly - 40);
    g.lineTo(lx - 46, ly - 40);
    g.quadraticCurveTo(lx - 44, ly - 38, lx - 40, ly - 30);
    g.fill();
    pine(g, lx + 60, ly + 10, 150, 0.15, 5);
    pine(g, lx - 70, ly + 20, 120, -0.2, 8);
    // near: the foreground boulders with big pines, the river and a boat
    const near = range(g, 0, w * 0.55, 1640, [[w * 0.16, 330, w * 0.3], [w * 0.4, 200, w * 0.16]], 21, { ink: 0.85, tint: "rgba(160,105,55,0.2)", mist: 60, cun: 1.6, dots: 1.5 });
    range(g, w * 0.7, w, 1760, [[w * 0.92, 170, w * 0.24]], 27, { ink: 0.8, tint: "rgba(160,105,55,0.18)", mist: 40, cun: 1.4 });
    pine(g, w * 0.14, near(w * 0.14) + 30, 520, 0.18, 11);
    pine(g, w * 0.3, near(w * 0.3) + 40, 420, 0.3, 14);
    pine(g, w * 0.06, near(w * 0.06) + 40, 300, -0.25, 17);
    // the river: a few long faint ripple strokes
    g.strokeStyle = INK(0.14);
    g.lineWidth = 1.5;
    for (let i = 0; i < 16; i++) {
      const y = 1450 + i * 24, x = w * 0.45 + rand(i) * w * 0.3;
      g.beginPath();
      g.moveTo(x, y);
      g.quadraticCurveTo(x + 40, y - 3, x + 70 + rand(i + 3) * 60, y);
      g.stroke();
    }
    // the boat, a fisherman under a reed hat, his pole
    const bx = w * 0.64, by = 1560;
    g.fillStyle = INK(0.85);
    g.beginPath();
    g.moveTo(bx - 60, by - 8);
    g.quadraticCurveTo(bx, by + 16, bx + 62, by - 10);
    g.quadraticCurveTo(bx, by + 2, bx - 60, by - 8);
    g.fill();
    g.beginPath();
    g.ellipse(bx + 10, by - 18, 9, 11, 0, 0, 7);
    g.fill();
    g.beginPath();
    g.moveTo(bx - 4, by - 26);
    g.lineTo(bx + 10, by - 36);
    g.lineTo(bx + 24, by - 26);
    g.fill();
    g.strokeStyle = INK(0.8);
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(bx + 22, by - 30);
    g.lineTo(bx - 50, by + 40);
    g.stroke();
    g.restore();
    // the title and signature at the top right, the seals; a collector's seal at the bottom left
    g.fillStyle = "#1c1612";
    g.textAlign = "center";
    g.textBaseline = "middle";
    [..."溪山清遠"].forEach((c, i) => brushChar(g, c, px + pw - 60, py + 90 + i * 74, 62, "#1c1612", 40 + i, { dry: 0.2, bleed: 0.8 }));
    brushLine(g, "丙午冬林宏寫", px + pw - 120, py + 80, 34, 40, "#1c1612", 90);
    seal(g, px + pw - 120, py + 340, 40, 40, "林");
    seal(g, px + pw - 120, py + 392, 36, 36, "宏", false);
    seal(g, px + 60, py + ph - 70, 58, 58, "雅玩");
  });
}

// ---- the walls: grey-green silk damask, an ogee lattice with a peony medallion in each cell, tone on tone ----
function damaskTexture() {
  return paint(512, 512, (g, w, h) => {
    g.fillStyle = "#5c6658";
    g.fillRect(0, 0, w, h);
    const cell = 256;
    for (let cy = 0; cy <= h; cy += cell)
      for (let cx = 0; cx <= w; cx += cell)
        for (const [ox, oy] of [[0, 0], [cell / 2, cell / 2]]) {
          const x = cx + ox, y = cy + oy;
          // the ogee frame
          g.strokeStyle = "rgba(196,206,180,0.16)";
          g.lineWidth = 5;
          g.beginPath();
          g.moveTo(x, y - cell / 2);
          g.bezierCurveTo(x + cell * 0.36, y - cell * 0.3, x + cell * 0.14, y - cell * 0.05, x + cell / 2, y);
          g.moveTo(x, y - cell / 2);
          g.bezierCurveTo(x - cell * 0.36, y - cell * 0.3, x - cell * 0.14, y - cell * 0.05, x - cell / 2, y);
          g.stroke();
          // the medallion: eight petals round a heart, leaves at the quarters
          g.fillStyle = "rgba(200,210,186,0.13)";
          for (let p = 0; p < 8; p++) {
            const a = (p / 8) * Math.PI * 2;
            g.beginPath();
            g.ellipse(x + Math.cos(a) * 22, y + Math.sin(a) * 22, 20, 9, a, 0, 7);
            g.fill();
          }
          g.fillStyle = "rgba(30,38,30,0.16)";
          g.beginPath();
          g.arc(x, y, 12, 0, 7);
          g.fill();
          for (let p = 0; p < 4; p++) {
            const a = (p / 4) * Math.PI * 2 + Math.PI / 4;
            g.save();
            g.translate(x + Math.cos(a) * 62, y + Math.sin(a) * 62);
            g.rotate(a);
            g.fillStyle = "rgba(196,206,180,0.1)";
            g.beginPath();
            g.moveTo(-26, 0);
            g.quadraticCurveTo(0, -16, 26, 0);
            g.quadraticCurveTo(0, 16, -26, 0);
            g.fill();
            g.restore();
          }
        }
    // the weave and its wear
    for (let i = 0; i < 4000; i++) {
      g.fillStyle = rand(i) > 0.5 ? `rgba(230,236,220,${rand(i + 1) * 0.05})` : `rgba(10,14,10,${rand(i + 2) * 0.07})`;
      g.fillRect(rand(i + 3) * w, rand(i + 4) * h, 1 + rand(i + 5) * 10, 1);
    }
  });
}

// ---- blue-and-white porcelain: bands of key fret and lappets round a lotus scroll; one map for every lathe vessel
function blueWhiteTexture() {
  return paint(512, 512, (g, w, h) => {
    g.fillStyle = "#eef0ea";
    g.fillRect(0, 0, w, h);
    const blue = (a) => `rgba(34,62,128,${a})`;
    // the bands: v runs foot (bottom of the canvas) to lip (top)
    for (const [y, t] of [[h * 0.9, 10], [h * 0.12, 8], [h * 0.3, 4], [h * 0.75, 4]]) {
      g.fillStyle = blue(0.85);
      g.fillRect(0, y, w, t);
    }
    // lappets above the foot
    g.fillStyle = blue(0.55);
    for (let x = 0; x < w; x += 32) {
      g.beginPath();
      g.moveTo(x, h * 0.9);
      g.lineTo(x + 16, h * 0.8);
      g.lineTo(x + 32, h * 0.9);
      g.fill();
    }
    // the lotus scroll round the belly
    g.strokeStyle = blue(0.75);
    g.lineWidth = 4;
    g.beginPath();
    for (let x = 0; x <= w; x += 4) g.lineTo(x, h * 0.52 + Math.sin((x / w) * Math.PI * 6) * 40);
    g.stroke();
    for (let i = 0; i < 6; i++) {
      const x = (i + 0.25) * (w / 6), y = h * 0.52 + Math.sin(((x / w) * Math.PI * 6)) * 40 - 24;
      g.fillStyle = blue(0.7);
      for (let p = 0; p < 5; p++) {
        g.beginPath();
        g.ellipse(x + (p - 2) * 8, y - Math.abs(p - 2) * -4, 7, 18, (p - 2) * 0.35, 0, 7);
        g.fill();
      }
      g.fillStyle = blue(0.45);
      g.beginPath();
      g.ellipse(x + 30, y + 52, 16, 7, 0.5, 0, 7);
      g.fill();
    }
    // a key fret round the shoulder
    g.strokeStyle = blue(0.8);
    g.lineWidth = 3;
    for (let x = 0; x < w; x += 24) g.strokeRect(x + 4, h * 0.17, 14, 14);
  });
}

// ---- pierced fretwork: a band of 回 key-fret spirals, cut through (the alpha test drops the gaps) ----
function huiBand(w, h, color = "#3a1a12") {
  return paint(w, h, (g) => {
    g.clearRect(0, 0, w, h);
    g.strokeStyle = color;
    g.lineCap = "square";
    const m = h * 0.12, s = h - 2 * m, lw = s / 9;
    g.lineWidth = lw * 1.4;
    g.strokeRect(lw, lw, w - 2 * lw, h - 2 * lw);
    g.lineWidth = lw;
    for (let x = m; x + s <= w - m + 1; x += s + lw * 1.5) {
      const p = [[0, 1], [0, 0], [1, 0], [1, 0.75], [0.25, 0.75], [0.25, 0.25], [0.75, 0.25], [0.75, 0.5], [0.5, 0.5]];
      g.beginPath();
      p.forEach(([u, v], i) => (i ? g.lineTo(x + u * s, m + v * s) : g.moveTo(x + u * s, m + v * s)));
      g.lineTo(x + s + lw * 1.5, m + s);
      g.stroke();
    }
  });
}
// a carved panel: a moulded frame round a field with a round medallion of a 壽 and cloud scrolls (a map, not cut)
function carvedPanel(w, h, wood = "#4a2016", mark = true) {
  return paint(w, h, (g) => {
    g.fillStyle = wood;
    g.fillRect(0, 0, w, h);
    const dark = "rgba(12,4,2,0.55)", light = "rgba(255,190,140,0.14)", b = Math.min(w, h) * 0.08;
    g.lineWidth = b * 0.35;
    g.strokeStyle = dark;
    g.strokeRect(b, b, w - 2 * b, h - 2 * b);
    g.strokeStyle = light;
    g.strokeRect(b + g.lineWidth, b + g.lineWidth, w - 2 * b - 2 * g.lineWidth, h - 2 * b - 2 * g.lineWidth);
    const r = Math.min(w, h) * 0.28, cx = w / 2, cy = h * 0.4;
    g.lineWidth = r * 0.1;
    g.strokeStyle = dark;
    g.beginPath();
    g.arc(cx, cy, r, 0, 7);
    g.stroke();
    g.fillStyle = dark;
    g.font = `${r * 1.2}px ${KAI}`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    if (mark) g.fillText("壽", cx, cy + r * 0.05);
    g.strokeStyle = light;
    g.lineWidth = r * 0.05;
    for (const s of [-1, 1]) {
      g.beginPath();
      g.arc(cx + s * r * 0.6, h * 0.78, r * 0.28, 0, Math.PI * 1.5);
      g.stroke();
      g.beginPath();
      g.arc(cx + s * r * 0.25, h * 0.84, r * 0.18, Math.PI, Math.PI * 2.6);
      g.stroke();
    }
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
    brushChar(g, "方", w - 150, 215, 210, "#17120f", 101);
    brushChar(g, "法", w - 150, 445, 210, "#17120f", 102, { dry: 1.4 });
    g.fillStyle = "#17120f";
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
      brushChar(g, zh, cx, 300, 290, "#17120f", 110 + i, { dry: 0.5 + (i % 3) * 0.4 });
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

// Eddy's own account (自述) as a hand scroll mounted to open from the left, in the order a scroll is mounted: the
// wrapper silk (包首) at the head, a pale silk separator (隔水), the frontispiece 自述 with EDDY LIM under it, another
// separator, the text field ruled in faint columns (烏絲欄) for the HTML bio to sit on, a third separator, and the
// colophon with the name seal at the tail, by the roller. No body text: the page sets the words on the field.
function bioScroll() {
  const D = DESK_SCROLL;
  return paintWith(["/avatar.jpg"], 3200, Math.round(3200 * (D.h / D.w)), (g, w, h, [face]) => {
    const bt = Math.round(h * D.band), fw = Math.round(w * D.front), cw = Math.round(w * D.colophon);
    const wrap = Math.round(w * WRAP), sep = 18, x1 = w - cw; // the text field runs from fw to x1
    brocade(g, 0, 0, w, h, "#4c6670", "rgba(214,192,140,0.22)", 18);
    ricePaper(g, 0, bt, w, h - 2 * bt, "#ece0c4", 7);
    brocade(g, 0, 0, wrap, h, "#b39a62", "rgba(120,80,40,0.3)", 14);
    g.fillStyle = "#d8ccae";
    for (const x of [wrap, fw - sep, x1]) g.fillRect(x, bt, sep, h - 2 * bt);
    g.fillStyle = "#b79b5d";
    g.fillRect(0, bt - 5, w, 5);
    g.fillRect(0, h - bt, w, 5);
    g.fillStyle = "rgba(120,90,50,0.35)";
    for (const x of [wrap, wrap + sep, fw - sep, fw, x1, x1 + sep]) g.fillRect(x - 1, bt, 2, h - 2 * bt);
    // the column rules, cinnabar hairlines, barely there
    g.fillStyle = "rgba(150,60,40,0.07)";
    for (let k = 1; k < 24; k++) g.fillRect(fw + ((x1 - fw) * k) / 24, bt + 12, 2, h - 2 * bt - 24);
    g.textAlign = "center";
    g.textBaseline = "middle";
    // the frontispiece at the left, read first: 自述, "in his own words"
    const fx = (wrap + fw) / 2;
    brushChar(g, "自", fx, h * 0.31, 190, "#17120f", 121);
    brushChar(g, "述", fx, h * 0.57, 190, "#17120f", 122, { dry: 1.3 });
    g.fillStyle = "#17120f";
    g.font = `600 26px ${SERIF}`;
    g.fillText("EDDY LIM", fx, h - bt - 44);
    seal(g, wrap + sep + 30, bt + 66, 34, 64, "如意", false);
    // the colophon at the right end: his portrait in a tall oval, faded into the paper, then the name and its seal
    const cx = (x1 + sep + w) / 2, ow = Math.min(220, cw - 110), oh = Math.round(ow * 1.55), oy = bt + 30 + oh / 2;
    if (face) {
      const o = document.createElement("canvas");
      o.width = ow;
      o.height = oh;
      const q = o.getContext("2d");
      // cover the oval with the face centred: the photo's face sits right of its centre and a little high
      const k = Math.max(ow / face.width, oh / face.height) * 1.12;
      q.drawImage(face, (ow - face.width * k) * 0.42, (oh - face.height * k) * 0.3, face.width * k, face.height * k);
      // the fade: an elliptical vignette, solid in the middle, gone at the rim
      q.globalCompositeOperation = "destination-in";
      q.save();
      q.translate(ow / 2, oh / 2);
      q.scale(1, oh / ow);
      const fade = q.createRadialGradient(0, 0, ow * 0.18, 0, 0, ow / 2);
      fade.addColorStop(0, "rgba(0,0,0,1)");
      fade.addColorStop(0.62, "rgba(0,0,0,0.85)");
      fade.addColorStop(1, "rgba(0,0,0,0)");
      q.fillStyle = fade;
      q.beginPath();
      q.arc(0, 0, ow / 2, 0, Math.PI * 2);
      q.fill();
      q.restore();
      // laid on the paper softly, a touch warm, as if printed on it
      g.save();
      g.globalAlpha = 0.78;
      g.filter = "sepia(0.35) saturate(0.85) contrast(0.95)";
      g.drawImage(o, cx - ow / 2, oy - oh / 2);
      g.restore();
    }
    g.fillStyle = "#17120f";
    g.font = `600 30px ${SERIF}`;
    g.fillText("E. LIM", cx, oy + oh / 2 + 34);
    seal(g, cx, Math.min(oy + oh / 2 + 118, h - bt - 72), 80, 130, "林印");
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
// a smooth run of a profile through its control points (Catmull-Rom), to splice between the hard edges
const smooth = (pts, n = 5) => new THREE.SplineCurve(pts.map(([r, y]) => new THREE.Vector2(r, y))).getPoints((pts.length - 1) * n).map((v) => [v.x, v.y]);
// a ball on the axis, from where it meets a stem of radius r0 up to its crown (for knobs)
const knob = (cy, R, r0) => {
  const a0 = -Math.acos(Math.min(1, r0 / R)), out = [];
  for (let i = 0; i <= 8; i++) {
    const a = a0 + (i / 8) * (Math.PI / 2 - a0);
    out.push([Math.max(0.0001, R * Math.cos(a)), cy + R * Math.sin(a)]);
  }
  return [...out, [0, cy + R]];
};
// a tube along a curve whose radius runs r(u) from root to tip: spouts and handles
function taperTube(pts, r, seg = 18, rad = 12) {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
  const g = new THREE.TubeGeometry(curve, seg, 1, rad, false), p = g.attributes.position, c = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i <= seg; i++) {
    curve.getPointAt(i / seg, c);
    for (let j = 0; j <= rad; j++) {
      const k = i * (rad + 1) + j;
      v.fromBufferAttribute(p, k).sub(c).multiplyScalar(r(i / seg)).add(c);
      p.setXYZ(k, v.x, v.y, v.z);
    }
  }
  g.computeVertexNormals();
  return g;
}
// where a tube ends and which way it points: for the lip ring at a spout's tip
function tipFrame(pts) {
  const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
  return { pos: curve.getPointAt(1).toArray(), q: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), curve.getTangentAt(1)) };
}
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

// many small boxes of one material in one draw call (rails, brass mounts): each [x, y, z, w, h, d, ry?]
function Boxes({ list, m }) {
  const fill = (mesh) => {
    if (!mesh) return;
    list.forEach(([x, y, z, w, h, d, ry = 0], i) => mesh.setMatrixAt(i, _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(0, ry, 0)), _s.set(w, h, d))));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  };
  return (
    <instancedMesh ref={fill} args={[undefined, m, list.length]}>
      <boxGeometry />
    </instancedMesh>
  );
}
// The study is explored by clicking it: the desk opens the story, the curio shelf the toolkit, the sphere the
// languages. On the about page only, the pointer turns to a hand over the thing and `hot` lifts its halo; a click
// turns the camera to it. Clicking anywhere else does nothing (the page has Esc and "Roll it up").
const onAbout = () => location.pathname.startsWith("/about");
const HOT_TIP = { story: "Unroll the scroll: my story", tools: "The curio shelf: my toolkit", languages: "The languages I speak" };
function useHotspot(focus) {
  const hot = useRef(0);
  const bind = {
    onPointerOver: (e) => {
      if (!onAbout() || getCentre().studio === focus) return;
      e.stopPropagation();
      hot.current = 1;
      document.body.style.cursor = "pointer";
      setCentre({ tip: HOT_TIP[focus] ?? null });
    },
    onPointerOut: () => {
      if (!hot.current) return;
      hot.current = 0;
      document.body.style.cursor = "";
      setCentre({ tip: null });
    },
    onClick: (e) => {
      if (!onAbout()) return;
      e.stopPropagation();
      hot.current = 0;
      document.body.style.cursor = "";
      setCentre({ tip: null });
      if (getCentre().studio === focus) return;
      SFX.play("tick");
      setCentre({ studio: focus });
    },
  };
  return { hot, bind };
}
// ease a halo's opacity toward a target
const easeTo = (m, want, dt) => (m.opacity += (want - m.opacity) * (1 - Math.exp(-dt / 0.15)));

// the shapes made once: the mountain brush rest, the qin, the vessels on lathes
const GEO = {
  scrollPaper: new THREE.PlaneGeometry(SCROLL_W, DESK_SCROLL.h).translate(SCROLL_W / 2, 0, 0), // left edge at the head
  // incense smoke: a thread rising and wandering, turned slowly so it seems to drift
  smoke: new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0, 0], [0.004, 0.06, 0.002], [-0.006, 0.12, 0.004], [0.008, 0.19, -0.004], [-0.004, 0.26, 0.01], [0.016, 0.33, 0.004]].map((p) => new THREE.Vector3(...p))), 48, 0.0011, 4),
  ridge: (() => {
    const s = new THREE.Shape();
    const pts = [[-0.1, 0], [-0.1, 0.026], [-0.083, 0.05], [-0.062, 0.032], [-0.036, 0.07], [-0.013, 0.042], [0, 0.086], [0.013, 0.042], [0.036, 0.07], [0.062, 0.032], [0.083, 0.05], [0.1, 0.026], [0.1, 0]];
    s.moveTo(...pts[0]);
    pts.slice(1).forEach((p) => s.lineTo(...p));
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.026, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 2 });
    g.translate(0, 0, -0.013);
    return g;
  })(),
  // the tea vessels, turned from the profiles of the Society's figure (ccs-gongfu-tea.html), life size in metres:
  // the red clay stove: a foot band, the waisted body, a rolled rim, the fire bowl sunk in the top
  stove: lathe([[0, 0], [0.07, 0], [0.072, 0.004], [0.072, 0.012], [0.067, 0.016], ...smooth([[0.064, 0.03], [0.061, 0.07], [0.061, 0.12], [0.064, 0.15]]), [0.069, 0.156], [0.071, 0.161], [0.071, 0.168], [0.066, 0.172], [0.056, 0.172], [0.05, 0.166], [0.046, 0.13], [0, 0.128]], 40),
  // the sand kettle: a foot ring, the broad flattened belly, the gallery the lid drops into
  kettle: lathe([[0, 0.0023], [0.026, 0.0023], [0.0275, 0], [0.0289, 0.0005], [0.0294, 0.0023], ...smooth([[0.0328, 0.0027], [0.0437, 0.007], [0.0546, 0.0156], [0.0608, 0.0265], [0.0616, 0.0359], [0.0585, 0.0452], [0.0491, 0.0546], [0.039, 0.0616], [0.0328, 0.0655]]), [0.0339, 0.0657], [0.0339, 0.0702], [0.0281, 0.0702], [0.0281, 0.066], [0, 0.066]], 40),
  kettleLid: lathe([[0, 0.0675], [0.0274, 0.0675], [0.0276, 0.0698], [0.0304, 0.0698], [0.0304, 0.0722], ...smooth([[0.0273, 0.0737], [0.0203, 0.0772], [0.0117, 0.0803], [0.0047, 0.0815]]), [0.0035, 0.0816], ...knob(0.0889, 0.0066, 0.0035)], 32),
  // the Mengchen pot: foot ring, a round belly, the shoulder, the raised gallery; hollow, so the leaves show
  pot: lathe([[0, 0.003], [0.0168, 0.003], [0.0175, 0], [0.0205, 0], [0.0212, 0.0022], ...smooth([[0.0228, 0.0026], [0.0292, 0.0054], [0.0367, 0.0116], [0.0415, 0.019], [0.0428, 0.0258], [0.0411, 0.0326], [0.0367, 0.0394], [0.0313, 0.0449], [0.0275, 0.0483], [0.0258, 0.0503]]), [0.0272, 0.0505], [0.0272, 0.0545], [0.0264, 0.0549], [0.0222, 0.0549], [0.0218, 0.0545], [0.0218, 0.047], [0.03, 0.042], [0.036, 0.028], [0.034, 0.014], [0.02, 0.0065], [0, 0.006]], 40),
  // the flat-pressed lid: a skirt that drops into the mouth, the flange, a shallow dome, the stem and its ball knob
  potLid: lathe([[0, -0.004], [0.0205, -0.004], [0.0207, 0], [0.0272, 0], [0.0272, 0.0022], ...smooth([[0.0255, 0.003], [0.0204, 0.0058], [0.0136, 0.0082], [0.0075, 0.0094]]), [0.0036, 0.0096], ...knob(0.0175, 0.0058, 0.0034)], 32),
  // the cup tray (and, scaled, the pot's saucer): a foot, a flared basin, a rolled rim; a pierced plate sits inside
  tray: lathe([[0, 0.003], [0.055, 0.003], [0.056, 0], [0.062, 0], [0.063, 0.003], ...smooth([[0.07, 0.004], [0.083, 0.008], [0.09, 0.015], [0.092, 0.019]]), [0.0905, 0.0205], [0.088, 0.0195], [0.085, 0.013], [0.07, 0.006], [0, 0.005]], 48),
  // the Ruochen cup: a tiny foot ring, eggshell walls flaring to a thin everted rim
  cup: lathe([[0, 0.0015], [0.0095, 0.0015], [0.0098, 0], [0.0112, 0], [0.0119, 0.0047], ...smooth([[0.0145, 0.0055], [0.0221, 0.0145], [0.0272, 0.0255], [0.0287, 0.029]]), [0.0285, 0.0293], [0.0279, 0.0289], ...smooth([[0.0265, 0.0255], [0.0214, 0.0147], [0.014, 0.0064], [0.0062, 0.0058]]), [0, 0.0058]], 32),
  // the tea wash and the pot wash: a foot ring, a deep belly, a rolled lip
  bowl: lathe([[0, 0.004], [0.042, 0.004], [0.043, 0], [0.05, 0], [0.051, 0.004], ...smooth([[0.058, 0.01], [0.07, 0.026], [0.078, 0.045], [0.081, 0.06]]), [0.0835, 0.0615], [0.0825, 0.0635], [0.079, 0.062], ...smooth([[0.076, 0.046], [0.066, 0.022], [0.048, 0.01]]), [0, 0.009]], 40),
  bowlSmall: lathe([[0, 0], [0.04, 0], [0.046, 0.008], [0.058, 0.032], [0.062, 0.05]], 32),
  // the pewter caddy: straight sides, a rounded shoulder, a short neck for the cap
  caddy: lathe([[0, 0], [0.028, 0], [0.03, 0.002], [0.031, 0.006], [0.031, 0.066], ...smooth([[0.029, 0.074], [0.022, 0.079], [0.018, 0.08]]), [0.0175, 0.08], [0.0175, 0.088], [0, 0.088]], 32),
  caddyLid: lathe([[0, 0.0], [0.0195, 0], [0.0198, 0.011], [0.0185, 0.0135], [0.012, 0.015], ...knob(0.017, 0.004, 0.003)], 28),
  lidRest: lathe([[0, 0], [0.012, 0], [0.013, 0.002], [0.02, 0.004], [0.022, 0.007], [0.019, 0.006], [0, 0.004]], 24),
  // olive-pit charcoal (欖核炭): small burnt stones, pointed at both ends
  pit: (() => {
    const g = new THREE.SphereGeometry(1, 8, 6);
    g.scale(0.009, 0.005, 0.005);
    return g;
  })(),
  // a rolled Dancong leaf, long and twisted
  leafRoll: (() => {
    const g = new THREE.CapsuleGeometry(0.0016, 0.01, 2, 5);
    g.rotateZ(Math.PI / 2);
    return g;
  })(),
  // the hall: a blue-and-white meiping, a bronze gu, the everted flange (翹頭) of the long table
  meiping: lathe([[0, 0], [0.055, 0], [0.058, 0.01], ...smooth([[0.062, 0.06], [0.075, 0.16], [0.095, 0.25], [0.1, 0.29], [0.085, 0.33], [0.05, 0.355], [0.03, 0.365]]), [0.03, 0.385], [0.037, 0.39], [0.035, 0.4], [0.028, 0.398]], 36),
  gu: lathe([[0, 0], [0.06, 0], [0.058, 0.012], ...smooth([[0.04, 0.05], [0.034, 0.12], [0.042, 0.16], [0.034, 0.2], [0.045, 0.3], [0.09, 0.42]])], 32),
  flange: (() => {
    const s = new THREE.Shape();
    s.moveTo(-0.2, 0);
    s.lineTo(0.02, 0);
    s.quadraticCurveTo(0.045, 0.02, 0.04, 0.08);
    s.quadraticCurveTo(0.0, 0.03, -0.2, 0.012);
    s.closePath();
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.46, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 2 });
    g.translate(0, 0, -0.23);
    return g;
  })(),
  vase: lathe([[0, 0], [0.06, 0], [0.065, 0.01], [0.085, 0.07], [0.09, 0.12], [0.07, 0.2], [0.035, 0.26], [0.03, 0.3], [0.042, 0.33], [0, 0.33]]),
  jar: lathe([[0, 0], [0.07, 0], [0.11, 0.06], [0.12, 0.13], [0.1, 0.2], [0.06, 0.23], [0.06, 0.25], [0, 0.25]]),
  floorVase: lathe([[0, 0], [0.18, 0], [0.2, 0.05], [0.24, 0.25], [0.25, 0.5], [0.23, 0.62], [0.24, 0.66], [0.21, 0.66], [0.2, 0.6]], 36),
  orchidPot: lathe([[0, 0], [0.08, 0], [0.09, 0.01], [0.11, 0.12], [0.115, 0.14], [0.105, 0.14]], 28),
  bambooPot: lathe([[0, 0], [0.26, 0], [0.28, 0.04], [0.34, 0.36], [0.35, 0.42], [0.32, 0.42]], 36),
  censer: lathe([[0, 0], [0.04, 0], [0.065, 0.02], [0.07, 0.05], [0.06, 0.07], [0.064, 0.075], [0, 0.075]], 28),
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
const CUP_IN = [[0.0058, 0.0062], [0.0064, 0.014], [0.0147, 0.0214], [0.0255, 0.0265], [0.0289, 0.0279]];
function cupR(y) {
  for (let i = 1; i < CUP_IN.length; i++) if (y <= CUP_IN[i][0]) return lerp(CUP_IN[i - 1][1], CUP_IN[i][1], clamp((y - CUP_IN[i - 1][0]) / (CUP_IN[i][0] - CUP_IN[i - 1][0]), 0, 1));
  return CUP_IN[CUP_IN.length - 1][1];
}

// ---- the room: damask walls, posts and beams, the dark floor, the lattice window and the carved doorway ----
// 金砖, "gold bricks": the floor of a scholar's study as the palaces and the great houses of Suzhou laid it. Square
// tiles of fine clay fired for months and soaked in tung oil, so dense and smooth they shine like dark stone. Each
// is about two chi (0.6 m) square, laid square to the walls in straight courses with joints so fine they are a
// hairline; the oil and the years give every tile its own tone, a little mottled, and the polish wears brighter
// where people walk. Painted twice: once for colour, once (linear) for the roughness the polish leaves.
const BRICKS = 6, BRICK_M = 0.6; // six tiles a side to the texture: one repeat is 3.6 m of floor
function floorTexture(rough = false) {
  const t = paint(1024, 1024, (g, w) => {
    const s = w / BRICKS;
    g.fillStyle = rough ? "#5a5a5a" : "#24221f";
    g.fillRect(0, 0, w, w);
    for (let i = 0; i < BRICKS; i++) {
      for (let j = 0; j < BRICKS; j++) {
        const k = i * 17 + j * 131, x = i * s, y = j * s;
        if (rough) {
          // the oiled face: mostly glossy, here and there a duller patch where the oil has dried out
          const v = 70 + rand(k) * 30;
          g.fillStyle = `rgb(${v},${v},${v})`;
        } else g.fillStyle = `hsl(${28 + rand(k) * 14}, ${5 + rand(k + 1) * 5}%, ${12 + rand(k + 2) * 5}%)`;
        g.fillRect(x, y, s, s);
        // mottling: soft clouds in the clay, lighter and darker
        for (let m = 0; m < 9; m++) {
          const cx = x + rand(k + m * 3) * s, cy = y + rand(k + m * 3 + 1) * s, r = s * (0.15 + rand(k + m * 3 + 2) * 0.35);
          const gr = g.createRadialGradient(cx, cy, 0, cx, cy, r);
          const light = rand(k + m * 5) > 0.5;
          gr.addColorStop(0, rough ? (light ? "rgba(140,140,140,0.25)" : "rgba(30,30,30,0.25)") : light ? "rgba(120,110,95,0.07)" : "rgba(0,0,0,0.12)");
          gr.addColorStop(1, "rgba(0,0,0,0)");
          g.fillStyle = gr;
          g.save();
          g.beginPath();
          g.rect(x, y, s, s);
          g.clip();
          g.fillRect(cx - r, cy - r, r * 2, r * 2);
          g.restore();
        }
        // a few pits and a fine scratch or two in the fired face
        for (let p = 0; p < 14; p++) {
          g.fillStyle = rough ? "rgba(220,220,220,0.5)" : "rgba(0,0,0,0.35)";
          g.fillRect(x + rand(k + p * 7 + 40) * s, y + rand(k + p * 7 + 41) * s, 1.5, 1.5);
        }
        if (!rough) {
          g.strokeStyle = "rgba(150,140,125,0.05)";
          g.lineWidth = 1;
          for (let q = 0; q < 2; q++) {
            const a = rand(k + q + 90) * Math.PI, l = s * (0.2 + rand(k + q + 91) * 0.4), sx = x + rand(k + q + 92) * s, sy = y + rand(k + q + 93) * s;
            g.beginPath();
            g.moveTo(sx, sy);
            g.lineTo(sx + Math.cos(a) * l, sy + Math.sin(a) * l);
            g.stroke();
          }
        }
        // the arris: each tile's edge eased, a faint highlight on two sides, shade on the other two
        g.fillStyle = rough ? "rgba(255,255,255,0.4)" : "rgba(160,150,130,0.06)";
        g.fillRect(x + 2, y + 2, s - 4, 2);
        g.fillRect(x + 2, y + 2, 2, s - 4);
      }
    }
    // the joints: a hairline of lime putty, darker than the face
    g.fillStyle = rough ? "rgba(255,255,255,0.9)" : "rgba(6,5,4,0.85)";
    for (let i = 0; i <= BRICKS; i++) {
      g.fillRect(i * s - 1, 0, 2, w);
      g.fillRect(0, i * s - 1, w, 2);
    }
  }, [(R.x1 - R.x0) / (BRICKS * BRICK_M), (R.z1 - R.z0) / (BRICKS * BRICK_M)]);
  if (rough) t.colorSpace = THREE.NoColorSpace;
  return t;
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

const WALLS = [
  // [centre x, centre z, length, rotation-y, height]
  [WX + 0.002, (WZ + FZ) / 2, FZ - WZ, Math.PI / 2, 4.42],
  [(WX - 14) / 2, WZ + 0.002, -14 - WX, 0, 4.42],
  [(-10.5 + RX) / 2, WZ + 0.002, RX + 10.5, 0, 4.42],
  [RX - 0.002, (WZ - 4) / 2, -4 - WZ, -Math.PI / 2, 4.42],
  [RX - 0.002, (-0.5 + FZ) / 2, FZ + 0.5, -Math.PI / 2, 4.42],
  [(WX + RX) / 2, FZ - 0.002, RX - WX, Math.PI, 4.42], // the street wall: a sill from the overview, full height inside
];
// the frame of the wall panels: a dado rail and a frieze rail along each tall wall and stiles between them every
// bay or so, a few millimetres proud, all one instanced mesh; the window, the curio shelf and the 中堂 kept clear of
// stiles. Each is [x, y, z, w, h, d, ry]
const RAIL_Y = [0.95, 3.92];
const WAINSCOT = [];
WALLS.slice(0, 5).forEach(([cx, cz, len, ry], i) => {
  const alongX = Math.abs(ry) < 0.1, c = alongX ? cx : cz, n = Math.sign(ry) || 1, a = c - len / 2, b = c + len / 2;
  const put = (t, y, w, h) => WAINSCOT.push(alongX ? [t, y, cz + 0.013, w, h, 0.026, ry] : [cx + n * 0.013, y, t, w, h, 0.026, ry]);
  const rail = (t0, t1, y) => put((t0 + t1) / 2, y, t1 - t0, 0.035);
  if (i === 2) {
    rail(a, -7.65, RAIL_Y[0]);
    rail(-2.75, b, RAIL_Y[0]);
  } else rail(a, b, RAIL_Y[0]);
  rail(a, b, RAIL_Y[1]);
  const clear = [[2, -7.7, -2.7], [0, -6.1, -2.3], [1, -20.7, -15.1]]; // window, curio shelf, 中堂
  const k = Math.round(len / 1.6);
  for (let j = 1; j < k; j++) {
    const t = a + (j * len) / k;
    if (!clear.some(([w, lo, hi]) => w === i && t > lo && t < hi)) put(t, (RAIL_Y[0] + RAIL_Y[1]) / 2, 0.03, RAIL_Y[1] - RAIL_Y[0]);
  }
});
// the damask, repeated at its true size (1.1 m a tile) on a wall of any length: a clone shares the painted canvas
const wallMap = (t, len, h) => {
  const c = t.clone();
  c.wrapS = c.wrapT = THREE.RepeatWrapping;
  c.repeat.set(len / 1.1, h / 1.1);
  return c;
};
function Room() {
  const floor = useRef();
  const tex = useMemo(
    () => ({
      floor: floorTexture(),
      floorRough: floorTexture(true),
      ...(() => {
        const d = damaskTexture();
        return { walls: WALLS.map(([, , len, , h]) => wallMap(d, len, h)), lintel: wallMap(d, 3.5, 0.92) };
      })(),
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
  const W = RX - WX, D = FZ - WZ, walls = WALLS;
  // the window: three ice-crackle leaves in a zitan frame, the garden painted behind
  const win = { x: -5.2, y: 2.25, w: 4.2, h: 2.7 };
  // the doorway to the cinema, opened as a 落地罩: posts, a lintel, fret panels and carved spandrels
  const dx0 = -13.94, dx1 = -10.56, dz = WZ + 0.05, dW = dx1 - dx0;
  return (
    <group>
      <mesh ref={floor} position={[(WX + RX) / 2, 0.024, (WZ + FZ) / 2]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[W, D]} />
        <meshStandardMaterial map={tex.floor} roughnessMap={tex.floorRough} roughness={0.95} envMapIntensity={0.55} emissive="#000" />
      </mesh>
      {walls.map(([x, z, len, ry, h], i) => (
        <mesh key={i} position={[x, 0.18 + h / 2, z]} rotation-y={ry}>
          <planeGeometry args={[len, h]} />
          <meshStandardMaterial map={tex.walls[i]} roughness={0.8} />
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
      <Boxes list={WAINSCOT} m={M.zitan} />

      {/* the lattice window and its garden */}
      <mesh position={[win.x, win.y, WZ + 0.01]}>
        <planeGeometry args={[win.w, win.h]} />
        <meshBasicMaterial map={tex.garden} color="#bdb6a8" />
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
      <pointLight position={[win.x, 2.4, WZ + 1.2]} intensity={3} distance={7} color="#dfe4dc" />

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
        {/* the wall over the lintel */}
        <mesh position={[(dx0 + dx1) / 2, 4.14, -0.04]}>
          <planeGeometry args={[3.5, 0.92]} />
          <meshStandardMaterial map={tex.lintel} roughness={0.8} />
        </mesh>
      </group>
      {/* zitan linings in the side doorway */}
      {[-4.03, -0.47].map((z) => <Box key={z} s={[0.42, 4.2, 0.08]} m={M.zitan} position={[R.x1, 2.1, z]} />)}
      <Box s={[0.42, 0.14, 3.62]} m={M.zitan} position={[R.x1, 4.13, -2.25]} />

    </group>
  );
}

// ---- the ceiling: a 井口天花, a grid of square coffers between zitan joists, each panel painted with a roundel
// (團花) of a lotus in cinnabar, gold and malachite on a deep green ground. Seen only from inside: from the
// overview, or anywhere above it, it isn't there.
const CEIL_Y = 4.6, BAY = 1.1;
function cofferTexture() {
  return paint(512, 512, (g, w) => {
    // the joists round the bay
    g.fillStyle = "#2a120b";
    g.fillRect(0, 0, w, w);
    g.fillStyle = "#3e1d12";
    g.fillRect(10, 10, w - 20, w - 20);
    // the panel, with a gold fillet round it
    const p = 52;
    g.fillStyle = "#24403b";
    g.fillRect(p, p, w - 2 * p, w - 2 * p);
    g.strokeStyle = "#b08a45";
    g.lineWidth = 5;
    g.strokeRect(p + 10, p + 10, w - 2 * p - 20, w - 2 * p - 20);
    // the corners: a quarter cloud in each
    g.strokeStyle = "rgba(176,138,69,0.75)";
    g.lineWidth = 4;
    for (const [cx, cy] of [[p, p], [w - p, p], [w - p, w - p], [p, w - p]]) {
      g.beginPath();
      g.arc(cx, cy, 46, 0, Math.PI * 2);
      g.stroke();
      g.beginPath();
      g.arc(cx, cy, 28, 0, Math.PI * 2);
      g.stroke();
    }
    // the roundel: a ring of eight petals round a seed head, in a gold ring
    const c = w / 2;
    g.fillStyle = "#1d3330";
    g.beginPath();
    g.arc(c, c, 138, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = "#c39a4e";
    g.lineWidth = 7;
    g.stroke();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      g.save();
      g.translate(c, c);
      g.rotate(a);
      g.fillStyle = i % 2 ? "#a3332a" : "#b8452f";
      g.beginPath();
      g.moveTo(0, -30);
      g.quadraticCurveTo(48, -70, 0, -122);
      g.quadraticCurveTo(-48, -70, 0, -30);
      g.fill();
      g.strokeStyle = "#d8b36a";
      g.lineWidth = 3;
      g.stroke();
      g.fillStyle = "#3f8f7a";
      g.beginPath();
      g.ellipse(0, -76, 9, 24, 0, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }
    g.fillStyle = "#d6ad5c";
    g.beginPath();
    g.arc(c, c, 30, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = "#7a4a1c";
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      g.beginPath();
      g.arc(c + Math.cos(a) * 17, c + Math.sin(a) * 17, 4, 0, Math.PI * 2);
      g.fill();
    }
    // age: soot from the lanterns, flaking paint
    for (let i = 0; i < 1400; i++) {
      g.fillStyle = `rgba(${rand(i) > 0.6 ? "230,210,170" : "10,6,4"},${rand(i + 1) * 0.08})`;
      g.fillRect(rand(i + 2) * w, rand(i + 3) * w, 1 + rand(i + 4) * 4, 1 + rand(i + 5) * 4);
    }
  }, [(RX - WX) / BAY, (FZ - WZ) / BAY]);
}
function Ceiling() {
  const g = useRef();
  const map = useMemo(() => cofferTexture(), []);
  useFrame(({ camera }) => {
    g.current.visible = camera.position.y < CEIL_Y - 0.02;
  });
  const W = RX - WX, D = FZ - WZ, nx = Math.round(W / 4.4);
  return (
    <group ref={g}>
      <mesh position={[(WX + RX) / 2, CEIL_Y, (WZ + FZ) / 2]} rotation-x={Math.PI / 2}>
        <planeGeometry args={[W, D]} />
        <meshStandardMaterial map={map} roughness={0.8} />
      </mesh>
      {/* the main joists, deeper, across the room; a cornice board round the walls */}
      {Array.from({ length: nx - 1 }, (_, i) => (
        <Box key={i} s={[0.16, 0.2, D]} m={M.zitan} position={[WX + ((i + 1) * W) / nx, CEIL_Y - 0.1, (WZ + FZ) / 2]} />
      ))}
      <Box s={[W, 0.16, 0.12]} m={M.zitan} position={[(WX + RX) / 2, CEIL_Y - 0.08, WZ + 0.06]} />
      <Box s={[W, 0.16, 0.12]} m={M.zitan} position={[(WX + RX) / 2, CEIL_Y - 0.08, FZ - 0.06]} />
      <Box s={[0.12, 0.16, D]} m={M.zitan} position={[WX + 0.06, CEIL_Y - 0.08, (WZ + FZ) / 2]} />
      <Box s={[0.12, 0.16, D]} m={M.zitan} position={[RX - 0.06, CEIL_Y - 0.08, (WZ + FZ) / 2]} />
    </group>
  );
}

// ---- silk lanterns: a hexagonal palace lantern on a beam, and a standing lantern by the shelf ----
function silkTexture() {
  return paint(512, 256, (g, w, h) => {
    g.fillStyle = "#e9b878";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#8e2a1e";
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
function Lantern({ silk, light = 0, cord, seed = 0, ...p }) {
  const lamp = useRef();
  // the candle inside: a flame's light wavers, a slow breathing under a quicker flutter, never quite repeating
  useFrame(({ clock }) => {
    if (!lamp.current) return;
    const t = clock.elapsedTime + seed * 7.3;
    lamp.current.intensity = light * (0.9 + Math.sin(t * 1.7) * 0.035 + Math.sin(t * 5.3 + 1) * 0.025 + Math.sin(t * 11.9 + 2) * 0.015);
  });
  return (
    <group {...p}>
      <Rod a={[0, 0.3, 0]} b={[0, cord ?? BEAM_Y - p.position[1], 0]} r={0.006} m={M.ink} seg={5} />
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
            {/* under every other bottom corner a gilt bead and a red silk tassel, flaring as the threads hang */}
            {k % 2 === 0 && <mesh material={M.gold} position-y={-0.285}><sphereGeometry args={[0.012, 8, 6]} /></mesh>}
            {k % 2 === 0 && <Cyl r={0.004} r2={0.014} h={0.2} seg={6} m={M.tassel} position-y={-0.4} />}
          </group>
        );
      })}
      {/* under the finial, the long centre tassel hung from a knot (盤長結) */}
      <Box s={[0.05, 0.05, 0.012]} m={M.tassel} position-y={-0.38} rotation-z={Math.PI / 4} />
      <Cyl r={0.006} r2={0.024} h={0.34} seg={8} m={M.tassel} position-y={-0.6} />
      {light > 0 && <pointLight ref={lamp} intensity={light} distance={10} color="#ffcf94" position-y={-0.05} />}
    </group>
  );
}
// A lantern hung from the beam on its cord is a pendulum (about a metre: a two-second swing). The room's air keeps
// it moving a very little, each one on its own phase, so the light it throws drifts.
function Hanging({ x, y, z, ...p }) {
  const pivot = useRef();
  useFrame(({ clock }) => {
    const t = clock.elapsedTime, k = x * 1.37;
    pivot.current.rotation.z = Math.sin(t * Math.PI + k) * 0.014 + Math.sin(t * 0.37 + k) * 0.008;
    pivot.current.rotation.x = Math.sin(t * Math.PI * 0.97 + k * 2) * 0.009;
  });
  return (
    <group ref={pivot} position={[x, BEAM_Y, z]}>
      <Lantern {...p} cord={BEAM_Y - y} seed={x} position={[0, y - BEAM_Y, 0]} />
    </group>
  );
}
const LANTERN_Z = -10.2;
function Lanterns() {
  const silk = useMemo(() => silkTexture(), []);
  return (
    <group>
      {/* a pair over the hall, one by the window; all from the one beam */}
      <Box s={[RX - WX, 0.14, 0.16]} m={M.zitan} position={[(WX + RX) / 2, BEAM_Y, LANTERN_Z]} />
      <Hanging silk={silk} light={6} x={HX - 2.3} y={3.3} z={LANTERN_Z} />
      <Hanging silk={silk} light={6} x={HX + 2.3} y={3.3} z={LANTERN_Z} />
      <Hanging silk={silk} light={6} x={-6.6} y={3.45} z={LANTERN_Z} />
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
        <pointLight position-y={1.62} intensity={3} distance={5.5} color="#ffcf94" />
      </group>
    </group>
  );
}

// ---- the painting table (畫案) under the lattice window, for its light: the method laid out as a hand scroll, the
// four treasures, an orchid, the chair on the room side ----
function PaintingTable() {
  const tex = useMemo(() => ({ method: handScroll() }), []);
  const H = 0.82, MW = 1.5, MH = 0.33, MX = -0.08, MZ = 0.1; // the method scroll, fully open: read right to left
  return (
    <group>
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
          {/* the method, open end to end: the head at the right where it is read from, the bare roller at the left */}
          <mesh position={[MX, 0.002, MZ]} rotation-x={-Math.PI / 2}>
            <planeGeometry args={[MW, MH]} />
            <meshStandardMaterial map={tex.method} roughness={0.85} />
          </mesh>
          <Box s={[0.014, 0.01, MH + 0.01]} m={M.zitan} position={[MX + MW / 2, 0.006, MZ]} />
          <group position={[MX - MW / 2 - R_CORE, R_CORE, MZ]} rotation-x={Math.PI / 2}>
            <Cyl r={R_CORE} h={MH} seg={12} m={M.paper} />
            {[-1, 1].map((s) => <Cyl key={s} r={0.012} h={0.026} seg={12} m={M.jade} position-y={s * (MH / 2 + 0.013)} />)}
          </group>
          {/* two zitan paperweights hold its far edge */}
          {[-0.45, 0.3].map((x) => <Box key={x} s={[0.3, 0.02, 0.028]} m={M.zitan} position={[x, 0.012, MZ - MH / 2 + 0.02]} />)}
          <Orchid position={[0.86, 0, 0.24]} scale={0.85} />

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
        </group>

        {/* the official's hat chair (官帽椅), on the room side, facing the window */}
        <group position={[0, 0, 0.92]} rotation-y={Math.PI}>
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
    g.fillStyle = mix(group.color, "#1d120c", 0.45);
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
  const { hot, bind } = useHotspot("tools"), halo = useRef();
  useFrame((_, dt) => easeTo(halo.current.material, hot.current ? 0.28 : 0, dt));
  return (
    <group position={[WX, P.y, P.z]} rotation-y={Math.PI / 2} {...bind}>
      {/* the halo that lifts the shelf under the pointer */}
      <mesh ref={halo} position-z={d + 0.04} raycast={() => null}>
        <planeGeometry args={[w + 0.4, h + 0.4]} />
        <meshBasicMaterial map={GLOW} transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} />
      </mesh>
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
              <meshStandardMaterial color={mix(b.grp.color, "#2a1a12", 0.82)} roughness={0.35} />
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

// ---- the hall (中堂): the back wall laid out symmetrically about HX, as in a Qing reception hall ----
const TABLE_H = 0.95, TABLE_Z = WZ + 0.3, SHELF_DX = 1.92;
// the curio shelves (博古架) either side, irregular compartments; drawn for the left one in its own frame (x from its
// outer side, −0.75, to its inner side, +0.75; y up from the floor), the right one is its mirror
const CELLS_H = [[-0.75, 0.15, 1.12], [0.15, 0.75, 1.36], [-0.75, -0.2, 1.8], [-0.2, 0.75, 1.98]];
const CELLS_V = [[0.15, 0.62, 1.36], [-0.2, 1.12, 1.98], [0.38, 1.98, 2.6], [-0.42, 1.8, 2.6]];
const MOON = (() => {
  // the moon-gate front of one compartment: a board with a round opening
  const s = new THREE.Shape();
  s.moveTo(-0.275, -0.34);
  s.lineTo(0.275, -0.34);
  s.lineTo(0.275, 0.34);
  s.lineTo(-0.275, 0.34);
  s.closePath();
  const hole = new THREE.Path();
  hole.absarc(0, 0, 0.25, 0, Math.PI * 2, true);
  s.holes.push(hole);
  return new THREE.ShapeGeometry(s, 32);
})();
// thread-bound books in their cloth cases (函套), stacked flat: on the shelves and the long table, all one instanced mesh
const CASE_TONES = ["#2f4560", "#3b5878", "#26384d", "#6b4a32", "#4f3a2c", "#56708a", "#7a5a3a", "#5a2a24"];
const HALL_CASES = [];
function stack(x, y, z, n, seed) {
  let yy = y;
  for (let j = 0; j < n; j++) {
    const k = seed * 13 + j, t = 0.035 + rand(k) * 0.025, L = 0.24 + rand(k + 1) * 0.06, d = 0.2 + rand(k + 2) * 0.05;
    HALL_CASES.push({ x: x + (rand(k + 3) - 0.5) * 0.02, y: yy + t / 2, z, L, t, d, r: (rand(k + 4) - 0.5) * 0.1, c: CASE_TONES[Math.floor(rand(k + 5) * CASE_TONES.length)] });
    yy += t + 0.002;
  }
}
for (const s of [-1, 1]) {
  const X = (lx) => HX + s * (SHELF_DX - lx), z = WZ + 0.2;
  stack(X(-0.5), 0.64, z, 3, 1 + s);
  stack(X(-0.17), 0.64, z, 4, 5 + s);
  stack(X(-0.03), 1.14, z, 5, 9 + s);
  stack(X(0.09), 2.0, z, 4, 13 + s);
  stack(HX + s * 0.55, TABLE_H, TABLE_Z, 3 + (s > 0 ? 1 : 0), 17 + s);
}
const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _c = new THREE.Color();
function fillCases(mesh) {
  if (!mesh) return;
  HALL_CASES.forEach((b, i) => {
    _q.setFromEuler(_e.set(0, b.r, 0));
    mesh.setMatrixAt(i, _m.compose(_p.set(b.x, b.y, b.z), _q, _s.set(b.L, b.t, b.d)));
    mesh.setColorAt(i, _c.set(b.c));
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.instanceColor.needsUpdate = true;
  mesh.computeBoundingSphere();
}
// the bone clasps that close each case, two on its front edge
function fillClasps(mesh) {
  if (!mesh) return;
  HALL_CASES.forEach((b, i) => {
    _q.setFromEuler(_e.set(0, b.r, 0));
    for (const k of [0, 1]) {
      _p.set((k ? 0.25 : -0.25) * b.L, 0, b.d / 2 + 0.003).applyQuaternion(_q).add(_s.set(b.x, b.y, b.z));
      mesh.setMatrixAt(i * 2 + k, _m.compose(_p, _q, _s.set(0.014, Math.min(0.02, b.t * 0.6), 0.008)));
    }
  });
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
}
const CASE_MAT = S("#ffffff", 0.9);
function plateTexture() {
  return paint(256, 256, (g, w) => {
    const c = w / 2, blue = (a) => `rgba(34,62,128,${a})`;
    g.fillStyle = "#eef0ea";
    g.fillRect(0, 0, w, w);
    g.strokeStyle = blue(0.85);
    for (const [r, lw] of [[124, 6], [112, 2], [66, 3]]) {
      g.lineWidth = lw;
      g.beginPath();
      g.arc(c, c, r, 0, 7);
      g.stroke();
    }
    g.fillStyle = blue(0.6);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      g.beginPath();
      g.ellipse(c + Math.cos(a) * 90, c + Math.sin(a) * 90, 14, 6, a, 0, 7);
      g.fill();
    }
    for (let p = 0; p < 8; p++) {
      const a = (p / 8) * Math.PI * 2;
      g.beginPath();
      g.ellipse(c + Math.cos(a) * 30, c + Math.sin(a) * 30, 24, 10, a, 0, 7);
      g.fill();
    }
  });
}
// a silk cushion: red brocade, a gold border, and embroidered in gold thread a round 壽 medallion ringed with petals
// and a cloud scroll in each corner
function cushionTexture() {
  return paint(512, 512, (g, w, h) => {
    brocade(g, 0, 0, w, h, "#7a1f19", "rgba(220,170,80,0.3)", 28);
    const gold = "#d1a957", c = w / 2;
    g.strokeStyle = gold;
    g.lineWidth = 16;
    g.strokeRect(22, 22, w - 44, h - 44);
    g.lineWidth = 3;
    g.strokeRect(44, 44, w - 88, h - 88);
    g.fillStyle = "rgba(209,169,87,0.85)";
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      g.beginPath();
      g.ellipse(c + Math.cos(a) * 104, c + Math.sin(a) * 104, 26, 11, a, 0, 7);
      g.fill();
    }
    g.lineWidth = 5;
    g.beginPath();
    g.arc(c, c, 78, 0, 7);
    g.stroke();
    g.fillStyle = gold;
    g.font = `112px ${KAI}`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("壽", c, c + 4);
    g.lineWidth = 4;
    for (const [x, y] of [[90, 90], [w - 90, 90], [90, h - 90], [w - 90, h - 90]]) {
      g.beginPath();
      g.arc(x, y, 18, 0, Math.PI * 1.6);
      g.arc(x + (x < c ? 22 : -22), y + (y < c ? 22 : -22), 12, Math.PI, Math.PI * 2.6);
      g.stroke();
    }
  });
}

function TaiShiChair({ mats, ...p }) {
  const SH = 0.5;
  return (
    <group {...p}>
      {/* the seat: a frame over a recessed waist, and an apron of pierced fret in front */}
      <Box s={[0.66, 0.05, 0.5]} m={M.hua} position-y={SH} />
      <Box s={[0.6, 0.04, 0.45]} m={M.zitan} position-y={SH - 0.045} />
      <Box s={[0.64, 0.025, 0.48]} m={M.hua} position-y={SH - 0.075} />
      <mesh material={mats.apron} position={[0, SH - 0.14, 0.241]}>
        <planeGeometry args={[0.54, 0.1]} />
      </mesh>
      {/* square legs on horse-hoof feet; a footrest across the front, stretchers at the sides */}
      {[-1, 1].map((sx) =>
        [-1, 1].map((sz) => (
          <group key={sx + "," + sz} position={[sx * 0.29, 0, sz * 0.21]}>
            <Box s={[0.05, SH - 0.08, 0.05]} m={M.hua} position-y={(SH - 0.08) / 2} />
            <Box s={[0.064, 0.04, 0.064]} m={M.hua} position={[sx * 0.006, 0.02, sz * 0.006]} />
          </group>
        ))
      )}
      <Box s={[0.56, 0.035, 0.06]} m={M.hua} position={[0, 0.09, 0.22]} />
      {[-1, 1].map((sx) => <Box key={sx} s={[0.03, 0.03, 0.4]} m={M.hua} position={[sx * 0.29, 0.16, 0]} />)}
      {/* the screen back: a tall carved centre panel, a lower one each side, the crest rail with scrolled ends */}
      <mesh material={mats.back} position={[0, SH + 0.32, -0.22]}>
        <boxGeometry args={[0.32, 0.6, 0.04]} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} material={mats.side} position={[s * 0.24, SH + 0.24, -0.22]}>
          <boxGeometry args={[0.16, 0.44, 0.04]} />
        </mesh>
      ))}
      <Box s={[0.4, 0.05, 0.06]} m={M.zitan} position={[0, SH + 0.645, -0.22]} />
      {[-1, 1].map((s) => <Cyl key={s} r={0.03} h={0.06} seg={12} m={M.zitan} position={[s * 0.2, SH + 0.65, -0.22]} rotation-x={Math.PI / 2} />)}
      {/* the arms: carved panels under a rail that ends in a scroll over the front post */}
      {[-1, 1].map((s) => (
        <group key={s} position-x={s * 0.31}>
          <mesh material={mats.side} position={[0, SH + 0.13, -0.02]}>
            <boxGeometry args={[0.04, 0.24, 0.38]} />
          </mesh>
          <Box s={[0.05, 0.03, 0.44]} m={M.zitan} position={[0, SH + 0.265, -0.01]} />
          <Cyl r={0.026} h={0.05} seg={12} m={M.zitan} position={[0, SH + 0.265, 0.21]} rotation-z={Math.PI / 2} />
        </group>
      ))}
      <mesh material={mats.cushion} position-y={SH + 0.045}>
        <boxGeometry args={[0.54, 0.04, 0.42]} />
      </mesh>
    </group>
  );
}

// the brass on the cabinet doors of the hall's shelves: an angle plate at each corner of each door
const SHELF_BRASS = [-1, 1].flatMap((s) => [-1, 1].flatMap((sx) => [-1, 1].flatMap((sy) => {
  const x = s * 0.37 + sx * 0.33, y = 0.35 + sy * 0.21, z = 0.38;
  return [[x, y, z, 0.05, 0.012, 0.004], [x + sx * 0.019, y - sy * 0.019, z, 0.012, 0.05, 0.004]];
})));
function Shelf({ mats, ...p }) {
  const d = 0.38, zc = d / 2;
  return (
    <group {...p}>
      {[-1, 1].map((s) => <Box key={s} s={[0.05, 2.72, d]} m={M.hua} position={[s * 0.75, 1.36, zc]} />)}
      <Box s={[1.56, 0.05, d + 0.03]} m={M.zitan} position={[0, 2.62, zc]} />
      <mesh material={mats.crest} position={[0, 2.71, d + 0.005]}>
        <planeGeometry args={[1.5, 0.13]} />
      </mesh>
      {/* the cabinet below: two carved doors, a brass face plate with its pull on each, a plinth */}
      <Box s={[1.5, 0.04, d]} m={M.zitan} position={[0, 0.62, zc]} />
      <Box s={[1.5, 0.08, d]} m={M.zitan} position={[0, 0.04, zc]} />
      {[-1, 1].map((s) => (
        <group key={s} position={[s * 0.37, 0.35, d - 0.01]}>
          <mesh material={mats.door}>
            <boxGeometry args={[0.7, 0.46, 0.02]} />
          </mesh>
          <Cyl r={0.045} h={0.006} seg={20} m={M.brass} position={[-s * 0.3, 0.02, 0.013]} rotation-x={Math.PI / 2} />
          <mesh material={M.brass} position={[-s * 0.3, -0.012, 0.02]}>
            <torusGeometry args={[0.018, 0.0035, 6, 16]} />
          </mesh>
        </group>
      ))}
      <Boxes list={SHELF_BRASS} m={M.brass} />
      {/* the boards: whole above the cabinet and at the top, staggered between */}
      {CELLS_H.map(([x0, x1, y]) => <Box key={x0 + "," + y} s={[x1 - x0, 0.035, d]} m={M.hua} position={[(x0 + x1) / 2, y, zc]} />)}
      {CELLS_V.map(([x, y0, y1]) => <Box key={x + "," + y0} s={[0.035, y1 - y0, d]} m={M.hua} position={[x, (y0 + y1) / 2, zc]} />)}
      <mesh geometry={MOON} material={M.huaDark} position={[-0.475, 1.46, d - 0.005]} />
      {/* the curios: a meiping, a covered jar behind the moon gate, a dish on its stand, a bronze gu, a censer, a
          celadon vase */}
      <Cyl r={0.08} h={0.03} seg={16} m={M.zitan} position={[0.45, 0.655, zc]} />
      <mesh geometry={GEO.meiping} material={mats.bw} position={[0.45, 0.67, zc]} scale={1.35} />
      <mesh geometry={GEO.jar} material={mats.bw} position={[-0.47, 1.14, zc]} scale={0.85} />
      <mesh material={mats.plate} position={[0.45, 1.56, zc - 0.03]} rotation-x={-0.25}>
        <circleGeometry args={[0.15, 40]} />
      </mesh>
      <Box s={[0.18, 0.04, 0.08]} m={M.zitan} position={[0.45, 1.4, zc + 0.02]} />
      <mesh geometry={GEO.gu} material={M.bronze} position={[-0.585, 1.82, zc]} scale={1.15} />
      <group position={[-0.31, 1.82, zc]}>
        <mesh geometry={GEO.censer} material={M.bronze} scale={1.2} />
        {[-1, 1].map((s) => <Box key={s} s={[0.018, 0.04, 0.012]} m={M.bronze} position={[s * 0.08, 0.1, 0]} />)}
      </group>
      <mesh geometry={GEO.vase} material={M.celadon} position={[0.56, 2.0, zc]} scale={0.75} />
    </group>
  );
}

// ---- the writing desk (書案) at the centre of the hall, where the story is read ----
// A Qing painting table on the hall's axis: a framed top with a beaded edge and brass angle mounts at its corners,
// over a recessed waist; aprons with two shallow drawers in front (brass backplates, bail pulls) and pierced fret
// between them; cloud-scroll spandrels where the aprons meet the square legs; horse-hoof feet; paired stretchers at
// the ends. On it Eddy's account lies tied up as a hand scroll; the scholar's things stand along its far side; the
// pair of 太師椅 flank it, turned a little in. Desk, scroll and chairs all take the click that opens the story.
const DK = STUDIO.desk, DH = DESK_SCROLL.top - 0.003, DW = 2.3, DD = 0.96;
const DESK_BRASS = [-1, 1].flatMap((sx) => [-1, 1].flatMap((sz) => {
  const x = (sx * DW) / 2, z = (sz * DD) / 2, a = 0.075, t = 0.0016;
  return [
    [x - (sx * a) / 2, DH + t / 2, z - sz * 0.012, a, t, 0.024],
    [x - sx * 0.012, DH + t / 2, z - (sz * a) / 2, 0.024, t, a],
    [x - (sx * a) / 2, DH - 0.0225, z + (sz * t) / 2, a, 0.045, t],
    [x + (sx * t) / 2, DH - 0.0225, z - (sz * a) / 2, t, 0.045, a],
  ];
}));
function StudyDesk({ mats, spandrel }) {
  const { hot, bind } = useHotspot("story"), halo = useRef();
  // at rest a slow warm pulse on the desk says "here"; under the pointer it brightens; once open it goes
  useFrame((_, dt) => {
    const want = getCentre().studio === "story" ? 0 : hot.current ? 0.55 : 0.22 + 0.1 * Math.sin(performance.now() / 650);
    easeTo(halo.current.material, want, dt);
  });
  const LX = DW / 2 - 0.09, LZ = DD / 2 - 0.07, AY = DH - 0.115, AZ = DD / 2 - 0.06; // legs; the aprons' middle
  return (
    <group position={[DK.x, 0, DK.z]} {...bind}>
      {/* the top: a frame round a darker panel, the bead run under its long edges, the brass at its corners */}
      <Box s={[DW, 0.045, DD]} m={M.hua} position-y={DH - 0.0225} />
      <Box s={[DW - 0.16, 0.001, DD - 0.16]} m={col("#4a2117", 0.36)} position-y={DH + 0.0005} />
      {[-1, 1].map((s) => <Rod key={"x" + s} a={[-DW / 2, DH - 0.045, s * (DD / 2 - 0.004)]} b={[DW / 2, DH - 0.045, s * (DD / 2 - 0.004)]} r={0.006} m={M.hua} seg={6} />)}
      <Boxes list={DESK_BRASS} m={M.brass} />
      <Box s={[DW - 0.08, 0.03, DD - 0.08]} m={M.zitan} position-y={DH - 0.06} />
      {/* the aprons; in front two drawers and the pierced fret between, the back pierced end to end */}
      {[-1, 1].map((s) => <Box key={"a" + s} s={[DW - 0.16, 0.08, 0.022]} m={M.hua} position={[0, AY, s * AZ]} />)}
      {[-1, 1].map((s) => <Box key={"b" + s} s={[0.022, 0.08, DD - 0.16]} m={M.hua} position={[s * (DW / 2 - 0.06), AY, 0]} />)}
      <mesh material={mats.apron} position={[0, AY, AZ + 0.012]}>
        <planeGeometry args={[0.56, 0.06]} />
      </mesh>
      <mesh material={mats.apron} position={[0, AY, -AZ - 0.012]}>
        <planeGeometry args={[DW - 0.42, 0.06]} />
      </mesh>
      {[-1, 1].map((s) => (
        <group key={"d" + s} position={[s * 0.62, AY, AZ + 0.012]}>
          <Box s={[0.56, 0.062, 0.012]} m={M.huaDark} />
          <Cyl r={0.022} h={0.003} seg={16} m={M.brass} position-z={0.0075} rotation-x={Math.PI / 2} />
          <mesh material={M.brass} position={[0, 0.006, 0.011]} rotation-z={Math.PI}>
            <torusGeometry args={[0.016, 0.0026, 5, 12, Math.PI]} />
          </mesh>
        </group>
      ))}
      {/* the legs on horse-hoof feet turned in, the spandrels at their heads, paired stretchers at the ends */}
      {[-1, 1].map((sx) =>
        [-1, 1].map((sz) => (
          <group key={sx + "," + sz} position={[sx * LX, 0, sz * LZ]}>
            <Box s={[0.06, DH - 0.075, 0.06]} m={M.hua} position-y={(DH - 0.075) / 2} />
            <Box s={[0.074, 0.045, 0.074]} m={M.hua} position={[-sx * 0.008, 0.0225, -sz * 0.008]} />
            <mesh position={[-sx * 0.115, DH - 0.24, sz * 0.012]} scale-x={-sx}>
              <planeGeometry args={[0.17, 0.17]} />
              <meshStandardMaterial map={spandrel} alphaTest={0.5} roughness={0.5} side={THREE.DoubleSide} />
            </mesh>
          </group>
        ))
      )}
      {[-1, 1].map((sx) => [0.17, 0.29].map((y) => <Box key={sx + "," + y} s={[0.035, 0.04, DD - 0.2]} m={M.hua} position={[sx * LX, y, 0]} />))}

      <group position-y={DH}>
        <DeskScroll />
        <DeskThings />
        {/* the halo: a soft pool of lamplight on the top */}
        <mesh ref={halo} position={[0, 0.004, DESK_SCROLL.z]} rotation-x={-Math.PI / 2} raycast={() => null}>
          <planeGeometry args={[DW + 0.3, DD + 0.3]} />
          <meshBasicMaterial map={GLOW} transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} />
        </mesh>
      </group>
      {[-1, 1].map((s) => <TaiShiChair key={s} mats={mats} position={[s * 1.62, 0, 0]} rotation-y={-s * 0.3} />)}
    </group>
  );
}

// The bio hand scroll, in the desk top's frame (x right, z toward the visitor). Tied up it is a roll of wrapper silk
// at the left with the head (天杆) lying on it under the silk tie, the jade toggle (別子) tucked in. Opening, the tie
// slips off and lies out leftward with its toggle, the head rolls off onto the desk and stays there, and the roll
// travels right, thinning as the paper comes off it; the paper's texture is revealed from the head, never squashed.
// Rolling up runs the same film backward.
function DeskScroll() {
  const map = useMemo(() => bioScroll(), []);
  const r = useRef({}), t = useRef(0);
  useFrame((_, dt) => {
    const o = r.current, D = DESK_SCROLL, end = TIE + UNROLL, step = Math.min(dt, 0.1);
    const was = t.current, opening = getCentre().studio === "story";
    t.current = opening ? Math.min(end, t.current + step) : Math.max(0, t.current - step * 1.3);
    // the sound follows the film: the silk strap untied, the roll rustling across the desk, the knob's tap at rest
    if (opening && was < 0.02 && t.current >= 0.02) SFX.play("scrollUntie");
    if (opening && was < TIE && t.current >= TIE) SFX.play("scrollRoll", { dur: UNROLL });
    if (opening && was < end && t.current >= end) SFX.play("scrollRest");
    if (!opening && was >= end - 0.01 && t.current < end - 0.01) SFX.play("scrollRoll", { dur: UNROLL / 1.3 });
    if (!opening && was > 0.02 && t.current <= 0.02) SFX.play("scrollRest");
    const a = ss(0, TIE, t.current), u = ss(TIE, end, t.current);
    // tell the page when the paper is fully open (the ink then comes up) or starts to close (it goes at once)
    const opened = u > 0.995;
    if (opened !== getCentre().scrollOpen) setCentre({ scrollOpen: opened });
    const w = Math.max(u, 0.0005);
    o.paper.visible = u > 0.0005;
    o.paper.scale.x = w;
    o.paper.material.map.repeat.x = w;
    // the roll keeps the paper's area: its radius falls as the square root of what is left on it
    const rr = Math.sqrt(R_CORE ** 2 + (R_FULL ** 2 - R_CORE ** 2) * (1 - u));
    o.roll.position.set(D.stave + D.w * u + rr, rr, D.z);
    o.body.scale.set(rr, 1, rr);
    o.wrap.visible = u < WRAP;
    // the head: on top of the roll while tied, then round its left side and down onto the desk at the stave line
    const ph = (Math.PI / 2) * (1 + a), dn = ss(0.6, 1, a), cx = D.stave + R_FULL, ro = R_FULL + 0.005;
    o.head.position.set(lerp(cx + ro * Math.cos(ph), D.stave, dn), lerp(R_FULL + ro * Math.sin(ph), 0.005, dn), D.z);
    o.head.rotation.z = (ph - Math.PI / 2) * (1 - dn);
    // the tie: the wrapped band slackens and is gone; the strap lies out from the head; the toggle hops across
    const k = 1 + 0.45 * ss(0, 0.45, a);
    o.band.visible = a < 0.45;
    o.band.scale.set(k, 1, k);
    o.strap.visible = a > 0.3;
    o.strap.position.set(o.head.position.x, 0.0012, D.z);
    o.strap.scale.x = Math.max(0.001, ss(0.3, 1, a));
    const g = ss(0.25, 1, a);
    o.toggle.position.set(lerp(cx + 0.026, D.stave - STRAP - 0.014, g), lerp(R_FULL + 0.026, 0.004, g) + Math.sin(Math.PI * g) * 0.03, D.z);
    o.toggle.rotation.z = (1 - g) * -0.8;
  });
  const D = DESK_SCROLL, BAND = D.h * D.band;
  const silk = col("#4c6670", 0.8), wrapper = col("#b39a62", 0.6), tie = col("#8c6a3c", 0.7);
  return (
    <group>
      <mesh ref={(el) => el && (r.current.paper = el)} geometry={GEO.scrollPaper} position={[D.stave, 0.002, D.z]} rotation-x={-Math.PI / 2} visible={false}>
        <meshStandardMaterial map={map} roughness={0.85} />
      </mesh>
      {/* the head: a half-round stave faced in silk */}
      <group ref={(el) => el && (r.current.head = el)} position={[D.stave + R_FULL, 2 * R_FULL + 0.005, D.z]}>
        <Box s={[0.016, 0.009, D.h + 0.01]} m={M.zitan} />
        <Box s={[0.012, 0.002, D.h]} m={wrapper} position-y={0.0055} />
      </group>
      {/* the roll: the roller's jade knobs, and wound on it the paper's back with the brocade bands at its edges and,
          while it is shut, the wrapper silk outermost; the tie round its middle */}
      <group ref={(el) => el && (r.current.roll = el)} position={[D.stave + R_FULL, R_FULL, D.z]} rotation-x={Math.PI / 2}>
        <group ref={(el) => el && (r.current.body = el)} scale={[R_FULL, 1, R_FULL]}>
          <Cyl r={1} h={D.h - 2 * BAND} seg={20} m={M.paper} />
          {[-1, 1].map((s) => <Cyl key={s} r={1} h={BAND} seg={20} m={silk} position-y={s * (D.h - BAND) / 2} />)}
          <Cyl ref={(el) => el && (r.current.wrap = el)} r={1.03} h={D.h} seg={20} m={wrapper} />
        </group>
        {[-1, 1].map((s) => <Cyl key={s} r={0.012} h={0.026} seg={12} m={M.jade} position-y={s * (D.h / 2 + 0.013)} />)}
        <mesh ref={(el) => el && (r.current.band = el)} material={tie}>
          <cylinderGeometry args={[R_FULL * 1.06, R_FULL * 1.06, 0.018, 20, 1, true]} />
        </mesh>
      </group>
      <group ref={(el) => el && (r.current.strap = el)} visible={false}>
        <Box s={[STRAP, 0.0015, 0.016]} m={tie} position-x={-STRAP / 2} />
      </group>
      <group ref={(el) => el && (r.current.toggle = el)}>
        <Box s={[0.01, 0.007, 0.036]} m={M.jade} />
      </group>
    </group>
  );
}

// the scholar's things along the far side of the desk, left to right: the brush pot, the Duan inkstone and its ink
// stick, the mountain brush rest with two brushes, a pair of paperweights, the seal-paste box in cinnabar lacquer with
// a seal beside it, and a tripod censer with a stick of incense burning
function DeskThings() {
  const smoke = useRef();
  useFrame((_, dt) => {
    smoke.current.rotation.y += Math.min(dt, 0.05) * 0.35;
  });
  const z = -0.33;
  return (
    <group>
      <group position={[-0.98, 0, z + 0.03]}>
        <Cyl r={0.062} r2={0.058} h={0.15} seg={20} m={M.huaDark} position-y={0.075} />
        <Cyl r={0.064} h={0.012} seg={20} m={M.hua} position-y={0.006} />
        <Cyl r={0.056} h={0.004} seg={20} m={M.ink} position-y={0.149} />
        {[[0.018, 0.01, 0.24], [-0.02, 0.016, 0.27], [0.004, -0.022, 0.22]].map(([x, zz, l], i) => (
          <Brush key={i} len={l} position={[x * 2.2, 0.06 + l + 0.03, zz * 2.2]} rotation={[Math.PI + zz * 2, 0, x * 2]} />
        ))}
      </group>
      <group position={[-0.66, 0, z]} rotation-y={0.12}>
        <Box s={[0.16, 0.032, 0.23]} m={M.duan} position-y={0.016} />
        <Box s={[0.12, 0.002, 0.12]} m={M.duanLight} position={[0, 0.033, 0.035]} />
        <Box s={[0.12, 0.002, 0.055]} m={M.inkPool} position={[0, 0.033, -0.07]} />
        <group position={[0.02, 0.042, 0.03]} rotation={[0, 0.6, 0.12]}>
          <Box s={[0.022, 0.015, 0.095]} m={M.ink} />
          <Box s={[0.016, 0.016, 0.03]} m={M.gold} position-z={0.01} />
        </group>
      </group>
      <group position={[-0.34, 0, z + 0.02]}>
        <mesh geometry={GEO.ridge} material={M.zitan} />
        {[-0.05, 0.05].map((x) => <Brush key={x} position={[x, 0.044, 0.1]} rotation={[-Math.PI / 2, 0, 0]} len={0.18} />)}
      </group>
      {[-0.025, 0.025].map((dz) => (
        <group key={dz} position={[0.14, 0, z + 0.04 + dz]}>
          <Box s={[0.28, 0.018, 0.03]} m={M.zitan} position-y={0.009} />
          <Box s={[0.05, 0.008, 0.012]} m={M.brass} position-y={0.022} />
        </group>
      ))}
      <group position={[0.55, 0, z + 0.01]}>
        <Box s={[0.085, 0.03, 0.085]} m={M.lacquerRed} position-y={0.015} />
        <Box s={[0.07, 0.002, 0.07]} m={M.cinnabar} position-y={0.031} />
        <Box s={[0.09, 0.014, 0.09]} m={M.lacquerRed} position={[0.105, 0.007, 0.02]} rotation-y={0.35} />
        <Box s={[0.024, 0.05, 0.024]} m={col("#c98d5a", 0.35)} position={[-0.075, 0.025, 0.04]} />
        <mesh material={col("#c98d5a", 0.35)} position={[-0.075, 0.056, 0.04]}><sphereGeometry args={[0.012, 10, 8]} /></mesh>
      </group>
      <group position={[0.96, 0, z + 0.02]}>
        {[0, 1, 2].map((i) => {
          const a = (i / 3) * Math.PI * 2 + 0.5;
          return <Cyl key={i} r={0.006} r2={0.004} h={0.02} seg={6} m={M.bronze} position={[Math.cos(a) * 0.03, 0.01, Math.sin(a) * 0.03]} />;
        })}
        <mesh geometry={GEO.censer} material={M.bronze} position-y={0.018} scale={0.7} />
        {[-1, 1].map((s) => <Box key={s} s={[0.012, 0.026, 0.004]} m={M.bronze} position={[s * 0.043, 0.08, 0]} />)}
        <Cyl r={0.042} h={0.002} seg={16} m={col("#cfc8bb", 0.95)} position-y={0.071} />
        <Rod a={[0, 0.07, 0]} b={[0.004, 0.18, 0]} r={0.0014} m={col("#7a3b26", 0.9)} seg={4} />
        <mesh material={M.joss} position={[0.004, 0.181, 0]}><sphereGeometry args={[0.0022, 6, 4]} /></mesh>
        <mesh ref={smoke} geometry={GEO.smoke} position={[0.004, 0.183, 0]} raycast={() => null}>
          <meshBasicMaterial color="#d9d4cc" transparent opacity={0.28} depthWrite={false} />
        </mesh>
      </group>
    </group>
  );
}

function Hall() {
  const tex = useMemo(
    () => ({
      plaque: plaqueTexture(),
      shanshui: shanshui(),
      right: coupletTexture("right"),
      left: coupletTexture("left"),
      spandrel: spandrel(),
      side: fret(256, 320, 64, 9),
    }),
    []
  );
  const mats = useMemo(() => {
    const cut = (map) => new THREE.MeshStandardMaterial({ map, alphaTest: 0.5, roughness: 0.45, side: THREE.DoubleSide });
    return {
      apron: cut(huiBand(1024, 80, "#4a2016")),
      crest: cut(huiBand(1024, 90, "#3a1a12")),
      back: new THREE.MeshStandardMaterial({ map: carvedPanel(256, 480), roughness: 0.45 }),
      side: new THREE.MeshStandardMaterial({ map: carvedPanel(192, 256), roughness: 0.45 }),
      door: new THREE.MeshStandardMaterial({ map: carvedPanel(384, 256, "#4a2016", false), roughness: 0.45 }), // no 壽: the right shelf is a mirror
      cushion: new THREE.MeshStandardMaterial({ map: cushionTexture(), roughness: 0.85 }),
      bw: new THREE.MeshStandardMaterial({ map: blueWhiteTexture(), roughness: 0.18 }),
      plate: new THREE.MeshStandardMaterial({ map: plateTexture(), roughness: 0.18 }),
    };
  }, []);
  const z = WZ;
  // a hanging scroll's hardware: the top stick, the cord to its hook, the roller with ivory knobs at the foot
  const mount = (x, w, y0, y1) => (
    <group key={x}>
      <Box s={[w + 0.02, 0.022, 0.02]} m={M.zitan} position={[x, y1, z + 0.035]} />
      <Rod a={[x - w * 0.35, y1, z + 0.04]} b={[x, y1 + 0.09, z + 0.03]} r={0.003} m={M.ink} seg={4} />
      <Rod a={[x + w * 0.35, y1, z + 0.04]} b={[x, y1 + 0.09, z + 0.03]} r={0.003} m={M.ink} seg={4} />
      <Cyl r={0.008} h={0.03} seg={8} m={M.brass} position={[x, y1 + 0.095, z + 0.02]} rotation-x={Math.PI / 2} />
      <Cyl r={0.018} h={w + 0.06} seg={14} m={M.zitan} position={[x, y0, z + 0.04]} rotation-z={Math.PI / 2} />
      {[-1, 1].map((s) => <Cyl key={s} r={0.024} h={0.04} seg={14} m={M.ivory} position={[x + s * (w / 2 + 0.05), y0, z + 0.04]} rotation-z={Math.PI / 2} />)}
    </group>
  );
  return (
    <group>
      {/* 大展宏圖: the plaque in a carved frame, leaning out a little from the wall as plaques hang */}
      <group position={[HX, 3.66, z + 0.1]} rotation-x={0.07}>
        <mesh>
          <planeGeometry args={[2.2, 0.7]} />
          <meshStandardMaterial map={tex.plaque} roughness={0.85} />
        </mesh>
        {[-1, 1].map((s) => (
          <group key={s}>
            <Box s={[2.4, 0.1, 0.07]} m={M.hua} position={[0, s * 0.4, 0]} />
            <Box s={[0.1, 0.9, 0.07]} m={M.hua} position={[s * 1.15, 0, 0]} />
            <Box s={[2.22, 0.012, 0.075]} m={M.gold} position={[0, s * 0.354, 0]} />
            <Box s={[0.12, 0.12, 0.08]} m={M.brass} position={[s * 1.15, 0.4, 0.002]} />
            <Box s={[0.12, 0.12, 0.08]} m={M.brass} position={[s * 1.15, -0.4, 0.002]} />
          </group>
        ))}
        <Box s={[2.3, 0.82, 0.02]} m={M.zitan} position-z={-0.03} />
      </group>

      {/* the 中堂: the landscape, the couplet either side (上聯 at the right) */}
      <mesh position={[HX, 2.13, z + 0.03]}>
        <planeGeometry args={[0.86, 2.15]} />
        <meshStandardMaterial map={tex.shanshui} roughness={0.85} />
      </mesh>
      {mount(HX, 0.86, 1.055, 3.205)}
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position={[HX + s * 0.8, 2.12, z + 0.03]}>
            <planeGeometry args={[0.34, 2.38]} />
            <meshStandardMaterial map={s > 0 ? tex.right : tex.left} roughness={0.7} />
          </mesh>
          {mount(HX + s * 0.8, 0.34, 0.93, 3.31)}
        </group>
      ))}

      {/* the long table (翹頭案): everted flanges, pierced aprons with spandrels, end panels of fret, runners */}
      <group position={[HX, 0, TABLE_Z]}>
        <Box s={[2.5, 0.06, 0.48]} m={M.hua} position-y={TABLE_H - 0.03} />
        <Rod a={[-1.25, TABLE_H - 0.058, 0.238]} b={[1.25, TABLE_H - 0.058, 0.238]} r={0.007} m={M.hua} seg={6} />
        {[-1, 1].map((s) => <mesh key={s} geometry={GEO.flange} material={M.hua} position={[s * 1.25, TABLE_H, 0]} scale-x={s} />)}
        <Box s={[2.42, 0.03, 0.44]} m={M.huaDark} position-y={TABLE_H - 0.075} />
        <mesh material={mats.apron} position={[0, TABLE_H - 0.15, 0.226]}>
          <planeGeometry args={[1.94, 0.13]} />
        </mesh>
        {[-1, 1].map((sx) => (
          <group key={sx} position-x={sx * 1.0}>
            {[-1, 1].map((sz) => <Box key={sz} s={[0.06, TABLE_H - 0.09, 0.06]} m={M.hua} position={[0, (TABLE_H - 0.09) / 2, sz * 0.19]} rotation-z={sx * 0.02} />)}
            <mesh position={[0, 0.5, 0]} rotation-y={Math.PI / 2}>
              <planeGeometry args={[0.34, 0.6]} />
              <meshStandardMaterial map={tex.side} alphaTest={0.5} roughness={0.5} side={THREE.DoubleSide} />
            </mesh>
            <Box s={[0.07, 0.05, 0.48]} m={M.hua} position-y={0.025} />
            <mesh position={[-sx * 0.13, TABLE_H - 0.315, 0.226]} scale-x={-sx}>
              <planeGeometry args={[0.2, 0.2]} />
              <meshStandardMaterial map={tex.spandrel} alphaTest={0.5} roughness={0.5} side={THREE.DoubleSide} />
            </mesh>
          </group>
        ))}
        {/* on it, in pairs: meiping on stands at the ends, the cased books, small celadon jars; a scholar's rock in the
            middle on its carved stand */}
        <group position-y={TABLE_H}>
          {[-1, 1].map((s) => (
            <group key={s}>
              <Cyl r={0.075} r2={0.085} h={0.035} seg={16} m={M.zitan} position={[s * 1.0, 0.0175, 0]} />
              <mesh geometry={GEO.meiping} material={mats.bw} position={[s * 1.0, 0.035, 0]} scale={1.2} />
              <mesh geometry={GEO.vase} material={M.celadon} position={[s * 0.27, 0, 0.02]} scale={0.5} />
            </group>
          ))}
          <Cyl r={0.12} r2={0.13} h={0.045} seg={10} m={M.zitan} position-y={0.022} />
          <mesh geometry={GEO.rock} material={M.rock} position-y={0.24} scale={0.17} />
        </group>
      </group>

      {/* the writing desk on the hall's axis, the pair of 太師椅 flanking it */}
      <StudyDesk mats={mats} spandrel={tex.spandrel} />

      {/* the 博古架 at either end, mirrored */}
      {[-1, 1].map((s) => <Shelf key={s} mats={mats} position={[HX + s * SHELF_DX, 0, z]} scale-x={-s} />)}
      <instancedMesh ref={fillCases} args={[undefined, CASE_MAT, HALL_CASES.length]} frustumCulled={false}>
        <boxGeometry />
      </instancedMesh>
      <instancedMesh ref={fillClasps} args={[undefined, M.ivory, HALL_CASES.length * 2]} frustumCulled={false}>
        <boxGeometry />
      </instancedMesh>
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
  const { hot, bind } = useHotspot("languages"), halo = useRef();
  useFrame((_, dt) => {
    spin.current.rotation.y += Math.min(dt, 0.05) * 0.2;
    easeTo(halo.current.material, hot.current ? 0.5 : 0, dt);
  });
  const Y0 = 1.15, RO = 0.72, RI = 0.62;
  return (
    <group position={[G.x, 0, G.z]} {...bind}>
      <sprite ref={halo} position-y={Y0} scale={2.2} raycast={() => null}>
        <spriteMaterial map={GLOW} transparent opacity={0} depthWrite={false} blending={THREE.AdditiveBlending} />
      </sprite>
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
      [...s.tag].forEach((c, k) => brushChar(g, c, w - 90, sy + sh + 90 + k * 76, 64, "#1d1714", 130 + i * 9 + k, { dry: 0.4, bleed: 0.7 }));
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

// ---- the Teochew gongfu tea set (潮州工夫茶), brewing on a loop ----
// The set is built life size in its own frame (x along the table, z toward the guest, y up from the table top) and
// shown at 2.4 times life size so it reads from across the hall. The brewer sits on the -z side: the towel, the pot on its
// saucer and the cup tray in one line from them; the tea wash to their left (+x), the pot wash and the stove to their
// right. Every vessel is turned from a measured profile (see GEO); spouts and handles are tapered tubes.
const K = 2.4, TEA_H = 0.4;
const STOVE_AT = [-0.36, -0.02], STOVE_H = 0.188, MAT_AT = [-0.2, -0.17]; // the kettle sits on the lugs: tile, stove, lug
const POT_AT = [0, -0.1], SAUCER_H = 0.009, POT_H = 0.0549;
const TRAY_AT = [0, 0.08], TRAY_H = 0.012, CUP_H = 0.029;
const CUP_AT = [[0, 0.045], [-0.038, 0.107], [0.038, 0.107]]; // the 品 triangle
const TOWEL_AT = [0, -0.215], LIDREST_AT = [0.12, -0.17];
const WASH_AT = [0.27, 0.04], POTWASH_AT = [-0.18, 0.1], CADDY_AT = [0.3, -0.17], PAPER_AT = [0.18, -0.1], FAN_AT = [-0.46, 0.16]; // the fan rests along the table's front edge, in front of the stove, quill end left
// spouts and handles, each in its own vessel's frame (spout along +x): centre lines and their radius from root to tip
const POT_SPOUT = [[0.03, 0.018, 0], [0.0537, 0.034, 0], [0.0653, 0.0517, 0], [0.0714, 0.0592, 0]];
const POT_HANDLE = [[-0.0354, 0.0401, 0], [-0.0578, 0.0462, 0], [-0.0666, 0.0286, 0], [-0.0578, 0.0122, 0], [-0.0367, 0.0116, 0]];
const KET_SPOUT = [[0.045, 0.016, 0], [0.0764, 0.0335, 0], [0.0952, 0.0569, 0], [0.1061, 0.0686, 0]];
const KET_TIP = [0.1061, 0.0686], POT_TIP = [0.0714, 0.0592];
const TEA_GEO = {
  potSpout: taperTube(POT_SPOUT, (u) => (1.45 - 0.72 * u + 0.12 * u * u) * 0.0068),
  potHandle: taperTube(POT_HANDLE, (u) => (0.82 - 0.12 * Math.sin(Math.PI * u)) * 0.0068, 24, 10),
  ketSpout: taperTube(KET_SPOUT, (u) => (1.55 - 0.8 * u + 0.12 * u * u) * 0.0078),
  potLip: tipFrame(POT_SPOUT),
  ketLip: tipFrame(KET_SPOUT),
  // the stove's fire door: an arch, and the raised frame round it
  door: (() => {
    const s = new THREE.Shape();
    s.moveTo(-0.024, 0);
    s.lineTo(0.024, 0);
    s.lineTo(0.024, 0.032);
    s.absarc(0, 0.032, 0.024, 0, Math.PI, false);
    s.closePath();
    return new THREE.ShapeGeometry(s, 16);
  })(),
  doorFrame: (() => {
    const pts = [[-0.026, 0, 0], [-0.026, 0.032, 0]];
    for (let i = 1; i < 12; i++) pts.push([-0.026 * Math.cos((i / 12) * Math.PI), 0.032 + 0.026 * Math.sin((i / 12) * Math.PI), 0]);
    pts.push([0.026, 0.032, 0], [0.026, 0, 0]);
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 40, 0.0025, 6, false);
  })(),
};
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
    const rest = [LIDREST_AT[0], 0.0085, LIDREST_AT[1]];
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

// the small parts many of: olive-pit charcoal in the fire bowl and the door, rolled leaves on the paper, the fan's
// feathers; each one instanced mesh, placed once
const PITS = [];
for (let i = 0; i < 22; i++) {
  const a = i * 2.39, rr = Math.sqrt((i + 0.5) / 22) * 0.038;
  PITS.push([Math.cos(a) * rr, 0.132 + rand(i) * 0.012 + (i > 15 ? 0.008 : 0), Math.sin(a) * rr, rand(i + 7) * 6, rand(i + 9) * 0.8]);
}
for (const [x, y] of [[-0.012, 0.038], [0.004, 0.037], [0.016, 0.039], [-0.004, 0.046], [0.01, 0.048]]) PITS.push([x, y, 0.06, rand(x * 100) * 6, 0.3]);
function fillPits(mesh) {
  if (!mesh) return;
  PITS.forEach(([x, y, z, ry, rz], i) => mesh.setMatrixAt(i, _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(0, ry, rz)), _s.set(1, 1, 1))));
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
}
const ROLLS_N = 24;
function fillLeafRolls(mesh) {
  if (!mesh) return;
  for (let i = 0; i < ROLLS_N; i++) {
    const k = i * 3.1 + 50;
    mesh.setMatrixAt(i, _m.compose(_p.set((rand(k) - 0.5) * 0.07, 0.0035 + rand(k + 1) * 0.003, (rand(k + 2) - 0.5) * 0.016), _q.setFromEuler(_e.set(rand(k + 3) * 6, (rand(k + 4) - 0.5) * 1.2, 0)), _s.set(0.8 + rand(k + 5) * 0.5, 1, 1)));
  }
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
}
function fillFeathers(mesh) {
  if (!mesh) return;
  for (let i = 0; i < 11; i++) {
    const a = (i / 10 - 0.5) * 1.5;
    mesh.setMatrixAt(i, _m.compose(_p.set(-Math.sin(a) * 0.066, 0.088 + Math.cos(a) * 0.066, (i % 2) * 0.0006), _q.setFromEuler(_e.set(0, 0, a)), _s.set(0.032, 0.13, 1)));
  }
  mesh.instanceMatrix.needsUpdate = true;
  mesh.computeBoundingSphere();
}
// the pierced plate of the tray and saucer: the glaze (a blue ring at the rim) and the holes (concentric rings)
function plateGlaze() {
  return paint(256, 256, (g, w) => {
    g.fillStyle = "#f1efe8";
    g.fillRect(0, 0, w, w);
    g.strokeStyle = "rgba(34,62,128,0.85)";
    for (const [r, lw] of [[122, 5], [112, 1.5], [22, 2]]) {
      g.lineWidth = lw;
      g.beginPath();
      g.arc(w / 2, w / 2, r, 0, 7);
      g.stroke();
    }
  });
}
function plateHoles() {
  return paint(256, 256, (g, w) => {
    g.fillStyle = "#fff";
    g.fillRect(0, 0, w, w);
    g.fillStyle = "#000";
    for (const [r, n] of [[0, 1], [32, 8], [56, 14], [80, 20], [102, 26]]) {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + r * 0.01;
        g.beginPath();
        g.arc(w / 2 + Math.cos(a) * r, w / 2 + Math.sin(a) * r, 4.2, 0, 7);
        g.fill();
      }
    }
  });
}
// split bamboo lashed round the kettle's grip and the fan's handle: bands of binding along the cane
function bambooBind() {
  return paint(64, 256, (g, w, h) => {
    g.fillStyle = "#b8975a";
    g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 16) {
      g.fillStyle = "#7c5c2c";
      g.fillRect(0, y, w, 3);
      g.fillStyle = "rgba(255,240,200,0.25)";
      g.fillRect(0, y + 4, w, 2);
    }
  });
}
// a feather: the vane in two halves of grey-white barbs either side of the quill
function featherTexture() {
  return paint(64, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.save();
    g.beginPath();
    g.moveTo(w / 2, h - 6);
    g.bezierCurveTo(w * 0.02, h * 0.7, w * 0.04, h * 0.15, w / 2, 2);
    g.bezierCurveTo(w * 0.96, h * 0.15, w * 0.98, h * 0.7, w / 2, h - 6);
    g.clip();
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, "#c9c2b4");
    gr.addColorStop(1, "#8f877a");
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "rgba(60,54,46,0.35)";
    g.lineWidth = 1;
    for (let y = 8; y < h; y += 5) {
      g.beginPath();
      g.moveTo(0, y + 10);
      g.lineTo(w / 2, y);
      g.lineTo(w, y + 10);
      g.stroke();
    }
    g.restore();
    g.strokeStyle = "#efe9dc";
    g.lineWidth = 2.5;
    g.beginPath();
    g.moveTo(w / 2, h);
    g.lineTo(w / 2, 4);
    g.stroke();
  });
}
// the caddy's label: red paper, the tea's name, 單叢
function caddyLabel() {
  return paint(128, 160, (g, w, h) => {
    g.fillStyle = "#a8322a";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "rgba(240,210,150,0.7)";
    g.lineWidth = 3;
    g.strokeRect(8, 8, w - 16, h - 16);
    g.fillStyle = "#1a1210";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = `52px ${KAI}`;
    g.fillText("單", w / 2, h * 0.33);
    g.fillText("叢", w / 2, h * 0.7);
  });
}

function TeaSet() {
  const p = useRef({ cups: [[], [], []], steam: [], levels: [0, 0, 0], tint: [0, 0, 0], last: 0, key: "" });
  const pour = useRef({ h: null, drop: -1 }); // the pour's sound loop, and the last drop that plinked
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
  const mats = useMemo(
    () => ({
      apron: new THREE.MeshStandardMaterial({ map: huiBand(1024, 64, "#4a2016"), alphaTest: 0.5, roughness: 0.45, side: THREE.DoubleSide }),
      cushion: new THREE.MeshStandardMaterial({ map: cushionTexture(), roughness: 0.85 }),
      paper: new THREE.MeshStandardMaterial({ map: paint(256, 96, (g, w, h) => ricePaper(g, 0, 0, w, h, "#f1e8d2", 31)), roughness: 0.9, side: THREE.DoubleSide }),
      plate: new THREE.MeshStandardMaterial({ map: plateGlaze(), alphaMap: plateHoles(), alphaTest: 0.5, roughness: 0.15, side: THREE.DoubleSide }),
      bamboo: new THREE.MeshStandardMaterial({ map: bambooBind(), roughness: 0.6 }),
      feather: new THREE.MeshStandardMaterial({ map: featherTexture(), alphaTest: 0.4, roughness: 0.9, side: THREE.DoubleSide }),
      label: caddyLabel(),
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
    r.fan.rotation.set(lerp(-Math.PI / 2, -0.2, fan), Math.sin(T0 * 11) * 0.5 * fan, lerp(-1.45, 0, fan)); // flat, feathers toward the pot wash, clear of the tile and the table edge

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
    // and the sound of it: water into clay and porcelain, brighter and fuller the higher it falls; a drop's plink
    const flow = Math.max(KP.pour, PP.pour), here = onAbout(), POUR = pour.current;
    if (flow > 0.03 && here && !POUR.h) POUR.h = SFX.loop("pour", { gain: 0.0001 });
    if (POUR.h) {
      const fall = KP.pour >= PP.pour ? KP.y + ky - KP.ty : PP.tipY - PP.ty;
      POUR.h.gain(flow * (0.035 + Math.min(0.07, Math.max(0, fall) * 0.25)), 0.05);
      POUR.h.rate(0.75 + Math.min(0.6, Math.max(0, fall) * 1.5), 0.1);
      if (flow < 0.02 || !here) { POUR.h.stop(0.12); POUR.h = null; }
    }
    if (drop.visible && here) {
      const n = Math.floor((t * 1000) / 320);
      if (n !== POUR.drop) { POUR.drop = n; SFX.play("drip"); }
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
      const y = 0.0065 + lv * 0.0205;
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
    const capOff = ss(5.6, 5.9, t) - ss(7.7, 8, t);
    r.caddyLid.position.set(CADDY_AT[0] - capOff * 0.07, 0.08 * (1 - capOff) + 4 * capOff * (1 - capOff) * 0.02, CADDY_AT[1]);
    // the leaves in the pot's mouth once they are in; the water the rolls and the scald drain into the tray
    r.potLeaves.visible = t > 22.4;
    const drained = clamp(0.35 * ss(14.5, 20, t) + 0.65 * ss(27.5, 37, t), 0, 1);
    r.trayWater.position.y = 0.0045 + 0.0055 * drained;
    liquor(0.03 + 0.2 * ss(27.5, 30, t), r.trayWater.material.color);

    // steam: off the kettle once it is near the boil, off the served cups while they are warm
    const ketSteam = ss(2.5, 5, t) * (1 - KP.pour) * (KP.tilt < 0.05 ? 1 : 0.3);
    // at the full boil the kettle's lid chatters
    r.ketLid.position.y = ketSteam > 0.8 && KP.y > STOVE_H - 0.01 ? Math.abs(Math.sin(T0 * 29)) * 0.0014 : 0;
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

  return (
    <group position={[TEA.x, 0, TEA.z]}>
      {/* the low tea table: a thick top over a recessed waist, a pierced key-fret apron, horse-hoof feet turned in */}
      <Box s={[2.3, 0.05, 1.1]} m={M.hua} position-y={TEA_H - 0.025} />
      <Box s={[2.24, 0.03, 1.04]} m={M.zitan} position-y={TEA_H - 0.065} />
      {[-1, 1].map((s) => (
        <mesh key={s} material={mats.apron} position={[0, TEA_H - 0.12, s * 0.505]}>
          <planeGeometry args={[2.06, 0.08]} />
        </mesh>
      ))}
      {[-1, 1].map((sx) =>
        [-1, 1].map((sz) => (
          <group key={sx + "," + sz} position={[sx * 1.08, 0, sz * 0.48]}>
            <Box s={[0.07, TEA_H - 0.08, 0.07]} m={M.hua} position-y={(TEA_H - 0.08) / 2 + 0.02} />
            <Box s={[0.085, 0.035, 0.085]} m={M.hua} position={[-sx * 0.012, 0.018, -sz * 0.012]} />
          </group>
        ))
      )}
      {/* the brewer's silk cushion behind */}
      <mesh material={mats.cushion} position={[0, 0.06, -1.0]}>
        <boxGeometry args={[0.6, 0.1, 0.5]} />
      </mesh>

      <group position-y={TEA_H} scale={K}>
        {/* the red clay stove (紅泥小火爐) on its tile: incised bands, the arched fire door toward the fan with the
            charcoal glowing through it, vent holes round the foot, three lugs on the rim for the kettle */}
        <group position={[STOVE_AT[0], 0, STOVE_AT[1]]}>
          <Box s={[0.17, 0.01, 0.17]} m={M.tile} position-y={0.005} />
          <group position-y={0.01}>
            <mesh geometry={GEO.stove} material={M.stove} />
            {[[0.026, 0.0652], [0.148, 0.0642]].map(([y, rr]) => (
              <mesh key={y} material={M.stoveDark} position-y={y} rotation-x={Math.PI / 2}>
                <torusGeometry args={[rr, 0.0012, 4, 48]} />
              </mesh>
            ))}
            <group position={[0, 0.034, 0.0614]}>
              <mesh geometry={TEA_GEO.door} material={M.inkPool} />
              <mesh geometry={TEA_GEO.doorFrame} material={M.stove} />
            </group>
            {[-1.1, -0.7, 0.7, 1.1].map((a) => (
              <mesh key={a} material={M.inkPool} position={[Math.sin(a) * 0.0662, 0.022, Math.cos(a) * 0.0662]} rotation-y={a}>
                <circleGeometry args={[0.0038, 10]} />
              </mesh>
            ))}
            {[0, 1, 2].map((k) => {
              const a = (k / 3) * Math.PI * 2 + 0.5;
              return <Box key={k} s={[0.014, 0.012, 0.016]} m={M.stove} position={[Math.cos(a) * 0.058, 0.178, Math.sin(a) * 0.058]} rotation-y={-a} />;
            })}
            <mesh ref={set("ember")} material={M.ember} position-y={0.134} rotation-x={-Math.PI / 2}>
              <circleGeometry args={[0.046, 24]} />
            </mesh>
            <instancedMesh ref={fillPits} args={[GEO.pit, M.ember, PITS.length]} frustumCulled={false} />
          </group>
          {/* the little door, leaning by the stove's foot */}
          <group position={[0.07, 0, 0.05]} rotation={[0, 0.8, 0]}>
            <Box s={[0.05, 0.045, 0.004]} m={M.stove} position={[0, 0.022, 0]} rotation-x={-0.18} />
            <mesh material={M.stoveDark} position={[0, 0.026, 0.005]}>
              <sphereGeometry args={[0.004, 8, 6]} />
            </mesh>
          </group>
          <pointLight ref={set("fire")} position={[0, 0.32, 0.3]} intensity={0.5} distance={2.4} color="#ff8a3c" />
        </group>
        {/* the kettle's cane mat, the brass fire chopsticks joined by a ring */}
        <Cyl r={0.06} h={0.004} m={M.cane} position={[MAT_AT[0], 0.002, MAT_AT[1]]} />
        <mesh material={M.huaDark} position={[MAT_AT[0], 0.003, MAT_AT[1]]} rotation-x={Math.PI / 2}>
          <torusGeometry args={[0.06, 0.0022, 4, 40]} />
        </mesh>
        {[0, 0.012].map((d) => <Rod key={d} a={[-0.25 + d, 0.004, -0.2]} b={[-0.42 + d, 0.004, -0.14]} r={0.0022} m={M.brass} seg={6} />)}
        <mesh material={M.brass} position={[-0.244, 0.004, -0.2]} rotation-x={Math.PI / 2}>
          <torusGeometry args={[0.008, 0.0015, 6, 14]} />
        </mesh>

        {/* the sand kettle (砂銚): its belly, the lid that rattles at the boil, the tapered spout with its lip, the
            side handle: a clay stub, a grip bound in bamboo, a rounded cap */}
        <group ref={set("kettle")}>
          <mesh geometry={GEO.kettle} material={M.kettleIn} />
          <group ref={set("ketLid")}>
            <mesh geometry={GEO.kettleLid} material={M.kettle} />
          </group>
          <mesh geometry={TEA_GEO.ketSpout} material={M.kettleIn} />
          <mesh material={M.kettle} position={KET_SPOUT[0]}>
            <sphereGeometry args={[0.0137, 12, 10]} />
          </mesh>
          <mesh material={M.kettle} position={TEA_GEO.ketLip.pos} quaternion={TEA_GEO.ketLip.q}>
            <torusGeometry args={[0.0064, 0.0014, 6, 18]} />
          </mesh>
          <Cyl r={0.0121} h={0.01} seg={16} m={M.kettle} position={[0, 0.0343, -0.056]} rotation-x={Math.PI / 2} />
          <Cyl r={0.0082} h={0.014} seg={12} m={M.kettle} position={[0, 0.034, -0.065]} rotation-x={Math.PI / 2} />
          <Cyl r={0.0094} h={0.047} seg={14} m={mats.bamboo} position={[0, 0.0328, -0.0905]} rotation-x={Math.PI / 2} />
          <mesh material={mats.bamboo} position={[0, 0.0312, -0.1139]}>
            <sphereGeometry args={[0.0095, 12, 10]} />
          </mesh>
        </group>
        <mesh ref={set("ketJet")} material={M.water} visible={false}>
          <cylinderGeometry args={[1, 1, 1, 8]} />
        </mesh>

        {/* the pot's saucer and the cup tray: rolled rims, pierced plates over the basins the water drains into */}
        <mesh geometry={GEO.tray} material={M.porcelainIn} position={[POT_AT[0], 0, POT_AT[1]]} scale={[0.72, 0.75, 0.72]} />
        <mesh material={mats.plate} position={[POT_AT[0], SAUCER_H, POT_AT[1]]} rotation-x={-Math.PI / 2}>
          <circleGeometry args={[0.0615, 40]} />
        </mesh>
        <mesh geometry={GEO.tray} material={M.porcelainIn} position={[TRAY_AT[0], 0, TRAY_AT[1]]} />
        <mesh ref={set("trayWater")} position={[TRAY_AT[0], 0.006, TRAY_AT[1]]} rotation-x={-Math.PI / 2}>
          <circleGeometry args={[0.078, 36]} />
          <meshStandardMaterial color="#d8c48a" roughness={0.05} transparent opacity={0.85} />
        </mesh>
        <mesh material={mats.plate} position={[TRAY_AT[0], TRAY_H, TRAY_AT[1]]} rotation-x={-Math.PI / 2}>
          <circleGeometry args={[0.0855, 48]} />
        </mesh>
        {/* the folded towel, its indigo stripes; the lid rest */}
        <group position={[TOWEL_AT[0], 0, TOWEL_AT[1]]}>
          {[0, 1, 2].map((i) => <Box key={i} s={[0.09 - i * 0.002, 0.0034, 0.058 - i * 0.003]} m={M.towel} position={[i * 0.001, 0.0018 + i * 0.0035, i % 2 ? 0.002 : -0.002]} />)}
          {[0, 1].map((i) => <Cyl key={i} r={0.0019} h={0.087} seg={8} m={M.towel} position={[0.001, 0.0036 + i * 0.0035, i ? 0.028 : -0.03]} rotation-z={Math.PI / 2} />)}
          {[-1, 1].map((s) => <Box key={s} s={[0.004, 0.0008, 0.05]} m={M.blueWhite} position={[s * 0.034, 0.0094, 0]} />)}
        </group>
        <mesh geometry={GEO.lidRest} material={M.porcelain} position={[LIDREST_AT[0], 0, LIDREST_AT[1]]} />
        {/* the tea wash (茶洗) and the pot wash, blue lines at the lip and belly, water standing in the wash */}
        {[[WASH_AT, 1], [POTWASH_AT, 0.72]].map(([at, k]) => (
          <group key={k} position={[at[0], 0, at[1]]} scale={k}>
            <mesh geometry={GEO.bowl} material={M.porcelainIn} />
            <mesh material={M.blueWhite} position-y={0.0625} rotation-x={Math.PI / 2}>
              <torusGeometry args={[0.083, 0.0016, 4, 48]} />
            </mesh>
            <mesh material={M.blueWhite} position-y={0.026} rotation-x={Math.PI / 2}>
              <torusGeometry args={[0.0712, 0.0012, 4, 48]} />
            </mesh>
            <mesh material={M.water} position-y={0.03} rotation-x={-Math.PI / 2}>
              <circleGeometry args={[0.066, 28]} />
            </mesh>
          </group>
        ))}

        {/* the pot (孟臣罐): turned body with its gallery, the curved spout with a boss at the root and a lip at the
            tip, the C handle with its bosses and thumb rest; the leaves show in the mouth once they are in */}
        <group ref={set("pot")}>
          <group ref={set("potTilt")}>
            <mesh geometry={GEO.pot} material={M.zhuniIn} />
            <mesh geometry={TEA_GEO.potSpout} material={M.zhuniIn} />
            <mesh material={M.zhuni} position={POT_SPOUT[0]}>
              <sphereGeometry args={[0.0108, 12, 10]} />
            </mesh>
            <mesh material={M.zhuni} position={TEA_GEO.potLip.pos} quaternion={TEA_GEO.potLip.q}>
              <torusGeometry args={[0.0054, 0.0011, 6, 16]} />
            </mesh>
            <mesh geometry={TEA_GEO.potHandle} material={M.zhuni} />
            {[[POT_HANDLE[0], 0.0065], [POT_HANDLE[4], 0.0061], [[-0.0592, 0.0486, 0], 0.0037]].map(([at, rr], i) => (
              <mesh key={i} material={M.zhuni} position={at}>
                <sphereGeometry args={[rr, 10, 8]} />
              </mesh>
            ))}
            <mesh ref={set("potLeaves")} material={M.teaLeaf} position-y={0.044} rotation-x={-Math.PI / 2} visible={false}>
              <circleGeometry args={[0.023, 20]} />
            </mesh>
          </group>
        </group>
        <group ref={set("lid")}>
          <group ref={set("lidTilt")}>
            <mesh geometry={GEO.potLid} material={M.zhuni} />
            <mesh material={M.inkPool} position={[0.016, 0.0072, 0.006]} rotation-x={-Math.PI / 2 + 0.25}>
              <circleGeometry args={[0.0011, 8]} />
            </mesh>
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

        {/* the three eggshell cups (若琛杯), each with a blue mark so its roll shows, and its liquor */}
        {[0, 1, 2].map((i) => (
          <group key={i} ref={set("cups", i, 0)}>
            <group ref={set("cups", i, 1)}>
              <group ref={set("cups", i, 2)}>
                <mesh geometry={GEO.cup} material={M.cup} />
                <mesh material={M.blueWhite} position={[0, 0.019, 0.0252]}>
                  <circleGeometry args={[0.0026, 10]} />
                </mesh>
                <mesh ref={set("cups", i, 3)} rotation-x={-Math.PI / 2} visible={false}>
                  <circleGeometry args={[1, 24]} />
                  <meshStandardMaterial color="#e4ba5c" roughness={0.08} />
                </mesh>
              </group>
            </group>
          </group>
        ))}

        {/* the pewter caddy with its red 單叢 label and its cap */}
        <group ref={set("caddy")}>
          <mesh geometry={GEO.caddy} material={M.pewter} />
          <mesh position-y={0.036}>
            <cylinderGeometry args={[0.0314, 0.0314, 0.04, 16, 1, true, -0.5, 1.0]} />
            <meshStandardMaterial map={mats.label} roughness={0.8} />
          </mesh>
          {[0.006, 0.066].map((y) => (
            <mesh key={y} material={M.pewter} position-y={y} rotation-x={Math.PI / 2}>
              <torusGeometry args={[0.031, 0.0012, 4, 32]} />
            </mesh>
          ))}
        </group>
        <group ref={set("caddyLid")}>
          <mesh geometry={GEO.caddyLid} material={M.pewter} />
        </group>
        {/* the tea paper, folded into a shallow V, and the rolled leaves on it */}
        <group ref={set("paper")}>
          {[-1, 1].map((sg) => (
            <mesh key={sg} material={mats.paper} position={[0, 0.0175 * Math.sin(0.32), sg * 0.0175 * Math.cos(0.32)]} rotation-x={-Math.PI / 2 - sg * 0.32}>
              <planeGeometry args={[0.1, 0.035]} />
            </mesh>
          ))}
          <group ref={set("leaves")}>
            <instancedMesh ref={fillLeafRolls} args={[GEO.leafRoll, M.teaLeaf, ROLLS_N]} frustumCulled={false} />
          </group>
        </group>
        {/* the feather fan: a bamboo grip, a red silk binding, eleven feathers splayed from the quill ends */}
        <group ref={set("fan")}>
          <Cyl r={0.0045} h={0.085} seg={10} m={mats.bamboo} position-y={0.0425} />
          <Cyl r={0.0058} h={0.01} seg={10} m={M.tassel} position-y={0.086} />
          <instancedMesh ref={fillFeathers} args={[undefined, mats.feather, 11]} frustumCulled={false}>
            <planeGeometry />
          </instancedMesh>
        </group>
        {/* steam */}
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <sprite key={i} ref={set("steam", i)} visible={false}>
            <spriteMaterial map={steamTex} transparent depthWrite={false} opacity={0} />
          </sprite>
        ))}
        {/* the step plaque: a small table screen naming the step in hand */}
        <group position={[0.43, 0, -0.19]} rotation-y={-0.15}>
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
  // the calligraphy is painted into the room's textures as it mounts, so the brush must be loaded first
  use(calligraphyFonts());
  return (
    <group>
      <Room />
      <Ceiling />
      <Lanterns />
      <Hall />
      <PaintingTable />
      <CurioShelf />
      <Armillary />
      <FoldingScreen />
      <TeaSet />
      <Bamboo position={[-1.0, 0, -10.9]} />
      {/* the back-left corner: a tall celadon vase of rolled paintings */}
      <group position={[-21.35, 0, -10.5]}>
        <mesh geometry={GEO.floorVase} material={M.celadonIn} />
        {[[0.06, 0.03, 0.9], [-0.05, 0.05, 0.85], [0.0, -0.06, 0.95], [-0.07, -0.03, 0.8], [0.08, -0.05, 0.88]].map(([x, z, h], i) => (
          <Rod key={i} a={[x * 0.6, 0.1, z * 0.6]} b={[x * 2.2, h, z * 2.2]} r={0.024} m={i % 2 ? M.paper : col("#c9b37c", 0.8)} seg={10} />
        ))}
      </group>
    </group>
  );
}
