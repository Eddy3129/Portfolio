// The opponent thinks here, off the page's own thread, so the room never stops while it does
import { answer, score } from "./brain.js";
import { BLACK, Board, WHITE } from "./board.js";

onmessage = ({ data: { moves, games, ms, count } }) => {
  if (!count) return postMessage(answer(moves, { games, ms }));
  const b = new Board();
  moves.forEach((p, i) => b.play(p, i & 1 ? WHITE : BLACK));
  postMessage(score(b, BLACK));
};
