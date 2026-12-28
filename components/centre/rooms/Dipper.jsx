"use client";

// The night inside the armillary sphere. Walk up to it and the sky behind its rings goes dark, small stars come out, and
// the Northern Dipper (北斗七星) is drawn star by star before it: seven stars, and seven works in the museum, each star
// carrying the name of one. Pick one to be taken to it.
import { useMemo, useRef, useState } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { LIVE } from "@/lib/centre/bake";
import { pageOf } from "@/lib/centre/briefs";
import { getCentre, useCentre } from "@/lib/centre/store";
import { STUDIO, studioShot } from "@/lib/centre/world";
import { act } from "@/lib/centre/tour";
import { SFX } from "@/lib/sfx";

const KAI = '"Kaiti TC", "Kaiti SC", "House Kai", "STKaiti", "KaiTi", "Songti TC", "Songti SC", serif';
// from the lip of the bowl round to the tip of the handle, as the old charts count them; `side`: its name goes above or below
const STARS = [
  { zh: "天樞", at: [0.86, 0.3], side: 1 }, { zh: "天璇", at: [0.76, -0.24], side: -1 }, { zh: "天璣", at: [0.25, -0.2], side: -1 }, { zh: "天權", at: [0.18, 0.22], side: 1 },
  { zh: "玉衡", at: [-0.2, 0.26], side: -1 }, { zh: "開陽", at: [-0.5, 0.36], side: 1 }, { zh: "搖光", at: [-0.86, 0.04], side: -1 },
];
const LINES = [[0, 1], [1, 2], [2, 3], [3, 0], [3, 4], [4, 5], [5, 6]];
const EACH = 0.2; // seconds from one star to the next
const rnd = (k) => { const x = Math.sin(k * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
const ease = (x) => { const u = Math.min(1, Math.max(0, x)); return u * u * (3 - 2 * u); };

function paint(w, h, draw) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
// a star: a hard point in a soft glow, with four fine rays
const starMap = () => paint(256, 256, (g) => {
  const glow = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  for (const [k, a] of [[0, 1], [0.05, 1], [0.09, 0.42], [0.2, 0.09], [0.42, 0.018], [0.8, 0], [1, 0]]) glow.addColorStop(k, `rgba(255,255,255,${a})`);
  g.fillStyle = glow;
  g.fillRect(0, 0, 256, 256);
  for (const [w, h] of [[250, 2.4], [2.4, 250]]) {
    const ray = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    ray.addColorStop(0, "rgba(255,255,255,0.9)");
    ray.addColorStop(1, "rgba(255,255,255,0)");
    g.save(); g.translate(128, 128); g.scale(w / 2, h / 2); g.fillStyle = ray; g.fillRect(-1, -1, 2, 2); g.restore();
  }
});
const label = (name, zh) => paint(640, 160, (g, w) => {
  const serif = getComputedStyle(document.documentElement).getPropertyValue("--font-display").trim() || "Georgia, serif";
  g.textAlign = "center";
  g.shadowColor = "rgba(3,5,12,0.95)";
  for (const again of [1, 0]) { // twice, for a shade deep enough to read against the bronze
    g.shadowBlur = again ? 22 : 8;
    g.fillStyle = "#fff6e2";
    g.font = `400 66px ${serif}`;
    g.fillText(name, w / 2, 72, w - 30);
    g.fillStyle = "#e9b862";
    g.font = `400 38px ${KAI}`;
    g.fillText(zh, w / 2, 126);
  }
});

export default function Dipper({ y }) {
  const names = useCentre((s) => s.names), narrow = useThree((s) => s.size.width / s.size.height < 1.2), open = useCentre((s) => s.studio === "sphere");
  const root = useRef(), dome = useRef(), field = useRef(), stars = useRef([]), marks = useRef([]), lines = useRef([]), run = useRef({ t: 0, k: 0, lit: 0 });
  const [over, setOver] = useState(-1);
  const m = useMemo(() => {
    const light = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }, dot = starMap();
    // small stars over the inside of the globe, more of them along a band, as the river of heaven has
    const at = [], col = [], c = new THREE.Color(), band = new THREE.Vector3(0.5, 0.75, 0.4).normalize(), p = new THREE.Vector3();
    for (let i = 0; at.length < 900 * 3; i++) {
      p.set(rnd(i) - 0.5, rnd(i + 0.37) - 0.5, rnd(i + 0.71) - 0.5).normalize();
      if (rnd(i + 0.9) > 0.22 + Math.exp(-((p.dot(band) / 0.2) ** 2))) continue;
      at.push(p.x * 0.63, p.y * 0.63, p.z * 0.63);
      c.set(["#ffe2b0", "#cfe0ff", "#ffffff"][i % 3]).multiplyScalar(0.25 + 1.1 * rnd(i + 0.13) ** 3);
      col.push(c.r, c.g, c.b);
    }
    const sky = new THREE.BufferGeometry();
    sky.setAttribute("position", new THREE.Float32BufferAttribute(at, 3));
    sky.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    return {
      sky, dot,
      points: new THREE.PointsMaterial({ ...light, map: dot, size: 0.03, vertexColors: true, opacity: 0 }),
      night: new THREE.MeshBasicMaterial({ color: "#050a1a", transparent: true, depthWrite: false, side: THREE.BackSide, opacity: 0 }),
      stars: STARS.map(() => new THREE.MeshBasicMaterial({ ...light, map: dot, color: new THREE.Color(1.9, 1.45, 0.85), opacity: 0 })),
      line: new THREE.MeshBasicMaterial({ ...light, color: new THREE.Color(1.1, 0.78, 0.36), opacity: 0.75 }),
      marks: STARS.map((s, i) => new THREE.MeshBasicMaterial({ map: names[i] ? label(names[i], s.zh) : null, transparent: true, depthWrite: false, toneMapped: false, opacity: 0 })),
    };
  }, [names]);
  // it hangs between the sphere and whoever stands before it, square to them
  const { place, turn, size } = useMemo(() => {
    const eye = new THREE.Vector3(...studioShot("sphere", narrow ? 0.5 : 1.6).position).sub(new THREE.Vector3(STUDIO.globe.x, y, STUDIO.globe.z)), size = narrow ? 0.48 : 0.5;
    return { place: eye.clone().normalize().multiplyScalar(0.9).add(new THREE.Vector3(0, 0.035, 0)), turn: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(eye, new THREE.Vector3(), new THREE.Vector3(0, 1, 0))), size };
  }, [narrow, y]);
  useFrame(({ clock }, dtRaw) => {
    const s = run.current, dt = Math.min(dtRaw, 0.05), c = getCentre(), on = c.studio === "sphere" && c.here === "studio";
    s.t = on ? (c.arrived || s.t ? s.t + dt : 0) : 0;
    s.k += ((on ? 1 : 0) - s.k) * (1 - Math.exp(-dt / (on ? 0.7 : 0.25)));
    root.current.visible = s.k > 0.01;
    if (!root.current.visible) { s.lit = 0; return; }
    if (matchMedia("(prefers-reduced-motion: reduce)").matches && s.t) s.t = 99;
    dome.current.material.opacity = 0.8 * s.k;
    field.current.material.opacity = s.k;
    field.current.rotation.y += dt * 0.02;
    const time = clock.elapsedTime, lit = Math.min(STARS.length, Math.floor((s.t - 0.35) / EACH) + 1);
    if (lit > s.lit && s.t < 90) SFX.play("star", { n: lit - 1 });
    s.lit = Math.max(0, lit);
    STARS.forEach((_, i) => {
      const el = stars.current[i], a = on ? ease((s.t - 0.35 - i * EACH) / 0.45) : Math.min(s.k, el?.material.opacity ?? 0), hot = i === over;
      if (!el) return;
      el.material.opacity = a * (0.88 + 0.12 * Math.sin(time * (1.7 + i * 0.23) + i * 2));
      marks.current[i].material.opacity = a * (over < 0 || hot ? 1 : 0.5);
      const w = (0.2 + 0.12 * (1 - a)) * (hot ? 1.55 : 1);
      el.scale.setScalar(el.scale.x + (w - el.scale.x) * (1 - Math.exp(-dt / 0.07)));
    });
    LINES.forEach(([, to], i) => { lines.current[i].scale.x = Math.max(0.0001, on ? ease((s.t - 0.35 - Math.max(to, i === 3 ? 3 : 0) * EACH) / 0.4) : s.k); });
  });
  const word = narrow ? 1.12 : 1;
  return (
    <group ref={root} position-y={y} userData={LIVE} visible={false}>
      <mesh ref={dome} material={m.night} raycast={() => null} renderOrder={1}><sphereGeometry args={[0.655, 48, 32]} /></mesh>
      <points ref={field} geometry={m.sky} material={m.points} raycast={() => null} renderOrder={2} />
      <group position={place} quaternion={turn}>
        {LINES.map(([a, b], i) => {
          // drawn from one star toward the next, stopping short of both
          const [ax, ay] = STARS[a].at, [bx, by] = STARS[b].at, long = Math.hypot(bx - ax, by - ay) * size, gap = 0.028;
          return (
            <group key={i} position={[ax * size, ay * size, 0]} rotation-z={Math.atan2(by - ay, bx - ax)}>
              <group ref={(el) => { lines.current[i] = el; }} position-x={gap}>
                <mesh material={m.line} position-x={(long - gap * 2) / 2} raycast={() => null} renderOrder={3}><planeGeometry args={[long - gap * 2, 0.0022]} /></mesh>
              </group>
            </group>
          );
        })}
        {STARS.map(({ at: [x, h], side }, i) => names[i] && (
          <group key={i} position={[x * size, h * size, 0.002]}>
            <mesh ref={(el) => { stars.current[i] = el; }} material={m.stars[i]} raycast={() => null} renderOrder={4}><planeGeometry /></mesh>
            <mesh ref={(el) => { marks.current[i] = el; }} material={m.marks[i]} position-y={side * 0.062 * word} scale={word} raycast={() => null} renderOrder={5}><planeGeometry args={[0.36, 0.09]} /></mesh>
            {/* what takes the pointer: the star and its name together */}
            {open && (
              <mesh
                position={[0, side * 0.03, 0.01]}
                onPointerOver={(e) => { e.stopPropagation(); setOver(i); SFX.play("hover"); document.body.style.cursor = "pointer"; }}
                onPointerOut={() => { setOver(-1); document.body.style.cursor = "grab"; }}
                onClick={(e) => { e.stopPropagation(); if (e.delta > 6) return; SFX.play("tick"); document.body.style.cursor = ""; act(["centre:navigate", pageOf(names[i])]); }}
              >
                <planeGeometry args={[0.24, 0.15]} />
                <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
              </mesh>
            )}
          </group>
        ))}
      </group>
    </group>
  );
}
