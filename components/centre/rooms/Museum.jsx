"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { ROOMS, PLINTH, PLINTHS, PARTITION, BOARD_LOCAL } from "@/lib/centre/world";
import { getCentre, setCentre, useCentre } from "@/lib/centre/store";
import { SFX } from "@/lib/sfx";
import { modelOf, entityOf, shortName } from "../exhibits";
import { Outlines } from "../exhibits/maquette";
import Draped from "../exhibits/Draped";
import InfoBoard from "../exhibits/InfoBoard";
import { OFF } from "@/lib/centre/debug";

const R = ROOMS.museum;
const H = 9.5; // the gallery's ceiling line: track lights and rising walls stop here
const BRASS = { color: "#b08a4a", metalness: 0.8, roughness: 0.32 };
const METAL = { color: "#111214", metalness: 0.7, roughness: 0.35 };
const PLINTH_MAT = { color: "#e6e1d7", roughness: 0.72 };

// lettering and plaque numbers are drawn once into canvas textures, so they stay crisp and cost one quad each
function textTexture(draw, w, h) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// The Kimbell's three materials, painted once into tiling canvases: travertine (warm, banded), oak parquet in
// short staggered strips, and board-marked concrete for the vaults.
function noiseCanvas(w, h, paint) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  paint(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}
const rand = (k) => {
  const x = Math.sin(k * 127.1) * 43758.5453;
  return x - Math.floor(x);
};
function travertine() {
  // Roman travertine as the Kimbell laid it: large slabs (one texture = 2 x 4 slabs, about 0.8 x 1.6 m each) in
  // running bond, the joints hairline and a shade lighter than the stone. The stone is a warm cream, and its
  // character is in the bedding: long, wavering horizontal veins of darker and paler calcite, and the voids gas
  // bubbles left, small dark lenses stretched along the bed.
  return noiseCanvas(1024, 1024, (g, w, h) => {
    g.fillStyle = "#d9ccb3";
    g.fillRect(0, 0, w, h);
    const course = h / 4, slab = w / 2;
    for (let r = 0; r < 4; r++) {
      const y = r * course;
      for (let c = -1; c < 2; c++) {
        const k = r * 3 + c + 3, x = c * slab + (r % 2) * slab * 0.5;
        g.fillStyle = `hsl(${36 + rand(k) * 4}, ${20 + rand(k + 1) * 7}%, ${77 + rand(k + 9) * 4}%)`;
        g.fillRect(x, y, slab, course);
      }
      // the bedding: bands of veins that wander together
      for (let v = 0; v < 70; v++) {
        const dark = rand(r * 90 + v) > 0.35;
        g.strokeStyle = dark ? `rgba(122, 96, 62, ${0.03 + rand(r * 50 + v) * 0.08})` : `rgba(255, 248, 230, ${0.05 + rand(v + 3) * 0.1})`;
        g.lineWidth = 0.5 + rand(v + r) * (dark ? 2.2 : 3.5);
        const yy = y + rand(r * 31 + v) * course, amp = 1 + rand(v * 3) * 4, fq = 0.004 + rand(v * 7) * 0.01;
        const x0 = rand(v * 11 + r) * w * 0.6, len = w * (0.3 + rand(v * 13) * 0.9);
        g.beginPath();
        for (let x = x0; x <= x0 + len; x += 16) {
          const yv = yy + Math.sin(x * fq + v) * amp + Math.sin(x * fq * 3.1 + r) * amp * 0.3;
          x === x0 ? g.moveTo(x % w, yv) : g.lineTo(x, yv);
        }
        g.stroke();
      }
      // voids: dark lenses along the bed, each with a pale lip
      for (let i = 0; i < 16; i++) {
        const k = r * 300 + i, vx = rand(k) * w, vy = y + 6 + rand(k + 1) * (course - 12), vw = 3 + rand(k + 2) * 16, vh = 0.6 + rand(k + 3) * 1.4;
        g.fillStyle = `rgba(110, 84, 54, ${0.14 + rand(k + 4) * 0.22})`;
        g.beginPath();
        g.ellipse(vx, vy, vw, vh, 0, 0, Math.PI * 2);
        g.fill();
        g.fillStyle = "rgba(255, 250, 236, 0.22)";
        g.fillRect(vx - vw * 0.7, vy + vh, vw * 1.4, 1);
      }
      // the joints: a hairline of pale grout, the slab edge just catching shadow beneath
      g.fillStyle = "rgba(240, 232, 214, 0.9)";
      g.fillRect(0, y, w, 2);
      g.fillStyle = "rgba(96, 76, 52, 0.18)";
      g.fillRect(0, y + 2, w, 1);
      for (let c = 0; c < 3; c++) {
        const x = (c * slab + (r % 2) * slab * 0.5) % w;
        g.fillStyle = "rgba(240, 232, 214, 0.9)";
        g.fillRect(x, y, 2, course);
      }
    }
    // a faint mottle over all, so no two square metres match
    for (let i = 0; i < 900; i++) {
      g.fillStyle = `rgba(${rand(i + 7) > 0.5 ? "255,250,238" : "120,96,64"}, ${0.015 + rand(i) * 0.03})`;
      g.beginPath();
      g.arc(rand(i + 1) * w, rand(i + 2) * h, 6 + rand(i + 3) * 40, 0, Math.PI * 2);
      g.fill();
    }
  });
}
function parquet() {
  // the Kimbell's floor is quartersawn white oak: long, narrow boards, pale and barely figured, laid end-matched
  // with the butt joints scattered. Each board gets its own tone and its own straight grain; a light finish.
  return noiseCanvas(1024, 1024, (g, w, h) => {
    const rowH = 24;
    for (let r = 0; r < h / rowH; r++) {
      let x = -rand(r * 7.3) * 380;
      let b = 0;
      while (x < w) {
        const k = r * 40 + b++, len = 240 + rand(k + 11) * 300;
        // boards sorted at the mill for colour, as the Kimbell's were: the tones sit close together
        const l = 52 + rand(k) * 4.5, s = 20 + rand(k + 3) * 5;
        g.fillStyle = `hsl(${33 + rand(k + 5) * 3}, ${s}%, ${l}%)`;
        g.fillRect(x, r * rowH, len, rowH);
        // the grain: fine straight lines, some darker, and the odd ray fleck quartersawn oak shows
        for (let gr = 0; gr < 11; gr++) {
          g.fillStyle = rand(k + gr * 3) > 0.5 ? "rgba(90, 60, 30, 0.07)" : "rgba(255, 236, 200, 0.06)";
          g.fillRect(x, r * rowH + 1 + gr * 2 + rand(k + gr) * 1.5, len, 0.6 + rand(k * gr) * 0.6);
        }
        for (let f = 0; f < 4; f++) {
          g.fillStyle = "rgba(255, 240, 210, 0.16)";
          g.fillRect(x + rand(k + f * 5) * len, r * rowH + rand(k + f) * rowH, 6 + rand(f + k) * 18, 1.5);
        }
        g.fillStyle = "rgba(40, 24, 12, 0.3)"; // the butt joint
        g.fillRect(x, r * rowH, 1.5, rowH);
        x += len;
      }
      g.fillStyle = "rgba(40, 24, 12, 0.24)";
      g.fillRect(0, r * rowH, w, 1);
    }
  });
}
function concrete() {
  return noiseCanvas(512, 512, (g, w, h) => {
    g.fillStyle = "#9aa3a8";
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) {
      const a = rand(i) * 0.08;
      g.fillStyle = rand(i + 4) > 0.5 ? `rgba(255,255,255,${a})` : `rgba(30,40,48,${a})`;
      g.fillRect(rand(i + 1) * w, rand(i + 2) * h, 2 + rand(i + 3) * 14, 2 + rand(i + 5) * 6);
    }
    // board marks and tie holes
    g.fillStyle = "rgba(40, 50, 58, 0.18)";
    for (let y = 0; y < h; y += 64) g.fillRect(0, y, w, 1.5);
    for (let x = 32; x < w; x += 128) for (let y = 32; y < h; y += 128) {
      g.beginPath();
      g.arc(x, y, 3, 0, Math.PI * 2);
      g.fill();
    }
  });
}

