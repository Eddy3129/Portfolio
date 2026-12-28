// Every line the robots can say, in one place, so that scripts/voice.mjs can record them all and the page can find each
// recording by its words. What the guide says of a work is that work's own CMS text (briefs.js).
import { BRIEFS, briefOf } from "./briefs.js";

export const SAY = {
  hello: "Welcome to the Eddy Lim Centre. What would you like to see?",
  rang: "You rang? What would you like to see?",
  who: "Eddy is a Forward Deployed Engineer. He solves real business problems with data engineering, machine learning and AI. He is a regular at hackathons, and one took him to Copenhagen to pitch on the global stage.",
  toMuseum: "The museum, through the walnut doorway on your left. Our guide will take you.",
  toCinema: "That’s showing in the cinema. The guide will show you to your seat.",
  toStudy: "His story is on the desk in the study room. The guide knows the way.",
  toDesk: "There’s a writing table on your right, by the letter rack. I’ll see that it’s posted.",
  guide: "Shall I show you round? I go at your pace.",
  museum: "The museum. Every work here is a project, with its story on the wall beside it. Shall I walk you round?",
  cinema: "Your seat is just through the curtain. Enjoy the film.",
  study: "The study room. His story is the scroll on the desk. The tea and the weiqi board are yours to use, too.",
  more: "What would you like next?",
  last: "That was the last of them. Shall we go on to the cinema?",
  visitor: "I never know which to look at first. Try stepping up close, and turn one round.",
  guest: "I came for the projects. Start with the museum, then take your seat in the cinema.",
};
export const ofWork = (name) => { const b = briefOf(name); return b ? `${name}. ${b.problem} ${b.built}` : `${name}. Its story is on the wall.`; };
export const nextIs = (name) => `Ready for the next one? It’s ${name}.`;

// who says what: [who, line]
const RECEPTION = ["hello", "rang", "who", "toMuseum", "toCinema", "toStudy", "toDesk"], GUIDE = ["guide", "museum", "cinema", "study", "more", "last"];
export const script = () => [
  ...RECEPTION.map((k) => ["reception", SAY[k]]),
  ...GUIDE.map((k) => ["guide", SAY[k]]),
  ...BRIEFS.flatMap(({ title }, i) => [["guide", ofWork(title)], ...(i ? [["guide", nextIs(title)]] : [])]), // the first is never the next
  ["visitor", SAY.visitor],
  ["guest", SAY.guest],
];
