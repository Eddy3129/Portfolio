"use client";

// The visitor's own feet and eyes: keys, mouse and touch in, a body moving through the rooms out. The rig calls
// `frame` whenever the camera isn't being carried somewhere; everything here lives in refs, outside React.
import { past } from "./crowd";
import { useEffect } from "react";
import * as THREE from "three";
import { bob, damp, landed } from "./gait";
import { aimOf, THINGS } from "./things";
import { roomAt, ROOMS, ROOM_OF_ROUTE } from "./world";
import { getCentre, setCentre } from "./store";
import { SFX } from "@/lib/sfx";
import { getSettings } from "@/lib/settings";

export const EYE = 1.65;
export const FOV = 62;
const WALK = 2.9, RUN = 5; // metres a second
const LOOK = 0.044; // seconds the view runs behind the mouse
const START = 0.17, STOP = 0.13; // seconds the body takes to come up to pace, and to a stand
const KEYS = { KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], KeyD: [1, 0] };
const TURN = { ArrowLeft: 1, ArrowRight: -1 };
const typing = (t) => t?.closest?.("input, textarea, select, [contenteditable], dialog");
const onUi = (t) => t?.closest?.("button, a, input, textarea, label, nav, header, aside, dialog, [role=dialog], .desk-form, .desk-bar");
const ORDER = "YXZ";

// is the visitor at large in the room, rather than up close to something, seated or typing?
export function atLarge(room, s) {
  if (room === "museum") return s.exhibit < 0;
  if (room === "studio") return s.studio === "room";
  if (room === "desk") return s.desk === "lobby";
  return false;
}

// one visitor, one pair of feet: plain state, outside React
const m = { ready: false, x: 0, z: 0, y: EYE, yaw: 0, pitch: 0, tYaw: 0, tPitch: 0, vx: 0, vz: 0, phase: 0, amp: 0, knock: 0, give: 0, lean: 0, fov: FOV, moved: false, looked: false, going: null, goal: null, lead: null, own: 0, relock: false, edge: 0, leaveSeat: false };
const held = new Set(), stick = [0, 0]; // keys down, and where the thumb has the stick: right, forward
let path = "/";

