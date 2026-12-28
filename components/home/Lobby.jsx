"use client";

import { useRouter } from "next/navigation";
import Action from "@/components/ui/Action";
import { useCentre } from "@/lib/centre/store";

const ROOMS = { desk: "Reception", museum: "Museum", cinema: "Cinema", studio: "Study Room" };

// The lobby: the building in cutaway, his name under it and one way in. The rooms are the plan in the nav, and can be
// clicked in the building itself; the one pointed at is named where the role stands.
export default function Lobby() {
  const router = useRouter(), room = useCentre((s) => s.hoverRoom);
  return (
    <section className="lobby">
      <h1 className="lobby-name">Eddy Lim</h1>
      <p className="lobby-role" data-room={room ? "" : undefined}>
        <span>Forward Deployed Engineer, AI Solution Architect and Full-Stack Engineer</span>
        {Object.keys(ROOMS).map((k) => <span key={k} aria-hidden="true" data-on={k === room || undefined}>{ROOMS[k]}</span>)}
      </p>
      <Action hot="e" className="plate" onAct={() => router.push("/contact")}>Enter</Action>
    </section>
  );
}
