"use client";

// The way in, the first time: a lift, going up while the building is still being put together behind its doors. The cab
// and the doors are pictures (scripts/render-lift.py) and everything that moves is moved by CSS on the compositor, so it
// runs smoothly however busy the page is. Whether there is a ride is settled before anything is painted (lib/centre/
// boards.js): html[data-ride] shows it, "open" opens the doors, and without the attribute it isn't there.
import { useEffect, useRef, useState } from "react";
import Action from "@/components/ui/Action";
import { rideMusic } from "@/lib/centre/music";
import { SFX } from "@/lib/sfx";

const ARRIVES = 5600; // the ride, as in globals.css
const FLOORS = [1500, 2350, 3050, 3950]; // when a landing goes by, ms
const LONGEST = 16000; // and nobody is kept in it longer than this

export default function Ride() {
  const root = useRef(null), leave = useRef(null), [quiet, setQuiet] = useState(false);
  useEffect(() => {
    const html = document.documentElement;
    if (!html.hasAttribute("data-ride") || html.dataset.ride === "open") return;
    const born = performance.now() - (root.current.getAnimations?.({ subtree: true })[0]?.currentTime ?? 0), timers = [], page = document.querySelectorAll(".lobby, .nav");
    let up = 0, open = false, hum = null, passed = 0;
    page.forEach((e) => { e.inert = true; }); // nothing behind the doors can be reached
    rideMusic(true);
    const out = () => dispatchEvent(new Event("centre:out"));
    const gone = () => { html.removeAttribute("data-ride"); page.forEach((e) => { e.inert = false; }); };
    const doors = (skipped) => {
      if (open) return;
      open = true;
      try { localStorage.setItem("been", "1"); } catch {}
      clearInterval(watch);
      hum?.stop(0.3);
      if (SFX.ready && !skipped) { SFX.play("ding"); timers.push(setTimeout(() => SFX.play("doors"), 350)); }
      html.dataset.ride = skipped ? "skip" : "open";
      timers.push(setTimeout(out, skipped ? 0 : 900), setTimeout(() => rideMusic(false), skipped ? 0 : 1200), setTimeout(gone, skipped ? 500 : 3300));
    };
    leave.current = () => doors(true);
    const watch = setInterval(() => {
      const now = performance.now(), t = now - born;
      setQuiet(SFX.on && !SFX.ready);
      if (SFX.ready && t < ARRIVES - 500) hum ??= SFX.loop("lift", { gain: 0.05 });
      else if (hum) hum.gain(0.0001, 0.3);
      while (passed < FLOORS.length && t > FLOORS[passed]) if (++passed && SFX.ready) SFX.play("floor");
      if (document.querySelector(".world-error, .centre-fallback") || t > LONGEST) return doors(true);
      if (document.querySelector(".centre-canvas[data-live]")) up ||= now;
      // a moment more once it stands: it is still being welded together, which holds the page up
      if (up && now - up > 1300 && t > ARRIVES + 500) doors(false);
    }, 100);
    return () => {
      clearInterval(watch);
      timers.forEach(clearTimeout);
      hum?.stop(0.1);
      rideMusic(false);
      if (open) { out(); gone(); }
      else page.forEach((e) => { e.inert = false; });
    };
  }, []);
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
          <Action hot="Escape" cap="Esc" onAct={() => leave.current?.()}>Skip</Action>
        </div>
      </div>
    </section>
  );
}
