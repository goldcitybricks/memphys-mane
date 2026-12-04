// The sky show (2027 look): the sun on its real summer arc over Memphis, setting in the west-northwest over the
// Mississippi; the sunset painted over the sky photo (gold at the horizon, pink and violet above, the photo's clouds lit
// from underneath); the river and the lakes mirroring it with a glitter path under the sun; the moon at tonight's real
// phase, rising about 50 minutes later each day; and stars once it's dark. One dome, one points cloud, one quad and a
// few lines in the water shader, so phones get all of it. ?oldlook keeps the fixed sun and the old dusk glow.
import * as THREE from 'three';

const RAD = Math.PI / 180;
const LAT = 35.14 * RAD;  // downtown Memphis
const DECL = 18 * RAD;    // the game's endless early summer: light by 6, sunset just before 8 (CDT)
const NOON = 13;          // solar noon on the game clock (Memphis on daylight time sits west of its meridian)

// a direction in the map's frame from an hour angle and a declination: x east, y up, z south (OSM north is -z)
function skyDir(H: number, dec: number, out: THREE.Vector3) {
  const e = -Math.cos(dec) * Math.sin(H);
  const n = Math.sin(dec) * Math.cos(LAT) - Math.cos(dec) * Math.cos(H) * Math.sin(LAT);
  const u = Math.sin(dec) * Math.sin(LAT) + Math.cos(dec) * Math.cos(H) * Math.cos(LAT);
  return out.set(e, u, -n).normalize();
}
/** where the sun is at hour h on the game clock (below the horizon at night: y < 0) */
export const sunDir = (h: number, out = new THREE.Vector3()) => skyDir((h - NOON) * 15 * RAD, DECL, out);
/** the moon: it trails the sun by its phase (full = opposite the sun), and rides low when it's full in summer */
export const moonDir = (h: number, phase: number, out = new THREE.Vector3()) =>
  skyDir((h - NOON) * 15 * RAD - phase * Math.PI * 2, DECL * Math.cos(phase * Math.PI * 2), out);
/** tonight's real phase: 0 new, 0.5 full (from the new moon of 6 Jan 2000 18:14 UTC and the mean synodic month) */
export const MOON_FIX = { phase: -1 }; // ?dev moon(p) pins the phase for screenshots
export function moonPhase(t = Date.now()) {
  if (MOON_FIX.phase >= 0) return MOON_FIX.phase;
  const days = (t - Date.UTC(2000, 0, 6, 18, 14)) / 864e5;
  return (((days / 29.530588853) % 1) + 1) % 1;
}
/** how much of the moon's face is lit (0..1) */
export const moonLit = (phase: number) => (1 - Math.cos(phase * Math.PI * 2)) / 2;

// ---------- the uniforms every sky piece shares (main.ts sets them each frame; the water reads them too)
export const SKY = {
  sun: { value: new THREE.Vector3(0, 1, 0) },
  show: { value: 0 },       // how much sunset there is (0 by day and deep night)
  moon: { value: new THREE.Vector3(0, -1, 0) },
  moonK: { value: 0 },      // the moon's light on the water
  time: { value: 0 },
  photo: { value: null as THREE.Texture | null },
  photoSun: { value: new THREE.Vector3(0, 1, 0) },
  haze: { value: new THREE.Color('#e89470') },
};

