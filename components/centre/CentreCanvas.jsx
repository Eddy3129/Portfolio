"use client";

import { fetching } from "@/lib/centre/loading";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer, PerformanceMonitor } from "@react-three/drei";
import { EffectComposer, Bloom, N8AO, SMAA, Vignette, Noise } from "@react-three/postprocessing";
import * as THREE from "three";
import { RectAreaLightUniformsLib } from "three/examples/jsm/lights/RectAreaLightUniformsLib.js";
import { pace, speed, bob, landed, wayTo, CADENCE } from "@/lib/centre/gait";
import { DESK, STUDIO, STUDY_PIECES, museumShot, shotFor, surfaceFor, roomAt, ROOMS, ROOM_OF_ROUTE, SEAT_PITCH } from "@/lib/centre/world";
import { getCentre, isOpen, setCentre, useCentre } from "@/lib/centre/store";
import { SFX } from "@/lib/sfx";
import { hear } from "@/lib/centre/music";
import { due, pacer } from "@/lib/centre/pace";
import { useSettings } from "@/lib/settings";
import { blinkAt } from "@/lib/centre/projector-model";
import Shell from "./rooms/Shell";
import Cinema from "./rooms/Cinema";
import Museum from "./rooms/Museum";
import Studio from "./rooms/Studio";
import Desk from "./rooms/Desk";
import Enclosure from "./rooms/Enclosure";
import Furnish from "./rooms/Furnish";
import { readGround } from "@/lib/centre/ground";
import { bakeScene, isAway } from "@/lib/centre/bake";
import { castOnce, letGo } from "@/lib/centre/lit";
import Guide from "./rooms/Guide";
import Lift from "./rooms/Lift";
import Scrim from "./Scrim";
import Dimmer from "./Dimmer";
import Stroller from "./rooms/Stroller";
import { inSight, isDrawn, show, showAll } from "@/lib/centre/sight";
import { AIR, openRoom, roomLit } from "@/lib/centre/worn";
import { AGAIN, CUES as SEAT_CUES, enter, entry, LENGTH as ENTRANCE, STEPS } from "@/lib/centre/entrance";
import { BEHIND, chairAt, CUES, LENGTH, pose, SEATED } from "@/lib/centre/sit";
import { angle, EYE_AT, out } from "@/lib/centre/lift";
import { atLarge, EYE, feet, FOV, useOnFoot } from "@/lib/centre/useOnFoot";
import { hang, shortName } from "@/lib/centre/briefs";

RectAreaLightUniformsLib.init();

const easeSoft = (t) => THREE.MathUtils.smootherstep(t, 0, 1);
const v3 = (a) => new THREE.Vector3(...a);

const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const yawOf = (v) => Math.atan2(-v.x, -v.z);
const pitchOf = (v) => Math.asin(THREE.MathUtils.clamp(v.y / (v.length() || 1), -1, 1));
const flat = (v) => new THREE.Vector3(v.x, 0, v.z).normalize();
// A walk to something in the room, as a person makes it: the head turns to the thing first, then the feet follow, near
// enough straight, and the eyes stay on it all the way.
function walkTo(from, to, ground, extra) {
  const pts = [from.p, to.p];
  if (ground) {
    // with an arm's length to spare all round
    const roomy = (x, z) => ground.free(x, z) && ground.free(x + 0.4, z) && ground.free(x - 0.4, z) && ground.free(x, z + 0.4) && ground.free(x, z - 0.4);
    const [x, z] = wayTo(from.p, to.p, roomy);
    // that point is a quadratic curve's control; the path here passes through its middle instead
    pts.splice(1, 0, new THREE.Vector3((from.p.x + 2 * x + to.p.x) / 4, (from.p.y + to.p.y) / 2, (from.p.z + 2 * z + to.p.z) / 4));
  }
  if (extra?.via) pts.splice(1, 0, extra.via);
  const path = new THREE.CatmullRomCurve3(pts, false, "centripetal"), len = path.getLength(), a = from.t.clone().sub(from.p);
  return { path, len, to, yaw: yawOf(a), pitch: pitchOf(a), t: 0, dur: THREE.MathUtils.clamp(0.5 + len / 3.1, 1.1, 4), a: 0.26, b: 0.32, turn: 0.42, fov: [from.fov, to.fov], ...extra };
}
// Another room, chosen from the plan: the view goes dark at once, and comes up on the last two steps into it (or from
// `back` metres off: at reception you walk up to the counter).
function enterRoom(from, to, back = 1) {
  const start = to.p.clone().addScaledVector(flat(to.t.clone().sub(to.p)), -back), end = { ...to };
  return { ...walkTo({ p: from.p, t: from.t, fov: from.fov }, { p: from.p.clone().addScaledVector(flat(from.t.clone().sub(from.p)), 0.12), t: from.t, fov: from.fov }, null, { dur: 0.24, fade: 1, eye: from.t.clone().addScaledVector(from.t.clone().sub(from.p), 20) }), to, next: { ...walkTo({ p: start, t: start.clone().add(to.t).sub(to.p), fov: to.fov }, end, null, { dur: back > 1 ? 2.7 : 0.95, a: 0, b: 0.6, fade: -1 }), to } };
}
// Sitting at the typewriter, or getting up from it: one worked-out sequence (lib/centre/sit.js), run forward or back.
// It begins from its own spot behind the chair; whatever the eyes are off it at the start eases away in the first moments.
const MACHINE = [DESK.machine.x, 0.95, DESK.machine.z];
function seatLeg(from, seated, to, up) {
  const t = up ? LENGTH : 0, set = { ...DESK.chair, machine: MACHINE, end: { p: seated.p.toArray(), t: seated.t.toArray(), fov: seated.fov }, fov: up ? FOV : from.fov };
  const p0 = pose(t, set);
  return { seat: set, up, clock: t, to, t: 0, off: { p: from.p.clone().sub(v3(p0.eye)), dir: from.t.clone().sub(from.p).normalize().sub(v3(p0.look).sub(v3(p0.eye)).normalize()), fov: from.fov - p0.fov } };
}

