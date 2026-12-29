"use client";

import { useEffect, useSyncExternalStore } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { usePath } from "@/lib/usePath";
import WorldBoundary from "./WorldBoundary";
import Hud from "./Hud";
import Vinyl from "./Vinyl";
import { ROOM_OF_ROUTE } from "@/lib/centre/world";
import { setCentre, useCentre } from "@/lib/centre/store";
import { useSettings } from "@/lib/settings";

// Signs, boards and labels are painted once, so the faces they are set in must be here first: a face that came late would
// leave them in the browser's own for good. Fetched along with the building; a very slow one is not waited for
const faces = () => {
  const css = getComputedStyle(document.documentElement), of = (n) => css.getPropertyValue(`--font-${n}`).trim();
  const all = [`400 20px ${of("display")}`, `italic 400 20px ${of("display")}`, `400 20px ${of("ui")}`, `400 20px ${of("sans")}`, `400 20px ${of("mono")}`, '400 20px "House Brush"', '400 20px "House Boku"', '400 20px "House Kai"', '600 20px "House Song"'];
  return Promise.race([Promise.allSettled(all.map((f) => document.fonts.load(f))), new Promise((ok) => setTimeout(ok, 6000))]);
};
const CentreCanvas = dynamic(() => Promise.all([import("./CentreCanvas"), faces()]).then(([m]) => m), { ssr: false });

function webglOK() {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}

const noop = () => () => {};
let gl = null;
// ?flat skips the 3D world (a manual fallback, and handy for testing the HTML alone)
const canRender = () => (gl ??= webglOK() && !new URLSearchParams(location.search).has("flat"));
const motion = () => matchMedia("(prefers-reduced-motion: reduce)");
const prefersReduced = () => motion().matches;
const onMotionChange = (fn) => {
  const mq = motion();
  mq.addEventListener("change", fn);
  return () => mq.removeEventListener("change", fn);
};

// until the room can be shown: how far along it is
function Wait() {
  const loaded = useCentre((s) => s.loaded);
  return (
    <div className="world-wait">
      <p role="status">Turning on the lights…</p>
      <i aria-hidden="true"><i style={{ transform: `scaleX(${loaded})` }} /></i>
    </div>
  );
}

// The persistent building behind every page. Pages render their HTML on top; the route picks the camera shot.
export default function Centre({ projects = [] }) {
  const route = usePath();
  const router = useRouter();
  const ok = useSyncExternalStore(noop, canRender, () => false);
  const calm = useSettings().calm, reduced = useSyncExternalStore(onMotionChange, prefersReduced, () => false) || calm;

  // rooms clicked in the 3D lobby navigate like links
  useEffect(() => {
    const go = (e) => router.push(e.detail);
    window.addEventListener("centre:navigate", go);
    return () => window.removeEventListener("centre:navigate", go);
  }, [router]);

  useEffect(() => setCentre({ coming: ok }), [ok]);

  // in the lift the building is already seen from reception, though the page may still be on its way (components/home/Ride.jsx)
  const pathname = ok && route === "/" && document.documentElement.dataset.ride === "" ? "/contact" : route;

  if (!ok) return <div className="centre-fallback" aria-hidden="true" />;
  return (
    <>
    <WorldBoundary>
      <CentreCanvas pathname={pathname} reduced={reduced} projects={projects} />
    </WorldBoundary>
    {ROOM_OF_ROUTE[pathname] && <Wait />}
    <Hud pathname={pathname} />
    {ROOM_OF_ROUTE[pathname] !== "cinema" && <Vinyl />} {/* no music over the narrator (lib/centre/music.js) */}
    </>
  );
}
