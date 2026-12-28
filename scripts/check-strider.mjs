import assert from "node:assert";
import { strider, stride } from "../lib/centre/strider.js";
const w = strider(0, 0, 0), dt = 1 / 60;
let both = 0, reach = 0, steps = 0;
for (const [goal, face] of [[[3, 0], 1], [[3, 4], null], [[-2, 1], Math.PI], [[-2, -3], -2]]) {
  let there = false, n = 0;
  while (!there && n++ < 60 * 25) {
    const was = w.feet.map((f) => ({ ...f }));
    there = stride(w, dt, { goal, face });
    w.feet.forEach((f, i) => {
      if (f.u === 1 && was[i].u === 1) assert.ok(f.x === was[i].x && f.z === was[i].z, "a planted foot slid");
      reach = Math.max(reach, Math.hypot(f.x - w.x, f.z - w.z));
      if (f.fell) { steps++; f.fell = false; }
    });
    if (w.feet.every((f) => f.u < 1)) both++;
  }
  assert.ok(there, `never arrived at ${goal}: ${w.x.toFixed(2)}, ${w.z.toFixed(2)}`);
}
assert.equal(both, 0, "both feet in the air");
assert.ok(reach < 0.42, `a foot was left ${reach} m behind`);
for (let i = 0; i < 200; i++) stride(w, dt, {});
const still = JSON.stringify(w.feet);
for (let i = 0; i < 200; i++) stride(w, dt, {});
assert.equal(JSON.stringify(w.feet), still, "shuffles while standing");
console.log("strider: ok", steps, "steps, feet within", reach.toFixed(2), "m");
