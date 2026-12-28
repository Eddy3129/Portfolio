import { shortName } from "@/lib/centre/briefs";
"use client";

// What a real gallery has besides its works: glazed skylights with the Kimbell's curved aluminium reflectors under them,
// lighting track with its heads aimed, low cord barriers, floor grilles, a way-out sign, a hygrometer, cameras, a chair
// for the attendant; the works' years set along the east wall; two pieces of sculpture and a plant or two, all scanned
// from real ones (Poly Haven); and a slow mobile of seven rings, one for each work, turning over the middle of the hall.
import { useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { finish } from "@/lib/centre/lit";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { PLINTHS, ROOMS } from "@/lib/centre/world";
import { HEADS, RAILS, SLOTS, STANDS } from "@/lib/centre/gallery";
import { BAKE, LIVE } from "@/lib/centre/bake";
import { reflects } from "@/lib/centre/worn";
import { layerOf } from "@/lib/centre/mirror";
import { Radio } from "./Players";

const R = ROOMS.museum, MIRRORED = layerOf(1);
const mat = (color, roughness, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
const M = {
  black: mat("#141416", 0.5, { metalness: 0.4 }),
  steel: reflects(mat("#aeb1b4", 0.28, { metalness: 0.95 }), 0.8),
  cord: mat("#1f1d1b", 0.9),
  aluminium: reflects(mat("#d3d6d8", 0.42, { metalness: 0.55, emissive: "#dfe9f2", emissiveIntensity: 0.2, side: THREE.DoubleSide }), 0.6),
  brass: reflects(mat("#c79a4e", 0.2, { metalness: 1 }), 1.1),
  lens: new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.7, 2.1), toneMapped: false }),
  pearl: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 1.55, 1.1), toneMapped: false }),
  white: mat("#dcd9d2", 0.6),
};
function paint(w, h, draw) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return finish(t);
}
const rnd = (k) => { const x = Math.sin(k * 71.7 + 13.1) * 43758.5453; return x - Math.floor(x); };
const put = (g, x, y, z) => g.toNonIndexed().translate(x, y, z);
const box = (w, h, d, x, y, z) => put(new THREE.BoxGeometry(w, h, d), x, y, z);

