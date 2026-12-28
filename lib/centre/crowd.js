// The robots about the building, as the visitor's feet and eyes know them: where each stands, and what can be asked of them (their words are in lines.js)
import { SAY } from "./lines";

export const crowd = {
  reception: { x: 11.4, z: -9.36, r: 0.2 },
  visitor: { x: 11, z: -18.2, r: 0.24 },
  guest: { x: 17.17, z: -2.6, r: 0.2 },
  guide: { x: 15.9, z: -8.7, r: 0.26 },
};
// a step from x, z to nx, nz that doesn't go through anyone (but always lets you out)
export function past(x, z, nx, nz, body = 0.27) {
  for (const p of Object.values(crowd)) {
    const now = Math.hypot(nx - p.x, nz - p.z);
    if (now < p.r + body && now < Math.hypot(x - p.x, z - p.z)) return [x, z];
  }
  return [nx, nz];
}

export const TALK = {
  reception: {
    name: "Reception",
    hello: SAY.hello,
    rang: SAY.rang,
    // `to`: where the hand points, on the floor plan
    ask: [
      { q: "Write to Eddy", a: SAY.toDesk, to: [18.6, -10.1], act: ["desk", "typing"] },
      { q: "The projects", a: SAY.toMuseum, to: [7.75, -12], act: ["tour", "museum"] },
      { q: "His experience", a: SAY.toCinema, to: [4, -12], act: ["tour", "cinema"] },
      { q: "Who is Eddy?", a: SAY.toStudy, to: [0, -2.3], act: ["tour", "study"] },
    ],
  },
  guide: {
    name: "The guide",
    hello: SAY.guide,
    ask: [{ q: "The museum", act: ["tour", "museum"] }, { q: "The cinema", act: ["tour", "cinema"] }, { q: "The study room", act: ["tour", "study"] }],
  },
  visitor: { name: "A visitor", hello: SAY.visitor },
  guest: { name: "A guest", hello: SAY.guest },
};
