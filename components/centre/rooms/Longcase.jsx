"use client";

// Reception's longcase clock, after the London makers of about 1770: a walnut case on bracket feet, a glazed trunk door
// with the brass weights and the seconds pendulum behind it, a hood on turned columns under a swan-neck pediment, and an
// arched brass dial with the moon's own age turning in the arch. It keeps the visitor's time. Stood on the floor, its
// back to the wall, facing +z; metres.
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { getCentre } from "@/lib/centre/store";
import { SFX } from "@/lib/sfx";
import { LIVE } from "@/lib/centre/bake";
import { finish } from "@/lib/centre/lit";
import { block, grain, timber, turnedGrain } from "@/lib/centre/timber";

const DIAL = { w: 0.33, y: 1.875, z: 0.232 }; // the square of the dial: its side, its centre, how far out it stands
const ARCH = 0.128; // the radius of the arch over it
const TRUNK = { w: 0.38, y0: 0.63, y1: 1.57, d: 0.21 };
const PIVOT = 1.62, ROD = 0.8; // the pendulum: where it hangs from, and down to the middle of its bob
const SWING = 0.05;

// old walnut, honeyed by two centuries of wax, and the livelier figure kept for the panels and the doors
// (the scan is a dark red rosewood: these lift it, the green and blue the most)
const walnut = timber(new THREE.Color(1.5, 2.5, 2.1), 0.38, 0.12), burr = timber(new THREE.Color(1.9, 3.5, 2.7), 0.32, 0.14);
const bright = new THREE.MeshStandardMaterial({ color: "#e0b25c", roughness: 0.32, metalness: 0.45, emissive: "#6b4716", emissiveIntensity: 0.35 }); // lacquered brass, for what hangs in the dark behind the glass
const dark = new THREE.MeshStandardMaterial({ color: "#2a1c12", roughness: 0.9 });
const steel = new THREE.MeshStandardMaterial({ color: "#141a2c", roughness: 0.3, metalness: 0.6 }); // blued
const glass = new THREE.MeshStandardMaterial({ color: "#dfe8e2", roughness: 0.06, metalness: 0, transparent: true, opacity: 0.07, depthWrite: false });

const lathe = (pts, seg = 32) => new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(...p)), seg);
const extrude = (shape, depth, bevel = 0) => new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 28 });
// an opening square below and arched above, as the dial is: `h` half its width, `r` the arch's radius
const arched = (path, h, r) => { path.moveTo(-h, -h); path.lineTo(h, -h); path.lineTo(h, h); path.lineTo(r, h); path.absarc(0, h, r, 0, Math.PI, false); path.lineTo(-h, h); path.lineTo(-h, -h); return path; };

