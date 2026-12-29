"use client";

// The record in the corner: what is playing, turning while it does. Press it for the next one; its card slides out with
// the name and the controls when it is pointed at, and for a moment whenever the music changes.
import { useEffect, useRef, useState } from "react";
import { SONGS } from "@/lib/centre/heard";
import { flip, roomMusic, setHush, setLoudness } from "@/lib/centre/music";
import { useCentre } from "@/lib/centre/store";
import { useSettings, useSound } from "@/lib/settings";

const of = (id) => SONGS.find((s) => s.id === id);

// What is printed on each record's label: one petal, ray or arm, turned about the spindle, so that it reads the same
// however far round the record is
const EMBLEM = {
  shanghai: [12, (i) => <path d={i % 2 ? "M-1.6-15 0-31 1.6-15z" : "M-3.4-15 0-41 3.4-15z"} />], // the sunburst of a Bund dance hall
  opera: [4, () => <><path className="line" d="M-13-13C-22-30-10-39 0-39S22-30 13-13" /><path d="M0-31 5-23 0-15-5-23z" /></>], // a begonia-shaped garden window
  plum: [5, () => <><circle cy="-25.5" r="14" /><path className="cut" d="M0-10V-21" /></>], // its five round petals
  snow: [6, () => <path className="line" d="M0-9V-40M-8.5-36 0-27.5 8.5-36M-6.5-24.5 0-18 6.5-24.5" />],
};
function Emblem({ id }) {
  const [n, part] = EMBLEM[id];
  return (
    <svg viewBox="-50 -50 100 100" aria-hidden="true">
      <circle className="rim" r="46" />
      {Array.from({ length: n }, (_, i) => <g key={i} transform={`rotate(${(i * 360) / n})`}>{part(i)}</g>)}
      <circle className="hole" r="5" />
    </svg>
  );
}

function Plate({ song, playing }) {
  const el = useRef(null);
  // it gathers speed and runs down, as a turntable does
  useEffect(() => {
    const spin = el.current.getAnimations()[0], to = playing ? 1 : 0;
    if (!spin) return;
    let raf, last = performance.now(), v = spin.playbackRate;
    const step = (now) => {
      v += (to - v) * (1 - Math.exp(-(now - last) / (to ? 260 : 420)));
      last = now;
      if (Math.abs(to - v) < 0.01) v = to;
      spin.playbackRate = v;
      if (v !== to) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [playing]);
  return (
    <span className="vinyl-plate" style={{ "--label": song.colour }}><b ref={el}><Emblem id={song.id} /></b></span>
  );
}

export default function Vinyl() {
  const id = useCentre((s) => s.song), playing = useCentre((s) => s.sounding), own = useCentre((s) => !!s.record), hush = useCentre((s) => s.hush);
  const { music } = useSettings(), sound = useSound(), level = sound ? music : 0;
  const [way, setWay] = useState(1), [fresh, setFresh] = useState(false);
  // the record on the plate, and the one just taken off it while it leaves
  const [stack, setStack] = useState([{ id, n: 0 }]), top = stack[stack.length - 1], song = of(id);
  if (top.id !== id) {
    setStack([{ ...top, off: true }, { id, n: top.n + 1 }]);
    setFresh(true);
  }
  useEffect(() => {
    if (!fresh) return;
    const t = setTimeout(() => setFresh(false), 3600);
    return () => clearTimeout(t);
  }, [fresh, id]);
  const change = (by) => { setWay(by); setFresh(true); flip(by); };
  // a press leaves no focus behind, or the next Space would press it again
  const press = (fn) => (e) => { if (e.detail) e.currentTarget.blur(); fn(); };
  useEffect(() => {
    const key = (e) => {
      if (e.code !== "KeyN" || e.repeat || e.metaKey || e.ctrlKey || e.altKey || document.querySelector("dialog[open]") || document.documentElement.hasAttribute("data-ride") || e.target.closest?.("input, textarea, [contenteditable]")) return;
      setWay(1);
      setFresh(true);
      flip(1);
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, []);
  return (
    <aside className="vinyl" aria-label="Music" data-fresh={fresh || undefined} data-on={(playing && !stack[0].off) || undefined} style={{ "--way": way }}>
      <div className="vinyl-card"><div className="vinyl-in">
        <div className="vinyl-head-row">
          <p key={id} role="status"><strong lang="zh">{song.name}</strong><span>{song.line}</span></p>
          <label className="vinyl-vol" title="Music volume">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" />{level > 0 && <path className="vinyl-wave" d="M15 9.3a4 4 0 0 1 0 5.4" />}{level > 50 && <path className="vinyl-wave" d="M17.6 6.8a7.5 7.5 0 0 1 0 10.4" />}</svg>
            {/* let go of, it gives the keys back to walking */}
            <input type="range" aria-label="Music volume" min={0} max={100} step={5} value={level} style={{ "--v": `${level}%` }} onChange={(e) => setLoudness(+e.target.value)} onPointerUp={(e) => e.currentTarget.blur()} />
          </label>
        </div>
        <div className="vinyl-acts">
          <button type="button" aria-label="Previous song" onClick={press(() => change(-1))}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6v12l-9-6zM6 6h1.6v12H6z" /></svg></button>
          <button type="button" aria-label={hush ? "Play" : "Stop the music"} onClick={press(() => setHush(!hush))}><svg viewBox="0 0 24 24" aria-hidden="true"><path d={hush ? "M8 5.5v13l11-6.5z" : "M7.5 6H10v12H7.5zM14 6h2.5v12H14z"} /></svg></button>
          <button type="button" aria-label="Next song" onClick={press(() => change(1))}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6v12l9-6zM16.4 6H18v12h-1.6z" /></svg></button>
          {/* always there, so the card keeps its width: lit while each room plays its own */}
          <button type="button" className="vinyl-room" aria-pressed={!own} onClick={press(roomMusic)}>Room music</button>
        </div>
      </div></div>
      <button type="button" className="vinyl-disc" aria-label="Next song" aria-keyshortcuts="n" title="Next song (N)" onClick={press(() => change(1))}>
        {stack.map((r) => (
          <span key={r.n} className="vinyl-rec" data-off={r.off || undefined} data-first={!r.n || undefined} onAnimationEnd={(e) => r.off && e.target === e.currentTarget && setStack((s) => s.filter((q) => q.n !== r.n))}>
            <Plate song={of(r.id)} playing={playing && !r.off} />
          </span>
        ))}
        <svg className="vinyl-arm" viewBox="0 0 40 80" aria-hidden="true"><circle cx="31" cy="9" r="6.5" /><circle cx="31" cy="9" r="2.4" className="vinyl-pin" /><path d="M31 9 L31 46 L20 62" /><path d="M21.6 59.4 L16.6 67" className="vinyl-head" /></svg>
      </button>
    </aside>
  );
}
