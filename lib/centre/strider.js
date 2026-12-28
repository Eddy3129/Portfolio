// Walking, for the robots that aren't the visitor: a body that steers, and feet that keep up with it. A foot on the
// floor stays exactly where it was set down; it is picked up in its turn and put where the body will be over it, so
// strolling, turning on the spot and stopping short all come out of the one rule. How a foot travels, rolls and lifts
// is a real person's (lib/centre/walk.js). Pure arithmetic, checked by scripts/check-strider.mjs. Forward is -z at
// yaw 0, as for the camera.
import { at, LAND, REACH, T, V } from "./walk.js";

const LEAVE = 0.8, WIDE = 0.078; // when in the stride the heel starts to come up; half the stance
const AIR = 1 - LEAVE + LAND, A0 = at("along", LEAVE) + LEAVE - 1, A1 = at("along", LAND) + LAND;
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), S = (x) => x * x * (3 - 2 * x), part = (x) => x - Math.floor(x);
const HEEL = 0.06, BALL = 0.13, clamp = (x) => Math.min(1, Math.max(0, x));
// slower walkers take shorter steps as well as fewer
const cadence = (v) => Math.max(0.86, Math.sqrt(v / V));
export const bigness = (v) => { const x = clamp(v / (0.8 * V)); return x * (2 - x); }; // how much of a full stride's movement there is

export function strider(x, z, yaw) {
  const at_ = (s) => [x + Math.cos(yaw) * s * WIDE, z - Math.sin(yaw) * s * WIDE];
  return { x, z, yaw, v: 0, phase: 0, big: 0, still: true, feet: [-1, 1].map((s) => { const [fx, fz] = at_(s); return { x: fx, z: fz, yaw, from: null, u: 1 }; }) };
}

// `goal`: [x, z] to walk to, or null to stand. `face`: the way to stand. `pace`: metres a second. `through`: the goal is
// only a corner on the way, not to be slowed for. True once there
export function stride(w, dt, { goal = null, face = null, pace = 1.05, through = false }) {
  let want = 0, turn = 0, far = 0;
  if (goal) {
    const dx = goal[0] - w.x, dz = goal[1] - w.z;
    far = Math.hypot(dx, dz);
    turn = far > 0.05 ? wrap(Math.atan2(-dx, -dz) - w.yaw) : 0;
    want = pace * Math.max(0, Math.cos(Math.min(Math.PI / 2, Math.abs(turn) * 1.6))) * (through ? 1 : Math.min(1, far / 0.7));
  }
  if (face !== null && far < 0.12) turn = wrap(face - w.yaw);
  w.v += Math.max(-1.5 * dt, Math.min(0.95 * dt, want - w.v));
  // the turn itself is eased in and out
  const spin = Math.max(-1.5, Math.min(1.5, turn * 2.6));
  w.spin = (w.spin ?? 0) + (spin - (w.spin ?? 0)) * (1 - Math.exp(-dt / 0.16));
  w.yaw += w.spin * dt;
  w.big = bigness(w.v);
  const fx = -Math.sin(w.yaw), fz = -Math.cos(w.yaw), quick = cadence(Math.max(w.v, want)), beat = quick / T; // setting off, the feet are ahead of the body
  w.x += fx * w.v * dt;
  w.z += fz * w.v * dt;
  // where a foot should come down, `left` seconds from now, and whether it is out of its place
  const place = (s, left) => { const lead = w.v * left + REACH * w.v / V / quick; return [w.x - fz * s * WIDE + fx * lead, w.z + fx * s * WIDE + fz * lead]; };
  const strayed = (f, s) => { const lead = w.v * 0.2; return w.v > 0.08 || Math.hypot(w.x - fz * s * WIDE + fx * lead - f.x, w.z + fx * s * WIDE + fz * lead - f.z) > 0.04 || Math.abs(wrap(w.yaw - f.yaw)) > 0.14; };
  // setting off from a stand, the foot that is further behind goes at once
  if (w.still && w.feet.some((f, i) => strayed(f, i ? 1 : -1))) {
    const back = w.feet.map((f) => (f.x - w.x) * fx + (f.z - w.z) * fz), i = Math.abs(back[0] - back[1]) > 0.02 ? +(back[1] < back[0]) : +(turn < 0);
    w.still = false;
    w.phase = part(LEAVE + i * 0.5 - 1e-6);
  }
  const was = w.phase;
  w.phase = part(was + dt * beat);
  w.feet.forEach((f, i) => {
    const s = i ? 1 : -1, u0 = part(was + i * 0.5), u = part(w.phase + i * 0.5);
    if (!f.from && u0 < LEAVE && u >= LEAVE && strayed(f, s)) f.from = [f.x, f.z, f.yaw];
    if (!f.from) return;
    const gone = part(u - LEAVE);
    f.u = Math.min(1, gone / AIR);
    if (gone >= AIR || f.u >= 1) { [f.x, f.z] = f.to; f.yaw = f.turned; f.from = null; f.u = 1; return; }
    // the mark is settled a little before the foot is down on it
    if (f.u < 0.9 || !f.to) { f.to = place(s, ((AIR - gone) / beat)); f.turned = w.yaw + w.spin * 0.15; }
    const e = clamp((at("along", u) + u - (u >= LEAVE ? 1 : 0) - A0) / (A1 - A0)), r = S(clamp((f.u - 0.25) / 0.6));
    f.x = f.from[0] + (f.to[0] - f.from[0]) * e;
    f.z = f.from[1] + (f.to[1] - f.from[1]) * e;
    f.yaw = f.from[2] + wrap(f.turned - f.from[2]) * r;
  });
  w.still ||= w.v < 0.02 && w.feet.every((f, i) => !f.from && !strayed(f, i ? 1 : -1)); // until a foot next sets off
  return !!goal && far < 0.12 && w.v < 0.08 && (face === null || Math.abs(wrap(face - w.yaw)) < 0.06);
}

// A foot's roll and height: { pitch (toes up is positive), rise (of the ankle) }. The sole never goes through the floor:
// it turns about the heel in front and about the ball of the foot behind
export function rolled(w, i) {
  const f = w.feet[i], u = part(w.phase + i * 0.5), down = u > LAND && u < LEAVE;
  const pitch = Math.max(-1.02, at("pitch", u)) * w.big * (f.from || down ? 1 : 0);
  const roll = pitch > 0 ? HEEL * Math.sin(pitch) : BALL * Math.sin(-pitch);
  const step = f.from ? 0.045 * Math.sin(Math.PI * clamp((f.u - 0.2) / 0.8)) * (1 - w.big) : 0; // shuffling round, it is just picked up
  return { pitch, rise: Math.max(roll, f.from ? at("rise", u) * w.big : 0) + step };
}
