"use client";

// No. 03 · Give Protocol, as a water mill in a green valley. Staked assets sit in a sealed reservoir whose level
// never falls (the principal is never spent); only the flow it lets out through the sluice (the yield) runs down the
// flume and turns the wheel. The wheel's axle drives a gear train inside the mill (a 20-cog pit wheel on a 9-cog
// pinion) whose two-lobed cam lifts a coin press, so the mill turns that flow into coins, and a splitter vane sends
// three of every four to the campaign's jar and one to the staker's (the 75% share; Give Protocol offers 50, 75 or
// 100, set on the splitter's lever). The jars' counters count the same coins the press strikes.
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { Part, MAT, PAL, mat, brand, signTexture, Mannequin, ss, bump } from "./maquette";

// ---- the model: the split, the jars, the gearing ----
const PATTERN = [1, 1, 1, 0]; // 1 = campaign, 0 = staker: three of every four coins
const SHARES = [50, 75, 100], SHARE = 75; // the donor's choice on the lever; PATTERN is that choice, coin by coin
const JAR = { camp: { r: 0.11, h: 0.22, x: 0.53, z: 0.25 }, you: { r: 0.077, h: 0.165, x: 0.575, z: -0.13 } };
// one coin is the same volume in either jar; the staker's jar is smaller (0.7 of the radius, 0.75 of the height),
// so a coin raises it further
const PER_COIN = 0.06, PER_COIN_MINE = 0.06 / ((JAR.you.r ** 2 * JAR.you.h) / (JAR.camp.r ** 2 * JAR.camp.h));
const COGS = { pit: 20, pinion: 9 }, RATIO = COGS.pit / COGS.pinion, LOBES = 2;
const COIN_S = 1.2; // a coin every 1.2 s at full pace
const OMEGA = (2 * Math.PI) / LOBES / RATIO / COIN_S; // the wheel's turn rate (rad/s) that strikes one coin per COIN_S
const CYCLE = 20; // coins per fill: 15 to the campaign (0.05 + 15 × 0.06 = 0.95), 5 to you; then both are paid out
const CAMP_AT = [0];
for (let k = 0; k < CYCLE; k++) CAMP_AT.push(CAMP_AT[k] + PATTERN[k % PATTERN.length]);
const MINT = 0.68, LAND = 0.95; // in coins: the stamp falls at 0.68 of each lobe; the coin lands 0.95 later
const STAGE = [0, 0.15, 0.42, 0.74]; // anvil → window → splitter → jar lip, then the drop (fractions of LAND)

// ---- the scene's geometry ----
const TOP = 0.06;
const WHEEL = { x: 0.1, y: 0.28, z: -0.34, r: 0.19 };
const H = { x0: -0.08, x1: 0.28, z0: -0.25, z1: 0.07, floor: 0.14, h: 0.32, deck: 0.28 }; // the mill house
const CX = (H.x0 + H.x1) / 2, CZ = (H.z0 + H.z1) / 2, HW = H.x1 - H.x0, HD = H.z1 - H.z0;
const PIT_R = 0.105, PIN_R = (PIT_R * COGS.pinion) / COGS.pit, LAY_Y = WHEEL.y + PIT_R + PIN_R + 0.008;
const TANK = { x: -0.52, z: -0.3, r: 0.13, level: 0.53 };
const POND = { x: -0.43, z: 0.28, rx: 0.2, rz: 0.14 };
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
const ANVIL = V3(0.16, 0.338, -0.02), EXIT = V3(0.3, 0.326, 0.0), SPLIT = V3(0.41, 0.316, 0.06);
const LIP = { 1: V3(0.49, 0.302, 0.188), 0: V3(0.548, 0.246, -0.1) };
const VANE = { 1: Math.atan2(LIP[1].x - SPLIT.x, LIP[1].z - SPLIT.z), 0: Math.atan2(LIP[0].x - SPLIT.x, LIP[0].z - SPLIT.z) };
const WALLS = [ // the mill's four walls, each pivoting at the floor; local +z is the outside
  { at: [CX, H.floor, H.z1], ry: 0, w: HW, door: true },
  { at: [CX, H.floor, H.z0], ry: Math.PI, w: HW },
  { at: [H.x1, H.floor, CZ], ry: Math.PI / 2, w: HD },
  { at: [H.x0, H.floor, CZ], ry: -Math.PI / 2, w: HD },
];
const WALK = [[0.1, 0.11], [0.07, 0.26], [-0.02, 0.44]]; // the path from the mill door to the lane
const WALK_LEN = Math.hypot(0.03, 0.15) + Math.hypot(0.09, 0.18);
const WN = new THREE.Vector3(), WP = new THREE.Vector3(), WD = new THREE.Vector3(); // scratch
const UP = new THREE.Vector3(0, 1, 0);
const FONT = (px) => `700 ${px}px ui-monospace, Menlo, monospace`;

// ---- materials ----
const EMERALD = brand("#00c885", 0.2);
const FOREST = mat("#053b2c", 0.6);
const APPGREEN = mat("#439370", 0.7);
const WATER = new THREE.MeshStandardMaterial({ color: "#04a7ab", emissive: "#00c885", emissiveIntensity: 0.22, transparent: true, opacity: 0.78, roughness: 0.12 });
const GOLD = new THREE.MeshStandardMaterial({ color: "#e0b85a", metalness: 0.85, roughness: 0.28 });
const BLANK = new THREE.MeshStandardMaterial({ color: "#a89272", metalness: 0.6, roughness: 0.45 });
const SMOKE = new THREE.MeshStandardMaterial({ color: "#e8e4dc", transparent: true, opacity: 0.4, roughness: 1, depthWrite: false });
const IRON = mat("#3a3634", 0.6);
const JAR_GLASS = new THREE.MeshStandardMaterial({ color: "#e6fbf3", transparent: true, opacity: 0.3, roughness: 0.05, metalness: 0.2, depthWrite: false, side: THREE.DoubleSide });
const BARK = mat("#6b4a33");
const SACK = mat("#d8c59a", 0.95);
const SAND = mat("#dcc89c", 0.95);
const MUD = mat("#7d6a4f", 0.95);

// a seeded random, so the painted textures come out the same on every render
const seeded = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;

// ---- painted surfaces ----
function canvasTex(w, h, paint, repeat) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  paint(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...repeat);
  }
  return t;
}
function stones(g, x0, y0, w, h, rnd, row = 16) {
  g.fillStyle = "#8d867a";
  g.fillRect(x0, y0, w, h);
  const cols = ["#c9c0b0", "#b8ae9c", "#d6cdbb", "#a99f8d", "#c4b08c"];
  for (let y = y0, r = 0; y < y0 + h; y += row, r++) {
    for (let x = x0 - (r % 2) * 12; x < x0 + w; ) {
      const bw = 18 + rnd() * 18;
      g.fillStyle = cols[Math.floor(rnd() * cols.length)];
      g.beginPath();
      g.roundRect(x + 1.5, y + 1.5, bw - 3, row - 3, 3);
      g.fill();
      x += bw;
    }
  }
}
// the mill's walls: a stone footing, cream plaster in an oak frame, two small-paned windows
function millFace() {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = "#efe6d2";
    g.fillRect(0, 0, w, h);
    stones(g, 0, h * 0.7, w, h * 0.3, seeded(7));
    g.fillStyle = "#7a5a3c";
    g.fillRect(0, h * 0.68, w, 9); // sill beam
    g.fillRect(0, 0, w, 8); // wall plate
    [6, w / 2 - 5, w - 16].forEach((x) => g.fillRect(x, 0, 10, h * 0.7));
    g.lineWidth = 8;
    g.strokeStyle = "#7a5a3c";
    g.beginPath();
    g.moveTo(16, h * 0.68);
    g.lineTo(46, 8);
    g.moveTo(w - 16, h * 0.68);
    g.lineTo(w - 46, 8);
    g.stroke();
    [0.22, 0.78].forEach((u) => {
      const x = u * w - 20, y = h * 0.18;
      g.fillStyle = "#f7f2e6";
      g.fillRect(x - 5, y - 5, 50, 92);
      g.fillStyle = "#3f5f6b";
      g.fillRect(x, y, 40, 82);
      g.fillStyle = "#f7f2e6";
      g.fillRect(x + 18, y, 4, 82);
      g.fillRect(x, y + 26, 40, 3);
      g.fillRect(x, y + 54, 40, 3);
      g.fillStyle = "rgba(255,255,255,0.25)";
      g.fillRect(x + 3, y + 3, 12, 20);
    });
  });
}

