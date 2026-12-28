"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import { setCentre, useCentre } from "@/lib/centre/store";
import { SFX } from "@/lib/sfx";
import { wayOf } from "@/lib/keys";
import Action from "@/components/ui/Action";
import { getSettings } from "@/lib/settings";
import { linesOf, textKey } from "@/lib/centre/cues";
import narration from "@/public/narration/manifest.json";

const roman = (n) => ["I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"][n - 1] ?? String(n);
const fmt = (d) => (d ? new Date(d).toLocaleDateString("en-GB", { month: "short", year: "numeric" }) : "Present");
// Short names for the reel chips where the CMS's entity field reads oddly as a label.
const SHORT = [
  ["President", "Chinese Cultural Society"],
  ["Bachelor", "Sunway · Lancaster"],
  ["42 Kuala", "42 Kuala Lumpur"],
  ["Ambank", "AmBank HackLab"],
  ["Scroll", "Scroll ZKP"],
  ["Tsun Jin", "Tsun Jin High School"],
];
const labelOf = (e) => SHORT.find(([p]) => e.title.startsWith(p))?.[1] ?? (e.entity && e.entity !== "None" ? e.entity : e.title);
const tc = (s) => {
  const f = Math.floor(s * 24);
  return [Math.floor(f / 86400) % 24, Math.floor(f / 1440) % 60, Math.floor(f / 24) % 60, f % 24].map((n) => String(n).padStart(2, "0")).join(":");
};
// Subtitle timing. Silent, each line holds long enough to read (about 22 characters a second) and its words
// type out over the first part of the hold. Narrated, the lines follow the recorded voice exactly (recorded
// by scripts/voice.mjs; see public/narration/manifest.json), and the words come in at the speaker's pace.
const READ = 22, MIN_CUE = 1.6, MAX_CUE = 5; // characters a second; a line's shortest and longest hold
const TYPE = 0.55; // silent: words type out over this share of a line's hold
function timingOf(exp, narrated) {
  const lines = linesOf(exp.description);
  const voice = narration.scenes?.[exp.id];
  if (narrated && voice && voice.key === textKey(exp.description) && voice.cues.length === lines.length) {
    return { voiced: true, src: voice.src, length: voice.length + 1, cues: lines.map((line, k) => ({ line, ...voice.cues[k] })) };
  }
  let at = 0;
  const cues = lines.map((line) => {
    const dur = Math.min(MAX_CUE, Math.max(MIN_CUE, line.length / READ));
    const cue = { line, at, dur };
    at += dur;
    return cue;
  });
  return { voiced: false, length: Math.max(8, at + 1.2), cues };
}
// how many of a line's words are showing at time t
function wordsAt(cue, t, voiced) {
  const words = cue.line.split(" ");
  if (!voiced) return Math.min(words.length, Math.ceil(((t - cue.at) / (cue.dur * TYPE)) * words.length));
  // spoken: a word appears as the voice reaches it, by its share of the line's characters
  const into = (t - cue.at) / (cue.dur * 0.94);
  let chars = 0, shown = 0;
  for (const w of words) {
    if (chars / cue.line.length <= into) shown++;
    chars += w.length + 1;
  }
  return Math.min(words.length, shown);
}

const BREATH = 700; // milliseconds between the leader running out, or a reel coming up, and the first word

// narration, on unless the visitor turns it off; remembered across visits
const NARRATION = "narration";
const onStorage = (fn) => {
  addEventListener("storage", fn);
  addEventListener("narration", fn);
  return () => { removeEventListener("storage", fn); removeEventListener("narration", fn); };
};
const readNarration = () => localStorage.getItem(NARRATION) !== "off";
const writeNarration = (on) => { localStorage.setItem(NARRATION, on ? "on" : "off"); dispatchEvent(new Event("narration")); };

