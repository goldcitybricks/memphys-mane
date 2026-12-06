// OPEN WORLD: "MEMPHYS TN". A 3D Memphis (Orange Mound, Midtown and more) you unlock by beating the game: walk around as Mane, drive
// Big Blue (or ask anybody for a ride), soak the block with water blasters, skate the plaza, run ribs for Uncle T,
// find the Vinyl Records. Three.js, its own page, loaded only when you go there.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { buildWorld, MAP_SCALE, setMapScale } from './world';
import { footprint, pushOutBox, RealTraffic } from './realtraffic';
import { WetLook } from './wetlook';
import { dropFrame, liftFrame, slopeAt, loadTerrain, surfaceY, groundY, railGround, railDug, decksAt, standY as terrainStand, curbY, roofed, roadDeck, nodeDeck, railDeck, surveyY, dipWalls } from './terrain';
import { bridgeKeep, bridgeOpen, bridgeStrike, nearBridge, onDeck, toSU, PW, deckY, DX, DZ, QX, QZ, STOP } from './bridge';
import { LM_FOG, VIEW_FAR, viewK, viewReach } from './farview';
import { SEMI_DOOR_Z, type BridgeRide } from './bridgetraffic';
import { Trains } from './trains';
import { inLanes } from './lanes';
import { buildRealWorld, loadReal, realMode, realStreetLabels, REAL_MAP_SCALE, REAL_WIDE, REAL_ZONES, type RealData } from './real';
import { SOUTH_UPTOWN_PLACES } from './southuptown';
import { BOUNDS, zoneAt, type Zone } from './layout';
import { Colliders, type Soft } from './collide';
import { Input } from './input';
import { PAD_HELP, Pads } from './pads';
import { Sound } from './sound';
import { dressMane, FACE, ITEMS, NO_WEAR, SHOP_LINE, SHOP_NAME, ShopUI, type Wear } from './wardrobe';
import { applyMods, CUSTOM_SPOTS, CustomsUI, modCount, paintOf, SHOP as MOD_SHOP, SHOP_LINE as MOD_LINE, type ModTab, type Mods } from './customs';
import { soundMenu } from './soundmenu';
import { Baker, ClipRecorder, loadPrefs, savePrefs, type ClipPrefs } from './clips';
import { ClipUI } from './clipui';
import { CineCam, Replay, SlowMo, loadCinePrefs, saveCinePrefs, type Subject } from './cinema';
import { jostle, Traffic, type Car, type Ped, type PedKind } from './traffic';
import { signTex as signTexture } from './textures';
import { useCars2 } from './models';
import { animateWalk, carLod, HAND_Y, handOf, makeBeam, makeBigBlue, makeCar, makeDog, makeGoldCan, makeMane, makeOfficer, makePerson, makeTag, optimizeCar, setCarQuality, type CarModel, type CarStyle, type Rig } from './models';
import { loadAssets, SUN_DIR } from './assets';
import { SKY, makeSkyShow, sunDir, moonDir, moonPhase, moonLit, MOON_FIX } from './sunset';
import { setTreeLook } from './trees';
import { trashModels, lidModel, furnitureNear, HYDRANTS, plankModel, plankMaterial } from './streetprops';
import { Litter, type Gust } from './litter';
import { WetPrints } from './wetprints';
import { GradeShader, makeWeatherSky } from './look';
import { setLean } from './lean';
import { setPaintScale } from './orangemound';
import { attachHand, loadPeople, setPose, updatePeople } from './people';
import { makeClassic, ARCHES, setHumanMaker } from './classic';
import { loadHumans, makeHuman, playHuman, humanCount, dropHuman } from './humans';
import { makeInspector } from './inspector';
import { CAST, CAST_BY_ID, castLine, districtAt, fits as castFits, pickCast, speedOf, temperArch, type Cast } from './cast';
import { useClassicPeople } from './models';
import { setupGraphics } from './graphics';
import { GearUI, STASH_BACK, STASH_CASH, SCANNER_R, WATERWORKS, makeStash, makeWaterworks, stashSpots } from './gear';
import { AMMO, BLASTERS, CARRY, FOREGRIP, WHEEL_GROUPS, Water, blasterIcons, holdInHand, makeAmmoCan, makeBlaster, makePack, type AmmoType, type WetHit } from './blasters';
import { BAT_DUR, CHOP_DUR, ManeMoves, poseSwim, reach, relaxHand, setFist, swimSurge } from './hands';
import { JAM_SPOT, Skater, heightAt, makeBoard, setSkateGround, skateGroundAt, type SkateEvent } from './skate';
import { ParkJams } from './skatejam';
import { PARKS, addEdges, addPark, edgesNear, removeEdges } from './skatespots';
import { alongPath, giveWay, HEAT_MAX, HEAT_TITLES, Heat, nearestRoad, type Officer, type Unit } from './heat';
import { BigMap, type MapIcon } from './bigmap';
import { ROADS, SIDEWALK, type Road } from './layout';
import { RAMPS, makeRamp, rampAt, rampY } from './stunts';
import { Services, flash, makeEngine, makeMedics } from './city';
import { Jobs, EMPTY_JOBS, MEDIC_HOME, type JobSave } from './jobs';
import { FAMILY_NAMES, VEHICLES, isBoat, isTwo, makeVehicle } from './vehicles';
import { CAT_NAMES, COLLECTIBLE, ROSTER, SPEC, makeFieldhopper, makeHeli, makeParcelHeavy, nearestZone, pickSpec, specOf, styleOf } from './roster';
import { streetClock } from './traffic';
import { Crews } from './crews';
import { Potholes, classicPotholes, realPotholes } from './potholes';
import { PARTNERS, REAL_WASHES, SAVE_SPOTS, roadSpot, sideToward } from './places';
import { Explore, MAP_CATS, MURALS_ON, type MapCat } from './explore';
import { VINYL } from './explore/vinyl';
import type { ExSave } from './explore/state';
import { jumpRamps } from './explore/jumps';
import { GATE_COOL, GATE_FIND_R, GATE_SITES } from './explore/splashgates';
import { Radio } from './radio/radio';
import { flingHooks } from './reactions';
import { ActivationStation } from './activation';
import { boxOf, faceDown, tipLift, tipStep, upY, type Face, type Tumble } from './tumble';
import { type World, $, MOUND_SAVE, type MoundSave, EMPTY, type HomeDef, HOMES, readSave, writeSave, unlocked, isTouch, lowSpec, releaseCanvasesAfterUpload, type Veh, type Panel, type Contact, type Bumper, type Feel, feelOf, HANDLING, RIDE_TIPS, type WashSpot, type Bubble, type Gate, type Place, type Weather, type Pick, type CanReward, type SkyHeli, type Stop, type Local, type Vendor, type Incident, type Thrown, type Tgt, type Shot, type Spill, type Jack, type Back } from './game/ctx';
import { installPit } from './game/pit';
import { installStep } from './game/step';
import { installGates } from './game/gates';
import { installWeather } from './game/weather';
import { installPickups } from './game/pickups';
import { installBusted } from './game/busted';
import { installShops } from './game/shops';
import { installBigmap } from './game/bigmap';
import { installRides } from './game/rides';
import { installAircraft } from './game/aircraft';
import { installSkymane } from './game/skymane';
import { installTrains } from './game/trains';
import { installKnockout } from './game/knockout';
import { installGear } from './game/gear';
import { installMelee } from './game/melee';
import { installAim } from './game/aim';
import { installTrafficfx } from './game/trafficfx';
import { installCarjack } from './game/carjack';
import { installStreet } from './game/street';
import { installDriving } from './game/driving';
import { installDamage } from './game/damage';
import { Analytics, track } from './analytics';


declare const __BUILD__: string;
if (isTouch) document.body.classList.add('touch');

if (!unlocked()) { $('loading').style.display = 'none'; $('locked').style.display = 'flex'; }
else void boot();

