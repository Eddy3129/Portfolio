"use client";

// No. 03 · Give Protocol, as a water mill. Staked assets sit in a sealed reservoir whose level never falls
// (the principal is never spent); only the flow it lets out (the yield) runs down the millrace and turns the
// wheel. The mill turns that motion into coins, and a splitter flap sends three of every four to the
// campaign's jar and one to the staker's (the 75% share; Give Protocol offers 50, 75 or 100).
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { Part, MAT, brand, signTexture } from "./maquette";

const EMERALD = brand("#00c885", 0.18);
const WATER = new THREE.MeshStandardMaterial({ color: "#04a7ab", emissive: "#00c885", emissiveIntensity: 0.25, transparent: true, opacity: 0.72, roughness: 0.15 });
const GOLD = new THREE.MeshStandardMaterial({ color: "#d9b25a", metalness: 0.85, roughness: 0.28 });
const PATTERN = [1, 1, 1, 0]; // 1 = campaign, 0 = staker: three of every four coins
const WHEEL = { x: 0.16, y: 0.4, z: -0.2, r: 0.27 };
// the coin's path: out of the mill's chute, down to the flap, then into one jar
const CHUTE = [new THREE.Vector3(0.36, 0.32, 0.2), new THREE.Vector3(0.52, 0.22, 0.2)];
const JARS = { 1: new THREE.Vector3(0.6, 0.3, 0.34), 0: new THREE.Vector3(0.6, 0.24, 0.02) };
// one coin is the same volume in either jar; the staker's jar is smaller (0.07² × 0.18 against 0.10² × 0.24),
// so a coin raises it further
const PER_COIN = 0.06, PER_COIN_MINE = 0.06 / ((0.07 * 0.07 * 0.18) / (0.1 * 0.1 * 0.24));

// the flowing water: a strip whose ripple texture slides downstream
function flowTexture() {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const g = c.getContext("2d");
  g.fillStyle = "#04a7ab";
  g.fillRect(0, 0, 64, 64);
  g.strokeStyle = "rgba(230,255,248,0.55)";
  g.lineWidth = 2;
  for (let i = 0; i < 5; i++) {
    g.beginPath();
    g.moveTo(0, 6 + i * 13);
    g.bezierCurveTo(20, i * 13, 40, 12 + i * 13, 64, 6 + i * 13);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(4, 1);
  return t;
}

function Wheel({ spin }) {
  const spokes = 8, paddles = 16;
  return (
    <group position={[WHEEL.x, WHEEL.y, WHEEL.z]}>
      <group ref={spin}>
        {[-0.065, 0.065].map((z) => (
          <group key={z}>
            <Part position-z={z} material={MAT.wood}><torusGeometry args={[WHEEL.r, 0.012, 8, 48]} /></Part>
            <Part position-z={z} material={MAT.wood}><torusGeometry args={[WHEEL.r * 0.55, 0.008, 6, 32]} /></Part>
            {Array.from({ length: spokes }, (_, k) => (
              <Part key={k} position-z={z} rotation-z={(k / spokes) * Math.PI} material={MAT.wood}>
                <boxGeometry args={[WHEEL.r * 2, 0.014, 0.012]} />
              </Part>
            ))}
          </group>
        ))}
        {Array.from({ length: paddles }, (_, k) => {
          const a = (k / paddles) * Math.PI * 2;
          return (
            <Part key={k} position={[Math.cos(a) * WHEEL.r, Math.sin(a) * WHEEL.r, 0]} rotation-z={a} material={MAT.wood}>
              <boxGeometry args={[0.09, 0.012, 0.15]} />
            </Part>
          );
        })}
        <Part rotation-x={Math.PI / 2} material={MAT.brass}><cylinderGeometry args={[0.035, 0.035, 0.17, 20]} /></Part>
      </group>
      {/* axle into the mill house */}
      <Part rotation-x={Math.PI / 2} position-z={0.22} material={MAT.brass} edges={false}><cylinderGeometry args={[0.012, 0.012, 0.45, 12]} /></Part>
      {/* bearing blocks on posts */}
      {[-0.12, 0.12].map((z) => (
        <group key={z} position-z={z}>
          <Part position-y={-0.2}><boxGeometry args={[0.04, 0.36, 0.04]} /></Part>
          <Part material={MAT.brass}><boxGeometry args={[0.06, 0.05, 0.05]} /></Part>
        </group>
      ))}
    </group>
  );
}

function MillHouse() {
  const roof = useMemo(() => {
    const s = new THREE.Shape();
    s.moveTo(-0.21, 0);
    s.lineTo(0, 0.17);
    s.lineTo(0.21, 0);
    s.lineTo(-0.21, 0);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.36, bevelEnabled: false });
    g.translate(0, 0, -0.18);
    return g;
  }, []);
  return (
    <group position={[0.16, 0.06, 0.2]}>
      <Part position-y={0.15}><boxGeometry args={[0.36, 0.3, 0.32]} /></Part>
      <Part position-y={0.3} geometry={roof} material={MAT.shade} />
      <Part position={[0.1, 0.42, -0.06]}><boxGeometry args={[0.05, 0.12, 0.05]} /></Part>
      {/* door and windows */}
      <Part position={[-0.181, 0.08, 0.06]} material={MAT.dark} edges={false}><boxGeometry args={[0.004, 0.13, 0.07]} /></Part>
      {[-0.07, 0.07].map((z) => (
        <Part key={z} position={[0.181, 0.19, z]} material={MAT.dark} edges={false}><boxGeometry args={[0.004, 0.06, 0.05]} /></Part>
      ))}
    </group>
  );
}

