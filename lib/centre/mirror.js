// A flat reflection for a level surface: the things on one layer, drawn upside down from below it, blurred and laid
// over the surface's own light. Shared by the museum's floor and the writing table's top.
import * as THREE from "three";

export const layerOf = (n) => {
  const l = new THREE.Layers();
  l.enable(n);
  return l;
};

// Give a material a mirror. `blur`: how far the reflection spreads, in screen widths, and `soft` the mip it is read at.
// `face` and `graze`: how much is seen looking straight down, and along it. Rough places reflect less.
export function mirrored(m, { layer, width = 1024, blur, soft, face, graze }) {
  const target = new THREE.WebGLRenderTarget(width, width / 2, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const uniforms = { uMirror: { value: target.texture }, uMirrorAt: { value: new THREE.Matrix4() }, uShine: { value: 0 } };
  const before = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = (s, gl) => {
    before.call(m, s, gl);
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nuniform mat4 uMirrorAt;\nvarying vec4 vMirror;")
      .replace("#include <project_vertex>", "#include <project_vertex>\nvMirror = uMirrorAt * modelMatrix * vec4( transformed, 1.0 );");
    const f = (v) => v.toFixed(5);
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform sampler2D uMirror;\nuniform float uShine;\nvarying vec4 vMirror;")
      .replace("#include <opaque_fragment>", `
        vec2 mAt = vMirror.xy / vMirror.w + normal.xz * 0.012;
        vec3 mirror = vec3( 0.0 );
        for ( int i = 0; i < 8; i ++ ) {
          float a = float( i ) * 2.4, r = sqrt( ( float( i ) + 0.5 ) / 8.0 ) * ${f(blur)};
          mirror += textureLod( uMirror, mAt + vec2( cos( a ), sin( a ) * 2.4 ) * r, ${f(soft)} ).rgb;
        }
        float low = pow( 1.0 - saturate( dot( normalize( vNormal ), normalize( vViewPosition ) ) ), 3.0 );
        outgoingLight += mirror / 8.0 * uShine * mix( ${f(face)}, ${f(graze)}, low ) * ( 1.25 - roughnessFactor );
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `${key} mirror ${blur} ${soft} ${face} ${graze}`;
  m.userData.mirror = { target, uniforms, layer };
  return m;
}

const cam = new THREE.PerspectiveCamera(), eye = new THREE.Vector3(), dir = new THREE.Vector3(), up = new THREE.Vector3();
const HALF = new THREE.Matrix4().set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1);
const lamps = new WeakSet();
// draw it, as seen from the camera's place mirrored in the height y. `shine` 0 puts it out, and costs nothing
export function drawMirror(gl, scene, camera, { target, uniforms, layer }, y, shine = 1) {
  uniforms.uShine.value = shine;
  if (!shine || !scene.userData.up) return; // nor before there is anything to see
  // lamps light only the layers they are on; without them the reflection would be another set of shaders
  if (!lamps.has(scene)) {
    lamps.add(scene);
    scene.traverse((o) => { if (o.isLight) for (const n of [1, 2, 3]) o.layers.enable(n); });
  }
  eye.setFromMatrixPosition(camera.matrixWorld);
  camera.getWorldDirection(dir);
  up.set(0, 1, 0).transformDirection(camera.matrixWorld);
  cam.position.set(eye.x, 2 * y - eye.y, eye.z);
  cam.up.set(-up.x, up.y, -up.z);
  cam.lookAt(eye.x + dir.x, 2 * y - eye.y - dir.y, eye.z + dir.z);
  cam.updateMatrixWorld();
  cam.projectionMatrix.copy(camera.projectionMatrix);
  cam.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
  cam.layers.set(layer);
  uniforms.uMirrorAt.value.copy(HALF).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
  const was = gl.getRenderTarget(), auto = gl.autoClear, bg = scene.background, shadows = gl.shadowMap.autoUpdate;
  scene.background = null;
  gl.autoClear = true;
  gl.shadowMap.autoUpdate = false; // once a frame is enough for the moving shadows
  gl.setRenderTarget(target);
  gl.render(scene, cam);
  gl.setRenderTarget(was);
  gl.autoClear = auto;
  gl.shadowMap.autoUpdate = shadows;
  scene.background = bg;
}
