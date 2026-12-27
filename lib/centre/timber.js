// Rosewood (紅木): one scanned veneer (Poly Haven, CC0) for all the study's hardwood, toned from red-brown to near black,
// polished, with the marks of hands on it. A piece's grain runs along its length: `grain` sets the scan out in metres
// over its faces, so nothing is stretched and no two sizes of board show the same piece of tree.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { picture } from "./lit";
import { worn } from "./worn";

const ACROSS = 1.215, ALONG = 2.43; // metres the scan covers
let scan = null;
export const timber = (color, roughness = 0.4, env = 0.04) =>
  Object.assign(worn(new THREE.MeshStandardMaterial({ color, roughness, map: typeof document === "undefined" ? null : (scan ??= picture("/textures/rosewood.webp", { repeat: [1, 1] })) }), { print: 0.08, scratch: 0.12, grain: 0.03, grime: 0.04, bump: 0.15, env, glint: 0.8 }), { timber: true });

const hash = (k) => { const x = Math.sin(k * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
export function grain(g) {
  g.computeBoundingBox();
  const size = g.boundingBox.getSize(new THREE.Vector3()).toArray(), p = g.attributes.position, n = g.attributes.normal, uv = new Float32Array(p.count * 2);
  const seed = size[0] * 7.3 + size[1] * 31.7 + size[2] * 113.1, du = hash(seed), dv = hash(seed + 1);
  const long = size.indexOf(Math.max(...size));
  for (let i = 0; i < p.count; i++) {
    const at = [p.getX(i), p.getY(i), p.getZ(i)], face = [Math.abs(n.getX(i)), Math.abs(n.getY(i)), Math.abs(n.getZ(i))];
    const up = face.indexOf(Math.max(...face)), rest = [0, 1, 2].filter((k) => k !== up);
    const along = rest.includes(long) ? long : size[rest[0]] > size[rest[1]] ? rest[0] : rest[1], over = rest.find((k) => k !== along);
    uv[i * 2] = at[over] / ACROSS + du;
    uv[i * 2 + 1] = at[along] / ALONG + dv;
  }
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return g;
}
// a turned or drawn piece: `round` metres about, `h` high, on the uv a cylinder comes with
export function turnedGrain(g, round, h) {
  const uv = g.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * (round / ACROSS) + hash(h * 53), uv.getY(i) * (h / ALONG) + hash(round * 91));
  return g;
}
// a block with its edges eased, as a plane and a polishing cloth leave them; made once a size
const blocks = new Map();
export function block(s, r) {
  const ease = r ?? Math.min(0.004, Math.min(...s) * 0.22), key = [...s, ease].join();
  if (!blocks.has(key)) blocks.set(key, grain(new RoundedBoxGeometry(...s, 2, ease)));
  return blocks.get(key);
}
