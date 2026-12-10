"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import { EffectComposer, Bloom, Vignette, Noise, N8AO } from "@react-three/postprocessing";
import * as THREE from "three";
import { RectAreaLightUniformsLib } from "three/examples/jsm/lights/RectAreaLightUniformsLib.js";
import { shotFor, surfaceFor, ROOM_OF_ROUTE, SEAT_PITCH, walkRoute, walkPoints, floorAt } from "@/lib/centre/world";
import { getCentre, setCentre, useCentre } from "@/lib/centre/store";
import { SFX } from "@/lib/sfx";
import { blinkAt } from "@/lib/centre/projector-model";
import Shell from "./rooms/Shell";
import Cinema from "./rooms/Cinema";
import Museum from "./rooms/Museum";
import Studio from "./rooms/Studio";
import Desk from "./rooms/Desk";

RectAreaLightUniformsLib.init();

// ?cam=x,y,z,tx,ty,tz[,fov] pins the camera to a pose (a diagnostic, for looking closely at one thing)
const CAM = typeof location === "undefined" ? null : new URLSearchParams(location.search).get("cam")?.split(",").map(Number);
// ?slow=N plays the camera's moves N times slower (a diagnostic, for looking at a walk frame by frame)
const SLOW = (typeof location !== "undefined" && Number(new URLSearchParams(location.search).get("slow"))) || 1;
const pinned = (shot) => (CAM?.length >= 6 ? { position: CAM.slice(0, 3), target: CAM.slice(3, 6), fov: CAM[6] || 50 } : shot);

const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
// a walk sets off and slows to a stop more gently than a flight, and keeps an even pace between
// (a steady acceleration over the first 18%, an even speed, the same deceleration over the last 18%)
const walkEase = (t) => Math.min(1, Math.max(0, (t < 0.18 ? (t * t) / 0.36 : t > 0.82 ? 0.91 - ((1 - t) * (1 - t)) / 0.36 : t - 0.09) / 0.91));
const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
// a crane's move between rooms: quintic, so it leaves and settles with no jolt at either end
const glide = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * t * (t * (t * 6 - 15) + 10));
// landing: the camera is at rest on its shot; a room-to-room travel (the title card, the held-back page) ends here
const land = (extra = {}) => {
  const tr = getCentre().travel;
  setCentre({ arrived: true, ...extra, ...(tr?.phase === "go" ? { travel: { ...tr, phase: "land" } } : {}) });
};
const v3 = (a) => new THREE.Vector3(...a);
const UP = new THREE.Vector3(0, 1, 0);
const STRIDE = 0.78; // metres a step: the walk's footfalls and the slight rise and fall of the head go by it

// A CSS matrix3d that maps a w×h box onto a quad (top-left, top-right, bottom-right, bottom-left),
// the square-to-quad projective map (Heckbert), so HTML can sit on a surface seen in perspective.
function quadMatrix(w, h, [p0, p1, p2, p3]) {
  const dx1 = p1.x - p2.x, dx2 = p3.x - p2.x, dx3 = p0.x - p1.x + p2.x - p3.x;
  const dy1 = p1.y - p2.y, dy2 = p3.y - p2.y, dy3 = p0.y - p1.y + p2.y - p3.y;
  const det = dx1 * dy2 - dx2 * dy1 || 1e-9;
  const g = (dx3 * dy2 - dx2 * dy3) / det, k = (dx1 * dy3 - dx3 * dy1) / det;
  const a = p1.x - p0.x + g * p1.x, b = p3.x - p0.x + k * p3.x, c = p0.x;
  const d = p1.y - p0.y + g * p1.y, e = p3.y - p0.y + k * p3.y, f = p0.y;
  const n = (v) => v.toFixed(6);
  return `matrix3d(${n(a / w)},${n(d / w)},0,${n(g / w)},${n(b / h)},${n(e / h)},0,${n(k / h)},0,0,1,0,${n(c)},${n(f)},0,1)`;
}

