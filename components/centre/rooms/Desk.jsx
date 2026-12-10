"use client";

// The front desk (contact): the building's reception, where a visitor writes to Eddy. A terrazzo hall with a green
// wainscot; the reception counter (walnut, fluted, a marble top) with its bell, the visitor badges and the guest
// book; behind it a credenza and the pigeonhole rack, letters waiting in the slots, under the house's name and a
// clock that keeps real time. In front of the counter stands the visitors' writing table: the typewriter (the hero,
// see Typewriter.jsx), a banker's lamp, envelopes, a pen and the post tray where a finished letter is dropped.
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { ROOMS, DESK } from "@/lib/centre/world";
import { getCentre, setCentre } from "@/lib/centre/store";
import { SFX } from "@/lib/sfx";
import Typewriter from "./Typewriter";

const R = ROOMS.desk;
const WX = R.x0 + 0.175, WZ = R.z0 + 0.175, FZ = R.z1 - 0.175, RX = R.x1 - 0.175; // inner wall faces
const C = DESK.counter, TB = DESK.table, MC = DESK.machine;
const BORDER = 0.55; // the terrazzo's dark border band, wall to brass strip
const RACK = { x: C.x, w: 3.2, h: 1.5, d: 0.32, cols: 10, rows: 5 };

// the pendant's turned and blown parts, as lathe profiles (radius, height)
const lathe = (pts, seg = 32) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);
const PENDANT = {
  canopy: lathe([[0, 0], [0.012, 0], [0.02, 0.004], [0.06, 0.02], [0.072, 0.035], [0.075, 0.04], [0, 0.04]]),
  fitter: lathe([[0.05, 0], [0.058, 0], [0.06, 0.008], [0.066, 0.012], [0.07, 0.03], [0.06, 0.04], [0.024, 0.05]]),
  // the globe: from the lip of its neck, out round the ball and closed at the bottom
  globe: lathe([[0.056, 0.012], [0.056, -0.008], [0.06, -0.02], [0.1, -0.045], [0.145, -0.09], [0.168, -0.15], [0.17, -0.19], [0.16, -0.25], [0.13, -0.3], [0.08, -0.335], [0, -0.348]], 36),
};

