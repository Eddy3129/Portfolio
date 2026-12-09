// The building: one plan, metres, x right, y up, z toward the street (the lobby side).
// Back row: cinema (left) and museum (right). Front row: drafting studio (left) and front desk (right).
export const WALL_H = 16;
export const ROOMS = {
  cinema: { x0: -22, x1: 0, z0: -34, z1: -12, route: "/experience", name: "Cinema", page: "Experience", line: "My life trajectory, as a reel" },
  museum: { x0: 0, x1: 22, z0: -34, z1: -12, route: "/projects", name: "Museum", page: "Projects", line: "What I build, as working exhibits" },
  studio: { x0: -22, x1: 0, z0: -12, z1: 4, route: "/about", name: "Drafting studio", page: "About", line: "How an AI solutions architect works" },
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
// The projection booth hangs high on the back wall, its window facing the screen.
export const BOOTH = { x0: -15.6, x1: -6.4, y0: 8.0, y1: 12.6, z0: -12.25, z1: -9.4, floor: 8.6, win: { x0: -13.8, x1: -8.2, y0: 9.3, y1: 11.2 } };
export const PROJECTOR_AT = [-11, BOOTH.floor, -10.95];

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
export function surfaceFor(pathname) {
  return ROOM_OF_ROUTE[pathname] === "cinema" ? SCREEN : null;
}

// The drafting studio (about): where an AI solutions architect works. Its pieces are fixed here so the room and the
// camera agree: the drafting table with the blueprint of the method, the tool pegboard on the left wall (the tech
// stack), the globe of spoken languages by the window, the corkboard of milestones on the back wall.
export const STUDIO = {
  table: { x: -12.2, z: -5.6 }, // centre of the drafting table's board
  pegboard: { x: -21.8, z: -5.2, y: 2.3, w: 5.2, h: 2.6 }, // on the left wall, facing +x
  globe: { x: -5.2, z: -9.6 }, // on a stand near the back-right corner
  cork: { x: -18, z: -11.8, y: 2.6, w: 4.2, h: 1.8 }, // on the back wall left of the doorway (x −14..−10.5), facing +z
};
// the studio's shots, one per tab of the about page: the whole studio (story), the pegboard (toolkit), the globe
// (languages). The HTML label stands on the right, so each shot keeps its subject left of centre.
export function studioShot(focus, aspect) {
  const narrow = aspect < 1.2;
  if (focus === "tools") {
    const p = STUDIO.pegboard;
    return { position: [p.x + (narrow ? 9 : 6.4), p.y + 0.5, p.z + (narrow ? 1.5 : 2.6)], target: [p.x, p.y - 0.1, p.z - 0.2], fov: 42 };
  }
  if (focus === "languages") {
    const g = STUDIO.globe;
    return { position: [g.x + 1.2, 2.3, g.z + (narrow ? 5.4 : 3.6)], target: [g.x + 0.8, 1.2, g.z], fov: 40 };
  }
  return narrow ? { position: [-3.5, 7.5, 5], target: [-12, 1.4, -5.5], fov: 50 } : { position: [-5.2, 4.1, 0.4], target: [-13.4, 1.2, -6.8], fov: 46 };
}

export function shotFor(pathname, aspect, exhibit = 0, inspect = false, studio = "story") {
  const room = ROOM_OF_ROUTE[pathname];
  if (room === "cinema") return cinemaShot(aspect);
  if (room === "museum") return museumShot(exhibit, aspect, inspect);
  if (room === "studio") return studioShot(studio, aspect);
  if (room === "desk") return { position: [17, 6, 2], target: [8, 1.6, -6], fov: 42 };
  // lobby: a high cutaway over the whole building, widened on narrow screens
  const k = aspect < 1 ? 1.55 : aspect < 1.4 ? 1.2 : 1;
  return { position: [30 * k, 34 * k, 26 * k], target: [0, -1, -15], fov: 36 };
}
