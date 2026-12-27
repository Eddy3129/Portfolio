"use client";

// What closes the rooms round a visitor who can look anywhere: ceilings, the walls on the street side, and the street
// itself through the glass. From the lobby's height the building is a cutaway, so all of it is gone until the eye is
// down among the rooms.
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { ROOMS } from "@/lib/centre/world";
import { BAKE } from "@/lib/centre/bake";
import { travertine } from "./Museum";
import { damaskTexture, shanshui } from "./Studio";

const S = ROOMS.studio, D = ROOMS.desk, U = ROOMS.museum;
const TOP = 4.62, HALL = 9.5; // the street rooms' ceiling; the museum's
const DOOR = { x0: 6, x1: 12, h: 3.1 };
const mat = (color, roughness = 0.8, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
const M = {
  timber: mat("#2b1711", 0.55),
  // ceilings face down, away from every lamp in the model; a real one is lit by the floor, so they hold some light
  boards: mat("#3a2219", 0.75, { emissive: "#5a3322", emissiveIntensity: 0.22 }),
  ceiling: mat("#cfc5b2", 0.95, { emissive: "#d8c3a0", emissiveIntensity: 0.2 }),
  coffer: mat("#ded4c0", 0.95, { emissive: "#e8d2ac", emissiveIntensity: 0.3 }),
  plaster: mat("#cfc4b0", 0.95),
  wainscot: mat("#4f6b63", 0.6),
  walnut: mat("#4e3322", 0.5),
  brass: mat("#b8904f", 0.3, { metalness: 0.85 }),
  glass: new THREE.MeshStandardMaterial({ color: "#a9c0cc", transparent: true, opacity: 0.1, roughness: 0.05, metalness: 0.4, depthWrite: false }),
};
const Box = ({ s, m, p }) => <mesh material={m} position={p}><boxGeometry args={s} /></mesh>;
// a box between two corners
const Span = ({ a, b, m }) => <Box m={m} s={a.map((v, i) => Math.abs(b[i] - v))} p={a.map((v, i) => (v + b[i]) / 2)} />;

// the street at night: a terrace across the way, a few windows still lit, lamps on wet stone
function streetTexture() {
  const c = document.createElement("canvas");
  c.width = 2048;
  c.height = 640;
  const g = c.getContext("2d"), r = (k) => { const x = Math.sin(k * 91.7) * 43758.5453; return x - Math.floor(x); };
  const sky = g.createLinearGradient(0, 0, 0, 640);
  sky.addColorStop(0, "#0a1224");
  sky.addColorStop(0.6, "#1b2740");
  sky.addColorStop(1, "#0d0f16");
  g.fillStyle = sky;
  g.fillRect(0, 0, 2048, 640);
  for (let i = 0, x = -20; x < 2048; i++) {
    const w = 130 + r(i) * 90, h = 260 + r(i + 40) * 170, y = 470 - h;
    g.fillStyle = ["#141822", "#1a1a22", "#171d26", "#1d1b20"][i % 4];
    g.fillRect(x, y, w - 3, h);
    g.fillStyle = "#0c0e14";
    g.fillRect(x, y - 8, w - 3, 8);
    for (let a = 0; a < 3; a++) for (let b = 0; b < Math.floor(h / 74); b++) {
      const lit = r(i * 31 + a * 7 + b * 13) > 0.72;
      g.fillStyle = lit ? `rgba(255, ${190 + r(a + b + i) * 40}, 120, 0.85)` : "#0b0e15";
      g.fillRect(x + 16 + a * ((w - 30) / 3), y + 22 + b * 70, (w - 30) / 3 - 14, 40);
    }
    x += w;
  }
  g.fillStyle = "#12141b";
  g.fillRect(0, 470, 2048, 170);
  for (let i = 0; i < 9; i++) {
    const x = 120 + i * 230;
    g.fillStyle = "#07080c";
    g.fillRect(x - 2, 330, 4, 150);
    const l = g.createRadialGradient(x, 325, 2, x, 325, 70);
    l.addColorStop(0, "rgba(255,214,150,1)");
    l.addColorStop(0.15, "rgba(255,196,120,0.55)");
    l.addColorStop(1, "rgba(255,180,90,0)");
    g.fillStyle = l;
    g.fillRect(x - 70, 255, 140, 140);
    const w = g.createLinearGradient(0, 480, 0, 620);
    w.addColorStop(0, "rgba(255,190,110,0.3)");
    w.addColorStop(1, "rgba(255,190,110,0)");
    g.fillStyle = w;
    g.fillRect(x - 12, 480, 24, 140);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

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
function signTexture(text = "CINEMA") {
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
  g.fillText(text, 525, 106);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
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
  g.font = "500 24px ui-monospace, Menlo, monospace";
  g.fillText("THE EDDY LIM CENTRE", 320, 828);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export default function Enclosure({ pathname }) {
  const g = useRef();
  const inside = pathname !== "/";
  const tex = useMemo(() => {
    const stone = (w, h) => {
      const t = travertine();
      t.repeat.set(w / 3.2, h / 3.2);
      return new THREE.MeshStandardMaterial({ map: t, roughness: 0.85 });
    };
    const silk = damaskTexture();
    silk.wrapS = silk.wrapT = THREE.RepeatWrapping;
    silk.repeat.set(16, 2.5);
    return {
      east: stone(22, HALL), south1: stone(6, HALL), south2: stone(12.5, HALL), over: stone(3.5, HALL - 4.6),
      silk: new THREE.MeshStandardMaterial({ map: silk, roughness: 0.8 }),
      velvet: new THREE.MeshStandardMaterial({ map: velvetTexture(), roughness: 0.9 }),
      sign: new THREE.MeshBasicMaterial({ map: signTexture() }),
      sign2: new THREE.MeshBasicMaterial({ map: signTexture("影 院") }),
      posters: POSTERS.map((p) => new THREE.MeshStandardMaterial({ map: posterTexture(p), roughness: 0.6 })),
      ink: new THREE.MeshStandardMaterial({ map: shanshui(), roughness: 0.9 }),
      street: new THREE.MeshBasicMaterial({ map: streetTexture(), toneMapped: false }),
    };
  }, []);
  useFrame(({ camera }) => {
    g.current.visible = inside && camera.position.y < 4.5 + (camera.position.z < -12 ? 4 : 0);
  });
  const beams = Array.from({ length: 9 }, (_, i) => S.x0 + 1.4 + i * 2.4);
  const coffers = Array.from({ length: 6 }, (_, i) => D.x0 + 1.6 + i * 3.7);
  return (
    <group ref={g} name="enclosure" userData={BAKE} visible={false}>
      {/* the study: a boarded ceiling on timber beams, silk on the street wall between posts */}
      <Span a={[S.x0, TOP, S.z0]} b={[S.x1, TOP + 0.08, S.z1]} m={M.boards} />
      {beams.map((x) => <Span key={x} a={[x - 0.09, TOP - 0.2, S.z0 + 0.2]} b={[x + 0.09, TOP, S.z1 - 0.2]} m={M.timber} />)}
      {[-8.2, -4, 0.2].map((z) => <Span key={z} a={[S.x0 + 0.2, TOP - 0.13, z - 0.06]} b={[S.x1 - 0.2, TOP, z + 0.06]} m={M.timber} />)}
      <Span a={[S.x0, 1.1, S.z1 - 0.16]} b={[S.x1, TOP, S.z1 + 0.16]} m={tex.silk} />
      {[-21.9, -16.5, -11, -5.5, -0.25].map((x) => <Span key={x} a={[x - 0.085, 0, S.z1 - 0.3]} b={[x + 0.085, TOP, S.z1 - 0.14]} m={M.timber} />)}
      <Span a={[S.x0, 1.04, S.z1 - 0.22]} b={[S.x1, 1.14, S.z1 - 0.14]} m={M.timber} />

      {/* over the daybed and the books, a landscape scroll apiece; velvet across the way to the cinema */}
      {[-18.7, -12.6].map((x) => <mesh key={x} material={tex.ink} position={[x, 2.5, S.z1 - 0.175]} rotation-y={Math.PI}><planeGeometry args={[0.95, 2.3]} /></mesh>)}
      <mesh material={tex.velvet} position={[-12.25, 1.5, S.z0 - 0.12]}><planeGeometry args={[3.4, 3]} /></mesh>
      <mesh material={tex.sign2} position={[-12.25, 3.98, S.z0 + 0.2]}><planeGeometry args={[1.5, 0.29]} /></mesh>

      {/* the front desk: a coffered plaster ceiling; plaster over green panelling to the east and the street */}
      <Span a={[D.x0, TOP, D.z0]} b={[D.x1, TOP + 0.08, D.z1]} m={M.ceiling} />
      {coffers.map((x) => <Span key={x} a={[x - 0.14, TOP - 0.12, D.z0 + 0.2]} b={[x + 0.14, TOP, D.z1 - 0.2]} m={M.coffer} />)}
      {[-9.4, -4, 1.4].map((z) => <Span key={z} a={[D.x0 + 0.2, TOP - 0.12, z - 0.14]} b={[D.x1 - 0.2, TOP, z + 0.14]} m={M.coffer} />)}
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
      {[-10.6, -7.6, -4.6, -1.6, 1.4].map((z) => <Span key={z} a={[D.x1 - 0.27, 0, z - 0.16]} b={[D.x1 - 0.13, TOP, z + 0.16]} m={M.coffer} />)}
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

      {/* the museum: travertine on its east wall and its wall to the street rooms, up to the vaults */}
      <mesh material={tex.east} position={[U.x1 - 0.36, HALL / 2, (U.z0 + U.z1) / 2]} rotation-y={-Math.PI / 2}><planeGeometry args={[U.z1 - U.z0, HALL]} /></mesh>
      <mesh material={tex.south1} position={[3, HALL / 2, U.z1 - 0.2]} rotation-y={Math.PI}><planeGeometry args={[6, HALL]} /></mesh>
      <mesh material={tex.south2} position={[15.75, HALL / 2, U.z1 - 0.2]} rotation-y={Math.PI}><planeGeometry args={[12.5, HALL]} /></mesh>
      <mesh material={tex.over} position={[7.75, (HALL + 3.4) / 2, U.z1 - 0.2]} rotation-y={Math.PI}><planeGeometry args={[3.5, HALL - 3.4]} /></mesh>
      <mesh material={tex.velvet} position={[0.02, 1.75, -20.25]} rotation-y={Math.PI / 2}><planeGeometry args={[3.5, 3.5]} /></mesh>
      <Span a={[-0.18, 3.4, -22]} b={[0.19, TOP, -18.5]} m={M.timber} />
      <mesh material={tex.sign} position={[0.2, 3.95, -20.25]} rotation-y={Math.PI / 2}><planeGeometry args={[2.4, 0.47]} /></mesh>
      <Span a={[6, 3.4, U.z1 - 0.18]} b={[9.5, TOP, U.z1 + 0.18]} m={M.plaster} />
    </group>
  );
}
