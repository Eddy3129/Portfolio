// Coming into the cinema, second by second: down the last of the centre aisle at a stroll, a turn along the row between
// the seats, a turn back to the screen, and down into the seat with a hand on each armrest. `enter` is a pure function
// of time: where the eyes, the hands and the feet are. Checked by scripts/check-entrance.mjs.
// It is kept quiet on purpose: one even pace, no more than a few millimetres of step in the eyes, arms hanging at the
// sides, one look down and one up. Every movement that was larger than that looked like a cartoon.
import { MY_ROW, SEAT, SEATING } from "./world.js";

const { rows: ROWS, row0, rowD, rise } = SEATING;
export const AISLE = { x: -13.14, w: 1.1 }; // the middle of the centre aisle
export const FRONT = 0.775, HALF = 0.32; // how far a row's floor runs in front of its seats; how deep a half step is
export const LANDING = row0 + ROWS * rowD - FRONT; // where the back row's floor ends and the landing behind it begins
const TOP = (ROWS - 1) * rise, ROW_Z = SEAT.z - 0.52; // the line walked along the row
export const ANKLE = 0.085, LEG = 1; // the ankle over the sole; hip to ankle, straight
const EYE = 1.65, STEP = 0.6; // seconds a step
const DOWN_AT = 0.92, ALONG_AT = 0.78; // metres a second, on the stairs and between the seats
const CORNER = 2.7, THERE = CORNER + (SEAT.x - AISLE.x) / ALONG_AT; // when the row is reached, and the seat
export const SIT = THERE + 0.45, LENGTH = SIT + 3.6;
export const AGAIN = CORNER + 0.5; // where a second visit takes it up: already in the row

const clamp = (x) => Math.min(1, Math.max(0, x)), mix = (a, b, k) => a + (b - a) * k;
const S = (a, b, t) => { const x = clamp((t - a) / (b - a)); return x * x * (3 - 2 * x); };
// a mean over the moments either side, near ones counting most: it rounds off every corner of a path
const blur = (n) => Array.from({ length: n * 2 - 1 }, (_, i) => { const u = (i + 1 - n) / n; return [u, Math.cos((u * Math.PI) / 2) ** 2 / n]; });
const FEW = blur(13), MANY = blur(40);
const smooth = (f, t, reach, over = FEW) => over.reduce((v, [u, w]) => v + f(t + u * reach) * w, 0);

// the floor's height: level in a row, with a half step in the aisle before each drop
export function floorAt(x, z) {
  if (z > LANDING) return TOP;
  const r = Math.floor((z - row0 + FRONT) / rowD), into = z - row0 + FRONT - r * rowD;
  if (r < 0) return 0;
  const half = Math.abs(x - AISLE.x) < AISLE.w / 2 && into > rowD - HALF && r < ROWS - 1;
  return r * rise + (half ? rise / 2 : 0);
}
// where the body is: straight down the aisle, then straight along the row, at an even pace, the corners taken round
const zAt = (t) => ROW_Z + Math.max(0, CORNER - t) * DOWN_AT, xAt = (t) => mix(AISLE.x, SEAT.x, clamp((t - CORNER) / (THERE - CORNER)));
const body = (t) => [smooth(xAt, t, 0.6), smooth(zAt, t, 0.6)];
// which way it faces: the screen (0), along the row, and the screen again to sit
const ROW = -1.32;
const heading = (t) => ROW * (S(CORNER - 0.75, CORNER + 0.75, t) - S(THERE - 0.85, THERE + 0.6, t));

// Each footfall, worked out once: the feet take turns, each set down where the body will be over it, on a tread and
// not across its edge
const FALLS = [-1, 1].map((s) => {
  const list = [];
  for (let k = s < 0 ? -1 : 0; k * STEP < SIT + 0.25; k += 2) {
    const t = (k + 0.57) * STEP, [x, zz] = body(t), yaw = heading(t);
    let z = zz - Math.sin(yaw) * s * 0.095;
    const fx = x + Math.cos(yaw) * s * 0.095;
    for (let i = 0; i < 6 && floorAt(fx, z - 0.15) !== floorAt(fx, z + 0.09); i++) z -= 0.05;
    list.push({ t: k * STEP, at: [fx, floorAt(fx, z), z], yaw });
  }
  return list;
});
// the steps heard: [when, which foot]
export const STEPS = FALLS.flatMap((l, i) => l.filter((f) => f.t > 0.05).map((f) => [f.t, i ? 1 : -1])).sort((a, b) => a[0] - b[0]);

