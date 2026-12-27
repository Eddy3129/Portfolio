"use client";

// The halves of the street rooms a visitor only reaches on foot. The front desk's waiting lounge: two buttoned leather
// sofas across a low table, on a rug, under a standing lamp. The study's far side: a daybed (羅漢床) on the street
// wall, a game of weiqi left half played with its drum stools, and cases of thread-bound books.
import { useMemo } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { silkTexture } from "./Studio";
import { BAKE } from "@/lib/centre/bake";
import { CASTS } from "@/lib/centre/lit";

const S = (color, roughness = 0.7, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
const M = {
  leather: S("#6b3420", 0.42),
  leatherDark: S("#4f2516", 0.45),
  walnut: S("#4e3322", 0.5),
  brass: S("#b8904f", 0.3, { metalness: 0.85 }),
  shade: S("#f0dcb4", 0.9, { emissive: "#ffcf8a", emissiveIntensity: 0.9, side: THREE.DoubleSide }),
  paper: S("#e9e0cd", 0.9),
  green: S("#2f4a3a", 0.8),
  red: S("#7c2c24", 0.8),
  hua: S("#5a2a1c", 0.42),
  zitan: S("#2c1712", 0.45),
  cushion: S("#8a2b22", 0.85),
  gold: S("#b28a45", 0.5, { metalness: 0.5 }),
  board: S("#c39a5a", 0.55),
  black: S("#17161a", 0.3),
  white: S("#eeeae0", 0.3),
  blue: S("#2b4a66", 0.8),
  celadon: S("#9dbba6", 0.25),
};
const rand = (k) => {
  const x = Math.sin(k * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
};
const Box = ({ s, m, ...p }) => <mesh material={m} {...p}><boxGeometry args={s} /></mesh>;
const Cyl = ({ r, r2 = r, h, m, seg = 24, ...p }) => <mesh material={m} {...p}><cylinderGeometry args={[r2, r, h, seg]} /></mesh>;
// rounded blocks, made once per size
const soft = {};
const Soft = ({ s, r = 0.05, m, ...p }) => {
  const key = [...s, r].join();
  return <mesh geometry={(soft[key] ??= new RoundedBoxGeometry(...s, 3, r))} material={m} {...p} />;
};
// many of one shape: [x, y, z, sx, sy, sz, colour?]
function Many({ list, m, children }) {
  const fill = (el) => {
    if (!el) return;
    const o = new THREE.Object3D(), c = new THREE.Color();
    list.forEach(([x, y, z, sx, sy, sz, colour], i) => {
      o.position.set(x, y, z);
      o.scale.set(sx, sy, sz);
      o.updateMatrix();
      el.setMatrixAt(i, o.matrix);
      if (colour) el.setColorAt(i, c.set(colour));
    });
    el.instanceMatrix.needsUpdate = true;
    if (el.instanceColor) el.instanceColor.needsUpdate = true;
  };
  return <instancedMesh ref={fill} args={[undefined, m, list.length]} frustumCulled={false}>{children}</instancedMesh>;
}

function rug(field, line, mark, motif) {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = 700;
  const g = c.getContext("2d");
  g.fillStyle = field;
  g.fillRect(0, 0, 1024, 700);
  for (const [i, w] of [[26, 12], [58, 4], [104, 4]]) {
    g.strokeStyle = line;
    g.lineWidth = w;
    g.strokeRect(i, i, 1024 - 2 * i, 700 - 2 * i);
  }
  motif(g, mark);
  // the pile: a fine unevenness
  for (let i = 0; i < 9000; i++) {
    g.fillStyle = rand(i) > 0.5 ? "rgba(255,240,215,0.05)" : "rgba(0,0,0,0.07)";
    g.fillRect(rand(i + 1) * 1024, rand(i + 2) * 700, 2, 4);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
const Rug = ({ map, w, d, ...p }) => (
  <mesh rotation-x={-Math.PI / 2} {...p}>
    <planeGeometry args={[w, d]} />
    <meshStandardMaterial map={map} roughness={1} />
  </mesh>
);

// a Chesterfield: rolled arms and back, a row of buttons in the back, two seat cushions, turned feet
function Sofa(p) {
  const W = 2.1, buttons = [];
  for (let r = 0; r < 2; r++) for (let k = 0; k < 9 - r; k++) buttons.push([-0.8 + r * 0.1 + k * 0.2, 0.56 + r * 0.11, -0.262, 1, 1, 0.5]);
  return (
    <group {...p}>
      <Soft s={[W, 0.24, 0.86]} m={M.leatherDark} position-y={0.24} />
      {[-0.44, 0.44].map((x) => <Soft key={x} s={[0.87, 0.17, 0.66]} r={0.07} m={M.leather} position={[x, 0.43, 0.07]} />)}
      <Soft s={[W - 0.3, 0.5, 0.2]} r={0.08} m={M.leather} position={[0, 0.55, -0.36]} />
      <mesh material={M.leather} position={[0, 0.78, -0.4]} rotation-z={Math.PI / 2}><capsuleGeometry args={[0.105, W - 0.25, 6, 18]} /></mesh>
      {[-1, 1].map((s) => (
        <group key={s} position-x={s * (W / 2 - 0.1)}>
          <Soft s={[0.2, 0.46, 0.84]} r={0.07} m={M.leather} position={[0, 0.42, 0]} />
          <mesh material={M.leather} position={[s * 0.02, 0.66, 0]} rotation-x={Math.PI / 2}><capsuleGeometry args={[0.11, 0.62, 6, 18]} /></mesh>
          {[-0.34, 0.34].map((z) => <Cyl key={z} r={0.022} r2={0.036} h={0.13} m={M.walnut} position={[-s * 0.02, 0.065, z]} seg={12} />)}
        </group>
      ))}
      <Many list={buttons} m={M.leatherDark}><sphereGeometry args={[0.016, 8, 6]} /></Many>
    </group>
  );
}

function Lounge() {
  const map = useMemo(() => rug("#31483f", "#c8a45c", "#b7603f", (g, mark) => {
    for (let x = 0; x < 9; x++) for (let y = 0; y < 5; y++) {
      const cx = 160 + x * 88, cy = 166 + y * 92;
      g.fillStyle = (x + y) % 2 ? mark : "#c8a45c";
      g.beginPath();
      g.moveTo(cx, cy - 22);
      g.lineTo(cx + 16, cy);
      g.lineTo(cx, cy + 22);
      g.lineTo(cx - 16, cy);
      g.fill();
    }
  }), []);
  return (
    <group position={[17.6, 0, -1.4]}>
      <Rug map={map} w={4.6} d={3.3} position-y={0.032} />
      <Sofa position={[0, 0, -1.25]} />
      <Sofa position={[0, 0, 1.25]} rotation-y={Math.PI} />
      {/* the low table: a walnut frame, a glass top, the day's reading */}
      <Soft s={[1.25, 0.045, 0.62]} r={0.02} m={M.walnut} position-y={0.42} />
      <Box s={[1.05, 0.025, 0.46]} m={M.walnut} position-y={0.16} />
      {[-1, 1].flatMap((x) => [-1, 1].map((z) => <Cyl key={x + "," + z} r={0.018} r2={0.026} h={0.4} m={M.walnut} position={[x * 0.55, 0.2, z * 0.25]} seg={12} />))}
      {[[-0.32, 0.03, "green", 0.2], [-0.31, 0.055, "paper", 0.05], [-0.33, 0.078, "red", -0.12]].map(([x, y, m, r]) => <Box key={y} s={[0.3, 0.022, 0.22]} m={M[m]} position={[x, 0.43 + y, 0.04]} rotation-y={r} />)}
      <Cyl r={0.05} r2={0.085} h={0.11} m={M.celadon} position={[0.3, 0.5, -0.04]} />
      {/* the lamp between the sofas' far ends */}
      <group position={[1.65, 0, 0]}>
        <Cyl r={0.17} r2={0.15} h={0.03} m={M.brass} position-y={0.05} />
        <Cyl r={0.013} h={1.5} m={M.brass} position-y={0.8} seg={12} />
        <Cyl r={0.27} r2={0.17} h={0.3} m={M.shade} position-y={1.6} />
        <pointLight position-y={1.6} intensity={7} distance={8} color="#ffcf94" />
      </group>
    </group>
  );
}

// the stones of a game in its middle: [column, row] on the 19-line board, black then white
const BLACK = [[3, 3], [15, 3], [3, 15], [9, 3], [13, 5], [5, 13], [6, 14], [10, 9], [9, 10], [15, 10], [14, 11], [5, 6], [6, 6], [11, 13]];
const WHITE = [[15, 15], [2, 5], [4, 5], [13, 2], [12, 4], [9, 9], [8, 10], [13, 14], [15, 12], [16, 10], [5, 7], [4, 13], [6, 15], [10, 12]];
function boardTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 512;
  const g = c.getContext("2d");
  g.fillStyle = "#c9a25f";
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 60; i++) {
    g.fillStyle = `rgba(110, 70, 25, ${0.04 + rand(i) * 0.08})`;
    g.fillRect(0, rand(i + 7) * 512, 512, 1 + rand(i + 9) * 4);
  }
  g.fillStyle = "#2b1c0e";
  for (let i = 0; i < 19; i++) {
    g.fillRect(26 + i * 25.5, 26, 1.5, 460);
    g.fillRect(26, 26 + i * 25.5, 460, 1.5);
  }
  for (const x of [3, 9, 15]) for (const y of [3, 9, 15]) {
    g.beginPath();
    g.arc(26.7 + x * 25.5, 26.7 + y * 25.5, 4, 0, 7);
    g.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
function Weiqi(p) {
  const map = useMemo(() => boardTexture(), []), H = 0.72;
  const stone = ([c, r]) => [-0.2 + (c / 18) * 0.4, H + 0.083, -0.2 + (r / 18) * 0.4, 1, 0.42, 1];
  return (
    <group {...p}>
      <Box s={[0.95, 0.045, 0.95]} m={M.hua} position-y={H} />
      <Box s={[0.86, 0.06, 0.86]} m={M.zitan} position-y={H - 0.05} />
      {[-1, 1].flatMap((x) => [-1, 1].map((z) => (
        <group key={x + "," + z} position={[x * 0.4, 0, z * 0.4]}>
          <Box s={[0.055, H - 0.06, 0.055]} m={M.hua} position-y={(H - 0.06) / 2} />
          <Box s={[0.07, 0.04, 0.07]} m={M.hua} position={[-x * 0.006, 0.02, -z * 0.006]} />
        </group>
      )))}
      <Box s={[0.46, 0.055, 0.46]} m={M.board} position-y={H + 0.05} />
      <mesh position-y={H + 0.0785} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[0.446, 0.446]} />
        <meshStandardMaterial map={map} roughness={0.5} />
      </mesh>
      <Many list={BLACK.map(stone)} m={M.black}><sphereGeometry args={[0.0104, 14, 10]} /></Many>
      <Many list={WHITE.map(stone)} m={M.white}><sphereGeometry args={[0.0104, 14, 10]} /></Many>
      {/* the bowls, a lid beside each */}
      {[[0.33, 0.2, "black"], [-0.33, -0.2, "white"]].map(([x, z, m]) => (
        <group key={m} position={[x, H + 0.022, z]}>
          <Cyl r={0.045} r2={0.062} h={0.07} m={M.zitan} position-y={0.035} />
          <Cyl r={0.052} h={0.006} m={M[m]} position-y={0.069} />
          <Cyl r={0.06} h={0.012} m={M.zitan} position={[0, 0.006, -Math.sign(z) * 0.16]} />
        </group>
      ))}
      {[[0, 0.92], [0, -0.92], [0.95, 0.1]].map(([x, z]) => <Drum key={x + "," + z} position={[x, 0, z]} />)}
    </group>
  );
}
// a drum stool (坐墩): a barrel swelling at the waist, two rows of studs, a silk pad
const DRUM = new THREE.LatheGeometry([[0, 0], [0.15, 0], [0.165, 0.03], [0.2, 0.14], [0.21, 0.23], [0.2, 0.32], [0.165, 0.43], [0.15, 0.46], [0, 0.46]].map(([x, y]) => new THREE.Vector2(x, y)), 32);
function Drum(p) {
  const studs = [0.06, 0.4].flatMap((y) => Array.from({ length: 20 }, (_, k) => [Math.cos((k / 10) * Math.PI) * 0.176, y, Math.sin((k / 10) * Math.PI) * 0.176, 1, 1, 1]));
  return (
    <group {...p}>
      <mesh geometry={DRUM} material={M.hua} />
      <Many list={studs} m={M.gold}><sphereGeometry args={[0.009, 6, 5]} /></Many>
      <Cyl r={0.155} r2={0.14} h={0.035} m={M.cushion} position-y={0.475} />
    </group>
  );
}

// the daybed: a deep seat between low panelled rails, a silk mat and bolsters, the small table (炕几) with a teacup
function Daybed(p) {
  const W = 2.1, D = 1.0, H = 0.46;
  return (
    <group {...p}>
      <Box s={[W, 0.07, D]} m={M.hua} position-y={H} />
      <Box s={[W - 0.08, 0.05, D - 0.08]} m={M.zitan} position-y={H - 0.06} />
      <Box s={[W - 0.02, 0.09, 0.03]} m={M.hua} position={[0, H - 0.12, D / 2 - 0.03]} />
      {[-1, 1].flatMap((x) => [-1, 1].map((z) => <Box key={x + "," + z} s={[0.1, H - 0.07, 0.1]} m={M.hua} position={[x * (W / 2 - 0.07), (H - 0.07) / 2, z * (D / 2 - 0.07)]} />))}
      {/* the rails: three panels behind, stepping up to the middle, one at each end */}
      {[[-0.7, 0.68, 0.36], [0, 0.74, 0.48], [0.7, 0.68, 0.36]].map(([x, w, h]) => (
        <group key={x} position={[x, H + 0.035 + h / 2, -D / 2 + 0.03]}>
          <Box s={[w, h, 0.045]} m={M.hua} />
          <Box s={[w - 0.12, h - 0.12, 0.055]} m={M.zitan} />
        </group>
      ))}
      {[-1, 1].map((s) => (
        <group key={s} position={[s * (W / 2 - 0.03), H + 0.175, -0.04]}>
          <Box s={[0.045, 0.28, D - 0.12]} m={M.hua} />
          <Box s={[0.055, 0.17, D - 0.26]} m={M.zitan} />
        </group>
      ))}
      <Soft s={[W - 0.16, 0.05, D - 0.12]} r={0.02} m={M.cushion} position={[0, H + 0.055, 0.03]} />
      {[-1, 1].map((s) => (
        <group key={s} position={[s * 0.78, H + 0.17, 0.02]} rotation-x={Math.PI / 2}>
          <Cyl r={0.095} h={0.56} m={M.cushion} />
          {[-1, 1].map((e) => <Cyl key={e} r={0.07} h={0.012} m={M.gold} position-y={e * 0.284} />)}
        </group>
      ))}
      <group position={[0, H + 0.08, 0.02]}>
        <Box s={[0.62, 0.03, 0.4]} m={M.hua} position-y={0.22} />
        {[-1, 1].flatMap((x) => [-1, 1].map((z) => <Box key={x + "," + z} s={[0.035, 0.21, 0.035]} m={M.hua} position={[x * 0.27, 0.105, z * 0.16]} />))}
        <Cyl r={0.022} r2={0.036} h={0.042} m={M.white} position={[0.16, 0.256, 0.05]} />
        <Cyl r={0.045} r2={0.05} h={0.008} m={M.white} position={[0.16, 0.239, 0.05]} />
        <Box s={[0.18, 0.03, 0.25]} m={M.blue} position={[-0.13, 0.25, 0]} rotation-y={0.15} />
      </group>
    </group>
  );
}

// a bookcase (書格): open shelves of thread-bound books lying flat in their stacks, as they are kept, title slips out
const COVERS = ["#2b4a66", "#34566f", "#243c55", "#5a4630", "#3b5a52"];
function Bookcase({ seed = 1, ...p }) {
  const W = 1.7, H = 2.2, D = 0.4, rows = [0.12, 0.62, 1.12, 1.62];
  const { books, slips } = useMemo(() => {
    const books = [], slips = [];
    rows.forEach((y, r) => {
      for (let c = 0; c < 5; c++) {
        const k = seed * 97 + r * 11 + c;
        if (rand(k) < 0.16) continue;
        const n = 3 + Math.floor(rand(k + 1) * 6);
        for (let i = 0; i < n; i++) {
          const x = -0.64 + c * 0.32, h = 0.036, yy = y + 0.022 + i * 0.038 + h / 2, z = (rand(k + i * 3) - 0.5) * 0.03;
          books.push([x + (rand(k + i) - 0.5) * 0.012, yy, z, 0.26, h, 0.31, COVERS[Math.floor(rand(k + 5) * COVERS.length)]]);
          slips.push([x + 0.06, yy, z + 0.157, 0.05, 0.022, 0.002]);
        }
      }
    });
    return { books, slips };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [seed]);
  return (
    <group {...p}>
      {[-1, 1].flatMap((x) => [-1, 1].map((z) => <Box key={x + "," + z} s={[0.045, H, 0.045]} m={M.hua} position={[x * (W / 2 - 0.022), H / 2, z * (D / 2 - 0.022)]} />))}
      {[...rows, H - 0.02].map((y) => <Box key={y} s={[W, 0.032, D]} m={M.hua} position-y={y} />)}
      <Box s={[W - 0.05, H - 0.14, 0.014]} m={M.zitan} position={[0, H / 2 + 0.05, -D / 2 + 0.02]} />
      <Many list={books} m={BOOK}><boxGeometry /></Many>
      <Many list={slips} m={M.paper}><boxGeometry /></Many>
    </group>
  );
}
const BOOK = S("#ffffff", 0.85);

function StudyFar() {
  const silk = useMemo(() => silkTexture(), []);
  const map = useMemo(() => rug("#5c1f1a", "#c39a55", "#d9b46a", (g, mark) => {
    // a round medallion of linked frets in the middle, a quarter of one in each corner
    g.strokeStyle = mark;
    g.lineWidth = 6;
    for (const [x, y, r] of [[512, 350, 150], [512, 350, 118], [512, 350, 52]]) {
      g.beginPath();
      g.arc(x, y, r, 0, 7);
      g.stroke();
    }
    for (let k = 0; k < 12; k++) {
      g.save();
      g.translate(512, 350);
      g.rotate((k / 12) * Math.PI * 2);
      g.strokeRect(68, -16, 34, 32);
      g.strokeRect(78, -7, 14, 14);
      g.restore();
    }
    for (const [x, y] of [[106, 106], [918, 106], [106, 594], [918, 594]]) for (const r of [90, 66]) {
      g.beginPath();
      g.arc(x, y, r, 0, 7);
      g.save();
      g.clip();
      g.restore();
      g.stroke();
    }
  }), []);
  return (
    <group>
      <Rug map={map} w={4.8} d={3.3} position={[-10.4, 0.032, 0.5]} />
      <Weiqi position={[-10.4, 0, 0.5]} rotation-y={0.12} />
      <Daybed position={[-16.6, 0, 3.05]} rotation-y={Math.PI} />
      <Bookcase seed={1} position={[-5.6, 0, 3.45]} rotation-y={Math.PI} />
      <Bookcase seed={4} position={[-3.8, 0, 3.45]} rotation-y={Math.PI} />
      {/* a standing lantern by the daybed and one by the books */}
      {[[-14.9, 3.2, 15], [-7.2, 3.2, 0]].map(([x, z, light]) => (
        <group key={x} position={[x, 0, z]}>
          {[0, Math.PI / 2].map((r) => <Box key={r} s={[0.46, 0.05, 0.06]} m={M.zitan} position-y={0.03} rotation-y={r} />)}
          <Cyl r={0.02} h={1.4} m={M.zitan} position-y={0.73} seg={10} />
          {[1.42, 1.84].map((y) => <Box key={y} s={[0.36, 0.03, 0.36]} m={M.zitan} position-y={y} />)}
          <mesh position-y={1.63}>
            <boxGeometry args={[0.31, 0.4, 0.31]} />
            <meshStandardMaterial map={silk} emissiveMap={silk} emissive="#ffffff" emissiveIntensity={1.1} roughness={0.9} />
          </mesh>
          {light > 0 && <pointLight {...CASTS} position={[0.6, 2, -1.2]} intensity={light} distance={12} color="#ffcf94" />}
        </group>
      ))}
    </group>
  );
}

export default function Furnish() {
  return (
    <group userData={BAKE}>
      <Lounge />
      <StudyFar />
    </group>
  );
}
