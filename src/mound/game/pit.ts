// Moved out of main.ts boot() unchanged (tools/mound/split-main.cjs); shared names go through wld (game/ctx.ts).
import { parkGolfCarts } from '../golfcarts';
import * as THREE from 'three';
import { MAP_SCALE } from '../world';
import { dropFrame, liftFrame, footingAt, surfaceY, groundY, roadDeck, nodeDeck, railDeck, surveyY, dipWalls } from '../terrain';
import { bridgeOpen, toSU, PW, deckY, DX, DZ, STOP } from '../bridge';
import { inLanes } from '../lanes';
import { REAL_ZONES } from '../real';
import { BOUNDS, zoneAt } from '../layout';
import { Input } from '../input';
import { type Car, type Ped } from '../traffic';
import { handOf, makeBigBlue, makeDog, makeMane, makePerson, makeTag, optimizeCar, type CarModel, type Rig } from '../models';
import { MOON_FIX } from '../sunset';
import { furnitureNear, HYDRANTS } from '../streetprops';
import { makeClassic } from '../classic';
import { playHuman, humanCount } from '../humans';
import { BLASTERS, CARRY, blasterIcons, holdInHand, makeAmmoCan, makeBlaster, makePack, type AmmoType } from '../blasters';
import { ManeMoves } from '../hands';
import { heightAt, setSkateGround, skateGroundAt } from '../skate';
import { PARKS, addEdges, addPark, edgesNear, removeEdges } from '../skatespots';
import { ROADS, type Road } from '../layout';
import { RAMPS, rampY } from '../stunts';
import { VEHICLES, isBoat, isTwo, makeVehicle } from '../vehicles';
import { SPEC, nearestZone, pickSpec, styleOf } from '../roster';
import { REAL_WASHES, SAVE_SPOTS, roadSpot, sideToward } from '../places';
import { type World, $, type HomeDef, HOMES, lowSpec, type Veh, type WashSpot, type Jack } from './ctx';

