"use client";

// The study room (書房, about), after a Qing hall: grey-green damask walls, dark red-brown hardwood, pierced
// fretwork and brass, palace lanterns, a carved 落地罩 round the back doorway. The back wall is laid out as a 中堂,
// strictly symmetric: the 大展鴻圖 plaque above, an ink landscape (山水) hanging in the middle, the long everted-flange table (翹頭案) below with its pairs of vases and cased books, and a 博古架 at
// each end. In front of it stands the writing desk with Eddy's own account tied up as a scroll, a 太師椅 either
// side (the story: click the desk and it unrolls); nearer the door the Teochew gongfu tea set brews a pot, slowly, on
// a loop; the painting table under the lattice window holds the method as a hand scroll; the curio shelf on the left
// wall hangs the tech stack as tablets; the bronze armillary sphere (Armillary.jsx) holds the works as stars (Dipper.jsx); the
// folding screen carries the spoken languages. The desk, the shelf and the sphere take the visitor's click. Every word
// on a tablet, flag or slip comes from aboutData; the tea follows the Chaozhou standard's fourteen steps.
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { ROOMS, STUDIO, DESK_SCROLL } from "@/lib/centre/world";
import { getCentre, setCentre } from "@/lib/centre/store";
import Armillary from "./Armillary";
import { Radio } from "./Players";
import { SFX } from "@/lib/sfx";
import { BAKE, LIVE } from "@/lib/centre/bake";
import { CASTS, lit, picture, finish } from "@/lib/centre/lit";
import { flow, spray, stand, steamMaterial, streamGeometry, streamMaterial, surfaceMaterial } from "@/lib/centre/liquid";
import { reflects, worn } from "@/lib/centre/worn";
import { block, grain, timber, turnedGrain } from "@/lib/centre/timber";
import { farView } from "@/lib/centre/far";
import { drawMirror, mirrored } from "@/lib/centre/mirror";
import { coals, flames, sparks } from "@/lib/centre/fire";
import { aboutData } from "@/components/about/aboutData";

const R = ROOMS.studio;
const WX = R.x0 + 0.175; // inner face of the left wall
const WZ = R.z0 + 0.175; // inner face of the back partition
const RX = R.x1 - 0.175; // inner face of the right partition
const FZ = R.z1 - 0.175; // inner face of the street sill
// the bio scroll on the writing desk: the head (stave) at the far side, opening toward the reader. The tie loosens and
// the head lifts off the roll (TIE s), then the roll comes forward (UNROLL s). R_CORE is a bare roller, R_FULL one with
// the whole scroll wound on it; WRAP is the wrapper silk (包首) at the head, all a rolled scroll shows
const TIE = 0.35, UNROLL = 1.3, R_CORE = 0.011, R_FULL = 0.034, WRAP = 0.018, STRAP = 0.08;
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

