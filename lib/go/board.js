// A 9 × 9 weiqi board that is quick to play on: the brain plays whole games out on it, thousands a second. Points are
// numbered on an 11 × 11 grid whose rim is off the board. Each group of stones keeps the number, sum and sum of squares
// of its open sides, which is enough to know when it is taken and, when one liberty is left, which.
export const N = 9, W = N + 2, AREA = W * W, PASS = 0;
export const EMPTY = 0, BLACK = 1, WHITE = 2, RIM = 3;
export const point = (c, r) => (r + 1) * W + c + 1;
export const colOf = (p) => (p % W) - 1, rowOf = (p) => ((p / W) | 0) - 1;
export const POINTS = Array.from({ length: N * N }, (_, i) => point(i % N, (i / N) | 0));
const SIDES = [-1, 1, -W, W], CORNERS = [-W - 1, -W + 1, W - 1, W + 1];

export class Board {
  constructor() {
    this.at = new Uint8Array(AREA).fill(RIM);
    this.head = new Uint8Array(AREA);
    this.next = new Uint8Array(AREA);
    this.libs = new Int32Array(AREA);
    this.sum = new Int32Array(AREA);
    this.sq = new Int32Array(AREA);
    this.size = new Uint8Array(AREA);
    this.open = new Uint8Array(POINTS); // the empty points, in no order
    this.where = new Uint8Array(AREA); // each one's place in that list
    this.n = POINTS.length;
    POINTS.forEach((p, i) => { this.at[p] = EMPTY; this.where[p] = i; });
    this.ko = 0;
    this.last = 0;
    this.taken = [0, 0, 0]; // stones each colour has captured
  }
  copy(b) {
    for (const k of ["at", "head", "next", "libs", "sum", "sq", "size", "open", "where"]) this[k].set(b[k]);
    this.n = b.n;
    this.ko = b.ko;
    this.last = b.last;
    this.taken[1] = b.taken[1];
    this.taken[2] = b.taken[2];
    return this;
  }
  // the group headed h has one liberty left (however many sides it is open to)
  atari(h) { return this.libs[h] > 0 && this.libs[h] * this.sq[h] === this.sum[h] * this.sum[h]; }
  lastLiberty(h) { return this.sum[h] / this.libs[h]; }
  legal(p, c) {
    if (this.at[p] !== EMPTY || p === this.ko) return false;
    for (const d of SIDES) {
      const q = p + d, o = this.at[q];
      if (o === EMPTY) return true;
      if (o === RIM) continue;
      if ((o === c) !== this.atari(this.head[q])) return true; // a friend with room to spare, or an enemy to take
    }
    return false;
  }
  // a point of c's own that it would be foolish to fill
  eye(p, c) {
    for (const d of SIDES) { const o = this.at[p + d]; if (o !== c && o !== RIM) return false; }
    let bad = 0, edge = 0;
    for (const d of CORNERS) { const o = this.at[p + d]; if (o === RIM) edge = 1; else if (o === 3 - c) bad++; }
    return bad + edge < 2;
  }
  gain(h, p) { this.libs[h]++; this.sum[h] += p; this.sq[h] += p * p; }
  lose(h, p) { this.libs[h]--; this.sum[h] -= p; this.sq[h] -= p * p; }
  // put a stone of colour c on a legal point; how many it takes
  play(p, c) {
    this.last = p;
    this.ko = 0;
    if (p === PASS) return 0;
    const { at, head, next } = this;
    const i = this.where[p], tail = this.open[--this.n];
    this.open[i] = tail;
    this.where[tail] = i;
    at[p] = c;
    head[p] = next[p] = p;
    this.size[p] = 1;
    this.libs[p] = this.sum[p] = this.sq[p] = 0;
    for (const d of SIDES) {
      const q = p + d;
      if (at[q] === EMPTY) this.gain(p, q);
      else if (at[q] !== RIM) this.lose(head[q], p);
    }
    let took = 0, spot = 0;
    for (const d of SIDES) {
      const q = p + d;
      if (at[q] === c) this.join(head[p], head[q]);
      else if (at[q] === 3 - c && this.libs[head[q]] === 0) { took += this.size[head[q]]; spot = q; this.lift(q); }
    }
    this.taken[c] += took;
    if (took === 1 && this.size[head[p]] === 1 && this.libs[head[p]] === 1) this.ko = spot;
    return took;
  }
  join(a, b) {
    if (a === b) return;
    if (this.size[a] < this.size[b]) [a, b] = [b, a];
    let s = b;
    do { this.head[s] = a; s = this.next[s]; } while (s !== b);
    [this.next[a], this.next[b]] = [this.next[b], this.next[a]];
    this.size[a] += this.size[b];
    this.libs[a] += this.libs[b];
    this.sum[a] += this.sum[b];
    this.sq[a] += this.sq[b];
  }
  lift(p) {
    const dead = [];
    let s = p;
    do { dead.push(s); s = this.next[s]; } while (s !== p);
    for (const q of dead) { this.at[q] = EMPTY; this.where[q] = this.n; this.open[this.n++] = q; }
    for (const q of dead) for (const d of SIDES) { const o = this.at[q + d]; if (o === BLACK || o === WHITE) this.gain(this.head[q + d], q); }
  }
  // whose each point is once a game has been played right out: its stones and the eyes they close
  owner(p) {
    const o = this.at[p];
    if (o !== EMPTY) return o;
    let seen = 0;
    for (const d of SIDES) { const q = this.at[p + d]; if (q === BLACK || q === WHITE) seen |= q; }
    return seen === 3 ? 0 : seen;
  }
  key() { return POINTS.map((p) => this.at[p]).join(""); }
}
