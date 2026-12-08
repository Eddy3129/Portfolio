"use client";

const MARBLE = { color: "#cfc8bc", roughness: 0.25 };
const WOOD = { color: "#5a3e2a", roughness: 0.55 };
const BRASS = { color: "#b08a4a", metalness: 0.8, roughness: 0.32 };

export default function Desk() {
  return (
    <group>
      {/* L-shaped front desk with a marble top */}
      <mesh position={[11, 0.55, -6]}><boxGeometry args={[7, 1.1, 1.2]} /><meshStandardMaterial {...WOOD} /></mesh>
      <mesh position={[11, 1.13, -6]}><boxGeometry args={[7.2, 0.07, 1.4]} /><meshStandardMaterial {...MARBLE} /></mesh>
      <mesh position={[14.2, 0.55, -3.6]}><boxGeometry args={[1.2, 1.1, 3.6]} /><meshStandardMaterial {...WOOD} /></mesh>
      <mesh position={[14.2, 1.13, -3.6]}><boxGeometry args={[1.4, 0.07, 3.8]} /><meshStandardMaterial {...MARBLE} /></mesh>
      {/* brass letterbox with its slot */}
      <mesh position={[9, 1.45, -6.1]}><boxGeometry args={[0.6, 0.55, 0.45]} /><meshStandardMaterial {...BRASS} /></mesh>
      <mesh position={[9, 1.58, -5.87]}><boxGeometry args={[0.38, 0.04, 0.02]} /><meshStandardMaterial color="#111" /></mesh>
      {/* paper, inkwell and a desk lamp */}
      <mesh position={[11.6, 1.17, -6]} rotation-x={-Math.PI / 2} rotation-z={0.12}><planeGeometry args={[0.42, 0.6]} /><meshStandardMaterial color="#efe6d2" roughness={0.9} /></mesh>
      <mesh position={[12.2, 1.22, -6.2]}><cylinderGeometry args={[0.06, 0.07, 0.1, 16]} /><meshStandardMaterial color="#0d1b2a" roughness={0.2} /></mesh>
      <pointLight position={[10.5, 2.2, -5.4]} intensity={4} distance={6} color="#ffd9a8" />
      {/* plant */}
      <mesh position={[19.5, 0.4, -0.5]}><cylinderGeometry args={[0.35, 0.28, 0.8, 24]} /><meshStandardMaterial color="#2b2622" /></mesh>
      <mesh position={[19.5, 1.3, -0.5]}><icosahedronGeometry args={[0.7, 1]} /><meshStandardMaterial color="#2f4a2a" roughness={0.8} flatShading /></mesh>
      {/* entrance mat */}
      <mesh position={[9, 0.04, 3]} rotation-x={-Math.PI / 2}><planeGeometry args={[3.6, 1.6]} /><meshStandardMaterial color="#141210" /></mesh>
    </group>
  );
}
