"use client";

// Another visitor in the museum: goes from work to work and stands before each, a hand to the chin. Whenever you are
// being shown round, or are up close to a work, it takes itself off to a quiet corner, out of the guide's way and yours.
import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { crowd } from "@/lib/centre/crowd";
import { routeOver } from "@/lib/centre/route";
import { inSight } from "@/lib/centre/sight";
import { getCentre } from "@/lib/centre/store";
import { rolled, stride, strider } from "@/lib/centre/strider";
import { localTo, PLINTHS } from "@/lib/centre/world";
import { Android, pose, rest, STAND } from "./Android";
import { blink, chatter, ease, lookAt } from "./Staff";

const { sin, cos, min, hypot, atan2, PI } = Math;
const clamp = (x, a = 0, b = 1) => min(b, Math.max(a, x)), wrap = (a) => atan2(sin(a), cos(a));
const CORNER = { x: 19.4, z: -16.2, face: 1.0 }; // by the wall, away from every way through
const ORDER = [3, 5, 2, 6, 0, 4, 1]; // the works, in no particular order

export default function Stroller({ ground, reduced }) {
  const root = useRef(), body = useRef(null), q = useRef(rest()), m = useRef(null);
  if (m.current === null) m.current = { w: strider(crowd.visitor.x, crowd.visitor.z, 0), n: 0, wait: 0, way: null, off: false };
  useFrame(({ camera, clock }, dtRaw) => {
    const s = m.current, w = s.w, g = ground.current, b = body.current, t = clock.elapsedTime, dt = min(dtRaw, 0.05), st = getCentre();
    if (!g || !b) return;
    if (!g || !b) return;
    if (process.env.NODE_ENV === "development") window.__stroller = s;
    const seen = inSight(camera).includes("museum");
    root.current.visible = seen;
    if (!seen) return;
    const off = !!st.tour || st.touring !== null || st.exhibit >= 0, i = ORDER[s.n], p = PLINTHS[i], v = localTo(i, 0.7, 2.7);
    if (off !== s.off) { s.off = off; s.way = null; s.wait = 0; }
    const to = off ? [CORNER.x, CORNER.z] : [v.x, v.z], face = off ? CORNER.face : atan2(w.x - p.x, w.z - p.z);
    const roomy = (x, z) => g.free(x, z) && g.free(x + 0.12, z) && g.free(x - 0.12, z) && g.free(x, z + 0.12) && g.free(x, z - 0.12);
    s.way ??= (reduced ? null : routeOver(roomy, g.near(w.x, w.z), g.near(...to))) ?? [[w.x, w.z]];
    while (s.way.length > 1 && hypot(s.way[0][0] - w.x, s.way[0][1] - w.z) < 0.4) s.way.shift();
    const chat = st.talk?.who === "visitor", dx = camera.position.x - w.x, dz = camera.position.z - w.z, far = hypot(dx, dz), ahead = (-sin(w.yaw) * dx - cos(w.yaw) * dz) / (far || 1);
    const held = chat || (!off && far < 1.3 && ahead > 0.3), last = s.way.length === 1;
    const there = stride(w, dt, { goal: held ? null : s.way[0], face: last ? face : null, pace: off ? 1.15 : 0.95, through: !last });
    if (there && last && !off && !chat && !reduced && (s.wait += dt) > 11) { s.n = (s.n + 1) % ORDER.length; s.wait = 0; s.way = null; }
    for (const f of w.feet) f.fell = false;
    crowd.visitor.x = w.x;
    crowd.visitor.z = w.z;
    root.current.position.set(w.x, 0, w.z);
    root.current.rotation.y = w.yaw;

    const pose_ = rest(), c = cos(w.yaw), n = sin(w.yaw), going = clamp(w.v / 0.9), roll = [rolled(w, 0), rolled(w, 1)];
    pose_.feet = w.feet.map((f, k) => { const x = f.x - w.x, z = f.z - w.z; return { x: x * c - z * n, y: 0, z: x * n + z * c, yaw: wrap(f.yaw - w.yaw), lift: f.lift, pitch: roll[k].pitch, rise: roll[k].rise }; });
    // how far the left leg is ahead of the right, -1 to 1, and which of them bears the weight
    const lead = clamp((roll[0].ahead - roll[1].ahead) / 2, -1, 1) * going, bears = (w.feet[0].from ? sin(PI * w.feet[0].u) : 0) - (w.feet[1].from ? sin(PI * w.feet[1].u) : 0);
    // the hips ride over the standing leg and highest as it passes under; they turn with the leading leg, the
    // shoulders against it, and the arms go with the shoulders
    pose_.hip = [bears * 0.022 * going, STAND + (0.012 - 0.036 * lead * lead) * going + (going ? 0 : 0.0025 * sin(t * 1.6)), 0.012 * going];
    pose_.sway = -bears * 0.03 * going;
    pose_.lean = 0.03 + 0.03 * going;
    pose_.twist = lead * 0.17;
    pose_.hands = pose_.hands.map((h, k) => {
      const side = k ? 1 : -1, swing = side * lead * 0.27, fore = Math.max(0, swing); // forward with the other leg
      return { ...h, at: [side * (0.255 - fore * 0.14), 0.845 + fore * 0.42 + Math.max(0, -swing) * 0.13, -0.07 - swing], turn: [-1.25 + fore * 2.3 + Math.min(0, swing) * 1.3, 0, -side * 1.3], curl: 0.5, out: 0.2 };
    });
    const looking = there && last && !off && !chat;
    if (looking && s.wait > 1.2) {
      // one arm across, the other hand to the chin
      pose_.hands[1] = { at: [0.05, 1.5, -0.19], turn: [1.0, 0.55, -1.1], tip: 0, curl: 0.62, out: 0.25 };
      pose_.hands[0] = { at: [0.09, 1.17, -0.21], turn: [0.05, -1.25, 1.2], tip: 0, curl: 0.4, out: 0.5 };
      pose_.lean = 0.07;
      pose_.sway = 0.02 * sin(t * 0.5);
    }
    const you = [camera.position.x, camera.position.z];
    pose_.look = chat || (far < 2.4 && ahead > -0.1 && !looking) ? lookAt(w.x, w.z, w.yaw, you, camera.position.y) : looking ? lookAt(w.x, w.z, w.yaw, [p.x + sin(t * 0.4) * 0.4, p.z], 1.15) : [sin(t * 0.5) * 0.15, -0.03, 0];
    pose_.look[0] -= pose_.twist;
    pose_.look[1] += pose_.lean;
    if (looking) pose_.look[2] = 0.07 * sin(t * 0.33);
    pose_.eyes = blink(t, 2) * (chat && st.talk.live ? 0.72 + 0.28 * chatter(t) : 1);
    ease(q.current, pose_, dt, going > 0.1 ? 0.07 : 0.26);
    if (going > 0.1) for (const k of ["twist", "sway"]) q.current[k] += (pose_[k] - q.current[k]) * 0.6; // no lag behind the feet
    pose(b, q.current);
  });
  return <group ref={root}><Android bodyRef={body} colour="#5a1f22" /></group>;
}