// ---- shared materials ----
const S = (color, roughness = 0.7, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
const M = {
  walnut: S("#4e3322", 0.5),
  walnutDark: S("#3a261a", 0.55),
  oak: S("#a57a4f", 0.6),
  marble: S("#e4ded2", 0.22),
  wainscot: S("#4f6b63", 0.6),
  wainscotDark: S("#3f5751", 0.65),
  brass: S("#b8904f", 0.3, { metalness: 0.85 }),
  ink: S("#23201d", 0.6),
  leather: S("#2f4a3a", 0.7),
  cream: S("#efe6d2", 0.9),
  kraft: S("#d4b98e", 0.9),
  blue: S("#a9bccb", 0.9),
  rose: S("#d8b4a6", 0.9),
  pot: S("#b8643f", 0.8),
  potTeal: S("#4f8a96", 0.5),
  soil: S("#3a2a1e", 1),
  leaf: S("#5d8a56", 0.7, { side: THREE.DoubleSide }),
  leaf2: S("#7aa268", 0.7, { side: THREE.DoubleSide }),
  shade: S("#1f5a3c", 0.15, { side: THREE.DoubleSide }),
  opal: new THREE.MeshStandardMaterial({ color: "#fff6e6", emissive: "#ffe2b0", emissiveIntensity: 1.6, roughness: 0.4 }),
  bulb: new THREE.MeshBasicMaterial({ color: new THREE.Color(3, 2.4, 1.5), toneMapped: false }),
};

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
const display = () => getComputedStyle(document.documentElement).getPropertyValue("--font-display").trim() || "Georgia, serif";

// terrazzo: a warm grey ground thick with marble chips, and brass divider strips in a large grid
// Venetian terrazzo, as it is poured: marble chips graded from grit to thumbnail size (many small, few large),
// angular as they come from the crusher, set in a tinted cement matrix with a fine sand between them, ground flat
// and polished. The field is laid in bays between brass divider strips; a darker border runs round the walls.
function terrazzo(matrix = "#b9b0a2", chips = ["#e8e2d6", "#8c8378", "#d6c3a5", "#6f665d", "#c9a68a", "#f3efe7"], repeat = [(R.x1 - R.x0) / 2.4, (R.z1 - R.z0) / 2.4], strips = true, seed = 0) {
  return paint(1024, 1024, (g, w, h) => {
    g.fillStyle = matrix;
    g.fillRect(0, 0, w, h);
    // the sand in the matrix
    for (let i = 0; i < 14000; i++) {
      g.fillStyle = rand(i + seed) > 0.5 ? "rgba(255,255,255,0.10)" : "rgba(0,0,0,0.10)";
      g.fillRect(rand(i + 1 + seed) * w, rand(i + 2 + seed) * h, 1.2, 1.2);
    }
    // chips: a power-law of sizes, each an irregular polygon with a lighter polished face
    for (let i = 0; i < 4200; i++) {
      const k = i * 7 + seed, size = 1.5 + Math.pow(rand(k), 3.2) * 13, x = rand(k + 1) * w, y = rand(k + 2) * h;
      const n = 5 + Math.floor(rand(k + 3) * 3), a0 = rand(k + 4) * 6.3;
      g.fillStyle = chips[Math.floor(rand(k + 5) * chips.length)];
      g.beginPath();
      for (let j = 0; j < n; j++) {
        const a = a0 + (j / n) * Math.PI * 2, rr = size * (0.55 + rand(k + 6 + j) * 0.6);
        j ? g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr) : g.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
      }
      g.closePath();
      g.fill();
      if (size > 6) {
        g.fillStyle = "rgba(255,255,255,0.12)";
        g.fill();
      }
    }
    if (strips) {
      // the brass strip at the bay's edge, 3 mm or so, catching the light
      g.fillStyle = "#c9a15a";
      g.fillRect(0, 0, w, 3);
      g.fillRect(0, 0, 3, h);
      g.fillStyle = "rgba(255, 236, 190, 0.6)";
      g.fillRect(0, 1, w, 1);
      g.fillRect(1, 0, 1, h);
    }
  }, repeat);
}
function plaster() {
  return paint(256, 256, (g, w, h) => {
    g.fillStyle = "#ddd3c2";
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 1400; i++) {
      g.fillStyle = rand(i) > 0.5 ? `rgba(255,250,240,${rand(i + 1) * 0.12})` : `rgba(120,100,70,${rand(i + 2) * 0.07})`;
      g.fillRect(rand(i + 3) * w, rand(i + 4) * h, 2 + rand(i + 5) * 14, 2 + rand(i + 6) * 10);
    }
  }, [6, 2]);
}
// The rug under the writing table, drawn as a hand-knotted Persian village rug (a Heriz) is laid out: a madder-red
// field with a large indigo medallion in the middle, its stepped, hooked outline geometric (village weavers work
// from memory, not a cartoon); quarter-medallions in the corners (the spandrels) echoing it; small motifs scattered
// over the field; a main border of repeating rosettes between narrow guard stripes; an overcast selvedge down the
// long sides. Two things a real one has that a printed one does not: abrash, the bands of slightly different red
// where a new dye lot was started, and the knots themselves, a fine grid of pile. The warp ends come out at the
// short ends as the fringe (modelled separately).
const RUG = { w: 2.9, d: 2.0 };
function rug() {
  const W = 1536, H = Math.round((W * RUG.d) / RUG.w);
  const C = { red: "#8a2a1f", redDk: "#6e1f18", indigo: "#1f2d4f", ivory: "#e8dcc2", gold: "#c8923d", sky: "#5f7fa6", ink: "#1a1513", rust: "#b5532f", green: "#3f5e45" };
  return paint(W, H, (g) => {
    const step = (pts, fill) => { g.fillStyle = fill; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); };
    // a stepped diamond (the way knots draw a diagonal: in stairs), centred at cx,cy with half-sizes rx,ry
    const stepped = (cx, cy, rx, ry, n, fill) => {
      // one quadrant, top tip to right tip, in stairs; the other three are its mirrors, in order round the shape
      const q = [];
      for (let i = 0; i < n; i++) q.push([i / n, -(1 - i / n)], [(i + 1) / n, -(1 - i / n)]);
      q.push([1, 0]);
      const pts = [...q, ...q.map(([x, y]) => [x, -y]).reverse(), ...q.map(([x, y]) => [-x, -y]), ...q.map(([x, y]) => [-x, y]).reverse()];
      step(pts.map(([x, y]) => [cx + x * rx, cy + y * ry]), fill);
    };
    const rosette = (cx, cy, r, petal, eye) => {
      g.fillStyle = petal;
      for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2;
        g.beginPath();
        g.ellipse(cx + Math.cos(a) * r * 0.55, cy + Math.sin(a) * r * 0.55, r * 0.42, r * 0.22, a, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = eye;
      g.beginPath();
      g.arc(cx, cy, r * 0.3, 0, Math.PI * 2);
      g.fill();
    };
    // the selvedge and the borders, outside in
    g.fillStyle = C.ink;
    g.fillRect(0, 0, W, H);
    const band = (inset, fill) => { g.fillStyle = fill; g.fillRect(inset, inset, W - inset * 2, H - inset * 2); };
    band(8, C.redDk); // outer guard
    band(22, C.ivory);
    band(28, C.indigo); // main border ground
    const mb0 = 28, mb1 = 128; // the main border runs between these insets
    band(mb1, C.ivory); // inner guard
    band(mb1 + 6, C.redDk);
    band(mb1 + 20, C.ivory);
    band(mb1 + 26, C.red); // the field
    // the guards' reciprocal pattern: little alternating teeth
    for (const [ins, col] of [[8, C.gold], [mb1 + 6, C.gold]]) {
      g.fillStyle = col;
      for (let x = ins + 8; x < W - ins - 8; x += 16) { g.fillRect(x, ins + 4, 6, 6); g.fillRect(x, H - ins - 10, 6, 6); }
      for (let y = ins + 8; y < H - ins - 8; y += 16) { g.fillRect(ins + 4, y, 6, 6); g.fillRect(W - ins - 10, y, 6, 6); }
    }
    // the main border: rosettes with a turtle (a stepped lozenge) between, turning the corners with a rosette
    const mid = (mb0 + mb1) / 2, half = (mb1 - mb0) / 2;
    const along = (len, at) => { const n = Math.round(len / 120); return Array.from({ length: n }, (_, i) => at + (i + 0.5) * (len / n)); };
    const borderMotif = (x, y, i) => {
      if (i % 2) stepped(x, y, half * 0.62, half * 0.62, 4, C.gold);
      else rosette(x, y, half * 0.75, C.rust, C.ivory);
      g.fillStyle = C.sky;
      g.fillRect(x - 3, y - 3, 6, 6);
    };
    along(W - 2 * mb1, mb1).forEach((x, i) => { borderMotif(x, mid, i); borderMotif(x, H - mid, i); });
    along(H - 2 * mb1, mb1).forEach((y, i) => { borderMotif(mid, y, i + 1); borderMotif(W - mid, y, i + 1); });
    for (const [x, y] of [[mid, mid], [W - mid, mid], [mid, H - mid], [W - mid, H - mid]]) rosette(x, y, half * 0.85, C.gold, C.red);
    // the field: abrash first, bands of a slightly different red across the rug
    const f0 = mb1 + 26, fw = W - f0 * 2, fh = H - f0 * 2;
    for (let k = 0; k < 6; k++) {
      const x = f0 + rand(k + 300) * fw, bw = 30 + rand(k + 301) * 90;
      g.fillStyle = rand(k + 302) > 0.5 ? "rgba(120,30,20,0.35)" : "rgba(170,70,45,0.18)";
      g.fillRect(x, f0, bw, fh);
    }
    // scattered field motifs: little stepped stars, combs and blossoms, kept clear of the medallion
    const cx = W / 2, cy = H / 2;
    for (let i = 0; i < 70; i++) {
      const x = f0 + 40 + rand(i * 3 + 500) * (fw - 80), y = f0 + 40 + rand(i * 3 + 501) * (fh - 80);
      if (Math.abs(x - cx) / (fw * 0.3) + Math.abs(y - cy) / (fh * 0.36) < 1.05) continue;
      const kind = i % 4, col = [C.ivory, C.indigo, C.gold, C.green][(i * 7) % 4];
      if (kind === 0) stepped(x, y, 14, 14, 3, col);
      else if (kind === 1) rosette(x, y, 12, col, C.ink);
      else if (kind === 2) { g.fillStyle = col; for (let t = -2; t <= 2; t++) g.fillRect(x + t * 6 - 2, y - 10, 4, 20); g.fillRect(x - 14, y + 8, 28, 4); }
      else { g.fillStyle = col; g.fillRect(x - 10, y - 2, 20, 4); g.fillRect(x - 2, y - 10, 4, 20); }
    }
    // the spandrels: an indigo quarter-medallion in each corner of the field, ivory edged
    for (const [sx, sy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
      const x = sx > 0 ? f0 : W - f0, y = sy > 0 ? f0 : H - f0;
      g.save();
      g.beginPath();
      g.rect(f0, f0, fw, fh);
      g.clip();
      stepped(x, y, fw * 0.2, fh * 0.28, 6, C.ivory);
      stepped(x, y, fw * 0.2 - 12, fh * 0.28 - 12, 6, C.indigo);
      rosette(x + sx * fw * 0.07, y + sy * fh * 0.09, 20, C.rust, C.gold);
      g.restore();
    }
    // the medallion: an ivory-edged indigo lozenge with hooked pendants up and down the axis, a red heart with a
    // gold star, and a rosette at its centre
    for (const sy of [-1, 1]) {
      step([[cx - 26, cy + sy * fh * 0.34], [cx + 26, cy + sy * fh * 0.34], [cx + 16, cy + sy * fh * 0.42], [cx - 16, cy + sy * fh * 0.42]], C.indigo); // pendant
      g.fillStyle = C.ivory;
      g.fillRect(cx - 4, cy + sy * fh * 0.34 - (sy > 0 ? 40 : 0), 8, 40);
    }
    stepped(cx, cy, fw * 0.3, fh * 0.36, 9, C.ivory);
    stepped(cx, cy, fw * 0.3 - 14, fh * 0.36 - 14, 9, C.indigo);
    // hooks along the medallion's outline (the Heriz 'crab' feel)
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2, hx = cx + Math.cos(a) * fw * 0.2, hy = cy + Math.sin(a) * fh * 0.24;
      g.fillStyle = C.gold;
      g.fillRect(hx - 6, hy - 6, 12, 12);
      g.fillStyle = C.indigo;
      g.fillRect(hx - 2, hy - 2, 4, 4);
    }
    stepped(cx, cy, fw * 0.14, fh * 0.17, 6, C.red);
    stepped(cx, cy, fw * 0.08, fh * 0.1, 4, C.gold);
    rosette(cx, cy, 34, C.ivory, C.indigo);
    // the pile: every knot a tiny cell, a little lighter on its top edge, and the wool's fuzz over everything
    const img = g.getImageData(0, 0, W, H), d = img.data;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const o = (y * W + x) * 4, knot = (x % 4 === 0 ? -10 : 0) + (y % 4 === 0 ? 7 : 0);
        const fuzz = (((x * 73856093) ^ (y * 19349663)) & 255) / 255 - 0.5;
        const v = knot + fuzz * 16;
        d[o] = Math.max(0, Math.min(255, d[o] + v));
        d[o + 1] = Math.max(0, Math.min(255, d[o + 1] + v));
        d[o + 2] = Math.max(0, Math.min(255, d[o + 2] + v));
      }
    }
    g.putImageData(img, 0, 0);
    // wear: the pile thinner and paler where the chair is pushed in and out
    const wear = g.createRadialGradient(W * 0.5, H * 0.78, 10, W * 0.5, H * 0.78, W * 0.22);
    wear.addColorStop(0, "rgba(230,210,180,0.12)");
    wear.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = wear;
    g.fillRect(0, 0, W, H);
  });
}
// the fringe: the warp ends left long at each short end, knotted off in little bunches
function fringeTex() {
  return paint(512, 64, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    for (let i = 0; i < 128; i++) {
      const x = (i + 0.5) * (w / 128) + (rand(i + 700) - 0.5) * 2, len = h * (0.8 + rand(i + 701) * 0.2), bend = (rand(i + 702) - 0.5) * 6;
      g.strokeStyle = `rgba(${226 + rand(i) * 20},${214 + rand(i) * 18},${190 + rand(i) * 16},1)`;
      g.lineWidth = 2.2;
      g.beginPath();
      g.moveTo(x, 0);
      g.quadraticCurveTo(x + bend, len * 0.5, x + bend * 1.6, len);
      g.stroke();
    }
    // the knots that bunch them, just off the rug's end
    g.fillStyle = "rgba(210,196,168,1)";
    for (let i = 0; i < 32; i++) g.fillRect(i * 16 + 4, 6, 9, 5);
  });
}
// the house's name over the rack: gilt letters on a dark board
function nameBoard() {
  return paint(1536, 220, (g, w, h) => {
    g.fillStyle = "#24201c";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#b8904f";
    g.lineWidth = 4;
    g.strokeRect(14, 14, w - 28, h - 28);
    g.fillStyle = "#e3c27f";
    g.textAlign = "center";
    g.letterSpacing = "14px";
    g.font = `400 92px ${display()}`;
    g.fillText("THE EDDY LIM CENTRE", w / 2, 118);
    g.letterSpacing = "10px";
    g.font = "500 30px ui-monospace, Menlo, monospace";
    g.fillText("FRONT DESK  ·  POST & ENQUIRIES", w / 2, 176);
  });
}
function clockFace() {
  // a regulator's two-piece dial: an enamel chapter ring with Roman hours and a minute track, round an
  // engine-turned (guilloché) brass centre, with the small seconds dial set in above the hands' arbor
  return paint(512, 512, (g, w) => {
    const c = w / 2;
    g.fillStyle = "#c9a35d"; // the brass centre
    g.beginPath(); g.arc(c, c, 250, 0, Math.PI * 2); g.fill();
    // guilloché: fine concentric waves, cut by the rose engine
    g.strokeStyle = "rgba(90, 62, 20, 0.35)";
    g.lineWidth = 1;
    for (let r = 6; r < 160; r += 4) {
      g.beginPath();
      for (let k = 0; k <= 180; k++) { const a = (k / 180) * Math.PI * 2, rr = r + Math.sin(a * 24) * 1.6; g.lineTo(c + Math.cos(a) * rr, c + Math.sin(a) * rr); }
      g.stroke();
    }
    // the enamel ring
    g.fillStyle = "#f6f1e6";
    g.beginPath(); g.arc(c, c, 250, 0, Math.PI * 2); g.arc(c, c, 165, 0, Math.PI * 2, true); g.fill();
    g.strokeStyle = "#23201d";
    g.lineWidth = 2;
    for (const r of [244, 226, 168]) { g.beginPath(); g.arc(c, c, r, 0, Math.PI * 2); g.stroke(); }
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2;
      g.lineWidth = i % 5 ? 1.5 : 3.5;
      g.beginPath(); g.moveTo(c + Math.sin(a) * 226, c - Math.cos(a) * 226); g.lineTo(c + Math.sin(a) * 244, c - Math.cos(a) * 244); g.stroke();
    }
    g.fillStyle = "#23201d";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.font = `400 44px ${display()}`;
    ["XII", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"].forEach((n, i) => {
      const a = (i / 12) * Math.PI * 2;
      g.save(); g.translate(c + Math.sin(a) * 196, c - Math.cos(a) * 196); g.rotate(a); g.fillText(n, 0, 2); g.restore();
    });
    // the seconds dial
    const sy = c - 82;
    g.fillStyle = "#f6f1e6"; g.beginPath(); g.arc(c, sy, 52, 0, Math.PI * 2); g.fill();
    g.strokeStyle = "#23201d"; g.lineWidth = 1.5; g.beginPath(); g.arc(c, sy, 52, 0, Math.PI * 2); g.stroke();
    for (let i = 0; i < 60; i++) {
      const a = (i / 60) * Math.PI * 2, r0 = i % 5 ? 46 : 40;
      g.lineWidth = i % 5 ? 1 : 2;
      g.beginPath(); g.moveTo(c + Math.sin(a) * r0, sy - Math.cos(a) * r0); g.lineTo(c + Math.sin(a) * 51, sy - Math.cos(a) * 51); g.stroke();
    }
    g.font = "500 15px ui-monospace, Menlo, monospace";
    g.fillText("EDDY LIM · WIEN", c, c + 92);
  });
}
// the letters in the rack, as post is: the addressee's three lines in ink a little left of centre and low, a stamp
// in the top right corner (perforated, printed, a coloured portrait), and the postmark struck across it, a ring
// with the town and date and the wavy cancelling lines running left. Airmail has its red and blue barber-pole
// border; kraft is a manila business envelope.
const ENVELOPES = [
  { ground: "#efe6d2" },
  { ground: "#d4b98e" },
  { ground: "#f2eee6", airmail: true },
  { ground: "#e3c9bc" },
];
function envelopeTex({ ground, airmail }, seed) {
  return paint(256, 196, (g, w, h) => {
    g.fillStyle = ground;
    g.fillRect(0, 0, w, h);
    if (airmail) {
      for (let n = 0, i = -22; i < (w + h) * 2; i += 22, n++) {
        g.fillStyle = ["#c2393a", "#f2eee6", "#2f4f8f", "#f2eee6"][n % 4];
        const along = (x0) => { g.save(); g.beginPath(); g.rect(0, 0, w, h); g.rect(9, 9, w - 18, h - 18); g.clip("evenodd"); g.translate(x0, 0); g.rotate(-0.6); g.fillRect(0, -40, 11, h * 3); g.restore(); };
        along(i);
      }
    }
    // the address: three lines of handwriting, scribbled as ink strokes
    g.strokeStyle = "rgba(30,28,40,0.85)";
    g.lineWidth = 2.2;
    g.lineCap = "round";
    for (let l = 0; l < 3; l++) {
      const y = h * 0.55 + l * 20, x0 = w * 0.3, len = w * (0.42 - l * 0.06 + rand(seed + l) * 0.08);
      g.beginPath();
      g.moveTo(x0, y);
      for (let x = x0; x < x0 + len; x += 4) g.lineTo(x, y + Math.sin(x * 0.9 + seed + l) * 3 * rand(seed + x));
      g.stroke();
    }
    // the stamp: white perforated paper, a printed frame and a head in profile
    const sx = w - 58, sy = 16, sw = 40, sh = 48;
    g.fillStyle = "#fbf8f0";
    g.fillRect(sx, sy, sw, sh);
    g.fillStyle = ground;
    for (let x = sx; x <= sx + sw; x += 5) { g.beginPath(); g.arc(x, sy, 1.6, 0, 7); g.arc(x, sy + sh, 1.6, 0, 7); g.fill(); }
    for (let y = sy; y <= sy + sh; y += 5) { g.beginPath(); g.arc(sx, y, 1.6, 0, 7); g.arc(sx + sw, y, 1.6, 0, 7); g.fill(); }
    g.fillStyle = ["#8a2f3a", "#2f5a7a", "#3d6b45", "#7a5a2f"][seed % 4];
    g.fillRect(sx + 4, sy + 4, sw - 8, sh - 8);
    g.fillStyle = "rgba(255,245,225,0.8)";
    g.beginPath();
    g.ellipse(sx + sw / 2, sy + sh / 2 - 2, 9, 12, 0, 0, 7);
    g.fill();
    // the postmark: a ring, and the cancelling waves running off to the left across the stamp
    g.strokeStyle = "rgba(25,25,35,0.6)";
    g.lineWidth = 1.6;
    g.beginPath();
    g.arc(sx - 6, sy + 26, 18, 0, 7);
    g.stroke();
    for (let k = 0; k < 4; k++) {
      g.beginPath();
      for (let x = sx - 80; x < sx + sw; x += 3) g.lineTo(x, sy + 14 + k * 7 + Math.sin(x * 0.25) * 2.5);
      g.stroke();
    }
  });
}
// the rack's slot labels and the badge on the counter
function rackLabels(row) {
  return paint(1024, 40, (g, w, h) => {
    g.fillStyle = "#b8904f";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#2b2622";
    g.font = "700 22px ui-monospace, Menlo, monospace";
    g.textAlign = "center";
    for (let c = 0; c < RACK.cols; c++) g.fillText(`${String.fromCharCode(65 + row)}${c + 1}`, ((c + 0.5) / RACK.cols) * w, h * 0.7);
  });
}
function badge() {
  return paint(360, 520, (g, w) => {
    g.fillStyle = "#f6f1e6";
    g.fillRect(0, 0, w, 520);
    g.fillStyle = "#6e2f2a";
    g.fillRect(0, 0, w, 120);
    g.fillStyle = "#f3e7cf";
    g.textAlign = "center";
    g.font = "700 26px ui-monospace, Menlo, monospace";
    g.letterSpacing = "8px";
    g.fillText("VISITOR", w / 2, 76);
    g.letterSpacing = "0px";
    g.fillStyle = "#2b2622";
    g.font = `400 40px ${display()}`;
    g.fillText("Write to Eddy", w / 2, 200);
    g.font = "500 17px ui-monospace, Menlo, monospace";
    ["eddylim095@protonmail.com", "github.com/Eddy3129", "linkedin.com/in/eddy-limfy"].forEach((t, i) => g.fillText(t, w / 2, 290 + i * 46));
    g.fillStyle = "#b8904f";
    g.fillRect(40, 440, w - 80, 3);
    g.fillStyle = "#8a7f74";
    g.font = "500 15px ui-monospace, Menlo, monospace";
    g.fillText("THE EDDY LIM CENTRE", w / 2, 480);
  });
}
function plate(text) {
  return paint(512, 96, (g, w, h) => {
    g.fillStyle = "#b8904f";
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#2b2622";
    g.textAlign = "center";
    g.letterSpacing = "10px";
    g.font = "700 40px ui-monospace, Menlo, monospace";
    g.fillText(text, w / 2, 62);
  });
}

