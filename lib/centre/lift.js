// The lift you arrive in, as it stands in the hall (metres): the cab of scripts/render-lift.py, seen from where its
// picture was taken. Its eye is where the visitor stands, `yaw` faces reception, and the doorway is `BACK` ahead.
// The dial over the doors. What is ready comes in jumps, so the needle isn't tied to it: it sweeps on by itself, and only
// its pace is set, a little at a time, to come round as the lift stops.
export const DIAL = { sweep: 158, slow: 7.9, fast: 42, stop: 2.2 }; // degrees, degrees a second, seconds to a stand (globals.css)
// how fast it should go: `at` degrees round, `t` seconds in, `ready` 0..1, `usual` the seconds this took last time
export function dialPace({ at, v, t, ready, usual, dt }) {
  const share = ready < 0.45 ? 0.1 + (ready / 0.45) * 0.7 : 0.8 + (ready - 0.45) * 0.36; // of the wait that lies behind
  const left = ready >= 0.85 ? 0.4 : Math.min(8, Math.max(usual, t / share) - t);
  // half its pace over the time it takes to stop is what it covers in stopping
  const to = Math.min(DIAL.fast, Math.max(DIAL.slow, (DIAL.sweep - at) / (Math.max(0.4, left) + DIAL.stop / 2)));
  return v + (to - v) * (1 - Math.exp(-dt / 0.8));
}
// near enough to come to rest at the top without a rush?
export const dialNear = (at, v) => DIAL.sweep - at <= v * DIAL.stop * 0.72;

export const BACK = 2.35, HALF = 1.5, WIDE = 1.5, TALL = 2.95, DOORWAY = 0.68; // eye to doorway; half the picture's height at it; half the cab's width; its height; half the doorway
export const EYE_AT = { x: 11.4, y: 1.5, z: -0.4 };
const to = { x: 11.4, z: -9.36 }, far = Math.hypot(to.x - EYE_AT.x, to.z - EYE_AT.z);
const ahead = [(to.x - EYE_AT.x) / far, (to.z - EYE_AT.z) / far];
// a point so many metres straight out of the lift
export const out = (d) => ({ x: EYE_AT.x + ahead[0] * d, z: EYE_AT.z + ahead[1] * d });
export const YAW = Math.atan2(-ahead[0], -ahead[1]);
// the camera's angle that shows just what the page's picture does: 2:1, and covering the window (.ride-stage, globals.css)
export const angle = (aspect) => (2 * Math.atan((HALF / BACK) * Math.min(1, 2 / aspect)) * 180) / Math.PI;
// how far each leaf has gone, 0..1, so many seconds after the doors are told to open
export const parted = (t) => { const k = Math.min(1, Math.max(0, (t - 0.45) / 1.7)); return k * k * k * (k * (k * 6 - 15) + 10); };
