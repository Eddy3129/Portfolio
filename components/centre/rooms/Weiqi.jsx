"use client";

// The weiqi board on its table, and the game on it (lib/go/game.js): stones that drop as they are played, the ones
// taken lying in the bowls' lids, a ghost of the stone you are about to put down.
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { BLACK, colOf, N, PASS, point, POINTS, rowOf, WHITE } from "@/lib/go/board";
import { canPlay, getGame, play, restart, setCursor, useGame } from "@/lib/go/game";
import { useCentre } from "@/lib/centre/store";
import { LIVE } from "@/lib/centre/bake";

const SIZE = 0.46, STEP = 0.0485, R = 0.0226, FLAT = 0.42;
const at = (p) => [(colOf(p) - 4) * STEP, (rowOf(p) - 4) * STEP];
const STONE = new THREE.SphereGeometry(R, 32, 18).scale(1, FLAT, 1), DISC = new THREE.CircleGeometry(R * 1.35, 24).rotateX(-Math.PI / 2);
const SLATE = new THREE.MeshStandardMaterial({ color: "#17171a", roughness: 0.42 }), SHELL = new THREE.MeshStandardMaterial({ color: "#efeae0", roughness: 0.24 });
const HIDE = new THREE.Matrix4().makeScale(0, 0, 0);

