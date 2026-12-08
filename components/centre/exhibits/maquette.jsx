"use client";

// The museum's maquette kit: every exhibit is built like an architect's model, in warm white clay with fine
// dark outlines (the anatomy line drawing, in 3D), brass for fittings, glass where it's glass, and one brand
// colour for the part that carries the idea. Shared materials keep the seven works one family.
import * as THREE from "three";
import { Edges } from "@react-three/drei";
import { OFF } from "@/lib/centre/debug";

export const LINE = "#2b2622";
export const MAT = {
  clay: new THREE.MeshStandardMaterial({ color: "#ece6da", roughness: 0.86 }),
  shade: new THREE.MeshStandardMaterial({ color: "#d4ccbe", roughness: 0.9 }),
  dark: new THREE.MeshStandardMaterial({ color: "#2b2724", roughness: 0.7 }),
  brass: new THREE.MeshStandardMaterial({ color: "#b8904f", metalness: 0.8, roughness: 0.32 }),
  wood: new THREE.MeshStandardMaterial({ color: "#a9825c", roughness: 0.75 }),
  glass: new THREE.MeshStandardMaterial({ color: "#dff0f2", transparent: true, opacity: 0.18, roughness: 0.05, metalness: 0.3, depthWrite: false, side: THREE.DoubleSide }),
};
// a brand colour as a slightly glowing material, so the idea reads under gallery light
export const brand = (hex, glow = 0.12) => new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: glow, roughness: 0.45 });

// One part: a mesh in a kit material with its outline drawn where faces turn sharply.
export function Part({ children, material = MAT.clay, edges = true, threshold = 28, ...props }) {
  return (
    <mesh material={material} {...props}>
      {children}
      {edges && !OFF.has("edges") && <Edges threshold={threshold} color={LINE} lineWidth={0.8} />}
    </mesh>
  );
}

// Small engraved signs (jar labels, plaques), drawn once into a canvas.
export function signTexture(lines, { w = 512, h = 160, bg = "#1d1915", fg = "#e9c98f", font = "600 46px ui-monospace, Menlo, monospace" } = {}) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d");
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  g.fillStyle = fg;
  g.font = font;
  g.textAlign = "center";
  g.textBaseline = "middle";
  lines.forEach((line, i) => g.fillText(line, w / 2, (h / (lines.length + 1)) * (i + 1)));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}