async function boot() {
  Analytics.opened();  // every key up front: V8 keeps a literal's properties fast (added one by one, this many would go to dictionary mode)
  const wld = {
    A: undefined, ACT_HINT: undefined, actorPos: undefined, addFloor: undefined, addHeat: undefined, addPick: undefined, addVeh: undefined, AETHER_RIDE: undefined,
    aimBlend: undefined, aimLatch: undefined, aimMode: undefined, aimT: undefined, aimYaw: undefined, aircraftStep: undefined, airLand: undefined, ammo: undefined,
    ammoText: undefined, armRig: undefined, autoClip: undefined, autosave: undefined, back: undefined, backStep: undefined, barks: undefined, barkStep: undefined,
    batHitNow: undefined, bayYaw: undefined, bigmap: undefined, bills: undefined, bitG: undefined, bitMs: undefined, bits: undefined, blasters: undefined,
    blastStep: undefined, bloom: undefined, blow: undefined, blue: undefined, board: undefined, boardOff: undefined, boardOn: undefined, bonk: undefined,
    booms: undefined, breakNear: undefined, BRIDGE_TRUCKER: undefined, BUMPED: undefined, bumperStep: undefined, bumpSaid: undefined, burnt: undefined, burstAt: undefined,
    bus: undefined, bust: undefined, bustStep: undefined, buyVend: undefined, buyWater: undefined, C: undefined, CAM_VIEWS: undefined, camDir: undefined,
    camera: undefined, camera_: undefined, camForward: undefined, camIdle: undefined, camKick: undefined, camPitch: undefined, camPos: undefined, camView: undefined,
    camYaw: undefined, CAN_REWARDS: undefined, canJunk: undefined, canJunkStep: undefined, cannonT: undefined, canReward: undefined, canTip: undefined, carHits: undefined,
    carHitsMane: undefined, carried: undefined, carShot: undefined, CAST_ON: undefined, caughtLitterbug: undefined, charge: undefined, chime: undefined, cine: undefined,
    cineAt: undefined, clampMap: undefined, climb: undefined, clipIt: undefined, clipRec: undefined, clipUI: undefined, clockRate: undefined, closeMenu: undefined,
    closeShop: undefined, closeWheel: undefined, cloudK: undefined, coldCan: undefined, control: undefined, coyote: undefined, crews: undefined, crewState: undefined,
    crowdStep: undefined, cur: undefined, curbNear: undefined, curbPool: undefined, cycleWeapon: undefined, D: undefined, damage: undefined, DAZED: undefined,
    deliver: undefined, dentAt: undefined, detonated: undefined, dev_: undefined, devCam: undefined, devFreeze: undefined, DODGE: undefined, dog: undefined,
    doorPos: undefined, DOWN: undefined, DOWN_GROAN: undefined, downedAhead: undefined, downPaid: undefined, downPool: undefined, downStep: undefined, downT: undefined,
    downV: undefined, drawT: undefined, driveBy: undefined, driveCar: undefined, driveLook: undefined, dropBeam: undefined, dropCarry: undefined, dropCash: undefined,
    dropped: undefined, dropRig: undefined, dry: undefined, dryStep: undefined, dustStep: undefined, endJam: undefined, endRC: undefined, endRun: undefined,
    engine: undefined, ENGINE_SPOT: undefined, enterCar: undefined, equip: undefined, exitCar: undefined, explore: undefined, exUnlock: undefined, FAIR: undefined,
    fallen: undefined, FAN_LAUGH: undefined, fare: undefined, fareStep: undefined, feelHit: undefined, feetWet: undefined, findLock: undefined, fireT: undefined,
    fistL: undefined, fistR: undefined, fits: undefined, fitsCurb: undefined, fitStep: undefined, flatTire: undefined, flick: undefined, flickIdle: undefined,
    flying: undefined, flyPlane: undefined, FOG: undefined, footDust: undefined, footLand: undefined, footY: 0, footX: undefined, footZ: undefined, freeAim: undefined,
    gameMin: undefined, gateCool: undefined, gateFound: undefined, gates: undefined, gateStep: undefined, gateTravel: undefined, gearStep: undefined, geysers: undefined,
    geyserStep: undefined, giveCold: undefined, grade: undefined, groundAt: undefined, groundAtCurb: undefined, guns: undefined, HAND_IMG: undefined, handL: undefined,
    handR: undefined, harborSpots: undefined, headPos: undefined, heat: undefined, heatCooling: undefined, heatGoneAt: undefined, heatHud: undefined, heatShown: undefined,
    heatStep: undefined, heatWas: undefined, heli: undefined, heliAlt: undefined, heliPadStep: undefined, heliStep: undefined, HIT_DRIVER: undefined, hitConfirm: undefined,
    hitFade: undefined, hitFadeStep: undefined, hitStop: undefined, holdT: undefined, HOME_DEFS: undefined, homeAt: undefined, homeRewards: undefined, homes: undefined,
    homeStep: undefined, honking: undefined, hoseN: undefined, hud: undefined, hurt: undefined, hyd: undefined, hydrantLatch: undefined, hyOf: undefined,
    ice: undefined, icons: undefined, IDLE_OBJ: undefined, idleT: undefined, inRect: undefined, insideCar: undefined, inWater: undefined, isHeli: undefined,
    jack: undefined, jackStep: undefined, jam: undefined, jamLatch: undefined, jamMarker: undefined, jet: undefined, jobs: undefined, jumpBuf: undefined,
    jumpCut: undefined, junk: undefined, knockCar: undefined, knockOut: undefined, knockProp: undefined, lastYaw: undefined, LAUGH: undefined, launchRC: undefined,
    leanX: undefined, leanZ: undefined, lendBlaster: undefined, liftBody: undefined, liftOf: undefined, liftSkip: undefined, lightDir: undefined, litter: undefined,
    litterStep: undefined, locals: undefined, lockOn: undefined, lockRing: undefined, lookKey: undefined, loop: undefined, loopStep: undefined, lowWarned: undefined,
    malik: undefined, MALIK: undefined, mane: undefined, maneMode: undefined, mapIcons: undefined, medicVeh: undefined, mIdx: undefined, modBays: undefined,
    modCam: undefined, modCar: undefined, mode: undefined, modOpen: undefined, modStep: undefined, modUI: undefined, moves: undefined, movesStep: undefined,
    mudLaunch: undefined, muzzle: undefined, nearestCar: undefined, nearestOf: undefined, NEW_LOOK: undefined, nino: undefined, onTrack: undefined, openGear: undefined,
    openMenu: undefined, openMods: undefined, openNote: undefined, openShop: undefined, openWheel: undefined, outCold: undefined, outColdStep: undefined, P: undefined,
    pack: undefined, paintAquifer: undefined, paintGold: undefined, panelStep: undefined, parks: undefined, paused: undefined, pickLog: undefined, picks: undefined,
    pinMode: undefined, pivotT: undefined, placeNear: undefined, plantWheels: undefined, POND: undefined, pondExit: undefined, pondKeep: undefined, pondPush: undefined,
    potholes: undefined, PRECINCTS: undefined, puddles: undefined, puffI: undefined, puffs: undefined, puffTex: undefined, pumpHydraulics: undefined, pushOut: undefined,
    putOn: undefined, radio: undefined, radioStep: undefined, rainK: undefined, RAMMED: undefined, rc: undefined, rcStep: undefined, react: undefined,
    REAL: undefined, realData: undefined, realTraffic: undefined, realWorld: undefined, rec: undefined, recast: undefined, recastQ: undefined, recoil: undefined,
    refreshMap: undefined, render: undefined, renderer: undefined, renderWheel: undefined, repaint: undefined, repair: undefined, respectPop: undefined, RIDE: undefined,
    rideHorn: undefined, RIDER_SLAPPED: undefined, riderHit: undefined, rIdx: undefined, ringLatch: undefined, riverBoat: undefined, riverExit: undefined, roadNamed: undefined,
    rosterVeh: undefined, run: undefined, RUN_OVER: undefined, runMarker: undefined, runOver: undefined, save: undefined, say: undefined, scene: undefined,
    scope: undefined, scopeWant: undefined, services: undefined, shake: undefined, shop: undefined, shopCam: undefined, shopOpen: undefined, shots: undefined,
    shoulder: undefined, shoveParked: undefined, show: undefined, showBigMap: undefined, showWeapon: undefined, showZone: undefined, sip: undefined, sipStep: undefined,
    sk: undefined, skateEvent: undefined, skateLog: undefined, sky: undefined, SKY_H: undefined, skyStep: undefined, skyWet: undefined, slap: undefined,
    SLAP_REACT: undefined, slides: undefined, slideStep: undefined, slotCycle: undefined, slotPick: undefined, smoke: undefined, smokeStep: undefined, soak: undefined,
    soakDown: undefined, SOAKED: undefined, soakSaid: undefined, soft: undefined, softYaw: undefined, spillRider: undefined, spills: undefined, spinning: undefined,
    splashSaid: undefined, sq: undefined, sqV: undefined, stage3cStep: undefined, STAND_COST: undefined, standingAhead: undefined, startBust: undefined, startDry: undefined,
    startFare: undefined, startGeyser: undefined, startIncident: undefined, startJam: undefined, startLitter: undefined, startLoop: undefined, startRun: undefined, stashes: undefined,
    stats: undefined, statsHtml: undefined, step: undefined, stepSide: undefined, stocked: undefined, streetLitter: undefined, streetStep: undefined, stumbleT: undefined,
    stuntLand: undefined, stuntSlow: undefined, sun: undefined, swapHeld: undefined, swimming: undefined, swimMove: undefined, swimPh: undefined, swimSaid: undefined,
    swimStuck: undefined, swingT: undefined, tagged: undefined, tagHome: undefined, tagVeh: undefined, takeBridge: undefined, takeCruiser: undefined, takeRide: undefined,
    TAXI: undefined, tgt: undefined, thirsty: undefined, thrown: undefined, tIdx: undefined, timeScale: undefined, tipDrive: undefined, tireSmoke: undefined,
    tireStep: undefined, toast: undefined, toastTimer: undefined, trackCells: undefined, traffic: undefined, trains: undefined, tro: undefined, troAt: undefined,
    trolley: undefined, UNCLE_T: undefined, uncleT: undefined, updatePicks: undefined, updateSpills: undefined, useHome: undefined, vehicles: undefined, vehTire: undefined,
    vendBlackM: undefined, vendFrontM: undefined, vendors: undefined, vinylHave: undefined, walkers: undefined, walkStep: undefined, wasFoot: undefined, WASH_SPOTS: undefined,
    wasHeld: undefined, washes: undefined, washStep: undefined, water: undefined, waterStop: undefined, waypoint: undefined, waypointStep: undefined, wearFit: undefined,
    wearing: undefined, weather: undefined, weatherT: undefined, wet: undefined, wetHit: undefined, wetLook: undefined, wetPrints: undefined, wetStep: undefined,
    wheelOpen: undefined, wheelPick: undefined, wheelSel: undefined, WHOA: undefined, wipeout: undefined, world: undefined, wpn: undefined, wrA: undefined,
    wrecks: undefined, wreckStep: undefined, writtenUp: undefined, wrM: undefined, wrR: undefined, wworks: undefined, zoneHere: undefined,
  } as unknown as World;
  wld.recast = recast; wld.say = say; wld.respectPop = respectPop; wld.toast = toast; wld.showZone = showZone; wld.stats = stats; wld.showWeapon = showWeapon; wld.startRun = startRun; wld.endRun = endRun; wld.deliver = deliver; wld.startJam = startJam; wld.endJam = endJam; wld.clipIt = clipIt; wld.autoClip = autoClip; wld.headPos = headPos; wld.camera_ = camera_; wld.render = render;

  await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 30)));

  // ---------- renderer: photo-lit by the sky, soft shadows and a little glow on desktops
  const renderer = new THREE.WebGLRenderer({ antialias: lowSpec, powerPreference: 'high-performance' }); wld.renderer = renderer;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, lowSpec ? 1.5 : 1.5));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = lowSpec ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  $('view').appendChild(renderer.domElement);
  if (lowSpec) { releaseCanvasesAfterUpload(); setLean(true); setPaintScale(0.5); }

  
  // the rigged people load alongside; if they can't, the simple ones fill in
  // the classic-style Memphis people are everyone now; ?oldpeople brings back the rigged models from before
  const oldPeople = new URLSearchParams(location.search).has('oldpeople');
  useClassicPeople(!oldPeople);
  // the 2027 street people (humans.ts); ?blockpeople keeps the classic low-poly ones
  useCars2(!new URLSearchParams(location.search).has('oldcars'));
  const humansOn = !oldPeople && !new URLSearchParams(location.search).has('blockpeople') && !new URLSearchParams(location.search).has('simple');
  const humansP = humansOn ? loadHumans(lowSpec).then(() => setHumanMaker(makeHuman)).catch((e) => console.warn('humans', e)) : Promise.resolve();
  const peopleP = !oldPeople || new URLSearchParams(location.search).has('simple') ? Promise.resolve() : loadPeople(lowSpec).catch((e) => console.warn('people', e));
  // ?real: the real Memphis from OpenStreetMap (a test mode while it's built out)
  const REAL = realMode(); wld.REAL = REAL;
  // the real map's stunt ramps are the 36 Unique Stunt Jumps (explore/jumps.ts); the classic map keeps its 12
  if (REAL) RAMPS.splice(0, RAMPS.length, ...jumpRamps());
  wld.realData = null;
  // the real ground under it (the bluff, the river bottoms, the hills of Midtown); flat if it can't load
  const realP = REAL ? Promise.all([loadReal().then((d) => { wld.realData = d; }), loadTerrain()]) : Promise.resolve();
  // loading screen bar (mound.html #loadBar): fills with the assets, then stripes while Memphis is built
  const loadBar = (f: number | null) => { if (f === null) $('loadBar').classList.add('busy'); else ($('loadFill') as HTMLElement).style.width = `${Math.max(2, Math.round(f * 100))}%`; };
  try { wld.A = await loadAssets(renderer, (f) => { $('loadP').textContent = `LOADING THE NEIGHBORHOOD... ${Math.round(f * 100)}%`; loadBar(f); }, lowSpec); await peopleP; await humansP; if (REAL) { $('loadP').textContent = 'LOADING MEMPHIS...'; loadBar(null); } await realP; }
  catch { $('loadP').textContent = "COULDN'T LOAD THE NEIGHBORHOOD. CHECK YOUR CONNECTION AND RELOAD."; $('loading').classList.add('err'); $('loadBar').style.display = 'none'; return; }
  $('loadP').textContent = 'BUILDING THE BLOCK...'; loadBar(null);
  await new Promise((r) => setTimeout(r, 20));

  const scene = new THREE.Scene(); wld.scene = scene;
  const FOG = lowSpec ? 220 : 420; wld.FOG = FOG; // phones see less far: they stream only the ring of chunks around Mane (real.ts RAD)
  scene.environment = wld.A.env;
  scene.environmentIntensity = 0.5;
  scene.background = wld.A.sky;
  scene.backgroundIntensity = 1.05;
  scene.fog = new THREE.Fog('#c6d3e0', FOG * 0.3, FOG);
  const camera = new THREE.PerspectiveCamera(62, 1, 0.3, FOG + 60); wld.camera = camera;

  // the sun sits where it is in the sky photo, so the shadows agree with the sky
  const sun = new THREE.DirectionalLight('#fff2dc', 3.1); wld.sun = sun;
  sun.castShadow = true;
  sun.shadow.mapSize.set(lowSpec ? 1024 : 2048, lowSpec ? 1024 : 2048);
  const S = lowSpec ? 50 : 75;
  Object.assign(sun.shadow.camera, { left: -S, right: S, top: S, bottom: -S, near: 1, far: 400 });
  sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.04;
  if (!lowSpec) sun.shadow.radius = 3;
  scene.add(sun, sun.target);

  setCarQuality(!lowSpec);
  // the 2027 look (look.ts): real leaves and bark on every tree, a gray sky in bad weather, the city's glow at night,
  // more light in the shade and a color grade on desktops. ?oldlook keeps the look from before (A.look is null then)
  const NEW_LOOK = !!wld.A.look; wld.NEW_LOOK = NEW_LOOK;
  setTreeLook(wld.A.look);
  if (REAL) setMapScale(REAL_MAP_SCALE);
  const realWorld = REAL && wld.realData ? buildRealWorld(lowSpec, wld.A, wld.realData) : null; wld.realWorld = realWorld;
  const world = realWorld ?? buildWorld(lowSpec, wld.A); wld.world = world;
  scene.add(world.root);
  // the developer inspector: what OpenStreetMap says each building is, and what its site kit added (inspector.ts)
  if (realWorld && new URLSearchParams(location.search).has('inspect')) makeInspector(realWorld.inspect, camera, scene);
  const liftSkip = new Set<THREE.Object3D>([world.root, sun, sun.target]); wld.liftSkip = liftSkip;
  const C: Colliders = world.colliders; wld.C = C;
  // who's on the sidewalks: mostly neighbors, some skaters, and fans in gold and black on their way to a game
  // what people on the street might be carrying: indexes into BLASTERS
  const PED_ARMS = [0, 6, 9, 7, 10, 2, 0, 9, 3, 11, 6, 1, 8, 4, 5];
  const armRig = (rig: Rig, b: number) => {
    const g = makeBlaster(BLASTERS[b].kind); g.rotation.x = Math.PI / 2; g.scale.setScalar(BLASTERS[b].kind === 'slugger' ? 1.1 : 1.3);
    attachHand(rig, g); rig.root.userData.carry = b; rig.root.userData.carryObj = g;
  }; wld.armRig = armRig;
  // a skater's board under their feet, a bit bigger and brighter than Mane's so it reads from the street
  const addBoard = (rig: Rig, i: number) => {
    const b = makeBoard(); b.root.scale.setScalar(1.3);
    const deck = ['#e03a2a', '#f5c542', '#2a9ad8', '#3ac86a', '#e85ab0'][i % 5];
    b.root.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined; if (m && m.color && m.color.getHexString() === '1c3f84') { (o as THREE.Mesh).material = m.clone(); ((o as THREE.Mesh).material as THREE.MeshStandardMaterial).color.set(deck); } });
    rig.root.add(b.root); rig.root.userData.board = b.root; rig.root.userData.lift = 0.17; rig.body.position.y = 0.17;
  };
  // the district cast (cast.ts): on the real map most of the sidewalk crowd comes from Jack's NPC guide, picked for the
  // district and the hour. One in five stays one of the everyday Memphis types (fans, church ladies, kids). ?nocast turns it off
  const CAST_ON = REAL && !!wld.realData && !oldPeople && !new URLSearchParams(location.search).has('nocast'); wld.CAST_ON = CAST_ON;
  const onStreet = new Map<string, number>();
  const castPool = new Map<string, Rig[]>();
  let pooled = 0, castN = 0, lastBuild = 0;
  const POOL_MAX = lowSpec ? 12 : 32;
  const handsFree = (c: Cast) => !c.look.extras.some((e) => ['roller', 'box', 'case', 'tool', 'board', 'guitar', 'can', 'ball'].includes(e)) && c.move !== 'skate';
  const castRig = (c: Cast): Rig => {
    const free = castPool.get(c.id);
    if (free?.length) { pooled--; return free.pop()!; }
    const n = castN++;
    const rig = makeClassic(temperArch(c), 5000 + n * 7919, undefined, { outfit: c.look, ride: c.move === 'skate' });
    if (c.move === 'skate') addBoard(rig, n);
    else if (n % 6 === 2 && handsFree(c)) armRig(rig, PED_ARMS[Math.floor(n / 6) % PED_ARMS.length]);
    rig.root.userData.cast = c.id;
    lastBuild = performance.now();
    return rig;
  };
  const tally = (id: string | undefined, k: number) => { if (id) onStreet.set(id, (onStreet.get(id) ?? 0) + k); };
  const districtHere = (x: number, z: number) => districtAt(nearestZone(REAL_ZONES, x, z), x, z);
  const dropRig = (r: Rig) => dropHuman(r) || r.root.traverse((o) => {
    const m = o as THREE.SkinnedMesh; if (!m.isSkinnedMesh) return;
    m.geometry.dispose(); const mat = m.material as THREE.MeshStandardMaterial; mat.map?.dispose(); mat.dispose();
  }); wld.dropRig = dropRig;
  const dress = (i: number): { kind: PedKind; rig: Rig } => {
    if (CAST_ON && i % 5 !== 4) {
      const sp = world.playerSpawn, c = pickCast(districtHere(sp.x, sp.z), streetClock.hour, Math.random, onStreet);
      if (c) { tally(c.id, 1); return { kind: c.move === 'skate' ? 'skater' : 'resident', rig: castRig(c) }; }
    }
    const kind: PedKind = i % 8 === 3 ? 'skater' : i % 7 === 5 ? 'fan' : 'resident';
    if (kind === 'fan') {
      const rig = makePerson(i * 37 + 11, { top: i % 2 ? '#f5c542' : '#1a1020', cap: i % 2 ? '#1a1020' : '#f5c542' });
      const finger = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.42, 0.06), new THREE.MeshStandardMaterial({ color: '#f5c542', roughness: 0.8 })); attachHand(rig, finger);
      return { kind, rig };
    }
    // only the skater kids skate (beanie, tee, shorts): the board they'd carry goes under their feet, a bit bigger
    // and brighter than Mane's so it reads from the street
    const rig = makePerson(i * 37 + 11, kind === 'skater' ? { arch: 'skater', ride: true } : {});
    if (kind === 'skater') addBoard(rig, i);
    // about one in six folks on the street carries something: knock them over (or soak them good) and it's yours
    else if (i % 6 === 2) armRig(rig, PED_ARMS[Math.floor(i / 6) % PED_ARMS.length]);
    return { kind, rig };
  };
  // on the real map, a crowd of cars and walkers is kept busy around Mane on the real streets
  const realTraffic = REAL && wld.realData ? new RealTraffic(scene, wld.realData, lowSpec ? 32 : 64, lowSpec ? 40 : 76, dress, lowSpec, world.playerSpawn, C) : null; wld.realTraffic = realTraffic;
  const traffic: Traffic = realTraffic ?? new Traffic(scene, lowSpec ? 12 : 20, lowSpec ? 24 : 40, dress); wld.traffic = traffic;
  // NPCs going wild: a driver that loses it, and the wreck when it finds somebody
  if (realTraffic) {
    const WILD = ['OUT THE WAY!', 'I\'M LATE, I\'M LATE!', 'MOVE IT!', 'GREEN MEANS GO!'];
    const WRECKED = ['YOU SEE THAT LIGHT?!', 'MY CAR!', 'WHO TAUGHT YOU TO DRIVE?!', 'I\'M CALLING MY COUSIN!', 'ARE YOU SERIOUS RIGHT NOW?!', 'THAT WAS A RED!'];
    realTraffic.onWild = (c) => { if (Math.hypot(c.x - wld.P.x, c.z - wld.P.z) < 90) say('DRIVER', WILD[Math.floor(Math.random() * WILD.length)], () => new THREE.Vector3(c.x, 2.4, c.z), 1800); };
    realTraffic.onWreck = (w) => {
      const d = Math.hypot(w.x - (wld.mode === 'car' ? wld.cur.x : wld.P.x), w.z - (wld.mode === 'car' ? wld.cur.z : wld.P.z));
      if (d > 160) return;
      Sound.sfx('crash', Math.max(0.12, Math.min(0.8, 0.25 + w.sp * 0.03) * (1 - d / 180)), 0.8 + Math.random() * 0.3);
      wld.shake = Math.max(wld.shake, Math.max(0, 0.35 - d * 0.012));
      wld.footDust(w.x, w.z, 1.6, 8);
      const c = Math.random() < 0.5 ? w.a : w.b;
      setTimeout(() => say('DRIVER', WRECKED[Math.floor(Math.random() * WRECKED.length)], () => new THREE.Vector3(c.x, 2.4, c.z), 2200), 700);
    };
  }
  // each cast member walks at the pace of how they get around (a runner runs, a cart goes slow)
  for (const p of traffic.peds) { const c = CAST_BY_ID.get(p.rig.root.userData.cast); if (c) p.speed = speedOf(c.move, Math.random); }
  // recast someone for where they are now and the hour, unless who they are already fits (then they stay the same
  // person, so circling the block shows the same faces). New people are built at most every 120 ms; reused ones any time
  // walk-ins wait here for their turn (several can walk in on one frame after Mane jumps across town)
  const recastQ = new Set<Ped>(); wld.recastQ = recastQ;
  function recast(p: Ped): boolean {
    if (!CAST_ON || p === wld.litter?.ped || p.down > 0 || p.wet > 0 || p.hop > 0) return true;
    const d = districtHere(p.x, p.z); if (!d) return true;
    const was = p.rig.root.userData.cast as string | undefined, cur = was ? CAST_BY_ID.get(was) : undefined;
    if (cur ? castFits(cur, d, streetClock.hour) : Math.random() < 0.2) return true;
    const c = pickCast(d, streetClock.hour, Math.random, onStreet); if (!c) return true;
    if (!castPool.get(c.id)?.length && performance.now() - lastBuild < 120) return false;
    const old = p.rig, rig = castRig(c);
    scene.remove(old.root);
    tally(was, -1);
    if (was && pooled < POOL_MAX) { (castPool.get(was) ?? castPool.set(was, []).get(was)!).push(old); pooled++; } else dropRig(old);
    rig.root.position.set(p.x, 0, p.z); rig.root.rotation.set(0, p.yaw, 0); rig.root.visible = old.root.visible;
    scene.add(rig.root);
    p.rig = rig; p.kind = c.move === 'skate' ? 'skater' : 'resident'; p.speed = speedOf(c.move, Math.random); p.rx = undefined;
    tally(c.id, 1);
    return true;
  }
  if (realTraffic) realTraffic.onWalkIn = (p) => { recastQ.add(p); };
  const control = (world as { control?: { update(dt: number): void; light(n: number, fx: number, fz: number): 'g' | 'y' | 'r' | null; stopAt(ri: number, e: 'a' | 'b'): boolean } }).control ?? null; wld.control = control;
  if (realTraffic && control) realTraffic.ctl = control;
  const water = new Water(scene, lowSpec); wld.water = water;
  // newspapers and leaves in the gutters and on the sidewalks, blown about by fast cars (litter.ts). Real map only:
  // it lays them along the streets
  // pools under anyone knocked out, Mane's wet footprints, damp tire tracks (wetprints.ts; wetStep)
  const wetPrints = new WetPrints(scene, lowSpec); wld.wetPrints = wetPrints;
  const streetLitter = realTraffic ? new Litter(scene, lowSpec, (cx, cz, r0, r1) => realTraffic.curbSpot(cx, cz, r0, r1, -1.4 + Math.random() * 3.6), curbY) : null; wld.streetLitter = streetLitter;
  const waterStop = { x: 0, y: 0, z: 0, r: 0.5, h: 1.5 }; wld.waterStop = waterStop;
  const wetLook = new WetLook(scene); wld.wetLook = wetLook;
  const save = readSave(); wld.save = save;
  // people who soak back: car owners who chase you down, and the neighborhood clubs on their own turf (crews.ts)
  const crews = new Crews(scene, C, {
    zone: (x, z) => wld.zoneHere(x, z),
    arm: (rig, b) => armRig(rig, b),
    drop: (rig, x, z) => wld.dropCarry(rig, x, z),
    say: (who, line, pos, ms) => say(who, line, pos, ms),
    toast: (big, small, ms) => toast(big, small, ms),
    sfx: (n, vol, rate) => Sound.sfx(n, vol, rate),
    spray: (x, y, z, dx, dy, dz, sp) => water.shoot(x, y, z, dx, dy, dz, sp, { npc: true, size: 0.06, spread: 0.06 }),
    lob: (x, y, z, vx, vy, vz) => { const sp = Math.hypot(vx, vy, vz) || 1; water.shoot(x, y, z, vx / sp, vy / sp, vz / sp, sp, { npc: true, ball: true, size: 0.18, spread: 0 }); },
    soakMane: (n) => wld.hurt(n),
    soakCar: (n) => { if (wld.mode === 'car') wld.damage(wld.cur, n / (HANDLING[wld.cur.model.style.kind]?.tough ?? 1)); },
    shove: (dx, dz) => { if (wld.mode === 'foot') { wld.P.x += dx; wld.P.z += dz; C.resolve(wld.P, 0.42); } },
    wet: (rig) => wetLook.soak(rig),
    shake: (n) => { wld.shake = Math.max(wld.shake, n); },
    spots: () => traffic.peds.filter((p) => p.rig.root.visible),
    cars: () => traffic.cars,
  }, lowSpec); wld.crews = crews;
  const crewState = () => ({ mode: wld.mode, x: wld.mode === 'car' ? wld.cur.x : wld.mode === 'board' ? sk.x : wld.P.x, z: wld.mode === 'car' ? wld.cur.z : wld.mode === 'board' ? sk.z : wld.P.z, yaw: wld.P.yaw, car: wld.cur, maneMode: wld.maneMode > 0 }); wld.crewState = crewState;
  // potholes in the lanes: they add up with the crash damage (potholes.ts)
  const potholes = new Potholes(scene, REAL && wld.realData ? realPotholes(wld.realData, world.playerSpawn, lowSpec ? 110 : 160) : classicPotholes(ROADS, 30), {
    damage: (n) => wld.damage(wld.cur, n), flat: () => { if (wld.cur.flat < 0) wld.flatTire(wld.cur, -1); },
    sfx: (n, vol, rate) => Sound.sfx(n, vol, rate), shake: (n) => { wld.shake = Math.max(wld.shake, n); }, toast: (big, small, ms) => toast(big, small, ms),
  }); wld.potholes = potholes;

  // ---------- post: bloom on the bright bits (lights, chrome, wet spots), desktop only
  let composer: EffectComposer | null = null;
  wld.bloom = null;
  wld.grade = null;
  if (!lowSpec) {
    const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
    composer = new EffectComposer(renderer, rt);
    composer.addPass(new RenderPass(scene, camera));
    wld.bloom = new UnrealBloomPass(new THREE.Vector2(512, 512), 0.22, 0.5, 0.92); composer.addPass(wld.bloom);
    composer.addPass(new OutputPass());
    if (NEW_LOOK) { wld.grade = new ShaderPass(GradeShader); composer.addPass(wld.grade); }
  }

  installPit(wld);
  // ---------- feel on foot: Mane carries his weight. He builds into a run, skids when he reverses at speed, leans
  // into turns, squashes on a landing and stumbles off a big drop. A jump pressed just before landing, or just
  // after stepping off a ledge, still counts; let go of jump early for a short hop
  wld.coyote = 0; wld.jumpBuf = 0; wld.jumpCut = true; wld.pivotT = 0; wld.stumbleT = 0; wld.leanX = 0; wld.leanZ = 0; wld.lastYaw = 0; wld.stepSide = 0;
  wld.sq = 0; wld.sqV = 0; wld.footX = 0; wld.footZ = 0; wld.wasFoot = true;
  // ---------- feel on the blasters: recoil that kicks the arm, the body and the camera; heavy shots shove Mane
  // back; the aim pose blends in; a new blaster comes up from the hip; hits show a marker and a tick
  wld.rec = 0; wld.climb = 0; wld.aimBlend = 0; wld.drawT = 0;
  const board = makeBoard(); wld.board = board; board.root.visible = false; scene.add(board.root);
  const sk = new Skater(); wld.sk = sk;

  // ---------- markers: Rib Run start, delivery beam, the skate jam
  const runMarker = makeBeam('#d43a3a'); wld.runMarker = runMarker; runMarker.position.set(world.runStart.x, 0, world.runStart.z); scene.add(runMarker);
  const runTag = makeTag('RIB RUN', '#ff9a7a'); runTag.position.set(runMarker.position.x, 3.2, runMarker.position.z); scene.add(runTag);
  const jamMarker = makeBeam('#b07cff'); wld.jamMarker = jamMarker; jamMarker.position.set(JAM_SPOT.x, 0, JAM_SPOT.z); scene.add(jamMarker);
  const jamTag = makeTag('SKATE JAM', '#d8b8ff'); jamTag.position.set(JAM_SPOT.x, 3.2, JAM_SPOT.z); scene.add(jamTag);
  // the plaza is only on the old map: on the real map the skate parks hold the jams (skatejam.ts)
  if (REAL) { jamMarker.visible = false; jamTag.visible = false; }
  const dropBeam = makeBeam('#f5c542'); wld.dropBeam = dropBeam; dropBeam.visible = false; scene.add(dropBeam);
  // the exploration layer (Vinyl Records and the systems after it): real map only. Built further down, once the
  // home rewards it hands out are ready (see VINYL TIERS)
  wld.explore = null;

  // smoke from Uncle T's smoker
  // a soft round puff for all the smoke
  const puffTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d')!; const gr = g.createRadialGradient(32, 32, 2, 32, 32, 31);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })(); wld.puffTex = puffTex;
  const smokeMat = new THREE.SpriteMaterial({ map: puffTex, color: '#d8d0c8', transparent: true, opacity: 0.5, depthWrite: false });
  const smoke = Array.from({ length: 14 }, (_, i) => { const s = new THREE.Sprite(smokeMat.clone()); s.userData.t = i / 14; scene.add(s); return s; }); wld.smoke = smoke;

  // ---------- HUD
  const mapCanvas = $('map') as HTMLCanvasElement;
  const mapG = mapCanvas.getContext('2d')!;
  const bubbles = $('bubbles');
  const live: Bubble[] = [];
  function say(who: string, line: string, pos: () => THREE.Vector3, ms = 3200) {
    for (const b of live) if (who && b.el.dataset.who === who) b.until = 0;
    if (live.length > 6) live[0].until = 0;
    const el = document.createElement('div'); el.className = 'bubble'; el.dataset.who = who;
    el.innerHTML = who ? `<b>${who}</b>` : ''; el.appendChild(document.createTextNode(line));
    bubbles.appendChild(el);
    live.push({ el, pos, until: performance.now() + ms });
    Sound.sfx('blip', 0.3);
  }
  wld.toastTimer = 0;
  // RESPECT +: a chunky green pop when you do right by the neighborhood
  let respectTimer = 0;
  function respectPop() {
    const el = $('respect'); el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
    clearTimeout(respectTimer); respectTimer = window.setTimeout(() => el.classList.remove('pop'), 2400);
  }
  function toast(big: string, small = '', ms = 2600) {
    $('toast').innerHTML = `${big}${small ? `<small>${small}</small>` : ''}`;
    $('toast').style.opacity = '1';
    clearTimeout(wld.toastTimer); wld.toastTimer = window.setTimeout(() => ($('toast').style.opacity = '0'), ms);
  }
  let zoneShown: Zone | '' = '', zoneTimer = 0;
  function showZone(z: Zone) {
    if (z === zoneShown) return;
    zoneShown = z; $('zone').textContent = z; $('zone').style.opacity = '1';
    clearTimeout(zoneTimer); zoneTimer = window.setTimeout(() => ($('zone').style.opacity = '0'), 3200);
  }
  // ---------- Memphis Radio (radio/: Jack's stations, songs/drops/ads/talk from public/radio/<id>/manifest.json)
  const radio = new Radio($('radio')); wld.radio = radio;
  wld.heatWas = 0; wld.heatGoneAt = -1e9; wld.heatCooling = false; // for "heading home after a chaotic night"
  function stats() {
    const bits = wld.explore ? [`VINYL ${wld.explore.vinylCount}/${VINYL.length}`, `CARDS ${wld.explore.cardCount}/50`] : [];
    if (save.bestRun) bits.push(`BEST RUN $${save.bestRun}`);
    if (save.bestJam) bits.push(`BEST JAM ${save.bestJam.toLocaleString()}`);
    $('stats').textContent = bits.join('  ·  ');
  }
  stats();
  function showWeapon() {
    const has = wld.wpn >= 0;
    const img = $('wImg') as HTMLImageElement;
    // empty-handed: Mane's own glove
    if (has && wld.icons[wld.wpn]) { img.src = wld.icons[wld.wpn]; img.style.display = 'block'; } else if (!has) { img.src = wld.HAND_IMG; img.style.display = 'block'; } else img.style.display = 'none';
    $('wHands').style.display = 'none';
    $('wHands').textContent = has ? BLASTERS[wld.wpn].name : 'HANDS';
    if (has && !wld.icons[wld.wpn]) $('wHands').style.display = 'block';
    $('wAmmo').textContent = has ? wld.ammoText(wld.wpn) : 'HANDS';
    $('wAmmo').style.color = has ? AMMO[BLASTERS[wld.wpn].ammo].color === '#2a8ad4' ? '#8fd8ff' : AMMO[BLASTERS[wld.wpn].ammo].color : '';
    wld.guns.forEach((g, i) => (g.visible = i === wld.wpn && wld.mode === 'foot'));
    wld.pack.visible = has && BLASTERS[wld.wpn].kind === 'pack' && wld.mode === 'foot';
  }


  // ---------- Rib Run: five hot plates, the clock, and how clean you drive
  const run = { on: false, stops: [] as typeof world.deliveries, i: 0, time: 0, fresh: 100, cash: 0, customer: null as Rig | null }; wld.run = run;
  const actorPos = () => (wld.mode === 'car' ? wld.cur : wld.mode === 'board' ? sk : wld.P); wld.actorPos = actorPos;
  function startRun() {
    const pool = [...world.deliveries].sort(() => Math.random() - 0.5);
    run.stops = pool.slice(0, 5); run.i = 0; run.fresh = 100; run.cash = 0; run.on = true;
    setStopTime();
    say('UNCLE T', wld.mode === 'car' ? 'Five plates, hot. Don\'t you dare spill my sauce.' : 'Five plates, hot. Take Big Blue, she right there.', () => headPos(wld.uncleT.root, 2.4), 3600);
    Sound.sfx('select', 0.6);
    $('timer').style.display = 'block'; $('fresh').style.display = 'block';
    runMarker.visible = false; runTag.visible = false;
  }
  function setStopTime() {
    const s = run.stops[run.i];
    const from = actorPos();
    run.time = Math.hypot(s.x - from.x, s.z - from.z) / 10 + 18 + (run.i === 0 && wld.mode !== 'car' ? 8 : 0);
    dropBeam.position.set(s.x, 0, s.z); dropBeam.visible = true;
    $('obj').textContent = `RIB RUN ${run.i + 1}/5: ${s.name}`;
  }
  const IDLE_OBJ = REAL ? 'RIB RUN AT UNCLE T\'S PIT · SKATE JAMS AT TOBEY AND AL TOWN' : 'RIB RUN AT UNCLE T\'S PIT · SKATE JAM AT THE FAIRGROUNDS'; wld.IDLE_OBJ = IDLE_OBJ;
  function endRun(done: boolean) {
    run.on = false; dropBeam.visible = false; $('timer').style.display = 'none';
    runMarker.visible = true; runTag.visible = true;
    if (done) {
      save.runs++;
      const best = run.cash > save.bestRun; if (best) save.bestRun = run.cash;
      writeSave(save); stats(); track('rib_run_done', { cash: run.cash, best });
      toast(`RIB RUN DONE: $${run.cash}`, best ? 'NEW BEST! UNCLE T IS PROUD.' : 'UNCLE T SAYS COME BACK TOMORROW.', 4000);
      Sound.sfx('ding', 0.7);
    } else { toast('THE RIBS GOT COLD', 'HEAD BACK TO UNCLE T\'S PIT TO TRY AGAIN', 3500); Sound.sfx('whiff', 0.6); }
    $('obj').textContent = IDLE_OBJ;
  }
  function deliver() {
    const s = run.stops[run.i];
    const tip = Math.round(run.fresh / 10 + run.time / 2);
    run.cash += 20 + tip; save.cash += 20 + tip; save.earned += 20 + tip; writeSave(save);
    if (run.customer) scene.remove(run.customer.root);
    const c = makePerson(run.i * 13 + s.name.length);
    c.root.position.set(s.x, 0, s.z); scene.add(c.root); run.customer = c;
    say(s.who, s.line, () => headPos(c.root, 2.3), 3800);
    toast(`+$${20 + tip}`, `TIP $${tip}`, 1500);
    Sound.sfx('eat', 0.6);
    run.i++;
    if (run.i >= run.stops.length) endRun(true); else setStopTime();
  }
  $('obj').textContent = IDLE_OBJ;

  // ---------- Skate Jam: 90 seconds in the plaza, bank as many points as you can
  const jam = { on: false, time: 0, score: 0 }; wld.jam = jam;
  wld.jamLatch = false;
  function startJam() {
    jam.on = true; jam.time = 90; jam.score = 0;
    if (wld.mode === 'foot') wld.boardOn();
    toast('SKATE JAM: 90 SECONDS', 'OLLIE, FLIP, GRAB, GRIND. LAND IT TO BANK IT.', 3000);
    Sound.sfx('select', 0.6);
    $('timer').style.display = 'block'; $('fresh').style.display = 'none';
    jamMarker.visible = false; jamTag.visible = false;
    $('obj').textContent = 'SKATE JAM: 5,000 LOCAL · 15,000 BLUFF CITY · 30,000 LEGEND';
  }
  function endJam() {
    jam.on = false; $('timer').style.display = 'none'; jamMarker.visible = !REAL; jamTag.visible = !REAL;
    const pay = Math.floor(jam.score / 50); save.cash += pay; save.earned += pay;
    const best = jam.score > save.bestJam; if (best) save.bestJam = jam.score; writeSave(save); stats();
    const tier = jam.score >= 30000 ? 'LEGEND OF THE BLUFF' : jam.score >= 15000 ? 'BLUFF CITY PRO' : jam.score >= 5000 ? 'LOCAL HERO' : 'KEEP PUSHING';
    toast(`JAM OVER: ${jam.score.toLocaleString()}`, `${tier} · +$${pay}${best ? ' · NEW BEST!' : ''}`, 4500);
    Sound.sfx(jam.score >= 5000 ? 'ding' : 'whiff', 0.7);
    $('obj').textContent = IDLE_OBJ;
  }
  // park sessions: a timed Skate Jam with goals at each skate park on the real map (skatejam.ts, parks from skatespots.ts)
  const parks = new ParkJams({
    scene, actor: () => { const a = wld.mode === 'board' ? sk : wld.P; return { x: a.x, z: a.z, y: a.y, mode: wld.mode }; },
    busy: () => run.on || jam.on || !!wld.explore?.mayhemOn || wld.bust.on || wld.dry.on,
    boardOn: () => wld.boardOn(), beam: (c) => makeBeam(c), tag: (t, c) => makeTag(t, c),
    toast: (a, b, ms) => toast(a, b, ms), sfx: (n, v, r) => void Sound.sfx(n, v, r), jingle: (k, v) => Sound.jingle(k, v),
    pay: (n) => { save.cash += n; save.earned += n; writeSave(save); stats(); },
    timer: (on, big = '', small = '') => { $('timer').style.display = on ? 'block' : 'none'; if (on) { $('timerT').textContent = big; $('timerS').textContent = small; $('fresh').style.display = 'none'; } },
    obj: (t) => { $('obj').textContent = t ?? IDLE_OBJ; },
  }); wld.parks = parks;

  // ---------- talk lines
  const UNCLE_T = ['Smoker been goin\' since four this morning.', 'You find all them records yet? Malik say there\'s ninety-nine.', 'Orange Mound been here since 1890. Built it ourselves.', 'Bring Big Blue back without a scratch. I mean it.', 'Hydrants on every corner if your blaster run dry. Don\'t tell the city.']; wld.UNCLE_T = UNCLE_T;
  const MALIK = ['Records turn up under the overpasses. Look in the shade.', 'Somebody left a record out on Mud Island, by the river.', 'Check the alleys behind Beale. Musicians drop stuff back there.', 'Ninety-nine records, mane. A grand a piece.', 'Pothole found one in a parking lot. He won\'t share.', 'Skate jams at Tobey and Al Town. Fill your Mane Meter, then flip while you grab.']; wld.MALIK = MALIK;
  const DODGE = ['AYE, WATCH IT!', 'MANE!', 'SLOW DOWN, CAN!', 'I SAW THAT!', 'IS THAT BIG BLUE?!', 'NOT TODAY!', 'BOY!']; wld.DODGE = DODGE;
  const SOAKED = ['AYE! I JUST GOT MY HAIR DID!', 'IT\'S A HUNDRED DEGREES. THANK YOU!', 'NOT THE NEW SHOES, MANE!', 'OK... THAT FELT GOOD.', 'I\'M TELLING YOUR UNCLE!', 'STAY HYDRATED, I GUESS!', 'COLD! COLD! COLD!', 'YOU GOT JOKES, HUH?']; wld.SOAKED = SOAKED;
  const RIDE = ['Take it, Mane! Just bring it back with gas in it.', 'You need it more than me. Go \'head!', 'Long as you don\'t touch my radio presets.', 'Mane on a mission? Say less.', 'Keys in it. I was walkin\' to get wings anyway.', 'Drive it like it\'s yours. It\'s not, but still.']; wld.RIDE = RIDE;
  const AETHER_RIDE = ['PASSENGER DETECTED. MANUAL MODE UNLOCKED.', 'WELCOME, VALUED MANE. PLEASE HYDRATE RESPONSIBLY.']; wld.AETHER_RIDE = AETHER_RIDE;
  const BRIDGE_TRUCKER = ['Arkansas is closed anyway! Take her!', 'Ten forward gears, Mane. Good luck.', 'That load is due in Little Rock... someday.', 'Mind the trailer on the turns!', 'Breaker breaker, I just got jacked by a lion.']; wld.BRIDGE_TRUCKER = BRIDGE_TRUCKER;
  const RUN_OVER = ['OOF!', 'MY MANE!', 'I HAD THE LIGHT!', 'WHO TAUGHT YOU TO DRIVE?!', 'OKAY. OKAY. I\'M GOOD.']; wld.RUN_OVER = RUN_OVER;
  const HIT_DRIVER = ['Get out the street, Mane!', 'You saw me coming!', 'My bad! ...Kinda.', 'Crosswalk is RIGHT THERE!']; wld.HIT_DRIVER = HIT_DRIVER;
  wld.tIdx = 0; wld.mIdx = 0; wld.rIdx = 0; wld.ringLatch = false; wld.hydrantLatch = -1;

  // ---------- controls
  Input.attach(renderer.domElement);
  Input.stickEl = $('stick'); Input.knobEl = $('stick').querySelector('i')!;
  Input.bindButton($('bAction'), 'action'); Input.bindButton($('bJump'), 'jump'); Input.bindButton($('bJump'), 'brake');
  Input.bindButton($('bSprint'), 'sprint'); Input.bindButton($('bRadio'), 'radio'); Input.bindButton($('bRadioPrev'), 'radioPrev'); Input.bindButton($('bJob'), 'job'); Input.bindButton($('bLookL'), 'lookL'); Input.bindButton($('bLookR'), 'lookR'); Input.bindButton($('bMenu'), 'menu');
  Input.bindButton($('bFire'), 'fire'); Input.bindAim($('bFire')); Input.bindButton($('bAim'), 'aimTog'); Input.bindButton($('bShoulder'), 'shoulder'); Input.bindButton($('bSwap'), 'swap'); Input.bindButton($('bBoard'), 'board');
  const help = isTouch
    ? 'LEFT THUMB MOVES (AND DRIVES). DRAG THE RIGHT SIDE TO LOOK. ACTION GETS IN CARS AND TALKS. FIRE SOAKS (SLIDE YOUR THUMB OFF FIRE TO SHOOT ANY WAY), AIM LOCKS ON (SWIPE FOR THE NEXT TARGET, ⇄ SWAPS SHOULDER), SWAP CHANGES BLASTERS. BOARD HOPS ON YOUR SKATEBOARD: JUMP TO OLLIE, FLIP (WITH THE STICK FOR OTHER FLIPS; TAP AGAIN FOR A DOUBLE) AND HOLD GRAB IN THE AIR, LAND ON RAILS, LEDGES AND BENCHES TO GRIND (THE STICK PICKS THE GRIND, GRAB ON THE RAIL SWITCHES), GRAB ON THE GROUND MANUALS. A FULL MANE METER: FLIP WHILE HOLDING GRAB FOR A SPECIAL. SKATE JAMS AT TOBEY SKATE PARK AND AL TOWN. OFF A STUNT RAMP: STEER SPINS THE CAR, GAS AND BRAKE FLIP IT, HAND BRAKE + STEER ROLLS IT; LAND IT WHEELS DOWN. IN A CAR, RADIO ▶ AND ◀ CHANGE STATIONS. CINE (TOP) SWITCHES TO THE CINEMATIC CAMERA. AFTER A BIG CRASH OR JUMP, TAP INSTANT REPLAY TO WATCH IT AGAIN. TAP THE LITTLE MAP FOR THE CITY MAP.'
    : 'WASD MOVE AND DRIVE · E GET IN ANY CAR, TALK · CLICK OR F FIRE (AT THE MOUSE) · HOLD RIGHT MOUSE TO AIM AND LOCK ON (WHEEL OR FLICK FOR THE NEXT TARGET, TAB LOCK OFF/ON, X SWAP SHOULDER) · Q SWAP BLASTER, HOLD Q FOR THE WEAPON WHEEL (MOUSE WHEEL PICKS INSIDE A SLOT), 1-8 STRAIGHT TO A SLOT · B SKATEBOARD · SPACE JUMP/OLLIE/HANDBRAKE · ON THE BOARD: F FLIP (WASD + F FOR OTHER FLIPS, F AGAIN FOR A DOUBLE), HOLD Q GRAB (WASD PICKS IT), Q ON THE GROUND = MANUAL, A/D IN THE AIR SPIN, LAND ON A RAIL, LEDGE OR BENCH TO GRIND (WASD PICKS IT, Q SWITCHES), FULL MANE METER: HOLD Q + F = SPECIAL · CAR IN THE AIR: A/D SPIN, W/S FLIP, SPACE + A/D ROLL, LAND WHEELS DOWN · SHIFT RUN · R / T RADIO NEXT / PREVIOUS STATION · H HORN · G CINEMATIC CAMERA (IN A CAR) · Y INSTANT REPLAY (WHEN OFFERED) · RIGHT-DRAG TO LOOK (LEFT-DRAG IN A CAR) · M MAP · ESC PAUSE · SOAK TOO MANY PEOPLE AND THE PATROL COMES: LOSE THEM AT A CAR WASH OR A FRESH FIT RACK';
  $('menuHelp').textContent = help; // the controls live in the pause menu; the start screen is just the art + PLAY
  // phones and Bluetooth controllers (a TV has no keyboard: a remote's OK button is the tap browsers want before sound plays)
  Pads.init(); Pads.note = (big, small = '') => toast(big, small, 2600); Pads.mode = () => (wld.mode === 'car' && wld.isHeli(wld.cur) ? 'heli' : wld.mode);
  $('padHelp').textContent = PAD_HELP;
  window.addEventListener('keydown', () => Sound.unlock());

  wld.paused = true;
  $('loading').style.display = 'none';
  $('start').style.display = 'flex'; Analytics.ready();
  $('go').addEventListener('click', () => {
    Analytics.play(() => !wld.paused || wld.shopOpen);
    Sound.unlock(); $('start').style.display = 'none'; wld.paused = false;
    void Sound.music('music_pitstop', 0.18);
    showZone(wld.zoneHere(wld.P.x, wld.P.z) as Zone);
    say('UNCLE T', 'Free roam, nephew. City\'s yours. Ribs ready when you are.', () => headPos(wld.uncleT.root, 2.4), 4200);
    const el = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => void };
    if (isTouch) { try { void (el.requestFullscreen?.() ?? el.webkitRequestFullscreen?.()); } catch { /* not allowed */ } }
  });
  const sndMenu = soundMenu(radio); // the SOUND submenu (soundmenu.ts)
  const openMenu = () => { wld.paused = true; Input.resetStick(); $('menu').style.display = 'flex'; sndMenu.reset(); Sound.engine(false); Sound.siren(0); Sound.rain(0); radio.pause(true); $('statsBox').style.display = 'none'; $('exBox').style.display = 'none'; $('mapBox').style.display = 'block'; $('mStats').textContent = 'STATS'; wld.showBigMap(); }; wld.openMenu = openMenu;
  const closeMenu = () => { wld.paused = false; $('menu').style.display = 'none'; Input.clearPressed(); radio.pause(false); }; wld.closeMenu = closeMenu;
  $('mResume').addEventListener('click', closeMenu);
  $('mapwrap').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (!wld.paused) openMenu(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && !wld.paused) openMenu(); });

  // ---------- CLIP IT (clips.ts + clipui.ts): the last few seconds are always being recorded; keep them, trim, share
  const clipPrefs: ClipPrefs = loadPrefs(lowSpec);
  const clipRec = new ClipRecorder(renderer.domElement, () => Sound.tap(), lowSpec, clipPrefs.hq); wld.clipRec = clipRec;
  let clipBusy = false, clipCd = 0, autoAt = 0, autoWhy = '', autoCd = 0;
  const clipUI = new ClipUI({
    baker: new Baker(() => Sound.context, () => Sound.out), prefs: clipPrefs, type: clipRec.type, phone: lowSpec,
    bps: () => clipRec.settings.bps * 1.3, keep: () => clipRec.settings.keep,
    setPrefs: (p) => { savePrefs(p); clipRec.quality(p.hq); },
    onOpen: () => { wld.paused = true; Input.resetStick(); $('menu').style.display = 'none'; Sound.engine(false); Sound.siren(0); Sound.rain(0); Sound.squeal(0); radio.pause(true); },
    onClose: () => { wld.paused = false; Input.clearPressed(); radio.pause(false); },
    toast: (big, small = '', ms = 2000) => toast(big, small, ms),
  }); wld.clipUI = clipUI;
  if (clipRec.ok) {
    $('bClip').classList.add('on');
    Input.bindButton($('bClip'), 'clip');
  }
  $('mClips').addEventListener('click', () => clipUI.review());
  // keep the last few seconds: why = what happened (an auto clip), '' = the player asked
  async function clipIt(why = '') {
    if (!clipRec.ok || clipBusy) return;
    if (clipRec.have < 2) { if (!why) toast('NOTHING TO CLIP YET', 'PLAY A FEW SECONDS FIRST', 1200); return; }
    clipBusy = true;
    const c = await clipRec.take(why).catch(() => null);
    clipBusy = false;
    if (c) { clipUI.kept(c); Sound.sfx('blip', 0.4, 1.4); }
    else if (!why) toast('COULD NOT CLIP THAT', '', 1200);
  }
  // a big moment clips itself a couple of seconds later (so the landing, the wreck, the getaway is in it)
  function autoClip(why: string) {
    if (why !== 'LOST THE PATROL' && wld.mode === 'car') cine.replay.mark(why, wld.cur.model.root, why === 'STUNT JUMP' ? 4 : 3, 1.3);
    const now = performance.now();
    if (!clipRec.ok || !clipPrefs.auto || clipUI.open || now < autoCd || autoAt) return;
    autoAt = now + 2200; autoWhy = why;
  }
  function clipStep(now: number) {
    clipRec.tick(wld.paused || document.hidden || clipUI.open);
    if (Input.consume('clip') && now > clipCd) {
      clipCd = now + 1200;
      if (clipUI.noteUp) clipUI.review(); else { autoAt = 0; void clipIt(); }
    }
    if (autoAt && now >= autoAt && !wld.paused) { autoAt = 0; autoCd = now + 25000; void clipIt(autoWhy); }
  }

  // ---------- CINEMA (cinema.ts): the cinematic driving camera, the instant replay, slow-mo on the rare big moment
  const cinePrefs = loadCinePrefs();
  const cineHost = {
    phone: lowSpec, ray: (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, pad = 0) => C.ray(x0, y0, z0, x1, y1, z1, pad),
    toast: (big: string, small = '', ms = 1200) => toast(big, small, ms),
    quiet: () => { Sound.engine(false); Sound.siren(0); Sound.squeal(0); },
    clip: (why: string) => { void clipIt(why); },
  };
  const cine = {
    cam: new CineCam(cineHost), slow: new SlowMo(),
    replay: new Replay(cineHost, (what) => { if (what === 'replay') { Input.press('replay'); Input.release('replay'); } else if (what === 'clip') cine.replay.clipLater(); else cineSkip = true; }),
  }; wld.cine = cine;
  let cineSkip = false;
  cine.slow.enabled = cine.replay.enabled = cinePrefs.moments;
  {
    // the pause menu switch (both together) and the CINE button for phones
    const b = document.createElement('button'); b.id = 'mCine';
    const label = () => { b.textContent = cinePrefs.moments ? 'SLOW-MO + REPLAYS: ON' : 'SLOW-MO + REPLAYS: OFF'; };
    label(); $('mClips').before(b);
    b.addEventListener('click', () => { cinePrefs.moments = !cinePrefs.moments; cine.slow.enabled = cine.replay.enabled = cinePrefs.moments; if (!cinePrefs.moments) cine.replay.drop(); saveCinePrefs(cinePrefs); label(); });
    const c = document.createElement('button'); c.id = 'bCine'; c.textContent = 'CINE'; c.setAttribute('aria-label', 'Cinematic camera');
    document.body.appendChild(c);
    c.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); Input.press('cine'); Input.release('cine'); });
  }
  const subj = (v: Veh): Subject => ({ x: v.x, y: v.y, z: v.z, yaw: v.yaw, v: v.v, lat: v.lat, len: v.model.length, air: v.air });
  // what the replay keeps each tick: your ride and Mane, then traffic, the police and the helicopters near the action
  const cineObjs: THREE.Object3D[] = [];
  function cineCollect() {
    const a = actorPos(), o = cineObjs, R2 = (lowSpec ? 45 : 65) ** 2, max = cine.replay.max;
    o.length = 0;
    if (wld.mode === 'car') o.push(wld.cur.model.root);
    o.push(wld.mane.root);
    for (const s of wld.SKY_H) if (s.g.visible && o.length < max) o.push(s.g);
    for (const u of wld.heat.units) if (o.length < max && (u.x - a.x) ** 2 + (u.z - a.z) ** 2 < R2) o.push(u.model.root);
    for (const c of traffic.cars) if (o.length < max && (c.x - a.x) ** 2 + (c.z - a.z) ** 2 < R2) o.push(c.model.root);
    for (const v of wld.vehicles) if (o.length < max && v !== wld.cur && (v.x - a.x) ** 2 + (v.z - a.z) ** 2 < R2 * 0.4) o.push(v.model.root);
    return o;
  }
  // after a game step: record the poses, watch for near misses and huge jumps
  function cineStep(dt: number) {
    cine.replay.record(dt, cineCollect());
    cine.replay.tick();
    if (wld.mode !== 'car') { if (cine.cam.on) cine.cam.toggle(false); return; }
    if (wld.flying.has(wld.cur) || wld.isHeli(wld.cur)) return;
    const s = subj(wld.cur);
    if (!wld.stuntSlow()) cine.slow.jump(wld.cur.launch, s, wld.cur.airT, wld.cur.vy);
    cine.slow.nearMiss(s, [traffic.cars, wld.heat.units], (b, sm, ms) => toast(b, sm, ms));
  }
  // a replay frame instead of a game frame: SKIP (any button or a tap), CLIP IT keeps it when it ends
  function replayFrame(dt: number, now: number) {
    if (Input.consume('clip')) cine.replay.clipLater();
    let skip = cineSkip; cineSkip = false;
    for (const b of ['action', 'jump', 'fire', 'menu', 'map', 'replay', 'cine', 'swap', 'board'] as const) if (Input.consume(b)) skip = true;
    if (skip) cine.replay.stop(camera); else cine.replay.frame(dt, camera, baseFov);
    if (!cine.replay.playing) { Input.clearPressed(); camera.fov = camFov; camera.updateProjectionMatrix(); return; }
    clipRec.tick(document.hidden);
    realWorld?.stream(camera.position.x, camera.position.z, false);
    render(now, true);
  }

  // ---------- camera
  wld.camYaw = wld.P.yaw + Math.PI; wld.camPitch = 0.28;
  const CAM_VIEWS = [{ name: 'CAMERA: NORMAL', d: 1 }, { name: 'CAMERA: FAR', d: 1.45 }, { name: 'CAMERA: CLOSE', d: 0.72 }]; wld.CAM_VIEWS = CAM_VIEWS;
  wld.camView = 0;
  let baseFov = 62;
  const camPos = new THREE.Vector3(wld.P.x, 4, wld.P.z + 6); wld.camPos = camPos;
  wld.shake = 0;
  // camIdle: seconds since you last moved the camera yourself (it waits a beat before it swings back behind you)
  // camSpeed: the car's speed, smoothed, for the pull-back and the FOV kick; jumpK: how far into the low jump shot
  wld.camIdle = 9; let camSpeed = 0, jumpK = 0, jumpSide = 1, camFov = 62;

  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    composer?.setSize(w, h);
    camera.aspect = w / h; baseFov = camera.fov = w / h < 1.5 ? 70 : 62; camera.updateProjectionMatrix(); camFov = baseFov;
  }
  resize();
  window.addEventListener('resize', resize);
  // the High graphics setting (desktops only; it remembers your pick)
  const gfx = setupGraphics({ renderer, scene, camera, sun, composer, fog: scene.fog as THREE.Fog, fogFar: FOG, wetMats: world.wetMats, photoMaps: world.photoMaps, resize, lowSpec });
  const keepHigh = new URLSearchParams(location.search).has('high'); // for testing: never step down
  const gfxLabel = () => { $('mGfx').textContent = gfx.high ? 'GRAPHICS: HIGH' : 'GRAPHICS: NORMAL'; };
  if (lowSpec) $('mGfx').style.display = 'none';
  gfxLabel();
  $('mGfx').addEventListener('click', () => { gfx.set(!gfx.high); gfxLabel(); });
  window.addEventListener('orientationchange', () => setTimeout(resize, 300));

  const v3 = new THREE.Vector3();
  function headPos(o: THREE.Object3D, h: number) { return v3.set(o.position.x, h, o.position.z).clone(); }

  // ---------- the loop
  let last = performance.now();
  let fps = 60, quality = 1; wld.timeScale = 1; let peopleDt = 0; wld.idleT = 0;
  function frame(now: number) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    fps = fps * 0.95 + (1 / Math.max(dt, 0.001)) * 0.05;
    Pads.update(dt);
    Input.poll();
    if (cine.replay.playing) { replayFrame(dt, now); return; }
    if (cine.replay.offered && !wld.paused && Input.consume('replay')) {
      // the auto clip of this moment waits for the replay instead, so the clip has the replay in it
      if (autoAt) { autoAt = 0; cine.replay.wantClip = true; }
      const want = cine.replay.wantClip;
      if (cine.replay.start(camera)) { cine.replay.wantClip = want; if (want) cine.replay.clipLater(); replayFrame(0, now); return; }
    }
    Input.consume('replay');
    if (wld.shopOpen || wld.modOpen) { Input.consume('menu'); Input.consume('map'); }
    if (Input.consume('menu')) { if (wld.paused && $('menu').style.display === 'flex') closeMenu(); else if (!wld.paused) openMenu(); }
    if (Input.consume('map')) { if (wld.paused && $('menu').style.display === 'flex') closeMenu(); else if (!wld.paused) openMenu(); }
    wld.timeScale = wld.wheelOpen ? 0.2 : 1;
    // hit-stop: a crash or a slap freezes the world for a few frames so it lands
    if (wld.hitStop > 0 && !wld.paused) { wld.hitStop -= dt; wld.timeScale *= 0.05; }
    if (wld.stuntSlow()) wld.timeScale *= 0.45;
    wld.timeScale *= cine.slow.scale(now);
    if (wld.paused || wld.mode !== 'car') Sound.squeal(0);
    if (!wld.paused) wld.step(wld.devFreeze ? 0 : dt * wld.timeScale, now);
    if (!wld.paused) faceStep(wld.devFreeze ? 0 : dt * wld.timeScale);
    if (!wld.paused && !wld.devFreeze) cineStep(dt * wld.timeScale);
    clipStep(now);
    peopleDt = wld.paused ? 0 : dt * wld.timeScale;
    realWorld?.stream(camera.position.x, camera.position.z, wld.heliAlt() > 25);
    // the clip review covers the screen: no need to draw the city behind it (and it frees the phone to make the video)
    if (!clipUI.open) render(now);
    // on a struggling phone, drop the resolution a notch once
    // a desktop that can't keep up on High steps down to Normal first
    if (gfx.high && !keepHigh && now > 12000 && fps < 30 && !wld.paused) { gfx.set(false, false); gfxLabel(); fps = 45; toast('GRAPHICS: NORMAL', 'HIGH WAS TOO HEAVY HERE. YOU CAN TURN IT BACK ON IN THE MENU', 2600); }
    else if (quality === 1 && now > 8000 && fps < 28 && !wld.paused) { quality = 0; renderer.setPixelRatio(Math.min(window.devicePixelRatio, lowSpec ? 1 : 1.1)); resize(); }
  }

  // ---------- Mane's face (maneface.ts): what he's going through, read off the game each frame
  function faceStep(dt: number) {
    wld.mane.face!.step(dt, {
      down: wld.downT > 0 || wld.dry.on, busted: wld.bust.on, hyd: wld.hyd, heat: wld.heat.level, sip: wld.sip.on, glow: wld.maneMode > 0,
      aim: wld.mode === 'foot' && (wld.aimT > 0 || wld.aimMode), fight: wld.fistL || wld.fistR,
      fall: wld.mode !== 'car' && !wld.P.grounded && !wld.swimming && wld.P.vy < -9, air: wld.mode === 'car' && wld.cur.air && wld.cur.airT > 0.5,
      cash: save.cash, shake: wld.shake,
    });
  }

  installStep(wld);
  installGates(wld);
  installWeather(wld);
  installPickups(wld);
  installBusted(wld);
  installShops(wld);
  installBigmap(wld);
  installRides(wld);
  installAircraft(wld);
  installSkymane(wld);
  installTrains(wld);
  installKnockout(wld);
  installGear(wld);
  installMelee(wld);
  installAim(wld);
  installTrafficfx(wld);
  installCarjack(wld);
  installStreet(wld);
  installDriving(wld);
  installDamage(wld);
  // ---------- camera: behind Mane, the car or the board; swings around behind you when you move
  const camLook = new THREE.Vector3(), camT = new THREE.Vector3();
  let aimSide = 0; // aim mode's extra step over the shoulder
  // the camera's floor on foot: what he last stood on (a roof, Jack 6 Dec 2026), so up there it rides at his height,
  // not at the 60% of it a jump gets; dropping off the edge, it follows him down
  const footBase = () => Math.min(wld.footY, wld.P.y);
  function camera_(dt: number) {
    const a = actorPos();
    const car = wld.mode === 'car' ? wld.cur : null;
    // aiming in (the Storm Rifle, the Bluff Cannon's scope): the camera tucks in over Mane's right shoulder and zooms
    wld.scope += ((wld.mode === 'foot' ? wld.scopeWant : 0) - wld.scope) * Math.min(1, dt * 8);
    // speed: the camera eases back and the view widens as the car winds up
    camSpeed += ((car ? Math.min(1, Math.abs(car.v) / 32) : 0) - camSpeed) * Math.min(1, dt * 2);
    // a big jump: the camera drops low and swings off to the side to watch it fly
    const bigAir = !!car && car.air && !wld.flying.has(car) && car.airT > 0.12 && (car.y > 1.8 || car.vy > 6 || car.airT > 0.55);
    if (bigAir && jumpK < 0.02) jumpSide = Math.random() < 0.5 ? -1 : 1;
    jumpK += ((bigAir ? 1 : 0) - jumpK) * Math.min(1, dt * (bigAir ? 2.6 : 3.2));
    const fovWant = (baseFov + Math.pow(camSpeed, 1.4) * 13 + jumpK * 6) * (1 - wld.scope * 0.62);
    camFov += (fovWant - camFov) * Math.min(1, dt * (wld.scope > 0.01 ? 12 : 3));
    if (Math.abs(camera.fov - camFov) > 0.05) { camera.fov = camFov; camera.updateProjectionMatrix(); }
    $('xhair').style.display = wld.scope > 0.25 ? 'block' : 'none';
    aimSide += ((wld.aimMode ? 0.4 : 0) - aimSide) * Math.min(1, dt * 8);
    const sh = (wld.scope * 0.75 + aimSide) * wld.shoulder, aimA = aimSide / 0.4;
    const tx = a.x + Math.cos(wld.camYaw) * sh, tz = a.z - Math.sin(wld.camYaw) * sh;
    const rcCam = !!car && car === wld.rc.car;
    const ty = rcCam ? 0.4 : car ? (car.model.length > 9 ? 3 : 1.4) + car.y * (wld.flying.has(car) ? 1 : 0.8) : 1.1 + footBase() + (wld.P.y - footBase()) * (wld.mode === 'board' ? 0.8 : 0.6) + wld.scope * 0.35;
    const dist = (rcCam ? 3.2 : car ? 7.5 + car.model.length * 0.3 + Math.max(0, car.model.length - 8) * 0.6 + camSpeed * 3.4 : wld.mode === 'board' ? 6.2 : 5.5) * (1 - wld.scope * 0.6) * (1 + aimA * 0.45) * CAM_VIEWS[wld.camView].d * (1 + jumpK * 0.2);
    // spinning a car in the air: the camera stays on the line it's flying, not on the way the body faces
    const flyLine = !!car && car.air && !wld.flying.has(car) && Math.hypot(car.v, car.lat) > 2;
    const yaw = flyLine ? Math.atan2(Math.sin(car!.yaw) * car!.v + Math.cos(car!.yaw) * car!.lat, Math.cos(car!.yaw) * car!.v - Math.sin(car!.yaw) * car!.lat) : car ? car.yaw : wld.mode === 'board' ? sk.yaw : wld.P.yaw;
    const vel = flyLine ? Math.hypot(car!.v, car!.lat) : car ? car.v : wld.mode === 'board' ? sk.v : 1;
    const behind = car && wld.driveLook ? yaw + Math.PI + wld.driveLook * Math.PI * 0.5 * -1 + wld.driveLook * 0.25 : vel < -1 ? yaw : yaw + Math.PI;
    const moving = car ? Math.abs(car.v) > 1 || wld.driveLook !== 0 : wld.mode === 'board' ? Math.abs(sk.v) > 1 && !sk.air : Math.hypot(Input.x, Input.y) > 0.1 && Input.y > -0.3 && wld.aimT <= 0;
    // auto-recenter: once you've let go of the camera for a moment it eases back around behind you
    const rcK = Input.dragging ? 0 : Math.max(0, Math.min(1, (wld.camIdle - 0.7) / 0.9));
    if (moving && rcK > 0) {
      let d = behind - wld.camYaw; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
      wld.camYaw += d * Math.min(1, dt * rcK * (car ? (wld.driveLook ? 6 : 2.6) : wld.mode === 'board' ? 2.4 : 1.2));
      if (car) wld.camPitch += (0.28 - wld.camPitch) * Math.min(1, dt * rcK * 1.2);
    }
    const pitch0 = (car && !Input.dragging ? Math.max(wld.camPitch, 0.2) : wld.camPitch) * (1 - wld.scope * 0.75) - camSpeed * 0.04;
    // R3 held: look behind (the camera swings to the front and looks back)
    const cy = wld.camYaw + (Input.isDown('behind') && !wld.aimMode ? Math.PI : 0) + jumpSide * 0.75 * jumpK;
    const pitch = pitch0 + (0.02 - pitch0) * jumpK;
    const want = new THREE.Vector3(tx + Math.sin(cy) * Math.cos(pitch) * dist, ty + Math.sin(pitch) * dist + 0.8, tz + Math.cos(cy) * Math.cos(pitch) * dist);
    if (jumpK > 0 && car) want.y += (0.8 + car.y * 0.2 - want.y) * jumpK;
    want.y = Math.max(want.y, heightAt(want.x, want.z) + 0.5);
    // never through a wall: anything between the camera and who it's watching pulls the camera in front of it
    const lookY = ty + 0.6;
    const clip = (p: THREE.Vector3) => {
      const t = C.ray(tx, lookY, tz, p.x, p.y, p.z, 0.3);
      if (t < 1) { const L = Math.hypot(p.x - tx, p.z - tz) || 1, k = Math.max(0.08, t - 0.25 / L); p.set(tx + (p.x - tx) * k, lookY + (p.y - lookY) * k, tz + (p.z - tz) * k); return true; }
      return false;
    };
    clip(want);
    // a smooth follow with a little lag (more in a car, so it feels the speed), quicker up and down than around
    const kh = Math.min(1, dt * (car ? 5.5 : 10)), kv = Math.min(1, dt * (car ? 4 : 10));
    camPos.x += (want.x - camPos.x) * kh; camPos.z += (want.z - camPos.z) * kh; camPos.y += (want.y - camPos.y) * kv;
    // the lag can't swing the camera through a wall either
    clip(camPos);
    camera.position.copy(camPos);
    // the shake: a smooth rattle that dies off fast, a roll on big ones, and a jolt the way the hit pushed
    wld.camKick.multiplyScalar(Math.exp(-dt * 7));
    camera.position.add(wld.camKick);
    const tr = Math.pow(wld.shake, 1.5), tt = performance.now() / 1000;
    if (tr > 0.001) camera.position.add(camT.set((Math.sin(tt * 47) + Math.sin(tt * 31 + 1.7)) * 0.32 * tr, (Math.sin(tt * 41 + 0.6) + Math.sin(tt * 27 + 2.3)) * 0.28 * tr, (Math.sin(tt * 37 + 3.1)) * 0.2 * tr));
    // the camera looks a touch ahead of a moving car
    const lead = car ? Math.max(-1, Math.min(3, car.v * 0.08)) : 0;
    camT.set(tx + Math.sin(yaw) * lead, lookY, tz + Math.cos(yaw) * lead);
    if (camLook.lengthSq() === 0 || camLook.distanceTo(camT) > 15) camLook.copy(camT); else camLook.lerp(camT, Math.min(1, dt * 14));
    // aimed in, the camera looks out down the line of fire instead of at Mane (dragging up or down still tilts it)
    if (wld.scope > 0.01) {
      const far = 40, ay = ty + 0.6 + (0.28 - wld.camPitch + wld.climb) * 40;
      // (aim mode only goes part way in, so Mane stays in the lower part of the frame, off to the side)
      const sk = wld.aimMode && wld.scopeWant < 0.55 ? wld.scope * wld.scope : wld.scope;
      camera.lookAt(tx + (-Math.sin(wld.camYaw) * far) * sk, ty + 0.6 - aimA * 0.45 + (ay - ty - 0.6) * sk, tz + (-Math.cos(wld.camYaw) * far) * sk);
    } else camera.lookAt(camLook);
    if (tr > 0.05) camera.rotateZ(Math.sin(tt * 23 + 0.9) * tr * 0.035);
    // the cinematic camera (cinema.ts) takes over while driving; the normal one keeps following underneath it
    if (car && cine.cam.on && !rcCam && !wld.flying.has(car) && !Input.isDown('behind')) cine.cam.drive(camera, subj(car), dt, baseFov);
  }

  // far traffic is drawn as one-draw stand-ins (models.ts carLod): past LOD_FAR meters from the camera, back to the real
  // car a few meters nearer (so one right at the line doesn't flick between the two)
  const LOD_FAR = lowSpec ? 32 : 60;
  function lodStep() {
    const cx = camera.position.x, cz = camera.position.z;
    for (const c of traffic.cars) {
      if (isTwo(c.model.style.kind)) continue; // a rider sits on it
      const d2 = (c.x - cx) ** 2 + (c.z - cz) ** 2, on = !!c.model.root.userData.lodOn;
      const far = on ? d2 > (LOD_FAR - 4) ** 2 : d2 > LOD_FAR ** 2;
      if (far !== on) carLod(c.model.root, far);
    }
    // the parked ones along the curbs too (not yours, not the trolley, not one with its lights going)
    for (const v of wld.vehicles) {
      const r = v.model.root;
      if (v === wld.cur || v === wld.trolley || v.sirenOn || isTwo(v.model.style.kind) || isBoat(v.model.style.kind) || (v.name !== 'PARKED' && v.model.style.id !== 'turnkey-afterhours')) { if (r.userData.lodOn) carLod(r, false); continue; }
      const d2 = (v.x - cx) ** 2 + (v.z - cz) ** 2, on = !!r.userData.lodOn;
      const far = on ? d2 > (LOD_FAR - 4) ** 2 : d2 > LOD_FAR ** 2;
      if (far !== on) carLod(r, far);
    }
  }
  function render(now: number, replaying = false) {
    lodStep();
    // ?dev: a fixed camera around Mane (yaw from his facing, distance, height, look-at height)
    if (replaying) { /* the replay put the camera where it wants it */ }
    else if (wld.shopOpen) wld.shopCam();
    else if (wld.modOpen) wld.modCam();
    else if (wld.devCam) { const [yo, d, h, ly] = wld.devCam, a2 = wld.P.yaw + yo; camera.position.set(wld.P.x + Math.sin(a2) * d, wld.P.y + h, wld.P.z + Math.cos(a2) * d); camera.lookAt(wld.P.x, wld.P.y + ly, wld.P.z); }
    const a = actorPos();
    // the sun's shadow box follows the action (snapped to texels so shadows don't shimmer)
    const snap = (S * 2) / sun.shadow.mapSize.x;
    const sx = Math.round(a.x / snap) * snap, sz = Math.round(a.z / snap) * snap;
    updatePeople(peopleDt, camera.position, lowSpec ? 60 : 90);
    gfx.update(now, a);
    // the real ground: everything that moves (and the camera) sits on it just for this draw; the sun's box rides along
    const ay = liftFrame(scene, camera, wld.mode === 'car' ? wld.cur.model.root : wld.mane.root, liftSkip);
    sun.position.set(sx + wld.lightDir.x * 200, ay + wld.lightDir.y * 200, sz + wld.lightDir.z * 200);
    wld.show?.group.position.copy(camera.position);
    wld.show?.group.scale.setScalar(Math.max(1, (camera.far * 0.9) / (FOG + 20)));
    sun.target.position.set(sx, ay, sz);
    if (composer) composer.render(); else renderer.render(scene, camera);
    dropFrame(camera);
    const w = window.innerWidth, h = window.innerHeight;
    for (let i = live.length - 1; i >= 0; i--) {
      const b = live[i];
      if (now > b.until) { b.el.remove(); live.splice(i, 1); continue; }
      const bp = b.pos(); bp.y += surfaceY(bp.x, bp.z) - ay; // the camera is back on the flat for the logic
      const p = bp.project(camera);
      const vis = p.z < 1 && Math.abs(p.x) < 1.1 && Math.abs(p.y) < 1.1;
      b.el.style.display = vis ? 'block' : 'none';
      b.el.style.left = ((p.x + 1) / 2) * w + 'px'; b.el.style.top = ((1 - p.y) / 2) * h + 'px';
    }
    drawMap();
  }

  function drawMap() {
    const W = mapCanvas.width, H = mapCanvas.height, k = 1.1;
    const a = actorPos();
    const tx = a.x, tz = a.z;
    mapG.save();
    mapG.fillStyle = '#1a2614'; mapG.fillRect(0, 0, W, H);
    mapG.translate(W / 2, H / 2);
    const look = wld.camYaw + Math.PI;
    mapG.rotate(look - Math.PI);
    mapG.scale(k, k);
    mapG.drawImage(world.minimap, -(tx - BOUNDS.x0) * MAP_SCALE, -(tz - BOUNDS.z0) * MAP_SCALE);
    const dot = (x: number, z: number, c: string, r = 3) => { mapG.fillStyle = c; mapG.beginPath(); mapG.arc((x - tx) * MAP_SCALE, (z - tz) * MAP_SCALE, r, 0, Math.PI * 2); mapG.fill(); };
    dot(world.pitCounter.x, world.pitCounter.z, '#d43a3a', 3.5);
    if (!REAL) dot(JAM_SPOT.x, JAM_SPOT.z, '#b07cff', 3.5);
    for (const k of parks.icons()) dot(k.x, k.z, k.done ? '#f5c542' : '#b07cff', 3.5);
    for (const k of wld.picks) if (k.kind === 'stand') dot(k.x, k.z, '#5ce1ff', 3); else if (k.kind === 'blaster' && !wld.carried.includes(k.b!)) dot(k.x, k.z, '#ffffff', 2.2);
    if (wld.mode !== 'car' || wld.cur !== wld.blue) dot(wld.blue.x, wld.blue.z, '#5ca0ff', 3);
    for (const w of wld.washes) dot(w.x, w.z, '#3a7ae0', 3);
    for (const w of wld.wworks) dot(w.x, w.z, '#1c8fa8', 3.4);
    if (save.scanner) { const fl = Math.floor(performance.now() / 400) % 2 === 0; for (const s of wld.stashes) if (!save.stash!.includes(s.id) && Math.hypot(tx - s.x, tz - s.z) < SCANNER_R) dot(s.x, s.z, fl ? '#3ae0a0' : '#1a6a50', 2.6); }
    for (const h of wld.homes) if (save.owned.includes(h.id)) dot(h.door.x, h.door.z, '#3ae07a', 3.2);
    { const fl = Math.floor(performance.now() / 160) % 2 === 0; for (const u of wld.heat.units) dot(u.x, u.z, fl ? '#ff2a2a' : '#2a6aff', 3.2); }
    for (const gt of wld.gateFound()) { dot(gt.x, gt.z, '#1a6aff', 4.6); dot(gt.x, gt.z, '#7fe6ff', 3.2); }
    mapG.restore();
    const edge = (x: number, z: number, col: string) => {
      const dx = (x - tx) * MAP_SCALE * k, dz = (z - tz) * MAP_SCALE * k;
      const t = look - Math.PI;
      let px = dx * Math.cos(t) - dz * Math.sin(t), pz = dx * Math.sin(t) + dz * Math.cos(t);
      const l = Math.hypot(px, pz), R = W / 2 - 8;
      if (l > R) { px *= R / l; pz *= R / l; }
      mapG.fillStyle = col; mapG.strokeStyle = '#000'; mapG.lineWidth = 2;
      mapG.beginPath(); mapG.arc(W / 2 + px, H / 2 + pz, 5, 0, Math.PI * 2); mapG.fill(); mapG.stroke();
    };
    if (wld.waypoint) edge(wld.waypoint.x, wld.waypoint.z, '#fff1a8');
    // with the cops on you, the nearest Splashgate shows on the rim: run for it
    const gf = wld.heat.level > 0 ? wld.gateFound() : [];
    if (gf.length) { const g = gf.reduce((a, q) => (Math.hypot(q.x - tx, q.z - tz) < Math.hypot(a.x - tx, a.z - tz) ? q : a)); edge(g.x, g.z, '#7fe6ff'); }
    if (run.on) {
      const s = run.stops[run.i];
      const dx = (s.x - tx) * MAP_SCALE * k, dz = (s.z - tz) * MAP_SCALE * k;
      const t = look - Math.PI;
      let px = dx * Math.cos(t) - dz * Math.sin(t), pz = dx * Math.sin(t) + dz * Math.cos(t);
      const l = Math.hypot(px, pz), R = W / 2 - 8;
      if (l > R) { px *= R / l; pz *= R / l; }
      mapG.fillStyle = '#f5c542'; mapG.strokeStyle = '#000'; mapG.lineWidth = 2;
      mapG.beginPath(); mapG.arc(W / 2 + px, H / 2 + pz, 5, 0, Math.PI * 2); mapG.fill(); mapG.stroke();
    }
    // N on the rim, where north is
    { const t = look - Math.PI, R = W / 2 - 11; mapG.fillStyle = '#070a1c'; mapG.beginPath(); mapG.arc(W / 2 + R * Math.sin(t), H / 2 - R * Math.cos(t), 8, 0, Math.PI * 2); mapG.fill(); mapG.strokeStyle = '#f5c542'; mapG.lineWidth = 1.5; mapG.stroke(); mapG.fillStyle = '#fff1a8'; mapG.font = '800 10px ui-monospace, Menlo, monospace'; mapG.textAlign = 'center'; mapG.textBaseline = 'middle'; mapG.fillText('N', W / 2 + R * Math.sin(t), H / 2 - R * Math.cos(t) + 0.5); }
    const face = wld.mode === 'car' ? wld.cur.yaw : wld.mode === 'board' ? sk.yaw : wld.P.yaw;
    mapG.save(); mapG.translate(W / 2, H / 2); mapG.rotate(look - face);
    mapG.fillStyle = '#fff1a8'; mapG.strokeStyle = '#000'; mapG.lineWidth = 1.5;
    mapG.beginPath(); mapG.moveTo(0, -7); mapG.lineTo(5, 5); mapG.lineTo(0, 2); mapG.lineTo(-5, 5); mapG.closePath(); mapG.fill(); mapG.stroke();
    mapG.restore();
  }

  showWeapon();
  requestAnimationFrame((t) => { last = t; frame(t); });
  // a hook for testing
  (window as unknown as { __mound: unknown }).__mound = {
    P: wld.P, get car() { return wld.cur; }, heli: wld.heli, skyH: wld.SKY_H, run, jam, parks, get explore() { return wld.explore; }, sk, vehicles: wld.vehicles, traffic, ammo: wld.ammo, picks: wld.picks, save, get carried() { return wld.carried; }, get wpn() { return wld.wpn; }, get hyd() { return wld.hyd; }, set hyd(v: number) { wld.hyd = v; }, get wheelOpen() { return wld.wheelOpen; }, get mode() { return wld.mode; },
    give: (b: number) => { if (!wld.carried.includes(b)) wld.carried.push(b); wld.ammo[b] = BLASTERS[b].max; wld.equip(b, false); },
    gear: { shops: wld.wworks.map((w) => ({ id: w.id, x: Math.round(w.x), z: Math.round(w.z), fx: w.fx, fz: w.fz, yaw: w.yaw })), stashes: wld.stashes.map((s) => ({ id: s.id, zone: s.zone, x: s.x, z: s.z, gun: s.gun })), open: (i = 0) => wld.openGear(wld.wworks[i]), get wheel() { return { open: wld.wheelOpen, sel: wld.wheelSel, pick: [...wld.slotPick] }; }, openWheel: () => wld.openWheel(), closeWheel: (apply = true) => wld.closeWheel(apply), sel: (i: number) => { wld.wheelSel = i; wld.renderWheel(); }, cycle: (d: number) => wld.slotCycle(d), get booms() { return wld.booms; }, get drops() { return water.drops.length; } },
    get thrown() { return wld.thrown.length; }, get dropped() { return wld.dropped.length; }, get scope() { return wld.scope; }, get lock() { return wld.lockOn; },
    enterCar: () => wld.enterCar(wld.blue), radio, enterVeh: (v: Veh) => wld.enterCar(v), exitCar: wld.exitCar, startRun, startJam, boardOn: wld.boardOn, boardOff: wld.boardOff, takeRide: wld.takeRide, camera, renderer, scene,
    setCam: (y: number, p: number) => { wld.camYaw = y; wld.camPitch = p; },
    heat: wld.heat, addHeat: wld.addHeat, washes: wld.washes, fits: wld.fits, shop: wld.shop, openShop: wld.openShop, closeShop: wld.closeShop, modBays: wld.modBays, openMods: (b = 0) => wld.openMods(wld.modBays[b]), closeMods: () => wld.modUI.close(), get modOpen() { return wld.modOpen; }, modCar: (v: Veh, m: Mods) => { v.mods = { ...m }; wld.modCar(v, v.mods); }, modUI: () => wld.modUI, rosterVeh: (id: string, x: number, z: number, yaw: number) => wld.rosterVeh(id, x, z, yaw), putOn: wld.putOn, get shopOpen() { return wld.shopOpen; }, homes: wld.homes, useHome: wld.useHome, statsHtml: wld.statsHtml, C, world, RAMPS, groundAt: wld.groundAt, roofAt: (x: number, z: number, y = 1e9) => C.roofAt(x, z, y), homeRewards: wld.homeRewards, services: wld.services, engine: wld.engine, vendors: wld.vendors, locals: wld.locals, get litter() { return wld.litter; }, startLitter: () => wld.startLitter(true), respectPop: () => respectPop(), dropCash: (x: number, z: number, n: number) => wld.dropCash(x, z, n), soak: (p: Ped) => wld.soak(p), get bills() { return wld.bills.length; }, incident: () => wld.startIncident(true), openMenu, closeMenu, get waypoint() { return wld.waypoint; }, get timeScale() { return wld.timeScale; }, get stuntSlow() { return wld.stuntSlow(); }, cine,
    get idleT() { return wld.idleT; }, set idleT(v: number) { wld.idleT = v; },
    mane: wld.mane, takeBridge: wld.takeBridge, runOver: wld.runOver, get downT() { return wld.downT; }, liftOf: wld.liftOf, get jack() { return wld.jack; }, backOdds: (k: number) => { wld.dev_.backOdds = k; }, get back() { return wld.back; }, get cur() { return wld.mode === 'car' ? wld.cur : null; },
    get trains() { return wld.trains; }, startBust: wld.startBust, takeCruiser: (u: Unit) => wld.takeCruiser(u), get bust() { return wld.bust; }, get swimming() { return wld.swimming; },
    makeClassic, ARCHES, cast: { all: CAST, temperArch, onStreet, recast: (p: Ped) => recast(p), get queued() { return recastQ.size; }, get pooled() { return pooled; } }, wetHit: (h: WetHit) => wld.wetHit(h), get spills() { return wld.spills.length; }, ffSpills: (sec: number) => { for (let t = 0; t < sec; t += 0.05) { wld.updateSpills(0.05); for (const c of traffic.cars) if (c.spill) c.spill = Math.max(0, c.spill - 0.05); } },
    surfaceY, terrain: { groundY, railGround, railDug, decksAt, standY: terrainStand }, crews, potholes, ffCrews: (sec: number) => { for (let t = 0; t < sec; t += 0.05) crews.update(0.05, crewState()); }, damage: wld.damage, flatTire: wld.flatTire, repair: wld.repair, blue: wld.blue, gates: wld.gates, bigmapIcons: () => wld.mapIcons(), gateStep: wld.gateStep, gateTravel: (a: number, b: number) => wld.gateTravel(wld.gates[a], wld.gates[b]), get gateCool() { return wld.gateCool; }, set gateCool(v: number) { wld.gateCool = v; }, blastStep: wld.blastStep, smokeStep: wld.smokeStep, writtenUp: wld.writtenUp, thirsty: wld.thirsty, get burnt() { return wld.burnt.size; }, get bus() { return wld.bus; }, loop: wld.loop, startLoop: wld.startLoop, ffLoop: (sec: number) => { for (let t = 0; t < sec; t += 0.05) wld.loopStep(0.05); }, get mudLaunch() { return wld.mudLaunch; }, sky: wld.sky, fare: wld.fare, rc: wld.rc, tro: wld.tro, get trolley() { return wld.trolley; }, nino: wld.nino, flying: wld.flying, rideHorn: wld.rideHorn, startFare: wld.startFare, chime: wld.chime, launchRC: wld.launchRC, jobs: wld.jobs, get medicVeh() { return wld.medicVeh; }, ff3c: (sec: number) => { for (let t = 0; t < sec; t += 0.05) { wld.stage3cStep(0.05); wld.loopStep(0.05); } }, makePerson, setPose, animateWalk, equip: (b: number) => wld.equip(b),
    setTime: (h: number) => { wld.gameMin = h * 60; }, setWeather: (w: Weather) => { wld.weather = w; wld.weatherT = 9999; }, get wet() { return wld.wet; }, set wet(v: number) { wld.wet = v; }, get rainK() { return wld.rainK; }, set rainK(v: number) { wld.rainK = v; wld.cloudK = v; },
    THREE, Raycaster: THREE.Raycaster, V3: THREE.Vector3,
    feel: { get hitStop() { return wld.hitStop; }, get jumpK() { return jumpK; }, get camSpeed() { return camSpeed; }, get camFov() { return camFov; }, get shake() { return wld.shake; }, camPos, feelHit: wld.feelHit, dentAt: (v: Veh, x: number, z: number, nx: number, nz: number, k: number) => wld.dentAt(v, x, z, nx, nz, k), get slides() { return wld.slides.size; }, get junk() { return wld.junk.length; }, camera_: (dt: number) => camera_(dt), plantWheels: wld.plantWheels },
    // on-foot feel: run n steps of 1/60 s with the stick at (x, y) and these buttons held; returns speed, height, yaw
    simFoot: (n: number, x: number, y: number, hold: string[] = []) => {
      const out: number[][] = [];
      for (const k of hold) Input.press(k as Parameters<typeof Input.press>[0]);
      for (let i = 0; i < n; i++) { Input.x = x; Input.y = y; wld.step(1 / 60, performance.now()); out.push([+Math.hypot(wld.P.vx, wld.P.vz).toFixed(2), +wld.P.y.toFixed(2), +wld.P.yaw.toFixed(2)]); }
      for (const k of hold) Input.release(k as Parameters<typeof Input.press>[0]);
      Input.x = 0; Input.y = 0; return out;
    },
    footFeel: { get rec() { return wld.rec; }, get sq() { return wld.sq; }, get stumbleT() { return wld.stumbleT; }, get pivotT() { return wld.pivotT; }, get soft() { return wld.soft; }, get aimBlend() { return wld.aimBlend; }, get drawT() { return wld.drawT; }, get hitFade() { return wld.hitFade; }, footLand: (k: number) => wld.footLand(k) },
    simDrive: (n: number, thr: number, steer: number, hand = false) => { if (hand) Input.press('brake'); for (let i = 0; i < n; i++) { Input.y = thr; Input.x = steer; wld.driveCar(1 / 60); } if (hand) Input.release('brake'); Input.x = 0; Input.y = 0; const c = wld.cur; return { x: +c.x.toFixed(1), z: +c.z.toFixed(1), v: +c.v.toFixed(1), lat: +c.lat.toFixed(2), yaw: +c.yaw.toFixed(2), dmg: Math.round(c.dmg), flat: c.flat, door: +c.doorOpen.toFixed(2), dead: c.dead }; },
  };
}
