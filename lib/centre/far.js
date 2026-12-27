// What is far off, seen through a window: a photographed place (part of a Poly Haven HDRI's panorama), looked up by the
// direction you are looking in and not by where on the pane you look. So it stands still behind the frame as you walk
// past, as distance does, and its horizon stays at your own eyes' height.
import * as THREE from "three";
import { picture } from "./lit";

// `part`: the piece of the panorama kept, as [left, right, top, bottom] of the whole; `ahead`: which way across it is
// straight out of the window; `facing`: the way out, -1 (north, -z) or 1 (the street, +z); `tint` grades the hour
export function farView({ url, part: [u0, u1, v0, v1], ahead, facing, tint = [1, 1, 1], sky = 1 }) {
  return new THREE.ShaderMaterial({
    uniforms: { uView: { value: picture(url) }, uTint: { value: new THREE.Vector3(...tint) } },
    vertexShader: "varying vec3 vRay; void main() { vec4 w = modelMatrix * vec4( position, 1.0 ); vRay = w.xyz - cameraPosition; gl_Position = projectionMatrix * viewMatrix * w; }",
    fragmentShader: `uniform sampler2D uView; uniform vec3 uTint; varying vec3 vRay;
      void main() {
        vec3 d = normalize( vRay ) * vec3( ${facing > 0 ? "-1.0" : "1.0"}, 1.0, ${facing > 0 ? "1.0" : "-1.0"} );
        vec2 at = vec2( ${ahead.toFixed(4)} + atan( d.x, max( d.z, 0.001 ) ) / 6.2831853, 0.5 - asin( clamp( d.y, -1.0, 1.0 ) ) / 3.1415927 );
        at = clamp( ( at - vec2( ${u0.toFixed(4)}, ${v0.toFixed(4)} ) ) / vec2( ${(u1 - u0).toFixed(4)}, ${(v1 - v0).toFixed(4)} ), 0.002, 0.998 );
        vec3 c = texture2D( uView, vec2( at.x, 1.0 - at.y ) ).rgb;
        gl_FragColor = vec4( c * uTint * mix( 1.0, ${sky.toFixed(2)}, smoothstep( 0.02, 0.35, d.y ) ), 1.0 );
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}
