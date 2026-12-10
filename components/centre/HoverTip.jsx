"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { setCentre, useCentre } from "@/lib/centre/store";

// A handling notice beside the cursor: when the pointer rests on something in the building that can be touched,
// a small caption says what it does. Mouse only; touch users get the same objects with a tap.
export default function HoverTip() {
  const tip = useCentre((s) => s.tip);
  const el = useRef(null);
  const pathname = usePathname();
  // leaving a room by a link never fires the object's pointer-out: clear the notice with the route
  useEffect(() => setCentre({ tip: null }), [pathname]);
  useEffect(() => {
    const move = (e) => {
      if (e.pointerType !== "mouse" || !el.current) return;
      el.current.style.transform = `translate3d(${e.clientX + 16}px, ${e.clientY + 18}px, 0)`;
    };
    addEventListener("pointermove", move, { passive: true });
    return () => removeEventListener("pointermove", move);
  }, []);
  return (
    <div ref={el} className="hover-tip" data-on={tip ? "" : undefined} aria-hidden="true">
      <span>{tip}</span>
    </div>
  );
}
