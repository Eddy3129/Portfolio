// The weiqi rules and the opponent. Run: node --no-warnings scripts/check-go.mjs
import assert from "node:assert";
const { Board, point, PASS, BLACK, WHITE, POINTS, EMPTY } = await import("../lib/go/board.js");
const { answer, score, sow, think } = await import("../lib/go/brain.js");
sow(7);
const set = (rows) => { const b = new Board(); rows.forEach((r, y) => [...r.replace(/ /g, "")].forEach((s, x) => { if (s !== ".") b.play(point(x, y), s === "X" ? BLACK : WHITE); })); b.last = b.ko = 0; return b; };

// taking a stone, suicide, and ko
let b = set([".XO......", "XO.O.....", ".XO......"]);
assert(b.legal(point(2, 1), BLACK), "may take in a ko");
assert.equal(b.play(point(2, 1), BLACK), 1);
assert.equal(b.at[point(1, 1)], EMPTY);
assert(!b.legal(point(1, 1), WHITE), "may not take straight back");
b.play(point(8, 8), WHITE); b.play(point(7, 7), BLACK);
assert(b.legal(point(1, 1), WHITE), "may after a move elsewhere");
b = set([".X.......", "X........"]);
assert(!b.legal(point(0, 0), WHITE), "no suicide");
assert(b.legal(point(0, 0), BLACK));

// the quick bookkeeping agrees with counting the slow way, through random games
for (let g = 0; g < 200; g++) {
  const r = new Board();
  for (let i = 0, c = BLACK; i < 120; i++, c = 3 - c) {
    const can = POINTS.filter((p) => r.legal(p, c) && !r.eye(p, c));
    if (!can.length) break;
    r.play(can[(Math.random() * can.length) | 0], c);
    for (const p of POINTS) if (r.at[p] !== EMPTY) {
      const seen = new Set([p]), libs = new Set(), todo = [p];
      while (todo.length) { const q = todo.pop(); for (const d of [-1, 1, -11, 11]) { const o = r.at[q + d]; if (o === EMPTY) libs.add(q + d); else if (o === r.at[p] && !seen.has(q + d)) { seen.add(q + d); todo.push(q + d); } } }
      assert(libs.size > 0, "no group stands without a liberty");
      assert.equal(r.size[r.head[p]], seen.size);
      assert.equal(r.atari(r.head[p]), libs.size === 1);
      if (libs.size === 1) assert.equal(r.lastLiberty(r.head[p]), [...libs][0]);
    }
  }
}

// it takes a big group left in atari
b = set([".........", "..OOO....", ".OXXXO...", ".OXXX....", "..OOO....", "......X..", ".......X.", ".........", "........."]);
assert.equal(think(b, WHITE, { games: 1500 }).moves[0], point(5, 3), "takes five stones");
// dead stones are counted as dead: Black holds the left with a white stone lost inside it
b = set(["...XO....", ".O.XO....", "...XO....", "...XO....", "...XO....", "...XO....", "...XO....", "...XO....", "...XO...."]);
const s = score(b, BLACK);
assert(s.own[point(1, 1)] > 0.3, "the stray stone is dead");
assert.equal(s.lead, 36 - 45 - 6.5);
// and when you pass a game it is winning, it passes too
assert.deepEqual(answer([point(4, 4), point(2, 2), PASS, point(6, 6), PASS, point(2, 6), PASS, point(6, 2), PASS], { games: 100 }).moves, [PASS]);

// stronger thinking beats weaker, which beats chance
const match = (a, z) => {
  const m = [];
  for (let i = 0; i < 160; i++) {
    const g = i & 1 ? z : a;
    let r;
    if (g) r = answer(m, { games: g, ms: 1e9 });
    else { const q = new Board(); m.forEach((p, k) => q.play(p, k & 1 ? 2 : 1)); const c = i & 1 ? 2 : 1, can = POINTS.filter((p) => q.legal(p, c) && !q.eye(p, c)); r = { moves: [can[(Math.random() * can.length) | 0] ?? PASS] }; }
    if (r.resign) return i & 1 ? 1 : -1;
    m.push(r.moves[0]);
    if (m.at(-1) === PASS && m.at(-2) === PASS) break;
  }
  const q = new Board();
  m.forEach((p, k) => q.play(p, k & 1 ? 2 : 1));
  return Math.sign(score(q, 1).lead);
};
let w = 0;
for (let i = 0; i < 4; i++) w += match(100, 0) > 0;
assert(w >= 3, `beats chance (${w}/4)`);
w = 0;
for (let i = 0; i < 6; i++) w += i & 1 ? match(1200, 60) > 0 : match(60, 1200) < 0;
assert(w >= 5, `more thought plays better (${w}/6)`);
const t = performance.now(), many = think(new Board(), BLACK, { games: 4000, ms: 1e9 });
console.log(`go: ok, ${Math.round(many.played / ((performance.now() - t) / 1000))} games a second, opens at`, many.moves[0] % 11, (many.moves[0] / 11) | 0);
