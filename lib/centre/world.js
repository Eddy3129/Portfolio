// The building: one plan, metres, x right, y up, z toward the street (the lobby side).
// Back row: cinema (left) and museum (right). Front row: scholar's study (left) and front desk (right).
export const WALL_H = 16;
export const ROOMS = {
  cinema: { x0: -22, x1: 0, z0: -34, z1: -12, route: "/experience", name: "Cinema", page: "Experience", line: "My life trajectory, as a reel" },
  museum: { x0: 0, x1: 22, z0: -34, z1: -12, route: "/projects", name: "Museum", page: "Projects", line: "What I build, as working exhibits" },
  studio: { x0: -22, x1: 0, z0: -12, z1: 4, route: "/about", name: "Scholar's study", page: "About", line: "How an AI solutions architect works" },
  desk: { x0: 0, x1: 22, z0: -12, z1: 4, route: "/contact", name: "Front desk", page: "Contact", line: "Write me a letter" },
};
export const ROOM_OF_ROUTE = Object.fromEntries(Object.entries(ROOMS).map(([k, r]) => [r.route, k]));

// The cinema screen: IMAX digital, 1.90:1, wall to wall and nearly floor to ceiling.
export const SCREEN = { cx: -11, cy: 6.75, z: -33.85, w: 19, h: 10 };

const deg = Math.PI / 180;

// The cinema is seen from a seat: row 9 of 11, just right of the centre aisle, at seated eye height.
// At rest the head looks straight down −z, so the screen reads square-on; the visitor can look around.
export const SEATING = { rows: 11, row0: -27.2, rowD: 1.25, rise: 0.5, seatW: 0.62 }; // steep stadium rake
export const MY_ROW = 8;
export const SEAT_PITCH = 0.06; // the seated head rests tilted up a touch, to the screen's middle
export const SEAT = {
  x: -22 + 1.8 + 13 * SEATING.seatW + 1.1, // seat 14 of the row: the one on the screen's centre line
  z: SEATING.row0 + MY_ROW * SEATING.rowD,
  floor: MY_ROW * SEATING.rise,
};
// The projection booth hangs high on the back wall, out over the last rows, its window facing the screen.
export const BOOTH = { x0: -15.6, x1: -6.4, y0: 8.0, y1: 12.6, z0: -15.15, z1: -12.2, floor: 8.6, win: { x0: -13.8, x1: -8.2, y0: 9.3, y1: 11.2 } };
export const PROJECTOR_AT = [-11, BOOTH.floor, BOOTH.z0 + 1.3];

export function cinemaShot(aspect) {
  const eye = [SEAT.x, SEAT.floor + 1.18, SEAT.z + 0.08];
  const d = eye[2] - SCREEN.z;
  // wide enough to hold the whole screen with a margin, never narrower than a seated person's view
  // IMAX: the screen fills nearly the whole view; on narrow windows the fov widens to keep its width in frame
  const vt = Math.max(Math.tan((56 * deg) / 2), (SCREEN.w / 0.9 / 2 / d) / aspect);
  const fov = (2 * Math.atan(vt)) / deg;
  return { position: eye, target: [eye[0], eye[1] + Math.sin(SEAT_PITCH), eye[2] - Math.cos(SEAT_PITCH)], fov };
}