function Jar({ x, z, r, h, fill, label }) {
  const level = useRef();
  const sign = useMemo(() => signTexture(label, { w: 512, h: 200, font: "600 52px ui-monospace, Menlo, monospace" }), [label]);
  useFrame(() => {
    const f = Math.max(0.02, fill.current);
    level.current.scale.y = f;
    level.current.position.y = 0.075 + (h - 0.03) * f * 0.5;
  });
  return (
    <group position={[x, 0, z]}>
      <Part position-y={0.07} material={MAT.shade}><cylinderGeometry args={[r + 0.02, r + 0.03, 0.02, 32]} /></Part>
      <mesh ref={level} material={GOLD} position-y={0.08}><cylinderGeometry args={[r - 0.012, r - 0.012, h - 0.03, 32]} /></mesh>
      <Part position-y={0.06 + h / 2} material={MAT.glass} threshold={60}><cylinderGeometry args={[r, r, h, 40, 1, true]} /></Part>
      <Part position-y={0.065 + h} material={MAT.brass}><torusGeometry args={[r, 0.008, 8, 40]} /></Part>
      <mesh position={[0, 0.045, r + 0.04]} rotation-x={-0.5}>
        <planeGeometry args={[r * 2.2, r * 0.86]} />
        <meshStandardMaterial map={sign} roughness={0.6} />
      </mesh>
    </group>
  );
}

