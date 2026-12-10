"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { ROOMS, SCREEN, WALL_H, BOOTH, PROJECTOR_AT, SEATING, MY_ROW } from "@/lib/centre/world";
import { blinkAt } from "@/lib/centre/projector-model";
import { getCentre } from "@/lib/centre/store";
import Projector3D from "./Projector3D";

const R = ROOMS.cinema;
const { rows: ROWS, row0: ROW0, rowD: ROW_D, rise: RISE, seatW: SEAT_W } = SEATING;
const BRASS = { color: "#a8875a", metalness: 0.75, roughness: 0.35 };

// The auditorium chair, as theatre seating is built: a tip-up seat on a spring (empty seats stand folded up; only
// the occupied ones are down), an upholstered back with a hard shell behind it and a brass seat plate on its
// crown, and between every two seats a shared standard, the iron end frame that carries the armrest. Velvet
// takes a sheen: brighter at grazing angles, the way the pile catches the light.
const AUDIENCE = [[1, 4], [1, 15], [2, 8], [2, 18], [3, 2], [3, 12], [4, 6], [4, 16], [4, 10], [5, 3], [5, 19], [6, 16], [6, 7], [7, 10], [7, 18]];
const seatX = (i) => R.x0 + 1.8 + i * SEAT_W + (i >= 11 ? 1.1 : 0); // a centre aisle after the eleventh seat
const BACK_TILT = -0.18;
function merged(list) {
  const g = mergeGeometries(list.map((p) => { const q = p.toNonIndexed(); q.deleteAttribute("uv"); return q; }));
  g.computeVertexNormals();
  return g;
}
function seatParts() {
  const at = (g, x, y, z, rx = 0) => { if (rx) g.rotateX(rx); g.translate(x, y, z); return g; };
  const back = at(new RoundedBoxGeometry(0.5, 0.62, 0.1, 2, 0.045), 0, 0.86, 0.31, BACK_TILT);
  const down = at(new RoundedBoxGeometry(0.5, 0.12, 0.48, 2, 0.045), 0, 0.45, 0.01);
  // folded: the cushion hinged at its back edge and sprung up to about 78 degrees
  const upG = new RoundedBoxGeometry(0.5, 0.11, 0.46, 2, 0.045);
  upG.translate(0, 0, -0.23);
  const up = at(upG, 0, 0.47, 0.23, 1.36);
  const shell = at(new RoundedBoxGeometry(0.54, 0.7, 0.035, 2, 0.015), 0, 0.84, 0.385, BACK_TILT);
  const plate = at(new THREE.BoxGeometry(0.07, 0.02, 0.006), 0, 1.16, 0.33, BACK_TILT);
  // a standard: the iron end frame, foot to arm, and the padded arm on top
  const standard = merged([at(new RoundedBoxGeometry(0.045, 0.58, 0.44, 1, 0.015), 0, 0.29, 0.12), at(new RoundedBoxGeometry(0.075, 0.045, 0.5, 2, 0.02), 0, 0.64, 0.08)]);
  return { occupied: merged([back, down]), empty: merged([back, up]), shell: merged([shell]), plate, standard };
}
function Seating() {
  const { parts, sets } = useMemo(() => {
    const parts = seatParts();
    const m = new THREE.Matrix4();
    const sets = { occupied: [], empty: [], shell: [], standard: [] };
    const sat = new Set([...AUDIENCE.map(([r, i]) => `${r}:${i}`), `${MY_ROW}:13`]);
    for (let r = 0; r < ROWS; r++) {
      const z = ROW0 + r * ROW_D, y = r * RISE;
      for (let i = 0; i < 22; i++) {
        const x = seatX(i);
        if (x > R.x1 - 1.6) continue;
        m.makeTranslation(x, y, z);
        (sat.has(`${r}:${i}`) ? sets.occupied : sets.empty).push(m.clone());
        sets.shell.push(m.clone());
        // a standard on the seat's left, and one more at the right-hand end of each block
        sets.standard.push(new THREE.Matrix4().makeTranslation(x - SEAT_W / 2, y, z));
        if (i === 10 || i === 21) sets.standard.push(new THREE.Matrix4().makeTranslation(x + SEAT_W / 2, y, z));
      }
    }
    return { parts, sets };
  }, []);
  const mats = useMemo(() => ({
    velvet: new THREE.MeshPhysicalMaterial({ color: "#6a1420", roughness: 0.82, sheen: 1, sheenColor: new THREE.Color("#ff5a6a"), sheenRoughness: 0.32 }),
    frame: new THREE.MeshStandardMaterial({ color: "#191313", roughness: 0.55, metalness: 0.2 }),
    brass: new THREE.MeshStandardMaterial(BRASS),
  }), []);
  const inst = (geo, mat, list, key) => (
    <instancedMesh
      key={key}
      args={[geo, mat, list.length]}
      ref={(node) => {
        if (!node) return;
        list.forEach((mm, i) => node.setMatrixAt(i, mm));
        node.instanceMatrix.needsUpdate = true;
      }}
    />
  );
  return (
    <group>
      {inst(parts.occupied, mats.velvet, sets.occupied, "o")}
      {inst(parts.empty, mats.velvet, sets.empty, "e")}
      {inst(parts.shell, mats.frame, sets.shell, "s")}
      {inst(parts.plate, mats.brass, sets.shell, "p")}
      {inst(parts.standard, mats.frame, sets.standard, "t")}
    </group>
  );
}