// the jar's readout: what it is, how many coins are in it, its share
function drawJar(t, title, n, pct) {
  const g = t.image.getContext("2d"), w = t.image.width, h = t.image.height;
  g.fillStyle = "#053b2c";
  g.fillRect(0, 0, w, h);
  g.strokeStyle = "#00c885";
  g.lineWidth = 8;
  g.strokeRect(10, 10, w - 20, h - 20);
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillStyle = "#effdf9";
  g.font = FONT(62);
  g.fillText(title, w / 2, 62);
  g.fillStyle = "#00c885";
  g.font = FONT(92);
  g.fillText(`${n} ${n === 1 ? "COIN" : "COINS"}`, w / 2, 148);
  g.fillStyle = "#8fe3c4";
  g.font = FONT(38);
  g.fillText(pct, w / 2, 216);
  t.needsUpdate = true;
}

// ---- parts ----
// a straight member from a to b (its long side along the line, its top kept up)
function placed(a, b) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b);
  return {
    position: A.clone().add(B).multiplyScalar(0.5),
    quaternion: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(B, A, UP)),
    len: A.distanceTo(B),
  };
}
function Beam({ a, b, w = 0.01, d = 0.01, material = MAT.wood, edges = true }) {
  const p = placed(a, b);
  return <Part position={p.position} quaternion={p.quaternion} material={material} edges={edges}><boxGeometry args={[w, d, p.len]} /></Part>;
}
// an open trough from a to b (the coin chutes, the flume); `children` lie along its floor
function Trough({ a, b, w, side = 0.016, material = MAT.wood, children }) {
  const p = placed(a, b);
  return (
    <group position={p.position} quaternion={p.quaternion}>
      <Part material={material}><boxGeometry args={[w, 0.004, p.len]} /></Part>
      {[-1, 1].map((s) => (
        <Part key={s} position={[(s * w) / 2, side / 2, 0]} material={material}><boxGeometry args={[0.004, side, p.len]} /></Part>
      ))}
      {children?.(p.len)}
    </group>
  );
}
// a sheet of flowing water `len` long, flowing towards its local −x; yaw turns that to the stream's direction
function Flow({ len, w, yaw = 0, material, position, flowRef }) {
  return (
    <group position={position} rotation-y={yaw}>
      <mesh ref={flowRef} rotation-x={-Math.PI / 2} material={material}><planeGeometry args={[len, w]} /></mesh>
    </group>
  );
}

function Tree({ x, z, s = 1, y = TOP }) {
  return (
    <group position={[x, y, z]} scale={s}>
      <Part position-y={0.04} material={BARK} edges={false}><cylinderGeometry args={[0.006, 0.01, 0.08, 8]} /></Part>
      <mesh position-y={0.1} material={mat(PAL.leaf)}><icosahedronGeometry args={[0.044, 1]} /></mesh>
      <mesh position={[0.024, 0.128, 0.01]} material={mat(PAL.leaf2)}><icosahedronGeometry args={[0.032, 1]} /></mesh>
      <mesh position={[-0.02, 0.135, -0.014]} material={mat("#7fa566")}><icosahedronGeometry args={[0.028, 1]} /></mesh>
    </group>
  );
}

function Hill({ x, z, rx, rz, h, color }) {
  return (
    <mesh position={[x, TOP, z]} scale={[rx, h, rz]} material={mat(color, 0.95)}>
      <sphereGeometry args={[1, 28, 10, 0, Math.PI * 2, 0, Math.PI / 2]} />
    </mesh>
  );
}

// a gear in the x-y plane: a rim, arms, a hub and `cogs` teeth; `phase` sets where the first tooth stands
function Gear({ r, cogs, w, phase = 0, material, arms = 4 }) {
  return (
    <group>
      <Part rotation-x={Math.PI / 2} material={material}><cylinderGeometry args={[r - 0.004, r - 0.004, w, 36, 1, true]} /></Part>
      <Part material={material}><torusGeometry args={[r - 0.01, 0.005, 6, 36]} /></Part>
      {Array.from({ length: arms }, (_, k) => (
        <Part key={k} rotation-z={(k / arms) * Math.PI} material={material}><boxGeometry args={[r * 1.9, 0.01, w * 0.6]} /></Part>
      ))}
      <Part rotation-x={Math.PI / 2} material={MAT.brass}><cylinderGeometry args={[0.014, 0.014, w + 0.008, 14]} /></Part>
      {Array.from({ length: cogs }, (_, k) => {
        const a = phase + (k / cogs) * Math.PI * 2;
        return (
          <Part key={k} position={[Math.cos(a) * (r + 0.004), Math.sin(a) * (r + 0.004), 0]} rotation-z={a} material={MAT.brass} threshold={40}>
            <boxGeometry args={[0.014, 0.011, w]} />
          </Part>
        );
      })}
    </group>
  );
}

// the overshot wheel: two shrouds on eight arms each, a sole board, sixteen buckets, an iron hub
function Wheel({ spin }) {
  const { r } = WHEEL;
  return (
    <group ref={spin}>
      {[-0.052, 0.052].map((z) => (
        <group key={z} position-z={z}>
          <Part material={MAT.wood}><torusGeometry args={[r, 0.009, 8, 56]} /></Part>
          <Part material={MAT.wood}><torusGeometry args={[r - 0.04, 0.007, 8, 48]} /></Part>
          {[0, 1, 2, 3].map((k) => (
            <Part key={k} rotation-z={(k / 4) * Math.PI + (z > 0 ? Math.PI / 8 : 0)} material={MAT.wood}><boxGeometry args={[(r - 0.04) * 2, 0.012, 0.01]} /></Part>
          ))}
        </group>
      ))}
      <Part rotation-x={Math.PI / 2} material={mat("#8f6c4a")} threshold={60}><cylinderGeometry args={[r - 0.04, r - 0.04, 0.1, 40, 1, true]} /></Part>
      {Array.from({ length: 16 }, (_, k) => {
        const a = (k / 16) * Math.PI * 2;
        return (
          <Part key={k} position={[Math.cos(a) * (r - 0.02), Math.sin(a) * (r - 0.02), 0]} rotation-z={a + 0.45} material={MAT.wood}>
            <boxGeometry args={[0.046, 0.006, 0.1]} />
          </Part>
        );
      })}
      <Part rotation-x={Math.PI / 2} material={IRON}><cylinderGeometry args={[0.03, 0.03, 0.12, 16]} /></Part>
    </group>
  );
}

// a gallery figure at village scale; `children` go in the right hand
function Folk({ rigs, slot, color, position, ry = 0, s = 0.5, children, innerRef }) {
  return (
    <group ref={innerRef} position={position} rotation-y={ry} scale={s}>
      <Mannequin rigs={rigs} slot={slot} material={mat(color)}>{children}</Mannequin>
    </group>
  );
}

