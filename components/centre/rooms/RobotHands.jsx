"use client";

// The visitor's own arms, when they sit down to type: a robot's. They hang from shoulders just below the eyes, come up
// over the desk's edge as the visitor settles, rest on the home row, and strike each letter as it is typed with the
// finger a touch typist would use. Standing up, they drop out of sight.
// The arms themselves are in Robot.jsx.
import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { getCentre } from "@/lib/centre/store";
import { LIVE } from "@/lib/centre/bake";
import { DESK } from "@/lib/centre/world";
import { fingerFor, HOME } from "@/lib/centre/fingers";
import { Arms, KNUCKLE, newRig, PAD, setArm, setFinger, SIDES } from "./Robot";

const v = () => new THREE.Vector3(), m4 = () => new THREE.Matrix4();
const A = v(), B = v(), C = v(), P = v(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, "YXZ"), ONE = new THREE.Vector3(1, 1, 1);
const eyes = v(), HERE = new THREE.Vector3(DESK.machine.x, DESK.machine.y, DESK.machine.z), hand = m4(), back = m4();

// keys: the typewriter's KEYS ({ ch, x, y, z }) with the space bar last; `presses` is the queue of keys just struck,
// `dip` how far through its dip each key is; `task`, while the letter is posted, what each hand holds and how
// (lib/centre/post.js): the fingertips' places round that point, index to little finger and the thumb
const GRIP = {
  pinch: [[-0.003, 0, -0.004], [0.014, 0.001, -0.006], [0.031, 0.012, 0.002], [0.045, 0.018, 0.012], [-0.014, 0, 0.014]],
  flat: [[-0.012, 0, -0.012], [0.007, 0, -0.016], [0.026, 0, -0.01], [0.042, 0, 0.004], [-0.034, 0, 0.022]],
  grasp: [[0.002, 0, -0.013], [0.011, -0.012, -0.009], [0.014, -0.024, -0.001], [0.03, -0.018, 0.01], [-0.012, 0.002, 0.005]],
};
export default function RobotHands({ keys, presses, dip, task, reduced }) {
  const rig = useRef(null);
  if (rig.current === null) rig.current = newRig();
  const root = useRef(), up = useRef(0);
  const st = useRef(null);
  if (st.current === null) {
    const at = (ch) => keys.find((k) => k.ch === ch), space = keys[keys.length - 1];
    st.current = SIDES.map((s) => {
      const home = HOME[s].map(at).map((k) => new THREE.Vector3(k.x, k.y, k.z)).concat(new THREE.Vector3(s * 0.034, space.y, space.z));
      const centre = new THREE.Vector3((home[0].x + home[3].x) / 2, home[0].y + 0.036, home[0].z + 0.066);
      return { s, home, centre, at: centre.clone(), show: centre.clone(), tips: home.map((h) => h.clone()), key: [-1, -1, -1, -1, -1], hold: [0, 0, 0, 0, 0], busy: 0 };
    });
  }

  useFrame(({ clock, camera }, dtRaw) => {
    const c = getCentre();
    const dt = Math.min(dtRaw, 0.05), now = clock.elapsedTime, posting = c.desk === "posting" || c.desk === "posted", seated = (c.desk === "typing" && c.arrived) || (posting && up.current > 0);
    // up over the desk once settled; down again, quicker, to stand up ; they stay up to post the letter
    up.current = reduced ? +seated : THREE.MathUtils.clamp(up.current + (seated ? dt / 1.1 : -dt / 0.45), 0, 1);
    const risen = THREE.MathUtils.smootherstep(up.current, 0, 1), away = risen < 0.98;
    root.current.visible = up.current > 0;
    const struck = presses.current.splice(0);
    if (!root.current.visible) return;
    eyes.copy(camera.position).sub(HERE);
    // the keys struck since the last frame go to the fingers that own them
    for (const key of struck) {
      const [s, f] = fingerFor(key), h = st.current[s < 0 ? 0 : 1];
      h.key[f] = key;
      h.hold[f] = 0.1;
      h.busy = 1;
    }
    st.current.forEach((h, side) => {
      const { s } = h;
      h.busy = Math.max(0, h.busy - dt / 0.6);
      // the hand leans toward whatever its fingers are reaching for
      A.copy(h.centre);
      for (let f = 0; f < 4; f++) if (h.hold[f] > 0) { const k = keys[h.key[f]]; A.x += (k.x - h.home[f].x) * 0.6; A.y += (k.y - h.home[f].y) * 0.6; A.z += (k.z - h.home[f].z) * 0.6; }
      if (!reduced) { A.y += Math.sin(now * 1.1 + side) * 0.0012; A.x += Math.sin(now * 0.7 + side * 2) * 0.0008; }
      const job = task.current?.[side] ?? null;
      if (job) A.set(job[0][0] + s * 0.014, job[0][1] + (job[1] === "grasp" ? 0.03 : 0.042), job[0][2] + 0.066);
      // from one thing to the next the hand travels; on it, it goes where the thing goes
      h.keep = job ? Math.min(1, (h.job === job[1] + (h.at.distanceTo(A) > 0.05) ? h.keep : 0) + dt / 0.22) : 0;
      if (job) h.job = job[1] + (h.at.distanceTo(A) > 0.05);
      h.at.lerp(A, reduced ? 1 : 1 - Math.exp(-dt / (job ? 0.07 - 0.052 * h.keep : 0.05)));
      if (away) h.at.copy(A);
      // from beside the knees, up and over the desk's edge, and down onto the keys; the second hand a moment later
      const rise = THREE.MathUtils.smootherstep(up.current * 1.18 - (side ? 0.18 : 0), 0, 1);
      P.set(s * 0.21, eyes.y - 0.55, posting ? 0.72 : eyes.z + 0.36); // the head leans in over the keys: the shoulders stay back
      h.show.lerpVectors(P, h.at, rise);
      h.show.y += Math.sin(rise * Math.PI) * 0.16;
      E.set((job ? -0.22 : -0.1) + (1 - rise) * 0.75, s * (0.17 - (1 - rise) * 0.1), s * -0.06);
      h.turn ??= new THREE.Quaternion().setFromEuler(E);
      h.turn.slerp(Q.setFromEuler(E), 1 - Math.exp(-dt / 0.06));
      hand.compose(h.show, h.turn, ONE);
      back.copy(hand).invert();

      for (let f = 0; f < 5; f++) {
        const tip = h.tips[f], K = KNUCKLE[f];
        // where the tip should be: on its key, riding it down; or over its home key, with now and then a slow ripple
        if (job && !away) {
          const g = GRIP[job[1]][f];
          B.set(job[0][0] + g[0] * s, job[0][1] + g[1] + PAD, job[0][2] + g[2]);
          // reaching for it the fingers come with the hand; there, they close
          C.set(K[0] * s * 1.1, K[1] - 0.034, K[2] - (f === 4 ? 0.05 : 0.066)).applyMatrix4(hand);
          B.lerp(C, THREE.MathUtils.smoothstep(h.show.distanceTo(A.set(job[0][0] + s * 0.014, job[0][1] + 0.042, job[0][2] + 0.066)), 0.02, 0.09));
          tip.lerp(B, 1 - Math.exp(-dt / 0.02));
        } else if (h.hold[f] > 0 && !reduced) {
          h.hold[f] -= dt;
          const k = keys[h.key[f]];
          B.set(f === 4 ? h.home[4].x : k.x, k.y + PAD - Math.sin((dip.current[h.key[f]] ?? 0) * Math.PI) * 0.006, k.z);
          // coming from another key it arrives over it, not through its neighbours
          B.y += Math.min(0.012, Math.hypot(tip.x - B.x, tip.z - B.z) * 0.8);
          tip.lerp(B, 1 - Math.exp(-dt / 0.014));
        } else {
          B.set(K[0] * s * 1.15, K[1] - 0.042, K[2] - (f === 4 ? 0.055 : 0.06)).applyMatrix4(hand); // open, on its way up
          if (rise > 0.7) {
            const beat = reduced ? 0 : Math.max(0, Math.sin(now * 5 - (3 - f) * 0.7 - side * 1.1)) ** 3 * (Math.sin(now * 0.45 + side) > 0.86 ? 1 : 0);
            C.copy(h.home[f]);
            C.y += PAD + 0.004 + beat * 0.011 * (1 - h.busy);
            B.lerp(C, THREE.MathUtils.smoothstep(rise, 0.7, 1));
          }
          tip.lerp(B, reduced || away ? 1 : 1 - Math.exp(-dt / 0.045));
        }
        setFinger(rig.current, side, f, hand, back, tip);
      }

      // the arm, from a shoulder under the eyes
      setArm(rig.current, side, hand, A.set(eyes.x + s * 0.235, eyes.y - 0.22, posting ? 0.66 : eyes.z + 0.36));
      rig.current.lamps[side].scale.setScalar(0.75 + h.busy * 0.6);
    });
    for (const set of rig.current.bones) for (const mesh of set) mesh.instanceMatrix.needsUpdate = true;
  });

  return <group ref={root} userData={LIVE} visible={false}><Arms rig={rig} /></group>;
}
