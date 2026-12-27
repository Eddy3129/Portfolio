// Surfaces that have been handled, for what is seen from close up (the typist's hands, the typewriter, the desk top):
// scanned fingerprints and procedural scratches and grain in the roughness, a little unevenness in the surface, light
// that goes into soft parts and comes out again, and a real room (an HDRI) to reflect.
import * as THREE from "three";
import { HDRLoader } from "three/examples/jsm/loaders/HDRLoader.js";
import { NO_PANELS, picture } from "./lit";

// where the desk lamp is and what it gives, for the light that goes through things: written each frame in view space
export const LAMP = { uLampAt: { value: new THREE.Vector3() }, uLampLight: { value: new THREE.Color() } };
let prints = null;
const dressed = new Set();

const NOISE = `
uniform sampler2D uPrints;
varying vec3 vPlace, vFacing;
float wHash( vec3 p ) { p = fract( p * 0.3183099 + 0.1 ); p *= 17.0; return fract( p.x * p.y * p.z * ( p.x + p.y + p.z ) ); }
float wNoise( vec3 x ) {
  vec3 i = floor( x ), f = fract( x ); f = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( mix( wHash( i ), wHash( i + vec3( 1, 0, 0 ) ), f.x ), mix( wHash( i + vec3( 0, 1, 0 ) ), wHash( i + vec3( 1, 1, 0 ) ), f.x ), f.y ),
              mix( mix( wHash( i + vec3( 0, 0, 1 ) ), wHash( i + vec3( 1, 0, 1 ) ), f.x ), mix( wHash( i + vec3( 0, 1, 1 ) ), wHash( i + vec3( 1, 1, 1 ) ), f.x ), f.y ), f.z );
}
float wCloud( vec3 p ) { return 0.55 * wNoise( p ) + 0.3 * wNoise( p * 2.1 + 7.0 ) + 0.15 * wNoise( p * 4.3 + 3.0 ); }`;