function Risers() {
  // stepped floor under the rows, with a step light at each aisle end
  return (
    <group>
      {Array.from({ length: ROWS }, (_, r) => {
        const z = ROW0 + r * ROW_D, h = r * RISE;
        if (!h) return null;
        return (
          <group key={r}>
            <mesh position={[(R.x0 + R.x1) / 2, h / 2, z + 0.2]}>
              <boxGeometry args={[R.x1 - R.x0 - 0.4, h, ROW_D]} />
              <meshStandardMaterial color="#2c1013" roughness={1} />
            </mesh>
            {[R.x0 + 1.1, R.x1 - 1.0, R.x0 + 1.8 + 11 * SEAT_W + 0.55].map((x, i) => (
              <mesh key={i} position={[x, h - 0.12, z - ROW_D / 2 + 0.19]}>
                <boxGeometry args={[0.22, 0.05, 0.02]} />
                <meshBasicMaterial color={[2.2, 1.4, 0.6]} toneMapped={false} />
              </mesh>
            ))}
          </group>
        );
      })}
    </group>
  );
}

// IMAX: no curtains or proscenium; the screen runs wall to wall, framed by black masking and a low stage lip.
function Masking() {
  const sx = SCREEN.cx, bottom = SCREEN.cy - SCREEN.h / 2;
  return (
    <group>
      <mesh position={[(R.x0 + R.x1) / 2, WALL_H / 2, SCREEN.z - 0.06]}>
        <planeGeometry args={[R.x1 - R.x0, WALL_H]} />
        <meshStandardMaterial color="#030303" roughness={1} />
      </mesh>
      {/* stage lip under the screen, with a brass nosing and a row of footlights */}
      <mesh position={[(R.x0 + R.x1) / 2, (bottom - 0.25) / 2, SCREEN.z + 1.2]}>
        <boxGeometry args={[R.x1 - R.x0 - 0.4, bottom - 0.25, 2.4]} />
        <meshStandardMaterial color="#0e0d0c" roughness={0.7} />
      </mesh>
      <mesh position={[(R.x0 + R.x1) / 2, bottom - 0.26, SCREEN.z + 2.42]}>
        <boxGeometry args={[R.x1 - R.x0 - 0.4, 0.05, 0.06]} />
        <meshStandardMaterial {...BRASS} />
      </mesh>
      {Array.from({ length: 30 }, (_, i) => (
        <mesh key={i} position={[R.x0 + 0.8 + i * ((R.x1 - R.x0 - 1.6) / 29), bottom - 0.5, SCREEN.z + 2.45]}>
          <sphereGeometry args={[0.03, 8, 8]} />
          <meshBasicMaterial color={[2.2, 1.6, 0.9]} toneMapped={false} />
        </mesh>
      ))}
      {/* speaker stacks just outside the screen's edges */}
      {[sx - SCREEN.w / 2 - 0.55, sx + SCREEN.w / 2 + 0.55].map((x) => (
        <mesh key={x} position={[x, SCREEN.cy, SCREEN.z + 0.2]}>
          <boxGeometry args={[0.7, SCREEN.h * 0.9, 0.4]} />
          <meshStandardMaterial color="#080808" roughness={0.9} />
        </mesh>
      ))}
    </group>
  );
}

