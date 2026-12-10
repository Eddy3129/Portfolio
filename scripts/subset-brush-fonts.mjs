// Subsets the study's two Chinese fonts to the characters the room draws, from Google Fonts (both SIL OFL 1.1):
//   Yuji Boku (brush) -> public/fonts/centre-brush.woff2, LXGW WenKai TC (regular script) -> public/fonts/centre-kai.woff2
// Run after adding Chinese text to the study or the about data:  node scripts/subset-brush-fonts.mjs
import { readFileSync, writeFileSync } from "node:fs";

const SOURCES = ["components/centre/rooms/Studio.jsx", "components/about/aboutData.js"];
const FONTS = [
  ["Yuji Boku", "public/fonts/centre-brush.woff2"],
  ["LXGW WenKai TC", "public/fonts/centre-kai.woff2"],
];
const text = [...new Set([...SOURCES.map((f) => readFileSync(f, "utf8")).join("")].filter((c) => /[　-鿿豈-﫿]/.test(c)))].join("");
// a browser's user agent, so the CSS API answers with woff2
const UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120 Safari/537.36";
for (const [family, out] of FONTS) {
  const css = await (await fetch(`https://fonts.googleapis.com/css2?family=${family.replace(/ /g, "+")}&text=${encodeURIComponent(text)}`, { headers: { "User-Agent": UA } })).text();
  const url = css.match(/url\((https:[^)]+)\)/)?.[1];
  if (!url) throw new Error(`no font file for ${family}: ${css.slice(0, 200)}`);
  writeFileSync(out, Buffer.from(await (await fetch(url)).arrayBuffer()));
  console.log(`${family}: ${text.length} characters -> ${out}`);
}