const Box = ({ s, m, ...p }) => (
  <mesh material={m} {...p}>
    <boxGeometry args={s} />
  </mesh>
);
const Cyl = ({ r, r2, h, m, seg = 20, ...p }) => (
  <mesh material={m} {...p}>
    <cylinderGeometry args={[r2 ?? r, r, h, seg]} />
  </mesh>
);

function Plant({ big = false, m = M.pot, ...p }) {
  const n = big ? 15 : 9, s = big ? 1 : 0.6;
  return (
    <group {...p}>
      <Cyl r={0.2 * s} r2={0.25 * s} h={0.5 * s} m={m} position-y={0.25 * s} />
      <Cyl r={0.23 * s} h={0.012} m={M.soil} position-y={0.49 * s} />
      {Array.from({ length: n }, (_, k) => {
        const a = k * 2.4, y = 0.55 * s + (big ? 0.15 + k * 0.085 : k * 0.06), r = (0.12 + (k % 3) * 0.06) * s;
        return (
          <group key={k}>
            <mesh material={M.ink} position={[Math.cos(a) * r * 0.4, (y + 0.5 * s) / 2, Math.sin(a) * r * 0.4]} rotation={[0.2 * Math.sin(a), 0, 0.2 * Math.cos(a)]}>
              <cylinderGeometry args={[0.005, 0.007, y - 0.5 * s, 4]} />
            </mesh>
            <mesh material={k % 2 ? M.leaf : M.leaf2} position={[Math.cos(a) * r, y, Math.sin(a) * r]} rotation={[0.5 * Math.cos(a), -a, 0.6 * Math.sin(a)]} scale={[1, 0.16, 0.72]}>
              <sphereGeometry args={[0.15 * s, 12, 8]} />
            </mesh>
          </group>
        );
      })}
    </group>
  );
}

