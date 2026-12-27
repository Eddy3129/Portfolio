// What a visitor on foot can do something with, and what it does: where it is, how near you must stand, the words of
// its prompt and the act. `at` is the point looked at (and where the prompt floats).
import { DESK, PLINTHS, STUDIO, STUDY_PIECES } from "./world";
import { getCentre, setCentre } from "./store";
import { SFX } from "@/lib/sfx";

const go = (route) => () => window.dispatchEvent(new CustomEvent("centre:navigate", { detail: route }));
const look = (studio) => () => setCentre({ studio });
const verb = { tea: "Watch the tea being made", hall: "Look at the landscape", screen: "Read the folding screen", table: "Read the method", weiqi: "Play weiqi" };
const spot = { tea: [STUDIO.tea.x, 0.55, STUDIO.tea.z], hall: [STUDIO.hall.x, 2.3, -11.7], screen: [STUDIO.cork.x, 0.42, STUDIO.cork.z], table: [STUDIO.table.x, 0.9, STUDIO.table.z], weiqi: [STUDIO.weiqi.x, 0.95, STUDIO.weiqi.z] };

export const THINGS = {
  museum: [
    ...PLINTHS.map((p, i) => ({ id: `work${i}`, at: [p.x, 1.0, p.z], reach: 4.2, label: () => `Look at ${getCentre().names[i] ?? "this work"}`, act: () => setCentre({ exhibit: i, hoverExhibit: -1 }) })),
    { id: "seat", at: [0.2, 1.5, -20.25], reach: 3.6, label: "Take your seat in the cinema", act: go("/experience") },
  ],
  desk: [
    { id: "type", at: [DESK.machine.x, 0.62, DESK.table.z + 0.42], reach: 3, label: "Type a letter", act: () => setCentre({ desk: "typing" }) },
    { id: "bell", at: [DESK.counter.x - 2.1, DESK.counter.top + 0.12, DESK.counter.z + 0.12], reach: 2.2, label: "Ring the bell", act: () => SFX.play("bell") },
    { id: "street", at: [9, 1.5, 4], reach: 3, label: "Step outside", act: go("/") },
  ],
  studio: [
    { id: "story", at: [STUDIO.desk.x, 0.85, STUDIO.desk.z + 0.3], reach: 3, label: "Read my story", act: look("story") },
    { id: "tools", at: [STUDIO.pegboard.x, STUDIO.pegboard.y, STUDIO.pegboard.z], reach: 4, label: "See my toolkit", act: look("tools") },
    { id: "languages", at: [STUDIO.globe.x, 1.15, STUDIO.globe.z], reach: 3.2, label: "See the languages I speak", act: look("languages") },
    ...STUDY_PIECES.map((p) => ({ id: p.k, at: spot[p.k], reach: p.k === "hall" ? 4.2 : 3.2, label: verb[p.k], act: look(p.k) })),
    { id: "seat", at: [-12.25, 1.5, -12.1], reach: 3.4, label: "Take your seat in the cinema", act: go("/experience") },
  ],
};

// the thing being looked at: within reach, and nearest the middle of the view (a near thing may be further off centre)
export function aimOf(things, x, z, fx, fz) {
  let best = null, most = 0.72; // cosine of the widest angle that counts as looking at it
  for (const t of things ?? []) {
    const dx = t.at[0] - x, dz = t.at[2] - z, d = Math.hypot(dx, dz);
    if (d > t.reach) continue;
    const score = d < 0.3 ? 1 : (dx * fx + dz * fz) / d;
    if (score > most) {
      most = score;
      best = t;
    }
  }
  return best;
}