// the sunset sky as a function of a view direction (in linear color). The colors are what you see from the bluff on a
// clear summer evening: gold where the sun goes down, orange to rose along the horizon, a pink band over it, blue-violet
// overhead, and opposite the sun the pink "belt of Venus" over the earth's blue shadow. The photo's clouds catch it all.
const SKY_GLSL = /* glsl */ `
  uniform vec3 uSun, uPhotoSun, uHaze; uniform float uShow; uniform sampler2D uPhoto;
  vec3 lin(vec3 c){ return pow(max(c, vec3(0.0)), vec3(2.2)); }
  vec3 sunsetSky(vec3 d, bool clouds){
    float e = uSun.y, h = max(d.y, 0.0);
    vec2 sh = uSun.xz / max(length(uSun.xz), 1e-4), dh = d.xz / max(length(d.xz), 1e-4);
    // clamped: straight away from the sun this lands a hair under 0, and a power of a negative is NaN (black, spread by bloom)
    float t = clamp(dot(dh, sh) * 0.5 + 0.5, 0.0, 1.0);                 // 1 toward the sun, 0 away
    float lowSun = smoothstep(-0.12, 0.06, e);          // twilight deepens as the sun sinks
    vec3 zen = mix(vec3(0.10, 0.12, 0.28), vec3(0.28, 0.40, 0.70), lowSun);
    vec3 hzSun = mix(vec3(0.86, 0.30, 0.14), mix(vec3(1.0, 0.45, 0.13), vec3(1.0, 0.68, 0.30), smoothstep(0.03, 0.2, e)), smoothstep(-0.09, 0.0, e));
    vec3 hzAway = mix(vec3(0.30, 0.30, 0.48), vec3(0.88, 0.60, 0.66), smoothstep(-0.1, 0.02, e));
    vec3 hz = mix(hzAway, hzSun, pow(max(t, 0.0), 2.5));
    vec3 c = mix(zen, hz, exp(-h * mix(3.0, 5.0, t)));
    // the earth's shadow: a blue-gray band right at the horizon opposite the sun once it has set
    c = mix(c, vec3(0.30, 0.34, 0.52), (1.0 - t) * exp(-h * 22.0) * (1.0 - smoothstep(-0.05, 0.02, e)) * 0.7);
    // the pink band above the gold
    float pb = exp(-((h - 0.16) * (h - 0.16)) / 0.0144) * (0.35 + 0.65 * t) * smoothstep(-0.16, 0.0, e);
    c = mix(c, vec3(0.96, 0.50, 0.58), pb * 0.5);
    // the glow around the sun, and the disc itself
    float cs = dot(d, uSun);
    c += vec3(1.0, 0.55, 0.22) * (pow(max(cs, 0.0), 12.0) * 0.28 + pow(max(cs, 0.0), 220.0) * 0.7) * smoothstep(-0.12, 0.0, e);
    vec3 col = lin(c);
    if (clouds) {
      // the photo's clouds (white, not blue), away from the photo's own sun, lit from underneath by the sunset
      vec2 uv = vec2(atan(d.z, d.x) * 0.15915494 + 0.5, asin(clamp(d.y, -1.0, 1.0)) * 0.31830989 + 0.5);
      vec3 p = texture2D(uPhoto, uv).rgb;
      float m = smoothstep(0.62, 0.8, p.r / max(p.b, 1e-3)) * smoothstep(0.14, 0.3, p.g) * (1.0 - smoothstep(0.95, 0.985, dot(d, uPhotoSun))) * smoothstep(0.0, 0.06, d.y);
      vec3 lit = mix(vec3(0.55, 0.36, 0.52), vec3(1.0, 0.58, 0.36), pow(max(t, 0.0), 1.4));
      lit = mix(vec3(0.30, 0.24, 0.38), lit, smoothstep(-0.13, 0.0, e));
      lit = mix(lit, vec3(1.0, 0.75, 0.55), smoothstep(0.05, 0.25, e) * 0.5);
      col = mix(col, lin(lit) * (0.45 + 1.4 * p.g), m * 0.92);
    }
    float disc = smoothstep(0.99972, 0.99984, cs) * smoothstep(-0.004, 0.006, d.y);
    col = mix(col, lin(vec3(1.0, 0.80, 0.52)) * 2.6, disc);
    // into the haze at and under the horizon (the fog's color, so the land and the sky meet)
    col = mix(col, uHaze, (1.0 - smoothstep(-0.02, 0.04, d.y)) * 0.85);
    return max(col, vec3(0.0));
  }`;