function Room() {
  const floor = useRef();
  const tex = useMemo(() => {
    // the border's chips stay their true size whichever way a strip runs: each strip gets its own repeat
    const b = terrazzo("#2c3833", ["#e8e2d6", "#4f6b63", "#1d2622", "#9fb5a8", "#c9a68a"], [1, 1], false, 99);
    const rep = (w, d) => { const t = b.clone(); t.repeat.set(w / 2.4, d / 2.4); t.needsUpdate = true; return t; };
    const W = RX - WX, D = FZ - WZ;
    return { floor: terrazzo(), borders: [[rep(W, BORDER), rep(BORDER, D - 2 * BORDER)], [rep(W, BORDER), rep(BORDER, D - 2 * BORDER)]], plaster: plaster(), rug: rug(), fringe: fringeTex() };
  }, []);
  const glow = useMemo(() => new THREE.Color("#ffb547"), []);
  useFrame((_, dt) => {
    const m = floor.current.material, on = getCentre().hoverRoom === "desk" ? 1 : 0;
    m.userData.v = (m.userData.v ?? 0) + (on - (m.userData.v ?? 0)) * (1 - Math.exp(-dt / 0.18));
    m.emissive.copy(glow).multiplyScalar(0.14 * m.userData.v);
  });
  const W = RX - WX, D = FZ - WZ, top = 4.6;
  // wall faces: [centre x, centre z, length, rotation-y]
  const walls = [
    [(WX + 6) / 2, WZ + 0.002, 6 - WX, 0],
    [(9.5 + RX) / 2, WZ + 0.002, RX - 9.5, 0],
    [WX + 0.002, (WZ - 4) / 2, -4 - WZ, Math.PI / 2],
    [WX + 0.002, (-0.5 + FZ) / 2, FZ + 0.5, Math.PI / 2],
    // the street wall either side of the entrance, and the right-hand wall: sills from the overview, walls inside
    [(WX + 6) / 2, FZ - 0.002, 6 - WX, Math.PI],
    [(12 + RX) / 2, FZ - 0.002, RX - 12, Math.PI],
    [RX - 0.002, (WZ + FZ) / 2, FZ - WZ, -Math.PI / 2],
  ];
  return (
    <group>
      <mesh ref={floor} position={[(WX + RX) / 2, 0.024, (WZ + FZ) / 2]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[W, D]} />
        <meshStandardMaterial map={tex.floor} roughness={0.32} metalness={0.05} emissive="#000" />
      </mesh>
      {/* the border: a band of dark green terrazzo round the walls, a brass strip along its inner edge */}
      {[
        [(WX + RX) / 2, WZ + BORDER / 2, W, BORDER],
        [(WX + RX) / 2, FZ - BORDER / 2, W, BORDER],
        [WX + BORDER / 2, (WZ + FZ) / 2, BORDER, D - 2 * BORDER],
        [RX - BORDER / 2, (WZ + FZ) / 2, BORDER, D - 2 * BORDER],
      ].map(([x, z, w, d], i) => (
        <mesh key={i} position={[x, 0.026, z]} rotation-x={-Math.PI / 2}>
          <planeGeometry args={[w, d]} />
          <meshStandardMaterial map={tex.borders[i % 2 ? 1 : 0][i < 2 ? 0 : 1]} roughness={0.3} metalness={0.05} />
        </mesh>
      ))}
      {[
        [(WX + RX) / 2, WZ + BORDER, W - 2 * BORDER, 0.014],
        [(WX + RX) / 2, FZ - BORDER, W - 2 * BORDER, 0.014],
        [WX + BORDER, (WZ + FZ) / 2, 0.014, D - 2 * BORDER],
        [RX - BORDER, (WZ + FZ) / 2, 0.014, D - 2 * BORDER],
      ].map(([x, z, w, d], i) => (
        <mesh key={i} material={M.brass} position={[x, 0.027, z]} rotation-x={-Math.PI / 2}>
          <planeGeometry args={[w, d]} />
        </mesh>
      ))}
      {walls.map(([x, z, len, ry], i) => (
        <group key={i} position={[x, 0, z]} rotation-y={ry}>
          <mesh position={[0, (top + 0.18) / 2 + 0.6, 0.001]}>
            <planeGeometry args={[len, top - 1.02]} />
            <meshStandardMaterial map={tex.plaster} roughness={0.95} />
          </mesh>
          {/* the green wainscot: a panelled dado with a brass chair rail */}
          <Box s={[len, 1.1, 0.03]} m={M.wainscot} position={[0, 0.55, 0.015]} />
          {Array.from({ length: Math.floor(len / 1.1) + 1 }, (_, k) => (
            <Box key={k} s={[0.06, 0.82, 0.02]} m={M.wainscotDark} position={[-len / 2 + 0.05 + k * ((len - 0.1) / Math.floor(len / 1.1)), 0.56, 0.035]} />
          ))}
          <Box s={[len, 0.05, 0.06]} m={M.brass} position={[0, 1.12, 0.03]} />
          <Box s={[len, 0.14, 0.045]} m={M.walnutDark} position={[0, 0.07, 0.03]} />
        </group>
      ))}
      {/* walnut linings in the doorways to the museum and the study */}
      {[6.03, 9.47].map((x) => <Box key={x} s={[0.06, top, 0.42]} m={M.walnut} position={[x, top / 2, R.z0]} />)}
      {[-3.97, -0.53].map((z) => <Box key={z} s={[0.42, top, 0.06]} m={M.walnut} position={[R.x0, top / 2, z]} />)}
      {/* the rug under the writing table */}
      <group position={[TB.x, 0.03, TB.z + 0.3]}>
        {/* the pile: a thin slab, wool with a little sheen across the nap */}
        <mesh position-y={-0.004}>
          <boxGeometry args={[RUG.w, 0.012, RUG.d]} />
          <meshPhysicalMaterial map={tex.rug} roughness={0.95} sheen={0.6} sheenRoughness={0.6} sheenColor="#c98a6a" />
        </mesh>
        {[-1, 1].map((sx) => (
          <mesh key={sx} position={[sx * (RUG.w / 2 + 0.04), 0.0, 0]} rotation={[-Math.PI / 2, 0, sx * Math.PI / 2]}>
            <planeGeometry args={[RUG.d * 0.98, 0.08]} />
            <meshStandardMaterial map={tex.fringe} transparent alphaTest={0.3} roughness={1} side={THREE.DoubleSide} />
          </mesh>
        ))}
      </group>
      {/* three opal globes on rods over the counter, and the room's light */}
      {[-2, 0, 2].map((dx) => (
        <group key={dx} position={[C.x + dx, 0, C.z]}>
          {/* a schoolhouse pendant: domed canopy at the ceiling, the stem, the socket cover, the fitter (a brass
              gallery whose three set screws grip the globe's neck) and the opal globe itself, blown with a neck */}
          <mesh geometry={PENDANT.canopy} material={M.brass} position-y={top - 0.005} rotation-x={Math.PI} />
          <Cyl r={0.008} h={top - 3.12} m={M.brass} position-y={(top + 3.12) / 2} />
          <Cyl r={0.022} r2={0.016} h={0.07} m={M.brass} position-y={3.1} />
          <mesh geometry={PENDANT.fitter} material={M.brass} position-y={2.985} />
          {[0, 1, 2].map((k) => (
            <mesh key={k} material={M.brass} position={[Math.cos((k * 2 * Math.PI) / 3) * 0.066, 2.995, Math.sin((k * 2 * Math.PI) / 3) * 0.066]} rotation={[0, -(k * 2 * Math.PI) / 3, Math.PI / 2]}>
              <cylinderGeometry args={[0.005, 0.005, 0.018, 8]} />
            </mesh>
          ))}
          <mesh geometry={PENDANT.globe} material={M.opal} position-y={2.995} />
        </group>
      ))}
      <pointLight position={[C.x, 2.55, C.z + 0.6]} intensity={14} distance={10} color="#ffdcaa" />
      <pointLight position={[TB.x + 1.2, 3.4, TB.z + 2.2]} intensity={9} distance={12} color="#ffe6c2" />
      <Plant big position={[RX - 0.5, 0, WZ + 0.5]} />
      <Plant big m={M.potTeal} position={[WX + 0.55, 0, WZ + 0.55]} />
      <Plant position={[RX - 0.6, 0, 1.6]} />
      {/* a coat stand by the street door */}
      <group position={[5.2, 0, 2.9]}>
        <Cyl r={0.2} r2={0.05} h={0.06} m={M.walnutDark} position-y={0.03} />
        <Cyl r={0.022} h={1.8} m={M.walnut} position-y={0.92} />
        <mesh material={M.walnut} position-y={1.85}><sphereGeometry args={[0.04, 12, 8]} /></mesh>
        {[0, 1, 2, 3].map((k) => (
          <Box key={k} s={[0.2, 0.018, 0.018]} m={M.brass} position={[Math.cos(k * 1.57) * 0.08, 1.72, Math.sin(k * 1.57) * 0.08]} rotation={[0, -k * 1.57, 0.5]} />
        ))}
      </group>
    </group>
  );
}

