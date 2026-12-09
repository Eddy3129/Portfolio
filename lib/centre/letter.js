// The letter, as the front desk's typewriter types it. The contact form's fields are the one source; this lays them
// out on a sheet of fixed columns (a typewriter has no proportional type), so the paper, the carriage's column and
// the line the platen has fed to all come from the same model.
export const COLS = 42; // characters to a line, pica pitch across the sheet's text block
export const ROWS = 23; // typed lines that fit under the letterhead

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

export function today() {
  return new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
}

// lines: [{ text, col }] from the sheet's first typed line; caret: where the type guide is ({ line, col })
export function layLetter({ message = "", name = "", email = "", field = "message" } = {}, date = today()) {
  const cut = (s) => s.slice(0, COLS);
  const head = [{ text: date, col: COLS - date.length }, { text: "" }, { text: "Dear Eddy," }, { text: "" }];
  let body = wrap(message);
  const sign = [{ text: "" }, { text: "Yours sincerely," }, { text: cut(name) }, { text: cut(email) }];
  // ponytail: a letter longer than the sheet shows its last page (the earliest lines roll off the top)
  const room = ROWS - head.length - sign.length;
  if (body.length > room) body = body.slice(body.length - room);
  const lines = [...head, ...body.map((text) => ({ text })), ...sign].map((l) => ({ col: 0, ...l }));
  const at = { message: head.length + body.length - 1, name: lines.length - 2, email: lines.length - 1 }[field] ?? 0;
  return { lines, caret: { line: at, col: Math.min(COLS, lines[at].text.length) } };
}
