// What plays in the building, and how it reaches the ear: a gramophone at reception, a radio in the study and another in
// the museum, a score under the film. Plain arithmetic, checked by scripts/check-heard.mjs; lib/centre/music.js plays it.
export const PLAYERS = {
  desk: { song: "shanghai", at: [12.75, 1.45, -8.78], name: "gramophone" },
  studio: { song: "opera", at: [-14.55, 1.2, -11.42], name: "radio" },
  museum: { song: "plum", at: [20.95, 0.8, -15.1], name: "radio" },
  cinema: { song: "snow" }, // all round you, not from anywhere
};
// the records, as they stand in the crate; `mark` is on the label
export const SONGS = [
  { id: "shanghai", name: "灯下的上海", line: "Shanghai jazz", mark: "灯", colour: "#8e231c" },
  { id: "opera", name: "書齋夜話", line: "Cantonese opera", mark: "書", colour: "#1f5a49" },
  { id: "plum", name: "寒梅", line: "Winter ballad", mark: "梅", colour: "#a8586a" },
  { id: "snow", name: "落雪成诗", line: "Zhongguofeng", mark: "雪", colour: "#3c5f86" },
];
// the open doorways between the rooms (the cinema's are hung with velvet)
const DOORS = { desk: { museum: [7.75, -12], studio: [0, -2.3] }, museum: { desk: [7.75, -12] }, studio: { desk: [0, -2.3] } };
const NEAR = 3.2; // metres off, it is half as loud
const fall = (d) => 1 / (1 + (d / NEAR) ** 1.5);

// how `at` [x, y, z] in `room` sounds from x, z in `here`: how loud, how dull, and where from, or null
export function heard(at, room, here, x, z) {
  if (here === room) return { gain: fall(Math.hypot(at[0] - x, at[2] - z)), tone: 12000, from: [at[0], at[2]] };
  const door = DOORS[here]?.[room];
  if (!door) return null;
  // round the corner and through the doorway: from the doorway, and only its lower notes
  return { gain: 0.6 * fall(Math.hypot(door[0] - x, door[1] - z) + Math.hypot(at[0] - door[0], at[2] - door[1])), tone: 1100, from: door };
}
// left or right of someone at x, z who faces `yaw` (0 is -z): -1 to 1, less sure the nearer it is
export function side([px, pz], x, z, yaw) {
  const dx = px - x, dz = pz - z, d = Math.hypot(dx, dz);
  return d < 0.01 ? 0 : ((dx * Math.cos(yaw) - dz * Math.sin(yaw)) / d) * 0.75 * Math.min(1, d / 1.5);
}
// One plays at a time, or a doorway would be a quarrel: the loudest, and the one already playing keeps on unless another
// is clearly louder. `off`: those the visitor has stopped
export function choose(here, x, z, off, now = null) {
  if (here === "cinema") return { key: "cinema", gain: 0.34, tone: 12000, from: null };
  if (!here) return off.includes("desk") ? null : { key: "desk", gain: 0.3, tone: 2200, from: null }; // over the roofless building
  let best = null, most = 0.045; // fainter than that is nothing
  for (const [key, { at }] of Object.entries(PLAYERS)) {
    const h = at && !off.includes(key) && heard(at, key, here, x, z);
    if (h && h.gain * (key === now ? 1.5 : 1) > most) { most = h.gain * (key === now ? 1.5 : 1); best = { key, ...h }; }
  }
  return best;
}
