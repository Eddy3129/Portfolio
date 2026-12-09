// The typewriter's letter model, checked: node scripts/check-letter.mjs
import assert from "node:assert/strict";
import { wrap, layLetter, COLS, ROWS } from "../lib/centre/letter.js";

assert.deepEqual(wrap("hello "), ["hello "]); // a typed space moves the carriage
assert.deepEqual(wrap("a\nb"), ["a", "b"]);
assert.deepEqual(wrap("x".repeat(COLS) + " y"), ["x".repeat(COLS), "y"]); // wrap drops the space at the break
assert.deepEqual(wrap("x".repeat(COLS + 3)), ["x".repeat(COLS), "xxx"]); // a long word breaks at the margin
assert.ok(wrap("word ".repeat(60)).every((l) => l.length <= COLS));

const l = layLetter({ message: "Hi\nthere", name: "Ada", email: "a@b.co", field: "message" }, "9 December 2026");
assert.equal(l.lines[2].text, "Dear Eddy,");
assert.deepEqual(l.caret, { line: 5, col: 5 });
assert.equal(l.lines[0].col + l.lines[0].text.length, COLS); // the date is set flush right
assert.deepEqual(layLetter({ message: "", name: "Ada", field: "name" }, "d").caret.col, 3);
assert.ok(layLetter({ message: "x\n".repeat(80) }, "d").lines.length <= ROWS);
console.log("letter: ok");
