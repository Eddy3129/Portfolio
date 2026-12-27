// The opponent: Monte Carlo tree search. It plays the position out to the end again and again, half at random, and
// spends more of its games on the moves that keep winning. What a move did anywhere later in a game counts a little
// for it too (RAVE), and a few habits of good shape steer it (after Petr Baudiš's Michi).
import { AREA, BLACK, Board, colOf, EMPTY, N, PASS, POINTS, RIM, rowOf, W, WHITE } from "./board.js";

export const KOMI = 6.5;
const SIDES = [-1, 1, -W, W], AROUND = [-W - 1, -W, -W + 1, -1, 1, W - 1, W, W + 1];

// shapes worth playing in the middle of: X and O either way round, x and o "not X", "not O", ? anything, _ the edge
const SHAPES = ["XOX...???", "XO....?.?", "XO?X..x.?", ".O.X.....", "XO?O.o?o?", "XO?O.X???", "?X?O.Oooo", "OX?o.O???", "X.?O.?___", "OX?X.O___", "?X?x.O___", "?XOx.x___", "?OXX.O___"];
const GOOD = new Uint8Array(65536);
{
  const any = { X: [1], O: [2], ".": [0], _: [3], "?": [0, 1, 2, 3], x: [0, 2, 3], o: [0, 1, 3] };
  const turn = (s) => [6, 3, 0, 7, 4, 1, 8, 5, 2].map((i) => s[i]).join(""), flip = (s) => [2, 1, 0, 5, 4, 3, 8, 7, 6].map((i) => s[i]).join("");
  const swap = (s) => s.replace(/[XOxo]/g, (c) => ({ X: "O", O: "X", x: "o", o: "x" })[c]);
  const mark = (s, i, code) => {
    if (i === 9) { GOOD[code] = 1; return; }
    if (i === 4) return mark(s, 5, code);
    for (const v of any[s[i]]) mark(s, i + 1, code * 4 + v);
  };
  for (const shape of SHAPES) for (let s of [shape, flip(shape)]) for (let k = 0; k < 4; k++) { mark(s, 0, 0); mark(swap(s), 0, 0); s = turn(s); }
}
const shaped = (b, p) => { let code = 0; for (const d of AROUND) code = code * 4 + b.at[p + d]; return GOOD[code] === 1; };

let seed = (Math.random() * 2 ** 32) >>> 0;
export const sow = (s) => { seed = s >>> 0 || 1; };
const rnd = (n) => { seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5; return (seed >>> 0) % n; };

// the answers the last move calls for: take what it left in atari, run with what it put in atari
function urgent(b, c, out) {
  out.length = 0;
  if (!b.last) return out;
  const h = b.head[b.last];
  if (b.at[b.last] === 3 - c && b.atari(h)) out.push(b.lastLiberty(h));
  for (const d of SIDES) {
    const q = b.last + d;
    if (b.at[q] !== c || !b.atari(b.head[q])) continue;
    // take a neighbour to get out, or else step out if there is room
    let s = q;
    do {
      for (const e of SIDES) if (b.at[s + e] === 3 - c && b.atari(b.head[s + e])) out.push(b.lastLiberty(b.head[s + e]));
      s = b.next[s];
    } while (s !== q);
    const run = b.lastLiberty(b.head[q]);
    let room = 0;
    for (const e of SIDES) { const o = b.at[run + e]; if (o === EMPTY || (o === c && !b.atari(b.head[run + e]))) room++; }
    if (room > 1 || (room === 1 && rnd(4) === 0)) out.push(run);
  }
  return out;
}
const list = [];
function pick(b, c) {
  if (rnd(10) < 9) {
    const u = urgent(b, c, list);
    if (u.length) { const p = u[rnd(u.length)]; if (b.legal(p, c)) return p; }
  }
  if (b.last && rnd(20) < 19) {
    const from = rnd(8);
    for (let i = 0; i < 8; i++) {
      const p = b.last + AROUND[(from + i) & 7];
      if (b.at[p] === EMPTY && shaped(b, p) && b.legal(p, c) && !b.eye(p, c)) return p;
    }
  }
  const from = b.n ? rnd(b.n) : 0;
  for (let i = 0; i < b.n; i++) { const p = b.open[(from + i) % b.n]; if (b.legal(p, c) && !b.eye(p, c)) return p; }
  return PASS;
}
// play a position out; `first` notes who first played each point. Black's lead at the end, before komi
function playOut(b, c, first) {
  let passes = 0;
  for (let i = 0; i < 260 && passes < 2; i++, c = 3 - c) {
    const p = pick(b, c);
    b.play(p, c);
    if (p === PASS) passes++;
    else { passes = 0; if (first && !first[p]) first[p] = c; }
  }
  let lead = 0;
  for (const p of POINTS) { const o = b.owner(p); lead += o === BLACK ? 1 : o === WHITE ? -1 : 0; }
  return lead;
}

