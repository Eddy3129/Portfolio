// node scripts/check-pace.mjs
import assert from "node:assert/strict";
import { due, pacer } from "../lib/centre/pace.js";
// `work`: how long frame i takes, ms; a frame not ready at a beat waits for the next
function run(hz, work, secs = 12, round = (t) => t) {
  const p = pacer(), beat = 1000 / hz, steps = [];
  let t = 1000, free = 0, i = 0, was = 0, total = 0;
  while (t < 1000 + secs * 1000) {
    if (due(p, round(t + (i % 3) * 0.05))) { steps.push([t - was, p.step * 1000]); was = t; free = t + work(i); total += p.step; } else free = t;
    i++;
    do t += beat; while (t < free - 0.01);
  }
  return { p, tail: steps.slice(Math.floor(steps.length / 2)), total };
}
const spread = (r) => Math.max(...r.tail.map((s) => s[0])) - Math.min(...r.tail.map((s) => s[0]));
const quick = run(120, () => 5), strained = run(120, (i) => (i % 3 ? 6 : 11)), plain = run(60, () => 9), slow = run(60, (i) => (i % 3 ? 12 : 20));
assert.equal(quick.p.every, 1); // keeps up: gets all of it
assert.equal(strained.p.every, 2); // doesn't: an even half
assert(spread(strained) < 0.5, `uneven by ${spread(strained)} ms`);
assert.equal(plain.p.every, 1);
assert.equal(slow.p.every, 1); // never halved to thirty
const rounded = run(120, (i) => (i % 3 ? 6 : 11), 12, Math.floor); // Firefox's clock
assert(Math.abs(rounded.p.beat - 8.33) < 0.25, `a beat of ${rounded.p.beat}`);
const steps = rounded.tail.map((s) => s[1]);
assert(Math.max(...steps) - Math.min(...steps) < 1.2, `steps of ${Math.min(...steps)} to ${Math.max(...steps)}`);
for (const r of [quick, strained, plain, slow, rounded]) assert(Math.abs(r.total - 12) < 0.2, `the clock runs true: ${r.total}`);
console.log("pace: ok");