// Coming into the cinema: down the aisle, along the row, into the seat (lib/centre/entrance.js), out of the dark
let been = false; // after the first time, it is taken up already in the row
function takeSeat(to) {
  const f = { entrance: { end: { p: to.p.toArray(), pitch: pitchOf(to.t.clone().sub(to.p)), fov: to.fov }, fov: FOV }, clock: been ? AGAIN : 0, start: been ? AGAIN : 0, t: 0, to };
  been = true;
  return f;
}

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

// where you stand after getting up from the typewriter, or rolling up the scroll seen from above
const STAND = { typing: [DESK.chair.x, DESK.chair.z + BEHIND], story: [STUDIO.desk.x, STUDIO.desk.z + 1.3] };
const UP_TO = 4.4; // how far off the walk to the reception counter begins
const CLEAR = 0.4; // the share of the walk from the lift after which you are well out of it
// what the visitor is attending to in a room: the camera is carried only when this changes
const focusOf = (room, s) => (room === "museum" ? `${s.exhibit}|${s.inspect}` : room === "studio" ? s.studio : room === "desk" ? s.desk : "");

// Flies the camera between route shots on a raised arc (over the cut walls), easing in and out.
// At rest it publishes the cinema screen's rectangle so the HTML can sit exactly on it.
function CameraRig({ pathname, reduced, ground }) {
  const size = useThree((s) => s.size);
  const get = useThree((s) => s.get);
  const flight = useRef(null);
  const look = useRef(new THREE.Vector3());
  const first = useRef(true);
  const lastRect = useRef("");
  const dir = useMemo(() => new THREE.Vector3(), []);
  const exhibit = useCentre((s) => s.exhibit);
  const inspect = useCentre((s) => s.inspect);
  const studio = useCentre((s) => s.studio);
  const desk = useCentre((s) => s.desk);
  useEffect(() => openRoom(get().gl, get().scene), [get]);
  const lens = useRef(0);
  const lastRoom = useRef(null);
  const lastStudio = useRef(studio);
  const lastDesk = useRef(desk);
  const lastInspect = useRef(inspect);
  const gait = useRef(0); // the walk's phase, 2π to a step
  useOnFoot({ get, pathname });
  const lastFocus = useRef("");
  // inspecting a work: the close-up shot is the orbit's rest; drag turns round it, the wheel or a pinch zooms
  const orbit = useRef({ on: false, look: new THREE.Vector3(), off: new THREE.Vector3(), yaw: 0, pitch: 0, zoom: 1, ty: 0, tp: 0, tz: 1 });
  // head: in the cinema the visitor can look around from the seat (mouse) or turn to the booth
  const head = useRef({ yaw: 0, pitch: 0, mx: 0, my: 0 });

  useEffect(() => {
    const camera = get().camera;
    const aspect = size.width / size.height;
    const now = { exhibit, inspect, studio, desk }, inRoom = ROOM_OF_ROUTE[pathname] ?? null;
    const focus = focusOf(inRoom, now), was = lastFocus.current;
    lastFocus.current = focus;
    const large = atLarge(inRoom, now), stayed = lastRoom.current === inRoom && !first.current;
    if (stayed && focus === was) return; // something changed in a room we aren't in
    // walked in through the door: nothing to carry, the visitor is there already
    if (!first.current && feet.standing() && large && !flight.current && roomAt(camera.position.x, camera.position.z) === inRoom && lastRoom.current !== inRoom && lastRoom.current) {
      lastRoom.current = inRoom;
      lastStudio.current = studio;
      lastDesk.current = desk;
      lastInspect.current = inspect;
      setCentre({ here: inRoom, arrived: true, look: "screen" });
      return;
    }
    const shot = shotFor(pathname, aspect, exhibit, inspect, studio, desk);
    // stepping back from something: you stand where you were, facing it, not at the room's door again
    const seatDoor = feet.release() && inRoom === "museum";
    if (seatDoor) Object.assign(shot, { position: [1.5, EYE, -20.25], target: [8, 1.5, -25], fov: FOV });
    else if (stayed && large && ground.current) {
      const [x, z] = ground.current.near(...(STAND[was === "posted" ? "typing" : was] ?? [camera.position.x, camera.position.z]));
      camera.getWorldDirection(dir);
      const yaw = was === "story" || was === "typing" || was === "posted" ? 0 : yawOf(dir);
      Object.assign(shot, { position: [x, EYE, z], target: [x - Math.sin(yaw) * 4, EYE - 0.35, z - Math.cos(yaw) * 4], fov: FOV });
    }
    const to = { p: v3(shot.position), t: v3(shot.target), fov: shot.fov };
    Object.assign(orbit.current, { on: !!shot.orbit, yaw: 0, pitch: 0, zoom: 1, ty: 0, tp: 0, tz: 1 });
    orbit.current.look.copy(to.t);
    orbit.current.off.subVectors(to.p, to.t);
    const wasIn = lastRoom.current, room = ROOM_OF_ROUTE[pathname] ?? null;
    const sameRoom = wasIn === room;
    lastRoom.current = room;
    const wasDesk = lastDesk.current;
    lastDesk.current = desk;
    setCentre({ here: room });
    // to or from the desk scroll
    const overDesk = sameRoom && room === "studio" && (studio === "story" || lastStudio.current === "story");
    lastStudio.current = studio;
    const closer = stayed && large || lastInspect.current !== inspect; // leaning in to a work, or back from it
    lastInspect.current = inspect;
    if (room !== "cinema") entry.t = entry.end = null;
    else {
      const cut = first.current || reduced;
      first.current = false;
      const seat = takeSeat(to);
      entry.end = seat.entrance;
      if (!reduced) {
        // from anywhere else the view goes dark first; the countdown is on the screen by the time it comes up
        const from = { p: camera.position.clone(), t: camera.position.clone().add(camera.getWorldDirection(new THREE.Vector3())), fov: camera.fov };
        flight.current = cut ? seat : { ...enterRoom(from, to), next: seat };
        entry.t = seat.clock;
        setCentre({ arrived: false, screenRect: null, look: "screen" });
        head.current = { ...head.current, yaw: 0, pitch: 0 };
        return;
      }
    }
    if (first.current && !reduced && room === "desk" && desk === "lobby") {
      // straight to this page, or up in the lift: the same walk up to the counter
      first.current = false;
      const start = { p: to.p.clone().addScaledVector(flat(to.t.clone().sub(to.p)), -UP_TO), fov: to.fov };
      start.t = start.p.clone().add(to.t).sub(to.p);
      camera.position.copy(start.p);
      camera.lookAt(start.t);
      camera.fov = to.fov;
      camera.updateProjectionMatrix();
      const near = walkTo(start, to, null, { dur: 2.9, a: 0.2, b: 0.55 });
      flight.current = near;
      const html = document.documentElement;
      if (html.dataset.ride === "") {
        // by the lift: from inside it, at the far end of the hall, once its doors have opened (lib/centre/lift.js), straight
        // out and up the carpet to the counter; skipped, from close by
        const p = v3([EYE_AT.x, EYE_AT.y, EYE_AT.z]), on = out(6), past = out(3.9);
        const far = walkTo({ p, t: new THREE.Vector3(on.x, EYE_AT.y, on.z), fov: angle(aspect) }, to, null, { via: new THREE.Vector3(past.x, 1.6, past.z), dur: 6.6, a: 0.22, b: 0.3, held: true, lift: true });
        flight.current = far;
        addEventListener("centre:out", () => {
          far.held = false;
          if (html.dataset.ride === "skip" && flight.current === far) flight.current = near;
        }, { once: true });
      }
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
      Object.assign(chairAt, { x: 0, z: room === "desk" && desk !== "lobby" ? SEATED : 0, yaw: 0 });
      setCentre({ arrived: true });
      return;
    }
    // start from where the camera really looks (it may be glancing round, or be turned off another flight)
    camera.getWorldDirection(dir).multiplyScalar(Math.max(1, camera.position.distanceTo(look.current)));
    const from = { p: camera.position.clone(), t: camera.position.clone().add(dir), fov: camera.fov };
    const dist = from.p.distanceTo(to.p);
    const mid = from.p.clone().lerp(to.p, 0.5);
    // between rooms the camera arcs over the cut walls; within a room it dollies level, like walking
    mid.y = Math.max(from.p.y, to.p.y) + (sameRoom ? 0 : dist * 0.22);
    const sitting = sameRoom && room === "desk" && wasDesk === "lobby" && desk === "typing";
    const rising = sameRoom && room === "desk" && wasDesk !== "lobby" && desk === "lobby";
    const view = (s) => ({ p: v3(s.position), t: v3(s.target), fov: s.fov });
    if (room !== "desk" || (!sitting && desk === "lobby")) Object.assign(chairAt, { x: 0, z: 0, yaw: 0 });
    const aerial = wasIn === null || room === null; // the lobby looks down on the building from outside
    if (!aerial && !sameRoom) flight.current = enterRoom(from, to, room === "desk" && desk === "lobby" ? UP_TO : 1);
    else if (rising) flight.current = seatLeg(from, view(shotFor(pathname, aspect, exhibit, inspect, studio, "typing")), to, true);
    else if (sitting) {
      // first to the spot behind the chair, if you are not at it already
      const spot = { p: new THREE.Vector3(DESK.chair.x, EYE, DESK.chair.z + BEHIND), t: v3(MACHINE), fov: FOV };
      const there = Math.hypot(from.p.x - spot.p.x, from.p.z - spot.p.z) < 0.45;
      flight.current = there ? seatLeg(from, to, to, false) : { ...walkTo(from, spot, ground.current), next: () => seatLeg(spot, to, to, false) };
    } else if (!aerial && dist > 0.8 && !overDesk && !closer) flight.current = walkTo(from, to, ground.current);
    else flight.current = { from, to, mid, t: 0, dur: aerial ? 1.6 : overDesk ? 1.9 : 0.85 };
    setCentre({ arrived: false, screenRect: null, look: "screen" });
    head.current = { ...head.current, yaw: 0, pitch: 0 };
    if (aerial) SFX.play("whoosh", { dur: 1.8, peak: 0.05 });
    // the route and the museum's case drive flights; size changes are handled below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname, exhibit, inspect, studio, desk]);

  // the orbit's controls, live while inspecting a work or up close to a piece of the study: drag to turn round it,
  // wheel or pinch to zoom. The study's pieces stand against its walls, so there the turn is held to the front, and
  // the wheel does nothing: walking up to a piece is the zoom
  const closeUp = pathname === "/about" && studio !== "weiqi" && STUDY_PIECES.some((p) => p.k === studio);
  useEffect(() => {
    if (!inspect && !closeUp) return;
    const most = closeUp ? 0.75 : Infinity, near = closeUp ? 0.3 : 0.4, far = closeUp ? 1.25 : 1.8;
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
        if (pinch && d0) o.tz = THREE.MathUtils.clamp(o.tz * (d0 / d1), near, far);
        pinch = d1;
        return;
      }
      o.ty = THREE.MathUtils.clamp(o.ty - (e.clientX - p.x) * (closeUp ? 0.004 : 0.008), -most, most);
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
      o.tz = THREE.MathUtils.clamp(o.tz * Math.exp(e.deltaY * 0.0012), near, far);
    };
    document.body.style.cursor = "grab";
    const canvas = get().gl.domElement;
    canvas.style.touchAction = "none";
    el.addEventListener("pointerdown", down);
    addEventListener("pointermove", move);
    addEventListener("pointerup", up);
    addEventListener("pointercancel", up);
    if (!closeUp) el.addEventListener("wheel", wheel, { passive: false });
    return () => {
      el.removeEventListener("pointerdown", down);
      removeEventListener("pointermove", move);
      removeEventListener("pointerup", up);
      removeEventListener("pointercancel", up);
      el.removeEventListener("wheel", wheel);
      canvas.style.touchAction = "";
      document.body.style.cursor = "";
    };
  }, [inspect, closeUp, get]);

  // a resize re-frames the current shot without a flight; on foot, the view just widens
  useEffect(() => {
    if (flight.current || feet.standing()) return;
    const camera = get().camera;
    const shot = shotFor(pathname, size.width / size.height, getCentre().exhibit, getCentre().inspect, getCentre().studio, getCentre().desk);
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
  useEffect(() => {
    setCentre({ world: true });
    return () => setCentre({ world: false });
  }, []);
  // "Skip": the rest of the way in at once
  useEffect(() => {
    const skip = () => { const f = flight.current, walk = f?.entrance ? f : f?.next; if (walk?.entrance) walk.clock = ENTRANCE; };
    addEventListener("centre:seated", skip);
    return () => removeEventListener("centre:seated", skip);
  }, []);
  const quadEl = useRef(null), dip = useRef(null);
  const tmp = useMemo(() => [0, 1, 2, 3].map(() => new THREE.Vector3()), []);

  useFrame((state, dt) => {
    const camera = state.camera;
    // on foot in the room, keys pressed while being shown round it take over at once (but not in the dark of a cut)
    const large = atLarge(ROOM_OF_ROUTE[pathname], getCentre());
    if (flight.current && large && !flight.current.fade && !flight.current.next && ground.current && feet.pressing() && flight.current.t > (flight.current.lift ? CLEAR : 0.15) && roomAt(camera.position.x, camera.position.z) === ROOM_OF_ROUTE[pathname] && camera.position.y < 3) {
      const [x, z] = ground.current.near(camera.position.x, camera.position.z);
      if (Math.hypot(x - camera.position.x, z - camera.position.z) < 0.3) {
        flight.current = null;
        Object.assign(chairAt, { x: 0, z: 0, yaw: 0 });
        setCentre({ arrived: true });
      }
    }
    const f = flight.current;
    const inCinema = ROOM_OF_ROUTE[pathname] === "cinema";
    if (f) {
      // a dropped frame pauses the flight rather than skipping it ahead
      const dtc = f.held ? 0 : Math.min(dt, 0.05);
      if (f.entrance) {
        const was = f.clock;
        f.clock = Math.min(ENTRANCE, was + dtc);
        f.t = f.clock / ENTRANCE;
        for (const [at, side] of STEPS) if (at > was && at <= f.clock && f.clock < ENTRANCE) SFX.play("step", { floor: "cinema", side });
        for (const [at, name] of SEAT_CUES) if (at > was && at <= f.clock && f.clock < ENTRANCE) SFX.play(name);
        const q = enter(f.clock, f.entrance);
        entry.t = f.t < 1 ? f.clock : null;
        camera.position.set(...q.eye);
        look.current.set(-Math.sin(q.yaw) * Math.cos(q.pitch), Math.sin(q.pitch), -Math.cos(q.yaw) * Math.cos(q.pitch)).multiplyScalar(4).add(camera.position);
        camera.fov = q.fov;
      } else if (f.seat) {
        // getting up goes a little quicker than sitting down
        const was = f.clock;
        f.clock = THREE.MathUtils.clamp(was + (f.up ? -dtc * 1.35 : dtc), 0, LENGTH);
        f.t = f.up ? 1 - f.clock / LENGTH : f.clock / LENGTH;
        for (const [at, name] of CUES) if (f.up ? at < was && at >= f.clock : at >= was && at < f.clock) SFX.play(name, name === "step" ? { floor: "desk", side: at < 1.3 ? 1 : -1 } : undefined);
        const q = pose(f.clock, f.seat), left = 1 - THREE.MathUtils.smootherstep(f.t, 0, 0.24);
        Object.assign(chairAt, q.chair);
        camera.position.set(...q.eye).addScaledVector(f.off.p, left);
        dir.set(...q.look).sub(tmp[0].set(...q.eye)).normalize().addScaledVector(f.off.dir, left);
        look.current.copy(camera.position).addScaledVector(dir, 4);
        camera.fov = q.fov + f.off.fov * left;
      } else f.t = Math.min(1, f.t + dtc / f.dur);
      if (f.seat || f.entrance) { /* placed above */ } else if (f.path) {
        const e = pace(f.t, f.a, f.b), v = speed(f.t, f.a, f.b), turn = THREE.MathUtils.smootherstep(f.t, 0, f.turn);
        f.path.getPointAt(e, camera.position);
        // where the thing is from here; close to it at the end this is exactly the view to arrive at
        dir.subVectors(f.eye ?? f.to.t, camera.position);
        const y = f.yaw + wrapAngle(yawOf(dir) - f.yaw) * turn, p = f.pitch + (pitchOf(dir) - f.pitch) * turn;
        look.current.set(-Math.sin(y) * Math.cos(p), Math.sin(p), -Math.cos(y) * Math.cos(p)).multiplyScalar(6).add(camera.position);
        // the head bobs and sways with each step; the eyes stay on their point, as they do when you walk
        const was = gait.current, floor = roomAt(camera.position.x, camera.position.z) ?? "desk";
        gait.current += dtc * CADENCE * 2 * Math.PI * (0.45 + 0.55 * v);
        const b = bob(gait.current, v);
        camera.position.y += b.y;
        camera.position.x += Math.cos(y) * b.x;
        camera.position.z -= Math.sin(y) * b.x;
        if (v > 0.25 && landed(was, gait.current)) SFX.play("step", { floor, side: Math.sin(gait.current / 2) > 0 ? 1 : -1 });
        camera.fov = f.fov[0] + (f.fov[1] - f.fov[0]) * THREE.MathUtils.smootherstep(f.t, 0, 1);
      } else {
        const e = easeSoft(f.t), u = 1 - e;
        // quadratic Bézier through the raised midpoint
        camera.position.set(
          u * u * f.from.p.x + 2 * u * e * f.mid.x + e * e * f.to.p.x,
          u * u * f.from.p.y + 2 * u * e * f.mid.y + e * e * f.to.p.y,
          u * u * f.from.p.z + 2 * u * e * f.mid.z + e * e * f.to.p.z
        );
        look.current.lerpVectors(f.from.t, f.to.t, e);
        camera.fov = f.from.fov + (f.to.fov - f.from.fov) * e;
      }
      camera.lookAt(look.current);
      camera.updateProjectionMatrix();
      if (f.t >= 1 && f.next) flight.current = typeof f.next === "function" ? f.next() : { ...f.next, to: f.to };
      else if (f.t >= 1) {
        flight.current = null;
        look.current.copy(f.to.t);
        head.current.yaw = head.current.pitch = 0;
        setCentre({ arrived: true });
      }
    } else if (orbit.current.on && !large) {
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
    } else if (inCinema && !reduced) {
      // seated: the head eases toward the mouse (a little) or round to the booth (the "look back" button)
      const back = getCentre().look === "back", { mx, my } = head.current;
      const ty = back ? Math.PI - 0.08 - mx * 0.1 : -mx * 0.03; // only a little: the screen fills the view
      const tp = back ? 0.5 - my * 0.05 : -my * 0.015;
      const k = 1 - Math.exp(-dt / 0.45);
      const yaw = head.current.yaw + (ty - head.current.yaw) * k;
      const pitch = head.current.pitch + (tp - head.current.pitch) * k;
      head.current = { ...head.current, yaw, pitch };
      const pt = pitch + (back ? 0 : SEAT_PITCH);
      dir.set(-Math.sin(yaw) * Math.cos(pt), Math.sin(pt), -Math.cos(yaw) * Math.cos(pt));
      camera.lookAt(camera.position.x + dir.x, camera.position.y + dir.y, camera.position.z + dir.z);
    }

    // nothing carrying the camera: it is the visitor's
    else if (large) {
      if (!feet.standing()) feet.land(camera);
      feet.frame(camera, ground.current, look.current, dt, reduced);
      const aim = getCentre().aim, el = aim && document.getElementById("hud-prompt");
      if (el) {
        tmp[0].set(...aim.at).project(camera);
        const x = THREE.MathUtils.clamp(((tmp[0].x + 1) / 2) * size.width, 170, Math.max(170, size.width - 170)), y = THREE.MathUtils.clamp(((1 - tmp[0].y) / 2) * size.height, 130, size.height - 165);
        el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) translate(-50%, -50%)`;
      }
    } else if (!reduced && getCentre().desk === "typing") {
      // seated, the head follows the pointer a little
      const h = head.current, k = 1 - Math.exp(-dt / 0.35);
      h.yaw += (-h.mx * 0.045 - h.yaw) * k;
      h.pitch += (-h.my * 0.025 - h.pitch) * k;
      dir.subVectors(look.current, camera.position);
      const y = yawOf(dir) + h.yaw, p = pitchOf(dir) + h.pitch;
      camera.lookAt(camera.position.x - Math.sin(y) * Math.cos(p), camera.position.y + Math.sin(p), camera.position.z - Math.cos(y) * Math.cos(p));
    }
    // seen from above, nothing is near: a farther near plane keeps surfaces a hair apart from flickering through each other
    const near = camera.position.y > 12 ? 4 : 0.1;
    if (camera.near !== near) {
      camera.near = near;
      camera.updateProjectionMatrix();
    }
    // the lens shift, eased in and out with the walk up to a work and away from it
    const lensTo = ROOM_OF_ROUTE[pathname] === "museum" && size.width / size.height >= 1.2 && getCentre().exhibit >= 0 && !getCentre().inspect ? museumShot(0, 2).shift : 0;
    if (lens.current !== lensTo) {
      lens.current += (lensTo - lens.current) * (1 - Math.exp(-dt / 0.22));
      if (Math.abs(lensTo - lens.current) < 0.0004) lens.current = lensTo;
    }
    if (lens.current) camera.setViewOffset(size.width, size.height, 0, lens.current * size.height, size.width, size.height);
    else if (camera.view?.enabled) camera.clearViewOffset();
    const air = AIR[getCentre().here ?? "lobby"], sc = state.scene;
    sc.environmentIntensity += (air - sc.environmentIntensity) * (1 - Math.exp(-dt / 0.4));
    const walking = large && !flight.current && isOpen();
    if (getCentre().onFoot !== walking) setCentre({ onFoot: walking, ...(!walking && { aim: null }) });
    SFX.place(getCentre().here, camera.position, dt);
    hear(camera, dt);

    // the blink of dark between the two halves of a cut walk
    const dark = f?.entrance ? 1 - THREE.MathUtils.smoothstep(f.clock - f.start, 0.1, 1.1) : !f?.fade ? 0 : f.fade > 0 ? THREE.MathUtils.smoothstep(f.t, 0, 0.9) : 1 - THREE.MathUtils.smoothstep(f.t, 0.05, 0.6);
    dip.current ??= document.querySelector(".centre-dip");
    if (dip.current && dip.current.dataset.v !== dark.toFixed(3)) { dip.current.style.opacity = dip.current.dataset.v = dark.toFixed(3); dip.current.style.visibility = dark > 0 ? "visible" : "hidden"; }

    show(state.scene, inSight(camera)); // only the rooms in sight

    // the projected page: warp the HTML onto the screen's four projected corners
    if (!quadEl.current?.isConnected) quadEl.current = document.querySelector("[data-screen-quad]");
    const el = quadEl.current;
    const { exhibit: atWork, inspect: closer } = getCentre(), wide = size.width / size.height >= 1.2;
    const surface = lens.current === lensTo ? surfaceFor(pathname, getCentre().studio, atWork, closer, wide) : null;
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
      const top = Math.round(tmp[0].y), key = `${size.width},${size.height}`;
      if (key !== lastRect.current) {
        lastRect.current = key;
        setCentre({ screenRect: { width: w, height: hgt, top } });
      }
      if (el) {
        const base = getCentre().screenRect;
        const visible = !behind && base;
        el.style.visibility = visible ? "visible" : "hidden";
        if (visible) {
          // a surface seen square-on is placed, not warped: a matrix3d with perspective makes Chrome rasterise the
          // text in slices; a translate keeps it the browser's own crisp text
          el.style.transform = surface.flat ? `translate(${Math.round(tmp[0].x)}px, ${Math.round(tmp[0].y)}px)` : quadMatrix(base.width, base.height, tmp);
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

// Once the building is up: its floor plan is read (lib/centre/ground.js), its still parts are welded together
// (lib/centre/bake.js), and it is warmed up. Everything a room needs on the GPU (shaders, textures, buffers) is otherwise made the first time it is seen, which
// froze the walk into it. So once the building is up all of it is drawn once at postage-stamp size, a few things to an
// idle moment, starting with the shaders compiled off the main thread. While nobody is looking yet (`rush`: the lift is
// on its way up, or the page says to wait) it is done flat out instead, and the building shown when it is finished.
function SettleIn({ ground }) {
  const get = useThree((s) => s.get);
  useEffect(() => {
    const { gl, scene, advance } = get();
    const rush = () => getCentre().rush, frames = (from) => { for (let i = 1; i < 4; i++) advance(from + i / 1e3); };
    const rt = new THREE.WebGLRenderTarget(64, 36, { type: THREE.HalfFloatType });
    const cam = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 300);
    // the render loop can keep a slower machine from ever being idle, so this doesn't wait long
    const idle = (fn) => (rush() ? setTimeout(fn, 0) : window.requestIdleCallback ? requestIdleCallback(fn, { timeout: 150 }) : setTimeout(fn, 50));
    let dead = false;
    // run fn with the small target bound and nothing hidden, so rooms' risen walls and closed scrolls are made too
    const offscreen = (fn) => {
      const hidden = [], was = gl.getRenderTarget();
      showAll(scene);
      scene.traverse((o) => { if (!o.visible && !isAway(o)) { o.visible = true; hidden.push(o); } });
      gl.setRenderTarget(rt);
      try { return fn(); } finally {
        gl.setRenderTarget(was);
        hidden.forEach((o) => (o.visible = false));
      }
    };
    // Everything in the building is drawn once before it is met, a few things at a time and only for as long as a frame
    // can spare: whatever is first drawn while the visitor turns their head stops them short, and so would drawing a
    // whole room of it in one go. They are put on a layer of their own for it, which the lamps light too, or it would be
    // another set of shaders
    const WARM = 4;
    let cold = null, batch = 6, all = 0;
    const warm = () => {
      if (dead) return;
      if (!cold) {
        const first = ROOM_OF_ROUTE[location.pathname], here = [], rest = [];
        cam.layers.set(WARM);
        cam.position.set(0, 60, 0);
        cam.lookAt(0, 0, 0.1);
        cam.updateMatrixWorld();
        scene.traverse((o) => { if (o.isLight) o.layers.enable(WARM); });
        for (const part of scene.children) part.traverse((o) => { if ((o.isMesh || o.isPoints || o.isLine || o.isSprite) && !isAway(o)) (part.userData.room === first ? here : rest).push(o); });
        cold = [...rest, ...here]; // taken from the end
        all = cold.length;
      }
      const some = cold.splice(-batch), was = some.map((o) => [o.layers.mask, o.frustumCulled]), t0 = performance.now(), hidden = [], back = gl.getRenderTarget(), shadows = gl.shadowMap.autoUpdate;
      scene.traverse((o) => { if (!o.visible && !isAway(o)) { o.visible = true; hidden.push(o); } });
      some.forEach((o) => { o.layers.set(WARM); o.frustumCulled = false; });
      gl.shadowMap.autoUpdate = false;
      gl.setRenderTarget(rt);
      gl.render(scene, cam);
      gl.setRenderTarget(back);
      gl.shadowMap.autoUpdate = shadows;
      some.forEach((o, i) => { [o.layers.mask, o.frustumCulled] = was[i]; });
      hidden.forEach((o) => (o.visible = false));
      const took = performance.now() - t0;
      const most = rush() ? 14 : 6; // ms at a time
      batch = Math.round(Math.min(most * 10, Math.max(2, batch * (took > most ? 0.5 : took < most / 2 ? 1.5 : 1))));
      if (process.env.NODE_ENV === "development") (window.__warm ??= []).push(took);
      if (cold.length) {
        setCentre({ loaded: 0.65 + 0.34 * (1 - cold.length / all) });
        return setTimeout(() => idle(warm), rush() ? 4 : 12); // the lift has to be drawn in between
      }
      rt.dispose();
      if (rush()) frames(0.004);
      letGo(gl);
      setCentre({ loaded: 1 });
    };
    const begin = () => {
      if (dead) return;
      if (rush()) SFX.prime();
      // the scans and pictures are to be drawn as well, so they are waited for
      if (rush() && fetching()) { start = setTimeout(begin, 40); return; }
      setCentre({ loaded: 0.6 });
      if (!ground.current) {
        showAll(scene); // the floor plan and the shadows are of the whole building
        ground.current = readGround(gl, scene);
        bakeScene(scene);
        castOnce(scene);
        // drawn now, looking at the sky, so that only the shadows are: by the next frame rooms out of sight are gone again
        cam.position.set(0, 60, 0);
        cam.lookAt(0, 90, 1);
        offscreen(() => gl.render(scene, cam));
        if (process.env.NODE_ENV === "development") Object.assign(window, { __ground: ground.current, __feet: feet, __scene: scene, __gl: gl });
      }
      // the other rooms' pictures, one to an idle moment, then their first drawing
      const pictures = new Set();
      scene.traverse((o) => { if (!isDrawn(o)) for (const m of [o.material].flat()) if (m) for (const v of Object.values(m)) if (v?.isTexture && !v.isRenderTargetTexture && !v.isCubeTexture && v.image) pictures.add(v); });
      const queue = [...pictures], hang = () => {
        if (dead) return;
        if (queue.length) { gl.initTexture(queue.pop()); return idle(hang); }
        offscreen(() => gl.compileAsync(scene, cam)).then(() => idle(warm));
      };
      hang();
    };
    // the first frames set everything in its place; the page draws them itself if it is already showing
    let start = setTimeout(() => { if (rush()) frames(0); begin(); }, rush() ? 0 : 500);
    const enough = setTimeout(() => setCentre({ rush: false }), 10000); // the rest can be done with the visitor inside
    return () => {
      dead = true;
      clearTimeout(start);
      clearTimeout(enough);
      rt.dispose();
    };
  }, [get, ground]);
  return null;
}

// The building goes up a part at a time, with the page free to answer between parts; then its shaders are compiled off
// the main thread, and only then is anything drawn. (Drawing half a building would be worse than waiting: every room
// that arrives brings lamps, and a new lamp makes three.js recompile every material.)
function Raise({ done, onNext, onReady }) {
  const get = useThree((s) => s.get);
  useEffect(() => {
    if (!done) {
      const id = setTimeout(onNext, 16);
      return () => clearTimeout(id);
    }
    let gone = false, late = 0;
    const { gl, scene, camera } = get(), ready = () => { if (gone) return; scene.userData.up = true; onReady(); };
    const compile = () => {
      // compiled for the target the effects draw into, or they would be compiled again for it
      const rt = new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType });
      gl.setRenderTarget(rt);
      const compiled = gl.compileAsync(scene, camera);
      gl.setRenderTarget(null);
      late = setTimeout(ready, 4000); // a driver that never reports back
      compiled.catch(() => {}).then(() => { clearTimeout(late); rt.dispose(); ready(); });
    };
    // the painted pictures first, a few at a time: left to the first frame, they would all go up in it and hold it. Those
    // of rooms out of sight can wait until the visitor has something to look at (SettleIn)
    show(scene, inSight(camera));
    const pictures = new Set();
    scene.traverse((o) => { if (isDrawn(o)) for (const m of [o.material].flat()) if (m) for (const v of Object.values(m)) if (v?.isCanvasTexture) pictures.add(v); });
    const queue = [...pictures], send = () => {
      if (gone) return;
      for (const from = performance.now(); queue.length && performance.now() - from < 10;) gl.initTexture(queue.pop());
      if (queue.length) setTimeout(send, 0);
      else Promise.race([roomLit, new Promise((ok) => setTimeout(ok, 2500))]).then(() => { if (!gone) compile(); });
    };
    send();
    return () => { gone = true; clearTimeout(late); };
  }, [done, get, onNext, onReady]);
  return null;
}

// Draws the frames, evenly (lib/centre/pace.js)
function Ticker() {
  const advance = useThree((s) => s.advance);
  useEffect(() => {
    const p = pacer();
    if (process.env.NODE_ENV === "development") window.__pace = p;
    let raf;
    const beat = (now) => {
      raf = requestAnimationFrame(beat);
      if (due(p, now)) advance(p.time);
    };
    raf = requestAnimationFrame(beat);
    return () => cancelAnimationFrame(raf);
  }, [advance]);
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

// glass and light cones would otherwise be drawn again every frame, only to be left out of the occlusion, and the whole
// scene searched for them six times over. Saying "false" to what is false already doesn't stop it looking for itself
const settleAO = (pass) => {
  if (!pass) return;
  pass.autoDetectTransparency = false;
  pass.configuration.transparencyAware = false;
};

// What plain surfaces reflect: two soft panels in the dark, which keeps floors deep. (Things to look closely at reflect a
// real room, worn.js.) One element, made here, as it is drawn again each time it is a new one
const PANELS = (
  <Environment resolution={128} frames={1}>
    <Lightformer form="rect" intensity={1.2} position={[0, 8, 6]} scale={[20, 4, 1]} color="#ffe2b8" />
    <Lightformer form="rect" intensity={0.6} position={[-10, 4, -6]} rotation-y={Math.PI / 2} scale={[10, 6, 1]} color="#8aa0b8" />
  </Environment>
);
// the parts that are rooms, for sight.js; the others are drawn wherever you are
const OF = Object.fromEntries(["shell", "lift", "enclosure", "furnish", "cinema", "museum", "studio", "desk"].map((k) => [k, k in ROOMS ? { room: k } : {}]));
const PIXELS = 2.7e6; // the most a frame is drawn at

export default function CentreCanvas({ pathname, reduced, projects = [] }) {
  // the collection, hung in the order the work was made
  const collection = useMemo(() => hang(projects), [projects]);
  useEffect(() => setCentre({ names: collection.map((p) => shortName(p.title)) }), [collection]);
  const wrap = useRef(null), ground = useRef(null);

  // the world scrolls away with the first screenful, so the HTML laid over it stays registered
  useEffect(() => {
    const el = wrap.current;
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const y = Math.min(window.scrollY, window.innerHeight);
        el.toggleAttribute("data-scrolled", y > 0);
        el.style.transform = y ? `translate3d(0,${-y}px,0)` : "";
      });
    };
    onScroll();
    addEventListener("scroll", onScroll, { passive: true });
    return () => removeEventListener("scroll", onScroll);
  }, []);

  // ?nofx renders without the post-processing pass (a diagnostic, and a lighter mode)
  const fx = useMemo(() => typeof location === "undefined" || !new URLSearchParams(location.search).has("nofx"), []);
  // Resolution follows the window and the machine. The cost of a frame is nearly all in its pixels, so a large window is
  // drawn a little under its own resolution (the page over it stays sharp), and a machine still falling behind eases
  // down from there. It starts watching once the building has loaded, so the load itself doesn't count against it
  const [quality, setQuality] = useState(1), [watching, setWatching] = useState(false);
  // how many of the parts are up, the room the visitor came for first; `live` once it can all be drawn
  const [riding] = useState(() => document.documentElement.dataset.ride === "");
  const [order] = useState(() => ["shell", ...(riding ? ["lift"] : []), ROOM_OF_ROUTE[pathname] ?? "museum", "enclosure", "furnish", "museum", "desk", "studio", "cinema"].filter((k, i, a) => a.indexOf(k) === i));
  const [built, setBuilt] = useState(1), [live, setLive] = useState(false);
  const next = useCallback(() => setBuilt((n) => n + 1), []), ready = useCallback(() => setLive(true), []);
  const open = useCentre(isOpen) && live, room = ROOM_OF_ROUTE[pathname];
  useEffect(() => setCentre((s) => ({ loaded: Math.max(s.loaded, live ? 0.5 : (0.45 * built) / order.length) })), [built, live, order]);
  // from above there is no walking about to be smooth for, and the lobby has its words to read: no wait
  useEffect(() => { if (!room) setCentre({ rush: false }); }, [room]);
  useEffect(() => {
    if (!open) return;
    const id = setTimeout(() => setWatching(true), 5000);
    return () => clearTimeout(id);
  }, [open]);
  const [area, setArea] = useState(() => (typeof window === "undefined" ? 1 : innerWidth * innerHeight));
  useEffect(() => {
    const set = () => setArea(innerWidth * innerHeight);
    addEventListener("resize", set);
    return () => removeEventListener("resize", set);
  }, []);
  // or the visitor says: sharper, whatever it costs, or faster
  const { picture, light } = useSettings(), sharp = picture === "sharp", fast = picture === "fast";
  const best = Math.min(sharp ? 2 : 1.5, typeof window !== "undefined" ? window.devicePixelRatio : 1, Math.sqrt((PIXELS * (sharp ? 1.8 : 1)) / area));
  const dpr = Math.round(best * (sharp ? 1 : fast ? 0.62 : 0.68 + 0.32 * quality) * 100) / 100;

  const close = useCentre((s) => s.desk !== "lobby" && s.arrived); // at the typewriter, things meet on a smaller scale
  const parts = {
    shell: <Shell pathname={pathname} />,
    lift: <Lift />,
    enclosure: <Enclosure pathname={pathname} />,
    furnish: <Furnish />,
    cinema: <Cinema active={room === "cinema"} />,
    museum: <Museum active={room === "museum"} inside={pathname !== "/"} projects={collection} />,
    studio: <Studio />,
    desk: <Desk active={room === "desk"} reduced={reduced} />,
  };

  return (
    <div ref={wrap} className="centre-canvas" style={light === 100 ? undefined : { filter: `brightness(${light}%)` }} data-live={open || undefined} data-scrim={(fx && room !== "cinema") || undefined} aria-hidden="true">
      <Canvas
        shadows="percentage"
        onCreated={({ gl, events, setEvents }) => {
          gl.debug.checkShaderErrors = process.env.NODE_ENV !== "production"; // asking waits for the GPU, shader by shader
          // a graphics card that has dropped everything can't be given it again (letGo, castOnce): begin afresh
          gl.domElement.addEventListener("webglcontextrestored", () => location.reload());
          gl.transmissionResolutionScale = 0.5; // what a stream of tea refracts needn't be sharp
          // the scene listens to the whole page, so what is done to the page's own controls would reach what stands behind
          // them too: left without a ray, it finds nothing there
          const { compute } = events;
          setEvents({ compute: (e, ...rest) => { if (!e.target.closest?.("button, a, input, select, label, nav, aside, form, dialog, [role=dialog], .ride")) compute(e, ...rest); } });
        }}
        frameloop="never" // Ticker draws it, once there is something to draw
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
          {PANELS}
          {order.slice(0, built).map((k) => <group key={k} userData={OF[k]}>{parts[k]}</group>)}
          {!live && <Raise key={built} done={built >= order.length} onNext={next} onReady={ready} />}
          {built >= order.length && <><Guide ground={ground} reduced={reduced} /><Stroller ground={ground} reduced={reduced} /></>}
          <CameraRig pathname={pathname} reduced={reduced} ground={ground} />
          {open && <Ticker />}
          {live && <SettleIn ground={ground} />}
          {watching && <PerformanceMonitor bounds={() => [48, 1e4]} factor={1} step={0.5} onDecline={({ factor }) => setQuality((q) => Math.min(q, factor))} />}
          {fx && <EffectComposer multisampling={0}>
            {/* the dark where things meet: under furniture, in corners. SMAA smooths the edges, as MSAA can't run with it.
                Not in the cinema, where the lit screen is all there is to see */}
            <N8AO ref={settleAO} enabled={room !== "cinema" && !fast} halfRes quality="medium" aoRadius={close ? 0.07 : 0.55} distanceFalloff={0.6} intensity={2.6} />
            <Bloom mipmapBlur luminanceThreshold={1} intensity={0.9} radius={0.7} />
            <Dimmer />
            <Noise opacity={0.035} premultiply />
            <Vignette offset={0.25} darkness={0.6} />
            <Scrim on={room !== "cinema"} />
            <SMAA />
          </EffectComposer>}
        </Suspense>
      </Canvas>
      <div className="centre-dip" />
    </div>
  );
}
