"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { SFX } from "@/lib/sfx";

// Each route is a room, and each room has its own sound (see lib/sfx.js: the bed, its sources, its reverb).
const ROOM_SOUND = { "/": "overview", "/contact": "hall", "/projects": "museum", "/about": "study", "/experience": "cinema" };
const PRESSABLE = 'a[href], button, [role="button"], summary, input[type="checkbox"], input[type="radio"]';

// The building's sound: the room's ambience follows the route, and anything that can be pressed answers the
// pointer: a breath as it arrives (mouse only), a soft key-press when clicked, unless its own handler already
// made a sound, and a short rising figure when a link sets off for another room.
export default function SoundScape() {
  const pathname = usePathname();
  useEffect(() => {
    SFX.ambience(ROOM_SOUND[pathname] ?? null);
  }, [pathname]);
  useEffect(() => {
    let last = null, at = 0;
    const over = (e) => {
      if (e.pointerType !== "mouse") return;
      const el = e.target.closest?.(PRESSABLE);
      if (el === last) return;
      last = el;
      if (!el || el.disabled || el.closest("[data-sfx=off]")) return;
      const t = performance.now();
      if (t - at > 70) SFX.play("rollover");
      at = t;
    };
    const click = (e) => {
      const el = e.target.closest?.(PRESSABLE);
      if (!el || el.disabled || el.closest("[data-sfx=off]")) return;
      const t = performance.now();
      // after React's handlers have run: if one of them played a sound, leave it at that
      setTimeout(() => {
        if (SFX.lastPlay >= t - 5) return;
        const href = el.getAttribute("href");
        SFX.play(href?.startsWith("/") && href !== location.pathname ? "depart" : "press");
      }, 0);
    };
    document.addEventListener("pointerover", over);
    document.addEventListener("click", click, true);
    return () => {
      document.removeEventListener("pointerover", over);
      document.removeEventListener("click", click, true);
    };
  }, []);
  return null;
}
