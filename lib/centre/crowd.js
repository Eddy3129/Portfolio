// The robots about the building, as the visitor's feet and eyes know them: where each stands, and what they say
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
    hello: "Welcome to the Eddy Lim Centre. What would you like to see?",
    rang: "You rang? What would you like to see?",
    // `to`: where the hand points, on the floor plan
    ask: [
      { q: "The projects", a: "The museum, through the walnut doorway on your left. Our guide will take you.", to: [7.75, -12], act: ["tour", "museum"] },
      { q: "His experience", a: "That’s showing in the cinema. The guide will show you to your seat.", to: [4, -12], act: ["tour", "cinema"] },
      { q: "Who is Eddy?", a: "His story is on the desk in the study room. The guide knows the way.", to: [0, -2.3], act: ["tour", "study"] },
      { q: "I’d like to write to him", a: "The typewriter is right behind you. I’ll see that it’s posted.", to: [11.1, -4.8], act: ["desk", "typing"] },
    ],
  },
  guide: {
    name: "The guide",
    hello: "Shall I show you round? I go at your pace.",
    ask: [{ q: "The museum", act: ["tour", "museum"] }, { q: "The cinema", act: ["tour", "cinema"] }, { q: "The study room", act: ["tour", "study"] }],
  },
  visitor: { name: "A visitor", hello: "I never know which to look at first. Try stepping up close, and turn one round." },
  guest: { name: "A guest", hello: "I came for the projects. Start with the museum, then take your seat in the cinema." },
};