// the hall's surfaces: parquet floor (it takes the lobby's hover glow), travertine on every inner wall face
function Surfaces() {
  const floor = useRef();
  const tex = useMemo(() => {
    const p = parquet(), tv = travertine(), tv2 = travertine();
    p.repeat.set(5, 5);
    tv.repeat.set(R.x1 - R.x0, H).divideScalar(3.2);
    tv2.repeat.set((R.z1 - R.z0) / 3.2, H / 3.2);
    return { p, tv, tv2 };
  }, []);
  const glow = useMemo(() => new THREE.Color("#ffb547"), []);
  useFrame((_, dt) => {
    const m = floor.current.material, on = getCentre().hoverRoom === "museum" ? 1 : 0;
    m.userData.v = (m.userData.v ?? 0) + (on - (m.userData.v ?? 0)) * (1 - Math.exp(-dt / 0.18));
    m.emissive.copy(glow).multiplyScalar(0.12 * m.userData.v);
  });
  const W = R.x1 - R.x0, D = R.z1 - R.z0;
  return (
    <group>
      <mesh ref={floor} position={[(R.x0 + R.x1) / 2, 0.026, (R.z0 + R.z1) / 2]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[W - 0.36, D - 0.36]} />
        <meshStandardMaterial map={tex.p} roughness={0.45} metalness={0.05} emissive="#000" />
      </mesh>
      {/* the back wall, faced in travertine, with a shadow gap at the floor */}
      <mesh position={[(R.x0 + R.x1) / 2, H / 2 + 0.06, R.z0 + 0.19]}>
        <planeGeometry args={[W - 0.36, H - 0.12]} />
        <meshStandardMaterial map={tex.tv} roughness={0.85} />
      </mesh>
      {/* the inner face of the cinema-side partition, either side of its doorway */}
      {[[R.z0 + 0.18, -22], [-18.5, R.z1 - 0.18]].map(([z0, z1]) => (
        <mesh key={z0} position={[R.x0 + 0.19, 2.3, (z0 + z1) / 2]} rotation-y={Math.PI / 2}>
          <planeGeometry args={[z1 - z0, 4.6]} />
          <meshStandardMaterial map={tex.tv2} roughness={0.85} />
        </mesh>
      ))}
    </group>
  );
}

