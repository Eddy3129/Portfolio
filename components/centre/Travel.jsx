"use client";

import { useEffect, useLayoutEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { ROOMS, ROOM_OF_ROUTE, walkRoute } from "@/lib/centre/world";
import { getCentre, setCentre, useCentre } from "@/lib/centre/store";
import { SFX } from "@/lib/sfx";

// Going from one room to another is one move, in three beats, the way a film cuts between scenes:
//   leave: the page you were on lifts away (the view transition) and letterbox bars close in;
//   travel: the camera cranes or walks across, and the room you are going to is announced, like a title card;
//   land: once the camera is at rest, the bars open, the card lifts away, the room's chord sounds, and only then
//   does the new page's own text and controls come in (they are held back while the camera is moving, so they
//   never sit over a view that is still on its way).
const ORDER = { cinema: "01", museum: "02", studio: "03", desk: "04" };
const LOBBY = { name: "The Lobby", page: "Home", line: "The Eddy Lim Centre" };
const roomOf = (path) => ROOM_OF_ROUTE[path] ?? "lobby";
const ALWAYS = 7000; // never hold the page back longer than this, whatever the camera does
// ?travel plays the travel even with no 3D world (with ?flat), holding for the full ALWAYS: a diagnostic for the card
const FORCE = typeof location !== "undefined" && new URLSearchParams(location.search).has("travel");

export default function Travel() {
  const pathname = usePathname();
  const prev = useRef(null);
  const travel = useCentre((s) => s.travel);

  // before the new page paints (and before the view transition takes its picture of it): hold it back
  useLayoutEffect(() => {
    const from = prev.current;
    prev.current = pathname;
    if (from === null || roomOf(from) === roomOf(pathname)) return;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!FORCE && (reduced || !document.querySelector(".centre-canvas"))) return; // no 3D move to wait for
    document.documentElement.dataset.travel = "";
    // on foot through a door (the rig walks between rooms that join) the view is the event, so the card is only a
    // caption in the lower third; a crane over the building gets the full title
    const a = roomOf(from), b = roomOf(pathname), kind = a !== "lobby" && walkRoute(a, b) ? "walk" : "fly";
    setCentre({ travel: { room: b, kind, n: (getCentre().travel?.n ?? 0) + 1, phase: "go" } });
  }, [pathname]);

  // landing: let the page in, sound the room, and clear the card once it has lifted away
  useEffect(() => {
    if (!travel) return;
    if (travel.phase === "go") {
      const t = setTimeout(() => setCentre({ travel: { ...getCentre().travel, phase: "land" } }), ALWAYS);
      return () => clearTimeout(t);
    }
    delete document.documentElement.dataset.travel;
    SFX.play("arrive", { room: travel.room });
    const t = setTimeout(() => getCentre().travel?.n === travel.n && setCentre({ travel: null }), 1100);
    return () => clearTimeout(t);
  }, [travel]);

  if (!travel) return null;
  const room = travel.room === "lobby" ? LOBBY : ROOMS[travel.room];
  const name = travel.room === "lobby" ? room.name : `The ${room.name}`;
  return (
    <div className="travel" data-phase={travel.phase} data-kind={travel.kind} key={travel.n}>
      <div className="travel-bar travel-bar-top" aria-hidden="true" />
      <div className="travel-bar travel-bar-bottom" aria-hidden="true" />
      <div className="travel-card" role="status">
        <p className="travel-kicker" aria-hidden="true">
          <span className="travel-num">{ORDER[travel.room] ?? "00"}</span>
          <span className="travel-rule" />
          <span>{room.page}</span>
        </p>
        <h2 className="travel-name" aria-label={`Entering ${name}`}>
          {[...name].map((ch, i) => (
            <span key={i} style={{ "--i": i }} aria-hidden="true">{ch === " " ? " " : ch}</span>
          ))}
        </h2>
        <p className="travel-line" aria-hidden="true">{room.line}</p>
      </div>
    </div>
  );
}
