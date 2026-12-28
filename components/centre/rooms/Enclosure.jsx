"use client";

// What closes the rooms round a visitor who can look anywhere: ceilings, the walls on the street side, and the street
// itself through the glass. From the lobby's height the building is a cutaway, so all of it is gone until the eye is
// down among the rooms.
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { finish } from "@/lib/centre/lit";
import { ROOMS } from "@/lib/centre/world";
import TimberHall from "./TimberHall";
import { BAKE } from "@/lib/centre/bake";
import { farView } from "@/lib/centre/far";
import { limewash, shanshui } from "./Studio";

const S = ROOMS.studio, D = ROOMS.desk, U = ROOMS.museum;
const TOP = 4.62; // the street rooms' ceiling
const DOOR = { x0: 6, x1: 12, h: 3.1 };
const mat = (color, roughness = 0.8, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
const M = {
  timber: mat("#2b1711", 0.55),
  // ceilings face down, away from every lamp in the model; a real one is lit by the floor, so they hold some light
  ceiling: mat("#cfc5b2", 0.95, { emissive: "#d8c3a0", emissiveIntensity: 0.2 }),
  coffer: mat("#ded4c0", 0.95, { emissive: "#e8d2ac", emissiveIntensity: 0.3 }),
  plaster: mat("#cfc4b0", 0.95),
  wainscot: mat("#4f6b63", 0.6),
  walnut: mat("#4e3322", 0.5),
  bronze: mat("#3a2a1c", 0.45, { metalness: 0.7 }),
  brass: mat("#b8904f", 0.3, { metalness: 0.85 }),
  glass: new THREE.MeshStandardMaterial({ color: "#a9c0cc", transparent: true, opacity: 0.1, roughness: 0.05, metalness: 0.4, depthWrite: false }),
};
const Box = ({ s, m, p }) => <mesh material={m} position={p}><boxGeometry args={s} /></mesh>;
// a box between two corners
const Span = ({ a, b, m }) => <Box m={m} s={a.map((v, i) => Math.abs(b[i] - v))} p={a.map((v, i) => (v + b[i]) / 2)} />;


// the way into the cinema: velvet drawn across the doorway, under a lit sign
function velvetTexture() {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 64;
  const g = c.getContext("2d");
  for (let x = 0; x < 1024; x++) {
    const f = 0.5 + 0.5 * Math.sin((x / 1024) * Math.PI * 2 * 15 + Math.sin(x / 71) * 1.1), v = 0.16 + 0.84 * f * f;
    g.fillStyle = `rgb(${Math.round(28 + 112 * v)}, ${Math.round(6 + 14 * v)}, ${Math.round(9 + 19 * v)})`;
    g.fillRect(x, 0, 1, 64);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function signTexture() {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 200;
  const g = c.getContext("2d");
  g.fillStyle = "#1a0f0d";
  g.fillRect(0, 0, 1024, 200);
  g.strokeStyle = "#e9b45c";
  g.lineWidth = 6;
  g.strokeRect(16, 16, 992, 168);
  g.fillStyle = "#ffd99a";
  g.font = `400 118px ${getComputedStyle(document.documentElement).getPropertyValue("--font-display").trim() || "Georgia, serif"}`;
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.letterSpacing = "26px";
  g.fillText("CINEMA", 525, 106);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return finish(t);
}

// the studio light over the way to the cinema: ribbed red glass lit by two tubes behind it, the words cut out of a black
// mask and shining through, a gold line round them and the room's name beneath
function onAirTexture() {
  const c = document.createElement("canvas"), W = 1400, H = 480;
  c.width = W;
  c.height = H;
  const g = c.getContext("2d");
  g.fillStyle = "#5a0906";
  g.fillRect(0, 0, W, H);
  for (const y of [150, 330]) {
    const tube = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    tube.addColorStop(0, "rgba(255,74,40,0.95)");
    tube.addColorStop(0.5, "rgba(214,34,20,0.6)");
    tube.addColorStop(1, "rgba(150,14,10,0)");
    g.save();
    g.translate(W / 2, y);
    g.scale(W * 0.6, 210);
    g.fillStyle = tube;
    g.fillRect(-1, -1, 2, 2);
    g.restore();
  }
  for (let x = 0; x < W; x += 14) { // the ribs in the glass
    g.fillStyle = "rgba(40,0,0,0.22)";
    g.fillRect(x, 0, 5, H);
    g.fillStyle = "rgba(255,170,130,0.1)";
    g.fillRect(x + 8, 0, 3, H);
  }
  g.strokeStyle = "#f0bd6a";
  g.lineWidth = 7;
  g.strokeRect(30, 30, W - 60, H - 60);
  g.lineWidth = 2.5;
  g.strokeRect(46, 46, W - 92, H - 92);
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = '700 236px "Futura", "Century Gothic", "Avenir Next", "Helvetica Neue", Arial, sans-serif';
  g.letterSpacing = "30px";
  g.lineJoin = "round";
  g.strokeStyle = "rgba(48,2,0,0.85)"; // each letter's return, where the mask is cut
  g.lineWidth = 20;
  g.strokeText("ON AIR", W / 2 + 15, 210);
  g.shadowColor = "#ff7a48";
  g.shadowBlur = 34;
  g.fillStyle = "#fff3df";
  g.fillText("ON AIR", W / 2 + 15, 210);
  g.shadowBlur = 0;
  g.font = '500 50px "Futura", "Century Gothic", "Avenir Next", "Helvetica Neue", Arial, sans-serif';
  g.letterSpacing = "26px";
  g.fillStyle = "#ffd99a";
  g.fillText("CINEMA", W / 2 + 13, 376);
  for (const s of [-1, 1]) g.fillRect(W / 2 + s * 390 - 190, 373, 380, 4);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return finish(t);
}
// its light on the wall round it: a painted glow, not a lamp
function glowTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d"), r = g.createRadialGradient(64, 64, 8, 64, 64, 64);
  r.addColorStop(0, "rgba(255,60,30,0.55)");
  r.addColorStop(0.5, "rgba(255,50,24,0.16)");
  r.addColorStop(1, "rgba(255,40,20,0)");
  g.fillStyle = r;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
// a stepped brass case in the manner of the 1930s, round-ended
function OnAir({ glass, glow, ...p }) {
  return (
    <group {...p}>
      <mesh material={glow} position-z={-0.045}><planeGeometry args={[2.7, 1.2]} /></mesh>
      <Box s={[1.3, 0.4, 0.09]} m={M.bronze} p={[0, 0, 0]} />
      <Box s={[1.2, 0.46, 0.075]} m={M.brass} p={[0, 0, 0]} />
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh material={M.brass} position-x={s * 0.65}><cylinderGeometry args={[0.045, 0.045, 0.4, 24]} /></mesh>
          {[-1, 1].map((k) => <mesh key={k} material={M.brass} position={[s * 0.65, k * 0.21, 0]}><sphereGeometry args={[0.032, 24, 16]} /></mesh>)}
          <Box s={[1.16, 0.014, 0.12]} m={M.brass} p={[0, s * 0.2, 0]} />
          <Box s={[0.014, 0.41, 0.12]} m={M.brass} p={[s * 0.573, 0, 0]} />
        </group>
      ))}
      <mesh material={glass} position-z={0.05}><planeGeometry args={[1.132, 0.388]} /></mesh>
    </group>
  );
}

