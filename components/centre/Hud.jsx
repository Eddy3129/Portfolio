"use client";

// What a visitor on foot sees over the world: a dot where they look (once the mouse is theirs), the prompt of the thing
// in reach, floating at the thing, and, until they have walked, how to. The rig moves the prompt (#hud-prompt).
import LookHint from "./LookHint";
import Talk from "./Talk";
import Stroll from "./Stroll";
import Action from "@/components/ui/Action";
import { useCentre } from "@/lib/centre/store";
import { freeMouse } from "@/lib/centre/useOnFoot";
import { ROOM_OF_ROUTE } from "@/lib/centre/world";

const Key = ({ children }) => <kbd className="act-key">{children}</kbd>;

export default function Hud({ pathname }) {
  const aim = useCentre((s) => s.aim);
  useCentre((s) => s.hush || s.stopped); // a player's prompt says what pressing it will do now
  const cursor = useCentre((s) => s.cursor);
  const locked = useCentre((s) => s.locked);
  const talk = useCentre((s) => !!(s.talk || s.tour)); // a robot has the foot of the view
  const walked = useCentre((s) => s.walked);
  const looked = useCentre((s) => s.looked);
  const stroll = useCentre((s) => s.stroll);
  const free = useCentre((s) => s.world && s.onFoot);
  const room = ROOM_OF_ROUTE[pathname];
  if (!room || !free) return null;
  return (
    <div className="hud" data-locked={locked || undefined} data-walked={walked || undefined} data-stroll={stroll || undefined}>
      {locked && <span className="hud-dot" data-on={aim ? "" : undefined} aria-hidden="true" />}
      <div id="hud-prompt" className="hud-prompt">
        {aim && !talk && <Action key={aim.id} main hot="e" onAct={() => aim.act()}>{typeof aim.label === "function" ? aim.label() : aim.label}</Action>}
      </div>
      {!talk && !(walked && locked) && (
        <div className="hud-how" aria-hidden="true">
          {!walked && (
            <p>
              <span className="hud-wasd"><Key>W</Key><Key>A</Key><Key>S</Key><Key>D</Key></span> Move <Key>Shift</Key> Run
            </p>
          )}
          <p className="hud-touch">Tap the floor to walk</p>
        </div>
      )}
      <Talk />
      <Stroll busy={talk} />
      {!looked && !talk && <LookHint />}
      {/* the way between looking round with the mouse and clicking with it; the key is read with the others (useOnFoot.js) */}
      {looked && !talk && <Action cap="Q" className="hud-free" aria-pressed={cursor} onAct={freeMouse}>{cursor ? "Look with the mouse" : "Free the mouse"}</Action>}
    </div>
  );
}