// the reception counter, the credenza, the pigeonhole rack, the name board and the clock
// The service bell, as the desk bell is made: a cast base (japanned black, a felt pad under it), a nickel-plated
// steel gong in a shallow dome with a flared rim, standing on a post, and through its crown the plunger, a domed
// button on a rod. Pressing it trips a hammer inside against the rim. Here a click presses it, and it rings.
const NICKEL = new THREE.MeshStandardMaterial({ color: "#d9dcdf", metalness: 1, roughness: 0.16 });
function ServiceBell({ active, ...props }) {
  const plunger = useRef(), gong = useRef();
  const press = useRef(0), ring = useRef(0);
  const geo = useMemo(() => {
    const v = (pts) => pts.map(([x, y]) => new THREE.Vector2(x, y));
    return {
      base: new THREE.LatheGeometry(v([[0, 0], [0.05, 0], [0.052, 0.004], [0.05, 0.014], [0.044, 0.02], [0.012, 0.024], [0, 0.024]]), 40),
      // the gong: a low dome, a shoulder, then the rim flaring out and down
      gong: new THREE.LatheGeometry(v([[0.008, 0.062], [0.02, 0.06], [0.034, 0.054], [0.043, 0.044], [0.048, 0.032], [0.05, 0.022], [0.0505, 0.02]]), 48),
      cap: new THREE.LatheGeometry(v([[0, 0.012], [0.008, 0.011], [0.012, 0.007], [0.0125, 0.002], [0.011, 0]]), 24),
    };
  }, []);
  useFrame((_, dt) => {
    press.current = Math.max(0, press.current - dt * 6);
    ring.current = Math.max(0, ring.current - dt * 0.8);
    if (plunger.current) plunger.current.position.y = 0.074 - Math.sin(Math.min(1, press.current) * Math.PI) * 0.006;
    // the gong shivers as it rings
    if (gong.current) gong.current.rotation.z = Math.sin(performance.now() * 0.09) * 0.012 * ring.current;
  });
  return (
    <group
      {...props}
      onPointerOver={(e) => { if (!active) return; e.stopPropagation(); document.body.style.cursor = "pointer"; setCentre({ tip: "Ring the bell" }); }}
      onPointerOut={() => { if (active) { document.body.style.cursor = ""; setCentre({ tip: null }); } }}
      onClick={(e) => {
        if (!active) return;
        e.stopPropagation();
        press.current = 1;
        ring.current = 1;
        SFX.play("deskBell");
      }}
    >
      <mesh geometry={geo.base} material={M.ink} />
      <mesh material={M.leather} position-y={-0.0005} rotation-x={-Math.PI / 2}><circleGeometry args={[0.049, 32]} /></mesh>
      <Cyl r={0.006} h={0.04} m={NICKEL} position-y={0.04} />
      <mesh ref={gong} geometry={geo.gong}>
        <meshStandardMaterial attach="material" color="#d9dcdf" metalness={1} roughness={0.16} side={THREE.DoubleSide} />
      </mesh>
      <group ref={plunger} position-y={0.074}>
        <Cyl r={0.0025} h={0.02} m={NICKEL} position-y={-0.008} />
        <mesh geometry={geo.cap} material={NICKEL} />
      </group>
      {/* a generous invisible target, so the bell is easy to hit */}
      <mesh position-y={0.04}><cylinderGeometry args={[0.08, 0.08, 0.1, 12]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
    </group>
  );
}

// The wall clock, a Vienna regulator: a slender walnut case glazed front and sides so the works show, a carved
// pediment with turned finials over a cornice, the two-piece dial (enamel ring, guilloché centre, small seconds),
// blued spade hands, one brass-cased weight on its cable and pulley (a timepiece: no strike), and the seconds
// pendulum, a wooden rod with a large lenticular brass bob, swinging behind the glass. It beats seconds, in step
// with the tick in the room's sound (both read the same clock: whole seconds of the page's time).
const BLUED = new THREE.MeshStandardMaterial({ color: "#1d2b4a", metalness: 0.8, roughness: 0.3 });
const GLASS = new THREE.MeshPhysicalMaterial({ color: "#ffffff", transparent: true, opacity: 0.12, roughness: 0.05, metalness: 0.1, clearcoat: 1, depthWrite: false });
function Regulator({ face, ...props }) {
  const pend = useRef(), hands = useRef([]);
  const W = 0.46, Hc = 1.3, D = 0.16, dialY = Hc - 0.27, dialR = 0.155;
  const geo = useMemo(() => {
    const v = (pts) => pts.map(([x, y]) => new THREE.Vector2(x, y));
    const ped = new THREE.Shape([[-W / 2 - 0.03, 0], [W / 2 + 0.03, 0], [0, 0.14]].map(([x, y]) => new THREE.Vector2(x, y)));
    return {
      finial: new THREE.LatheGeometry(v([[0, 0], [0.018, 0], [0.018, 0.01], [0.01, 0.018], [0.016, 0.03], [0.012, 0.045], [0.004, 0.058], [0, 0.062]]), 16),
      drop: new THREE.LatheGeometry(v([[0, -0.12], [0.012, -0.11], [0.024, -0.07], [0.018, -0.04], [0.03, -0.02], [0.03, 0]]), 16),
      ped: new THREE.ExtrudeGeometry(ped, { depth: 0.03, bevelEnabled: false }),
      // the spade hands, cut as one flat shape each
      hour: new THREE.ShapeGeometry(new THREE.Shape(v([[-0.004, -0.02], [0.004, -0.02], [0.003, 0.055], [0.012, 0.07], [0, 0.09], [-0.012, 0.07], [-0.003, 0.055]]))),
      minute: new THREE.ShapeGeometry(new THREE.Shape(v([[-0.003, -0.025], [0.003, -0.025], [0.002, 0.105], [0.008, 0.115], [0, 0.135], [-0.008, 0.115], [-0.002, 0.105]]))),
    };
  }, []);
  useFrame(() => {
    const t = performance.now() / 1000;
    // a seconds pendulum: at an end of its swing on every whole second (when the escapement ticks)
    if (pend.current) pend.current.rotation.z = Math.cos(Math.PI * t) * 0.055;
    const d = new Date(), sec = d.getSeconds(), m = d.getMinutes() + sec / 60, h = (d.getHours() % 12) + m / 60;
    if (hands.current[0]) hands.current[0].rotation.z = -(h / 12) * Math.PI * 2;
    if (hands.current[1]) hands.current[1].rotation.z = -(m / 60) * Math.PI * 2;
    if (hands.current[2]) hands.current[2].rotation.z = -(sec / 60) * Math.PI * 2;
  });
  const wood = M.walnut, dark = M.walnutDark;
  return (
    <group {...props}>
      {/* the case: back board, four corner posts, top and bottom frames; glass in front and at the sides */}
      <Box s={[W - 0.04, Hc, 0.015]} m={dark} position={[0, Hc / 2, 0.008]} />
      {[-1, 1].map((sx) => [0.02, D - 0.02].map((z) => <Box key={`${sx}${z}`} s={[0.03, Hc, 0.03]} m={wood} position={[sx * (W / 2 - 0.015), Hc / 2, z]} />))}
      {[0, Hc].map((y) => <Box key={y} s={[W + 0.04, 0.05, D + 0.04]} m={wood} position={[0, y + (y ? 0.025 : -0.025), D / 2]} />)}
      <Box s={[W - 0.06, Hc - 0.02, 0.004]} m={GLASS} position={[0, Hc / 2, D + 0.002]} />
      {[-1, 1].map((sx) => <Box key={sx} s={[0.004, Hc - 0.02, D - 0.04]} m={GLASS} position={[sx * (W / 2 - 0.002), Hc / 2, D / 2]} />)}
      {/* the door's frame and its little brass key escutcheon */}
      {[-1, 1].map((sx) => <Box key={sx} s={[0.028, Hc, 0.012]} m={wood} position={[sx * (W / 2 - 0.044), Hc / 2, D + 0.008]} />)}
      <Box s={[0.01, 0.02, 0.004]} m={M.brass} position={[W / 2 - 0.044, Hc / 2, D + 0.016]} />
      {/* the cornice, the pediment and three finials; the stepped base and its drop */}
      <Box s={[W + 0.1, 0.035, D + 0.08]} m={dark} position={[0, Hc + 0.068, D / 2]} />
      <mesh geometry={geo.ped} material={wood} position={[0, Hc + 0.085, D - 0.01]} />
      {[[-W / 2 - 0.02, Hc + 0.085], [W / 2 + 0.02, Hc + 0.085], [0, Hc + 0.215]].map(([x, y]) => <mesh key={x} geometry={geo.finial} material={wood} position={[x, y, D - 0.0]} />)}
      <Box s={[W + 0.08, 0.03, D + 0.06]} m={dark} position={[0, -0.065, D / 2]} />
      <mesh geometry={geo.drop} material={wood} position={[0, -0.08, D / 2]} />
      {/* the dial: a brass bezel, the painted face, the hands */}
      <group position={[0, dialY, 0.05]}>
        <mesh material={M.brass}><torusGeometry args={[dialR + 0.004, 0.006, 8, 40]} /></mesh>
        <mesh position-z={0.001}><circleGeometry args={[dialR, 48]} /><meshStandardMaterial map={face} roughness={0.45} metalness={0.1} /></mesh>
        <mesh ref={(el) => el && (hands.current[0] = el)} geometry={geo.hour} material={BLUED} position-z={0.006} />
        <mesh ref={(el) => el && (hands.current[1] = el)} geometry={geo.minute} material={BLUED} position-z={0.009} />
        <group position={[0, (82 / 256) * dialR, 0.005]}>
          <group ref={(el) => el && (hands.current[2] = el)}><Box s={[0.0015, 0.028, 0.001]} m={BLUED} position-y={0.01} /></group>
        </group>
        <mesh material={M.brass} position-z={0.012} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.005, 0.005, 0.006, 10]} /></mesh>
      </group>
      {/* the weight: a brass-cased cylinder hanging on a pulley from a gut cable */}
      <Cyl r={0.0008} h={0.42} m={M.ink} position={[-0.12, dialY - 0.36, 0.06]} />
      <mesh material={M.brass} position={[-0.12, dialY - 0.58, 0.06]} rotation-y={Math.PI / 2}><torusGeometry args={[0.014, 0.004, 6, 16]} /></mesh>
      <Cyl r={0.034} h={0.2} m={M.brass} position={[-0.12, dialY - 0.7, 0.06]} seg={24} />
      {/* the pendulum, hung from the suspension spring behind the dial */}
      <group ref={pend} position={[0, dialY - 0.02, 0.035]}>
        <Box s={[0.012, 0.86, 0.006]} m={M.oak} position-y={-0.43} />
        <mesh material={M.brass} position-y={-0.86} scale={[1, 1, 0.22]}><sphereGeometry args={[0.07, 28, 16]} /></mesh>
        <mesh material={M.brass} position-y={-0.86}><torusGeometry args={[0.07, 0.004, 6, 32]} /></mesh>
      </group>
    </group>
  );
}

