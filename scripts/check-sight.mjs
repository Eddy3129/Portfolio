// Which rooms are drawn from where: node --no-warnings scripts/check-sight.mjs
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, rmSync } from "node:fs";
import * as THREE from "three";
const from = new URL("../lib/centre/", import.meta.url), copy = new URL("sight.check.mjs", from);
writeFileSync(copy, readFileSync(new URL("sight.js", from), "utf8").replace('"./world"', '"./world.js"'));
const { inSight, show, showAll, isDrawn } = await import(copy).finally(() => rmSync(copy));
const look = (p, t) => { const c = new THREE.PerspectiveCamera(62, 1.6, 0.1, 300); c.position.set(...p); c.lookAt(...t); return inSight(c).sort().join(); };
assert.equal(look([11, 1.65, -20], [11, 1.65, -30]), "museum"); // the hall's far wall
assert.equal(look([7.7, 1.65, -20], [7.7, 1.65, 0]), "desk,museum,studio"); // back through the doorway, and the one after it
assert.equal(look([7.7, 1.65, -12], [7.7, 1.65, -30]), "desk,museum"); // standing in it
assert.equal(look([-10, 1.65, -2], [-20, 1.65, -8]), "studio");
assert.equal(look([-10, 1.65, -2.2], [5, 1.65, -2.2]), "desk,museum,studio"); // two doorways in line of sight: both rooms
assert.equal(look([-11, 5.2, -17], [-11, 8, -34]), "cinema");
assert.equal(look([30, 34, 26], [0, 0, -15]), "cinema,desk,museum,studio"); // from outside
const scene = new THREE.Scene(), room = new THREE.Group(), mesh = new THREE.Mesh(), lamp = new THREE.PointLight();
room.userData = { room: "desk" }; mesh.layers.enable(2); room.add(mesh, lamp); scene.add(room);
show(scene, ["museum"]);
assert(!isDrawn(mesh) && mesh.layers.mask === 0 && lamp.layers.mask === 1, "hidden, its lamp kept");
showAll(scene);
assert(isDrawn(mesh) && mesh.layers.mask === 5, "back as it was");
console.log("sight: ok");
