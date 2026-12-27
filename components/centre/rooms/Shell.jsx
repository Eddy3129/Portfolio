"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { ROOMS, WALL_H } from "@/lib/centre/world";
import { getCentre, setCentre } from "@/lib/centre/store";
import { SFX } from "@/lib/sfx";
import { BAKE, LIVE } from "@/lib/centre/bake";

const T = 0.35; // wall thickness
const PART_H = 4.6; // partitions between rooms, cut so the overview sees in
const LOW = 1.1; // the street-side walls, cut to a sill

const FLOOR = {
  cinema: { color: "#3a1418", roughness: 1 }, // carpet
  museum: { color: "#262524", roughness: 0.28, metalness: 0.1 }, // polished concrete
  studio: { color: "#4a3324", roughness: 0.55 }, // oak boards
  desk: { color: "#3a3631", roughness: 0.4 }, // terrazzo
};

function Wall({ from, to, h, y0 = 0, color = "#1d1b1a" }) {
  // a straight wall between two floor points, with a skirting board and a cap
  const [x0, z0] = from, [x1, z1] = to;
  const len = Math.hypot(x1 - x0, z1 - z0), ang = Math.atan2(z1 - z0, x1 - x0);
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  return (
    <group position={[cx, y0, cz]} rotation-y={-ang}>
      <mesh position-y={h / 2}>
        <boxGeometry args={[len, h, T]} />
        <meshStandardMaterial color={color} roughness={0.92} />
      </mesh>
      <mesh position-y={0.09}>
        <boxGeometry args={[len, 0.18, T + 0.04]} />
        <meshStandardMaterial color="#0f0e0d" roughness={0.6} />
      </mesh>
      <mesh position-y={h + 0.03}>
        <boxGeometry args={[len + 0.02, 0.06, T + 0.08]} />
        <meshStandardMaterial color="#8c7350" metalness={0.7} roughness={0.38} />
      </mesh>
    </group>
  );
}

function Floor({ room, k }) {
  const mat = useRef();
  const glow = useMemo(() => new THREE.Color("#ffb547"), []);
  useFrame((_, dt) => {
    const on = getCentre().hoverRoom === k ? 1 : 0;
    const m = mat.current;
    m.userData.v = (m.userData.v ?? 0) + (on - (m.userData.v ?? 0)) * (1 - Math.exp(-dt / 0.18));
    m.emissive.copy(glow).multiplyScalar(0.14 * m.userData.v);
  });
  const w = room.x1 - room.x0, d = room.z1 - room.z0;
  return (
    <mesh userData={LIVE} position={[(room.x0 + room.x1) / 2, 0.02, (room.z0 + room.z1) / 2]} rotation-x={-Math.PI / 2}>
      <planeGeometry args={[w - T, d - T]} />
      <meshStandardMaterial ref={mat} {...FLOOR[k]} emissive="#000" />
    </mesh>
  );
}

// Invisible volumes that catch the pointer in the lobby view: hover lights the room, click enters it.
function Hotspots({ enabled }) {
  return Object.entries(ROOMS).map(([k, r]) => (
    <mesh
      key={k}
      visible={false}
      position={[(r.x0 + r.x1) / 2, 2, (r.z0 + r.z1) / 2]}
      onPointerOver={(e) => {
        if (!enabled) return;
        e.stopPropagation();
        if (getCentre().hoverRoom !== k) SFX.play("hover");
        setCentre({ hoverRoom: k });
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        if (!enabled) return;
        setCentre({ hoverRoom: null });
        document.body.style.cursor = "";
      }}
      onClick={(e) => {
        if (!enabled) return;
        e.stopPropagation();
        document.body.style.cursor = "";
        window.dispatchEvent(new CustomEvent("centre:navigate", { detail: r.route }));
      }}
    >
      <boxGeometry args={[r.x1 - r.x0 - 0.6, 4, r.z1 - r.z0 - 0.6]} />
    </mesh>
  ));
}

export default function Shell({ pathname }) {
  const { cinema, museum, studio, desk } = ROOMS;
  return (
    <group userData={BAKE}>
      {/* plinth the building stands on */}
      <mesh position={[0, -0.45, -15]}>
        <boxGeometry args={[46, 0.9, 40]} />
        <meshStandardMaterial color="#121110" roughness={0.9} />
      </mesh>
      <mesh position={[0, -0.02, -15]}>
        <boxGeometry args={[46.4, 0.06, 40.4]} />
        <meshStandardMaterial color="#8c7350" metalness={0.7} roughness={0.4} />
      </mesh>
      {Object.entries(ROOMS).map(([k, r]) => <Floor key={k} k={k} room={r} />)}
      {/* full-height back and left walls */}
      <Wall from={[-22, -34]} to={[22, -34]} h={WALL_H} color="#191716" />
      <Wall from={[-22, -34]} to={[-22, 4]} h={WALL_H} color="#1b1918" />
      {/* street-side sills */}
      <Wall from={[22, -34]} to={[22, 4]} h={LOW} />
      <Wall from={[-22, 4]} to={[6, 4]} h={LOW} />
      <Wall from={[12, 4]} to={[22, 4]} h={LOW} />
      {/* partitions with doorways */}
      <Wall from={[0, -34]} to={[0, -22]} h={PART_H} />
      <Wall from={[0, -18.5]} to={[0, -12]} h={PART_H} />
      <Wall from={[-22, -12]} to={[-14, -12]} h={PART_H} />
      <Wall from={[-10.5, -12]} to={[6, -12]} h={PART_H} />
      <Wall from={[9.5, -12]} to={[22, -12]} h={PART_H} />
      <Wall from={[0, -12]} to={[0, -4]} h={PART_H} />
      <Wall from={[0, -0.5]} to={[0, 4]} h={PART_H} />
      <Hotspots enabled={pathname === "/"} />
    </group>
  );
}
