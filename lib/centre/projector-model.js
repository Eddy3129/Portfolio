// The 35mm projector's timing, shared by the 3D projector and the cinema screen.
// 24 frames a second, 4 perforations (19 mm) a frame; a four-slot Geneva cross pulls each frame down
// in a quarter of its cycle while one blade of a two-blade shutter hides the move (48 Hz flicker).
export const FPS = 24;
export const PITCH_MM = 19;
export const SPEED_MM = FPS * PITCH_MM; // 456 mm/s
export const SOUND_ADVANCE = 21; // frames the optical track leads the picture (SMPTE 40)
export const SCENE_S = 15; // seconds of film per experience on the reel

// phi: driver angle within one frame [0, 2π). Returns the cross's advance through its quarter turn, 0..1.
export function geneva(phi) {
  const d = phi - Math.PI;
  if (d <= -Math.PI / 4) return 0;
  if (d >= Math.PI / 4) return 1;
  const b = Math.atan2(Math.sin(d), Math.SQRT2 - Math.cos(d));
  return (b + Math.PI / 4) / (Math.PI / 2);
}

export function shutterOpen(phi, blade = Math.PI / 2) {
  const near = (c) =>
    Math.abs(((phi - c + 3 * Math.PI) % (2 * Math.PI)) - Math.PI) < blade / 2;
  return !(near(Math.PI) || near(0));
}

// Mean opening of the shutter over [t0, t1]: what the eye sees at speed (never raw 48 Hz flashes).
export function meanOpen(t0, t1, samples = 10) {
  let n = 0;
  for (let i = 0; i < samples; i++) {
    const t = t0 + ((t1 - t0) * (i + 0.5)) / samples;
    n += shutterOpen(((t * FPS) % 1) * 2 * Math.PI) ? 1 : 0;
  }
  return n / samples;
}

// Film left on a reel of hub radius r0 (mm) after `len` mm wound on, film 0.14 mm thick.
export const packRadius = (len, r0 = 32) => Math.sqrt(r0 * r0 + (Math.max(0, len) * 0.14) / Math.PI);

// An old projector's dark blinks: a splice, a dirty frame, the lamp arc wavering. Rare dips, never a strobe.
// Gaps of 4–10 s between events (one in six is a double blink 0.11 s apart), each dip 70–120 ms, to
// 68–82% brightness: noticeable, never a strobe, far below WCAG 2.3.1's three flashes a second.
// Deterministic in t, so the beam, the screen's light and the projected page all blink together.
const events = [];
let seed = 20261208;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
function eventsUntil(t) {
  let last = events.length ? events[events.length - 1].at : 0.8;
  while (last < t + 5) {
    last += 4 + rnd() * 6;
    const dur = 0.07 + rnd() * 0.05, depth = 0.18 + rnd() * 0.14;
    events.push({ at: last, dur, depth });
    if (rnd() < 0.16) events.push({ at: last + 0.11 + dur, dur: dur * 0.8, depth: depth * 0.7 });
  }
}
export function blinkAt(t) {
  eventsUntil(t);
  while (events.length > 48 && events[0].at < t - 2) events.shift(); // keep the schedule short
  let b = 1;
  for (let i = events.length - 1; i >= 0; i--) {
    const e = events[i];
    if (e.at > t) continue;
    if (t - e.at > 1) break;
    const u = (t - e.at) / e.dur;
    if (u < 1) b = Math.min(b, 1 - e.depth * Math.sin(Math.PI * u)); // a soft dip, not a hard cut
  }
  const shimmer = 0.993 + 0.007 * Math.sin(t * 31.7) * Math.sin(t * 7.3 + 1.1);
  return b * shimmer;
}
