"use client";

// What the music comes out of: a horn gramophone on the reception counter, and two table radios of about 1950, on a
// stand in the study and on a plinth in the museum. Where they stand is in lib/centre/heard.js, which is what you hear.
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { LIVE } from "@/lib/centre/bake";
import { PLAYERS } from "@/lib/centre/heard";
import { isOn } from "@/lib/centre/music";
import { getCentre } from "@/lib/centre/store";
import { block, timber, turnedGrain } from "@/lib/centre/timber";
import { worn } from "@/lib/centre/worn";

const std = (color, roughness, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
const M = {
  walnut: timber("#8fa58c", 0.34, 0.14),
  burr: timber("#7c7f66", 0.3, 0.16),
  dark: timber("#4c4a3c", 0.4, 0.08),
  brass: worn(std("#c0954c", 0.22, { metalness: 0.95, side: THREE.DoubleSide }), { print: 0.12, scratch: 0.14, env: 0.8, glint: 0.6 }),
  felt: std("#23402f", 1),
  shellac: std("#0c0b0b", 0.28),
  plaster: std("#d8d4cb", 0.8),
};
const lathe = (pts, seg = 48) => new THREE.LatheGeometry(pts.map((p) => new THREE.Vector2(...p)), seg);
const tube = (pts, r, n = 40, seg = 14) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), n, r, seg);
const join = (...g) => mergeGeometries(g.map((q) => q.toNonIndexed()));
function paint(w, h, draw) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
const serif = () => getComputedStyle(document.documentElement).getPropertyValue("--font-display").trim() || "Georgia, serif";

