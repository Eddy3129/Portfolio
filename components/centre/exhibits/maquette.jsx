"use client";

// The museum's maquette kit: every exhibit is built like an architect's model, in warm white clay with fine
// dark outlines (the anatomy line drawing, in 3D), brass for fittings, glass where it's glass, and one brand
// colour for the part that carries the idea. Shared materials keep the seven works one family.
import { createContext, useContext } from "react";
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
// the colour palette for scenes that need more than clay (streets, rooms, crowds): muted, warm, never neon.
// mat(hex) hands out one shared material per colour, so a whole city costs a handful of materials.
export const PAL = { terracotta: "#c9714f", ochre: "#d9a441", sage: "#8fae8b", teal: "#4f8a96", rose: "#d8a3a0", cream: "#efe6d2", mint: "#a9cdbf", slate: "#5b6770", brick: "#a65a43", leaf: "#6f9a5e", leaf2: "#86ad6a", navy: "#3d5c8a", skin: "#c69c7a", oak: "#a9825c" };
const SHARED = {};
export const mat = (hex, rough = 0.8, extra = {}) => (SHARED[hex + rough] ??= new THREE.MeshStandardMaterial({ color: hex, roughness: rough, ...extra }));
// a brand colour as a slightly glowing material, so the idea reads under gallery light
export const brand = (hex, glow = 0.12) => new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: glow, roughness: 0.45 });

// One part: a mesh in a kit material with its outline drawn where faces turn sharply.
// Outlines cost a draw call per part; a hall of seven detailed works can't afford them all. The hall turns them on
// only for the work the visitor stands at (at a distance they are under a pixel anyway). Default: on.
export const Outlines = createContext(true);

export function Part({ children, material = MAT.clay, edges = true, threshold = 28, ...props }) {
  const outlined = useContext(Outlines);
  return (
    <mesh material={material} {...props}>
      {children}
      {edges && outlined && !OFF.has("edges") && <Edges threshold={threshold} color={LINE} lineWidth={0.8} />}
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

// swap a sign's picture: the emissive layer too when it has one, or the old picture glows through the new
export const setMap = (material, t) => {
  material.map = t;
  if (material.emissiveMap) material.emissiveMap = t;
};

// timing helpers for the works' loops: an eased step from a to b, and a short triangle pulse around c
export const ss = (a, b, x) => THREE.MathUtils.smoothstep(x, a, b);
export const bump = (x, c, w) => Math.max(0, 1 - Math.abs(x - c) / w);

// a gallery mannequin's parts, shared by every figure in every work
const GEO = {
  leg: new THREE.CapsuleGeometry(0.009, 0.04, 4, 10).translate(0, -0.029, 0),
  arm: new THREE.CapsuleGeometry(0.0062, 0.035, 4, 8).translate(0, -0.024, 0),
  torso: new THREE.CapsuleGeometry(0.018, 0.034, 4, 14),
  head: new THREE.SphereGeometry(0.016, 18, 14),
  neck: new THREE.CylinderGeometry(0.006, 0.007, 0.012, 10),
};

// A gallery mannequin: legs and arms on hip and shoulder pivots, facing +z. `rigs.current[slot]` gets the pivots.
export function Mannequin({ rigs, slot = 0, material = MAT.clay, children }) {
  const at = (k) => (el) => { if (el) (rigs.current[slot] ??= {})[k] = el; };
  return (
    <group>
      {[-1, 1].map((s) => (
        <group key={s} ref={at(s < 0 ? "legL" : "legR")} position={[s * 0.01, 0.06, 0]}>
          <mesh geometry={GEO.leg} material={material} />
        </group>
      ))}
      <mesh geometry={GEO.torso} material={material} position-y={0.088} scale={[1.15, 1, 0.75]} />
      <mesh geometry={GEO.neck} material={material} position-y={0.128} />
      <mesh geometry={GEO.head} material={material} position-y={0.148} scale={[0.92, 1.08, 1]} />
      {[-1, 1].map((s) => (
        <group key={s} ref={at(s < 0 ? "armL" : "armR")} position={[s * 0.026, 0.113, 0]}>
          <mesh geometry={GEO.arm} material={material} />
          {s > 0 && children}
        </group>
      ))}
    </group>
  );
}
