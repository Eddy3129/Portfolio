"use client";

import Link from "next/link";
import { ROOMS } from "@/lib/centre/world";
import { setCentre, useCentre } from "@/lib/centre/store";
import { FilmSlateIcon, CubeIcon, BookOpenTextIcon, PenNibIcon, ArrowRightIcon } from "../PhosphorIcons";

const ORDER = ["cinema", "museum", "studio", "desk"];
// each door's sign: a reel for the cinema, a case for the museum, an open book for the study, a nib for the desk
const SIGN = { cinema: FilmSlateIcon, museum: CubeIcon, studio: BookOpenTextIcon, desk: PenNibIcon };

// The lobby: the building in cutaway behind, Eddy's name and role in front, and the four rooms as doors.
// Hovering a door lights its room in 3D; hovering a room in 3D lights its door.
export default function Lobby() {
  const hover = useCentre((s) => s.hoverRoom);
  return (
    <section className="lobby">
      <header className="lobby-intro">
        <p className="lobby-kicker">The Eddy Lim Centre</p>
        <h1 className="lobby-name">Eddy Lim</h1>
        <p className="lobby-role">
          AI solutions architect <span>·</span> forward deployed engineer
        </p>
        <p className="lobby-lede">
          I take businesses from a messy problem to AI in production: discovery, data, agents, platform and cloud.
          Walk in. The cinema plays my life so far; the museum holds what I have built.
        </p>
      </header>
      <nav className="lobby-doors" aria-label="Rooms">
        {ORDER.map((k, i) => {
          const r = ROOMS[k], Sign = SIGN[k];
          return (
            <Link
              key={k}
              href={r.route}
              className="lobby-door"
              data-on={hover === k ? "" : undefined}
              onPointerEnter={() => setCentre({ hoverRoom: k })}
              onPointerLeave={() => setCentre({ hoverRoom: null })}
              onFocus={() => setCentre({ hoverRoom: k })}
              onBlur={() => setCentre({ hoverRoom: null })}
              onClick={() => setCentre({ hoverRoom: null })}
            >
              <span className="lobby-door-transom" aria-hidden="true" />
              <span className="lobby-door-head">
                <span className="lobby-door-no">0{i + 1}</span>
                <span className="lobby-door-sign" aria-hidden="true"><Sign size={18} weight="duotone" /></span>
              </span>
              <span className="lobby-door-room">{r.name}</span>
              <span className="lobby-door-page">
                {r.page}
                <ArrowRightIcon className="lobby-door-go" size={18} weight="bold" aria-hidden="true" />
              </span>
              <span className="lobby-door-line">{r.line}</span>
            </Link>
          );
        })}
      </nav>
    </section>
  );
}