// The vaults: two long concrete barrels down the hall, each split at its crown by a skylight slot, on concrete
// beams. Like the tall walls, they rise into place while you're in the museum and are gone from the lobby view.
// The Kimbell's daylight reflector: under each skylight slot hangs a wing of perforated aluminium, curved in
// section like a gull's wing. Its solid centre keeps the sun's direct beam off the works; the perforated wings
// glow with the sky behind them and throw the daylight up across the vault, which is why the concrete reads silver.
function reflectorTex() {
  return noiseCanvas(128, 256, (g, w, h) => {
    g.fillStyle = "#9aa3aa";
    g.fillRect(0, 0, w, h);
    // across the wing (v): the solid centre band, then the perforated wings either side, lit from above
    for (let y = 4; y < h; y += 8) {
      const v = Math.abs(y / h - 0.5) * 2;
      if (v < 0.28) continue;
      for (let x = 4 + ((y / 8) % 2) * 4; x < w; x += 8) {
        g.fillStyle = `rgba(255, 252, 244, ${0.55 + v * 0.4})`;
        g.beginPath(); g.arc(x, y, 2.1, 0, Math.PI * 2); g.fill();
      }
    }
    g.fillStyle = "rgba(60, 66, 72, 0.25)";
    g.fillRect(0, h * 0.36, w, h * 0.28);
  });
}
function Vaults({ active }) {
  const g = useRef();
  const W = R.x1 - R.x0, span = (R.z1 - R.z0) / 2, r = span / 2, slot = 0.16; // slot: half-angle of the skylight
  const { mat, refl, wing, lunette, glow, fill, sky } = useMemo(() => {
    const tex = concrete();
    tex.repeat.set(7, 2);
    // the vault lit by the reflectors: brightest at the crown, falling away to the springing line
    const mat = new THREE.MeshStandardMaterial({ map: tex, color: "#c9d0d4", roughness: 0.9, side: THREE.DoubleSide, emissive: "#c3ccd3", emissiveMap: tex, emissiveIntensity: 0.6 });
    mat.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying float vUp;").replace("#include <begin_vertex>", `#include <begin_vertex>\nvUp = position.x / ${r.toFixed(3)};`);
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vUp;").replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance *= mix(0.08, 1.0, pow(clamp(vUp, 0.0, 1.0), 2.2));");
    };
    const rt = reflectorTex();
    rt.repeat.set(W, 1);
    const refl = new THREE.MeshStandardMaterial({ map: rt, emissiveMap: rt, emissive: "#ffffff", emissiveIntensity: 0.7, metalness: 0.6, roughness: 0.35, side: THREE.DoubleSide });
    // the wing's section: low in the middle, rising to both edges
    const wing = new THREE.PlaneGeometry(W, 2.9, 1, 28);
    const pos = wing.attributes.position;
    for (let i = 0; i < pos.count; i++) { const v = pos.getY(i) / 1.45; pos.setZ(i, 0.42 * Math.abs(v) ** 1.7); }
    wing.computeVertexNormals();
    // the lunette at each end: travertine filling the vault's section, stopped just short of the concrete, and
    // behind the gap a thin arc of daylight (Kahn's glass slot between end wall and vault)
    const arc = (k, y0 = 0) => {
      const sh = new THREE.Shape();
      sh.moveTo(r * k, y0);
      for (let i = 0; i <= 48; i++) { const a = (i / 48) * Math.PI; sh.lineTo(Math.cos(a) * r * k, Math.sin(a) * r * 0.32 * k); }
      sh.lineTo(-r * k, y0);
      return new THREE.ShapeGeometry(sh, 1);
    };
    const lt = travertine();
    lt.repeat.set(1 / 3.2, 1 / 3.2);
    const fill = new THREE.MeshStandardMaterial({ map: lt, color: "#f2ece2", roughness: 0.88, side: THREE.DoubleSide });
    const sky = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.2, 2.1), toneMapped: false, side: THREE.DoubleSide });
    return { mat, refl, wing, lunette: arc(0.965, -0.4), glow: arc(1.0, 0.25), fill, sky };
  }, [W, r]);
  useFrame((_, dt) => {
    const k = g.current.userData;
    k.v = (k.v ?? 0) + ((active ? 1 : 0) - (k.v ?? 0)) * (1 - Math.exp(-dt / 0.45));
    g.current.position.y = (1 - k.v) * 6;
    g.current.visible = k.v > 0.01;
  });
  return (
    <group ref={g}>
      {[R.z0 + r, R.z0 + span + r].map((zc) => (
        <group key={zc}>
          <group position={[(R.x0 + R.x1) / 2, H, zc]} scale={[1, 0.32, 1]}>
            {/* two halves of the barrel, each from its springing line up to the slot at the crown */}
            {[0, 1].map((h) => (
              <mesh key={h} rotation-z={Math.PI / 2} material={mat}>
                <cylinderGeometry args={[r, r, W, 48, 1, true, h ? Math.PI / 2 + slot : 0, Math.PI / 2 - slot]} />
              </mesh>
            ))}
            {/* the daylight in the slot */}
            <mesh position-y={r + 0.4} rotation-x={Math.PI / 2}>
              <planeGeometry args={[W, 2 * r * Math.sin(slot) + 0.4]} />
              <meshBasicMaterial color={[2.4, 2.4, 2.3]} toneMapped={false} side={THREE.DoubleSide} />
            </mesh>
          </group>
          {/* the lunettes at both ends, the arc of daylight showing round each */}
          {/* (turned a quarter about y, the shape's z is the hall's x: the glow sits just outside the room) */}
          {[[0.52, -0.03], [R.x1 - 0.37, 0.03]].map(([x, back]) => (
            <group key={x} position={[x, H, zc]} rotation-y={Math.PI / 2}>
              <mesh geometry={lunette} material={fill} />
              <mesh geometry={glow} material={sky} position-z={back} />
            </group>
          ))}
          {/* the reflector, hung just under the slot on thin rods */}
          <mesh geometry={wing} material={refl} position={[(R.x0 + R.x1) / 2, H + 0.32 * r - 0.62, zc]} rotation-x={-Math.PI / 2} />
          {[-8, -2.7, 2.7, 8].map((dx) => (
            <mesh key={dx} position={[(R.x0 + R.x1) / 2 + dx, H + 0.32 * r - 0.3, zc]}>
              <cylinderGeometry args={[0.008, 0.008, 0.6, 6]} />
              <meshStandardMaterial {...METAL} />
            </mesh>
          ))}
        </group>
      ))}
      {/* the beams the vaults spring from */}
      {[R.z0 + 0.4, R.z0 + span, R.z1 - 0.4].map((z) => (
        <mesh key={z} position={[(R.x0 + R.x1) / 2, H - 0.3, z]} material={mat}>
          <boxGeometry args={[W, 0.6, 0.8]} />
        </mesh>
      ))}
    </group>
  );
}