// ---- overhead ----
// an overcast sky, for the glass
const skyPaint = () => paint(1024, 128, (g, w, h) => {
  g.fillStyle = "#b9c8d6";
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 170; i++) {
    const x = rnd(i) * w, y = rnd(i + 0.4) * h, r = 20 + rnd(i + 0.7) * 85, l = g.createRadialGradient(x, y, 0, x, y, r);
    l.addColorStop(0, rnd(i + 0.2) > 0.35 ? "rgba(246, 248, 250, 0.3)" : "rgba(120, 142, 166, 0.22)");
    l.addColorStop(1, "rgba(200, 212, 224, 0)");
    g.fillStyle = l;
    g.fillRect(0, 0, w, h);
  }
});
function Skylights() {
  const { sky, bars, wings } = useMemo(() => {
    const s = SLOTS[0], n = Math.round(s.w / 1.1), parts = [];
    for (let i = 0; i <= n; i++) parts.push(box(0.045, 0.16, s.d + 0.5, -s.w / 2 + (i * s.w) / n, 0, 0));
    for (const z of [-0.42, 0, 0.42]) parts.push(box(s.w, 0.05, 0.04, 0, 0.02, z * s.d));
    for (const e of [-1, 1]) parts.push(box(s.w, 0.3, 0.06, 0, 0, e * (s.d / 2 + 0.12)));
    // the reflectors: two wings of bent sheet, open along the middle, hung on rods; a joint every other bar
    const w = [];
    for (const e of [-1, 1]) for (let i = 0; i < 10; i++) {
      const len = s.w / 10 - 0.03, g = new THREE.CylinderGeometry(1.75, 1.75, len, 18, 1, true, 0.1, 0.72).rotateZ(Math.PI / 2);
      // the sheet's arc, leaning from the middle outward and down
      const p = g.attributes.position, v = new THREE.Vector3();
      for (let k = 0; k < p.count; k++) {
        v.fromBufferAttribute(p, k);
        const a = Math.atan2(v.z, -v.y) - Math.PI / 2, t = THREE.MathUtils.clamp((Math.abs(a) % Math.PI) / 0.82, 0, 1);
        p.setXYZ(k, v.x, -0.5 - 0.42 * t * t, e * (0.1 + 1.12 * t));
      }
      g.computeVertexNormals();
      w.push(put(g, -s.w / 2 + ((i + 0.5) * s.w) / 10, 0, 0));
    }
    const rods = [];
    for (let i = 0; i <= 5; i++) for (const e of [-1, 1]) rods.push(put(new THREE.CylinderGeometry(0.008, 0.008, 0.62, 6), -s.w / 2 + 0.5 + (i * (s.w - 1)) / 5, -0.3, e * 0.4));
    return { sky: new THREE.MeshBasicMaterial({ map: skyPaint(), color: new THREE.Color(1.25, 1.25, 1.25), toneMapped: false, side: THREE.DoubleSide }), bars: mergeGeometries([...parts, ...rods]), wings: mergeGeometries(w) };
  }, []);
  return SLOTS.map((s) => (
    <group key={s.z} position={[s.x, s.y, s.z]}>
      <mesh material={sky} position-y={0.24} rotation-x={Math.PI / 2}><planeGeometry args={[s.w, s.d + 1.6]} /></mesh>
      <mesh geometry={bars} material={M.black} position-y={0.06} />
      <mesh geometry={wings} material={M.aluminium} />
    </group>
  ));
}
function Track() {
  const { rails, cans, lens } = useMemo(() => {
    const rails = [], cans = [], lens = [], q = new THREE.Quaternion(), down = new THREE.Vector3(0, -1, 0), v = new THREE.Vector3(), m = new THREE.Matrix4(), one = new THREE.Vector3(1, 1, 1);
    for (const { x, y, z0, z1 } of RAILS) {
      rails.push(box(0.036, 0.034, z1 - z0, x, y, (z0 + z1) / 2));
      for (let z = z0 + 0.6; z < z1; z += 3.1) rails.push(put(new THREE.CylinderGeometry(0.005, 0.005, 1.7, 5), x, y + 0.86, z));
    }
    for (const { at, to } of HEADS) {
      const [x, y, z] = at;
      rails.push(box(0.05, 0.03, 0.17, x, y + 0.115, z), put(new THREE.CylinderGeometry(0.008, 0.008, 0.1, 6), x, y + 0.055, z));
      m.compose(v.set(x, y, z), q.setFromUnitVectors(down, new THREE.Vector3(to[0] - x, to[1] - y, to[2] - z).normalize()), one);
      const can = [new THREE.CylinderGeometry(0.052, 0.056, 0.2, 20).translate(0, -0.05, 0), new THREE.CylinderGeometry(0.036, 0.05, 0.07, 20).translate(0, 0.085, 0)];
      for (let i = 0; i < 4; i++) can.push(new THREE.CylinderGeometry(0.057, 0.057, 0.005, 20).translate(0, 0.012 + i * 0.013, 0)); // cooling fins
      cans.push(...can.map((g) => g.toNonIndexed().applyMatrix4(m)));
      lens.push(new THREE.CircleGeometry(0.044, 20).rotateX(Math.PI / 2).translate(0, -0.146, 0).toNonIndexed().applyMatrix4(m));
    }
    return { rails: mergeGeometries([...rails, ...cans]), lens: mergeGeometries(lens) };
  }, []);
  return (
    <>
      <mesh geometry={rails} material={M.black} />
      <mesh geometry={lens} material={M.lens} />
    </>
  );
}

// ---- at the floor ----
// a cord at shin height round three sides of each work: it says how near is near enough
function Barriers() {
  const { posts, cords } = useMemo(() => {
    const posts = [], cords = [], w = 1.28, H = 0.46;
    for (const p of PLINTHS) {
      const m = new THREE.Matrix4().makeRotationY(p.ry).setPosition(p.x, 0, p.z), at = p.wall ? [[-w, -0.9], [-w, 1.42], [w, 1.42], [w, -0.9]] : [[-w, -w], [-w, 1.42], [0.62, 1.42]];
      at.forEach(([x, z], i) => {
        posts.push(...[new THREE.CylinderGeometry(0.0085, 0.0085, H, 10).translate(0, H / 2, 0), new THREE.CylinderGeometry(0.085, 0.09, 0.012, 28).translate(0, 0.006, 0), new THREE.SphereGeometry(0.014, 12, 8).translate(0, H, 0)].map((g) => g.toNonIndexed().translate(x, 0, z).applyMatrix4(m)));
        if (!i) return;
        const [a, b] = at[i - 1], mid = new THREE.Vector3((a + x) / 2, H - 0.045 - 0.05, (b + z) / 2);
        cords.push(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(new THREE.Vector3(a, H - 0.02, b), mid, new THREE.Vector3(x, H - 0.02, z)), 14, 0.0035, 5).toNonIndexed().applyMatrix4(m));
      });
    }
    return { posts: mergeGeometries(posts), cords: mergeGeometries(cords) };
  }, []);
  return (
    <>
      <mesh geometry={posts} material={M.steel} layers={MIRRORED} />
      <mesh geometry={cords} material={M.cord} />
    </>
  );
}
function Grilles() {
  const map = useMemo(() => {
    const t = paint(64, 64, (g, w, h) => {
      g.fillStyle = "#080807";
      g.fillRect(0, 0, w, h);
      g.fillStyle = "#6f5a38";
      for (let i = 0; i < 4; i++) g.fillRect(i * 16, 0, 5, h);
      g.fillRect(0, 0, w, 5);
      g.fillRect(0, h - 5, w, 5);
    });
    t.wrapS = THREE.RepeatWrapping;
    return t;
  }, []);
  const strip = (x, z, len, ry) => {
    const t = map.clone();
    t.repeat.x = len * 9;
    return <mesh key={`${x},${z}`} position={[x, 0.0285, z]} rotation={[-Math.PI / 2, 0, ry]}><planeGeometry args={[len, 0.13]} /><meshStandardMaterial map={t} roughness={0.5} metalness={0.5} /></mesh>;
  };
  return [strip(11, R.z0 + 0.42, 20.6, 0), strip(R.x1 - 0.62, -23, 20.6, Math.PI / 2), strip(R.x0 + 0.5, -28.2, 10.6, Math.PI / 2)];
}

