// Writes the museum's geometry as JSON for Blender. Run through scripts/bake-museum.sh
import { writeFileSync } from "node:fs";
import * as THREE from "three";
import { gallery, shadowers, ATLAS, LAMPS, SLOTS } from "../lib/centre/gallery.js";

const flat = (g) => ({ position: [...g.attributes.position.array], uv1: g.attributes.uv1 && [...g.attributes.uv1.array], index: [...g.index.array] });
const surfaces = Object.entries(gallery()).map(([name, s]) => ({ name, atlas: s.atlas, material: s.material, ...flat(s.geometry) }));
const boxes = shadowers().map(([w, h, d, m, albedo]) => ({ albedo, ...flat(new THREE.BoxGeometry(w, h, d).applyMatrix4(m)) }));
writeFileSync(process.argv[2], JSON.stringify({ surfaces, boxes, atlas: ATLAS, lamps: LAMPS, slots: SLOTS }));
console.log(surfaces.map((s) => `${s.name}:${s.index.length / 3}`).join(" "), `${boxes.length} shadowers`);
