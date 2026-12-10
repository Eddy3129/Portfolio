"use client";

// The building's doors: in every doorway between rooms and at the street, swung open, away from the visitor, as
// they walk up, then let fall shut behind them. Four kinds, after the rooms they open into: the study's row of four
// narrow 隔扇 in cinnabar lacquer with gilt carving (a lantern-frame lattice backed with paper, cusped panels, the
// middle pair opening), the cinema's padded leather doors with brass studs, porthole and push plate, the
// gallery's oak doors glazed nearly full height with bronze pulls, and the street's bronze-framed glass with push
// bars. A transom fills the opening over the doors; casings trim it on both faces.
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { DOORS } from "@/lib/centre/world";
import { getCentre } from "@/lib/centre/store";
import { SFX } from "@/lib/sfx";

const T = 0.35; // the walls' thickness (as the shell builds them)
const LEAF_T = 0.055;
const SWING = 1.42; // fully open, a little short of square to the wall

function canvasTex(w, h, draw, { srgb = true, repeat } = {}) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...repeat);
  }
  return t;
}
const rnd = (k) => {
  const x = Math.sin(k * 91.7 + 47.3) * 43758.5453;
  return x - Math.floor(x);
};

// buttoned leather: diamond tufts, a brass stud at every crossing, the creases running between them
const leatherTex = (bump) =>
  canvasTex(256, 512, (g, w, h) => {
    g.fillStyle = bump ? "#808080" : "#5c1519";
    g.fillRect(0, 0, w, h);
    const dx = w / 3, dy = h / 7;
    for (let r = -1; r <= 8; r++)
      for (let c = -1; c <= 4; c++) {
        const x = c * dx + (r % 2 ? dx / 2 : 0), y = r * dy;
        const gr = g.createRadialGradient(x, y + dy / 2, 2, x, y + dy / 2, dx * 0.62);
        gr.addColorStop(0, bump ? "rgba(255,255,255,0.55)" : "rgba(255,190,170,0.16)");
        gr.addColorStop(1, "rgba(0,0,0,0)");
        g.fillStyle = gr;
        g.fillRect(x - dx, y - dy / 2, 2 * dx, 2 * dy);
      }
    g.strokeStyle = bump ? "rgba(0,0,0,0.7)" : "rgba(20,0,0,0.45)";
    g.lineWidth = 2;
    for (let r = 0; r <= 8; r++)
      for (let c = -1; c <= 4; c++) {
        const x = c * dx + (r % 2 ? dx / 2 : 0), y = r * dy;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + dx / 2, y + dy);
        g.moveTo(x, y);
        g.lineTo(x - dx / 2, y + dy);
        g.stroke();
      }
    for (let r = 0; r <= 8; r++)
      for (let c = -1; c <= 4; c++) {
        const x = c * dx + (r % 2 ? dx / 2 : 0), y = r * dy;
        g.fillStyle = bump ? "#fff" : "#c8a466";
        g.beginPath();
        g.arc(x, y, 5, 0, Math.PI * 2);
        g.fill();
      }
  }, { srgb: !bump });

