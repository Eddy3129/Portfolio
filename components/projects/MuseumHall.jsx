"use client";

import { useEffect, useMemo, useState } from "react";
import { getCentre, setCentre, useCentre } from "@/lib/centre/store";
import { SFX } from "@/lib/sfx";
import { ArrowLeftIcon, CaretLeftIcon, CaretRightIcon, ArrowUpRightIcon, GithubLogoIcon, XIcon } from "../PhosphorIcons";
import { entityOf, shortName } from "@/components/centre/exhibits";

const no = (i) => `No. ${String(i + 1).padStart(2, "0")}`;
const year = (d) => (d ? new Date(d).getFullYear() : "");
// the CMS's asset CDN hands out resized copies: thumbnails for the drawer, a large copy for the lightbox
const sized = (url, w) => url.replace(/\/([^/]+)$/, `/resize=width:${w}/$1`);

// The museum is all in the 3D hall: the works stand on plinths with their text boards beside them.
// This page adds only what a visitor needs to move around (step back, the neighbouring works, the links)
// and a plain list of the collection for screen readers and search.
export default function MuseumHall({ projects = [] }) {
  const items = useMemo(() => [...projects].sort((a, b) => new Date(a.date) - new Date(b.date)), [projects]);
  const at = useCentre((s) => s.exhibit);
  const arrived = useCentre((s) => s.arrived);
  const inspect = useCentre((s) => s.inspect);
  const here = at >= 0 ? items[at] : null;
  const details = useCentre((s) => s.details);
  const setDetails = (v) => setCentre({ details: typeof v === "function" ? v(getCentre().details) : v });
  const [shown, setShown] = useState(-1); // the photo open in the lightbox, -1 for none
  const photos = here?.photo ?? [];

  const go = (i) => { SFX.play("tick"); setCentre({ exhibit: i, hoverExhibit: -1, inspect: false, ...(i < 0 ? { details: false } : {}) }); setShown(-1); };
  const toggleInspect = () => { SFX.play("tick"); setCentre({ inspect: !getCentre().inspect }); };
  // enter at the hall's doorway, and leave it that way
  useEffect(() => {
    setCentre({ exhibit: -1, hoverExhibit: -1 });
    return () => setCentre({ exhibit: -1, hoverExhibit: -1, inspect: false, details: false });
  }, []);
  useEffect(() => { if (arrived && at >= 0) SFX.play("chime"); }, [arrived, at]);
  useEffect(() => {
    const key = (e) => {
      if (e.target.closest?.("input, textarea, [contenteditable]")) return;
      const n = items.length, cur = getCentre().exhibit;
      // Esc steps back one layer at a time: the lightbox, then inspecting, then the drawer, then the hall
      if (e.key === "Escape") {
        if (shown >= 0) return setShown(-1);
        if (getCentre().inspect) return setCentre({ inspect: false });
        if (details && cur >= 0) return setDetails(false);
        if (cur >= 0) go(-1);
        return;
      }
      if (shown >= 0 && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
        const k = photos.length;
        return setShown((shown + (e.key === "ArrowLeft" ? k - 1 : 1)) % k);
      }
      if (e.key === "ArrowLeft") go(cur < 0 ? n - 1 : (cur - 1 + n) % n);
      if (e.key === "ArrowRight") go(cur < 0 ? 0 : (cur + 1) % n);
      if ((e.key === "i" || e.key === "I") && cur >= 0) toggleInspect();
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, [items.length, shown, details, photos.length]);

  return (
    <section className="hall" aria-label="Projects, as a museum">
      <header className="hall-head" data-hide={here ? "" : undefined}>
        <p className="hall-kicker">The Eddy Lim Centre · Museum</p>
        {/* the hall's own wall carries "The Collection"; the page title stays for screen readers */}
        <h1 className="sr-only">The Collection</h1>
        <p className="hall-lede">Seven working models of things I have built. Walk up to one to read it and turn it in your hands.</p>
      </header>

      <p className="hall-hint" data-hide={here ? "" : undefined} aria-hidden="true">
        <span className="hint-mouse">Click a work to walk up to it · <kbd className="hint-key">←</kbd><kbd className="hint-key">→</kbd> to browse</span>
        <span className="hint-touch">Tap a work to walk up to it</span>
      </p>

      {here && (
        <nav className="hall-bar" aria-label={`${no(at)}: ${here.title}`}>
          <button className="hall-back" onClick={() => go(-1)}><ArrowLeftIcon size={13} weight="bold" aria-hidden="true" /> The hall</button>
          <span className="hall-sep" aria-hidden="true" />
          <button className="hall-arrow" onClick={() => go((at - 1 + items.length) % items.length)} aria-label="Previous work"><CaretLeftIcon size={15} weight="bold" aria-hidden="true" /></button>
          <span className="hall-now">
            <b>{no(at)}</b> {here.title.split(/[:\-–(]/)[0].trim()} <i>{year(here.date)}</i>
          </span>
          <button className="hall-arrow" onClick={() => go((at + 1) % items.length)} aria-label="Next work"><CaretRightIcon size={15} weight="bold" aria-hidden="true" /></button>
          {(here.demo || here.github) && <span className="hall-sep" aria-hidden="true" />}
          {here.demo && <a className="hall-link" href={here.demo} target="_blank" rel="noopener noreferrer">Live <ArrowUpRightIcon size={12} weight="bold" aria-hidden="true" /></a>}
          {here.github && <a className="hall-link" href={here.github} target="_blank" rel="noopener noreferrer"><GithubLogoIcon size={14} weight="fill" aria-hidden="true" /> Source</a>}
          {/* the board in the hall opens the details; this button is the same door for keyboards and screen readers */}
          <button className="sr-only" aria-expanded={details} aria-controls="hall-label" onClick={() => setDetails((d) => !d)}>Details and photos</button>
          <span className="hall-tip" aria-hidden="true">{inspect ? "Drag to orbit · scroll or pinch to zoom" : "Click the board for details"}</span>
        </nav>
      )}

      {/* the magnifier: look closely at the work (orbit and zoom), or step back from it */}
      {here && (
        <button className="hall-lens" aria-pressed={inspect} onClick={toggleInspect} aria-label={inspect ? "Stop inspecting" : "Inspect the model up close"}>
          <svg viewBox="0 0 48 48" aria-hidden="true">
            <circle cx="20" cy="20" r="12.5" fill="none" stroke="currentColor" strokeWidth="3.2" />
            <path d="M29.5 29.5 L40 40" stroke="currentColor" strokeWidth="4.4" strokeLinecap="round" />
            <path d="M14 20 H26" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
            {!inspect && <path d="M20 14 V26" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />}
          </svg>
          <span>{inspect ? "Step back" : "Inspect"}</span>
        </button>
      )}

      {/* the work's wall label, set like a museum's: a tombstone block of facts, the interpretation, the plates */}
      {here && details && (
        <aside id="hall-label" className="hall-label" aria-label={`${here.title}: label`}>
          <button className="hall-label-x" onClick={() => setDetails(false)} aria-label="Close the label"><XIcon size={16} weight="bold" aria-hidden="true" /></button>
          <div className="hall-label-sheet">
            <p className="hall-label-no">{no(at)}</p>
            <h2 className="hall-label-title">{shortName(here.title)}</h2>
            {shortName(here.title) !== here.title && <p className="hall-label-sub">{here.title.slice(shortName(here.title).length).replace(/^\s*[-–:]\s*/, "")}</p>}
            <dl className="hall-label-facts">
              <dt>Date</dt>
              <dd>{here.date ? new Date(here.date).toLocaleDateString("en-GB", { month: "long", year: "numeric" }) : "—"}</dd>
              {entityOf(here.title) && (<><dt>Made for</dt><dd>{entityOf(here.title)}</dd></>)}
              {here.stack?.length > 0 && (<><dt>Medium</dt><dd>{here.stack.join(", ")}</dd></>)}
              {here.tags?.length > 0 && (<><dt>Notes</dt><dd>{here.tags.join(" · ")}</dd></>)}
            </dl>
            {here.summary && <p className="hall-label-lede">{here.summary}</p>}
            <div className="hall-label-text">
              {here.description && here.description.split(/\n\s*\n/).map((para, i) => <p key={i}>{para}</p>)}
            </div>
            {photos.length > 0 && (
              <>
                <p className="hall-label-head">Plates</p>
                <div className="hall-label-plates">
                  {photos.map((ph, i) => (
                    <figure key={ph.id ?? ph.url}>
                      <button className="hall-plate" onClick={() => setShown(i)} aria-label={`Open plate ${i + 1} of ${photos.length}`}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={sized(ph.url, 560)} alt="" loading="lazy" />
                      </button>
                      <figcaption>Pl. {i + 1}</figcaption>
                    </figure>
                  ))}
                </div>
              </>
            )}
            {(here.demo || here.github) && (
              <p className="hall-label-links">
                {here.demo && <a href={here.demo} target="_blank" rel="noopener noreferrer">See the work live ↗</a>}
                {here.github && <a href={here.github} target="_blank" rel="noopener noreferrer">Read the source ↗</a>}
              </p>
            )}
            <p className="hall-label-credit">The Eddy Lim Centre · Museum · {no(at)}</p>
          </div>
        </aside>
      )}

      {here && shown >= 0 && photos[shown] && (
        <div className="hall-lightbox" role="dialog" aria-modal="true" aria-label={`Image ${shown + 1} of ${photos.length}`} onClick={() => setShown(-1)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={sized(photos[shown].url, 1600)} alt={`${here.title}, image ${shown + 1}`} onClick={(e) => e.stopPropagation()} />
          {photos.length > 1 && (
            <>
              <button className="hall-lb-arrow" style={{ left: 16 }} aria-label="Previous image" onClick={(e) => { e.stopPropagation(); setShown((shown + photos.length - 1) % photos.length); }}><CaretLeftIcon size={22} weight="bold" aria-hidden="true" /></button>
              <button className="hall-lb-arrow" style={{ right: 16 }} aria-label="Next image" onClick={(e) => { e.stopPropagation(); setShown((shown + 1) % photos.length); }}><CaretRightIcon size={22} weight="bold" aria-hidden="true" /></button>
            </>
          )}
          <p className="hall-lb-count">{shortName(here.title)} · Plate {shown + 1} of {photos.length} · Esc to close</p>
        </div>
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
