// Posting the letter, second by second, as the typist's own two hands do it without leaving the chair: the platen's knob
// turned till the sheet is out; the sheet carried to the desk, folded in three, slid into its envelope; the flap turned
// down, the wax sealed, the envelope put in the tray. `postAt` is a pure function of time, in the typewriter's frame
// (metres, x right, y up, z toward the typist): where each thing is and where each hand holds it, so neither can stray
// from the other. Checked by scripts/check-post.mjs.
export const THICK = 0.0056; // of the letter, folded in three
export const PANEL = 0.297 / 3; // a third of an A4 sheet
const HALF = PANEL / 2;
// roll: the sheet is out. down: on the desk. up, over: the two folds. in: enveloped. shut: the flap is down, and here it
// waits until the letter has really been sent. sealed, end: the wax, the tray
export const T = { roll: 1.2, down: 2.6, up: 3.7, over: 4.8, in: 7.1, shut: 8.1, sealed: 9.9, end: 11.3 };
export const FOLD = [0.36, 0.007, 0.235], ENV = [0.36, 0.0006, 0.39], TRAY = [0.66, 0.0182, -0.1], SEAL = [0.55, 0, 0.3];
const clamp = (x) => Math.min(1, Math.max(0, x));
const S = (a, b, t) => { const x = clamp((t - a) / (b - a)); return x * x * x * (x * (6 * x - 15) + 10); };
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const add = (a, ...b) => b.reduce((p, q) => p.map((v, i) => v + q[i]), a);

// The sheet as it bends: from its middle out to either end, how far along each point has gone (y) and risen (z), for a
// near and a far third turned over by those angles. Paper doesn't hinge: pulled up by its edge it first curls through
// its whole length, and only as it comes down is the bend driven into the crease. `sag`: how it hangs when carried
const crease = (fold, r) => { const k = clamp((fold / Math.PI - 0.55) / 0.45); return PANEL * 0.95 * (1 - k * k * (3 - 2 * k)) + Math.PI * r; };
export const ROWS = [...Array.from({ length: 41 }, (_, i) => (i / 40 - 0.5) * PANEL * 3), ...Array.from({ length: 12 }, (_, i) => HALF + 0.0007 * (i + 0.5)), ...Array.from({ length: 12 }, (_, i) => -HALF - 0.0007 * (i + 0.5))].sort((a, b) => a - b);
export function bend({ near = 0, far = 0, sag = 0 }) {
  const Ln = crease(near, 0.0008), Lf = crease(far, 0.0017), out = ROWS.map(() => null), mid = ROWS.findIndex((s) => s >= 0);
  const walk = (dir) => {
    let y = 0, z = 0, last = 0;
    for (let i = dir > 0 ? mid : mid - 1; i >= 0 && i < ROWS.length; i += dir) {
      const s = Math.abs(ROWS[i]), n = Math.max(1, Math.ceil((s - last) / 0.0015)), ds = (s - last) / n;
      let a = 0;
      for (let k = 0; k < n; k++) {
        const d = last + (k + 0.5) * ds - HALF;
        a = (dir > 0 ? far : near) * clamp(d / (dir > 0 ? Lf : Ln)) - sag * ((last + (k + 0.5) * ds) / 0.15) ** 1.6;
        y += dir * Math.cos(a) * ds;
        z += Math.sin(a) * ds;
      }
      last = s;
      out[i] = [y, z, dir * a];
    }
  };
  walk(1);
  walk(-1);
  return out;
}

