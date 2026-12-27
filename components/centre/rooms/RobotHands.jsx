"use client";

// The visitor's own arms, when they sit down to type: a robot's. They hang from shoulders just below the eyes, come up
// over the desk's edge as the visitor settles, rest on the home row, and strike each letter as it is typed with the
// finger a touch typist would use. Standing up, they drop out of sight.
// Pale shells over a graphite frame, steel pins through the joints, rubber fingertips, a lamp on the back of the hand.
// The finger bones are instanced (ten of each), so both hands together cost about twenty draws.
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { getCentre } from "@/lib/centre/store";
import { LIVE } from "@/lib/centre/bake";
import { DESK } from "@/lib/centre/world";
import { worn } from "@/lib/centre/worn";
import { BONES, fingerFor, HOME, reach } from "@/lib/centre/fingers";

const S = (color, roughness, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
const M = {
  shell: worn(S("#a9a6a0", 0.32, 0.05), { print: 0.16, scratch: 0.2, grime: 0.14, env: 0.4, glint: 0.7 }),
  // the fingers' skin: milky silicone, which the lamp shines a little way into
  skin: worn(S("#a8927f", 0.5), { print: 0.1, scratch: 0.04, grain: 0.14, grime: 0.12, bump: 0.7, through: [1, 0.4, 0.2], env: 0.3 }),
  frame: worn(S("#24272b", 0.38, 0.7), { print: 0.14, scratch: 0.3, env: 0.6 }),
  steel: worn(S("#a4a8ad", 0.22, 0.97), { print: 0.08, scratch: 0.25, env: 0.7, glint: 0.6 }),
  rubber: worn(S("#4a3a33", 0.7), { print: 0, scratch: 0, grain: 0.15, bump: 1, through: [1, 0.35, 0.2], env: 0.2 }),
  brass: worn(S("#b8904f", 0.28, 0.9), { print: 0.14, env: 0.5, glint: 0.6 }),
};
const SIDES = [-1, 1];
const R = [0.0079, 0.0069, 0.0061]; // a finger's thickness, bone by bone
const PAD = 0.0045; // the fingertip's rubber, under the bone's end
const PALM = 0.078; // knuckles to wrist
const LINK = 0.2, REACH = 0.245; // each half of the arm: as it is modelled, and stretched to the length it is
// each knuckle in the hand's frame, for the right hand (index on the inside, x negative); the left is its mirror
const KNUCKLE = [[-0.029, 0, -0.001], [-0.0095, 0.002, -0.005], [0.0095, 0.001, -0.002], [0.028, -0.002, 0.007], [-0.035, -0.009, 0.05]];

// ---- parts, each merged to one geometry a material; bones run from their joint at the origin along -z ----
const plain = (g) => { const n = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(n.attributes)) if (k !== "position" && k !== "normal") n.deleteAttribute(k); return n; };
const put = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => plain(g).applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
const cyl = (r0, r1, h, seg = 20) => new THREE.CylinderGeometry(r0, r1, h, seg);
const across = (r, w, x, y, z, seg) => put(cyl(r, r, w, seg), x, y, z, 0, 0, Math.PI / 2);
const along = (r0, r1, len, x, y, z, seg) => put(cyl(r1, r0, len, seg), x, y, z - len / 2, -Math.PI / 2);
const all = (...g) => mergeGeometries(g);
// a turned shell round the -z axis: [how far along, radius] pairs
const turned = (pts, seg = 24) => put(new THREE.LatheGeometry(pts.map(([l, r]) => new THREE.Vector2(r, l)), seg), 0, 0, 0, -Math.PI / 2);

