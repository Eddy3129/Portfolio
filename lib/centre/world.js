// The building: one plan, metres, x right, y up, z toward the street (the lobby side).
// Back row: cinema (left) and museum (right). Front row: study room (left) and reception (right).
export const WALL_H = 16;
const STREET = 0.5; // the wall to the street: the front rooms are 12.5 m deep
export const ROOMS = {
  cinema: { x0: -22, x1: 0, z0: -34, z1: -12, route: "/experience", name: "Cinema", page: "Experience", line: "My life trajectory, as a reel" },
  museum: { x0: 0, x1: 22, z0: -34, z1: -12, route: "/projects", name: "Museum", page: "Projects", line: "What I build, as working exhibits" },
  studio: { x0: -22, x1: 0, z0: -12, z1: STREET, route: "/about", name: "Study Room", page: "About", line: "How an AI solutions architect works" },
  desk: { x0: 0, x1: 22, z0: -12, z1: STREET, route: "/contact", name: "Reception", page: "Contact", line: "Write me a letter" },
};
export const ROOM_OF_ROUTE = Object.fromEntries(Object.entries(ROOMS).map(([k, r]) => [r.route, k]));

// The cinema screen: full-frame IMAX, 1.43:1, wall to wall and floor to ceiling.
export const SCREEN = { cx: -11, cy: 8.12, z: -33.7, w: 21.4, h: 14.97 };

const deg = Math.PI / 180;

// The cinema is seen from a seat: row 9 of 11, just right of the centre aisle, at seated eye height.
// At rest the head looks straight down −z, so the screen reads square-on; the visitor can look around.
export const SEATING = { rows: 11, row0: -27.2, rowD: 1.25, rise: 0.5, seatW: 0.62 }; // steep stadium rake
export const MY_ROW = 8;
export const SEAT_PITCH = 0.098; // the seated head tilts up, and the screen still runs on past the top of the view
export const SEAT = {
  x: -22 + 1.8 + 13 * SEATING.seatW + 1.1, // seat 14 of the row: the one on the screen's centre line
  z: SEATING.row0 + MY_ROW * SEATING.rowD,
  floor: MY_ROW * SEATING.rise,
};
// The projection booth hangs high on the back wall, its window facing the screen.
export const BOOTH = { x0: -15.6, x1: -6.4, y0: 8.0, y1: 12.6, z0: -12.25, z1: -9.4, floor: 8.6, win: { x0: -13.8, x1: -8.2, y0: 9.3, y1: 11.2 } };
export const PROJECTOR_AT = [-11, BOOTH.floor, -10.95];