// cloth, drawn once: a plain weave for the book cases, a small figured silk for the scroll's wrapper (white: the material
// or the instance gives the colour)
const cloth = (n, draw, repeat) => {
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = c.height = n;
  draw(c.getContext("2d"), n);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(...repeat);
  t.anisotropy = 8;
  return t;
};
const weave = (x, y) => cloth(128, (g, n) => {
  const k = 8;
  for (let i = 0; i < n / k; i++) for (let j = 0; j < n / k; j++) {
    const v = ((i + j) % 2 ? 205 : 240) + rand(i * 31 + j) * 26 - 13;
    g.fillStyle = `rgb(${v},${v},${v})`;
    g.fillRect(i * k, j * k, k, k);
    g.fillStyle = "rgba(0,0,0,0.28)";
    if ((i + j) % 2) g.fillRect(i * k, j * k, k, 1.5); else g.fillRect(i * k, j * k, 1.5, k);
  }
}, [x, y]);
const damask = (x, y) => cloth(256, (g, n) => {
  g.fillStyle = "#dcdcdc";
  g.fillRect(0, 0, n, n);
  g.strokeStyle = "#ffffff";
  g.lineWidth = 9;
  // the lozenge and the flower in it
  g.beginPath(); g.moveTo(n / 2, 0); g.lineTo(n, n / 2); g.lineTo(n / 2, n); g.lineTo(0, n / 2); g.closePath(); g.stroke();
  g.fillStyle = "#ffffff";
  for (const [cx, cy] of [[n / 2, n / 2], [0, 0], [n, 0], [0, n], [n, n]]) for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; g.beginPath(); g.arc(cx + Math.cos(a) * 25, cy + Math.sin(a) * 25, 13, 0, 7); g.fill(); }
  for (let i = 0; i < n; i += 4) { g.fillStyle = "rgba(0,0,0,0.12)"; g.fillRect(0, i, n, 1.5); }
}, [x, y]);
// ---- shared materials: the whole room costs a few dozen ----
const S = (color, roughness = 0.7, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
const CACHE = {};
const col = (hex, r = 0.7) => (CACHE[hex + r] ??= S(hex, r));
// what has been handled for years: metal, glazes and polished stone, each with the room in it (lib/centre/worn.js)
const METAL = { print: 0.22, scratch: 0.3, grime: 0.35, bump: 0.5, env: 0.7 }, GLAZE = { print: 0.08, scratch: 0.05, grime: 0.05, bump: 0.25, env: 0.38 }, STONE = { print: 0.08, scratch: 0.2, grain: 0.25, grime: 0.25, bump: 0.8, env: 0.14 };
const aged = (color, roughness, metalness, marks) => worn(S(color, roughness, { metalness }), marks);
const M = {
  hua: timber("#c4a99c", 0.36), // hongmu (紅木), dark red-brown: the tables, chairs, shelves
  huaDark: timber("#8c736a", 0.4),
  zitan: timber("#56423b", 0.34, 0.03), // zitan (紫檀), near black: posts, frames, the lattice
  panel: timber("#ad9386", 0.3, 0.045), // the desk's top, a shade deeper than its frame and polished by sleeves
  brass: aged("#a8834a", 0.3, 0.92, METAL), // the hardware: plates, pulls, corner mounts
  brassFlat: reflects(S("#a8834a", 0.36, { metalness: 0.92 }), 0.6), // for boxes stretched to size, whose marks would stretch too
  bronze: aged("#8a673c", 0.32, 0.9, METAL),
  bronzeDark: aged("#5c4529", 0.42, 0.85, METAL),
  patina: S("#6b8a76", 0.6, { metalness: 0.2 }),
  celadon: aged("#9dbb9c", 0.16, 0, GLAZE),
  celadonIn: S("#a7c2a4", 0.22, { side: THREE.DoubleSide }),
  porcelain: aged("#efeae0", 0.14, 0, GLAZE),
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
  inkPool: reflects(S("#070707", 0.06), 0.22),
  duan: aged("#40333a", 0.5, 0, STONE), // Duan stone, purple-black
  duanWet: aged("#17131a", 0.2, 0, { ...STONE, env: 0.14 }), // where ink has been ground on it
  paper: S("#ece2c9", 0.9),
  shoushan: aged("#b9794a", 0.24, 0, GLAZE), // Shoushan soapstone, waxy: the seals
  gold: S("#b99a5a", 0.4, { metalness: 0.5 }),
  red: S("#a8352b", 0.5),
  cinnabar: S("#b8392b", 0.8),
  jade: aged("#93b192", 0.22, 0, GLAZE),
  ivory: aged("#e2d4b4", 0.4, 0, GLAZE),
  soil: S("#3a2a1e", 1),
  leaf: S("#4f7a46", 0.7, { side: THREE.DoubleSide }),
  leaf2: S("#6b9156", 0.7, { side: THREE.DoubleSide }),
  bamboo: S("#7a9354", 0.55),
  bambooShaft: aged("#b8955a", 0.42, 0, STONE),
  hair: S("#2a2522", 0.8),
  silkWrap: Object.assign(S("#b89a5c", 0.5), { map: damask(5, 4), bumpMap: damask(5, 4), bumpScale: 0.6 }), // the scroll's outer cloth
  towel: S("#d8cfb9", 1),
  cushion: S("#7a3029", 0.9),
  cane: S("#b59a64", 0.85),
  pewter: S("#a3a49d", 0.35, { metalness: 0.7 }),
  feather: S("#a99f8f", 0.9, { side: THREE.DoubleSide }),
  teaLeaf: S("#4b4a2c", 0.9),
  cupLeaf: S("#ffffff", 0.45, { side: THREE.DoubleSide }), // wet; each bit has its own colour
  tassel: S("#a32c26", 0.8),
  joss: S("#3a1a12", 0.9, { emissive: "#ff5a1a", emissiveIntensity: 1.6 }), // the incense stick's lit tip
  lacquerRed: aged("#6a1711", 0.18, 0, GLAZE), // cinnabar lacquer: the seal box
  lacquer: S("#151110", 0.25), // the qin's black lacquer
  water: surfaceMaterial("#7f9a8e", 0.7, "#a59c8d"), // standing in the washes, over their glaze
  // the olive-pit charcoal: fanning brings it up (its glow is set every frame from the fire's heat)
  ember: coals(new THREE.MeshStandardMaterial({ color: "#2a1a14", emissive: "#ff6a22", emissiveIntensity: 1, roughness: 0.9 })),
};

// what is glazed, burnished, polished or metal reflects a real room (an HDRI), each as much as it would
for (const [k, env] of Object.entries({ porcelain: 0.3, porcelainIn: 0.24, cup: 0.32, celadon: 0.3, celadonIn: 0.3, zhuni: 0.3, zhuniIn: 0.3, pewter: 0.45, brass: 0.5, bronze: 0.45, lacquer: 0.4, lacquerRed: 0.35, jade: 0.3, ink: 0.3 })) reflects(M[k], env);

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
  return finish(t);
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
// the masters' own writing, nearly all Dong Qichang's (董其昌), traced from rubbings: scripts/make-brush-font.py. Bundled, and
// named before any face of the system's, so the room reads the same on every machine
const BRUSH = '"House Brush", "House Boku", "House Kai", "Kaiti TC", "STKaiti", "KaiTi", serif';
const KAI = '"Kaiti TC", "Kaiti SC", "House Kai", "STKaiti", "KaiTi", "Songti TC", "Songti SC", serif';
// write text no wider than maxW, shrinking the type until it fits
function fitText(g, text, x, y, maxW, size, weight = 600, family = SANS) {
  let s = size;
  do g.font = `${weight} ${s}px ${family}`;
  while (g.measureText(text).width > maxW && --s > 8);
  g.fillText(text, x, y);
}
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
// the family seal: 林 in seal script, two trees side by side, each a stem with its boughs lifted and its roots let down,
// inside a cut frame. Drawn as a knife leaves it: the lines swell and thin, and their edges are chipped
let grove = null;
function groveSeal() {
  if (grove) return grove;
  const Q = 480, c = document.createElement("canvas"), g = c.getContext("2d");
  c.width = c.height = Q;
  g.scale(Q / 100, Q / 100);
  g.fillStyle = "#b3271e";
  let seed = 0;
  const wave = (u, k) => { const i = Math.floor(u), f = u - i, e = f * f * (3 - 2 * f); return rand(k + i) * (1 - e) + rand(k + i + 1) * e - 0.5; };
  // a cut line through points, `r` half its width
  const cut = (pts, r, straight) => {
    const k = (seed += 97), v = pts.map(([x, y]) => new THREE.Vector2(x, y)), curve = straight ? new THREE.LineCurve(...v) : new THREE.QuadraticBezierCurve(...v), n = Math.ceil(curve.getLength() * 4);
    for (let i = 0; i <= n; i++) {
      const p = curve.getPoint(i / n), at = i / 4;
      g.beginPath();
      g.arc(p.x + wave(at / 5, k) * 0.9, p.y + wave(at / 6, k + 31) * 0.9, r * (1 + wave(at / 3.2, k + 53) * 0.34 + wave(at / 0.9, k + 71) * 0.16), 0, 7);
      g.fill();
    }
  };
  const A = 5.5, B = 94.5;
  for (const [p, q] of [[[A, A], [B, A]], [[B, A], [B, B]], [[B, B], [A, B]], [[A, B], [A, A]]]) cut([p, q], 2.5, true);
  for (const x of [30.5, 69.5]) {
    cut([[x, 16], [x, 85]], 3, true);
    for (const d of [-1, 1]) {
      cut([[x + d * 14, 16.5], [x + d * 14.5, 35], [x, 39.5]], 2.9);
      cut([[x, 47.5], [x + d * 13, 49], [x + d * 14, 66]], 2.9);
      cut([[x + d * 14, 66], [x + d * 14, 84.5]], 2.9, true);
    }
  }
  // where the paste did not take
  g.globalCompositeOperation = "destination-out";
  for (let i = 0; i < 70; i++) { g.globalAlpha = 0.35 + rand(i + 5) * 0.5; g.beginPath(); g.arc(rand(i + 0.2) * 100, rand(i + 0.6) * 100, 0.15 + rand(i + 0.8) * 0.55, 0, 7); g.fill(); }
  return (grove = c);
}
// a cinnabar seal: white characters cut into red (白文), or red characters in a red frame (朱文); read right column
// first, top to bottom. The family name has its own (groveSeal)
function seal(g, x, y, w, h, chars, white = true) {
  g.save();
  g.translate(x, y);
  g.rotate((rand(chars.charCodeAt(0)) - 0.5) * 0.05);
  if (chars[0] === "林") {
    const a = Math.sqrt(w * h) * 1.08;
    g.drawImage(groveSeal(), -a / 2, -a / 2, a, a);
    g.restore();
    return;
  }
  const red = "#b0322a", n = chars.length, line = Math.max(2.5, Math.min(w, h) * 0.06);
  g.fillStyle = g.strokeStyle = red;
  g.beginPath();
  if (white) { g.roundRect(-w / 2, -h / 2, w, h, w * 0.05); g.fill(); }
  else { g.lineWidth = line; g.roundRect(-w / 2 + line / 2, -h / 2 + line / 2, w - line, h - line, w * 0.05); g.stroke(); }
  g.fillStyle = white ? "#f2e4cc" : red;
  g.textAlign = "center";
  g.textBaseline = "alphabetic";
  const cells = n === 1 ? [[0, 0]] : n === 2 ? [[0, -1], [0, 1]] : [[1, -1], [1, 1], [-1, -1], [-1, 1]], cols = n > 2 ? 2 : 1, rows = n > 1 ? 2 : 1;
  const iw = (w - line * 3.4) / cols, ih = (h - line * 3.4) / rows;
  [...chars].forEach((c, i) => {
    // each stretched to fill its share of the face, as a seal's characters are
    g.font = `700 100px ${KAI}`;
    const m = g.measureText(c), cw = m.actualBoundingBoxLeft + m.actualBoundingBoxRight, ch = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
    g.save();
    g.translate((cells[i][0] * iw) / 2, (cells[i][1] * ih) / 2);
    g.scale((iw * 0.92) / cw, (ih * 0.9) / ch);
    g.fillText(c, (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2, (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
    g.restore();
  });
  g.restore();
}

// one character, boldly brushed: the glyph filled and then stroked again in the same ink with a fine round pen, a little
// more ink than the rubbing kept but not so much that the counters close
function brushChar(g, ch, x, y, fs, ink, weight = 0.02) {
  g.save();
  g.font = `${fs}px ${BRUSH}`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = g.strokeStyle = ink;
  g.lineJoin = g.lineCap = "round";
  g.lineWidth = fs * weight;
  g.fillText(ch, x, y);
  g.strokeText(ch, x, y);
  g.restore();
}

// ---- the plaque: 大展鴻圖 on old paper in a carved frame, read right to left, the traditional 圖 ----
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
    // the pen's weight eases off as the character gets denser, so 圖 keeps its counters open
    const fs = 430, step = 492, right = w - 250, weight = [0.04, 0.045, 0.03, 0.02];
    ["大", "展", "鴻", "圖"].forEach((c, i) => brushChar(g, c, right - step / 2 - i * step + (rand(i) - 0.5) * 20, h / 2 + 8 + (rand(i + 4) - 0.5) * 28, fs, "#120e0b", weight[i]));
    // the leisure seal opens the piece at the right; the date and the name seals close it at the left
    seal(g, w - 120, 150, 66, 124, "長樂", false);
    g.fillStyle = "#1a1410";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = `58px ${BRUSH}`;
    "丙午冬月林書".split("").forEach((c, i) => g.fillText(c, 140, 110 + i * 64));
    seal(g, 140, 540, 88, 88, "林印");
    seal(g, 140, 650, 70, 70, "宏", false);
  });
}

// ---- the 中堂: an ink landscape (山水) on old silk, mounted with a tall heaven band and two 驚燕 ribbons ----
const INK = (a) => `rgba(24,24,22,${a})`;
// a range of peaks: the ridge is the highest of several pointed humps, roughened; filled in ink graded from the
// crest down into a band of blank mist, worked over with hemp-fibre texture strokes (披麻皴) and moss dots (苔點)
function range(g, x0, x1, base, peaks, seed, o = {}) {
  const { ink = 0.5, cun = 1, tint = null, mist = 90, dots = 1, wash = null } = o; // wash: colours from crest to foot, over what is behind
  const top = (x) => {
    let hh = 0;
    for (const [px, ph, half] of peaks) hh = Math.max(hh, ph * Math.pow(Math.max(0, 1 - Math.abs(x - px) / half), 1.25));
    if (hh < 24) return base - hh + mist * (1 - hh / 24); // where it runs out, its foot goes down into the mist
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
  if (wash) {
    const wg = g.createLinearGradient(0, hi, 0, base + mist);
    wash.forEach((c, i) => wg.addColorStop(i / (wash.length - 1), c));
    path();
    g.fillStyle = wg;
    g.fill();
  }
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
    const k = seed * 1000 + i, x = x0 + rand(k) * (x1 - x0), t = top(x);
    if (t > base) continue;
    const d = Math.pow(rand(k + 1), 1.6), y = t + d * (base + mist * 0.4 - t);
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
    if (rand(k) < 0.12 || top(x) > base - 4) continue;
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
// a small open pavilion, the middle of its floor at lx, ly
function pavilion(g, lx, ly) {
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
}
// a boat, a fisherman in it under a reed hat, his pole
function boat(g, bx, by) {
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
}
// a tree by its forks: `leaf(x, y, k)` is called at every twig's end
function tree(g, x, y, len, a, w, k, leaf) {
  const ex = x + Math.cos(a) * len, ey = y + Math.sin(a) * len;
  g.strokeStyle = INK(0.82);
  g.lineWidth = w;
  g.lineCap = "round";
  g.beginPath();
  g.moveTo(x, y);
  g.quadraticCurveTo((x + ex) / 2 + (rand(k) - 0.5) * len * 0.35, (y + ey) / 2, ex, ey);
  g.stroke();
  if (w < 1.6) return leaf?.(ex, ey, k);
  const n = 2 + (rand(k + 1) > 0.55 ? 1 : 0);
  for (let i = 0; i < n; i++) tree(g, ex, ey, len * (0.62 + rand(k + i + 2) * 0.2), a + (i - (n - 1) / 2) * 0.72 + (rand(k + i + 5) - 0.5) * 0.4, w * 0.62, k * 3 + i + 7, leaf);
}
// a thatched house: its gable end and long side, and what lies on the roof
function house(g, x, y, s, wall, roof) {
  g.fillStyle = wall;
  g.fillRect(x - 40 * s, y - 34 * s, 80 * s, 34 * s);
  g.fillStyle = INK(0.75);
  for (const dx of [-40, -14, 12, 38]) g.fillRect(x + dx * s, y - 34 * s, 2.4 * s, 34 * s);
  g.fillRect(x - 12 * s, y - 25 * s, 22 * s, 25 * s);
  g.beginPath();
  g.moveTo(x - 58 * s, y - 30 * s);
  g.quadraticCurveTo(x - 40 * s, y - 50 * s, x - 30 * s, y - 66 * s);
  g.lineTo(x + 32 * s, y - 66 * s);
  g.quadraticCurveTo(x + 42 * s, y - 50 * s, x + 58 * s, y - 30 * s);
  g.closePath();
  g.fillStyle = roof;
  g.fill();
  g.strokeStyle = INK(0.7);
  g.lineWidth = 2 * s;
  g.stroke();
}
function ripples(g, w, y0, n, x0, x1, ink = 0.14) {
  g.strokeStyle = INK(ink);
  g.lineWidth = 1.5;
  for (let i = 0; i < n; i++) {
    const y = y0 + i * 24, x = w * (x0 + rand(i + y0) * (x1 - x0));
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + 40, y - 3, x + 70 + rand(i + 3) * 60, y);
    g.stroke();
  }
}
// The paintings, no two alike: each has its title and paints itself on w by h of old silk
const SCENES = {
  // in ink: a gorge and its waterfall, a pavilion among pines, a fisherman below
  gorge: ["溪山清遠", (g, w) => {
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
    const lx = w * 0.2, ly = mid(w * 0.2) + 150;
    pavilion(g, lx, ly);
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
    boat(g, w * 0.64, 1560);
  }],
  // blue and green (青綠): azurite crests over malachite slopes, sheer as pillars, maples turned red, a bridge, wild geese
  green: ["青山紅樹", (g, w, h) => {
    const wash = (a) => [`rgba(38,92,122,${a})`, `rgba(52,120,112,${a * 0.92})`, `rgba(122,142,92,${a * 0.6})`, "rgba(206,176,118,0)"];
    const sun = g.createRadialGradient(w * 0.24, 250, 10, w * 0.24, 250, 62);
    sun.addColorStop(0, "rgba(186,62,38,0.85)");
    sun.addColorStop(0.92, "rgba(186,62,38,0.75)");
    sun.addColorStop(1, "rgba(186,62,38,0)");
    g.fillStyle = sun;
    g.fillRect(0, 150, w, 200);
    range(g, 0, w, 640, [[w * 0.5, 330, w * 0.09], [w * 0.62, 430, w * 0.1], [w * 0.75, 350, w * 0.08], [w * 0.9, 250, w * 0.12]], 31, { ink: 0.2, wash: wash(0.5), mist: 120, cun: 0.5, dots: 0.3 });
    range(g, 0, w, 980, [[w * 0.1, 470, w * 0.13], [w * 0.24, 560, w * 0.1], [w * 0.37, 400, w * 0.1], [w * 0.93, 420, w * 0.14]], 37, { ink: 0.34, wash: wash(0.86), mist: 130, cun: 0.8 });
    const cliff = range(g, w * 0.42, w, 1330, [[w * 0.66, 380, w * 0.14], [w * 0.8, 520, w * 0.13], [w * 0.96, 360, w * 0.14]], 41, { ink: 0.45, wash: wash(0.95), mist: 110, cun: 1 });
    // two threads of water down the cliff
    for (const [x, y0, y1] of [[w * 0.725, 1010, 1330], [w * 0.885, 1040, 1310]]) {
      g.strokeStyle = "rgba(240,232,208,0.9)";
      g.lineWidth = 9;
      g.beginPath();
      g.moveTo(x, y0);
      g.bezierCurveTo(x + 14, y0 + 90, x - 12, y0 + 180, x + 3, y1);
      g.stroke();
    }
    pavilion(g, w * 0.8, cliff(w * 0.8) + 14);
    // steps up to it, cut into the slope
    g.fillStyle = "rgba(238,226,192,0.85)";
    for (let i = 0; i < 26; i++) g.fillRect(w * 0.8 - 6 + Math.sin(i * 0.42) * 34, cliff(w * 0.8) + 26 + i * 13, 17 + i * 0.4, 4.5);
    const bank = range(g, 0, w * 0.6, 1590, [[w * 0.08, 260, w * 0.24], [w * 0.32, 170, w * 0.2]], 43, { ink: 0.5, wash: wash(1), mist: 70, cun: 1.2, dots: 1.4 });
    range(g, w * 0.6, w, 1720, [[w * 0.92, 210, w * 0.26]], 47, { ink: 0.5, wash: wash(1), mist: 50, cun: 1.2 });
    // a plank bridge between the banks, someone crossing with a staff
    g.strokeStyle = INK(0.8);
    g.lineWidth = 5;
    g.beginPath();
    g.moveTo(w * 0.47, 1575);
    g.quadraticCurveTo(w * 0.62, 1520, w * 0.77, 1640);
    g.stroke();
    g.lineWidth = 2.5;
    for (const u of [0.2, 0.4, 0.6, 0.8]) { const x = w * (0.47 + 0.3 * u), y = 1575 * (1 - u) ** 2 + 2 * 1520 * u * (1 - u) + 1640 * u * u; g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 56); g.stroke(); }
    g.fillStyle = "#e9dfc6";
    g.beginPath(); g.moveTo(w * 0.6 - 10, 1552); g.lineTo(w * 0.6 - 4, 1518); g.lineTo(w * 0.6 + 6, 1518); g.lineTo(w * 0.6 + 11, 1552); g.fill();
    g.fillStyle = INK(0.85);
    g.beginPath(); g.arc(w * 0.6 + 1, 1511, 6.5, 0, 7); g.fill();
    g.fillRect(w * 0.6 + 15, 1500, 2, 54);
    const red = (x, y, k) => { for (let i = 0; i < 9; i++) { g.fillStyle = ["rgba(176,44,28,0.85)", "rgba(208,84,34,0.8)", "rgba(142,30,28,0.85)", "rgba(222,142,48,0.75)"][Math.floor(rand(k * 9 + i) * 4)]; g.beginPath(); g.ellipse(x + (rand(k + i * 3) - 0.5) * 44, y + (rand(k + i * 5) - 0.5) * 34, 5 + rand(k + i) * 4, 3.5 + rand(k + i + 1) * 3, rand(i) * 3, 0, 7); g.fill(); } };
    tree(g, w * 0.1, bank(w * 0.1) + 60, 150, -1.45, 17, 3, red);
    tree(g, w * 0.27, bank(w * 0.27) + 50, 118, -1.7, 13, 12, red);
    tree(g, w * 0.93, 1590, 96, -1.75, 10, 21, red);
    ripples(g, w, 1650, 7, 0.3, 0.62, 0.2);
    // geese going south
    g.strokeStyle = INK(0.7);
    g.lineWidth = 2.6;
    for (let i = 0; i < 9; i++) { const n = Math.ceil(i / 2), x = w * 0.46 + (i % 2 ? n * 26 : n * 20), y = 190 + (i % 2 ? n * 16 : -n * 13); g.beginPath(); g.moveTo(x - 10, y - 6); g.quadraticCurveTo(x - 3, y - 6, x, y); g.quadraticCurveTo(x + 4, y - 7, x + 11, y - 5); g.stroke(); }
  }],
  // winter: a dark sky so that the mountains can be bare silk, bare trees, a house under snow, one man fishing
  snow: ["寒江獨釣", (g, w, h) => {
    const sky = g.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, "rgba(52,58,66,0.78)");
    sky.addColorStop(0.42, "rgba(70,76,82,0.6)");
    sky.addColorStop(0.66, "rgba(96,100,102,0.42)");
    sky.addColorStop(1, "rgba(58,64,70,0.62)");
    g.fillStyle = sky;
    g.fillRect(0, 0, w, h);
    const white = (a) => [`rgba(240,236,224,${a})`, `rgba(228,224,212,${a})`, `rgba(196,196,190,${a * 0.75})`, "rgba(150,152,152,0)"];
    range(g, 0, w, 760, [[w * 0.2, 250, w * 0.34], [w * 0.55, 340, w * 0.36], [w * 0.92, 230, w * 0.3]], 51, { ink: 0.2, wash: white(0.62), mist: 130, cun: 0.35, dots: 0.2 });
    range(g, 0, w, 1010, [[w * 0.02, 420, w * 0.3], [w * 0.3, 250, w * 0.26], [w * 0.98, 330, w * 0.36]], 57, { ink: 0.4, wash: white(0.95), mist: 100, cun: 0.5, dots: 0.6 });
    const shore = range(g, 0, w * 0.74, 1270, [[w * 0.12, 190, w * 0.4], [w * 0.44, 100, w * 0.28]], 61, { ink: 0.5, wash: white(1), mist: 60, cun: 0.5, dots: 0.8 });
    tree(g, w * 0.36, shore(w * 0.36) + 40, 74, -1.4, 9, 5);
    tree(g, w * 0.42, shore(w * 0.42) + 44, 62, -1.8, 7.5, 8);
    house(g, w * 0.21, shore(w * 0.21) + 96, 1.25, "#8d8371", "#efebdf");
    tree(g, w * 0.07, shore(w * 0.07) + 90, 128, -1.35, 15, 15);
    // nothing on the river but the boat
    ripples(g, w, 1420, 5, 0.1, 0.7, 0.1);
    boat(g, w * 0.66, 1500);
    range(g, 0, w, h + 20, [[w * 0.06, 230, w * 0.34], [w * 0.95, 120, w * 0.3]], 67, { ink: 0.6, wash: white(1), mist: 10, cun: 0.5 });
    // reeds bent under it, and snow still falling
    g.strokeStyle = INK(0.7);
    for (let i = 0; i < 46; i++) { const x = w * (0.02 + rand(i + 70) * 0.3), y = h - 120 - rand(i + 9) * 60, l = 70 + rand(i + 3) * 90; g.lineWidth = 1.4 + rand(i) * 1.6; g.beginPath(); g.moveTo(x, y + 60); g.quadraticCurveTo(x + 6, y - l * 0.6, x + 26 + rand(i + 1) * 34, y - l * 0.7); g.stroke(); }
    for (let i = 0; i < 520; i++) { g.fillStyle = `rgba(246,243,234,${0.35 + rand(i + 5) * 0.5})`; g.beginPath(); g.arc(rand(i * 3) * w, rand(i * 3 + 1) * h, 1.2 + rand(i * 3 + 2) * 2.6, 0, 7); g.fill(); }
  }],
};
export function shanshui(scene = "gorge") {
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
    const [title, draw] = SCENES[scene], ink = scene === "snow" ? "#efe9da" : "#1c1612";
    draw(g, pw, ph);
    g.restore();
    // the title and signature at the top right, the seals; a collector's seal at the bottom left
    g.fillStyle = ink;
    g.textAlign = "center";
    g.textBaseline = "middle";
    [...title].forEach((c, i) => brushChar(g, c, px + pw - 60, py + 90 + i * 74, 62, ink));
    g.font = `34px ${KAI}`;
    [..."丙午冬林宏寫"].forEach((c, i) => g.fillText(c, px + pw - 120, py + 80 + i * 40));
    seal(g, px + pw - 120, py + 340, 40, 40, "林");
    seal(g, px + pw - 120, py + 392, 36, 36, "宏", false);
    seal(g, px + 60, py + ph - 70, 58, 58, "雅玩");
  });
}