// A freestanding wall behind each work, hung with the project's photograph in a dark frame, washed by its own
// light (the Kimbell's halo of light round each painting).
function Partition({ x, z, project }) {
  const pic = useRef();
  const tex = useMemo(() => {
    const t = travertine();
    t.repeat.set(PARTITION.w / 3.2, PARTITION.h / 3.2);
    return t;
  }, []);
  const halo = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }",
        fragmentShader: "varying vec2 vUv; void main(){ vec2 d = (vUv - 0.5) * vec2(1.0, 1.3); float a = (1.0 - smoothstep(0.0, 0.5, length(d))) * 0.32; gl_FragColor = vec4(vec3(1.0,0.86,0.66)*a, a); }",
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    []
  );
  const url = project?.photo?.[0]?.url;
  useEffect(() => {
    if (!url) return;
    let gone = false;
    // ask the asset CDN for a 1024 px copy: a painting on a wall needs no more
    const sized = url.replace(/\/([^/]+)$/, "/resize=width:1024/$1");
    new THREE.TextureLoader().setCrossOrigin("anonymous").load(sized, (t) => {
      if (gone || !pic.current) return t.dispose();
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      const m = pic.current.material;
      m.map = t;
      m.color.set("#ffffff");
      m.needsUpdate = true;
      // fit the picture's aspect inside the frame's opening
      const a = t.image.width / t.image.height;
      pic.current.scale.set(Math.min(1, a / 1.6), Math.min(1, 1.6 / a), 1);
    });
    return () => {
      gone = true;
    };
  }, [url]);
  const { w, h, d } = PARTITION;
  return (
    <group position={[x, 0, z]}>
      <mesh position-y={h / 2 + 0.03}>
        <boxGeometry args={[w, h - 0.06, d]} />
        <meshStandardMaterial color="#ece6da" roughness={0.9} />
      </mesh>
      {/* its front face in travertine; a shadow gap at the foot */}
      <mesh position={[0, h / 2 + 0.03, d / 2 + 0.001]}>
        <planeGeometry args={[w, h - 0.06]} />
        <meshStandardMaterial map={tex} roughness={0.85} />
      </mesh>
      <mesh position={[0, 0.015, 0]}>
        <boxGeometry args={[w - 0.04, 0.03, d - 0.04]} />
        <meshStandardMaterial color="#141210" />
      </mesh>
      <mesh position={[0, 2.15, d / 2 + 0.004]} material={halo}>
        <planeGeometry args={[2.1, 2.1]} />
      </mesh>
      {/* the frame: dark walnut moulding with a gilt slip, the photograph inside */}
      <group position={[0, 2.15, d / 2 + 0.03]}>
        <mesh>
          <boxGeometry args={[1.76, 1.12, 0.05]} />
          <meshStandardMaterial color="#2a1d14" roughness={0.5} />
        </mesh>
        <mesh position-z={0.026}>
          <boxGeometry args={[1.64, 1.0, 0.01]} />
          <meshStandardMaterial color="#b8904f" metalness={0.75} roughness={0.35} />
        </mesh>
        <mesh ref={pic} position-z={0.032}>
          <planeGeometry args={[1.6, 0.96]} />
          <meshStandardMaterial color="#d7d0c4" roughness={0.6} />
        </mesh>
      </group>
    </group>
  );
}

// walls that rise out of the low partitions while you're in the museum (the lobby looks in over them)
function RisingWalls({ active }) {
  const g = useRef();
  useFrame((_, dt) => {
    const k = g.current.userData;
    k.v = (k.v ?? 0) + ((active ? 1 : 0) - (k.v ?? 0)) * (1 - Math.exp(-dt / 0.35));
    g.current.scale.y = Math.max(0.001, k.v);
    g.current.visible = k.v > 0.002;
  });
  // faced in the same travertine as the rest of the hall (a box maps the whole texture to each face, so each
  // wall gets its own repeat, sized to its face)
  const tex = useMemo(() => [[4.6, H], [1.1, H]].map(([y0, y1]) => {
    const t = travertine();
    t.repeat.set((R.z1 - R.z0) / 3.2, (y1 - y0) / 3.2);
    return t;
  }), []);
  const wall = (x, z0, z1, y0, y1, t) => (
    <mesh position={[x, (y0 + y1) / 2 - 1.1, (z0 + z1) / 2]}>
      <boxGeometry args={[0.3, y1 - y0, z1 - z0]} />
      <meshStandardMaterial map={t} color="#f2ece2" roughness={0.88} />
    </mesh>
  );
  return (
    <group ref={g} position-y={1.1}>
      {wall(0.35, R.z0, R.z1, 4.6, H, tex[0])}
      {wall(R.x1 - 0.2, R.z0, R.z1, 1.1, H, tex[1])}
    </group>
  );
}

