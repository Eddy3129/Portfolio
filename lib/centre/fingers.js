// How a robot hand touch-types: which finger owns which key, and the bend of a finger's joints that puts its tip on a
// point. Pure arithmetic, checked by scripts/check-fingers.mjs.
// Fingers are numbered 0 to 3 from the index to the little finger, 4 is the thumb; hands are -1 (left) and 1 (right).

// columns 0-9 of the four rows of ten: the little finger has one column, the index two
const COLUMN = [[-1, 3], [-1, 2], [-1, 1], [-1, 0], [-1, 0], [1, 0], [1, 0], [1, 1], [1, 2], [1, 3]];
export const HOME = { "-1": ["F", "D", "S", "A"], 1: ["J", "K", "L", ";"] };
const EDGE = [[-1, 3], [1, 3], [-1, 3], [1, 3]]; // left shift, right shift, lock, backspace
// key: its index in the typewriter's KEYS (four rows of ten, then the edge keys, then the space bar)
export const fingerFor = (key) => (key < 40 ? COLUMN[key % 10] : EDGE[key - 40] ?? [1, 4]);

export const BONES = [[0.043, 0.026, 0.021], [0.047, 0.03, 0.022], [0.044, 0.028, 0.022], [0.036, 0.022, 0.019], [0.038, 0.027, 0.021]];
const CURL = 0.5; // the last joint's bend, which follows the middle one as a tendon would pull it

// Joint angles for a tip at (x, y, z) from the knuckle, in the hand's frame: forward is -z, up is y. `yaw` swings the
// finger sideways; the rest are how far each bone points below the hand's level. `short`: how far out of reach it was
export function reach([x, y, z], [a, b, c]) {
  const e = Math.sqrt(b * b + c * c + 2 * b * c * Math.cos(CURL)), off = Math.atan2(c * Math.sin(CURL), b + c * Math.cos(CURL));
  const flat = Math.hypot(x, z), far = Math.hypot(flat, y), d = Math.min(a + e - 1e-4, Math.max(Math.abs(a - e) + 1e-3, far));
  const down = Math.atan2(-y, flat), acos = (v) => Math.acos(Math.min(1, Math.max(-1, v)));
  const first = down - acos((a * a + d * d - e * e) / (2 * a * d)), second = down + acos((e * e + d * d - a * a) / (2 * e * d)) - off;
  return { yaw: Math.atan2(-x, -z), bend: [first, second, second + CURL], short: far - d };
}
// where those angles put the tip: the check, and nothing else, needs this
export function tipOf({ yaw, bend }, bones) {
  let flat = 0, y = 0;
  bend.forEach((t, i) => { flat += bones[i] * Math.cos(t); y -= bones[i] * Math.sin(t); });
  return [-Math.sin(yaw) * flat, y, -Math.cos(yaw) * flat];
}
