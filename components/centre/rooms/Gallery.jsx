"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { gallery, SLOTS } from "@/lib/centre/gallery";
import { getCentre } from "@/lib/centre/store";
import { LIVE } from "@/lib/centre/bake";
import { OFF } from "@/lib/centre/debug";
import { lit, picture } from "@/lib/centre/lit";
import { drawMirror, layerOf, mirrored } from "@/lib/centre/mirror";

const SKY = { tall: true };
// What the floor reflects: this layer alone (walls, pedestals, photographs), so the reflection costs a handful of draws
// and not the whole building over again
export const MIRRORED = layerOf(1);

// The hall's still surfaces, in scanned oak and stone under light baked in Blender (scripts/bake-museum.sh)
export default function Gallery({ inside, concrete }) {
  const root = useRef(), floor = useRef();
  const parts = useMemo(() => {
    const scan = { repeat: [1, 1] }, data = { ...scan, colour: false }, hall = { exposure: 1.95, channel: 1 };
    const stoneMap = picture("/textures/travertine-color.webp", scan), fixtures = picture("/light/fixtures.webp");
    const mats = {
      floor: lit({ ...hall, map: picture("/textures/oak-color.webp", scan), color: "#b8a693", normalMap: picture("/textures/oak-normal.webp", data), roughnessMap: picture("/textures/oak-rough.webp", data), roughness: 1.3, lightMap: picture("/light/floor.webp"), emissive: "#000" }),
      walls: lit({ ...hall, map: stoneMap, roughness: 0.72, lightMap: picture("/light/walls.webp") }),
      partitions: lit({ ...hall, color: "#4a4540", roughness: 0.8, lightMap: fixtures }),
      plinths: lit({ ...hall, exposure: 1.45, color: "#e9e3d8", roughness: 0.7, lightMap: fixtures }),
      vault: lit({ ...hall, map: concrete, color: "#fff0da", roughness: 0.9, lightMap: picture("/light/vault.webp") }),
    };
    mirrored(mats.floor, { layer: 1, blur: 0.013, soft: 3, face: 0.05, graze: 0.62 });
    return Object.entries(gallery()).map(([name, s]) => ({ name, tall: s.tall, geometry: s.geometry, material: mats[name] ?? mats.walls }));
  }, [concrete]);
  const glow = useMemo(() => new THREE.Color("#ffb547"), []);
  useFrame(({ gl, scene, camera }, dt) => {
    const here = !OFF.has("mirror") && inside && camera.position.z < -11 && camera.position.x > -1 && camera.position.y < 8.5;
    drawMirror(gl, scene, camera, floor.current.material.userData.mirror, floor.current.geometry.attributes.position.getY(0), here ? 1 : 0);
    for (const o of root.current.children) if (o.userData.tall) o.visible = inside && camera.position.y < 8.5;
    // the lobby's hover lights the room up from its floor
    const d = floor.current.userData, on = getCentre().hoverRoom === "museum" ? 1 : 0;
    d.v = (d.v ?? 0) + (on - (d.v ?? 0)) * (1 - Math.exp(-dt / 0.18));
    floor.current.material.emissive.copy(glow).multiplyScalar(0.12 * d.v);
  });
  return (
    <group ref={root} userData={LIVE}>
      {parts.map((p) => (
        <mesh key={p.name} ref={p.name === "floor" ? floor : undefined} geometry={p.geometry} material={p.material} userData={{ tall: p.tall }} raycast={() => null} layers={p.name === "floor" ? undefined : MIRRORED} />
      ))}
      {/* the daylight in the slots at the vaults' crowns */}
      {SLOTS.map((s) => (
        <mesh key={s.z} position={[s.x, s.y + 0.12, s.z]} rotation-x={Math.PI / 2} userData={SKY}>
          <planeGeometry args={[s.w, s.d + 1.6]} />
          <meshBasicMaterial color={[1.5, 1.6, 1.7]} toneMapped={false} side={THREE.DoubleSide} />
        </mesh>
      ))}
    </group>
  );
}
