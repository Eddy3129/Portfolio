import * as THREE from "three";

// a phone gives a page a fraction of the memory a desk does, and closes the ones that ask for more
const PHONE = typeof matchMedia !== "undefined" && matchMedia("(pointer: coarse)").matches && Math.min(screen.width, screen.height) < 820;

// A picture is held twice: by the page, and by the graphics card, which is the one that is seen. Those that will never be
// drawn on again are marked with `finish`, and once the building has been drawn the page lets go of its copies (letGo).
// One that is cloned is kept, as a clone may be made again. Small ones aren't worth it
const finished = new Set();
export function finish(t) {
  const { width: w, height: h } = t.image ?? {};
  if (!(w * h >= 2 ** 18)) return t;
  finished.add(t);
  t.clone = () => { finished.delete(t); return THREE.Texture.prototype.clone.call(t); };
  return t;
}
export function letGo(gl) {
  for (const t of finished) {
    const was = t.image;
    if (gl.properties.get(t).__version !== t.version) continue; // not on the card yet
    t.source.data = { width: was.width, height: was.height };
    was.close?.();
  }
  finished.clear();
}

// three.js works out every lamp in the scene for every pixel, reached by it or not, and the building has nineteen in
// four rooms. Here a lamp that adds nothing at a point (out of reach, outside its cone, turned off) is passed over.
// Changed once, in three's own shader source, before any material is compiled.
const LAMPS = "lights_fragment_begin";
if (!THREE.ShaderChunk[LAMPS].includes("/* passed over */")) {
  THREE.ShaderChunk[LAMPS] = THREE.ShaderChunk[LAMPS]
    .replaceAll("directLight.visible && receiveShadow", "directLight.color != vec3( 0.0 ) && receiveShadow")
    .replaceAll("RE_Direct( directLight,", "/* passed over */ if ( directLight.color != vec3( 0.0 ) ) RE_Direct( directLight,")
    .replaceAll("RE_Direct_RectArea( rectAreaLight,", "if ( rectAreaLight.color != vec3( 0.0 ) ) RE_Direct_RectArea( rectAreaLight,");
}

// A lamp whose shadows fall for real. They are drawn once, when the building is up (castOnce), and kept. `near` lets
// the light out of its own lantern
export const CASTS = { castShadow: true, "shadow-camera-near": 0.55, "shadow-mapSize": PHONE ? [512, 512] : [1024, 1024], "shadow-bias": -0.004, "shadow-normalBias": 0.02, "shadow-radius": PHONE ? 2.5 : 5, "shadow-autoUpdate": false };
const THIRDS = [0, 1, 2], TWELVE = Array.from({ length: 12 }, (_, i) => i);
const tap = (i, n, r, z) => `texture( shadowMap, vec3( shadowCoord.xy + vogelDiskSample( ${i}, ${n}, phi ) * texelSize * ${r}, shadowCoord.z - ${z} ) )`;
// Flat shadow maps (the desk lamp's, the one that moves) get a soft edge that widens with distance, as a real lamp's
// does. The map can only answer "nearer than this?", so it is asked twice more, a finger's breadth and a hand's
// nearer the lamp: if the answer is still yes there, what throws the shadow is far off, and its edge is wide.
{
  const name = "shadowmap_pars_fragment", done = THREE.ShaderChunk[name].includes("float far = 1.0 - (");
  const src = THREE.ShaderChunk[name], a = src.indexOf("shadow = (", src.indexOf("float getShadow( sampler2DShadow")), b = src.indexOf(") * 0.2;", a);
  if (!done && (a < 0 || b < 0)) throw new Error("lit: three.js has rearranged its shadow shader");
  if (!done) THREE.ShaderChunk[name] = src.slice(0, a) + `float far = 1.0 - ( ${THIRDS.map((i) => tap(i, 3, "shadowRadius", "0.005")).join(" + ")} ) / 6.0 - ( ${THIRDS.map((i) => tap(i, 3, "shadowRadius", "0.025")).join(" + ")} ) / 6.0;
        float wide = mix( 1.4, shadowRadius, far );
        shadow = ( ${TWELVE.map((i) => tap(i, 12, "wide", "0.0")).join(" + ")} ) / 12.0;` + src.slice(b + ") * 0.2;".length);
}
export function castOnce(scene) {
  const p = new THREE.Vector3();
  scene.updateMatrixWorld();
  // whether it shows just now doesn't matter: the typewriter's live parts wait out of sight until someone sits down
  scene.traverse((o) => {
    if (!o.isMesh || o.isSkinnedMesh || o.material.transparent || Array.isArray(o.material)) return;
    o.receiveShadow = true;
    if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
    const glows = o.material.emissiveIntensity > 0.5 && o.material.emissive?.getHex() > 0; // a lamp is no shade to itself
    // the street side's furniture; the museum has its own baked, the cinema is dark
    p.copy(o.geometry.boundingSphere.center).applyMatrix4(o.matrixWorld);
    o.castShadow = !glows && !o.material.isMeshBasicMaterial && !o.material.isShaderMaterial && (p.z > -12.5 || (p.x > 0 && !o.isInstancedMesh && !o.userData.still)); // and the works, for the lamp that hangs over whichever is looked at
    // and what the writing table's polished top can see (all reception but itself) goes on its layer
    // (but for the typewriter's hundreds of small parts: they are lost in the blur, and each would be drawn twice)
    const small = !o.isInstancedMesh && o.geometry.boundingSphere.radius * o.matrixWorld.getMaxScaleOnAxis() < 0.05;
    if (p.z > -12.5 && p.x < 0.5 && !small && !o.material.userData.mirror) o.layers.enable(3); // the study's floor, likewise
    if (p.z > -12.5 && p.x > -0.5 && !small && !o.material.userData.mirror) o.layers.enable(2);
  });
  scene.traverse((o) => { if (o.isLight && o.castShadow) o.shadow.needsUpdate = true; });
}
// the same source without its lamps at all: from the first lamp's loop to the start of the indirect light
const chunk = THREE.ShaderChunk[LAMPS], from = chunk.indexOf("#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )"), to = chunk.indexOf("#if defined( RE_IndirectDiffuse )");
if (from < 0 || to < from) throw new Error("lit: three.js has rearranged its light shader");
const PANELS = chunk.indexOf("#if ( NUM_RECT_AREA_LIGHTS > 0 )");
// and without its light panels: they have no reach, so the museum's skylights would shine through the wall on a polished desk
export const NO_PANELS = chunk.slice(0, PANELS) + chunk.slice(to);
const UNLIT = chunk.slice(0, from) + chunk.slice(to);

