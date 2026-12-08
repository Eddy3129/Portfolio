"use client";

import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { SCREEN } from "@/lib/centre/world";
import { getCentre } from "@/lib/centre/store";
import { FPS, SPEED_MM, geneva, meanOpen, blinkAt } from "@/lib/centre/projector-model";

const PAINT = { color: "#25272a", metalness: 0.55, roughness: 0.42 };
const DARK = { color: "#131416", metalness: 0.4, roughness: 0.55 };
const CHROME = { color: "#d6d6d6", metalness: 1, roughness: 0.18 };
const BRASS = { color: "#b08a4a", metalness: 0.8, roughness: 0.32 };
const SIDE = 0.19; // the operator side (+x) where the film runs

// A spoked reel flange: a disc with five windows, extruded thin, lying in the y–z plane.
function flangeGeometry(r) {
  const s = new THREE.Shape();
  s.absarc(0, 0, r, 0, Math.PI * 2, false);
  for (let i = 0; i < 5; i++) {
    const a0 = (i / 5) * Math.PI * 2 + 0.17, a1 = ((i + 1) / 5) * Math.PI * 2 - 0.17;
    const h = new THREE.Path();
    h.absarc(0, 0, r * 0.86, a0, a1, false);
    h.absarc(0, 0, r * 0.3, a1, a0, true);
    s.holes.push(h);
  }
  const hub = new THREE.Path();
  hub.absarc(0, 0, 0.018, 0, Math.PI * 2, true);
  s.holes.push(hub);
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.008, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 1, curveSegments: 48 });
  g.rotateY(Math.PI / 2);
  return g;
}

function Reel({ y, z, r, spin }) {
  const flange = useMemo(() => flangeGeometry(r), [r]);
  return (
    <group position={[SIDE + 0.02, y, z]}>
      <group ref={spin}>
        <mesh geometry={flange} position-x={-0.004}>
          <meshStandardMaterial {...DARK} color="#2d2f33" metalness={0.7} roughness={0.3} />
        </mesh>
        <mesh geometry={flange} position-x={0.052}>
          <meshStandardMaterial color="#2d2f33" metalness={0.7} roughness={0.3} />
        </mesh>
        {/* film pack between the flanges */}
        <mesh rotation-z={Math.PI / 2} position-x={0.026}>
          <cylinderGeometry args={[r * 0.72, r * 0.72, 0.036, 64]} />
          <meshStandardMaterial color="#3a2a1c" roughness={0.45} metalness={0.1} />
        </mesh>
        <mesh rotation-z={Math.PI / 2} position-x={0.03}>
          <cylinderGeometry args={[0.03, 0.03, 0.09, 24]} />
          <meshStandardMaterial {...CHROME} />
        </mesh>
      </group>
      {/* spindle arm back to the casting */}
      <mesh rotation-z={Math.PI / 2} position-x={-0.05}>
        <cylinderGeometry args={[0.014, 0.014, 0.12, 12]} />
        <meshStandardMaterial {...CHROME} />
      </mesh>
    </group>
  );
}