// The museum, after Kahn's Kimbell: oak parquet, travertine, concrete vaults with a skylight slot. The seven
// works make a loop round the hall in the order they were made: up the left side, across the back, down the
// right, with No. 04 alone on an island in the middle. Each square pedestal carries its maquette on a turntable
// under a glass vitrine, turned (ry) to face into the room, with a text board at its right; most stand in front
// of a freestanding wall hung with the project's own photograph.
export const PLINTH = { r: 0.78, h: 1.0, w: 1.66 };
export const PLINTHS = [
  { x: 4.2, z: -20.6, ry: 0.9, wall: 1.7 },
  { x: 3.6, z: -27.8, ry: 0.55, wall: 1.7 },
  { x: 8.2, z: -31.0, ry: 0.15, wall: 2.0 },
  { x: 11.0, z: -24.2, ry: 0, wall: 0 },
  { x: 13.8, z: -31.0, ry: -0.15, wall: 2.0 },
  { x: 18.4, z: -27.8, ry: -0.55, wall: 1.7 },
  { x: 17.8, z: -20.6, ry: -0.9, wall: 1.7 },
];
export const PARTITION = { w: 2.1, h: 3.7, d: 0.3 };
// a point given in a work's own frame (x to its right, z toward the visitor), in hall coordinates
export const localTo = (i, lx, lz) => {
  const p = PLINTHS[i], c = Math.cos(p.ry), s = Math.sin(p.ry);
  return { x: p.x + lx * c + lz * s, z: p.z - lx * s + lz * c };
};
export const BOARD_LOCAL = { x: 1.45, z: 0.45, ry: -0.3 };
// the board stands to the right of its plinth, turned a little toward the visitor
export const boardOf = (i) => ({ ...localTo(i, BOARD_LOCAL.x, BOARD_LOCAL.z), ry: PLINTHS[i].ry + BOARD_LOCAL.ry });
// i < 0: the hall from its entrance, every work in view; otherwise standing at work i, square to it, the
// maquette at the left of centre and its board at the right
export function museumShot(i, aspect, inspect = false) {
  if (i < 0) {
    // narrow screens look down from higher, so the loop of seven fits the width
    if (aspect < 1.2) return { position: [11, 8.6, -12.4], target: [11, 0.4, -24.6], fov: 70 };
    return { position: [11, 4.6, -12.5], target: [11, 1.6, -25], fov: 58 };
  }
  if (inspect) {
    // up close: square to the work, a little above it, the model filling the view (the rig then orbits from here)
    const look = localTo(i, 0, 0), eye = localTo(i, 0, aspect < 1.2 ? 2.3 : 1.55);
    return { position: [eye.x, 1.95, eye.z], target: [look.x, 1.2, look.z], fov: 40, orbit: true };
  }
  const dist = aspect < 1.2 ? 4.6 : 3.0;
  const look = localTo(i, 0.62, 0.1), eye = localTo(i, 0.27, 0.1 + dist);
  return { position: [eye.x, 2.25, eye.z], target: [look.x, 1.55, look.z], fov: 44 };
}
// the surface the page's HTML is warped onto, per route (the museum is all 3D)
export function surfaceFor(pathname, studio) {
  if (ROOM_OF_ROUTE[pathname] === "cinema") return SCREEN;
  if (ROOM_OF_ROUTE[pathname] === "studio" && studio === "story") return deskScrollText();
  return null;
}

// The scholar's study (書房, about), after a Qing hall. Its pieces are fixed here so the room and the camera agree.
// The back wall is a 中堂 laid out symmetrically about hall.x: the 大展宏圖 plaque, an ink landscape between Lin Zexu's
// couplet, the long table, a curio shelf at each end; in front of it the writing desk with the bio hand scroll (the
// story), a 太師椅 either side of it, and the gongfu tea set on its low table nearer the door. The 博古架 on the left wall hangs the tech stack as tablets (the toolkit); the armillary sphere
// stands before the lattice window, its globe pinned with the spoken languages; the painting table sits under the
// window; the folding screen of notes from Copenhagen beside the sphere.
export const STUDIO = {
  hall: { x: -17.9 }, // the axis of the back wall's arrangement
  table: { x: -3.35, z: -11.3 }, // the painting table, under the lattice window
  desk: { x: -17.9, z: -10.1 }, // the writing desk at the centre of the hall, on its axis: the centre of its top
  pegboard: { x: -21.8, z: -4.2, y: 1.7, w: 3.5, h: 3.3 }, // the curio shelf, against the left wall, facing +x
  globe: { x: -5.6, z: -9.2 }, // the armillary sphere, in front of the big lattice window
  cork: { x: -8.8, z: -10.5 }, // the folding screen of notes, left of the armillary sphere
  tea: { x: -14.5, z: -7.0 }, // the low tea table, in front of the hall, right of the desk so the desk is seen clear
};
// The bio hand scroll on the writing desk at the centre of the hall, fully unrolled. It starts rolled up at the
// left (the stave, where reading starts, is the left end) and opens rightward: paper size, the stave's x and the
// paper's centre line z in the desk's own frame (STUDIO.desk), the desk top's height, and the fractions of the
// paper taken by the frontispiece (left), the colophon (right) and the brocade bands (top and bottom). The bio is
// set as HTML and pinned flat onto the text field between them.
export const DESK_SCROLL = { w: 1.8, h: 0.5, stave: -0.9, z: 0.06, top: 0.823, front: 0.0969, colophon: 0.13, band: 0.066 };
export function deskScrollText() {
  const t = STUDIO.desk ?? STUDIO.table, d = DESK_SCROLL;
  const x0 = t.x + d.stave + d.w * d.front, x1 = t.x + d.stave + d.w * (1 - d.colophon); // left, right
  const z0 = t.z + d.z - d.h / 2 + d.h * d.band, z1 = t.z + d.z + d.h / 2 - d.h * d.band; // far, near
  // top-left, top-right, bottom-right, bottom-left as the reader sees it from the front: far edge at the top
  // flat: seen straight down, so the page places it with a plain translate and the browser draws the text natively
  return { flat: true, corners: [[x0, d.top, z0], [x1, d.top, z0], [x1, d.top, z1], [x0, d.top, z1]] };
}

