"use client";

import Link from "next/link";
import { setCentre } from "@/lib/centre/store";
import { briefOf, hang } from "@/lib/centre/briefs";
import { SFX } from "@/lib/sfx";

const light = (k) => ({
  onPointerEnter: () => { setCentre({ hoverRoom: k }); SFX.play("tick"); },
  onPointerLeave: () => setCentre({ hoverRoom: null }),
  onFocus: () => setCentre({ hoverRoom: k }),
  onBlur: () => setCentre({ hoverRoom: null }),
});

// The lobby: the building in cutaway behind; in front, who Eddy is, then proof: three works and what came of each.
// The rooms themselves are the plan in the nav. A work's card leads straight to its plinth in the museum.
export default function Lobby({ projects = [] }) {
  const leads = hang(projects)
    .map((p, index) => ({ index, ...briefOf(p.title) }))
    .filter((b) => b.lead)
    .sort((a, b) => a.lead - b.lead);
  return (
    <section className="lobby">
      <header className="lobby-intro">
        <p className="lobby-kicker">The Eddy Lim Centre</p>
        <h1 className="lobby-name">Eddy Lim</h1>
        <p className="lobby-role">
          <span>AI solutions architect</span> <span>Forward deployed engineer</span>
        </p>
        <p className="lobby-lede">
          I take businesses from a messy problem to AI in production: discovery, data, agents, platform and cloud.
        </p>
        <p className="lobby-acts">
          <Link href="/contact" className="lobby-act lobby-act-main" {...light("desk")} onClick={() => setCentre({ hoverRoom: null })}>Contact me</Link>
          <Link href="/experience" className="lobby-act" {...light("cinema")} onClick={() => setCentre({ hoverRoom: null })}>My experience</Link>
        </p>
      </header>
      {leads.length > 0 && (
        <nav className="lobby-works" aria-label="Selected work">
          {leads.map((b) => (
            <Link
              key={b.slug}
              href={`/projects?work=${b.slug}`}
              className="lobby-work"
              {...light("museum")}
              // set before the route changes, so the walk goes to the work and not to the hall's door first
              onClick={(e) => setCentre({ hoverRoom: null, ...(!(e.metaKey || e.ctrlKey || e.shiftKey) && { exhibit: b.index }) })}
            >
              <span className="lobby-work-name">{b.title}</span>
              <span className="lobby-work-line">{b.built}</span>
              <span className="lobby-work-result">{b.result}</span>
            </Link>
          ))}
          <Link href="/projects" className="lobby-all" {...light("museum")} onClick={() => setCentre({ hoverRoom: null })}>
            All {projects.length} works, in the museum <span aria-hidden="true">→</span>
          </Link>
        </nav>
      )}
    </section>
  );
}