// A track light over a case: the can on the rail, a soft visible cone, and the pool it lays on the floor.
function TrackLight({ x, z, index }) {
  const cone = useRef(), pool = useRef();
  const coneGeo = useMemo(() => {
    const g = new THREE.CylinderGeometry(0.08, 1.25, H - 1.2 - PLINTH.h, 40, 1, true);
    g.translate(0, -(H - 1.2 - PLINTH.h) / 2, 0);
    return g;
  }, []);
  const coneMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uOn: { value: 0.4 } },
        vertexShader: "varying float vY; void main(){ vY = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }",
        fragmentShader: "uniform float uOn; varying float vY; void main(){ float a = pow(clamp(vY, 0.0, 1.0), 1.6) * 0.07 * uOn; /* clamped: MSAA can extrapolate a varying past 0, and pow of a negative is NaN */ gl_FragColor = vec4(vec3(1.0,0.93,0.8)*a, a); }",
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      }),
    []
  );
  const poolMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: { uOn: { value: 0.4 } },
        vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }",
        fragmentShader: "uniform float uOn; varying vec2 vUv; void main(){ float d = length(vUv-0.5)*2.; float a = (1.0 - smoothstep(0.1, 1.0, d)) * 0.22 * uOn; /* smoothstep needs edge0 < edge1, else it is undefined (NaN on some GPUs) */ gl_FragColor = vec4(vec3(1.0,0.9,0.75)*a, a); }",
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      }),
    []
  );
  useFrame((_, dt) => {
    const { exhibit, hoverExhibit } = getCentre();
    const on = exhibit === index ? 1 : hoverExhibit === index ? 0.8 : exhibit < 0 ? 0.55 : 0.3;
    for (const m of [coneMat, poolMat]) m.uniforms.uOn.value += (on - m.uniforms.uOn.value) * (1 - Math.exp(-dt / 0.3));
  });
  return (
    <group>
      {/* the head, as a track spotlight is built: an adapter clipped into the rail's slot (its rotary lock on the
          side), a stem, a yoke straddling the can with a tilt knuckle each side, and the can itself: cooling fins
          at the back, the body, a bezel, a snoot to cut the glare, and the lens at the bottom of it */}
      <group position={[x, H - 1.2, z + 0.4]}>
        <mesh position-y={0.145}><boxGeometry args={[0.05, 0.04, 0.1]} /><meshStandardMaterial {...METAL} /></mesh>
        <mesh position={[0.03, 0.145, 0]} rotation-z={Math.PI / 2}><cylinderGeometry args={[0.012, 0.012, 0.012, 10]} /><meshStandardMaterial {...METAL} /></mesh>
        <mesh position-y={0.1}><cylinderGeometry args={[0.009, 0.009, 0.07, 8]} /><meshStandardMaterial {...METAL} /></mesh>
        <mesh position-y={0.065}><boxGeometry args={[0.3, 0.014, 0.03]} /><meshStandardMaterial {...METAL} /></mesh>
        {[-1, 1].map((sx) => (
          <group key={sx} position-x={sx * 0.143}>
            <mesh position-y={0.03}><boxGeometry args={[0.014, 0.08, 0.03]} /><meshStandardMaterial {...METAL} /></mesh>
            <mesh rotation-z={Math.PI / 2}><cylinderGeometry args={[0.02, 0.02, 0.016, 14]} /><meshStandardMaterial color="#2a2b2e" metalness={0.6} roughness={0.4} /></mesh>
          </group>
        ))}
        <group rotation-x={0.25}>
          {[0, 1, 2, 3, 4, 5].map((k) => (
            <mesh key={k} position-y={0.05 + k * 0.016}><cylinderGeometry args={[0.122, 0.122, 0.007, 28]} /><meshStandardMaterial {...METAL} /></mesh>
          ))}
          <mesh position-y={0.09}><cylinderGeometry args={[0.085, 0.085, 0.1, 20]} /><meshStandardMaterial {...METAL} /></mesh>
          <mesh position-y={-0.03}><cylinderGeometry args={[0.112, 0.105, 0.16, 28]} /><meshStandardMaterial {...METAL} /></mesh>
          <mesh position-y={-0.112}><cylinderGeometry args={[0.118, 0.118, 0.012, 28]} /><meshStandardMaterial color="#26272a" metalness={0.8} roughness={0.25} /></mesh>
          <mesh position-y={-0.16}><cylinderGeometry args={[0.1, 0.1, 0.09, 28, 1, true]} /><meshStandardMaterial color="#0c0c0d" roughness={0.9} side={THREE.DoubleSide} /></mesh>
          <mesh position-y={-0.118} rotation-x={Math.PI / 2}>
            <circleGeometry args={[0.09, 28]} />
            <meshBasicMaterial color={[3, 2.7, 2.2]} toneMapped={false} side={THREE.DoubleSide} />
          </mesh>
        </group>
      </group>
      <mesh ref={cone} geometry={coneGeo} material={coneMat} position={[x, H - 1.3, z + 0.3]} rotation-x={0.06} />
      <mesh ref={pool} material={poolMat} position={[x, 0.03, z + 0.9]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[4.2, 4.2]} />
      </mesh>
    </group>
  );
}