// Fabric acoustic panels down the left wall with brass-capped sconces between them.
function WallPanels() {
  const panels = [];
  for (let i = 0; i < 6; i++) {
    const z = -30 + i * 3.1;
    panels.push(
      <group key={i}>
        <mesh position={[R.x0 + 0.24, 7.5, z]}>
          <boxGeometry args={[0.12, 11, 2.6]} />
          <meshStandardMaterial color="#2a1517" roughness={1} />
        </mesh>
        {i < 5 && (
          <group position={[R.x0 + 0.3, 4.4, z + 1.55]}>
            <mesh>
              <cylinderGeometry args={[0.12, 0.18, 0.5, 20, 1, true]} />
              <meshStandardMaterial {...BRASS} side={THREE.DoubleSide} />
            </mesh>
            <mesh position-y={0.05}>
              <sphereGeometry args={[0.08, 12, 12]} />
              <meshBasicMaterial color={[3, 1.9, 1]} toneMapped={false} />
            </mesh>
          </group>
        )}
      </group>
    );
  }
  return <group>{panels}</group>;
}

// The screen surface: its glow follows the projector's lamp and the douser, and it lights the room.
function ScreenSurface({ active }) {
  const mat = useRef(), light = useRef();
  useFrame((_, dt) => {
    const { lamp } = getCentre();
    const target = active ? lamp * blinkAt(performance.now() / 1000) : 0.25;
    const m = mat.current;
    m.userData.v = (m.userData.v ?? 0.25) + (target - (m.userData.v ?? 0.25)) * (1 - Math.exp(-dt / 0.03));
    const v = m.userData.v;
    m.emissiveIntensity = 0.12 + 0.55 * v;
    light.current.intensity = 1 + 9 * v;
  });
  return (
    <group>
      <mesh position={[SCREEN.cx, SCREEN.cy, SCREEN.z]}>
        <planeGeometry args={[SCREEN.w, SCREEN.h]} />
        <meshStandardMaterial ref={mat} color="#d9d4ca" emissive="#cdbfa6" emissiveIntensity={0.3} roughness={0.9} />
      </mesh>
      <rectAreaLight ref={light} args={["#ffe3bd", 3, SCREEN.w, SCREEN.h]} position={[SCREEN.cx, SCREEN.cy, SCREEN.z + 0.05]} rotation-y={0} />
    </group>
  );
}