function Sprocket({ y, z, r = 0.032, spinRef }) {
  return (
    <group position={[SIDE + 0.01, y, z]}>
      <group ref={spinRef}>
        <mesh rotation-z={Math.PI / 2}>
          <cylinderGeometry args={[r, r, 0.05, 16]} />
          <meshStandardMaterial {...CHROME} roughness={0.3} />
        </mesh>
        {[-0.021, 0.021].map((dx) => (
          <mesh key={dx} rotation-z={Math.PI / 2} position-x={dx}>
            <cylinderGeometry args={[r + 0.005, r + 0.005, 0.004, 16]} />
            <meshStandardMaterial {...BRASS} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

// The film ribbon on the operator side: a strip through the loops, gate and sound drum, its
// perforations scrolling with the film. Width runs along x; the path lies in the y–z plane.
function Film({ points, offset }) {
  const geo = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3(points.map(([y, z]) => new THREE.Vector3(SIDE + 0.012, y, z)), false, "centripetal");
    const n = 160, pos = [], uv = [], idx = [];
    const len = curve.getLength();
    for (let i = 0; i <= n; i++) {
      const p = curve.getPointAt(i / n);
      pos.push(p.x - 0.0175, p.y, p.z, p.x + 0.0175, p.y, p.z);
      const v = (i / n) * len / 0.019; // one texture repeat per frame (19 mm)
      uv.push(0, v, 1, v);
      if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }, [points]);
  const tex = useMemo(() => {
    // one frame of 35 mm film: base, four perforations each side, the picture area
    const c = document.createElement("canvas");
    c.width = 64; c.height = 64;
    const x = c.getContext("2d");
    x.fillStyle = "#2a1d12"; x.fillRect(0, 0, 64, 64);
    x.fillStyle = "#6b5236"; x.fillRect(14, 4, 36, 54);
    x.fillStyle = "#d9c7a6";
    for (let i = 0; i < 4; i++) { x.fillRect(3, 3 + i * 16, 6, 9); x.fillRect(55, 3 + i * 16, 6, 9); }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }, []);
  // perforations scroll with the film: one texture repeat per 19 mm frame
  const mat = useRef();
  useFrame(() => {
    if (mat.current?.map) mat.current.map.offset.y = -offset.current % 1;
  });
  return (
    <mesh geometry={geo}>
      <meshStandardMaterial ref={mat} map={tex} roughness={0.35} metalness={0.05} side={THREE.DoubleSide} />
    </mesh>
  );
}

// The beam: a frustum from the lens to the screen, additive, fading with distance, with drifting dust.
function Beam({ lens, active }) {
  const mat = useRef();
  const geo = useMemo(() => {
    const L = new THREE.Vector3(...lens), r = 0.035;
    const near = [[-r, r], [r, r], [r, -r], [-r, -r]].map(([dx, dy]) => [L.x + dx, L.y + dy, L.z]);
    const far = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([sx, sy]) => [SCREEN.cx + (sx * SCREEN.w) / 2, SCREEN.cy + (sy * SCREEN.h) / 2, SCREEN.z + 0.06]);
    const pos = [], len = [], idx = [];
    for (let i = 0; i < 4; i++) { pos.push(...near[i]); len.push(0); }
    for (let i = 0; i < 4; i++) { pos.push(...far[i]); len.push(1); }
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; idx.push(i, j, 4 + j, i, 4 + j, 4 + i); }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("along", new THREE.Float32BufferAttribute(len, 1));
    g.setIndex(idx);
    return g;
  }, [lens]);
  const shader = useMemo(() => ({
    uniforms: { uTime: { value: 0 }, uLight: { value: 0 }, uColor: { value: new THREE.Color("#fff5e6") } },
    vertexShader: `
      attribute float along; varying float vAlong; varying vec3 vWorld;
      void main(){ vAlong = along; vec4 w = modelMatrix * vec4(position,1.); vWorld = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `
      uniform float uTime, uLight; uniform vec3 uColor; varying float vAlong; varying vec3 vWorld;
      float hash(vec3 p){ p = fract(p*0.3183099+.1); p *= 17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
      float noise(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.-2.*f);
        return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
                   mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z); }
      void main(){
        float fall = pow(clamp(1.0 - vAlong, 0.0, 1.0), 1.35) * 0.85 + 0.1; // brightest at the lens (clamped: MSAA can push vAlong past 1)
        float haze = 0.5 + 0.5 * noise(vWorld * 1.1 + vec3(0., uTime*0.07, uTime*0.04));
        float streak = 0.75 + 0.25 * noise(vec3(vWorld.x * 3.0, vWorld.y * 3.0, uTime * 0.3)); // smoke rolling in the light
        float a = fall * haze * streak * 0.24 * uLight;
        gl_FragColor = vec4(uColor * a, a);
      }`,
  }), []);
  useFrame((state) => {
    const m = mat.current;
    m.uniforms.uTime.value = state.clock.elapsedTime;
    const target = active ? getCentre().lamp * blinkAt(performance.now() / 1000) : 0.35;
    m.uniforms.uLight.value += (target - m.uniforms.uLight.value) * 0.5;
  });
  return (
    <mesh geometry={geo} frustumCulled={false}>
      <shaderMaterial ref={mat} args={[shader]} transparent depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} />
    </mesh>
  );
}

// Dust in the beam: motes scattered through the light cone, drifting and glinting white, brighter near the lens.
function BeamDust({ lens, active, count = 1800 }) {
  const mat = useRef();
  const geo = useMemo(() => {
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const params = new Float32Array(count * 4); // along, across u, across v, phase
    for (let i = 0; i < count; i++) {
      params[i * 4] = Math.pow(rnd(), 0.8) * 0.97 + 0.02;
      params[i * 4 + 1] = rnd() * 2 - 1;
      params[i * 4 + 2] = rnd() * 2 - 1;
      params[i * 4 + 3] = rnd() * 6.283;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(count * 3), 3));
    g.setAttribute("params", new THREE.Float32BufferAttribute(params, 4));
    return g;
  }, [count]);
  const shader = useMemo(() => ({
    uniforms: {
      uTime: { value: 0 }, uLight: { value: 0 }, uPx: { value: 1 },
      uLens: { value: new THREE.Vector3(...lens) },
      uCentre: { value: new THREE.Vector3(SCREEN.cx, SCREEN.cy, SCREEN.z + 0.1) },
      uHalf: { value: new THREE.Vector2(SCREEN.w / 2, SCREEN.h / 2) },
    },
    vertexShader: `
      attribute vec4 params; uniform float uTime, uLight, uPx; uniform vec3 uLens, uCentre; uniform vec2 uHalf;
      varying float vGlow;
      void main(){
        float s = params.x; vec2 uv = params.yz * 0.92; float ph = params.w;
        vec3 far = uCentre + vec3(uv.x * uHalf.x, uv.y * uHalf.y, 0.);
        vec3 p = mix(uLens, far, s);
        float r = mix(0.02, 0.35, s);                                   // drift grows with the cone
        p += vec3(sin(uTime*0.21 + ph*3.1), sin(uTime*0.17 + ph*1.7) + 0.4*sin(uTime*0.05+ph), cos(uTime*0.13 + ph*2.3)) * r;
        vec4 mv = modelViewMatrix * vec4(p, 1.);
        float tw = 0.35 + 0.65 * pow(max(0.0, 0.5 + 0.5 * sin(uTime * (0.6 + fract(ph) * 1.4) + ph * 5.0)), 3.0); // glints as it turns
        vGlow = tw * (1.15 - s * 0.75) * uLight;
        gl_PointSize = uPx * (1.4 + 2.6 * fract(ph * 7.3)) * (14.0 / -mv.z);
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      varying float vGlow;
      void main(){
        float d = length(gl_PointCoord - 0.5);
        float a = 1.0 - smoothstep(0.0, 0.5, d); // smoothstep needs edge0 < edge1 (else undefined: NaN on some GPUs)
        gl_FragColor = vec4(vec3(1.0, 0.97, 0.92) * 1.6 * vGlow * a, a * vGlow);
      }`,
  }), [lens]);
  useFrame((state) => {
    const m = mat.current;
    m.uniforms.uTime.value = state.clock.elapsedTime;
    m.uniforms.uPx.value = state.gl.getPixelRatio();
    const target = active ? getCentre().lamp * blinkAt(performance.now() / 1000) : 0.25;
    m.uniforms.uLight.value += (target - m.uniforms.uLight.value) * 0.5;
  });
  return (
    <points geometry={geo} frustumCulled={false}>
      <shaderMaterial ref={mat} args={[shader]} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
    </points>
  );
}

export default function Projector3D({ position, active }) {
  const feed = useRef(), take = useRef(), su = useRef(), si = useRef(), sh = useRef(), filmAt = useRef(0), port = useRef();
  const clock = useRef(0);
  const casting = useMemo(() => new RoundedBoxGeometry(0.34, 0.64, 0.62, 3, 0.035), []);
  const lamph = useMemo(() => new RoundedBoxGeometry(0.42, 0.52, 0.56, 3, 0.05), []);

  // film path on the operator side, from the feed reel down to the take-up (y, z in metres, local)
  const path = useMemo(() => [
    [1.98, -0.17], [1.82, -0.12], [1.69, -0.06], [1.62, -0.12], [1.56, -0.2], [1.5, -0.235], [1.42, -0.235], [1.3, -0.235],
    [1.22, -0.22], [1.16, -0.15], [1.12, -0.07], [1.06, -0.02], [0.98, 0.04], [0.9, 0.12], [0.86, 0.2],
  ], []);
  const lensLocal = [0, 1.35, -0.69];
  const lensWorld = [position[0] + lensLocal[0], position[1] + lensLocal[1], position[2] + lensLocal[2]];

  useFrame((_, dt) => {
    const { playing } = getCentre();
    const run = active && playing ? 1 : 0;
    clock.current += dt * run;
    const t = clock.current, v = (SPEED_MM / 1000) * run; // film speed, m/s
    if (feed.current) feed.current.rotation.x -= (v / 0.18) * dt;
    if (take.current) take.current.rotation.x -= (v / 0.14) * dt;
    if (su.current) su.current.rotation.x -= (v / 0.032) * dt;
    if (sh.current) sh.current.rotation.x += (v / 0.032) * dt;
    if (si.current) {
      const f = Math.floor(t * FPS), phi = (t * FPS - f) * Math.PI * 2;
      si.current.rotation.x = -(f + geneva(phi)) * (Math.PI / 2); // intermittent: a quarter turn per frame
    }
    filmAt.current = (t * SPEED_MM) / 19;
    if (port.current) port.current.emissiveIntensity = 1.5 + 2.5 * getCentre().lamp * (active ? meanOpen(t - dt, t) * 2 : 0.6);
  });

  return (
    <group>
      <group position={position}>
        {/* base, feet and the cast pedestal */}
        <mesh position-y={0.04}>
          <boxGeometry args={[0.9, 0.08, 0.72]} />
          <meshStandardMaterial {...DARK} />
        </mesh>
        {[[-0.38, -0.3], [0.38, -0.3], [-0.38, 0.3], [0.38, 0.3]].map(([x, z]) => (
          <mesh key={`${x}${z}`} position={[x, 0.02, z]}>
            <cylinderGeometry args={[0.035, 0.045, 0.04, 16]} />
            <meshStandardMaterial {...CHROME} />
          </mesh>
        ))}
        <mesh position-y={0.55}>
          <cylinderGeometry args={[0.15, 0.22, 0.95, 32]} />
          <meshStandardMaterial {...PAINT} />
        </mesh>
        <mesh position-y={1.0}>
          <boxGeometry args={[0.42, 0.04, 0.7]} />
          <meshStandardMaterial {...DARK} />
        </mesh>
        {/* the head casting and its operator-side door frame */}
        <mesh geometry={casting} position={[0, 1.35, -0.05]}>
          <meshStandardMaterial {...PAINT} />
        </mesh>
        <mesh position={[SIDE - 0.01, 1.35, -0.05]}>
          <boxGeometry args={[0.01, 0.56, 0.54]} />
          <meshStandardMaterial {...DARK} />
        </mesh>
        {/* lamphouse behind, with chimney, louvres and a glowing sight port */}
        <mesh geometry={lamph} position={[0, 1.38, 0.52]}>
          <meshStandardMaterial {...PAINT} color="#2a2c30" />
        </mesh>
        <mesh position={[0, 1.76, 0.52]}>
          <cylinderGeometry args={[0.085, 0.095, 0.26, 32]} />
          <meshStandardMaterial {...PAINT} />
        </mesh>
        <mesh position={[0, 1.9, 0.52]}>
          <cylinderGeometry args={[0.12, 0.12, 0.03, 32]} />
          <meshStandardMaterial {...DARK} />
        </mesh>
        {Array.from({ length: 7 }, (_, i) => (
          <mesh key={i} position={[0.215, 1.22 + i * 0.035, 0.66]}>
            <boxGeometry args={[0.012, 0.012, 0.2]} />
            <meshStandardMaterial {...DARK} />
          </mesh>
        ))}
        <mesh position={[0.215, 1.48, 0.42]} rotation-y={Math.PI / 2}>
          <circleGeometry args={[0.04, 32]} />
          <meshStandardMaterial ref={port} color="#2a1a08" emissive="#ffb04a" emissiveIntensity={3} toneMapped={false} />
        </mesh>
        <mesh position={[0.216, 1.48, 0.42]} rotation-y={Math.PI / 2}>
          <ringGeometry args={[0.04, 0.055, 32]} />
          <meshStandardMaterial {...BRASS} />
        </mesh>
        {/* lens: mount, knurled focus ring, barrel, front glass */}
        <group position={[0, 1.35, -0.36]} rotation-x={Math.PI / 2}>
          <mesh position-y={0.02}><cylinderGeometry args={[0.09, 0.09, 0.05, 40]} /><meshStandardMaterial {...DARK} /></mesh>
          <mesh position-y={0.12}><cylinderGeometry args={[0.066, 0.066, 0.16, 40]} /><meshStandardMaterial {...CHROME} /></mesh>
          <mesh position-y={0.1}><cylinderGeometry args={[0.074, 0.074, 0.05, 48]} /><meshStandardMaterial {...DARK} flatShading /></mesh>
          <mesh position-y={0.24}><cylinderGeometry args={[0.07, 0.066, 0.08, 40]} /><meshStandardMaterial {...DARK} /></mesh>
          <mesh position-y={0.281}><circleGeometry args={[0.058, 32]} /><meshStandardMaterial color="#0a0a0a" emissive="#ffe2b0" emissiveIntensity={2.2} toneMapped={false} /></mesh>
        </group>
        {/* reels and the film path on the operator side */}
        <Reel y={2.02} z={0.02} r={0.26} spin={feed} />
        <Reel y={0.78} z={0.18} r={0.22} spin={take} />
        <Sprocket y={1.69} z={-0.06} spinRef={su} />
        <Sprocket y={1.2} z={-0.2} r={0.022} spinRef={si} />
        <Sprocket y={1.03} z={0.0} r={0.04} spinRef={sh} />
        <mesh position={[SIDE + 0.01, 1.36, -0.235]}>
          <boxGeometry args={[0.03, 0.16, 0.03]} />
          <meshStandardMaterial {...CHROME} />
        </mesh>
        <Film points={path} offset={filmAt} />
        {/* framing and focus knobs */}
        {[[1.62, 0.16], [1.12, -0.26]].map(([y, z]) => (
          <mesh key={y} position={[SIDE + 0.02, y, z]} rotation-z={Math.PI / 2}>
            <cylinderGeometry args={[0.028, 0.028, 0.05, 24]} />
            <meshStandardMaterial {...DARK} flatShading />
          </mesh>
        ))}
      </group>
      <Beam lens={lensWorld} active={active} />
      <BeamDust lens={lensWorld} active={active} />
    </group>
  );
}
