"use client";

// The robot the visitor is: its arms' parts, and how they are posed. At the typewriter they type (RobotHands.jsx); in
// the cinema they come in with the rest of the body and take a seat (Moviegoer.jsx).
// Pale shells over a graphite frame, steel pins through the joints, rubber fingertips, a lamp on the back of the hand.
// The finger bones are instanced (ten of each), so both hands together cost about twenty draws.
import { useMemo } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { worn } from "@/lib/centre/worn";
import { BONES, reach } from "@/lib/centre/fingers";

export const S = (color, roughness, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
export const M = {
  shell: worn(S("#a9a6a0", 0.32, 0.05), { print: 0.16, scratch: 0.2, grime: 0.14, env: 0.4, glint: 0.7 }),
  // the fingers' skin: milky silicone, which the lamp shines a little way into
  skin: worn(S("#a8927f", 0.5), { print: 0.1, scratch: 0.04, grain: 0.14, grime: 0.12, bump: 0.7, through: [1, 0.4, 0.2], env: 0.3 }),
  frame: worn(S("#24272b", 0.38, 0.7), { print: 0.14, scratch: 0.3, env: 0.6 }),
  steel: worn(S("#a4a8ad", 0.22, 0.97), { print: 0.08, scratch: 0.25, env: 0.7, glint: 0.6 }),
  rubber: worn(S("#4a3a33", 0.7), { print: 0, scratch: 0, grain: 0.15, bump: 1, through: [1, 0.35, 0.2], env: 0.2 }),
  brass: worn(S("#b8904f", 0.28, 0.9), { print: 0.14, env: 0.5, glint: 0.6 }),
};
export const SIDES = [-1, 1];
const R = [0.0079, 0.0069, 0.0061]; // a finger's thickness, bone by bone
export const PAD = 0.0045; // the fingertip's rubber, under the bone's end
export const PALM = 0.078; // knuckles to wrist
const LINK = 0.2, REACH = 0.245; // each half of the arm: as it is modelled, and stretched to the length it is
// each knuckle in the hand's frame, for the right hand (index on the inside, x negative); the left is its mirror
export const KNUCKLE = [[-0.029, 0, -0.001], [-0.0095, 0.002, -0.005], [0.0095, 0.001, -0.002], [0.028, -0.002, 0.007], [-0.035, -0.009, 0.05]];

// ---- parts, each merged to one geometry a material; bones run from their joint at the origin along -z ----
const plain = (g) => { const n = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(n.attributes)) if (k !== "position" && k !== "normal") n.deleteAttribute(k); return n; };
export const put = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => plain(g).applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
export const cyl = (r0, r1, h, seg = 20) => new THREE.CylinderGeometry(r0, r1, h, seg);
export const across = (r, w, x, y, z, seg) => put(cyl(r, r, w, seg), x, y, z, 0, 0, Math.PI / 2);
export const along = (r0, r1, len, x, y, z, seg) => put(cyl(r1, r0, len, seg), x, y, z - len / 2, -Math.PI / 2);
export const all = (...g) => mergeGeometries(g);
// a turned shell round the -z axis: [how far along, radius] pairs
export const turned = (pts, seg = 24) => put(new THREE.LatheGeometry(pts.map(([l, r]) => new THREE.Vector2(r, l)), seg), 0, 0, 0, -Math.PI / 2);