// The projection booth on the back wall: a box with a wide glass window, lit warm inside.
function Booth() {
  const B = BOOTH, W = B.win, cx = (B.x0 + B.x1) / 2, w = B.x1 - B.x0, d = B.z1 - B.z0;
  const WALL = { color: "#1e1b19", roughness: 0.85 };
  const front = [
    // the front face around the window: below, above, left, right
    [cx, (B.y0 + W.y0) / 2, w, W.y0 - B.y0],
    [cx, (W.y1 + B.y1) / 2, w, B.y1 - W.y1],
    [(B.x0 + W.x0) / 2, (W.y0 + W.y1) / 2, W.x0 - B.x0, W.y1 - W.y0],
    [(W.x1 + B.x1) / 2, (W.y0 + W.y1) / 2, B.x1 - W.x1, W.y1 - W.y0],
  ];
  return (
    <group>
      {front.map(([x, y, sw, sh], i) => (
        <mesh key={i} position={[x, y, B.z0 + 0.08]}>
          <boxGeometry args={[sw, sh, 0.16]} />
          <meshStandardMaterial {...WALL} />
        </mesh>
      ))}
      {/* window frame and glass */}
      {[[W.x0, W.x1, W.y0, W.y0], [W.x0, W.x1, W.y1, W.y1], [W.x0, W.x0, W.y0, W.y1], [W.x1, W.x1, W.y0, W.y1]].map(([a, b, c, e], i) => (
        <mesh key={i} position={[(a + b) / 2, (c + e) / 2, B.z0 - 0.01]}>
          <boxGeometry args={[Math.max(0.06, b - a + 0.06), Math.max(0.06, e - c + 0.06), 0.06]} />
          <meshStandardMaterial {...BRASS} />
        </mesh>
      ))}
      <mesh position={[cx, (W.y0 + W.y1) / 2, B.z0 + 0.04]}>
        <planeGeometry args={[W.x1 - W.x0, W.y1 - W.y0]} />
        <meshStandardMaterial color="#9fb4c0" transparent opacity={0.08} roughness={0.05} metalness={0.3} depthWrite={false} />
      </mesh>
      {/* floor, back, sides and roof of the booth */}
      <mesh position={[cx, B.floor - 0.05, (B.z0 + B.z1) / 2]}><boxGeometry args={[w, 0.1, d]} /><meshStandardMaterial color="#141210" roughness={0.9} /></mesh>
      <mesh position={[cx, (B.y0 + B.y1) / 2, B.z1 - 0.08]}><boxGeometry args={[w, B.y1 - B.y0, 0.16]} /><meshStandardMaterial color="#4a4038" roughness={0.9} /></mesh>
      {[B.x0 + 0.08, B.x1 - 0.08].map((x) => (
        <mesh key={x} position={[x, (B.y0 + B.y1) / 2, (B.z0 + B.z1) / 2]}><boxGeometry args={[0.16, B.y1 - B.y0, d]} /><meshStandardMaterial {...WALL} /></mesh>
      ))}
      <mesh position={[cx, B.y1 - 0.08, (B.z0 + B.z1) / 2]}><boxGeometry args={[w, 0.16, d]} /><meshStandardMaterial color="#3a332e" roughness={0.9} /></mesh>
      {/* the projectionist's lamp and a rack of film cans */}
      <BoothLamp x={W.x1 - 0.9} y={W.y1 - 0.15} z={B.z0 + 0.75} />
      {[0, 1, 2, 3].map((i) => (
        <mesh key={i} position={[B.x1 - 0.8, B.floor + 0.25 + i * 0.12, B.z1 - 0.7]} rotation-x={Math.PI / 2}>
          <cylinderGeometry args={[0.24, 0.24, 0.09, 32]} />
          <meshStandardMaterial color="#5c6066" metalness={0.8} roughness={0.35} />
        </mesh>
      ))}
    </group>
  );
}

