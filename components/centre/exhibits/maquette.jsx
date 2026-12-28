"use client";

// The museum's maquette kit: every exhibit is built like an architect's model, of painted card, wood and resin with its
// corners eased, brass for fittings, glass where it's glass, and one brand colour for the part that carries the idea. Shared materials keep the seven works one family.
import { useImperativeHandle, useLayoutEffect, useRef } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { reflects, worn } from "@/lib/centre/worn";

// painted, handled, a little uneven: from a step away it is plain, so the still copies in the hall may be (lib/centre/bake.js)
const made = (color, roughness, extra = {}, how = {}) => {
  const m = worn(new THREE.MeshStandardMaterial({ color, roughness, ...extra }), { print: 0, scratch: 0.08, grain: 0.16, grime: 0.14, bump: 0.35, env: 0.4, ...how });
  m.userData.plain = true;
  return m;
};
export const MAT = {
  clay: made("#ded7c9", 0.72),
  shade: made("#c4bbab", 0.76),
  dark: made("#2b2724", 0.55),
  brass: made("#b8904f", 0.26, { metalness: 0.9 }, { env: 0.8, scratch: 0.2 }),
  wood: made("#9a7450", 0.6, {}, { grain: 0.28, grime: 0.25 }),
  glass: reflects(new THREE.MeshStandardMaterial({ color: "#dff0f2", transparent: true, opacity: 0.18, roughness: 0.04, metalness: 0.3, depthWrite: false, side: THREE.DoubleSide }), 1.2),
};
// the colour palette for scenes that need more than clay (streets, rooms, crowds): muted, warm, never neon.
// mat(hex) hands out one shared material per colour, so a whole city costs a handful of materials.
export const PAL = { terracotta: "#c9714f", ochre: "#d9a441", sage: "#8fae8b", teal: "#4f8a96", rose: "#d8a3a0", cream: "#efe6d2", mint: "#a9cdbf", slate: "#5b6770", brick: "#a65a43", leaf: "#6f9a5e", leaf2: "#86ad6a", navy: "#3d5c8a", skin: "#c69c7a", oak: "#a9825c" };
const SHARED = {};
export const mat = (hex, rough = 0.8, extra = {}) => (SHARED[hex + rough] ??= made(hex, rough * 0.85, extra));
// a brand colour as a slightly glowing material, so the idea reads under gallery light
export const brand = (hex, glow = 0.12) => new THREE.MeshStandardMaterial({ color: hex, emissive: hex, emissiveIntensity: glow, roughness: 0.45 });

// One part: a mesh in a kit material. A box has its corners eased by a hair, as anything made has: that thin bevel is
// what catches the lamp along an edge. Same-sized boxes share one geometry.
const eased = new Map();
function ease(g) {
  const { width: w, height: h, depth: d } = g.parameters, least = Math.min(w, h, d);
  if (least < 0.004) return g;
  const key = [w, h, d].map((v) => v.toFixed(4)).join();
  if (!eased.has(key)) eased.set(key, new RoundedBoxGeometry(w, h, d, 1, Math.min(0.0045, least * 0.14)));
  return eased.get(key);
}
export function Part({ children, material = MAT.clay, ref, ...props }) {
  const mesh = useRef();
  useImperativeHandle(ref, () => mesh.current, []);
  useLayoutEffect(() => {
    const m = mesh.current;
    if (m.geometry.type === "BoxGeometry" && !m.material.map) m.geometry = ease(m.geometry);
  }, []);
  return <mesh ref={mesh} material={material} {...props}>{children}</mesh>;
}

// Small engraved signs (jar labels, plaques), drawn once into a canvas.
export function signTexture(lines, { w = 512, h = 160, bg = "#1d1915", fg = "#e9c98f", font = "600 46px ui-monospace, Menlo, 'JetBrains Mono', monospace" } = {}) {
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