let made = null;
const shapes = () => (made ??= (() => {
  const h = DIAL.w / 2;
  // the hood's front: a board with the dial's opening cut in it
  const front = new THREE.Shape();
  front.moveTo(-0.215, -0.2); front.lineTo(0.215, -0.2); front.lineTo(0.215, 0.335); front.lineTo(-0.215, 0.335); front.closePath();
  front.holes.push(arched(new THREE.Path(), h, ARCH));
  // the brass sight ring round the opening
  const sight = arched(new THREE.Shape(), h + 0.007, ARCH + 0.007);
  sight.holes.push(arched(new THREE.Path(), h - 0.001, ARCH - 0.001));
  // one side of the pediment: a swan's neck, rising to a scroll by the middle
  const neck = new THREE.Shape();
  neck.moveTo(0.268, 0); neck.lineTo(0.268, 0.03);
  neck.bezierCurveTo(0.19, 0.035, 0.16, 0.15, 0.085, 0.165);
  neck.absarc(0.072, 0.135, 0.032, Math.PI * 0.38, Math.PI * 1.45, false);
  neck.bezierCurveTo(0.1, 0.09, 0.09, 0.03, 0.05, 0); neck.closePath();
  // the trunk door: a frame, its opening arched at the head
  const door = new THREE.Shape();
  door.moveTo(-0.15, 0); door.lineTo(0.15, 0); door.lineTo(0.15, 0.86); door.lineTo(-0.15, 0.86); door.closePath();
  const pane = new THREE.Path();
  pane.moveTo(-0.115, 0.036); pane.lineTo(0.115, 0.036); pane.lineTo(0.115, 0.71); pane.absarc(0, 0.71, 0.115, 0, Math.PI, false); pane.lineTo(-0.115, 0.036);
  door.holes.push(pane);
  // a bracket foot, ogee on its inner edge
  const foot = new THREE.Shape();
  foot.moveTo(0, 0); foot.lineTo(0.06, 0); foot.bezierCurveTo(0.06, 0.035, 0.1, 0.03, 0.12, 0.075); foot.lineTo(0, 0.075); foot.closePath();
  // the hands, pierced: `l` long, the loop's middle at `at`
  const hand = (l, at, r, w) => {
    const s = new THREE.Shape();
    s.moveTo(-w, -0.02); s.lineTo(w, -0.02); s.lineTo(w * 0.8, at - r);
    s.bezierCurveTo(r * 1.5, at - r * 0.7, r * 1.4, at + r * 0.6, w * 0.7, at + r * 1.25);
    s.lineTo(0, l); s.lineTo(-w * 0.7, at + r * 1.25);
    s.bezierCurveTo(-r * 1.4, at + r * 0.6, -r * 1.5, at - r * 0.7, -w * 0.8, at - r); s.closePath();
    s.holes.push(new THREE.Path().absarc(0, at, r * 0.62, 0, Math.PI * 2, true));
    return extrude(s, 0.0016);
  };
  const column = turnedGrain(lathe([[0, 0], [0.019, 0], [0.019, 0.012], [0.014, 0.02], [0.0125, 0.03], [0.0145, 0.16], [0.012, 0.47], [0.014, 0.48], [0.018, 0.49], [0.018, 0.505], [0, 0.505]]), 0.09, 0.5);
  return {
    front: grain(extrude(front, 0.018, 0.002)), sight: extrude(sight, 0.004, 0.0012),
    necks: [1, -1].map((s) => { const g = extrude(neck, 0.03, 0.004); if (s < 0) { g.rotateY(Math.PI); g.translate(0, 0, 0.03); } return grain(g); }),
    door: grain(extrude(door, 0.016, 0.003)),
    feet: [1, -1].map((s) => { const g = extrude(foot, 0.03, 0.002); if (s < 0) { g.rotateY(Math.PI); g.translate(0, 0, 0.03); } return grain(g); }),
    glazed: new THREE.ShapeGeometry(arched(new THREE.Shape(), h, ARCH), 28),
    hour: hand(0.098, 0.062, 0.0125, 0.0036), minute: hand(0.146, 0.1, 0.0085, 0.0028),
    column,
    cap: lathe([[0, 0], [0.02, 0], [0.021, 0.006], [0.0165, 0.011], [0.0165, 0.017], [0.02, 0.022], [0, 0.022]]),
    // a ball and a flame, on a small plinth
    finial: lathe([[0, 0], [0.018, 0], [0.018, 0.008], [0.008, 0.014], [0.0085, 0.022], [0.023, 0.036], [0.0265, 0.05], [0.022, 0.064], [0.009, 0.074], [0.011, 0.08], [0.0125, 0.092], [0.007, 0.112], [0, 0.135]]),
    rose: lathe([[0, 0.012], [0.006, 0.0115], [0.009, 0.007], [0.016, 0.009], [0.02, 0.004], [0.022, 0]], 24),
    bob: lathe([[0, 0.017], [0.012, 0.0165], [0.014, 0.0145], [0.034, 0.012], [0.05, 0.0065], [0.055, 0], [0.05, -0.0065], [0, -0.012]], 48),
    weight: lathe([[0, 0], [0.024, 0], [0.027, 0.004], [0.027, 0.17], [0.024, 0.176], [0.006, 0.18], [0.004, 0.2], [0, 0.2]]),
  };
})());

const face = () => getComputedStyle(document.documentElement).getPropertyValue("--font-display").trim() || "Georgia, serif";
function texture(w, h, draw) {
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return finish(t);
}
// how far through its month the moon is, 0 to 1 (new at 0), counted from the new moon of 6 January 2000
const moonAge = () => { const d = (Date.now() / 864e5 - 10962.76) / 29.530589; return d - Math.floor(d); };

