"use client";

import { useEffect, useMemo } from "react";
import { getCentre, setCentre, useCentre } from "@/lib/centre/store";
import { SFX } from "@/lib/sfx";

const no = (i) => `No. ${String(i + 1).padStart(2, "0")}`;
const year = (d) => (d ? new Date(d).getFullYear() : "");

// The museum is all in the 3D hall: the works stand on plinths with their text boards beside them.
// This page adds only what a visitor needs to move around (step back, the neighbouring works, the links)
// and a plain list of the collection for screen readers and search.
export default function MuseumHall({ projects = [] }) {
  const items = useMemo(() => [...projects].sort((a, b) => new Date(a.date) - new Date(b.date)), [projects]);
  const at = useCentre((s) => s.exhibit);
  const arrived = useCentre((s) => s.arrived);
  const here = at >= 0 ? items[at] : null;

  const go = (i) => { SFX.play("tick"); setCentre({ exhibit: i, hoverExhibit: -1 }); };
  // enter at the hall's doorway, and leave it that way
  useEffect(() => {
    setCentre({ exhibit: -1, hoverExhibit: -1 });
    return () => setCentre({ exhibit: -1, hoverExhibit: -1 });
  }, []);
  useEffect(() => { if (arrived && at >= 0) SFX.play("chime"); }, [arrived, at]);
  useEffect(() => {
    const key = (e) => {
      if (e.target.closest?.("input, textarea, [contenteditable]")) return;
      const n = items.length, cur = getCentre().exhibit;
      if (e.key === "Escape" && cur >= 0) go(-1);
      if (e.key === "ArrowLeft") go(cur < 0 ? n - 1 : (cur - 1 + n) % n);
      if (e.key === "ArrowRight") go(cur < 0 ? 0 : (cur + 1) % n);
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, [items.length]);

  return (
    <section className="hall" aria-label="Projects, as a museum">
      <header className="hall-head" data-hide={here ? "" : undefined}>
        <p className="hall-kicker">The Eddy Lim Centre · Museum</p>
        {/* the hall's own wall carries "The Collection"; the page title stays for screen readers */}
        <h1 className="sr-only">The Collection</h1>
        <p className="hall-lede">Seven working models of things I have built. Walk up to one to read it and turn it in your hands.</p>
      </header>

      <p className="hall-hint" data-hide={here ? "" : undefined} aria-hidden="true">
        Click a work to walk up to it · ← → to browse
      </p>

      {here && (
        <nav className="hall-bar" aria-label={`${no(at)}: ${here.title}`}>
          <button className="hall-back" onClick={() => go(-1)}>← The hall</button>
          <span className="hall-sep" aria-hidden="true" />
          <button className="hall-arrow" onClick={() => go((at - 1 + items.length) % items.length)} aria-label="Previous work">‹</button>
          <span className="hall-now">
            <b>{no(at)}</b> {here.title.split(/[:\-–(]/)[0].trim()} <i>{year(here.date)}</i>
          </span>
          <button className="hall-arrow" onClick={() => go((at + 1) % items.length)} aria-label="Next work">›</button>
          {(here.demo || here.github) && <span className="hall-sep" aria-hidden="true" />}
          {here.demo && <a className="hall-link" href={here.demo} target="_blank" rel="noopener noreferrer">Live ↗</a>}
          {here.github && <a className="hall-link" href={here.github} target="_blank" rel="noopener noreferrer">Source ↗</a>}
          <span className="hall-tip" aria-hidden="true">Drag to turn it</span>
        </nav>
      )}

      {/* the collection in plain text, for screen readers and search */}
      <ol className="sr-only">
        {items.map((p, i) => (
          <li key={p.id}>
            <h2>{no(i)}: {p.title} ({year(p.date)})</h2>
            {p.summary && <p>{p.summary}</p>}
            <p>{p.description}</p>
            {p.stack?.length > 0 && <p>Medium: {p.stack.join(", ")}</p>}
            <button onClick={() => go(i)}>Walk to this work</button>
            {p.demo && <a href={p.demo}>Live demo</a>}
            {p.github && <a href={p.github}>Source code</a>}
          </li>
        ))}
      </ol>
    </section>
  );
}
