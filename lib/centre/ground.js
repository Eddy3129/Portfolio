import * as THREE from "three";
import { ROOMS } from "./world";

// Where a visitor can stand, read off the building itself: everything between shin and head height is drawn once from
// straight above into a small map, and a drawn cell is a solid one. Furniture that is added or moved is solid without
// anyone listing it, and a doorway is simply where nothing is drawn.
const CELL = 0.05, X0 = -22.4, Z0 = -34.4, W = 896, D = 780;
const SHIN = 0.25, HEAD = 1.7;
export const BODY = 0.27; // the visitor's radius
const STREET = ROOMS.desk.z1 - 0.45; // the open street door: you can stand in it, not fall out of it

export function readGround(gl, scene) {
  const cam = new THREE.OrthographicCamera(0, W * CELL, 0, -D * CELL, 0, 40 - SHIN);
  cam.position.set(X0, 40, Z0);
  cam.up.set(0, 0, -1);
  cam.lookAt(X0, 0, Z0);
  cam.updateMatrixWorld();
  const hidden = [], box = new THREE.Box3();
  // the enclosing walls are hidden from the lobby, but they are there
  const shell = scene.getObjectByName("enclosure"), shown = shell?.visible;
  if (shell) shell.visible = true;
  scene.updateMatrixWorld();
  scene.traverse((o) => {
    if (!o.visible || !(o.isMesh || o.isSprite || o.isPoints || o.isLine)) return;
    const m = Array.isArray(o.material) ? o.material[0] : o.material;
    let solid = o.isMesh && !o.userData.passing && !m.transparent && !o.isSkinnedMesh; // the robots are walked round as they go (crowd.js)
    if (solid) {
      const own = o.isInstancedMesh ? (o.computeBoundingBox(), o.boundingBox) : (o.geometry.boundingBox ?? (o.geometry.computeBoundingBox(), o.geometry.boundingBox));
      box.copy(own).applyMatrix4(o.matrixWorld);
      solid = box.min.y < HEAD && box.max.y > SHIN;
    }
    if (!solid) {
      o.visible = false;
      hidden.push(o);
    }
  });
  const rt = new THREE.WebGLRenderTarget(W, D), was = gl.getRenderTarget(), bg = scene.background, clear = gl.getClearAlpha(), fog = scene.fog;
  const colour = gl.getClearColor(new THREE.Color());
  scene.overrideMaterial = new THREE.MeshBasicMaterial({ color: "#ffffff", side: THREE.DoubleSide, fog: false });
  scene.background = scene.fog = null;
  gl.setRenderTarget(rt);
  gl.setClearColor(0x000000, 0);
  gl.clear();
  gl.render(scene, cam);
  const px = new Uint8Array(W * D * 4);
  gl.readRenderTargetPixels(rt, 0, 0, W, D, px);
  gl.setRenderTarget(was);
  gl.setClearColor(colour, clear);
  scene.overrideMaterial.dispose();
  scene.overrideMaterial = null;
  scene.background = bg;
  scene.fog = fog;
  rt.dispose();
  hidden.forEach((o) => (o.visible = true));
  if (shell) shell.visible = shown;
  // the picture's rows run from its foot (far z) up
  const solid = new Uint8Array(W * D);
  for (let r = 0; r < D; r++) for (let c = 0; c < W; c++) solid[(D - 1 - r) * W + c] = px[(r * W + c) * 4 + 3] > 0 ? 1 : 0;
  return groundOf(solid);
}

// the walking rules over such a map, apart from three.js so they can be tested
export function groundOf(solid, { cell = CELL, x0 = X0, z0 = Z0, w = W, d = D, street = STREET } = {}) {
  const at = (x, z) => {
    const c = Math.floor((x - x0) / cell), r = Math.floor((z - z0) / cell);
    return c < 0 || r < 0 || c >= w || r >= d || solid[r * w + c] === 1;
  };
  const RING = Array.from({ length: 24 }, (_, i) => [Math.cos((i * Math.PI) / 12), Math.sin((i * Math.PI) / 12)]);
  const free = (x, z) => z <= street && !at(x, z) && RING.every(([c, s]) => !at(x + c * BODY, z + s * BODY) && !at(x + c * BODY * 0.5, z + s * BODY * 0.5));
  // which way is out of what the body touches at a point: away from the solid cells round it
  const away = (x, z) => {
    let ax = 0, az = 0;
    const reach = BODY + cell * 2, n = Math.ceil(reach / cell), cx = Math.floor((x - x0) / cell), cz = Math.floor((z - z0) / cell);
    for (let r = cz - n; r <= cz + n; r++) for (let c = cx - n; c <= cx + n; c++) {
      const ox = x0 + (c + 0.5) * cell - x, oz = z0 + (r + 0.5) * cell - z, d = Math.hypot(ox, oz);
      if (d > reach || d < 1e-6 || !at(x + ox, z + oz)) continue;
      ax -= (ox / d) * (reach - d);
      az -= (oz / d) * (reach - d);
    }
    const l = Math.hypot(ax, az);
    return l > 1e-6 ? [ax / l, az / l] : null;
  };
  // a walk of dx, dz in small steps, sliding along the face of whatever it meets
  const step = (x, z, dx, dz) => {
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / (cell * 0.6)));
    dx /= n;
    dz /= n;
    const l = Math.hypot(dx, dz);
    for (let i = 0; i < n; i++) {
      if (free(x + dx, z + dz)) {
        x += dx;
        z += dz;
        continue;
      }
      const out = away(x + dx, z + dz);
      if (!out) break;
      // what is left of the step along the face, eased off it a little so the grid's corners don't catch
      const into = Math.min(0, dx * out[0] + dz * out[1]), sx = dx - into * out[0], sz = dz - into * out[1];
      if (Math.hypot(sx, sz) < l * 0.12) break; // square on: stand still
      let moved = false;
      // along the face, then easing off it, and at last just feeling round to the side the step was sliding to
      const turn = Math.sign(dx * sz - dz * sx) || 1;
      for (const [f, ease, a] of [[1, 0, 0], [1, 0.3, 0], [1, 0.7, 0], [1, 1.2, 0], [0, 1, 0], [0, 0, 0.6], [0, 0, 1.1], [0, 0, 1.5]]) {
        const c = Math.cos(a * turn), s = Math.sin(a * turn);
        const nx = x + (a ? dx * c - dz * s : sx * f + out[0] * l * ease), nz = z + (a ? dx * s + dz * c : sz * f + out[1] * l * ease);
        if (!free(nx, nz)) continue;
        x = nx;
        z = nz;
        moved = true;
        break;
      }
      if (!moved) break;
    }
    return [x, z];
  };
  // the nearest place to stand, looking outward in rings
  const near = (x, z) => {
    if (free(x, z)) return [x, z];
    for (let r = 0.1; r < 4; r += 0.1) for (let a = 0; a < 6.28; a += 0.26) if (free(x + Math.sin(a) * r, z + Math.cos(a) * r)) return [x + Math.sin(a) * r, z + Math.cos(a) * r];
    return [x, z];
  };
  return { solid, w, d, free, step, near };
}