// x: the carriage's place. print: where the sheet leaves the platen ([y, z]). lean: how far the sheet leans back
export function postAt(t, { x, print: [py, pz], lean }) {
  const out = { paper: t < T.roll, roll: S(0.35, T.roll, t), knob: t < T.roll ? S(0.35, T.roll, t) : 0 };
  // ---- the sheet
  const from = [x, py + Math.cos(lean) * 0.1485, pz - Math.sin(lean) * 0.1485], u = S(T.roll + 0.3, T.down - 0.15, t);
  const at = mix(from, FOLD, u);
  at[1] += Math.sin(u * Math.PI) * 0.1;
  let tilt = -lean + (-Math.PI / 2 + lean) * u; // about x: upright against the paper table, then flat
  const near = Math.PI * S(T.down + 0.3, T.up - 0.35, t), far = Math.PI * S(T.up + 0.3, T.over - 0.35, t);
  // into the envelope: lifted, its leading edge dipped to the mouth; run in to past half; a new grip; pushed home
  const p = t - T.over, lift = S(0.3, 0.75, p), run = S(0.75, 1.3, p), home = S(1.5, 1.95, p), mouth = ENV[2] - 0.056;
  if (lift) {
    at[1] = FOLD[1] + 0.016 * lift - 0.0165 * run - 0.0049 * home + 0.012 * Math.sin(lift * Math.PI);
    at[2] = FOLD[2] + 0.033 * lift + 0.077 * run + (ENV[2] - FOLD[2] - 0.11) * home;
    tilt = -Math.PI / 2 + 0.2 * lift - 0.13 * run - 0.07 * home;
  }
  const bent = { near, far, sag: 0.5 * Math.sin(u * Math.PI) }, shape = bend(bent);
  out.letter = { show: t >= T.roll && t < T.in + 0.9, at, tilt, near, far, shape };
  // a point on the sheet, from its middle: across, up it (which is away from the typist once it lies flat), and off it
  const on = (a, b, c = 0) => [at[0] + a, at[1] + b * Math.cos(tilt) - c * Math.sin(tilt), at[2] + b * Math.sin(tilt) + c * Math.cos(tilt)];
  const end = (which, a) => { const [y, z] = shape[which < 0 ? 0 : shape.length - 1]; return on(a, y, z); };
  // ---- the envelope, its flap, the seal
  const carry = S(T.sealed + 0.35, T.end - 0.35, t);
  const env = mix(ENV, TRAY, carry);
  env[1] += Math.sin(carry * Math.PI) * 0.1;
  const flap = Math.PI * S(T.in + 0.3, T.shut - 0.15, t);
  const grab = S(T.shut + 0.45, T.shut + 0.95, t), press = S(T.shut + 0.95, T.shut + 1.15, t) - S(T.shut + 1.3, T.shut + 1.45, t), back = S(T.shut + 1.4, T.sealed - 0.1, t);
  const over = [ENV[0], 0.0335, ENV[2] + 0.004], tool = back ? mix(over, SEAL, back) : mix(SEAL, over, grab);
  tool[1] += (Math.sin(grab * Math.PI) + Math.sin(back * Math.PI)) * 0.05 - press * 0.0265;
  // its lip pinched up to let the letter in, and let down after it; the pocket filling as it goes
  const lip = 0.021 * S(0.3, 0.72, p) * (1 - 0.7 * run) * (1 - S(1.75, 2.1, p)), fill = 0.62 * run + 0.38 * home;
  // the folded letter under the front, in the envelope's own frame: its leading edge, its top there, and how it climbs back
  const dip = tilt + Math.PI / 2, reach = HALF + 0.001, under = lift ? { edge: at[2] - ENV[2] + reach * Math.cos(dip), top: at[1] - ENV[1] + THICK - reach * Math.sin(dip), rise: Math.tan(dip) } : null;
  Object.assign(out, { env: { at: env, turn: 0.12 * carry, flap, lip, fill, under }, tool, wax: t >= T.shut + 1.15 });

  // ---- the hands: [where the fingers close, how], the left and the right; null is at rest over the keys
  const held = 0.093, top = 0.005;
  let left = null, right = null;
  if (t < T.roll) {
    left = [on(-held, -0.06), "pinch"];
    right = [[x + 0.196, py + 0.016 + Math.sin(out.knob * 25) * 0.006, pz + 0.004 + Math.cos(out.knob * 25) * 0.008], "pinch"]; // the knob, a bit at a time
  } else if (t < T.down) {
    const low = -0.06 - 0.06 * u; // the grip slips toward the near corners as it is laid down
    left = [on(-held, low), "pinch"];
    right = [on(held, low), "pinch"];
  } else if (t < T.up) {
    // the near third, up and over; then a thumb along the crease
    const rub = S(T.up - 0.35, T.up - 0.05, t), hinge = FOLD[2] + HALF;
    const edge = (s) => mix(end(-1, s * 0.07), [FOLD[0] + s * 0.085, FOLD[1] + top, hinge - 0.008], rub);
    left = [edge(-1), "pinch"];
    right = [edge(1), "pinch"];
  } else if (t < T.over) {
    const rub = S(T.over - 0.35, T.over - 0.05, t), hinge = FOLD[2] - HALF;
    const edge = (s) => mix(end(1, s * 0.07), [FOLD[0] + s * 0.085, FOLD[1] + top, hinge + 0.008], rub);
    left = [edge(-1), "pinch"];
    right = [edge(1), "pinch"];
  } else if (t < T.in) {
    // the left holds the lip open, the right has the letter by its far edge, and takes it again nearer the end to push
    left = [[ENV[0] - 0.088, ENV[1] + 0.003 + lip * 0.55, mouth + 0.01], "pinch"];
    right = [on(0.066, HALF - 0.022 + 0.016 * S(1.28, 1.5, p), 0.005 + 0.014 * Math.sin(Math.PI * S(1.28, 1.5, p))), "pinch"];
  } else if (t < T.shut) {
    const hinge = mouth, press_ = S(T.shut - 0.15, T.shut, t);
    left = [[ENV[0] - 0.09, ENV[1] + top, ENV[2] + 0.02], "flat"];
    right = [[ENV[0] + 0.004 + press_ * 0.02, ENV[1] + top + Math.sin(flap) * 0.062, hinge - Math.cos(flap) * 0.062], "pinch"];
  } else if (t < T.sealed) {
    left = [[ENV[0] - 0.09, ENV[1] + top, ENV[2] + 0.02], "flat"];
    right = [add(tool, [0, 0.066, 0]), "grasp"];
  } else if (t < T.end) right = [add(env, [0.092, top, 0.012]), "pinch"];
  return { ...out, hands: [left, right] };
}
