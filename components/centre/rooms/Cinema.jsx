"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { ROOMS, SCREEN, WALL_H, BOOTH, PROJECTOR_AT, SEATING } from "@/lib/centre/world";
import { blinkAt } from "@/lib/centre/projector-model";
import { getCentre } from "@/lib/centre/store";
import Projector3D from "./Projector3D";

const R = ROOMS.cinema;
const { rows: ROWS, row0: ROW0, rowD: ROW_D, rise: RISE, seatW: SEAT_W } = SEATING;
const BRASS = { color: "#a8875a", metalness: 0.75, roughness: 0.35 };

// One seat: cushion, back and arms, rounded, merged so a whole room of them is one instanced draw.
function seatGeometry() {
  const parts = [];
  const add = (g, x, y, z, rx = 0) => {
    if (rx) g.rotateX(rx);
    g.translate(x, y, z);
    parts.push(g.toNonIndexed());
  };
  add(new RoundedBoxGeometry(0.5, 0.14, 0.5, 2, 0.05), 0, 0.46, 0.02);
  add(new RoundedBoxGeometry(0.52, 0.66, 0.1, 2, 0.05), 0, 0.82, 0.3, -0.18);
  add(new RoundedBoxGeometry(0.06, 0.08, 0.46, 1, 0.025), -0.28, 0.66, 0.06);
  add(new RoundedBoxGeometry(0.06, 0.08, 0.46, 1, 0.025), 0.28, 0.66, 0.06);
  add(new RoundedBoxGeometry(0.05, 0.42, 0.06, 1, 0.02), -0.28, 0.21, 0.06);
  add(new RoundedBoxGeometry(0.05, 0.42, 0.06, 1, 0.02), 0.28, 0.21, 0.06);
  const g = mergeGeometries(parts.map((p) => { p.deleteAttribute("uv"); return p; }));
  g.computeVertexNormals();
  return g;
}

function Seating() {
  const ref = useRef();
  const { geo, matrices, count } = useMemo(() => {
    const geo = seatGeometry();
    const m = new THREE.Matrix4(), list = [];
    for (let r = 0; r < ROWS; r++) {
      const z = ROW0 + r * ROW_D, y = r * RISE;
      for (let i = 0; i < 22; i++) {
        const x = R.x0 + 1.8 + i * SEAT_W + (i >= 11 ? 1.1 : 0); // a centre aisle
        if (x > R.x1 - 1.6) continue;
        m.makeTranslation(x, y, z);
        list.push(m.clone());
      }
    }
    return { geo, matrices: list, count: list.length };
  }, []);
  return (
    <instancedMesh
      ref={(node) => {
        ref.current = node;
        if (!node) return;
        matrices.forEach((m, i) => node.setMatrixAt(i, m));
        node.instanceMatrix.needsUpdate = true;
      }}
      args={[geo, undefined, count]}
    >
      <meshStandardMaterial color="#6e1620" roughness={0.78} />
    </instancedMesh>
  );
}

function Risers() {
  // stepped floor under the rows, with a step light at each aisle end
  return (
    <group>
      {Array.from({ length: ROWS }, (_, r) => {
        const z = ROW0 + r * ROW_D, h = r * RISE;
        if (!h) return null;
        return (
          <group key={r}>
            <mesh position={[(R.x0 + R.x1) / 2, h / 2, z + 0.2]}>
              <boxGeometry args={[R.x1 - R.x0 - 0.4, h, ROW_D]} />
              <meshStandardMaterial color="#2c1013" roughness={1} />
            </mesh>
            {[R.x0 + 1.1, R.x1 - 1.0, R.x0 + 1.8 + 11 * SEAT_W + 0.55].map((x, i) => (
              <mesh key={i} position={[x, h - 0.12, z - ROW_D / 2 + 0.19]}>
                <boxGeometry args={[0.22, 0.05, 0.02]} />
                <meshBasicMaterial color={[2.2, 1.4, 0.6]} toneMapped={false} />
              </mesh>
            ))}
          </group>
        );
      })}
    </group>
  );
}

