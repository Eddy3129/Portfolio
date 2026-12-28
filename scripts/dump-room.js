// Pasted into the console of the dev site (or evaluated by a browser driver), once the building has settled: returns
// everything standing in the study and reception as one triangle soup, and the lamps (not the robots, who move), for scripts/bake-floors.py
(() => {
  const scene = window.__scene, pos = [], lamps = [];
  const V = scene.position.constructor, v = new V(), M = scene.matrixWorld.constructor, m = new M(), im = new M();
  const box = { x0: -22.3, x1: 22.3, z0: -12.3, z1: 4.4 };
  const shown = (o) => { for (; o; o = o.parent) if (!o.visible && o.name !== "enclosure") return false; return true; };
  const push = (g, mat) => {
    const p = g.attributes.position, n = g.index ? g.index.count : p.count, a = [];
    for (let i = 0; i < n; i += 3) {
      a.length = 0;
      let inside = false, high = false;
      for (let k = 0; k < 3; k++) {
        v.fromBufferAttribute(p, g.index ? g.index.getX(i + k) : i + k).applyMatrix4(mat);
        a.push(+v.x.toFixed(3), +v.y.toFixed(3), +v.z.toFixed(3));
        if (v.x > box.x0 && v.x < box.x1 && v.z > box.z0 && v.z < box.z1) inside = true;
        if (v.y > 0.05) high = true; // floors and rugs lie in the light, they don't stand in it
      }
      if (inside && high) for (const c of a) pos.push(c);
    }
  };
  scene.updateMatrixWorld();
  scene.traverse((o) => {
    if (o.isPointLight && shown(o)) {
      v.setFromMatrixPosition(o.matrixWorld);
      if (v.z > box.z0 && v.y < 4.6) lamps.push({ at: v.toArray(), power: o.intensity, reach: o.distance, color: o.color.toArray() });
    }
    if (!o.isMesh || o.isSkinnedMesh || !shown(o) || o.material.transparent || o.material.alphaTest || o.material.isMeshBasicMaterial || o.material.visible === false) return;
    if (o.isInstancedMesh) for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, im); push(o.geometry, m.multiplyMatrices(o.matrixWorld, im)); }
    else push(o.geometry, o.matrixWorld);
  });
  return JSON.stringify({ pos, lamps });
})()
