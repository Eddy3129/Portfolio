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
import Gallery, { MIRRORED } from "./Gallery";
import { OFF } from "@/lib/centre/debug";
import { BAKE, isAway, LIVE, SNAPSHOT, wake } from "@/lib/centre/bake";

const R = ROOMS.museum;
const H = 9.5; // the gallery's ceiling line: track lights and rising walls stop here
const BRASS = { color: "#b08a4a", metalness: 0.8, roughness: 0.32 };
const GLASS = PLINTH.w - 0.1, HOOD = new THREE.EdgesGeometry(new THREE.BoxGeometry(GLASS, 1.3, GLASS));
const SEAT = new RoundedBoxGeometry(1.3, 0.22, 0.72, 4, 0.05);
const LEATHER = new THREE.MeshStandardMaterial({ color: "#5b3a24", roughness: 0.5 });
const METAL = { color: "#111214", metalness: 0.7, roughness: 0.35 };
const UNSEEN = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false });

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

// What hangs on the dark wall behind a work (the wall itself is the Gallery's): the project's photograph, large and
// frameless on a thin bronze edge, and its text set straight on the wall
const { photo: PHOTO, text: TEXT } = PARTITION;
function Hung({ wall, project, index }) {
  const pic = useRef(), hung = useRef();
  const url = project?.photo?.[0]?.url;
  useEffect(() => {
    if (!url) return;
    let gone = false;
    // ask the asset CDN for a copy of the size it is seen at
    const sized = url.replace(/\/([^/]+)$/, "/resize=width:1600/$1");
    new THREE.TextureLoader().setCrossOrigin("anonymous").load(sized, (t) => {
      if (gone || !pic.current) return t.dispose();
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      const m = pic.current.material;
      m.map = t;
      m.color.set("#dedede"); // a print, not a screen: white paper stays below the bloom
      m.needsUpdate = true;
      // the print takes the photograph's own shape
      const a = t.image.width / t.image.height, b = PHOTO.w / PHOTO.h;
      hung.current.scale.set(Math.min(1, a / b), Math.min(1, b / a), 1);
    });
    return () => {
      gone = true;
    };
  }, [url]);
  const face = PARTITION.d / 2 - wall;
  return (
    <>
      <group ref={hung} userData={LIVE} position={[PHOTO.x, PHOTO.y, face]}>
        <mesh position-z={0.02}>
          <boxGeometry args={[PHOTO.w + 0.03, PHOTO.h + 0.03, 0.04]} />
          <meshStandardMaterial color="#6d5637" metalness={0.8} roughness={0.35} />
        </mesh>
        <mesh ref={pic} position-z={0.043} layers={MIRRORED}>
          <planeGeometry args={[PHOTO.w, PHOTO.h]} />
          <meshStandardMaterial color="#8d867b" roughness={0.6} />
        </mesh>
      </group>
      {project && !OFF.has("boards") && <group userData={LIVE}><InfoBoard project={project} index={index} position={[TEXT.x, TEXT.y, face + 0.006]} rotationY={0} width={TEXT.w} /></group>}
    </>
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
        fragmentShader: "uniform float uOn; varying float vY; void main(){ float a = pow(clamp(vY, 0.0, 1.0), 1.6) * 0.045 * uOn; /* clamped: MSAA can extrapolate a varying past 0, and pow of a negative is NaN */ gl_FragColor = vec4(vec3(1.0,0.93,0.8)*a, a); }",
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
    const k = 1 - Math.exp(-dt / 0.3);
    // the lamp's own pool is baked into the floor: the live one only marks the work you are at
    for (const [o, to] of [[cone, on], [pool, Math.max(0, on - 0.55)]]) o.current.material.uniforms.uOn.value += (to - o.current.material.uniforms.uOn.value) * k;
  });
  return (
    <group>
      <group position={[x, H - 1.2, z + 0.4]}>
        <mesh position-y={1.1}>
          <cylinderGeometry args={[0.012, 0.012, 2, 8]} />
          <meshStandardMaterial {...METAL} />
        </mesh>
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
function Plinth({ x, z, ry, index, project, active, alone }) {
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
        g.textAlign = "center";
        g.textBaseline = "middle";
        const name = shortName(project?.title), entity = entityOf(project?.title);
        const date = project?.date ? new Date(project.date).toLocaleDateString("en-GB", { month: "short", year: "numeric" }) : "";
        g.fillStyle = "#2c2620"; // cut into the stone
        let size = 104;
        do g.font = `400 ${size}px ${display}`; while (g.measureText(name).width > w - 80 && (size -= 4) > 40);
        g.fillText(name, w / 2, entity ? h * 0.36 : h * 0.42);
        g.fillStyle = "#5e5447";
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
        {/* a square pedestal: recessed dark kick and a name plate; the pale body is the Gallery's */}
        <mesh position-y={0.04}>
          <boxGeometry args={[PLINTH.w - 0.16, 0.08, PLINTH.w - 0.16]} />
          <meshStandardMaterial color="#141210" roughness={0.6} />
        </mesh>
        <mesh position={[0, PLINTH.h * 0.55, PLINTH.w / 2 + 0.002]}>
          <planeGeometry args={[1.2, 0.352]} />
          <meshBasicMaterial map={plaque} transparent />
        </mesh>
        {/* the vitrine: clear glass, seen by its reflections and the light caught along its cut edges, nothing more */}
        {!OFF.has("vitrines") && (
          <group position-y={PLINTH.h}>
            <mesh position-y={0.65}>
              <boxGeometry args={[GLASS, 1.3, GLASS]} />
              <meshStandardMaterial color="#ffffff" transparent opacity={0.035} roughness={0.03} metalness={0.2} depthWrite={false} />
            </mesh>
            <lineSegments position-y={0.65} geometry={HOOD}>
              <lineBasicMaterial color="#dfe9e6" transparent opacity={0.28} depthWrite={false} />
            </lineSegments>
          </group>
        )}
        {/* the turntable and the work on it */}
        <group ref={turn} userData={LIVE} position-y={PLINTH.h + 0.03}>
          <mesh position-y={0.02}>
            <cylinderGeometry args={[PLINTH.r - 0.05, PLINTH.r - 0.05, 0.04, 72]} />
            <meshStandardMaterial color="#3a3531" roughness={0.45} metalness={0.3} />
          </mesh>
          <group ref={work} userData={SNAPSHOT} position-y={0.04} scale={model?.[2] ?? 1}>
            {OFF.has("models") ? null : Model ? <Outlines.Provider value={at}><Model running={at} asleep={asleep} /></Outlines.Provider> : <Draped seed={index * 1.7 + 1} />}
          </group>
        </group>
      </group>
      {project && alone && !OFF.has("boards") && <group userData={LIVE}><InfoBoard slab project={project} index={index} position={[BOARD_LOCAL.x, 0, BOARD_LOCAL.z]} rotationY={BOARD_LOCAL.ry} /></group>}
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
  const board = useMemo(() => concrete(), []);
  const lamps = useRef();
  // Lit only where the hall can be seen: in it, from the front desk through the doorway, and from the lobby above.
  // Always mounted, only dimmed: adding or removing a lamp makes three.js recompile every shader in the building
  useFrame(({ camera }) => {
    const { x, y } = camera.position, seen = y > 8.5 || x > -0.5;
    lamps.current.children.forEach((l, i) => {
      const full = (l.userData.full ??= l.intensity), skylight = i === 1 || i === 2 || i === 3;
      l.intensity = seen && (inside || !skylight) ? full : 0;
    });
  });
  return (
    <group userData={BAKE}>
      <Gallery inside={inside} concrete={board} />
      <WallTitle />
      {PLINTHS.map(({ x, z, ry, wall }, i) => (
        <group key={i}>
          <Plinth x={x} z={z} ry={ry} index={i} project={projects[i]} active={active} alone={!wall} />
          <group position={[x, 0, z]} rotation-y={ry}>
            {wall > 0 && !OFF.has("partitions") && <Hung wall={wall} project={projects[i]} index={i} />}
            {!OFF.has("cones") && <TrackLight x={0} z={0} index={i} />}
          </group>
        </group>
      ))}
      {/* The building's still surfaces have their light baked in; these live lamps are for the works, boards and frames */}
      <group ref={lamps}>
        {/* a soft ceiling wash over the plinths; the two spots come last */}
        <rectAreaLight args={["#fff3e2", 2.2, 20, 12]} position={[11, H - 0.6, -25]} rotation-x={-Math.PI / 2} />
        {/* daylight from the vault slots, and a low warm fill */}
        {[R.z0 + 5.5, R.z0 + 16.5].map((z) => (
          <rectAreaLight key={z} color="#eef3f8" width={20} height={1.2} intensity={3} position={[11, H + 0.6, z]} rotation-x={-Math.PI / 2} />
        ))}
        <pointLight position={[11, 3.2, -18]} intensity={9} distance={18} color="#ffd9a8" />
        <spotLight position={[7, H - 1.2, -20]} target-position={[6, 1, -26]} angle={0.9} penumbra={0.8} intensity={46} color="#fff0dc" distance={26} />
        <spotLight position={[15, H - 1.2, -20]} target-position={[16, 1, -26]} angle={0.9} penumbra={0.8} intensity={46} color="#fff0dc" distance={26} />
      </group>
      {/* a long leather bench on a set-back base, facing the hall */}
      <group position={[11, 0, -19.6]}>
        {[-0.655, 0.655].map((x) => <mesh key={x} position={[x, 0.37, 0]} material={LEATHER} geometry={SEAT} />)}
        <mesh position-y={0.13}><boxGeometry args={[2.2, 0.26, 0.44]} /><meshStandardMaterial color="#1b1815" metalness={0.4} roughness={0.5} /></mesh>
      </group>
    </group>
  );
}
