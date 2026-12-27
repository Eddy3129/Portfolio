// Which rooms can be seen from where the camera is, and the rest left undrawn. Indoors a room shows another only through
// an open doorway, so one whose doorway is out of view needn't be drawn at all, though the camera points its way.
import * as THREE from "three";
import { roomAt } from "./world";

const box = (x0, y0, z0, x1, y1, z1) => new THREE.Box3(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1));
// the cinema's two are hung with velvet
const DOORS = [["museum", "desk", box(5.8, 0, -12.4, 9.7, 3.6, -11.6)], ["studio", "desk", box(-0.4, 0, -4.2, 0.4, 4.7, -0.3)]];
const ALL = ["cinema", "museum", "studio", "desk"];
const view = new THREE.Frustum(), m = new THREE.Matrix4();

export function inSight(camera) {
  const { x, y, z } = camera.position, here = roomAt(x, z);
  if (!here || y > (z < -12 ? 8.5 : 4.5)) return ALL; // from outside, over the cut walls
  camera.updateMatrixWorld();
  view.setFromProjectionMatrix(m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  const seen = [here];
  for (const r of seen) for (const [a, b, door] of DOORS) {
    const next = a === r ? b : b === r ? a : null;
    if (next && !seen.includes(next) && (door.containsPoint(camera.position) || view.intersectsBox(door))) seen.push(next);
  }
  return seen;
}

// Undrawn by layer rather than by `visible`, which the rooms use for themselves; and never the lamps, whose number is
// part of every shader
const kept = new Map(), hidden = new Set();
export function show(scene, seen) {
  for (const k of ALL) {
    const on = seen.includes(k);
    if (on !== hidden.has(k)) continue;
    if (on) {
      hidden.delete(k);
      for (const [o, mask] of kept) if (mask[1] === k) { o.layers.mask = mask[0]; kept.delete(o); }
    } else {
      hidden.add(k);
      for (const part of scene.children) if (part.userData.room === k) part.traverse((o) => {
        if (o.isLight || !(o.isMesh || o.isPoints || o.isLine || o.isSprite) || kept.has(o)) return;
        kept.set(o, [o.layers.mask, k]);
        o.layers.mask = 0;
      });
    }
  }
}
export const isDrawn = (o) => !kept.has(o);
export const showAll = (scene) => show(scene, ALL);
