"use client";

// The lift as you leave it. While it rides it is a picture on the page (components/home/Ride.jsx); as it stops, the same
// picture is here in the hall, laid back over the shape of the cab it was rendered from, from the very spot it was taken.
// The two look alike, so the page's fades out unseen, and from there on the doors part and you walk out as from any room.
import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { load } from "@/lib/centre/lit";
import { BACK, DOORWAY, HALF, out, parted, TALL, WIDE, YAW } from "@/lib/centre/lift";

// x right, y up, z back into the cab; the doorway's wall is at z = 0. Each point takes the colour the picture has there
function thrown(url) {
  const map = load(url);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const k = (HALF / BACK).toFixed(5);
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { uMap: { value: map } },
    vertexShader: "varying vec3 vAt; void main() { vAt = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }",
    fragmentShader: `uniform sampler2D uMap; varying vec3 vAt;
      void main() {
        vec2 at = vec2( vAt.x, vAt.y - ${HALF.toFixed(2)} ) / max( ${BACK.toFixed(2)} - vAt.z, 0.05 ) / ${k};
        vec4 c = texture2D( uMap, clamp( vec2( 0.5 + at.x * 0.25, 0.5 + at.y * 0.5 ), 0.0, 1.0 ) );
        if ( c.a < 0.5 ) discard;
        gl_FragColor = vec4( c.rgb, 1.0 );
        #include <colorspace_fragment>
      }`,
  });
}
const plane = (w, h, x, y, z, turn) => { const g = new THREE.PlaneGeometry(w, h); if (turn) g.applyMatrix4(turn); return g.translate(x, y, z); };
const flat = new THREE.Matrix4().makeRotationX(-Math.PI / 2), side = new THREE.Matrix4().makeRotationY(Math.PI / 2);
const DEEP = 3, W = DOORWAY + 0.03, at = out(BACK), PASSING = { passing: true }; // PASSING: not part of the building (ground.js)
const NONE = () => {};

export default function Lift() {
  const root = useRef(), left = useRef(), right = useRef(), since = useRef(0), gone = useRef(false);
  const [cab, doors, walls, leaves] = useMemo(() => [
    thrown("/lift/cab.webp"),
    thrown("/lift/doors.webp"),
    [
      plane(WIDE * 2, TALL, 0, TALL / 2, 0),
      plane(WIDE * 2, DEEP + 0.1, 0, 0.05, DEEP / 2 - 0.05, flat), // over the hall carpet
      plane(WIDE * 2, DEEP, 0, TALL, DEEP / 2, flat),
      ...[-1, 1].map((s) => plane(DEEP, TALL, s * WIDE, TALL / 2, DEEP / 2, side)),
    ],
    [-1, 1].map((s) => plane(W, HALF * 2, (s * W) / 2, HALF, -0.05)),
  ], []);
  useEffect(() => () => { for (const m of [cab, doors]) { m.uniforms.uMap.value.dispose(); m.dispose(); } }, [cab, doors]);
  const local = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ camera }, dt) => {
    if (gone.current) return;
    const ride = document.documentElement.dataset.ride;
    if (ride === "") return; // not there yet
    since.current += Math.min(dt, 0.05);
    const x = parted(since.current) * DOORWAY;
    left.current.position.x = -x;
    right.current.position.x = x;
    // skipped, or left behind
    if (ride === "skip" || root.current.worldToLocal(local.copy(camera.position)).z < -0.35) {
      gone.current = true;
      root.current.visible = false;
      for (const m of [cab, doors]) m.uniforms.uMap.value.dispose();
    }
  });
  return (
    <group ref={root} position={[at.x, 0, at.z]} rotation-y={YAW}>
      {walls.map((g, i) => <mesh key={i} geometry={g} material={cab} raycast={NONE} userData={PASSING} />)}
      <mesh ref={left} geometry={leaves[0]} material={doors} raycast={NONE} userData={PASSING} />
      <mesh ref={right} geometry={leaves[1]} material={doors} raycast={NONE} userData={PASSING} />
      {/* the dial's needle, at the top floor */}
      <group position={[0, 2.499, 0.04]} rotation-z={(-79 * Math.PI) / 180}>
        <mesh position-y={0.133} raycast={NONE} userData={PASSING}><planeGeometry args={[0.0096, 0.267]} /><meshBasicMaterial color="#8d1f1a" /></mesh>
      </group>
    </group>
  );
}