// IMAX: no curtains or proscenium; the screen runs wall to wall, framed by black masking and a low stage lip.
function Masking() {
  const sx = SCREEN.cx, bottom = SCREEN.cy - SCREEN.h / 2;
  return (
    <group>
      <mesh position={[(R.x0 + R.x1) / 2, WALL_H / 2, SCREEN.z - 0.06]}>
        <planeGeometry args={[R.x1 - R.x0, WALL_H]} />
        <meshStandardMaterial color="#030303" roughness={1} />
      </mesh>
      {/* stage lip under the screen, with a brass nosing and a row of footlights */}
      <mesh position={[(R.x0 + R.x1) / 2, (bottom - 0.25) / 2, SCREEN.z + 1.2]}>
        <boxGeometry args={[R.x1 - R.x0 - 0.4, bottom - 0.25, 2.4]} />
        <meshStandardMaterial color="#0e0d0c" roughness={0.7} />
      </mesh>
      <mesh position={[(R.x0 + R.x1) / 2, bottom - 0.26, SCREEN.z + 2.42]}>
        <boxGeometry args={[R.x1 - R.x0 - 0.4, 0.05, 0.06]} />
        <meshStandardMaterial {...BRASS} />
      </mesh>
      {Array.from({ length: 30 }, (_, i) => (
        <mesh key={i} position={[R.x0 + 0.8 + i * ((R.x1 - R.x0 - 1.6) / 29), bottom - 0.5, SCREEN.z + 2.45]}>
          <sphereGeometry args={[0.03, 8, 8]} />
          <meshBasicMaterial color={[2.2, 1.6, 0.9]} toneMapped={false} />
        </mesh>
      ))}
      {/* speaker stacks just outside the screen's edges */}
      {[sx - SCREEN.w / 2 - 0.55, sx + SCREEN.w / 2 + 0.55].map((x) => (
        <mesh key={x} position={[x, SCREEN.cy, SCREEN.z + 0.2]}>
          <boxGeometry args={[0.7, SCREEN.h * 0.9, 0.4]} />
          <meshStandardMaterial color="#080808" roughness={0.9} />
        </mesh>
      ))}
    </group>
  );
}

// Fabric acoustic panels down the left wall with brass-capped sconces between them.
function WallPanels() {
  const panels = [];
  for (let i = 0; i < 6; i++) {
    const z = -30 + i * 3.1;
    panels.push(
      <group key={i}>
        <mesh position={[R.x0 + 0.24, 7.5, z]}>
          <boxGeometry args={[0.12, 11, 2.6]} />
          <meshStandardMaterial color="#2a1517" roughness={1} />
        </mesh>
        {i < 5 && (
          <group position={[R.x0 + 0.3, 4.4, z + 1.55]}>
            <mesh>
              <cylinderGeometry args={[0.12, 0.18, 0.5, 20, 1, true]} />
              <meshStandardMaterial {...BRASS} side={THREE.DoubleSide} />
            </mesh>
            <mesh position-y={0.05}>
              <sphereGeometry args={[0.08, 12, 12]} />
              <meshBasicMaterial color={[3, 1.9, 1]} toneMapped={false} />
            </mesh>
          </group>
        )}
      </group>
    );
  }
  return <group>{panels}</group>;
}

// The screen surface: its glow follows the projector's lamp and the douser, and it lights the room.
function ScreenSurface({ active }) {
  const mat = useRef(), light = useRef();
  useFrame((_, dt) => {
    const { lamp } = getCentre();
    const target = active ? lamp * blinkAt(performance.now() / 1000) : 0.25;
    const m = mat.current;
    m.userData.v = (m.userData.v ?? 0.25) + (target - (m.userData.v ?? 0.25)) * (1 - Math.exp(-dt / 0.03));
    const v = m.userData.v;
    m.emissiveIntensity = 0.12 + 0.55 * v;
    light.current.intensity = 1 + 9 * v;
  });
  return (
    <group>
      <mesh position={[SCREEN.cx, SCREEN.cy, SCREEN.z]}>
        <planeGeometry args={[SCREEN.w, SCREEN.h]} />
        <meshStandardMaterial ref={mat} color="#d9d4ca" emissive="#cdbfa6" emissiveIntensity={0.3} roughness={0.9} />
      </mesh>
      <rectAreaLight ref={light} args={["#ffe3bd", 3, SCREEN.w, SCREEN.h]} position={[SCREEN.cx, SCREEN.cy, SCREEN.z + 0.05]} rotation-y={0} />
    </group>
  );
}

