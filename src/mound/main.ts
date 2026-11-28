// BONUS: FREE ROAM. A 3D Orange Mound and Midtown you unlock by beating the game: walk around as Mane, drive
// Big Blue, run ribs for Uncle T, find the gold cans. Three.js, its own page, loaded only when you go there.
import * as THREE from 'three';
import { buildWorld, MAP_SCALE } from './world';
import { BOUNDS, zoneAt, type Zone } from './layout';
import { Colliders } from './collide';
import { Input } from './input';
import { Sound } from './sound';
import { Traffic, type Car } from './traffic';
import { animateWalk, makeBeam, makeBigBlue, makeDog, makeGoldCan, makeMane, makePerson, makeTag, type Rig } from './models';
import { skyTex } from './textures';

const $ = (id: string) => document.getElementById(id)!;
const SAVE = 'memphys-mane:v1';
const MOUND_SAVE = 'memphys-mane:v1:mound';

interface MoundSave { cans: number[]; bestRun: number; runs: number }
function readSave(): MoundSave { try { return { cans: [], bestRun: 0, runs: 0, ...JSON.parse(localStorage.getItem(MOUND_SAVE) || '{}') }; } catch { return { cans: [], bestRun: 0, runs: 0 }; } }
function writeSave(s: MoundSave) { try { localStorage.setItem(MOUND_SAVE, JSON.stringify(s)); } catch { /* private mode */ } }
function unlocked() {
  if (new URLSearchParams(location.search).has('unlock')) return true;
  try { return !!JSON.parse(localStorage.getItem(SAVE) || '{}')['m10-the-source']; } catch { return false; }
}

const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
const lowSpec = isTouch || Math.min(screen.width, screen.height) < 700;
if (isTouch) document.body.classList.add('touch');

if (!unlocked()) { $('loading').style.display = 'none'; $('locked').style.display = 'flex'; }
else void boot();