const rand = (k) => { const x = Math.sin(k * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
// a board of kaya: straight grain, nine lines each way, the five star points
function face() {
  const c = document.createElement("canvas"), S = (c.width = c.height = 1024), g = c.getContext("2d"), px = S / SIZE;
  g.fillStyle = "#cfa661";
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 150; i++) {
    g.fillStyle = `rgba(${rand(i) > 0.35 ? "112, 70, 26" : "240, 205, 140"}, ${0.03 + rand(i + 3) * 0.09})`;
    g.fillRect(rand(i + 7) * S, 0, 1 + rand(i + 9) * 9, S);
  }
  g.fillStyle = "#24170b";
  const a = S / 2 - 4 * STEP * px, l = 8 * STEP * px;
  for (let i = 0; i < N; i++) {
    const o = a + i * STEP * px, w = i % 8 ? 2.4 : 4;
    g.fillRect(o - w / 2, a - 2, w, l + 4);
    g.fillRect(a - 2, o - w / 2, l + 4, w);
  }
  for (const [x, y] of [[2, 2], [6, 2], [4, 4], [2, 6], [6, 6]]) { g.beginPath(); g.arc(a + x * STEP * px, a + y * STEP * px, 9, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 16;
  return t;
}
// the dark a stone keeps under itself
function pool() {
  const c = document.createElement("canvas"), g = c.getContext("2d");
  c.width = c.height = 64;
  const f = g.createRadialGradient(32, 32, 16, 32, 32, 32);
  f.addColorStop(0, "rgba(20, 10, 2, 0.75)");
  f.addColorStop(1, "rgba(20, 10, 2, 0)");
  g.fillStyle = f;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

// `y`: the board's top. Its bowls' lids are at `lids`: [x, z] for the stones Black has taken, then White's
export default function WeiqiBoard({ y, lids }) {
  const map = useMemo(() => face(), []), dark = useMemo(() => pool(), []);
  const black = useRef(null), white = useRef(null), under = useRef(null), ghost = useRef(null), ring = useRef(null), owned = useRef(null);
  const { board, moves, cursor, own, turn } = useGame();
  const playing = useCentre((s) => s.studio === "weiqi" && s.arrived), sat = useCentre((s) => s.studio === "weiqi");
  const last = moves.at(-1), drop = useRef(1);
  // whoever sits down gets a clear board
  useEffect(() => { if (sat && !getGame().begun) restart(); }, [sat]);
  useEffect(() => { if (!playing) setCursor(null); }, [playing]);

  const lay = (lift) => {
    const o = new THREE.Object3D(), n = [0, 0, 0];
    const mesh = [null, black.current, white.current];
    POINTS.forEach((p, i) => {
      const c = board.at[p], [x, z] = at(p);
      o.position.set(x + (rand(p) - 0.5) * 0.002, y + 0.0006, z + (rand(p + 5) - 0.5) * 0.002);
      o.updateMatrix();
      under.current.setMatrixAt(i, c ? o.matrix : HIDE);
      if (!c) return;
      o.position.y = y + R * FLAT + (p === last ? lift : 0);
      o.updateMatrix();
      mesh[c].setMatrixAt(n[c]++, o.matrix);
    });
    // the stones taken, heaped in the taker's lid
    [BLACK, WHITE].forEach((who, k) => {
      const c = 3 - who;
      for (let i = 0; i < Math.min(board.taken[who], 24); i++) {
        const r = i ? 0.017 + 0.013 * (i % 3) : 0, a = i * 2.4;
        o.position.set(lids[k][0] + Math.cos(a) * r, y - 0.043 + ((i / 7) | 0) * 0.013, lids[k][1] + Math.sin(a) * r);
        o.updateMatrix();
        mesh[c].setMatrixAt(n[c]++, o.matrix);
      }
    });
    for (const c of [BLACK, WHITE]) { mesh[c].count = n[c]; mesh[c].instanceMatrix.needsUpdate = true; }
    under.current.instanceMatrix.needsUpdate = true;
  };
  const again = useRef(lay);
  useLayoutEffect(() => { again.current = lay; });
  useLayoutEffect(() => { drop.current = last && getGame().begun ? 0 : 1; again.current(0); }, [board, last]);
  // at the end, a chip on every point of whoever holds it
  useLayoutEffect(() => {
    const o = new THREE.Object3D(), c = new THREE.Color();
    POINTS.forEach((p, i) => {
      const who = own && Math.abs(own[p]) > 0.3 ? (own[p] > 0 ? BLACK : WHITE) : 0, [x, z] = at(p);
      o.position.set(x, y + (board.at[p] ? R * FLAT * 2 + 0.002 : 0.002), z);
      o.updateMatrix();
      owned.current.setMatrixAt(i, who && board.at[p] !== who ? o.matrix : HIDE);
      owned.current.setColorAt(i, c.set(who === BLACK ? "#111114" : "#f6f1e6"));
    });
    owned.current.instanceMatrix.needsUpdate = owned.current.instanceColor.needsUpdate = true;
  }, [own, board, y]);

  useFrame((_, dt) => {
    if (drop.current >= 1) return;
    const t = (drop.current = Math.min(1, drop.current + dt / 0.16));
    again.current(0.05 * (1 - t * t));
  });

  const near = (e) => {
    const v = e.eventObject.worldToLocal(e.point.clone()), c = Math.round(v.x / STEP) + 4, r = Math.round(-v.y / STEP) + 4; // the plane lies on its back
    return c >= 0 && r >= 0 && c < N && r < N ? point(c, r) : null;
  };
  const show = playing && turn === "you" && cursor && board.at[cursor] === 0, [gx, gz] = at(cursor ?? point(4, 4)), [lx, lz] = at(last || point(4, 4));
  return (
    <group userData={LIVE}>
      <mesh
        position-y={y}
        rotation-x={-Math.PI / 2}
        onPointerMove={playing ? (e) => { const p = near(e); setCursor(p); if (!e.nativeEvent.buttons) document.body.style.cursor = p && canPlay(p) ? "pointer" : "grab"; } : undefined}
        onPointerOut={playing ? () => { setCursor(null); document.body.style.cursor = "grab"; } : undefined}
        onClick={playing ? (e) => { e.stopPropagation(); const p = near(e); if (e.delta < 8 && p) play(p); } : undefined}
      >
        <planeGeometry args={[SIZE, SIZE]} />
        <meshStandardMaterial map={map} roughness={0.5} />
      </mesh>
      <instancedMesh ref={under} args={[DISC, undefined, POINTS.length]} frustumCulled={false}><meshBasicMaterial map={dark} transparent depthWrite={false} /></instancedMesh>
      <instancedMesh ref={black} args={[STONE, SLATE, 110]} frustumCulled={false} />
      <instancedMesh ref={white} args={[STONE, SHELL, 110]} frustumCulled={false} />
      <instancedMesh ref={owned} args={[undefined, undefined, POINTS.length]} visible={!!own} frustumCulled={false}><boxGeometry args={[0.013, 0.002, 0.013]} /><meshBasicMaterial /></instancedMesh>
      <mesh ref={ghost} geometry={STONE} position={[gx, y + R * FLAT, gz]} visible={!!show}><meshStandardMaterial color="#17171a" roughness={0.4} transparent opacity={0.5} /></mesh>
      {/* the last stone played */}
      <mesh ref={ring} position={[lx, y + R * FLAT * 2 + 0.0008, lz]} rotation-x={-Math.PI / 2} visible={sat && !!last && last !== PASS && !own}>
        <ringGeometry args={[0.0065, 0.0088, 28]} />
        <meshBasicMaterial color={moves.length & 1 ? "#f3e3bd" : "#a5342a"} />
      </mesh>
    </group>
  );
}
