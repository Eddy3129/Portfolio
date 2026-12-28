import assert from "node:assert";
import { rolled, strider, stride } from "../lib/centre/strider.js";
import { LAND } from "../lib/centre/walk.js";
const w = strider(0, 0, 0), dt = 1 / 60;
let both = 0, reach = 0, steps = 0;
for (const [goal, face] of [[[3, 0], 1], [[3, 4], null], [[-2, 1], Math.PI], [[-2, -3], -2]]) {
  let there = false, n = 0;
  while (!there && n++ < 60 * 25) {
    const was = w.feet.map((f) => ({ ...f }));
    there = stride(w, dt, { goal, face });
    w.feet.forEach((f, i) => {
      if (!f.from && !was[i].from) assert.ok(f.x === was[i].x && f.z === was[i].z, "a planted foot slid");
      reach = Math.max(reach, Math.hypot(f.x - w.x, f.z - w.z));
      if (!f.from && was[i].from) steps++;
    });
    if (w.big > 0.5 && w.feet.every((f, i) => f.from && (w.phase + i / 2) % 1 < LAND)) both++;
  }
  assert.ok(there, `never arrived at ${goal}: ${w.x.toFixed(2)}, ${w.z.toFixed(2)}`);
}
// a steady walk: the pace never sags at a corner passed through, and no foot's roll or height jumps
const q = strider(0, 0, 0);
let slow = 9, jump = 0, up = -1, toes = 1, last = null;
for (let i = 0; i < 60 * 9; i++) {
  stride(q, dt, { goal: [0, -40], pace: 1.1, through: true });
  const now = [0, 1].map((k) => rolled(q, k));
  if (i > 120) {
    slow = Math.min(slow, q.v);
    now.forEach((r, k) => { jump = Math.max(jump, Math.abs(r.pitch - last[k].pitch), Math.abs(r.rise - last[k].rise) * 4); up = Math.max(up, r.pitch); toes = Math.min(toes, r.pitch); });
  }
  last = now;
}
assert.ok(slow > 1.09, `slowed to ${slow}`);
assert.ok(jump < 0.2, `a foot jumped by ${jump}`);
assert.ok(up > 0.3 && toes < -0.55, `no roll: ${toes} to ${up}`);
assert.equal(both, 0, "both feet in the air");
assert.ok(reach < 0.5, `a foot was left ${reach} m behind`);
for (let i = 0; i < 200; i++) stride(w, dt, {});
const still = JSON.stringify(w.feet);
for (let i = 0; i < 200; i++) stride(w, dt, {});
assert.equal(JSON.stringify(w.feet), still, "shuffles while standing");
console.log("strider: ok", steps, "steps, feet within", reach.toFixed(2), "m");