// keys, mouse and touch, read for as long as the building stands
export function useOnFoot({ get, pathname }) {
  useEffect(() => {
    path = pathname;
    m.going = null;
  }, [pathname]);

  useEffect(() => {
    const free = () => {
      const s = getCentre();
      return atLarge(ROOM_OF_ROUTE[path], s);
    };
    const canvas = () => get().gl.domElement;
    const lock = () => canvas().requestPointerLock?.()?.catch?.(() => {});
    // As in any first-person game the view goes with the mouse. A page may take the mouse for good only on a press, so
    // until the first (a step, or a click) the pointer turns the view as it crosses it, and goes on turning it at the
    // sides. With a robot's questions up, or over the page's own controls, it is a pointer
    const turnBy = (dx, dy) => {
      const { look, invert } = getSettings();
      m.looked = true;
      m.own = performance.now() + 2500;
      m.tYaw -= dx * 0.0021 * (look / 100);
      m.tPitch = THREE.MathUtils.clamp(m.tPitch - dy * 0.0019 * (look / 100) * (invert ? -1 : 1), -1.25, 1.2);
    };
    let last = null; // where the pointer was
    const roams = (e) => m.ready && free() && !getCentre().talk && !getCentre().cursor && !onUi(e.target) && !document.querySelector("dialog[open]");
    const left = () => { last = null; m.edge = 0; };
    const down = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey || typing(e.target)) return;
      if (e.code === "KeyQ" && !e.repeat && m.ready && free()) return freeMouse();
      const step = KEYS[e.code], turn = TURN[e.code];
      if (!step && !turn && !e.code.startsWith("Shift")) return;
      const room = ROOM_OF_ROUTE[path], s = getCentre();
      if (!room) return;
      if (room === "studio" && (s.studio === "weiqi" || s.studio === "story")) return; // they move the stone, or wind the scroll
      // up close, left and right go to the next thing along; forward and back walk away from it
      if (!free() && (e.code === "KeyA" || e.code === "KeyD")) return;
      if (step && !e.repeat && !free()) {
        // walking off from whatever you were looking at, or out of your seat
        if (room === "museum") setCentre({ exhibit: -1, inspect: false, details: false });
        else if (room === "studio") setCentre({ studio: "room" });
        else if (room === "cinema" && !e.code.startsWith("Arrow") && scrollY < 40) {
          m.leaveSeat = true;
          window.dispatchEvent(new CustomEvent("centre:navigate", { detail: "/projects" }));
        } else if (room === "desk" && s.desk !== "typing") return;
      }
      if (room === "cinema" || (!step && !free())) return;
      held.add(e.code);
      if (step && !e.repeat && last && m.ready && free() && !getCentre().cursor && !document.pointerLockElement) lock();
      if (e.code.startsWith("Arrow")) e.preventDefault();
    };
    const up = (e) => held.delete(e.code);
    const blur = () => held.clear();

    let drag = null;
    const pdown = (e) => {
      if (document.pointerLockElement) {
        // looking round, a click does what E does: uses what the dot is on
        const { aim, talk, tour } = getCentre();
        if (!e.button && free() && !talk && !tour) aim?.act();
        return;
      }
      if (e.button || onUi(e.target) || !free()) return;
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, far: 0, at: performance.now() };
    };
    const pmove = (e) => {
      if (document.pointerLockElement) {
        // a browser sometimes reports one absurd jump as the pointer is captured
        if (Math.abs(e.movementX) > 400 || Math.abs(e.movementY) > 400) return;
        turnBy(e.movementX, e.movementY);
      } else if (e.pointerType === "mouse") {
        const from = last, ok = roams(e), rim = innerWidth * 0.06;
        last = { x: e.clientX, y: e.clientY };
        m.edge = !ok ? 0 : e.clientX < rim ? 1 - e.clientX / rim : e.clientX > innerWidth - rim ? (innerWidth - rim - e.clientX) / rim : 0;
        if (drag) drag.far += from ? Math.hypot(last.x - from.x, last.y - from.y) : 0;
        if (ok && from) turnBy(last.x - from.x, last.y - from.y);
        // a free pointer can still take hold of the room and pull it round
        else if (drag && from && getCentre().cursor && drag.far > 5) turnBy((from.x - last.x) * 1.7, (from.y - last.y) * 1.6);
      } else if (drag?.id === e.pointerId) {
        const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        drag.far += Math.hypot(dx, dy);
        drag.x = e.clientX;
        drag.y = e.clientY;
        if (drag.far < 6) return;
        m.looked = true;
        m.own = performance.now() + 2500;
        const { look, invert } = getSettings();
        m.tYaw += dx * 0.0036 * (look / 100);
        m.tPitch += dy * 0.003 * (look / 100) * (invert ? -1 : 1);
        m.goal = null;
      }
      m.tPitch = THREE.MathUtils.clamp(m.tPitch, -1.25, 1.2);
    };
    const pup = (e) => {
      const d = drag;
      if (!d || d.id !== e.pointerId) return; // another finger's
      drag = null;
      if ( !free() || (d.far >= 6 && e.pointerType !== "mouse")) return;
      if (e.pointerType === "mouse") {
        // a click on bare room takes the mouse; one that opens something, or falls on something that would, doesn't
        if (!getCentre().cursor && document.body.style.cursor !== "pointer") setTimeout(() => free() && getCentre().arrived && lock(), 60);
      } else {
        // a tap on the floor walks there
        const { camera } = get(), v = new THREE.Vector3((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2, 0.5).unproject(camera).sub(camera.position);
        if (v.y < -0.02) {
          const k = Math.min(9 / Math.hypot(v.x, v.z), (camera.position.y - 0.03) / -v.y);
          m.goal = [camera.position.x + v.x * k, camera.position.z + v.z * k, performance.now() + 5000];
          m.lead = null;
          m.moved = true;
        }
      }
    };
    const change = () => {
      const on = !!document.pointerLockElement;
      get().setEvents({ enabled: !on }); // captured, there is no pointer to hover or click with: the eyes aim instead
      if (on) document.body.style.cursor = "";
      left();
      // let go of with Esc, it stays let go
      setCentre({ locked: on, ...(!on && !m.relock && m.ready && free() && { cursor: true }) });
    };
    addEventListener("keydown", down);
    addEventListener("keyup", up);
    addEventListener("blur", blur);
    document.body.addEventListener("pointerdown", pdown);
    addEventListener("pointermove", pmove);
    document.documentElement.addEventListener("pointerleave", left);
    addEventListener("pointerup", pup);
    addEventListener("pointercancel", () => (drag = null));
    document.addEventListener("pointerlockchange", change);
    // up close the page has things to click, so the mouse is given back; stepping away takes it again
    const watch = setInterval(() => {
      if (!free()) {
        if (document.pointerLockElement) {
          m.relock = true;
          document.exitPointerLock();
        }
      } else if (m.relock && getCentre().arrived) {
        m.relock = false;
        if (!getCentre().cursor) lock();
      }
    }, 100);
    return () => {
      removeEventListener("keydown", down);
      removeEventListener("keyup", up);
      removeEventListener("blur", blur);
      document.body.removeEventListener("pointerdown", pdown);
      removeEventListener("pointermove", pmove);
      document.documentElement.removeEventListener("pointerleave", left);
      removeEventListener("pointerup", pup);
      document.removeEventListener("pointerlockchange", change);
      clearInterval(watch);
    };
  }, [get]);

}

