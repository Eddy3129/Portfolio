"use client";

// The way in, and the loading screen: a lift, going up for as long as the building is being got ready behind its doors,
// which open on reception. The needle over them comes round as that is done. Once it has stopped, the cab standing in the hall
// (components/centre/rooms/Lift.jsx) takes over from the picture, and its doors open.
// It stands in the layout, since the page changes from the lobby to reception while it is under way. The cab
// and the doors are pictures (scripts/render-lift.py) and everything that moves is moved by CSS on the compositor, so it
// runs smoothly however busy the page is. Whether there is a ride is settled before anything is painted (lib/centre/
// boards.js): html[data-ride] shows it, "open" opens the doors, and without the attribute it isn't there.
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { usePath } from "@/lib/usePath";
import { getCentre, setCentre } from "@/lib/centre/store";
import Action from "@/components/ui/Action";
import { DIAL, dialNear, dialPace } from "@/lib/centre/lift";
import { rideMusic } from "@/lib/centre/music";
import { SFX } from "@/lib/sfx";

const NEARLY = 0.85; // how much is ready when it begins to slow for its floor
const HOLD = 800; // how long Space, or a finger on the button, is held to skip it: as .ride-hold in globals.css
const LONGEST = 18000; // and nobody is kept in it longer than this

const past = () => { try { return localStorage.getItem("ride"); } catch { return null; } }; // seconds, the last time

export default function Ride() {
  const root = useRef(null), leave = useRef(null), hold = useRef(null), [held, setHeld] = useState(false), router = useRouter();
  const [here, setHere] = useState(usePath() === "/"); // only a visit that begins in the lobby can begin with a ride
  useEffect(() => {
    const html = document.documentElement;
    if (!html.hasAttribute("data-ride") || html.dataset.ride === "open") return;
    const born = performance.now(), ride = root.current, shaft = ride.querySelector(".ride-shaft i"), timers = [], page = document.querySelectorAll("main, .nav");
    const needle = ride.querySelector(".ride-needle"), sweep = needle.getAnimations()[0], usual = Math.min(12, Math.max(3, +past() || 7));
    let v = DIAL.slow, was = born;
    const at = () => Math.min(DIAL.sweep, ((sweep?.currentTime ?? 0) / 1000) * DIAL.slow);
    let open = false, sent = false, still = false, ready = 0, holding = 0, hum = null;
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
      timers.push(setTimeout(out, skipped ? 0 : 1900), setTimeout(() => rideMusic(false), skipped ? 0 : 1200), setTimeout(gone, skipped ? 500 : 3900));
    };
    const send = () => { if (!sent && !document.querySelector(".world-error, .centre-fallback")) { sent = true; router.replace("/contact"); } };
    leave.current = () => { send(); setCentre({ rush: false }); doors(true); };
    // each time round is a landing gone by (globals.css). It slows from the top of one, and the last is where it stops
    const landing = (e) => {
      if (e.target !== shaft || open) return;
      if (e.animationName === "ride-stop") { still = true; return; }
      if (SFX.ready) SFX.play("floor");
      if (getCentre().loaded < NEARLY || ride.hasAttribute("data-stop") || !dialNear(at(), v)) return;
      ride.setAttribute("data-stop", "");
      try { localStorage.setItem("ride", ((performance.now() - born) / 1000).toFixed(1)); } catch {}
      // the needle comes to rest with the lift, from the pace it has
      const from = at(), left = DIAL.sweep - from, slope = left > 0.1 ? (v * DIAL.stop) / left : 2, turn = (d) => ({ transform: `rotate(${d - DIAL.sweep / 2}deg)` });
      needle.animate([turn(from), turn(DIAL.sweep)], { duration: DIAL.stop * 1000, easing: `cubic-bezier(0.25, ${Math.min(1, slope / 4).toFixed(3)}, 0.5, 1)`, fill: "forwards" });
    };
    ride.addEventListener("animationiteration", landing);
    ride.addEventListener("animationend", landing);
    const watch = setInterval(() => {
      const now = performance.now();
      if (!ride.hasAttribute("data-stop")) {
        v = dialPace({ at: at(), v, t: (now - born) / 1000, ready: getCentre().loaded, usual, dt: Math.min(0.5, (now - was) / 1000) });
        sweep?.updatePlaybackRate(v / DIAL.slow);
      }
      was = now;
      if (SFX.ready && !still) hum ??= SFX.loop("lift", { gain: 0.05 });
      else if (hum) hum.gain(0.0001, 0.3);
      if (document.querySelector(".world-error, .centre-fallback") || performance.now() - born > LONGEST) return leave.current();
      send();
      if (document.querySelector(".centre-canvas[data-live]")) ready ||= performance.now();
      if (still && ready && performance.now() - ready > 800) doors(false); // the hall has come up behind the picture (.centre-canvas)
    }, 100);
    return () => {
      clearInterval(watch);
      clearTimeout(holding);
      ride.removeEventListener("animationiteration", landing);
      ride.removeEventListener("animationend", landing);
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
        <div className="ride-doors" />
        <div className="ride-cab" />
        <div className="ride-glow" />
        <div className="ride-needle" />
      </div>
      <div className="ride-foot">
        <p className="ride-line">Welcome to the Eddy Lim Centre.</p>
        <div className="ride-acts">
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