export function bone(k, len) {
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
export function palm(s) {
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
export const FORE = {
  shell: turned([[0.03, 0.013], [0.032, 0.0185], [0.05, 0.0225], [0.1, 0.0215], [0.155, 0.0165], [0.163, 0.0145], [0.164, 0.01]], 32),
  frame: all(across(0.0165, 0.034, 0, 0, 0, 28), along(0.0115, 0.0105, LINK - 0.008, 0, 0, 0), along(0.0155, 0.0155, 0.008, 0, 0, -(LINK - 0.022))),
  steel: all(across(0.0075, 0.043, 0, 0, 0), along(0.0032, 0.0032, 0.15, 0, -0.024, -0.02, 12), along(0.0125, 0.0125, 0.004, 0, 0, -(LINK - 0.034), 28)),
  brass: along(0.0232, 0.0232, 0.0025, 0, 0, -0.066, 32),
};
export const UPPER = {
  shell: turned([[0.03, 0.013], [0.032, 0.02], [0.05, 0.0235], [0.13, 0.0225], [0.166, 0.0185], [0.168, 0.012]], 32),
  frame: all(across(0.0185, 0.038, 0, 0, 0, 28), along(0.0125, 0.0125, LINK, 0, 0, 0)),
  steel: all(across(0.0085, 0.047, 0, 0, 0), along(0.0036, 0.0036, 0.15, 0.021, -0.012, -0.025, 12), along(0.0055, 0.0055, 0.075, 0.021, -0.012, -0.025, 14)),
};
const v = () => new THREE.Vector3(), m4 = () => new THREE.Matrix4();
const A = v(), C = v(), D = v(), X = v(), Yv = v(), Z = v(), P = v();
const joint = m4(), T = m4();
// a frame at `from` whose -z runs to `to`, its x square to the plane the arm bends in
export function linkAt(out, from, to, pole, stretch = REACH / LINK) {
  Z.subVectors(from, to).normalize();
  X.crossVectors(pole, Z).normalize();
  Yv.crossVectors(Z, X);
  return out.makeBasis(X, Yv, Z.multiplyScalar(stretch)).setPosition(from);
}

// lay a finger's three bones from its knuckle to a tip
export function setFinger(rig, side, f, hand, back, tip) {
  const s = SIDES[side], K = KNUCKLE[f], bones = BONES[f];
  C.copy(tip).applyMatrix4(back);
  const r = reach([C.x - K[0] * s, C.y - K[1], C.z - K[2]], bones);
  joint.copy(hand).multiply(T.makeTranslation(K[0] * s, K[1], K[2])).multiply(T.makeRotationY(r.yaw));
  let was = 0;
  for (let k = 0; k < 3; k++) {
    joint.multiply(T.makeRotationX(was - r.bend[k]));
    was = r.bend[k];
    T.copy(joint).scale(P.set(1, 1, bones[k] / BONES[1][k]));
    for (const mesh of rig.bones[k]) mesh.setMatrixAt(side * 5 + f, T);
    joint.multiply(T.makeTranslation(0, 0, -bones[k]));
  }
}
// two links from `from` to `to`, each `half` long, bending toward `pole`: the bend. `from` gives if it is too far
export function bend(from, to, pole, half) {
  D.subVectors(to, from);
  if (D.length() > half * 2 - 0.002) { from.copy(to).addScaledVector(D, -(half * 2 - 0.002) / D.length()); D.subVectors(to, from); }
  const d = D.length();
  pole.addScaledVector(D, -pole.dot(D) / D.lengthSq()).normalize(); // square to the line between them
  return D.multiplyScalar(0.5).add(from).addScaledVector(pole, Math.sqrt(half * half - (d * d) / 4));
}
// the arm: from a shoulder to the wrist, in two links; the elbow out to the side, as over a keyboard, or toward `pole`
export function setArm(rig, side, hand, shoulder, pole) {
  const s = SIDES[side], wrist = A.set(0, 0, PALM).applyMatrix4(hand);
  if (pole) P.copy(pole);
  else P.set(s * 0.9, 0.12, 0.25);
  const elbow = bend(shoulder, wrist, P, REACH);
  rig.parts[`palm${s}`].matrix.copy(hand);
  linkAt(rig.parts[`upper${s}`].matrix, shoulder, elbow, P);
  linkAt(rig.parts[`fore${s}`].matrix, elbow, wrist, P);
}
export const newRig = () => ({ bones: [], parts: {}, lamps: [] });
export const Solid = ({ of }) => Object.entries(of).map(([m, geometry]) => <mesh key={m} geometry={geometry} material={M[m]} castShadow receiveShadow raycast={() => null} />);

// both arms, to be posed through `rig` (a ref to newRig())
export function Arms({ rig }) {
  const geo = useMemo(() => ({
    // the bones differ only in length from finger to finger: one of each, stretched along its own axis to fit
    bones: [0, 1, 2].map((k) => bone(k, BONES[1][k])),
    palms: { "-1": palm(-1), 1: palm(1) },
  }), []);
  const lamp = useMemo(() => new THREE.MeshBasicMaterial({ color: "#ffb547", toneMapped: false }), []);
  const part = (name) => ({ ref: (el) => { if (el) rig.current.parts[name] = el; }, matrixAutoUpdate: false });
  return (
    <>
      {geo.bones.map((b, k) =>
        Object.entries(b).map(([m, geometry], i) => (
          <instancedMesh key={`${k}${m}`} ref={(el) => { if (el) (rig.current.bones[k] ??= [])[i] = el; }} args={[geometry, M[m], 10]} frustumCulled={false} castShadow receiveShadow raycast={() => null} />
        ))
      )}
      {SIDES.map((s, i) => (
        <group key={s}>
          <group {...part(`palm${s}`)}>
            <Solid of={geo.palms[s]} />
            <mesh ref={(el) => { rig.current.lamps[i] = el; }} position={[0.001 * s, 0.0093, 0.036]} material={lamp}><cylinderGeometry args={[0.0022, 0.0022, 0.0006, 16]} /></mesh>
          </group>
          <group {...part(`fore${s}`)}><Solid of={FORE} /></group>
          <group {...part(`upper${s}`)}><Solid of={UPPER} /></group>
        </group>
      ))}
    </>
  );
}