// ---- the study's 隔扇, in cinnabar lacquer (朱漆) with gilt carving ----
const LACQUER = "#741d12", GILT = "#caa04f", GILT_DARK = "#8a6526";
// 燈籠框, the lantern frame: a frame within the frame round an open pane of paper, the band between them crossed
// by short rungs, carved gilt flowers (卡子花) holding the two frames apart, and scrolled brackets (角花) in the
// pane's corners. Bars in lacquer, carving in gilt; transparent wherever the paper shows
function lanternLattice(w, h) {
  return canvasTex(w, h, (g) => {
    g.clearRect(0, 0, w, h);
    const s = Math.min(w, h), b = s * 0.04, m = s * 0.2;
    const bar = (x, y, bw, bh) => {
      g.fillStyle = LACQUER;
      g.fillRect(x, y, bw, bh);
      g.fillStyle = "rgba(255,190,120,0.18)"; // the lit edge of a moulded bar
      g.fillRect(x, y, bw, Math.max(1, Math.min(bw, bh) * 0.25));
    };
    // the outer frame and the inner frame
    bar(0, 0, w, b);
    bar(0, h - b, w, b);
    bar(0, 0, b, h);
    bar(w - b, 0, b, h);
    bar(m, m, w - 2 * m, b * 0.8);
    bar(m, h - m - b * 0.8, w - 2 * m, b * 0.8);
    bar(m, m, b * 0.8, h - 2 * m);
    bar(w - m - b * 0.8, m, b * 0.8, h - 2 * m);
    // a mid bar in the band all round, so the band reads as a row of small panes
    const mid = m / 2;
    bar(mid - b * 0.3, mid - b * 0.3, w - 2 * mid + b * 0.6, b * 0.6);
    bar(mid - b * 0.3, h - mid - b * 0.3, w - 2 * mid + b * 0.6, b * 0.6);
    bar(mid - b * 0.3, mid - b * 0.3, b * 0.6, h - 2 * mid + b * 0.6);
    bar(w - mid - b * 0.3, mid - b * 0.3, b * 0.6, h - 2 * mid + b * 0.6);
    // the rungs, and a carved flower on every other one
    const flower = (x, y, r) => {
      g.fillStyle = GILT;
      for (let k = 0; k < 4; k++) {
        const a = (k * Math.PI) / 2 + Math.PI / 4;
        g.beginPath();
        g.ellipse(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.5, r * 0.32, a, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = GILT_DARK;
      g.beginPath();
      g.arc(x, y, r * 0.3, 0, Math.PI * 2);
      g.fill();
    };
    const nx = Math.max(2, Math.round((w - 2 * m) / (m * 0.9))), ny = Math.max(2, Math.round((h - 2 * m) / (m * 0.9)));
    for (let i = 0; i <= nx; i++) {
      const x = m + ((w - 2 * m) * i) / nx;
      for (const [y0, y1, yc] of [[0, m, mid], [h - m, h, h - mid]]) {
        if (i % 2) flower(x, yc, m * 0.32);
        else bar(x - b * 0.3, y0, b * 0.6, y1 - y0);
      }
    }
    for (let j = 0; j <= ny; j++) {
      const y = m + ((h - 2 * m) * j) / ny;
      for (const [x0, x1, xc] of [[0, m, mid], [w - m, w, w - mid]]) {
        if (j % 2) flower(xc, y, m * 0.32);
        else bar(x0, y - b * 0.3, x1 - x0, b * 0.6);
      }
    }
    for (const [cx, cy] of [[mid, mid], [w - mid, mid], [w - mid, h - mid], [mid, h - mid]]) flower(cx, cy, m * 0.36);
    // 角花: a scrolled gilt bracket in each corner of the open pane
    g.strokeStyle = GILT;
    g.lineWidth = b * 0.55;
    g.lineCap = "round";
    const k = m + b * 0.8, L = s * 0.17;
    for (const [sx, sy] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) {
      const x = sx > 0 ? k : w - k, y = sy > 0 ? k : h - k;
      g.beginPath();
      g.moveTo(x + sx * L, y);
      g.quadraticCurveTo(x + sx * L * 0.25, y + sy * L * 0.25, x, y + sy * L);
      g.stroke();
      g.beginPath();
      g.arc(x + sx * L * 0.42, y + sy * L * 0.42, L * 0.14, 0, Math.PI * 2);
      g.stroke();
    }
  });
}
// a lacquer panel with a gilt 海棠池 (a cusped, crab-apple-flower frame) sunk into it; in the skirt panel a 如意
// cloud medallion, in the small bands a running scroll of 卷草 leaves
function cuspedFrame(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.lineTo(x + w - r, y);
  g.arc(x + w, y, r, Math.PI, Math.PI / 2, true);
  g.lineTo(x + w, y + h - r);
  g.arc(x + w, y + h, r, -Math.PI / 2, Math.PI, true);
  g.lineTo(x + r, y + h);
  g.arc(x, y + h, r, 0, -Math.PI / 2, true);
  g.lineTo(x, y + r);
  g.arc(x, y, r, Math.PI / 2, 0, true);
  g.closePath();
}
const lacquerGround = (g, w, h) => {
  g.fillStyle = LACQUER;
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < (w * h) / 60; i++) {
    g.fillStyle = `rgba(${rnd(i) > 0.5 ? "0,0,0" : "255,170,120"},${rnd(i + 1) * 0.06})`;
    g.fillRect(rnd(i + 2) * w, rnd(i + 3) * h, 1 + rnd(i + 4) * 3, 1 + rnd(i + 5) * 3);
  }
};
const skirtTex = () =>
  canvasTex(256, 320, (g, w, h) => {
    lacquerGround(g, w, h);
    g.strokeStyle = GILT;
    g.lineWidth = 5;
    cuspedFrame(g, 22, 22, w - 44, h - 44, 22);
    g.stroke();
    g.lineWidth = 2;
    cuspedFrame(g, 32, 32, w - 64, h - 64, 18);
    g.stroke();
    // the 如意 medallion: four cloud heads round a ring, a smaller ring and a cash knot in it
    const cx = w / 2, cy = h / 2, r = w * 0.15;
    g.fillStyle = GILT;
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2;
      const x = cx + Math.cos(a) * r * 1.25, y = cy + Math.sin(a) * r * 1.25;
      g.beginPath();
      g.arc(x, y, r * 0.5, 0, Math.PI * 2);
      g.arc(x + Math.cos(a + 1.2) * r * 0.45, y + Math.sin(a + 1.2) * r * 0.45, r * 0.28, 0, Math.PI * 2);
      g.arc(x + Math.cos(a - 1.2) * r * 0.45, y + Math.sin(a - 1.2) * r * 0.45, r * 0.28, 0, Math.PI * 2);
      g.fill();
    }
    g.beginPath();
    g.arc(cx, cy, r * 1.05, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = LACQUER;
    g.beginPath();
    g.arc(cx, cy, r * 0.8, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = GILT;
    g.lineWidth = 4;
    g.strokeRect(cx - r * 0.38, cy - r * 0.38, r * 0.76, r * 0.76);
    g.beginPath();
    g.moveTo(cx - r * 0.6, cy);
    g.lineTo(cx + r * 0.6, cy);
    g.moveTo(cx, cy - r * 0.6);
    g.lineTo(cx, cy + r * 0.6);
    g.stroke();
  });
const bandTex = () =>
  canvasTex(512, 96, (g, w, h) => {
    lacquerGround(g, w, h);
    g.strokeStyle = GILT;
    g.lineWidth = 4;
    cuspedFrame(g, 14, 12, w - 28, h - 24, 12);
    g.stroke();
    // 卷草: a wave of stem with a curled leaf in every trough and crest
    g.lineWidth = 3.5;
    g.beginPath();
    for (let x = 40; x <= w - 40; x += 4) {
      const y = h / 2 + Math.sin(((x - 40) / (w - 80)) * Math.PI * 6) * h * 0.16;
      x === 40 ? g.moveTo(x, y) : g.lineTo(x, y);
    }
    g.stroke();
    for (let k = 0; k < 6; k++) {
      const x = 40 + ((k + 0.25) / 6) * (w - 80), up = k % 2 === 0, y = h / 2 + (up ? -1 : 1) * h * 0.16;
      g.beginPath();
      g.arc(x + 12, y + (up ? 10 : -10), 9, up ? Math.PI : 0, up ? Math.PI * 2.6 : Math.PI * 1.6);
      g.stroke();
    }
  });

const woodTex = (base, streak) =>
  canvasTex(128, 512, (g, w, h) => {
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 220; i++) {
      g.fillStyle = `rgba(${streak},${0.04 + rnd(i) * 0.08})`;
      g.fillRect(rnd(i + 1) * w, 0, 1 + rnd(i + 2) * 3, h);
    }
    for (let i = 0; i < 60; i++) {
      g.fillStyle = `rgba(0,0,0,${rnd(i + 9) * 0.06})`;
      g.fillRect(0, rnd(i + 3) * h, w, 1 + rnd(i + 4) * 2);
    }
  });

function useMats() {
  return useMemo(() => {
    const leatherBump = leatherTex(true);
    return {
      zitanDark: new THREE.MeshStandardMaterial({ color: "#2a110b", roughness: 0.5 }),
      lacquer: new THREE.MeshStandardMaterial({ color: LACQUER, roughness: 0.32 }),
      gilt: new THREE.MeshStandardMaterial({ color: GILT, metalness: 0.75, roughness: 0.35 }),
      heart: new THREE.MeshStandardMaterial({ map: lanternLattice(256, 480), alphaTest: 0.5, roughness: 0.4, side: THREE.DoubleSide }),
      heartWide: new THREE.MeshStandardMaterial({ map: lanternLattice(480, 256), alphaTest: 0.5, roughness: 0.4, side: THREE.DoubleSide }),
      skirt: new THREE.MeshStandardMaterial({ map: skirtTex(), roughness: 0.35 }),
      bandGilt: new THREE.MeshStandardMaterial({ map: bandTex(), roughness: 0.35 }),
      // the paper behind a lattice glows a little with the room's light beyond
      paper: new THREE.MeshStandardMaterial({ color: "#efe2c2", emissive: "#6b4a1e", emissiveIntensity: 0.35, roughness: 0.95, transparent: true, opacity: 0.92, side: THREE.DoubleSide }),
      leather: new THREE.MeshStandardMaterial({ map: leatherTex(false), bumpMap: leatherBump, bumpScale: 2.5, roughness: 0.62 }),
      oak: new THREE.MeshStandardMaterial({ map: woodTex("#6d4a2c", "40,20,8"), roughness: 0.5 }),
      bronze: new THREE.MeshStandardMaterial({ color: "#5d4428", metalness: 0.85, roughness: 0.32 }),
      brass: new THREE.MeshStandardMaterial({ color: "#b08d55", metalness: 0.85, roughness: 0.28 }),
      glass: new THREE.MeshStandardMaterial({ color: "#a9bcbd", metalness: 0.2, roughness: 0.04, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }),
      steel: new THREE.MeshStandardMaterial({ color: "#9a9a96", metalness: 0.9, roughness: 0.3 }),
      closer: new THREE.MeshStandardMaterial({ color: "#2a2826", metalness: 0.6, roughness: 0.45 }),
      porthole: new THREE.MeshStandardMaterial({ color: "#0b0908", metalness: 0.3, roughness: 0.1, transparent: true, opacity: 0.85 }),
      casing: {
        lattice: new THREE.MeshStandardMaterial({ color: LACQUER, roughness: 0.32 }),
        leather: new THREE.MeshStandardMaterial({ color: "#1a1211", roughness: 0.6 }),
        gallery: new THREE.MeshStandardMaterial({ color: "#5a3c23", roughness: 0.5 }),
        entrance: new THREE.MeshStandardMaterial({ color: "#4f3920", metalness: 0.8, roughness: 0.35 }),
      },
    };
  }, []);
}

function Box({ s, m, ...p }) {
  return (
    <mesh material={m} {...p}>
      <boxGeometry args={s} />
    </mesh>
  );
}

// one leaf in its own frame: from its hinge at x = 0 to its free edge at x = lw, from the floor up to lh
function Leaf({ style, lw, lh, M }) {
  const t = LEAF_T;
  if (style === "lattice") {
    // a Qing 六抹隔扇: two stiles (邊梃) and six rails (抹頭) framing, from the top, a small panel (上縧環板), the
    // lattice heart (格心), the middle panel (中縧環板, at hand height), the skirt panel (裙板) and a low panel
    // (下縧環板). The rule is 上六下四: the leaf divides six to four at the middle panel, lattice above, panels below
    const st = 0.07, r = 0.055, sw = lw - 2 * st, split = lh * 0.4, band = 0.15, small = 0.14;
    const rails = [0, r + small, split - band / 2 - r, split + band / 2, lh - 2 * r - small, lh - r];
    const lat0 = split + band / 2 + r, lat1 = lh - 2 * r - small;
    const panel = (y0, y1, m, k) => <Box key={k} s={[sw, y1 - y0, t * 0.45]} m={m} position={[lw / 2, (y0 + y1) / 2, 0]} />;
    return (
      <group>
        <Box s={[st, lh, t]} m={M.lacquer} position={[st / 2, lh / 2, 0]} />
        <Box s={[st, lh, t]} m={M.lacquer} position={[lw - st / 2, lh / 2, 0]} />
        {rails.map((y) => <Box key={y} s={[sw, r, t]} m={M.lacquer} position={[lw / 2, y + r / 2, 0]} />)}
        {panel(r, r + small, M.bandGilt, "lo")}
        {panel(2 * r + small, split - band / 2 - r, M.skirt, "skirt")}
        {panel(split - band / 2, split + band / 2, M.bandGilt, "mid")}
        {panel(lh - r - small, lh - r, M.bandGilt, "top")}
        {/* the lattice heart, with paper pasted on its inner face */}
        <mesh material={M.heart} position={[lw / 2, (lat0 + lat1) / 2, t * 0.2]}>
          <planeGeometry args={[sw, lat1 - lat0]} />
        </mesh>
        <mesh material={M.paper} position={[lw / 2, (lat0 + lat1) / 2, -t * 0.15]}>
          <planeGeometry args={[sw, lat1 - lat0]} />
        </mesh>
        {[-1, 1].map((f) => (
          <group key={f} position-z={f * (t / 2 + 0.003)}>
            {/* 面葉: bronze angle plates over the joints of the stiles with the rails round the middle panel */}
            {[split - band / 2 - r, split + band / 2 + r].map((y) =>
              [st, lw - st].map((x) => (
                <group key={x + "," + y} position={[x, y, 0]}>
                  <Box s={[0.1, 0.03, 0.004]} m={M.gilt} position={[x < lw / 2 ? 0.04 : -0.04, 0, 0]} />
                  <Box s={[0.03, 0.1, 0.004]} m={M.gilt} position={[x < lw / 2 ? -st / 2 + 0.02 : st / 2 - 0.02, y > split ? -0.04 : 0.04, 0]} />
                </group>
              ))
            )}
            {/* the 看葉 on the meeting stile at the middle panel, and its ring pull (門鈕) */}
            <Box s={[0.05, band + 2 * r, 0.004]} m={M.gilt} position={[lw - st / 2, split, 0]} />
            <mesh material={M.gilt} position={[lw - st / 2, split + 0.02, f * 0.008]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.022, 0.022, 0.014, 16]} /></mesh>
            <mesh material={M.gilt} position={[lw - st / 2, split - 0.035, f * 0.016]}><torusGeometry args={[0.042, 0.007, 8, 24]} /></mesh>
          </group>
        ))}
        {/* the pivot (門軸): the hanging stile runs on past the leaf into the 連楹 above and the 門枕 below */}
        <mesh material={M.zitanDark} position={[0.03, lh + 0.05, 0]}><cylinderGeometry args={[0.022, 0.022, 0.1, 10]} /></mesh>
        <mesh material={M.zitanDark} position={[0.03, -0.04, 0]}><cylinderGeometry args={[0.022, 0.022, 0.08, 10]} /></mesh>
      </group>
    );
  }
  if (style === "leather") {
    return (
      <group>
        <Box s={[lw, lh, t]} m={M.leather} position={[lw / 2, lh / 2, 0]} />
        {/* brass edging round the leaf */}
        <Box s={[lw, 0.03, t + 0.006]} m={M.brass} position={[lw / 2, lh - 0.015, 0]} />
        {/* the kick plate, deep, for a crowd's feet */}
        <Box s={[lw - 0.04, 0.28, t + 0.006]} m={M.brass} position={[lw / 2, 0.16, 0]} />
        {/* the overhead closer on the auditorium face: its body on the leaf by the hinges, the arm folded under the head */}
        <Box s={[0.32, 0.065, 0.06]} m={M.closer} position={[0.3, lh - 0.12, -(t / 2 + 0.03)]} />
        <Box s={[0.36, 0.02, 0.025]} m={M.closer} position={[0.42, lh - 0.06, -(t / 2 + 0.07)]} />
        <Box s={[0.025, lh, t + 0.006]} m={M.brass} position={[lw - 0.0125, lh / 2, 0]} />
        {/* the porthole and the push plate, both faces */}
        {[-1, 1].map((f) => (
          <group key={f}>
            <mesh material={M.brass} position={[lw / 2, 1.72, f * (t / 2 + 0.005)]}><torusGeometry args={[0.17, 0.028, 10, 40]} /></mesh>
            <mesh material={M.porthole} position={[lw / 2, 1.72, f * (t / 2 + 0.002)]} rotation-y={f < 0 ? Math.PI : 0}><circleGeometry args={[0.16, 32]} /></mesh>
            <Box s={[0.11, 0.4, 0.008]} m={M.brass} position={[lw - 0.16, 1.15, f * (t / 2 + 0.005)]} />
          </group>
        ))}
      </group>
    );
  }
  // glazed leaves: the gallery's oak, the street's bronze
  const gallery = style === "gallery";
  const st = gallery ? 0.11 : 0.07, top = gallery ? 0.11 : 0.07, bot = gallery ? 0.28 : 0.18, m = gallery ? M.oak : M.bronze;
  return (
    <group>
      <Box s={[st, lh, t]} m={m} position={[st / 2, lh / 2, 0]} />
      <Box s={[st, lh, t]} m={m} position={[lw - st / 2, lh / 2, 0]} />
      <Box s={[lw - 2 * st, top, t]} m={m} position={[lw / 2, lh - top / 2, 0]} />
      <Box s={[lw - 2 * st, bot, t]} m={m} position={[lw / 2, bot / 2, 0]} />
      <mesh material={M.glass} position={[lw / 2, (bot + lh - top) / 2, 0]}>
        <planeGeometry args={[lw - 2 * st, lh - top - bot]} />
      </mesh>
      {[-1, 1].map((f) =>
        gallery ? (
          // a tall bronze pull on two stand-offs
          <group key={f} position={[lw - 0.2, 1.1, f * (t / 2 + 0.045)]}>
            <mesh material={M.bronze}><cylinderGeometry args={[0.016, 0.016, 0.9, 12]} /></mesh>
            {[-0.38, 0.38].map((y) => (
              <mesh key={y} material={M.bronze} position={[0, y, -f * 0.024]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.009, 0.009, 0.05, 8]} /></mesh>
            ))}
          </group>
        ) : (
          // a push bar across the leaf
          <group key={f} position={[lw / 2, 1.05, f * (t / 2 + 0.05)]}>
            <mesh material={M.brass} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.02, 0.02, lw - 0.3, 12]} /></mesh>
            {[-1, 1].map((s) => (
              <mesh key={s} material={M.brass} position={[s * (lw / 2 - 0.2), 0, -f * 0.025]} rotation-x={Math.PI / 2}><cylinderGeometry args={[0.012, 0.012, 0.05, 8]} /></mesh>
            ))}
          </group>
        )
      )}
    </group>
  );
}