// three divides a lightmap by π; the baked images hold light up to 2 (RANGE in scripts/encode-light.py)
const LIGHT = Math.PI * 2;

// Not useTexture: that suspends the whole building while it loads, camera rig and all, and the visitor would wake up
// outside it. The surfaces stand from the first frame and their pictures arrive when they arrive
// and they are decoded off the page's own thread where the browser can (as GLTFLoader does): a large one held it for
// up to a tenth of a second
const loader = new THREE.TextureLoader(), bitmaps = new THREE.ImageBitmapLoader();
bitmaps.setOptions({ imageOrientation: "flipY", premultiplyAlpha: "none", colorSpaceConversion: "none" });
const OLD = typeof createImageBitmap === "undefined" || typeof navigator === "undefined" || (/^((?!chrome|android).)*safari/i.test(navigator.userAgent) && +(navigator.userAgent.match(/Version\/(\d+)/)?.[1] ?? 0) < 17);
export function load(url, then) {
  if (OLD) return loader.load(url, then);
  const t = new THREE.Texture();
  t.flipY = false; // the picture has been turned over already
  const come = (image) => { t.image = image; t.needsUpdate = true; then?.(t); finish(t); };
  bitmaps.load(url, (image) => {
    if (!PHONE || Math.max(image.width, image.height) <= 1600) return come(image);
    const { itemStart, itemEnd } = THREE.DefaultLoadingManager, half = `${url}#half`; // still on its way (loading.js)
    itemStart(half);
    createImageBitmap(image, { resizeWidth: image.width >> 1, resizeHeight: image.height >> 1, resizeQuality: "high", premultiplyAlpha: "none", colorSpaceConversion: "none" })
      .then((small) => { image.close(); come(small); }, () => come(image))
      .finally(() => itemEnd(half));
  });
  return t;
}
export function picture(url, { colour = true, repeat } = {}) {
  const t = load(url);
  if (colour) t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(...repeat);
  }
  t.anisotropy = 8;
  return t;
}

// Clear glass: nothing of its own to see but the room in it, added over what is behind. The lamps leave no blots on it
export function clearGlass(params) {
  const m = new THREE.MeshStandardMaterial({ color: "#000000", roughness: 0.03, metalness: 0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, ...params });
  m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace("#include <lights_fragment_begin>", UNLIT); };
  m.customProgramCacheKey = () => "glass";
  return m;
}

// A material lit by its baked image alone: the lamps' diffuse light is already in the picture, so it is taken out
// here. `glints` keeps the lamps' shine on the surface live (it costs a lamp's work each). `channel` is the uv set the light is laid out in
export function lit({ exposure = 1, channel = 0, glints = false, ...params }) {
  const m = new THREE.MeshStandardMaterial({ lightMapIntensity: LIGHT * exposure, ...params });
  m.lightMap.channel = channel;
  m.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader
      .replace("#include <lights_fragment_begin>", (glints ? "#include <lights_fragment_begin>" : UNLIT) + "\nreflectedLight.directDiffuse = vec3( 0.0 );\nirradiance = vec3( 0.0 );")
      .replace("#include <lights_fragment_maps>", "#include <lights_fragment_maps>\niblIrradiance = vec3( 0.0 );");
  };
  m.customProgramCacheKey = () => (glints ? "baked, glinting" : "baked");
  return m;
}