/** the sunset dome, the stars and the moon, all in one group that rides on the camera */
export function makeSkyShow(radius: number, lowSpec: boolean) {
  const group = new THREE.Group();
  group.name = 'sky show';
  const base = { uSun: SKY.sun, uShow: SKY.show, uPhoto: SKY.photo, uPhotoSun: SKY.photoSun, uHaze: SKY.haze };

  // the sunset dome
  const domeMat = new THREE.ShaderMaterial({
    uniforms: { ...base, uCloud: { value: 0 } },
    vertexShader: 'varying vec3 vd; void main(){ vd = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `${SKY_GLSL}
      uniform float uCloud; varying vec3 vd;
      void main(){
        vec3 d = normalize(vd);
        vec3 c = sunsetSky(d, true);
        // covers the day photo at sunset; thinner overhead, and the overcast (the weather dome under it) shows through
        float a = uShow * mix(0.82, 1.0, exp(-max(d.y, 0.0) * 4.0)) * (1.0 - uCloud);
        gl_FragColor = vec4(c, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, side: THREE.BackSide, fog: false,
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(radius, 48, 24), domeMat);
  dome.frustumCulled = false; dome.renderOrder = -1; dome.raycast = () => {};

  // the stars: Memphis is a lit city, so a few hundred bright ones, not the Milky Way; fainter toward the glow at the horizon
  const N = lowSpec ? 450 : 900;
  const pos = new Float32Array(N * 3), size = new Float32Array(N), tw = new Float32Array(N), tint = new Float32Array(N * 3);
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < N; i++) {
    const y = Math.pow(rnd(), 0.8) * 0.98 + 0.02, a = rnd() * Math.PI * 2, r = Math.sqrt(1 - y * y);
    pos.set([Math.cos(a) * r * radius * 0.98, y * radius * 0.98, Math.sin(a) * r * radius * 0.98], i * 3);
    const b = rnd();
    size[i] = b > 0.97 ? 3.2 : b > 0.85 ? 2.3 : 1.5;
    tw[i] = rnd() * 6.28;
    const k = rnd();
    tint.set(k < 0.2 ? [1, 0.85, 0.7] : k < 0.45 ? [0.8, 0.88, 1] : [1, 1, 1], i * 3);
  }
  const sg = new THREE.BufferGeometry();
  sg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  sg.setAttribute('size', new THREE.BufferAttribute(size, 1));
  sg.setAttribute('tw', new THREE.BufferAttribute(tw, 1));
  sg.setAttribute('tint', new THREE.BufferAttribute(tint, 3));
  const starMat = new THREE.ShaderMaterial({
    uniforms: { uA: { value: 0 }, uTime: SKY.time, uPx: { value: 1 } },
    vertexShader: `
      attribute float size, tw; attribute vec3 tint; uniform float uA, uTime, uPx; varying vec3 vc; varying float va;
      void main(){
        vec3 d = normalize(position);
        va = uA * smoothstep(0.03, 0.35, d.y) * (0.7 + 0.3 * sin(uTime * (1.3 + fract(tw) * 2.0) + tw * 7.0));
        vc = tint;
        gl_PointSize = size * uPx;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      varying vec3 vc; varying float va;
      void main(){ vec2 p = gl_PointCoord - 0.5; float r = dot(p, p) * 4.0; gl_FragColor = vec4(vc, va * (1.0 - smoothstep(0.15, 1.0, r))); }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
  });
  const stars = new THREE.Points(sg, starMat);
  stars.frustumCulled = false; stars.renderOrder = -0.9; stars.raycast = () => {};

  // the moon: a lit sphere drawn on a quad that faces the camera (the phase is real lighting on that sphere), with
  // the maria painted roughly where they are, a faint earthshine on the dark side and a halo
  const moonTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!;
    g.fillStyle = '#c9c6bf'; g.fillRect(0, 0, 128, 128);
    const blot = (x: number, y: number, r: number, a: number) => {
      const gr = g.createRadialGradient(64 + x * 60, 64 - y * 60, 0, 64 + x * 60, 64 - y * 60, r * 60);
      gr.addColorStop(0, `rgba(92,92,98,${a})`); gr.addColorStop(0.75, `rgba(92,92,98,${a * 0.8})`); gr.addColorStop(1, 'rgba(92,92,98,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    };
    // Procellarum, Imbrium, Serenitatis, Tranquillitatis, Crisium, Fecunditatis, Nubium, Humorum, Frigoris, Nectaris
    ([[-0.5, 0.05, 0.38, 0.55], [-0.22, 0.4, 0.24, 0.65], [0.17, 0.36, 0.14, 0.7], [0.32, 0.12, 0.18, 0.65], [0.66, 0.3, 0.1, 0.7],
      [0.52, -0.12, 0.13, 0.55], [-0.2, -0.32, 0.15, 0.45], [-0.48, -0.3, 0.09, 0.5], [0.0, 0.66, 0.3, 0.35], [0.3, -0.25, 0.08, 0.5]] as const)
      .forEach(([x, y, r, a]) => blot(x, y, r, a));
    for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '230,228,220' : '120,118,120'},${0.15 + Math.random() * 0.2})`; g.beginPath(); g.arc(Math.random() * 128, Math.random() * 128, 0.6 + Math.random() * 2, 0, 7); g.fill(); }
    // Tycho and its rays
    g.fillStyle = 'rgba(245,244,238,0.9)'; g.beginPath(); g.arc(64 - 0.14 * 60, 64 + 0.68 * 60, 2.2, 0, 7); g.fill();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const moonMat = new THREE.ShaderMaterial({
    uniforms: { map: { value: moonTex }, uPhase: { value: 0.5 }, uA: { value: 0 }, uWarm: { value: 0 }, uBright: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform sampler2D map; uniform float uPhase, uA, uWarm, uBright; varying vec2 vUv;
      void main(){
        vec2 p = (vUv - 0.5) * 6.0;              // the disc is a sixth of the quad; the rest is halo
        float r = length(p);
        float th = uPhase * 6.2831853;
        vec3 L = vec3(sin(th), 0.0, -cos(th));   // waxing: lit from the right (west), as seen from Memphis
        vec3 tint = mix(vec3(1.0, 0.97, 0.9), vec3(1.0, 0.62, 0.32), uWarm);
        float lit = 0.5 - 0.5 * cos(th);
        vec3 c = vec3(0.0); float a = 0.0;
        if (r < 1.0) {
          vec3 n = vec3(p, sqrt(1.0 - r * r));
          float l = smoothstep(-0.04, 0.08, dot(n, L));
          vec3 face = texture2D(map, p * 0.5 + 0.5).rgb;
          c = face * tint * (l * 1.6 * uBright + 0.035);
          a = (1.0 - smoothstep(0.96, 1.0, r)) * max(l, 0.35);
        }
        float halo = exp(-max(r - 1.0, 0.0) * 1.6) * 0.35 * lit * step(1.0, r);
        c += tint * halo * 0.6 * uBright; a = max(a, halo);
        gl_FragColor = vec4(c, a * uA);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    transparent: true, depthWrite: false, fog: false,
  });
  // the real moon is half a degree across; games show it bigger (about 2 degrees), the way it looks to the eye at moonrise
  const mr = radius * 0.9, ms = mr * Math.tan(2.0 * RAD) * 6;
  const moon = new THREE.Mesh(new THREE.PlaneGeometry(ms, ms), moonMat);
  moon.frustumCulled = false; moon.renderOrder = -0.8; moon.raycast = () => {};
  group.add(dome, stars, moon);
  const tmp = new THREE.Vector3();

  return {
    group,
    /** show: sunset amount; cloud: how much of it the overcast hides; stars: 0..1; moonA: 0..1 (fades by day and under clouds) */
    set(o: { cloud: number; stars: number; moonA: number; phase: number; camera: THREE.Camera; px: number }) {
      domeMat.uniforms.uCloud.value = o.cloud;
      dome.visible = SKY.show.value > 0.003;
      starMat.uniforms.uA.value = o.stars; starMat.uniforms.uPx.value = o.px; stars.visible = o.stars > 0.01;
      const md = SKY.moon.value;
      moon.visible = o.moonA > 0.01 && md.y > -0.03;
      if (moon.visible) {
        moon.position.copy(md).multiplyScalar(mr);
        moon.quaternion.copy(o.camera.quaternion);
        // turn it so the lit side faces the sun along the sky (the terminator tilts as the moon crosses the sky)
        tmp.copy(SKY.sun.value).sub(md.clone().multiplyScalar(SKY.sun.value.dot(md)));
        const cx = new THREE.Vector3(1, 0, 0).applyQuaternion(o.camera.quaternion), cy = new THREE.Vector3(0, 1, 0).applyQuaternion(o.camera.quaternion);
        const ang = Math.atan2(tmp.dot(cy), tmp.dot(cx));
        // the phase model lights +x when waxing; rotate so that side points at the sun
        const want = o.phase < 0.5 ? ang : ang + Math.PI;
        moon.rotateZ(want);
        moonMat.uniforms.uPhase.value = o.phase;
        moonMat.uniforms.uA.value = o.moonA;
        moonMat.uniforms.uWarm.value = 1 - THREE.MathUtils.smoothstep(md.y, 0.0, 0.25);
        moonMat.uniforms.uBright.value = 0.35 + 0.65 * THREE.MathUtils.smoothstep(-SKY.sun.value.y, -0.05, 0.15);
      }
    },
  };
}

/** the river and the lakes reflect the sunset (and the moon's path at night), with a glitter path under the sun */
export function waterShow(mat: THREE.MeshStandardMaterial) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uSun: SKY.sun, uShow: SKY.show, uPhoto: SKY.photo, uPhotoSun: SKY.photoSun, uHaze: SKY.haze, uMoon: SKY.moon, uMoonK: SKY.moonK, uTime: SKY.time });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWP; uniform vec3 uMoon; uniform float uMoonK, uTime;\n${SKY_GLSL}`)
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>
        {
          vec3 V = normalize(vWP - cameraPosition);
          vec2 q = vWP.xz; float tt = uTime;
          // small moving ripples (the Mississippi is never flat), enough to break the sun's path into glitter
          vec3 wn = normalize(vec3(
            (sin(q.x * 0.9 + tt * 1.3) + 0.6 * sin(q.x * 2.3 - q.y * 1.7 + tt * 2.1) + 0.35 * sin(q.y * 4.1 + q.x * 0.7 + tt * 3.3)) * 0.035,
            1.0,
            (sin(q.y * 1.1 - tt * 1.1) + 0.6 * sin(q.y * 2.9 + q.x * 1.3 + tt * 1.7) + 0.35 * sin(q.x * 3.7 - q.y * 0.9 - tt * 2.6)) * 0.035));
          vec3 R = reflect(V, wn); R.y = abs(R.y);
          float fres = 0.04 + 0.96 * pow(clamp(1.0 - dot(-V, wn), 0.0, 1.0), 5.0);
          if (uShow > 0.003) gl_FragColor.rgb = mix(gl_FragColor.rgb, sunsetSky(R, false) * 0.7, uShow * clamp(fres * 1.2 + 0.25, 0.0, 0.85));
          float up = smoothstep(-0.02, 0.03, uSun.y);
          gl_FragColor.rgb += vec3(1.0, 0.62, 0.3) * pow(max(dot(R, uSun), 0.0), 420.0) * 7.0 * up * (0.2 + 0.8 * uShow);
          gl_FragColor.rgb += vec3(0.85, 0.9, 1.0) * pow(max(dot(R, uMoon), 0.0), 300.0) * 2.2 * uMoonK * step(0.0, uMoon.y);
        }`);
  };
  mat.customProgramCacheKey = () => 'water-show';
}
