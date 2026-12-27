"use client";

// The game on the study's weiqi table: the visitor has Black and starts, the house has White and 6.5 points for
// going second. Shared by the 3D table (components/centre/rooms/Weiqi.jsx) and the bar under it (GoBar.jsx).
import { useSyncExternalStore } from "react";
import { SFX } from "@/lib/sfx";
import { BLACK, Board, PASS, point, WHITE } from "./board.js";

export const LEVELS = { Easy: { games: 60, ms: 1000 }, Normal: { games: 1200, ms: 2000 }, Hard: { games: 60000, ms: 3000 } };
// left half played, until someone sits down to it
const LEFT = [[4, 4], [2, 2], [6, 2], [6, 6], [2, 6], [3, 3], [5, 6], [3, 5], [2, 4], [6, 5], [3, 6], [2, 3], [5, 5], [4, 2]].map(([c, r]) => point(c, r));
const boardOf = (moves) => moves.reduce((b, p, i) => (b.play(p, i & 1 ? WHITE : BLACK), b), new Board());

const listeners = new Set();
let worker = null;
// turn: "you", "house", "count" (adding up) or "over"; own: whose each point is, at the end; cursor: for the keys
let state = { moves: LEFT, board: boardOf(LEFT), turn: "you", begun: false, level: "Normal", result: null, own: null, cursor: null, said: "" };
const set = (patch) => { state = { ...state, ...patch }; listeners.forEach((fn) => fn()); };
export const getGame = () => state;
const subscribe = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
export const useGame = (pick = (s) => s) => useSyncExternalStore(subscribe, () => pick(state), () => pick(state));

const stop = () => { worker?.terminate(); worker = null; };
function ask(message, then) {
  worker ??= new Worker(new URL("./worker.js", import.meta.url), { type: "module" });
  worker.onmessage = (e) => then(e.data);
  worker.onerror = () => { stop(); set({ turn: "over", result: "The house has lost its place. Start a new game." }); };
  worker.postMessage(message);
}
// a position may not come back: it covers ko, and the longer circles
const repeats = (moves, p) => {
  const b = new Board(), seen = new Set([b.key()]);
  moves.forEach((q, i) => { b.play(q, i & 1 ? WHITE : BLACK); seen.add(b.key()); });
  b.play(p, moves.length & 1 ? WHITE : BLACK);
  return seen.has(b.key());
};
export const canPlay = (p) => state.turn === "you" && state.board.legal(p, BLACK) && !repeats(state.moves, p);

function put(p, more) {
  const moves = [...state.moves, p], board = boardOf(moves);
  const took = board.taken[1] + board.taken[2] - state.board.taken[1] - state.board.taken[2];
  if (p !== PASS) SFX.play("stone", { took });
  set({ moves, board, ...more });
  if (p === PASS && moves.at(-2) === PASS) {
    set({ turn: "count" });
    ask({ moves, count: true }, ({ own, lead }) => set({ turn: "over", own, result: `${lead > 0 ? "You win" : "The house wins"} by ${Math.abs(lead)}` }));
    return true;
  }
}
export function play(p) {
  if (state.turn !== "you" || (p !== PASS && !canPlay(p))) return;
  if (put(p, { turn: "house", said: "" })) return;
  const { games, ms } = LEVELS[state.level], asked = performance.now();
  ask({ moves: state.moves, games, ms }, ({ moves, resign }) => {
    // even an easy move takes a moment to put down
    setTimeout(() => {
      if (state.turn !== "house") return;
      if (resign) return set({ turn: "over", result: "The house resigns. You win" });
      const q = moves.find((m) => m === PASS || !repeats(state.moves, m)) ?? PASS;
      put(q, { turn: "you", said: q === PASS ? "The house passes. Pass too to count up" : "" });
    }, Math.max(0, 550 - (performance.now() - asked)));
  });
}
export function restart() {
  stop();
  set({ moves: [], board: new Board(), turn: "you", begun: true, result: null, own: null, said: "" });
}
// back to before your last move
export function undo() {
  if (!state.moves.length || state.turn === "count") return;
  stop();
  const n = state.moves.length, moves = state.moves.slice(0, n - (n & 1 ? 1 : 2));
  set({ moves, board: boardOf(moves), turn: "you", result: null, own: null, said: "" });
}
export const setLevel = (level) => set({ level });
export const setCursor = (cursor) => { if (cursor !== state.cursor) set({ cursor }); };
