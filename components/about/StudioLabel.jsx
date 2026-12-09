"use client";

// The about page is the scholar's study (書房): the room is in the 3D world behind, and this is its printed label,
// set like the museum's (paper, inset frame, a tombstone of facts). Its three tabs are the three things the study
// holds, and each one turns the camera to its part of the room: the painting table and the tea set (the story),
// the curio shelf (the toolkit), the armillary sphere (the languages).
import { useEffect } from "react";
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
  // arrive at the painting table, and leave it that way
  useEffect(() => {
    setCentre({ studio: "story" });
    return () => setCentre({ studio: "story" });
  }, []);
  const pick = (k) => {
    if (k === tab) return;
    SFX.play("tick");
    setCentre({ studio: k });
  };
  const [opening, ...rest] = profile.bio.split(/\n\s*\n/);

  return (
    <section className="studio" aria-label="About Eddy Lim, in the scholar’s study">
      {/* a hanging scroll (立軸): top rod on its cord, brocade mount with the two silk streamers, the rice-paper
          panel with the text, bottom roller with ivory knobs; it unrolls downward as the page opens */}
      <article className="scroll">
        <div className="scroll-rod scroll-rod-top" aria-hidden="true"><i /><i /></div>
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
    </section>
  );
}
