"use client";

// The study's calligraphy is painted into canvas textures, so its fonts must be loaded before anything is drawn:
// the brush (Yuji Boku, a bold wet brush) for the plaque, the couplet and the scrolls, and a regular script (LXGW
// WenKai TC) for small inscriptions and seals, and for any character the brush lacks. Both are small subsets
// (scripts/subset-brush-fonts.mjs). The system's own Kaiti or Xingkai are the last resort.
export const BRUSH = '"Centre Brush", "Centre Kai", "Xingkai TC", "STXingkai", "Kaiti TC", "STKaiti", "KaiTi", serif';
export const KAI = '"Centre Kai", "Kaiti TC", "Kaiti SC", "STKaiti", "KaiTi", "Songti TC", serif';

let ready = null;
// resolves once both faces are in document.fonts, or after a few seconds whatever happened (the room then paints
// with the fallbacks rather than waiting forever)
export function calligraphyFonts() {
  if (ready) return ready;
  if (typeof document === "undefined" || typeof FontFace === "undefined") return (ready = Promise.resolve());
  const load = (family, file) =>
    new FontFace(family, `url(/fonts/${file}) format("woff2")`, { display: "block" })
      .load()
      .then((f) => document.fonts.add(f))
      .catch(() => {});
  const timeout = new Promise((res) => setTimeout(res, 5000));
  ready = Promise.race([Promise.all([load("Centre Brush", "centre-brush.woff2"), load("Centre Kai", "centre-kai.woff2")]), timeout]);
  return ready;
}