// A round plinth with a turntable: the work on top turns slowly by itself, and the visitor standing at it can
// drag it round. Hover lights it; a click walks up to it.
function Plinth({ x, z, ry, index, project, active }) {
  const turn = useRef(), body = useRef();
  const spin = useRef({ angle: index * 0.7, vel: 0, drag: null });
  const at = useCentre((s) => s.exhibit === index);
  // the label on the pedestal's face: the work's name, who it was made with or for, and when
  const plaque = useMemo(
    () =>
      textTexture((g, w, h) => {
        const css = getComputedStyle(document.documentElement);
        const display = css.getPropertyValue("--font-display").trim() || "Georgia, serif";
        const mono = css.getPropertyValue("--font-mono").trim() || "ui-monospace, Menlo, monospace";
        g.fillStyle = "#1a1612";
        g.fillRect(0, 0, w, h);
        g.strokeStyle = "rgba(233,201,143,0.45)";
        g.lineWidth = 3;
        g.strokeRect(10, 10, w - 20, h - 20);
        g.textAlign = "center";
        g.textBaseline = "middle";
        const name = shortName(project?.title), entity = entityOf(project?.title);
        const date = project?.date ? new Date(project.date).toLocaleDateString("en-GB", { month: "short", year: "numeric" }) : "";
        g.fillStyle = "#fbf7ef";
        let size = 96;
        do g.font = `400 ${size}px ${display}`; while (g.measureText(name).width > w - 80 && (size -= 4) > 40);
        g.fillText(name, w / 2, entity ? h * 0.36 : h * 0.42);
        g.fillStyle = "#e9c98f";
        g.font = `500 32px ${mono}`;
        const line = [entity, date].filter(Boolean).join("  ·  ").toUpperCase();
        g.fillText(line.split("").join(String.fromCharCode(8202)), w / 2, entity ? h * 0.74 : h * 0.76);
      }, 1024, 300),
    [project]
  );
  useFrame((_, dt) => {
    const s = spin.current;
    if (!s.drag) {
      s.vel *= Math.exp(-dt * 1.6); // a flick coasts and settles
      s.angle += (s.vel + (getCentre().inspect ? 0 : 0.12)) * dt; // and the table creeps round, except while inspected
    }
    turn.current.rotation.y = s.angle;
    // the bearing under the table: a low rumble while a flick has it spinning, dying away as it coasts
    const v = Math.min(1, Math.abs(s.vel) / 5);
    if (v > 0.04 && !s.hum) s.hum = SFX.loop("turntable", { gain: 0.0001, rate: 0.6 });
    if (s.hum) {
      s.hum.gain(v * 0.09, 0.06);
      s.hum.rate(0.5 + v * 0.9, 0.06);
      if (v < 0.01) { s.hum.stop(0.2); s.hum = null; }
    }
  });
  useEffect(() => {
    // dragging the work you stand at turns its table
    const move = (e) => {
      const s = spin.current;
      if (!s.drag) return;
      const dx = e.clientX - s.drag.x;
      s.drag.x = e.clientX;
      s.angle += dx * 0.012;
      s.vel = dx * 0.6;
    };
    const up = () => { spin.current.drag = null; document.body.style.cursor = ""; };
    addEventListener("pointermove", move);
    addEventListener("pointerup", up);
    return () => { removeEventListener("pointermove", move); removeEventListener("pointerup", up); };
  }, []);
  const model = modelOf(project?.title);
  const Model = model?.[1];
  return (
    <group position={[x, 0, z]} rotation-y={ry}>
      <group
        ref={body}
        onPointerOver={(e) => {
          if (!active) return;
          e.stopPropagation();
          if (getCentre().hoverExhibit !== index) SFX.play("hover");
          const tip = !at ? `${shortName(project?.title) || "This work"}: walk up to it` : getCentre().inspect ? null : "Drag to turn it · double-click to look closer";
          setCentre({ hoverExhibit: index, tip });
          document.body.style.cursor = at ? "grab" : "pointer";
        }}
        onPointerOut={() => { if (active) { setCentre({ hoverExhibit: -1, tip: null }); document.body.style.cursor = ""; } }}
        onPointerDown={(e) => {
          if (!active || !at || getCentre().inspect) return; // inspecting, a drag orbits the camera instead
          e.stopPropagation();
          spin.current.drag = { x: e.clientX };
          document.body.style.cursor = "grabbing";
        }}
        onDoubleClick={(e) => {
          if (!active || !at || getCentre().inspect) return;
          e.stopPropagation();
          SFX.play("tick");
          setCentre({ inspect: true });
        }}
        onClick={(e) => {
          if (!active || at) return;
          e.stopPropagation();
          SFX.play("tick");
          setCentre({ exhibit: index, hoverExhibit: -1, tip: null });
        }}
      >
        {/* a square pedestal: recessed dark kick, pale body, a thin top; the number on a small plate */}
        <mesh position-y={0.04}>
          <boxGeometry args={[PLINTH.w - 0.08, 0.08, PLINTH.w - 0.08]} />
          <meshStandardMaterial color="#141210" roughness={0.6} />
        </mesh>
        <mesh position-y={0.08 + (PLINTH.h - 0.1) / 2}>
          <boxGeometry args={[PLINTH.w, PLINTH.h - 0.1, PLINTH.w]} />
          <meshStandardMaterial {...PLINTH_MAT} />
        </mesh>
        <mesh position-y={PLINTH.h - 0.01}>
          <boxGeometry args={[PLINTH.w + 0.02, 0.02, PLINTH.w + 0.02]} />
          <meshStandardMaterial color="#efe9de" roughness={0.6} />
        </mesh>
        <mesh position={[0, PLINTH.h * 0.55, PLINTH.w / 2 + 0.002]}>
          <planeGeometry args={[1.2, 0.352]} />
          <meshStandardMaterial map={plaque} metalness={0.3} roughness={0.5} />
        </mesh>
        {/* the vitrine: a glass hood on a thin bronze base, its edges catching the light */}
        {!OFF.has("vitrines") && (
          <group position-y={PLINTH.h}>
            <mesh position-y={0.66}>
              <boxGeometry args={[PLINTH.w - 0.04, 1.3, PLINTH.w - 0.04]} />
              <meshStandardMaterial color="#e8f2f4" transparent opacity={0.07} roughness={0.04} metalness={0.4} depthWrite={false} />
            </mesh>
            {[-1, 1].flatMap((sx) => [-1, 1].map((sz) => (
              <mesh key={`${sx}${sz}`} position={[sx * (PLINTH.w / 2 - 0.02), 0.66, sz * (PLINTH.w / 2 - 0.02)]}>
                <boxGeometry args={[0.012, 1.3, 0.012]} />
                {/* a glass edge seen end-on: even low-iron glass shows a thread of aqua at its polished arris */}
                <meshStandardMaterial color="#cfeae2" transparent opacity={0.55} roughness={0.1} />
              </mesh>
            )))}
            {[0.015, 1.31].map((y) => (
              <mesh key={y} position-y={y}>
                <boxGeometry args={[PLINTH.w - 0.02, y < 0.1 ? 0.03 : 0.008, PLINTH.w - 0.02]} />
                <meshStandardMaterial color={y < 0.1 ? "#5a4a35" : "#f4f8f8"} transparent={y > 0.1} opacity={y > 0.1 ? 0.35 : 1} metalness={0.5} roughness={0.4} depthWrite={y < 0.1} />
              </mesh>
            ))}
          </group>
        )}
        {/* the turntable and the work on it */}
        <group ref={turn} position-y={PLINTH.h + 0.03}>
          <mesh position-y={0.02}>
            <cylinderGeometry args={[PLINTH.r - 0.05, PLINTH.r - 0.05, 0.04, 72]} />
            <meshStandardMaterial color="#26221f" roughness={0.55} />
          </mesh>
          <group position-y={0.04} scale={model?.[2] ?? 1}>
            {OFF.has("models") ? null : Model ? <Outlines.Provider value={at}><Model running={at} /></Outlines.Provider> : <Draped seed={index * 1.7 + 1} />}
          </group>
        </group>
      </group>
      {project && !OFF.has("boards") && <InfoBoard project={project} index={index} position={[BOARD_LOCAL.x, 0, BOARD_LOCAL.z]} rotationY={BOARD_LOCAL.ry} />}
    </group>
  );
}