// the study's shots, one per tab of the about page: the hall and the tea (story), the curio shelf (toolkit), the
// armillary sphere (languages). The HTML label stands on the right, so each shot keeps its subject left of centre;
// the story shot looks square at the back wall (so its symmetry holds) from a point right of the hall's axis, which
// puts the axis at about a third of the width. Phones keep the subject above the bottom sheet.
export function studioShot(focus, aspect) {
  const narrow = aspect < 1.2;
  if (focus === "tools") {
    return narrow ? { position: [-14.2, 2.2, -4.0], target: [-21.8, 1.7, -4.3], fov: 50 } : { position: [-15.9, 2.0, -2.3], target: [-21.8, 1.8, -5.7], fov: 46 };
  }
  if (focus === "languages") {
    const g = STUDIO.globe;
    return narrow ? { position: [g.x + 0.4, 2.3, g.z + 5.6], target: [g.x + 0.2, 1.15, g.z], fov: 44 } : { position: [g.x + 2.4, 2.25, g.z + 4.6], target: [g.x + 1.0, 1.2, g.z - 0.2], fov: 44 };
  }
  if (focus === "story") {
    // straight down over the unrolled hand scroll on the writing desk, its paper filling the view
    const t = STUDIO.desk ?? STUDIO.table, d = DESK_SCROLL, cx = t.x + d.stave + d.w / 2, cz = t.z + d.z;
    // high enough to hold the paper end to end with its roll and the desk's far side: 1.05 m either side of the paper's
    // middle across, 0.55 m up and down
    const up = narrow ? 2.6 : Math.max(0.55, 1.05 / aspect) / Math.tan(22 * deg);
    return { position: [cx, d.top + up, cz + 0.06], target: [cx, d.top, cz], fov: narrow ? 64 : 44 };
  }
  // "room": the hall from the doorway, the back wall square on
  const x = STUDIO.hall.x;
  return narrow ? { position: [x, 2.1, -2.4], target: [x, 0.35, -11.8], fov: 74 } : { position: [x + 2.8, 2.3, -3.5], target: [x + 2.8, 0.95, -11.8], fov: 54 };
}

// The front desk (contact): a reception counter across the back, the pigeonhole rack behind it, and in front of it a
// writing table for visitors with the typewriter. Fixed here so the room and the camera agree. `machine` is the
// typewriter's origin: on the table top, under the middle of its frame, facing the visitor (+z).
export const DESK = {
  table: { x: 11.2, z: -4.75, top: 0.76 },
  machine: { x: 11.12, y: 0.76, z: -4.86 },
  counter: { x: 11.4, z: -8.7, top: 1.06 },
};
// the desk's shots: the room (its title stands over the lower left, so the writing table sits right of centre with
// the counter beyond), the visitor's own eyes at the typewriter, square over the keys to the paper (nothing stands
// beside it: you type onto the sheet), and a lean to the right to watch the letter folded, sealed and dropped in the
// post tray. Phones keep the subject in the upper part, above the title or the keyboard.
export function deskShot(mode, aspect) {
  const narrow = aspect < 1.2, m = DESK.machine;
  const at = (p, t, fov) => ({ position: [m.x + p[0], m.y + p[1], m.z + p[2]], target: [m.x + t[0], m.y + t[1], m.z + t[2]], fov });
  if (mode === "typing") return narrow ? at([0, 0.55, 0.36], [0, -0.12, -0.2], 72) : at([0, 0.54, 0.4], [0, 0.2, -0.1], 50);
  if (mode === "posting" || mode === "posted") return narrow ? at([0.45, 1.3, 0.85], [0.45, -0.4, -0.1], 62) : at([0.15, 0.85, 0.9], [0.48, 0.08, -0.05], 56);
  return narrow ? { position: [11.6, 2.4, 2.5], target: [11.4, -0.9, -7.0], fov: 64 } : { position: [8.7, 2.05, -0.2], target: [12.7, 1.05, -7.9], fov: 54 };
}