export function installPit(wld: World) {
  wld.inWater = inWater; wld.pondPush = pondPush; wld.pondKeep = pondKeep; wld.pondExit = pondExit;
  // ---------- Mane, the cars, the people at the Pit
  const mane = makeMane(); wld.mane = mane; wld.scene.add(mane.root);
  const P = { x: wld.world.playerSpawn.x, z: wld.world.playerSpawn.z, y: 0, vy: 0, vx: 0, vz: 0, yaw: wld.world.playerSpawn.yaw, phase: 0, grounded: true }; wld.P = P;
  wld.mode = 'foot';
  // the ground: the skate plaza's ledges and the stunt ramps
  // the skate plaza's ledges are only built on the old map; on the real map that patch of ground is just ground
  // raised floors: Handy Park's lawn, steps and stage (from the world), and the Mud Island launch's dock (below)
  const floors: { p: number[]; h: number; x0: number; z0: number; x1: number; z1: number }[] = [];
  const addFloor = (p: number[], h: number) => { const xs = p.filter((_, i) => i % 2 === 0), zs = p.filter((_, i) => i % 2 === 1); floors.push({ p, h, x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) }); }; wld.addFloor = addFloor;
  for (const f of wld.world.floors ?? []) addFloor(f.p, f.h);
  const floorAt = (x: number, z: number) => {
    let h = 0;
    for (const f of floors) {
      if (x < f.x0 || x > f.x1 || z < f.z0 || z > f.z1 || f.h <= h) continue;
      let ins = false; const q = f.p;
      for (let i = 0, j = q.length - 2; i < q.length; j = i, i += 2) if ((q[i + 1] > z) !== (q[j + 1] > z) && x < q[j] + ((z - q[j + 1]) * (q[i] - q[j])) / (q[i + 1] - q[j + 1])) ins = !ins;
      if (ins) h = f.h;
    }
    return h;
  };
  const groundAt = (x: number, z: number) => Math.max(wld.REAL ? 0 : heightAt(x, z), rampY(x, z), floorAt(x, z), wld.REAL ? skateGroundAt(x, z) : 0); wld.groundAt = groundAt; // + the skateparks' bowls and ledges (Tobey)
  // a roof to stand on at (x, z), at or under `maxY` (meters over the ground there, like groundAt): the building's
  // collider top, raised by how far its footing (the high side of its lot, terrain.ts) sits over the ground at this
  // spot, so on a slope he stands on the roof that's drawn, not inside it. -Infinity: no roof here (Jack, 6 Dec 2026:
  // land the Skymane on a roof, get out, walk around up there)
  const roofAt = (x: number, z: number, maxY: number) => {
    const sY = wld.REAL ? surfaceY(x, z) : 0, f = wld.REAL ? footingAt(x, z) : undefined, k = f === undefined ? 0 : Math.max(0, f - sY);
    const t = wld.C.topAt(x, z, maxY - k);
    return t === -Infinity ? t : t + k;
  }; wld.roofAt = roofAt;
  setSkateGround(groundAt); // the board rides the same ground: up the stunt ramps, onto the raised floors
  wld.maneMode = 0; // seconds of the gold glow (faster on foot and in the car)

  // car washes: drive through with the patrol on you to shake them (and get a fresh coat of paint)
  const roadNamed = (n: string) => ROADS.find((r) => r.name === n)!; wld.roadNamed = roadNamed;
  const WASH_SPOTS: WashSpot[] = wld.REAL && wld.realData
    ? REAL_WASHES.flatMap((d) => { const s = roadSpot(wld.realData!, d.road, d.at[0], d.at[1]); return s ? [{ x: s.x, z: s.z, yaw: Math.atan2(s.dx, s.dz), w: s.w, name: d.name }] : []; })
    : ([[roadNamed('HOLLYWOOD ST'), 235], [roadNamed('CENTRAL AVE'), -270], [roadNamed('AIRWAYS BLVD'), -200]] as [Road, number][]).map(([r, t]) => (r.axis === 'x' ? { x: t, z: r.c, yaw: Math.PI / 2, w: r.w, name: 'MANE ST SUDS' } : { x: r.c, z: t, yaw: 0, w: r.w, name: 'MANE ST SUDS' })); wld.WASH_SPOTS = WASH_SPOTS;
  // places to rest and save. On the real map: a small and a large one in every district (places.ts), and the
  // free starter by Uncle T's. The door is on the sidewalk in front of the building, the garage bay at the curb
  const HOME_DEFS: HomeDef[] = wld.REAL && wld.realData
    ? SAVE_SPOTS.flatMap((d) => {
      const s = roadSpot(wld.realData!, d.road, d.at[0], d.at[1]); if (!s) return [];
      const n = sideToward(s, d.toward[0], d.toward[1]), curb = s.w / 2 - 1.4;
      // the door goes on the sidewalk, as near the building as it can without standing in a wall, sign or tree
      const open = (o: number) => { const x = s.x + n.nx * o, z = s.z + n.nz * o; return wld.C.free(x - 0.45, z - 0.45, x + 0.45, z + 0.45); };
      const out = [1.56, 1.2, 0.8, 0.4].map((k) => s.w / 2 + k).find(open) ?? s.w / 2 + 0.4;
      // the bay sits a little up the street from the door, so the door ring is clear of the car
      return [{ id: d.id, name: d.name, price: d.price, size: d.size, door: { x: s.x + n.nx * out, z: s.z + n.nz * out }, bay: { x: s.x + n.nx * curb + s.dx * 5, z: s.z + n.nz * curb + s.dz * 5, alongX: Math.abs(s.dx) > Math.abs(s.dz), yaw: Math.atan2(s.dx, s.dz) }, faceYaw: Math.atan2(-n.nx, -n.nz) }];
    })
    : HOMES; wld.HOME_DEFS = HOME_DEFS;
  const bayYaw = (b: HomeDef['bay']) => b.yaw ?? (b.alongX ? Math.PI / 2 : 0); wld.bayYaw = bayYaw;
  if (wld.REAL && HOME_DEFS.some((h) => h.price === 0) && !wld.save.owned.includes(HOME_DEFS.find((h) => h.price === 0)!.id)) wld.save.owned.push(HOME_DEFS.find((h) => h.price === 0)!.id);
  const vehicles: Veh[] = []; wld.vehicles = vehicles;
  // which district a spot is in (the real map has its own districts)
  const zoneHere = (x: number, z: number): string => (wld.REAL ? nearestZone(REAL_ZONES, x, z) : zoneAt(x, z)); wld.zoneHere = zoneHere;
  const ENGINE_SPOT = { x: 296, z: 63.6, yaw: Math.PI / 2 }; wld.ENGINE_SPOT = ENGINE_SPOT; // Engine 9 waits on Carnes by the community center
  const addVeh = (model: CarModel, x: number, z: number, yaw: number, name: string, home = false) => {
    // the paint material (to dent and repaint), and a driver's door that only shows when it swings open
    let paint: THREE.MeshStandardMaterial | null = null;
    const body = new THREE.Color(model.style.body);
    model.root.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | THREE.MeshStandardMaterial[] | undefined; for (const mm of Array.isArray(m) ? m : m ? [m] : []) if (!paint && mm.color?.equals(body)) paint = mm; });
    const door = new THREE.Group();
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.6, 1.05), paint ?? new THREE.MeshStandardMaterial({ color: model.style.body }));
    panel.position.set(0.03, 0, -0.52); panel.castShadow = true; door.add(panel);
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.38, 0.85), new THREE.MeshStandardMaterial({ color: '#1a2230', metalness: 0.9, roughness: 0.06 })); win.position.set(0.03, 0.48, -0.5); door.add(win);
    door.position.set(model.width / 2 - 0.04, 0.62, 0.85); door.visible = false; model.root.add(door);
    // the 2027 cars have a real driver's door: the stand-in above only carries the swing (panelStep copies it over)
    const realDoor = model.parts?.doorL;
    if (realDoor) for (const c of door.children) c.visible = false;
    const v: Veh = { model, x, z, yaw, v: 0, steer: 0, roll: 0, pitch: 0, name, home, taken: 0, lat: 0, dmg: 0, flat: -1, door, doorT: 0, doorOpen: 0, paint, paintBase: body.clone(), smokeT: 0, dead: false, y: 0, vy: 0, air: false, airT: 0, climb: 0, launch: null, realDoor };
    model.root.position.set(x, 0, z); model.root.rotation.y = yaw; model.root.userData.tilt = [model.length, model.width];
    if (!model.root.parent) wld.scene.add(model.root);
    vehicles.push(v); return v;
  }; wld.addVeh = addVeh;
  const blue = addVeh(optimizeCar(makeBigBlue()), wld.world.carSpawn.x, wld.world.carSpawn.z, wld.world.carSpawn.yaw, 'BIG BLUE', true); wld.blue = blue;
  wld.cur = blue; // the car you're in, or last drove
  // cars parked at the curbs (from the videos: Cooper-Young and the Square are lined with them)
  {
    const avoid = [...wld.world.deliveries, wld.world.runStart, wld.world.pitCounter, { x: 337, z: 145 }, ...WASH_SPOTS, ...HOME_DEFS.flatMap((h) => [h.door, h.bay]), ...RAMPS.flatMap((r) => [8, 20].map((d) => ({ x: r.x - r.dx * d, z: r.z - r.dz * d }))), ENGINE_SPOT];
    const spots = wld.world.parking.filter((p) => !avoid.some((a) => Math.hypot(a.x - p.x, a.z - p.z) < 12) && Math.hypot(p.x - 358, p.z - 140) > 40);
    const want = lowSpec ? 12 : 30;
    const step = Math.max(1, spots.length / want);
    for (let i = 0, k = 0; i < spots.length && k < want; i += step, k++) {
      const p = spots[Math.floor(i)];
      // who parks here: the roster's curb weights for this district (the street name isn't known at a curb spot)
      const pr = (() => { let s2 = k * 7919 + 17; return () => ((s2 = (s2 * 1664525 + 1013904223) >>> 0) / 4294967296); })();
      const sp = pickSpec({ zone: zoneHere(p.x, p.z), road: '', hour: 12 }, pr, 'parked');
      const style = sp ? styleOf(sp, pr) : VEHICLES.filter((v) => !isBoat(v.kind) && !isTwo(v.kind) && v.kind !== 'aether')[k % 5];
      addVeh(makeVehicle(style, k + 1), p.x, p.z, p.yaw, 'PARKED');
    }
  }
  // a row of golf carts at every golf course's clubhouse (golfcarts.ts)
  if (wld.REAL) parkGolfCarts((m, x, z, yaw) => addVeh(m, x, z, yaw, 'GOLF CART'), lowSpec);

  // ---------- the Fairgrounds pond: a dock and three boats (the river comes with the Riverfront)
  // (the classic map only: on the real map that spot is Orange Mound's yards and streets, and the boats are on the river)
  const POND = wld.REAL ? { x0: 0, x1: -1, z0: 0, z1: -1 } : { x0: -126, x1: -84, z0: 42, z1: 118 }, DOCK = wld.REAL ? { x0: 0, x1: -1, z0: 0, z1: -1 } : { x0: -131, x1: -114, z0: 78.5, z1: 81.5 }; wld.POND = POND;
  if (!wld.REAL) {
    const w = POND.x1 - POND.x0, d = POND.z1 - POND.z0, cx = (POND.x0 + POND.x1) / 2, cz = (POND.z0 + POND.z1) / 2;
    const bank = new THREE.Mesh(new THREE.PlaneGeometry(w + 5, d + 5), new THREE.MeshStandardMaterial({ color: '#c8b48a', roughness: 1 }));
    bank.rotation.x = -Math.PI / 2; bank.position.set(cx, 0.04, cz); bank.receiveShadow = true; wld.scene.add(bank);
    const pond = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ color: '#2a6a8a', roughness: 0.08, metalness: 0.3, transparent: true, opacity: 0.92 }));
    pond.rotation.x = -Math.PI / 2; pond.position.set(cx, 0.08, cz); pond.receiveShadow = true; wld.scene.add(pond);
    const wood = new THREE.MeshStandardMaterial({ color: '#8a6a44', roughness: 0.9 });
    const dock = new THREE.Mesh(new THREE.BoxGeometry(DOCK.x1 - DOCK.x0, 0.2, DOCK.z1 - DOCK.z0), wood); dock.position.set((DOCK.x0 + DOCK.x1) / 2, 0.25, (DOCK.z0 + DOCK.z1) / 2); dock.castShadow = dock.receiveShadow = true; wld.scene.add(dock);
    for (const x of [DOCK.x0 + 6, DOCK.x1 - 0.3]) for (const z of [DOCK.z0, DOCK.z1]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.2), wood); post.position.set(x, 0.4, z); wld.scene.add(post); }
    const t = makeTag('FAIRGROUNDS POND · BOATS', '#bff4ff'); t.position.set(DOCK.x0 + 2, 2.6, DOCK.z0 + 1.5); wld.scene.add(t);
    // and on the maps
    const mg = wld.world.minimap.getContext('2d')!; mg.fillStyle = '#2a6a8a';
    mg.fillRect((POND.x0 - BOUNDS.x0) * MAP_SCALE, (POND.z0 - BOUNDS.z0) * MAP_SCALE, w * MAP_SCALE, d * MAP_SCALE);
  }
  // real water (the river, the harbor, the lakes) under a spot, and not a bridge deck over it
  wld.splashSaid = 0; wld.swimming = false; wld.swimSaid = 0; wld.swimStuck = 0; wld.swimPh = 0; wld.swimMove = 0;
  function inWater(x: number, z: number, obj?: THREE.Object3D) {
    if (!wld.REAL || !wld.world.waterAt || !wld.world.waterAt(x, z) || floorAt(x, z) > 0) return false;
    const sy = obj?.userData.standY as number | undefined;
    return sy === undefined || sy < surfaceY(x, z) + 1;
  }
  // how far up a bridge deck something is standing (0 on the ground): what's down on the ground under the deck doesn't touch it
  const liftOf = (obj: THREE.Object3D, x: number, z: number) => (wld.REAL ? Math.max(0, ((obj.userData.standY as number | undefined) ?? surfaceY(x, z)) - surfaceY(x, z)) : 0); wld.liftOf = liftOf;
  // the map's edge holds everyone in, except out along the I-40 bridge (it runs on past the edge to the barricades)
  const clampMap = (p: { x: number; z: number }) => { if (wld.REAL && bridgeOpen(p.x, p.z)) return; p.x = Math.max(BOUNDS.x0, Math.min(BOUNDS.x1, p.x)); p.z = Math.max(BOUNDS.z0, Math.min(BOUNDS.z1, p.z)); }; wld.clampMap = clampMap;
  const inRect = (q: { x0: number; x1: number; z0: number; z1: number }, x: number, z: number, g = 0) => x > q.x0 - g && x < q.x1 + g && z > q.z0 - g && z < q.z1 + g; wld.inRect = inRect;
  // land things out of the water (the dock is fine)
  function pondPush(p: { x: number; z: number }, r: number) {
    if (!inRect(POND, p.x, p.z, r) || inRect(DOCK, p.x, p.z, r * 0.2)) return false;
    const opts = [[p.x - (POND.x0 - r), -1, 0], [POND.x1 + r - p.x, 1, 0], [p.z - (POND.z0 - r), 0, -1], [POND.z1 + r - p.z, 0, 1]].sort((a, b) => a[0] - b[0]);
    p.x += opts[0][1] * opts[0][0]; p.z += opts[0][2] * opts[0][0];
    return true;
  }
  // boats in the water (and not through the dock)
  function pondKeep(p: { x: number; z: number }, r: number) {
    let hit = false;
    const nx = Math.max(POND.x0 + r * 0.6, Math.min(POND.x1 - r * 0.6, p.x)), nz = Math.max(POND.z0 + r * 0.6, Math.min(POND.z1 - r * 0.6, p.z));
    if (nx !== p.x || nz !== p.z) { p.x = nx; p.z = nz; hit = true; }
    if (inRect(DOCK, p.x, p.z, 1)) { const up = p.z < (DOCK.z0 + DOCK.z1) / 2; p.z = up ? DOCK.z0 - 1 : DOCK.z1 + 1; hit = true; }
    return hit;
  }
  // where you step off a boat: onto the dock, or onto the bank if you're up against it
  function pondExit(x: number, z: number) {
    if (Math.abs(z - (DOCK.z0 + DOCK.z1) / 2) < 4.5 && x > DOCK.x0 && x < DOCK.x1 + 3) return { x: Math.min(x, DOCK.x1 - 0.6), z: (DOCK.z0 + DOCK.z1) / 2 };
    const opts = [[x - POND.x0, POND.x0 - 1.2, z], [POND.x1 - x, POND.x1 + 1.2, z], [z - POND.z0, x, POND.z0 - 1.2], [POND.z1 - z, x, POND.z1 + 1.2]].sort((a, b) => a[0] - b[0]);
    return opts[0][0] < 3.5 ? { x: opts[0][1], z: opts[0][2] } : null;
  }
  // the pond's boats (on the real map the Mudlark is down at the Mud Island launch instead)
  if (!wld.REAL) for (const [i, nm] of ['MUDLARK', 'DINGHY', 'PADDLE PUP'].entries()) {
    const st = nm === 'MUDLARK' ? styleOf(SPEC.get('mudlark')!) : VEHICLES.find((v) => v.name === nm)!;
    const pos = [[-120, 75.3], [-120, 84.7], [-123.2, 93]][i];
    addVeh(makeVehicle(st), pos[0] - (nm === 'MUDLARK' ? 0.6 : 0), pos[1] - (nm === 'MUDLARK' ? 0.8 : 0), Math.PI / 2, nm);
  }

  const uncleT = makePerson(5, { skin: '#4e2f1b', top: '#e9e4d8', apron: true, cap: '#1a1020' }); wld.uncleT = uncleT;
  uncleT.root.position.set(wld.world.pitCounter.x, 0, wld.world.pitCounter.z - 1); wld.scene.add(uncleT.root);
  const tagT = makeTag("UNCLE T"); tagT.position.set(wld.world.pitCounter.x, 2.6, wld.world.pitCounter.z - 1); wld.scene.add(tagT);
  const malik = makePerson(9, { skin: '#6b4226', top: '#2a5bb8', cap: '#f5c542', scale: 0.85 }); wld.malik = malik;
  malik.root.position.set(276, 0, 30); malik.root.rotation.y = Math.PI / 2; wld.scene.add(malik.root);
  const tagM = makeTag('MALIK'); tagM.position.set(276, 2.3, 30); wld.scene.add(tagM);
  const dog = makeDog(); wld.dog = dog; wld.scene.add(dog.root);
  const D = { x: 366, z: 142, yaw: 0, phase: 0, barkAt: 0, wet: 0 }; wld.D = D;

  // blasters and the board
  // each one sits in Mane's closed right fist, the grip through the fingers (hands.ts, blasters.ts holdInHand)
  const handL = handOf(mane.armL), handR = handOf(mane.armR); wld.handL = handL; wld.handR = handR;
  // tipL: how far the muzzle reaches down the arm past the fist (socket +z), so a long one held at his side can be
  // tipped forward off the ground (Jack, 4 Dec 2026: they went through the pavement)
  const guns = BLASTERS.map((b) => { const g = holdInHand(b.kind, makeBlaster(b.kind)); g.updateMatrixWorld(true); g.userData.tipL = Math.max(0, new THREE.Box3().setFromObject(g).max.z); g.visible = false; handR.socket.add(g); return g; }); wld.guns = guns;
  const moves = new ManeMoves(); wld.moves = moves;
  wld.fistL = false; wld.fistR = false;
  // ?dev: a handle for testing poses and scenes from the console (freeze stops the clock but keeps posing)
  wld.devFreeze = false; wld.devCam = null;
  const lineupObjs: THREE.Object3D[] = [], lineupRigs: Rig[] = [];
  if (new URLSearchParams(location.search).has('dev')) (window as unknown as { __dev: unknown }).__dev = {
    P, mane, moves, guns, handL, handR, zones: REAL_ZONES,
    // CLIP IT: keep a clip now (why = an auto clip's reason), open the review screen
    clip: (why = '') => wld.clipIt(why), review: () => wld.clipUI.review(), clipUI: () => wld.clipUI, clipRec: () => wld.clipRec,
    // a spot out in a street's lanes (lanes.ts), for the drive-around sweep
    inLanes: (x: number, z: number, inset = 0.4, maxK = 5) => !!wld.realData && inLanes(wld.realData, x, z, inset, maxK),
    freeze: (on: boolean) => { wld.devFreeze = on; },
    // skate: tag edges / parks from a test, and every skate event since the last read (check-skate.mjs)
    skate: { addEdges, removeEdges, addPark, PARKS, edgesNear, log: () => wld.skateLog.splice(0) },
    // a row of people (by type) or rides (roster ids) standing in front of Mane, for look checks; [] clears it
    lineup: (items: string[], gap = 1.1, d = 4) => {
      for (const o of lineupObjs) o.removeFromParent();
      lineupObjs.length = 0;
      const fx = Math.sin(P.yaw), fz = Math.cos(P.yaw), rx = Math.cos(P.yaw), rz = -Math.sin(P.yaw);
      items.forEach((it, i) => {
        const off = (i - (items.length - 1) / 2) * gap;
        let o: THREE.Object3D;
        if (it.startsWith('unit:')) { const [k, ang] = it.slice(5).split('@'); const h = wld.heat as unknown as { makeUnit: (k: string, x: number, z: number, y: number, r: unknown, p: boolean) => { model: CarModel }; units: { model: CarModel }[] }; const u = h.makeUnit(k, 0, 0, 0, null, true); h.units.splice(h.units.findIndex((v) => v === u), 1); o = u.model.root; o.removeFromParent(); o.rotation.y = P.yaw + Math.PI / 2 + (+ang || 0); }
        else if (it.startsWith('ammo:')) { o = makeAmmoCan(it.slice(5).split('@')[0] as AmmoType, wld.A.label); o.rotation.y = P.yaw + (+(it.split('@')[1] ?? 0) || 0); }
        else if (it.startsWith('car:')) { const [id, ang] = it.slice(4).split('@'); const sp = SPEC.get(id)!; const m = makeVehicle(styleOf(sp), 7 + i); o = m.root; o.rotation.y = P.yaw + Math.PI / 2 + (+ang || 0); }
        else { const rg = makeClassic(it, 9000 + i * 7919); o = rg.root; o.rotation.y = P.yaw; lineupRigs.push(rg); }
        o.position.set(P.x + fx * d + rx * off, P.y, P.z + fz * d + rz * off);
        wld.scene.add(o); lineupObjs.push(o);
      });
      return lineupObjs.length;
    },
    lineupRigs: () => lineupRigs, wetRig: (r: Rig) => wld.wetLook.soak(r),
    humans: () => humanCount(),
    play: (i: number, clip: string) => playHuman(lineupRigs[i], clip),
    // street details: litter in the air, a hydrant gushing, bark marks; knock a prop over at a spot
    get litterFlying() { return wld.streetLitter?.flying ?? -1; }, geyser: (x: number, z: number) => wld.startGeyser(x, z), get geysers() { return wld.geysers.length; }, get barks() { return wld.barks.length; },
    breakAt: (x: number, z: number, r = 1) => wld.breakNear(x, z, r, true, 1, 0), get litterAt() { return wld.streetLitter?.where() ?? []; },
    get wetness() { return { pools: wld.wetPrints.poolCount, prints: wld.wetPrints.printCount, feet: wld.feetWet }; }, pool: (x: number, z: number, r = 1.2) => wld.wetPrints.pool(null, x, z, wld.groundAtCurb(x, z), r), poolOf: (k: object) => wld.wetPrints.poolSize(k), get steps() { return wld.wetPrints.stepList; }, wp: wld.wetPrints,
    crash: (end: 'front' | 'back' | 'side', k = 1) => { const v = wld.cur, fx = Math.sin(v.yaw), fz = Math.cos(v.yaw), rx = Math.cos(v.yaw), rz = -Math.sin(v.yaw), L = v.model.length / 2, W = v.model.width / 2; if (end === 'side') wld.dentAt(v, v.x + rx * W, v.z + rz * W, -rx, -rz, k); else { const sg = end === 'front' ? 1 : -1; wld.dentAt(v, v.x + fx * L * sg, v.z + fz * L * sg, -fx * sg, -fz * sg, k); } return (v.panels ?? []).map((p) => p ? (p.gone ? 'gone' : 'ajar') : '-'); }, fix: () => wld.repair(wld.cur),
    get outCold() { return [...wld.outCold.values()].map((o) => ({ t: o.t, called: o.called })); }, knockOut: (p: Ped) => wld.knockOut(p), get revives() { return wld.services.revives; },
    // a cold one: Mane drinks one from his own machine / hands one to whoever's down beside him (check-coldone.mjs)
    coldOne: () => wld.buyWater(true), giveOne: () => { const c = wld.services.near(P.x, P.z); if (c) wld.giveCold(c); return !!c; }, get sip() { return wld.sip.on ? wld.sip.t : -1; }, coldCan: () => wld.coldCan,
    get carShots() { return { spinning: wld.spinning.size, honking: wld.honking.size, fallen: wld.fallen.length }; }, shotAt: (c: Car, what: 'tire' | 'glass') => { const L = c.model.length, fx = Math.sin(c.yaw), fz = Math.cos(c.yaw); const a = what === 'tire' ? L * 0.32 : L * 0.2; wld.carShot(c, { x: c.x + fx * a + fz * 0.8, y: what === 'tire' ? 0.4 : 1.25, z: c.z + fz * a - fx * 0.8, r: 2.6, power: 4 }, true); return wld.shots.get(c); },
    squirt: (x: number, y: number, z: number, dx: number, dy: number, dz: number, n = 30, ball = false) => { for (let k = 0; k < n; k++) wld.water.shoot(x, y, z, dx, dy, dz, 16, { ball }); },
    trees: (x: number, z: number, r: number) => wld.C.circles.filter((c) => c.tree !== undefined && Math.hypot(c.x - x, c.z - z) < r).map((c) => ({ x: c.x, z: c.z, r: c.tree })),
    hydrants: (x: number, z: number, r: number) => HYDRANTS.filter((h) => Math.hypot(h.x - x, h.z - z) < r).map((h) => ({ x: h.x, z: h.z, hit: !!h.hit })),
    get ex() { return wld.explore?.dev(); },
    cam: (c: number[] | null) => { wld.devCam = c; },
    give: (b: number) => { if (!wld.carried.includes(b)) wld.carried.push(b); ammo[b] = BLASTERS[b].max; wld.equip(b, false); wld.drawT = 0; },
    aim: () => { wld.aimT = 0.5; wld.aimBlend = 1; },
    get aimYaw() { return wld.aimYaw; }, get camYaw() { return wld.camYaw; }, get aimMode() { return wld.aimMode; }, get shoulder() { return wld.shoulder; },
    get tgt() { return wld.tgt?.at() ?? null; }, get tgtO() { return wld.tgt?.o ?? null; }, get pickLog() { return wld.pickLog; },
    hands: () => wld.equip(-1, false),
    dry: () => { wld.hyd = 0; },
    dryAt: (t: number) => { wld.dry.t = t; },
    dryT: () => [wld.dry.on, wld.dry.t],
    heat: (n: number) => wld.addHeat(n),
    stars: () => wld.heat.level,
    crewsN: () => wld.crews.count,
    crews: wld.crews,
    tp: (x: number, z: number) => { P.x = x; P.z = z; P.y = groundAt(x, z); },
    wet: (x: number, z: number) => inWater(x, z),
    swim: () => wld.swimming,
    swimAt: (ph: number, mv = 1) => { wld.swimPh = ph; wld.swimMove = mv; },
    traffic: wld.traffic,
    get heatU() { return wld.heat; }, get services() { return wld.services; },
    // look tests: set the clock (hours) and lock the weather, fully settled (rain soaks the streets at once)
    furniture: (r = 40) => furnitureNear(P.x, P.z, r), get canJunk() { return wld.canJunk.length; },
    clock: (h: number) => { wld.gameMin = h * 60; },
    moon: (p: number) => { MOON_FIX.phase = p; },
    weather: (w: 'clear' | 'cloudy' | 'rain') => { wld.weather = w; wld.weatherT = 1e9; wld.rainK = w === 'rain' ? 1 : 0; wld.cloudK = w === 'clear' ? 0 : 1; wld.wet = w === 'rain' ? 1 : 0; wld.lookKey = ''; },
    draw: () => wld.render(performance.now()),
    // run the world forward at 60 steps a second without drawing (each step calls back, for traces)
    ff: (sec: number, each?: (t: number) => void, dtOf: (i: number) => number = () => 1 / 60) => { const real = performance.now.bind(performance); let t0 = real(); performance.now = () => t0; try { for (let t = 0, i = 0; t < sec; i++) { const h = dtOf(i); t += h; t0 += h * 1000; Input.poll(); wld.step(h, t0); each?.(t); } } finally { performance.now = real; } },
    // bridge tests (tools/mound/check-bridge.mjs): the input, the bridge's line, and streaming the chunks without the loop
    // the map's road bridges (tools/mound/check-decks.mjs): every bridge piece's deck heights, the ground, the map
    decks: () => ({ roadDeck, nodeDeck, railDeck, groundY, survey: surveyY, walls: dipWalls, data: wld.realData }),
    input: Input, bridge: { toSU, PW, deckY, DX, DZ, STOP }, stream: (x: number, z: number) => wld.realWorld?.stream(x, z, wld.heliAlt() > 25),
    // what a draw does to the heights (everything that moves set on its deck or the ground), without the draw
    settle: () => { liftFrame(wld.scene, wld.camera, wld.mode === 'car' ? wld.cur.model.root : mane.root, wld.liftSkip); dropFrame(wld.camera); },
    knock: () => { const q = wld.traffic.peds.filter((p) => p.rig.root.visible).sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z))[0]; if (!q) return null; q.x = P.x + Math.sin(P.yaw) * 1.3; q.z = P.z + Math.cos(P.yaw) * 1.3; wld.traffic.knock(q, P.x, P.z); return q; },
  };
  const pack = makePack(); wld.pack = pack; pack.visible = false; mane.body.add(pack);
  const icons = blasterIcons(wld.A.env); wld.icons = icons;
  const HAND_IMG = 'assets/img/hands.png'; wld.HAND_IMG = HAND_IMG; // Mane's glove, for the HANDS slot
  // you carry up to three blasters (plus your hands); the rest are out in the city to find
  wld.carried = wld.save.carried.filter((i, k, a) => i >= 0 && i < BLASTERS.length && a.indexOf(i) === k).slice(0, CARRY);
  if (!wld.carried.length) wld.carried = [0];
  wld.wpn = wld.carried[0]; // -1 = hands
  const ammo = BLASTERS.map((b) => b.max); wld.ammo = ammo;
  const ammoText = (i: number) => (BLASTERS[i].max ? `${ammo[i]} / ${BLASTERS[i].max}` : '∞'); wld.ammoText = ammoText;
  wld.fireT = 0; wld.charge = 0; wld.aimT = 0; wld.jet = 0;
}
