"use client";

import Link from "next/link";
import { ROOMS } from "@/lib/centre/world";
import { setCentre, useCentre } from "@/lib/centre/store";
import { SFX } from "@/lib/sfx";

const ORDER = ["cinema", "museum", "studio", "desk"];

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
          const r = ROOMS[k];
          return (
            <Link
              key={k}
              href={r.route}
              className="lobby-door"
              data-on={hover === k ? "" : undefined}
              onPointerEnter={() => {
                setCentre({ hoverRoom: k });
                SFX.play("tick");
              }}
              onPointerLeave={() => setCentre({ hoverRoom: null })}
              onFocus={() => setCentre({ hoverRoom: k })}
              onBlur={() => setCentre({ hoverRoom: null })}
              onClick={() => setCentre({ hoverRoom: null })}
            >
              <span className="lobby-door-no">0{i + 1}</span>
              <span className="lobby-door-room">{r.name}</span>
              <span className="lobby-door-page">{r.page}</span>
              <span className="lobby-door-line">{r.line}</span>
            </Link>
          );
        })}
      </nav>
    </section>
  );
}
