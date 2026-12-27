// The robot typist's fingers, checked: node scripts/check-fingers.mjs
import assert from "node:assert/strict";
import { BONES, fingerFor, reach, tipOf } from "../lib/centre/fingers.js";

for (const bones of BONES) for (const p of [[0, -0.05, -0.05], [0.012, -0.04, -0.06], [-0.01, -0.055, -0.03]]) {
  const r = reach(p, bones), t = tipOf(r, bones);
  assert.ok(Math.abs(r.short) < 1e-9, "within reach");
  t.forEach((v, i) => assert.ok(Math.abs(v - p[i]) < 1e-9, `tip lands on the point: ${t} for ${p}`));
  assert.ok(r.bend[0] < r.bend[1] && r.bend[1] < r.bend[2], "a finger only curls inward");
}
assert.ok(reach([0, -0.2, -0.2], BONES[0]).short > 0.1); // too far: stretched toward it, no NaN
assert.ok(reach([0, 0, 0], BONES[0]).bend.every(Number.isFinite));
assert.deepEqual(fingerFor(13), [-1, 0]); // F, the left index
assert.deepEqual(fingerFor(16), [1, 0]); // J, the right index
assert.deepEqual(fingerFor(43), [1, 3]); // backspace, the right little finger
assert.deepEqual(fingerFor(44), [1, 4]); // the space bar, a thumb
console.log("fingers: ok");
