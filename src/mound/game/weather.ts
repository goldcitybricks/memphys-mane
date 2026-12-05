// Moved out of main.ts boot() unchanged (tools/mound/split-main.cjs); shared names go through wld (game/ctx.ts).
import * as THREE from 'three';
import { bridgeOpen } from '../bridge';
import { LM_FOG, VIEW_FAR, viewK, viewReach } from '../farview';
import { zoneAt } from '../layout';
import { Sound } from '../sound';
import { SUN_DIR } from '../assets';
import { SKY, makeSkyShow, sunDir, moonDir, moonPhase, moonLit } from '../sunset';
import { makeWeatherSky } from '../look';
import { type World, $, lowSpec, type Weather } from './ctx';

export function installWeather(wld: World) {
  wld.skyStep = skyStep; wld.crowdStep = crowdStep; wld.hud = hud;
  // ---------- day, night and weather: one real second is one minute on the clock
  type Weather = 'clear' | 'cloudy' | 'rain';
  wld.weather = 'clear'; wld.weatherT = 150 + Math.random() * 120; wld.rainK = 0; wld.cloudK = 0; wld.wet = 0; let nightK = 0; wld.lookKey = ''; let vistaK = 0, farK = 0, airK = 0;
  const smooth = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const C_SUN = new THREE.Color('#fff2dc'), C_DUSK = new THREE.Color('#ff8a48'), C_MOON = new THREE.Color('#7f98d8');
  const F_NIGHT2 = new THREE.Color('#2a2a36'); // the haze over a lit city: not black
  const F_DAY = new THREE.Color('#c6d3e0'), F_DUSK = new THREE.Color('#e89470'), F_NIGHT = new THREE.Color('#121828'), F_RAIN = new THREE.Color('#7c858f');
  const tmpC = new THREE.Color();
  // rain: streaks in a box that follows the camera
  const RAIN_N = lowSpec ? 500 : 1400;
  const rainPos = new Float32Array(RAIN_N * 6);
  const rainGeo = new THREE.BufferGeometry(); rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rainMat = new THREE.LineBasicMaterial({ color: '#b8c8dc', transparent: true, opacity: 0, depthWrite: false });
  const rain = new THREE.LineSegments(rainGeo, rainMat); rain.frustumCulled = false; rain.visible = false; wld.scene.add(rain);
  const rainSeed = Array.from({ length: RAIN_N }, () => [Math.random() * 50 - 25, Math.random() * 22, Math.random() * 50 - 25]);
  // the car you're driving lights the road ahead at night
  const headlight = new THREE.SpotLight('#fff2d0', 0, 60, 0.55, 0.5, 1.2);
  // every other car's headlights: a soft glow on the road ahead (no real lights, so it costs nothing)
  const beamTex = (() => {
    const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d')!;
    const gr = g.createRadialGradient(32, 128, 2, 32, 110, 120); gr.addColorStop(0, 'rgba(255,244,214,1)'); gr.addColorStop(0.5, 'rgba(255,236,200,0.35)'); gr.addColorStop(1, 'rgba(255,230,190,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const beamMat = new THREE.MeshBasicMaterial({ map: beamTex, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  const beamGeo = new THREE.PlaneGeometry(3.4, 12); beamGeo.rotateX(-Math.PI / 2); beamGeo.rotateY(Math.PI);
  const beamFor = (m: { root: THREE.Object3D; length: number }) => {
    if (m.root.userData.beam) return;
    const b = new THREE.Mesh(beamGeo, beamMat); b.position.set(0, 0.06, m.length / 2 + 6); b.renderOrder = 2; b.raycast = () => {};
    m.root.add(b); m.root.userData.beam = b;
  };
  wld.scene.add(headlight, headlight.target); // always in the scene (adding lights later makes every material rebuild)
  // the sunset sky: a glow low on the horizon toward the sun, warm orange to pink, over the sky picture at dusk
  const duskSky = new THREE.Mesh(new THREE.SphereGeometry(wld.FOG + 20, 24, 12), new THREE.ShaderMaterial({
    uniforms: { k: { value: 0 }, sun: { value: new THREE.Vector3(1, 0, 0) } },
    vertexShader: 'varying vec3 vd; void main(){ vd = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float k; uniform vec3 sun; varying vec3 vd; void main(){ float up = clamp(vd.y, -0.1, 1.0); float toward = max(0.0, dot(normalize(vec3(vd.x, 0.0, vd.z)), normalize(vec3(sun.x, 0.0, sun.z)))); float band = exp(-max(up, 0.0) * 3.5); vec3 c = mix(vec3(0.62, 0.36, 0.55), vec3(1.0, 0.52, 0.22), pow(max(toward, 0.0), 2.0)); c = mix(c, vec3(1.0, 0.78, 0.45), pow(max(toward, 0.0), 12.0) * band); gl_FragColor = vec4(c, k * band * (0.45 + 0.55 * toward)); }',
    transparent: true, depthWrite: false, side: THREE.BackSide, fog: false,
  }));
  duskSky.frustumCulled = false; duskSky.renderOrder = -1; wld.scene.add(duskSky);
  // the 2027 look's sky show (sunset.ts): the sun on its real arc, setting over the river, the sunset painted over the
  // photo, tonight's real moon and the stars. It replaces the dusk glow above; ?oldlook keeps that and the fixed sun
  const show = wld.NEW_LOOK ? makeSkyShow(wld.FOG + 20, lowSpec) : null; wld.show = show;
  const sunV = new THREE.Vector3(), moonV = new THREE.Vector3(), lightDir = SUN_DIR.clone(), tmpV = new THREE.Vector3(); wld.lightDir = lightDir;
  wld.clockRate = 1;
  if (show) { SKY.photo.value = wld.A.sky; SKY.photoSun.value.copy(SUN_DIR); wld.scene.add(show.group); wld.liftSkip.add(show.group); duskSky.visible = false; }
  // the 2027 look: the gray sky rolls in over the blue one, the city glows on the haze at night, and a soft sky-and-
  // bounce fill keeps the shade side of a street readable (blue moonlight from above, warm bounce off the street from below)
  const wsky = wld.A.look ? makeWeatherSky(wld.FOG + 30, wld.A.look.overcast) : null;
  if (wsky) wld.scene.add(wsky.dome);
  const fill = new THREE.HemisphereLight('#9fb8e8', '#6a4a30', 0);
  if (wld.NEW_LOOK) wld.scene.add(fill);
  // the sky show each frame: where the sun and moon are, how much sunset, stars and moon there are, and where the light
  // comes from (the sun down to a few degrees up, then the moon when it's up, else a high night light as before)
  function showStep(h: number) {
    if (!show) return;
    sunDir(h, sunV); SKY.sun.value.copy(sunV);
    const e = sunV.y, phase = moonPhase();
    moonDir(h, phase, moonV); SKY.moon.value.copy(moonV);
    const cloud = Math.min(1, wld.cloudK * 0.6 + wld.rainK * 0.4);
    SKY.show.value = smooth(0.32, 0.05, e) * smooth(-0.3, -0.07, e);
    SKY.haze.value.copy((wld.scene.fog as THREE.Fog).color);
    SKY.time.value = performance.now() / 1000;
    const clear = 1 - Math.min(1, wld.cloudK * 1.1 + wld.rainK);
    SKY.moonK.value = nightK * moonLit(phase) * clear;
    show.set({ cloud, stars: smooth(-0.07, -0.22, e) * clear, moonA: (0.3 + 0.7 * nightK) * clear, phase, camera: wld.camera, px: wld.renderer.getPixelRatio() });
    // the light: the real sun, held a few degrees up so the long evening shadows stay on the map
    tmpV.copy(sunV); tmpV.y = Math.max(tmpV.y, 0.07); tmpV.normalize();
    lightDir.copy(moonV); lightDir.y = Math.max(lightDir.y, 0.4); lightDir.normalize();
    lightDir.lerp(SUN_DIR, 1 - smooth(-0.05, 0.2, moonV.y)).normalize();
    lightDir.lerp(tmpV, day01(e)).normalize();
    // golden hour and twilight run at half speed, so the sunset over the river lasts about three minutes
    wld.clockRate = Math.abs(e) < 0.12 ? 0.5 : 1;
  }
  const day01 = (e: number) => smooth(-0.12, 0.02, e);
  function pickWeather() {
    const r = Math.random();
    wld.weather = r < 0.6 ? 'clear' : r < 0.8 ? 'cloudy' : 'rain';
    wld.weatherT = 120 + Math.random() * 200;
    if (wld.weather === 'rain') wld.toast('RAIN ROLLING IN', 'SLICK STREETS. EASY ON THE TURNS.', 1800);
  }
  function skyStep(dt: number) {
    wld.weatherT -= dt; if (wld.weatherT <= 0) pickWeather();
    wld.rainK += ((wld.weather === 'rain' ? 1 : 0) - wld.rainK) * Math.min(1, dt * 0.15);
    wld.cloudK += ((wld.weather === 'clear' ? 0 : 1) - wld.cloudK) * Math.min(1, dt * 0.1);
    wld.wet = Math.max(0, Math.min(1, wld.wet + (wld.rainK > 0.4 ? dt / 40 : -dt / 200)));
    const h = wld.gameMin / 60;
    // Memphis in summer: light by 6, dark after 8:30
    const day = smooth(5.3, 7, h) * (1 - smooth(19.3, 20.8, h));
    const dusk = Math.max(0, 1 - Math.abs(h - 6.4) / 1.1) + Math.max(0, 1 - Math.abs(h - 19.8) / 1.2);
    nightK = 1 - day;
    const gloom = wld.cloudK * 0.55 + wld.rainK * 0.2;
    wld.sun.intensity = (wld.NEW_LOOK ? 2.9 * (1 - wld.rainK * 0.55) : 3.1) * day * (1 - gloom) + (wld.NEW_LOOK ? 0.4 : 0.55) * nightK;
    duskSky.position.copy(wld.camera.position);
    if (wsky) { wsky.dome.position.copy(wld.camera.position); wsky.dome.scale.setScalar((wld.camera.far * 0.97) / (wld.FOG + 30)); }
    (duskSky.material as THREE.ShaderMaterial).uniforms.k.value = show ? 0 : Math.min(1, dusk) * (1 - gloom);
    (duskSky.material as THREE.ShaderMaterial).uniforms.sun.value.copy(wld.sun.position).sub(wld.sun.target.position);
    wld.sun.color.copy(C_MOON).lerp(C_SUN, day).lerp(C_DUSK, Math.min(1, dusk) * 0.65 * day + Math.min(1, dusk) * 0.3 * nightK);
    wld.scene.environmentIntensity = wld.NEW_LOOK ? (0.78 * day + 0.16 * nightK) * (1 - gloom * 0.15) : 0.5 * (0.22 + 0.78 * day) * (1 - gloom * 0.3);
    wld.scene.backgroundIntensity = 1.05 * (0.05 + 0.95 * day) * (1 - gloom * 0.5);
    if (wld.NEW_LOOK) {
      fill.intensity = 0.25 * day * (1 + gloom) + 0.55 * nightK;
      fill.color.set(day > 0.5 ? '#b8ccf0' : '#7f96d0');
      fill.groundColor.set(nightK > 0.5 ? '#6e5a46' : '#7a6a50');
      wsky?.set({ cloud: Math.min(1, wld.cloudK * 0.75 + wld.rainK * 0.3), bright: (0.06 + 0.94 * day) * (1 - wld.rainK * 0.35), glow: nightK * (0.38 + wld.rainK * 0.25) });
      if (wld.grade) {
        const u = wld.grade.uniforms;
        u.contrast.value = 0.1 + day * 0.04 - wld.rainK * 0.04; u.vibrance.value = 0.22 * (1 - wld.rainK * 0.5) + nightK * 0.1;
        u.warm.value = 0.035 * day * (1 - gloom) + 0.02 * nightK; u.cool.value = 0.025 + nightK * 0.03 + wld.rainK * 0.02;
      }
    }
    const fog = wld.scene.fog as THREE.Fog;
    tmpC.copy(wld.NEW_LOOK ? F_NIGHT2 : F_NIGHT).lerp(F_DAY, day).lerp(F_DUSK, Math.min(1, dusk) * 0.75 * day);
    tmpC.lerp(F_RAIN.clone().multiplyScalar(0.2 + 0.8 * day), wld.rainK * 0.7);
    fog.color.copy(tmpC);
    fog.far = wld.FOG * (1 - wld.rainK * 0.45); fog.near = wld.FOG * 0.3 * (1 - wld.rainK * 0.6);
    // up in the Skymane the haze pulls back some: as far as the city is built around you (real.ts streams that ring)
    airK += (Math.max(0, Math.min(1, (wld.heliAlt() - 20) / 40)) - airK) * Math.min(1, dt * 0.7);
    if (airK > 0.01) { const AF = (lowSpec ? 330 : 640) * (1 - wld.rainK * 0.45); fog.far += (AF - fog.far) * airK; fog.near += (AF * 0.35 - fog.near) * airK; }
    if (show) showStep(h);
    // up on the I-40 bridge the haze pulls back: the Pyramid, the skyline and Arkansas across the river
    if (wld.REAL && wld.world.setVista) {
      const vo = wld.mode === 'car' ? wld.cur.model.root : wld.mane.root, vx = wld.mode === 'car' ? wld.cur.x : wld.P.x, vz = wld.mode === 'car' ? wld.cur.z : wld.P.z;
      const on = bridgeOpen(vx, vz) && wld.liftOf(vo, vx, vz) > 4 ? 1 : 0;
      vistaK += (on - vistaK) * Math.min(1, dt * 0.8);
      if (vistaK > 0.01) {
        const VF = (lowSpec ? 1800 : 2600) * (1 - wld.rainK * 0.5);
        fog.far += (VF - fog.far) * vistaK; fog.near += (VF * 0.25 - fog.near) * vistaK;
      }
      // downtown the Pyramid and the bridge show through the haze (farview.ts): their own fog reaches far out and the
      // far plane follows to take them in; the rest of the city keeps the scene's fog
      const vk = Math.max(viewK(vx, vz), vistaK);
      farK += (vk - farK) * Math.min(1, dt * 0.8);
      const LF = VIEW_FAR(lowSpec) * (1 - wld.rainK * 0.5);
      LM_FOG.near.value = fog.near + (Math.max(fog.near, wld.FOG * 0.6) - fog.near) * farK;
      LM_FOG.far.value = Math.max(fog.far, fog.far + (LF - fog.far) * farK);
      LM_FOG.near.value = Math.min(LM_FOG.near.value, LM_FOG.far.value * 0.8); // smoothstep needs near < far (a NaN goes black under bloom)
      let cf = Math.max(wld.FOG + 60, fog.far + 100);
      if (farK > 0.01) cf = Math.max(cf, Math.min(LM_FOG.far.value, viewReach(wld.camera.position.x, wld.camera.position.z)));
      if (Math.abs(wld.camera.far - cf) > 20) { wld.camera.far = cf; wld.camera.updateProjectionMatrix(); }
      wld.world.setVista(vistaK);
    }
    // lamps, windows and wet streets (only when they change enough to matter)
    const key = `${Math.round(nightK * 40)}|${Math.round(wld.wet * 20)}|${nightK > 0.2 ? Math.floor(performance.now() / 3000) : 0}`; // after dark, every 3 s so new cars get their lights
    if (key !== wld.lookKey) {
      wld.lookKey = key; wld.world.setLook(nightK, wld.wet);
      const hi = 0.6 + nightK * 3;
      const cars = [...wld.vehicles.map((v) => v.model), ...wld.traffic.cars.map((c) => c.model)];
      for (const m of cars) {
        for (const f of m.front) ((f as THREE.Mesh).material as THREE.MeshStandardMaterial).emissiveIntensity = hi;
        m.brake.emissiveIntensity = 0.6 + nightK * 2.4;
        if (nightK > 0.2) beamFor(m);
      }
      beamMat.opacity = Math.max(0, nightK - 0.2) * 0.55;
      // the city's lights bloom more after dark: neon, windows, lamps and headlights
      if (wld.bloom) { wld.bloom.strength = 0.22 + nightK * 0.38; wld.bloom.threshold = 0.92 - nightK * 0.12; }
    }
    // headlight on the car you're in
    const lit = wld.mode === 'car' && nightK > 0.35;
    headlight.intensity = lit ? 40 * nightK : 0;
    if (lit) {
      const fx = Math.sin(wld.cur.yaw), fz = Math.cos(wld.cur.yaw), f = wld.cur.model.length / 2;
      headlight.position.set(wld.cur.x + fx * f, 0.9, wld.cur.z + fz * f);
      headlight.target.position.set(wld.cur.x + fx * (f + 14), 0, wld.cur.z + fz * (f + 14));
    }
    // rain
    rain.visible = wld.rainK > 0.03;
    if (rain.visible) {
      rainMat.opacity = 0.55 * wld.rainK;
      const cx = wld.camera.position.x, cy = wld.camera.position.y, cz = wld.camera.position.z;
      const n = Math.floor(RAIN_N * Math.min(1, wld.rainK * 1.2));
      for (let i = 0; i < RAIN_N; i++) {
        const sd = rainSeed[i];
        sd[1] -= dt * 26; if (sd[1] < -4) { sd[1] += 26; sd[0] = Math.random() * 50 - 25; sd[2] = Math.random() * 50 - 25; }
        const k = i * 6, on = i < n;
        const x = cx + sd[0], y = on ? cy + sd[1] - 6 : -100, z = cz + sd[2];
        rainPos[k] = x; rainPos[k + 1] = y; rainPos[k + 2] = z; rainPos[k + 3] = x + 0.08; rainPos[k + 4] = y + 0.9; rainPos[k + 5] = z + 0.05;
      }
      rainGeo.attributes.position.needsUpdate = true;
    }
    Sound.rain(wld.paused ? 0 : wld.rainK);
  }
  // who's out: everybody at rush hour, fewer at night (except the Square and Cooper-Young), fewer in the rain
  let crowdT = 0;
  function crowdStep(dt: number) {
    crowdT -= dt; if (crowdT > 0) return; crowdT = 1;
    const h = wld.gameMin / 60, late = h >= 23 || h < 5, evening = h >= 20 || h < 6.5;
    wld.traffic.peds.forEach((p, i) => {
      const z = zoneAt(p.x, p.z), nightlife = z === 'OVERTON SQUARE' || z === 'COOPER-YOUNG';
      let on = true;
      if (late) on = i % 4 === 0 || (nightlife && i % 2 === 0);
      else if (evening) on = i % 3 !== 0 || nightlife;
      if (wld.rainK > 0.5 && i % 2 === 1) on = false;
      p.rig.root.visible = on;
    });
  }
  const WEATHER_ICON: Record<Weather, string> = { clear: '☀', cloudy: '☁', rain: '☂' };

  let hudKey = '';
  function hud() {
    if (wld.hyd < 25 && !wld.lowWarned && !wld.dry.on) { wld.lowWarned = true; wld.toast('THIRSTY!', 'GRAB A MEMPHYS CAN OR HIT A MEMPHYS MACHINE', 2200); }
    if (wld.hyd > 40) wld.lowWarned = false;
    const hh = Math.floor(wld.gameMin / 60), mm = Math.floor(wld.gameMin % 60);
    const icon = nightK > 0.6 && wld.weather !== 'rain' ? '\u263E' : WEATHER_ICON[wld.weather];
    const key = `${hh}:${mm}|${icon}|${Math.ceil(wld.hyd)}|${Math.ceil(wld.ice)}|${wld.save.cash}|${wld.wpn >= 0 ? wld.ammo[wld.wpn] : -1}`;
    if (key === hudKey) return; hudKey = key;
    $('clock').innerHTML = `<small>${icon}</small> ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
    ($('hyd').firstElementChild as HTMLElement).style.width = wld.hyd + '%';
    $('hyd').style.opacity = wld.hyd < 25 && Math.floor(performance.now() / 300) % 2 ? '0.4' : '1';
    ($('ice').firstElementChild as HTMLElement).style.width = wld.ice + '%';
    $('ice').style.visibility = wld.ice > 0 ? 'visible' : 'hidden';
    $('cash').innerHTML = `<small>$</small>${String(wld.save.cash).padStart(6, '0')}`;
    $('wAmmo').textContent = wld.wpn >= 0 ? wld.ammoText(wld.wpn) : '';
  }
}