function foot(i, t) {
  const l = FALLS[i];
  let k = 0;
  while (k < l.length - 1 && l[k + 1].t <= t) k++;
  const a = l[k], b = l[k + 1] ?? a, u = clamp((t - (b.t - STEP * 0.86)) / (STEP * 0.86)), e = S(0, 1, u);
  if (a === b || !u) return { at: a.at, yaw: a.yaw, lift: 0 };
  // up and over, and down late: the heel clears the tread it is leaving
  const y = mix(a.at[1], b.at[1], S(0.62, 1, u)) + (a.at[1] === b.at[1] ? 0.06 : 0.13) * Math.sin(Math.PI * u);
  return { at: [mix(a.at[0], b.at[0], e), y, mix(a.at[2], b.at[2], e)], yaw: mix(a.yaw, b.yaw, e), lift: Math.sin(Math.PI * u) };
}

// end: the seated view ({ p: [x, y, z], pitch, fov })
export function enter(t, { end, fov }) {
  const [x, z] = body(t), turn = heading(t), beat = (Math.PI * t) / STEP;
  const moving = 1 - S(THERE - 0.5, THERE + 0.2, t);
  const floor = smooth((u) => floorAt(...body(u)), t, 0.8, MANY); // the stairs, as a slope
  // the knees bend first and the seat is found on the way down
  const lower = S(SIT, SIT + 1.75, t), backward = S(SIT + 0.25, SIT + 1.8, t);
  const step = -0.005 * (1 - Math.cos(beat * 2)) * moving, sway = Math.sin(beat) * 0.006 * moving;
  const right = [Math.cos(turn), -Math.sin(turn)]; // the body's right, over the floor
  const eye = [
    mix(x + right[0] * sway, end.p[0], backward),
    mix(floor + EYE + step, end.p[1], lower),
    mix(z + right[1] * sway, end.p[2], backward) - 0.07 * Math.sin(Math.PI * S(SIT, SIT + 1.7, t)),
  ];
  // the eyes go a moment before the body, and settle: ahead, a little down for the stairs and the row, down once to the
  // armrests, and up to the picture
  const yaw = heading(t + 0.18) * 0.94;
  const pitch = 0.03 - 0.3 * S(0.3, 1.9, t) - 0.56 * S(THERE, SIT + 1.25, t) + (end.pitch + 0.83) * S(SIT + 1.7, LENGTH, t);
  const hip = [mix(x, SEAT.x, backward), mix(floor + 0.96 + step, SEAT.floor + 0.64, lower), mix(z + 0.06, SEAT.z + 0.14, backward)];
  // the hips drop as far as the lower leg needs on a stair
  const feet = [foot(0, t), foot(1, t)];
  for (const { at } of feet) hip[1] = Math.min(hip[1], at[1] + ANKLE + Math.sqrt(Math.max(0, LEG * LEG - (at[0] - hip[0]) ** 2 - (at[2] - hip[2]) ** 2)));
  // the arms hang, swinging a little against the legs; then each hand goes to its armrest and takes the weight
  const hands = [-1, 1].map((s, i) => {
    const rest = S(SIT + 0.1 + (i ? 0 : 0.12), SIT + 1.35 + (i ? 0 : 0.12), t), out = s * 0.25, ahead = 0.1 + Math.sin(beat) * s * 0.07 * moving;
    const free = [eye[0] + right[0] * out - Math.sin(turn) * ahead, eye[1] - 0.83, eye[2] + right[1] * out - Math.cos(turn) * ahead];
    const arm = [SEAT.x + s * 0.282, SEAT.floor + 0.7 + 0.021, SEAT.z - 0.09];
    return { at: free.map((v, k) => mix(v, arm[k], rest) + (k === 1 ? 0.05 * Math.sin(Math.PI * rest) : 0)), rest };
  });
  return { eye, pitch, yaw, turn, fov: mix(fov, end.fov, S(SIT + 1.5, LENGTH, t)), hip, hands, feet };
}
// what else is heard
export const CUES = [[SIT + 0.15, "servo"], [SIT + 1.45, "creak"]];

// how far in just now (the rig writes it; the body and the screen's countdown read it): null when nobody is coming in
export const entry = { t: null, end: null };