function Reception({ active }) {
  const tex = useMemo(() => ({ name: nameBoard(), clock: clockFace(), badge: badge(), labels: [0, 1, 2, 3, 4].map(rackLabels), plate: plate("RECEPTION") }), []);
  // two of each kind of envelope, each its own hand and stamp
  const env = useMemo(() => ENVELOPES.flatMap((e, i) => [0, 1].map((j) => S("#ffffff", 0.85, { map: envelopeTex(e, i * 2 + j + 3) }))), []);
  const L = 6, Dp = 0.72, H = C.top;
  const flutes = (el) => {
    if (!el) return;
    const o = new THREE.Object3D(), n = Math.floor(L / 0.075);
    for (let i = 0; i < n; i++) {
      o.position.set(C.x - L / 2 + 0.06 + i * ((L - 0.12) / (n - 1)), 0.56, C.z + Dp / 2 + 0.004);
      o.updateMatrix();
      el.setMatrixAt(i, o.matrix);
    }
    el.count = n;
    el.instanceMatrix.needsUpdate = true;
  };
  // the letters waiting in the rack: about half the slots, each its own colour and set
  const slots = useMemo(() => {
    const out = [];
    for (let r = 0; r < RACK.rows; r++) for (let c = 0; c < RACK.cols; c++) {
      const k = r * RACK.cols + c;
      // an empty slot sometimes holds its room key instead, hung on a cup hook under the shelf above
      if (rand(k) < 0.48) { if (rand(k + 9) < 0.35) out.push({ r, c, key: true, sway: (rand(k + 4) - 0.5) * 0.2 }); continue; }
      out.push({ r, c, e: Math.floor(rand(k + 1) * 8), tilt: (rand(k + 2) - 0.5) * 0.25, n: 1 + Math.floor(rand(k + 3) * 3) });
    }
    return out;
  }, []);
  const cw = RACK.w / RACK.cols, rh = RACK.h / RACK.rows, rz = WZ + RACK.d / 2 + 0.01;
  return (
    <group>
      {/* the counter: walnut body, fluted front, kick plinth, marble top, brass foot rail and name plate */}
      <Box s={[L, H - 0.1, Dp]} m={M.walnut} position={[C.x, (H - 0.1) / 2 + 0.06, C.z]} />
      <Box s={[L - 0.04, 0.09, Dp - 0.06]} m={M.ink} position={[C.x, 0.045, C.z - 0.03]} />
      <instancedMesh ref={flutes} args={[undefined, undefined, 90]} material={M.walnutDark}>
        <cylinderGeometry args={[0.028, 0.028, 0.86, 10, 1, false, -Math.PI / 2, Math.PI]} />
      </instancedMesh>
      <Box s={[L, 0.04, 0.05]} m={M.walnutDark} position={[C.x, 1.0, C.z + Dp / 2 + 0.01]} />
      <Box s={[L + 0.14, 0.05, Dp + 0.16]} m={M.marble} position={[C.x, H + 0.005, C.z + 0.03]} />
      <mesh material={M.brass} position={[C.x, 0.18, C.z + Dp / 2 + 0.16]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.022, 0.022, L - 0.3, 16]} /></mesh>
      {[-2.6, -1.3, 0, 1.3, 2.6].map((dx) => <Box key={dx} s={[0.03, 0.03, 0.16]} m={M.brass} position={[C.x + dx, 0.18, C.z + Dp / 2 + 0.08]} />)}
      <mesh position={[C.x, 0.78, C.z + Dp / 2 + 0.04]}>
        <planeGeometry args={[0.56, 0.105]} />
        <meshStandardMaterial map={tex.plate} roughness={0.35} metalness={0.5} />
      </mesh>
      {/* on the counter: the service bell, the visitor badges in their stand, the guest book and a fern */}
      <ServiceBell position={[C.x - 2.1, H + 0.03, C.z + 0.12]} active={active} />
      <group position={[C.x - 1.15, H + 0.03, C.z + 0.14]} rotation-y={0.15}>
        <Box s={[0.34, 0.025, 0.14]} m={M.oak} position-y={0.0125} />
        {[0, 1, 2].map((k) => (
          <mesh key={k} position={[-0.1 + k * 0.1, 0.085, -0.02 - k * 0.006]} rotation-x={-0.2}>
            <planeGeometry args={[0.09, 0.13]} />
            <meshStandardMaterial map={tex.badge} roughness={0.5} />
          </mesh>
        ))}
        {[0, 1, 2].map((k) => <Box key={k} s={[0.02, 0.012, 0.004]} m={M.brass} position={[-0.1 + k * 0.1, 0.152, -0.033 - k * 0.006]} rotation-x={-0.2} />)}
      </group>
      <group position={[C.x + 0.6, H + 0.032, C.z + 0.08]} rotation-y={-0.12}>
        <Box s={[0.52, 0.012, 0.36]} m={M.ink} position-y={0.006} />
        {[-1, 1].map((s) => <Box key={s} s={[0.245, 0.016, 0.34]} m={M.cream} position={[s * 0.127, 0.02, 0]} rotation-z={-s * 0.06} />)}
        {Array.from({ length: 6 }, (_, k) => <Box key={k} s={[0.17, 0.002, 0.004]} m={M.ink} position={[-0.13, 0.03, -0.1 + k * 0.04]} />)}
        <mesh material={M.ink} position={[0.14, 0.035, 0.02]} rotation={[0, 0.5, Math.PI / 2]}><cylinderGeometry args={[0.006, 0.006, 0.15, 8]} /></mesh>
      </group>
      <Plant m={M.potTeal} position={[C.x + 2.6, H + 0.03, C.z - 0.05]} scale={0.55} />
      {/* the credenza along the back wall, four doors with brass knobs */}
      <Box s={[RACK.w + 0.4, 0.9, 0.5]} m={M.walnut} position={[RACK.x, 0.45, WZ + 0.25]} />
      <Box s={[RACK.w + 0.46, 0.04, 0.54]} m={M.marble} position={[RACK.x, 0.92, WZ + 0.27]} />
      {[-1.5, -0.5, 0.5, 1.5].map((k) => (
        <group key={k} position={[RACK.x + k * ((RACK.w + 0.3) / 4), 0.47, WZ + 0.505]}>
          <Box s={[(RACK.w + 0.3) / 4 - 0.04, 0.75, 0.02]} m={M.walnutDark} />
          <mesh material={M.brass} position={[k < 0 ? 0.3 : -0.3, 0.1, 0.02]}><sphereGeometry args={[0.018, 10, 8]} /></mesh>
        </group>
      ))}
      {/* the pigeonhole rack: oak boards, a slot for every letter, labelled by row and column */}
      <group position={[RACK.x, 0.94, rz]}>
        <Box s={[RACK.w, RACK.h, 0.02]} m={M.walnutDark} position={[0, RACK.h / 2, -RACK.d / 2]} />
        {Array.from({ length: RACK.cols + 1 }, (_, c) => <Box key={c} s={[0.02, RACK.h, RACK.d]} m={M.oak} position={[-RACK.w / 2 + c * cw, RACK.h / 2, 0]} />)}
        {Array.from({ length: RACK.rows + 1 }, (_, r) => <Box key={r} s={[RACK.w + 0.02, 0.02, RACK.d]} m={M.oak} position={[0, r * rh, 0]} />)}
        {[0, 1, 2, 3, 4].map((r) => (
          <mesh key={r} position={[0, r * rh + 0.012, RACK.d / 2 + 0.002]}>
            <planeGeometry args={[RACK.w, 0.02]} />
            <meshStandardMaterial map={tex.labels[r]} roughness={0.4} metalness={0.4} />
          </mesh>
        ))}
        {slots.map(({ r, c, e, tilt, n, key, sway }) =>
          key ? (
            // the key: a brass bit-key on its ring, a turned wooden fob with the room number below
            <group key={`${r}${c}k`} position={[-RACK.w / 2 + (c + 0.5) * cw, (r + 1) * rh - 0.012, RACK.d / 2 - 0.05]} rotation-z={sway}>
              <mesh material={M.brass} position-y={-0.012} rotation-y={Math.PI / 2}><torusGeometry args={[0.012, 0.0018, 6, 16]} /></mesh>
              <mesh material={M.brass} position-y={-0.065}><cylinderGeometry args={[0.0028, 0.0028, 0.08, 8]} /></mesh>
              <mesh material={M.brass} position={[0.008, -0.1, 0]}><boxGeometry args={[0.014, 0.012, 0.003]} /></mesh>
              <mesh material={M.brass} position-y={-0.024} rotation-y={Math.PI / 2}><torusGeometry args={[0.01, 0.003, 6, 16]} /></mesh>
              <mesh material={M.walnut} position-y={-0.15}><capsuleGeometry args={[0.014, 0.05, 4, 10]} /></mesh>
            </group>
          ) : (
            Array.from({ length: n }, (_, j) => (
              <Box key={`${r}${c}${j}`} s={[cw - 0.06, 0.2, 0.004]} m={env[(e + j * 3) % env.length]} position={[-RACK.w / 2 + (c + 0.5) * cw, r * rh + 0.11, -0.04 - j * 0.03]} rotation={[-0.28 - j * 0.1, 0, tilt]} />
            ))
          )
        )}
      </group>
      {/* the house's name, and the clock */}
      <mesh position={[RACK.x, 3.05, WZ + 0.03]}>
        <planeGeometry args={[3.6, 0.52]} />
        <meshStandardMaterial map={tex.name} roughness={0.5} />
      </mesh>
      <Regulator position={[RACK.x + 2.75, 1.5, WZ + 0.02]} face={tex.clock} />
    </group>
  );
}

