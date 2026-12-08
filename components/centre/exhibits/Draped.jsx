"use client";

// A work not yet installed: its plinth carries a shape under a linen dust sheet, the way a gallery shows a
// piece that's still with the conservators.
import { useMemo } from "react";
import * as THREE from "three";
import { Edges } from "@react-three/drei";
import { LINE } from "./maquette";
import { OFF } from "@/lib/centre/debug";

const LINEN = new THREE.MeshStandardMaterial({ color: "#e4dccd", roughness: 0.95 });

export default function Draped({ seed = 1 }) {
  const geo = useMemo(() => {
    // a rounded box under cloth: a squashed sphere pushed toward a box, with folds falling to a flared hem
    const g = new THREE.SphereGeometry(0.5, 72, 40);
    const p = g.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const y = v.y; // −0.5 .. 0.5
      const boxy = (a) => Math.sign(a) * Math.pow(Math.abs(a) * 2, 0.55) / 2;
      let x = boxy(v.x) * 0.95, z = boxy(v.z) * 0.8;
      const yy = y < 0 ? y * 1.25 : y * 0.7;
      const hem = THREE.MathUtils.smoothstep(-y, 0.1, 0.5); // the lower half falls and flares
      const ang = Math.atan2(v.z, v.x);
      const fold = Math.sin(ang * 9 + seed) * 0.025 + Math.sin(ang * 23 + seed * 3) * 0.008;
      x *= 1 + hem * (0.12 + fold * 3);
      z *= 1 + hem * (0.12 + fold * 3);
      // the hem settles onto the table: points below it are eased up to it, never folded flat on top of
      // each other (stacked points make zero-area faces, whose zero normals turn into NaN in the shader)
      const floor = -0.6;
      const settled = yy > floor + 0.08 ? yy : floor + 0.08 * Math.exp((yy - (floor + 0.08)) / 0.08);
      p.setXYZ(i, x, settled - floor, z);
    }
    g.computeVertexNormals();
    // any normal still zero (the sphere's poles) points straight out of the cloth: up on top, down below
    const n = g.attributes.normal;
    for (let i = 0; i < n.count; i++) {
      if (Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) < 1e-6) n.setXYZ(i, 0, p.getY(i) > 0.3 ? 1 : -1, 0);
    }
    return g;
  }, [seed]);
  return (
    <mesh geometry={geo} material={LINEN} scale={[1.1, 0.95, 1.1]}>
      {!OFF.has("edges") && <Edges threshold={40} color={LINE} lineWidth={0.6} />}
    </mesh>
  );
}
