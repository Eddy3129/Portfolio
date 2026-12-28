// Where the guide can take you, and what it says there (its words are in lines.js).
import { nextIs, ofWork, SAY } from "./lines";
import { getCentre, setCentre } from "./store";
import { localTo, PLINTHS } from "./world";

export const DOCK = { x: 15.9, z: -8.7, yaw: 2.6 }; // the charging plate, by the end of the counter
const PLACES = {
  museum: {
    route: "/projects", name: "the museum", at: [7.4, -17.2], show: [11, -24],
    line: SAY.museum,
    ask: [{ q: "Walk me round", act: ["tour", "work0"] }],
  },
  cinema: {
    route: "/experience", name: "the cinema", at: [2.5, -18.6], show: [0.4, -20.25],
    line: SAY.cinema,
    ask: [{ q: "Take my seat", act: ["centre:navigate", "/experience"] }],
  },
  study: {
    route: "/about", name: "the study room", at: [-14.9, -8.6], show: [-17.9, -10.1],
    line: SAY.study,
    ask: [{ q: "Read his story", act: ["studio", "story"] }, { q: "Brew Chinese Tea", act: ["studio", "tea"] }, { q: "Play weiqi", act: ["studio", "weiqi"] }],
  },
};
export function placeOf(to) {
  if (PLACES[to]) return PLACES[to];
  const i = +to.slice(4), p = PLINTHS[i], names = getCentre().names, name = names[i] ?? "This work", g = localTo(i, -1.5, 1.5);
  const next = nextOf(i);
  return {
    route: "/projects", name, at: [g.x, g.z], show: [p.x, p.z],
    line: ofWork(name),
    ask: [{ q: "Look closer", act: ["exhibit", i] }, { q: next.last ? "On to the cinema" : "Next work", act: ["tour", next.to] }],
  };
}

// and what it says when you come back to it from something: the next work after the one you were last at
export function again(to, saw) {
  if (!to.startsWith("work")) return { line: SAY.more, ask: placeOf(to).ask };
  const next = nextOf(saw ?? +to.slice(4));
  return { line: next.last ? SAY.last : nextIs(next.name), ask: [{ q: next.last ? "To the cinema" : "Next work", act: ["tour", next.to] }, { q: "Look again", act: ["exhibit", saw ?? +to.slice(4)] }] };
}
export function nextOf(i) {
  const n = Math.min(getCentre().names.length || PLINTHS.length, PLINTHS.length);
  return i + 1 < n ? { to: `work${i + 1}`, name: getCentre().names[i + 1] ?? "the next work" } : { to: "cinema", name: "the cinema", last: true };
}

const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const DO = {
  tour: (to) => (still() ? DO["centre:navigate"](placeOf(to).route) : setCentre({ exhibit: -1, inspect: false, details: false, tour: { to, phase: "fetch" } })),
  desk: (desk) => setCentre({ desk }),
  studio: (studio) => setCentre({ studio }),
  exhibit: (exhibit) => setCentre({ exhibit, hoverExhibit: -1 }),
  "centre:navigate": (route) => dispatchEvent(new CustomEvent("centre:navigate", { detail: route })),
};
export const act = ([what, with_]) => DO[what](with_);