// the visitors' writing table: turned legs, a leather top, a drawer; the lamp, envelopes and a pen; the chair
// The banker's lamp, after the Emeralite of 1909: a cast brass foot in a stepped ogee, a tube stem rising from its
// back edge, a harp across the top whose knuckles let the shade tilt, and the shade itself in cased glass, a layer of
// green over a layer of opal white, a half-cylinder closed by two semicircular ends. Inside, the bulb; under it,
// the pull chain with its bead fob.
const LAMP = {
  glassOut: new THREE.MeshPhysicalMaterial({ color: "#0f5a37", roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.05, sheen: 0, side: THREE.FrontSide }),
  glassIn: new THREE.MeshStandardMaterial({ color: "#fff4df", emissive: "#ffd9a0", emissiveIntensity: 1.3, roughness: 0.5, side: THREE.BackSide }),
  capOut: new THREE.MeshPhysicalMaterial({ color: "#0f5a37", roughness: 0.08, clearcoat: 1, side: THREE.DoubleSide }),
  glow: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.25, 0.8), toneMapped: false, transparent: true, opacity: 0.85 }),
};
function BankersLamp({ active, ...props }) {
  const on = useRef(1), lit = useRef(1), light = useRef(), chain = useRef();
  useFrame((_, dt) => {
    // a filament: it comes up and dies away over a fraction of a second, not at once
    lit.current += (on.current - lit.current) * (1 - Math.exp(-dt / (on.current ? 0.08 : 0.18)));
    const k = lit.current;
    if (light.current) light.current.intensity = 1.6 * k;
    LAMP.glassIn.emissiveIntensity = 1.3 * k;
    LAMP.glow.opacity = 0.85 * k;
    M.bulb.color.setRGB(0.25 + 2.75 * k, 0.22 + 2.18 * k, 0.18 + 1.32 * k);
    if (chain.current) chain.current.position.y += (0 - chain.current.position.y) * (1 - Math.exp(-dt / 0.06));
  });
  const pull = (e) => {
    if (!active) return;
    e.stopPropagation();
    on.current = on.current ? 0 : 1;
    if (chain.current) chain.current.position.y = -0.018;
    SFX.play("pullChain");
  };
  const foot = useMemo(() => new THREE.LatheGeometry([[0, 0], [0.078, 0], [0.08, 0.006], [0.074, 0.01], [0.06, 0.016], [0.052, 0.024], [0.03, 0.03], [0, 0.031]].map(([x, y]) => new THREE.Vector2(x, y)), 40), []);
  const L = 0.26, R = 0.068;
  return (
    <group {...props}>
      <mesh geometry={foot} material={M.brass} />
      {/* the stem, from the foot's back edge, with a collar where it meets the foot and the switch box at the top */}
      <Cyl r={0.016} h={0.012} m={M.brass} position={[0, 0.036, 0.035]} />
      <Cyl r={0.008} h={0.27} m={M.brass} position={[0, 0.17, 0.035]} />
      <Box s={[0.03, 0.024, 0.024]} m={M.brass} position={[0, 0.3, 0.035]} />
      {/* the harp: an arm forward to the shade, then across under it to a knuckle at each end */}
      <Cyl r={0.005} h={0.05} m={M.brass} position={[0, 0.305, 0.012]} rotation-x={Math.PI / 2} />
      <Box s={[L - 0.04, 0.008, 0.008]} m={M.brass} position={[0, 0.305, -0.012]} />
      {[-1, 1].map((sx) => (
        <group key={sx} position={[sx * (L / 2 - 0.02), 0.305, -0.012]}>
          <Cyl r={0.004} h={0.03} m={M.brass} position-y={0.015} />
          <mesh material={M.brass} position={[sx * 0.014, 0.034, 0]}><sphereGeometry args={[0.007, 10, 8]} /></mesh>
        </group>
      ))}
      {/* the shade, tilted forward a little toward the sitter */}
      <group position={[0, 0.34, -0.012]} rotation-x={0.12}>
        <mesh material={LAMP.glassOut} rotation-z={Math.PI / 2}><cylinderGeometry args={[R, R, L, 36, 1, true, 0, Math.PI]} /></mesh>
        <mesh material={LAMP.glassIn} rotation-z={Math.PI / 2}><cylinderGeometry args={[R - 0.003, R - 0.003, L - 0.004, 36, 1, true, 0, Math.PI]} /></mesh>
        {[-1, 1].map((sx) => (
          <mesh key={sx} material={LAMP.capOut} position-x={sx * L / 2} rotation-y={Math.PI / 2}><circleGeometry args={[R, 24, 0, Math.PI]} /></mesh>
        ))}
        {/* a brass band at each rim, and the light falling out of the open underside */}
        {[-1, 1].map((sx) => (
          <mesh key={sx} material={M.brass} position-x={sx * (L / 2 + 0.002)} rotation={[0, Math.PI / 2, 0]}><torusGeometry args={[R, 0.003, 6, 24, Math.PI]} /></mesh>
        ))}
        <mesh material={M.bulb} position-y={-0.012}><sphereGeometry args={[0.02, 12, 8]} /></mesh>
        <mesh material={LAMP.glow} position-y={-0.002} rotation-x={Math.PI / 2}><planeGeometry args={[L - 0.01, 2 * R - 0.01]} /></mesh>
        {/* the pull chain: beads hanging from the socket, a brass fob at the end; a tug switches the lamp */}
        <group
          ref={chain}
          onClick={pull}
          onPointerOver={(e) => { if (active) { e.stopPropagation(); document.body.style.cursor = "pointer"; setCentre({ tip: on.current ? "Pull the chain: lamp off" : "Pull the chain: lamp on" }); } }}
          onPointerOut={() => { if (active) { document.body.style.cursor = ""; setCentre({ tip: null }); } }}
        >
          {[0, 1, 2, 3, 4, 5, 6].map((k) => <mesh key={k} material={M.brass} position={[0.05, -0.02 - k * 0.011, -0.02]}><sphereGeometry args={[0.0025, 6, 4]} /></mesh>)}
          <Cyl r={0.004} r2={0.0025} h={0.016} m={M.brass} position={[0.05, -0.1, -0.02]} />
          {/* a generous, invisible handle round the chain */}
          <mesh position={[0.05, -0.06, -0.02]}><boxGeometry args={[0.05, 0.11, 0.05]} /><meshBasicMaterial transparent opacity={0} depthWrite={false} /></mesh>
        </group>
      </group>
      <pointLight ref={light} position-y={0.24} intensity={1.6} distance={2.4} color="#ffd49a" />
    </group>
  );
}

