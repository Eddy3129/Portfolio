"use client";

import { ROOMS } from "@/lib/centre/world";

const R = ROOMS.studio;
const WOOD = { color: "#6b4a30", roughness: 0.6 };
const STEEL = { color: "#1c1d1f", metalness: 0.6, roughness: 0.4 };

export default function Studio() {
  const tx = -12, tz = -5;
  return (
    <group>
      {/* drafting table: trestle legs and a tilted board with a blueprint */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[tx + s * 1.1, 0.48, tz]}>
          <boxGeometry args={[0.08, 0.96, 1.1]} />
          <meshStandardMaterial {...STEEL} />
        </mesh>
      ))}
      <group position={[tx, 1.05, tz]} rotation-x={-0.42}>
        <mesh><boxGeometry args={[2.6, 0.05, 1.6]} /><meshStandardMaterial {...WOOD} /></mesh>
        <mesh position-y={0.03}><planeGeometry args={[2.1, 1.3]} /><meshStandardMaterial color="#1f4e86" roughness={0.9} /></mesh>
      </group>
      {/* stool */}
      <mesh position={[tx + 0.2, 0.4, tz + 1.4]}><cylinderGeometry args={[0.04, 0.04, 0.8, 12]} /><meshStandardMaterial {...STEEL} /></mesh>
      <mesh position={[tx + 0.2, 0.82, tz + 1.4]}><cylinderGeometry args={[0.26, 0.26, 0.07, 24]} /><meshStandardMaterial color="#3a2a20" /></mesh>
      {/* lamp */}
      <pointLight position={[tx - 1, 2.4, tz - 0.2]} intensity={6} distance={7} color="#ffd9a8" />
      <mesh position={[tx - 1, 2.4, tz - 0.2]}><sphereGeometry args={[0.07, 12, 12]} /><meshBasicMaterial color={[3, 2.3, 1.4]} toneMapped={false} /></mesh>
      {/* shelves on the left wall and a pinboard of system diagrams */}
      <mesh position={[R.x0 + 0.5, 1.6, -6]}><boxGeometry args={[0.6, 3.2, 3.4]} /><meshStandardMaterial {...WOOD} color="#4a3324" /></mesh>
      <mesh position={[R.x0 + 0.2, 4.4, 0]}><boxGeometry args={[0.06, 2.4, 5]} /><meshStandardMaterial color="#173a63" /></mesh>
    </group>
  );
}