// A few people in the rows ahead, dark against the screen, so the seat reads as a seat in an audience. Seen from
// behind, a sitter is a silhouette, so the silhouette is what is modelled: the trapezius sloping from the neck to
// the point of the shoulder (shoulders about 2.3 heads wide), the deltoid's round, the upper arms hanging just
// clear of the ribs, a neck narrower than the head, and a skull egg-shaped, deeper than wide, with ears standing
// off it. Hair is what tells one head from the next: cropped, a bun, a ponytail, long over the shoulders, a cap.
// smooth: every part here is indexed, so merge them as they are and keep their own normals
function smooth(list) {
  return mergeGeometries(list.map((g) => { g.deleteAttribute("uv"); return g; }));
}
function sitterParts() {
  const flat = (g, sz) => { g.scale(1, 1, sz); return g; };
  // torso, waist to collar, as a lathe flattened front to back; the neck rises out of it
  const torso = flat(new THREE.LatheGeometry(
    [[0.001, 0.46], [0.16, 0.47], [0.175, 0.62], [0.185, 0.8], [0.2, 0.95], [0.212, 1.03], [0.2, 1.08], [0.15, 1.12], [0.085, 1.15], [0.05, 1.17], [0.001, 1.18]].map(([r, y]) => new THREE.Vector2(r, y)),
    28,
  ), 0.58);
  const neck = new THREE.CylinderGeometry(0.045, 0.054, 0.16, 14);
  neck.translate(0, 1.2, 0.005);
  const delt = (sx) => { const g = new THREE.SphereGeometry(0.068, 14, 10); g.scale(1, 1.05, 1.15); g.translate(sx * 0.19, 1.02, 0); return g; };
  const arm = (sx) => { const g = new THREE.CapsuleGeometry(0.05, 0.26, 4, 10); g.rotateZ(sx * -0.08); g.rotateX(-0.25); g.translate(sx * 0.215, 0.84, -0.03); return g; };
  const body = smooth([torso, neck, delt(1), delt(-1), arm(1), arm(-1)]);
  // the head: an egg, a touch forward of the neck, with the ears at eye level
  const skull = new THREE.SphereGeometry(1, 22, 16);
  skull.scale(0.078, 0.104, 0.095);
  skull.translate(0, 1.33, -0.012);
  const ear = (sx) => { const g = new THREE.SphereGeometry(1, 10, 8); g.scale(0.012, 0.03, 0.02); g.translate(sx * 0.079, 1.325, 0.0); return g; };
  const head = smooth([skull, ear(1), ear(-1)]);
  // hair: a cap of it over the crown and back of the skull, then what each style adds
  const cap = (k = 1.08, low = 1.3) => {
    const g = new THREE.SphereGeometry(1, 22, 14, 0, Math.PI * 2, 0, Math.acos((low - 1.33) / 0.104) || 2);
    g.scale(0.078 * k, 0.104 * k, 0.095 * k);
    g.translate(0, 1.33, -0.004);
    return g;
  };
  const bun = new THREE.SphereGeometry(0.045, 14, 10); bun.translate(0, 1.42, 0.06);
  // a ponytail: gathered at the back of the crown, then falling against the nape, fuller at the middle
  const tail = new THREE.LatheGeometry([[0.001, 0.0], [0.02, 0.015], [0.034, 0.07], [0.03, 0.13], [0.014, 0.18], [0.001, 0.19]].map(([r, y]) => new THREE.Vector2(r, y)), 12);
  tail.rotateX(Math.PI * 0.94); tail.translate(0, 1.37, 0.095);
  const fall = new THREE.CylinderGeometry(0.085, 0.11, 0.24, 18, 1, true, -Math.PI * 0.55, Math.PI * 1.1);
  fall.rotateY(Math.PI); fall.scale(1, 1, 0.9); fall.translate(0, 1.2, 0.01);
  const brim = new THREE.CylinderGeometry(0.075, 0.075, 0.012, 20); brim.scale(1, 1, 1.3); brim.translate(0, 1.4, -0.06);
  const crown = cap(1.12, 1.36);
  const hair = [smooth([cap(1.06, 1.31)]), smooth([cap(1.08, 1.29), bun]), smooth([cap(1.08, 1.3), tail]), smooth([cap(1.09, 1.27), fall]), smooth([crown, brim])];
  return { body, head, hair };
}
const SITTER = [
  { color: "#0e0d0d" }, // clothes
  { color: "#171312", roughness: 0.7 }, // skin, a little lifted by the screen
  { color: "#0a0908", roughness: 0.55 }, // hair, with a little sheen
];
function Audience() {
  const { parts, people } = useMemo(() => {
    const parts = sitterParts();
    const people = AUDIENCE.map(([row, i], n) => ({
      x: seatX(i), y: row * RISE, z: ROW0 + row * ROW_D,
      lean: ((i * 37) % 7 - 3) * 0.025, // settled to one side or the other
      nod: ((n * 5) % 4 - 1) * 0.05, // chin up or down a little
      turn: ((n * 11) % 5 - 2) * 0.06,
      tall: 0.93 + ((i * 13) % 5) * 0.03,
      broad: 0.92 + ((n * 7) % 4) * 0.05,
      hair: (n * 3 + row) % 5,
      phase: n * 1.7,
    }));
    return { parts, people };
  }, []);
  const heads = useRef([]);
  // the small movements of people watching: a breath, a head settling
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    heads.current.forEach((h, n) => {
      if (!h) return;
      const p = people[n];
      h.rotation.x = p.nod + Math.sin(t * 0.21 + p.phase) * 0.025;
      h.rotation.y = p.turn + Math.sin(t * 0.13 + p.phase * 2) * 0.04;
    });
  });
  return people.map((p, n) => (
    <group key={n} position={[p.x, p.y, p.z + 0.14]} rotation-z={p.lean} scale={[p.broad, p.tall, 1]}>
      <mesh geometry={parts.body}><meshStandardMaterial {...SITTER[0]} roughness={0.95} /></mesh>
      {/* the head pivots on the top of the neck */}
      <group position-y={1.24} ref={(el) => { heads.current[n] = el; }}>
        <group position-y={-1.24} scale={[1 / p.broad, 1, 1]}>
          <mesh geometry={parts.head}><meshStandardMaterial {...SITTER[1]} /></mesh>
          <mesh geometry={parts.hair[p.hair]}><meshStandardMaterial {...SITTER[2]} side={THREE.DoubleSide} /></mesh>
        </group>
      </group>
    </group>
  ));
}

