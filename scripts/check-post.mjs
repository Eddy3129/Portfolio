// Posting the letter, checked: node scripts/check-post.mjs
import assert from "node:assert/strict";
import { bend, ENV, FOLD, PANEL, postAt, ROWS, T, TRAY } from "../lib/centre/post.js";
import { height, POCKET } from "../lib/centre/paper.js";

const set = { x: 0.03, print: [0.167, -0.063], lean: 0.33 }, dist = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
const marks = Object.values(T);
assert.deepEqual([...marks].sort((a, b) => a - b), marks); // one thing after another
let was = postAt(0, set);
for (let t = 0; t <= T.end; t += 1 / 120) {
  const p = postAt(t, set);
  for (const k of ["env", "letter"]) assert.ok(dist(p[k].at, was[k].at) < 0.02, `${k} jumps at ${t.toFixed(2)}`);
  assert.ok(dist(p.tool, was.tool) < 0.02, `the seal jumps at ${t.toFixed(2)}`);
  for (const h of p.hands) if (h) {
    assert.ok(h[0].every(Number.isFinite));
    assert.ok(h[0][1] > 0, `a hand goes through the desk at ${t.toFixed(2)}`);
  }
  was = p;
}
// each hand is on the thing it moves
const mid = (a, b, k = 0.5) => a + (b - a) * k;
for (let k = 0; k <= 1; k += 0.1) {
  const lift = postAt(mid(T.roll + 0.01, T.down - 0.01, k), set), [l, r] = lift.hands;
  assert.ok(Math.abs(dist(l[0], r[0]) - 0.186) < 1e-9 && dist(l[0], lift.letter.at) < 0.16, "both hold the sheet as it is carried");
  const seal = postAt(mid(T.shut + 0.01, T.sealed - 0.01, k), set);
  assert.ok(dist(seal.hands[1][0], seal.tool) < 0.067, "the right hand has the seal");
  const drop = postAt(mid(T.sealed + 0.01, T.end - 0.01, k), set);
  assert.ok(dist(drop.hands[1][0], drop.env.at) < 0.094, "and the envelope");
}
// the letter goes into the envelope, not through it: under the front at every point of the way, and never into the desk
for (let t = T.over; t <= T.in + 0.3; t += 1 / 120) {
  const { letter: { at, tilt, shape }, env } = postAt(t, set);
  for (const [y, z] of shape) {
    const up = at[1] + y * Math.cos(tilt) - z * Math.sin(tilt), out = at[2] + y * Math.sin(tilt) + z * Math.cos(tilt) - ENV[2];
    assert.ok(up > 0, `the letter is in the desk at ${t.toFixed(2)}`);
    if (out > -POCKET.d / 2 + 0.013) for (const x of [0, 0.06, 0.105]) assert.ok(up - ENV[1] < height(x, out, env), `the letter comes through the front at ${t.toFixed(2)}`);
  }
}
// paper doesn't stretch, whatever it is bent to
for (const b of [{}, { near: 2 }, { near: Math.PI, far: 1 }, { near: Math.PI, far: Math.PI }, { sag: 0.5 }]) {
  const q = bend(b);
  for (let i = 1; i < q.length; i++) assert.ok(Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]) <= ROWS[i] - ROWS[i - 1] + 1e-6);
}
const done = postAt(T.end, set), folded = postAt(T.over, set);
assert.deepEqual(done.hands, [null, null]);
assert.ok(dist(done.env.at, TRAY) < 1e-9 && done.wax && !done.letter.show);
assert.ok(Math.abs(folded.letter.near - Math.PI) < 1e-9 && Math.abs(folded.letter.far - Math.PI) < 1e-9 && dist(folded.letter.at, FOLD) < 1e-9);
assert.ok(PANEL < 0.112 && ENV[2] - FOLD[2] > 0.1); // it fits, and starts clear of the envelope
console.log("post: ok");
