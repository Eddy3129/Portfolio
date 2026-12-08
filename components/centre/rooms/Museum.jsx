"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { ROOMS, PLINTH, PLINTHS, boardOf } from "@/lib/centre/world";
import { getCentre, setCentre, useCentre } from "@/lib/centre/store";
import { SFX } from "@/lib/sfx";
import GiveProtocolMill from "../exhibits/GiveProtocolMill";
import Draped from "../exhibits/Draped";
import InfoBoard from "../exhibits/InfoBoard";
import { OFF } from "@/lib/centre/debug";

// each project's maquette, by title; the rest stand draped until their models are built
const MODELS = [["Give Protocol", GiveProtocolMill, 0.84]];
const modelOf = (title = "") => MODELS.find(([p]) => title.startsWith(p));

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

// walls that rise out of the low partitions while you're in the museum (the lobby looks in over them)
function RisingWalls({ active }) {
  const g = useRef();
  useFrame((_, dt) => {
    const k = g.current.userData;
    k.v = (k.v ?? 0) + ((active ? 1 : 0) - (k.v ?? 0)) * (1 - Math.exp(-dt / 0.35));
    g.current.scale.y = Math.max(0.001, k.v);
    g.current.visible = k.v > 0.002;
  });
  const wall = (x, z0, z1, y0, y1) => (
    <mesh position={[x, (y0 + y1) / 2 - 1.1, (z0 + z1) / 2]}>
      <boxGeometry args={[0.3, y1 - y0, z1 - z0]} />
      <meshStandardMaterial color="#17181a" roughness={0.95} />
    </mesh>
  );
  return (
    <group ref={g} position-y={1.1}>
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
function Plinth({ x, z, index, project, active }) {
  const turn = useRef(), body = useRef();
  const spin = useRef({ angle: index * 0.7, vel: 0, drag: null });
  const at = useCentre((s) => s.exhibit === index);
  const plaque = useMemo(
    () =>
      textTexture((g, w, h) => {
        g.fillStyle = "#1a1612";
        g.fillRect(0, 0, w, h);
        g.fillStyle = "#e9c98f";
        g.font = "500 54px ui-monospace, Menlo, monospace";
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.fillText(`No. ${String(index + 1).padStart(2, "0")}`, w / 2, h / 2 + 2);
      }, 320, 96),
    [index]
  );
  useFrame((_, dt) => {
    const s = spin.current;
    if (!s.drag) {
      s.vel *= Math.exp(-dt * 1.6); // a flick coasts and settles
      s.angle += (s.vel + 0.12) * dt; // and the table always creeps round
    }
    turn.current.rotation.y = s.angle;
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
    <group position={[x, 0, z]}>
      <group
        ref={body}
        onPointerOver={(e) => {
          if (!active) return;
          e.stopPropagation();
          if (getCentre().hoverExhibit !== index) SFX.play("hover");
          setCentre({ hoverExhibit: index });
          document.body.style.cursor = at ? "grab" : "pointer";
        }}
        onPointerOut={() => { if (active) { setCentre({ hoverExhibit: -1 }); document.body.style.cursor = ""; } }}
        onPointerDown={(e) => {
          if (!active || !at) return;
          e.stopPropagation();
          spin.current.drag = { x: e.clientX };
          document.body.style.cursor = "grabbing";
        }}
        onClick={(e) => {
          if (!active || at) return;
          e.stopPropagation();
          SFX.play("tick");
          setCentre({ exhibit: index, hoverExhibit: -1 });
        }}
      >
        {/* plinth: dark kick, pale drum, brass collar */}
        <mesh position-y={0.05}>
          <cylinderGeometry args={[PLINTH.r - 0.05, PLINTH.r - 0.05, 0.1, 64]} />
          <meshStandardMaterial color="#0d0d0e" roughness={0.6} />
        </mesh>
        <mesh position-y={0.1 + (PLINTH.h - 0.14) / 2}>
          <cylinderGeometry args={[PLINTH.r, PLINTH.r, PLINTH.h - 0.14, 72]} />
          <meshStandardMaterial {...PLINTH_MAT} />
        </mesh>
        <mesh position-y={PLINTH.h - 0.03}>
          <cylinderGeometry args={[PLINTH.r + 0.015, PLINTH.r + 0.015, 0.05, 72]} />
          <meshStandardMaterial {...BRASS} />
        </mesh>
        <mesh position={[0, PLINTH.h * 0.55, PLINTH.r + 0.002]}>
          <planeGeometry args={[0.42, 0.126]} />
          <meshStandardMaterial map={plaque} metalness={0.3} roughness={0.5} />
        </mesh>
        {/* the turntable and the work on it */}
        <group ref={turn} position-y={PLINTH.h}>
          <mesh position-y={0.02}>
            <cylinderGeometry args={[PLINTH.r - 0.05, PLINTH.r - 0.05, 0.04, 72]} />
            <meshStandardMaterial color="#26221f" roughness={0.55} />
          </mesh>
          <group position-y={0.04} scale={model?.[2] ?? 1}>
            {OFF.has("models") ? null : Model ? <Model running={at} /> : <Draped seed={index * 1.7 + 1} />}
          </group>
        </group>
      </group>
      {project && !OFF.has("boards") && <InfoBoard project={project} index={index} position={[boardOf(index).x - x, 0, boardOf(index).z - z]} rotationY={boardOf(index).ry} />}
    </group>
  );
}

function WallTitle() {
  const tex = useMemo(
    () =>
      textTexture((g, w, h) => {
        g.clearRect(0, 0, w, h);
        g.fillStyle = "#e9c98f";
        g.textAlign = "center";
        g.textBaseline = "middle";
        const display = getComputedStyle(document.documentElement).getPropertyValue("--font-display").trim() || "Georgia, serif";
        g.font = `400 150px ${display}`;
        g.fillText("The Collection", w / 2, h * 0.42);
        g.fillStyle = "rgba(242,237,228,0.55)";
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
      {/* the hall's back wall, faced in charcoal fabric, with a picture rail */}
      <mesh position={[(R.x0 + R.x1) / 2, H / 2, R.z0 + 0.2]}>
        <planeGeometry args={[R.x1 - R.x0, H]} />
        <meshStandardMaterial color="#16171a" roughness={0.96} />
      </mesh>
      <mesh position={[(R.x0 + R.x1) / 2, 4.9, R.z0 + 0.24]}>
        <boxGeometry args={[R.x1 - R.x0 - 0.6, 0.05, 0.05]} />
        <meshStandardMaterial {...BRASS} />
      </mesh>
      <WallTitle />
      <RisingWalls active={active} />
      {/* the track rail the lights hang from */}
      <mesh position={[(R.x0 + R.x1) / 2, H - 1, -26]}>
        <boxGeometry args={[R.x1 - R.x0 - 1.4, 0.07, 0.07]} />
        <meshStandardMaterial {...METAL} />
      </mesh>
      {PLINTHS.map(({ x, z }, i) => (
        <group key={i}>
          <Plinth x={x} z={z} index={i} project={projects[i]} active={active} />
          {!OFF.has("cones") && <TrackLight x={x} z={z} index={i} />}
        </group>
      ))}
      {/* a soft ceiling wash over the plinths, then two spots; the cans and cones carry the look */}
      <rectAreaLight args={["#fff1de", 2.2, 18, 7]} position={[11, H - 0.6, -24.5]} rotation-x={-Math.PI / 2} />
      <spotLight position={[7, H - 1.2, -20]} target-position={[6, 1, -26]} angle={0.9} penumbra={0.8} intensity={55} color="#fff0dc" distance={26} />
      <spotLight position={[15, H - 1.2, -20]} target-position={[16, 1, -26]} angle={0.9} penumbra={0.8} intensity={55} color="#fff0dc" distance={26} />
      {/* benches facing the cases */}
      {[[6.5, -18.6], [15.5, -18.6]].map(([x, z]) => (
        <group key={x} position={[x, 0, z]}>
          <mesh position-y={0.46}><boxGeometry args={[3.2, 0.09, 0.75]} /><meshStandardMaterial color="#5a4330" roughness={0.55} /></mesh>
          {[-1.35, 1.35].map((dx) => (
            <mesh key={dx} position={[dx, 0.22, 0]}><boxGeometry args={[0.07, 0.44, 0.66]} /><meshStandardMaterial {...METAL} /></mesh>
          ))}
        </group>
      ))}
    </group>
  );
}
