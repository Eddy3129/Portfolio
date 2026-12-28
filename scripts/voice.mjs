// The voices, recorded once with ElevenLabs: the cinema's narrator (public/narration) and the robots' lines
// (public/voices). The site only plays the files. They are generated through ElevenLabs' connector in the coding agent
// (creative_generate_speech), and this turns its results into what the site needs:
//   node scripts/voice.mjs                 what is still to be recorded: who, in which voice and model, and the words
//   node scripts/voice.mjs <result.json>…  take in results of creative_get_flow_run_status, saved as files: the audio is
//                                          fetched, evened out in loudness, and matched to its line by its words
// Needs ffmpeg. Audio made on ElevenLabs' free plan must be credited to them (components/layout/Settings.jsx does).
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { linesOf, textKey } from "../lib/centre/cues.js";
import { script } from "../lib/centre/lines.js";
import { spoken } from "../lib/centre/spoken.js";

const REPO = new URL("..", import.meta.url).pathname, NARR = join(REPO, "public/narration"), SAID = join(REPO, "public/voices");
const CAST = {
  narrator: ["George", "JBFqnCBsd6RMkjVDRZzb", "eleven_flash_v2_5"], // eleven_v4 is finer, at twice the credits
  reception: ["Alice", "Xb7hH8MSUJpSbSDYk0k2", "eleven_v4"],
  guide: ["Daniel", "onwK4e9ZLuTAKqWW03F9", "eleven_v4"],
  visitor: ["Lily", "pFZP5JQG7iQjIQuC4Bku", "eleven_v4"],
  guest: ["Brian", "nPczCjzI2devNBz1zQrb", "eleven_v4"],
};
const take = (who) => CAST[who].join("/");
const load = (f) => (existsSync(f) ? JSON.parse(readFileSync(f, "utf8")) : {}), save = (f, o) => writeFileSync(f, JSON.stringify(o, null, 1) + "\n");
const film = load(join(NARR, "manifest.json")), said = load(join(SAID, "manifest.json"));
said.lines ??= {};

const endpoint = readFileSync(join(REPO, ".env.local"), "utf8").match(/HYGRAPH_ENDPOINT=(\S+)/)[1].replace(/^["']|["']$/g, "");
const res = await fetch(endpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ query: "{ experiences(orderBy: startDate_ASC) { id title description } }" }) });
const wanted = [
  ...(await res.json()).data.experiences.map((e) => ({ who: "narrator", e, lines: linesOf(e.description), key: textKey(e.description), have: film.scenes?.[e.id] })),
  ...script().map(([who, line]) => ({ who, lines: [line], key: textKey(`${who}|${line}`), have: said.lines[textKey(`${who}|${line}`)] })),
].map((w) => ({ ...w, text: w.lines.map(spoken).join(" ") }));
const done = (w) => w.have?.key === w.key && w.have.take === take(w.who);

for (const file of process.argv.slice(2)) for (const m of JSON.parse(readFileSync(file, "utf8")).media ?? []) {
  const w = wanted.find((x) => x.text === m.prompt && CAST[x.who][1] === m.voice.voice_id && CAST[x.who][2] === m.model_id);
  if (!w) { console.log("no line for:", m.prompt.slice(0, 70)); continue; }
  const dir = w.e ? NARR : SAID, name = w.e?.id ?? w.key, out = join(dir, `${name}.m4a`), r = await fetch(m.url);
  if (!r.ok) throw new Error(`${r.status} for ${m.prompt.slice(0, 50)}`);
  mkdirSync(dir, { recursive: true });
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "mp3", "-i", "pipe:0", "-af", "loudnorm=I=-18:TP=-2:LRA=9", "-ar", "44100", "-ac", "1", "-c:a", "aac", "-b:a", "80k", "-movflags", "+faststart", out], { input: Buffer.from(await r.arrayBuffer()) });
  const length = +(+execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", out])).toFixed(3);
  // the address carries the audio's own mark, so a new take is never mistaken for the old one in a browser's cache
  const entry = { key: w.key, src: `/${w.e ? "narration" : "voices"}/${name}.m4a?${textKey(m.generation_id)}`, take: take(w.who), length };
  if (w.e) {
    // each subtitle runs from its first word to its last
    const words = m.words.filter((x) => x.type === "word"), count = w.lines.map((l) => spoken(l).split(/\s+/).length);
    if (words.length !== count.reduce((a, b) => a + b, 0)) throw new Error(`${w.e.title}: ${words.length} words timed, ${count.reduce((a, b) => a + b, 0)} written`);
    let at = 0;
    entry.cues = count.map((n) => { const a = words[at], b = words[(at += n) - 1]; return { at: +a.start.toFixed(3), dur: +(b.end - a.start).toFixed(3) }; });
    film.scenes = { ...film.scenes, [w.e.id]: entry };
    Object.assign(film, { voice: CAST.narrator[0], model: `ElevenLabs ${CAST.narrator[2]}` });
    save(join(NARR, "manifest.json"), film);
  } else { said.lines[w.key] = entry; save(join(SAID, "manifest.json"), said); }
  w.have = entry;
  console.log(w.who.padEnd(10), `${length.toFixed(1)}s`, w.text.slice(0, 60));
}
const left = wanted.filter((w) => !done(w));
console.log(`\n${wanted.length - left.length} of ${wanted.length} recorded`);
for (const w of left) console.log(`${w.who} · ${CAST[w.who].join(" · ")} · ${w.text.length} characters\n  ${w.text}`);