export default function GiveProtocolMill({ running = true }) {
  const spin = useRef(), flow = useRef(), flap = useRef(), coin = useRef();
  const camp = useRef(0.35), mine = useRef(0.35);
  const clock = useRef({ t: 0, n: 0 });
  const water = useMemo(() => flowTexture(), []);
  const flowMat = useMemo(() => new THREE.MeshStandardMaterial({ map: water, emissive: "#00c885", emissiveIntensity: 0.18, roughness: 0.2 }), [water]);

  useFrame((_, dt) => {
    const speed = running ? 1 : 0.35;
    const c = clock.current;
    c.t += dt * speed;
    spin.current.rotation.z -= dt * speed * 1.4; // the stream turns the wheel
    if (flow.current) flow.current.material.map.offset.x -= dt * speed * 0.6;
    // one coin every 1.2 s: down the chute (0.5 s), the flap set by the pattern, then the drop (0.4 s)
    const period = 1.2, u = (c.t % period) / period, k = Math.floor(c.t / period);
    const to = PATTERN[k % PATTERN.length];
    flap.current.rotation.x += ((to ? 0.55 : -0.55) - flap.current.rotation.x) * Math.min(1, dt * 10);
    if (u < 0.45) coin.current.position.lerpVectors(CHUTE[0], CHUTE[1], u / 0.45);
    else {
      const v = Math.min(1, (u - 0.45) / 0.35);
      coin.current.position.lerpVectors(CHUTE[1], JARS[to], v);
      coin.current.position.y += Math.sin(v * Math.PI) * 0.03; // a little arc as it drops off the flap
    }
    coin.current.visible = u < 0.82;
    coin.current.rotation.y += dt * 8;
    if (k !== c.n) {
      c.n = k;
      // the coin that just landed: the jars fill in proportion, and empty together when the campaign's is full
      const prev = PATTERN[(k - 1 + PATTERN.length) % PATTERN.length];
      if (prev) camp.current += PER_COIN;
      else mine.current += PER_COIN_MINE;
      if (camp.current > 1) { camp.current = 0.05; mine.current = 0.05; }
    }
  });

  return (
    <group>
      {/* the base board, with a painted green verge */}
      <Part position-y={0.03} material={MAT.wood}><boxGeometry args={[1.42, 0.06, 0.96]} /></Part>
      <Part position={[-0.22, 0.062, -0.2]} material={MAT.shade} edges={false}><boxGeometry args={[0.96, 0.004, 0.36]} /></Part>

      {/* the reservoir: the staked deposit, sealed, its level fixed */}
      <group position={[-0.52, 0.06, -0.2]}>
        <Part position-y={0.02} material={MAT.shade}><cylinderGeometry args={[0.2, 0.21, 0.04, 40]} /></Part>
        <mesh position-y={0.2} material={WATER}><cylinderGeometry args={[0.165, 0.165, 0.32, 40]} /></mesh>
        <Part position-y={0.21} material={MAT.glass} threshold={60}><cylinderGeometry args={[0.175, 0.175, 0.36, 40, 1, true]} /></Part>
        {[0.06, 0.36].map((y) => (
          <Part key={y} position-y={y} material={MAT.brass}><torusGeometry args={[0.178, 0.01, 8, 40]} /></Part>
        ))}
        <Part position-y={0.41} material={MAT.shade}><cylinderGeometry args={[0.185, 0.185, 0.03, 40]} /></Part>
        {/* the yield valve: a small spout and wheel on the tank's side */}
        <Part position={[0.2, 0.12, 0]} rotation-z={Math.PI / 2} material={MAT.brass}><cylinderGeometry args={[0.02, 0.02, 0.07, 16]} /></Part>
        <Part position={[0.2, 0.18, 0]} material={MAT.brass}><torusGeometry args={[0.03, 0.006, 6, 20]} /></Part>
      </group>

      {/* the millrace: walls, floor and the flowing emerald stream */}
      <group position={[-0.12, 0.06, -0.2]}>
        {[-0.09, 0.09].map((z) => (
          <Part key={z} position={[0, 0.05, z]} material={MAT.wood}><boxGeometry args={[0.52, 0.1, 0.02]} /></Part>
        ))}
        <Part position-y={0.005}><boxGeometry args={[0.52, 0.01, 0.18]} /></Part>
        <mesh ref={flow} position-y={0.07} rotation-x={-Math.PI / 2} material={flowMat}><planeGeometry args={[0.52, 0.16]} /></mesh>
      </group>
      <mesh position={[0.16, 0.1, -0.2]} material={WATER}><boxGeometry args={[0.36, 0.06, 0.16]} /></mesh>

      <Wheel spin={spin} />
      <MillHouse />

      {/* the yield chute and the splitter flap */}
      <Part position={[0.44, 0.27, 0.2]} rotation-z={-0.55}><boxGeometry args={[0.2, 0.012, 0.06]} /></Part>
      {[-0.03, 0.03].map((z) => (
        <Part key={z} position={[0.44, 0.285, 0.2 + z]} rotation-z={-0.55} material={MAT.shade}><boxGeometry args={[0.2, 0.03, 0.006]} /></Part>
      ))}
      <group position={[0.54, 0.2, 0.2]}>
        <Part position-y={-0.09}><boxGeometry args={[0.02, 0.2, 0.02]} /></Part>
        <group ref={flap}>
          <Part position-y={0.0} material={EMERALD}><boxGeometry args={[0.012, 0.012, 0.16]} /></Part>
        </group>
      </group>
      <mesh ref={coin} material={GOLD}><cylinderGeometry args={[0.024, 0.024, 0.008, 20]} /></mesh>

      {/* the two jars: the campaign's, larger, and the staker's */}
      <Jar x={0.6} z={0.34} r={0.1} h={0.24} fill={camp} label={["CAMPAIGN", "75%"]} />
      <Jar x={0.6} z={0.02} r={0.07} h={0.18} fill={mine} label={["YOU", "25%"]} />

      {/* fence posts and a little stair up to the mill door, for scale */}
      {Array.from({ length: 6 }, (_, k) => (
        <Part key={k} position={[-0.66 + k * 0.1, 0.1, 0.4]}><boxGeometry args={[0.014, 0.08, 0.014]} /></Part>
      ))}
      <Part position={[-0.41, 0.13, 0.4]}><boxGeometry args={[0.52, 0.008, 0.008]} /></Part>
      {[0, 1, 2].map((k) => (
        <Part key={k} position={[-0.05 - k * 0.03, 0.07 + k * 0.022, 0.26]}><boxGeometry args={[0.03, 0.022, 0.1]} /></Part>
      ))}
    </group>
  );
}