function Jar({ j, levelRef, plateRef, plate, plateAt, plateRy }) {
  return (
    <group>
      <group position={[j.x, TOP, j.z]}>
        <Part position-y={0.005} material={MAT.wood}><cylinderGeometry args={[j.r + 0.022, j.r + 0.03, 0.01, 36]} /></Part>
        <mesh ref={levelRef} material={GOLD} position-y={0.02}><cylinderGeometry args={[j.r - 0.012, j.r - 0.012, j.h - 0.02, 32]} /></mesh>
        <Part position-y={0.01 + j.h / 2} material={JAR_GLASS} threshold={60}><cylinderGeometry args={[j.r, j.r, j.h, 40, 1, true]} /></Part>
        {[0.012, j.h + 0.008].map((y) => (
          <Part key={y} position-y={y} rotation-x={Math.PI / 2} material={MAT.brass}><torusGeometry args={[j.r + 0.002, 0.006, 8, 40]} /></Part>
        ))}
        {/* graduation ticks up the glass: a coin's rise each */}
        {Array.from({ length: 5 }, (_, k) => (
          <mesh key={k} position={[0, 0.02 + (j.h - 0.02) * (0.2 + k * 0.18), j.r + 0.001]} material={FOREST}><boxGeometry args={[0.02, 0.0025, 0.001]} /></mesh>
        ))}
      </group>
      {/* the readout on its stand */}
      <group position={plateAt} rotation-y={plateRy}>
        {[-0.06, 0.06].map((x) => (
          <Part key={x} position={[x * (j.r / 0.11), 0.03, -0.006]} material={IRON}><boxGeometry args={[0.006, 0.06, 0.006]} /></Part>
        ))}
        <Part position-y={0.07} rotation-x={-0.95} material={FOREST}><boxGeometry args={[0.19 * (j.r / 0.11) + 0.012, 0.1 * (j.r / 0.11) + 0.012, 0.006]} /></Part>
        <mesh ref={plateRef} position={[0, 0.0728, 0.002]} rotation-x={-0.95}>
          <planeGeometry args={[0.19 * (j.r / 0.11), 0.095 * (j.r / 0.11)]} />
          <meshStandardMaterial map={plate} emissive="#ffffff" emissiveMap={plate} emissiveIntensity={0.25} />
        </mesh>
      </group>
    </group>
  );
}