// The projection booth on the back wall: a box with a wide glass window, lit warm inside.
function Booth() {
  const B = BOOTH, W = B.win, cx = (B.x0 + B.x1) / 2, w = B.x1 - B.x0, d = B.z1 - B.z0;
  const WALL = { color: "#1e1b19", roughness: 0.85 };
  const front = [
    // the front face around the window: below, above, left, right
    [cx, (B.y0 + W.y0) / 2, w, W.y0 - B.y0],
    [cx, (W.y1 + B.y1) / 2, w, B.y1 - W.y1],
    [(B.x0 + W.x0) / 2, (W.y0 + W.y1) / 2, W.x0 - B.x0, W.y1 - W.y0],
    [(W.x1 + B.x1) / 2, (W.y0 + W.y1) / 2, B.x1 - W.x1, W.y1 - W.y0],
  ];
  return (
    <group>
      {front.map(([x, y, sw, sh], i) => (
        <mesh key={i} position={[x, y, B.z0 + 0.08]}>
          <boxGeometry args={[sw, sh, 0.16]} />
          <meshStandardMaterial {...WALL} />
        </mesh>
      ))}
      {/* window frame and glass */}
      {[[W.x0, W.x1, W.y0, W.y0], [W.x0, W.x1, W.y1, W.y1], [W.x0, W.x0, W.y0, W.y1], [W.x1, W.x1, W.y0, W.y1]].map(([a, b, c, e], i) => (
        <mesh key={i} position={[(a + b) / 2, (c + e) / 2, B.z0 - 0.01]}>
          <boxGeometry args={[Math.max(0.06, b - a + 0.06), Math.max(0.06, e - c + 0.06), 0.06]} />
          <meshStandardMaterial {...BRASS} />
        </mesh>
      ))}
      <mesh position={[cx, (W.y0 + W.y1) / 2, B.z0 + 0.04]}>
        <planeGeometry args={[W.x1 - W.x0, W.y1 - W.y0]} />
        <meshStandardMaterial color="#9fb4c0" transparent opacity={0.08} roughness={0.05} metalness={0.3} depthWrite={false} />
      </mesh>
      {/* floor, back, sides and roof of the booth */}
      <mesh position={[cx, B.floor - 0.05, (B.z0 + B.z1) / 2]}><boxGeometry args={[w, 0.1, d]} /><meshStandardMaterial color="#141210" roughness={0.9} /></mesh>
      <mesh position={[cx, (B.y0 + B.y1) / 2, B.z1 - 0.08]}><boxGeometry args={[w, B.y1 - B.y0, 0.16]} /><meshStandardMaterial {...WALL} /></mesh>
      {[B.x0 + 0.08, B.x1 - 0.08].map((x) => (
        <mesh key={x} position={[x, (B.y0 + B.y1) / 2, (B.z0 + B.z1) / 2]}><boxGeometry args={[0.16, B.y1 - B.y0, d]} /><meshStandardMaterial {...WALL} /></mesh>
      ))}
      <mesh position={[cx, B.y1 - 0.08, (B.z0 + B.z1) / 2]}><boxGeometry args={[w, 0.16, d]} /><meshStandardMaterial {...WALL} /></mesh>
      {/* the projectionist's lamp and a rack of film cans */}
      <pointLight position={[cx + 2.6, B.y1 - 0.6, B.z1 - 0.8]} intensity={5} distance={6} color="#ffcf91" />
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i} position={[B.x1 - 0.8, B.floor + 0.25 + i * 0.12, B.z1 - 0.7]} rotation-x={Math.PI / 2}>
          <cylinderGeometry args={[0.24, 0.24, 0.09, 32]} />
          <meshStandardMaterial color="#5c6066" metalness={0.8} roughness={0.35} />
        </mesh>
      ))}
    </group>
  );
}

// A few people in the rows ahead, dark against the screen, so the seat reads as a seat in an audience.
function Audience() {
  const people = useMemo(() => {
    const picks = [[1, 4], [1, 15], [2, 8], [2, 18], [3, 2], [3, 12], [4, 6], [4, 16], [4, 10], [5, 3], [5, 19], [6, 16], [6, 7], [7, 10], [7, 18]];
    return picks.map(([row, i]) => {
      const x = R.x0 + 1.8 + i * SEAT_W + (i >= 11 ? 1.1 : 0);
      return { x, y: row * RISE, z: ROW0 + row * ROW_D, lean: ((i * 37) % 7 - 3) * 0.03, tall: 0.92 + ((i * 13) % 5) * 0.03 };
    });
  }, []);
  return people.map((p, n) => (
    <group key={n} position={[p.x, p.y, p.z + 0.12]} rotation-z={p.lean} scale-y={p.tall}>
      <mesh position-y={0.86}>
        <capsuleGeometry args={[0.2, 0.34, 6, 16]} />
        <meshStandardMaterial color="#0d0c0c" roughness={0.9} />
      </mesh>
      <mesh position-y={1.3}>
        <sphereGeometry args={[0.115, 20, 16]} />
        <meshStandardMaterial color="#121010" roughness={0.75} />
      </mesh>
    </group>
  ));
}