// ---- on the walls ----
// the works along their years, in the order they were made: set on the stone of the east wall, above the picture walls
function Years({ projects }) {
  const tex = useMemo(() => paint(4096, 512, (g, w, h) => {
    const css = getComputedStyle(document.documentElement), serif = css.getPropertyValue("--font-display").trim() || "Georgia, serif", sans = css.getPropertyValue("--font-sans").trim() || "sans-serif";
    const dated = projects.filter((p) => p.date).map((p) => ({ name: shortName(p.title), d: new Date(p.date) }));
    if (!dated.length) return;
    const y0 = dated[0].d.getFullYear(), y1 = dated[dated.length - 1].d.getFullYear() + 1, X = (d) => 120 + ((d - new Date(y0, 0, 1)) / (new Date(y1, 0, 1) - new Date(y0, 0, 1))) * (w - 240);
    g.fillStyle = g.strokeStyle = "#33271b";
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(120, 300);
    g.lineTo(w - 120, 300);
    g.stroke();
    for (let y = y0; y < y1; y++) for (let m = 0; m < 12; m++) g.fillRect(X(new Date(y, m, 1)) - 1.5, 300, 3, m ? 14 : 34);
    g.font = `400 190px ${serif}`;
    for (let y = y0; y < y1; y++) g.fillText(y, X(new Date(y, 0, 1)) - 6, 492);
    let last = [-1e4, -1e4, -1e4];
    g.font = `500 56px ${sans}`;
    for (const { name, d } of dated) {
      const x = X(d), row = last.findIndex((e) => x > e + 40), k = row < 0 ? 2 : row, y = 250 - k * 84;
      last[k] = x + g.measureText(name).width;
      g.fillRect(x - 2, y - 46, 4, 300 - y + 46);
      g.beginPath();
      g.arc(x, 300, 13, 0, 7);
      g.fill();
      g.fillText(name, x + 18, y);
    }
  }), [projects]);
  return <mesh position={[R.x1 - 0.375, 6.35, -23.3]} rotation-y={-Math.PI / 2}><planeGeometry args={[17, 2.125]} /><meshBasicMaterial map={tex} transparent /></mesh>;
}
function Signs() {
  const { exit, dial } = useMemo(() => ({
    exit: paint(512, 192, (g, w, h) => {
      g.fillStyle = "#0d5a3c";
      g.fillRect(0, 0, w, h);
      g.fillStyle = "#eafff4";
      g.font = "700 118px system-ui, sans-serif";
      g.textBaseline = "middle";
      g.fillText("EXIT", 40, h / 2 + 6);
      g.beginPath();
      g.moveTo(378, 96); g.lineTo(440, 44); g.lineTo(440, 78); g.lineTo(484, 78); g.lineTo(484, 114); g.lineTo(440, 114); g.lineTo(440, 148);
      g.fill();
    }),
    dial: paint(256, 256, (g, w) => {
      g.fillStyle = "#efece4";
      g.fillRect(0, 0, w, w);
      g.fillStyle = "#23262a";
      g.fillRect(28, 40, 200, 128);
      g.fillStyle = "#bfe3cf";
      g.font = "600 58px ui-monospace, monospace";
      g.fillText("20.5", 44, 96);
      g.fillText("50%", 44, 152);
      g.fillStyle = "#6d675d";
      g.font = "500 20px system-ui, sans-serif";
      g.fillText("TEMP °C  ·  RH", 44, 206);
    }),
  }), []);
  return (
    <>
      <group position={[7.75, 3.72, R.z1 - 0.3]} rotation-y={Math.PI}>
        <mesh material={M.black}><boxGeometry args={[0.56, 0.22, 0.05]} /></mesh>
        <mesh position-z={0.027}><planeGeometry args={[0.53, 0.2]} /><meshStandardMaterial map={exit} emissiveMap={exit} emissive="#ffffff" emissiveIntensity={0.9} /></mesh>
      </group>
      <group position={[R.x0 + 0.25, 1.55, -17.2]} rotation-y={Math.PI / 2}>
        <mesh material={M.white}><boxGeometry args={[0.13, 0.13, 0.03]} /></mesh>
        <mesh position-z={0.016}><planeGeometry args={[0.12, 0.12]} /><meshStandardMaterial map={dial} roughness={0.4} /></mesh>
      </group>
    </>
  );
}

