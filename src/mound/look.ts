// The 2027 look: the pieces of the open world's graphics pass that aren't a texture (those come from
// tools/mound/look.py). A color grade for desktops, and the weather sky: Poly Haven's overcast sky over the clear one
// as the clouds roll in, and the city's lights glowing on the haze low on the horizon after dark. ?oldlook turns all of it off.
import * as THREE from 'three';

// ---------- the grade: runs last, on the finished picture (desktop only, it needs the post chain). A gentle S-curve
// for contrast, more color in the dull colors than the loud ones (vibrance), warm light and cool shade, a soft vignette
export const GradeShader = {
  name: 'GradeShader',
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    contrast: { value: 0.1 }, vibrance: { value: 0.22 }, warm: { value: 0.035 }, cool: { value: 0.03 }, vignette: { value: 0.22 },
  },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float contrast, vibrance, warm, cool, vignette; varying vec2 vUv;
    void main(){
      vec4 t = texture2D(tDiffuse, vUv); vec3 c = t.rgb;
      // contrast around middle gray, as a smooth S so the whites and blacks don't clip
      c = mix(c, c * c * (3.0 - 2.0 * c), contrast);
      // vibrance: the less saturated a color is, the more it gets
      float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b)), l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      c = mix(vec3(l), c, 1.0 + vibrance * (1.0 - (mx - mn)));
      // split tone: warm the light, cool the shade
      c += vec3(warm, warm * 0.45, -warm * 0.6) * smoothstep(0.45, 1.0, l) + vec3(-cool * 0.5, cool * 0.1, cool) * (1.0 - smoothstep(0.0, 0.45, l));
      // vignette
      vec2 d = vUv - 0.5; c *= 1.0 - vignette * smoothstep(0.25, 0.95, dot(d, d) * 2.2);
      gl_FragColor = vec4(clamp(c, 0.0, 1.0), t.a);
    }`,
};

// ---------- the weather sky: a dome just inside the far plane, drawn over the clear sky photo
export function makeWeatherSky(radius: number, overcast: THREE.Texture) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { map: { value: overcast }, cloud: { value: 0 }, bright: { value: 1 }, glow: { value: 0 }, glowCol: { value: new THREE.Color('#b89c86') } },
    vertexShader: 'varying vec3 vd; void main(){ vd = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform sampler2D map; uniform float cloud, bright, glow; uniform vec3 glowCol; varying vec3 vd;
      void main(){
        vec3 d = normalize(vd);
        // three's equirectangular layout, the same as the clear sky behind it
        vec2 uv = vec2(atan(d.z, d.x) * 0.15915494 + 0.5, asin(clamp(d.y, -1.0, 1.0)) * 0.31830989 + 0.5);
        vec3 sky = texture2D(map, uv).rgb * bright;
        // the city's lights on the haze (and on the clouds' bellies when it's overcast): strongest at the horizon
        float up = max(d.y, 0.0), band = exp(-up * 7.0) * glow * (0.55 + 0.45 * cloud);
        vec3 c = mix(sky, glowCol, clamp(band / max(cloud + band, 1e-3), 0.0, 1.0));
        gl_FragColor = vec4(c, clamp(cloud + band, 0.0, 1.0));
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, side: THREE.BackSide, fog: false,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(radius, 32, 16), mat);
  dome.frustumCulled = false; dome.renderOrder = -2; dome.raycast = () => {};
  return {
    dome,
    set(o: { cloud: number; bright: number; glow: number }) { mat.uniforms.cloud.value = o.cloud; mat.uniforms.bright.value = o.bright; mat.uniforms.glow.value = o.glow; dome.visible = o.cloud > 0.01 || o.glow > 0.01; },
  };
}