// the dial plate: gilt brass, a silvered ring for the hours and one for the minutes, leaf scrolls in the corners, and the
// moon's sky in the arch between its two humps
const PX = 1024, TALL = Math.round(PX * (0.5 + 0.5 + ARCH / DIAL.w));
function dialPlate() {
  return texture(PX, TALL, (g, W, H) => {
    const u = W / DIAL.w, cx = W / 2, cy = H - W / 2, gold = "#6d4c1c";
    const plate = g.createLinearGradient(0, 0, W, H);
    [["#d2a658", 0], ["#b98a3f", 0.4], ["#cfa255", 0.65], ["#a87a34", 1]].forEach(([c, k]) => plate.addColorStop(k, c));
    g.fillStyle = plate;
    g.fillRect(0, 0, W, H);
    // the arch: night, stars, and the moon where it is tonight; the humps hide it at the new moon
    const ax = cx, ay = H - W, R = ARCH * u * 0.93, age = moonAge();
    g.save();
    g.beginPath(); g.arc(ax, ay, R, Math.PI, 0); g.closePath(); g.clip();
    const sky = g.createLinearGradient(0, ay - R, 0, ay);
    sky.addColorStop(0, "#101c3e"); sky.addColorStop(1, "#28406e");
    g.fillStyle = sky; g.fillRect(ax - R, ay - R, 2 * R, R);
    g.fillStyle = "#e9cf8c";
    for (let k = 0; k < 46; k++) { const q = Math.sin(k * 91.7) * 4375.5, p = Math.sin(k * 37.3) * 9172.1; g.beginPath(); g.arc(ax + ((q - Math.floor(q)) * 2 - 1) * R, ay - (p - Math.floor(p)) * R, 1.4 + (k % 4), 0, 7); g.fill(); }
    const a = Math.PI * (1 - age), mx = ax + Math.cos(a) * R * 0.62, my = ay - Math.sin(a) * R * 0.58, mr = R * 0.27;
    const lit = g.createRadialGradient(mx - mr * 0.3, my - mr * 0.3, mr * 0.1, mx, my, mr);
    lit.addColorStop(0, "#fff4d0"); lit.addColorStop(1, "#d9b566");
    g.fillStyle = lit; g.beginPath(); g.arc(mx, my, mr, 0, 7); g.fill();
    // its face, as the old painters gave it
    g.strokeStyle = g.fillStyle = "#8a6428"; g.lineWidth = 3; g.lineCap = "round";
    for (const s of [-1, 1]) { g.beginPath(); g.arc(mx + s * mr * 0.34, my - mr * 0.12, mr * 0.09, 0, 7); g.fill(); g.beginPath(); g.arc(mx + s * mr * 0.34, my - mr * 0.12, mr * 0.23, Math.PI * 1.2, Math.PI * 1.8); g.stroke(); }
    g.beginPath(); g.moveTo(mx, my - mr * 0.05); g.lineTo(mx - mr * 0.09, my + mr * 0.22); g.lineTo(mx + mr * 0.06, my + mr * 0.23); g.stroke();
    g.beginPath(); g.arc(mx, my + mr * 0.27, mr * 0.28, Math.PI * 0.18, Math.PI * 0.82); g.stroke();
    for (const s of [-1, 1]) { g.fillStyle = plate; g.beginPath(); g.arc(ax + s * R * 0.7, ay, R * 0.3, Math.PI, 0); g.fill(); g.strokeStyle = gold; g.lineWidth = 4; g.stroke(); }
    g.restore();
    g.strokeStyle = gold; g.lineWidth = 6;
    g.beginPath(); g.arc(ax, ay, R, Math.PI, 0); g.closePath(); g.stroke();
    // the corners: a leaf scroll each, engraved
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
      g.save();
      g.translate(cx + sx * W * 0.418, cy + sy * W * 0.418); g.scale(-sx, -sy);
      g.strokeStyle = gold; g.lineWidth = 7; g.lineCap = "round";
      for (const flip of [0, 1]) {
        g.save(); if (flip) g.transform(0, 1, 1, 0, 0, 0);
        g.beginPath(); g.moveTo(-34, -34); g.bezierCurveTo(30, -46, 96, -40, 118, -14); g.bezierCurveTo(128, 8, 98, 18, 90, 0); g.stroke();
        for (const [x, y, r] of [[22, -30, 0.5], [54, -30, 0.7], [84, -28, 0.9]]) { g.fillStyle = gold; g.beginPath(); g.ellipse(x, y, 15, 5.5, r, 0, 7); g.fill(); }
        g.restore();
      }
      g.beginPath(); g.arc(2, 2, 13, 0, 7); g.fill();
      g.restore();
    }
    // the silvered chapter ring, and the matted middle
    const r1 = W * 0.478, r0 = W * 0.3;
    const silver = g.createLinearGradient(0, cy - r1, W, cy + r1);
    silver.addColorStop(0, "#f4efe2"); silver.addColorStop(0.5, "#e2dac6"); silver.addColorStop(1, "#efe8d7");
    g.fillStyle = silver; g.beginPath(); g.arc(cx, cy, r1, 0, Math.PI * 2); g.moveTo(cx + r0, cy); g.arc(cx, cy, r0, 0, Math.PI * 2, true); g.fill();
    g.strokeStyle = gold; g.lineWidth = 5;
    for (const r of [r1, r0]) { g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke(); }
    g.strokeStyle = g.fillStyle = "#1b1713"; g.lineWidth = 2.5;
    for (const r of [W * 0.452, W * 0.432]) { g.beginPath(); g.arc(cx, cy, r, 0, 7); g.stroke(); }
    for (let k = 0; k < 60; k++) { const t = (k / 60) * Math.PI * 2; g.lineWidth = k % 5 ? 3 : 8; g.beginPath(); g.moveTo(cx + Math.sin(t) * W * 0.432, cy - Math.cos(t) * W * 0.432); g.lineTo(cx + Math.sin(t) * W * 0.452, cy - Math.cos(t) * W * 0.452); g.stroke(); }
    g.textAlign = "center"; g.textBaseline = "middle";
    // the numerals stand on the centre, all the way round
    g.font = `400 104px ${face()}`;
    ["XII", "I", "II", "III", "IIII", "V", "VI", "VII", "VIII", "IX", "X", "XI"].forEach((n, k) => {
      g.save(); g.translate(cx, cy); g.rotate((k / 12) * Math.PI * 2);
      g.fillText(n, 0, -W * 0.366); g.lineWidth = 2; g.strokeText(n, 0, -W * 0.366); g.restore();
    });
    // the maker's name, engraved on the middle
    g.fillStyle = "#4d3411";
    g.font = `italic 400 50px ${face()}`;
    g.fillText("Eddy Lim", cx, cy + W * 0.135);
    g.font = `400 30px ${face()}`;
    g.fillText("KUALA LUMPUR", cx, cy + W * 0.185);
  });
}

