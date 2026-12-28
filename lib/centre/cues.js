// Subtitle lines for a description: sentences, with long ones broken at a clause (or a word) so no line
// runs past ~95 characters. Shared by the cinema and the narration generator, so both cut the text the same way.
export function linesOf(text) {
  const sentences =
    String(text ?? "")
      .replace(/\s+/g, " ")
      .match(/.+?(?:[.!?]+["')”’]*(?=\s|$)|$)/g) // a full stop inside 3.86 or Vue.js ends nothing
      ?.map((x) => x.trim())
      .filter(Boolean) ?? [];
  const out = [];
  for (const sentence of sentences) {
    let rest = sentence;
    while (rest.length > 95) {
      const window = rest.slice(0, 95);
      let cut = Math.max(window.lastIndexOf(", "), window.lastIndexOf("; "), window.lastIndexOf(": "));
      cut = cut > 40 ? cut + 1 : window.lastIndexOf(" ");
      out.push(rest.slice(0, cut).trim());
      rest = rest.slice(cut).trim();
    }
    if (rest) out.push(rest);
  }
  return out;
}

// A short, stable fingerprint of a description, so narration recorded for one text is never played over another.
export function textKey(text) {
  let h = 2166136261;
  for (const ch of String(text ?? "")) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
  return (h >>> 0).toString(36);
}