export function cinemaShot(aspect) {
  const eye = [SEAT.x, SEAT.floor + 1.18, SEAT.z + 0.08];
  const d = eye[2] - SCREEN.z;
  // the view is set by the screen's height: its foot just above the seats ahead, its top out of sight; on narrow
  // windows the fov widens to keep its width in frame
  const vt = Math.max(0.43, (SCREEN.w / 0.96 / 2 / d) / aspect);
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
  { x: 5.0, z: -21.2, ry: 0.9, wall: 1.7 },
  { x: 3.4, z: -28.6, ry: 0.55, wall: 1.7 },
  { x: 8.2, z: -31.0, ry: 0.15, wall: 2.0 },
  { x: 11.0, z: -24.2, ry: 0, wall: 0 },
  { x: 13.8, z: -31.0, ry: -0.15, wall: 2.0 },
  { x: 17.4, z: -28.6, ry: -0.55, wall: 1.7 },
  { x: 17.2, z: -21.0, ry: -0.9, wall: 1.7 },
];
// the dark wall behind a work: its photograph large on the left, its text set straight on the wall at the right.
// `x` is how far the wall's middle stands right of the work's
export const PARTITION = { w: 5.1, h: 4.3, d: 0.36, x: 0.85, photo: { x: -0.55, y: 2.02, w: 2.1, h: 1.3125 }, text: { x: 2.3, y: 1.46, w: 1.92 } };
// a point given in a work's own frame (x to its right, z toward the visitor), in hall coordinates
export const localTo = (i, lx, lz) => {
  const p = PLINTHS[i], c = Math.cos(p.ry), s = Math.sin(p.ry);
  return { x: p.x + lx * c + lz * s, z: p.z - lx * s + lz * c };
};
// No. 04 stands free of any wall: its text is on an upright slab beside it
export const BOARD_LOCAL = { x: 1.75, z: 0.1, ry: 0 }, SLAB = { w: 1.36, h: 2.45, text: 1.18, y: 1.52 };
// the board stands to the right of its plinth, turned a little toward the visitor
export const boardOf = (i) => ({ ...localTo(i, BOARD_LOCAL.x, BOARD_LOCAL.z), ry: PLINTHS[i].ry + BOARD_LOCAL.ry });
// i < 0: the hall from its entrance, every work in view; otherwise standing at work i, square to it, the
// maquette at the left of centre and its board at the right
export function museumShot(i, aspect, inspect = false) {
  if (i < 0) {
    // narrow screens look down from higher, so the loop of seven fits the width
    if (aspect < 1.2) return { position: [11, 8.6, -12.4], target: [11, 0.4, -24.6], fov: 70 };
    return { position: [11, 1.9, -14], target: [11, 1.4, -24], fov: 60 }; // at eye level, a few steps inside the door
  }
  if (inspect) {
    // up close: square to the work, a little above it, the model filling the view (the rig then orbits from here)
    const look = localTo(i, 0, 0), eye = localTo(i, 0, aspect < 1.2 ? 2.3 : 1.55);
    return { position: [eye.x, 1.95, eye.z], target: [look.x, 1.2, look.z], fov: 40, orbit: true };
  }
  if (aspect < 1.2) {
    // a phone: the work alone, whole, in the upper half; the page prints its text underneath
    const look = localTo(i, 0, 0), eye = localTo(i, 0, 4.9);
    return { position: [eye.x, 2.5, eye.z], target: [look.x, 0.62, look.z], fov: 46 };
  }
  // square to the wall and dead level, so its words stand true; the lens is shifted down to take in the model instead
  // (an architectural photographer's trick: no tilt, no converging lines)
  const look = localTo(i, 0.85, 0.1), eye = localTo(i, 0.85, 3.15);
  return { position: [eye.x, 2.3, eye.z], target: [look.x, 2.3, look.z], fov: 46, shift: 0.24 };
}
// where a work's words are: the flat piece of wall (or of the slab, for the work that stands alone) they are set on
export function wallText(i) {
  const p = PLINTHS[i], { text, d } = PARTITION, w = p.wall ? text.w : SLAB.text, h = w * 1.375, y = p.wall ? text.y : SLAB.y;
  const x = p.wall ? text.x : BOARD_LOCAL.x, z = p.wall ? d / 2 - p.wall + 0.006 : BOARD_LOCAL.z + 0.038;
  const at = (dx, dy) => { const q = localTo(i, x + dx * w, z); return [q.x, y + dy * h, q.z]; };
  return { flat: true, corners: [at(-0.5, 0.5), at(0.5, 0.5), at(0.5, -0.5), at(-0.5, -0.5)] };
}
// how wide those words are on the page, standing at the work, as a share of the window's height
export function wallTextWidth(i) {
  const [a, b] = wallText(i).corners, { position: p, fov } = museumShot(i, 2), n = localTo(i, 0, 0), f = localTo(i, 0, 1);
  const away = Math.abs((p[0] - a[0]) * (f.x - n.x) + (p[2] - a[2]) * (f.z - n.z));
  return Math.hypot(b[0] - a[0], b[2] - a[2]) / (2 * Math.tan((fov * Math.PI) / 360) * away);
}
// the surface the page's HTML is laid onto, per route
export function surfaceFor(pathname, studio, exhibit = -1, inspect = false, wide = true) {
  if (ROOM_OF_ROUTE[pathname] === "museum") return exhibit >= 0 && !inspect && wide ? wallText(exhibit) : null;
  if (ROOM_OF_ROUTE[pathname] === "cinema") return SCREEN;
  if (ROOM_OF_ROUTE[pathname] === "studio" && studio === "story") return deskScrollText();
  return null;
}

