"use client";

import { Canvas } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { modelOf } from "@/components/centre/exhibits";

export default function Preview({ m, az, el, d, y, speed }) {
  const Model = modelOf(m)?.[1];
  const a = (az * Math.PI) / 180, e = (el * Math.PI) / 180;
  const cam = [Math.sin(a) * Math.cos(e) * d, y + Math.sin(e) * d, Math.cos(a) * Math.cos(e) * d];
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 1000, background: "#141210" }}>
      <Canvas camera={{ position: cam, fov: 35 }} dpr={1}>
        <hemisphereLight args={["#c9c2b8", "#0c0a09", 0.6]} />
        <directionalLight position={[2, 4, 3]} intensity={1.6} color="#fff1dd" />
        <spotLight position={[0, 3, 0.5]} angle={0.6} penumbra={0.8} intensity={12} color="#fff0dc" />
        {Model ? <Model running speed={speed} /> : null}
        <OrbitControls target={[0, y, 0]} />
      </Canvas>
      <p style={{ position: "absolute", left: 16, bottom: 12, color: "#8a8178", font: "12px ui-monospace, monospace" }}>{Model ? m : `no maquette for "${m}"`}</p>
    </div>
  );
}