// Flies the camera between route shots on a raised arc (over the cut walls), easing in and out.
// At rest it publishes the cinema screen's rectangle so the HTML can sit exactly on it.
function CameraRig({ pathname, reduced }) {
  const size = useThree((s) => s.size);
  const get = useThree((s) => s.get);
  const flight = useRef(null);
  const look = useRef(new THREE.Vector3());
  const first = useRef(true);
  const lastRect = useRef("");
  const exhibit = useCentre((s) => s.exhibit);
  const inspect = useCentre((s) => s.inspect);
  const studio = useCentre((s) => s.studio);
  const desk = useCentre((s) => s.desk);
  const lastRoom = useRef(null);
  // inspecting a work: the close-up shot is the orbit's rest; drag turns round it, the wheel or a pinch zooms
  const orbit = useRef({ on: false, look: new THREE.Vector3(), off: new THREE.Vector3(), yaw: 0, pitch: 0, zoom: 1, ty: 0, tp: 0, tz: 1 });
  // head: in the cinema the visitor can look around from the seat (mouse) or turn to the booth
  const head = useRef({ yaw: 0, pitch: 0, mx: 0, my: 0 });
  // gaze: standing anywhere else, the head turns a little toward the pointer, as a visitor's eyes would
  const gaze = useRef({ yaw: 0, pitch: 0 });

  useEffect(() => {
    const camera = get().camera;
    const aspect = size.width / size.height;
    const shot = pinned(shotFor(pathname, aspect, exhibit, inspect, studio, desk));
    const to = { p: v3(shot.position), t: v3(shot.target), fov: shot.fov };
    Object.assign(orbit.current, { on: !!shot.orbit, yaw: 0, pitch: 0, zoom: 1, ty: 0, tp: 0, tz: 1 });
    orbit.current.look.copy(to.t);
    orbit.current.off.subVectors(to.p, to.t);
    const prevRoom = lastRoom.current, sameRoom = prevRoom === ROOM_OF_ROUTE[pathname];
    lastRoom.current = ROOM_OF_ROUTE[pathname];
    // the first view of the building: an establishing shot, pushing in slowly from further out and higher up while
    // the world fades in, the way a film opens on the outside of the place before the story starts
    if (first.current && !reduced && !CAM && pathname === "/") {
      first.current = false;
      const back = to.p.clone().sub(to.t).multiplyScalar(0.32).add(v3([0, 2.5, 0]));
      const from = { p: to.p.clone().add(back), t: to.t.clone(), fov: to.fov + 5 };
      camera.position.copy(from.p);
      look.current.copy(from.t);
      camera.fov = from.fov;
      camera.lookAt(look.current);
      camera.updateProjectionMatrix();
      flight.current = { from, to, c1: from.p.clone().lerp(to.p, 1 / 3), c2: from.p.clone().lerp(to.p, 2 / 3), intro: true, t: 0, dur: 4.2 };
      setCentre({ arrived: false });
      return;
    }
    if (first.current || reduced) {
      first.current = false;
      camera.position.copy(to.p);
      look.current.copy(to.t);
      camera.fov = to.fov;
      camera.lookAt(look.current);
      camera.updateProjectionMatrix();
      flight.current = null;
      land();
      return;
    }
    const from = { p: camera.position.clone(), t: look.current.clone(), fov: camera.fov };
    const dist = from.p.distanceTo(to.p);
    gaze.current = { yaw: 0, pitch: 0 };
    head.current = { ...head.current, yaw: 0, pitch: 0 };
    // standing in one room and going to the next one along: walk there at eye height, through the doors
    const steps = sameRoom || from.p.y > 6 ? null : walkRoute(prevRoom, ROOM_OF_ROUTE[pathname]);
    if (steps) {
      const path = new THREE.CatmullRomCurve3(walkPoints(from.p.toArray(), shot.position, steps).map(v3), false, "centripetal");
      const len = path.getLength();
      flight.current = { from, to, path, len, t: 0, walked: 0, dur: Math.min(3.6, Math.max(1.6, 0.8 + len / 8)) };
      setCentre({ arrived: false, walking: true, screenRect: null, look: "screen" });
      SFX.play("whoosh", { dur: flight.current.dur, peak: 0.02 });
      return;
    }
    // between rooms not joined on foot the camera moves as a crane does: it rises out of the room (the walls sink
    // as it lifts), glides across above the building, and comes down into the next (the walls close round it). A
    // cubic path: the first handle straight above the start, the second straight above the end. Within a room it
    // dollies level, like walking.
    let c1, c2;
    if (sameRoom) {
      c1 = from.p.clone().lerp(to.p, 1 / 3);
      c2 = from.p.clone().lerp(to.p, 2 / 3);
    } else {
      // already up at the overview: glide out level and come down, rather than climbing further first
      const top = Math.max(from.p.y, to.p.y), lift = top > 12 ? top : Math.max(17, top + dist * 0.18);
      c1 = from.p.clone().lerp(to.p, 0.1).setY(lift);
      c2 = from.p.clone().lerp(to.p, 0.9).setY(lift);
    }
    flight.current = { from, to, c1, c2, cross: !sameRoom, roll: 0, t: 0, dur: sameRoom ? Math.min(1.3, 0.7 + dist / 12) : Math.min(2.6, Math.max(1.8, 1.4 + dist / 30)) };
    setCentre({ arrived: false, walking: false, screenRect: null, look: "screen" });
    if (dist > 0.5) SFX.play("whoosh", { dur: flight.current.dur, peak: sameRoom ? 0.03 : 0.06 });
    if (sameRoom && dist > 0.5) for (let i = 0; i < Math.round(flight.current.dur / 0.42); i++) setTimeout(() => SFX.play("step", { floor: floorAt(to.p.x, to.p.z) }), 80 + i * 420);
    // the route and the museum's case drive flights; size changes are handled below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, exhibit, inspect, studio, desk]);

  // the orbit's controls, live only while inspecting: drag to turn round the work, wheel or pinch to zoom
  useEffect(() => {
    if (!inspect) return;
    // the scene takes its events from the page body (the HTML sits over the canvas), so the orbit does too,
    // leaving alone any drag or wheel that starts on the page's own controls
    const el = document.body, o = orbit.current, pts = new Map();
    const onUi = (e) => e.target.closest?.("button, a, input, nav, header, aside, [role=dialog]");
    let pinch = 0;
    const down = (e) => {
      if (onUi(e)) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      document.body.style.cursor = "grabbing";
    };
    const move = (e) => {
      const p = pts.get(e.pointerId);
      if (!p) return;
      if (pts.size === 2) {
        const [a, b] = [...pts.values()];
        const d0 = Math.hypot(a.x - b.x, a.y - b.y);
        p.x = e.clientX;
        p.y = e.clientY;
        const [c, d] = [...pts.values()];
        const d1 = Math.hypot(c.x - d.x, c.y - d.y);
        if (pinch && d0) o.tz = THREE.MathUtils.clamp(o.tz * (d0 / d1), 0.4, 1.8);
        pinch = d1;
        return;
      }
      o.ty -= (e.clientX - p.x) * 0.008;
      o.tp = THREE.MathUtils.clamp(o.tp + (e.clientY - p.y) * 0.005, -0.5, 0.75);
      p.x = e.clientX;
      p.y = e.clientY;
    };
    const up = (e) => {
      pts.delete(e.pointerId);
      if (pts.size < 2) pinch = 0;
      if (!pts.size) document.body.style.cursor = "grab";
    };
    const wheel = (e) => {
      if (onUi(e)) return;
      e.preventDefault();
      o.tz = THREE.MathUtils.clamp(o.tz * Math.exp(e.deltaY * 0.0012), 0.4, 1.8);
    };
    document.body.style.cursor = "grab";
    const canvas = get().gl.domElement;
    canvas.style.touchAction = "none";
    el.addEventListener("pointerdown", down);
    addEventListener("pointermove", move);
    addEventListener("pointerup", up);
    addEventListener("pointercancel", up);
    el.addEventListener("wheel", wheel, { passive: false });
    return () => {
      el.removeEventListener("pointerdown", down);
      removeEventListener("pointermove", move);
      removeEventListener("pointerup", up);
      removeEventListener("pointercancel", up);
      el.removeEventListener("wheel", wheel);
      canvas.style.touchAction = "";
      document.body.style.cursor = "";
    };
  }, [inspect, get]);

  // a resize re-frames the current shot without a flight
  useEffect(() => {
    if (flight.current) return;
    const camera = get().camera;
    const shot = pinned(shotFor(pathname, size.width / size.height, getCentre().exhibit, getCentre().inspect, getCentre().studio, getCentre().desk));
    camera.position.set(...shot.position);
    look.current.set(...shot.target);
    camera.fov = shot.fov;
    camera.lookAt(look.current);
    camera.updateProjectionMatrix();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [size.width, size.height]);

  useEffect(() => {
    const move = (e) => {
      head.current.mx = (e.clientX / innerWidth) * 2 - 1;
      head.current.my = (e.clientY / innerHeight) * 2 - 1;
    };
    addEventListener("pointermove", move, { passive: true });
    return () => removeEventListener("pointermove", move);
  }, []);
  const quadEl = useRef(null);
  const tmp = useMemo(() => [0, 1, 2, 3].map(() => new THREE.Vector3()), []);
  const dir = useMemo(() => new THREE.Vector3(), []);
  const side = useMemo(() => new THREE.Vector3(), []);
  const ahead = useMemo(() => new THREE.Vector3(), []);

  useFrame((state, delta) => {
    const camera = state.camera, dt = Math.min(delta, 0.1) / SLOW;
    const f = flight.current;
    const inCinema = ROOM_OF_ROUTE[pathname] === "cinema";
    if (f?.path) {
      // walking: along the path at an even pace, looking ahead along it (a little down, as one does walking), and
      // in the last stretch turning onto the destination's view; the head rises and falls a little with each step
      f.t = Math.min(1, f.t + dt / f.dur);
      const u = walkEase(f.t), at = f.path.getPointAt(u);
      const walked = u * f.len, bob = Math.sin((walked / STRIDE) * Math.PI) ** 2 * 0.022 * smooth(Math.min(f.t, 1 - f.t) * 6);
      if (Math.floor(walked / STRIDE) > Math.floor(f.walked / STRIDE)) SFX.play("step", { floor: floorAt(at.x, at.z) });
      f.walked = walked;
      camera.position.set(at.x, at.y + (reduced ? 0 : bob), at.z);
      f.path.getPointAt(Math.min(1, u + 2.2 / f.len), ahead);
      dir.subVectors(ahead, at);
      dir.setY(0);
      if (dir.lengthSq() < 1e-6) dir.subVectors(f.to.t, at);
      dir.normalize().multiplyScalar(4);
      ahead.set(at.x + dir.x, at.y - 0.35, at.z + dir.z);
      look.current.lerpVectors(f.from.t, ahead, smooth(f.t / 0.2)).lerp(f.to.t, smooth((f.t - 0.6) / 0.4));
      camera.fov = f.from.fov + (f.to.fov - f.from.fov) * smooth((f.t - 0.55) / 0.45);
      camera.lookAt(look.current);
      camera.updateProjectionMatrix();
      if (f.t >= 1) {
        flight.current = null;
        camera.position.copy(f.to.p);
        look.current.copy(f.to.t);
        camera.lookAt(look.current);
        land({ walking: false });
      }
    } else if (f) {
      f.t = Math.min(1, f.t + dt / f.dur);
      const e = f.cross || f.intro ? glide(f.t) : ease(f.t), u = 1 - e;
      // the cubic Bézier: start, the two handles, end
      const b0 = u * u * u, b1 = 3 * u * u * e, b2 = 3 * u * e * e, b3 = e * e * e;
      const px = camera.position.x, pz = camera.position.z;
      camera.position.set(
        b0 * f.from.p.x + b1 * f.c1.x + b2 * f.c2.x + b3 * f.to.p.x,
        b0 * f.from.p.y + b1 * f.c1.y + b2 * f.c2.y + b3 * f.to.p.y,
        b0 * f.from.p.z + b1 * f.c1.z + b2 * f.c2.z + b3 * f.to.p.z
      );
      // the gaze: between rooms it holds on where it was while the camera lifts, pans across in the glide, and is
      // settled on the new view before the camera comes to rest, as an operator leads a move with the eyes
      const g = f.cross ? smooth((f.t - 0.12) / 0.66) : e;
      look.current.lerpVectors(f.from.t, f.to.t, g);
      // the lens opens a little at speed and closes again to land (the sense of pace without blur)
      const swell = f.cross ? Math.sin(Math.PI * e) ** 2 * 7 : 0;
      camera.fov = f.from.fov + (f.to.fov - f.from.fov) * e + swell;
      camera.lookAt(look.current);
      // and banks a touch into the sideways part of the move, as a crane arm swinging round does
      if (f.cross && !reduced) {
        side.set(1, 0, 0).applyQuaternion(camera.quaternion);
        const vx = (camera.position.x - px) / Math.max(dt, 1e-4), vz = (camera.position.z - pz) / Math.max(dt, 1e-4);
        const lateral = THREE.MathUtils.clamp((vx * side.x + vz * side.z) / 25, -1, 1);
        f.roll += (-lateral * 0.045 - f.roll) * (1 - Math.exp(-dt / 0.25));
        camera.rotateZ(f.roll * Math.sin(Math.PI * f.t));
      }
      camera.updateProjectionMatrix();
      if (f.t >= 1) {
        flight.current = null;
        camera.position.copy(f.to.p);
        camera.fov = f.to.fov;
        camera.lookAt(look.current.copy(f.to.t));
        camera.updateProjectionMatrix();
        land();
      }
    } else if (orbit.current.on && ROOM_OF_ROUTE[pathname] === "museum") {
      // inspecting: ease toward the dragged angles and zoom, and circle the work at that distance
      const o = orbit.current, k = 1 - Math.exp(-dt / 0.18);
      o.yaw += (o.ty - o.yaw) * k;
      o.pitch += (o.tp - o.pitch) * k;
      o.zoom += (o.tz - o.zoom) * k;
      const r = o.off.length() * o.zoom;
      const theta = Math.atan2(o.off.x, o.off.z) + o.yaw;
      const phi = THREE.MathUtils.clamp(Math.acos(o.off.y / o.off.length()) - o.pitch, 0.25, 1.5);
      camera.position.set(o.look.x + r * Math.sin(phi) * Math.sin(theta), o.look.y + r * Math.cos(phi), o.look.z + r * Math.sin(phi) * Math.cos(theta));
      camera.lookAt(o.look);
    } else if (inCinema && !reduced && !CAM) {
      // seated: the head eases toward the mouse (a little) or round to the booth (the "look back" button)
      const back = getCentre().look === "back", { mx, my } = head.current;
      const ty = back ? Math.PI - 0.08 - mx * 0.1 : -mx * 0.11;
      const tp = back ? 0.5 - my * 0.05 : -my * 0.045;
      const k = 1 - Math.exp(-dt / 0.45);
      const yaw = head.current.yaw + (ty - head.current.yaw) * k;
      const pitch = head.current.pitch + (tp - head.current.pitch) * k;
      head.current = { ...head.current, yaw, pitch };
      const pt = pitch + (back ? 0 : SEAT_PITCH);
      dir.set(-Math.sin(yaw) * Math.cos(pt), Math.sin(pt), -Math.cos(yaw) * Math.cos(pt));
      camera.lookAt(camera.position.x + dir.x, camera.position.y + dir.y, camera.position.z + dir.z);
    } else if (!reduced) {
      // standing: the gaze turns a little toward the pointer, round the shot's own line of sight. Not while
      // reading the desk scroll (its words are pinned flat to the view) or seated at the typewriter
      const c = getCentre(), room = ROOM_OF_ROUTE[pathname];
      const still = (room === "studio" && c.studio === "story") || (room === "desk" && c.desk !== "lobby");
      const reach = still ? 0 : room ? 1 : 0.4, { mx, my } = head.current, g = gaze.current;
      const k = 1 - Math.exp(-dt / 0.5);
      g.yaw += (-mx * 0.075 * reach - g.yaw) * k;
      g.pitch += (-my * 0.04 * reach - g.pitch) * k;
      if (Math.abs(g.yaw) > 1e-4 || Math.abs(g.pitch) > 1e-4 || reach) {
        dir.subVectors(look.current, camera.position).normalize().applyAxisAngle(UP, g.yaw);
        side.crossVectors(dir, UP).normalize();
        dir.applyAxisAngle(side, g.pitch);
        camera.lookAt(camera.position.x + dir.x, camera.position.y + dir.y, camera.position.z + dir.z);
      }
    }

    // the projected page: warp the HTML onto the screen's four projected corners
    if (!quadEl.current?.isConnected) quadEl.current = document.querySelector("[data-screen-quad]");
    const el = quadEl.current;
    const surface = surfaceFor(pathname, getCentre().studio);
    if (surface && !flight.current) {
      const corners = [[-1, 1], [1, 1], [1, -1], [-1, -1]];
      let behind = false;
      corners.forEach(([sx, sy], i) => {
        // an upright screen by its centre and size, or any flat quad by its four corners (the desk scroll)
        if (surface.corners) tmp[i].set(...surface.corners[i]).project(camera);
        else tmp[i].set(surface.cx + (sx * surface.w) / 2, surface.cy + (sy * surface.h) / 2, surface.z + 0.02).project(camera);
        if (tmp[i].z > 1 || tmp[i].z < -1) behind = true;
        tmp[i].set(((tmp[i].x + 1) / 2) * size.width, ((1 - tmp[i].y) / 2) * size.height, 0);
      });
      // the HTML is laid out once at the screen's resting size
      const w = Math.round(tmp[1].x - tmp[0].x), hgt = Math.round(tmp[3].y - tmp[0].y);
      const rest = Math.abs(head.current.yaw) < 0.02 && Math.abs(head.current.pitch) < 0.02;
      const key = `${w},${hgt}`;
      if ((rest || !getCentre().screenRect) && key !== lastRect.current) {
        lastRect.current = key;
        setCentre({ screenRect: { width: w, height: hgt } });
      }
      if (el) {
        const base = getCentre().screenRect;
        const visible = !behind && base;
        el.style.visibility = visible ? "visible" : "hidden";
        if (visible) {
          // a surface seen square-on is placed, not warped: a matrix3d with perspective makes Chrome rasterise the
          // text in slices; a translate keeps it the browser's own crisp text
          el.style.transform = surface.flat ? `translate(${tmp[0].x}px, ${tmp[0].y}px)` : quadMatrix(base.width, base.height, tmp);
          // the old projector's dark blinks reach the projected page too
          const dim = el.querySelector(".cin-dim");
          if (dim) dim.style.opacity = reduced ? "0" : (1 - blinkAt(performance.now() / 1000)).toFixed(3);
        }
      }
    } else if (lastRect.current) {
      lastRect.current = "";
      if (getCentre().screenRect) setCentre({ screenRect: null });
    }
  });
  return null;
}

// mounted inside the scene's Suspense: once everything above it has loaded and two frames have drawn, the
// house lights come up (the wrapper fades in from black) and the loader goes
function Ready({ onReady }) {
  const n = useRef(0);
  useFrame(() => {
    if (n.current++ === 2) onReady();
  });
  return null;
}

function Lights() {
  return (
    <>
      <hemisphereLight args={["#c9c2b8", "#0c0a09", 0.35]} />
      <ambientLight intensity={0.08} />
      {/* a soft overhead fill for the cutaway view */}
      <directionalLight position={[18, 40, 22]} intensity={0.55} color="#fff1dd" />
    </>
  );
}

export default function CentreCanvas({ pathname, reduced, projects = [] }) {
  // the collection, hung in the order the work was made
  const collection = useMemo(() => [...projects].sort((a, b) => new Date(a.date) - new Date(b.date)), [projects]);
  const wrap = useRef(null);
  const [ready, setReady] = useState(false);

  // the world scrolls away with the first screenful, so the HTML laid over it stays registered
  useEffect(() => {
    const el = wrap.current;
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const y = Math.min(window.scrollY, window.innerHeight);
        el.style.transform = y ? `translate3d(0,${-y}px,0)` : "";
      });
    };
    onScroll();
    addEventListener("scroll", onScroll, { passive: true });
    return () => removeEventListener("scroll", onScroll);
  }, []);

  // ?nofx renders without the post-processing pass (a diagnostic, and a lighter mode)
  const fx = useMemo(() => typeof location === "undefined" || !new URLSearchParams(location.search).has("nofx"), []);
  // ambient occlusion is the costliest pass: off on touch devices and small machines; ?ao forces it on, ?noao off
  const ao = useMemo(() => {
    if (typeof window === "undefined" || !fx) return false;
    const q = new URLSearchParams(location.search);
    if (q.has("ao")) return true;
    return !q.has("noao") && !matchMedia("(pointer: coarse)").matches && (navigator.hardwareConcurrency ?? 8) >= 4;
  }, [fx]);
  const dpr = useMemo(() => [1, Math.min(1.5, typeof window !== "undefined" ? window.devicePixelRatio : 1)], []);

  return (
    <>
    <div className="centre-loader" data-done={ready ? "" : undefined} aria-hidden="true">
      <span className="centre-loader-lamp" />
      <span>Lighting the building</span>
    </div>
    <div ref={wrap} className="centre-canvas" data-ready={ready ? "" : undefined} aria-hidden="true">
      <Canvas
        dpr={dpr}
        camera={{ position: [30, 34, 26], fov: 36, near: 0.1, far: 300 }}
        gl={{ antialias: false, powerPreference: "high-performance" }}
        eventSource={typeof document !== "undefined" ? document.body : undefined}
        eventPrefix="client"
      >
        <color attach="background" args={["#060505"]} />
        <fog attach="fog" args={["#060505", 70, 150]} />
        <Suspense fallback={null}>
          <Lights />
          <Environment resolution={128} frames={1}>
            <Lightformer form="rect" intensity={1.2} position={[0, 8, 6]} scale={[20, 4, 1]} color="#ffe2b8" />
            <Lightformer form="rect" intensity={0.6} position={[-10, 4, -6]} rotation-y={Math.PI / 2} scale={[10, 6, 1]} color="#8aa0b8" />
          </Environment>
          <Shell pathname={pathname} />
          <Cinema active={ROOM_OF_ROUTE[pathname] === "cinema"} />
          <Museum active={ROOM_OF_ROUTE[pathname] === "museum"} projects={collection} />
          {/* the study waits for its calligraphy fonts on its own, so the rest of the building isn't held back */}
          <Suspense fallback={null}>
            <Studio />
          </Suspense>
          <Desk active={ROOM_OF_ROUTE[pathname] === "desk"} reduced={reduced} />
          <CameraRig pathname={pathname} reduced={reduced} />
          <Ready onReady={() => setReady(true)} />
          {fx && <EffectComposer multisampling={4}>
            {/* ambient occlusion: the contact darkening where a foot meets the floor, a vitrine sits on its plinth
                or a shelf meets the wall. Without it every object floats a hair above the room. */}
            {ao && <N8AO halfRes aoRadius={0.6} distanceFalloff={0.5} intensity={2.6} color="#0b0806" quality="medium" />}
            <Bloom mipmapBlur luminanceThreshold={1} intensity={0.9} radius={0.7} />
            <Noise opacity={0.035} premultiply />
            <Vignette offset={0.25} darkness={0.75} />
          </EffectComposer>}
        </Suspense>
      </Canvas>
    </div>
    </>
  );
}
