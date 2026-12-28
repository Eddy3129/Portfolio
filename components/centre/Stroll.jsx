"use client";

// For fingers, what Q and WASD are for a keyboard: one button puts the room's menus away and gives a stick to walk with,
// while a drag anywhere else looks round. Pressed again, the menus come back.
import { useEffect, useRef } from "react";
import { feet } from "@/lib/centre/useOnFoot";
import { setCentre, useCentre } from "@/lib/centre/store";

const REACH = 40; // px the stick travels

function Stick() {
  const knob = useRef(null), from = useRef(null);
  const to = (x, y) => {
    const d = Math.hypot(x, y), k = d > REACH ? REACH / d : 1;
    knob.current.style.transform = d ? `translate(${x * k}px, ${y * k}px)` : "";
    // the first little way is slack, so a resting thumb doesn't wander
    const on = d * k < 6 ? 0 : 1 / REACH;
    feet.push(x * k * on, -y * k * on);
  };
  const end = () => { from.current = null; to(0, 0); };
  useEffect(() => () => feet.push(0, 0), []);
  // a button, so that a thumb on it is not taken for one on the room
  return (
    <button
      type="button" className="stick" aria-label="Walk: push the way you want to go" tabIndex={-1}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        const r = e.currentTarget.getBoundingClientRect();
        from.current = [r.left + r.width / 2, r.top + r.height / 2];
        to(e.clientX - from.current[0], e.clientY - from.current[1]);
      }}
      onPointerMove={(e) => from.current && to(e.clientX - from.current[0], e.clientY - from.current[1])}
      onPointerUp={end} onPointerCancel={end} onLostPointerCapture={end} onContextMenu={(e) => e.preventDefault()}
    >
      <i ref={knob} />
    </button>
  );
}

export default function Stroll({ busy }) {
  const on = useCentre((s) => s.stroll);
  return (
    <div className="stroll">
      <button type="button" className="stroll-key" aria-pressed={on} onClick={() => setCentre({ stroll: !on, ...(!on && { talk: null }) })}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          {on ? <path d="M5 7.5h14M5 12h14M5 16.5h14" /> : <><circle cx="13" cy="4.6" r="1.9" /><path d="m7.5 12 2-3.6 3.6-1.2 2.4 3.6 2.7 1.2M12.6 8.4l-1.3 5.4 3.2 2.6 1 4.6M11.2 13.8 10 17.4 7 21" /></>}
        </svg>
        <span>{on ? "Menu" : "Walk"}</span>
      </button>
      {on && !busy && <Stick />}
    </div>
  );
}
