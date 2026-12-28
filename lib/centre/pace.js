// Even frames. A screen that asks for 120 pictures a second, on a machine that has them ready only most of the time, is
// given one after 8 ms, the next after 24: a walk goes in lurches, though the average looks fine. Sixty that all come
// on time look far smoother, so a fast screen that is kept waiting too often is given every second one instead.
// Pure arithmetic, checked by scripts/check-pace.mjs.
export function pacer() {
  return { last: 0, drawn: 0, time: 0, real: 0, every: 1, beat: 0, gaps: [], late: 0, settle: 20, step: 1 / 60 };
}
const FAST = 11.5; // a beat shorter than this, ms, is a screen over 87 Hz: one that has frames to spare
// call it at every beat of the screen, `now` in ms; true if this one is to be drawn, with p.time (seconds, for the
// scene's clock) moved on to it
export function due(p, now) {
  const gap = now - p.last;
  p.last = now;
  if (gap > 250 || gap <= 0) { p.gaps.length = 0; p.settle = 20; p.drawn = now; p.time += p.step; p.real = p.time; return true; } // away, or just begun
  // the screen's own beat: the mean of the shorter gaps, as some browsers round their clock to a millisecond
  p.gaps.push(gap);
  if (p.gaps.length > 90) p.gaps.shift();
  if (p.gaps.length >= 20 && p.gaps.length % 10 === 0 || !p.beat) {
    const short = [...p.gaps].sort((a, b) => a - b)[Math.floor(p.gaps.length * 0.1)], near = p.gaps.filter((g) => g < short * 1.45 && g > short * 0.6);
    p.beat = near.reduce((s, g) => s + g, 0) / near.length;
  }
  if (p.every === 1 && p.beat < FAST && p.gaps.length === 90 && --p.settle < 0) {
    // one in nine late, over most of a second, is a habit
    p.late = p.gaps.filter((g) => g > p.beat * 1.5).length;
    if (p.late > 10) { p.every = 2; p.gaps.length = 0; }
  }
  const since = now - p.drawn, want = p.beat * p.every;
  if (p.every > 1 && since < want - p.beat * 0.4) return false;
  p.drawn = now;
  // the scene moves by whole beats: what is seen comes at beats, whenever the script was woken for it
  p.step = Math.min(0.1, (Math.max(1, Math.round(since / p.beat)) * p.beat) / 1000);
  // and keeps to the time of day, made up too little at a time to be seen
  p.real += Math.min(0.1, since / 1000);
  p.step *= 1 + Math.max(-0.03, Math.min(0.03, p.real - p.time - p.step));
  p.time += p.step;
  return true;
}
