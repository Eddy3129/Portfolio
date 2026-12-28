// The lift you arrive in, as it stands in the hall (metres): the cab of scripts/render-lift.py, seen from where its
// picture was taken. Its eye is where the visitor stands, `yaw` faces reception, and the doorway is `BACK` ahead.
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