// The exit sign over the side door, as the standard draws it (ISO 7010 E001): a green field, the white running
// figure (round head; torso pitched forward; the leading arm bent forward and up, the trailing arm thrown back;
// the front thigh lifted, the back leg pushing off) making for a white doorway, an arrow under, and the word. It is a
// lightbox: a shallow steel case, the face a diffuser lit from behind, so it glows evenly and throws a little green
// onto the wall round it. Exit signs stay lit through the film; they are the one light the house never dims.
function exitTex() {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 192;
  const g = c.getContext("2d");
  g.fillStyle = "#0b8a3e";
  g.fillRect(0, 0, 512, 192);
  // diffuser falloff: a touch brighter at the middle where the lamps sit
  const gr = g.createRadialGradient(256, 96, 10, 256, 96, 300);
  gr.addColorStop(0, "rgba(255,255,255,0.12)");
  gr.addColorStop(1, "rgba(0,0,0,0.18)");
  g.fillStyle = gr;
  g.fillRect(0, 0, 512, 192);
  g.strokeStyle = g.fillStyle = "#f4fff6";
  g.lineCap = g.lineJoin = "round";
  // the doorway, open on the runner's side
  g.fillRect(150, 26, 60, 140);
  g.fillStyle = "#0b8a3e";
  g.fillRect(160, 36, 40, 130);
  g.fillStyle = "#f4fff6";
  // the runner, heading right into the door
  const L = (pts, w) => { g.lineWidth = w; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
  g.beginPath(); g.arc(104, 44, 13, 0, Math.PI * 2); g.fill();
  L([[98, 66], [84, 106]], 20); // torso, pitched forward
  L([[96, 70], [114, 84], [128, 72]], 11); // leading arm, bent and up
  L([[93, 72], [76, 84], [62, 78]], 11); // trailing arm, thrown back
  L([[84, 106], [106, 120], [114, 146]], 13); // front leg: thigh lifted, shin down
  L([[84, 106], [70, 132], [46, 140]], 13); // back leg pushing off
  // the arrow beneath, pointing the way
  L([[40, 170], [130, 170]], 9);
  L([[116, 158], [132, 170], [116, 182]], 9);
  // the word
  g.font = "700 96px Arial, Helvetica, sans-serif";
  g.textBaseline = "middle";
  g.fillText("EXIT", 236, 104);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
function ExitSign({ position, rotation }) {
  const tex = useMemo(() => exitTex(), []);
  return (
    <group position={position} rotation={rotation}>
      {/* the case: a pressed steel box on a short wall bracket */}
      <mesh position-z={0.05}>
        <boxGeometry args={[0.86, 0.36, 0.08]} />
        <meshStandardMaterial color="#d9dbd6" metalness={0.3} roughness={0.45} />
      </mesh>
      <mesh position-z={0.091}>
        <planeGeometry args={[0.8, 0.3]} />
        <meshBasicMaterial map={tex} color={[1.5, 1.5, 1.5]} toneMapped={false} />
      </mesh>
      <pointLight position={[0, -0.1, 0.4]} color="#3dff8a" intensity={1.4} distance={3.2} decay={2} />
    </group>
  );
}

// The exits down at the front, either side of the stage, as a cinema's are: a pair of flush steel leaves (no glass:
// light must not leak in during the film) in a painted frame, each with a horizontal panic bar at hip height
// (push to open, the bar's chassis at the hinge and the latch case at the meeting stiles), a kick plate at the foot,
// and the sign above the head of the door.
function ExitDoor({ x, z, face }) {
  const W = 1.8, H = 2.2, leaf = W / 2 - 0.01;
  const PAINT = { color: "#1a1615", roughness: 0.55, metalness: 0.25 };
  const STEEL = { color: "#c9c9c4", metalness: 0.9, roughness: 0.25 };
  return (
    <group position={[x, 0, z]} rotation-y={face}>
      {/* the frame: two jambs and a head */}
      {[[-W / 2 - 0.05, H / 2, 0.1, H], [W / 2 + 0.05, H / 2, 0.1, H], [0, H + 0.05, W + 0.2, 0.1]].map(([px, py, w, h], i) => (
        <mesh key={i} position={[px, py, 0.03]}>
          <boxGeometry args={[w, h, 0.06]} />
          <meshStandardMaterial color="#2a2422" roughness={0.6} />
        </mesh>
      ))}
      {[-1, 1].map((sx) => (
        <group key={sx} position-x={sx * (leaf / 2 + 0.005)}>
          <mesh position={[0, H / 2, 0.012]}>
            <boxGeometry args={[leaf, H - 0.02, 0.02]} />
            <meshStandardMaterial {...PAINT} />
          </mesh>
          <mesh position={[0, 0.13, 0.025]}>
            <boxGeometry args={[leaf - 0.04, 0.24, 0.004]} />
            <meshStandardMaterial {...STEEL} roughness={0.4} />
          </mesh>
          {/* the panic bar: chassis at the hinge side, the push bar, and the latch case at the meeting stile */}
          <mesh position={[sx * (leaf / 2 - 0.08), 1.0, 0.05]}>
            <boxGeometry args={[0.08, 0.11, 0.06]} />
            <meshStandardMaterial {...STEEL} />
          </mesh>
          <mesh position={[0, 1.0, 0.075]} rotation-z={Math.PI / 2}>
            <cylinderGeometry args={[0.018, 0.018, leaf - 0.22, 12]} />
            <meshStandardMaterial {...STEEL} />
          </mesh>
          <mesh position={[-sx * (leaf / 2 - 0.06), 1.0, 0.05]}>
            <boxGeometry args={[0.07, 0.16, 0.06]} />
            <meshStandardMaterial {...STEEL} />
          </mesh>
        </group>
      ))}
      <ExitSign position={[0, H + 0.38, 0.02]} />
    </group>
  );
}

// A lamp to work by in the projection booth: a green enamel shade on a wall arm over the rewind bench, the
// one warm point in the dark window behind you. The projectionist keeps it low so it does not spill on the screen.
function BoothLamp({ x, y, z }) {
  return (
    <group position={[x, y, z]}>
      <mesh position={[0, 0, 0.25]} rotation-x={Math.PI / 2}>
        <cylinderGeometry args={[0.012, 0.012, 0.5, 8]} />
        <meshStandardMaterial color="#2b2b2b" metalness={0.6} roughness={0.4} />
      </mesh>
      <mesh position={[0, -0.08, 0]}>
        <coneGeometry args={[0.17, 0.14, 24, 1, true]} />
        <meshStandardMaterial color="#1f4a32" metalness={0.2} roughness={0.5} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, -0.13, 0]}>
        <sphereGeometry args={[0.04, 12, 10]} />
        <meshBasicMaterial color={[3, 2.2, 1.2]} toneMapped={false} />
      </mesh>
      <pointLight position={[0, -0.25, 0]} intensity={30} distance={7} decay={1.5} color="#ffc98a" />
    </group>
  );
}