const Block = ({ s, m, r, ...p }) => <mesh geometry={block(s, r)} material={m} {...p} />;

// `brass`: the room's own
export default function Longcase({ brass, reduced = false, ...at }) {
  const g = useMemo(() => shapes(), []);
  const dial = useMemo(() => {
    const map = dialPlate(), plate = new THREE.ShapeGeometry(arched(new THREE.Shape(), DIAL.w / 2, ARCH), 28), p = plate.attributes.position, uv = plate.attributes.uv;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / DIAL.w + 0.5, (p.getY(i) + DIAL.w / 2) / (DIAL.w + ARCH));
    return { plate, m: new THREE.MeshStandardMaterial({ map, roughness: 0.42, metalness: 0.15 }) };
  }, []);
  const hour = useRef(), minute = useRef(), pendulum = useRef(), last = useRef(0);
  useFrame(() => {
    const here = getCentre().here === "desk", now = Date.now();
    // a seconds pendulum: it is at the middle, and the clock ticks, on every second
    if (here && !reduced) pendulum.current.rotation.z = SWING * Math.sin((now / 1000) * Math.PI);
    const s = Math.floor(now / 1000);
    if (s === last.current) return;
    last.current = s;
    if (here && SFX.ready) SFX.play("clock", { tock: s % 2 === 1 });
    const d = new Date(now), min = d.getMinutes() + d.getSeconds() / 60;
    minute.current.rotation.z = -(min / 60) * Math.PI * 2;
    hour.current.rotation.z = -(((d.getHours() % 12) + min / 60) / 12) * Math.PI * 2;
  });
  const T = TRUNK, th = T.y1 - T.y0, ty = (T.y0 + T.y1) / 2;
  return (
    <group {...at}>
      {/* the base, on its feet: a panel of burr in a bead */}
      {g.feet.map((f, k) => <mesh key={k} geometry={f} material={walnut} position={[k ? 0.27 : -0.27, 0, 0.25]} />)}
      {[-1, 1].map((s) => <Block key={s} s={[0.03, 0.075, 0.2]} m={walnut} position={[s * 0.255, 0.0375, 0.12]} />)}
      <Block s={[0.56, 0.035, 0.29]} m={walnut} r={0.01} position={[0, 0.09, 0.145]} />
      <Block s={[0.5, 0.42, 0.25]} m={walnut} position={[0, 0.315, 0.125]} />
      <Block s={[0.4, 0.32, 0.016]} m={walnut} r={0.006} position={[0, 0.315, 0.252]} />
      <Block s={[0.365, 0.285, 0.016]} m={burr} r={0.006} position={[0, 0.315, 0.257]} />
      {/* the mouldings that step in to the trunk */}
      {[[0.54, 0.02, 0.27, 0.535], [0.5, 0.025, 0.25, 0.5575], [0.45, 0.03, 0.235, 0.585], [0.41, 0.03, 0.222, 0.615]].map(([w, h, d, y]) => <Block key={y} s={[w, h, d]} m={walnut} r={0.008} position={[0, y, d / 2]} />)}
      {/* the trunk, hollow: back, sides, the front's two stiles and rails, and its door */}
      <mesh material={dark} position={[0, ty, 0.012]}><boxGeometry args={[T.w - 0.03, th, 0.01]} /></mesh>
      {[-1, 1].map((s) => (
        <group key={s}>
          <Block s={[0.02, th, T.d]} m={walnut} position={[s * (T.w / 2 - 0.01), ty, T.d / 2]} />
          <mesh material={dark} position={[s * (T.w / 2 - 0.022), ty, T.d / 2 - 0.004]}><boxGeometry args={[0.003, th, T.d - 0.012]} /></mesh>
          <Block s={[0.045, th, 0.018]} m={walnut} position={[s * (T.w / 2 - 0.0225), ty, T.d - 0.006]} />
          {/* a quarter column let into each corner, brass at its head and foot */}
          <mesh geometry={g.column} material={burr} position={[s * (T.w / 2 - 0.012), T.y0 + 0.04, T.d - 0.002]} scale={[0.9, (th - 0.08) / 0.505, 0.9]} />
          {[T.y0 + 0.02, T.y1 - 0.042].map((y) => <mesh key={y} geometry={g.cap} material={brass} position={[s * (T.w / 2 - 0.012), y, T.d - 0.002]} />)}
        </group>
      ))}
      {[T.y0 + 0.02, T.y1 - 0.02].map((y) => <Block key={y} s={[T.w - 0.04, 0.045, 0.018]} m={walnut} position={[0, y, T.d - 0.006]} />)}
      <mesh geometry={g.door} material={burr} position={[0, T.y0 + 0.04, T.d - 0.002]} />
      <mesh geometry={KEYHOLE} material={brass} position={[0.133, 1.08, T.d + 0.019]} rotation-x={Math.PI / 2} />
      {/* what is behind the glass: two weights on their lines, and the pendulum */}
      {[[-0.07, 1.12], [0.07, 0.98]].map(([x, y]) => (
        <group key={x} position={[x, y, 0.075]}>
          <mesh geometry={g.weight} material={bright} />
          <mesh material={bright} position-y={(PIVOT - y + 0.2) / 2}><cylinderGeometry args={[0.0012, 0.0012, PIVOT - y - 0.2, 6]} /></mesh>
        </group>
      ))}
      <group ref={pendulum} userData={LIVE} position={[0, PIVOT, 0.14]}>
        <mesh material={bright} position-y={-ROD / 2}><boxGeometry args={[0.007, ROD, 0.003]} /></mesh>
        <mesh geometry={g.bob} material={bright} position-y={-ROD} rotation-x={Math.PI / 2} />
        <mesh material={bright} position-y={-ROD - 0.066}><cylinderGeometry args={[0.005, 0.005, 0.02, 12]} /></mesh>
      </group>
      <mesh material={glass} userData={LIVE} position={[0, T.y0 + 0.47, T.d + 0.004]} raycast={() => null}><planeGeometry args={[0.236, 0.8]} /></mesh>
      {/* the mouldings that step out to the hood */}
      {[[0.41, 0.03, 0.225, 1.585], [0.46, 0.025, 0.25, 1.6125], [0.52, 0.03, 0.282, 1.64]].map(([w, h, d, y]) => <Block key={y} s={[w, h, d]} m={walnut} r={0.008} position={[0, y, d / 2]} />)}
      {/* the hood: its box, the dial, the front with the opening cut in it, the glass, a column at each corner */}
      <Block s={[0.43, 0.555, 0.225]} m={walnut} position={[0, 1.9325, 0.1125]} />
      <group position={[0, DIAL.y, DIAL.z]}>
        <mesh geometry={dial.plate} material={dial.m} />
        <mesh geometry={g.front} material={burr} position-z={0.004} />
        <mesh geometry={g.sight} material={brass} position-z={0.022} />
        <group ref={hour} userData={LIVE} position-z={0.005}><mesh geometry={g.hour} material={steel} /></group>
        <group ref={minute} userData={LIVE} position-z={0.0085}><mesh geometry={g.minute} material={steel} /></group>
        <mesh geometry={KEYHOLE} material={brass} position-z={0.009} rotation-x={Math.PI / 2} />
        <mesh geometry={g.glazed} material={glass} userData={LIVE} position-z={0.021} raycast={() => null} />
      </group>
      {[-1, 1].map((s) => (
        <group key={s} position={[s * 0.235, 1.6625, 0.255]}>
          <mesh geometry={g.column} material={walnut} position-y={0.02} />
          <mesh geometry={g.cap} material={brass} />
          <mesh geometry={g.cap} material={brass} position-y={0.522} />
        </group>
      ))}
      {/* the cornice, the swan necks with a brass rose in each scroll, three finials */}
      {[[0.53, 0.025, 0.285, 2.2175], [0.56, 0.02, 0.3, 2.24], [0.6, 0.025, 0.32, 2.2625]].map(([w, h, d, y]) => <Block key={y} s={[w, h, d]} m={walnut} r={0.008} position={[0, y, d / 2]} />)}
      {g.necks.map((n, k) => <mesh key={k} geometry={n} material={walnut} position={[0, 2.275, 0.262]} />)}
      <Block s={[0.52, 0.05, 0.24]} m={walnut} position={[0, 2.3, 0.13]} />
      {[-1, 1].map((s) => <mesh key={s} geometry={g.rose} material={brass} position={[s * 0.072, 2.41, 0.296]} rotation-x={Math.PI / 2} />)}
      <Block s={[0.05, 0.13, 0.045]} m={burr} position={[0, 2.34, 0.275]} />
      <mesh geometry={g.finial} material={brass} position={[0, 2.405, 0.275]} />
      {[-1, 1].map((s) => (
        <group key={s} position={[s * 0.262, 2.275, 0.272]}>
          <Block s={[0.045, 0.055, 0.045]} m={walnut} position-y={0.0275} />
          <mesh geometry={g.finial} material={brass} position-y={0.055} scale={0.85} />
        </group>
      ))}
    </group>
  );
}
const KEYHOLE = lathe([[0, 0.004], [0.004, 0.0035], [0.009, 0.0015], [0.01, 0]], 20);
