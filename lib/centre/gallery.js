// The museum's still surfaces: floor, walls, freestanding walls, pedestals and vaults. One list for two readers: the
// hall draws them (components/centre/rooms/Gallery.jsx) and the light is baked onto them (scripts/bake-museum.sh), so
// the baked shadows always fall where the furniture stands. Move a plinth in world.js, run the script again.
// Relative imports, because node reads this file too.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { ROOMS, PLINTH, PLINTHS, PARTITION, BOARD_LOCAL, SLAB } from "./world.js";

const R = ROOMS.museum, H = 9.5, W = R.x1 - R.x0, D = R.z1 - R.z0, CX = (R.x0 + R.x1) / 2, CZ = (R.z0 + R.z1) / 2;
// the baked light: one image each, cut into grid × grid cells, a face to a cell
export const ATLAS = { floor: { grid: 1, size: 1536 }, walls: { grid: 3, size: 2048 }, fixtures: { grid: 10, size: 2400 }, vault: { grid: 6, size: 1920 } };
// metres one tile of each material covers
const TILE = { oak: 1.9, stone: 6.4, plaster: 1, dark: 2.8, concrete: 3.2 };
const PAD = 0.02; // of a cell, kept clear so neighbours don't bleed

const at = (x, y, z, ry = 0, rx = 0) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, 0, "YXZ")), new THREE.Vector3(1, 1, 1));

// give a geometry its two sets of uvs: the material's in metres, the light's in the atlas. `dims` are each face's size
function unwrap(g, dims, atlas, cell, tile, shift) {
  const uv = g.attributes.uv, n = uv.count / dims.length, grid = ATLAS[atlas].grid, uv1 = new Float32Array(uv.count * 2);
  for (let i = 0; i < uv.count; i++) {
    const f = Math.floor(i / n), c = cell + f, u = uv.getX(i), v = uv.getY(i);
    uv1[i * 2] = ((c % grid) + PAD + u * (1 - 2 * PAD)) / grid;
    uv1[i * 2 + 1] = (Math.floor(c / grid) + PAD + v * (1 - 2 * PAD)) / grid;
    uv.setXY(i, (u * dims[f][0]) / tile + shift, (v * dims[f][1]) / tile);
  }
  g.setAttribute("uv1", new THREE.BufferAttribute(uv1, 2));
  return g;
}

// two pedestals for sculpture, either side of the middle
export const STANDS = [{ x: 7.2, z: -25.5, ry: 0.35, w: 0.62, h: 1.02 }, { x: 14.7, z: -25.5, ry: -0.35, w: 0.52, h: 1.18 }];

// { name: { atlas, material, tall, geometry } }. `tall` parts are up only while the visitor is inside: the lobby looks in over them
export function gallery() {
  const next = { floor: 0, walls: 0, fixtures: 0, vault: 0 }, out = {};
  const add = (name, atlas, material, tall, g, dims, m) => {
    if (g.index) g = unwrap(g, dims, atlas, next[atlas], TILE[material], (next[atlas] * 0.37) % 1);
    next[atlas] += dims.length;
    (out[name] ??= { atlas, material, tall, parts: [] }).parts.push(g.applyMatrix4(m));
  };
  const plane = (name, atlas, material, tall, w, h, m) => add(name, atlas, material, tall, new THREE.PlaneGeometry(w, h), [[w, h]], m);
  const box = (name, material, w, h, d, m) => add(name, "fixtures", material, false, new THREE.BoxGeometry(w, h, d), [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]], m);

  plane("floor", "floor", "oak", false, W - 0.36, D - 0.36, at(CX, 0.026, CZ, 0, -Math.PI / 2));
  plane("low", "walls", "stone", false, W - 0.36, H - 0.12, at(CX, H / 2 + 0.06, R.z0 + 0.19));
  for (const [z0, z1] of [[R.z0 + 0.18, -22], [-18.5, R.z1 - 0.18]]) plane("low", "walls", "stone", false, z1 - z0, 4.6, at(R.x0 + 0.23, 2.3, (z0 + z1) / 2, Math.PI / 2));
  plane("tall", "walls", "stone", true, D, H - 4.6, at(R.x0 + 0.23, (H + 4.6) / 2, CZ, Math.PI / 2));
  plane("tall", "walls", "stone", true, D, H, at(R.x1 - 0.36, H / 2, CZ, -Math.PI / 2));
  for (const [x, w, y0] of [[3, 6, 0], [15.75, 12.5, 0], [7.75, 3.5, 3.4]]) plane("tall", "walls", "stone", true, w, H - y0, at(x, (H + y0) / 2, R.z1 - 0.23, Math.PI));

  for (const p of PLINTHS) {
    const here = at(p.x, 0, p.z, p.ry), put = (x, y, z) => here.clone().multiply(at(x, y, z));
    if (p.wall) box("partitions", "dark", PARTITION.w, PARTITION.h - 0.06, PARTITION.d, put(PARTITION.x, PARTITION.h / 2 + 0.03, -p.wall));
    box("plinths", "plaster", PLINTH.w, PLINTH.h - 0.08, PLINTH.w, put(0, 0.08 + (PLINTH.h - 0.08) / 2, 0));
  }

  for (const p of STANDS) box("plinths", "plaster", p.w, p.h - 0.06, p.w, at(p.x, 0.06 + (p.h - 0.06) / 2, p.z, p.ry));

  const span = D / 2, r = span / 2, slot = 0.16;
  for (const zc of [R.z0 + r, R.z0 + span + r]) {
    const flat = at(CX, H, zc).multiply(new THREE.Matrix4().makeScale(1, 0.32, 1));
    for (const h of [0, 1]) add("vault", "vault", "concrete", true, inward(new THREE.CylinderGeometry(r, r, W, 48, 1, true, h ? Math.PI / 2 + slot : 0, Math.PI / 2 - slot)), [[r * 1.3, W]], flat.clone().multiply(new THREE.Matrix4().makeRotationZ(Math.PI / 2)));
    for (const e of [-1, 1]) add("vault", "vault", "concrete", true, new THREE.CircleGeometry(r, 48, 0, Math.PI), [[2 * r, 2 * r]], flat.clone().multiply(at(e * (W / 2 - 0.36), 0, 0, (-e * Math.PI) / 2)));
  }
  for (const z of [R.z0 + 0.4, R.z0 + span, R.z1 - 0.4]) add("vault", "vault", "concrete", true, new THREE.BoxGeometry(W, 0.6, 0.8), [[0.8, 0.6], [0.8, 0.6], [W, 0.8], [W, 0.8], [W, 0.6], [W, 0.6]].slice(0, 6), at(CX, H - 0.3, z));

  for (const k in out) {
    out[k].geometry = mergeGeometries(out[k].parts);
    delete out[k].parts;
  }
  for (const k in next) if (next[k] > ATLAS[k].grid ** 2) throw new Error(`gallery: atlas ${k} is full (${next[k]})`);
  return out;
}
// a barrel seen from inside: turn its faces and normals to the room
function inward(g) {
  const i = g.index.array, n = g.attributes.normal;
  for (let k = 0; k < i.length; k += 3) [i[k], i[k + 1]] = [i[k + 1], i[k]];
  for (let k = 0; k < n.array.length; k++) n.array[k] *= -1;
  return g;
}