// Q, or its button: the pointer for clicking things, or the mouse for looking round again
export function freeMouse() {
  const cursor = !getCentre().cursor;
  m.edge = 0;
  setCentre({ cursor });
  if (cursor) document.exitPointerLock?.();
  else document.querySelector(".centre-canvas canvas")?.requestPointerLock?.()?.catch?.(() => {});
}

const euler = new THREE.Euler(0, 0, 0, ORDER);
export const feet = {
  // go after someone: { at: { x, z }, trail: [[x, z], …] }, or null to stop
  lead: (to) => { m.lead = to; },
  led: () => !!m.lead,
  push: (x, y) => { stick[0] = x; stick[1] = y; },
  pressing: () => !!(stick[0] || stick[1]) || [...held].some((k) => KEYS[k]),
  standing: () => m.ready,
  state: () => ({ ...m, held: [...held] }),
  // stand somewhere, looking some way (for surveying the building in development)
  put: (x, z, yaw, pitch = 0) => Object.assign(m, { x, z, yaw, tYaw: yaw, ayaw: 0, pitch, tPitch: pitch, apitch: 0, y: EYE, fov: FOV, moved: true, looked: true }),
  // hand the camera over to be carried; true if they are getting up from the cinema on foot
  release() {
    const seat = m.leaveSeat;
    m.ready = m.leaveSeat = false;
    return seat;
  },
  // take over from wherever the camera was brought
  land(camera) {
    euler.setFromQuaternion(camera.quaternion, ORDER);
    Object.assign(m, { ready: true, x: camera.position.x, z: camera.position.z, y: camera.position.y, yaw: euler.y, tYaw: euler.y, ayaw: 0, pitch: euler.x, tPitch: euler.x, apitch: 0, vx: 0, vz: 0, amp: 0, lean: 0, edge: 0, fov: camera.fov, goal: null, moved: false, looked: false });
  },
  frame(camera, ground, look, dtRaw, reduced) {
    const dt = Math.min(dtRaw, 0.05);
    let [ix, iz] = stick, turn = 0;
    for (const k of held) {
      if (KEYS[k]) {
        ix += KEYS[k][0];
        iz += KEYS[k][1];
      } else turn += TURN[k] ?? 0;
    }
    m.tYaw += (turn * 1.9 + m.edge * 2.2 * (getSettings().look / 100)) * dt;
    // A steady hand reaches the page in clumps: three reports of the mouse in one frame, one in the next. A plain ease
    // passes those on as shudders; a damped spring keeps the turn's own speed even, a few hundredths of a second behind
    m.yaw = damp(m.yaw, m.tYaw, m, "ayaw", LOOK, dt);
    m.pitch = damp(m.pitch, m.tPitch, m, "apitch", LOOK, dt);
    const fx = -Math.sin(m.yaw), fz = -Math.cos(m.yaw);
    let l = Math.hypot(ix, iz), wx = 0, wz = 0;
    if (l) {
      m.goal = m.lead = null; // on your own feet again
      wx = (fx * iz - fz * ix) / l;
      wz = (fz * iz + fx * ix) / l;
    } else if (m.lead) {
      // behind the guide, in its tracks, and slowing as you come up with it
      const { at, trail } = m.lead, gap = Math.hypot(at.x - m.x, at.z - m.z);
      while (trail.length > 1 && Math.hypot(trail[0][0] - m.x, trail[0][1] - m.z) < 0.5) trail.shift();
      if (trail.length && gap > 1.7) {
        const dx = trail[0][0] - m.x, dz = trail[0][1] - m.z, d = Math.hypot(dx, dz) || 1;
        [wx, wz, l] = [dx / d, dz / d, Math.min(0.75, (gap - 1.7) / 1.4)];
      }
      if (performance.now() > m.own) { // unless you are looking at something yourself
        const k = 1 - Math.exp(-dt / 0.45);
        m.tYaw += Math.atan2(Math.sin(Math.atan2(m.x - at.x, m.z - at.z) - m.tYaw), Math.cos(Math.atan2(m.x - at.x, m.z - at.z) - m.tYaw)) * k;
        m.tPitch += (-0.05 - m.tPitch) * k;
      }
      m.moved = true;
    } else if (m.goal) {
      const dx = m.goal[0] - m.x, dz = m.goal[1] - m.z, d = Math.hypot(dx, dz);
      if (d < 0.25 || performance.now() > m.goal[2]) m.goal = null;
      else [wx, wz, l] = [dx / d, dz / d, Math.min(1, d)];
    }
    if (l) m.moved = true;
    const run = l && (held.has("ShiftLeft") || held.has("ShiftRight")), pace = (run ? RUN : WALK) * Math.min(1, l);
    const ease = l ? START : STOP;
    m.vx = damp(m.vx, wx * pace, m, "ax", ease, dt);
    m.vz = damp(m.vz, wz * pace, m, "az", ease, dt);
    const [nx, nz] = ground ? (m.lead ? (x, z, ...to) => to : past)(m.x, m.z, ...ground.step(m.x, m.z, m.vx * dt, m.vz * dt)) /* nobody stands in the way of a tour */ : [m.x, m.z];
    // the pace really made, so walking into a wall stops the feet too
    const sp = dt ? Math.hypot(nx - m.x, nz - m.z) / dt : 0;
    if (sp < 0.4 && m.goal && Math.hypot(m.vx, m.vz) > 1) m.goal = null;
    m.x = nx;
    m.z = nz;

    // the walk in the body: strides lengthen with pace, so the beat quickens less than the speed does
    const was = m.phase, here = roomAt(m.x, m.z) ?? "desk";
    if (sp > 0.3 && m.amp < 0.05) m.phase = Math.ceil(m.phase / (4 * Math.PI)) * 4 * Math.PI; // set off from standing tall
    m.amp = damp(m.amp, sp > 0.3 ? Math.min(1.35, 0.3 + sp / 4) : 0, m, "aamp", 0.16, dt);
    if (sp > 0.3) m.phase += dt * 2 * Math.PI * (1.2 + 0.29 * sp);
    const b = reduced ? { x: 0, y: 0 } : bob(m.phase, m.amp);
    if (sp > 0.3 && landed(was, m.phase)) SFX.play("step", { floor: here, side: Math.sin(m.phase / 2) > 0 ? 1 : -1, hard: run ? 1.35 : 1 });
    // the foot lands and the knees give: a small knock on a spring, the thing that gives a walk its weight
    if (sp > 0.3 && landed(was, m.phase)) m.knock -= 0.055 * m.amp;
    m.knock += (-m.give * 420 - m.knock * 30) * dt;
    m.give += m.knock * dt;
    const breath = reduced ? 0 : Math.sin(performance.now() / 780) * 0.004 * (1 - Math.min(1, m.amp));
    const side = sp > 0.3 ? (m.vx * -fz + m.vz * fx) / WALK : 0;
    m.lean += ((reduced ? 0 : -side * 0.007) - m.lean) * (1 - Math.exp(-dt / 0.16));
    if (m.moved) {
      const e = 1 - Math.exp(-dt / 0.35);
      m.y += (EYE - m.y) * e;
      // setting off with the eyes still on a table, they come up to the way ahead
      if (!m.looked && l) m.tPitch += (-0.06 - m.tPitch) * (1 - Math.exp(-dt / 0.4));
      m.fov += (FOV + (run && sp > 3 ? 5 : 0) - m.fov) * e;
    }
    camera.position.set(m.x - fz * b.x, m.y + b.y + (reduced ? 0 : m.give) + breath, m.z + fx * b.x);
    // the eyes hold their point while the head rises and dips
    euler.set(m.pitch - b.y / 6 + (reduced ? 0 : m.give * 0.35), m.yaw, m.lean, ORDER);
    camera.quaternion.setFromEuler(euler);
    if (Math.abs(camera.fov - m.fov) > 0.01) {
      camera.fov = m.fov;
      camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld();
    const cp = Math.cos(m.pitch);
    look.set(m.x + fx * cp * 4, m.y + Math.sin(m.pitch) * 4, m.z + fz * cp * 4);

    // through a doorway the page follows; into the cinema's, you are shown to your seat
    const room = ROOM_OF_ROUTE[path], near = (a, z0, z1) => a > z0 && a < z1;
    const seat = (here === "museum" && m.x < 0.62 && near(m.z, -22, -18.5)) || (here === "studio" && m.z < -11.35 && near(m.x, -14, -10.5));
    const to = seat ? "/experience" : here !== "cinema" && here !== room ? ROOMS[here].route : null;
    if (to && m.going !== to) {
      m.going = to;
      window.dispatchEvent(new CustomEvent("centre:navigate", { detail: to }));
    }
    const aim = to ? null : aimOf(THINGS[here], m.x, m.z, fx, fz);
    const s = getCentre();
    if (s.aim !== aim) setCentre({ aim });
    if (m.moved && !s.walked) setCentre({ walked: true });
  },
};
