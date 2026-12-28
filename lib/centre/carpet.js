// Woven carpet: the picture gives the colours, and this the wool. Tufts that catch the light one by one from close to
// (scripts/make-pile.py) and in clumps from further off, patches where the pile has been brushed the other way, and the
// soft light along the tips when it is seen from low down. `w`, `d`: the carpet's size in metres, on its picture's uv;
// it lies flat, u to the east.
import * as THREE from "three";
import { picture } from "./lit";

const TILE = 0.5; // metres the pile's tile covers
let pile = null;
export function carpet(map, w, d) {
  pile ??= picture("/textures/pile.webp", { colour: false, repeat: [1, 1] });
  const m = new THREE.MeshStandardMaterial({ map, roughness: 1 }), size = new THREE.Vector2(w / map.repeat.x, d / map.repeat.y);
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uPile: { value: pile }, uSize: { value: size } });
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>
        uniform sampler2D uPile; uniform vec2 uSize;
        float cHash( vec2 p ) { p = fract( p * vec2( 0.3183, 0.3679 ) + 0.1 ); p += dot( p, p.yx + 19.19 ); return fract( p.x * p.y * 95.4337 ); }
        float cNoise( vec2 x ) { vec2 i = floor( x ), f = fract( x ); f = f * f * ( 3.0 - 2.0 * f );
          return mix( mix( cHash( i ), cHash( i + vec2( 1, 0 ) ), f.x ), mix( cHash( i + vec2( 0, 1 ) ), cHash( i + vec2( 1, 1 ) ), f.x ), f.y ); }`)
      .replace("#include <map_fragment>", `#include <map_fragment>
        vec2 cAt = vMapUv * uSize, cTo = cAt / ${TILE.toFixed(3)};
        float cH = texture2D( uPile, cTo ).g, cClump = texture2D( uPile, cAt.yx / 1.9 + 0.37 ).g;
        float cNap = smoothstep( 0.3, 0.7, 0.65 * cNoise( cAt * vec2( 1.5, 2.3 ) ) + 0.35 * cNoise( cAt * vec2( 5.1, 3.7 ) + 7.0 ) );
        diffuseColor.rgb *= ( 0.2 + 1.42 * cH ) * ( 0.64 + 0.63 * cClump ) * ( 0.9 + 0.2 * cNap );`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        {
          float e = 1.0 / 256.0;
          vec2 g = vec2( texture2D( uPile, cTo + vec2( e, 0.0 ) ).g, texture2D( uPile, cTo + vec2( 0.0, e ) ).g ) - cH;
          normal = normalize( ( viewMatrix * vec4( - g.x * 4.0 + ( cNap - 0.5 ) * 0.22, 1.0, g.y * 4.0, 0.0 ) ).xyz );
        }`)
      .replace("#include <lights_fragment_end>", `#include <lights_fragment_end>
        {
          float low = 1.0 - saturate( dot( normalize( ( viewMatrix * vec4( 0.0, 1.0, 0.0, 0.0 ) ).xyz ), normalize( vViewPosition ) ) );
          float tips = 1.0 + 1.1 * low * low * low;
          reflectedLight.directDiffuse *= tips; reflectedLight.indirectDiffuse *= tips;
        }`);
  };
  m.customProgramCacheKey = () => "carpet";
  return m;
}
