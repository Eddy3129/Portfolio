"use client";

// The dark the page's words stand on: behind the nav along the top, under whatever is said along the foot, and down the
// lobby's left. Drawn into the picture with the other effects, not laid over it in CSS: every see-through layer over a
// canvas this size has to be blended again each frame, and in Firefox these few took a third of the frame rate.
// The page still says how tall and how strong: it is read off the same elements, whose own backgrounds are off
// (globals.css) for as long as this stands in for them (.centre-canvas[data-scrim]).
import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { Effect } from "postprocessing";
import * as THREE from "three";

const FOOT = ".talk, .tour, .hall-prompt, .hall-bar, .studio-hint, .studio-bar, .desk-line";
class ScrimEffect extends Effect {
  constructor() {
    super("Scrim", /* glsl */ `
      uniform vec2 head, foot; // how much of the height, and how dark
      uniform float side;
      float ramp(float t, float a, float b) { return t < 0.5 ? a * t * 2.0 : mix(a, b, t * 2.0 - 1.0); }
      void mainImage(const in vec4 c, const in vec2 uv, out vec4 o) {
        float k = 1.0 - head.y * ramp(clamp((uv.y - 1.0 + head.x) / max(head.x, 1e-3), 0.0, 1.0), 0.76, 0.88);
        k *= 1.0 - foot.y * ramp(clamp((foot.x - uv.y) / max(foot.x, 1e-3), 0.0, 1.0), 0.64, 0.92);
        k *= 1.0 - side * (uv.x < 0.3 ? mix(0.86, 0.55, uv.x / 0.3) : mix(0.55, 0.0, clamp((uv.x - 0.3) / 0.28, 0.0, 1.0)));
        o = vec4(k > 0.999 ? c.rgb : min(c.rgb, 1.0) * pow(k, 2.2), c.a);
      }`, { uniforms: new Map([["head", new THREE.Uniform(new THREE.Vector2(0.1, 0))], ["foot", new THREE.Uniform(new THREE.Vector2(0.1, 0))], ["side", new THREE.Uniform(0)]]) });
  }
}
export default function Scrim({ on }) {
  const effect = useMemo(() => new ScrimEffect(), []), to = useRef({ head: [0.1, 0], foot: [0.1, 0], side: 0, since: 1 });
  useFrame((_, dt) => {
    const t = to.current, u = effect.uniforms;
    if ((t.since += dt) > 0.12) {
      t.since = 0;
      const riding = document.documentElement.hasAttribute("data-ride"); // no words yet: still in the lift
      const of = (el) => { const r = el?.getBoundingClientRect(); return r?.height && on && !riding && !scrollY ? [r.height / innerHeight, +getComputedStyle(el).opacity] : null; };
      const head = of(document.querySelector(".nav")), lobby = on && !scrollY && innerWidth > 900 && document.querySelector(".lobby");
      const foot = lobby ? [0.32, 1] : [...document.querySelectorAll(FOOT)].map(of).reduce((a, b) => (b && b[0] * b[1] > (a ? a[0] * a[1] : 0) ? b : a), null); // the tallest that shows
      // one that has gone fades where it was
      t.head = head ?? [t.head[0], 0];
      t.foot = foot ?? [t.foot[0], 0];
      t.side = lobby ? +getComputedStyle(lobby).opacity : 0;
    }
    const k = 1 - Math.exp(-dt / 0.14), near = (a, b) => (Math.abs(b - a) < 0.002 ? b : a + (b - a) * k);
    for (const n of ["head", "foot"]) { const v = u.get(n).value; v.set(v.y < 0.01 ? t[n][0] : near(v.x, t[n][0]), near(v.y, t[n][1])); }
    u.get("side").value = near(u.get("side").value, t.side);
  });
  return <primitive object={effect} dispose={null} />;
}
