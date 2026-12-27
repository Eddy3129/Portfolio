// How a visitor walks. People keep a steady pace between setting off and stopping, at about two steps a second; the
// head rises and dips a couple of centimetres with every step and sways half as often (one figure of eight per pair
// of steps), while the eyes hold still on what they look at.
export const CADENCE = 2.05; // steps a second at full pace
const RISE = 0.022, SWAY = 0.012; // metres either side

// share of the way covered at t (0..1): a smooth set-off over `a` of the time, an even pace, a smooth stop over `b`
export function pace(t, a = 0.22, b = 0.34) {
  t = Math.min(1, Math.max(0, t));
  const top = 1 / (1 - a / 2 - b / 2);
  const ramp = (u, w) => (w ? top * (u / 2 - (w / (2 * Math.PI)) * Math.sin((Math.PI * u) / w)) : 0);
  if (t < a) return ramp(t, a);
  if (t > 1 - b) return 1 - ramp(1 - t, b);
  return top * (t - a / 2);
}
// how fast that is at t, as a share of full pace: the bob and the footfalls grow and die with it
export function speed(t, a = 0.22, b = 0.34) {
  const u = t < a ? t / a : t > 1 - b ? (1 - t) / b : 1;
  return (1 - Math.cos(Math.PI * Math.min(1, Math.max(0, u)))) / 2;
}
// The head's offset at a phase of the walk (2π to a step). It vaults over each planted leg and drops at the change of
// feet, so the curve is a row of arches, rounded where they meet, not a wave; and it sways once for every two steps.
// `landed` says whether a foot came down since the last phase.
export const bob = (phase, v) => ({ y: (Math.sqrt(Math.cos(phase / 2) ** 2 + 0.03) * 2 - 1.3) * RISE * v, x: Math.sin(phase / 2) * SWAY * v });
export const landed = (was, now) => Math.floor((now - Math.PI) / (2 * Math.PI)) > Math.floor((was - Math.PI) / (2 * Math.PI));

// A spring's critically damped pull toward a target (the "smooth damp" of game engines): it sets off and arrives without
// a jerk, and behaves the same at any frame rate. `v` is an object holding the speed under `key`.
export function damp(now, target, v, key, time, dt) {
  const w = 2 / time, x = w * dt, e = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x), d = now - target;
  const t = ((v[key] ?? 0) + w * d) * dt;
  v[key] = ((v[key] ?? 0) - w * t) * e;
  return target + (d + t) * e;
}

// The way on foot from a to b as [x, z] points: straight if it is clear, else by one point to the side of the middle,
// the nearest that clears everything. One bend, as a person goes round a table.
export function wayTo(a, b, free) {
  const l = Math.hypot(b.x - a.x, b.z - a.z) || 1, ux = (b.x - a.x) / l, uz = (b.z - a.z) / l;
  const via = (off) => ({ x: (a.x + b.x) / 2 - uz * off, z: (a.z + b.z) / 2 + ux * off });
  const at = (m, t) => { const u = 1 - t; return [u * u * a.x + 2 * u * t * m.x + t * t * b.x, u * u * a.z + 2 * u * t * m.z + t * t * b.z]; };
  // the ends are where the camera already is or must be, so only the way between is judged
  for (let r = 0; r <= 9; r += 0.5) for (const side of r ? [1, -1] : [1]) {
    const m = via(r * side);
    let clear = true;
    for (let i = 4; i < 28 && clear; i++) clear = free(...at(m, i / 31));
    if (clear) return [m.x, m.z];
  }
  return [(a.x + b.x) / 2, (a.z + b.z) / 2];
}