// The gallery bench, built as one is: a deck board of walnut on a frame of blackened steel flat bar (two
// inverted-U legs joined by a stretcher, nylon glides under the feet), and on the deck a deep cushion in saddle
// leather, buttoned in a diamond grid so the pleats run corner to corner, with a welt piped round its top edge.
function leatherTex() {
  return noiseCanvas(1024, 256, (g, w, h) => {
    g.fillStyle = "#7a4a2c";
    g.fillRect(0, 0, w, h);
    // pebble grain
    for (let i = 0; i < 9000; i++) {
      g.fillStyle = rand(i) > 0.5 ? `rgba(30, 14, 6, ${0.05 + rand(i + 1) * 0.08})` : `rgba(255, 210, 160, ${0.03 + rand(i + 2) * 0.05})`;
      g.fillRect(rand(i + 3) * w, rand(i + 4) * h, 1 + rand(i + 5) * 2.4, 1 + rand(i + 6) * 2);
    }
    // the buttons, in two staggered rows, each a dark dimple with pleats running to its neighbours
    const pts = [];
    for (let c = 0; c < 9; c++) pts.push([(c + 0.5) * w / 9, h * 0.3], [(c + 1) * w / 9, h * 0.7]);
    g.lineCap = "round";
    for (const [x, y] of pts) for (const [x2, y2] of pts) {
      const dx = x2 - x, dy = y2 - y;
      if (dx <= 0 || Math.abs(dx) > w / 17 || Math.abs(dy) < 1) continue;
      g.strokeStyle = "rgba(25, 10, 4, 0.35)";
      g.lineWidth = 3;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x2, y2); g.stroke();
      g.strokeStyle = "rgba(255, 214, 170, 0.12)";
      g.lineWidth = 2;
      g.beginPath(); g.moveTo(x, y + 3); g.lineTo(x2, y2 + 3); g.stroke();
    }
    for (const [x, y] of pts) {
      const r = g.createRadialGradient(x, y, 0, x, y, 30);
      r.addColorStop(0, "rgba(20, 8, 2, 0.55)");
      r.addColorStop(0.35, "rgba(20, 8, 2, 0.2)");
      r.addColorStop(1, "rgba(255, 220, 180, 0.08)");
      g.fillStyle = r;
      g.beginPath(); g.arc(x, y, 30, 0, Math.PI * 2); g.fill();
      g.fillStyle = "#3a1e10";
      g.beginPath(); g.arc(x, y, 5, 0, Math.PI * 2); g.fill();
      g.fillStyle = "rgba(255, 210, 160, 0.35)";
      g.beginPath(); g.arc(x - 1.5, y - 1.5, 2, 0, Math.PI * 2); g.fill();
    }
  });
}
function Bench(props) {
  const L = 3.2, D = 0.72;
  const tex = useMemo(() => {
    const t = leatherTex();
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    return t;
  }, []);
  const cushion = useMemo(() => new RoundedBoxGeometry(L - 0.04, 0.13, D - 0.04, 4, 0.05), []);
  const steel = { color: "#1a1a1b", metalness: 0.75, roughness: 0.45 };
  return (
    <group {...props}>
      {/* the frame: two inverted-U legs in 60 x 12 mm flat bar, set in from the ends, and a stretcher */}
      {[-1, 1].map((sx) => (
        <group key={sx} position-x={sx * (L / 2 - 0.32)}>
          {[-1, 1].map((sz) => (
            <mesh key={sz} position={[0, 0.2, sz * (D / 2 - 0.08)]}>
              <boxGeometry args={[0.06, 0.4, 0.012]} />
              <meshStandardMaterial {...steel} />
            </mesh>
          ))}
          <mesh position-y={0.406}>
            <boxGeometry args={[0.06, 0.012, D - 0.14]} />
            <meshStandardMaterial {...steel} />
          </mesh>
          {[-1, 1].map((sz) => (
            <mesh key={sz} position={[0, 0.004, sz * (D / 2 - 0.08)]}>
              <boxGeometry args={[0.064, 0.008, 0.03]} />
              <meshStandardMaterial color="#e8e2d6" roughness={0.7} />
            </mesh>
          ))}
        </group>
      ))}
      <mesh position-y={0.25}>
        <boxGeometry args={[L - 0.64, 0.05, 0.012]} />
        <meshStandardMaterial {...steel} />
      </mesh>
      {/* the deck: walnut, its edge showing as a dark reveal below the cushion */}
      <mesh position-y={0.43}>
        <boxGeometry args={[L, 0.036, D]} />
        <meshStandardMaterial color="#3b2416" roughness={0.45} />
      </mesh>
      {/* the cushion, crowned a little, buttoned on top, and its piped welt */}
      <mesh geometry={cushion} position-y={0.513}>
        <meshStandardMaterial map={tex} roughness={0.55} metalness={0.02} />
      </mesh>
      {[-1, 1].map((sz) => (
        <mesh key={sz} position={[0, 0.572, sz * (D / 2 - 0.03)]} rotation-z={Math.PI / 2}>
          <cylinderGeometry args={[0.008, 0.008, L - 0.1, 8]} />
          <meshStandardMaterial color="#5e3520" roughness={0.5} />
        </mesh>
      ))}
      {[-1, 1].map((sx) => (
        <mesh key={sx} position={[sx * (L / 2 - 0.03), 0.572, 0]} rotation-x={Math.PI / 2}>
          <cylinderGeometry args={[0.008, 0.008, D - 0.1, 8]} />
          <meshStandardMaterial color="#5e3520" roughness={0.5} />
        </mesh>
      ))}
    </group>
  );
}

