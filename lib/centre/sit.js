// Sitting down at the typewriter, second by second, as the eyes and the chair go through it. The visitor never leaves
// the line between chair and machine: the chair comes straight back, and they step in over it. The head leads every part of it: down to the
// chair as the hand reaches, up to the machine for the two steps in, forward and down as the trunk folds, then the
// drop, a little deeper than the seat's height and back as the seat takes the weight, and the chair hitched in twice.
// `pose` is a pure function of time, so getting up is the same thing run backward.
export const LENGTH = 3.4;
export const EYE = 1.65;
const clamp = (x) => Math.min(1, Math.max(0, x));
const S = (a, b, t) => { const x = clamp((t - a) / (b - a)); return x * x * x * (x * (6 * x - 15) + 10); }; // still at both ends
const hump = (a, b, t) => { const x = clamp((t - a) / (b - a)); return Math.sin(Math.PI * x) ** 2; };

// how far behind its place under the table the chair stands once you are seated, and how far behind it you stood
export const SEATED = 0.16, BEHIND = 0.88;

// x, z: the chair's place. machine: the point looked at on the typewriter. end: the seated view ({ p, t, fov }).
export function pose(t, { x, z, machine, end, fov }) {
  const [ex, ey, ez] = end.p, stand = z + BEHIND, before = z - 0.02; // before: standing at the seat's front edge
  // the chair: drawn straight back, and hitched in again once you are on it
  const hitch = 0.5 * S(2.68, 2.92, t) + 0.5 * S(3.0, 3.24, t);
  const chair = { x: 0, z: S(0.32, 0.92, t) * (0.46 - (0.46 - SEATED) * hitch), yaw: 0 };
  // the eyes' place
  const lower = S(1.8, 2.52, t), after = Math.max(0, t - 2.4), settle = Math.exp(-after * 6) * (1 - Math.cos(after * 12));
  const steps = 0.018 * (hump(0.86, 1.3, t) + hump(1.26, 1.7, t));
  const y = EYE - 0.09 * hump(0.08, 0.95, t) + steps - (EYE - ey) * lower - 0.045 * settle;
  const fold = 0.15 * hump(1.62, 2.66, t); // the trunk folds forward over the knees, and comes up again seated
  const seat = z + 0.1;
  const zz = stand + (before - stand) * S(0.85, 1.98, t) + (seat - before) * S(1.95, 2.55, t) + (ez - seat) * (0.35 * S(2.64, 2.96, t) + 0.65 * S(2.94, 3.4, t)) - fold - 0.1 * hump(0.08, 0.6, t) + 0.16 * S(0.34, 0.92, t) * (1 - S(0.9, 1.95, t)); // half a step back with the chair
  // the head's tilt, on one line through a few marks: at the machine, down to the chair for the hand, up to the machine to
  // step in, down again as the trunk folds, and up to the paper. No more nods than that, whatever the body is doing
  const tilt = ([px, py, pz], [qx, qy, qz]) => Math.atan2(qy - py, Math.hypot(qx - px, qz - pz));
  const first = tilt([x, EYE, stand], machine), last = tilt(end.p, end.t);
  const marks = [[0.05, first], [0.72, -0.8], [1.4, -0.62], [2.0, -0.74], [2.8, last]];
  let pitch = first;
  for (let i = 1; i < marks.length; i++) pitch += (marks[i][1] - marks[i - 1][1]) * S(marks[i - 1][0], marks[i][0], t);
  const look = [0, Math.sin(pitch), -Math.cos(pitch)];
  const eye = [x + (ex - x) * S(2.6, 3.3, t), y, zz];
  return { eye, look: look.map((v, k) => eye[k] + v), fov: fov + (end.fov - fov) * S(2.3, 3.4, t), chair };
}

// what is heard, and when
export const CUES = [[0.36, "scrape"], [0.7, "step"], [1.12, "step"], [1.5, "step"], [2.48, "creak"], [2.7, "nudge"], [3.02, "nudge"]];

// where the chair is just now, off its place under the table (the rig writes it, the chair in the room reads it)
export const chairAt = { x: 0, z: 0, yaw: 0 };