// what else stands in the light and throws a shadow, for the bake alone: boxes as [w, h, d, matrix, albedo]
export function shadowers() {
  const out = [[2.6, 0.2, 0.72, at(11, 0.36, -19.6), 0.12], [2.2, 0.26, 0.44, at(11, 0.13, -19.6), 0.03]];
  const on = (m, x, y, z) => m.clone().multiply(at(x, y, z)), { photo } = PARTITION;
  // roughly, the sculptures and the attendant's chair
  for (const [p, w, h] of [[STANDS[0], 0.8, 0.5], [STANDS[1], 0.3, 0.55]]) out.push([w, h * 0.6, 0.26, at(p.x, p.h + h * 0.65, p.z, p.ry), 0.2], [0.16, h * 0.4, 0.16, at(p.x, p.h + h * 0.2, p.z, p.ry), 0.2], [p.w - 0.1, 0.06, p.w - 0.1, at(p.x, 0.03, p.z, p.ry), 0.03]);
  out.push([0.75, 0.45, 0.75, at(20.7, 0.45, -14, -2.3), 0.06]);
  for (const p of PLINTHS) {
    const here = at(p.x, 0, p.z, p.ry);
    out.push([1, 0.04, 1, on(here, 0, PLINTH.h + 0.05, 0), 0.05], [PLINTH.w - 0.16, 0.08, PLINTH.w - 0.16, on(here, 0, 0.04, 0), 0.03]);
    if (p.wall) out.push([photo.w, photo.h, 0.04, on(here, photo.x, photo.y, PARTITION.d / 2 + 0.03 - p.wall), 0.25]);
    else out.push([SLAB.w, SLAB.h, 0.07, on(here.multiply(at(BOARD_LOCAL.x, 0, BOARD_LOCAL.z, BOARD_LOCAL.ry)), 0, SLAB.h / 2, 0), 0.04]);
  }
  return out;
}
// lighting track: rails the length of the hall, a head on the nearest one for each thing to be lit. Each work has two, a
// tight one on the model and a broad soft one on its wall; the sculptures one each; four wash the title
export const RAILS = [2.6, 6.8, 11, 15.2, 19.4].map((x) => ({ x, y: H - 1.25, z0: R.z0 + 0.9, z1: R.z1 - 0.9 }));
export const LAMPS = PLINTHS.flatMap((p) => {
  const here = at(p.x, 0, p.z, p.ry), v = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(here).toArray();
  const work = { from: v(0, 0, 2.2), to: v(0, 0.95, 0), power: 1500, size: 0.36, blend: 0.8 };
  return p.wall ? [work, { from: v(PARTITION.x + 0.5, 0, 2.6), to: v(PARTITION.x, 1.9, -p.wall), power: 1700, size: 0.76, blend: 1 }] : [work];
}).concat(STANDS.map((p) => ({ from: [p.x, 0, p.z + 2.6], to: [p.x, p.h + 0.35, p.z], power: 1100, size: 0.3, blend: 0.8 })))
  .concat([3.6, 8.5, 13.5, 18.4].map((x) => ({ from: [x, 0, R.z0 + 3.4], to: [x, 6, R.z0], power: 460, size: 1.9, blend: 1 })))
  .map((l) => ({ ...l, from: [RAILS.reduce((a, b) => (Math.abs(b.x - l.from[0]) < Math.abs(a.x - l.from[0]) ? b : a)).x, H - 1.4, Math.min(R.z1 - 1, l.from[2])] }));
export const HEADS = LAMPS.map((l) => ({ at: l.from, to: l.to }));
export const SLOTS = [R.z0 + D / 4, R.z0 + (3 * D) / 4].map((z) => ({ x: CX, y: H + (D / 4) * 0.32, z, w: W, d: 2 * (D / 4) * Math.sin(0.16) }));
