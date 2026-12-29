// The lift's needle: however unevenly the building comes in, it never leaps, never goes back, and is near the top in time.
import assert from "node:assert";
import { DIAL, dialNear, dialPace } from "../lib/centre/lift.js";
const runs = {
  quick: (t) => (t < 1.4 ? t * 0.24 : t < 3.9 ? 0.45 : t < 4.5 ? 0.87 : 1),
  slow: (t) => (t < 7 ? 0.06 : t < 9 ? 0.45 : 1),
  cached: (t) => (t < 1.5 ? 0.45 : 1),
};
for (const [name, ready] of Object.entries(runs)) for (const usual of [3, 7, 12]) {
  let at = 0, v = DIAL.slow, t = 0, up = 0, done = 0;
  for (; t < 18; t += 0.1) {
    const to = dialPace({ at, v, t, ready: ready(t), usual, dt: 0.1 });
    up = Math.max(up, Math.abs(to - v) / 0.1);
    v = to;
    at += v * 0.1;
    done ||= ready(t) >= 0.85 ? t : 0;
    if (done && dialNear(at, v)) break;
  }
  assert(at < DIAL.sweep, `${name}: over the top`);
  assert(up < 45, `${name}: a jerk of ${up.toFixed(0)}`);
  assert(t - done < 4, `${name}, usually ${usual} s: kept waiting ${(t - done).toFixed(1)} s`);
  console.log(name, usual, `stops at ${t.toFixed(1)} s, ${(t - done).toFixed(1)} s after it could`);
}