// The cinema's back wall above the partitions. The lobby view looks in over a low wall, so this rises
// out of the partition when you enter the cinema and sinks back when you leave.
function BackWall({ active }) {
  const g = useRef();
  useFrame((_, dt) => {
    const k = g.current.userData;
    k.v = (k.v ?? 0) + ((active ? 1 : 0) - (k.v ?? 0)) * (1 - Math.exp(-dt / 0.35));
    g.current.scale.y = Math.max(0.001, k.v);
    g.current.visible = k.v > 0.002;
  });
  const y0 = 4.6, B = BOOTH;
  const parts = [[R.x0, B.x0, y0, WALL_H], [B.x1, R.x1, y0, WALL_H], [B.x0, B.x1, B.y1, WALL_H], [B.x0, B.x1, y0, B.y0]];
  return (
    <group ref={g} position-y={y0}>
      {parts.map(([x0, x1, a, b], i) => (
        <mesh key={i} position={[(x0 + x1) / 2, (a + b) / 2 - y0, -12.05]}>
          <boxGeometry args={[x1 - x0, b - a, 0.3]} />
          <meshStandardMaterial color="#1b1817" roughness={0.92} />
        </mesh>
      ))}
    </group>
  );
}

// The ceiling: dark acoustic tiles in a grid with a small warm downlight in every fourth, high over the house. Only
// seen from inside (from the seat, looking up or back), never from the overview.
function Ceiling() {
  const g = useRef();
  const tex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const k = c.getContext("2d");
    k.fillStyle = "#000";
    k.fillRect(0, 0, 256, 256);
    // the downlight: a tiny bright lens in a dim halo
    const gr = k.createRadialGradient(128, 128, 0, 128, 128, 30);
    gr.addColorStop(0, "#fff");
    gr.addColorStop(0.18, "#ffcf8a");
    gr.addColorStop(0.4, "rgba(120,70,20,0.35)");
    gr.addColorStop(1, "rgba(0,0,0,0)");
    k.fillStyle = gr;
    k.fillRect(0, 0, 256, 256);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set((R.x1 - R.x0) / 2.4, (R.z1 - R.z0) / 2.4);
    const tiles = document.createElement("canvas");
    tiles.width = tiles.height = 128;
    const q = tiles.getContext("2d");
    q.fillStyle = "#151112";
    q.fillRect(0, 0, 128, 128);
    q.fillStyle = "#070606";
    q.fillRect(0, 0, 128, 3);
    q.fillRect(0, 0, 3, 128);
    for (let i = 0; i < 500; i++) {
      const r = (k) => {
        const x = Math.sin((i * 3 + k) * 127.1 + 311.7) * 43758.5453;
        return x - Math.floor(x);
      };
      q.fillStyle = `rgba(255,255,255,${r(0) * 0.03})`;
      q.fillRect(r(1) * 128, r(2) * 128, 1, 1);
    }
    const tt = new THREE.CanvasTexture(tiles);
    tt.colorSpace = THREE.SRGBColorSpace;
    tt.wrapS = tt.wrapT = THREE.RepeatWrapping;
    tt.repeat.set((R.x1 - R.x0) / 1.2, (R.z1 - R.z0) / 1.2);
    return { glow: t, tiles: tt };
  }, []);
  useFrame(({ camera }) => {
    g.current.visible = camera.position.y < WALL_H - 0.2;
  });
  return (
    <group ref={g}>
      <mesh position={[(R.x0 + R.x1) / 2, WALL_H - 0.1, (R.z0 + R.z1) / 2]} rotation-x={Math.PI / 2}>
        <planeGeometry args={[R.x1 - R.x0, R.z1 - R.z0]} />
        <meshStandardMaterial map={tex.tiles} emissiveMap={tex.glow} emissive="#ffffff" emissiveIntensity={1.4} roughness={1} />
      </mesh>
    </group>
  );
}

export default function Cinema({ active }) {
  return (
    <group>
      <Masking />
      <Ceiling />
      <ScreenSurface active={active} />
      <Risers />
      <Seating />
      <Audience />
      <WallPanels />
      <BackWall active={active} />
      <Booth />
      <Projector3D position={PROJECTOR_AT} active={active} />
    </group>
  );
}