// limewashed plaster (粉牆): warm white, brushed on by hand, a little clouded with age
export function limewash() {
  return paint(1024, 1024, (g, w, h) => {
    g.fillStyle = "#d8cebb";
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) {
      const x = rand(i) * w, y = rand(i + 0.3) * h, r = 20 + rand(i + 0.6) * 90, gr = g.createRadialGradient(x, y, 0, x, y, r);
      gr.addColorStop(0, rand(i + 0.9) > 0.5 ? "rgba(240, 232, 214, 0.09)" : "rgba(150, 132, 104, 0.05)");
      gr.addColorStop(1, "rgba(200, 185, 160, 0)");
      g.fillStyle = gr;
      for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) { g.setTransform(1, 0, 0, 1, dx, dy); g.fillRect(x - r, y - r, 2 * r, 2 * r); }
    }
    g.setTransform(1, 0, 0, 1, 0, 0);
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

// the paper of Eddy's own account (自述), one roller-to-roller length of it: rice paper between two brocade borders,
// mirrored end to end so it can wind on for as long as the text needs. x runs down the page; the page sets the words.
function bioPaper() {
  const D = DESK_SCROLL, w = 1200, h = Math.round((w * D.h) / D.w), b = Math.round(h * D.band);
  const t = paint(w, h, (g) => {
    brocade(g, 0, 0, w, h, "#33505c", "rgba(214,186,120,0.28)", 14);
    // gold medallions along the borders, a flower in a ring, with a small diamond between each pair
    g.strokeStyle = g.fillStyle = "#c9a65c";
    g.lineWidth = 2.2;
    for (const y of [b / 2 - 3, h - b / 2 + 3]) for (let x = 0; x <= w; x += 100) {
      g.beginPath(); g.arc(x, y, 25, 0, 7); g.stroke();
      g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill();
      for (let p = 0; p < 6; p++) { g.beginPath(); g.ellipse(x + 13 * Math.cos(p * 1.0472), y + 13 * Math.sin(p * 1.0472), 7, 4, p * 1.0472, 0, 7); g.stroke(); }
      g.beginPath(); g.moveTo(x + 41, y); g.lineTo(x + 50, y - 11); g.lineTo(x + 59, y); g.lineTo(x + 50, y + 11); g.closePath(); g.stroke();
    }
    ricePaper(g, 0, b, w, h - 2 * b, "#ece0c4", 7);
    // flecks of gold leaf in the paper (灑金)
    for (let i = 0; i < 420; i++) {
      const r = 1 + rand(i * 5 + 1) ** 5 * 8, x = rand(i * 5 + 2) * w, y = b + rand(i * 5 + 3) * (h - 2 * b);
      g.fillStyle = `rgba(${rand(i) > 0.5 ? "196,146,52" : "226,184,92"},${0.35 + rand(i * 5 + 4) * 0.4})`;
      g.beginPath();
      for (let p = 0; p < 5; p++) g.lineTo(x + r * Math.cos(p * 1.257 + i) * (0.5 + rand(i + p)), y + r * Math.sin(p * 1.257 + i) * (0.5 + rand(i + p + 9)));
      g.fill();
    }
    for (const [d, t, c] of [[-7, 7, "#b79b5d"], [8, 2, "#b79b5d"], [34, 3, "rgba(150,52,36,0.55)"], [41, 1.5, "rgba(150,52,36,0.45)"]]) {
      g.fillStyle = c;
      g.fillRect(0, b + d, w, t);
      g.fillRect(0, h - b - d - t, w, t);
    }
  }, [1, 1]);
  t.wrapS = THREE.MirroredRepeatWrapping;
  return t;
}
// the pictures the account opens and closes with, in ink on nothing, for the page to lay on that paper: a plum branch
// with its magpies under a full moon, and his face in the moon; then a river among hills, a boat going home, the seals
const INK_W = 1600;
function bioOpening(face) {
  return paint(INK_W, 600, (g) => {
    range(g, 0, 1240, 580, [[230, 120, 230], [600, 200, 270], [860, 130, 240], [1050, 70, 180]], 31, { ink: 0.3, tint: "rgba(60,90,112,0.2)", mist: 0, cun: 0.7, dots: 0.6 });
    const [mx, my, mr] = [1090, 226, 178];
    // the moon as ink painters leave it (烘雲托月): the paper itself, a little paler, and the night washed in round it
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * 6.283 + rand(i + 700) * 0.3, r = mr * (1.02 + rand(i + 730) * 0.16), q = mr * (0.34 + rand(i + 760) * 0.3), x = mx + Math.cos(a) * r, y = my + Math.sin(a) * r * 0.96, c = g.createRadialGradient(x, y, 0, x, y, q);
      c.addColorStop(0, `rgba(66,58,46,${0.06 + rand(i + 790) * 0.05})`);
      c.addColorStop(1, "rgba(66,58,46,0)");
      g.fillStyle = c;
      g.fillRect(x - q, y - q, 2 * q, 2 * q);
    }
    const moon = g.createRadialGradient(mx, my - mr * 0.1, mr * 0.2, mx, my, mr);
    moon.addColorStop(0, "#e8d6aa");
    moon.addColorStop(0.75, "#dac390");
    moon.addColorStop(1, "#cab07a");
    g.save();
    g.fillStyle = moon;
    g.beginPath(); g.arc(mx, my, mr, 0, 7); g.fill();
    g.clip();
    // its seas, faint
    for (let i = 0; i < 9; i++) { const x = mx + (rand(i + 820) - 0.5) * mr * 1.7, y = my + (rand(i + 840) - 0.5) * mr * 1.7, q = mr * (0.2 + rand(i + 860) * 0.28), c = g.createRadialGradient(x, y, 0, x, y, q); c.addColorStop(0, "rgba(150,118,70,0.13)"); c.addColorStop(1, "rgba(150,118,70,0)"); g.fillStyle = c; g.fillRect(x - q, y - q, 2 * q, 2 * q); }
    // him, his head at the middle of it with room all round, the neck and collar going into mist. The photograph takes the
    // moon's colour, worked out here a pixel at a time: some browsers lose what is drawn with "multiply" or a filter
    const S = Math.round(mr * 1.4), cut = document.createElement("canvas"), f = cut.getContext("2d", { willReadFrequently: true });
    cut.width = cut.height = S;
    f.imageSmoothingQuality = "high";
    f.drawImage(face, 0, 0, S, S);
    const px = f.getImageData(0, 0, S, S), d = px.data, tone = [0.99, 0.89, 0.67]; // the moon's #e4ce9d or so, a little brighter
    for (let i = 0; i < d.length; i += 4) {
      const grey = 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2];
      for (let k = 0; k < 3; k++) d[i + k] = (grey + (d[i + k] - grey) * 0.86) * tone[k];
    }
    f.putImageData(px, 0, 0);
    const mist = f.createLinearGradient(0, S * 0.84, 0, S * 0.99);
    mist.addColorStop(0, "rgba(0,0,0,0)");
    mist.addColorStop(1, "rgba(0,0,0,1)");
    f.globalCompositeOperation = "destination-out";
    f.fillStyle = mist;
    f.fillRect(0, 0, S, S);
    g.globalAlpha = 0.86; // a little of the moon comes through
    g.drawImage(cut, mx - S * 0.515, my - S * 0.45); // where the head is in the photograph, not the photograph's own middle
    g.restore();
    g.strokeStyle = "rgba(122,92,46,0.4)";
    g.lineWidth = 1.6;
    g.beginPath(); g.arc(mx, my, mr, 0, 7); g.stroke();
    g.save();
    g.translate(INK_W - 2120 * 0.47, 0);
    g.scale(0.47, 0.47);
    plum(g);
    g.restore();
  }).image;
}
function bioClosing() {
  return paint(INK_W, 620, (g) => {
    const w = INK_W;
    range(g, 0, w, 400, [[260, 170, 330], [620, 270, 330], [960, 150, 300], [1330, 220, 330]], 41, { ink: 0.28, tint: "rgba(60,90,112,0.22)", mist: 70, cun: 0.8, dots: 0.6 });
    range(g, 0, 760, 560, [[120, 270, 330], [430, 170, 250], [640, 70, 140]], 47, { ink: 0.6, tint: "rgba(150,100,55,0.2)", mist: 0, cun: 1.2 });
    const near = range(g, 1070, w, 590, [[1500, 190, 330], [1260, 80, 190]], 53, { ink: 0.8, tint: "rgba(150,100,55,0.2)", mist: 0, cun: 1.4 });
    pine(g, 1400, near(1400) + 20, 250, -0.25, 11);
    pine(g, 1300, near(1300) + 20, 170, 0.1, 14);
    // the river, and one boat on it with its fisherman
    g.lineWidth = 1.6;
    for (let i = 0; i < 26; i++) {
      const x = 420 + rand(i + 60) * 700, y = 470 + rand(i + 90) * 130, l = 50 + rand(i) * 110;
      g.strokeStyle = INK(0.12 + rand(i + 5) * 0.14);
      g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y - 4, x + l, y); g.stroke();
    }
    g.fillStyle = INK(0.85);
    g.beginPath(); g.moveTo(800, 498); g.quadraticCurveTo(880, 530, 968, 492); g.quadraticCurveTo(890, 512, 800, 498); g.fill();
    g.beginPath(); g.moveTo(846, 506); g.quadraticCurveTo(872, 466, 902, 507); g.fill();
    g.beginPath(); g.moveTo(918, 505); g.quadraticCurveTo(920, 478, 930, 476); g.quadraticCurveTo(942, 482, 942, 503); g.fill();
    g.beginPath(); g.moveTo(914, 476); g.lineTo(930, 462); g.lineTo(947, 477); g.fill();
    g.strokeStyle = INK(0.7);
    g.beginPath(); g.moveTo(936, 490); g.lineTo(1010, 452); g.lineTo(1012, 508); g.stroke();
    // geese, going over
    for (let i = 0; i < 7; i++) {
      const x = 900 + i * 34, y = 96 + Math.abs(i - 2) * 16;
      g.beginPath(); g.moveTo(x - 11, y - 5); g.quadraticCurveTo(x - 4, y - 6, x, y); g.quadraticCurveTo(x + 5, y - 7, x + 12, y - 4); g.stroke();
    }
    seal(g, 250, 80, 74, 124, "林印");
  }).image;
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
      <cylinderGeometry args={[r, r, len, m?.timber ? Math.max(seg, 14) : seg]} onUpdate={m?.timber ? (g) => laid(g, r, len) : undefined} />
    </mesh>
  );
}
// wood's grain is laid once on each piece as it is made
const done = new WeakSet();
const laid = (g, r, h) => { if (!done.has(g)) { done.add(g); turnedGrain(g, 2 * Math.PI * r, h); } };
const Box = ({ s, m, ...p }) =>
  m?.timber ? <mesh geometry={block(s)} material={m} {...p} /> : (
    <mesh material={m} {...p}>
      <boxGeometry args={s} />
    </mesh>
  );
// small things with their edges eased, whatever they are made of
const Soft = ({ s, r, m, ...p }) => <mesh geometry={block(s, r)} material={m} {...p} />;
const Cyl = ({ r, r2 = r, h, seg = 20, open = false, m, ...p }) => (
  <mesh material={m} {...p}>
    <cylinderGeometry args={[r, r2, h, m?.timber ? Math.max(seg, 32) : seg, 1, open]} onUpdate={m?.timber ? (g) => laid(g, r, h) : undefined} />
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
// The study is explored by clicking it: the desk opens the story, the curio shelf the tech stack, the sphere the
// sphere. On the about page only, the pointer turns to a hand over the thing; a click
// turns the camera to it. Clicking anywhere else does nothing (the page has Esc and "Roll it up").
const onAbout = () => location.pathname.startsWith("/about");
function useHotspot(focus) {
  const hot = useRef(0);
  const bind = {
    onPointerOver: (e) => {
      if (!onAbout() || getCentre().studio === focus) return;
      e.stopPropagation();
      hot.current = 1;
      document.body.style.cursor = "pointer";
    },
    onPointerOut: () => {
      if (!hot.current) return;
      hot.current = 0;
      document.body.style.cursor = "";
    },
    onClick: (e) => {
      if (!onAbout() || getCentre().studio === focus) return; // up close already: the click may be for something in it
      e.stopPropagation();
      if (e.delta > 6) return; // the end of a drag, not a click
      hot.current = 0;
      document.body.style.cursor = "";
      SFX.play("tick");
      setCentre({ studio: focus });
    },
  };
  return bind;
}
// A piece to walk up to: a plain unseen box round it takes the click (its own meshes don't: steam and other hidden
// parts would catch the pointer all over the room).
const UNSEEN = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false });
function Piece({ focus, box, at, children }) {
  const bind = useHotspot(focus);
  return (
    <group>
      {children}
      <mesh position={at} material={UNSEEN} {...bind}><boxGeometry args={box} /></mesh>
    </group>
  );
}

// the shapes made once: the mountain brush rest, the qin, the vessels on lathes
const GEO = {
  scrollPaper: new THREE.PlaneGeometry(DESK_SCROLL.w, DESK_SCROLL.h).translate(DESK_SCROLL.w / 2, 0, 0), // left edge at the head
  scrollRoll: new THREE.CylinderGeometry(1, 1, DESK_SCROLL.h, 32),
  // incense smoke: a thread rising and wandering, turned slowly so it seems to drift
  smoke: new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0, 0], [0.004, 0.06, 0.002], [-0.006, 0.12, 0.004], [0.008, 0.19, -0.004], [-0.004, 0.26, 0.01], [0.016, 0.33, 0.004]].map((p) => new THREE.Vector3(...p))), 48, 0.0011, 4),
  ridge: (() => {
    const s = new THREE.Shape();
    const pts = [[-0.1, 0], [-0.1, 0.026], [-0.083, 0.05], [-0.062, 0.032], [-0.036, 0.07], [-0.013, 0.042], [0, 0.086], [0.013, 0.042], [0.036, 0.07], [0.062, 0.032], [0.083, 0.05], [0.1, 0.026], [0.1, 0]];
    s.moveTo(...pts[0]);
    pts.slice(1).forEach((p) => s.lineTo(...p));
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.026, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.004, bevelSegments: 2 });
    g.translate(0, 0, -0.013);
    return grain(g);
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
    return grain(g);
  })(),
  vase: lathe([[0, 0], [0.06, 0], [0.065, 0.01], [0.085, 0.07], [0.09, 0.12], [0.07, 0.2], [0.035, 0.26], [0.03, 0.3], [0.042, 0.33], [0, 0.33]]),
  jar: lathe([[0, 0], [0.07, 0], [0.11, 0.06], [0.12, 0.13], [0.1, 0.2], [0.06, 0.23], [0.06, 0.25], [0, 0.25]]),
  floorVase: lathe([[0, 0], [0.18, 0], [0.2, 0.05], [0.24, 0.25], [0.25, 0.5], [0.23, 0.62], [0.24, 0.66], [0.21, 0.66], [0.2, 0.6]], 36),
  orchidPot: lathe([[0, 0], [0.08, 0], [0.09, 0.01], [0.11, 0.12], [0.115, 0.14], [0.105, 0.14]], 28),
  bambooPot: lathe([[0, 0], [0.26, 0], [0.28, 0.04], [0.34, 0.36], [0.35, 0.42], [0.32, 0.42]], 36),
  censer: lathe([[0, 0], [0.04, 0], [0.065, 0.02], [0.07, 0.05], [0.06, 0.07], [0.064, 0.075], [0, 0.075]], 28),
};
// how wide a cup is at a height: for the liquor's surface
const CUP_IN = [[0.0058, 0.0062], [0.0064, 0.014], [0.0147, 0.0214], [0.0255, 0.0265], [0.0289, 0.0279]];
function cupR(y) {
  for (let i = 1; i < CUP_IN.length; i++) if (y <= CUP_IN[i][0]) return lerp(CUP_IN[i - 1][1], CUP_IN[i][1], clamp((y - CUP_IN[i - 1][0]) / (CUP_IN[i][0] - CUP_IN[i - 1][0]), 0, 1));
  return CUP_IN[CUP_IN.length - 1][1];
}

