"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { ROOMS, WALL_H, DOORS } from "@/lib/centre/world";
import { getCentre, setCentre } from "@/lib/centre/store";
import { SFX } from "@/lib/sfx";
import Doors from "./Doors";

const T = 0.35; // wall thickness
const PART_H = 4.6; // partitions between rooms, cut so the overview sees in
const LOW = 1.1; // the street-side walls, cut to a sill
const FRONT_H = 5.0; // the street front and the front desk's side wall, standing (the study and the desk are ceiled at 4.6)

const FLOOR = {
  cinema: { color: "#3a1418", roughness: 1 }, // carpet
  museum: { color: "#262524", roughness: 0.28, metalness: 0.1 }, // polished concrete
  studio: { color: "#4a3324", roughness: 0.55 }, // oak boards
  desk: { color: "#3a3631", roughness: 0.4 }, // terrazzo
};

// How far the building has closed round the camera: 0 seen from above (the walls cut low so the overview sees into
// every room), 1 standing in a room at eye height (every wall at its full height, lintels over the doorways, the
// street front a real wall). It follows the camera's height, so the walls rise as the camera comes down into a room
// and sink as it lifts away. Written once a frame by the shell, read by every wall.
export const ENCLOSED = { v: 0 };
const enclosure = (y) => {
  const t = Math.min(1, Math.max(0, (15 - y) / 6));
  return t * t * (3 - 2 * t);
};

function Wall({ from, to, h, full = h, y0 = 0, color = "#1d1b1a" }) {
  // a straight wall between two floor points, with a skirting board and a cap; it rises from h (the cutaway) to
  // full (standing in the room), and a lintel (y0 > 0) shows only once it has risen past its foot
  const [x0, z0] = from, [x1, z1] = to;
  const len = Math.hypot(x1 - x0, z1 - z0), ang = Math.atan2(z1 - z0, x1 - x0);
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  const body = useRef(), cap = useRef(), grp = useRef();
  useFrame(() => {
    const top = h + (full - h) * ENCLOSED.v, hh = top - y0;
    grp.current.visible = hh > 0.01;
    if (hh <= 0.01) return;
    body.current.scale.y = hh;
    body.current.position.y = hh / 2;
    cap.current.position.y = hh + 0.03;
  });
  return (
    <group ref={grp} position={[cx, y0, cz]} rotation-y={-ang}>
      <mesh ref={body}>
        <boxGeometry args={[len, 1, T]} />
        <meshStandardMaterial color={color} roughness={0.92} />
      </mesh>
      {!y0 && (
        <mesh position-y={0.09}>
          <boxGeometry args={[len, 0.18, T + 0.04]} />
          <meshStandardMaterial color="#0f0e0d" roughness={0.6} />
        </mesh>
      )}
      <mesh ref={cap}>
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
    <mesh position={[(room.x0 + room.x1) / 2, 0.02, (room.z0 + room.z1) / 2]} rotation-x={-Math.PI / 2}>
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
        setCentre({ hoverRoom: k, tip: `${r.page}: step into the ${r.name.toLowerCase()}` });
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        if (!enabled) return;
        setCentre({ hoverRoom: null, tip: null });
        document.body.style.cursor = "";
      }}
      onClick={(e) => {
        if (!enabled) return;
        e.stopPropagation();
        document.body.style.cursor = "";
        setCentre({ tip: null });
        window.dispatchEvent(new CustomEvent("centre:navigate", { detail: r.route }));
      }}
    >
      <boxGeometry args={[r.x1 - r.x0 - 0.6, 4, r.z1 - r.z0 - 0.6]} />
    </mesh>
  ));
}

export default function Shell({ pathname }) {
  useFrame((state) => {
    ENCLOSED.v = enclosure(state.camera.position.y);
  });
  // the lintel over each doorway, in its wall's line, from the head of the opening up
  const lintels = DOORS.map((d) => {
    const a = d.along === "x" ? [[d.x - d.w / 2, d.z], [d.x + d.w / 2, d.z]] : [[d.x, d.z - d.w / 2], [d.x, d.z + d.w / 2]];
    const street = d.id === "street";
    return <Wall key={d.id} from={a[0]} to={a[1]} y0={d.top} h={street ? LOW : PART_H} full={street ? FRONT_H : WALL_H} />;
  });
  return (
    <group>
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
      {/* the street side: cut to a sill for the overview, a real wall from inside */}
      <Wall from={[22, -34]} to={[22, -12]} h={LOW} full={WALL_H} />
      <Wall from={[22, -12]} to={[22, 4]} h={LOW} full={FRONT_H} />
      <Wall from={[-22, 4]} to={[6, 4]} h={LOW} full={FRONT_H} />
      <Wall from={[12, 4]} to={[22, 4]} h={LOW} full={FRONT_H} />
      {/* partitions with doorways */}
      <Wall from={[0, -34]} to={[0, -22]} h={PART_H} full={WALL_H} />
      <Wall from={[0, -18.5]} to={[0, -12]} h={PART_H} full={WALL_H} />
      <Wall from={[-22, -12]} to={[-14, -12]} h={PART_H} full={WALL_H} />
      <Wall from={[-10.5, -12]} to={[6, -12]} h={PART_H} full={WALL_H} />
      <Wall from={[9.5, -12]} to={[22, -12]} h={PART_H} full={WALL_H} />
      <Wall from={[0, -12]} to={[0, -4]} h={PART_H} full={WALL_H} />
      <Wall from={[0, -0.5]} to={[0, 4]} h={PART_H} full={WALL_H} />
      {lintels}
      <Doors />
      <Hotspots enabled={pathname === "/"} />
    </group>
  );
}
