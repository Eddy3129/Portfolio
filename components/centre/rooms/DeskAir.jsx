"use client";

// The light and the air over the writing table, and the one lamp whose shadows move: a lamp whose soft shadows follow the hands as they type, and the dust
// that hangs in its beam, stirred by every stroke.
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { DESK, localTo, STUDIO } from "@/lib/centre/world";
import { getCentre } from "@/lib/centre/store";
import { LIVE } from "@/lib/centre/bake";
import { LAMP } from "@/lib/centre/worn";

const m = DESK.machine, AT = new THREE.Vector3(m.x - 0.52, m.y + 0.74, m.z - 0.06), TO = new THREE.Vector3(m.x, m.y + 0.05, m.z + 0.1);
const COLOUR = new THREE.Color("#ffd7a0"), POWER = 2.5, MOTES = 320;
export const stir = { at: -9 }; // when a key was last struck

const dust = {
  vertexShader: `
    uniform float uTime, uStir, uSize; uniform vec3 uFrom, uTo; attribute vec4 aSeed; varying float vA;
    // a slow divergence-free drift: each axis moved only by the other two, so the motes never gather
    vec3 drift( vec3 p, float t ) { return vec3( sin( p.y * 5.1 + t ) + cos( p.z * 4.3 - t * 0.7 ), sin( p.z * 4.7 + t * 0.8 ) + cos( p.x * 5.3 + t * 0.6 ), sin( p.x * 4.9 - t * 0.9 ) + cos( p.y * 4.1 + t * 0.5 ) ); }
    void main() {
      vec3 p = position;
      p.y = mod( p.y - uTime * 0.004 * ( 0.4 + aSeed.x ), 0.8 );
      p += drift( p * 1.3 + aSeed.xyz, uTime * 0.22 ) * 0.035 + drift( p * 3.7, uTime * 0.4 ) * 0.008;
      vec3 off = p - vec3( 0.0, 0.18, 0.0 );
      p += normalize( off ) * exp( - dot( off, off ) * 16.0 ) * 0.05 * uStir * exp( - uStir * 1.6 ) * 2.7;
      vec4 world = modelMatrix * vec4( p, 1.0 ), eye = viewMatrix * world;
      vec3 axis = normalize( uTo - uFrom ), to = world.xyz - uFrom; float along = dot( to, axis ), out_ = length( to - axis * along );
      float beam = smoothstep( 0.44, 0.1, out_ / max( along, 0.05 ) );
      float near = smoothstep( 0.12, 0.3, - eye.z );
      vA = ( 0.05 + beam ) * near * ( 0.25 + 0.75 * aSeed.w ) * ( 0.75 + 0.25 * sin( uTime * ( 0.6 + aSeed.y ) + aSeed.z * 6.28 ) ) * smoothstep( 0.0, 0.08, p.y ) * smoothstep( 0.8, 0.6, p.y );
      gl_Position = projectionMatrix * eye;
      gl_PointSize = clamp( uSize * ( 0.5 + aSeed.w ) / - eye.z, 1.0, 14.0 );
    }`,
  fragmentShader: `
    uniform vec3 uColour; uniform float uOn; varying float vA;
    void main() { float d = length( gl_PointCoord - 0.5 ) * 2.0; gl_FragColor = vec4( uColour * vA * uOn * exp( - d * d * 4.0 ) * step( d, 1.0 ), 1.0 ); }`,
};

