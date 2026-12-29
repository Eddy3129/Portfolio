"use client";

// What a robot says, along the foot of the view as in a game: the name, the line spelled out, and what you can ask.
import { useEffect, useState } from "react";
import Action from "@/components/ui/Action";
import { crowd, mouth, TALK } from "@/lib/centre/crowd";
import { heard, side } from "@/lib/centre/heard";
import { ear } from "@/lib/centre/music";
import { roomAt } from "@/lib/centre/world";
import { act, placeOf } from "@/lib/centre/tour";
import { getCentre, setCentre, useCentre } from "@/lib/centre/store";
import { textKey } from "@/lib/centre/cues";
import { getSettings } from "@/lib/settings";
import { SFX } from "@/lib/sfx";
import voices from "@/public/voices/manifest.json";

export default function Talk() {
  const talk = useCentre((s) => s.talk), tour = useCentre((s) => s.tour);
  return talk ? <Line key={talk.who + talk.line} talk={talk} /> : tour && <Tour tour={tour} />;
}
// on the way with the guide: where to, and how to get out of it
function Tour({ tour }) {
  const { name, route } = placeOf(tour.to), work = tour.to.startsWith("work");
  return (
    <nav className="tour" aria-label="With the guide">
      <span role="status">{tour.phase === "lead" ? `Following the guide to ${name}` : "The guide is on its way"}</span>
      {!work && <Action hot="g" onAct={() => { setCentre({ tour: null }); act(["centre:navigate", route]); }}>Go straight there</Action>}
      <Action hot="Escape" cap="Esc" onAct={() => setCentre({ tour: null })}>Leave the tour</Action>
    </nav>
  );
}
// how wide a letter opens the mouth
const wide = (c = "") => (/[aeiou]/i.test(c) ? 0.85 : /[bmpfv]/i.test(c) ? 0.08 : /\w/.test(c) ? 0.38 : 0);
function Line({ talk }) {
  const { name } = TALK[talk.who], ask = talk.ask ?? TALK[talk.who].ask ?? [], line = talk.line, chosen = talk.act;
  const clip = SFX.on ? voices.lines[textKey(`${talk.who}|${line}`)] : null;
  const [n, setN] = useState(() => (matchMedia("(prefers-reduced-motion: reduce)").matches ? line.length : 0));
  const [spoken, setSpoken] = useState(!clip), [typed, setTyped] = useState(!clip); // typed: no recording, or it could not be played
  const done = n >= line.length && spoken;
  useEffect(() => {
    if (!done) return;
    const s = getCentre().talk;
    if (s?.live) setCentre({ talk: { ...s, live: false } });
  }, [done]);
  useEffect(() => {
    Object.assign(mouth, { who: talk.who, open: 0 });
    return () => { mouth.open = 0; };
  }, [talk.who, line]);
  // recorded, the words come in with the voice
  useEffect(() => {
    if (!clip) return;
    const a = new Audio(clip.src), stop = () => { mouth.open = 0; setSpoken(true); setN(line.length); }, out = SFX.ready ? SFX.through(a) : null;
    // the voice comes from the robot, wherever it has got to, but never too faint to follow
    const place = (tc) => {
      const p = crowd[talk.who], h = heard([p.x, 0, p.z], roomAt(p.x, p.z), getCentre().here, ear.x, ear.z);
      out?.set({ gain: 0.7 + 0.3 * (h?.gain ?? 0), tone: h ? Math.max(3200, h.tone) : 3200, pan: h ? side(h.from, ear.x, ear.z, ear.yaw) : 0 }, tc);
    };
    let raf;
    const follow = () => {
      a.volume = getSettings().volume / 100;
      if (!SFX.on) { a.pause(); stop(); return; }
      place(0.12);
      // the mouth goes with the voice; with no way to listen in, it goes with the words
      const said = Math.ceil((a.currentTime / (clip.length * 0.94)) * line.length);
      mouth.open = out ? Math.min(1, Math.max(0, out.level() - 0.012) * 4.4) ** 0.8 : wide(line[said]);
      setN((was) => Math.max(was, Math.min(line.length, said)));
      raf = requestAnimationFrame(follow);
    };
    a.onended = stop;
    a.onerror = () => { setTyped(true); setSpoken(true); };
    place(0.001);
    a.play().then(follow, (e) => { if (e.name !== "AbortError") { setTyped(true); setSpoken(true); } });
    return () => { cancelAnimationFrame(raf); a.onended = a.onerror = null; a.pause(); out?.done(); };
  }, [clip, line, talk.who]);
  // otherwise a letter at a time, a small voice with it
  useEffect(() => {
    if (!typed) return;
    mouth.open = n < line.length ? wide(line[n]) : 0;
    if (n >= line.length) return;
    const id = setTimeout(() => {
      if (n % 3 === 0 && /\w/.test(line[n])) SFX.play("speak", { who: talk.who });
      setN(n + 1);
    }, /[.,?]/.test(line[n - 1]) ? 190 : 26);
    return () => clearTimeout(id);
  }, [n, typed, line, talk.who]);
  // an answer is heard out, and then you are taken there
  useEffect(() => {
    if (!done || !chosen) return;
    const id = setTimeout(() => {
      setCentre({ talk: null });
      if (chosen[0] !== "tour") act(chosen);
    }, 900);
    return () => clearTimeout(id);
  }, [done, chosen]);
  const choose = ({ a, to, act: what, ask: then }) => {
    setCentre({ talk: a ? { who: talk.who, line: a, to, act: what, ask: then, from: getCentre().talk.from, live: true } : null });
    if (!a || what?.[0] === "tour") act(what); // the guide sets off while the way is still being pointed out
  };
  return (
    <section className="talk" aria-label={name}>
      {talk.who !== "reception" && <p className="talk-who">{name}</p>}
      <p className="talk-line" aria-hidden="true">{line.slice(0, n)}<span>{line.slice(n)}</span></p>
      <p className="sr-only" role="status">{line}</p>
      <nav data-ready={done || undefined}>
        {!chosen && ask.map((it, i) => <Action key={it.q} className="plate" hot={String(i + 1)} onPointerEnter={() => SFX.play("hover")} onAct={() => choose(it)}>{it.q}{it.page && <small>{it.page}</small>}</Action>)}
        <Action hot="Escape" cap="Esc" className="talk-bye" onAct={() => setCentre({ talk: null, ...(chosen && { tour: null }) })}>{chosen ? "Never mind" : "Goodbye"}</Action>
      </nav>
    </section>
  );
}