// ---- scanned things, fetched with the building, so that no room has any left to wait for ----
const SCANS = [
  ["whale", [STANDS[0].x, STANDS[0].h, STANDS[0].z], 0.62, 1.25],
  ["bust", [STANDS[1].x, STANDS[1].h, STANDS[1].z], -0.32, 1.25],
  ["chair", [20.7, 0.03, -14.0], -2.3, 1],
  ["plant1", [21.0, 0.03, -12.9], 0.4, 1.1],
  ["plant2", [5.3, 0.03, -12.75], 2.1, 1.15],
  ["camera", [0.3, 5.7, -33.4], 0.9, 1],
  ["camera", [21.5, 5.7, -12.6], -2.4, 1],
];
let decoded = null;
const fetchScan = (name) => ((decoded ??= new Map()).has(name) || decoded.set(name, new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`/scans/${name}.glb`)), decoded.get(name));
export function Scans({ list = SCANS }) {
  const host = useRef(), asked = useRef(false), gl = useThree((s) => s.gl);
  useEffect(() => {
    if (asked.current) return;
    asked.current = true;
    const at = host.current;
    list.forEach(async ([name, pos, ry, scale]) => {
      const { scene } = await fetchScan(name).catch(() => ({})); // the hall is whole without them
      if (!scene) return;
      const o = scene.clone(), size = new THREE.Box3().setFromObject(o);
      o.position.y -= size.min.y;
      const holder = new THREE.Group().add(o);
      holder.position.set(...pos);
      holder.rotation.y = ry;
      holder.scale.setScalar(scale);
      o.traverse((m) => {
        if (!m.isMesh) return;
        m.raycast = () => {};
        m.receiveShadow = true;
        m.layers.enable(1);
        reflects(m.material, 0.7);
        if (m.material.map) gl.initTexture(m.material.map);
        for (const t of Object.values(m.material)) if (t?.isTexture && !t.isRenderTargetTexture) finish(t);
      });
      at.add(holder);
    });
  }, [gl, list]);
  return <group ref={host} userData={LIVE} />;
}

// ---- the mobile: seven rings, one inside another, each turning a little slower than the last ----
function Mobile() {
  const rings = useRef([]);
  const geo = useMemo(() => Array.from({ length: 7 }, (_, i) => {
    const r = 0.36 + i * 0.185;
    return { r, band: new THREE.TorusGeometry(r, 0.013 + i * 0.0014, 12, 128), pearl: new THREE.SphereGeometry(0.032 + i * 0.004, 20, 14).translate(r, 0, 0) };
  }), []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    rings.current.forEach((g, i) => g?.rotation.set(0.5 * Math.sin(t * 0.05 + i * 0.9) + i * 0.24, t * (0.16 - i * 0.017) * (i % 2 ? -1 : 1) + i * 1.1, t * 0.045 * (i % 2 ? 1 : -1)));
  });
  return (
    <group position={[11, 6.75, -24.4]} userData={LIVE}>
      {geo.map((g, i) => (
        <group key={i} ref={(el) => { rings.current[i] = el; }}>
          <mesh geometry={g.band} material={M.brass} layers={MIRRORED} raycast={() => null} />
          <mesh geometry={g.pearl} material={M.pearl} layers={MIRRORED} raycast={() => null} />
        </group>
      ))}
      <mesh material={M.black} position-y={2.7}><cylinderGeometry args={[0.003, 0.003, 2.4, 5]} /></mesh>
    </group>
  );
}

export default function Fittings({ inside, active, projects }) {
  const over = useRef();
  // what hangs from the vaults goes with them: the lobby looks in from above
  useFrame(({ camera }) => { over.current.visible = inside && camera.position.y < 8.5; });
  return (
    <group userData={BAKE}>
      <group ref={over} userData={LIVE}>
        <Skylights />
        <Track />
        <Mobile />
        <Years projects={projects} />
      </group>
      <Barriers />
      <Grilles />
      <Signs />
      <Radio room="museum" ry={-1.1} />
      <Scans />
    </group>
  );
}