export default function GiveProtocolMill({ running = true, speed = 1, asleep }) {
  const clock = useRef({ t: 0, camp: -1, you: -1 });
  const wheel = useRef(), pit = useRef(), pinion = useRef(), cam = useRef(), stamp = useRef(), blank = useRef(), coin = useRef();
  const vane = useRef(), flow = useRef(), campLevel = useRef(), youLevel = useRef(), campPlate = useRef(), youPlate = useRef();
  const walls = useRef([]), mounts = useRef([]), smoke = useRef([]), ducks = useRef([]), walker = useRef();
  const folk = useRef([]);

  const tex = useMemo(() => {
    const flowT = canvasTex(64, 64, (g) => {
      const grd = g.createLinearGradient(0, 0, 0, 64);
      grd.addColorStop(0, "#04a7ab");
      grd.addColorStop(0.5, "#0bbf98");
      grd.addColorStop(1, "#04a7ab");
      g.fillStyle = grd;
      g.fillRect(0, 0, 64, 64);
      g.strokeStyle = "rgba(239,253,249,0.6)";
      g.lineWidth = 2;
      for (let i = 0; i < 5; i++) {
        g.beginPath();
        g.moveTo(0, 6 + i * 13);
        g.bezierCurveTo(20, i * 13, 40, 12 + i * 13, 64, 6 + i * 13);
        g.stroke();
      }
    }, [4, 1]);
    const r1 = seeded(3);
    return {
      flow: flowT,
      grass: canvasTex(256, 256, (g, w, h) => {
        g.fillStyle = "#9cbb78";
        g.fillRect(0, 0, w, h);
        for (let i = 0; i < 900; i++) {
          g.fillStyle = ["#8fb06c", "#a9c785", "#88a866", "#b1cc8c"][i % 4];
          g.fillRect(r1() * w, r1() * h, 2 + r1() * 3, 2 + r1() * 3);
        }
        for (let i = 0; i < 70; i++) {
          g.fillStyle = ["#efe6d2", "#d8a3a0", "#d9a441", "#f4f0e6"][i % 4];
          g.beginPath();
          g.arc(r1() * w, r1() * h, 1.6, 0, Math.PI * 2);
          g.fill();
        }
      }, [3, 2]),
      stone: canvasTex(256, 128, (g, w, h) => stones(g, 0, 0, w, h, seeded(11)), [2, 1]),
      tiles: canvasTex(256, 256, (g, w, h) => {
        g.fillStyle = "#a65a43";
        g.fillRect(0, 0, w, h);
        for (let y = 0, r = 0; y < h; y += 21, r++) {
          for (let x = -(r % 2) * 16; x < w; x += 32) {
            g.fillStyle = ["#c9714f", "#b8634a", "#d07c58", "#bf6a4c"][(x / 32 + r) & 3];
            g.beginPath();
            g.roundRect(x + 1, y + 1, 30, 19, [0, 0, 8, 8]);
            g.fill();
            g.fillStyle = "rgba(0,0,0,0.18)";
            g.fillRect(x + 1, y + 16, 30, 4);
          }
        }
      }, [3, 2]),
      face: millFace(),
      gauge: canvasTex(128, 512, (g, w, h) => {
        g.fillStyle = "#effdf9";
        g.fillRect(0, 0, w, h);
        g.fillStyle = "#053b2c";
        for (let y = 40; y < h; y += 24) g.fillRect(w - 46, y, y % 96 === 40 ? 46 : 26, 3);
        g.fillStyle = "#00c885";
        g.fillRect(0, 8, w, 40);
        g.fillStyle = "#053b2c";
        g.font = FONT(30);
        g.textAlign = "center";
        g.fillText("100%", w / 2, 39);
      }),
      quadrant: canvasTex(256, 256, (g, w) => {
        g.fillStyle = "#053b2c";
        g.fillRect(0, 0, w, w);
        g.strokeStyle = "#8fe3c4";
        g.lineWidth = 6;
        g.beginPath();
        g.arc(w / 2, 230, 150, -Math.PI / 2 - 0.75, -Math.PI / 2 + 0.75);
        g.stroke();
        g.textAlign = "center";
        g.textBaseline = "middle";
        SHARES.forEach((s, i) => {
          const a = -Math.PI / 2 + (i - 1) * 0.6;
          g.fillStyle = s === SHARE ? "#00c885" : "#8fe3c4";
          g.font = FONT(s === SHARE ? 46 : 36);
          g.fillText(String(s), w / 2 + Math.cos(a) * 190, 230 + Math.sin(a) * 190);
        });
        g.fillStyle = "#effdf9";
        g.font = FONT(30);
        g.fillText("% TO CAMPAIGN", w / 2, 244);
      }),
      principal: signTexture(["PRINCIPAL · NEVER SPENT"], { w: 768, h: 120, bg: "#053b2c", fg: "#effdf9", font: FONT(50) }),
      yield: signTexture(["YIELD"], { w: 256, h: 96, bg: "#00c885", fg: "#053b2c", font: FONT(64) }),
      mill: signTexture(["GIVE PROTOCOL"], { w: 640, h: 128, bg: "#053b2c", fg: "#effdf9", font: FONT(68) }),
      camp: canvasTex(512, 256, () => {}),
      you: canvasTex(512, 256, () => {}),
    };
  }, []);
  const m = useMemo(() => ({
    flow: new THREE.MeshStandardMaterial({ map: tex.flow, emissive: "#00c885", emissiveIntensity: 0.16, roughness: 0.15, side: THREE.DoubleSide }),
    grass: new THREE.MeshStandardMaterial({ map: tex.grass, roughness: 0.95 }),
    stone: new THREE.MeshStandardMaterial({ map: tex.stone, roughness: 0.9 }),
    tiles: new THREE.MeshStandardMaterial({ map: tex.tiles, roughness: 0.8 }),
  }), [tex]);

  useFrame((state, dt) => {
    if (asleep?.current) return; // a still copy stands in for it (lib/centre/bake.js)
    // the cutaway: a wall whose outside faces the camera sinks to its footing, and rises again as the turntable turns
    walls.current.forEach((g, i) => {
      WN.set(0, 0, 1).transformDirection(g.matrixWorld);
      WP.setFromMatrixPosition(g.matrixWorld);
      const want = WN.dot(WD.subVectors(state.camera.position, WP)) > 0 ? 0.12 : 1;
      g.scale.y += (want - g.scale.y) * Math.min(1, Math.min(dt, 0.05) * 5);
      mounts.current[i].visible = g.scale.y > 0.55;
    });

    const c = clock.current;
    const step = Math.min(dt, 0.05) * (running ? 1 : 0.35) * speed;
    c.t += step;
    const t = c.t;

    // one shaft angle drives everything: the wheel and the pit wheel on its axle, the pinion and cam above them
    const th = t * OMEGA;
    wheel.current.rotation.z = -th;
    pit.current.rotation.z = -th;
    pinion.current.rotation.z = th * RATIO;
    cam.current.rotation.z = th * RATIO + 0.15 - MINT * Math.PI;
    flow.current.material.map.offset.x += step * 0.9;

    // the coin clock: one coin per cam lobe
    const q = (th * RATIO * LOBES) / (2 * Math.PI), u = q - Math.floor(q);
    stamp.current.position.y = 0.035 * ss(0.08, 0.6, u) * (1 - ss(0.63, MINT, u));
    blank.current.visible = u < MINT || u > MINT + 0.17;

    // the coins that have landed so far, and how this fill splits them
    const landed = q >= MINT + LAND ? Math.floor(q - MINT - LAND) + 1 : 0;
    const k = landed % CYCLE, nCamp = CAMP_AT[k], nYou = k - nCamp;
    const ease = Math.min(1, step * 5);
    campLevel.current.userData.f = (campLevel.current.userData.f ?? 0.05) + (0.05 + nCamp * PER_COIN - (campLevel.current.userData.f ?? 0.05)) * ease;
    youLevel.current.userData.f = (youLevel.current.userData.f ?? 0.05) + (0.05 + nYou * PER_COIN_MINE - (youLevel.current.userData.f ?? 0.05)) * ease;
    [[campLevel, JAR.camp], [youLevel, JAR.you]].forEach(([ref, j]) => {
      const f = ref.current.userData.f;
      ref.current.scale.y = f;
      ref.current.position.y = 0.02 + ((j.h - 0.02) * f) / 2;
    });
    if (nCamp !== c.camp) {
      c.camp = nCamp;
      drawJar(campPlate.current.material.map, "CAMPAIGN", nCamp, `${SHARE}% OF YIELD`);
    }
    if (nYou !== c.you) {
      c.you = nYou;
      drawJar(youPlate.current.material.map, "YOU", nYou, `${100 - SHARE}% OF YIELD`);
    }

    // the coin in flight: off the anvil, out of the window, through the splitter, down its chute, into its jar
    const mNow = Math.floor(q - MINT), side = PATTERN[((mNow % 4) + 4) % 4];
    const s = mNow >= 0 ? (q - MINT - mNow) / LAND : 2;
    const cm = coin.current;
    cm.visible = s < 1;
    if (s < 1) {
      const pts = [ANVIL, EXIT, SPLIT, LIP[side]];
      if (s < STAGE[3]) {
        const i = s < STAGE[1] ? 0 : s < STAGE[2] ? 1 : 2;
        cm.position.lerpVectors(pts[i], pts[i + 1], (s - STAGE[i]) / (STAGE[i + 1] - STAGE[i]));
        cm.rotation.set(0, 0, 0);
      } else {
        const j = side ? JAR.camp : JAR.you, lv = (side ? campLevel : youLevel).current;
        const v = (s - STAGE[3]) / (1 - STAGE[3]);
        const floor = TOP + 0.02 + (j.h - 0.02) * lv.userData.f + 0.004;
        cm.position.set(THREE.MathUtils.lerp(LIP[side].x, j.x, v), LIP[side].y + (floor - LIP[side].y) * v * v, THREE.MathUtils.lerp(LIP[side].z, j.z, v));
        cm.rotation.x = v * 2.4;
      }
    }
    // the splitter vane turns to the side the pattern names, before the coin reaches it
    if (mNow >= 0) vane.current.rotation.y += (VANE[side] - vane.current.rotation.y) * Math.min(1, step * 8);

    // smoke from the chimney, three puffs rising and spreading
    smoke.current.forEach((p, i) => {
      const a = (t * 0.22 + i / 3) % 1;
      p.position.set(0.23 + a * 0.05, 0.69 + a * 0.13, -0.17 - a * 0.02);
      p.scale.setScalar(0.012 + a * 0.026);
    });
    ducks.current.forEach((d, i) => {
      const a = t * 0.18 + i * Math.PI;
      d.position.set(POND.x + Math.cos(a) * POND.rx * 0.55, TOP + 0.006, POND.z + Math.sin(a) * POND.rz * 0.55);
      d.rotation.y = -a;
    });

    // the folk: a farmer carrying grain between the lane and the mill door; the miller at the press; the staker
    // cheers a coin into their jar, the campaign's family waves at theirs
    const p = (t * 0.035) / WALK_LEN, back = Math.floor(p) % 2 === 1, f = back ? 1 - (p % 1) : p % 1;
    const d1 = Math.hypot(0.03, 0.15) / WALK_LEN, seg = f < d1 ? 0 : 1, v = seg ? (f - d1) / (1 - d1) : f / d1;
    const [ax, az] = WALK[seg], [bx, bz] = WALK[seg + 1];
    walker.current.position.set(ax + (bx - ax) * v, TOP, az + (bz - az) * v);
    walker.current.rotation.y = Math.atan2(bx - ax, bz - az) + (back ? Math.PI : 0);
    const w0 = folk.current[0];
    if (w0) {
      const sw = Math.sin(t * 7) * 0.45;
      w0.legL.rotation.x = sw;
      w0.legR.rotation.x = -sw;
      w0.armL.rotation.x = -sw * 0.8;
      w0.armR.rotation.x = -0.25;
    }
    const miller = folk.current[1];
    if (miller) {
      miller.armR.rotation.x = -0.9 - 0.25 * Math.sin(t * 2.2);
      miller.armL.rotation.x = -0.7;
    }
    const last = landed - 1, since = last >= 0 ? q - (last + MINT + LAND) : 9;
    const youLand = last >= 0 && PATTERN[last % 4] === 0 ? bump(since, 0.35, 0.35) : 0;
    const campLand = last >= 0 && PATTERN[last % 4] === 1 ? bump(since, 0.3, 0.3) : 0;
    if (folk.current[4]) folk.current[4].armR.rotation.x = -0.3 - 2.4 * youLand;
    if (folk.current[5]) folk.current[5].armR.rotation.x = -0.3 - 2.2 * campLand;
    if (folk.current[2]) folk.current[2].armR.rotation.x = -1.4;
    if (folk.current[3]) folk.current[3].armR.rotation.x = -1.0;
  });

  const tankY = TOP + 0.04;
  return (
    <group>
      {/* the base board, the meadow on it, hills and paths */}
      <Part position-y={0.03} material={MAT.wood}><boxGeometry args={[1.42, 0.06, 0.96]} /></Part>
      <mesh position-y={TOP + 0.0008} rotation-x={-Math.PI / 2} material={m.grass}><planeGeometry args={[1.4, 0.94]} /></mesh>
      <Hill x={0.55} z={-0.37} rx={0.17} rz={0.1} h={0.09} color={PAL.leaf2} />
      <Hill x={-0.63} z={-0.02} rx={0.08} rz={0.11} h={0.055} color="#93b571" />
      <Hill x={0.3} z={0.44} rx={0.12} rz={0.04} h={0.04} color="#93b571" />
      {[[WALK[0], WALK[1]], [WALK[1], WALK[2]], [[0.07, 0.26], [0.36, 0.33]], [[0.08, 0.2], [-0.14, -0.04]]].map(([a, b], i) => {
        const pl = placed([a[0], TOP + 0.0015, a[1]], [b[0], TOP + 0.0015, b[1]]);
        return <mesh key={i} position={pl.position} quaternion={pl.quaternion} material={SAND}><boxGeometry args={[0.045, 0.002, pl.len + 0.03]} /></mesh>;
      })}

      {/* ---- the reservoir: the staked deposit, sealed and padlocked; its gauge stands at 100% and never moves ---- */}
      <group position={[TANK.x, 0, TANK.z]}>
        <Part position-y={TOP + 0.02} material={m.stone}><cylinderGeometry args={[0.16, 0.17, 0.04, 40]} /></Part>
        <mesh position-y={(tankY + TANK.level) / 2} material={WATER}><cylinderGeometry args={[TANK.r - 0.01, TANK.r - 0.01, TANK.level - tankY, 40]} /></mesh>
        <Part position-y={(tankY + 0.56) / 2} material={MAT.glass} threshold={60}><cylinderGeometry args={[TANK.r, TANK.r, 0.56 - tankY, 40, 1, true]} /></Part>
        {[0.13, 0.3, 0.46].map((y) => (
          <Part key={y} position-y={y} rotation-x={Math.PI / 2} material={MAT.brass}><torusGeometry args={[TANK.r + 0.003, 0.007, 8, 44]} /></Part>
        ))}
        {[0, 1, 2, 3].map((k) => (
          <Part key={k} position={[Math.cos((k * Math.PI) / 2 + 0.4) * (TANK.r + 0.004), (tankY + 0.56) / 2, Math.sin((k * Math.PI) / 2 + 0.4) * (TANK.r + 0.004)]} material={MAT.brass}>
            <boxGeometry args={[0.008, 0.56 - tankY, 0.008]} />
          </Part>
        ))}
        <Part position-y={0.568} material={MAT.shade}><cylinderGeometry args={[TANK.r + 0.012, TANK.r + 0.012, 0.018, 40]} /></Part>
        <Part position-y={0.585} material={MAT.shade}><cylinderGeometry args={[0.05, 0.07, 0.018, 24]} /></Part>
        {Array.from({ length: 10 }, (_, k) => (
          <mesh key={k} position={[Math.cos((k / 10) * Math.PI * 2) * 0.13, 0.579, Math.sin((k / 10) * Math.PI * 2) * 0.13]} material={MAT.brass}><cylinderGeometry args={[0.006, 0.006, 0.006, 8]} /></mesh>
        ))}
        {/* the padlock on the lid's hasp */}
        <group position={[0, 0.56, TANK.r + 0.016]}>
          <Part material={MAT.brass}><boxGeometry args={[0.03, 0.026, 0.012]} /></Part>
          <Part position-y={0.02} material={IRON}><torusGeometry args={[0.01, 0.003, 6, 14, Math.PI]} /></Part>
        </group>
        {/* the level gauge: a glass tube on the tank, the column in it, a scale with the PRINCIPAL line */}
        <group position={[0.0, 0, TANK.r + 0.022]}>
          <mesh position-y={(0.13 + TANK.level) / 2} material={WATER}><cylinderGeometry args={[0.006, 0.006, TANK.level - 0.13, 10]} /></mesh>
          <Part position-y={0.34} material={MAT.glass} threshold={60}><cylinderGeometry args={[0.009, 0.009, 0.42, 12, 1, true]} /></Part>
          {[0.13, 0.55].map((y) => (
            <Part key={y} position={[0, y, -0.012]} material={MAT.brass}><boxGeometry args={[0.016, 0.012, 0.026]} /></Part>
          ))}
          <mesh position={[0.032, 0.34, -0.006]}><planeGeometry args={[0.036, 0.42]} /><meshStandardMaterial map={tex.gauge} roughness={0.6} /></mesh>
          <Part position={[0.0, TANK.level, 0.012]} rotation-z={Math.PI / 2} material={EMERALD}><coneGeometry args={[0.008, 0.02, 3]} /></Part>
        </group>
        {[1, -1].map((sz) => (
          <mesh key={sz} position={[0, TOP + 0.024, sz * 0.168]} rotation-y={sz < 0 ? Math.PI : 0}><planeGeometry args={[0.24, 0.036]} /><meshStandardMaterial map={tex.principal} emissive="#ffffff" emissiveMap={tex.principal} emissiveIntensity={0.15} /></mesh>
        ))}
      </group>

      {/* ---- the sluice: the yield leaves the tank through a gate, raised on its rack; nothing else leaves ---- */}
      <group position={[-0.33, 0, -0.34]}>
        <Beam a={[-0.06, 0.525, 0.035]} b={[-0.01, 0.522, 0.0]} w={0.016} d={0.016} material={MAT.brass} />
        <Part position-y={0.515} material={MAT.wood}><boxGeometry args={[0.05, 0.03, 0.08]} /></Part>
        {[-0.042, 0.042].map((z) => (
          <Part key={z} position={[0.028, 0.56, z]} material={MAT.brass}><boxGeometry args={[0.01, 0.13, 0.01]} /></Part>
        ))}
        <Part position={[0.028, 0.625, 0]} material={MAT.brass}><boxGeometry args={[0.012, 0.012, 0.096]} /></Part>
        <Part position={[0.03, 0.545, 0]} material={EMERALD}><boxGeometry args={[0.006, 0.05, 0.074]} /></Part>
        <Part position={[0.03, 0.6, 0]} material={IRON}><boxGeometry args={[0.006, 0.06, 0.008]} /></Part>
        <Part position={[0.04, 0.64, 0]} rotation-y={Math.PI / 2} material={IRON}><torusGeometry args={[0.022, 0.003, 6, 20]} /></Part>
        <mesh position={[0.035, 0.66, 0]} rotation-y={Math.PI / 2}><planeGeometry args={[0.07, 0.026]} /><meshStandardMaterial map={tex.yield} emissive="#00c885" emissiveIntensity={0.15} /></mesh>
        <mesh position={[0.021, 0.66, 0]} rotation-y={-Math.PI / 2}><planeGeometry args={[0.07, 0.026]} /><meshStandardMaterial map={tex.yield} emissive="#00c885" emissiveIntensity={0.15} /></mesh>
      </group>

      {/* ---- the flume on its trestles, the yield flowing along it and spilling onto the wheel ---- */}
      <Trough a={[-0.305, 0.5, -0.34]} b={[0.145, 0.49, -0.34]} w={0.07} side={0.03}>
        {(len) => <Flow len={len} w={0.064} yaw={Math.PI / 2} position={[0, 0.012, 0]} material={m.flow} flowRef={flow} />}
      </Trough>
      {[-0.26, -0.13].map((x) => (
        <group key={x}>
          {[-0.375, -0.305].map((z) => (
            <Part key={z} position={[x, 0.285, z]} material={MAT.wood}><boxGeometry args={[0.012, 0.43, 0.012]} /></Part>
          ))}
          <Part position={[x, 0.48, -0.34]} material={MAT.wood}><boxGeometry args={[0.016, 0.012, 0.1]} /></Part>
          <Beam a={[x, 0.1, -0.375]} b={[x, 0.46, -0.305]} w={0.008} d={0.008} />
        </group>
      ))}
      {[0, Math.PI / 2].map((ry) => (
        <group key={ry} position={[0.15, 0.455, -0.34]} rotation-y={ry}>
          <mesh rotation-z={Math.PI / 2} material={m.flow}><planeGeometry args={[0.07, 0.05]} /></mesh>
        </group>
      ))}

      {/* ---- the wheel, its far pier and bearing; the wheel pit and the tail race to the pond ---- */}
      <group position={[WHEEL.x, WHEEL.y, WHEEL.z]}>
        <Wheel spin={wheel} />
        <Part rotation-x={Math.PI / 2} position-z={0.04} material={IRON}><cylinderGeometry args={[0.012, 0.012, 0.28, 12]} /></Part>
      </group>
      <Part position={[WHEEL.x, (TOP + WHEEL.y) / 2, -0.44]} material={m.stone}><boxGeometry args={[0.06, WHEEL.y - TOP, 0.03]} /></Part>
      <Part position={[WHEEL.x, WHEEL.y, -0.43]} material={MAT.brass}><boxGeometry args={[0.04, 0.03, 0.03]} /></Part>
      <mesh position={[0.015, TOP + 0.003, -0.34]} rotation-x={-Math.PI / 2} material={mat("#2f5a52")}><planeGeometry args={[0.57, 0.14]} /></mesh>
      <mesh position={[-0.22, TOP + 0.003, -0.07]} rotation-x={-Math.PI / 2} material={mat("#2f5a52")}><planeGeometry args={[0.1, 0.48]} /></mesh>
      <Flow len={0.57} w={0.14} position={[0.015, TOP + 0.012, -0.34]} material={m.flow} />
      <Flow len={0.5} w={0.1} yaw={Math.PI / 2} position={[-0.22, TOP + 0.011, -0.06]} material={m.flow} />
      {[
        [[0.015, -0.42], [0.6, 0.018]], [[0.075, -0.26], [0.47, 0.018]], [[0.31, -0.34], [0.018, 0.18]],
        [[-0.28, -0.12], [0.018, 0.6]], [[-0.16, -0.04], [0.018, 0.42]],
      ].map(([[x, z], [w, d]], i) => (
        <Part key={i} position={[x, TOP + 0.014, z]} material={m.stone}><boxGeometry args={[w, 0.028, d]} /></Part>
      ))}

      {/* the footbridge over the race, a child pointing at the wheel */}
      <group position={[-0.22, TOP, -0.0]}>
        <Part position-y={0.034} material={MAT.wood}><boxGeometry args={[0.18, 0.008, 0.05]} /></Part>
        {Array.from({ length: 6 }, (_, k) => (
          <mesh key={k} position={[-0.075 + k * 0.03, 0.0385, 0]} material={mat("#8f6c4a")}><boxGeometry args={[0.026, 0.002, 0.05]} /></mesh>
        ))}
        {[-0.024, 0.024].map((z) => (
          <group key={z}>
            <Part position={[0, 0.072, z]} material={MAT.wood}><boxGeometry args={[0.18, 0.005, 0.005]} /></Part>
            {[-0.085, 0, 0.085].map((x) => (
              <Part key={x} position={[x, 0.052, z]} material={MAT.wood}><boxGeometry args={[0.006, 0.04, 0.006]} /></Part>
            ))}
          </group>
        ))}
        <Folk rigs={folk} slot={2} color={PAL.ochre} position={[0.02, 0.038, 0]} ry={Math.PI} s={0.36} />
      </group>

      {/* ---- the mill pond: reeds, lily pads, two ducks, a fisherman on the bank ---- */}
      <mesh position={[POND.x, TOP + 0.0018, POND.z]} rotation-x={-Math.PI / 2} scale={[POND.rx + 0.018, POND.rz + 0.018, 1]} material={MUD}><circleGeometry args={[1, 40]} /></mesh>
      <mesh position={[POND.x, TOP + 0.0032, POND.z]} rotation-x={-Math.PI / 2} scale={[POND.rx, POND.rz, 1]} material={WATER}><circleGeometry args={[1, 40]} /></mesh>
      {[[0.06, 0.02], [-0.08, 0.05], [0.1, -0.05], [-0.03, -0.07], [0.01, 0.08]].map(([x, z]) => (
        <mesh key={`${x}${z}`} position={[POND.x + x, TOP + 0.004, POND.z + z]} rotation-x={-Math.PI / 2} material={mat(PAL.leaf)}><circleGeometry args={[0.012, 12, 0.3, 5.6]} /></mesh>
      ))}
      {[0.5, 1.4, 2.3, 3.3, 4.1, 5.0].map((a, i) => (
        <group key={a} position={[POND.x + Math.cos(a) * (POND.rx + 0.006), TOP, POND.z + Math.sin(a) * (POND.rz + 0.006)]}>
          {[-0.008, 0, 0.008].map((o, j) => (
            <group key={o}>
              <mesh position={[o, 0.025 + j * 0.006, (j - 1) * 0.004]} rotation-z={o * 8} material={mat(j ? PAL.leaf2 : PAL.sage)}><cylinderGeometry args={[0.0016, 0.0022, 0.05 + j * 0.012, 5]} /></mesh>
              {j === 1 && i % 2 === 0 && <mesh position={[o, 0.06, 0]} material={BARK}><capsuleGeometry args={[0.003, 0.01, 3, 6]} /></mesh>}
            </group>
          ))}
        </group>
      ))}
      {[0, 1].map((i) => (
        <group key={i} ref={(el) => el && (ducks.current[i] = el)}>
          <mesh position-y={0.006} scale={[1, 0.7, 1.5]} material={mat(i ? "#f4f0e6" : "#8a6a4a")}><sphereGeometry args={[0.009, 12, 8]} /></mesh>
          <mesh position={[0, 0.015, 0.011]} material={mat(i ? "#f4f0e6" : "#2f6a4a")}><sphereGeometry args={[0.0055, 10, 8]} /></mesh>
          <mesh position={[0, 0.014, 0.017]} rotation-x={Math.PI / 2} material={mat(PAL.ochre)}><coneGeometry args={[0.002, 0.006, 6]} /></mesh>
        </group>
      ))}
      <Folk rigs={folk} slot={3} color={PAL.navy} position={[-0.62, TOP, 0.24]} ry={Math.PI / 2 + 0.2}>
        <mesh position={[0, -0.087, 0.071]} rotation-x={2.05} material={BARK}><cylinderGeometry args={[0.0015, 0.0025, 0.16, 5]} /></mesh>
      </Folk>
      <mesh position={[-0.535, TOP + 0.004, 0.25]} material={mat("#e5383b")}><sphereGeometry args={[0.004, 8, 6]} /></mesh>

      {/* ---- the mill house: stone footing, timber posts, four walls that cut away, a tiled roof ---- */}
      <Part position={[CX, (TOP + H.floor) / 2, CZ]} material={m.stone}><boxGeometry args={[HW + 0.02, H.floor - TOP, HD + 0.02]} /></Part>
      <mesh position={[CX, H.floor + 0.001, CZ]} rotation-x={-Math.PI / 2} material={mat("#b7a888")}><planeGeometry args={[HW, HD]} /></mesh>
      {[[H.x0, H.z0], [H.x1, H.z0], [H.x0, H.z1], [H.x1, H.z1]].map(([x, z]) => (
        <Part key={`${x}${z}`} position={[x, H.floor + (H.h + 0.01) / 2, z]} material={mat("#7a5a3c")}><boxGeometry args={[0.02, H.h + 0.01, 0.02]} /></Part>
      ))}
      {WALLS.map((wl, i) => (
        <group key={i} ref={(el) => el && (walls.current[i] = el)} position={wl.at} rotation-y={wl.ry}>
          <Part position={[0, H.h / 2, -0.007]} material={mat(PAL.cream)}><boxGeometry args={[wl.w - 0.02, H.h, 0.012]} /></Part>
          <mesh position={[0, H.h / 2, 0.0002]}><planeGeometry args={[wl.w - 0.02, H.h]} /><meshStandardMaterial map={tex.face} roughness={0.85} /></mesh>
          <group ref={(el) => el && (mounts.current[i] = el)}>
            {[-1, 1].flatMap((sx) => [-1, 1].map((sd) => (
              <Part key={`${sx}${sd}`} position={[sx * 0.28 * (wl.w - 0.02) + sd * 0.046, H.h * 0.645, 0.004]} rotation-y={sd * 0.35} material={APPGREEN}>
                <boxGeometry args={[0.026, 0.1, 0.004]} />
              </Part>
            )))}
            {wl.door && (
              <group>
                <Part position={[0, 0.067, 0.004]} material={mat("#6b4a33")}><boxGeometry args={[0.07, 0.134, 0.006]} /></Part>
                {[0.035, 0.1].map((y) => (
                  <mesh key={y} position={[0, y, 0.008]} material={IRON}><boxGeometry args={[0.06, 0.006, 0.002]} /></mesh>
                ))}
                <Part position={[0, 0.14, 0.008]} material={mat("#7a5a3c")}><boxGeometry args={[0.088, 0.012, 0.012]} /></Part>
                <Part position={[0, 0.172, 0.006]} material={FOREST}><boxGeometry args={[0.14, 0.036, 0.006]} /></Part>
                <mesh position={[0, 0.172, 0.0095]}><planeGeometry args={[0.132, 0.028]} /><meshStandardMaterial map={tex.mill} emissive="#ffffff" emissiveMap={tex.mill} emissiveIntensity={0.15} /></mesh>
              </group>
            )}
          </group>
        </group>
      ))}
      {/* the steps up to the door, sacks of grain by it, a handcart */}
      {[0, 1, 2].map((k) => (
        <Part key={k} position={[CX, TOP + (0.08 * (3 - k)) / 6, H.z1 + 0.02 + k * 0.02]} material={m.stone}><boxGeometry args={[0.09, (0.08 * (3 - k)) / 3, 0.02]} /></Part>
      ))}
      {[[-0.03, 0.1, 0], [-0.005, 0.105, 0.6], [-0.018, 0.1, 1.4]].map(([x, z, r], i) => (
        <mesh key={i} position={[x, TOP + 0.016 + (i === 2 ? 0.02 : 0), z]} rotation-y={r} scale={[1, 0.8, 0.7]} material={SACK}><sphereGeometry args={[0.02, 12, 10]} /></mesh>
      ))}
      <group position={[0.22, TOP, 0.17]} rotation-y={0.5}>
        <Part position-y={0.03} material={MAT.wood}><boxGeometry args={[0.07, 0.008, 0.05]} /></Part>
        {[-1, 1].map((sz) => (
          <Part key={sz} position={[0, 0.038, sz * 0.025]} material={MAT.wood}><boxGeometry args={[0.07, 0.012, 0.004]} /></Part>
        ))}
        {[-1, 1].map((sz) => (
          <Part key={sz} position={[0.01, 0.018, sz * 0.03]} material={MAT.wood}><torusGeometry args={[0.016, 0.003, 6, 16]} /></Part>
        ))}
        <Beam a={[-0.035, 0.032, -0.018]} b={[-0.09, 0.012, -0.018]} w={0.004} d={0.004} />
        <Beam a={[-0.035, 0.032, 0.018]} b={[-0.09, 0.012, 0.018]} w={0.004} d={0.004} />
        <mesh position={[0.012, 0.05, 0]} scale={[1, 0.75, 0.7]} material={SACK}><sphereGeometry args={[0.018, 12, 10]} /></mesh>
      </group>

      {/* the roof: tie beams and gables on the corner posts, two tiled slopes, a ridge, the chimney */}
      {[H.x0, H.x1].map((x) => (
        <group key={x}>
          <Part position={[x, H.floor + H.h + 0.006, CZ]} material={mat("#7a5a3c")}><boxGeometry args={[0.014, 0.012, HD]} /></Part>
          <Part position={[x, H.floor + H.h + 0.012, CZ]} rotation-y={Math.PI / 2} material={mat(PAL.cream)}>
            <shapeGeometry args={[new THREE.Shape([new THREE.Vector2(-HD / 2, 0), new THREE.Vector2(0, 0.118), new THREE.Vector2(HD / 2, 0)])]} />
          </Part>
          <mesh position={[x + (x < CX ? -0.001 : 0.001), H.floor + H.h + 0.055, CZ]} rotation-y={x < CX ? -Math.PI / 2 : Math.PI / 2} material={MAT.dark}><circleGeometry args={[0.014, 16]} /></mesh>
        </group>
      ))}
      {[-1, 1].map((sz) => (
        <Part key={sz} position={[CX, 0.522, CZ + sz * 0.095]} rotation-x={sz * 0.635} material={m.tiles}><boxGeometry args={[HW + 0.06, 0.014, 0.236]} /></Part>
      ))}
      <Part position={[CX, 0.596, CZ]} rotation-z={Math.PI / 2} material={mat(PAL.brick)}><cylinderGeometry args={[0.011, 0.011, HW + 0.07, 10]} /></Part>
      <Part position={[0.23, 0.57, -0.17]} material={m.stone}><boxGeometry args={[0.045, 0.2, 0.045]} /></Part>
      <Part position={[0.23, 0.674, -0.17]} material={MAT.shade}><boxGeometry args={[0.056, 0.01, 0.056]} /></Part>
      {[-0.01, 0.01].map((x) => (
        <Part key={x} position={[0.23 + x, 0.688, -0.17]} material={mat(PAL.terracotta)}><cylinderGeometry args={[0.006, 0.007, 0.018, 10]} /></Part>
      ))}
      {[0, 1, 2].map((i) => (
        <mesh key={i} ref={(el) => el && (smoke.current[i] = el)} material={SMOKE}><icosahedronGeometry args={[1, 1]} /></mesh>
      ))}

      {/* ---- inside: the axle through the back wall, the pit wheel, the pinion and cam above, the press ---- */}
      <Part position={[CX, H.floor + (WHEEL.y - H.floor) / 2, -0.22]} material={MAT.wood}><boxGeometry args={[0.03, WHEEL.y - H.floor, 0.03]} /></Part>
      <Part position={[CX, WHEEL.y, -0.22]} material={MAT.brass}><boxGeometry args={[0.04, 0.026, 0.036]} /></Part>
      <group ref={pit} position={[CX, WHEEL.y, -0.17]}>
        <Gear r={PIT_R} cogs={COGS.pit} w={0.022} phase={Math.PI / 2} material={MAT.wood} />
      </group>
      <group ref={pinion} position={[CX, LAY_Y, -0.17]}>
        <Gear r={PIN_R} cogs={COGS.pinion} w={0.022} phase={-Math.PI / 2 + Math.PI / COGS.pinion} material={mat("#8f6c4a")} arms={2} />
      </group>
      <Part position={[CX, LAY_Y, -0.085]} rotation-x={Math.PI / 2} material={IRON}><cylinderGeometry args={[0.007, 0.007, 0.22, 10]} /></Part>
      {[[-0.12, H.floor], [0.04, H.deck]].map(([z, y0]) => (
        <group key={z}>
          <Part position={[CX, (y0 + LAY_Y) / 2, z]} material={MAT.wood}><boxGeometry args={[0.022, LAY_Y - y0, 0.022]} /></Part>
          <Part position={[CX, LAY_Y, z]} material={MAT.brass}><boxGeometry args={[0.03, 0.022, 0.026]} /></Part>
        </group>
      ))}
      <group ref={cam} position={[CX, LAY_Y, -0.02]}>
        <Part material={EMERALD}><boxGeometry args={[0.11, 0.016, 0.014]} /></Part>
        <Part rotation-x={Math.PI / 2} material={MAT.brass}><cylinderGeometry args={[0.014, 0.014, 0.018, 14]} /></Part>
      </group>
      {/* the upper floor, its ladder, the press bench, the anvil, the blank stack, the miller */}
      <Part position={[0.15, H.deck - 0.005, (-0.08 + H.z1 - 0.005) / 2]} material={mat("#b08a62")}><boxGeometry args={[0.24, 0.01, H.z1 - 0.005 + 0.08]} /></Part>
      {[-0.012, 0.012].map((x) => (
        <Beam key={x} a={[0.05 + x, H.floor, -0.15]} b={[0.05 + x, H.deck, -0.085]} w={0.004} d={0.004} />
      ))}
      {[0.17, 0.2, 0.23, 0.26].map((y) => (
        <Part key={y} position={[0.05, y, -0.15 + ((y - H.floor) / (H.deck - H.floor)) * 0.065]} material={MAT.wood} edges={false}><boxGeometry args={[0.026, 0.003, 0.003]} /></Part>
      ))}
      <Part position={[ANVIL.x, (H.deck + 0.325) / 2, ANVIL.z]} material={MAT.wood}><boxGeometry args={[0.07, 0.325 - H.deck, 0.06]} /></Part>
      <Part position={[ANVIL.x, 0.33, ANVIL.z]} material={IRON}><cylinderGeometry args={[0.018, 0.02, 0.01, 16]} /></Part>
      {[-0.03, 0.03].map((z) => (
        <Part key={z} position={[ANVIL.x, 0.4, ANVIL.z + z]} material={MAT.wood}><boxGeometry args={[0.01, 0.15, 0.01]} /></Part>
      ))}
      <Part position={[ANVIL.x, 0.47, ANVIL.z]} material={MAT.wood}><boxGeometry args={[0.014, 0.01, 0.07]} /></Part>
      <Part position={[ANVIL.x, 0.43, ANVIL.z]} material={MAT.wood}><boxGeometry args={[0.014, 0.008, 0.07]} /></Part>
      <group ref={stamp}>
        <Part position={[ANVIL.x, 0.41, ANVIL.z]} material={IRON}><cylinderGeometry args={[0.005, 0.005, 0.12, 8]} /></Part>
        <Part position={[ANVIL.x, 0.349, ANVIL.z]} material={MAT.brass}><cylinderGeometry args={[0.016, 0.016, 0.014, 16]} /></Part>
        <Part position={[ANVIL.x - 0.008, 0.4, ANVIL.z]} material={EMERALD}><boxGeometry args={[0.02, 0.008, 0.014]} /></Part>
      </group>
      <mesh ref={blank} position={[ANVIL.x, ANVIL.y, ANVIL.z]} material={BLANK}><cylinderGeometry args={[0.012, 0.012, 0.004, 16]} /></mesh>
      {[0, 1, 2, 3, 4].map((k) => (
        <mesh key={k} position={[ANVIL.x + 0.026, 0.327 + k * 0.0045, ANVIL.z + 0.018]} material={BLANK}><cylinderGeometry args={[0.012, 0.012, 0.004, 16]} /></mesh>
      ))}
      <Folk rigs={folk} slot={1} color={PAL.terracotta} position={[0.165, H.deck, 0.04]} ry={Math.PI}>
        <mesh position={[0, -0.05, 0]} material={IRON}><boxGeometry args={[0.006, 0.03, 0.006]} /></mesh>
      </Folk>
      {[[-0.05, -0.22], [-0.03, -0.2], [-0.055, -0.19]].map(([x, z], i) => (
        <mesh key={i} position={[x, H.floor + 0.016 + (i === 2 ? 0.02 : 0), z]} scale={[1, 0.8, 0.7]} material={SACK}><sphereGeometry args={[0.018, 10, 8]} /></mesh>
      ))}

      {/* ---- the coin's way: a chute out of the window, the splitter with its lever at 75, a chute to each jar ---- */}
      <Trough a={[ANVIL.x + 0.02, ANVIL.y - 0.006, ANVIL.z + 0.004]} b={[EXIT.x, EXIT.y - 0.006, EXIT.z]} w={0.038} material={MAT.brass} side={0.012} />
      <Trough a={[EXIT.x, EXIT.y - 0.006, EXIT.z]} b={[SPLIT.x, SPLIT.y - 0.006, SPLIT.z]} w={0.038} material={MAT.brass} side={0.012} />
      <Trough a={[SPLIT.x, SPLIT.y - 0.008, SPLIT.z]} b={[LIP[1].x, LIP[1].y - 0.008, LIP[1].z]} w={0.04} material={EMERALD} side={0.014} />
      <Trough a={[SPLIT.x, SPLIT.y - 0.008, SPLIT.z]} b={[LIP[0].x, LIP[0].y - 0.008, LIP[0].z]} w={0.04} material={APPGREEN} side={0.014} />
      <group position={[SPLIT.x, 0, SPLIT.z]}>
        <Part position-y={(TOP + SPLIT.y - 0.02) / 2} material={MAT.wood}><boxGeometry args={[0.016, SPLIT.y - 0.02 - TOP, 0.016]} /></Part>
        <Beam a={[0, TOP, -0.05]} b={[0, 0.2, -0.006]} w={0.008} d={0.008} />
        <Beam a={[0, TOP, 0.05]} b={[0, 0.2, 0.006]} w={0.008} d={0.008} />
        <Part position-y={SPLIT.y - 0.014} material={MAT.brass}><cylinderGeometry args={[0.034, 0.03, 0.012, 24]} /></Part>
        <group ref={vane} position-y={SPLIT.y - 0.002}>
          <Part position-z={0.014} material={EMERALD}><boxGeometry args={[0.004, 0.018, 0.034]} /></Part>
          <Part material={MAT.brass}><cylinderGeometry args={[0.004, 0.004, 0.024, 8]} /></Part>
        </group>
        {/* the split lever on its quadrant, set at 75 */}
        <group position={[0.012, 0.19, 0]} rotation-y={Math.PI / 2}>
          <Part position-z={-0.002} material={FOREST}><boxGeometry args={[0.1, 0.1, 0.004]} /></Part>
          <mesh position-z={0.0005}><planeGeometry args={[0.094, 0.094]} /><meshStandardMaterial map={tex.quadrant} emissive="#ffffff" emissiveMap={tex.quadrant} emissiveIntensity={0.15} /></mesh>
          <group position={[0, -0.04, 0.006]} rotation-z={-(SHARES.indexOf(SHARE) - 1) * 0.6}>
            <Part position-y={0.032} material={EMERALD}><boxGeometry args={[0.006, 0.064, 0.004]} /></Part>
            <Part position-y={0.066} material={MAT.brass}><sphereGeometry args={[0.007, 12, 10]} /></Part>
            <Part material={MAT.brass}><cylinderGeometry args={[0.007, 0.007, 0.006, 12]} /></Part>
          </group>
        </group>
      </group>
      <mesh ref={coin} material={GOLD} visible={false}><cylinderGeometry args={[0.017, 0.017, 0.006, 18]} /></mesh>

      {/* ---- the two jars with their live counts: the campaign's, larger, and the staker's ---- */}
      <Jar j={JAR.camp} levelRef={campLevel} plateRef={campPlate} plate={tex.camp} plateAt={[JAR.camp.x, TOP, JAR.camp.z + 0.15]} plateRy={0} />
      <Jar j={JAR.you} levelRef={youLevel} plateRef={youPlate} plate={tex.you} plateAt={[JAR.you.x + 0.11, TOP, JAR.you.z]} plateRy={Math.PI / 2} />

      {/* the folk: a farmer with grain on the path, the staker at their jar, the campaign's family at theirs */}
      <Folk rigs={folk} slot={0} color={PAL.sage} innerRef={walker} position={[WALK[0][0], TOP, WALK[0][1]]}>
        <mesh position={[0, -0.05, 0.012]} scale={[1, 1.1, 0.8]} material={SACK}><sphereGeometry args={[0.02, 10, 8]} /></mesh>
      </Folk>
      <Folk rigs={folk} slot={4} color={PAL.teal} position={[0.665, TOP, 0.03]} ry={Math.atan2(-0.09, -0.16)} />
      <Folk rigs={folk} slot={5} color={PAL.rose} position={[0.38, TOP, 0.38]} ry={0.9} />
      <Folk rigs={folk} slot={6} color={PAL.ochre} position={[0.41, TOP, 0.42]} ry={0.6} s={0.36} />

      {/* trees, bushes and a picket fence along the lane */}
      <Tree x={0.47} z={-0.42} s={1.3} y={TOP + 0.05} />
      <Tree x={0.63} z={-0.33} s={1.1} y={TOP + 0.04} />
      <Tree x={-0.66} z={-0.1} s={1.2} y={TOP + 0.03} />
      <Tree x={-0.33} z={-0.44} s={0.9} />
      <Tree x={0.66} z={0.42} s={0.9} />
      <Tree x={0.19} z={0.42} s={0.85} y={TOP + 0.02} />
      <Tree x={-0.66} z={0.42} s={0.8} />
      {[[-0.12, 0.3], [0.33, -0.2], [-0.34, 0.06], [0.68, 0.18]].map(([x, z]) => (
        <mesh key={`${x}${z}`} position={[x, TOP + 0.012, z]} scale={[1, 0.7, 1]} material={mat(PAL.leaf2)}><icosahedronGeometry args={[0.022, 1]} /></mesh>
      ))}
      {Array.from({ length: 7 }, (_, k) => (
        <Part key={k} position={[0.34 + k * 0.05, TOP + 0.022, 0.462]} material={mat(PAL.cream)}><boxGeometry args={[0.008, 0.044, 0.008]} /></Part>
      ))}
      {[0.018, 0.034].map((y) => (
        <Part key={y} position={[0.49, TOP + y, 0.462]} material={mat(PAL.cream)}><boxGeometry args={[0.31, 0.005, 0.004]} /></Part>
      ))}
    </group>
  );
}
