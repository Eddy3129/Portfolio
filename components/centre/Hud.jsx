"use client";

// What a visitor on foot sees over the world: a dot where they look (once the mouse is theirs), the prompt of the thing
// in reach, floating at the thing, and, until they have walked, how to. The rig moves the prompt (#hud-prompt).
import LookHint from "./LookHint";
import Talk from "./Talk";
import Action from "@/components/ui/Action";
import { useCentre } from "@/lib/centre/store";
import { ROOM_OF_ROUTE } from "@/lib/centre/world";

const Key = ({ children }) => <kbd className="act-key">{children}</kbd>;

export default function Hud({ pathname }) {
  const aim = useCentre((s) => s.aim);
  const locked = useCentre((s) => s.locked);
  const talk = useCentre((s) => !!(s.talk || s.tour)); // a robot has the foot of the view
  const walked = useCentre((s) => s.walked);
  const looked = useCentre((s) => s.looked);
  const free = useCentre((s) => s.world && s.onFoot);
  const room = ROOM_OF_ROUTE[pathname];
  if (!room || !free) return null;
  return (
    <div className="hud" data-locked={locked || undefined} data-walked={walked || undefined}>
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
          {!locked && looked && <p className="hud-mouse">Click to look with the mouse, or drag</p>}
          <p className="hud-touch">Tap the floor to walk</p>
        </div>
      )}
      <Talk />
      {!looked && !talk && <LookHint />}
      {locked && looked && <p className="hud-out" aria-hidden="true"><Key>Esc</Key> frees the mouse</p>}
    </div>
  );
}
