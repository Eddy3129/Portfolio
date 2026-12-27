// A charcoal fire, small and close: tongues of flame round the coals, crusted embers that breathe, sparks. A photograph
// (an HDRI) can't flicker, so this is drawn from moving noise; what it lights is the stove's own lamp's work.
import * as THREE from "three";

const NOISE = `
float fHash( vec2 p ) { p = fract( p * vec2( 123.34, 456.21 ) ); p += dot( p, p + 45.32 ); return fract( p.x * p.y ); }
float fNoise( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( fHash( i ), fHash( i + vec2( 1, 0 ) ), f.x ), mix( fHash( i + vec2( 0, 1 ) ), fHash( i + vec2( 1, 1 ) ), f.x ), f.y ); }`;

// tongues at these places ([x, y, z, width, height]), all in one mesh, each turned to face the eye
export function flames(places) {
  const n = places.length, corner = [], at = [], size = [], index = [];
  places.forEach(([x, y, z, w, h], i) => {
    for (const [cx, cy] of [[-0.5, 0], [0.5, 0], [0.5, 1], [-0.5, 1]]) corner.push(cx, cy, i / n), at.push(x, y, z), size.push(w, h);
    index.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  });
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(corner, 3));
  geometry.setAttribute("aAt", new THREE.Float32BufferAttribute(at, 3));
  geometry.setAttribute("aSize", new THREE.Float32BufferAttribute(size, 2));
  geometry.setIndex(index);
  const material = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uHeat: { value: 0.5 }, uGust: { value: 0 } },
    vertexShader: `uniform float uHeat, uGust; attribute vec3 aAt; attribute vec2 aSize; varying vec3 vAt;
      void main() {
        vAt = position;
        float k = length( modelMatrix[ 0 ].xyz );
        vec3 side = normalize( vec3( viewMatrix[ 0 ][ 0 ], 0.0, viewMatrix[ 2 ][ 0 ] ) );
        vec3 p = ( modelMatrix * vec4( aAt, 1.0 ) ).xyz + side * position.x * aSize.x * k + vec3( 0.0, position.y * aSize.y * k * ( 0.35 + 0.85 * uHeat + 0.35 * uGust ), - position.y * position.y * aSize.y * k * 0.75 * uGust ); // blown back by the fan, which stands in front (+z)
        gl_Position = projectionMatrix * viewMatrix * vec4( p, 1.0 );
      }`,
    fragmentShader: `uniform float uTime, uHeat; varying vec3 vAt;${NOISE}
      void main() {
        float s = vAt.z * 37.0, y = vAt.y, t = uTime * ( 1.5 + 0.25 * sin( s ) );
        float x = vAt.x * 2.0 + ( fNoise( vec2( y * 2.2 - t * 1.6, s ) ) - 0.5 ) * 1.2 * y + ( fNoise( vec2( y * 6.0 - t * 3.4, s + 4.0 ) ) - 0.5 ) * 0.35 * y;
        float leap = 0.55 + 0.45 * fNoise( vec2( t * 0.9, s + 8.0 ) );
        float wide = 0.62 * sqrt( max( 0.0, 1.0 - y / leap ) ) * smoothstep( -0.05, 0.22, y );
        float torn = fNoise( vec2( x * 3.0 + s, y * 3.6 - t * 2.7 ) ) * 0.6 + fNoise( vec2( x * 7.0, y * 8.0 - t * 4.6 + s ) ) * 0.4;
        float body = smoothstep( 0.0, 0.32, wide - abs( x ) - torn * 0.42 * y );
        vec3 c = mix( vec3( 1.1, 0.2, 0.02 ), vec3( 1.7, 0.72, 0.13 ), smoothstep( 0.15, 0.85, body ) );
        c = mix( vec3( 0.1, 0.18, 0.75 ), c, smoothstep( 0.02, 0.3, y ) ); // charcoal burns blue at the root
        gl_FragColor = vec4( c * body * ( 0.12 + 0.5 * uHeat ) * ( 1.0 - 0.55 * y ), 1.0 );
      }`,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  return { geometry, material };
}

// the coals: ash-grey crust with the heat showing in the cracks, the bright places wandering as it draws
export function coals(m) {
  const uTime = { value: 0 };
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = uTime;
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vCoal;").replace("#include <begin_vertex>", `#include <begin_vertex>
      vCoal = position;
      #ifdef USE_INSTANCING
        vCoal = ( instanceMatrix * vec4( position, 1.0 ) ).xyz;
      #endif`);
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nuniform float uTime; varying vec3 vCoal;${NOISE}`).replace("#include <emissivemap_fragment>", `
      float draw_ = fNoise( vCoal.xz * 70.0 + vCoal.y * 90.0 + uTime * 0.35 ), crack = 1.0 - abs( fNoise( vCoal.xz * 420.0 + vCoal.y * 300.0 ) * 2.0 - 1.0 );
      totalEmissiveRadiance *= mix( vec3( 1.0, 0.45, 0.25 ), vec3( 1.0, 1.05, 1.0 ), draw_ ) * ( 0.12 + 1.9 * draw_ * draw_ + 0.8 * pow( max( crack, 0.0 ), 4.0 ) );
      diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.42, 0.39, 0.36 ), 0.5 * smoothstep( 0.55, 0.3, draw_ ) );`);
  };
  m.customProgramCacheKey = () => "coals";
  m.userData.uTime = uTime;
  return m;
}

export function sparks(n = 16) {
  const seed = new Float32Array(n * 3).map((_, i) => Math.abs((Math.sin(i * 78.2 + 1.7) * 43758.5453) % 1)), geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(seed, 3));
  const material = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uOn: { value: 0 }, uSize: { value: 1 } },
    vertexShader: `uniform float uTime, uOn, uSize; varying float vA;
      void main() {
        float r = 0.35 + position.y * 0.5, k = floor( uTime * r + position.x ), life = fract( uTime * r + position.x ), a = ( position.z + k * 0.618 ) * 6.2831853;
        vec3 p = vec3( cos( a ), 0.0, sin( a ) ) * ( 0.045 + 0.05 * life * position.z ) + vec3( sin( life * 9.0 + a ) * 0.012 * life, life * ( 0.13 + 0.12 * position.y ), cos( life * 7.0 + a ) * 0.01 * life );
        vA = step( fract( position.y * 7.0 + k * 0.37 ), uOn ) * ( 1.0 - life ) * smoothstep( 0.0, 0.05, life );
        vec4 eye = modelViewMatrix * vec4( p, 1.0 );
        gl_Position = projectionMatrix * eye;
        gl_PointSize = max( 1.0, uSize / - eye.z );
      }`,
    fragmentShader: "varying float vA; void main() { float d = length( gl_PointCoord - 0.5 ) * 2.0; gl_FragColor = vec4( vec3( 3.0, 1.2, 0.3 ) * vA * exp( - d * d * 5.0 ), 1.0 ); }",
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  return { geometry, material };
}