// (Pages that only name the works load this on the server too, where there is nothing to load a picture with.)
// `prints`, `scratch`, `grain`: how much of each goes into the roughness. `size`: metres one tile of the fingerprint
// scan covers. `grime`: dirt in the low places. `bump`: the surface's unevenness. `through`: the colour of the light
// that comes through soft or thin parts ([r, g, b], each up to about 1), or null for solid ones. `glint`: how much of the lamps' own shine is kept
export function worn(m, { print = 0.5, scratch = 0.25, grain = 0.12, size = 0.09, grime = 0.15, bump = 0.25, through = null, env = 0.35, glint = 1 } = {}) {
  if (typeof document !== "undefined") prints ??= picture("/textures/prints.webp", { colour: false, repeat: [1, 1] });
  const f = (v) => v.toFixed(4);
  m.onBeforeCompile = (s) => {
    s.uniforms.uPrints = { value: prints };
    if (through) Object.assign(s.uniforms, LAMP);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vPlace, vFacing;").replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
      vPlace = position; vFacing = normal;
      #ifdef USE_INSTANCING
        vPlace += float( gl_InstanceID ) * vec3( 0.37, 0.21, 0.13 ); // each its own marks
      #endif`
    );
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>\n${through ? "uniform vec3 uLampAt, uLampLight;" : ""}${NOISE}`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        float wSpan = length( fwidth( vPlace ) ); // the pixel's size on the surface: what is finer than it is left out
        float wLow = wCloud( vPlace * 38.0 );
        diffuseColor.rgb *= 1.0 - ${f(grime)} * smoothstep( 0.45, 0.8, wLow );`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
        vec3 wN = abs( normalize( vFacing ) ); wN = pow( wN, vec3( 4.0 ) ); wN /= wN.x + wN.y + wN.z;
        vec3 wP = vPlace / ${f(size)};
        float wPrint = texture2D( uPrints, wP.yz ).g * wN.x + texture2D( uPrints, wP.xz ).g * wN.y + texture2D( uPrints, wP.xy ).g * wN.z;
        vec2 wF = wN.y > 0.5 ? vPlace.xz : wN.x > 0.5 ? vPlace.zy : vPlace.xy;
        float wLine = 0.0;
        for ( int i = 0; i < 3; i ++ ) {
          float a = float( i ) * 1.9 + 0.4; vec2 q = mat2( cos( a ), sin( a ), - sin( a ), cos( a ) ) * wF;
          wLine += smoothstep( 0.9, 0.99, wNoise( vec3( q.x * 1900.0, q.y * 38.0, float( i ) * 9.0 ) ) ) * smoothstep( 0.45, 0.7, wNoise( vec3( q * 60.0, 4.0 + float( i ) ) ) );
        }
        wLine *= 1.0 - smoothstep( 0.0003, 0.0011, wSpan );
        roughnessFactor = clamp( roughnessFactor + wPrint * ${f(print)} + wLine * ${f(scratch)} + ( wLow - 0.5 ) * 2.0 * ${f(grain)}, 0.05, 1.0 );`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        {
          float h = ( wLow * 0.6 + wNoise( vPlace * 900.0 ) * 0.12 * ( 1.0 - smoothstep( 0.0004, 0.0012, wSpan ) ) ) * 0.001 * ${f(bump)};
          vec3 dx = dFdx( - vViewPosition ), dy = dFdy( - vViewPosition ), rx = cross( dy, normal ), ry = cross( normal, dx );
          float det = dot( dx, rx );
          normal = normalize( abs( det ) * normal - sign( det ) * ( dFdx( h ) * rx + dFdy( h ) * ry ) );
        }`);
    s.fragmentShader = s.fragmentShader.replace("#include <lights_fragment_begin>", `${NO_PANELS}\nreflectedLight.directSpecular *= ${f(glint)};`);
    if (through) s.fragmentShader = s.fragmentShader.replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
        {
          // light that enters and leaves elsewhere: it bleeds past the edge of the lit side, reddened by the way it came,
          // and glows through where the lamp is behind (after Barré-Brisebois and Bouchard, 2011)
          vec3 L = uLampAt + vViewPosition; float d2 = max( dot( L, L ), 0.004 ); L = normalize( L );
          vec3 Vw = normalize( vViewPosition ), lamp = uLampLight / d2;
          float nl = dot( normal, L ), bleed = saturate( ( nl + 0.55 ) / 1.55 ) - saturate( nl );
          float thin = pow( 1.0 - saturate( dot( normal, Vw ) ), 1.5 ) * 0.75 + 0.25;
          float glow = pow( saturate( dot( Vw, - normalize( L + normal * 0.4 ) ) ), 3.0 ) * thin;
          vec3 inside = vec3( ${through.map(f).join(", ")} );
          reflectedLight.directDiffuse += diffuseColor.rgb * inside * lamp * ( bleed * 0.35 + glow * 0.9 );
        }`);
  };
  m.customProgramCacheKey = () => `worn ${[print, scratch, grain, size, grime, bump, through, glint]}`;
  return reflects(m, env);
}

// ---- a real room to reflect: Poly Haven's Photo Studio Loft Hall, photographed in high dynamic range ----
// It lights the whole building faintly (scene.environment, set by the rig's `airOf` for the room you are in), and the
// polished things that are seen up close carry it themselves, at their own strength
let asked = false, room = null;
const TURN = 2.2; // its windows to the lamp's side
const show = (m) => {
  m.envMap = room;
  m.envMapIntensity = m.userData.env;
  m.envMapRotation.y = TURN;
  m.needsUpdate = true;
};
export function reflects(m, env) {
  m.userData.env = env;
  dressed.add(m);
  if (room) show(m);
  return m;
}
// settled once it is up, or could not be had
let lit;
export const roomLit = new Promise((done) => { lit = done; });
export function openRoom(gl, scene) {
  if (asked) return;
  asked = true;
  new HDRLoader().load("/light/loft.hdr", (hdr) => {
    const pmrem = new THREE.PMREMGenerator(gl);
    room = pmrem.fromEquirectangular(hdr).texture;
    hdr.dispose();
    pmrem.dispose();
    scene.environmentRotation.y = TURN;
    dressed.forEach(show);
    lit();
  }, undefined, lit);
}
// how much of it each room lets in: the museum and the study are lamplit, the cinema is dark
export const AIR = { museum: 0.25, studio: 0.3, desk: 0.22, cinema: 0.04, lobby: 0.15 };