// framed posters by the reception's east wall, one for each of the other rooms
const POSTERS = [
  ["cinema", "NOW SHOWING", "#5a1a18", "#f0cf92"],
  ["museum", "ON VIEW", "#26463e", "#ecdcb8"],
  ["studio", "OPEN TO CALLERS", "#22334e", "#e8d3a0"],
];
function posterTexture([k, head, ground, ink]) {
  const c = document.createElement("canvas"), r = ROOMS[k];
  c.width = 640;
  c.height = 900;
  const g = c.getContext("2d"), display = getComputedStyle(document.documentElement).getPropertyValue("--font-display").trim() || "Georgia, serif";
  g.fillStyle = ground;
  g.fillRect(0, 0, 640, 900);
  g.strokeStyle = g.fillStyle = ink;
  g.lineWidth = 5;
  g.strokeRect(26, 26, 588, 848);
  g.lineWidth = 9;
  g.lineCap = "round";
  g.save();
  g.translate(320, 370);
  const ring = (x, y, q) => { g.beginPath(); g.arc(x, y, q, 0, 7); g.stroke(); };
  if (k === "cinema") {
    // a reel and its beam
    ring(0, 0, 150);
    ring(0, 0, 26);
    for (let i = 0; i < 5; i++) ring(Math.sin(i * 1.2566) * 88, -Math.cos(i * 1.2566) * 88, 34);
  } else if (k === "museum") {
    // the two vaults over a work on its plinth
    for (const x of [-105, 105]) { g.beginPath(); g.arc(x, -20, 100, Math.PI, 0); g.stroke(); }
    g.strokeRect(-60, 40, 120, 110);
    g.strokeRect(-46, -40, 92, 80);
    g.beginPath(); g.moveTo(-215, 152); g.lineTo(215, 152); g.stroke();
  } else {
    // the armillary sphere on its stand
    ring(0, -20, 140);
    for (const [a, w] of [[0.5, 0.36], [-0.7, 0.36], [1.57, 0.3]]) { g.beginPath(); g.ellipse(0, -20, 140, 140 * w, a, 0, 7); g.stroke(); }
    g.beginPath(); g.moveTo(0, 122); g.lineTo(0, 160); g.moveTo(-70, 164); g.lineTo(70, 164); g.stroke();
  }
  g.restore();
  g.textAlign = "center";
  g.font = `400 40px ${display}`;
  g.letterSpacing = "9px";
  g.fillText(head, 324, 118);
  g.letterSpacing = "0px";
  let s = 104;
  do g.font = `400 ${s}px ${display}`; while (g.measureText(r.name).width > 520 && (s -= 4));
  g.fillText(r.name, 320, 670);
  g.font = `400 34px ${display}`;
  g.fillText(r.line, 320, 740, 530);
  g.font = "500 24px ui-monospace, Menlo, 'JetBrains Mono', monospace";
  g.fillText("THE EDDY LIM CENTRE", 320, 828);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return finish(t);
}

