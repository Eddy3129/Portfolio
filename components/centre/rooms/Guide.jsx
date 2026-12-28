"use client";

// The guide: the same robot from the waist up, on two wheels it balances over. It waits on its charging plate by the
// counter. Sent for (lib/centre/tour.js), it comes to you, leads the way through the building at a walking pace, looks
// back, waits if you fall behind, and says something of the place it has brought you to; then it goes home by itself.
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { crowd } from "@/lib/centre/crowd";
import { alongWay, routeOver } from "@/lib/centre/route";
import { inSight } from "@/lib/centre/sight";
import { getCentre, setCentre } from "@/lib/centre/store";
import { again, DOCK, placeOf } from "@/lib/centre/tour";
import { feet } from "@/lib/centre/useOnFoot";
import { roomAt } from "@/lib/centre/world";
import { SFX } from "@/lib/sfx";
import { Android, pose, rest, STAND, WHEEL } from "./Android";
import { blink, chatter, ease, lookAt } from "./Staff";

const { sin, cos, min, max, abs, PI, hypot, atan2 } = Math;
const clamp = (x, a = 0, b = 1) => min(b, max(a, x)), mix = (a, b, k) => a + (b - a) * k, wrap = (a) => atan2(sin(a), cos(a));

export default function Guide({ ground, reduced }) {
  const root = useRef(), body = useRef(null), q = useRef(rest()), m = useRef(null);
  if (m.current === null) m.current = { ...DOCK, v: 0, turn: 0, tilt: 0, was: 0, spin: [0, 0], way: null, phase: "home", tour: null, t: 0, alone: 0, wait: 0, beckon: -9 };
  const plate = useMemo(() => ({ disc: new THREE.MeshStandardMaterial({ color: "#23201d", roughness: 0.5 }), rim: new THREE.MeshStandardMaterial({ color: "#b8904f", roughness: 0.3, metalness: 0.85 }) }), []);
  useFrame(({ camera, clock }, dtRaw) => {
    const s = m.current, g = ground.current, b = body.current, dt = min(dtRaw, 0.05), t = clock.elapsedTime, st = getCentre();
    if (!g || !b) return;
    if (process.env.NODE_ENV === "development") window.__guide = s;
    const you = [camera.position.x, camera.position.z], far = hypot(you[0] - s.x, you[1] - s.z), walking = st.onFoot;
    // room for its shoulders, and round you rather than through you
    const roomy = (x, z) => g.free(x, z) && g.free(x + 0.15, z) && g.free(x - 0.15, z) && g.free(x, z + 0.15) && g.free(x, z - 0.15);
    const way = (from, to, shy = false) => { const free = shy ? (x, z) => roomy(x, z) && hypot(x - you[0], z - you[1]) > 0.75 && hypot(x - crowd.visitor.x, z - crowd.visitor.z) > 0.6 : roomy; return routeOver(free, g.near(...from), g.near(...to)); };
    const go = (phase) => { s.phase = phase; s.t = 0; s.wait = 0; };
    const home = () => { feet.lead(null); go("home"); s.tour = null; s.way = null; setCentre({ tour: null, touring: null }); };
    s.t += dt;

    // ---- what it is about ----
    const asked = st.tour;
    if (asked?.phase === "fetch" && asked !== s.asked) { s.asked = asked; s.tour = asked.to; s.way = null; go(far < 2.6 ? "lead" : "fetch"); s.beckon = t; SFX.ready && SFX.play("servo"); }
    if (!asked && s.tour && (s.phase === "fetch" || s.phase === "lead")) home();
    const place = s.tour && placeOf(s.tour);
    s.alone = (s.phase === "fetch" || s.phase === "lead") && !walking ? s.alone + dt : 0;
    if (s.alone > 1.5) home(); // you have sat down, or gone another way
    let pace = 0, face = null, look = null;
    if (s.phase === "fetch") {
      pace = 1.9;
      if (!s.way || hypot(s.meet[0] - you[0], s.meet[1] - you[1]) > 2.4) {
        const on = way(you, place.at);
        if (!on) { home(); return; }
        s.meet = alongWay(on, 1.5);
        s.way = way([s.x, s.z], s.meet, true) ?? way([s.x, s.z], s.meet);
      }
      feet.lead({ at: s, trail: [] }); // the eyes follow it in
      look = you;
      if (!s.way || (hypot(s.meet[0] - s.x, s.meet[1] - s.z) < 0.35 && abs(s.v) < 0.5) || s.t > 14) { s.way = null; s.beckon = t; go("lead"); }
    }
    if (s.phase === "lead") {
      if (!s.way) {
        s.way = way([s.x, s.z], place.at, true) ?? way([s.x, s.z], place.at);
        if (!s.way) { home(); return; }
        s.end = s.way[s.way.length - 1];
        s.trail = [[s.x, s.z]];
        feet.lead({ at: s, trail: s.trail });
        if (st.tour?.phase !== "lead") setCentre({ tour: { to: s.tour, phase: "lead" } });
      }
      const crumb = s.trail[s.trail.length - 1];
      if (!crumb || hypot(crumb[0] - s.x, crumb[1] - s.z) > 0.25) s.trail.push([s.x, s.z]);
      // no faster than you come: it slows as you drop back, and stops to wait
      pace = 1.3 * clamp((3.9 - far) / 1.3);
      s.wait = pace < 0.1 ? s.wait + dt : 0;
      if (s.wait > 25) home();
      if (pace < 0.4 || t % 5.5 < 1.1) look = you;
      if (hypot(s.end[0] - s.x, s.end[1] - s.z) < 0.3) {
        go("there");
        s.told = false;
        s.way = null;
        SFX.ready && SFX.play("servo");
      }
    }
    if (s.phase === "there") {
      face = atan2(s.x - you[0], s.z - you[1]);
      look = you;
      if (!s.told && walking && (s.t > 0.7 || s.t > 0.3 && abs(wrap(face - s.yaw)) < 0.3)) {
        s.told = true;
        setCentre({ tour: null, touring: s.tour, talk: { who: "guide", line: place.line, ask: place.ask, live: true, from: 0 } });
      }
      if (s.t > 1.6) feet.lead(null);
      // you are up close to something: it waits, however long, and when you step back it asks what next
      if (s.told && !walking) {
        s.busy = (s.busy ?? 0) + dt;
        s.t = 2;
        if (st.exhibit >= 0) s.saw = st.exhibit;
      } else if (s.busy) {
        if (s.busy > 0.5 && !st.talk && !st.tour && roomAt(...you) === roomAt(s.x, s.z)) setCentre({ talk: { who: "guide", ...again(s.tour, s.saw), live: true, from: 0 } });
        s.busy = 0;
      }
      if (s.told && s.t > 4 && st.talk?.who !== "guide" && (far > 9 || s.t > 60 || (walking && roomAt(...you) !== roomAt(s.x, s.z)))) home();
    }
    if (s.phase === "home") {
      const off = hypot(DOCK.x - s.x, DOCK.z - s.z);
      if (off > 0.3) {
        pace = 1.5;
        if (!root.current.visible) Object.assign(s, DOCK, { v: 0, way: null }); // nobody is looking
        else if (!s.way) { s.way = way([s.x, s.z], [DOCK.x, DOCK.z], true) ?? way([s.x, s.z], [DOCK.x, DOCK.z]); if (!s.way) Object.assign(s, DOCK); }
      } else { s.way = null; face = DOCK.yaw; if (far < 4.5 && walking) look = you; }
    }

    // ---- driving: toward a point a little way along, turning on its wheels ----
    let want = 0, turn = 0;
    if (s.way) {
      while (s.way.length > 1 && hypot(s.way[1][0] - s.x, s.way[1][1] - s.z) < 0.4 && s.way.length > 2) s.way.shift();
      s.way[0] = [s.x, s.z];
      const [ax, az] = alongWay(s.way, 0.6), end = s.way[s.way.length - 1], left = s.way.length > 2 ? 9 : hypot(end[0] - s.x, end[1] - s.z);
      turn = hypot(ax - s.x, az - s.z) > 0.04 ? wrap(atan2(s.x - ax, s.z - az) - s.yaw) : 0;
      want = pace * clamp(1.25 - abs(turn) * 1.1) * clamp(left / 0.7, 0.18);
    }
    if (face !== null) turn = wrap(face - s.yaw);
    s.v += clamp(want - s.v, -2 * dt, 1.3 * dt);
    s.turn += (clamp(turn * 3.2, -2.3, 2.3) - s.turn) * (1 - Math.exp(-dt / 0.16));
    s.yaw += s.turn * dt;
    s.x -= sin(s.yaw) * s.v * dt;
    s.z -= cos(s.yaw) * s.v * dt;
    [-1, 1].forEach((side, i) => { s.spin[i] -= ((s.v + side * s.turn * WHEEL.x) * dt) / WHEEL.r; });
    crowd.guide.x = s.x;
    crowd.guide.z = s.z;
    root.current.visible = inSight(camera).includes(roomAt(s.x, s.z));
    if (!root.current.visible) return;
    root.current.position.set(s.x, 0, s.z);
    root.current.rotation.y = s.yaw;

    // ---- the body: it leans into its starts and stops, and never stands quite still over its wheels ----
    const push = (s.v - s.was) / max(dt, 0.001);
    s.was = s.v;
    s.tilt += (clamp(push * 0.09 + s.v * 0.045, -0.16, 0.2) + (reduced ? 0 : sin(t * 1.9) * 0.006) - s.tilt) * (1 - Math.exp(-dt / 0.2));
    const to = rest(), chat = st.talk?.who === "guide", docked = s.phase === "home" && !s.way;
    to.wheel = { tilt: s.tilt, spin: s.spin };
    to.hip = [0, STAND + 0.02, 0];
    to.lean = -s.tilt * 0.45 + 0.03;
    to.sway = clamp(s.turn * s.v * 0.05, -0.08, 0.08);
    const breathe = reduced ? 0 : sin(t * 1.7) * 0.008, back = look && !docked ? wrap(atan2(s.x - look[0], s.z - look[1]) - s.yaw) : 0;
    if (s.phase === "lead" && look) to.twist = clamp(back, -0.7, 0.7); // over the shoulder
    to.look = look ? lookAt(s.x, s.z, s.yaw, look, camera.position.y, 1.7) : [clamp(s.turn * 0.35, -0.5, 0.5), -0.04, 0];
    to.look[0] = clamp(to.look[0] - to.twist, -1.15, 1.15);
    to.look[1] += to.lean + s.tilt;
    if (chat && !reduced) { to.look[1] += sin(t * 5) * 0.02; to.look[2] = 0.05 * sin(t * 0.8); }
    // arms a little out, as one balancing; a beckoning hand on setting off; an open one toward what it speaks of
    to.hands = to.hands.map((h, i) => ({ ...h, at: [(i ? 1 : -1) * (0.27 + abs(s.turn) * 0.02), 0.89 + breathe, -0.1 - s.v * 0.05], turn: [-1.0, 0, (i ? -1 : 1) * 1.2], curl: 0.4 }));
    const calls = t - s.beckon, show = s.phase === "there" && s.told && (chat || s.t < 6);
    if (show || (calls > 0.2 && calls < 2.2 && s.phase !== "home")) {
      const target = show ? place.show : alongWay(s.way ?? [[s.x, s.z], place.at], 4);
      const a = wrap(atan2(s.x - target[0], s.z - target[1]) - s.yaw), i = a > 0 ? 0 : 1, side = i ? 1 : -1, r = clamp(-a, -1.8, 1.8), wave = show || reduced ? 0 : sin(calls * 6) * 0.05;
      to.hands[i] = { at: [side * 0.2 + sin(r) * 0.42, 1.29 + wave, -cos(r) * 0.42], turn: [0.1 + wave * 3, -r, -side * 2.2], tip: 0, curl: 0.1 };
      if (show) to.twist = clamp(a, -1, 1) * 0.3;
    }
    to.eyes = docked && !look ? 0.3 + 0.1 * sin(t * 1.2) : blink(t, 4) * (chat && st.talk.live ? 0.72 + 0.28 * chatter(t) : 1);
    ease(q.current, to, dt, 0.24);
    q.current.wheel = to.wheel;
    pose(b, q.current);
  });
  return (
    <>
      <group ref={root}><Android bodyRef={body} colour="#4a4c50" wheeled /></group>
      <group position={[DOCK.x, 0.026, DOCK.z]}>
        <mesh material={plate.disc} position-y={0.006} raycast={() => null}><cylinderGeometry args={[0.42, 0.44, 0.012, 48]} /></mesh>
        <mesh material={plate.rim} position-y={0.013} rotation-x={PI / 2} raycast={() => null}><torusGeometry args={[0.4, 0.006, 8, 64]} /></mesh>
      </group>
    </>
  );
}
