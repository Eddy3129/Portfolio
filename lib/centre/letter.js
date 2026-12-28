// The letter, as reception's typewriter types it. The contact form's fields are the one source; this lays them
// out on a sheet of fixed columns (a typewriter has no proportional type), so the paper, the carriage's column and
// the line the platen has fed to all come from the same model.
export const COLS = 32; // characters to a line: a large type, to be read from the chair
export const ROWS = 17; // typed lines that fit under the letterhead

// greedy word wrap that keeps every typed space, so the caret's column is the carriage's column
export function wrap(text, cols = COLS) {
  const out = [];
  for (const para of text.split("\n")) {
    let line = "";
    para.split(" ").forEach((word, i) => {
      let w = i ? " " + word : word; // the space belongs before its word
      if (line && line.length + w.length > cols) {
        out.push(line); // the bell: return, and drop the space at the break
        line = "";
        w = word;
      }
      // a word longer than the line breaks where the margin stops it
      while (line.length + w.length > cols) {
        const n = cols - line.length;
        out.push(line + w.slice(0, n));
        w = w.slice(n);
        line = "";
      }
      line += w;
    });
    out.push(line);
  }
  return out;
}

// where a caret at this index of the text falls on the wrapped lines
export function caretIn(text, lines, index) {
  let pos = 0;
  for (let line = 0; line < lines.length; line++) {
    const len = lines[line].length;
    if (index <= pos + len) return { line, col: Math.max(0, index - pos) };
    pos += len;
    if (text[pos] === "\n" || text[pos] === " ") pos++; // the newline, or the space dropped at a wrap
  }
  return { line: lines.length - 1, col: lines.at(-1).length };
}

export function today() {
  return new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

// lines: [{ text, col }] from the sheet's first typed line; caret: where the type guide is ({ line, col })
export function layLetter({ message = "", name = "", email = "", field = "message", at = null } = {}, date = today()) {
  const cut = (s) => (s.length > COLS ? "…" + s.slice(1 - COLS) : s); // too long for the line, its end is what shows
  const head = [{ text: date, col: COLS - date.length }, { text: "" }, { text: "Dear Eddy," }, { text: "" }];
  let body = wrap(message);
  let spot = field === "message" ? caretIn(message, body, at ?? message.length) : null;
  const sign = [{ text: "" }, { text: "Yours sincerely," }, { text: cut(name) }, { text: cut(email) }];
  // ponytail: a letter longer than the sheet shows its last page (the earliest lines roll off the top)
  const room = ROWS - head.length - sign.length;
  if (body.length > room) {
    // the page shown always holds the line being typed
    const from = Math.min(body.length - room, spot ? spot.line : Infinity);
    body = body.slice(from, from + room);
    if (spot) spot = { ...spot, line: spot.line - from };
  }
  const lines = [...head, ...body.map((text) => ({ text })), ...sign].map((l) => ({ col: 0, ...l }));
  if (spot) return { lines, caret: { line: head.length + spot.line, col: Math.min(COLS, spot.col) } };
  const line = field === "name" ? lines.length - 2 : lines.length - 1;
  return { lines, caret: { line, col: Math.min(COLS, at ?? Infinity, lines[line].text.length) } };
}