async function boot() {
  // let the loading card paint before the heavy build
  await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 30)));

  // ---------- renderer, scene, light
  const renderer = new THREE.WebGLRenderer({ antialias: !lowSpec, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, lowSpec ? 1.25 : 1.5));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  $('view').appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const FOG = lowSpec ? 260 : 380;
  scene.fog = new THREE.Fog('#f2b98a', FOG * 0.35, FOG);
  scene.background = new THREE.Color('#f2b98a');
  const camera = new THREE.PerspectiveCamera(62, 1, 0.3, FOG + 60);

  // golden hour over Memphis: low warm sun from the west, purple sky up top
  const sky = new THREE.Mesh(new THREE.SphereGeometry(FOG + 20, 16, 12), new THREE.MeshBasicMaterial({ map: skyTex(), side: THREE.BackSide, fog: false, depthWrite: false }));
  scene.add(sky);
  const sunDisc = new THREE.Mesh(new THREE.CircleGeometry(16, 20), new THREE.MeshBasicMaterial({ color: '#fff0c0', fog: false }));
  scene.add(sunDisc);
  scene.add(new THREE.HemisphereLight('#a8b8ff', '#c08050', 1.25));
  const sun = new THREE.DirectionalLight('#ffd6a0', 2.4);
  const SUN_DIR = new THREE.Vector3(-0.62, 0.42, 0.28).normalize();
  sun.castShadow = true;
  sun.shadow.mapSize.set(lowSpec ? 1024 : 2048, lowSpec ? 1024 : 2048);
  const S = lowSpec ? 55 : 80;
  Object.assign(sun.shadow.camera, { left: -S, right: S, top: S, bottom: -S, near: 1, far: 400 });
  sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target);

  const world = buildWorld(lowSpec);
  scene.add(world.root);
  const C: Colliders = world.colliders;
  const traffic = new Traffic(scene, lowSpec ? 14 : 22, lowSpec ? 26 : 40);
  const save = readSave();

  // ---------- Mane, Big Blue, the people at the Pit
  const mane = makeMane(); scene.add(mane.root);
  const blue = makeBigBlue(); scene.add(blue.root);
  const P = { x: world.playerSpawn.x, z: world.playerSpawn.z, y: 0, vy: 0, yaw: world.playerSpawn.yaw, phase: 0, grounded: true };
  const car = { x: world.carSpawn.x, z: world.carSpawn.z, yaw: world.carSpawn.yaw, v: 0, steer: 0, roll: 0, pitch: 0 };
  let mode: 'foot' | 'car' = 'foot';
  let maneMode = 0; // seconds of the gold glow (faster on foot and in the car)

  const uncleT = makePerson(5, { skin: '#4e2f1b', top: '#e9e4d8', apron: true, cap: '#1a1020' });
  uncleT.root.position.set(world.pitCounter.x, 0, world.pitCounter.z - 1); scene.add(uncleT.root);
  const tagT = makeTag("UNCLE T"); tagT.position.set(world.pitCounter.x, 2.6, world.pitCounter.z - 1); scene.add(tagT);
  const malik = makePerson(9, { skin: '#6b4226', top: '#2a5bb8', cap: '#f5c542', scale: 0.85 });
  malik.root.position.set(276, 0, 30); malik.root.rotation.y = Math.PI / 2; scene.add(malik.root);
  const tagM = makeTag('MALIK'); tagM.position.set(276, 2.3, 30); scene.add(tagM);
  const dog = makeDog(); scene.add(dog.root);
  const D = { x: 366, z: 142, yaw: 0, phase: 0, barkAt: 0 };

  // ---------- markers: Rib Run start, delivery beam, gold cans
  const runMarker = makeBeam('#d43a3a'); runMarker.position.set(world.runStart.x, 0, world.runStart.z); scene.add(runMarker);
  const runTag = makeTag('RIB RUN', '#ff9a7a'); runTag.position.set(runMarker.position.x, 3.2, runMarker.position.z); scene.add(runTag);
  const dropBeam = makeBeam('#f5c542'); dropBeam.visible = false; scene.add(dropBeam);
  const cans = world.canSpots.map(([x, z], i) => {
    // nudge a can out of anything solid
    const p = { x, z }; C.resolve(p, 0.6);
    const g = makeGoldCan(); g.position.set(p.x, 0, p.z); g.visible = !save.cans.includes(i); scene.add(g);
    return { g, x: p.x, z: p.z, i };
  });

  // smoke from Uncle T's smoker
  const smokeMat = new THREE.SpriteMaterial({ color: '#d8d0c8', transparent: true, opacity: 0.5, depthWrite: false });
  const smoke = Array.from({ length: 14 }, (_, i) => { const s = new THREE.Sprite(smokeMat.clone()); s.userData.t = i / 14; scene.add(s); return s; });

  // ---------- HUD
  const mapCanvas = $('map') as HTMLCanvasElement;
  const mapG = mapCanvas.getContext('2d')!;
  const bubbles = $('bubbles');
  type Bubble = { el: HTMLElement; pos: () => THREE.Vector3; until: number };
  const live: Bubble[] = [];
  function say(who: string, line: string, pos: () => THREE.Vector3, ms = 3200) {
    // one bubble per speaker
    for (const b of live) if (b.el.dataset.who === who) b.until = 0;
    const el = document.createElement('div'); el.className = 'bubble'; el.dataset.who = who;
    el.innerHTML = `<b>${who}</b>`; el.appendChild(document.createTextNode(line));
    bubbles.appendChild(el);
    live.push({ el, pos, until: performance.now() + ms });
    Sound.sfx('blip', 0.35);
  }
  let toastTimer = 0;
  function toast(big: string, small = '', ms = 2600) {
    $('toast').innerHTML = `${big}${small ? `<small>${small}</small>` : ''}`;
    $('toast').style.opacity = '1';
    clearTimeout(toastTimer); toastTimer = window.setTimeout(() => ($('toast').style.opacity = '0'), ms);
  }
  let zoneShown: Zone | '' = '', zoneTimer = 0;
  function showZone(z: Zone) {
    if (z === zoneShown) return;
    zoneShown = z; $('zone').textContent = z; $('zone').style.opacity = '1';
    clearTimeout(zoneTimer); zoneTimer = window.setTimeout(() => ($('zone').style.opacity = '0'), 3200);
  }
  const STATIONS: [string, string][] = [['K-MOUND 101.9 · DEEP BLUES', 'music_beale'], ['THE PIT 88.7 · BACK DOOR SOUL', 'music_backdoor'], ['BLUFF CITY 95.5 · BRIDGE RUN', 'music_bridge'], ['M-TOWN 104.1 · LOOP RADIO', 'music_loop'], ['WHOOP 99.1 · CONVOY CRUNK', 'music_convoy'], ['RADIO OFF', '']];
  let station = 1, radioTimer = 0;
  function tune(i: number) {
    station = (i + STATIONS.length) % STATIONS.length;
    $('radio').textContent = STATIONS[station][0]; $('radio').style.opacity = '1';
    clearTimeout(radioTimer); radioTimer = window.setTimeout(() => ($('radio').style.opacity = '0'), 2200);
    Sound.sfx('radio', 0.4);
    void Sound.music(STATIONS[station][1], 0.32);
  }
  function stats() {
    $('stats').textContent = `GOLD CANS ${save.cans.length}/${cans.length}` + (save.bestRun ? `  ·  BEST RUN $${save.bestRun}` : '');
  }
  stats();

  // ---------- Rib Run: five hot plates, the clock, and how clean you drive
  const run = { on: false, stops: [] as typeof world.deliveries, i: 0, time: 0, fresh: 100, cash: 0, customer: null as Rig | null };
  function startRun() {
    const pool = [...world.deliveries].sort(() => Math.random() - 0.5);
    run.stops = pool.slice(0, 5); run.i = 0; run.fresh = 100; run.cash = 0; run.on = true;
    setStopTime();
    say('UNCLE T', mode === 'car' ? 'Five plates, hot. Don\'t you dare spill my sauce.' : 'Five plates, hot. Take Big Blue, she right there.', () => headPos(uncleT.root, 2.4), 3600);
    Sound.sfx('select', 0.6);
    $('timer').style.display = 'block';
    runMarker.visible = false; runTag.visible = false;
  }
  function setStopTime() {
    const s = run.stops[run.i];
    const from = mode === 'car' ? car : P;
    run.time = Math.hypot(s.x - from.x, s.z - from.z) / 10 + 18 + (run.i === 0 && mode === 'foot' ? 8 : 0);
    dropBeam.position.set(s.x, 0, s.z); dropBeam.visible = true;
    $('obj').textContent = `RIB RUN ${run.i + 1}/5: ${s.name}`;
  }
  function endRun(done: boolean) {
    run.on = false; dropBeam.visible = false; $('timer').style.display = 'none';
    runMarker.visible = true; runTag.visible = true;
    if (done) {
      save.runs++;
      const best = run.cash > save.bestRun; if (best) save.bestRun = run.cash;
      writeSave(save); stats();
      toast(`RIB RUN DONE: $${run.cash}`, best ? 'NEW BEST! UNCLE T IS PROUD.' : 'UNCLE T SAYS COME BACK TOMORROW.', 4000);
      Sound.sfx('ding', 0.7);
    } else { toast('THE RIBS GOT COLD', 'HEAD BACK TO UNCLE T\'S PIT TO TRY AGAIN', 3500); Sound.sfx('whiff', 0.6); }
    $('obj').textContent = 'RIB RUN: SEE UNCLE T AT THE PIT (PARK & AIRWAYS)';
  }
  function deliver() {
    const s = run.stops[run.i];
    const tip = Math.round(run.fresh / 10 + run.time / 2);
    run.cash += 20 + tip;
    // the customer walks out to the curb
    if (run.customer) scene.remove(run.customer.root);
    const c = makePerson(run.i * 13 + s.name.length);
    c.root.position.set(s.x, 0, s.z); scene.add(c.root); run.customer = c;
    say(s.who, s.line, () => headPos(c.root, 2.3), 3800);
    toast(`+$${20 + tip}`, `TIP $${tip}`, 1500);
    Sound.sfx('eat', 0.6);
    run.i++;
    if (run.i >= run.stops.length) endRun(true); else setStopTime();
  }
  $('obj').textContent = 'RIB RUN: SEE UNCLE T AT THE PIT (PARK & AIRWAYS)';

  // ---------- talk lines
  const UNCLE_T = ['Smoker been goin\' since four this morning.', 'You find all them gold cans yet? Malik say there\'s twelve.', 'Orange Mound been here since 1890. Built it ourselves.', 'Bring Big Blue back without a scratch. I mean it.'];
  const MALIK = ['There\'s a can under the water tower. I\'m just sayin\'.', 'Somebody left a can on the fifty-yard line at Mound High.', 'Check the trestle on Cooper. Look UP, then look DOWN.', 'The Square got a can by the 901 wall, mane.', 'Pothole found one on the train tracks. He won\'t share.'];
  const DODGE = ['AYE, WATCH IT!', 'MANE!', 'SLOW DOWN, CAN!', 'I SAW THAT!', 'IS THAT BIG BLUE?!', 'NOT TODAY!', 'BOY!'];
  let tIdx = 0, mIdx = 0, ringLatch = false;

  // ---------- controls
  Input.attach(renderer.domElement);
  Input.stickEl = $('stick'); Input.knobEl = $('stick').querySelector('i')!;
  Input.bindButton($('bAction'), 'action'); Input.bindButton($('bJump'), 'jump'); Input.bindButton($('bJump'), 'brake');
  Input.bindButton($('bSprint'), 'sprint'); Input.bindButton($('bRadio'), 'radio'); Input.bindButton($('bMenu'), 'menu');
  const help = isTouch
    ? 'LEFT THUMB MOVES (AND DRIVES). DRAG THE RIGHT SIDE TO LOOK. ACTION GETS IN AND OUT OF BIG BLUE AND TALKS. BRAKE IS THE HANDBRAKE.'
    : 'WASD OR ARROWS MOVE AND DRIVE · E GET IN/OUT, TALK · SPACE JUMP/HANDBRAKE · SHIFT RUN · R RADIO · H HORN · DRAG THE MOUSE (OR J/L) TO LOOK · ESC PAUSE';
  $('startHelp').textContent = help; $('menuHelp').textContent = help;

  let paused = true;
  $('loading').style.display = 'none';
  $('start').style.display = 'flex';
  $('go').addEventListener('click', () => {
    Sound.unlock(); $('start').style.display = 'none'; paused = false;
    void Sound.music('music_pitstop', 0.18);
    showZone(zoneAt(P.x, P.z));
    say('UNCLE T', 'Free roam, nephew. City\'s yours. Ribs ready when you are.', () => headPos(uncleT.root, 2.4), 4200);
    // iPhone: try to go full screen where allowed
    const el = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => void };
    if (isTouch) { try { void (el.requestFullscreen?.() ?? el.webkitRequestFullscreen?.()); } catch { /* not allowed */ } }
  });
  const openMenu = () => { paused = true; $('menu').style.display = 'flex'; $('mSound').textContent = Sound.muted ? 'SOUND OFF' : 'SOUND ON'; Sound.engine(false); };
  $('mResume').addEventListener('click', () => { paused = false; $('menu').style.display = 'none'; Input.clearPressed(); });
  $('mSound').addEventListener('click', () => { $('mSound').textContent = Sound.toggleMute() ? 'SOUND OFF' : 'SOUND ON'; });
  document.addEventListener('visibilitychange', () => { if (document.hidden && !paused) openMenu(); });

  // ---------- camera
  let camYaw = P.yaw + Math.PI, camPitch = 0.28;
  const camPos = new THREE.Vector3(P.x, 4, P.z + 6);
  let shake = 0;

  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.fov = w / h < 1.5 ? 70 : 62; camera.updateProjectionMatrix();
  }
  resize();
  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', () => setTimeout(resize, 300));

  const v3 = new THREE.Vector3();
  function headPos(o: THREE.Object3D, h: number) { return v3.set(o.position.x, h, o.position.z).clone(); }

  // ---------- the loop
  let last = performance.now();
  let fps = 60, quality = 1;
  function frame(now: number) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    fps = fps * 0.95 + (1 / Math.max(dt, 0.001)) * 0.05;
    Input.poll();
    if (Input.consume('menu')) { if (paused && $('menu').style.display === 'flex') { paused = false; $('menu').style.display = 'none'; } else if (!paused) openMenu(); }
    if (!paused) step(dt, now);
    render(now);
    // on a struggling phone, drop the resolution a notch once
    if (quality === 1 && now > 8000 && fps < 28 && !paused) { quality = 0; renderer.setPixelRatio(Math.min(window.devicePixelRatio, 0.9)); resize(); }
  }

  function step(dt: number, now: number) {
    const [cdx, cdy] = Input.takeCam();
    camYaw -= cdx * 0.006; camPitch = Math.max(0.05, Math.min(0.9, camPitch + cdy * 0.004));
    maneMode = Math.max(0, maneMode - dt);
    mane.glow!.visible = maneMode > 0;

    const near = (x: number, z: number, r: number) => Math.hypot(P.x - x, P.z - z) < r;
    let prompt = '';
    const actor = mode === 'car' ? car : P;

    if (mode === 'foot') {
      // walk relative to the camera
      const fx = Math.sin(camYaw + Math.PI), fz = Math.cos(camYaw + Math.PI); // camera looks along camYaw+PI... see camera()
      const rx = -fz, rz = fx;
      let mx = fx * Input.y + rx * Input.x, mz = fz * Input.y + rz * Input.x;
      const mag = Math.min(1, Math.hypot(mx, mz));
      if (mag > 0.01) { const l = Math.hypot(mx, mz); mx /= l; mz /= l; }
      const run_ = Input.isDown('sprint') || (isTouch && mag > 0.95);
      const speed = (run_ ? 8.5 : 5) * (maneMode > 0 ? 1.5 : 1) * mag;
      P.x += mx * speed * dt; P.z += mz * speed * dt;
      if (mag > 0.05) {
        const want = Math.atan2(mx, mz);
        let d = want - P.yaw; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
        P.yaw += d * Math.min(1, dt * 12);
        P.phase += dt * speed * 1.9;
      }
      if (Input.consume('jump') && P.grounded) { P.vy = 6.5; P.grounded = false; Sound.sfx('jump', 0.4); }
      P.vy -= 20 * dt; P.y += P.vy * dt;
      if (P.y <= 0) { if (!P.grounded && P.vy < -4) Sound.sfx('land', 0.3); P.y = 0; P.vy = 0; P.grounded = true; }
      C.resolve(P, 0.42, P.y);
      // cars and Big Blue are solid
      for (const c of traffic.cars) pushOut(P, c.x, c.z, c.yaw, 0.42);
      pushOut(P, car.x, car.z, car.yaw, 0.42);
      P.x = Math.max(BOUNDS.x0, Math.min(BOUNDS.x1, P.x)); P.z = Math.max(BOUNDS.z0, Math.min(BOUNDS.z1, P.z));
      mane.root.position.set(P.x, P.y, P.z); mane.root.rotation.y = P.yaw;
      animateWalk(mane, P.phase, P.grounded ? Math.min(1, speed / 5) : 0.3, 0.08);
      if (!P.grounded) { mane.legL.rotation.x = -0.6; mane.legR.rotation.x = 0.4; mane.armL.rotation.x = mane.armR.rotation.x = -2.4; }

      // what can I do here?
      const door = doorPos();
      if (Math.hypot(P.x - door.x, P.z - door.z) < 3.2) prompt = 'GET IN BIG BLUE';
      else if (near(uncleT.root.position.x, uncleT.root.position.z, 3.2)) prompt = 'TALK TO UNCLE T';
      else if (near(malik.root.position.x, malik.root.position.z, 3.2)) prompt = 'TALK TO MALIK';
      if (Input.consume('action')) {
        if (prompt === 'GET IN BIG BLUE') enterCar();
        else if (prompt === 'TALK TO UNCLE T') say('UNCLE T', UNCLE_T[tIdx++ % UNCLE_T.length], () => headPos(uncleT.root, 2.4));
        else if (prompt === 'TALK TO MALIK') say('MALIK', MALIK[mIdx++ % MALIK.length], () => headPos(malik.root, 2.1));
      }
      Sound.engine(false);
    } else {
      driveCar(dt);
      prompt = Math.abs(car.v) < 6 ? 'GET OUT' : '';
      if (Input.consume('action') && Math.abs(car.v) < 6) exitCar();
      if (Input.consume('radio')) tune(station + 1);
      if (Input.consume('horn')) Sound.sfx('horn', 0.5);
      P.x = car.x; P.z = car.z;
    }
    Input.consume('jump'); Input.consume('radio'); Input.consume('horn');
    // Big Blue sits where she was left, wheels and all
    blue.root.position.set(car.x, 0, car.z);
    blue.root.rotation.set(car.pitch, car.yaw, car.roll, 'YXZ');

    // Rib Run
    // step (or drive) into the red ring to start; you have to leave it before it'll start again
    const inRing = Math.hypot(actor.x - runMarker.position.x, actor.z - runMarker.position.z) < 3.2;
    if (!run.on && inRing && !ringLatch) startRun();
    ringLatch = inRing;
    if (run.on) {
      run.time -= dt;
      const s = run.stops[run.i];
      $('timerT').textContent = `${Math.floor(Math.max(0, run.time) / 60)}:${String(Math.floor(Math.max(0, run.time) % 60)).padStart(2, '0')}`;
      $('timerS').textContent = `$${run.cash} · ${Math.round(Math.hypot(s.x - actor.x, s.z - actor.z))} M`;
      ($('fresh').firstElementChild as HTMLElement).style.width = run.fresh + '%';
      if (Math.hypot(s.x - actor.x, s.z - actor.z) < 4.5 && (mode === 'foot' || Math.abs(car.v) < 5)) deliver();
      else if (run.time <= 0) endRun(false);
    }

    // gold cans
    for (const c of cans) {
      if (!c.g.visible) continue;
      c.g.rotation.y += dt * 2.4; c.g.position.y = Math.sin(now / 300 + c.i) * 0.15;
      if (Math.hypot(c.x - actor.x, c.z - actor.z) < (mode === 'car' ? 3 : 1.4)) {
        c.g.visible = false; save.cans.push(c.i); writeSave(save); stats();
        maneMode = 10; Sound.sfx('sip', 0.7); Sound.sfx('maneMode', 0.4);
        const n = save.cans.length;
        toast(n === cans.length ? 'ALL 12 GOLD CANS!' : `GOLD CAN ${n}/${cans.length}`, n === cans.length ? 'THE WATER REMEMBERS. ROYAL BY NATURE.' : 'MANE MODE: 10 SECONDS OF EXTRA SPEED');
      }
    }

    // Pothole: trots after Mane when he's close, otherwise naps by the Pit
    {
      const dx = P.x - D.x, dz = P.z - D.z, d = Math.hypot(dx, dz);
      let sp = 0;
      if (mode === 'foot' && d < 16 && d > 2.2) { sp = Math.min(7, d * 1.4); D.yaw = Math.atan2(dx, dz); }
      else if (d >= 16 && Math.hypot(366 - D.x, 142 - D.z) > 1) { sp = 3; D.yaw = Math.atan2(366 - D.x, 142 - D.z); }
      D.x += Math.sin(D.yaw) * sp * dt; D.z += Math.cos(D.yaw) * sp * dt;
      C.resolve(D, 0.4);
      D.phase += sp * dt * 3;
      animateWalk(dog, D.phase, Math.min(1, sp / 3), 0.04);
      dog.root.position.set(D.x, 0, D.z); dog.root.rotation.y = D.yaw;
      if (mode === 'foot' && d < 5 && now > D.barkAt) { D.barkAt = now + 9000 + Math.random() * 6000; Sound.sfx('bark', 0.35); }
    }

    // traffic and people
    const threat = mode === 'car' ? { x: car.x, z: car.z, vx: Math.sin(car.yaw) * car.v, vz: Math.cos(car.yaw) * car.v } : null;
    traffic.update(dt, [{ x: car.x, z: car.z, r: 1.2 }, ...(mode === 'foot' ? [{ x: P.x, z: P.z, r: 0.5 }] : [])],
      (c: Car) => { if (Math.hypot(c.x - P.x, c.z - P.z) < 30) { Sound.sfx('horn', 0.25, c.aether ? 1.3 : 1); say(c.aether ? 'AETHERCAR' : 'DRIVER', c.aether ? 'RECALCULATING...' : 'MOVE, MANE!', () => new THREE.Vector3(c.x, 2.4, c.z), 1800); } },
      (p) => { if (Math.random() < 0.6) say('', DODGE[Math.floor(Math.random() * DODGE.length)], () => new THREE.Vector3(p.x, 2.4, p.z), 1400); }, threat);

    // smoke
    for (const s of smoke) {
      s.userData.t = (s.userData.t + dt * 0.12) % 1;
      const u = s.userData.t;
      s.position.set(world.smoke.x + Math.sin(u * 7 + now / 900) * u * 2, world.smoke.y + u * 12, world.smoke.z - u * 4);
      s.scale.setScalar(1 + u * 5);
      (s.material as THREE.SpriteMaterial).opacity = 0.45 * (1 - u);
    }

    // zone card, prompt, markers
    showZone(zoneAt(actor.x, actor.z));
    $('prompt').style.display = prompt && !(isTouch && mode === 'car') ? 'block' : 'none';
    $('prompt').textContent = (isTouch ? '' : 'E · ') + prompt;
    $('bAction').textContent = prompt ? prompt.split(' ').slice(0, 2).join(' ') : mode === 'car' ? '—' : 'TALK';
    $('bJump').textContent = mode === 'car' ? 'BRAKE' : 'JUMP';
    $('bSprint').textContent = mode === 'car' ? 'HORN' : 'RUN';
    $('bRadio').style.display = mode === 'car' ? 'flex' : 'none';
    if (mode === 'car' && Input.isDown('sprint')) { Input.release('sprint'); Input.press('horn'); }
    runMarker.rotation.y += dt; dropBeam.rotation.y -= dt;

    camera_(dt);
    shake = Math.max(0, shake - dt * 2);
  }

  // ---------- driving
  function driveCar(dt: number) {
    const top = (maneMode > 0 ? 34 : 26);
    const thr = Input.y, steer = Input.x, hand = Input.isDown('brake');
    if (thr > 0.05) car.v += (car.v < 0 ? 22 : 10 * (1 - Math.max(0, car.v) / (top * 1.05))) * thr * dt;
    else if (thr < -0.05) car.v += (car.v > 0.5 ? -24 : -7) * -thr * dt * (car.v > 0.5 ? 1 : 1) * (car.v > -8 ? 1 : 0);
    else car.v -= Math.sign(car.v) * Math.min(Math.abs(car.v), 3.5 * dt);
    if (hand) car.v -= Math.sign(car.v) * Math.min(Math.abs(car.v), 16 * dt);
    car.v = Math.max(-8, Math.min(top, car.v));
    car.steer += (steer - car.steer) * Math.min(1, dt * 8);
    const grip = Math.min(1, Math.abs(car.v) / 5);
    const rate = car.steer * (hand ? 2.6 : 1.9) * grip / (1 + Math.abs(car.v) / 40) * Math.sign(car.v || 1);
    car.yaw -= rate * dt;
    const ox = car.x, oz = car.z;
    car.x += Math.sin(car.yaw) * car.v * dt; car.z += Math.cos(car.yaw) * car.v * dt;
    // body roll and dive, for feel
    car.roll += ((car.steer * car.v) / 60 - car.roll) * Math.min(1, dt * 6);
    car.pitch += ((thr > 0 ? -0.015 : hand || thr < 0 ? 0.03 : 0) * Math.min(1, Math.abs(car.v) / 10) - car.pitch) * Math.min(1, dt * 5);
    // collide: two circles down the car's length
    const fx = Math.sin(car.yaw), fz = Math.cos(car.yaw);
    let hit = false;
    for (const s of [1.45, -1.45]) {
      const p = { x: car.x + fx * s, z: car.z + fz * s };
      const r = C.resolve(p, 1.05);
      if (r.hit) { car.x += p.x - (car.x + fx * s); car.z += p.z - (car.z + fz * s); hit = true; }
    }
    for (const c of traffic.cars) {
      const dx = car.x - c.x, dz = car.z - c.z, d = Math.hypot(dx, dz);
      if (d < 2.6 && d > 0.01) { car.x += (dx / d) * (2.6 - d); car.z += (dz / d) * (2.6 - d); c.bump = 0.5; c.speed = 0; hit = true; }
    }
    car.x = Math.max(BOUNDS.x0, Math.min(BOUNDS.x1, car.x)); car.z = Math.max(BOUNDS.z0, Math.min(BOUNDS.z1, car.z));
    if (hit) {
      const moved = Math.hypot(car.x - ox, car.z - oz) / Math.max(dt, 1e-3);
      if (Math.abs(car.v) > 7) { Sound.sfx('crash', Math.min(0.7, Math.abs(car.v) / 30)); shake = Math.min(1, Math.abs(car.v) / 20); if (run.on) run.fresh = Math.max(0, run.fresh - Math.min(15, Math.abs(car.v) / 2)); }
      car.v = Math.sign(car.v) * Math.min(Math.abs(car.v) * 0.5, moved);
    }
    if (hand && Math.abs(car.v) > 12 && Math.abs(car.steer) > 0.5 && Math.random() < dt * 3) Sound.sfx('skid', 0.25);
    for (const w of blue.wheels) w.rotation.x += (car.v * dt) / 0.38;
    blue.wheels[2].rotation.y = blue.wheels[3].rotation.y = -car.steer * 0.45; // front wheels
    blue.brake.color.set(thr < -0.05 || hand ? '#ff2020' : '#8a1010');
    Sound.engine(true, Math.min(1, Math.abs(car.v) / 26), Math.abs(thr));
    const mph = Math.round(Math.abs(car.v) * 2.237);
    $('mph').textContent = String(mph);
  }
  function doorPos() {
    // driver's side is the left of the car
    const fx = Math.sin(car.yaw), fz = Math.cos(car.yaw);
    return { x: car.x + fz * 1.5 + fx * 0.3, z: car.z - fx * 1.5 + fz * 0.3 };
  }
  function enterCar() {
    mode = 'car'; mane.root.visible = false; car.v = 0;
    $('speedo').style.display = 'block';
    Sound.sfx('select', 0.4);
    tune(station);
    camYaw = car.yaw + Math.PI;
  }
  function exitCar() {
    mode = 'foot'; mane.root.visible = true;
    const d = doorPos(); P.x = d.x; P.z = d.z; P.yaw = car.yaw - Math.PI / 2; P.y = 0;
    C.resolve(P, 0.42);
    $('speedo').style.display = 'none';
    Sound.engine(false);
    void Sound.music('music_pitstop', 0.18);
    car.v = 0;
  }
  function pushOut(p: { x: number; z: number }, cx: number, cz: number, yaw: number, r: number) {
    // a car is a box about 2 x 5: work in its frame
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    const dx = p.x - cx, dz = p.z - cz;
    const lf = dx * fx + dz * fz, ls = dx * fz - dz * fx;
    const hl = 2.5 + r, hw = 1 + r;
    if (Math.abs(lf) < hl && Math.abs(ls) < hw) {
      const pf = hl - Math.abs(lf), ps = hw - Math.abs(ls);
      if (pf < ps) { p.x += fx * pf * Math.sign(lf || 1); p.z += fz * pf * Math.sign(lf || 1); }
      else { p.x += fz * ps * Math.sign(ls || 1); p.z += -fx * ps * Math.sign(ls || 1); }
    }
  }

  // ---------- camera: behind Mane or Big Blue, swings around behind you when you move
  function camera_(dt: number) {
    const tx = mode === 'car' ? car.x : P.x, tz = mode === 'car' ? car.z : P.z;
    const ty = mode === 'car' ? 1.4 : 1.1 + P.y * 0.6;
    const dist = mode === 'car' ? 9 + Math.abs(car.v) * 0.08 : 5.5;
    const behind = mode === 'car' ? (car.v < -1 ? car.yaw : car.yaw + Math.PI) : P.yaw + Math.PI;
    const moving = mode === 'car' ? Math.abs(car.v) > 1 : Math.hypot(Input.x, Input.y) > 0.1 && Input.y > -0.3;
    if (!Input.dragging && moving) {
      let d = behind - camYaw; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
      camYaw += d * Math.min(1, dt * (mode === 'car' ? 3 : 1.2));
    }
    const pitch = mode === 'car' && !Input.dragging ? Math.max(camPitch, 0.2) : camPitch;
    const want = new THREE.Vector3(tx + Math.sin(camYaw) * Math.cos(pitch) * dist, ty + Math.sin(pitch) * dist + 0.8, tz + Math.cos(camYaw) * Math.cos(pitch) * dist);
    // keep the camera out of walls: walk it in until it's clear
    const probe = { x: want.x, z: want.z };
    for (let i = 0; i < 6; i++) {
      probe.x = tx + (want.x - tx) * (1 - i * 0.15); probe.z = tz + (want.z - tz) * (1 - i * 0.15);
      if (C.free(probe.x - 0.3, probe.z - 0.3, probe.x + 0.3, probe.z + 0.3)) break;
    }
    want.x = probe.x; want.z = probe.z;
    camPos.lerp(want, Math.min(1, dt * (mode === 'car' ? 8 : 10)));
    camera.position.copy(camPos);
    if (shake > 0) camera.position.add(new THREE.Vector3((Math.random() - 0.5) * shake * 0.5, (Math.random() - 0.5) * shake * 0.5, 0));
    camera.lookAt(tx, ty + 0.6, tz);
  }

  function render(now: number) {
    // the sun and its shadow box follow the action
    const tx = mode === 'car' ? car.x : P.x, tz = mode === 'car' ? car.z : P.z;
    sun.position.set(tx + SUN_DIR.x * 200, SUN_DIR.y * 200, tz + SUN_DIR.z * 200);
    sun.target.position.set(tx, 0, tz);
    sky.position.copy(camera.position);
    sunDisc.position.copy(camera.position).addScaledVector(SUN_DIR, FOG - 20); sunDisc.position.y = camera.position.y + FOG * 0.12; sunDisc.lookAt(camera.position);
    renderer.render(scene, camera);
    // speech bubbles follow their speakers
    const w = window.innerWidth, h = window.innerHeight;
    for (let i = live.length - 1; i >= 0; i--) {
      const b = live[i];
      if (now > b.until) { b.el.remove(); live.splice(i, 1); continue; }
      const p = b.pos().project(camera);
      const vis = p.z < 1 && Math.abs(p.x) < 1.1 && Math.abs(p.y) < 1.1;
      b.el.style.display = vis ? 'block' : 'none';
      b.el.style.left = ((p.x + 1) / 2) * w + 'px'; b.el.style.top = ((1 - p.y) / 2) * h + 'px';
    }
    drawMap();
  }

  function drawMap() {
    const W = mapCanvas.width, H = mapCanvas.height, k = 1.1; // map pixels per hud pixel
    const tx = mode === 'car' ? car.x : P.x, tz = mode === 'car' ? car.z : P.z;
    mapG.save();
    mapG.fillStyle = '#1a2614'; mapG.fillRect(0, 0, W, H);
    mapG.translate(W / 2, H / 2);
    // rotate so up on the map is the way the camera looks
    const look = camYaw + Math.PI;
    mapG.rotate(look - Math.PI);
    mapG.scale(k, k);
    mapG.drawImage(world.minimap, -(tx - BOUNDS.x0) * MAP_SCALE, -(tz - BOUNDS.z0) * MAP_SCALE);
    const dot = (x: number, z: number, c: string, r = 3) => { mapG.fillStyle = c; mapG.beginPath(); mapG.arc((x - tx) * MAP_SCALE, (z - tz) * MAP_SCALE, r, 0, Math.PI * 2); mapG.fill(); };
    dot(world.pitCounter.x, world.pitCounter.z, '#d43a3a', 3.5);
    if (mode === 'foot') dot(car.x, car.z, '#5ca0ff', 3);
    mapG.restore();
    // the drop-off: on the map, or pinned to the edge
    if (run.on) {
      const s = run.stops[run.i];
      const dx = (s.x - tx) * MAP_SCALE * k, dz = (s.z - tz) * MAP_SCALE * k;
      // same rotation as the map: (x,y) -> (x cos t - y sin t, x sin t + y cos t)
      const t = look - Math.PI;
      let px = dx * Math.cos(t) - dz * Math.sin(t), pz = dx * Math.sin(t) + dz * Math.cos(t);
      const l = Math.hypot(px, pz), R = W / 2 - 8;
      if (l > R) { px *= R / l; pz *= R / l; }
      mapG.fillStyle = '#f5c542'; mapG.strokeStyle = '#000'; mapG.lineWidth = 2;
      mapG.beginPath(); mapG.arc(W / 2 + px, H / 2 + pz, 5, 0, Math.PI * 2); mapG.fill(); mapG.stroke();
    }
    // you: an arrow that points where you face
    const face = (mode === 'car' ? car.yaw : P.yaw);
    mapG.save(); mapG.translate(W / 2, H / 2); mapG.rotate(look - face);
    mapG.fillStyle = '#fff1a8'; mapG.strokeStyle = '#000'; mapG.lineWidth = 1.5;
    mapG.beginPath(); mapG.moveTo(0, -7); mapG.lineTo(5, 5); mapG.lineTo(0, 2); mapG.lineTo(-5, 5); mapG.closePath(); mapG.fill(); mapG.stroke();
    mapG.restore();
  }

  requestAnimationFrame((t) => { last = t; frame(t); });
  // a hook for testing
  (window as unknown as { __mound: unknown }).__mound = { P, car, run, cans, get mode() { return mode; }, enterCar, exitCar, startRun, camera, renderer, setCam: (y: number, p: number) => { camYaw = y; camPitch = p; } };
}
