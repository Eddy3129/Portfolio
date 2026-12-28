// Walking, for the robots that aren't the visitor: a body that steers, and feet that keep up with it. A foot on the
// floor stays exactly where it was set down; it is picked up in its turn and put where the body will be over it, so
// strolling, turning on the spot and stopping short all come out of the one rule. Pure arithmetic, checked by
// scripts/check-strider.mjs. Forward is -z at yaw 0, as for the camera.
const SWING = 0.42, BEAT = 0.52, WIDE = 0.095; // seconds in the air; seconds a step; half the stance
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)), S = (x) => x * x * (3 - 2 * x);

export function strider(x, z, yaw) {
  const at = (s) => [x + Math.cos(yaw) * s * WIDE, z - Math.sin(yaw) * s * WIDE];
  return { x, z, yaw, v: 0, phase: 0, feet: [-1, 1].map((s) => { const [fx, fz] = at(s); return { x: fx, z: fz, yaw, lift: 0, u: 1, from: null }; }) };
}

// `goal`: [x, z] to walk to, or null to stand. `face`: the way to stand. `pace`: metres a second. True once there
export function stride(w, dt, { goal = null, face = null, pace = 0.85 }) {
  let want = 0, turn = 0, far = 0;
  if (goal) {
    const dx = goal[0] - w.x, dz = goal[1] - w.z;
    far = Math.hypot(dx, dz);
    turn = far > 0.05 ? wrap(Math.atan2(-dx, -dz) - w.yaw) : 0;
    want = pace * Math.max(0, Math.cos(Math.min(Math.PI / 2, Math.abs(turn) * 1.5))) * Math.min(1, far / 0.5);
  }
  if (face !== null && far < 0.12) turn = wrap(face - w.yaw);
  w.v += Math.max(-2.2 * dt, Math.min(1.1 * dt, want - w.v));
  w.yaw += Math.max(-1.7 * dt, Math.min(1.7 * dt, turn * Math.min(1, dt * 4)));
  const fx = -Math.sin(w.yaw), fz = -Math.cos(w.yaw);
  w.x += fx * w.v * dt;
  w.z += fz * w.v * dt;
  // each foot has its turn in the beat, and takes it if it is needed
  const was = w.phase;
  w.phase = (w.phase + dt / (2 * BEAT)) % 1;
  w.feet.forEach((f, i) => {
    const s = i ? 1 : -1, lead = w.v * (SWING * (1 - f.u) + (2 * BEAT - SWING) / 2);
    const hx = w.x - fz * s * WIDE + fx * lead, hz = w.z + fx * s * WIDE + fz * lead;
    const mine = i / 2, due = was <= mine ? w.phase >= mine && w.phase > was : w.phase < was && w.phase >= mine;
    if (!f.from && due && (w.v > 0.06 || Math.hypot(hx - f.x, hz - f.z) > 0.035 || Math.abs(wrap(w.yaw - f.yaw)) > 0.12)) {
      f.from = [f.x, f.z, f.yaw];
      f.u = 0;
    }
    if (!f.from) return;
    f.u = Math.min(1, f.u + dt / SWING);
    const e = S(f.u);
    f.x = f.from[0] + (hx - f.from[0]) * e;
    f.z = f.from[1] + (hz - f.from[1]) * e;
    f.yaw = f.from[2] + wrap(w.yaw - f.from[2]) * e;
    f.lift = Math.sin(Math.PI * f.u);
    if (f.u === 1) { f.from = null; f.lift = 0; f.fell = true; }
  });
  return !!goal && far < 0.12 && w.v < 0.08 && (face === null || Math.abs(wrap(face - w.yaw)) < 0.06);
}
