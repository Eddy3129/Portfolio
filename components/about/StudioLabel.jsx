"use client";

// The about page is the scholar's study (書房): the room is in the 3D world behind, and this is its printed label,
// set like the museum's (paper, inset frame, a tombstone of facts). Its three tabs are the three things the study
// holds, and each one turns the camera to its part of the room: the painting table and the tea set (the story),
// the curio shelf (the toolkit), the armillary sphere (the languages).
import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { aboutData } from "./aboutData";
import { setCentre, useCentre } from "@/lib/centre/store";
import { SFX } from "@/lib/sfx";

const TABS = [
  ["story", "Story"],
  ["tools", "Toolkit"],
  ["languages", "Languages"],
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

export default function StudioLabel() {
  const { profile, techStack, spokenLanguages } = aboutData;
  const tab = useCentre((s) => s.studio);
  // arrive in the room with everything rolled up, and leave it that way
  useEffect(() => {
    setCentre({ studio: "room" });
    return () => setCentre({ studio: "room" });
  }, []);
  const pick = (k) => {
    if (k === tab) return;
    SFX.play("tick");
    setCentre({ studio: k });
  };
  // Esc rolls the scroll back up
  useEffect(() => {
    if (tab === "room") return;
    const key = (e) => e.key === "Escape" && pick("room");
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  });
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
  const rect = useCentre((s) => s.screenRect);
  const scrollOpen = useCentre((s) => s.scrollOpen);
  const onDesk = tab === "story" && wide;
  const open = tab !== "room" && !onDesk;
  const [opening, ...rest] = profile.bio.split(/\n\s*\n/);

  return (
    <section className="studio" aria-label="About Eddy Lim, in the scholar’s study">
      {/* in the room, only a bar: the story is the scroll on the desk, rolled up until the visitor opens it */}
      {/* the story, laid out on the unrolled hand scroll: the rig pins this box onto the paper's text field
          (CSS matrix3d) every frame; it reads from the left, as the scroll opened */}
      {onDesk && rect && scrollOpen && (
        <div className="desk-quad" data-screen-quad style={{ width: rect.width, height: rect.height }}>
          {/* the wheel reads on: down moves rightward along the scroll, the way it unrolled */}
          <div className="desk-text" style={{ fontSize: Math.max(12, Math.min(19, rect.height / 21)) }} onWheel={(e) => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) e.currentTarget.scrollLeft += e.deltaY; }}>
            {/* the portrait, mounted on the paper like a small inset painting, before the words */}
            <figure className="desk-portrait" style={{ "--i": 0 }}>
              <Image src={profile.avatar} alt={profile.name} width={240} height={240} quality={90} />
              <figcaption>{profile.name}</figcaption>
            </figure>
            <p className="desk-lede" style={{ "--i": 0.5 }}>{opening}</p>
            {rest.map((p, i) => <p key={i} style={{ "--i": i + 1 }}>{withLinks(p)}</p>)}
          </div>
        </div>
      )}
      {onDesk && (
        <nav className="studio-bar" aria-label="The story">
          <button className="studio-bar-read" onClick={() => pick("room")}>Roll it up</button>
          <span className="hall-tip" aria-hidden="true">Scroll to read on · Esc to roll up</span>
        </nav>
      )}
      {/* in the room the study is explored by clicking it: the desk opens the story, the shelf the toolkit, the
          sphere the languages; a quiet hint says so, and real buttons stay for keyboards and screen readers */}
      {!open && !onDesk && (
        <>
          {/* the shelf and the sphere stand off to the sides, out of this view, so they're named here as quiet links */}
          <nav className="studio-hint" aria-label="The study">
            <button className="sr-only" onClick={() => pick("story")}>Read my story</button>
            <span aria-hidden="true">Click the desk to read my story</span>
            <span className="studio-hint-sep" aria-hidden="true">·</span>
            <button onClick={() => pick("tools")}>Toolkit</button>
            <button onClick={() => pick("languages")}>Languages</button>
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
              <p className="hall-label-no">The Eddy Lim Centre · Scholar’s study · 書房</p>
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
                <dt>Toolkit</dt>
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

              {tab === "languages" && (
                <div role="tabpanel" id="studio-panel-languages" aria-labelledby="studio-tab-languages">
                  <p className="hall-label-lede">Four languages, pinned on the globe inside the armillary sphere by the window.</p>
                  <ul className="studio-langs">
                    {spokenLanguages.map((l) => (
                      <li key={l.name}>
                        <Image src={l.icon} alt="" width={36} height={36} />
                        <span>{l.name}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <p className="hall-label-credit">The Eddy Lim Centre · Scholar’s study · 大展宏圖</p>
            </div>
          </div>
          <div className="scroll-rod scroll-rod-bottom" aria-hidden="true"><i /><i /></div>
        </article>
      )}
    </section>
  );
}