// the fixed panel over the doors, from the transom bar up to the head of the opening
function Transom({ style, w, y0, y1, M }) {
  if (y1 - y0 < 0.05) return null;
  const h = y1 - y0, cy = (y0 + y1) / 2;
  const bar = style === "lattice" ? M.lacquer : style === "leather" ? M.casing.leather : style === "gallery" ? M.oak : M.bronze;
  return (
    <group>
      <Box s={[w, 0.08, 0.14]} m={bar} position={[0, y0 + 0.04, 0]} />
      {style === "lattice" &&
        // the 橫披 over the 隔扇: as many panes as leaves below, between lacquer mullions, the same lantern lattice
        Array.from({ length: 4 }, (_, i) => {
          const pw = w / 4, x = -w / 2 + pw * (i + 0.5);
          return (
            <group key={i}>
              <mesh material={M.heartWide} position={[x, cy + 0.04, 0.02]}><planeGeometry args={[pw - 0.06, h - 0.1]} /></mesh>
              <mesh material={M.paper} position={[x, cy + 0.04, -0.02]}><planeGeometry args={[pw - 0.06, h - 0.1]} /></mesh>
              {i > 0 && <Box s={[0.06, h - 0.08, 0.1]} m={M.lacquer} position={[-w / 2 + pw * i, cy + 0.04, 0]} />}
            </group>
          );
        })}
      {style === "leather" && <Box s={[w, h - 0.08, 0.1]} m={M.leather} position={[0, cy + 0.04, 0]} />}
      {(style === "gallery" || style === "entrance") && (
        <mesh material={M.glass} position={[0, cy + 0.04, 0]}><planeGeometry args={[w, h - 0.08]} /></mesh>
      )}
    </group>
  );
}

