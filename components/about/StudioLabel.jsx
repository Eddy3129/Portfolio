"use client";

// The about page is the study room (書房), in the 3D world behind: the story is the scroll on its desk, and everything
// else is a piece of the room to walk up to, one to the next with A and D (STUDY_PIECES). A phone is too narrow to
// read the desk or the shelf from, so there the story and the tech stack come as a hanging scroll instead.
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { aboutData } from "./aboutData";
import { setCentre, useCentre } from "@/lib/centre/store";
import { DESK_SCROLL, STUDY_PIECES } from "@/lib/centre/world";
import { SFX } from "@/lib/sfx";
import { wayOf } from "@/lib/keys";
import Action from "@/components/ui/Action";
import GoBar from "./GoBar";
import { pageOf } from "@/lib/centre/briefs";
import { act } from "@/lib/centre/tour";

const TABS = [
  ["story", "Story"],
  ["tools", "Tech Stack"],
];

// words in the bio that lead somewhere else in the building, or out of it
const BIO_LINKS = [
  { text: "Forward Deployed Engineer", href: "/experience" },
  { text: "Give Protocol", href: "/projects" },
  { text: "LinkedIn", href: "https://www.linkedin.com/in/eddy-limfy/", external: true },
  { text: "contact page", href: "/contact" },
];
const LINK_RE = new RegExp(`(${BIO_LINKS.map((l) => l.text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|")})`, "g");

function withLinks(text) {
  return text.split(LINK_RE).map((part, i) => {
    const l = BIO_LINKS.find((x) => x.text === part);
    if (!l) return part;
    return l.external ? (
      <a key={i} href={l.href} target="_blank" rel="noopener noreferrer">{part}</a>
    ) : (
      <Link key={i} href={l.href}>{part}</Link>
    );
  });
}

// one of the scroll's pictures: the canvas the room painted, put on the page as it is
function Ink({ of }) {
  const host = useRef(null);
  useEffect(() => host.current.replaceChildren(of), [of]);
  return <div ref={host} className="desk-ink" aria-hidden="true" />;
}