// The footage: a landscape photo fills the whole screen; an upright one stands full height in front of a blurred,
// darkened copy of itself. Each pushes in slowly; the description plays underneath as subtitles, one part per photo.
function Footage({ exp, clock, timing }) {
  const photos = exp.photo ?? [];
  const n = Math.max(1, photos.length);
  const { cues, length, voiced } = timing;
  const [pos, setPos] = useState({ cue: 0, words: 0 });
  const cue = pos.cue;
  // follow the scene clock (a ref the reel advances), re-rendering only when a word or a line changes
  useEffect(() => {
    let raf;
    const tick = () => {
      const t = clock.current * length;
      let k = 0;
      while (k < cues.length - 1 && cues[k + 1].at <= t) k++;
      const c = cues[k];
      const words = c ? wordsAt(c, t, voiced) : 0;
      setPos((p) => (p.cue === k && p.words === words ? p : { cue: k, words }));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [clock, length, cues, voiced]);
  const end = cues.length ? cues.at(-1).at + cues.at(-1).dur : 1;
  const photo = cues.length ? Math.min(n - 1, Math.floor(((cues[cue]?.at ?? 0) / end) * n)) : 0;
  return (
    <div className="cin-footage">
      {photos.map((p, k) => (
        <div key={p.id ?? p.url} className="cin-shot" data-on={k === photo ? "" : undefined}>
          <Image src={p.url} alt="" fill sizes="10vw" className="cin-shot-back" aria-hidden="true" />
          <Image src={p.url} alt={`${exp.title}, photo ${k + 1} of ${photos.length}`} fill sizes="100vw" quality={90} className="cin-shot-main" onLoad={(e) => { if (e.target.naturalWidth > e.target.naturalHeight * 1.15) e.target.dataset.fills = ""; }} />
        </div>
      ))}
      <div className="cin-shade" aria-hidden="true" />
      {/* subtitles, one line of the story at a time */}
      <div className="cin-subs" aria-live="polite">
        {cues[cue] && (
          // typewriter, word by word: every word is laid out from the start so the line never reflows
          <p key={`c${cue}`} className="cin-sub cin-sub-now" aria-label={cues[cue].line}>
            {cues[cue].line.split(" ").map((w, k) => (
              <span key={k} className="cin-word" data-on={k < pos.words ? "" : undefined} aria-hidden="true">{w}</span>
            )).flatMap((w, k) => (k ? [" ", w] : [w]))}
          </p>
        )}
      </div>
      {photos.length > 1 && (
        <div className="cin-dots" aria-hidden="true">
          {photos.map((_, k) => <span key={k} data-on={k === photo ? "" : undefined} />)}
        </div>
      )}
    </div>
  );
}

// Programme notes: the full story of one scene in a side drawer, like a cinema programme.
// A native <dialog>, so focus, Escape and the backdrop come for free.
function Notes({ exp, index, total, open, onClose, onStep }) {
  const ref = useRef(null);
  const [big, setBig] = useState(0);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  if (!exp) return null;
  const photos = exp.photo ?? [];
  const paragraphs = String(exp.description ?? "").split(/\n\s*\n|\n/).map((x) => x.trim()).filter(Boolean);
  const skills = (exp.skill ?? []).filter(Boolean);
  const shot = photos[Math.min(big, photos.length - 1)];
  return (
    <dialog ref={ref} className="notes" onClose={onClose} onClick={(e) => e.target === ref.current && onClose()} aria-labelledby="notes-title">
      <div className="notes-inner">
        <header className="notes-head">
          <span className="notes-kicker">Programme notes · Scene {String(index + 1).padStart(2, "0")} of {total}</span>
          <button className="notes-close" onClick={onClose} aria-label="Close the notes">×</button>
        </header>
        <h2 id="notes-title" className="notes-title">{exp.title}</h2>
        <p className="notes-org">
          {exp.entity && exp.entity !== "None" ? exp.entity : labelOf(exp)} <span>· {fmt(exp.startDate)} – {fmt(exp.endDate)}</span>
        </p>
        {shot && (
          <figure className="notes-photo">
            <Image key={shot.url} src={shot.url} alt={`${exp.title}, photo ${big + 1} of ${photos.length}`} fill sizes="(max-width: 700px) 100vw, 560px" />
          </figure>
        )}
        {photos.length > 1 && (
          <div className="notes-thumbs" role="group" aria-label="Photos">
            {photos.map((p, k) => (
              <button key={p.id ?? p.url} data-on={k === big ? "" : undefined} onClick={() => { SFX.play("tick"); setBig(k); }} aria-label={`Photo ${k + 1}`}>
                <Image src={p.url} alt="" fill sizes="96px" />
              </button>
            ))}
          </div>
        )}
        <div className="notes-body">{paragraphs.map((x, k) => <p key={k}>{x}</p>)}</div>
        {skills.length > 0 && <ul className="notes-skills">{skills.map((x) => <li key={x}>{x}</li>)}</ul>}
        <footer className="notes-foot">
          <button className="cin-btn notes-step" onClick={() => { setBig(0); onStep(-1); }}>← Previous scene</button>
          {exp.website && <a className="cin-btn" href={exp.website} target="_blank" rel="noopener noreferrer">Website ↗</a>}
          <button className="cin-btn notes-step" onClick={() => { setBig(0); onStep(1); }}>Next scene →</button>
        </footer>
      </div>
    </dialog>
  );
}

export default function Cinema({ experiences = [] }) {
  // the reel runs backwards: from the present to where it began
  const reel = useMemo(() => [...experiences].sort((a, b) => new Date(b.startDate) - new Date(a.startDate)), [experiences]);
  // each scene runs as long as its subtitles take to read (or the narrator takes to say them)
  const narrated = useSyncExternalStore(onStorage, readNarration, () => true);
  const timings = useMemo(() => reel.map((e) => timingOf(e, narrated)), [reel, narrated]);
  const lengths = useMemo(() => timings.map((t) => t.length), [timings]);
  const starts = useMemo(() => lengths.map((_, i) => lengths.slice(0, i).reduce((a, b) => a + b, 0)), [lengths]);
  const rect = useCentre((s) => s.screenRect), world = useCentre((s) => s.world);
  // in the seat, the countdown over. Not merely "arrived": while the building is still going up, or you have just come
  // in from another room, there is a countdown yet to come
  const arrived = useCentre((s) => s.arrived), seated = useCentre((s) => s.coming === false || (s.world && s.arrived && s.here === "cinema"));
  const lamp = useCentre((s) => s.lamp);
  const lookBack = useCentre((s) => s.look === "back");
  const [scene, setScene] = useState(0);
  const [shown, setShown] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [notes, setNotes] = useState(null); // index of the scene whose notes are open
  const wasPlaying = useRef(true);
  const strip = useRef(null);
  // the strip winds on with the reel: the playing frame slides to the middle
  useEffect(() => {
    const el = strip.current, cell = el?.querySelectorAll(".strip-cell")[scene];
    if (!el || !cell) return;
    el.scrollTo({ left: cell.offsetLeft - (el.clientWidth - cell.offsetWidth) / 2, behavior: "smooth" });
  }, [scene, rect]);
  const progress = useRef(0);
  const bar = useRef(null), clock = useRef(null);
  const motor = useRef(null);
  const voice = useRef(null);

  // reel change: the douser closes, the reel winds on, the lamp strikes again
  const go = useCallback((n) => {
    n = (n + reel.length) % reel.length;
    setScene(n);
    progress.current = 0;
    setCentre({ lamp: 0.12 });
    SFX.play("thunk");
    motor.current?.rate(4, 0.1);
    setTimeout(() => {
      setShown(n);
      setCentre({ lamp: 1 });
      SFX.play("strike");
      motor.current?.rate(1, 0.3);
    }, 380);
  }, [reel.length]);

  // the notes pause the reel while they're open, and pick up where it was when they close
  const openNotes = (n) => {
    SFX.play("page");
    wasPlaying.current = playing;
    setPlaying(false);
    setNotes(n);
  };
  const closeNotes = () => {
    setNotes(null);
    setPlaying(wasPlaying.current);
  };
  const stepNotes = (d) => {
    const n = (notes + d + reel.length) % reel.length;
    SFX.play("page");
    setNotes(n);
    go(n);
  };

  const open = useRef(null);
  useEffect(() => { open.current = openNotes; });
  useEffect(() => {
    const key = (e) => {
      if (notes !== null || e.target.closest?.("input, textarea, [contenteditable]")) return;
      const way = wayOf(e);
      if (!arrived && world) return; // still finding your seat
      if (way === "left") { SFX.play("tick"); go(scene - 1); }
      if (way === "right") { SFX.play("tick"); go(scene + 1); }
      if (e.key.toLowerCase() === "e" && !e.repeat && !e.metaKey && !e.ctrlKey && !e.altKey) { e.preventDefault(); open.current(shown); return; }
      if (e.code === "Space" && !e.repeat && scrollY < 40 && !e.target.closest?.("button, a, dialog")) { e.preventDefault(); SFX.play("tick"); setPlaying((p) => !p); }
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, [scene, shown, notes, go, arrived, world]);

  // the narrator: one recorded track per scene, started when the scene's picture comes up
  useEffect(() => {
    const t = timings[shown];
    voice.current?.pause();
    if (!t?.voiced) { voice.current = null; return; }
    const a = new Audio(t.src);
    a.volume = getSettings().volume / 100;
    a.preload = "auto";
    voice.current = a;
    progress.current = 0;
    return () => a.pause();
  }, [shown, timings]);
  useEffect(() => motor.current?.gain(narrated ? 0.035 : 0.08, 0.4), [narrated]);

  // auto-advance like a running reel
  useEffect(() => {
    setCentre({ playing, lamp: 1 });
    // the film waits for you to sit down
    if (!seated) {
      progress.current = 0;
      if (voice.current) { voice.current.pause(); voice.current.currentTime = 0; }
      return;
    }
    if (!playing) { voice.current?.pause(); return; }
    // progress lives in a ref and is written straight to the DOM: no React render per frame
    let last = performance.now(), raf;
    const from = progress.current ? 0 : last + BREATH;
    const tick = (now) => {
      if (now < from) { last = now; raf = requestAnimationFrame(tick); return; }
      const a = voice.current;
      if (a && scene === shown) {
        // the voice is the clock while it speaks; the reel follows it
        a.muted = !SFX.on; // the site's sound switch silences the narrator too
        if (a.paused && !a.ended) a.play().catch(() => {});
        const spoken = (a.ended ? a.duration : a.currentTime) / lengths[scene];
        progress.current = a.ended ? progress.current + (now - last) / 1000 / lengths[scene] : Math.max(progress.current, spoken);
      } else progress.current += (now - last) / 1000 / lengths[scene];
      last = now;
      if (bar.current) bar.current.style.transform = `scaleX(${Math.min(1, progress.current)})`;
      if (clock.current) clock.current.textContent = tc(starts[scene] + Math.min(1, progress.current) * lengths[scene]);
      if (progress.current >= 1) { progress.current = 0; go(scene + 1); return; }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [playing, scene, shown, go, lengths, starts, seated]);

  // the projector's sound runs while you're in the cinema
  useEffect(() => {
    const start = () => { if (SFX.on && !motor.current) motor.current = SFX.loop("projector", { gain: 0.08 }); };
    const toggled = (e) => { if (!e.detail) motor.current = null; else start(); };
    addEventListener("pointerdown", start, { once: true });
    document.addEventListener("sfx", toggled);
    start();
    return () => {
      removeEventListener("pointerdown", start);
      document.removeEventListener("sfx", toggled);
      motor.current?.stop(0.3);
      motor.current = null;
      setCentre({ playing: true, lamp: 1, look: "screen" });
    };
  }, []);
  useEffect(() => motor.current?.gain(playing ? 0.08 : 0.0001, playing ? 0.2 : 0.4), [playing]);

  // the house lights rule: once the mouse has been still a while, the controls fade off the picture
  const [idle, setIdle] = useState(false);
  useEffect(() => {
    let id;
    const wake = () => {
      setIdle(false);
      clearTimeout(id);
      id = setTimeout(() => setIdle(true), 3500);
    };
    wake();
    const events = ["pointermove", "pointerdown", "keydown", "scroll"];
    events.forEach((e) => addEventListener(e, wake, { passive: true }));
    return () => {
      clearTimeout(id);
      events.forEach((e) => removeEventListener(e, wake));
    };
  }, []);

  const exp = reel[shown];
  if (!exp) return null;
  const skills = (exp.skill ?? []).filter(Boolean);
  const on = rect && lamp > 0.5;

  return (
    <>
      <section className="cin" data-idle={idle && playing ? "" : undefined} aria-label="Experience, as a reel">
        <h1 className="sr-only">Experience</h1>
        {rect && (
          // the rig warps this box onto the screen's four corners every frame (CSS matrix3d)
          <div className="cin-quad" data-screen-quad style={{ width: rect.width, height: rect.height, "--top": `${rect.top}px`, "--tall": `${rect.height}px` }}>
            <div
              className="cin-screen"
              style={{ opacity: on ? 1 : 0 }}
              aria-live="polite"
            >
              <div className="cin-frame" key={exp.id}>
                <Footage exp={exp} clock={progress} timing={timings[shown]} />
                {/* the title card, top left, like an opening credit */}
                {/* title card, set like a film's chapter title: marker, serif title, credit lines */}
                <header className="cin-card">
                  <span className="cin-chapter">
                    <span className="cin-rule" aria-hidden="true" />
                    {roman(shown + 1)} <span aria-hidden="true">—</span> {new Date(exp.startDate).getFullYear()}
                  </span>
                  <h2 className="cin-title">{exp.title}</h2>
                  <p className="cin-credit">
                    {exp.entity && exp.entity !== "None" ? exp.entity : labelOf(exp)}
                    <span className="cin-dot" aria-hidden="true">·</span>
                    {fmt(exp.startDate)} – {fmt(exp.endDate)}
                  </p>
                  {skills.length > 0 && (
                    <p className="cin-credit cin-credit-faint">
                      {skills.map((x, k) => (
                        <span key={x}>{k > 0 && <span className="cin-dot" aria-hidden="true">·</span>}{x}</span>
                      ))}
                    </p>
                  )}
                </header>
                {/* previous and next scene, at the screen's edges */}
                <button className="cin-arrow cin-arrow-prev" onClick={() => { SFX.play("tick"); go(scene - 1); }} aria-label="Previous scene" title="Previous scene (A)">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 4 7 12l8 8" /></svg>
                </button>
                <button className="cin-arrow cin-arrow-next" onClick={() => { SFX.play("tick"); go(scene + 1); }} aria-label="Next scene" title="Next scene (D)">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 4 8 8-8 8" /></svg>
                </button>
                {/* the programme, held open: the whole story and its photographs */}
                <button className="cin-notes-link" onClick={() => openNotes(shown)} aria-keyshortcuts="e" title="Read the full story (E)">
                  <span className="cin-seal" aria-hidden="true">
                    <svg viewBox="0 0 64 64">
                      <path d="M32 20c-5-4.4-12-5.6-19-4.6v30c7-1 14 .2 19 4.6 5-4.4 12-5.6 19-4.6v-30c-7-1-14 .2-19 4.6Z" />
                      <path d="M32 20v30" />
                      <path className="cin-leaf" d="M32 20c3.4-5.6 8.6-9 14.4-10v30.4c-5.800 1-11 4-14.400 9.600" />
                      <path d="M18 23.500c3.600-.2 7 .4 9.600 1.800M18 29.500c3.600-.2 7 .4 9.600 1.800M18 35.500c3.600-.2 7 .4 9.600 1.800" />
                    </svg>
                  </span>
                  <span className="cin-seal-name">Full story</span>
                  <kbd className="act-key" aria-hidden="true">E</kbd>
                </button>
                <span ref={clock} className="cin-tc">{tc(starts[shown])}</span>
              </div>
              {/* old film: grain, a passing scratch, and the projector's dark blinks (opacity set by the 3D rig) */}
              <div className="cin-grain" aria-hidden="true" />
              <div className="cin-scratch" aria-hidden="true" />
              <div className="cin-dim" aria-hidden="true" />
            </div>
          </div>
        )}
        {!rect && !arrived && world && <Action hot=" " cap="Space" className="cin-skip" onAct={() => dispatchEvent(new Event("centre:seated"))}>Skip</Action>}
        {rect && (
          <div className="cin-controls">
            <div className="cin-transport">
              <button onClick={() => { SFX.play("tick"); go(scene - 1); }} aria-label="Previous scene">‹</button>
              <button onClick={() => { SFX.play("tick"); setPlaying((p) => !p); }} aria-label={playing ? "Pause the reel" : "Play the reel"} title={playing ? "Pause (Space)" : "Play (Space)"}>{playing ? "❚❚" : "▶"}</button>
              <button onClick={() => { SFX.play("tick"); go(scene + 1); }} aria-label="Next scene">›</button>
              <div className="cin-progress" aria-hidden="true"><span ref={bar} /></div>
              <button
                className="cin-look"
                onClick={() => { SFX.play("tick"); writeNarration(!narrated); }}
                aria-pressed={narrated}
                aria-label={narrated ? "Turn narration off" : "Turn narration on"}
                title={narrated ? "Narration on" : "Narration off"}
              >
                {/* a speaking head: narration */}
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20c0-3 2-5 5-5h1c3 0 5 2 5 5" /><circle cx="9.5" cy="9" r="3.5" />{narrated ? <path d="M17 7.5a4 4 0 0 1 0 5M19.5 5a7.5 7.5 0 0 1 0 10" /> : <path d="m17 8 4 4m0-4-4 4" />}</svg>
              </button>
              <button
                className="cin-look"
                onClick={() => { SFX.play("whoosh", { dur: 0.6, peak: 0.03 }); setCentre({ look: lookBack ? "screen" : "back" }); }}
                aria-pressed={lookBack}
                aria-label={lookBack ? "Face the screen" : "Look back at the projector"}
                title={lookBack ? "Face the screen" : "Look back at the projector"}
              >
                {lookBack ? (
                  // a screen: turn back to the picture
                  <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="11" rx="1" /><path d="M8 20h8M12 16v4" /></svg>
                ) : (
                  // a film projector: two reels on a body with a lens
                  <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="7" cy="6" r="3" /><circle cx="14" cy="6" r="3" /><rect x="3" y="11" width="13" height="8" rx="1.5" /><path d="m16 13.5 5-2.5v8l-5-2.5" /></svg>
                )}
              </button>
            </div>
            {/* the reel as a strip of 35 mm film: one frame per scene, perforations and edge printing either side */}
            <div className="strip-fold">
            <div className="strip" ref={strip}>
              <ol className="strip-frames">
                {reel.map((e, n) => (
                  <li key={e.id} className="strip-cell" data-on={n === scene ? "" : undefined}>
                    <span className="strip-edge" aria-hidden="true">EL ▸ {String(n + 1).padStart(2, "0")}</span>
                    <button
                      className="strip-frame"
                      aria-current={n === scene ? "true" : undefined}
                      aria-label={`Scene ${n + 1}: ${e.title}, ${new Date(e.startDate).getFullYear()}`}
                      onClick={() => { SFX.play("tick"); go(n); }}
                      onPointerEnter={() => SFX.play("hover")}
                    >
                      {e.photo?.[0] && <Image src={e.photo[0].url} alt="" fill sizes="200px" className="strip-photo" />}
                      <span className="strip-shade" aria-hidden="true" />
                      <span className="strip-no">{String(n + 1).padStart(2, "0")}</span>
                      <span className="strip-text">
                        <span className="strip-year">{new Date(e.startDate).getFullYear()}</span>
                        <span className="strip-title">{labelOf(e)}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ol>
            </div>
            </div>
          </div>
        )}
        <a href="#reel" className="cin-more">Index of scenes ↓</a>
      </section>

      <section id="reel" className="reel-index" aria-labelledby="reel-title">
        <h2 id="reel-title">Index of scenes</h2>
        <p className="reel-intro">Ten scenes, from the latest back to the first. Pick one to play it and read its notes.</p>
        <ol>
          {reel.map((e, n) => (
            <li key={e.id}>
              <button
                className="reel-card"
                data-on={n === scene ? "" : undefined}
                onPointerEnter={() => SFX.play("hover")}
                onClick={() => {
                  SFX.play("tick");
                  window.scrollTo({ top: 0, behavior: "smooth" });
                  go(n);
                  setTimeout(() => openNotes(n), 700);
                }}
              >
                <span className="reel-poster">
                  {e.photo?.[0] && <Image src={e.photo[0].url} alt="" fill sizes="(max-width: 700px) 50vw, 260px" />}
                  <span className="reel-no">{String(n + 1).padStart(2, "0")}</span>
                </span>
                <span className="reel-year">{new Date(e.startDate).getFullYear()}</span>
                <span className="reel-name">{e.title}</span>
                <span className="reel-org">{labelOf(e)}</span>
              </button>
            </li>
          ))}
        </ol>
      </section>
      <Notes exp={notes === null ? null : reel[notes]} index={notes ?? 0} total={reel.length} open={notes !== null} onClose={closeNotes} onStep={stepNotes} />
    </>
  );
}
