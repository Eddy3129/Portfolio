"use client";

// The way in: a lift, going up while the building is still being put together behind its doors, which open on reception.
// It stands in the layout, since the page changes from the lobby to reception while it is under way. The cab
// and the doors are pictures (scripts/render-lift.py) and everything that moves is moved by CSS on the compositor, so it
// runs smoothly however busy the page is. Whether there is a ride is settled before anything is painted (lib/centre/
// boards.js): html[data-ride] shows it, "open" opens the doors, and without the attribute it isn't there.
import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import Action from "@/components/ui/Action";
import { rideMusic } from "@/lib/centre/music";
import { SFX } from "@/lib/sfx";

const ARRIVES = 5600; // the ride, as in globals.css
const FLOORS = [1500, 2350, 3050, 3950]; // when a landing goes by, ms
const HOLD = 800; // how long Space, or a finger on the button, is held to skip it: as .ride-hold in globals.css
const LONGEST = 16000; // and nobody is kept in it longer than this

export default function Ride() {
  const root = useRef(null), leave = useRef(null), hold = useRef(null), [quiet, setQuiet] = useState(false), [held, setHeld] = useState(false), router = useRouter();
  const [here, setHere] = useState(usePathname() === "/"); // only a visit that begins in the lobby can begin with a ride
  useEffect(() => {
    const html = document.documentElement;
    if (!html.hasAttribute("data-ride") || html.dataset.ride === "open") return;
    const born = performance.now() - (root.current.getAnimations?.({ subtree: true })[0]?.currentTime ?? 0), timers = [], page = document.querySelectorAll("main, .nav");
    let up = 0, open = false, sent = false, holding = 0, hum = null, passed = 0;
    page.forEach((e) => { e.inert = true; }); // nothing behind the doors can be reached
    rideMusic(true);
    hold.current = (on) => {
      clearTimeout(holding);
      setHeld(on);
      if (on) holding = setTimeout(() => leave.current(), HOLD);
    };
    // nor by its keys: Space is the lift's own, and only Tab and Enter go through
    const keys = (e) => {
      if (open) return;
      if (e.code === "Space") {
        e.preventDefault(); // or it would press the button it is on
        if (!e.repeat) hold.current(e.type === "keydown");
      }
      if (e.type === "keydown" && !["Tab", "Enter"].includes(e.key)) e.stopImmediatePropagation();
    };
    const letGo = () => hold.current(false);
    addEventListener("keydown", keys, true);
    addEventListener("keyup", keys, true);
    addEventListener("blur", letGo);
    const out = () => dispatchEvent(new Event("centre:out"));
    const gone = () => { html.removeAttribute("data-ride"); page.forEach((e) => { e.inert = false; }); setHere(false); };
    const doors = (skipped) => {
      if (open) return;
      open = true;
      clearTimeout(holding);
      try { sessionStorage.setItem("been", "1"); } catch {}
      clearInterval(watch);
      hum?.stop(0.3);
      if (SFX.ready && !skipped) { SFX.play("ding"); timers.push(setTimeout(() => SFX.play("doors"), 350)); }
      html.dataset.ride = skipped ? "skip" : "open";
      timers.push(setTimeout(out, skipped ? 0 : 900), setTimeout(() => rideMusic(false), skipped ? 0 : 1200), setTimeout(gone, skipped ? 500 : 3300));
    };
    const send = () => { if (!sent && !document.querySelector(".world-error, .centre-fallback")) { sent = true; router.replace("/contact"); } };
    leave.current = () => { send(); doors(true); };
    const watch = setInterval(() => {
      const now = performance.now(), t = now - born;
      setQuiet(SFX.on && !SFX.ready);
      if (SFX.ready && t < ARRIVES - 500) hum ??= SFX.loop("lift", { gain: 0.05 });
      else if (hum) hum.gain(0.0001, 0.3);
      while (passed < FLOORS.length && t > FLOORS[passed]) if (++passed && SFX.ready) SFX.play("floor");
      if (document.querySelector(".world-error, .centre-fallback") || t > LONGEST) return doors(true);
      send();
      if (document.querySelector(".centre-canvas[data-live]")) up ||= now;
      // a moment more once it stands: it is still being welded together, which holds the page up
      if (up && now - up > 1300 && t > ARRIVES + 500) doors(false);
    }, 100);
    return () => {
      clearInterval(watch);
      clearTimeout(holding);
      removeEventListener("keydown", keys, true);
      removeEventListener("keyup", keys, true);
      removeEventListener("blur", letGo);
      timers.forEach(clearTimeout);
      hum?.stop(0.1);
      rideMusic(false);
      if (open) { out(); gone(); }
      else page.forEach((e) => { e.inert = false; });
    };
  }, [router]);
  if (!here) return null;
  return (
    <section ref={root} className="ride" aria-label="Arriving">
      <div className="ride-stage" aria-hidden="true">
        <div className="ride-shaft"><i /></div>
        <div className="ride-doors"><i /><i /></div>
        <div className="ride-cab" />
        <div className="ride-glow" />
        <div className="ride-needle" />
      </div>
      <div className="ride-foot">
        <p className="ride-line"><span>Welcome to the Eddy Lim Centre.</span><span>From a messy problem to AI in production.</span></p>
        <div className="ride-acts">
          {quiet && <Action cap="Click" onAct={() => {}}>Turn on the music</Action>}
          {/* a click with no pointer behind it is Enter, or a screen reader: that skips at once */}
          <Action
            cap="Space"
            className="ride-hold"
            data-down={held || undefined}
            onAct={(e) => { if (!e.detail) leave.current?.(); }}
            onPointerDown={(e) => { if (!e.button) hold.current?.(true); }}
            onPointerUp={() => hold.current?.(false)}
            onPointerLeave={() => hold.current?.(false)}
            onPointerCancel={() => hold.current?.(false)}
            onContextMenu={(e) => e.preventDefault()}
          >
            Hold to skip
          </Action>
        </div>
      </div>
    </section>
  );
}
