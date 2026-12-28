import * as THREE from "three";
import { reflects } from "./worn";

// The building is thousands of small parts, and each costs the browser a draw call every frame (Firefox pays most).
// Nearly all of them never move, so once the building stands they are welded together, one mesh per material, and the
// originals are taken out of the frame. In the scene, a group is marked with
//   userData.bake      weld everything under it, except what is marked `live` (it moves, or its look changes)
//   userData.snapshot  weld a still copy of the whole of it, to stand in while nobody is near (see wake)
// marks for userData. Shared and never written to: what has been done to an object is kept here instead
export const LIVE = { live: true }, BAKE = { bake: true }, SNAPSHOT = { snapshot: true };
const away = new WeakSet(), stillOf = new WeakMap();
export const isAway = (o) => away.has(o);

const tints = new Map(), painted = new Set();
// plain painted materials differ only in colour, which can ride on the vertices: one material for all of them
function tintOf(m) {
  if (!m.isMeshStandardMaterial || (Object.hasOwn(m, "onBeforeCompile") && !m.userData.plain) || m.map || m.emissiveMap || m.normalMap || m.roughnessMap || m.alphaMap || m.transparent || m.alphaTest || m.vertexColors) return null;
  if (m.emissiveIntensity > 0 && m.emissive.getHex() !== 0) return null;
  const r = Math.round(m.roughness * 12) / 12, k = Math.round(m.metalness * 10) / 10, key = `${r}|${k}|${m.side}|${m.flatShading}|${m.userData.env ?? ""}`;
  if (!tints.has(key)) {
    const t = new THREE.MeshStandardMaterial({ roughness: r, metalness: k, side: m.side, flatShading: m.flatShading, vertexColors: true });
    if (m.userData.env) reflects(t, m.userData.env);
    tints.set(key, t);
    painted.add(t);
  }
  return tints.get(key);
}

const weldable = (o) => o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && !o.isLineSegments2 && !Array.isArray(o.material) && !o.material.isShaderMaterial && o.material.colorWrite && !!o.geometry.attributes.position;

// gather what can be welded; true if nothing under o still needs to be drawn or moved by itself
function gather(o, all, out) {
  if (!all && o.userData.live) return false;
  if (o.isLight || (!o.visible && !all)) return false;
  if (!o.visible) return true; // part of a still, and not showing in it
  let done = true;
  if (weldable(o)) out.parts.push(o);
  else if (all && o.isInstancedMesh) out.instanced.push(o);
  else if (o.isMesh || o.isSprite || o.isPoints || o.isLine) done = false;
  for (const c of o.children) if (!gather(c, all, out)) done = false;
  if (done) out.done.push(o);
  return done;
}

const V = new THREE.Vector3(), N = new THREE.Matrix3(), M = new THREE.Matrix4();
function weld(parts, toLocal) {
  const groups = new Map();
  for (const o of parts) {
    const tint = tintOf(o.material), m = tint ?? o.material;
    if (!groups.has(m)) groups.set(m, []);
    groups.get(m).push(o);
  }
  const meshes = [];
  for (const [m, list] of groups) {
    let nv = 0, ni = 0;
    for (const { geometry: g } of list) {
      nv += g.attributes.position.count;
      ni += g.index ? g.index.count : g.attributes.position.count;
    }
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = painted.has(m) ? null : new Float32Array(nv * 2), col = uv ? null : new Float32Array(nv * 3), index = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
    let v = 0, i = 0;
    for (const o of list) {
      const g = o.geometry, p = g.attributes.position, n = g.attributes.normal, t = g.attributes.uv;
      M.multiplyMatrices(toLocal, o.matrixWorld);
      N.getNormalMatrix(M);
      const flip = M.determinant() < 0, c = o.material.color;
      for (let k = 0; k < p.count; k++) {
        V.fromBufferAttribute(p, k).applyMatrix4(M).toArray(pos, (v + k) * 3);
        if (n) V.fromBufferAttribute(n, k).applyMatrix3(N).normalize().toArray(nor, (v + k) * 3);
        if (uv && t) {
          uv[(v + k) * 2] = t.getX(k);
          uv[(v + k) * 2 + 1] = t.getY(k);
        }
        if (col) c.toArray(col, (v + k) * 3);
      }
      const count = g.index ? g.index.count : p.count;
      for (let k = 0; k < count; k += 3) for (let e = 0; e < 3; e++) {
        const at = k + (flip ? 2 - e : e);
        index[i++] = v + (g.index ? g.index.getX(at) : at);
      }
      v += p.count;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("normal", new THREE.BufferAttribute(nor, 3));
    if (uv) g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    if (col) g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    g.setIndex(new THREE.BufferAttribute(index, 1));
    const mesh = new THREE.Mesh(g, m);
    mesh.raycast = () => {};
    mesh.matrixAutoUpdate = false;
    meshes.push(mesh);
  }
  return meshes;
}

const still = () => {}; // an object out of the frame needn't work out where it is either
function putAway(o) {
  o.visible = false;
  away.add(o);
  o.updateMatrixWorld = still;
}
function bringBack(o) {
  o.visible = true;
  away.delete(o);
  delete o.updateMatrixWorld; // the prototype's own again
}

export function bakeScene(scene) {
  scene.updateMatrixWorld(true);
  const rooms = [], stills = [];
  scene.traverse((o) => {
    if (away.has(o)) return;
    if (o.userData.bake) rooms.push(o);
    if (o.userData.snapshot) stills.push(o);
  });
  for (const root of stills) {
    const out = { parts: [], instanced: [], done: [] }, host = new THREE.Group();
    gather(root, true, out);
    const toLocal = new THREE.Matrix4().copy(root.parent.matrixWorld).invert();
    host.add(...weld(out.parts, toLocal));
    for (const o of out.instanced) {
      const c = new THREE.InstancedMesh(o.geometry, o.material, o.count);
      c.instanceMatrix = o.instanceMatrix;
      c.instanceColor = o.instanceColor;
      c.frustumCulled = false;
      c.raycast = () => {};
      c.matrixAutoUpdate = false;
      c.matrix.multiplyMatrices(toLocal, o.matrixWorld);
      host.add(c);
    }
    host.userData = LIVE; // done already
    root.parent.add(host);
    stillOf.set(root, host);
    putAway(root);
  }
  for (const root of rooms) {
    const out = { parts: [], instanced: [], done: [] };
    for (const c of root.children) gather(c, false, out);
    const made = weld(out.parts, new THREE.Matrix4().copy(root.matrixWorld).invert());
    out.done.forEach(putAway);
    out.parts.forEach((o) => o.geometry.dispose()); // off the graphics card; one that is shared with something still drawn goes back on
    // parts with something live among their children stay, undrawn
    out.parts.forEach((o) => { if (o.visible) o.material = GONE; });
    const host = new THREE.Group();
    host.userData = LIVE;
    if (made.length) host.add(...made);
    root.add(host);
  }
}
const GONE = new THREE.MeshBasicMaterial({ visible: false });

// swap a still for the living thing, or back
export function wake(root, on) {
  const s = root && stillOf.get(root);
  if (!s || root.visible === on) return;
  if (on) bringBack(root);
  else putAway(root);
  s.visible = !on;
}
