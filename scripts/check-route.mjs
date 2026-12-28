import assert from "node:assert";
import { alongWay, routeOver } from "../lib/centre/route.js";
// two rooms, a wall between them at x = 5 with a doorway at z 3 to 4
const free = (x, z) => x > 0 && x < 10 && z > 0 && z < 8 && !(x > 4.8 && x < 5.2 && !(z > 3 && z < 4));
const way = routeOver(free, [1, 1], [9, 7]);
assert.ok(way && way.length <= 6, "found, and straightened");
let last = way[0], len = 0;
for (const p of way) { len += Math.hypot(p[0] - last[0], p[1] - last[1]); last = p; }
assert.ok(len < 11.2, `not much longer than it need be: ${len}`);
for (let d = 0; d < len; d += 0.1) assert.ok(free(...alongWay(way, d)), "touches nothing");
assert.deepEqual(last, [9, 7]);
assert.equal(routeOver((x, z) => free(x, z) && !(x > 4.8 && x < 5.2), [1, 1], [9, 7]), null);
console.log("route: ok", way.length, "points,", len.toFixed(1), "m");
