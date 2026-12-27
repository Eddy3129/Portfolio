"use client";

// The bar under the weiqi board: whose turn it is, and what else you can do. WASD moves a stone over the board and E (or
// Enter) puts it down, for those who play by keys.
import { useEffect } from "react";
import { wayOf } from "@/lib/keys";
import Action from "@/components/ui/Action";
import { colOf, N, PASS, point, rowOf } from "@/lib/go/board";
import { getGame, LEVELS, play, restart, setCursor, setLevel, undo, useGame } from "@/lib/go/game";

const MOVE = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] };
const name = (p) => `${"ABCDEFGHJ"[colOf(p)]}${N - rowOf(p)}`;

export default function GoBar({ onLeave }) {
  const { turn, result, said, level, moves, board, cursor } = useGame();
  useEffect(() => {
    const key = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.target.closest?.("input, select, dialog")) return;
      const d = MOVE[wayOf(e)], at = getGame().cursor ?? point(4, 4);
      if (d) {
        e.preventDefault();
        const c = colOf(at) + d[0], r = rowOf(at) + d[1];
        setCursor(getGame().cursor ? point(Math.min(N - 1, Math.max(0, c)), Math.min(N - 1, Math.max(0, r))) : at);
      } else if (getGame().cursor && !e.repeat && (e.code === "KeyE" || (e.key === "Enter" && !e.target.closest?.("button, a")))) play(getGame().cursor);
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, []);
  const last = moves.at(-1), names = Object.keys(LEVELS);
  const status = result ?? (turn === "house" ? "The house is thinking…" : turn === "count" ? "Counting up…" : said || (moves.length ? "Your turn" : "You are Black. Place a stone"));
  return (
    <nav className="hall-bar go-bar" aria-label="The weiqi game">
      <Action cap="Esc" data-touch="✕" aria-label="Step back" onAct={onLeave}>Step back</Action>
      <span className="hall-sep" aria-hidden="true" />
      <span className="hall-now piece-now go-now">
        <span role="status">{status}</span>
        <small>Taken: you {board.taken[1]}, house {board.taken[2]}</small>
      </span>
      <span className="sr-only" aria-live="polite">{cursor && turn === "you" ? name(cursor) : last && turn === "you" ? `The house played ${name(last)}` : ""}</span>
      {turn === "over"
        ? <Action main hot="r" onAct={restart}>New game</Action>
        : (
          <>
            <Action hot="f" disabled={turn !== "you"} onAct={() => play(PASS)}>Pass</Action>
            <Action hot="z" disabled={!moves.length || turn === "count"} onAct={undo}>Undo</Action>
            <Action hot="r" disabled={!moves.length} onAct={restart}>New</Action>
          </>
        )}
      <Action hot="c" aria-label={`Level: ${level}. Change`} onAct={() => setLevel(names[(names.indexOf(getGame().level) + 1) % names.length])}>{level}</Action>
    </nav>
  );
}
