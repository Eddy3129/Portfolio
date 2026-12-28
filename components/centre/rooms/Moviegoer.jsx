"use client";

// The visitor's own body in the cinema, a robot's: arms and legs, coming down the aisle, along the row and into the
// seat (lib/centre/entrance.js says where every hand and foot is), and then resting there, hands on the armrests.
import { useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { ANKLE, enter, entry, LEG, LENGTH } from "@/lib/centre/entrance";
import { LIVE } from "@/lib/centre/bake";
import { across, all, along, Arms, bend, KNUCKLE, linkAt, newRig, put, setArm, setFinger, SIDES, Solid, turned } from "./Robot";

const HALF = LEG / 2;
// a leg's parts, from the joint at the origin along -z: the thigh and shin are of a length, the foot is from the ankle
export const THIGH = {
  shell: turned([[0.06, 0.03], [0.065, 0.062], [0.1, 0.07], [0.25, 0.064], [0.355, 0.052], [0.36, 0.03]], 36),
  frame: all(across(0.05, 0.1, 0, 0, 0, 32), along(0.032, 0.03, HALF, 0, 0, 0)),
  steel: all(across(0.022, 0.116, 0, 0, 0, 24), along(0.009, 0.009, 0.3, 0, -0.066, -0.06, 14)),
  brass: along(0.0715, 0.0715, 0.005, 0, 0, -0.112, 36),
};
export const SHIN = {
  shell: turned([[0.05, 0.025], [0.055, 0.05], [0.1, 0.056], [0.2, 0.05], [0.335, 0.035], [0.34, 0.02]], 36),
  frame: all(across(0.046, 0.094, 0, 0, 0, 32), along(0.024, 0.02, HALF, 0, 0, 0)),
  steel: all(across(0.02, 0.11, 0, 0, 0, 24), along(0.007, 0.007, 0.3, 0, 0.05, -0.05, 14), along(0.013, 0.013, 0.12, 0, 0.05, -0.05, 16)),
};
export const FOOT = {
  shell: all(put(new RoundedBoxGeometry(0.092, 0.05, 0.15, 4, 0.022), 0, -0.038, -0.06), put(new RoundedBoxGeometry(0.086, 0.036, 0.075, 4, 0.016), 0, -0.047, -0.175)),
  frame: all(across(0.03, 0.07, 0, 0, 0, 28), put(new RoundedBoxGeometry(0.07, 0.045, 0.07, 3, 0.012), 0, -0.04, 0.035)),
  steel: across(0.013, 0.082, 0, 0, 0, 20),
  rubber: all(put(new RoundedBoxGeometry(0.096, 0.02, 0.155, 2, 0.008), 0, -ANKLE + 0.01, -0.058), put(new RoundedBoxGeometry(0.09, 0.02, 0.08, 2, 0.008), 0, -ANKLE + 0.01, -0.176), put(new RoundedBoxGeometry(0.074, 0.02, 0.05, 2, 0.008), 0, -ANKLE + 0.01, 0.045)),
};
const v = () => new THREE.Vector3();
const A = v(), B = v(), C = v(), P = v(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, "YXZ"), ONE = new THREE.Vector3(1, 1, 1);
const hand = new THREE.Matrix4(), back = new THREE.Matrix4();

export default function Moviegoer({ active }) {
  const root = useRef(), rig = useRef(null), legs = useRef({}), posed = useRef(null);
  if (rig.current === null) rig.current = newRig();
  useFrame(() => {
    root.current.visible = active && !!entry.end;
    if (!root.current.visible || posed.current === entry.t) return;
    posed.current = entry.t;
    const q = enter(entry.t ?? LENGTH, entry.end);
    q.hands.forEach(({ at, rest }, side) => {
      const s = SIDES[side];
      // hanging, the fingers point down and the palm is turned in; on the armrest it lies flat, the fingers over its front
      E.set(-1.25 * (1 - rest) - 0.04, q.turn * (1 - rest), -s * 1.2 * (1 - rest));
      hand.compose(A.set(...at), Q.setFromEuler(E), ONE);
      back.copy(hand).invert();
      for (let f = 0; f < 5; f++) {
        const K = KNUCKLE[f], thumb = f === 4;
        B.set(K[0] * s * (thumb ? 1.25 : 1.08), K[1] - (thumb ? 0.03 : 0.05 - 0.018 * rest), K[2] - (thumb ? 0.05 : 0.05 + 0.022 * rest)).applyMatrix4(hand);
        setFinger(rig.current, side, f, hand, back, B);
      }
      setArm(rig.current, side, hand, C.set(q.eye[0] + Math.cos(q.turn) * s * 0.2 + Math.sin(q.turn) * 0.1, q.eye[1] - 0.27, q.eye[2] - Math.sin(q.turn) * s * 0.2 + Math.cos(q.turn) * 0.1));
      const { at: sole, lift, yaw } = q.feet[side], L = legs.current;
      A.set(q.hip[0] + Math.cos(q.turn) * s * 0.095, q.hip[1], q.hip[2] - Math.sin(q.turn) * s * 0.095);
      B.set(sole[0], sole[1] + ANKLE, sole[2]);
      P.set(s * 0.08 - Math.sin(q.turn), 0.25, -Math.cos(q.turn)); // knees go forward, and a little apart
      const knee = C.copy(bend(A, B, P, HALF));
      linkAt(L[`thigh${s}`].matrix, A, knee, P, 1);
      linkAt(L[`shin${s}`].matrix, knee, B, P, 1);
      L[`foot${s}`].matrix.compose(B, Q.setFromEuler(E.set(-0.25 * lift, yaw - s * 0.08, 0)), ONE);
    });
    for (const set of rig.current.bones) for (const mesh of set) mesh.instanceMatrix.needsUpdate = true;
  });
  const part = (name) => ({ ref: (el) => { if (el) legs.current[name] = el; }, matrixAutoUpdate: false });
  return (
    <group ref={root} userData={LIVE} visible={false}>
      <Arms rig={rig} />
      {SIDES.map((s) => (
        <group key={s}>
          <group {...part(`thigh${s}`)}><Solid of={THIGH} /></group>
          <group {...part(`shin${s}`)}><Solid of={SHIN} /></group>
          <group {...part(`foot${s}`)}><Solid of={FOOT} /></group>
        </group>
      ))}
    </group>
  );
}