const scratch = new Board();
// the moves open to c, each with what is thought of it before it has been tried
function branch(b, c) {
  const kids = [], u = new Set(urgent(b, c, [])), edgeOf = (p) => Math.min(colOf(p), rowOf(p), N - 1 - colOf(p), N - 1 - rowOf(p));
  for (const p of POINTS) {
    if (!b.legal(p, c) || b.eye(p, c)) continue;
    let n = 10, w = 5;
    if (u.has(p)) { n += 25; w += 25; }
    if (shaped(b, p)) { n += 10; w += 10; }
    if (b.last) { const d = Math.abs(colOf(p) - colOf(b.last)) + Math.abs(rowOf(p) - rowOf(b.last)); if (d < 4) { n += 10 - d * 2; w += 10 - d * 2; } }
    const e = edgeOf(p);
    if (e < 3) {
      let alone = true;
      for (let y = -2; y <= 2 && alone; y++) for (let x = -2; x <= 2; x++) { const q = p + y * W + x, o = q > 0 && q < AREA ? b.at[q] : RIM; if (o === BLACK || o === WHITE) { alone = false; break; } }
      if (alone) { if (e < 2) n += 15; else { n += 8; w += 8; } }
    }
    const took = scratch.copy(b).play(p, c), h = scratch.head[p];
    if (took) { n += 15; w += 15; } else if (scratch.atari(h)) n += 10 + 4 * scratch.size[h]; // walking into a capture
    kids.push({ p, n, w, vn: 0, vw: 0, kids: null });
  }
  if (!kids.length) kids.push({ p: PASS, n: 10, w: 5, vn: 0, vw: 0, kids: null });
  return kids;
}
const worth = (k, r) => {
  // vn, vw: games through the move; r: games in which the same colour played there at some point
  const n = k.n + k.vn, v = (k.w + k.vw) / n;
  if (!r.n[k.p]) return v;
  const beta = r.n[k.p] / (r.n[k.p] + n + (r.n[k.p] * n) / 1500);
  return beta * (r.w[k.p] / r.n[k.p]) + (1 - beta) * v;
};
const node = (kids) => ({ kids, r: { n: new Int32Array(AREA), w: new Int32Array(AREA) } });

// how far each point is Black's (1) or White's (-1), by playing the position out n times
export function ownership(board, c, n = 400) {
  const own = new Float32Array(AREA), b = new Board();
  for (let i = 0; i < n; i++) {
    playOut(b.copy(board), i & 1 ? 3 - c : c, null);
    for (const p of POINTS) { const o = b.owner(p); own[p] += (o === BLACK ? 1 : o === WHITE ? -1 : 0) / n; }
  }
  return own;
}
// the score once both have passed: every point goes to whoever nearly always ends up with it, dead stones and all
export function score(board, c) {
  const own = ownership(board, c, 600), lead = POINTS.reduce((s, p) => s + (own[p] > 0.3 ? 1 : own[p] < -0.3 ? -1 : 0), 0) - KOMI;
  return { own, lead };
}

// Think about c's move, for so many games or so long. Its moves, best first, and how likely it thinks it is to win
export function think(board, c, { games = 2000, ms = 4000 } = {}) {
  const until = performance.now() + ms, root = node(branch(board, c)), b = new Board(), first = new Uint8Array(AREA);
  let played = 0;
  for (; played < games && (played & 31 || performance.now() < until); played++) {
    b.copy(board);
    first.fill(0);
    let at = root, turn = c, passes = 0;
    const walk = [];
    while (at) {
      let best = null, top = -1;
      for (const k of at.kids) { const v = worth(k, at.r); if (v > top || (v === top && rnd(2))) { top = v; best = k; } }
      walk.push([at, best, turn]);
      b.play(best.p, turn);
      if (best.p !== PASS) { if (!first[best.p]) first[best.p] = turn; passes = 0; } else if (++passes === 2) { turn = 3 - turn; break; }
      turn = 3 - turn;
      // a move is worth looking past once it has been tried a few times
      if (!best.kids && best.vn >= 6) best.kids = node(branch(b, turn));
      at = best.kids;
    }
    const won = playOut(b, turn, first) > KOMI ? BLACK : WHITE;
    for (const [n, k, who] of walk) {
      k.vn++;
      if (won === who) k.vw++;
      for (const o of n.kids) if (first[o.p] === who) { n.r.n[o.p]++; if (won === who) n.r.w[o.p]++; }
    }
  }
  const kids = root.kids.sort((a, z) => z.vn - a.vn), top = kids[0];
  return { moves: kids.map((k) => k.p), chance: top.vn ? top.vw / top.vn : 0.5, played };
}

// The brain's turn, given the moves so far. It passes when the board is settled, or when you have passed and it is
// ahead, and resigns a lost game
export function answer(moves, { games, ms }) {
  const b = new Board(), c = moves.length & 1 ? WHITE : BLACK;
  moves.forEach((p, i) => b.play(p, i & 1 ? WHITE : BLACK));
  const passed = moves.length > 0 && moves.at(-1) === PASS;
  if (moves.length > 30 || passed) {
    const own = ownership(b, c), settled = POINTS.every((p) => Math.abs(own[p]) > 0.85);
    const lead = POINTS.reduce((s, p) => s + Math.sign(Math.round(own[p] * 2)), 0) - KOMI;
    if (settled || (passed && (c === BLACK ? lead > 0 : lead < 0))) return { moves: [PASS], played: 0 };
  }
  const t = think(b, c, { games, ms });
  return moves.length > 24 && t.played > 200 && t.chance < 0.06 ? { ...t, resign: true } : t;
}