function Door({ door, M }) {
  const g = useRef(), leaves = useRef([]);
  const st = useRef({ v: 0, dir: 1, open: false });
  const local = useMemo(() => new THREE.Vector3(), []);
  const { w, leaf, top, style } = door;
  // the street's wide opening takes two pairs with a mullion between; every other doorway one pair
  const pairs = w > 4.5 ? 2 : 1, mull = pairs > 1 ? 0.1 : 0;
  const segW = (w - mull) / pairs;
  // a Chinese bay is closed by a row of narrow 隔扇 (here four, each about a third as wide as it is tall), the
  // middle two opening; every other doorway takes pairs of leaves hung at its jambs (and the street's mullion).
  // Each leaf: its pivot's x, which way it spans (1 rightward, -1 leftward), whether it opens
  const specs = [];
  if (style === "lattice") {
    const q = w / 4;
    specs.push([-w / 2 + 0.006, 1, false], [-q, 1, true], [q, -1, true], [w / 2 - 0.006, -1, false]);
  } else
    for (let p = 0; p < pairs; p++) {
      const x0 = -w / 2 + p * (segW + mull);
      specs.push([x0 + 0.006, 1, true], [x0 + segW - 0.006, -1, true]);
    }
  const lw = style === "lattice" ? w / 4 - 0.01 : segW / 2 - 0.012;
  const sill = style === "lattice" ? 0.15 : 0.014; // the leaves stand on the threshold
  useFrame((state, dt) => {
    const cam = state.camera.position, s = st.current;
    local.copy(cam);
    g.current.worldToLocal(local);
    // the street doors belong to the room's own view: the cutaway from above sees the desk over its low front
    if (style === "entrance") g.current.visible = cam.y < 9;
    // open for a visitor walking up to it at eye height, swinging away from them; shut again once they're past
    const near = getCentre().walking && Math.abs(local.z) < 3.4 && Math.abs(local.x) < w / 2 + 1.4 && cam.y < 3.6;
    if (near && !s.open) {
      s.open = true;
      if (s.v < 0.05) s.dir = local.z > 0 ? 1 : -1;
      SFX.play("doorOpen");
    } else if (!near && s.open) s.open = false;
    const target = s.open ? 1 : 0, before = s.v;
    // the swing: quick off the latch, slowing toward the stop; closing, it falls to with a thump
    s.v += (target - s.v) * (1 - Math.exp(-dt / (s.open ? 0.22 : 0.32)));
    if (!s.open && before > 0.04 && s.v <= 0.04) {
      s.v = 0;
      SFX.play("doorClose");
    }
    const a = s.v * SWING * s.dir;
    leaves.current.forEach((l, i) => l && specs[i][2] && (l.rotation.y = specs[i][1] * a));
  });
  const hinges = specs.map(([x]) => x);
  const casing = M.casing[style], cw = 0.15;
  return (
    <group ref={g} position={[door.x, 0, door.z]} rotation-y={door.along === "x" ? 0 : Math.PI / 2}>
      {hinges.map((x, i) => (
        <group key={i} ref={(el) => (leaves.current[i] = el)} position={[x, sill + 0.008, 0]} scale-x={specs[i][1]}>
          <Leaf style={style} lw={lw} lh={leaf - sill - 0.016} M={M} />
          {/* only the cinema's doors hang on butt hinges; the rest turn on pivots (the study's on pins of the stile,
              the glazed ones on floor springs, a cover plate in the floor and a pivot at the head) */}
          {style === "leather" &&
            [0.3, leaf / 2, leaf - 0.3].map((y) => (
              <mesh key={y} material={M.brass} position={[0.004, y, 0]}><cylinderGeometry args={[0.012, 0.012, 0.11, 8]} /></mesh>
            ))}
        </group>
      ))}
      {(style === "gallery" || style === "entrance") &&
        hinges.map((x, i) => (
          <group key={"p" + i} position-x={x + specs[i][1] * 0.06}>
            <Box s={[0.1, 0.006, 0.32]} m={M.steel} position={[0, 0.003, 0]} />
            <Box s={[0.05, 0.04, 0.06]} m={M.steel} position={[0, leaf - 0.02, 0]} />
          </group>
        ))}
      {/* the threshold: the study's raised wooden 門檻 with a 門枕 block under each pivot, 連楹 boards over the
          pivots on its face; elsewhere a flush strip, brass for the cinema and the street, oak for the gallery */}
      {style === "lattice" ? (
        <>
          <Box s={[w, sill, 0.16]} m={M.lacquer} position={[0, sill / 2, 0]} />
          {hinges.map((x, i) => (
            <group key={"m" + i} position-x={x + specs[i][1] * 0.03}>
              <Box s={[0.14, 0.1, 0.42]} m={M.zitanDark} position={[0, 0.05, 0]} />
              <Box s={[0.2, 0.08, 0.1]} m={M.lacquer} position={[0, leaf + 0.04, 0.1]} />
            </group>
          ))}
        </>
      ) : (
        <Box s={[w, 0.014, T]} m={style === "gallery" ? M.oak : M.brass} position={[0, 0.007, 0]} />
      )}
      {mull > 0 && <Box s={[mull, leaf, 0.12]} m={casing} position={[0, leaf / 2, 0]} />}
      <Transom style={style} w={w} y0={leaf} y1={top} M={M} />
      {/* the soffit under the head, and the casings round the opening on both faces */}
      <Box s={[w, 0.03, T]} m={casing} position={[0, top + 0.015, 0]} />
      {[-1, 1].map((f) => (
        <group key={f} position-z={f * (T / 2 + 0.015)}>
          <Box s={[cw, top + cw, 0.03]} m={casing} position={[-w / 2 - cw / 2, (top + cw) / 2, 0]} />
          <Box s={[cw, top + cw, 0.03]} m={casing} position={[w / 2 + cw / 2, (top + cw) / 2, 0]} />
          <Box s={[w + 2 * cw + 0.04, cw, 0.04]} m={casing} position={[0, top + cw / 2, 0]} />
        </group>
      ))}
    </group>
  );
}

export default function Doors() {
  const M = useMats();
  return DOORS.map((d) => <Door key={d.id} door={d} M={M} />);
}