export default function StudioLabel() {
  const { profile, techStack, spokenLanguages } = aboutData;
  const tab = useCentre((s) => s.studio);
  // arrive in the room with everything rolled up, and leave it that way
  useEffect(() => {
    setCentre({ studio: "room" });
    return () => setCentre({ studio: "room" });
  }, []);
  // on a desk-sized screen the story is read on the table; a phone is too narrow for the paper, so it keeps the
  // hanging scroll as a bottom sheet
  const [wide, setWide] = useState(true);
  useEffect(() => {
    const mq = matchMedia("(min-width: 721px)");
    const set = () => setWide(mq.matches);
    set();
    mq.addEventListener("change", set);
    return () => mq.removeEventListener("change", set);
  }, []);
  const names = useCentre((s) => s.names);
  const rect = useCentre((s) => s.screenRect);
  const scrollOpen = useCentre((s) => s.scrollOpen);
  const ink = useCentre((s) => s.scrollInk);
  const onDesk = tab === "story" && wide;
  const at = STUDY_PIECES.findIndex((p) => p.k === tab), piece = tab === "tools" && !wide ? undefined : STUDY_PIECES[at]; // up close to a piece of the room
  const open = tab !== "room" && !onDesk && !piece;
  const round = wide ? STUDY_PIECES : STUDY_PIECES.filter((p) => p.k !== "tools");
  const step = (d) => pick(round[(round.indexOf(piece) + d + round.length) % round.length].k);
  const [leaving, setLeaving] = useState(false);
  const pick = (k) => {
    if (k === tab || leaving) return;
    SFX.play("tick");
    // the ink fades off the desk scroll before it rolls up
    if (onDesk && scrollOpen) setLeaving(true);
    else setCentre({ studio: k });
  };
  useEffect(() => {
    if (!leaving) return;
    const id = setTimeout(() => {
      setLeaving(false);
      setCentre({ studio: "room" });
    }, 220);
    return () => clearTimeout(id);
  }, [leaving]);
  // the page's scroll winds the paper: how far it has gone, and how far there is to go, told to the room in metres
  const text = useRef(null);
  const [atEnd, setAtEnd] = useState(false);
  const wind = () => {
    const el = text.current;
    if (!el) return;
    const m = (DESK_SCROLL.w - DESK_SCROLL.inset) / el.clientHeight, rest = el.scrollHeight - el.clientHeight;
    setCentre({ scrollRead: Math.max(0, el.scrollTop) * m, scrollRest: rest * m });
    setAtEnd(el.scrollTop > rest - 8);
  };
  const readOn = (d) => {
    const el = text.current;
    if (!el) return;
    const behavior = matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
    el.scrollBy({ top: d * el.clientHeight * 0.8, behavior });
  };
  const written = !!(onDesk && rect && scrollOpen);
  useEffect(() => {
    if (!written) return;
    wind();
    // the wheel winds it from anywhere on the desk, not only over the words
    const wheel = (e) => {
      if (!text.current?.contains(e.target) && !e.target.closest?.("dialog")) text.current?.scrollBy({ top: e.deltaY, behavior: "instant" });
    };
    addEventListener("wheel", wheel, { passive: true });
    return () => {
      removeEventListener("wheel", wheel);
      setCentre({ scrollRead: 0 });
      setAtEnd(false);
    };
  }, [written]);
  useEffect(wind, [rect]);
  // Esc rolls the scroll back up
  useEffect(() => {
    if (tab === "room") return;
    const key = (e) => {
      if (e.key === "Escape") pick("room");
      const space = e.code === "Space" && !e.target.closest?.("button, a, dialog"); // Space reads on, Shift with it goes back
      const way = space ? (e.shiftKey ? "up" : "down") : wayOf(e);
      if (onDesk && (way === "up" || way === "down")) {
        e.preventDefault();
        readOn(way === "down" ? 1 : -1);
      }
      if (!piece || tab === "weiqi") return; // over the board, those keys move the stone
      if (wayOf(e) === "left") step(-1);
      if (wayOf(e) === "right") step(1);
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  });
  const [opening, ...rest] = profile.bio.split(/\n\s*\n/);

  return (
    <section className="studio" aria-label="About Eddy Lim, in the study room">
      {/* in the room, only a bar: the story is the scroll on the desk, rolled up until the visitor opens it */}
      {/* the story, laid out on the unrolled scroll: the rig pins this box onto the paper's text field
          every frame; it reads downward, and the paper winds from the near roller to the far one as it goes */}
      {written && (
        <div className="desk-quad" data-leaving={leaving || undefined} data-screen-quad style={{ width: rect.width, height: rect.height }}>
          <div className="desk-text" ref={text} tabIndex={0} role="region" aria-label="My story" onScroll={wind} style={{ fontSize: Math.max(14, Math.min(21, rect.width / 42)) }}>
            <header style={{ "--i": 0 }}>
              {ink && <Ink of={ink.opening} />}
              <h1><span lang="zh-Hant">自述</span> Biography <em>{profile.name}</em></h1>
            </header>
            <p className="desk-lede" style={{ "--i": 1 }}>{opening}</p>
            {rest.map((p, i) => <p key={i} style={{ "--i": i + 2 }}>{withLinks(p)}</p>)}
            <footer>{ink && <Ink of={ink.closing} />}</footer>
          </div>
        </div>
      )}
      {onDesk && (
        <nav className="studio-bar" aria-label="The story">
          <Action cap="Esc" main onAct={() => pick("room")}>Roll it up</Action>
          {written && (atEnd ? (
            <Action cap="W" data-touch="↑" onAct={() => readOn(-1)}>Back up</Action>
          ) : (
            <Action cap="S" data-touch="↓" onAct={() => readOn(1)}>Read on</Action>
          ))}
        </nav>
      )}
      {tab === "weiqi" && <GoBar onLeave={() => pick("room")} />}
      {piece && tab !== "weiqi" && (
        <nav className="hall-bar" aria-label={piece.name}>
          <Action cap="Esc" data-touch="✕" aria-label="Step back" onAct={() => pick("room")}>Step back</Action>
          <span className="hall-sep" aria-hidden="true" />
          <Action cap="A" data-touch="←" onAct={() => step(-1)} aria-label="Previous piece" />
          <span className="hall-now piece-now">
            <span><span lang="zh-Hant">{piece.zh}</span> {piece.name}</span>
            <small>{piece.line}</small>
            {/* the stars, for the number keys and for whoever can't see them */}
            {piece.k === "sphere" && <span className="sr-only">{names.slice(0, 7).map((n, i) => <Action key={n} hot={String(i + 1)} onAct={() => act(["centre:navigate", pageOf(n)])}>{n}</Action>)}</span>}
            {piece.k === "tools" && <span className="sr-only">{techStack.map((g) => `${g.title}: ${g.items.map((t) => t.name).join(", ")}`).join(". ")}</span>}
          </span>
          <Action cap="D" data-touch="→" onAct={() => step(1)} aria-label="Next piece" />
          <span className="hall-tip" aria-hidden="true">Drag to look round</span>
        </nav>
      )}
      {!open && !onDesk && !piece && (
        <>
          <nav className="studio-hint" aria-label="The study">
            <Action hot="1" className="plate" onAct={() => pick("story")}>Read my story</Action>
            <Action hot="2" className="plate" onAct={() => pick("tools")}>Tech Stack</Action>
            <Action hot="3" className="plate" onAct={() => pick(STUDY_PIECES[0].k)}>Look around</Action>
            <Action hot="4" className="plate" onAct={() => pick("weiqi")}>Play weiqi</Action>
          </nav>
        </>
      )}
      {/* a hanging scroll (立軸): top rod on its cord, brocade mount with the two silk streamers, the rice-paper
          panel with the text, bottom roller with ivory knobs; it unrolls downward once the desk scroll is open */}
      {open && (
        <article className="scroll">
          <div className="scroll-rod scroll-rod-top" aria-hidden="true"><i /><i /></div>
          <button className="scroll-close" onClick={() => pick("room")} aria-label="Roll the scroll up">Roll up ×</button>
          <div className="scroll-ribbons" aria-hidden="true"><i /><i /></div>
          <div className="scroll-body">
            <div className="scroll-paper">
              <span className="scroll-seal" aria-hidden="true">林</span>
              <p className="hall-label-no">The Eddy Lim Centre · Study Room · 書房</p>
              <header className="studio-who">
                <div className="studio-portrait">
                  <Image src={profile.avatar} alt={profile.name} fill sizes="96px" quality={90} />
                </div>
                <div>
                  <h1 className="hall-label-title">{profile.name}</h1>
                  <p className="hall-label-sub">{profile.role}</p>
                </div>
              </header>

              <dl className="hall-label-facts">
                <dt>Works in</dt>
                <dd>Data engineering, machine learning and AI, across industries</dd>
                <dt>Tech Stack</dt>
                <dd>{techStack.map((g) => g.title).join(" · ")}</dd>
                <dt>Speaks</dt>
                <dd>{spokenLanguages.map((l) => l.name).join(", ")}</dd>
                <dt>Elsewhere</dt>
                <dd>
                  <a href="https://www.linkedin.com/in/eddy-limfy/" target="_blank" rel="noopener noreferrer">LinkedIn ↗</a>
                  {" · "}
                  <Link href="/contact">Write a letter</Link>
                </dd>
              </dl>

              <div className="studio-tabs" role="tablist" aria-label="The study">
                {TABS.map(([k, label]) => (
                  <button key={k} role="tab" id={`studio-tab-${k}`} aria-selected={tab === k} aria-controls={`studio-panel-${k}`} onClick={() => pick(k)}>
                    {label}
                  </button>
                ))}
              </div>

              {tab === "story" && (
                <div role="tabpanel" id="studio-panel-story" aria-labelledby="studio-tab-story">
                  <p className="hall-label-lede">{opening}</p>
                  <div className="hall-label-text studio-prose">
                    {rest.map((p, i) => <p key={i}>{withLinks(p)}</p>)}
                  </div>
                </div>
              )}

              {tab === "tools" && (
                <div role="tabpanel" id="studio-panel-tools" aria-labelledby="studio-tab-tools">
                  <p className="hall-label-lede">The tools on the curio shelf, a tablet each, in the four trades I work in.</p>
                  {techStack.map((g) => (
                    <div key={g.title} className="studio-group">
                      <p className="hall-label-head" style={{ "--band": g.color }}>{g.title}</p>
                      <ul className="studio-tools">
                        {g.items.map((t) => (
                          <li key={t.name}>
                            <a href={t.link} target="_blank" rel="noopener noreferrer">
                              <span className="studio-icon"><Image src={t.icon} alt="" width={28} height={28} /></span>
                              {t.name}
                            </a>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}

              <p className="hall-label-credit">The Eddy Lim Centre · Study Room · 大展鴻圖</p>
            </div>
          </div>
          <div className="scroll-rod scroll-rod-bottom" aria-hidden="true"><i /><i /></div>
        </article>
      )}
    </section>
  );
}