function WallTitle() {
  const tex = useMemo(
    () =>
      textTexture((g, w, h) => {
        g.clearRect(0, 0, w, h);
        g.fillStyle = "#3d2f20"; // cut into the travertine
        g.textAlign = "center";
        g.textBaseline = "middle";
        const display = getComputedStyle(document.documentElement).getPropertyValue("--font-display").trim() || "Georgia, serif";
        g.font = `400 150px ${display}`;
        g.fillText("The Collection", w / 2, h * 0.42);
        g.fillStyle = "rgba(61,47,32,0.7)";
        g.font = "500 34px ui-monospace, Menlo, monospace";
        const sub = "PROJECTS · 2024 — 2026 · SEVEN WORKING MODELS";
        g.fillText(sub.split("").join(" "), w / 2, h * 0.8);
      }, 2048, 320),
    []
  );
  return (
    <mesh position={[(R.x0 + R.x1) / 2, 6.6, R.z0 + 0.23]}>
      <planeGeometry args={[12.8, 2]} />
      <meshBasicMaterial map={tex} transparent toneMapped={false} />
    </mesh>
  );
}

export default function Museum({ active, projects = [] }) {
  return (
    <group>
      <Surfaces />
      <Vaults active={active} />
      <WallTitle />
      <RisingWalls active={active} />
      {PLINTHS.map(({ x, z, ry, wall }, i) => (
        <group key={i}>
          <Plinth x={x} z={z} ry={ry} index={i} project={projects[i]} active={active} />
          <group position={[x, 0, z]} rotation-y={ry}>
            {wall > 0 && !OFF.has("partitions") && <Partition x={0} z={-wall} project={projects[i]} />}
            {/* its own short track, hung on two rods from the vault, and the light over it */}
            {/* the track: an extruded profile, its open slot underneath (two lips and a back) */}
            <mesh position={[0, H - 0.985, 0.4]}>
              <boxGeometry args={[1.6, 0.03, 0.07]} />
              <meshStandardMaterial {...METAL} />
            </mesh>
            {[-1, 1].map((sz) => (
              <mesh key={sz} position={[0, H - 1.02, 0.4 + sz * 0.028]}>
                <boxGeometry args={[1.6, 0.05, 0.014]} />
                <meshStandardMaterial {...METAL} />
              </mesh>
            ))}
            {[-1, 1].map((sx) => (
              <mesh key={sx} position={[sx * 0.805, H - 1.0, 0.4]}>
                <boxGeometry args={[0.012, 0.075, 0.075]} />
                <meshStandardMaterial {...METAL} />
              </mesh>
            ))}
            {[-0.7, 0.7].map((dx) => (
              <mesh key={dx} position={[dx, H - 0.2, 0.4]}>
                <cylinderGeometry args={[0.012, 0.012, 1.6, 6]} />
                <meshStandardMaterial {...METAL} />
              </mesh>
            ))}
            {!OFF.has("cones") && <TrackLight x={0} z={0} index={i} />}
          </group>
        </group>
      ))}
      {/* a soft ceiling wash over the plinths, then two spots; the cans and cones carry the look */}
      <rectAreaLight args={["#fff3e2", 2.4, 20, 12]} position={[11, H - 0.6, -25]} rotation-x={-Math.PI / 2} />
      {/* daylight from the vault slots, and a low warm fill so the travertine glows */}
      {active && [R.z0 + 5.5, R.z0 + 16.5].map((z) => (
        <rectAreaLight key={z} args={["#eef3f8", 3, 20, 1.2]} position={[11, H + 0.6, z]} rotation-x={-Math.PI / 2} />
      ))}
      {active && <pointLight position={[11, 3.2, -18]} intensity={9} distance={18} color="#ffd9a8" />}
      <spotLight position={[7, H - 1.2, -20]} target-position={[6, 1, -26]} angle={0.9} penumbra={0.8} intensity={55} color="#fff0dc" distance={26} />
      <spotLight position={[15, H - 1.2, -20]} target-position={[16, 1, -26]} angle={0.9} penumbra={0.8} intensity={55} color="#fff0dc" distance={26} />
      {/* the bench facing the cases */}
      <Bench position={[11, 0, -20.4]} />
    </group>
  );
}
