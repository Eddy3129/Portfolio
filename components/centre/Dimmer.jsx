"use client";

// The house lights, seen from the lobby: point at a room and its lamps come up while the others go down a little, as on
// a dimmer. Done to the finished picture, where each pixel's depth says which room it stands in, so walls, furniture and
// light baked long ago all answer together and the light stops at the walls. Costs nothing while no room is pointed at.
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Effect, EffectAttribute } from "postprocessing";
import * as THREE from "three";
import { ROOMS } from "@/lib/centre/world";
import { getCentre } from "@/lib/centre/store";

const KEYS = Object.keys(ROOMS), f = (n) => n.toFixed(2);
class DimmerEffect extends Effect {
  constructor() {
    super("Dimmer", /* glsl */ `
      uniform mat4 toWorld;
      uniform vec4 level; // each room: 1 up, 0 as it is, -1 down
      uniform float on;
      void mainImage(const in vec4 c, const in vec2 uv, out vec4 o) {
        o = c;
        if (on < 0.5) return;
        float d = readDepth(uv);
        if (d > 0.9999) return;
        vec4 h = toWorld * vec4(vec3(uv, d) * 2.0 - 1.0, 1.0);
        vec3 p = h.xyz / h.w;
        if (abs(p.x) > 22.4 || p.z < -34.4 || p.z > ${f(ROOMS.desk.z1 + 0.4)}) return;
        // the four rooms meet at two lines, x = 0 and z = -12
        float e = smoothstep(-0.12, 0.12, p.x), s = smoothstep(-12.12, -11.88, p.z);
        vec2 off = p.xz - vec2(p.x > 0.0 ? 11.0 : -11.0, p.z > -12.0 ? ${f((ROOMS.desk.z0 + ROOMS.desk.z1) / 2)} : -23.0);
        float l = mix(mix(level.x, level.y, e), mix(level.z, level.w, e), s); // in the order of ROOMS
        float up = max(l, 0.0) * (0.45 + 0.75 / (1.0 + dot(off, off) / 70.0)), down = max(-l, 0.0);
        float y = dot(c.rgb, vec3(0.2126, 0.7152, 0.0722));
        // what is bright already hardly gains, so lamps and lit walls keep their detail; a lamp turned down goes warmer
        o.rgb = c.rgb * (1.0 + up * vec3(1.06, 1.0, 0.88) / (1.0 + 3.0 * y)) * mix(vec3(1.0), vec3(0.56, 0.5, 0.43), down);
      }`, {
      attributes: EffectAttribute.DEPTH,
      uniforms: new Map([["toWorld", new THREE.Uniform(new THREE.Matrix4())], ["level", new THREE.Uniform(new THREE.Vector4())], ["on", new THREE.Uniform(0)]]),
    });
  }
}

const RATE = 5.5; // how quickly the lamps follow, per second
export default function Dimmer() {
  const effect = useMemo(() => new DimmerEffect(), []), speed = useRef([0, 0, 0, 0]);
  useFrame(({ camera }, dt) => {
    const { here, hoverRoom } = getCentre(), u = effect.uniforms, level = u.get("level").value, lit = here ? null : hoverRoom;
    let most = 0;
    KEYS.forEach((k, i) => {
      // a critically damped spring: it gathers and settles, with no jerk when the pointer changes its mind
      const to = lit ? (k === lit ? 1 : -1) : 0, x = level.getComponent(i) - to, v = speed.current[i], e = Math.exp(-RATE * dt), j = (v + RATE * x) * dt;
      level.setComponent(i, to + (x + j) * e);
      speed.current[i] = (v - RATE * j) * e;
      most = Math.max(most, Math.abs(level.getComponent(i)));
    });
    u.get("on").value = most > 0.002 ? 1 : 0;
    if (most > 0.002) u.get("toWorld").value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
  });
  return <primitive object={effect} dispose={null} />;
}