function bone(k, len) {
  const r = R[k], tip = k === 2, a = r * 0.95, b = tip ? len * 0.62 : len - r * 0.92;
  return {
    frame: all(across(r * 0.86, r * 1.5, 0, 0, 0), along(r * 0.62, r * 0.55, len - r * 0.6, 0, 0, 0, 14)),
    // drawn in at both ends with a bevel, and a hairline seam a third of the way along
    skin: turned([[a, r * 0.6], [a + 0.0004, r * 0.92], [a + 0.0016, r * 1.04], [a + (b - a) * 0.32, r * 1.05], [a + (b - a) * 0.33, r * 0.98], [a + (b - a) * 0.36, r * 0.98], [a + (b - a) * 0.37, r * 1.04], [b - 0.0014, r * 0.96], [b - 0.0002, r * 0.86], [b, r * 0.55]]),
    steel: all(across(r * 0.42, r * 2.02, 0, 0, 0, 14), ...[-1, 1].map((s) => along(0.0006, 0.0006, len * 0.9, s * r * 0.45, -r * 0.92, 0, 6))),
    ...(tip && { rubber: all(turned([[b - 0.0006, r * 0.7], [b, r * 0.97], [len - r * 0.7, r * 0.98], [len - r * 0.3, r * 0.8], [len - r * 0.05, r * 0.48], [len + r * 0.05, 0.0001]]), ...[0, 1, 2].map((i) => across(r * 0.12, r * 1.1, 0, -r * 0.93, -(b + 0.0018 + i * 0.0018), 8))) }),
  };
}
// the hand: s is its side
function palm(s) {
  const back = new THREE.Shape(); // seen from above: x across, y toward the fingers
  [[-0.036, 0.0], [-0.032, 0.008], [0.026, 0.004], [0.034, -0.006], [0.029, -0.036], [0.017, -0.066], [-0.015, -0.066], [-0.034, -0.042]].forEach(([x, y], i) => (i ? back.lineTo(x * s, y) : back.moveTo(x * s, y)));
  back.closePath();
  const slab = (depth, bevel, shrink, y) => {
    const g = new THREE.ExtrudeGeometry(back, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -shrink, bevelSegments: 4, curveSegments: 6 });
    return put(g, 0, y, 0.004, -Math.PI / 2);
  };
  return {
    shell: all(slab(0.003, 0.003, 0.0115, 0.003), ...KNUCKLE.slice(0, 4).map(([x, , z]) => put(new RoundedBoxGeometry(0.0135, 0.005, 0.017, 3, 0.0022), x * s, 0.0075, z + 0.0125))),
    frame: all(slab(0.011, 0.002, 0.004, -0.0115), ...KNUCKLE.slice(0, 4).map(([x, y, z]) => put(new RoundedBoxGeometry(0.0125, 0.012, 0.018, 2, 0.002), x * s, y - 0.001, z + 0.011)), put(new RoundedBoxGeometry(0.018, 0.014, 0.024, 2, 0.003), KNUCKLE[4][0] * s * 0.86, -0.008, 0.062), put(new THREE.SphereGeometry(0.0155, 24, 16), 0, 0, PALM)),
    steel: all(across(0.0032, 0.074, 0, -0.001, 0.011, 14), ...[-0.012, 0, 0.012].map((x) => along(0.0011, 0.0011, 0.03, x, -0.0145, PALM - 0.01, 8)), ...[[-0.014, 0.026], [0.014, 0.026], [-0.006, 0.054], [0.007, 0.054]].map(([x, z]) => put(cyl(0.0019, 0.0019, 0.0014, 6), x * s, 0.0092, z)), ...[-0.026, 0.0255].map((x) => along(0.0014, 0.0014, 0.034, x * s, 0.0035, 0.054, 10))),
  };
}
const FORE = {
  shell: turned([[0.03, 0.013], [0.032, 0.0185], [0.05, 0.0225], [0.1, 0.0215], [0.155, 0.0165], [0.163, 0.0145], [0.164, 0.01]], 32),
  frame: all(across(0.0165, 0.034, 0, 0, 0, 28), along(0.0115, 0.0105, LINK - 0.008, 0, 0, 0), along(0.0155, 0.0155, 0.008, 0, 0, -(LINK - 0.022))),
  steel: all(across(0.0075, 0.043, 0, 0, 0), along(0.0032, 0.0032, 0.15, 0, -0.024, -0.02, 12), along(0.0125, 0.0125, 0.004, 0, 0, -(LINK - 0.034), 28)),
  brass: along(0.0232, 0.0232, 0.0025, 0, 0, -0.066, 32),
};
const UPPER = {
  shell: turned([[0.03, 0.013], [0.032, 0.02], [0.05, 0.0235], [0.13, 0.0225], [0.166, 0.0185], [0.168, 0.012]], 32),
  frame: all(across(0.0185, 0.038, 0, 0, 0, 28), along(0.0125, 0.0125, LINK, 0, 0, 0)),
  steel: all(across(0.0085, 0.047, 0, 0, 0), along(0.0036, 0.0036, 0.15, 0.021, -0.012, -0.025, 12), along(0.0055, 0.0055, 0.075, 0.021, -0.012, -0.025, 14)),
};
const v = () => new THREE.Vector3(), m4 = () => new THREE.Matrix4();
const A = v(), B = v(), C = v(), X = v(), Yv = v(), Z = v(), P = v(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, "YXZ"), ONE = new THREE.Vector3(1, 1, 1);
const eyes = v(), HERE = new THREE.Vector3(DESK.machine.x, DESK.machine.y, DESK.machine.z), hand = m4(), back = m4(), joint = m4(), T = m4();
// a frame at `from` whose -z runs to `to`, its x square to the plane the arm bends in
function linkAt(out, from, to, pole) {
  Z.subVectors(from, to).normalize();
  X.crossVectors(pole, Z).normalize();
  Yv.crossVectors(Z, X);
  return out.makeBasis(X, Yv, Z.multiplyScalar(REACH / LINK)).setPosition(from);
}

