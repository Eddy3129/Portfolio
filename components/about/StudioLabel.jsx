"use client";

// The about page is the drafting studio: the room is in the 3D world behind, and this is its printed label, set
// like the museum's (paper, inset frame, a tombstone of facts). Its three tabs are the three things the studio
// holds, and each one turns the camera to its part of the room: the whole studio (the story), the tool pegboard
// (the toolkit), the globe (the languages).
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
  // arrive at the whole studio, and leave it that way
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
    <section className="studio" aria-label="About Eddy Lim, in the drafting studio">
      <article className="hall-label studio-label">
        <div className="hall-label-sheet">
          <p className="hall-label-no">The Eddy Lim Centre · Drafting studio</p>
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

          <div className="studio-tabs" role="tablist" aria-label="The studio">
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
              <p className="hall-label-lede">The tools on the pegboard, in the four trades I work in.</p>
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
              <p className="hall-label-lede">Four languages, pinned on the globe by the window.</p>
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

          <p className="hall-label-credit">The Eddy Lim Centre · Drafting studio</p>
        </div>
      </article>
    </section>
  );
}
