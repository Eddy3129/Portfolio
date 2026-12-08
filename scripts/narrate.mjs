// Needs kokoro-js (not a site dependency): run it from a folder where `npm i kokoro-js` is installed,
// or `pnpm add -D kokoro-js` here first. Current narration: node scripts/narrate.mjs --voice am_puck --elder
// Pre-render the cinema's narration with Kokoro-82M (Apache-2.0), once, on this machine.
// One clip per subtitle line, joined into one file per scene with short gaps, plus a manifest of line timings,
// so the subtitles follow the voice exactly. Usage:
//   node narrate.mjs [--voice af_heart] [--samples]   (--samples: the first scene in several voices, for picking)
import { KokoroTTS } from "kokoro-js";
import { readFileSync, writeFileSync, mkdirSync, unlinkSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { join } from "node:path";

const REPO = new URL("..", import.meta.url).pathname;
const { linesOf, textKey } = await import(join(REPO, "lib/centre/cues.js"));
const arg = (name, fallback) => { const i = process.argv.indexOf(name); return i > 0 ? process.argv[i + 1] : fallback; };
const VOICE = arg("--voice", "af_heart");
// "elder": a deep, older documentary narrator, made from a stock voice: pitch lowered with the duration kept
// (so line timings hold), a little low-end warmth, the hiss of the top softened, a small room.
const ELDER = process.argv.includes("--elder");
const PITCH = Number(arg("--pitch", "0.84"));
const elderChain = (rate) =>
  [`asetrate=${Math.round(rate * PITCH)}`, `aresample=${rate}`, `atempo=${(1 / PITCH).toFixed(4)}`,
   "bass=g=4:f=120:w=0.8", "equalizer=f=3200:t=q:w=1.2:g=-3", "lowpass=f=9000",
   "aecho=0.85:0.5:32|57:0.10|0.06", "volume=1.6"].join(",");
const GAP = 0.28; // seconds of silence between lines
const OUT = join(REPO, "public/narration");

const endpoint = readFileSync(join(REPO, ".env.local"), "utf8").match(/HYGRAPH_ENDPOINT=(\S+)/)[1].replace(/^["']|["']$/g, "");
const res = await fetch(endpoint, {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({ query: "{ experiences(orderBy: startDate_ASC) { id title description } }" }),
});
const exps = (await res.json()).data.experiences;

const tts = await KokoroTTS.from_pretrained("onnx-community/Kokoro-82M-v1.0-ONNX", { dtype: "q8", device: "cpu" });

function wav(samples, rate) {
  const b = Buffer.alloc(44 + samples.length * 2);
  b.write("RIFF", 0); b.writeUInt32LE(36 + samples.length * 2, 4); b.write("WAVE", 8);
  b.write("fmt ", 12); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34);
  b.write("data", 36); b.writeUInt32LE(samples.length * 2, 40);
  for (let i = 0; i < samples.length; i++) b.writeInt16LE(Math.max(-32768, Math.min(32767, Math.round(samples[i] * 32767))), 44 + i * 2);
  return b;
}

async function render(text, voice, file) {
  const lines = linesOf(text), parts = [], cues = [];
  let rate = 24000, at = 0.2;
  parts.push(new Float32Array(Math.round(0.2 * rate)));
  for (const line of lines) {
    const audio = await tts.generate(line, { voice });
    rate = audio.sampling_rate;
    const dur = audio.audio.length / rate;
    cues.push({ at: +at.toFixed(3), dur: +dur.toFixed(3) });
    parts.push(audio.audio, new Float32Array(Math.round(GAP * rate)));
    at += dur + GAP;
  }
  const all = new Float32Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) { all.set(p, o); o += p.length; }
  const tmp = file.replace(/\.m4a$/, ".wav");
  writeFileSync(tmp, wav(all, rate));
  if (ELDER) execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", tmp, "-af", elderChain(rate), "-c:a", "aac", "-b:a", "64k", file]);
  else execFileSync("afconvert", ["-f", "m4af", "-d", "aac", "-b", "64000", tmp, file]); // AAC, small and plays everywhere
  unlinkSync(tmp);
  return { cues, length: +(all.length / rate).toFixed(3) };
}

if (process.argv.includes("--samples")) {
  const dir = "/Users/eddylim/Desktop/narration-samples";
  mkdirSync(dir, { recursive: true });
  const e = exps.find((x) => x.title.startsWith("Forward Deployed")) ?? exps.at(-1);
  const text = linesOf(e.description).slice(0, 3).join(" ");
  const voices = ELDER ? ["am_fenrir", "am_michael", "bm_george", "am_onyx", "am_puck"] : ["af_heart", "af_bella", "am_michael", "am_fenrir", "bf_emma"];
  for (const v of voices) {
    await render(text, v, join(dir, `${ELDER ? "elder-" : ""}${v}.m4a`));
    console.log("sample", v);
  }
} else {
  mkdirSync(OUT, { recursive: true });
  const manifest = { voice: ELDER ? `${VOICE} (elder: pitch ${PITCH})` : VOICE, model: "Kokoro-82M v1.0 (Apache-2.0)", scenes: {} };
  for (const e of exps) {
    const t0 = Date.now();
    const r = await render(e.description, VOICE, join(OUT, `${e.id}.m4a`));
    manifest.scenes[e.id] = { key: textKey(e.description), src: `/narration/${e.id}.m4a`, ...r };
    console.log(`${e.title.slice(0, 40).padEnd(40)} ${r.cues.length} lines ${r.length.toFixed(1)}s audio  (${((Date.now() - t0) / 1000).toFixed(1)}s to render)`);
  }
  writeFileSync(join(OUT, "manifest.json"), JSON.stringify(manifest, null, 1));
}
