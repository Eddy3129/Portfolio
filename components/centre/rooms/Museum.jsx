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
import { BAKE, isAway, LIVE, SNAPSHOT, wake } from "@/lib/centre/bake";

const R = ROOMS.museum;
const H = 9.5; // the gallery's ceiling line: track lights and rising walls stop here
const BRASS = { color: "#b08a4a", metalness: 0.8, roughness: 0.32 };
const METAL = { color: "#111214", metalness: 0.7, roughness: 0.35 };
const UNSEEN = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false });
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
export function travertine() {
  return noiseCanvas(512, 512, (g, w, h) => {
    g.fillStyle = "#d8cbb2";
    g.fillRect(0, 0, w, h);
    // courses of stone, each its own shade, with fine horizontal veins and pits
    for (let r = 0; r < 8; r++) {
      const y = r * 64;
      for (let c = 0; c < 2; c++) {
        const k = r * 2 + c, x = c * 256 + (r % 2) * 128;
        g.fillStyle = `hsl(38, ${22 + rand(k) * 10}%, ${74 + rand(k + 9) * 8}%)`;
        g.fillRect(x % w, y, 256, 64);
        if (x + 256 > w) g.fillRect(0, y, (x + 256) % w, 64);
      }
      for (let v = 0; v < 26; v++) {
        g.strokeStyle = `rgba(120, 96, 64, ${0.03 + rand(r * 50 + v) * 0.06})`;
        g.lineWidth = 0.6 + rand(v + r) * 1.4;
        const yy = y + rand(r * 31 + v) * 64;
        g.beginPath();
        g.moveTo(0, yy);
        for (let x = 0; x <= w; x += 32) g.lineTo(x, yy + Math.sin(x * 0.02 + v) * 1.2);
        g.stroke();
      }
      g.fillStyle = "rgba(90, 72, 50, 0.2)";
      g.fillRect(0, y, w, 1);
    }
    for (let i = 0; i < 400; i++) {
      g.fillStyle = `rgba(110, 88, 60, ${0.08 + rand(i) * 0.15})`;
      g.fillRect(rand(i + 1) * w, rand(i + 2) * h, 1 + rand(i + 3) * 5, 1);
    }
  });
}
function parquet() {
  return noiseCanvas(512, 512, (g, w, h) => {
    // rows of short oak strips, staggered, every strip its own tone, with dark joints
    const rowH = 16, len = 96;
    for (let r = 0; r < h / rowH; r++) {
      const off = rand(r * 7.3) * len;
      for (let x = -len; x < w + len; x += len) {
        const k = r * 40 + Math.floor((x + off) / len);
        const l = 42 + rand(k) * 12, s = 24 + rand(k + 3) * 14;
        g.fillStyle = `hsl(${30 + rand(k + 5) * 6}, ${s}%, ${l}%)`;
        g.fillRect(x + off, r * rowH, len, rowH);
        g.fillStyle = "rgba(255, 230, 190, 0.08)";
        for (let gr = 0; gr < 3; gr++) g.fillRect(x + off, r * rowH + 3 + gr * 4 + rand(k + gr) * 2, len, 1);
        g.fillStyle = "rgba(40, 24, 12, 0.55)";
        g.fillRect(x + off, r * rowH, 1, rowH);
      }
      g.fillStyle = "rgba(40, 24, 12, 0.5)";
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
    p.repeat.set(9, 9);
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
function Vaults({ active }) {
  const g = useRef();
  const tex = useMemo(() => {
    const t = concrete();
    t.repeat.set(7, 2);
    return t;
  }, []);
  useFrame((_, dt) => {
    const k = g.current.userData;
    k.v = (k.v ?? 0) + ((active ? 1 : 0) - (k.v ?? 0)) * (1 - Math.exp(-dt / 0.45));
    g.current.position.y = (1 - k.v) * 6;
    g.current.visible = k.v > 0.01;
  });
  const W = R.x1 - R.x0, span = (R.z1 - R.z0) / 2, r = span / 2, slot = 0.16; // slot: half-angle of the skylight
  return (
    <group ref={g} userData={LIVE}>
      {[R.z0 + r, R.z0 + span + r].map((zc) => (
        <group key={zc} position={[(R.x0 + R.x1) / 2, H, zc]} scale={[1, 0.32, 1]}>
          {/* two halves of the barrel, meeting short of the crown */}
          {[0, 1].map((h) => (
            <mesh key={h} rotation-z={Math.PI / 2}>
              <cylinderGeometry args={[r, r, W, 48, 1, true, h ? Math.PI / 2 + slot : 0, Math.PI / 2 - slot]} />
              <meshStandardMaterial map={tex} color="#dcd6cb" emissiveMap={tex} emissive="#ffeed6" emissiveIntensity={0.34} roughness={0.9} side={THREE.DoubleSide} />
            </mesh>
          ))}
          {/* the half-moon of wall closing the barrel at either end */}
          {[-1, 1].map((e) => (
            <mesh key={e} position-x={e * (W / 2 - 0.36)} rotation-y={(-e * Math.PI) / 2}>
              <circleGeometry args={[r, 48, 0, Math.PI]} />
              <meshStandardMaterial map={tex} color="#dcd6cb" emissiveMap={tex} emissive="#ffeed6" emissiveIntensity={0.34} roughness={0.9} />
            </mesh>
          ))}
          {/* the daylight in the slot */}
          <mesh position-y={r + 0.4} rotation-x={Math.PI / 2}>
            <planeGeometry args={[W, 2 * r * Math.sin(slot) + 0.4]} />
            <meshBasicMaterial color={[2.4, 2.4, 2.3]} toneMapped={false} side={THREE.DoubleSide} />
          </mesh>
        </group>
      ))}
      {/* the beams the vaults spring from */}
      {[R.z0 + 0.4, R.z0 + span, R.z1 - 0.4].map((z) => (
        <mesh key={z} position={[(R.x0 + R.x1) / 2, H - 0.3, z]}>
          <boxGeometry args={[W, 0.6, 0.8]} />
          <meshStandardMaterial map={tex} color="#dcd6cb" emissiveMap={tex} emissive="#ffeed6" emissiveIntensity={0.34} roughness={0.9} />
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
        {/* travertine on every face: it is walked round. The far face gets no lamp, so the stone holds a little light */}
        <meshStandardMaterial map={tex} emissiveMap={tex} emissive="#ffffff" emissiveIntensity={0.14} roughness={0.85} />
      </mesh>
      {/* a shadow gap at the foot */}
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
        <mesh ref={pic} userData={LIVE} position-z={0.032}>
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
  const stone = useMemo(() => {
    const t = travertine();
    t.repeat.set((R.z1 - R.z0) / 3.2, (H - 4.6) / 3.2);
    return t;
  }, []);
  useFrame((_, dt) => {
    const k = g.current.userData;
    k.v = (k.v ?? 0) + ((active ? 1 : 0) - (k.v ?? 0)) * (1 - Math.exp(-dt / 0.35));
    g.current.scale.y = Math.max(0.001, k.v);
    g.current.visible = k.v > 0.002;
  });
  const wall = (x, z0, z1, y0, y1) => (
    <mesh position={[x, (y0 + y1) / 2 - 1.1, (z0 + z1) / 2]}>
      <boxGeometry args={[0.3, y1 - y0, z1 - z0]} />
      <meshStandardMaterial map={stone} roughness={0.85} />
    </mesh>
  );
  return (
    <group ref={g} position-y={1.1} userData={LIVE}>
      {wall(0.35, R.z0, R.z1, 4.6, H)}
      {wall(R.x1 - 0.2, R.z0, R.z1, 1.1, H)}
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
      <group position={[x, H - 1.2, z + 0.4]}>
        <mesh rotation-x={0.25}>
          <cylinderGeometry args={[0.11, 0.15, 0.36, 24]} />
          <meshStandardMaterial {...METAL} />
        </mesh>
        <mesh position-y={-0.19} rotation-x={Math.PI / 2 + 0.25}>
          <circleGeometry args={[0.13, 24]} />
          <meshBasicMaterial color={[3, 2.7, 2.2]} toneMapped={false} />
        </mesh>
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
  const turn = useRef(), work = useRef(), asleep = useRef(false), settled = useRef(false);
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
    // the one work the visitor stands at, or is walking up to, lives; the others are still copies of themselves
    const on = at || getCentre().aim?.id === `work${index}`;
    asleep.current = !on && settled.current;
    if (on || settled.current) wake(work.current, on);
    if (isAway(work.current)) settled.current = true;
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
      <mesh position-y={1.15} material={UNSEEN}
        onPointerOver={(e) => {
          if (!active) return;
          e.stopPropagation();
          if (getCentre().hoverExhibit !== index) SFX.play("hover");
          setCentre({ hoverExhibit: index });
          document.body.style.cursor = at ? "grab" : "pointer";
        }}
        onPointerOut={() => { if (active) { setCentre({ hoverExhibit: -1 }); document.body.style.cursor = ""; } }}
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
          setCentre({ exhibit: index, hoverExhibit: -1 });
        }}
      >
        <boxGeometry args={[PLINTH.w, 2.3, PLINTH.w]} />
      </mesh>
      <group>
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
                <meshStandardMaterial color="#f4f8f8" transparent opacity={0.5} />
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
        <group ref={turn} userData={LIVE} position-y={PLINTH.h + 0.03}>
          <mesh position-y={0.02}>
            <cylinderGeometry args={[PLINTH.r - 0.05, PLINTH.r - 0.05, 0.04, 72]} />
            <meshStandardMaterial color="#26221f" roughness={0.55} />
          </mesh>
          <group ref={work} userData={SNAPSHOT} position-y={0.04} scale={model?.[2] ?? 1}>
            {OFF.has("models") ? null : Model ? <Outlines.Provider value={at}><Model running={at} asleep={asleep} /></Outlines.Provider> : <Draped seed={index * 1.7 + 1} />}
          </group>
        </group>
      </group>
      {project && !OFF.has("boards") && <group userData={LIVE}><InfoBoard project={project} index={index} position={[BOARD_LOCAL.x, 0, BOARD_LOCAL.z]} rotationY={BOARD_LOCAL.ry} /></group>}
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

export default function Museum({ active, inside, projects = [] }) {
  return (
    <group userData={BAKE}>
      <Surfaces />
      <Vaults active={inside} />
      <WallTitle />
      <RisingWalls active={inside} />
      {PLINTHS.map(({ x, z, ry, wall }, i) => (
        <group key={i}>
          <Plinth x={x} z={z} ry={ry} index={i} project={projects[i]} active={active} />
          <group position={[x, 0, z]} rotation-y={ry}>
            {wall > 0 && !OFF.has("partitions") && <Partition x={0} z={-wall} project={projects[i]} />}
            {/* its own short track, hung on two rods from the vault, and the light over it */}
            <mesh position={[0, H - 1, 0.4]}>
              <boxGeometry args={[1.6, 0.07, 0.07]} />
              <meshStandardMaterial {...METAL} />
            </mesh>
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
      <rectAreaLight args={["#fff3e2", 3.6, 20, 12]} position={[11, H - 0.6, -25]} rotation-x={-Math.PI / 2} />
      {/* daylight from the vault slots, and a low warm fill so the travertine glows */}
      {/* always mounted, only dimmed: adding or removing a light makes three.js recompile every shader in the building */}
      {[R.z0 + 5.5, R.z0 + 16.5].map((z) => (
        <rectAreaLight key={z} color="#eef3f8" width={20} height={1.2} intensity={inside ? 3 : 0} position={[11, H + 0.6, z]} rotation-x={-Math.PI / 2} />
      ))}
      <pointLight position={[11, 3.2, -18]} intensity={inside ? 9 : 0} distance={18} color="#ffd9a8" />
      <spotLight position={[7, H - 1.2, -20]} target-position={[6, 1, -26]} angle={0.9} penumbra={0.8} intensity={55} color="#fff0dc" distance={26} />
      <spotLight position={[15, H - 1.2, -20]} target-position={[16, 1, -26]} angle={0.9} penumbra={0.8} intensity={55} color="#fff0dc" distance={26} />
      {/* benches facing the cases */}
      {[[11, -20.4]].map(([x, z]) => (
        <group key={x} position={[x, 0, z]}>
          <mesh position-y={0.46}><boxGeometry args={[3.2, 0.09, 0.75]} /><meshStandardMaterial color="#8a6a48" roughness={0.5} /></mesh>
          {[-1.35, 1.35].map((dx) => (
            <mesh key={dx} position={[dx, 0.22, 0]}><boxGeometry args={[0.07, 0.44, 0.66]} /><meshStandardMaterial {...METAL} /></mesh>
          ))}
        </group>
      ))}
    </group>
  );
}
