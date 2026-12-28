// node scripts/check-heard.mjs: what plays where, and from which side
import assert from "node:assert/strict";
import { choose, heard, PLAYERS, side } from "../lib/centre/heard.js";
const none = [], D = PLAYERS.desk.at;
// nearer is louder; through a doorway is quieter and duller; the cinema is shut
const near = heard(D, "desk", "desk", D[0], D[2] + 1), far = heard(D, "desk", "desk", D[0], D[2] + 9), next = heard(D, "desk", "museum", 7.75, -12.5);
assert(near.gain > far.gain && far.gain > 0.1 && near.gain < 1);
assert(next && next.gain < near.gain && next.tone < near.tone);
assert.equal(heard(D, "desk", "cinema", -5, -20), null);
// each room has its own; stopping one leaves its neighbour, through the door, or nothing
assert.equal(choose("desk", 11.4, -7, none).key, "desk");
assert.equal(choose("studio", -15, -5, none).key, "studio");
assert.equal(choose("museum", 18, -16, none).key, "museum");
assert.equal(choose("cinema", -11, -17, none).key, "cinema");
assert.equal(choose(null, 30, 26, none).key, "desk");
assert.equal(choose(null, 30, 26, ["desk"]), null);
assert.equal(choose("museum", 18, -16, ["museum", "desk"]), null);
// no flickering between two songs on the threshold: walking slowly through, it changes at most once each way
for (const [a, b, line] of [["desk", "studio", (t) => [2 - t * 6, -2.3]], ["desk", "museum", (t) => [7.75, -9 - t * 6]]]) {
  let now = a, changes = 0;
  for (let t = 0; t <= 1; t += 0.002) {
    const [x, z] = line(t), here = (a === "desk" && b === "studio" ? x >= 0 : z >= -12) ? a : b, k = choose(here, x, z, none, now).key;
    if (k !== now) { changes++; now = k; }
  }
  assert(changes <= 1, `${a} to ${b}: ${changes}`);
}
// facing -z, east is on the right; turned round, on the left; ahead is neither
assert(side([5, 0], 0, 0, 0) > 0.7 && side([5, 0], 0, 0, Math.PI) < -0.7 && Math.abs(side([0, -5], 0, 0, 0)) < 1e-9);
assert(side([0, -5], 0, 0, Math.PI / 2) > 0.7); // facing -x (west), north is on the right
console.log("heard: all right");