export default function Enclosure({ pathname }) {
  const g = useRef();
  const inside = pathname !== "/";
  const tex = useMemo(() => {
    const silk = limewash();
    silk.wrapS = silk.wrapT = THREE.RepeatWrapping;
    silk.repeat.set(9, 1.5);
    return {
      silk: new THREE.MeshStandardMaterial({ map: silk, roughness: 0.8 }),
      velvet: new THREE.MeshStandardMaterial({ map: velvetTexture(), roughness: 0.9 }),
      sign: new THREE.MeshBasicMaterial({ map: signTexture() }),
      onAir: new THREE.MeshBasicMaterial({ map: onAirTexture() }),
      glow: new THREE.MeshBasicMaterial({ map: glowTexture(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
      posters: POSTERS.map((p) => new THREE.MeshStandardMaterial({ map: posterTexture(p), roughness: 0.6 })),
      scrolls: ["green", "snow"].map((s) => new THREE.MeshStandardMaterial({ map: shanshui(s), roughness: 0.9 })),
      street: farView({ url: "/textures/square.webp", part: [0.56, 1, 0.2, 0.72], ahead: 0.79, facing: 1, tint: [0.66, 0.62, 0.6] }) /* a lit square at night */,
    };
  }, []);
  useFrame(({ camera }) => {
    g.current.visible = inside && camera.position.y < 4.5 + (camera.position.z < -12 ? 4 : 0);
  });
  const coffers = Array.from({ length: 6 }, (_, i) => D.x0 + 1.6 + i * 3.7);
  return (
    <group ref={g} name="enclosure" userData={BAKE} visible={false}>
      {/* the study: its timber hall, and limewash on the street wall between the posts */}
      <TimberHall />
      <Span a={[S.x0, 1.1, S.z1 - 0.16]} b={[S.x1, TOP, S.z1 + 0.16]} m={tex.silk} />
      <Span a={[S.x0, 1.04, S.z1 - 0.22]} b={[S.x1, 1.14, S.z1 - 0.14]} m={M.timber} />

      {/* over the daybed and the books, a landscape scroll apiece, each its own; velvet across the way to the cinema */}
      {[-18.7, -12.6].map((x, i) => <mesh key={x} material={tex.scrolls[i]} position={[x, 2.5, S.z1 - 0.175]} rotation-y={Math.PI}><planeGeometry args={[0.95, 2.3]} /></mesh>)}
      <mesh material={tex.velvet} position={[-12.25, 1.5, S.z0 - 0.12]}><planeGeometry args={[3.4, 3]} /></mesh>
      <OnAir glass={tex.onAir} glow={tex.glow} position={[-12.25, 4.0, S.z0 + 0.235]} />

      {/* reception: a coffered plaster ceiling; plaster over green panelling to the east and the street */}
      <Span a={[D.x0, TOP, D.z0]} b={[D.x1, TOP + 0.08, D.z1]} m={M.ceiling} />
      {coffers.map((x) => <Span key={x} a={[x - 0.14, TOP - 0.12, D.z0 + 0.2]} b={[x + 0.14, TOP, D.z1 - 0.2]} m={M.coffer} />)}
      {[-9.4, -5.6, -1.8].map((z) => <Span key={z} a={[D.x0 + 0.2, TOP - 0.12, z - 0.14]} b={[D.x1 - 0.2, TOP, z + 0.14]} m={M.coffer} />)}
      {[[D.x0, DOOR.x0], [DOOR.x1, D.x1]].map(([x0, x1]) => (
        <group key={x0}>
          <Span a={[x0, 1.1, D.z1 - 0.15]} b={[x1, TOP, D.z1 + 0.15]} m={M.plaster} />
          <Span a={[x0, 0, D.z1 - 0.23]} b={[x1, 1.1, D.z1 - 0.17]} m={M.wainscot} />
          <Span a={[x0, 1.1, D.z1 - 0.25]} b={[x1, 1.15, D.z1 - 0.15]} m={M.brass} />
        </group>
      ))}
      <Span a={[D.x1 - 0.15, 1.1, D.z0]} b={[D.x1 + 0.15, TOP, D.z1]} m={M.plaster} />
      <Span a={[D.x1 - 0.23, 0, D.z0]} b={[D.x1 - 0.17, 1.1, D.z1]} m={M.wainscot} />
      <Span a={[D.x1 - 0.25, 1.1, D.z0]} b={[D.x1 - 0.15, 1.15, D.z1]} m={M.brass} />
      {/* pilasters keep time along the long walls; between them, a poster for each of the other rooms */}
      {[-10.6, -7.6, -4.6, -1.6].map((z) => <Span key={z} a={[D.x1 - 0.27, 0, z - 0.16]} b={[D.x1 - 0.13, TOP, z + 0.16]} m={M.coffer} />)}
      {[1.6, 4.4, 13.6, 16.8, 20].map((x) => <Span key={x} a={[x - 0.16, 0, D.z1 - 0.27]} b={[x + 0.16, TOP, D.z1 - 0.13]} m={M.coffer} />)}
      {tex.posters.map((m, i) => (
        <group key={i} position={[D.x1 - 0.17, 2.25, -9.1 + i * 3]} rotation-y={-Math.PI / 2}>
          <Box s={[1.36, 1.86, 0.05]} m={M.walnut} p={[0, 0, 0]} />
          <mesh material={m} position-z={0.027}><planeGeometry args={[1.26, 1.77]} /></mesh>
        </group>
      ))}
      {/* the street doors: four glazed leaves in walnut, a fanlight over them, and the night beyond */}
      <Span a={[DOOR.x0, DOOR.h + 0.85, D.z1 - 0.15]} b={[DOOR.x1, TOP, D.z1 + 0.15]} m={M.plaster} />
      {[DOOR.h, DOOR.h + 0.85].map((y) => <Span key={y} a={[DOOR.x0, y - 0.06, D.z1 - 0.1]} b={[DOOR.x1, y + 0.06, D.z1 + 0.1]} m={M.walnut} />)}
      {[0, 1, 2, 3, 4].map((k) => <Span key={k} a={[DOOR.x0 + k * 1.5 - 0.06, 0, D.z1 - 0.08]} b={[DOOR.x0 + k * 1.5 + 0.06, DOOR.h + 0.85, D.z1 + 0.08]} m={M.walnut} />)}
      <Span a={[DOOR.x0, 0, D.z1 - 0.06]} b={[DOOR.x1, 0.38, D.z1 + 0.06]} m={M.walnut} />
      {[1.38, 1.62, 4.38, 4.62].map((x) => <Span key={x} a={[DOOR.x0 + x - 0.015, 0.95, D.z1 - 0.16]} b={[DOOR.x0 + x + 0.015, 1.45, D.z1 - 0.12]} m={M.brass} />)}
      <Span a={[DOOR.x0, 0.38, D.z1 - 0.01]} b={[DOOR.x1, DOOR.h + 0.85, D.z1 + 0.01]} m={M.glass} />
      <mesh material={tex.street} position={[9, 2.3, D.z1 + 5]} rotation-y={Math.PI}><planeGeometry args={[22, 6.9]} /></mesh>

      {/* the museum: the way to the cinema, and the lintel to the street rooms (its walls are the Gallery's) */}
      <mesh material={tex.velvet} position={[0.02, 1.75, -20.25]} rotation-y={Math.PI / 2}><planeGeometry args={[3.5, 3.5]} /></mesh>
      <Span a={[-0.18, 3.4, -22]} b={[0.19, TOP, -18.5]} m={M.timber} />
      <mesh material={tex.sign} position={[0.2, 3.95, -20.25]} rotation-y={Math.PI / 2}><planeGeometry args={[2.4, 0.47]} /></mesh>
      <Span a={[6, 3.4, U.z1 - 0.18]} b={[9.5, TOP, U.z1 + 0.18]} m={M.plaster} />
    </group>
  );
}