// The bentwood chair, after Thonet's No. 14: six pieces of steam-bent beech and a caned seat. One long rod makes
// both back legs and the outer back hoop; a smaller hoop sits inside it; two front legs splay out; a ring braces
// the legs below the seat; the seat is a deep bent band round a woven cane disc.
function caneTex() {
  return paint(256, 256, (g, w, h) => {
    g.fillStyle = "#c79a5a";
    g.fillRect(0, 0, w, h);
    // the six-way weave: strands in pairs across, down and on both diagonals, leaving octagonal holes
    const step = 16;
    g.lineCap = "round";
    const strand = (x1, y1, x2, y2) => {
      g.strokeStyle = "#e2b977"; g.lineWidth = 3; g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke();
      g.strokeStyle = "rgba(90, 56, 20, 0.35)"; g.lineWidth = 0.8; g.beginPath(); g.moveTo(x1 + 1, y1 + 1); g.lineTo(x2 + 1, y2 + 1); g.stroke();
    };
    g.fillStyle = "#2a1a0e";
    for (let y = 0; y < h; y += step) for (let x = 0; x < w; x += step) { g.beginPath(); g.arc(x + step / 2, y + step / 2, 4.2, 0, Math.PI * 2); g.fill(); }
    for (let k = 0; k <= w; k += step) { strand(k, 0, k, h); strand(0, k, w, k); }
    for (let k = -w; k <= w; k += step) { strand(k, 0, k + w, h); strand(k + w, 0, k, h); }
  }, [1.6, 1.6]);
}
function BentwoodChair(props) {
  const geo = useMemo(() => {
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    const half = (pts) => [...pts, ...pts.slice(0, -1).reverse().map((v) => V(-v.x, v.y, v.z))];
    // the long rod: a back foot, up through the seat ring, up and back into the hoop, over and down the other side
    const outer = new THREE.CatmullRomCurve3(half([V(-0.165, 0, 0.26), V(-0.168, 0.24, 0.205), V(-0.17, 0.46, 0.17), V(-0.168, 0.62, 0.2), V(-0.152, 0.78, 0.245), V(-0.1, 0.875, 0.275), V(0, 0.895, 0.285)]), false, "centripetal");
    const inner = new THREE.CatmullRomCurve3(half([V(-0.11, 0.47, 0.175), V(-0.112, 0.6, 0.2), V(-0.09, 0.735, 0.24), V(-0.045, 0.775, 0.255), V(0, 0.782, 0.258)]), false, "centripetal");
    return {
      outer: new THREE.TubeGeometry(outer, 96, 0.0135, 8),
      inner: new THREE.TubeGeometry(inner, 64, 0.0095, 8),
      cane: caneTex(),
    };
  }, []);
  const wood = M.walnutDark;
  return (
    <group {...props}>
      <mesh geometry={geo.outer} material={wood} />
      <mesh geometry={geo.inner} material={wood} />
      {/* the seat: a deep bent band, a rim rod on top, the cane disc inside */}
      <mesh material={wood} position-y={0.437}><cylinderGeometry args={[0.205, 0.205, 0.045, 40, 1, true]} /></mesh>
      <mesh material={wood} position-y={0.46} rotation-x={Math.PI / 2}><torusGeometry args={[0.199, 0.012, 8, 40]} /></mesh>
      <mesh position-y={0.455} rotation-x={-Math.PI / 2}>
        <circleGeometry args={[0.192, 36]} />
        <meshStandardMaterial map={geo.cane} roughness={0.6} />
      </mesh>
      {/* the front legs, tapering and splayed */}
      {[-1, 1].map((sx) => (
        <Cyl key={sx} r={0.011} r2={0.015} h={0.45} m={wood} position={[sx * 0.155, 0.225, -0.165]} rotation={[-0.11, 0, sx * 0.066]} />
      ))}
      {/* the leg ring */}
      <mesh material={wood} position={[0, 0.24, 0.02]} rotation-x={Math.PI / 2} scale={[1, 0.92, 1]}><torusGeometry args={[0.235, 0.009, 6, 40]} /></mesh>
      {/* the two little arcs that brace the back legs to the seat */}
      {[-1, 1].map((sx) => (
        <mesh key={sx} material={wood} position={[sx * 0.12, 0.41, 0.12]} rotation={[Math.PI / 2, 0, sx * 0.8]}><torusGeometry args={[0.05, 0.006, 6, 12, Math.PI / 2]} /></mesh>
      ))}
    </group>
  );
}

function WritingTable({ active }) {
  const W = 1.6, Dp = 0.82, H = TB.top;
  const m = [MC.x - TB.x, MC.z - TB.z];
  return (
    <group position={[TB.x, 0, TB.z]}>
      <Box s={[W, 0.04, Dp]} m={M.oak} position-y={H - 0.02} />
      <mesh material={M.leather} position-y={H + 0.0008} rotation-x={-Math.PI / 2}><planeGeometry args={[W - 0.16, Dp - 0.16]} /></mesh>
      <Box s={[W - 0.14, 0.11, Dp - 0.14]} m={M.walnut} position-y={H - 0.095} />
      <Box s={[0.5, 0.07, 0.02]} m={M.oak} position={[0, H - 0.095, Dp / 2 - 0.06]} />
      <mesh material={M.brass} position={[0, H - 0.095, Dp / 2 - 0.045]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.008, 0.008, 0.12, 10]} /></mesh>
      {[-1, 1].map((sx) => [-1, 1].map((sz) => (
        <group key={`${sx}${sz}`} position={[sx * (W / 2 - 0.08), 0, sz * (Dp / 2 - 0.08)]}>
          <Cyl r={0.018} r2={0.03} h={H - 0.15} m={M.walnut} position-y={(H - 0.15) / 2} />
          <mesh material={M.walnut} position-y={H - 0.2}><sphereGeometry args={[0.035, 12, 8]} /></mesh>
          <Cyl r={0.022} h={0.02} m={M.brass} position-y={0.01} />
        </group>
      )))}
      <BankersLamp active={active} position={[m[0] - 0.56, H, m[1] - 0.16]} rotation-y={0.35} />
      {/* envelopes ready on the left, and a fountain pen */}
      {[0, 1, 2, 3].map((k) => <Box key={k} s={[0.226, 0.0024, 0.112]} m={k % 2 ? M.kraft : M.cream} position={[m[0] - 0.47, H + 0.002 + k * 0.0026, m[1] + 0.24]} rotation-y={0.1 - k * 0.05} />)}
      <group position={[m[0] - 0.33, H + 0.006, m[1] + 0.34]} rotation-y={0.6}>
        <mesh material={M.ink} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.006, 0.005, 0.13, 10]} /></mesh>
        <mesh material={M.brass} position-x={0.07} rotation-z={-Math.PI / 2}><coneGeometry args={[0.005, 0.02, 10]} /></mesh>
        <Box s={[0.04, 0.002, 0.003]} m={M.brass} position={[-0.035, 0.006, 0]} />
      </group>
      {/* the bentwood chair, pulled up to the typewriter */}
      <BentwoodChair position={[m[0], 0, Dp / 2 + 0.26]} />
    </group>
  );
}

// The ceiling, seen only from inside: plaster in shallow coffers between cased beams, a stepped cornice round the
// walls, and a plaster rose over each of the three pendants above the counter.
const CEIL_Y = 4.6;
function Ceiling() {
  const g = useRef();
  const map = useMemo(() => {
    const t = plaster();
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(4, 3);
    return t;
  }, []);
  const mats = useMemo(() => ({ plaster: new THREE.MeshStandardMaterial({ map, color: "#e9e1d2", roughness: 0.95 }), trim: S("#d9cfbd", 0.85) }), [map]);
  useFrame(({ camera }) => {
    g.current.visible = camera.position.y < CEIL_Y - 0.02;
  });
  const W = RX - WX, D = FZ - WZ, cx = (WX + RX) / 2, cz = (WZ + FZ) / 2;
  return (
    <group ref={g}>
      <mesh material={mats.plaster} position={[cx, CEIL_Y, cz]} rotation-x={Math.PI / 2}>
        <planeGeometry args={[W, D]} />
      </mesh>
      {/* the beams: three across, two along, cased in plaster */}
      {[-1, 0, 1].map((k) => <Box key={"x" + k} s={[0.34, 0.3, D]} m={mats.trim} position={[cx + (k * W) / 4, CEIL_Y - 0.15, cz]} />)}
      {[-1, 1].map((k) => <Box key={"z" + k} s={[W, 0.3, 0.34]} m={mats.trim} position={[cx, CEIL_Y - 0.15, cz + (k * D) / 6]} />)}
      {/* the cornice: two steps */}
      {[[0.22, 0.12], [0.12, 0.26]].map(([d, h], i) => (
        <group key={i}>
          <Box s={[W, h, d]} m={mats.trim} position={[cx, CEIL_Y - h / 2, WZ + d / 2]} />
          <Box s={[W, h, d]} m={mats.trim} position={[cx, CEIL_Y - h / 2, FZ - d / 2]} />
          <Box s={[d, h, D]} m={mats.trim} position={[WX + d / 2, CEIL_Y - h / 2, cz]} />
          <Box s={[d, h, D]} m={mats.trim} position={[RX - d / 2, CEIL_Y - h / 2, cz]} />
        </group>
      ))}
      {[-2, 0, 2].map((dx) => (
        <group key={dx} position={[C.x + dx, CEIL_Y, C.z]}>
          <mesh material={mats.trim} position-y={-0.02}><cylinderGeometry args={[0.32, 0.36, 0.04, 32]} /></mesh>
          <mesh material={mats.trim} position-y={-0.05}><cylinderGeometry args={[0.18, 0.24, 0.04, 32]} /></mesh>
        </group>
      ))}
    </group>
  );
}

export default function Desk({ active = false, reduced = false }) {
  return (
    <group>
      <Room />
      <Ceiling />
      <Reception active={active} />
      <WritingTable active={active} />
      <Typewriter active={active} reduced={reduced} />
    </group>
  );
}