// The study room (書房, about), after a Qing hall. Its pieces are fixed here so the room and the camera agree.
// The back wall is a 中堂 laid out symmetrically about hall.x: the 大展鴻圖 plaque, an ink landscape,
// the long table, a curio shelf at each end; in front of it the writing desk with the bio scroll (the
// story), a 太師椅 either side of it, and the gongfu tea set on its low table nearer the door. The 博古架 on the left wall hangs the tech stack as tablets; the armillary sphere
// stands before the lattice window, with the seven works as the stars of the Dipper; the painting table sits under the
// window; the folding screen beside the sphere carries the spoken languages.
export const STUDIO = {
  weiqi: { x: -10.4, z: -1.55, ry: 0.12, top: 0.72 }, // the weiqi table on its rug, on the street side of the room
  hall: { x: -17.9 }, // the axis of the back wall's arrangement
  table: { x: -3.35, z: -11.3 }, // the painting table, under the lattice window
  desk: { x: -17.9, z: -10.1 }, // the writing desk at the centre of the hall, on its axis: the centre of its top
  pegboard: { x: -21.8, z: -4.2, y: 1.7, w: 3.5, h: 3.3 }, // the curio shelf, against the left wall, facing +x
  globe: { x: -5.6, z: -9.2 }, // the armillary sphere, in front of the big lattice window
  cork: { x: -8.8, z: -10.5 }, // the folding screen, left of the armillary sphere
  tea: { x: -14.5, z: -7.0 }, // the low tea table, in front of the hall, right of the desk so the desk is seen clear
};
// The bio scroll on the writing desk at the centre of the hall, in the desk's own frame (STUDIO.desk): it starts
// rolled up at the far side. The bio is set as HTML and pinned flat onto the paper between its brocade bands.
// It opens toward the reader: `w` is the length of paper open between its two rollers, `h` its width across the desk,
// `stave` the far roller's z, `inset` what the far roller covers of the paper once it is full.
export const DESK_SCROLL = { w: 0.54, h: 0.84, stave: -0.15, top: 0.823, inset: 0.036, band: 0.045 };
export function deskScrollText() {
  const t = STUDIO.desk, d = DESK_SCROLL, x = d.h / 2 - d.h * d.band;
  const z0 = t.z + d.stave + d.inset, z1 = t.z + d.stave + d.w; // far, near
  // top-left, top-right, bottom-right, bottom-left as the reader sees it from the front: far edge at the top
  // flat: seen straight down, so the page places it with a plain translate and the browser draws the text natively
  return { flat: true, corners: [[t.x - x, d.top, z0], [t.x + x, d.top, z0], [t.x + x, d.top, z1], [t.x - x, d.top, z1]] };
}

// the study's shots: the desk scroll (the story), each of its pieces, and the room. The bar runs along the foot;
// the story shot looks square at the back wall (so its symmetry holds) from a point right of the hall's axis, which
// puts the axis at about a third of the width. Phones keep the subject above the bottom sheet.
// Pieces of the study to walk up to and look at closely, in the order they are met going round the room. Each has the
// eye and the point looked at relative to `at`; the rig then orbits and zooms from there, within the room's walls.
export const STUDY_PIECES = [
  { k: "tea", name: "The tea table", zh: "工夫茶", line: "Chaozhou gongfu tea, brewed step by step", at: STUDIO.tea, eye: [0.02, 1.3, 1.5], look: [0.02, 0.47, -0.02], fov: 42 },
  { k: "tools", name: "Tech Stack", zh: "博古架", line: "What I build with, a tablet for each", at: STUDIO.pegboard, eye: [4.35, 1.9, 0], look: [0, 1.85, 0], fov: 58.5 },
  { k: "hall", name: "The hall", zh: "中堂", line: "An ink landscape under a plaque that reads “great ambitions”", at: STUDIO.hall, eye: [0, 2.0, -8.0], look: [0, 2.2, -11.8], fov: 50 },
  { k: "screen", name: "The folding screen", zh: "屏風", line: "I speak English, Chinese, Malay and Cantonese", at: STUDIO.cork, eye: [0, 1.35, 2.75], look: [0, 1.08, 0], fov: 48 },
  { k: "sphere", name: "The armillary sphere", zh: "渾儀", line: "Seven stars in the Dipper, seven projects. Pick one", at: STUDIO.globe, eye: [0.3, 2.08, 2.12], look: [0.02, 0.98, 0], fov: 45, back: 1.45 },
  { k: "table", name: "The painting table", zh: "畫案", line: "The method I work by, laid out as a hand scroll", at: STUDIO.table, eye: [-0.08, 1.95, 0.85], look: [-0.08, 0.83, 0.08], fov: 48 },
  // from the near stool, looking down on the board; no swinging round it, a drag there would be a misplaced stone
  { k: "weiqi", name: "The weiqi table", zh: "圍棋", line: "A game against the house", at: STUDIO.weiqi, eye: [0.075, 1.52, 0.62], look: [0.004, 0.79, 0.035], fov: 44, back: 1.3 },
];
export function studioShot(focus, aspect) {
  const narrow = aspect < 1.2;
  const piece = !(narrow && focus === "tools") && STUDY_PIECES.find((p) => p.k === focus); // a phone lists the tools instead
  if (piece) {
    const { at, eye, look, fov, back: far = 1.7 } = piece, z = at.z ?? 0;
    // a narrow window stands further back, to hold the piece's width
    const back = narrow ? far : 1, from = (i) => look[i] + (eye[i] - look[i]) * back;
    return { position: [at.x + from(0), from(1), z + from(2)], target: [at.x + look[0], look[1], z + look[2]], fov, orbit: true };
  }
  if (focus === "tools") {
    return { position: [-14.2, 2.2, -4.0], target: [-21.8, 1.7, -4.3], fov: 50 };
  }
  if (focus === "story") {
    // straight down over the unrolled scroll on the writing desk, its paper filling the view
    const t = STUDIO.desk, d = DESK_SCROLL, cx = t.x, cz = t.z + d.stave + d.w / 2 + 0.02;
    // high enough to hold both rollers above the bar at the foot, and the paper side to side
    const up = narrow ? 2.6 : Math.max(0.4, 0.5 / aspect) / Math.tan(22 * deg);
    return { position: [cx, d.top + up, cz + 0.06], target: [cx, d.top, cz], fov: narrow ? 64 : 44 };
  }
  // "room": the hall from the doorway, the back wall square on
  const x = STUDIO.hall.x;
  return narrow ? { position: [x, 2.1, -2.4], target: [x, 0.35, -11.8], fov: 74 } : { position: [x + 2.8, 2.3, -3.5], target: [x + 2.8, 0.95, -11.8], fov: 54 };
}