export default function DeskAir({ reduced }) {
  const lamp = useRef(), aim = useRef(), motes = useRef();
  useEffect(() => { lamp.current.target = aim.current; }, []);
  const { geometry, material } = useMemo(() => {
    const g = new THREE.BufferGeometry(), at = new Float32Array(MOTES * 3), seed = new Float32Array(MOTES * 4), r = (k) => { const x = Math.sin(k * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
    for (let i = 0; i < MOTES; i++) {
      at.set([(r(i) - 0.5) * 1.3, r(i + 0.3) * 0.8, (r(i + 0.6) - 0.45) * 1.1], i * 3);
      seed.set([r(i + 0.1), r(i + 0.2), r(i + 0.4), r(i + 0.5) ** 3], i * 4);
    }
    g.setAttribute("position", new THREE.BufferAttribute(at, 3));
    g.setAttribute("aSeed", new THREE.BufferAttribute(seed, 4));
    return { geometry: g, material: new THREE.ShaderMaterial({ ...dust, uniforms: { uTime: { value: 0 }, uStir: { value: 9 }, uSize: { value: 5 }, uOn: { value: 0 }, uFrom: { value: AT }, uTo: { value: TO }, uColour: { value: new THREE.Color("#ffdcae") } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }) };
  }, []);
  useFrame(({ camera, clock, size, viewport }, dt) => {
    const c = getCentre(), seated = c.desk !== "lobby", u = motes.current.material.uniforms;
    // the hands move only while someone sits here: the rest of the time the lamp's shadows keep as they are
    const s = lamp.current.shadow, was = s.autoUpdate;
    // the same lamp serves the museum: there it hangs over the work you stand at, and its shadows turn with the model
    const work = c.here === "museum" ? c.exhibit : -1, l = lamp.current;
    if (work >= 0) {
      const a = localTo(work, -0.75, 0.95), b = localTo(work, 0, 0);
      l.position.set(a.x, 3.15, a.z);
      aim.current.position.set(b.x, 1.1, b.z);
      Object.assign(l, { intensity: 15, distance: 4.5, angle: 0.42 });
    } else if (c.studio === "weiqi") {
      // and in the study over the weiqi board, whose stones move
      const { x, z, top } = STUDIO.weiqi;
      l.position.set(x - 0.5, top + 1.25, z - 0.35);
      aim.current.position.set(x, top, z);
      Object.assign(l, { intensity: 4.6, distance: 3, angle: 0.5 });
    } else if (c.studio === "screen") {
      // or on the folding screen's gold, from the left and above
      const { x, z } = STUDIO.cork;
      l.position.set(x - 0.9, 2.75, z + 1.9);
      aim.current.position.set(x + 0.1, 1.1, z);
      Object.assign(l, { intensity: 15, distance: 5, angle: 0.62 });
    } else {
      l.position.copy(AT);
      aim.current.position.copy(TO);
      Object.assign(l, { intensity: POWER, distance: 2.2, angle: 0.5 });
    }
    s.autoUpdate = seated || work >= 0 || c.studio === "weiqi" || c.studio === "screen";
    if (was && !s.autoUpdate) s.needsUpdate = true;
    LAMP.uLampAt.value.copy(AT).applyMatrix4(camera.matrixWorldInverse);
    LAMP.uLampLight.value.copy(COLOUR).multiplyScalar(POWER / Math.PI);
    u.uOn.value += ((c.here === "desk" ? (seated ? 0.85 : 0.4) : 0) - u.uOn.value) * (1 - Math.exp(-dt / 0.6));
    motes.current.visible = u.uOn.value > 0.01;
    if (!reduced) u.uTime.value = clock.elapsedTime;
    u.uStir.value = reduced ? 9 : Math.min(9, (performance.now() / 1000 - stir.at) * 2.5);
    u.uSize.value = (size.height * viewport.dpr) / 260;
  });
  return (
    <group userData={LIVE}>
      <spotLight ref={lamp} position={AT} color={COLOUR} intensity={POWER} distance={2.2} decay={2} angle={0.5} penumbra={0.7} castShadow shadow-mapSize={[1024, 1024]} shadow-camera-near={0.25} shadow-camera-far={3.6} shadow-bias={-0.0012} shadow-normalBias={0.0015} shadow-radius={9} />
      <object3D ref={aim} position={TO} />
      <points ref={motes} geometry={geometry} material={material} position={[m.x, m.y, m.z + 0.1]} frustumCulled={false} raycast={() => null} />
    </group>
  );
}
