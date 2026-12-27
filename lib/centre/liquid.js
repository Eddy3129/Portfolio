// Tea and water at the size of a teacup: a poured stream, a surface standing in a vessel, the drops thrown up where one
// meets the other, and steam. Shapes come from how liquid falls, not from a simulation: at this size a stream is
// smooth, and its look is nearly all in what it refracts and reflects.
import * as THREE from "three";
import { reflects } from "./worn";

const NOISE = `
float lHash( vec2 p ) { p = fract( p * vec2( 123.34, 456.21 ) ); p += dot( p, p + 45.32 ); return fract( p.x * p.y ); }
float lNoise( vec2 p ) { vec2 i = floor( p ), f = fract( p ); f = f * f * ( 3.0 - 2.0 * f );
  return mix( mix( lHash( i ), lHash( i + vec2( 1, 0 ) ), f.x ), mix( lHash( i + vec2( 0, 1 ) ), lHash( i + vec2( 1, 1 ) ), f.x ), f.y ); }
float lCloud( vec2 p ) { return 0.5 * lNoise( p ) + 0.28 * lNoise( p * 2.03 + 3.1 ) + 0.14 * lNoise( p * 4.1 + 7.7 ) + 0.08 * lNoise( p * 8.3 + 1.3 ); }`;

// ---- the stream: a clear body (it refracts the room behind it), falling from `uFrom` to `uTo` ----
// It leaves level with the spout and falls faster and faster, so it draws thinner on the way down (the same water goes
// by, quicker); it leaves a round lip as a flattened, slowly turning rope; and it begins to bead before it lands.
// `uHead` and `uTail` are how far down its front and its end have got, as a pour starts and stops.
const FLOW = `
uniform vec3 uFrom, uTo; uniform float uR, uHead, uTail, uTime;
vec3 flowAt( float s ) { return vec3( mix( uFrom.x, uTo.x, s ), mix( uFrom.y, uTo.y, 0.3 * s + 0.7 * s * s ), mix( uFrom.z, uTo.z, s ) ); }
float flowR( float s, float a ) {
  float thin = inversesqrt( ( 0.3 + 1.4 * s ) / 0.3 );
  float bead = 1.0 + s * s * ( 0.16 * sin( s * 34.0 - uTime * 41.0 ) + 0.09 * sin( s * 57.0 - uTime * 63.0 + 1.7 ) );
  float rope = 1.0 + 0.3 * exp( - s * 2.6 ) * cos( 2.0 * ( a - s * 5.0 - sin( uTime * 3.0 ) * 0.25 ) );
  float ends = smoothstep( 0.0, 0.07, uHead - s + step( 0.999, uHead ) ) * smoothstep( - 0.001, 0.09, s - uTail + step( uTail, 0.001 ) );
  return uR * thin * bead * rope * ends * ( 1.0 + 0.8 * smoothstep( 0.94, 1.0, s ) );
}`;
export function streamGeometry() {
  const along = 56, round = 18, pos = [], index = [];
  for (let i = 0; i <= along; i++) for (let j = 0; j <= round; j++) pos.push(j / round, i / along, 0);
  for (let i = 0; i < along; i++) for (let j = 0; j < round; j++) {
    const a = i * (round + 1) + j, b = a + round + 1;
    index.push(a, a + 1, b, b, a + 1, b + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(new Array(pos.length).fill(0).map((_, i) => +(i % 3 === 0)), 3));
  g.setIndex(index);
  return g;
}
export function streamMaterial() {
  const m = new THREE.MeshPhysicalMaterial({ transmission: 1, ior: 1.33, thickness: 0.006, roughness: 0.03, attenuationDistance: 1 });
  const u = { uFrom: { value: new THREE.Vector3() }, uTo: { value: new THREE.Vector3() }, uR: { value: 0.005 }, uHead: { value: 1 }, uTail: { value: 0 }, uTime: { value: 0 } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace("#include <common>", `#include <common>\n${FLOW}`)
      .replace("#include <beginnormal_vertex>", `
        float fA = position.x * 6.2831853, fS = mix( uTail, uHead, position.y );
        float fRad = flowR( fS, fA ), fNext = flowR( fS + 0.01, fA ), fDrop = max( 1e-4, uFrom.y - uTo.y ) * ( 0.3 + 1.4 * fS ) * 0.01;
        vec3 objectNormal = normalize( vec3( cos( fA ), ( fNext - fRad ) / fDrop, sin( fA ) ) );`)
      .replace("#include <begin_vertex>", "vec3 transformed = flowAt( fS ) + vec3( cos( fA ), 0.0, sin( fA ) ) * fRad;");
  };
  m.customProgramCacheKey = () => "stream";
  m.userData.u = u;
  return reflects(m, 1.6);
}
// set a stream going from its state now: `on` while the vessel is tipped far enough. The front falls, the end follows
export function flow(mesh, st, on, dt, from, to, r, time) {
  const fall = Math.max(0.09, 0.42 * Math.sqrt(Math.max(0.001, from.y - to.y))); // seconds to fall that far, at the set's size
  if (on) {
    if (st.tail > 0) st.head = st.tail = 0;
    st.head = Math.min(1, st.head + dt / fall);
  } else if (st.head > 0) {
    st.tail += dt / fall;
    st.head = Math.min(1, st.head + dt / fall);
    if (st.tail >= 1) st.head = st.tail = 0;
  }
  mesh.visible = st.head > 0;
  if (!mesh.visible) return 0;
  const u = mesh.material.userData.u;
  // cut off, it falls from where it left; the vessel has moved on
  if (on) u.uFrom.value.copy(from), u.uTo.value.copy(to), (u.uR.value = r);
  u.uHead.value = st.head;
  u.uTail.value = st.tail;
  u.uTime.value = time;
  return st.head >= 1 ? 1 : 0; // landing
}

// ---- a surface: drawn on a disc of radius 1, over pale porcelain ----
// The deeper it is the more its colour shows (thin at the wall, full in the middle); it climbs a little where it meets
// the wall; rings run out from where a stream lands. `deep`: how quickly the colour comes on
export function surfaceMaterial(color, deep = 2.2, bed = "#c9c0b0") {
  const m = new THREE.MeshStandardMaterial({ color, roughness: 0.035 });
  const u = { uTime: { value: 0 }, uStir: { value: 0 }, uHit: { value: new THREE.Vector2() }, uDeep: { value: deep }, uBed: { value: new THREE.Color(bed) } };
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec2 vDisc; varying vec3 vAcross, vUpward;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvDisc = position.xy; vAcross = normalize( normalMatrix * vec3( 1, 0, 0 ) ); vUpward = normalize( normalMatrix * vec3( 0, 1, 0 ) );");
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>
        uniform float uTime, uStir, uDeep; uniform vec2 uHit; uniform vec3 uBed; varying vec2 vDisc; varying vec3 vAcross, vUpward;${NOISE}
        float lHeight( vec2 p ) {
          float d = length( p - uHit );
          return uStir * ( sin( d * 30.0 - uTime * 26.0 ) * exp( - d * 2.4 ) * 0.02 + sin( d * 17.0 - uTime * 15.0 ) * 0.008 + ( lNoise( p * 9.0 + uTime * 3.0 ) - 0.5 ) * 0.025 ) + ( lNoise( p * 2.2 + uTime * 0.35 ) - 0.5 ) * 0.012;
        }`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        float lR = length( vDisc ), lH = lHeight( vDisc );
        float lDepth = ( 1.0 - lR * lR ) * 0.85 + 0.15;
        // light gathered by the bent surface onto the bed: the bright threads in a cup of tea
        vec2 lQ = vDisc * 4.0 + vec2( lNoise( vDisc * 3.0 + uTime * 0.3 ), lNoise( vDisc * 3.0 - uTime * 0.27 + 4.0 ) ) * 1.6;
        float lNet = 1.0 + pow( saturate( 1.0 - abs( lNoise( lQ + uTime * 0.12 ) * 2.0 - 1.0 ) ), 7.0 ) * ( 0.05 + 0.4 * uStir ) + lH * 4.0;
        diffuseColor.rgb = mix( uBed, diffuseColor.rgb, 1.0 - exp( - lDepth * uDeep ) ) * lNet * mix( 1.0, 0.8, smoothstep( 0.9, 1.0, lR ) );`)
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        {
          vec2 e = vec2( 0.012, 0.0 ), slope = vec2( lHeight( vDisc + e.xy ) - lH, lHeight( vDisc + e.yx ) - lH ) / e.x;
          slope += normalize( vDisc + 1e-5 ) * smoothstep( 0.9, 1.0, lR ) * 0.9; // the meniscus
          normal = normalize( normal - vAcross * slope.x - vUpward * slope.y );
        }`);
  };
  m.customProgramCacheKey = () => "standing liquid";
  m.userData.u = u;
  return reflects(m, 0.45);
}
export function stand(mesh, dt, time, stirred, hx = 0, hy = 0) {
  const u = mesh.material.userData.u;
  u.uTime.value = time;
  u.uStir.value += (stirred - u.uStir.value) * (1 - Math.exp(-dt / (stirred > u.uStir.value ? 0.06 : 0.5)));
  if (stirred) u.uHit.value.set(hx, hy);
}

// ---- drops thrown up where a stream lands ----
export function spray(n = 18) {
  const seed = new Float32Array(n * 3), g = new THREE.BufferGeometry();
  for (let i = 0; i < n * 3; i++) seed[i] = (Math.sin(i * 91.7 + 4.1) * 43758.5453) % 1;
  g.setAttribute("position", new THREE.BufferAttribute(seed.map(Math.abs), 3));
  const m = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uOn: { value: 0 }, uSize: { value: 1 }, uColour: { value: new THREE.Color() } },
    vertexShader: `uniform float uTime, uOn, uSize; varying float vA;
      void main() {
        float life = fract( uTime * ( 1.9 + position.y ) + position.x ), a = ( position.z + floor( uTime * ( 1.9 + position.y ) + position.x ) * 0.37 ) * 6.2831853;
        vec3 p = vec3( cos( a ), 0.0, sin( a ) ) * life * ( 0.007 + 0.013 * position.y );
        p.y = life * ( 0.045 + 0.05 * position.x ) - life * life * 0.085;
        vA = uOn * step( position.x, 0.9 ) * smoothstep( 1.0, 0.8, life );
        vec4 eye = modelViewMatrix * vec4( p, 1.0 );
        gl_Position = projectionMatrix * eye;
        gl_PointSize = uSize * ( 0.5 + position.y ) / - eye.z * vA;
      }`,
    fragmentShader: `uniform vec3 uColour; varying float vA;
      void main() { // a bead: dark at its edge, a point of light above, the light it gathers below
        vec2 q = gl_PointCoord * 2.0 - 1.0; float d = dot( q, q ); if ( d > 1.0 || vA < 0.02 ) discard;
        float spark = smoothstep( 0.25, 0.0, length( q - vec2( - 0.3, - 0.4 ) ) ), pool = smoothstep( 0.8, 0.0, length( q - vec2( 0.2, 0.5 ) ) );
        gl_FragColor = vec4( uColour * ( 0.12 + 0.35 * pool ) + spark * 0.9, ( 0.25 + 0.5 * d * d + spark ) * 0.8 );
      }`,
    transparent: true,
    depthWrite: false,
  });
  return { geometry: g, material: m };
}

// ---- steam: a wisp on a sheet that turns to face the eye; torn by noise as it climbs and spreads ----
export function steamMaterial(seed) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uOn: { value: 0 }, uSeed: { value: seed * 13.7 }, uLight: { value: new THREE.Color("#d8c8b0") } },
    vertexShader: `varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 at = modelMatrix[ 3 ].xyz, side = normalize( vec3( viewMatrix[ 0 ][ 0 ], 0.0, viewMatrix[ 2 ][ 0 ] ) );
        vec3 p = at + side * position.x * length( modelMatrix[ 0 ].xyz ) + vec3( 0.0, ( position.y + 0.5 ) * length( modelMatrix[ 1 ].xyz ), 0.0 );
        gl_Position = projectionMatrix * viewMatrix * vec4( p, 1.0 );
      }`,
    fragmentShader: `uniform float uTime, uOn, uSeed; uniform vec3 uLight; varying vec2 vUv;${NOISE}
      void main() {
        float y = vUv.y, x = ( vUv.x - 0.5 ) * 2.0, t = uTime * 0.42;
        float bend = ( lNoise( vec2( y * 1.7 - t * 1.1, uSeed ) ) - 0.5 ) * 1.3 * y + ( lNoise( vec2( y * 5.0 - t * 2.3, uSeed + 9.0 ) ) - 0.5 ) * 0.3 * y;
        float wide = mix( 0.13, 0.62, pow( max( y, 0.0 ), 0.8 ) ), q = ( x - bend ) / wide, body = exp( - q * q * 2.2 );
        vec2 w = vec2( q * 0.9, y * 2.6 - t * 1.9 ); w += ( vec2( lCloud( w * 1.4 + uSeed ), lCloud( w * 1.4 + uSeed + 5.2 ) ) - 0.5 ) * 1.1;
        float torn = smoothstep( 0.34, 0.78, lCloud( w * 1.7 + uSeed ) );
        float a = body * torn * smoothstep( 0.0, 0.1, y ) * pow( max( 1.0 - y, 0.0 ), 1.3 ) /* a pixel past the sheet's edge would be no number, and the bloom would black out the view with it */ * uOn * 0.62;
        gl_FragColor = vec4( uLight, a );
      }`,
    transparent: true,
    depthWrite: false,
  });
}