// Reception (contact): the counter across the back, and to its right, before the pigeonhole rack, a
// writing table for visitors with the typewriter. Fixed here so the room and the camera agree. `machine` is the
// typewriter's origin: on the table top, under the middle of its frame, facing the visitor (+z).
export const DESK = {
  table: { x: 18.6, z: -10.1, top: 0.76 }, // the writing corner, right of the counter, before the letter rack
  machine: { x: 18.52, y: 0.76, z: -10.21 },
  counter: { x: 11.4, z: -8.7, top: 1.06 },
  chair: { x: 18.52, z: -9.43 }, // where it stands under the table, facing the machine
};
// the desk's shots: the room, from in front of the counter; the
// visitor's own eyes at the typewriter, looking down over the keys at the paper; and the same eyes turned to the
// right hand's work, as the letter is folded, sealed and put in the post tray. Phones keep the subject above the bottom sheet.
export function deskShot(mode, aspect) {
  const narrow = aspect < 1.2, m = DESK.machine;
  const at = (p, t, fov) => ({ position: [m.x + p[0], m.y + p[1], m.z + p[2]], target: [m.x + t[0], m.y + t[1], m.z + t[2]], fov });
  if (mode === "typing") return narrow ? at([0, 0.55, 0.36], [0, -0.12, -0.2], 72) : at([0, 0.43, 0.298], [0, 0.122, 0.012], 49); // the typist's eyes, leaning in to the paper: the line being typed clear of the nav and large enough to read, their own fingers under it
  if (mode === "posting" || mode === "posted") return narrow ? at([0.45, 1.3, 0.85], [0.45, -0.4, -0.1], 62) : at([0.2, 0.56, 0.52], [0.3, 0.02, 0.23], 58); // still in the chair: the head turns to the work at the right hand
  // at the counter, before the receptionist
  const c = DESK.counter;
  return { position: [c.x, 1.62, narrow ? -6.75 : -7.12], target: [c.x, narrow ? 1.4 : 1.47, c.z - 0.66], fov: narrow ? 64 : 52 };
}

export function roomAt(x, z) {
  return Object.keys(ROOMS).find((k) => { const r = ROOMS[k]; return x >= r.x0 && x < r.x1 && z >= r.z0 && z < r.z1; }) ?? null;
}

export function shotFor(pathname, aspect, exhibit = 0, inspect = false, studio = "story", desk = "lobby") {
  const room = ROOM_OF_ROUTE[pathname];
  if (room === "cinema") return cinemaShot(aspect);
  if (room === "museum") return museumShot(exhibit, aspect, inspect);
  if (room === "studio") return studioShot(studio, aspect);
  if (room === "desk") return deskShot(desk, aspect);
  // lobby: a high cutaway of the whole building, over the name at the foot; widened on narrow screens
  const k = aspect < 1 ? 1.55 : aspect < 1.4 ? 1.2 : 1;
  return { position: [34 * k, 42 * k, 30 * k], target: [-1, aspect < 1 ? -11 : -6, -14], fov: aspect < 1 ? 42 : 36 };
}
