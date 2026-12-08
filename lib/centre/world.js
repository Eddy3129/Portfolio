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

// The museum: seven plinths in a gentle arc across the hall, one per project, oldest on the left.
// Each is a round turntable plinth with a maquette of the project standing on it, and a text board beside it.
export const PLINTH = { r: 0.78, h: 1.0 };
export const PLINTHS = Array.from({ length: 7 }, (_, i) => {
  const u = i / 6;
  return { x: 2.7 + u * 16.6, z: -26.8 + 2.4 * Math.sin(u * Math.PI) };
});
// the board stands to the right of its plinth, turned a little toward the visitor
export const boardOf = (i) => {
  const p = PLINTHS[i];
  return { x: p.x + 1.55, z: p.z + 0.35, ry: -0.32 };
};
// i < 0: the hall from its entrance, every work in view; otherwise standing at work i, the maquette at the
// left of centre and its board at the right
export function museumShot(i, aspect) {
  if (i < 0) {
    const k = aspect < 1.2 ? 1.35 : 1;
    return { position: [11, 4.4, -13.2 + 4 * (k - 1)], target: [11, 1.4, -26.5], fov: 50 * k };
  }
  const p = PLINTHS[i], b = boardOf(i);
  const look = [(p.x + b.x) / 2 - 0.1, 1.55, p.z + 0.1];
  const dist = aspect < 1.2 ? 5.6 : 3.9;
  return { position: [look[0] - 0.35, 2.25, look[2] + dist], target: look, fov: 44 };
}
// the surface the page's HTML is warped onto, per route (the museum is all 3D)
export function surfaceFor(pathname) {
  return ROOM_OF_ROUTE[pathname] === "cinema" ? SCREEN : null;
}

export function shotFor(pathname, aspect, exhibit = 0) {
  const room = ROOM_OF_ROUTE[pathname];
  if (room === "cinema") return cinemaShot(aspect);
  if (room === "museum") return museumShot(exhibit, aspect);
  if (room === "studio") return { position: [-4, 6.5, 2.5], target: [-14, 2, -8], fov: 42 };
  if (room === "desk") return { position: [17, 6, 2], target: [8, 1.6, -6], fov: 42 };
  // lobby: a high cutaway over the whole building, widened on narrow screens
  const k = aspect < 1 ? 1.55 : aspect < 1.4 ? 1.2 : 1;
  return { position: [30 * k, 34 * k, 26 * k], target: [0, -1, -15], fov: 36 };
}