// the horn: up from behind the case, over, and opening forward into nine petals
function horn() {
  const path = new THREE.CatmullRomCurve3([[0, 0.2, -0.2], [0, 0.31, -0.215], [0, 0.41, -0.17], [0, 0.465, -0.06], [0, 0.49, 0.07], [0, 0.51, 0.19]].map((p) => new THREE.Vector3(...p)));
  const N = 72, K = 108, pos = [], idx = [], X = new THREE.Vector3(1, 0, 0), T = new THREE.Vector3(), U = new THREE.Vector3(), P = new THREE.Vector3();
  for (let i = 0; i <= N; i++) {
    const t = i / N, r = 0.0125 + 0.026 * t + 0.2 * Math.pow(t, 4.2), petal = THREE.MathUtils.smoothstep(t, 0.5, 1);
    path.getPointAt(t, P);
    path.getTangentAt(t, T);
    U.crossVectors(T, X);
    for (let k = 0; k <= K; k++) {
      const a = (k / K) * Math.PI * 2, s = Math.abs(Math.cos(a * 4.5)), q = r * (1 + petal * 0.085 * (Math.pow(s, 0.45) - 0.75));
      const lip = petal * petal * 0.022 * (1 - Math.pow(s, 0.5)); // the edge dips between the petals
      pos.push(P.x + X.x * Math.cos(a) * q - T.x * lip, P.y + U.y * Math.sin(a) * q - T.y * lip, P.z + U.z * Math.sin(a) * q - T.z * lip);
      if (i < N && k < K) { const v = i * (K + 1) + k; idx.push(v, v + 1, v + K + 1, v + 1, v + K + 2, v + K + 1); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
function label() {
  return paint(512, 512, (g) => {
    g.fillStyle = "#0b0a0a";
    g.fillRect(0, 0, 512, 512);
    for (let r = 92; r < 250; r += 2.4) { g.strokeStyle = `rgba(255,245,230,${0.035 + 0.04 * Math.abs(Math.sin(r * 1.7))})`; g.lineWidth = 1; g.beginPath(); g.arc(256, 256, r, 0, 7); g.stroke(); }
    g.fillStyle = "#7d1f1a";
    g.beginPath(); g.arc(256, 256, 84, 0, 7); g.fill();
    g.strokeStyle = g.fillStyle = "#e2b765";
    g.lineWidth = 2;
    g.beginPath(); g.arc(256, 256, 77, 0, 7); g.stroke();
    g.textAlign = "center";
    g.font = "600 27px 'Songti SC', 'Noto Serif SC', serif";
    g.fillText("灯下的上海", 256, 226);
    g.font = `400 17px ${serif()}`;
    g.fillText("The Eddy Lim Centre", 256, 306);
    g.fillStyle = "#0b0a0a";
    g.beginPath(); g.arc(256, 256, 7, 0, 7); g.fill();
  });
}
export function Gramophone({ ry = -0.32 }) {
  const disc = useRef(), arm = useRef(), speed = useRef(0), over = useRef(0);
  const g = useMemo(() => ({
    horn: horn(),
    brass: join(
      tube([[0, 0.1, -0.2], [0, 0.155, -0.2], [0, 0.21, -0.2]], 0.017),
      lathe([[0.02, 0.196], [0.024, 0.2], [0.024, 0.212], [0.018, 0.216]], 28).translate(0, 0, -0.2),
      new THREE.BoxGeometry(0.05, 0.07, 0.016).translate(0, 0.1, -0.192),
      tube([[0.183, 0.07, 0.03], [0.225, 0.07, 0.03], [0.232, 0.066, 0.03], [0.234, 0.02, 0.03], [0.234, 0.0, 0.03]], 0.0045, 40, 10), // the crank
      lathe([[0.012, 0], [0.014, 0.003], [0.008, 0.007]], 24).rotateZ(-Math.PI / 2).translate(0.183, 0.07, 0.03),
      lathe([[0.006, 0], [0.006, 0.012], [0.003, 0.016], [0, 0.016]], 20).translate(0, 0.166, 0.01), // the spindle
      ...[-1, 1].flatMap((x) => [-1, 1].map((z) => lathe([[0, 0], [0.014, 0], [0.018, 0.006], [0.012, 0.016]], 20).translate(x * 0.155, 0, z * 0.155))),
    ),
    grip: lathe([[0, 0], [0.008, 0.003], [0.011, 0.02], [0.008, 0.044], [0, 0.047]], 20).rotateZ(-Math.PI / 2).translate(0.232, 0.002, 0.03),
    // the arm, about its pivot: out over the record, and the sound box hung at its end
    arm: join(tube([[0, 0.03, 0], [0, 0.034, 0.05], [0, 0.028, 0.115], [0, 0.012, 0.15]], 0.0065), new THREE.CylinderGeometry(0.0225, 0.0225, 0.012, 28).rotateZ(Math.PI / 2).translate(0.007, 0.004, 0.155), new THREE.CylinderGeometry(0.0008, 0.0008, 0.018, 6).translate(0.008, -0.022, 0.158)),
    label: new THREE.MeshStandardMaterial({ map: label(), roughness: 0.3 }),
  }), []);
  useFrame((_, dt) => {
    if (getCentre().here !== "desk") return;
    const on = isOn("desk"), k = 1 - Math.exp(-dt / 0.7);
    speed.current += ((on ? 1 : 0) - speed.current) * k;
    over.current += ((on ? 1 : 0) - over.current) * k;
    disc.current.rotation.y -= speed.current * dt * 8.17; // 78 turns a minute
    arm.current.rotation.y = 0.62 - over.current * 0.34;
  });
  return (
    <group position={[PLAYERS.desk.at[0], 1.09, PLAYERS.desk.at[2]]} rotation-y={ry}>
      <mesh geometry={block([0.4, 0.024, 0.4], 0.006)} material={M.walnut} position-y={0.026} />
      <mesh geometry={block([0.36, 0.1, 0.36], 0.004)} material={M.burr} position-y={0.086} />
      <mesh geometry={block([0.385, 0.018, 0.385], 0.007)} material={M.walnut} position-y={0.143} />
      <mesh geometry={g.brass} material={M.brass} />
      <mesh geometry={g.grip} material={M.dark} />
      <mesh geometry={g.horn} material={M.brass} />
      <mesh material={M.felt} position={[0, 0.158, 0.01]}><cylinderGeometry args={[0.148, 0.148, 0.01, 64]} /></mesh>
      <group ref={disc} userData={LIVE} position={[0, 0.1655, 0.01]}>
        <mesh material={M.shellac}><cylinderGeometry args={[0.145, 0.145, 0.003, 72]} /></mesh>
        <mesh material={g.label} position-y={0.0017} rotation-x={-Math.PI / 2}><circleGeometry args={[0.1445, 72]} /></mesh>
      </group>
      <group ref={arm} userData={LIVE} position={[0, 0.19, -0.19]}><mesh geometry={g.arm} material={M.brass} /></group>
    </group>
  );
}

function face() {
  return paint(1024, 640, (g, w, h) => {
    // woven cloth over the speaker
    g.fillStyle = "#6d5532";
    g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 5) for (let x = (y / 5) % 2 ? 0 : 5; x < w; x += 10) { g.fillStyle = (x * 7 + y * 13) % 30 < 12 ? "rgba(230,196,130,0.5)" : "rgba(40,26,12,0.42)"; g.fillRect(x, y, 5, 5); }
  });
}
function dial() {
  return paint(1024, 200, (g, w, h) => {
    const c = g.createLinearGradient(0, 0, 0, h);
    c.addColorStop(0, "#ffdc9a");
    c.addColorStop(1, "#d98f35");
    g.fillStyle = c;
    g.fillRect(0, 0, w, h);
    g.fillStyle = "#3a1c08";
    for (let i = 0; i <= 60; i++) g.fillRect(50 + i * 15.4, i % 5 ? 92 : 78, i % 5 ? 2 : 4, i % 5 ? 20 : 34);
    g.textAlign = "center";
    g.font = `400 34px ${serif()}`;
    [550, 650, 800, 1000, 1200, 1400, 1600].forEach((n, i) => g.fillText(n, 60 + i * 150, 62));
    g.font = "600 34px 'Songti SC', 'Noto Serif SC', serif";
    ["上海", "香港", "广州", "台北", "吉隆坡", "新加坡"].forEach((n, i) => g.fillText(n, 120 + i * 157, 162));
    g.fillStyle = "#a3160f";
    g.fillRect(386, 14, 5, h - 28);
  });
}
// `room`: "studio" or "museum"; ry turns it to face the room
export function Radio({ room, ry = 0 }) {
  const lamp = useRef();
  const g = useMemo(() => {
    const d = dial(), pair = (q) => join(q.clone().translate(-0.135, 0.045, 0.082), q.clone().translate(0.135, 0.045, 0.082));
    return {
      cloth: new THREE.MeshStandardMaterial({ map: face(), roughness: 0.95 }),
      dial: new THREE.MeshStandardMaterial({ map: d, emissiveMap: d, emissive: "#ffffff", emissiveIntensity: 0.9, roughness: 0.3 }),
      bars: join(...[0, 1, 2, 3, 4].map((i) => new THREE.BoxGeometry(0.3, 0.004, 0.008).translate(0, 0.128 + i * 0.024, 0.083)), new THREE.BoxGeometry(0.31, 0.005, 0.01).translate(0, 0.106, 0.082), new THREE.BoxGeometry(0.31, 0.005, 0.01).translate(0, 0.24, 0.082)),
      ring: pair(lathe([[0, 0.004], [0.021, 0.004], [0.022, 0], [0, 0]], 32).rotateX(Math.PI / 2)),
      knob: pair(lathe([[0.018, 0], [0.0175, 0.014], [0.015, 0.018], [0, 0.0185]], 32).rotateX(Math.PI / 2)),
      foot: turnedGrain(lathe([[0, 0], [0.012, 0], [0.016, 0.01], [0, 0.012]], 20), 0.1, 0.012),
    };
  }, []);
  // its dial is lit while it plays
  useFrame((_, dt) => {
    const to = isOn(room) ? 0.9 : 0.04;
    lamp.current.material.emissiveIntensity += (to - lamp.current.material.emissiveIntensity) * (1 - Math.exp(-dt / 0.25));
  });
  const [x, y, z] = PLAYERS[room].at, top = y - 0.18;
  return (
    <group position={[x, 0.025, z]} rotation-y={ry}>
      {room === "studio" ? (
        <>
          <mesh geometry={block([0.46, 0.03, 0.34], 0.006)} material={M.dark} position-y={top - 0.015} />
          <mesh geometry={block([0.41, 0.06, 0.29], 0.004)} material={M.dark} position-y={top - 0.06} />
          <mesh geometry={block([0.4, 0.018, 0.28], 0.004)} material={M.dark} position-y={0.2} />
          {[-1, 1].flatMap((a) => [-1, 1].map((b) => <mesh key={`${a}${b}`} geometry={block([0.034, top - 0.03, 0.034], 0.004)} material={M.dark} position={[a * 0.187, (top - 0.03) / 2, b * 0.127]} />))}
        </>
      ) : (
        <mesh geometry={block([0.46, top, 0.3], 0.004)} material={M.plaster} position-y={top / 2} />
      )}
      <group position-y={top + 0.01}>
        <mesh geometry={block([0.38, 0.262, 0.16], 0.03)} material={M.burr} position-y={0.131} />
        <mesh geometry={block([0.392, 0.016, 0.172], 0.006)} material={M.walnut} position-y={0.008} />
        <mesh material={g.cloth} position={[0, 0.174, 0.0808]}><planeGeometry args={[0.3, 0.13]} /></mesh>
        <mesh ref={lamp} userData={LIVE} material={g.dial} position={[0, 0.056, 0.0812]}><planeGeometry args={[0.2, 0.04]} /></mesh>
        <mesh geometry={g.bars} material={M.brass} />
        <mesh geometry={g.ring} material={M.brass} />
        <mesh geometry={g.knob} material={M.dark} />
      </group>
    </group>
  );
}