// ---- the room: damask walls, posts and beams, the dark floor, the lattice window and the carved doorway ----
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

const WALLS = [
  // [centre x, centre z, length, rotation-y, height]
  [WX + 0.002, (WZ + FZ) / 2, FZ - WZ, Math.PI / 2, 4.42],
  [(WX - 14) / 2, WZ + 0.002, -14 - WX, 0, 4.42],
  [(-10.5 + RX) / 2, WZ + 0.002, RX + 10.5, 0, 4.42],
  [RX - 0.002, (WZ - 4) / 2, -4 - WZ, -Math.PI / 2, 4.42],
  [RX - 0.002, (-0.5 + FZ) / 2, FZ + 0.5, -Math.PI / 2, 4.42],
  [(WX + RX) / 2, FZ - 0.002, RX - WX, Math.PI, 0.92],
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
// the limewash, repeated at its true size (2.4 m a tile) on a wall of any length: a clone shares the painted canvas
const wallMap = (t, len, h) => {
  const c = t.clone();
  c.wrapS = c.wrapT = THREE.RepeatWrapping;
  c.repeat.set(len / 2.4, h / 2.4);
  return c;
};
function Room() {
  const floor = useRef();
  const tex = useMemo(
    () => ({
      floor: (() => {
        // "gold bricks" (金磚): grey, fine as slate, 66 cm square, rubbed with oil till they hold a reflection
        const repeat = [(RX - WX) / 2.64, (FZ - WZ) / 2.64];
        return mirrored(lit({ glints: true, exposure: 1.5, map: picture("/textures/bricks-color.webp", { repeat }), roughnessMap: picture("/textures/bricks-rough.webp", { repeat, colour: false }), roughness: 1, lightMap: picture("/light/study.webp") }), { layer: 3, blur: 0.012, soft: 2.8, face: 0.05, graze: 0.55 });
      })(),
      ...(() => {
        const d = limewash();
        return { walls: WALLS.map(([, , len, , h]) => wallMap(d, len, h)), lintel: wallMap(d, 3.5, 0.92) };
      })(),
      lattice: windowLattice(),
      // dusk over a real scholar's garden: its pond, stone lantern and pavilion
      garden: farView({ url: "/textures/garden.webp", part: [0.33, 0.83, 0.16, 0.8], ahead: 0.59, facing: -1, tint: [0.5, 0.52, 0.55], sky: 0.55 }),
      fretSide: fret(128, 1408, 64, 9),
      fretTop: fret(1664, 256, 64, 9),
      spandrel: spandrel(),
    }),
    []
  );
  useFrame(({ gl, scene, camera }) => {
    drawMirror(gl, scene, camera, floor.current.material.userData.mirror, 0.024, getCentre().here === "studio" && getCentre().studio !== "story" ? 1 : 0);
  });
  const W = RX - WX, D = FZ - WZ, walls = WALLS;
  // the window: three ice-crackle leaves in a zitan frame, the garden painted behind
  const win = { x: -5.2, y: 2.25, w: 4.2, h: 2.7 };
  // the doorway to the cinema, opened as a 落地罩: posts, a lintel, fret panels and carved spandrels
  const dx0 = -13.94, dx1 = -10.56, dz = WZ + 0.05, dW = dx1 - dx0;
  return (
    <group>
      <mesh ref={floor} position={[(WX + RX) / 2, 0.024, (WZ + FZ) / 2]} rotation-x={-Math.PI / 2} material={tex.floor} userData={LIVE}>
        <planeGeometry args={[W, D]} />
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
      <mesh position={[win.x, win.y, WZ + 0.01]} material={tex.garden}>
        <planeGeometry args={[win.w, win.h]} />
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

// ---- silk lanterns: a hexagonal palace lantern on a beam, and a standing lantern by the shelf ----
export function silkTexture() {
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
function Lantern({ silk, casts, light = 0, ...p }) {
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
            {/* under every other bottom corner a gilt bead and a red silk tassel, flaring as the threads hang */}
            {k % 2 === 0 && <mesh material={M.gold} position-y={-0.285}><sphereGeometry args={[0.012, 8, 6]} /></mesh>}
            {k % 2 === 0 && <Cyl r={0.004} r2={0.014} h={0.2} seg={6} m={M.tassel} position-y={-0.4} />}
          </group>
        );
      })}
      {/* under the finial, the long centre tassel hung from a knot (盤長結) */}
      <Box s={[0.05, 0.05, 0.012]} m={M.tassel} position-y={-0.38} rotation-z={Math.PI / 4} />
      <Cyl r={0.006} r2={0.024} h={0.34} seg={8} m={M.tassel} position-y={-0.6} />
      {light > 0 && <pointLight {...(casts && CASTS)} intensity={light} distance={10} color="#ffcf94" position-y={-0.05} />}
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
      <Lantern silk={silk} light={6} position={[HX - 2.3, 3.3, LANTERN_Z]} />
      <Lantern silk={silk} light={8} casts position={[HX + 2.3, 3.3, LANTERN_Z]} />
      <Lantern silk={silk} light={6} position={[-6.6, 3.45, LANTERN_Z]} />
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
            <Inkstone />
          </group>
          {/* the mountain brush rest, two brushes laid across it */}
          <group position={[-0.42, 0, -0.3]}>
            <mesh geometry={GEO.ridge} material={M.zitan} />
            {[-0.05, 0.05].map((x) => <Brush key={x} position={[x, 0.044, 0.1]} rotation={[-Math.PI / 2, 0, 0]} len={0.18} />)}
          </group>
          {/* the brush pot, carved huanghuali, brushes standing tip up */}
          <group position={[0.8, 0, -0.26]}>
            <BrushPot />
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
                <Soft s={[0.024, 0.05, 0.024]} r={0.003} m={col(c, 0.25)} position-y={0.025} />
                <mesh material={col(c, 0.25)} position-y={0.055}><sphereGeometry args={[0.012, 24, 16]} /></mesh>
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
            {/* live: the water knows its middle from its own coordinates, which welding would change */}
            <mesh userData={LIVE} material={M.water} position-y={0.026} rotation-x={-Math.PI / 2} scale={0.058}><circleGeometry args={[1, 28]} /></mesh>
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

// an enamel medallion in a gilt rim, two turned beads and a groove; `inside` draws what is on it
function medallion(g, x, y, r, ground, inside) {
  const k = r / 98;
  g.save();
  g.shadowColor = "rgba(50,28,6,0.5)";
  g.shadowBlur = 12;
  g.shadowOffsetY = 4;
  const gilt = g.createLinearGradient(x - r, y - r, x + r, y + r);
  for (const [at, c] of [[0, "#f6dd9a"], [0.35, "#b98a3a"], [0.6, "#f0d08a"], [1, "#7d5a20"]]) gilt.addColorStop(at, c);
  g.fillStyle = gilt;
  g.beginPath(); g.arc(x, y, r + 13 * k, 0, 7); g.fill();
  g.restore();
  g.strokeStyle = "rgba(70,42,10,0.75)";
  g.lineWidth = 1.6 * k;
  for (const q of [r + 7 * k, r + k]) { g.beginPath(); g.arc(x, y, q, 0, 7); g.stroke(); }
  g.save();
  g.beginPath(); g.arc(x, y, r, 0, 7); g.clip();
  g.fillStyle = ground;
  g.fillRect(x - r, y - r, 2 * r, 2 * r);
  inside();
  // the enamel's curve: lit from above, darker into the rim
  const dome = g.createRadialGradient(x - 26 * k, y - 40 * k, 10 * k, x, y, r);
  dome.addColorStop(0, "rgba(255,248,226,0.3)");
  dome.addColorStop(0.55, "rgba(255,240,210,0.02)");
  dome.addColorStop(1, "rgba(30,12,4,0.42)");
  g.fillStyle = dome;
  g.fillRect(x - r, y - r, 2 * r, 2 * r);
  g.restore();
}

// ---- the 博古架 curio shelf: the tech stack, a carved rosewood tablet for each on a red cord, one bay per group under a
// black lacquer board, and a plaque over them all ----
// a tablet's outline (腰牌), a cloud at its head and its feet notched; drawn into a canvas or a shape, in metres
const TAB = { w: 0.43, h: 0.49 };
function tabletPath(o, k = 1) {
  const W = (TAB.w / 2) * k, H = (TAB.h / 2) * k, c = 0.032;
  o.moveTo(-W, -H + c);
  o.quadraticCurveTo(-W + c, -H + c, -W + c, -H);
  o.lineTo(W - c, -H);
  o.quadraticCurveTo(W - c, -H + c, W, -H + c);
  for (const s of [1, -1]) {
    // up one side, over a shoulder, and the curl of the cloud; then the same the other way down
    const run = [["l", W, 0.135 * k], ["q", W, 0.185 * k, 0.165 * k, 0.185 * k], ["q", 0.12 * k, 0.18 * k, 0.12 * k, 0.2 * k], ["q", 0.112 * k, 0.226 * k, 0.06 * k, 0.221 * k], ["q", 0.03 * k, 0.224 * k, 0, H]];
    if (s > 0) for (const [t, ...p] of run) t === "l" ? o.lineTo(...p) : o.quadraticCurveTo(...p);
    else {
      const ends = run.map((p) => p.slice(-2));
      for (let i = run.length - 1; i > 0; i--) o.quadraticCurveTo(-run[i][1], run[i][2], -ends[i - 1][0], ends[i - 1][1]);
      o.lineTo(-W, -H + c);
    }
  }
}
function tabletTexture(item) {
  const k = 1250, W = Math.round(TAB.w * k), H = Math.round(TAB.h * k);
  return paintWith([item.icon], W, H, (g, w, h, [img]) => {
    const s = item.name.length;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = "#5c2416";
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) {
      g.strokeStyle = rand(i + s) > 0.5 ? `rgba(20,6,3,${0.1 + rand(i * 3 + s) * 0.22})` : `rgba(150,72,40,${0.05 + rand(i * 3 + s) * 0.14})`;
      g.lineWidth = 1 + rand(i + s) * 4;
      const x = rand(i * 7 + s) * w;
      g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + 14, h * 0.3, x - 14, h * 0.7, x + 6, h); g.stroke();
    }
    // two gold lines following the edge
    for (const [q, t] of [[0.925, 5], [0.875, 1.6]]) {
      g.setTransform(k, 0, 0, -k, w / 2, h / 2);
      g.beginPath();
      tabletPath(g, q);
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.strokeStyle = "#d9ab55";
      g.lineWidth = t;
      g.stroke();
    }
    const r = 0.118 * k, y = h / 2 - 0.032 * k;
    medallion(g, w / 2, y, r, "#f3ead6", () => { 
      if (!img) return;
      const q = (1.76 * r) / Math.hypot(img.width, img.height); // corner to corner, so that wide, tall and square ones all sit as large
      g.drawImage(img, w / 2 - (img.width * q) / 2, y - (img.height * q) / 2, img.width * q, img.height * q);
    });
    // the name in gold, on two lines if it is a long one
    const words = item.name.split(" "), two = s > 11 && words.length > 1, half = Math.ceil(words.length / 2), lines = two ? [words.slice(0, half).join(" "), words.slice(half).join(" ")] : [item.name];
    g.textAlign = "center";
    g.textBaseline = "middle";
    lines.forEach((t, i) => {
      const at = h - 0.069 * k + (two ? (i - 0.5) * 0.046 * k : 0);
      g.fillStyle = "rgba(16,4,2,0.8)";
      fitText(g, t, w / 2 + 2, at + 3, w - 76, two ? 58 : 74, 700, SERIF);
      g.fillStyle = "#ffe0a0";
      fitText(g, t, w / 2, at, w - 76, two ? 58 : 74, 700, SERIF);
    });
  });
}
const tabletShape = () => {
  const o = new THREE.Shape();
  tabletPath(o);
  const g = new THREE.ExtrudeGeometry(o, { depth: 0.012, bevelEnabled: true, bevelSize: 0.003, bevelThickness: 0.003, bevelSegments: 2, curveSegments: 10 }), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / TAB.w + 0.5, p.getY(i) / TAB.h + 0.5);
  return g;
};
// black lacquer with a line of gold round it
function board(g, w, h, m) {
  const c = g.createLinearGradient(0, 0, 0, h);
  for (const [at, v] of [[0, "#2a201b"], [0.4, "#120d0b"], [1, "#080605"]]) c.addColorStop(at, v);
  g.fillStyle = c;
  g.fillRect(0, 0, w, h);
  g.strokeStyle = "#d1a24c";
  g.lineWidth = m * 0.4;
  g.strokeRect(m, m, w - 2 * m, h - 2 * m);
  g.fillStyle = "#f0cb7e";
  g.textBaseline = "middle";
}
const BAY_ZH = { "AI Agents": "智能體", "Programming Languages": "程式語言", "Data Engineering & Platform": "數據工程", Web3: "區塊鏈" };
const bayLabel = (group) => paint(2304, 104, (g, w, h) => {
  board(g, w, h, 9);
  const zh = BAY_ZH[group.title] ?? "";
  g.textAlign = "left";
  g.font = `700 80px ${KAI}`;
  g.letterSpacing = "10px";
  g.fillText(zh, 44, h / 2 + 4);
  const x = 44 + g.measureText(zh).width + 30;
  g.letterSpacing = "3px";
  g.fillStyle = "#f7e6bf";
  g.font = `700 68px ${SERIF}`;
  g.fillText(group.title.toUpperCase(), x, h / 2 + 4);
  g.letterSpacing = "0px";
});
// the plaque over the shelf (匾額): 技藝, skills and crafts, read from the right
const stackPlaque = () => paint(1536, 400, (g, w, h) => {
  board(g, w, h, 20);
  g.lineWidth = 2;
  g.strokeRect(34, 34, w - 68, h - 68);
  brushChar(g, "技", w / 2 + 130, h / 2 - 42, 210, "#edc470", 0.01);
  brushChar(g, "藝", w / 2 - 130, h / 2 - 42, 210, "#edc470", 0.03);
  g.textAlign = "center";
  g.fillStyle = "#f7e6bf";
  g.letterSpacing = "16px";
  g.font = `700 62px ${SERIF}`;
  g.fillText("TECH STACK", w / 2 + 8, h - 80);
  g.letterSpacing = "0px";
});
const baySilk = () => paint(1024, 320, (g, w, h) => brocade(g, 0, 0, w, h, "#2f4a43", "rgba(190,200,150,0.2)", 26));
// the shelf in its own frame: x along the wall (to the visitor's right), y up from the shelf's middle, z out
const SH = { w: P.w, h: P.h, d: 0.36, rowH: 0.775, top: 1.6 };
const BAYS = aboutData.techStack.map((grp, k) => {
  const left = k % 2 === 0; // tablets left in rows one and three, right in two and four: the 博古 stagger
  return { grp, y1: SH.top - k * SH.rowH, x0: left ? -SH.w / 2 : -SH.w / 2 + 1.0, x1: left ? SH.w / 2 - 1.0 : SH.w / 2 };
});
function CurioShelf() {
  const tex = useMemo(() => BAYS.map((b) => ({ label: bayLabel(b.grp), tablets: b.grp.items.map(tabletTexture) })), []);
  const all = useMemo(() => ({ tablet: tabletShape(), silk: new THREE.MeshStandardMaterial({ map: baySilk(), roughness: 0.6 }), plaque: stackPlaque(), hui: huiBand(1400, 60, "#c0924a") }), []);
  const { w, h, d } = SH;
  const bind = useHotspot("tools");
  return (
    <group position={[WX, P.y, P.z]} rotation-y={Math.PI / 2}>
      <mesh position-z={d / 2} material={UNSEEN} {...bind}><boxGeometry args={[w, h, d + 0.1]} /></mesh>
      {/* the carcase: sides, top crest, plinth, the back, three row boards */}
      <Box s={[w, h, 0.02]} m={M.huaDark} position-z={0.01} />
      {[-1, 1].map((s) => <Box key={s} s={[0.05, h, d]} m={M.zitan} position={[s * (w / 2 - 0.025), 0, d / 2]} />)}
      <Box s={[w + 0.06, 0.06, d + 0.04]} m={M.zitan} position={[0, h / 2 - 0.03, d / 2]} />
      <Box s={[w, 0.15, d]} m={M.zitan} position={[0, -h / 2 + 0.075, d / 2]} />
      <mesh position={[0, -h / 2 + 0.075, d + 0.002]}><planeGeometry args={[w - 0.12, 0.13]} /><meshStandardMaterial map={all.hui} transparent roughness={0.4} metalness={0.3} /></mesh>
      {/* the plaque, leaning out a little from the crest on two brass brackets */}
      <group position={[0, h / 2 + 0.165, d - 0.03]} rotation-x={0.12}>
        <Soft s={[1.42, 0.4, 0.035]} r={0.008} m={M.zitan} />
        <mesh position-z={0.0185}><planeGeometry args={[1.36, 0.354]} /><meshStandardMaterial map={all.plaque} emissiveMap={all.plaque} emissive="#ffe2ac" emissiveIntensity={0.7} roughness={0.3} /></mesh>
        {[-1, 1].map((e) => <Soft key={e} s={[0.05, 0.09, 0.06]} r={0.006} m={M.brass} position={[e * 0.5, -0.2, -0.005]} />)}
      </group>
      {[1, 2, 3].map((k) => <Box key={k} s={[w, 0.035, d]} m={M.zitan} position={[0, SH.top - k * SH.rowH, d / 2]} />)}
      {BAYS.map((b, k) => {
        const bw = b.x1 - b.x0, cx = (b.x0 + b.x1) / 2, yTop = b.y1 - 0.02, split = k % 2 === 0 ? b.x1 : b.x0;
        const cur = k % 2 === 0 ? [b.x1, SH.w / 2] : [-SH.w / 2, b.x0];
        return (
          <group key={b.grp.title}>
            {/* the bay: backed with silk, a lacquer board with its name, a rail the tablets hang from */}
            <Box s={[0.035, SH.rowH, d]} m={M.zitan} position={[split, b.y1 - SH.rowH / 2, d / 2]} />
            <mesh material={all.silk} position={[cx, b.y1 - SH.rowH / 2, 0.025]}><planeGeometry args={[bw - 0.04, SH.rowH - 0.04]} /></mesh>
            <mesh position={[cx, yTop - 0.065, d - 0.02]}>
              <boxGeometry args={[bw - 0.1, 0.1, 0.015]} />
              <meshStandardMaterial map={tex[k].label} emissiveMap={tex[k].label} emissive="#ffe2ac" emissiveIntensity={0.7} roughness={0.3} />
            </mesh>
            <Rod a={[b.x0 + 0.04, yTop - 0.14, d - 0.08]} b={[b.x1 - 0.04, yTop - 0.14, d - 0.08]} r={0.008} m={M.brass} />
            {b.grp.items.map((it, j) => {
              const x = b.x0 + 0.05 + (bw - 0.1) * ((j + 0.5) / 5);
              return (
                <group key={it.name} position={[x, yTop - 0.14, d - 0.08]}>
                  {/* a red cord over the rail, the tablet, and a knot and tassel below */}
                  {[-1, 1].map((e) => <Rod key={e} a={[e * 0.004, 0.008, 0.004]} b={[e * 0.03, -0.06, 0.012]} r={0.0032} m={M.tassel} seg={6} />)}
                  <group rotation-z={(rand(k * 9 + j) - 0.5) * 0.035}>
                    <mesh geometry={all.tablet} position={[0, -0.29, 0.004]}>
                      <meshStandardMaterial map={tex[k].tablets[j]} emissiveMap={tex[k].tablets[j]} emissive="#ffe9cc" emissiveIntensity={0.62} roughness={0.42} />
                    </mesh>
                    <mesh material={M.tassel} position={[0, -0.545, 0.01]}><sphereGeometry args={[0.012, 12, 10]} /></mesh>
                    <Cyl r={0.007} r2={0.014} h={0.06} seg={14} m={M.tassel} position={[0, -0.585, 0.01]} />
                  </group>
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
          <ScholarRock position-y={0.03} scale={0.44} />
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
const CASE_MAT = Object.assign(S("#ffffff", 0.88), { map: weave(20, 14), bumpMap: weave(20, 14), bumpScale: 1.2 }); // indigo and brown book cloth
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
// the ends. On it Eddy's account lies tied up as a scroll; the scholar's things stand along its far side; the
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
  const bind = useHotspot("story");
  const LX = DW / 2 - 0.09, LZ = DD / 2 - 0.07, AY = DH - 0.115, AZ = DD / 2 - 0.06; // legs; the aprons' middle
  return (
    <group position={[DK.x, 0, DK.z]}>
      <mesh position-y={0.5} material={UNSEEN} {...bind}><boxGeometry args={[3.9, 1, 1]} /></mesh>
      {/* the top: a frame round a darker panel, the bead run under its long edges, the brass at its corners */}
      <Box s={[DW, 0.045, DD]} m={M.hua} position-y={DH - 0.0225} />
      <Box s={[DW - 0.16, 0.001, DD - 0.16]} m={M.panel} position-y={DH + 0.0005} />
      {[-1, 1].map((s) => <Rod key={"x" + s} a={[-DW / 2, DH - 0.045, s * (DD / 2 - 0.004)]} b={[DW / 2, DH - 0.045, s * (DD / 2 - 0.004)]} r={0.006} m={M.hua} seg={6} />)}
      <Boxes list={DESK_BRASS} m={M.brassFlat} />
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
        <group userData={LIVE}><DeskScroll /></group>
        <DeskThings />
      </group>
      {[-1, 1].map((s) => <TaiShiChair key={s} mats={mats} position={[s * 1.62, 0, 0]} rotation-y={-s * 0.3} />)}
    </group>
  );
}

// The bio scroll, in a frame turned so that x runs down the page, toward the reader, and z across it. Tied up it is a
// roll of wrapper silk with the head (天杆) lying on it under the silk tie, the jade toggle (別子) tucked in. Opening,
// the tie slips off with its toggle, the head rolls off onto the desk and stays there, and the roll comes forward,
// thinning as the paper comes off it. Read on, and the paper itself moves: it winds off the near roller onto the far
// one, both turning, as far as the page has scrolled. Rolling up runs the same film backward.
function DeskScroll() {
  const [map, wound] = useMemo(() => {
    const m = bioPaper(), k = m.clone();
    k.repeat.x = 0.36; // about one turn of a roll
    return [m, k];
  }, []);
  const r = useRef({}), t = useRef(0), read = useRef(0);
  // its pictures are painted in the visitor's idle time, one at a time, well before the desk is opened
  useEffect(() => {
    if (getCentre().scrollInk) return;
    const idle = (fn) => (getCentre().rush ? setTimeout(fn, 0) : window.requestIdleCallback ? requestIdleCallback(fn, { timeout: 6000 }) : setTimeout(fn, 1500));
    loadImg("/portrait.webp").then((face) => idle(() => {
      const opening = bioOpening(face);
      idle(() => setCentre({ scrollInk: { opening, closing: bioClosing() } }));
    }));
  }, []);
  useFrame((_, dt) => {
    const o = r.current, D = DESK_SCROLL, end = TIE + UNROLL, step = Math.min(dt, 0.05);
    const { studio, scrollOpen, scrollRead, scrollRest } = getCentre(), reading = studio === "story";
    t.current = reading ? Math.min(end, t.current + step) : Math.max(0, t.current - step * 1.3);
    const a = ss(0, TIE, t.current), u = ss(TIE, end, t.current);
    // tell the page when the paper is fully open (the ink then comes up) or starts to close (it goes at once)
    const opened = u > 0.995;
    if (opened !== scrollOpen) setCentre({ scrollOpen: opened });
    // the page's scroll is the paper's; put away, it winds back to the start as it closes
    read.current = reading && opened ? scrollRead : read.current * Math.exp(-step * 6);
    // a roll keeps the paper's area: its radius goes as the square root of what is wound on it
    const all = D.w + scrollRest, radius = (len) => Math.sqrt(R_CORE ** 2 + (R_FULL ** 2 - R_CORE ** 2) * Math.max(0, len / all));
    const rr = radius(all - D.w * u - read.current), far = radius(read.current);
    // never hidden: shut, it is a sliver under the roll, so its texture uploads on arrival, not mid-unroll
    const w = Math.max(u * (1 + rr / D.w), 0.0005); // on under the roll, to where it lifts off the desk
    o.paper.scale.x = w;
    o.paper.material.map.repeat.x = w;
    o.paper.material.map.offset.x = read.current / D.w;
    o.roll.position.set(D.stave + D.w * u + rr, rr, 0);
    o.body.scale.set(rr, 1, rr);
    o.body.rotation.y = (D.w * u - read.current) / R_FULL;
    o.far.visible = read.current > 0.002;
    o.far.position.y = far;
    o.farBody.scale.set(far, 1, far);
    o.farBody.rotation.y = -read.current / R_FULL;
    o.wrap.visible = u < WRAP;
    // the head: on top of the roll while tied, then round its far side and down onto the desk at the stave line
    const ph = (Math.PI / 2) * (1 + a), dn = ss(0.6, 1, a), cx = D.stave + R_FULL, ro = R_FULL + 0.005;
    o.head.position.set(lerp(cx + ro * Math.cos(ph), D.stave, dn), lerp(R_FULL + ro * Math.sin(ph), 0.005, dn), 0);
    o.head.rotation.z = (ph - Math.PI / 2) * (1 - dn);
    // the tie: the wrapped band slackens and is gone; the strap lies out from the head; the toggle hops across
    const k = 1 + 0.45 * ss(0, 0.45, a);
    o.band.visible = a < 0.45;
    o.band.scale.set(k, 1, k);
    o.strap.visible = a > 0.3;
    o.strap.position.set(o.head.position.x, 0.0012, 0);
    o.strap.scale.x = Math.max(0.001, ss(0.3, 1, a));
    const g = ss(0.25, 1, a);
    o.toggle.position.set(lerp(cx + 0.026, D.stave - STRAP - 0.014, g), lerp(R_FULL + 0.026, 0.004, g) + Math.sin(Math.PI * g) * 0.03, 0);
    o.toggle.rotation.z = (1 - g) * -0.8;
  });
  const D = DESK_SCROLL, wrapper = M.silkWrap, tie = col("#8c6a3c", 0.7);
  const knobs = [-1, 1].map((s) => (
    <group key={s} position-y={(s * D.h) / 2}>
      <Cyl r={0.0135} h={0.007} seg={24} m={M.brass} position-y={s * 0.0035} />
      <Cyl r={s > 0 ? 0.0125 : 0.0095} r2={s > 0 ? 0.0095 : 0.0125} h={0.026} seg={24} m={M.jade} position-y={s * 0.02} />
      <Cyl r={0.0135} h={0.004} seg={24} m={M.brass} position-y={s * 0.035} />
    </group>
  ));
  return (
    <group rotation-y={-Math.PI / 2}>
      <mesh ref={(el) => el && (r.current.paper = el)} geometry={GEO.scrollPaper} position={[D.stave, 0.002, 0]} rotation-x={-Math.PI / 2}>
        <meshStandardMaterial map={map} roughness={0.85} />
      </mesh>
      {/* the head: a half-round stave faced in silk */}
      <group ref={(el) => el && (r.current.head = el)} position={[D.stave + R_FULL, 2 * R_FULL + 0.005, 0]}>
        <Box s={[0.016, 0.009, D.h + 0.01]} m={M.zitan} />
        <Box s={[0.012, 0.002, D.h]} m={wrapper} position-y={0.0055} />
      </group>
      {/* the far roller: what has been read */}
      <group ref={(el) => el && (r.current.far = el)} position={[D.stave, R_CORE, 0]} rotation-x={Math.PI / 2} visible={false}>
        <mesh ref={(el) => el && (r.current.farBody = el)} geometry={GEO.scrollRoll}><meshStandardMaterial map={wound} roughness={0.85} /></mesh>
        {knobs}
      </group>
      {/* the near one: what is still to come, on its jade-knobbed roller, and while it is shut the wrapper silk
          outermost; the tie round its middle */}
      <group ref={(el) => el && (r.current.roll = el)} position={[D.stave + R_FULL, R_FULL, 0]} rotation-x={Math.PI / 2}>
        <group ref={(el) => el && (r.current.body = el)} scale={[R_FULL, 1, R_FULL]}>
          <mesh geometry={GEO.scrollRoll}><meshStandardMaterial map={wound} roughness={0.85} /></mesh>
          <Cyl ref={(el) => el && (r.current.wrap = el)} r={1.03} h={D.h} seg={20} m={wrapper} />
        </group>
        {knobs}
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
// a Duan inkstone: a raised rim, the slope where the stick is ground, still wet, and the well at the far end
function Inkstone() {
  const W = 0.16, L = 0.235;
  return (
    <group>
      <Soft s={[W, 0.022, L]} r={0.005} m={M.duan} position-y={0.011} />
      {[-1, 1].map((k) => <Soft key={k} s={[0.017, 0.016, L]} r={0.005} m={M.duan} position={[k * (W / 2 - 0.0085), 0.029, 0]} />)}
      {[-1, 1].map((k) => <Soft key={k} s={[W, 0.016, 0.017]} r={0.005} m={M.duan} position={[0, 0.029, k * (L / 2 - 0.0085)]} />)}
      <Soft s={[W - 0.03, 0.012, 0.135]} r={0.005} m={M.duanWet} position={[0, 0.0245, 0.034]} rotation-x={-0.045} />
      <mesh material={M.inkPool} position={[0, 0.0262, -0.072]} rotation-x={-Math.PI / 2}><planeGeometry args={[W - 0.032, 0.07]} /></mesh>
      {/* the ink stick, worn down at the end it is ground with, its name in gold */}
      <group position={[0.022, 0.0405, 0.03]} rotation={[-0.03, 0.6, 0.05]}>
        <Soft s={[0.024, 0.013, 0.095]} r={0.003} m={M.ink} />
        <Box s={[0.013, 0.0134, 0.05]} m={M.gold} position-z={0.012} />
      </group>
    </group>
  );
}
// a brush pot turned from one piece: a foot, a lip, and hollow
const POT = [[0, 0.006], [0.05, 0.006], [0.052, 0], [0.061, 0], [0.0625, 0.004], ...smooth([[0.062, 0.02], [0.0595, 0.075], [0.0625, 0.135]]), [0.0645, 0.147], [0.063, 0.1505], [0.059, 0.1505], [0.057, 0.146], ...smooth([[0.0555, 0.13], [0.0535, 0.07], [0.054, 0.014]]), [0, 0.012]];
let potShape = null;
const BrushPot = () => <mesh geometry={(potShape ??= turnedGrain(lathe(POT, 48), 0.39, 0.3))} material={M.huaDark} />;
function DeskThings() {
  const smoke = useRef();
  useFrame((_, dt) => {
    smoke.current.rotation.y += Math.min(dt, 0.05) * 0.35;
  });
  const z = -0.33;
  return (
    <group>
      <group position={[-0.98, 0, z + 0.03]}>
        <BrushPot />
        {[[0.018, 0.01, 0.24], [-0.02, 0.016, 0.27], [0.004, -0.022, 0.22]].map(([x, zz, l], i) => (
          <Brush key={i} len={l} position={[x * 2.2, 0.06 + l + 0.03, zz * 2.2]} rotation={[Math.PI + zz * 2, 0, x * 2]} />
        ))}
      </group>
      <group position={[-0.66, 0, z]} rotation-y={0.12}>
        <Inkstone />
      </group>
      <group position={[-0.34, 0, z + 0.02]}>
        <mesh geometry={GEO.ridge} material={M.zitan} />
        {[-0.05, 0.05].map((x) => <Brush key={x} position={[x, 0.044, 0.1]} rotation={[-Math.PI / 2, 0, 0]} len={0.18} />)}
      </group>
      {[-0.025, 0.025].map((dz) => (
        <group key={dz} position={[0.14, 0, z + 0.04 + dz]}>
          <Soft s={[0.28, 0.018, 0.03]} r={0.004} m={M.zitan} position-y={0.009} />
          <Soft s={[0.05, 0.009, 0.012]} r={0.004} m={M.brass} position-y={0.0215} />
        </group>
      ))}
      <group position={[0.55, 0, z + 0.01]}>
        <Soft s={[0.085, 0.03, 0.085]} r={0.007} m={M.lacquerRed} position-y={0.015} />
        <Soft s={[0.066, 0.008, 0.066]} r={0.0035} m={M.cinnabar} position-y={0.028} />
        <Soft s={[0.09, 0.014, 0.09]} r={0.0065} m={M.lacquerRed} position={[0.105, 0.007, 0.02]} rotation-y={0.35} />
        <Soft s={[0.024, 0.05, 0.024]} r={0.003} m={M.shoushan} position={[-0.075, 0.025, 0.04]} />
        <mesh material={M.shoushan} position={[-0.075, 0.055, 0.04]} scale={[1, 0.85, 0.8]}><sphereGeometry args={[0.012, 24, 16]} /></mesh>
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
        <mesh ref={smoke} userData={LIVE} geometry={GEO.smoke} position={[0.004, 0.183, 0]} raycast={() => null}>
          <meshBasicMaterial color="#d9d4cc" transparent opacity={0.28} depthWrite={false} />
        </mesh>
      </group>
    </group>
  );
}

// the scholar's rock (供石), sculpted in scripts/make-rock.py; the table is whole without it until it comes
function ScholarRock(p) {
  const host = useRef();
  useEffect(() => {
    const at = host.current;
    let gone = false;
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync("/scans/rock.glb").then(({ scene }) => {
      if (gone) return;
      scene.traverse((o) => {
        if (!o.isMesh) return;
        o.material = worn(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62 }), { print: 0, scratch: 0.1, grain: 0.3, grime: 0.3, bump: 1.6, env: 0.12 });
        o.castShadow = o.receiveShadow = true;
        o.raycast = () => {};
      });
      at.add(scene);
    }, () => {});
    return () => { gone = true; };
  }, []);
  return <group ref={host} userData={LIVE} scale={0.42} {...p} />;
}

function Hall() {
  const tex = useMemo(
    () => ({
      plaque: plaqueTexture(),
      shanshui: shanshui(),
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
      bw: reflects(new THREE.MeshStandardMaterial({ map: blueWhiteTexture(), roughness: 0.14 }), 0.35),
      plate: reflects(new THREE.MeshStandardMaterial({ map: plateTexture(), roughness: 0.14 }), 0.35),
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
      {/* 大展鴻圖: the plaque in a carved frame, leaning out a little from the wall as plaques hang */}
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

      {/* the 中堂: the landscape */}
      <mesh position={[HX, 2.13, z + 0.03]}>
        <planeGeometry args={[0.86, 2.15]} />
        <meshStandardMaterial map={tex.shanshui} roughness={0.85} />
      </mesh>
      {mount(HX, 0.86, 1.055, 3.205)}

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
          <ScholarRock position-y={0.03} />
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

// ---- the folding screen (屏風): four leaves of a gold-leaf painting, magpies on a plum tree under the moon (喜上眉梢), in
// zitan with black lacquer and gold (描金) above and below, brass at the feet and hinges; and on each leaf, a
// language spoken here, mounted as a poem slip (詩箋): its flag, its name and a greeting ----
const SPOKEN = [
  { name: "English", zh: "英語", hello: "Hello", flag: "uk", mid: 0.5 },
  { name: "Chinese", zh: "華語", hello: "你好", flag: "china", mid: 0.31 },
  { name: "Malay", zh: "巫語", hello: "Apa khabar", flag: "malay", mid: 0.36 },
  { name: "Cantonese", zh: "粵語", hello: "早晨", flag: "hongkong", mid: 0.5 },
]; // `mid`: how far along its flag the medallion is centred
const LEAF = [512, 1360]; // a leaf's painting, in its own units; drawn half as large again
// the plum: limbs as runs of points with their thickness at each end, across all four leaves
const LIMBS = [
  [[[2120, 1390], [1960, 1180], [1840, 1090], [1700, 1080], [1560, 990], [1440, 900]], 78, 46],
  [[[1440, 900], [1290, 872], [1130, 930], [960, 960], [800, 905], [640, 930]], 44, 16],
  [[[640, 930], [470, 965], [330, 915], [190, 940], [70, 880]], 16, 4],
  [[[1560, 990], [1530, 860], [1560, 790]], 26, 8], [[[1840, 1090], [1900, 960], [1880, 830], [1960, 760]], 34, 8],
  [[[1130, 930], [1060, 1040], [960, 1110], [900, 1220]], 20, 4], [[[800, 905], [770, 810], [700, 770]], 12, 3],
  [[[470, 965], [400, 1060], [300, 1110]], 10, 3], [[[1700, 1080], [1600, 1170], [1500, 1190], [1410, 1270]], 24, 4],
  [[[1290, 872], [1250, 800], [1170, 770]], 14, 3], [[[330, 915], [290, 830], [220, 790]], 8, 2], [[[960, 960], [1010, 860], [1000, 790]], 12, 3],
];
const limbCurve = LIMBS.map(([pts, a, b]) => [new THREE.SplineCurve(pts.map((p) => new THREE.Vector2(...p))), a, b]);
function blossom(g, x, y, r, seed) {
  const turn = rand(seed) * 6.3, deep = rand(seed + 1) > 0.55;
  g.save();
  g.translate(x, y);
  g.rotate(turn);
  g.scale(1, 0.72 + rand(seed + 2) * 0.28);
  for (let p = 0; p < 5; p++) {
    g.save();
    g.rotate((p / 5) * Math.PI * 2);
    const f = g.createRadialGradient(0, r * 0.2, r * 0.1, 0, r * 0.75, r * 0.8);
    f.addColorStop(0, deep ? "#a3283a" : "#cf6a72");
    f.addColorStop(1, deep ? "#d9606c" : "#fbeee6");
    g.fillStyle = f;
    g.beginPath();
    g.ellipse(0, r * 0.62, r * 0.5, r * 0.56, 0, 0, 7);
    g.fill();
    g.strokeStyle = deep ? "rgba(90,14,28,0.5)" : "rgba(150,70,70,0.45)";
    g.lineWidth = 0.8;
    g.stroke();
    g.restore();
  }
  for (let k = 0; k < 12; k++) {
    const a = (k / 12) * 6.283, l = r * (0.35 + rand(seed + k) * 0.25);
    g.strokeStyle = "rgba(120,60,20,0.7)";
    g.lineWidth = 0.7;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(Math.cos(a) * l, Math.sin(a) * l);
    g.stroke();
    g.fillStyle = "#e8b93e";
    g.beginPath();
    g.arc(Math.cos(a) * l, Math.sin(a) * l, 1.3, 0, 7);
    g.fill();
  }
  g.restore();
}
// a magpie at rest, facing right: `s` its size, `flip` to face left
function magpie(g, x, y, s, flip, tilt) {
  g.save();
  g.translate(x, y);
  g.scale(flip ? -s : s, s);
  g.rotate(tilt);
  const shape = (colour, draw) => { g.fillStyle = colour; g.beginPath(); draw(); g.closePath(); g.fill(); };
  shape("#1b2430", () => { g.moveTo(-30, 8); g.quadraticCurveTo(-80, 40, -128, 78); g.lineTo(-116, 84); g.quadraticCurveTo(-62, 56, -14, 24); }); // the long tail
  shape("#f3ead8", () => { g.moveTo(34, -10); g.quadraticCurveTo(44, 18, 14, 34); g.quadraticCurveTo(-14, 42, -30, 18); g.quadraticCurveTo(0, 0, 34, -10); }); // the belly
  shape("#14171c", () => { g.moveTo(62, -36); g.quadraticCurveTo(58, -58, 38, -56); g.quadraticCurveTo(14, -52, 0, -28); g.quadraticCurveTo(-18, -10, -34, 14); g.quadraticCurveTo(0, 10, 24, 2); g.quadraticCurveTo(46, -4, 48, -22); }); // head, breast and back
  shape("#24405c", () => { g.moveTo(8, -20); g.quadraticCurveTo(-22, -10, -66, 36); g.quadraticCurveTo(-20, 28, 12, 4); }); // the wing, blue in the light
  shape("#f3ead8", () => { g.moveTo(10, -18); g.quadraticCurveTo(-8, -12, -22, 4); g.quadraticCurveTo(-2, 2, 14, -6); });
  shape("#2a2320", () => { g.moveTo(60, -46); g.lineTo(82, -38); g.lineTo(59, -36); });
  g.strokeStyle = "rgba(150,180,200,0.5)";
  g.lineWidth = 1.2;
  for (let k = 0; k < 6; k++) { g.beginPath(); g.moveTo(-4 - k * 6, -6 + k * 5); g.lineTo(-34 - k * 6, 22 + k * 3); g.stroke(); }
  g.fillStyle = "#d9b35a";
  g.beginPath(); g.arc(48, -44, 3.2, 0, 7); g.fill();
  g.fillStyle = "#000";
  g.beginPath(); g.arc(48.6, -44, 1.7, 0, 7); g.fill();
  g.strokeStyle = "#2a1d14";
  g.lineWidth = 2.6;
  for (const k of [0, 12]) { g.beginPath(); g.moveTo(8 + k, 32); g.lineTo(10 + k, 50); g.stroke(); }
  g.restore();
}
// a slip's outline: a rectangle with its corners bitten in (海棠)
const begonia = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.arc(x + w, y, r, Math.PI, Math.PI / 2, true); g.lineTo(x + w, y + h - r); g.arc(x + w, y + h, r, -Math.PI / 2, Math.PI, true); g.lineTo(x + r, y + h); g.arc(x, y + h, r, 0, -Math.PI / 2, true); g.lineTo(x, y + r); g.arc(x, y, r, Math.PI / 2, 0, true); g.closePath(); };
// the whole plum tree, in the four leaves' units
function plum(g) {
  // the limbs: dabs of a loaded brush, dry along the lit side, knots and moss
  limbCurve.forEach(([curve, a, b], n) => {
    const len = curve.getLength(), steps = Math.ceil(len / 2.2);
    for (let k = 0; k <= steps; k++) {
      const u = k / steps, p = curve.getPoint(u), q = n * 977 + k, w = (a + (b - a) * u) * (0.86 + 0.28 * rand(Math.floor(q / 9)) + 0.1 * Math.sin(k * 0.13 + n));
      g.fillStyle = `rgba(${34 + rand(q) * 18},${24 + rand(q) * 12},${18 + rand(q) * 8},0.92)`;
      g.beginPath(); g.ellipse(p.x + (rand(q + 1) - 0.5) * w * 0.16, p.y + (rand(q + 2) - 0.5) * w * 0.16, w * 0.5, w * 0.46, rand(q + 3) * 3, 0, 7); g.fill();
      if (w > 9 && rand(q + 4) > 0.35) { g.fillStyle = `rgba(150,112,66,${0.12 + rand(q + 5) * 0.28})`; g.fillRect(p.x - w * 0.2 + rand(q + 6) * w * 0.3, p.y - w * 0.42 + rand(q + 7) * w * 0.34, 2 + rand(q + 8) * 9, 1 + rand(q + 9) * 1.8); }
      if (w > 14 && rand(q + 10) > 0.93) { g.fillStyle = "rgba(74,104,66,0.8)"; g.beginPath(); g.arc(p.x + (rand(q + 11) - 0.5) * w, p.y - w * 0.4, 2 + rand(q + 12) * 4, 0, 7); g.fill(); }
    }
  });
  // blossom and bud along the thinner wood, thick at the tips
  limbCurve.forEach(([curve, a, b], n) => {
    const count = Math.round(curve.getLength() / (a > 50 ? 90 : 17));
    for (let k = 0; k < count; k++) {
      const q = n * 311 + k * 7, u = 0.12 + 0.88 * Math.sqrt(rand(q)), p = curve.getPoint(u), off = 8 + a * (1 - u) * 0.4;
      const x = p.x + (rand(q + 1) - 0.5) * 2 * (off + 16), y = p.y + (rand(q + 2) - 0.5) * 2 * (off + 14);
      if (rand(q + 3) > 0.3) blossom(g, x, y, 11 + rand(q + 4) * 7, q);
      else { g.fillStyle = "#b23a48"; g.beginPath(); g.arc(x, y, 3.4 + rand(q + 5) * 2.4, 0, 7); g.fill(); g.fillStyle = "#3c2a1c"; g.beginPath(); g.arc(x, y + 3.6, 2, 0, 7); g.fill(); }
    }
  });
}
function screenPanel(i) {
  const [W, H] = LEAF, Q = 1.5;
  return paintWith([`/icons/languages/${SPOKEN[i].flag}.webp`], W * Q, H * Q, (g, _w, _h, [flag]) => {
    g.setTransform(Q, 0, 0, Q, 0, 0);
    // squares of gold leaf, no two quite alike, the ground showing at their laps
    g.fillStyle = "#a9803c";
    g.fillRect(0, 0, W, H);
    for (let y = 0; y * 86 < H; y++) for (let x = 0; x * 86 < W; x++) {
      const k = i * 400 + y * 20 + x, v = rand(k);
      g.fillStyle = `hsl(${39 + v * 5}, ${50 + rand(k + 1) * 10}%, ${49 + rand(k + 2) * 9}%)`;
      g.fillRect(x * 86 + 0.6, y * 86 + 0.6, 87, 87);
      g.strokeStyle = "rgba(90,58,18,0.16)";
      g.strokeRect(x * 86, y * 86, 86, 86);
    }
    for (let k = 0; k < 260; k++) { g.fillStyle = `rgba(${rand(k + i * 7) > 0.5 ? "255,226,150" : "92,56,16"},${0.05 + rand(k + 3) * 0.1})`; g.fillRect(rand(k + i * 31) * W, rand(k + i * 17 + 5) * H, 2 + rand(k) * 16, 1 + rand(k + 8) * 3); }
    g.save();
    g.translate(-i * W, 0);
    // the moon, behind everything, and a drift of cloud under it
    const moon = g.createRadialGradient(1790, 640, 20, 1790, 640, 120);
    moon.addColorStop(0, "#f6ecd2");
    moon.addColorStop(0.94, "#eadcb4");
    moon.addColorStop(1, "rgba(234,220,180,0)");
    g.fillStyle = moon;
    g.beginPath(); g.arc(1790, 640, 120, 0, 7); g.fill();
    for (let k = 0; k < 9; k++) {
      const x = k * 250 + rand(k) * 120, y = 1225 + rand(k + 4) * 80, m = g.createRadialGradient(0, 0, 10, 0, 0, 170);
      m.addColorStop(0, "rgba(246,232,196,0.5)");
      m.addColorStop(1, "rgba(246,232,196,0)");
      g.save(); g.translate(x, y); g.scale(1.5, 0.3); g.fillStyle = m; g.fillRect(-170, -170, 340, 340); g.restore();
    }
    plum(g);
    for (let k = 0; k < 34; k++) { g.fillStyle = "rgba(240,190,185,0.85)"; g.beginPath(); g.ellipse(rand(k * 3 + 900) * 2048, 1080 + rand(k * 5 + 900) * 260, 5, 3, rand(k) * 3, 0, 7); g.fill(); } // petals coming down
    magpie(g, 1262, 822, 0.92, true, 0.04);
    magpie(g, 742, 852, 0.84, false, -0.06);
    g.restore();

    // the slip: cream paper flecked with gold, in a double line of cinnabar
    const s = SPOKEN[i], sx = 74, sy = 84, sw = W - 148, sh = 590;
    g.save();
    g.shadowColor = "rgba(50,28,6,0.45)";
    g.shadowBlur = 14;
    g.shadowOffsetY = 5;
    g.fillStyle = "#f2e7cc";
    begonia(g, sx, sy, sw, sh, 26);
    g.fill();
    g.restore();
    g.save();
    begonia(g, sx, sy, sw, sh, 26);
    g.clip();
    ricePaper(g, sx, sy, sw, sh, "#f2e7cc", 40 + i);
    for (let k = 0; k < 130; k++) { g.fillStyle = `rgba(196,150,58,${0.2 + rand(k + i * 50) * 0.4})`; g.fillRect(sx + rand(k * 2 + i) * sw, sy + rand(k * 3 + i) * sh, 1 + rand(k) * 5, 1 + rand(k + 1) * 4); }
    g.restore();
    g.strokeStyle = "#9c2f25";
    g.lineWidth = 3;
    begonia(g, sx + 9, sy + 9, sw - 18, sh - 18, 24);
    g.stroke();
    g.lineWidth = 1;
    begonia(g, sx + 15, sy + 15, sw - 30, sh - 30, 22);
    g.stroke();
    medallion(g, W / 2, sy + 146, 98, "#8d2a22", () => {
      if (flag) { const h = 200, w = (h * flag.width) / flag.height; g.drawImage(flag, W / 2 - w * s.mid, sy + 146 - h / 2, w, h); }
    });
    [...s.zh].forEach((c, k) => brushChar(g, c, W / 2 + (k ? -50 : 50), sy + 322, 92, "#17120f", 0.025)); // read from the right
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillStyle = "#1d1714";
    fitText(g, s.name.toUpperCase(), W / 2, sy + 414, sw - 56, 50, 700, SERIF);
    g.fillStyle = "#9c2f25";
    g.fillRect(W / 2 - 46, sy + 449, 92, 2.5);
    fitText(g, s.hello, W / 2, sy + 502, sw - 60, 56, 500, `${SERIF.replace(", serif", "")}, ${KAI}`);
  });
}
// black lacquer painted in gold (描金): ruyi clouds about a longevity roundel, in a fretted border
function goldLacquer(w, h, roundel) {
  return paint(w, h, (g) => {
    g.fillStyle = "#120c0a";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = g.fillStyle = "#c79a45";
    g.lineWidth = 3;
    g.strokeRect(9, 9, w - 18, h - 18);
    g.lineWidth = 1.4;
    g.strokeRect(16, 16, w - 32, h - 32);
    const curl = (x, y, r, d) => { g.beginPath(); for (let a = 0; a < 8.6; a += 0.2) { const q = r * (1 - a / 9.6); g.lineTo(x + Math.cos(a) * q * d, y - Math.sin(a) * q); } g.stroke(); };
    const cloud = (x, y, r, d) => { g.lineWidth = Math.max(2, r * 0.1); curl(x, y, r, d); curl(x + d * r * 1.7, y + r * 0.25, r * 0.72, -d); curl(x - d * r * 1.35, y + r * 0.35, r * 0.6, d); g.beginPath(); g.moveTo(x - d * r * 1.9, y + r * 1.02); g.quadraticCurveTo(x, y + r * 1.5, x + d * r * 3.6, y + r * 0.95); g.stroke(); };
    const r = h * (roundel ? 0.13 : 0.2);
    for (const d of [-1, 1]) { cloud(w / 2 + d * w * 0.27, h * (roundel ? 0.36 : 0.44), r, d); if (roundel) cloud(w / 2 + d * w * 0.3, h * 0.72, r * 0.8, -d); }
    if (!roundel) return;
    g.lineWidth = 4;
    g.beginPath(); g.arc(w / 2, h / 2, h * 0.27, 0, 7); g.stroke();
    g.font = `${h * 0.36}px ${KAI}`;
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.fillText("壽", w / 2, h / 2 + 3);
  });
}
function FoldingScreen() {
  const tex = useMemo(() => {
    const lacquer = (map) => reflects(new THREE.MeshStandardMaterial({ map, roughness: 0.24, side: THREE.DoubleSide }), 0.22);
    return {
      leaves: [0, 1, 2, 3].map((i) => reflects(new THREE.MeshStandardMaterial({ map: screenPanel(i), roughness: 0.62, metalness: 0.12, side: THREE.DoubleSide }), 0.12)),
      skirt: lacquer(goldLacquer(512, 270, true)),
      crest: lacquer(goldLacquer(512, 130, false)),
    };
  }, []);
  const PW = 0.6, fold = 0.3, F = 0.036, IN = PW - F * 2; // a leaf's width, its frame, what is inside
  // up a leaf: the foot, the lacquered skirt, the painting, the lacquered head
  const ROWS = { skirt: [0.17, 0.45], leaf: [0.49, 0.49 + (IN * LEAF[1]) / LEAF[0]] }, HEAD = [ROWS.leaf[1] + 0.04, ROWS.leaf[1] + 0.04 + 0.134], TOP = HEAD[1] + F;
  // the leaves zigzag: each turned alternately about its hinge with the last
  const panels = [];
  let hx = -((4 * PW * Math.cos(fold)) / 2), hz = 0;
  for (let i = 0; i < 4; i++) {
    const a = i % 2 ? -fold : fold;
    panels.push({ x: hx + (Math.cos(a) * PW) / 2, z: hz - (Math.sin(a) * PW) / 2, a });
    hx += Math.cos(a) * PW;
    hz -= Math.sin(a) * PW;
  }
  const mid = ([a, b]) => (a + b) / 2, Sheet = ({ at, m }) => <mesh material={m} position-y={mid(at)}><planeGeometry args={[IN, at[1] - at[0]]} /></mesh>;
  return (
    <group position={[C.x, 0, C.z]}>
      {panels.map((p, i) => (
        <group key={i} position={[p.x, 0, p.z]} rotation-y={p.a}>
          {[-1, 1].map((s) => (
            <group key={s} position-x={s * (PW / 2 - F / 2)}>
              <Box s={[F, TOP - 0.02, F]} m={M.zitan} position-y={0.02 + (TOP - 0.02) / 2} />
              {/* a brass shoe, a ball on the post, and the hinges between leaves */}
              <Soft s={[F + 0.007, 0.085, F + 0.007]} r={0.004} m={M.brass} position-y={0.0425} />
              <mesh material={M.brass} position-y={TOP + 0.014} scale={[1, 1.1, 1]}><sphereGeometry args={[0.017, 20, 14]} /></mesh>
              {[0.6, 1.62].map((y) => <Cyl key={y} r={0.008} h={0.07} seg={12} m={M.brass} position={[s * F * 0.5, y, 0]} />)}
            </group>
          ))}
          {[ROWS.skirt[0] - F / 2, mid([ROWS.skirt[1], ROWS.leaf[0]]), mid([ROWS.leaf[1], HEAD[0]]), HEAD[1] + F / 2].map((y) => <Box key={y} s={[IN, F, F * 0.9]} m={M.zitan} position-y={y} />)}
          {/* the apron under the skirt, cut in a cloud */}
          {[-1, 1].map((s) => <Box key={s} s={[0.13, 0.03, 0.018]} m={M.zitan} position={[s * (IN / 2 - 0.065), ROWS.skirt[0] - F - 0.013, 0]} rotation-z={-s * 0.14} />)}
          <Sheet at={ROWS.leaf} m={tex.leaves[i]} />
          <Sheet at={ROWS.skirt} m={tex.skirt} />
          <Sheet at={HEAD} m={tex.crest} />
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
// the rolls are hand work, and are given longer: from, to, how many times slower the ceremony's clock runs
const LINGER = [[17, 20.1, 1.9], [33.5, 36.7, 1.9]];
const LOOP = LINGER.reduce((n, [a, b, k]) => n + (b - a) * (k - 1), END);
function ceremony(u) {
  for (const [a, b, k] of LINGER) {
    if (u <= a) return u;
    if (u < a + (b - a) * k) return a + (u - a) / k;
    u -= (b - a) * (k - 1);
  }
  return u;
}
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
const KP = { x: 0, y: 0, z: 0, tilt: 0, pour: 0, tx: 0, ty: 0, tz: 0 };
const PP = { x: 0, y: 0, z: 0, yaw: 0, tilt: 0, pour: 0, mode: "", tx: 0, ty: 0, tz: 0, cup: -1, tipY: 0, drop: 0 };
const LP = { x: 0, y: 0, z: 0, yaw: 0, tilt: 0, spin: 0 };
const CP = [0, 1, 2].map(() => ({ x: 0, y: 0, z: 0, yaw: 0, tip: 0, spin: 0, pour: 0, next: 0 }));
const _col = new THREE.Color();
// a stream leaves the spout going forward: how far ahead of the lip it lands, having fallen h
const drift = (h) => 0.075 * Math.sqrt(Math.max(0, h));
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
    KP.x = lerp(KP.x, tx - px - drift(h), k);
    KP.tx = tx;
    KP.tz = tz;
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
    const hx = tx, hy = ty + h - py, hz = tz - px - drift(h);
    const [qx, qy] = tipAt(POT_TIP, 0);
    const hover = [tx, ty + h - qy + 0.03, tz - qx - drift(h)];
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
const ROLL = { tip: 1.42, over: 0.49, up: 0.0434 };
function cupPose(t, i, o) {
  o.x = CUP_AT[i][0];
  o.y = TRAY_H;
  o.z = CUP_AT[i][1];
  o.yaw = 0;
  o.tip = 0;
  o.spin = 0;
  // 滾杯: each cup in turn is lifted, laid on its side over the next with its lip down in the water there, rolled once
  // round on that rim, and set back. ROLL is where it then rests, worked out from the cup's own outline: how far it is
  // tipped, how far over (of the way to the next) and how high its foot is
  o.pour = 0;
  for (const a0 of ROLLS) {
    const k2 = ORDER.indexOf(i), j = ORDER[(k2 + 1) % 3], u = t - a0 - k2;
    if (u <= 0 || u >= 1) continue;
    const dx = CUP_AT[j][0] - o.x, dz = CUP_AT[j][1] - o.z;
    const up = ss(0, 0.17, u) - ss(0.84, 1, u), over = ss(0.07, 0.3, u) - ss(0.72, 0.93, u);
    o.yaw = Math.atan2(-dz, dx);
    o.tip = ROLL.tip * over;
    o.spin = ss(0.29, 0.73, u) * Math.PI * 2 - o.yaw; // the way it is turned to tip is taken back out: the cup itself never jumps round
    o.x += dx * ROLL.over * over;
    o.z += dz * ROLL.over * over;
    o.y += ROLL.up * up + 4 * over * (1 - over) * 0.012;
    o.next = j;
    o.pour = u < 0.5 ? over : 1; // how much of its water has been let go
  }
  // 請茶: each cup is set before its guest; after the pause, back to the tray
  const serve = ss(43.7 + i * 0.4, 44.5 + i * 0.4, t) * (1 - ss(51.5, 53, t));
  o.z += serve * 0.1;
  o.y += 4 * serve * (1 - serve) * 0.02 - serve * TRAY_H;
}

// the rinsing water in the tray: it fills the basin, comes up through the holes and stands over the plate from rim to
// rim, then drains away before the tea is served. [time, height]
const FLOOD = [[14.5, 0.0055], [16.6, 0.0118], [17.8, 0.0143], [20.1, 0.0158], [27.4, 0.0146], [29.6, 0.0166], [37, 0.0166], [41, 0.0105], [52, 0.0105], [54, 0.0055]];
function floodAt(t) {
  for (let i = 1; i < FLOOD.length; i++) if (t < FLOOD[i][0]) return lerp(FLOOD[i - 1][1], FLOOD[i][1], ss(FLOOD[i - 1][0], FLOOD[i][0], t));
  return FLOOD[0][1];
}
const trayR = (y) => (y < 0.013 ? lerp(0.07, 0.085, clamp((y - 0.006) / 0.007, 0, 1)) : lerp(0.085, 0.088, (y - 0.013) / 0.0065)); // the tray's inside, at a height

// what slips through the spout with the tea: a few bits of opened leaf, some afloat and dark, some just under, amber
// with the liquor over them. Set out for a full cup (its surface 1 across), and drifting round together
const BITS = 7;
const leafBit = (() => {
  const g = new THREE.PlaneGeometry(1, 1, 8, 2), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) * 2, side = p.getY(i) * 2, wide = 0.2 * Math.pow(Math.max(0, 1 - x * x), 0.7) * (1 - 0.3 * x); // pointed at both ends, fuller toward the stalk
    p.setXYZ(i, x * 0.5, 0.05 * Math.abs(side) + 0.07 * x * x, side * wide + 0.06 * x * x);
  }
  g.computeVertexNormals();
  return g;
})();
function fillBits(mesh, cup) {
  if (!mesh) return;
  for (let i = 0; i < BITS; i++) {
    const k = cup * 17 + i * 5 + 900, a = i * 2.4 + rand(k) * 0.9, q = 0.2 + 0.52 * Math.sqrt(rand(k + 1)), under = i > 2, l = (i < 5 ? 0.34 : 0.17) * (0.8 + rand(k + 2) * 0.45);
    mesh.setMatrixAt(i, _m.compose(_p.set(Math.cos(a) * q, under ? 0.004 : 0.012, Math.sin(a) * q), _q.setFromEuler(_e.set(0, rand(k + 3) * 6.3, 0)), _s.set(l, under ? 0.05 : l * 0.8, l)));
    mesh.setColorAt(i, _col.set(under ? ["#93571b", "#a0641f"][i % 2] : ["#3d3a1c", "#54401d", "#464420"][i % 3]));
  }
  mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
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

const from = new THREE.Vector3(), to = new THREE.Vector3();
// tongues of flame round the bowl's edge and in its middle, and two small ones in the fire door
const TONGUES = [...Array.from({ length: 9 }, (_, i) => [Math.cos(i * 0.698) * 0.04, 0.134, Math.sin(i * 0.698) * 0.04, 0.036, 0.062 + 0.02 * rand(i + 3)]), [0, 0.136, 0, 0.05, 0.07], [0.016, 0.137, -0.012, 0.04, 0.06], [-0.009, 0.036, 0.0635, 0.024, 0.034], [0.01, 0.036, 0.0635, 0.022, 0.028]];
function TeaSet() {
  const p = useRef({ flows: [{ head: 0, tail: 0 }, { head: 0, tail: 0 }, { head: 0, tail: 0 }], bits: [], sprays: [], cups: [[], [], []], steam: [], levels: [0, 0, 0], tint: [0, 0, 0], last: 0, key: "" });
  const set = (k, i, j) => (el) => {
    if (!el) return;
    if (i === undefined) p.current[k] = el;
    else if (j === undefined) p.current[k][i] = el;
    else p.current[k][i][j] = el;
  };
  const wet = useMemo(() => ({ stream: streamGeometry(), jets: [streamMaterial(), streamMaterial(), streamMaterial()], cups: [0, 1, 2].map(() => surfaceMaterial("#e4ba5c", 2.6)), tray: Object.assign(surfaceMaterial("#d8c48a", 1.2, "#9fb0ac"), { transparent: true, opacity: 0.4, depthWrite: false }), pot: surfaceMaterial("#c9d6d0", 1.4, "#7a3a26"), sprays: [spray(), spray()], steam: [0, 1, 2, 3, 4].map(steamMaterial) }), []);
  const fire = useMemo(() => ({ flames: flames(TONGUES), sparks: sparks() }), []);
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

  useFrame(({ clock, size, viewport }, dt) => {
    const here = getCentre().here;
    // elsewhere it stands still. Not hidden: the fire's lamp would go too, and with one lamp fewer every shader in the
    // building is another shader
    if (here !== "studio" && here !== null) return;
    const r = p.current, T0 = clock.elapsedTime, t = ceremony((T0 % (LOOP * SLOW)) / SLOW), dtc = Math.min(dt, 0.05) / SLOW;
    if (t < r.last) {
      r.levels.fill(0);
      r.tint.fill(0);
    }
    r.last = t;

    // the fire: fanning brings it up; it eases off again as the guests drink
    const fan = ss(0.2, 0.7, t) - ss(4.8, 5.3, t);
    // a stroke of the fan: a quick push at the fire door, a slower draw back. `swing` is where it is (1 at the door),
    // `gust` the air it is sending, felt a moment after
    const beat = (T0 * 1.9) % 1, swing = beat < 0.36 ? ss(0, 0.36, beat) : 1 - ss(0.36, 1, beat);
    const gust = fan * ss(0.1, 0.34, beat) * (1 - ss(0.4, 0.95, beat));
    const heat = 0.3 + 0.7 * ss(0.3, 5, t) - 0.4 * ss(44, 53, t), flick = 1 + 0.08 * Math.sin(T0 * 13) * Math.sin(T0 * 5.3) + 0.45 * gust;
    r.ember.material.emissiveIntensity = 0.4 + 2.0 * heat * flick; // the shared charcoal material, reached through one of its meshes
    r.ember.material.userData.uTime.value = T0;
    r.flames.material.uniforms.uTime.value = T0;
    r.flames.material.uniforms.uHeat.value = clamp(heat * (0.85 + 0.35 * fan), 0, 1.2);
    r.flames.material.uniforms.uGust.value += (gust - r.flames.material.uniforms.uGust.value) * (1 - Math.exp(-dt / 0.07));
    r.sparks.material.uniforms.uTime.value = T0;
    r.sparks.material.uniforms.uOn.value = 0.12 + 0.75 * fan; // the fan throws them up
    r.sparks.material.uniforms.uSize.value = size.height * viewport.dpr * 0.012;
    r.fire.intensity = 0.15 + 0.8 * heat * flick;
    // held low before the door by the end of its handle, its face to the fire, and swung from there
    r.fan.position.set(lerp(FAN_AT[0], STOVE_AT[0] + 0.012, fan), lerp(0.004, 0.012, fan) + 4 * fan * (1 - fan) * 0.06, lerp(FAN_AT[1], STOVE_AT[1] + 0.215 - 0.012 * swing, fan));
    r.fan.rotation.set(lerp(-Math.PI / 2, 0.42 - 0.86 * swing, fan), 0.08 * Math.sin(T0 * 1.3) * fan, lerp(-1.45, -0.06, fan)); // flat, feathers toward the pot wash, clear of the tile and the table edge

    // the kettle and its jet
    kettlePose(t);
    r.kettle.position.set(KP.x, KP.y, KP.z);
    r.kettle.rotation.z = -KP.tilt;
    const [kx, ky] = tipAt(KET_TIP, KP.tilt);
    from.set(KP.x + kx, KP.y + ky, KP.z);
    to.set(KP.tx, KP.ty, KP.tz);
    const ketLands = flow(r.ketJet, r.flows[0], KP.pour > 0.05, dtc, from, to, 0.0056 * (0.45 + 0.55 * KP.pour), T0);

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
    from.set(PP.tx, PP.tipY, PP.tz - drift(PP.tipY - PP.ty));
    to.set(PP.tx, PP.ty - 0.012, PP.tz); // down into the cup, not to its rim
    const potLands = flow(r.potJet, r.flows[1], PP.pour > 0.05, dtc, from, to, 0.0043 * (0.45 + 0.55 * PP.pour), T0);
    if (PP.pour > 0.05) {
      liquor(pourS, r.potJet.material.attenuationColor);
      r.potJet.material.attenuationDistance = lerp(0.3, 0.012, Math.min(1, pourS * 2));
    }
    // drops where the streams land
    [[ketLands && KP.pour > 0.3, KP, 0], [potLands && PP.pour > 0.3 && PP.cup >= 0, PP, -0.012]].forEach(([on, at, sunk], i) => {
      const sp = r.sprays[i], u = sp.material.uniforms;
      u.uOn.value += ((on ? 1 : 0) - u.uOn.value) * (1 - Math.exp(-dt / 0.08));
      sp.visible = u.uOn.value > 0.03;
      if (on) sp.position.set(at.tx, at.ty + sunk, at.tz);
      u.uTime.value = T0;
      u.uSize.value = size.height * viewport.dpr * 0.011;
      liquor(i ? pourS : 0, u.uColour.value);
    });
    const drop = r.drop;
    drop.visible = PP.drop > 0;
    if (drop.visible) {
      const f = ((t * 1000) % 320) / 320;
      drop.position.set(PP.tx, PP.tipY - f * f * (PP.tipY - PP.ty), PP.tz);
      liquor(s * 1.1, drop.material.color);
    }

    // the water in the pot, seen while its lid is off: three fills, each poured away
    const full = Math.max(ss(11.7, 13.2, t) * (1 - ss(14.9, 15.4, t)), ss(23.7, 24.6, t) * (1 - ss(28.3, 28.8, t)), ss(30.7, 32.6, t) * (1 - ss(38.6, 40, t)));
    r.potWater.visible = full > 0.02;
    r.potWater.position.y = lerp(0.032, 0.0475, full);
    liquor(t > 22 ? 0.12 + 0.6 * strength(t) : 0, r.potWater.material.color);
    stand(r.potWater, dt, T0, ketLands && KP.pour > 0.3 ? 1 : 0, (KP.tx - POT_AT[0]) / 0.0235, -(KP.tz - POT_AT[1]) / 0.0235);
    r.wash.material.userData.u.uTime.value = T0;

    // the cups: rolled, filled, drunk
    let tipping = 0;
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
      if (o.pour > 0) {
        // it runs out over the lip as the cup goes over, into the next one, and from there into the tray
        const left = 1 - ss(0.2, 0.85, o.pour), n = o.next;
        if (lv > left) {
          if (lv > 0.06 && o.tip > 0.45) {
            tipping = 1;
            const across = 0.0285 * Math.cos(o.tip) + 0.029 * Math.sin(o.tip), high = o.y + 0.029 * Math.cos(o.tip) - 0.0285 * Math.sin(o.tip);
            from.set(o.x + across * Math.cos(o.yaw), high, o.z - across * Math.sin(o.yaw));
            to.set(CUP_AT[n][0], Math.min(high - 0.002, TRAY_H + 0.024), CUP_AT[n][1]);
          }
          lv = left;
        }
      }
      if (t > 45.6 + i * 0.25 && t <= 51) lv = Math.max(0.15, lv - dtc * 0.07); // three sips: 喝 · 飲 · 品
      if (t > 51) lv = Math.max(0, lv - dtc * 0.5);
      r.levels[i] = lv;
      liq.visible = lv > 0.03;
      // the surface stays level as the cup goes over: longer toward the low side, shorter toward the high one
      const y = 0.0065 + lv * 0.0205, R = cupR(y) - 0.0015, low = R * 0.88 / Math.max(0.42, Math.cos(o.tip + 0.5)), high = R * 0.88 / Math.cos(o.tip - 0.5), flat = o.tip < 0.01;
      liq.position.set(flat ? 0 : y * Math.sin(o.tip) + (low - high) / 2, flat ? y : y * Math.cos(o.tip), 0);
      liq.scale.set(flat ? R : (low + high) / 2, R, 1);
      // the leaf in it, once it is tea
      const bits = r.bits[i], leafy = ss(0.3, 0.5, r.tint[i]) * ss(0.04, 0.14, lv);
      bits.visible = flat && leafy > 0.01;
      bits.position.y = y;
      bits.scale.setScalar(R * Math.max(0.001, leafy));
      bits.rotation.y = i * 2 + T0 * 0.07 + 0.12 * Math.sin(T0 * 0.5 + i);
      liquor(r.tint[i], liq.material.color);
      stand(liq, dt, T0, PP.cup === i && potLands && PP.pour > 0.3 ? 1 : PP.cup === i && PP.drop > 0 ? 0.4 : 0);
    }

    flow(r.cupJet, r.flows[2], tipping > 0, dtc, from, to, 0.0034, T0);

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
    const flood = floodAt(t);
    r.trayWater.position.y = flood;
    r.trayWater.scale.setScalar(trayR(flood));
    liquor(0.03 + 0.2 * ss(27.5, 30, t), r.trayWater.material.color);
    stand(r.trayWater, dt, T0, PP.mode === "over" && potLands ? 0.6 : tipping ? 0.4 : 0, tipping ? (to.x - TRAY_AT[0]) / 0.086 : (PP.tx - TRAY_AT[0]) / 0.086, -((tipping ? to.z : PP.tz) - TRAY_AT[1]) / 0.086);

    // steam: off the kettle once it is near the boil, off the served cups while they are warm
    const ketSteam = ss(2.5, 5, t) * (1 - KP.pour) * (KP.tilt < 0.05 ? 1 : 0.3);
    // at the full boil the kettle's lid chatters
    r.ketLid.position.y = ketSteam > 0.8 && KP.y > STOVE_H - 0.01 ? Math.abs(Math.sin(T0 * 29)) * 0.0014 : 0;
    // one wisp from the kettle, one from wherever boiling water is landing (or from the open pot), one from each cup
    for (let i = 0; i < 5; i++) {
      const sp = r.steam[i], u = sp.material.uniforms;
      let a;
      if (i === 0) {
        a = ketSteam;
        sp.position.set(KP.x, KP.y + 0.088, KP.z);
      } else if (i === 1) {
        a = Math.max(ketLands ? 0.9 : 0, 0.55 * full * (LP.y > SAUCER_H + POT_H + 0.004 || Math.hypot(LP.x - POT_AT[0], LP.z - POT_AT[1]) > 0.02 ? 1 : 0));
        sp.position.set(POT_AT[0], SAUCER_H + POT_H - 0.004, POT_AT[1]);
      } else {
        const o = CP[i - 2];
        a = r.levels[i - 2] > 0.1 && o.tip < 0.1 ? 0.35 + 0.45 * ss(37.7, 40, t) : 0;
        sp.position.set(o.x, o.y + CUP_H - 0.008, o.z);
      }
      u.uOn.value += (a - u.uOn.value) * (1 - Math.exp(-dt / 0.5)); // steam gathers and clears slowly
      u.uTime.value = T0;
      sp.visible = u.uOn.value > 0.01;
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
            <mesh ref={set("flames")} {...fire.flames} frustumCulled={false} raycast={() => null} />
            <points ref={set("sparks", undefined)} {...fire.sparks} position-y={0.15} frustumCulled={false} raycast={() => null} />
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
        <mesh ref={set("ketJet")} geometry={wet.stream} material={wet.jets[0]} visible={false} frustumCulled={false} />

        {/* the pot's saucer and the cup tray: rolled rims, pierced plates over the basins the water drains into */}
        <mesh geometry={GEO.tray} material={M.porcelainIn} position={[POT_AT[0], 0, POT_AT[1]]} scale={[0.72, 0.75, 0.72]} />
        <mesh material={mats.plate} position={[POT_AT[0], SAUCER_H, POT_AT[1]]} rotation-x={-Math.PI / 2}>
          <circleGeometry args={[0.0615, 40]} />
        </mesh>
        <mesh geometry={GEO.tray} material={M.porcelainIn} position={[TRAY_AT[0], 0, TRAY_AT[1]]} />
        <mesh ref={set("trayWater")} material={wet.tray} position={[TRAY_AT[0], 0.006, TRAY_AT[1]]} rotation-x={-Math.PI / 2} scale={0.078}>
          <circleGeometry args={[1, 40]} />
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
            <mesh ref={set("wash")} userData={LIVE} material={M.water} position-y={0.036} rotation-x={-Math.PI / 2} scale={0.0715}>
              <circleGeometry args={[1, 48]} />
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
            <mesh ref={set("potWater")} material={wet.pot} rotation-x={-Math.PI / 2} scale={0.0235} visible={false}>
              <circleGeometry args={[1, 32]} />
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
        <mesh ref={set("cupJet")} geometry={wet.stream} material={wet.jets[2]} visible={false} frustumCulled={false} />
        <mesh ref={set("potJet")} geometry={wet.stream} material={wet.jets[1]} visible={false} frustumCulled={false} />
        {wet.sprays.map((s, i) => <points key={i} ref={set("sprays", i)} {...s} visible={false} frustumCulled={false} raycast={() => null} />)}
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
              </group>
            </group>
            {/* the liquor and its leaf, outside the turning: they stay level */}
            <mesh ref={set("cups", i, 3)} material={wet.cups[i]} rotation-x={-Math.PI / 2} visible={false}>
              <circleGeometry args={[1, 40]} />
            </mesh>
            <group ref={set("bits", i)} visible={false}>
              <instancedMesh ref={(el) => fillBits(el, i)} args={[leafBit, M.cupLeaf, BITS]} frustumCulled={false} raycast={() => null} />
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
        {wet.steam.map((m, i) => (
          <mesh key={i} ref={set("steam", i)} material={m} scale={i === 0 ? [0.1, 0.19, 1] : i === 1 ? [0.08, 0.15, 1] : [0.05, 0.1, 1]} visible={false} frustumCulled={false} raycast={() => null}>
            <planeGeometry />
          </mesh>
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
  return (
    <group userData={BAKE}>
      <Room />
      <Lanterns />
      <Piece focus="hall" at={[HX, 2.1, -11.5]} box={[5.4, 4, 0.6]}><Hall /></Piece>
      <Piece focus="table" at={[T.x, 0.6, T.z]} box={[2.2, 1.2, 0.95]}><PaintingTable /></Piece>
      <CurioShelf />
      <Piece focus="sphere" at={[G.x, 1.0, G.z]} box={[1.7, 2, 1.7]}><Armillary x={G.x} z={G.z} /></Piece>
      <Piece focus="screen" at={[C.x, 1.02, C.z - 0.05]} box={[2.25, 2, 0.4]}><FoldingScreen /></Piece>
      <Piece focus="tea" at={[TEA.x, 0.42, TEA.z]} box={[2.35, 0.84, 1.15]}><group userData={LIVE}><TeaSet /></group></Piece>
      <Radio room="studio" ry={0.12} />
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