// The cinema's back wall above the partitions. The lobby view looks in over a low wall, so this rises
// out of the partition when you enter the cinema and sinks back when you leave.
function BackWall({ active }) {
  const g = useRef();
  useFrame((_, dt) => {
    const k = g.current.userData;
    k.v = (k.v ?? 0) + ((active ? 1 : 0) - (k.v ?? 0)) * (1 - Math.exp(-dt / 0.35));
    g.current.scale.y = Math.max(0.001, k.v);
    g.current.visible = k.v > 0.002;
  });
  const y0 = 4.6, B = BOOTH;
  const parts = [[R.x0, B.x0, y0, WALL_H], [B.x1, R.x1, y0, WALL_H], [B.x0, B.x1, B.y1, WALL_H], [B.x0, B.x1, y0, B.y0]];
  return (
    <group ref={g} position-y={y0}>
      {parts.map(([x0, x1, a, b], i) => (
        <mesh key={i} position={[(x0 + x1) / 2, (a + b) / 2 - y0, -12.05]}>
          <boxGeometry args={[x1 - x0, b - a, 0.3]} />
          <meshStandardMaterial color="#1b1817" roughness={0.92} />
        </mesh>
      ))}
    </group>
  );
}

// The ceiling: dark acoustic tiles in a grid with a small warm downlight in every fourth, high over the house. Only
// seen from inside (from the seat, looking up or back), never from the overview.
function Ceiling() {
  const g = useRef();
  const tex = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const k = c.getContext("2d");
    k.fillStyle = "#000";
    k.fillRect(0, 0, 256, 256);
    // the downlight: a tiny bright lens in a dim halo
    const gr = k.createRadialGradient(128, 128, 0, 128, 128, 30);
    gr.addColorStop(0, "#fff");
    gr.addColorStop(0.18, "#ffcf8a");
    gr.addColorStop(0.4, "rgba(120,70,20,0.35)");
    gr.addColorStop(1, "rgba(0,0,0,0)");
    k.fillStyle = gr;
    k.fillRect(0, 0, 256, 256);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set((R.x1 - R.x0) / 2.4, (R.z1 - R.z0) / 2.4);
    const tiles = document.createElement("canvas");
    tiles.width = tiles.height = 128;
    const q = tiles.getContext("2d");
    q.fillStyle = "#151112";
    q.fillRect(0, 0, 128, 128);
    q.fillStyle = "#070606";
    q.fillRect(0, 0, 128, 3);
    q.fillRect(0, 0, 3, 128);
    for (let i = 0; i < 500; i++) {
      const r = (k) => {
        const x = Math.sin((i * 3 + k) * 127.1 + 311.7) * 43758.5453;
        return x - Math.floor(x);
      };
      q.fillStyle = `rgba(255,255,255,${r(0) * 0.03})`;
      q.fillRect(r(1) * 128, r(2) * 128, 1, 1);
    }
    const tt = new THREE.CanvasTexture(tiles);
    tt.colorSpace = THREE.SRGBColorSpace;
    tt.wrapS = tt.wrapT = THREE.RepeatWrapping;
    tt.repeat.set((R.x1 - R.x0) / 1.2, (R.z1 - R.z0) / 1.2);
    return { glow: t, tiles: tt };
  }, []);
  useFrame(({ camera }) => {
    g.current.visible = camera.position.y < WALL_H - 0.2;
  });
  return (
    <group ref={g}>
      <mesh position={[(R.x0 + R.x1) / 2, WALL_H - 0.1, (R.z0 + R.z1) / 2]} rotation-x={Math.PI / 2}>
        <planeGeometry args={[R.x1 - R.x0, R.z1 - R.z0]} />
        <meshStandardMaterial map={tex.tiles} emissiveMap={tex.glow} emissive="#ffffff" emissiveIntensity={1.4} roughness={1} />
      </mesh>
    </group>
  );
}

export default function Cinema({ active }) {
  return (
    <group>
      <Masking />
      <Ceiling />
      <ScreenSurface active={active} />
      <Risers />
      <Seating />
      <Audience />
      <WallPanels />
      <BackWall active={active} />
      <Booth />
      <ExitDoor x={R.x0 + 0.18} z={-29.6} face={Math.PI / 2} />
      <ExitDoor x={R.x1 - 0.18} z={-29.6} face={-Math.PI / 2} />
      <Projector3D position={PROJECTOR_AT} active={active} />
    </group>
  );
}