// keys: the typewriter's KEYS ({ ch, x, y, z }) with the space bar last; `presses` is the queue of keys just struck,
// `dip` how far through its dip each key is; `task`, while the letter is posted, what each hand holds and how
// (lib/centre/post.js): the fingertips' places round that point, index to little finger and the thumb
const GRIP = {
  pinch: [[-0.003, 0, -0.004], [0.014, 0.001, -0.006], [0.031, 0.012, 0.002], [0.045, 0.018, 0.012], [-0.014, 0, 0.014]],
  flat: [[-0.012, 0, -0.012], [0.007, 0, -0.016], [0.026, 0, -0.01], [0.042, 0, 0.004], [-0.034, 0, 0.022]],
  grasp: [[0.002, 0, -0.013], [0.011, -0.012, -0.009], [0.014, -0.024, -0.001], [0.03, -0.018, 0.01], [-0.012, 0.002, 0.005]],
};
export default function RobotHands({ keys, presses, dip, task, reduced }) {
  const bonesRef = useRef([]), parts = useRef({}), lamps = useRef([]);
  const geo = useMemo(() => ({
    // the bones differ only in length from finger to finger: one of each, stretched along its own axis to fit
    bones: [0, 1, 2].map((k) => bone(k, BONES[1][k])),
    palms: { "-1": palm(-1), 1: palm(1) },
  }), []);
  const lamp = useMemo(() => new THREE.MeshBasicMaterial({ color: "#ffb547", toneMapped: false }), []);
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
        const n = side * 5 + f, tip = h.tips[f], K = KNUCKLE[f];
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
        C.copy(tip).applyMatrix4(back);
        C.x -= K[0] * s;
        C.y -= K[1];
        C.z -= K[2];
        const bones = BONES[f], r = reach([C.x, C.y, C.z], bones);
        joint.copy(hand).multiply(T.makeTranslation(K[0] * s, K[1], K[2])).multiply(T.makeRotationY(r.yaw));
        let was = 0;
        for (let k = 0; k < 3; k++) {
          joint.multiply(T.makeRotationX(was - r.bend[k]));
          was = r.bend[k];
          T.copy(joint).scale(P.set(1, 1, bones[k] / BONES[1][k]));
          for (const mesh of bonesRef.current[k]) mesh.setMatrixAt(n, T);
          joint.multiply(T.makeTranslation(0, 0, -bones[k]));
        }
      }

      // the arm: from a shoulder under the eyes to the wrist, in two links, the elbow out to the side
      A.set(eyes.x + s * 0.235, eyes.y - 0.22, posting ? 0.66 : eyes.z + 0.36);
      B.set(0, 0, PALM).applyMatrix4(hand);
      C.subVectors(B, A);
      if (C.length() > REACH * 2 - 0.002) A.copy(B).addScaledVector(C, -(REACH * 2 - 0.002) / C.length()), C.subVectors(B, A); // the shoulder gives
      const d = C.length();
      P.set(s * 0.9, 0.12, 0.25);
      P.addScaledVector(C, -P.dot(C) / C.lengthSq()).normalize(); // square to the line between them
      C.multiplyScalar(0.5).add(A).addScaledVector(P, Math.sqrt(REACH * REACH - (d * d) / 4)); // the elbow
      const p = parts.current;
      p[`palm${s}`].matrix.copy(hand);
      linkAt(p[`upper${s}`].matrix, A, C, P);
      linkAt(p[`fore${s}`].matrix, C, B, P);
      lamps.current[side].scale.setScalar(0.75 + h.busy * 0.6);
    });
    for (const set of bonesRef.current) for (const mesh of set) mesh.instanceMatrix.needsUpdate = true;
  });

  const solid = (g) => Object.entries(g).map(([m, geometry]) => <mesh key={m} geometry={geometry} material={M[m]} castShadow receiveShadow raycast={() => null} />);
  const part = (name) => ({ ref: (el) => { if (el) parts.current[name] = el; }, matrixAutoUpdate: false });
  return (
    <group ref={root} userData={LIVE} visible={false}>
      {geo.bones.map((b, k) =>
        Object.entries(b).map(([m, geometry], i) => (
          <instancedMesh key={`${k}${m}`} ref={(el) => { if (el) (bonesRef.current[k] ??= [])[i] = el; }} args={[geometry, M[m], 10]} frustumCulled={false} castShadow receiveShadow raycast={() => null} />
        ))
      )}
      {SIDES.map((s, i) => (
        <group key={s}>
          <group {...part(`palm${s}`)}>
            {solid(geo.palms[s])}
            <mesh ref={(el) => { lamps.current[i] = el; }} position={[0.001 * s, 0.0093, 0.036]} material={lamp}><cylinderGeometry args={[0.0022, 0.0022, 0.0006, 16]} /></mesh>
          </group>
          <group {...part(`fore${s}`)}>{solid(FORE)}</group>
          <group {...part(`upper${s}`)}>{solid(UPPER)}</group>
        </group>
      ))}
    </group>
  );
}
