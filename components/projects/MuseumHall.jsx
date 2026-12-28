"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { getCentre, setCentre, useCentre } from "@/lib/centre/store";
import { SFX } from "@/lib/sfx";
import { act, nextOf } from "@/lib/centre/tour";
import { wayOf } from "@/lib/keys";
import Action from "@/components/ui/Action";
import { briefOf, entityOf, hang, shortName } from "@/lib/centre/briefs";

const no = (i) => `No. ${String(i + 1).padStart(2, "0")}`;
const year = (d) => (d ? new Date(d).getFullYear() : "");
// the CMS's asset CDN hands out resized copies: thumbnails for the drawer, a large copy for the lightbox
const sized = (url, w) => url.replace(/\/([^/]+)$/, `/resize=width:${w}/output=format:webp/$1`);

// The museum is all in the 3D hall: the works stand on plinths with their text boards beside them.
// This page adds only what a visitor needs to move around (step back, the neighbouring works, the links)
// and a plain list of the collection for screen readers and search.
export default function MuseumHall({ projects = [] }) {
  const items = useMemo(() => hang(projects), [projects]);
  const at = useCentre((s) => s.exhibit);
  const arrived = useCentre((s) => s.arrived);
  const inspect = useCentre((s) => s.inspect);
  const touring = useCentre((s) => s.touring), next = nextOf(at);
  const here = at >= 0 ? items[at] : null;
  const details = useCentre((s) => s.details);
  const setDetails = (v) => setCentre({ details: typeof v === "function" ? v(getCentre().details) : v });
  const [shown, setShown] = useState(-1); // the photo open in the lightbox, -1 for none
  const photos = here?.photo ?? [];
  const brief = briefOf(here?.title);
  const rect = useCentre((s) => s.screenRect); // where the wall's words go, once you stand before them

  const go = (i) => { SFX.play("tick"); setCentre({ exhibit: i, hoverExhibit: -1, inspect: false, ...(i < 0 ? { details: false } : {}) }); setShown(-1); };
  const toggleInspect = () => { SFX.play("tick"); setCentre({ inspect: !getCentre().inspect }); };
  // enter at the hall's doorway, or at the work the link names (?work=finintel), and leave it as it was
  useEffect(() => {
    const slug = new URLSearchParams(location.search).get("work");
    setCentre({ exhibit: slug ? items.findIndex((p) => briefOf(p.title)?.slug === slug) : -1, hoverExhibit: -1 });
    return () => setCentre({ exhibit: -1, hoverExhibit: -1, inspect: false, details: false });
  }, [items]);
  // the address follows the visitor from work to work, so any of them can be shared
  const visited = useRef(false);
  useEffect(() => {
    if (at >= 0) visited.current = true;
    if (!visited.current) return;
    const slug = briefOf(items[at]?.title)?.slug;
    history.replaceState(null, "", slug ? `/projects?work=${slug}` : "/projects");
  }, [at, items]);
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
      const way = wayOf(e);
      if (shown >= 0 && (way === "left" || way === "right")) {
        const k = photos.length;
        return setShown((shown + (way === "left" ? k - 1 : 1)) % k);
      }
      if (cur < 0) return; // at large in the hall, they are your feet
      if (way === "left") go((cur - 1 + n) % n);
      if (way === "right") go((cur + 1) % n);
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

      {!here && (
        <nav className="hall-prompt" aria-label="The hall">
          <Action hot="f" className="plate" onAct={() => go(0)}>Tour the seven works</Action>
        </nav>
      )}

      {/* on a tour, the guide is waiting beside the work, and says what is next */}
      {here && touring?.startsWith("work") && !details && shown < 0 && (
        <nav className="hall-guide" aria-label="With the guide">
          <span>{next.last ? "The guide: that was the last. The cinema is next." : `The guide: next is ${next.name}.`}</span>
          <Action hot="g" onAct={() => act(["tour", next.to])}>Go on with the guide</Action>
        </nav>
      )}

      {here && (
        <nav className="hall-bar" aria-label={`${no(at)}: ${here.title}`}>
          <Action cap="Esc" data-touch="✕" aria-label="Step back" onAct={() => go(-1)}>Step back</Action>
          <span className="hall-sep" aria-hidden="true" />
          <Action cap="A" data-touch="←" onAct={() => go((at - 1 + items.length) % items.length)} aria-label="Previous work" />
          <span className="hall-now">
            <b>{no(at)}</b> {shortName(here.title)} <i>{year(here.date)}</i>
          </span>
          <Action cap="D" data-touch="→" onAct={() => go((at + 1) % items.length)} aria-label="Next work" />
          {(here.demo || here.github) && <span className="hall-sep" aria-hidden="true" />}
          {here.demo && <a className="hall-link" href={here.demo} target="_blank" rel="noopener noreferrer">Live ↗</a>}
          {here.github && <a className="hall-link" href={here.github} target="_blank" rel="noopener noreferrer">Source ↗</a>}
          {/* the words on the wall open the details too */}
          <Action hot="e" className="hall-more" aria-expanded={details} aria-controls="hall-label" onAct={() => setDetails((d) => !d)}>Details</Action>
          <Action hot="f" data-touch="⌕" aria-label={inspect ? "Stop inspecting" : "Inspect"} onAct={toggleInspect} aria-pressed={inspect}>{inspect ? "Stop inspecting" : "Inspect"}</Action>
          <span className="hall-tip" aria-hidden="true">{inspect ? "Drag to orbit, scroll to zoom" : "Drag to turn the model"}</span>
        </nav>
      )}

      {/* the words on the wall behind the work: real text, laid on the wall by the 3D rig (CentreCanvas) */}
      {here && !inspect && !details && (
        <div data-screen-quad className="wall-text" data-on={rect ? "" : undefined} style={rect ? { width: rect.width, height: rect.height } : undefined}>
          <p className="wall-no">{no(at)} · {year(here.date)}</p>
          <h2>{shortName(here.title)}</h2>
          {brief ? (
            <dl>
              <dt>Problem</dt><dd>{brief.problem}</dd>
              <dt>Built</dt><dd>{brief.built}</dd>
              {brief.result && <><dt>Result</dt><dd className="wall-won">{brief.result}</dd></>}
            </dl>
          ) : <p>{here.summary}</p>}
          {here.stack?.length > 0 && <p className="wall-with">{here.stack.join(", ")}</p>}
          <button onClick={() => setDetails(true)}>Details{photos.length ? ` and ${photos.length} photos` : ""} <span aria-hidden="true">→</span></button>
        </div>
      )}

      {/* a phone has no room for the board beside the work: its words are printed under it */}
      {here && brief && !inspect && !details && (
        <div className="hall-brief">
          <p>{brief.problem}</p>
          <p>{brief.built}</p>
          {brief.result && <p className="hall-brief-result">{brief.result}</p>}
          <button onClick={() => setDetails(true)}>Details{photos.length ? ` and ${photos.length} photos` : ""} <span aria-hidden="true">→</span></button>
        </div>
      )}

      {/* the work's wall label, set like a museum's: a tombstone block of facts, the interpretation, the plates */}
      {here && details && (
        <aside id="hall-label" className="hall-label" aria-label={`${here.title}: label`}>
          <button className="hall-label-x" onClick={() => setDetails(false)} aria-label="Close the label">×</button>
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
              <button className="hall-lb-arrow" style={{ left: 16 }} aria-label="Previous image" onClick={(e) => { e.stopPropagation(); setShown((shown + photos.length - 1) % photos.length); }}>‹</button>
              <button className="hall-lb-arrow" style={{ right: 16 }} aria-label="Next image" onClick={(e) => { e.stopPropagation(); setShown((shown + 1) % photos.length); }}>›</button>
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
