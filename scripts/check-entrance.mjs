// Coming into the cinema, checked: node --no-warnings scripts/check-entrance.mjs
import assert from "node:assert/strict";
import { AISLE, enter, floorAt, LENGTH, SIT, STEPS } from "../lib/centre/entrance.js";
import { cinemaShot, SEAT, SEATING } from "../lib/centre/world.js";

const shot = cinemaShot(1.6), set = { end: { p: shot.position, pitch: Math.atan2(shot.target[1] - shot.position[1], shot.position[2] - shot.target[2]), fov: shot.fov }, fov: 62 };
const far = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]));
let was = enter(0, set), quickest = 0, at = 0;
for (let t = 0; t <= LENGTH; t += 1 / 60) {
  const q = enter(t, set);
  assert.ok([...q.eye, q.pitch, q.yaw, q.fov, ...q.hip, ...q.hands.flatMap((h) => h.at), ...q.feet.flatMap((f) => f.at)].every(Number.isFinite), `finite at ${t}`);
  const v = far(q.eye, was.eye) * 60; if (v > quickest) { quickest = v; at = t; }
  assert.ok(Math.abs(q.pitch - was.pitch) * 60 < 0.75 && Math.abs(q.yaw - was.yaw) * 60 < 1.6, `the head turns quietly at ${t.toFixed(2)}`);
  q.feet.forEach((f, i) => {
    assert.ok(f.at[1] >= floorAt(f.at[0], f.at[2]) - 0.02, `foot ${i} above the floor at ${t.toFixed(2)}: ${f.at[1].toFixed(2)} on ${floorAt(f.at[0], f.at[2])}`);
    const leg = far(q.hip, [f.at[0], f.at[1] + 0.09, f.at[2]]);
    assert.ok(leg < 1.04 && q.hip[1] - was.hip[1] < 0.03, `leg ${i} can reach at ${t.toFixed(2)}: ${leg.toFixed(2)}`);
  });
  // never through a seat: in the row before sitting, the body keeps to the strip in front of the cushions
  if (t > 3.4 && t < SIT) assert.ok(q.hip[2] < SEAT.z - 0.4 && q.hip[2] > SEAT.z - 0.78);
  was = q;
}
assert.ok(quickest < 1.35, `walking pace at ${at.toFixed(2)} (${quickest.toFixed(2)} m/s)`);
const last = enter(LENGTH, set);
assert.ok(far(last.eye, set.end.p) < 0.004 && Math.abs(last.pitch - set.end.pitch) < 1e-6 && Math.abs(last.yaw) < 1e-6 && Math.abs(last.fov - set.end.fov) < 1e-6, "ends in the seat, on the picture");
assert.equal(floorAt(AISLE.x, SEAT.z), SEAT.floor);
assert.equal(floorAt(AISLE.x, SEAT.z + SEATING.rowD - 0.9), SEAT.floor + SEATING.rise / 2);
assert.ok(STEPS.length > 6);
console.log("entrance: ok", quickest.toFixed(2), "m/s at most,", STEPS.length, "steps");
