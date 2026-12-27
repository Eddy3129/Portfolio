"use client";

// How to look round, shown rather than told: the robot's head turns by itself until you turn yours, then it follows you,
// and once you have the way of it, it goes. The head is a sheet of renders (scripts/render-head.py).
import { useEffect, useRef, useState } from "react";
import { feet } from "@/lib/centre/useOnFoot";
import { setCentre, useCentre } from "@/lib/centre/store";

const YAWS = 17, TILTS = 3, ENOUGH = 1.5; // radians of looking round, all told
const clamp = (v) => Math.min(1, Math.max(-1, v));

export default function LookHint() {
  const locked = useCentre((s) => s.locked);
  const face = useRef(null), bar = useRef(null);
  const [done, setDone] = useState(false);
  useEffect(() => {
    let raf, was = performance.now(), from = null, yaw = 0, tilt = 0, turned = 0, still = 9, over = 0;
    const tick = (now) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - was) / 1000), s = feet.state();
      was = now;
      if (!s.ready) return;
      const dy = from ? s.tYaw - from[0] : 0, dp = from ? s.tPitch - from[1] : 0;
      from = [s.tYaw, s.tPitch];
      // only the visitor's own looking counts, not a view that was cut to
      if (Math.abs(dy) < 1 && s.looked) {
        if (Math.abs(dy) + Math.abs(dp) > 1e-4) still = 0;
        turned += Math.abs(dy) + Math.abs(dp);
        yaw = clamp(yaw - dy * 1.4);
        tilt = clamp(tilt + dp * 2);
      }
      still += dt;
      const show = still > 1.6, t = now / 1000, ease = 1 - Math.exp(-dt / (show ? 0.35 : 0.6));
      // by itself: a look to one side, a look to the other, a glance up
      yaw += ((show ? Math.sin(t * 1.5) * 0.85 : 0) - yaw) * ease;
      tilt += ((show ? Math.max(0, Math.sin(t * 0.75)) ** 6 * 0.9 : 0) - tilt) * ease;
      const c = Math.round(((yaw + 1) / 2) * (YAWS - 1)), r = Math.round(((1 - tilt) / 2) * (TILTS - 1));
      if (face.current) face.current.style.backgroundPosition = `${(c / (YAWS - 1)) * 100}% ${(r / (TILTS - 1)) * 100}%`;
      if (bar.current) bar.current.style.transform = `scaleX(${Math.min(1, turned / ENOUGH)})`;
      if (turned >= ENOUGH) {
        if (!over) setDone(true);
        if ((over += dt) > 1.4) { cancelAnimationFrame(raf); setCentre({ looked: true }); }
      }
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  return (
    <div className="look" data-done={done || undefined}>
      <span ref={face} className="look-face" aria-hidden="true" />
      <p>
        <b>{done ? "That’s it" : "Turn your head"}</b>
        <span className="look-mouse">{done ? "Look anywhere, any time" : locked ? "Move the mouse" : "Click, then move the mouse. Or drag"}</span>
        <span className="look-touch">{done ? "Look anywhere, any time" : "Drag anywhere on the room"}</span>
      </p>
      <i aria-hidden="true"><i ref={bar} /></i>
    </div>
  );
}