export function shotFor(pathname, aspect, exhibit = 0, inspect = false, studio = "story", desk = "lobby") {
  const room = ROOM_OF_ROUTE[pathname];
  if (room === "cinema") return cinemaShot(aspect);
  if (room === "museum") return museumShot(exhibit, aspect, inspect);
  if (room === "studio") return studioShot(studio, aspect);
  if (room === "desk") return deskShot(desk, aspect);
  // lobby: a high cutaway over the whole building, widened on narrow screens
  const k = aspect < 1 ? 1.55 : aspect < 1.4 ? 1.2 : 1;
  return { position: [30 * k, 34 * k, 26 * k], target: [0, -1, -15], fov: 36 };
}

// ---- doors and walking ----
// Every doorway in the partitions is closed by a pair of doors, and the street entrance by two pairs. A door stands
// in its wall's centre plane: `along` is the way the wall runs ("x": the doors face ±z; "z": they face ±x); w is the
// opening's width, leaf the doors' height, top the head of the opening (a transom fills from leaf to top), style the
// room it belongs to more. `walk`: the doorway is on the visitors' route, so the camera may walk through it (the
// cinema's two doors open onto the stadium rake behind them and stay shut; you arrive in the cinema at your seat).
export const EYE = 1.65; // a standing visitor's eye height
export const DOORS = [
  { id: "cinema-studio", x: -12.25, z: -12, w: 3.5, along: "x", leaf: 2.95, top: 3.58, style: "lattice", rooms: ["cinema", "studio"], walk: false },
  { id: "cinema-museum", x: 0, z: -20.25, w: 3.5, along: "z", leaf: 2.95, top: 3.6, style: "leather", rooms: ["cinema", "museum"], walk: false },
  // the gallery door opens behind the reception counter: on the desk side the walk goes round the counter's end
  { id: "museum-desk", x: 7.75, z: -12, w: 3.5, along: "x", leaf: 3.05, top: 4.0, style: "gallery", rooms: ["museum", "desk"], walk: true, via: { desk: [[6.9, -7.6]] } },
  { id: "studio-desk", x: 0, z: -2.25, w: 3.5, along: "z", leaf: 3.0, top: 4.06, style: "lattice", rooms: ["studio", "desk"], walk: true },
  { id: "street", x: 9, z: 4, w: 6, along: "x", leaf: 3.0, top: 3.75, style: "entrance", rooms: ["desk", null], walk: false },
];
// the unit normal of a door's opening, pointing into the given room
export function doorNormal(door, room) {
  const r = ROOMS[room], cx = (r.x0 + r.x1) / 2, cz = (r.z0 + r.z1) / 2;
  return door.along === "x" ? [0, Math.sign(cz - door.z) || 1] : [Math.sign(cx - door.x) || 1, 0];
}
// the doors to walk through from one room to another, in order (a breadth-first search over the walkable
// doorways); null when the rooms aren't joined on foot, and the camera goes over the walls instead
export function walkRoute(from, to) {
  if (!from || !to || from === to) return null;
  const prev = { [from]: null }, queue = [from];
  while (queue.length) {
    const room = queue.shift();
    if (room === to) break;
    for (const d of DOORS) {
      if (!d.walk || !d.rooms.includes(room)) continue;
      const next = d.rooms[0] === room ? d.rooms[1] : d.rooms[0];
      if (next && !(next in prev)) {
        prev[next] = { room, door: d };
        queue.push(next);
      }
    }
  }
  if (!(to in prev)) return null;
  const steps = [];
  for (let room = to; prev[room]; room = prev[room].room) steps.unshift({ door: prev[room].door, into: room });
  return steps;
}
// the points a walk passes, at eye height: from the start, up to each door, through it and a stride beyond, to the
// end; a door's `via` points for a room are walked after coming in through it, and before going out (in reverse)
export function walkPoints(start, end, steps) {
  const pts = [start];
  for (const { door, into } of steps) {
    const [nx, nz] = doorNormal(door, into), k = 1.7, out = door.rooms[0] === into ? door.rooms[1] : door.rooms[0];
    for (const [x, z] of [...(door.via?.[out] ?? [])].reverse()) pts.push([x, EYE, z]);
    pts.push([door.x - nx * k, EYE, door.z - nz * k], [door.x, EYE, door.z], [door.x + nx * k, EYE, door.z + nz * k]);
    for (const [x, z] of door.via?.[into] ?? []) pts.push([x, EYE, z]);
  }
  pts.push(end);
  return pts;
}

// what is underfoot at a point, for footsteps: the front desk's terrazzo, the museum's oak, the study's old
// boards, the cinema's carpet
const FLOOR = { desk: "terrazzo", museum: "oak", studio: "timber", cinema: "carpet" };
export function floorAt(x, z) {
  for (const [k, r] of Object.entries(ROOMS)) if (x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1) return FLOOR[k];
  return "terrazzo";
}
