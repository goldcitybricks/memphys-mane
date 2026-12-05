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

declare const __BUILD__: string;
const $ = (id: string) => document.getElementById(id)!;
const MOUND_SAVE = 'memphys-mane:v1:mound';

interface MoundSave {
  cans: number[]; bestRun: number; runs: number; bestJam: number; bestCombo: number; soaked: number; cash: number; carried: number[]; fit: string; maxHeat: number;
  owned: string[]; home: string; clock: number; garage: Record<string, { kind: string; body: string; dmg: number; id?: string; mods?: Mods } | null>; driven: string[]; fares?: number; meterKing?: boolean;
  played: number; walked: number; drove: number; rides: number; writeups: number; washes: number; earned: number;
  stunts: number[]; bestAir: number; bestJump: number; jumps: number; notes: { x: number; z: number; text: string }[]; mapHide?: string[]; goldBlue: boolean; helped: number; litter: number; tips: number;
  wear?: Wear; closet?: string[]; // what Mane has on, and the clothes he owns (wardrobe.ts)
  ex?: ExSave; // exploration: Vinyl Records and the rest (explore/state.ts). `cans` is the old Golden Can list, kept as is
  jobs?: JobSave; // side jobs (jobs.ts): best levels, water runs, race bests and wins
  stash?: string[]; stashAt?: Record<string, number>; scanner?: boolean; // water gear (gear.ts): stashes found, when each has water again (Date.now), the STASH SCANNER
}
const EMPTY: MoundSave = { cans: [], bestRun: 0, runs: 0, bestJam: 0, bestCombo: 0, soaked: 0, cash: 0, carried: [0], fit: '', maxHeat: 0, owned: ['pendleton'], home: '', clock: -1, garage: {}, played: 0, walked: 0, drove: 0, rides: 0, writeups: 0, washes: 0, earned: 0, driven: [], stunts: [], bestAir: 0, bestJump: 0, jumps: 0, notes: [], goldBlue: false, helped: 0, litter: 0, tips: 0 };
// places to live: the first one's yours; the others are for sale. door = where you rest, bay = the garage spot at the curb
type HomeDef = { id: string; name: string; price: number; size?: string; door: { x: number; z: number }; bay: { x: number; z: number; alongX: boolean; yaw?: number }; faceYaw: number };
const HOMES: HomeDef[] = [
  { id: 'pendleton', name: 'THE SHOTGUN ON PENDLETON', price: 0, door: { x: 256.6, z: 228 }, bay: { x: 253.4, z: 238, alongX: false }, faceYaw: -Math.PI / 2 },
  { id: 'airways', name: 'THE AIRWAYS DUPLEX', price: 250, door: { x: 408.6, z: 96 }, bay: { x: 405.6, z: 106, alongX: false }, faceYaw: -Math.PI / 2 },
  { id: 'cooper', name: 'THE COOPER-YOUNG LOFT', price: 400, door: { x: -392.4, z: 84 }, bay: { x: -394.6, z: 94, alongX: false }, faceYaw: -Math.PI / 2 },
  { id: 'square', name: 'THE SQUARE APARTMENT', price: 900, door: { x: -318, z: -272.4 }, bay: { x: -308, z: -274.6, alongX: true }, faceYaw: Math.PI },
];
function readSave(): MoundSave { try { return { ...EMPTY, ...JSON.parse(localStorage.getItem(MOUND_SAVE) || '{}') }; } catch { return { ...EMPTY }; } }
function writeSave(s: MoundSave) { try { localStorage.setItem(MOUND_SAVE, JSON.stringify(s)); } catch { /* private mode */ } }
// Open World is picked from the title screen and always open (it used to unlock after Mission 10)
function unlocked() { return true; }

const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
const lowSpec = isTouch || Math.min(screen.width, screen.height) < 700 || new URLSearchParams(location.search).has('low');
if (isTouch) document.body.classList.add('touch');

// Phones: once a painted canvas is on the GPU, the canvas's own pixels aren't needed, so they're let go (the canvas
// shrinks to 1 px). The city paints several hundred canvases (signs, facades, people), about 300 MB that iPhones
// count against the tab twice. A texture that is drawn into again later (the sign atlas) sets userData.keep.
// Three.js sets texture.onUpdate in its constructor, so a setter on the prototype catches every texture.
function releaseCanvasesAfterUpload() {
  const release = function (this: THREE.Texture, t: THREE.Texture) {
    const c = t.image as (HTMLCanvasElement & { freed?: boolean }) | undefined;
    if (!(c instanceof HTMLCanvasElement) || t.userData.keep || c.isConnected || c.freed || c.width * c.height < 64 * 64) return;
    c.width = c.height = 1; c.freed = true;
  };
  const own = new WeakMap<THREE.Texture, ((t: THREE.Texture) => void) | null>();
  Object.defineProperty(THREE.Texture.prototype, 'onUpdate', {
    configurable: true,
    get(this: THREE.Texture) { return own.get(this) ?? release; },
    set(this: THREE.Texture, f: ((t: THREE.Texture) => void) | null) { own.set(this, f); },
  });
}

if (!unlocked()) { $('loading').style.display = 'none'; $('locked').style.display = 'flex'; }
else void boot();

interface Veh {
  model: CarModel; x: number; z: number; yaw: number; v: number; steer: number; roll: number; pitch: number; name: string; home: boolean; taken: number;
  lat: number; dmg: number; flat: number; door: THREE.Group; realDoor?: THREE.Object3D; doorT: number; doorOpen: number; paint: THREE.MeshStandardMaterial | null; paintBase: THREE.Color; smokeT: number; dead: boolean;
  // off a stunt ramp: height, climb speed, in the air, air time, where you took off
  y: number; vy: number; air: boolean; airT: number; climb: number; launch: { x: number; z: number; ramp: number; peak?: number } | null;
  // Engine 9: the roof cannon and the light bar
  cannon?: THREE.Object3D; lights?: THREE.MeshBasicMaterial[]; sirenOn?: boolean;
  // the Porchlight's hydraulics: how high the front and the back sit, and how fast they're moving
  hy?: { f: number; r: number; fv: number; rv: number };
  // the feel pass: yaw rate (turning has weight), body roll and pitch springs, how far into a handbrake slide it is,
  // how long a crash spin keeps going, how beaten up each end is, and the bumper hanging off it
  yr?: number; rv?: number; pv?: number; drift?: number; spinT?: number; ends?: [number, number]; bumper?: Bumper | null;
  // air control off a ramp: the pitch the player put on it (nose down +), how fast that and the roll are turning, and
  // how far it has spun, flipped and rolled since take-off (the tricks paid on a clean landing)
  ap?: number; apv?: number; arv?: number; airYaw?: number; airFlip?: number; airRoll?: number;
  // came down tipped over: rocking on its edges, rolling, or stuck on its side or roof (tumble.ts)
  tumble?: Tumble;
  // body panels shaken loose by crashes: the hood, the trunk lid, the driver's door (ajar and rattling, then gone)
  panels?: (Panel | null)[]; sideHits?: number;
  // what the custom shop put on it (customs.ts): paint, finish, rims, stance, tint, neon, hydraulics
  mods?: Mods;
}
// a hood or trunk lid sprung open on its hinge (or the driver's door hanging open), swinging with the ride
interface Panel { g: THREE.Object3D; plate: THREE.Object3D; end: 0 | 1 | 2; a: number; av: number; gone: boolean; bay?: THREE.Mesh; home?: { parent: THREE.Object3D; pos: THREE.Vector3; rot: THREE.Euler } }
// a touch in a crash (see driveCar)
interface Contact { nx: number; nz: number; s: number; os?: number; oyaw?: number; mass?: number; vx?: number; vz?: number; shove?: (dvx: number, dvz: number, w: number) => void }
// a bumper knocked loose: it hangs off one corner and swings, then falls off for good
interface Bumper { g: THREE.Group; end: 1 | -1; a: number; av: number }
// how much a ride weighs in the hands, by class: mass (stopping, shoving, spinning), steerIn (how fast the wheel
// turns in: twitchy scooters, lazy semis), yawIn (how fast the body follows), roll (how far it leans on its
// springs), squat (how far the nose lifts and dives)
interface Feel { mass: number; steerIn: number; yawIn: number; roll: number; squat: number }
function feelOf(m: CarModel): Feel {
  const k = m.style.kind;
  if (k === 'scooter') return { mass: 0.3, steerIn: 20, yawIn: 22, roll: 0, squat: 0.6 };
  if (k === 'moto' || k === 'dirt') return { mass: 0.45, steerIn: 14, yawIn: 15, roll: 0, squat: 0.8 };
  if (k === 'boat') return { mass: 1.5, steerIn: 5, yawIn: 4, roll: 0.6, squat: 1.4 };
  if (m.length > 9) return { mass: 3.4, steerIn: 2.4, yawIn: 2.2, roll: 0.9, squat: 0.35 }; // the 18-wheelers, the bus, the trolley
  if (k === 'truck' || k === 'tow') return { mass: 2.3, steerIn: 3.6, yawIn: 3.6, roll: 1.35, squat: 0.6 };
  if (k === 'van' || k === 'suv' || k === 'pickup' || k === 'boxy') return { mass: 1.45, steerIn: 6, yawIn: 6, roll: 1.3, squat: 0.9 };
  if (k === 'coupe') return { mass: 0.9, steerIn: 10, yawIn: 11, roll: 0.7, squat: 1.1 };
  return { mass: 1, steerIn: 8, yawIn: 8.5, roll: 1, squat: 1 };
}
// how each kind of car drives: turn (how quick it turns in), grip (how hard the tires hold; less = more slide), tough (how much a crash hurts it)
const HANDLING: Record<string, { turn: number; grip: number; tough: number }> = {
  sedan: { turn: 1.0, grip: 1.0, tough: 1.0 }, coupe: { turn: 1.18, grip: 0.82, tough: 0.85 }, aether: { turn: 1.05, grip: 1.05, tough: 0.9 },
  boxy: { turn: 0.86, grip: 0.78, tough: 1.5 }, suv: { turn: 0.85, grip: 0.92, tough: 1.3 }, van: { turn: 0.74, grip: 0.85, tough: 1.4 }, pickup: { turn: 0.84, grip: 0.88, tough: 1.35 },
  moto: { turn: 1.4, grip: 0.95, tough: 0.55 }, scooter: { turn: 1.55, grip: 1.1, tough: 0.45 }, dirt: { turn: 1.45, grip: 0.7, tough: 0.65 },
  truck: { turn: 0.62, grip: 0.8, tough: 1.9 }, tow: { turn: 0.7, grip: 0.85, tough: 1.75 }, boat: { turn: 0.9, grip: 0.22, tough: 2 },
};
const RIDE_TIPS: Record<string, string> = { moto: 'QUICK AND LIGHT. HIT SOMETHING HARD AND YOU FALL OFF', scooter: 'SLOW BUT IT TURNS ON A DIME', dirt: 'LOOSE IN THE TURNS, GREAT OFF A RAMP', truck: 'HEAVY. SLOW TO TURN, HARD TO DENT', tow: 'BUILT TO TAKE A HIT', boat: 'SLIDES ON THE TURNS. STEER TO THE DOCK OR SHORE TO GET OUT', coupe: 'QUICK, AND THE BACK STEPS OUT', van: 'TALL AND SLOW TO TURN', boxy: 'A LONG, TOUGH LAND YACHT', suv: 'SITS HIGH, TAKES A HIT', pickup: 'TOUGH, A LITTLE LOOSE', sedan: 'EASY DRIVER', aether: 'IT DRIVES ITSELF. YOU DRIVE IT ANYWAY' };

async function boot() {
  await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 30)));

  // ---------- renderer: photo-lit by the sky, soft shadows and a little glow on desktops
  const renderer = new THREE.WebGLRenderer({ antialias: lowSpec, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, lowSpec ? 1.5 : 1.5));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = lowSpec ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  $('view').appendChild(renderer.domElement);
  if (lowSpec) { releaseCanvasesAfterUpload(); setLean(true); setPaintScale(0.5); }

  let A: Awaited<ReturnType<typeof loadAssets>>;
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
  const REAL = realMode();
  // the real map's stunt ramps are the 36 Unique Stunt Jumps (explore/jumps.ts); the classic map keeps its 12
  if (REAL) RAMPS.splice(0, RAMPS.length, ...jumpRamps());
  let realData: RealData | null = null;
  // the real ground under it (the bluff, the river bottoms, the hills of Midtown); flat if it can't load
  const realP = REAL ? Promise.all([loadReal().then((d) => { realData = d; }), loadTerrain()]) : Promise.resolve();
  // loading screen bar (mound.html #loadBar): fills with the assets, then stripes while Memphis is built
  const loadBar = (f: number | null) => { if (f === null) $('loadBar').classList.add('busy'); else ($('loadFill') as HTMLElement).style.width = `${Math.max(2, Math.round(f * 100))}%`; };
  try { A = await loadAssets(renderer, (f) => { $('loadP').textContent = `LOADING THE NEIGHBORHOOD... ${Math.round(f * 100)}%`; loadBar(f); }, lowSpec); await peopleP; await humansP; if (REAL) { $('loadP').textContent = 'LOADING MEMPHIS...'; loadBar(null); } await realP; }
  catch { $('loadP').textContent = "COULDN'T LOAD THE NEIGHBORHOOD. CHECK YOUR CONNECTION AND RELOAD."; $('loading').classList.add('err'); $('loadBar').style.display = 'none'; return; }
  $('loadP').textContent = 'BUILDING THE BLOCK...'; loadBar(null);
  await new Promise((r) => setTimeout(r, 20));

  const scene = new THREE.Scene();
  const FOG = lowSpec ? 220 : 420; // phones see less far: they stream only the ring of chunks around Mane (real.ts RAD)
  scene.environment = A.env;
  scene.environmentIntensity = 0.5;
  scene.background = A.sky;
  scene.backgroundIntensity = 1.05;
  scene.fog = new THREE.Fog('#c6d3e0', FOG * 0.3, FOG);
  const camera = new THREE.PerspectiveCamera(62, 1, 0.3, FOG + 60);

  // the sun sits where it is in the sky photo, so the shadows agree with the sky
  const sun = new THREE.DirectionalLight('#fff2dc', 3.1);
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
  const NEW_LOOK = !!A.look;
  setTreeLook(A.look);
  if (REAL) setMapScale(REAL_MAP_SCALE);
  const realWorld = REAL && realData ? buildRealWorld(lowSpec, A, realData) : null;
  const world = realWorld ?? buildWorld(lowSpec, A);
  scene.add(world.root);
  // the developer inspector: what OpenStreetMap says each building is, and what its site kit added (inspector.ts)
  if (realWorld && new URLSearchParams(location.search).has('inspect')) makeInspector(realWorld.inspect, camera, scene);
  const liftSkip = new Set<THREE.Object3D>([world.root, sun, sun.target]);
  const C: Colliders = world.colliders;
  // who's on the sidewalks: mostly neighbors, some skaters, and fans in gold and black on their way to a game
  // what people on the street might be carrying: indexes into BLASTERS
  const PED_ARMS = [0, 6, 9, 7, 10, 2, 0, 9, 3, 11, 6, 1, 8, 4, 5];
  const armRig = (rig: Rig, b: number) => {
    const g = makeBlaster(BLASTERS[b].kind); g.rotation.x = Math.PI / 2; g.scale.setScalar(BLASTERS[b].kind === 'slugger' ? 1.1 : 1.3);
    attachHand(rig, g); rig.root.userData.carry = b; rig.root.userData.carryObj = g;
  };
  // a skater's board under their feet, a bit bigger and brighter than Mane's so it reads from the street
  const addBoard = (rig: Rig, i: number) => {
    const b = makeBoard(); b.root.scale.setScalar(1.3);
    const deck = ['#e03a2a', '#f5c542', '#2a9ad8', '#3ac86a', '#e85ab0'][i % 5];
    b.root.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined; if (m && m.color && m.color.getHexString() === '1c3f84') { (o as THREE.Mesh).material = m.clone(); ((o as THREE.Mesh).material as THREE.MeshStandardMaterial).color.set(deck); } });
    rig.root.add(b.root); rig.root.userData.board = b.root; rig.root.userData.lift = 0.17; rig.body.position.y = 0.17;
  };
  // the district cast (cast.ts): on the real map most of the sidewalk crowd comes from Jack's NPC guide, picked for the
  // district and the hour. One in five stays one of the everyday Memphis types (fans, church ladies, kids). ?nocast turns it off
  const CAST_ON = REAL && !!realData && !oldPeople && !new URLSearchParams(location.search).has('nocast');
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
  });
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
  const realTraffic = REAL && realData ? new RealTraffic(scene, realData, lowSpec ? 32 : 64, lowSpec ? 40 : 76, dress, lowSpec, world.playerSpawn, C) : null;
  const traffic: Traffic = realTraffic ?? new Traffic(scene, lowSpec ? 12 : 20, lowSpec ? 24 : 40, dress);
  // NPCs going wild: a driver that loses it, and the wreck when it finds somebody
  if (realTraffic) {
    const WILD = ['OUT THE WAY!', 'I\'M LATE, I\'M LATE!', 'MOVE IT!', 'GREEN MEANS GO!'];
    const WRECKED = ['YOU SEE THAT LIGHT?!', 'MY CAR!', 'WHO TAUGHT YOU TO DRIVE?!', 'I\'M CALLING MY COUSIN!', 'ARE YOU SERIOUS RIGHT NOW?!', 'THAT WAS A RED!'];
    realTraffic.onWild = (c) => { if (Math.hypot(c.x - P.x, c.z - P.z) < 90) say('DRIVER', WILD[Math.floor(Math.random() * WILD.length)], () => new THREE.Vector3(c.x, 2.4, c.z), 1800); };
    realTraffic.onWreck = (w) => {
      const d = Math.hypot(w.x - (mode === 'car' ? cur.x : P.x), w.z - (mode === 'car' ? cur.z : P.z));
      if (d > 160) return;
      Sound.sfx('crash', Math.max(0.12, Math.min(0.8, 0.25 + w.sp * 0.03) * (1 - d / 180)), 0.8 + Math.random() * 0.3);
      shake = Math.max(shake, Math.max(0, 0.35 - d * 0.012));
      footDust(w.x, w.z, 1.6, 8);
      const c = Math.random() < 0.5 ? w.a : w.b;
      setTimeout(() => say('DRIVER', WRECKED[Math.floor(Math.random() * WRECKED.length)], () => new THREE.Vector3(c.x, 2.4, c.z), 2200), 700);
    };
  }
  // each cast member walks at the pace of how they get around (a runner runs, a cart goes slow)
  for (const p of traffic.peds) { const c = CAST_BY_ID.get(p.rig.root.userData.cast); if (c) p.speed = speedOf(c.move, Math.random); }
  // recast someone for where they are now and the hour, unless who they are already fits (then they stay the same
  // person, so circling the block shows the same faces). New people are built at most every 120 ms; reused ones any time
  // walk-ins wait here for their turn (several can walk in on one frame after Mane jumps across town)
  const recastQ = new Set<Ped>();
  function recast(p: Ped): boolean {
    if (!CAST_ON || p === litter?.ped || p.down > 0 || p.wet > 0 || p.hop > 0) return true;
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
  const control = (world as { control?: { update(dt: number): void; light(n: number, fx: number, fz: number): 'g' | 'y' | 'r' | null; stopAt(ri: number, e: 'a' | 'b'): boolean } }).control ?? null;
  if (realTraffic && control) realTraffic.ctl = control;
  const water = new Water(scene, lowSpec);
  // newspapers and leaves in the gutters and on the sidewalks, blown about by fast cars (litter.ts). Real map only:
  // it lays them along the streets
  // pools under anyone knocked out, Mane's wet footprints, damp tire tracks (wetprints.ts; wetStep)
  const wetPrints = new WetPrints(scene, lowSpec);
  const streetLitter = realTraffic ? new Litter(scene, lowSpec, (cx, cz, r0, r1) => realTraffic.curbSpot(cx, cz, r0, r1, -1.4 + Math.random() * 3.6), curbY) : null;
  const waterStop = { x: 0, y: 0, z: 0, r: 0.5, h: 1.5 };
  const wetLook = new WetLook(scene);
  const save = readSave();
  // people who soak back: car owners who chase you down, and the neighborhood clubs on their own turf (crews.ts)
  const crews = new Crews(scene, C, {
    zone: (x, z) => zoneHere(x, z),
    arm: (rig, b) => armRig(rig, b),
    drop: (rig, x, z) => dropCarry(rig, x, z),
    say: (who, line, pos, ms) => say(who, line, pos, ms),
    toast: (big, small, ms) => toast(big, small, ms),
    sfx: (n, vol, rate) => Sound.sfx(n, vol, rate),
    spray: (x, y, z, dx, dy, dz, sp) => water.shoot(x, y, z, dx, dy, dz, sp, { npc: true, size: 0.06, spread: 0.06 }),
    lob: (x, y, z, vx, vy, vz) => { const sp = Math.hypot(vx, vy, vz) || 1; water.shoot(x, y, z, vx / sp, vy / sp, vz / sp, sp, { npc: true, ball: true, size: 0.18, spread: 0 }); },
    soakMane: (n) => hurt(n),
    soakCar: (n) => { if (mode === 'car') damage(cur, n / (HANDLING[cur.model.style.kind]?.tough ?? 1)); },
    shove: (dx, dz) => { if (mode === 'foot') { P.x += dx; P.z += dz; C.resolve(P, 0.42); } },
    wet: (rig) => wetLook.soak(rig),
    shake: (n) => { shake = Math.max(shake, n); },
    spots: () => traffic.peds.filter((p) => p.rig.root.visible),
    cars: () => traffic.cars,
  }, lowSpec);
  const crewState = () => ({ mode, x: mode === 'car' ? cur.x : mode === 'board' ? sk.x : P.x, z: mode === 'car' ? cur.z : mode === 'board' ? sk.z : P.z, yaw: P.yaw, car: cur, maneMode: maneMode > 0 });
  // potholes in the lanes: they add up with the crash damage (potholes.ts)
  const potholes = new Potholes(scene, REAL && realData ? realPotholes(realData, world.playerSpawn, lowSpec ? 110 : 160) : classicPotholes(ROADS, 30), {
    damage: (n) => damage(cur, n), flat: () => { if (cur.flat < 0) flatTire(cur, -1); },
    sfx: (n, vol, rate) => Sound.sfx(n, vol, rate), shake: (n) => { shake = Math.max(shake, n); }, toast: (big, small, ms) => toast(big, small, ms),
  });

  // ---------- post: bloom on the bright bits (lights, chrome, wet spots), desktop only
  let composer: EffectComposer | null = null;
  let bloom: UnrealBloomPass | null = null;
  let grade: ShaderPass | null = null;
  if (!lowSpec) {
    const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
    composer = new EffectComposer(renderer, rt);
    composer.addPass(new RenderPass(scene, camera));
    bloom = new UnrealBloomPass(new THREE.Vector2(512, 512), 0.22, 0.5, 0.92); composer.addPass(bloom);
    composer.addPass(new OutputPass());
    if (NEW_LOOK) { grade = new ShaderPass(GradeShader); composer.addPass(grade); }
  }

  // ---------- Mane, the cars, the people at the Pit
  const mane = makeMane(); scene.add(mane.root);
  const P = { x: world.playerSpawn.x, z: world.playerSpawn.z, y: 0, vy: 0, vx: 0, vz: 0, yaw: world.playerSpawn.yaw, phase: 0, grounded: true };
  let mode: 'foot' | 'car' | 'board' = 'foot';
  // the ground: the skate plaza's ledges and the stunt ramps
  // the skate plaza's ledges are only built on the old map; on the real map that patch of ground is just ground
  // raised floors: Handy Park's lawn, steps and stage (from the world), and the Mud Island launch's dock (below)
  const floors: { p: number[]; h: number; x0: number; z0: number; x1: number; z1: number }[] = [];
  const addFloor = (p: number[], h: number) => { const xs = p.filter((_, i) => i % 2 === 0), zs = p.filter((_, i) => i % 2 === 1); floors.push({ p, h, x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) }); };
  for (const f of world.floors ?? []) addFloor(f.p, f.h);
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
  const groundAt = (x: number, z: number) => Math.max(REAL ? 0 : heightAt(x, z), rampY(x, z), floorAt(x, z), REAL ? skateGroundAt(x, z) : 0); // + the skateparks' bowls and ledges (Tobey)
  setSkateGround(groundAt); // the board rides the same ground: up the stunt ramps, onto the raised floors
  let maneMode = 0; // seconds of the gold glow (faster on foot and in the car)

  // car washes: drive through with the patrol on you to shake them (and get a fresh coat of paint)
  const roadNamed = (n: string) => ROADS.find((r) => r.name === n)!;
  // a wash spans the street: (x, z) its middle, yaw the street's heading, w the street's width
  type WashSpot = { x: number; z: number; yaw: number; w: number; name: string };
  const WASH_SPOTS: WashSpot[] = REAL && realData
    ? REAL_WASHES.flatMap((d) => { const s = roadSpot(realData!, d.road, d.at[0], d.at[1]); return s ? [{ x: s.x, z: s.z, yaw: Math.atan2(s.dx, s.dz), w: s.w, name: d.name }] : []; })
    : ([[roadNamed('HOLLYWOOD ST'), 235], [roadNamed('CENTRAL AVE'), -270], [roadNamed('AIRWAYS BLVD'), -200]] as [Road, number][]).map(([r, t]) => (r.axis === 'x' ? { x: t, z: r.c, yaw: Math.PI / 2, w: r.w, name: 'MANE ST SUDS' } : { x: r.c, z: t, yaw: 0, w: r.w, name: 'MANE ST SUDS' }));
  // places to rest and save. On the real map: a small and a large one in every district (places.ts), and the
  // free starter by Uncle T's. The door is on the sidewalk in front of the building, the garage bay at the curb
  const HOME_DEFS: HomeDef[] = REAL && realData
    ? SAVE_SPOTS.flatMap((d) => {
      const s = roadSpot(realData!, d.road, d.at[0], d.at[1]); if (!s) return [];
      const n = sideToward(s, d.toward[0], d.toward[1]), curb = s.w / 2 - 1.4;
      // the door goes on the sidewalk, as near the building as it can without standing in a wall, sign or tree
      const open = (o: number) => { const x = s.x + n.nx * o, z = s.z + n.nz * o; return C.free(x - 0.45, z - 0.45, x + 0.45, z + 0.45); };
      const out = [1.56, 1.2, 0.8, 0.4].map((k) => s.w / 2 + k).find(open) ?? s.w / 2 + 0.4;
      // the bay sits a little up the street from the door, so the door ring is clear of the car
      return [{ id: d.id, name: d.name, price: d.price, size: d.size, door: { x: s.x + n.nx * out, z: s.z + n.nz * out }, bay: { x: s.x + n.nx * curb + s.dx * 5, z: s.z + n.nz * curb + s.dz * 5, alongX: Math.abs(s.dx) > Math.abs(s.dz), yaw: Math.atan2(s.dx, s.dz) }, faceYaw: Math.atan2(-n.nx, -n.nz) }];
    })
    : HOMES;
  const bayYaw = (b: HomeDef['bay']) => b.yaw ?? (b.alongX ? Math.PI / 2 : 0);
  if (REAL && HOME_DEFS.some((h) => h.price === 0) && !save.owned.includes(HOME_DEFS.find((h) => h.price === 0)!.id)) save.owned.push(HOME_DEFS.find((h) => h.price === 0)!.id);
  const vehicles: Veh[] = [];
  // which district a spot is in (the real map has its own districts)
  const zoneHere = (x: number, z: number): string => (REAL ? nearestZone(REAL_ZONES, x, z) : zoneAt(x, z));
  const ENGINE_SPOT = { x: 296, z: 63.6, yaw: Math.PI / 2 }; // Engine 9 waits on Carnes by the community center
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
    if (!model.root.parent) scene.add(model.root);
    vehicles.push(v); return v;
  };
  const blue = addVeh(optimizeCar(makeBigBlue()), world.carSpawn.x, world.carSpawn.z, world.carSpawn.yaw, 'BIG BLUE', true);
  let cur: Veh = blue; // the car you're in, or last drove
  // cars parked at the curbs (from the videos: Cooper-Young and the Square are lined with them)
  {
    const avoid = [...world.deliveries, world.runStart, world.pitCounter, { x: 337, z: 145 }, ...WASH_SPOTS, ...HOME_DEFS.flatMap((h) => [h.door, h.bay]), ...RAMPS.flatMap((r) => [8, 20].map((d) => ({ x: r.x - r.dx * d, z: r.z - r.dz * d }))), ENGINE_SPOT];
    const spots = world.parking.filter((p) => !avoid.some((a) => Math.hypot(a.x - p.x, a.z - p.z) < 12) && Math.hypot(p.x - 358, p.z - 140) > 40);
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

  // ---------- the Fairgrounds pond: a dock and three boats (the river comes with the Riverfront)
  // (the classic map only: on the real map that spot is Orange Mound's yards and streets, and the boats are on the river)
  const POND = REAL ? { x0: 0, x1: -1, z0: 0, z1: -1 } : { x0: -126, x1: -84, z0: 42, z1: 118 }, DOCK = REAL ? { x0: 0, x1: -1, z0: 0, z1: -1 } : { x0: -131, x1: -114, z0: 78.5, z1: 81.5 };
  if (!REAL) {
    const w = POND.x1 - POND.x0, d = POND.z1 - POND.z0, cx = (POND.x0 + POND.x1) / 2, cz = (POND.z0 + POND.z1) / 2;
    const bank = new THREE.Mesh(new THREE.PlaneGeometry(w + 5, d + 5), new THREE.MeshStandardMaterial({ color: '#c8b48a', roughness: 1 }));
    bank.rotation.x = -Math.PI / 2; bank.position.set(cx, 0.04, cz); bank.receiveShadow = true; scene.add(bank);
    const pond = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ color: '#2a6a8a', roughness: 0.08, metalness: 0.3, transparent: true, opacity: 0.92 }));
    pond.rotation.x = -Math.PI / 2; pond.position.set(cx, 0.08, cz); pond.receiveShadow = true; scene.add(pond);
    const wood = new THREE.MeshStandardMaterial({ color: '#8a6a44', roughness: 0.9 });
    const dock = new THREE.Mesh(new THREE.BoxGeometry(DOCK.x1 - DOCK.x0, 0.2, DOCK.z1 - DOCK.z0), wood); dock.position.set((DOCK.x0 + DOCK.x1) / 2, 0.25, (DOCK.z0 + DOCK.z1) / 2); dock.castShadow = dock.receiveShadow = true; scene.add(dock);
    for (const x of [DOCK.x0 + 6, DOCK.x1 - 0.3]) for (const z of [DOCK.z0, DOCK.z1]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.2), wood); post.position.set(x, 0.4, z); scene.add(post); }
    const t = makeTag('FAIRGROUNDS POND · BOATS', '#bff4ff'); t.position.set(DOCK.x0 + 2, 2.6, DOCK.z0 + 1.5); scene.add(t);
    // and on the maps
    const mg = world.minimap.getContext('2d')!; mg.fillStyle = '#2a6a8a';
    mg.fillRect((POND.x0 - BOUNDS.x0) * MAP_SCALE, (POND.z0 - BOUNDS.z0) * MAP_SCALE, w * MAP_SCALE, d * MAP_SCALE);
  }
  // real water (the river, the harbor, the lakes) under a spot, and not a bridge deck over it
  let splashSaid = 0, swimming = false, swimSaid = 0, swimStuck = 0, swimPh = 0, swimMove = 0;
  function inWater(x: number, z: number, obj?: THREE.Object3D) {
    if (!REAL || !world.waterAt || !world.waterAt(x, z) || floorAt(x, z) > 0) return false;
    const sy = obj?.userData.standY as number | undefined;
    return sy === undefined || sy < surfaceY(x, z) + 1;
  }
  // how far up a bridge deck something is standing (0 on the ground): what's down on the ground under the deck doesn't touch it
  const liftOf = (obj: THREE.Object3D, x: number, z: number) => (REAL ? Math.max(0, ((obj.userData.standY as number | undefined) ?? surfaceY(x, z)) - surfaceY(x, z)) : 0);
  // the map's edge holds everyone in, except out along the I-40 bridge (it runs on past the edge to the barricades)
  const clampMap = (p: { x: number; z: number }) => { if (REAL && bridgeOpen(p.x, p.z)) return; p.x = Math.max(BOUNDS.x0, Math.min(BOUNDS.x1, p.x)); p.z = Math.max(BOUNDS.z0, Math.min(BOUNDS.z1, p.z)); };
  const inRect = (q: { x0: number; x1: number; z0: number; z1: number }, x: number, z: number, g = 0) => x > q.x0 - g && x < q.x1 + g && z > q.z0 - g && z < q.z1 + g;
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
  if (!REAL) for (const [i, nm] of ['MUDLARK', 'DINGHY', 'PADDLE PUP'].entries()) {
    const st = nm === 'MUDLARK' ? styleOf(SPEC.get('mudlark')!) : VEHICLES.find((v) => v.name === nm)!;
    const pos = [[-120, 75.3], [-120, 84.7], [-123.2, 93]][i];
    addVeh(makeVehicle(st), pos[0] - (nm === 'MUDLARK' ? 0.6 : 0), pos[1] - (nm === 'MUDLARK' ? 0.8 : 0), Math.PI / 2, nm);
  }

  const uncleT = makePerson(5, { skin: '#4e2f1b', top: '#e9e4d8', apron: true, cap: '#1a1020' });
  uncleT.root.position.set(world.pitCounter.x, 0, world.pitCounter.z - 1); scene.add(uncleT.root);
  const tagT = makeTag("UNCLE T"); tagT.position.set(world.pitCounter.x, 2.6, world.pitCounter.z - 1); scene.add(tagT);
  const malik = makePerson(9, { skin: '#6b4226', top: '#2a5bb8', cap: '#f5c542', scale: 0.85 });
  malik.root.position.set(276, 0, 30); malik.root.rotation.y = Math.PI / 2; scene.add(malik.root);
  const tagM = makeTag('MALIK'); tagM.position.set(276, 2.3, 30); scene.add(tagM);
  const dog = makeDog(); scene.add(dog.root);
  const D = { x: 366, z: 142, yaw: 0, phase: 0, barkAt: 0, wet: 0 };

  // blasters and the board
  // each one sits in Mane's closed right fist, the grip through the fingers (hands.ts, blasters.ts holdInHand)
  const handL = handOf(mane.armL), handR = handOf(mane.armR);
  // tipL: how far the muzzle reaches down the arm past the fist (socket +z), so a long one held at his side can be
  // tipped forward off the ground (Jack, 4 Dec 2026: they went through the pavement)
  const guns = BLASTERS.map((b) => { const g = holdInHand(b.kind, makeBlaster(b.kind)); g.updateMatrixWorld(true); g.userData.tipL = Math.max(0, new THREE.Box3().setFromObject(g).max.z); g.visible = false; handR.socket.add(g); return g; });
  const moves = new ManeMoves();
  let fistL = false, fistR = false;
  // ?dev: a handle for testing poses and scenes from the console (freeze stops the clock but keeps posing)
  let devFreeze = false, devCam: number[] | null = null;
  const lineupObjs: THREE.Object3D[] = [], lineupRigs: Rig[] = [];
  if (new URLSearchParams(location.search).has('dev')) (window as unknown as { __dev: unknown }).__dev = {
    P, mane, moves, guns, handL, handR, zones: REAL_ZONES,
    // CLIP IT: keep a clip now (why = an auto clip's reason), open the review screen
    clip: (why = '') => clipIt(why), review: () => clipUI.review(), clipUI: () => clipUI, clipRec: () => clipRec,
    // a spot out in a street's lanes (lanes.ts), for the drive-around sweep
    inLanes: (x: number, z: number, inset = 0.4, maxK = 5) => !!realData && inLanes(realData, x, z, inset, maxK),
    freeze: (on: boolean) => { devFreeze = on; },
    // skate: tag edges / parks from a test, and every skate event since the last read (check-skate.mjs)
    skate: { addEdges, removeEdges, addPark, PARKS, edgesNear, log: () => skateLog.splice(0) },
    // a row of people (by type) or rides (roster ids) standing in front of Mane, for look checks; [] clears it
    lineup: (items: string[], gap = 1.1, d = 4) => {
      for (const o of lineupObjs) o.removeFromParent();
      lineupObjs.length = 0;
      const fx = Math.sin(P.yaw), fz = Math.cos(P.yaw), rx = Math.cos(P.yaw), rz = -Math.sin(P.yaw);
      items.forEach((it, i) => {
        const off = (i - (items.length - 1) / 2) * gap;
        let o: THREE.Object3D;
        if (it.startsWith('unit:')) { const [k, ang] = it.slice(5).split('@'); const h = heat as unknown as { makeUnit: (k: string, x: number, z: number, y: number, r: unknown, p: boolean) => { model: CarModel }; units: { model: CarModel }[] }; const u = h.makeUnit(k, 0, 0, 0, null, true); h.units.splice(h.units.findIndex((v) => v === u), 1); o = u.model.root; o.removeFromParent(); o.rotation.y = P.yaw + Math.PI / 2 + (+ang || 0); }
        else if (it.startsWith('ammo:')) { o = makeAmmoCan(it.slice(5).split('@')[0] as AmmoType, A.label); o.rotation.y = P.yaw + (+(it.split('@')[1] ?? 0) || 0); }
        else if (it.startsWith('car:')) { const [id, ang] = it.slice(4).split('@'); const sp = SPEC.get(id)!; const m = makeVehicle(styleOf(sp), 7 + i); o = m.root; o.rotation.y = P.yaw + Math.PI / 2 + (+ang || 0); }
        else { const rg = makeClassic(it, 9000 + i * 7919); o = rg.root; o.rotation.y = P.yaw; lineupRigs.push(rg); }
        o.position.set(P.x + fx * d + rx * off, P.y, P.z + fz * d + rz * off);
        scene.add(o); lineupObjs.push(o);
      });
      return lineupObjs.length;
    },
    lineupRigs: () => lineupRigs, wetRig: (r: Rig) => wetLook.soak(r),
    humans: () => humanCount(),
    play: (i: number, clip: string) => playHuman(lineupRigs[i], clip),
    // street details: litter in the air, a hydrant gushing, bark marks; knock a prop over at a spot
    get litterFlying() { return streetLitter?.flying ?? -1; }, geyser: (x: number, z: number) => startGeyser(x, z), get geysers() { return geysers.length; }, get barks() { return barks.length; },
    breakAt: (x: number, z: number, r = 1) => breakNear(x, z, r, true, 1, 0), get litterAt() { return streetLitter?.where() ?? []; },
    get wetness() { return { pools: wetPrints.poolCount, prints: wetPrints.printCount, feet: feetWet }; }, pool: (x: number, z: number, r = 1.2) => wetPrints.pool(null, x, z, groundAtCurb(x, z), r), poolOf: (k: object) => wetPrints.poolSize(k), get steps() { return wetPrints.stepList; }, wp: wetPrints,
    crash: (end: 'front' | 'back' | 'side', k = 1) => { const v = cur, fx = Math.sin(v.yaw), fz = Math.cos(v.yaw), rx = Math.cos(v.yaw), rz = -Math.sin(v.yaw), L = v.model.length / 2, W = v.model.width / 2; if (end === 'side') dentAt(v, v.x + rx * W, v.z + rz * W, -rx, -rz, k); else { const sg = end === 'front' ? 1 : -1; dentAt(v, v.x + fx * L * sg, v.z + fz * L * sg, -fx * sg, -fz * sg, k); } return (v.panels ?? []).map((p) => p ? (p.gone ? 'gone' : 'ajar') : '-'); }, fix: () => repair(cur),
    get outCold() { return [...outCold.values()].map((o) => ({ t: o.t, called: o.called })); }, knockOut: (p: Ped) => knockOut(p), get revives() { return services.revives; },
    // a cold one: Mane drinks one from his own machine / hands one to whoever's down beside him (check-coldone.mjs)
    coldOne: () => buyWater(true), giveOne: () => { const c = services.near(P.x, P.z); if (c) giveCold(c); return !!c; }, get sip() { return sip.on ? sip.t : -1; }, coldCan: () => coldCan,
    get carShots() { return { spinning: spinning.size, honking: honking.size, fallen: fallen.length }; }, shotAt: (c: Car, what: 'tire' | 'glass') => { const L = c.model.length, fx = Math.sin(c.yaw), fz = Math.cos(c.yaw); const a = what === 'tire' ? L * 0.32 : L * 0.2; carShot(c, { x: c.x + fx * a + fz * 0.8, y: what === 'tire' ? 0.4 : 1.25, z: c.z + fz * a - fx * 0.8, r: 2.6, power: 4 }, true); return shots.get(c); },
    squirt: (x: number, y: number, z: number, dx: number, dy: number, dz: number, n = 30, ball = false) => { for (let k = 0; k < n; k++) water.shoot(x, y, z, dx, dy, dz, 16, { ball }); },
    trees: (x: number, z: number, r: number) => C.circles.filter((c) => c.tree !== undefined && Math.hypot(c.x - x, c.z - z) < r).map((c) => ({ x: c.x, z: c.z, r: c.tree })),
    hydrants: (x: number, z: number, r: number) => HYDRANTS.filter((h) => Math.hypot(h.x - x, h.z - z) < r).map((h) => ({ x: h.x, z: h.z, hit: !!h.hit })),
    get ex() { return explore?.dev(); },
    cam: (c: number[] | null) => { devCam = c; },
    give: (b: number) => { if (!carried.includes(b)) carried.push(b); ammo[b] = BLASTERS[b].max; equip(b, false); drawT = 0; },
    aim: () => { aimT = 0.5; aimBlend = 1; },
    get aimYaw() { return aimYaw; }, get camYaw() { return camYaw; }, get aimMode() { return aimMode; }, get shoulder() { return shoulder; },
    get tgt() { return tgt?.at() ?? null; }, get tgtO() { return tgt?.o ?? null; }, get pickLog() { return pickLog; },
    hands: () => equip(-1, false),
    dry: () => { hyd = 0; },
    dryAt: (t: number) => { dry.t = t; },
    dryT: () => [dry.on, dry.t],
    heat: (n: number) => addHeat(n),
    stars: () => heat.level,
    crewsN: () => crews.count,
    crews,
    tp: (x: number, z: number) => { P.x = x; P.z = z; P.y = groundAt(x, z); },
    wet: (x: number, z: number) => inWater(x, z),
    swim: () => swimming,
    swimAt: (ph: number, mv = 1) => { swimPh = ph; swimMove = mv; },
    traffic,
    get heatU() { return heat; }, get services() { return services; },
    // look tests: set the clock (hours) and lock the weather, fully settled (rain soaks the streets at once)
    furniture: (r = 40) => furnitureNear(P.x, P.z, r), get canJunk() { return canJunk.length; },
    clock: (h: number) => { gameMin = h * 60; },
    moon: (p: number) => { MOON_FIX.phase = p; },
    weather: (w: 'clear' | 'cloudy' | 'rain') => { weather = w; weatherT = 1e9; rainK = w === 'rain' ? 1 : 0; cloudK = w === 'clear' ? 0 : 1; wet = w === 'rain' ? 1 : 0; lookKey = ''; },
    draw: () => render(performance.now()),
    // run the world forward at 60 steps a second without drawing (each step calls back, for traces)
    ff: (sec: number, each?: (t: number) => void, dtOf: (i: number) => number = () => 1 / 60) => { const real = performance.now.bind(performance); let t0 = real(); performance.now = () => t0; try { for (let t = 0, i = 0; t < sec; i++) { const h = dtOf(i); t += h; t0 += h * 1000; Input.poll(); step(h, t0); each?.(t); } } finally { performance.now = real; } },
    // bridge tests (tools/mound/check-bridge.mjs): the input, the bridge's line, and streaming the chunks without the loop
    // the map's road bridges (tools/mound/check-decks.mjs): every bridge piece's deck heights, the ground, the map
    decks: () => ({ roadDeck, nodeDeck, railDeck, groundY, survey: surveyY, walls: dipWalls, data: realData }),
    input: Input, bridge: { toSU, PW, deckY, DX, DZ, STOP }, stream: (x: number, z: number) => realWorld?.stream(x, z, heliAlt() > 25),
    // what a draw does to the heights (everything that moves set on its deck or the ground), without the draw
    settle: () => { liftFrame(scene, camera, mode === 'car' ? cur.model.root : mane.root, liftSkip); dropFrame(camera); },
    knock: () => { const q = traffic.peds.filter((p) => p.rig.root.visible).sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z))[0]; if (!q) return null; q.x = P.x + Math.sin(P.yaw) * 1.3; q.z = P.z + Math.cos(P.yaw) * 1.3; traffic.knock(q, P.x, P.z); return q; },
  };
  const pack = makePack(); pack.visible = false; mane.body.add(pack);
  const icons = blasterIcons(A.env);
  const HAND_IMG = 'assets/img/hands.png'; // Mane's glove, for the HANDS slot
  // you carry up to three blasters (plus your hands); the rest are out in the city to find
  let carried = save.carried.filter((i, k, a) => i >= 0 && i < BLASTERS.length && a.indexOf(i) === k).slice(0, CARRY);
  if (!carried.length) carried = [0];
  let wpn = carried[0]; // -1 = hands
  const ammo = BLASTERS.map((b) => b.max);
  const ammoText = (i: number) => (BLASTERS[i].max ? `${ammo[i]} / ${BLASTERS[i].max}` : '∞');
  let fireT = 0, charge = 0, aimT = 0, jet = 0;
  // ---------- feel on foot: Mane carries his weight. He builds into a run, skids when he reverses at speed, leans
  // into turns, squashes on a landing and stumbles off a big drop. A jump pressed just before landing, or just
  // after stepping off a ledge, still counts; let go of jump early for a short hop
  let coyote = 0, jumpBuf = 0, jumpCut = true, pivotT = 0, stumbleT = 0, leanX = 0, leanZ = 0, lastYaw = 0, stepSide = 0;
  let sq = 0, sqV = 0, footX = 0, footZ = 0, wasFoot = true;
  // ---------- feel on the blasters: recoil that kicks the arm, the body and the camera; heavy shots shove Mane
  // back; the aim pose blends in; a new blaster comes up from the hip; hits show a marker and a tick
  let rec = 0, climb = 0, aimBlend = 0, drawT = 0;
  const board = makeBoard(); board.root.visible = false; scene.add(board.root);
  const sk = new Skater();

  // ---------- markers: Rib Run start, delivery beam, the skate jam
  const runMarker = makeBeam('#d43a3a'); runMarker.position.set(world.runStart.x, 0, world.runStart.z); scene.add(runMarker);
  const runTag = makeTag('RIB RUN', '#ff9a7a'); runTag.position.set(runMarker.position.x, 3.2, runMarker.position.z); scene.add(runTag);
  const jamMarker = makeBeam('#b07cff'); jamMarker.position.set(JAM_SPOT.x, 0, JAM_SPOT.z); scene.add(jamMarker);
  const jamTag = makeTag('SKATE JAM', '#d8b8ff'); jamTag.position.set(JAM_SPOT.x, 3.2, JAM_SPOT.z); scene.add(jamTag);
  // the plaza is only on the old map: on the real map the skate parks hold the jams (skatejam.ts)
  if (REAL) { jamMarker.visible = false; jamTag.visible = false; }
  const dropBeam = makeBeam('#f5c542'); dropBeam.visible = false; scene.add(dropBeam);
  // the exploration layer (Vinyl Records and the systems after it): real map only. Built further down, once the
  // home rewards it hands out are ready (see VINYL TIERS)
  let explore: Explore | null = null;

  // smoke from Uncle T's smoker
  // a soft round puff for all the smoke
  const puffTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const g = c.getContext('2d')!; const gr = g.createRadialGradient(32, 32, 2, 32, 32, 31);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })();
  const smokeMat = new THREE.SpriteMaterial({ map: puffTex, color: '#d8d0c8', transparent: true, opacity: 0.5, depthWrite: false });
  const smoke = Array.from({ length: 14 }, (_, i) => { const s = new THREE.Sprite(smokeMat.clone()); s.userData.t = i / 14; scene.add(s); return s; });

  // ---------- HUD
  const mapCanvas = $('map') as HTMLCanvasElement;
  const mapG = mapCanvas.getContext('2d')!;
  const bubbles = $('bubbles');
  type Bubble = { el: HTMLElement; pos: () => THREE.Vector3; until: number };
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
  let toastTimer = 0;
  // RESPECT +: a chunky green pop when you do right by the neighborhood
  let respectTimer = 0;
  function respectPop() {
    const el = $('respect'); el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
    clearTimeout(respectTimer); respectTimer = window.setTimeout(() => el.classList.remove('pop'), 2400);
  }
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
  // ---------- Memphis Radio (radio/: Jack's stations, songs/drops/ads/talk from public/radio/<id>/manifest.json)
  const radio = new Radio($('radio'));
  let heatWas = 0, heatGoneAt = -1e9, heatCooling = false; // for "heading home after a chaotic night"
  function stats() {
    const bits = explore ? [`VINYL ${explore.vinylCount}/${VINYL.length}`, `CARDS ${explore.cardCount}/50`] : [];
    if (save.bestRun) bits.push(`BEST RUN $${save.bestRun}`);
    if (save.bestJam) bits.push(`BEST JAM ${save.bestJam.toLocaleString()}`);
    $('stats').textContent = bits.join('  ·  ');
  }
  stats();
  function showWeapon() {
    const has = wpn >= 0;
    const img = $('wImg') as HTMLImageElement;
    // empty-handed: Mane's own glove
    if (has && icons[wpn]) { img.src = icons[wpn]; img.style.display = 'block'; } else if (!has) { img.src = HAND_IMG; img.style.display = 'block'; } else img.style.display = 'none';
    $('wHands').style.display = 'none';
    $('wHands').textContent = has ? BLASTERS[wpn].name : 'HANDS';
    if (has && !icons[wpn]) $('wHands').style.display = 'block';
    $('wAmmo').textContent = has ? ammoText(wpn) : 'HANDS';
    $('wAmmo').style.color = has ? AMMO[BLASTERS[wpn].ammo].color === '#2a8ad4' ? '#8fd8ff' : AMMO[BLASTERS[wpn].ammo].color : '';
    guns.forEach((g, i) => (g.visible = i === wpn && mode === 'foot'));
    pack.visible = has && BLASTERS[wpn].kind === 'pack' && mode === 'foot';
  }


  // ---------- Rib Run: five hot plates, the clock, and how clean you drive
  const run = { on: false, stops: [] as typeof world.deliveries, i: 0, time: 0, fresh: 100, cash: 0, customer: null as Rig | null };
  const actorPos = () => (mode === 'car' ? cur : mode === 'board' ? sk : P);
  function startRun() {
    const pool = [...world.deliveries].sort(() => Math.random() - 0.5);
    run.stops = pool.slice(0, 5); run.i = 0; run.fresh = 100; run.cash = 0; run.on = true;
    setStopTime();
    say('UNCLE T', mode === 'car' ? 'Five plates, hot. Don\'t you dare spill my sauce.' : 'Five plates, hot. Take Big Blue, she right there.', () => headPos(uncleT.root, 2.4), 3600);
    Sound.sfx('select', 0.6);
    $('timer').style.display = 'block'; $('fresh').style.display = 'block';
    runMarker.visible = false; runTag.visible = false;
  }
  function setStopTime() {
    const s = run.stops[run.i];
    const from = actorPos();
    run.time = Math.hypot(s.x - from.x, s.z - from.z) / 10 + 18 + (run.i === 0 && mode !== 'car' ? 8 : 0);
    dropBeam.position.set(s.x, 0, s.z); dropBeam.visible = true;
    $('obj').textContent = `RIB RUN ${run.i + 1}/5: ${s.name}`;
  }
  const IDLE_OBJ = REAL ? 'RIB RUN AT UNCLE T\'S PIT · SKATE JAMS AT TOBEY AND AL TOWN' : 'RIB RUN AT UNCLE T\'S PIT · SKATE JAM AT THE FAIRGROUNDS';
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
  const jam = { on: false, time: 0, score: 0 };
  let jamLatch = false;
  function startJam() {
    jam.on = true; jam.time = 90; jam.score = 0;
    if (mode === 'foot') boardOn();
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
    scene, actor: () => { const a = mode === 'board' ? sk : P; return { x: a.x, z: a.z, y: a.y, mode }; },
    busy: () => run.on || jam.on || !!explore?.mayhemOn || bust.on || dry.on,
    boardOn: () => boardOn(), beam: (c) => makeBeam(c), tag: (t, c) => makeTag(t, c),
    toast: (a, b, ms) => toast(a, b, ms), sfx: (n, v, r) => void Sound.sfx(n, v, r), jingle: (k, v) => Sound.jingle(k, v),
    pay: (n) => { save.cash += n; save.earned += n; writeSave(save); stats(); },
    timer: (on, big = '', small = '') => { $('timer').style.display = on ? 'block' : 'none'; if (on) { $('timerT').textContent = big; $('timerS').textContent = small; $('fresh').style.display = 'none'; } },
    obj: (t) => { $('obj').textContent = t ?? IDLE_OBJ; },
  });

  // ---------- talk lines
  const UNCLE_T = ['Smoker been goin\' since four this morning.', 'You find all them records yet? Malik say there\'s ninety-nine.', 'Orange Mound been here since 1890. Built it ourselves.', 'Bring Big Blue back without a scratch. I mean it.', 'Hydrants on every corner if your blaster run dry. Don\'t tell the city.'];
  const MALIK = ['Records turn up under the overpasses. Look in the shade.', 'Somebody left a record out on Mud Island, by the river.', 'Check the alleys behind Beale. Musicians drop stuff back there.', 'Ninety-nine records, mane. A grand a piece.', 'Pothole found one in a parking lot. He won\'t share.', 'Skate jams at Tobey and Al Town. Fill your Mane Meter, then flip while you grab.'];
  const DODGE = ['AYE, WATCH IT!', 'MANE!', 'SLOW DOWN, CAN!', 'I SAW THAT!', 'IS THAT BIG BLUE?!', 'NOT TODAY!', 'BOY!'];
  const SOAKED = ['AYE! I JUST GOT MY HAIR DID!', 'IT\'S A HUNDRED DEGREES. THANK YOU!', 'NOT THE NEW SHOES, MANE!', 'OK... THAT FELT GOOD.', 'I\'M TELLING YOUR UNCLE!', 'STAY HYDRATED, I GUESS!', 'COLD! COLD! COLD!', 'YOU GOT JOKES, HUH?'];
  const RIDE = ['Take it, Mane! Just bring it back with gas in it.', 'You need it more than me. Go \'head!', 'Long as you don\'t touch my radio presets.', 'Mane on a mission? Say less.', 'Keys in it. I was walkin\' to get wings anyway.', 'Drive it like it\'s yours. It\'s not, but still.'];
  const AETHER_RIDE = ['PASSENGER DETECTED. MANUAL MODE UNLOCKED.', 'WELCOME, VALUED MANE. PLEASE HYDRATE RESPONSIBLY.'];
  const BRIDGE_TRUCKER = ['Arkansas is closed anyway! Take her!', 'Ten forward gears, Mane. Good luck.', 'That load is due in Little Rock... someday.', 'Mind the trailer on the turns!', 'Breaker breaker, I just got jacked by a lion.'];
  const RUN_OVER = ['OOF!', 'MY MANE!', 'I HAD THE LIGHT!', 'WHO TAUGHT YOU TO DRIVE?!', 'OKAY. OKAY. I\'M GOOD.'];
  const HIT_DRIVER = ['Get out the street, Mane!', 'You saw me coming!', 'My bad! ...Kinda.', 'Crosswalk is RIGHT THERE!'];
  let tIdx = 0, mIdx = 0, rIdx = 0, ringLatch = false, hydrantLatch = -1;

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
  Pads.init(); Pads.note = (big, small = '') => toast(big, small, 2600); Pads.mode = () => (mode === 'car' && isHeli(cur) ? 'heli' : mode);
  $('padHelp').textContent = PAD_HELP;
  window.addEventListener('keydown', () => Sound.unlock());

  let paused = true;
  $('loading').style.display = 'none';
  $('start').style.display = 'flex';
  $('go').addEventListener('click', () => {
    Sound.unlock(); $('start').style.display = 'none'; paused = false;
    void Sound.music('music_pitstop', 0.18);
    showZone(zoneHere(P.x, P.z) as Zone);
    say('UNCLE T', 'Free roam, nephew. City\'s yours. Ribs ready when you are.', () => headPos(uncleT.root, 2.4), 4200);
    const el = document.documentElement as HTMLElement & { webkitRequestFullscreen?: () => void };
    if (isTouch) { try { void (el.requestFullscreen?.() ?? el.webkitRequestFullscreen?.()); } catch { /* not allowed */ } }
  });
  const sndMenu = soundMenu(radio); // the SOUND submenu (soundmenu.ts)
  const openMenu = () => { paused = true; Input.resetStick(); $('menu').style.display = 'flex'; sndMenu.reset(); Sound.engine(false); Sound.siren(0); Sound.rain(0); radio.pause(true); $('statsBox').style.display = 'none'; $('exBox').style.display = 'none'; $('mapBox').style.display = 'block'; $('mStats').textContent = 'STATS'; showBigMap(); };
  const closeMenu = () => { paused = false; $('menu').style.display = 'none'; Input.clearPressed(); radio.pause(false); };
  $('mResume').addEventListener('click', closeMenu);
  $('mapwrap').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (!paused) openMenu(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && !paused) openMenu(); });

  // ---------- CLIP IT (clips.ts + clipui.ts): the last few seconds are always being recorded; keep them, trim, share
  const clipPrefs: ClipPrefs = loadPrefs(lowSpec);
  const clipRec = new ClipRecorder(renderer.domElement, () => Sound.tap(), lowSpec, clipPrefs.hq);
  let clipBusy = false, clipCd = 0, autoAt = 0, autoWhy = '', autoCd = 0;
  const clipUI = new ClipUI({
    baker: new Baker(() => Sound.context, () => Sound.out), prefs: clipPrefs, type: clipRec.type, phone: lowSpec,
    bps: () => clipRec.settings.bps * 1.3, keep: () => clipRec.settings.keep,
    setPrefs: (p) => { savePrefs(p); clipRec.quality(p.hq); },
    onOpen: () => { paused = true; Input.resetStick(); $('menu').style.display = 'none'; Sound.engine(false); Sound.siren(0); Sound.rain(0); Sound.squeal(0); radio.pause(true); },
    onClose: () => { paused = false; Input.clearPressed(); radio.pause(false); },
    toast: (big, small = '', ms = 2000) => toast(big, small, ms),
  });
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
    if (why !== 'LOST THE PATROL' && mode === 'car') cine.replay.mark(why, cur.model.root, why === 'STUNT JUMP' ? 4 : 3, 1.3);
    const now = performance.now();
    if (!clipRec.ok || !clipPrefs.auto || clipUI.open || now < autoCd || autoAt) return;
    autoAt = now + 2200; autoWhy = why;
  }
  function clipStep(now: number) {
    clipRec.tick(paused || document.hidden || clipUI.open);
    if (Input.consume('clip') && now > clipCd) {
      clipCd = now + 1200;
      if (clipUI.noteUp) clipUI.review(); else { autoAt = 0; void clipIt(); }
    }
    if (autoAt && now >= autoAt && !paused) { autoAt = 0; autoCd = now + 25000; void clipIt(autoWhy); }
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
  };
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
    if (mode === 'car') o.push(cur.model.root);
    o.push(mane.root);
    for (const s of SKY_H) if (s.g.visible && o.length < max) o.push(s.g);
    for (const u of heat.units) if (o.length < max && (u.x - a.x) ** 2 + (u.z - a.z) ** 2 < R2) o.push(u.model.root);
    for (const c of traffic.cars) if (o.length < max && (c.x - a.x) ** 2 + (c.z - a.z) ** 2 < R2) o.push(c.model.root);
    for (const v of vehicles) if (o.length < max && v !== cur && (v.x - a.x) ** 2 + (v.z - a.z) ** 2 < R2 * 0.4) o.push(v.model.root);
    return o;
  }
  // after a game step: record the poses, watch for near misses and huge jumps
  function cineStep(dt: number) {
    cine.replay.record(dt, cineCollect());
    cine.replay.tick();
    if (mode !== 'car') { if (cine.cam.on) cine.cam.toggle(false); return; }
    if (flying.has(cur) || isHeli(cur)) return;
    const s = subj(cur);
    if (!stuntSlow()) cine.slow.jump(cur.launch, s, cur.airT, cur.vy);
    cine.slow.nearMiss(s, [traffic.cars, heat.units], (b, sm, ms) => toast(b, sm, ms));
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
  let camYaw = P.yaw + Math.PI, camPitch = 0.28;
  const CAM_VIEWS = [{ name: 'CAMERA: NORMAL', d: 1 }, { name: 'CAMERA: FAR', d: 1.45 }, { name: 'CAMERA: CLOSE', d: 0.72 }];
  let camView = 0;
  let baseFov = 62;
  const camPos = new THREE.Vector3(P.x, 4, P.z + 6);
  let shake = 0;
  // camIdle: seconds since you last moved the camera yourself (it waits a beat before it swings back behind you)
  // camSpeed: the car's speed, smoothed, for the pull-back and the FOV kick; jumpK: how far into the low jump shot
  let camIdle = 9, camSpeed = 0, jumpK = 0, jumpSide = 1, camFov = 62;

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
  let fps = 60, quality = 1, timeScale = 1, peopleDt = 0, idleT = 0;
  function frame(now: number) {
    requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    fps = fps * 0.95 + (1 / Math.max(dt, 0.001)) * 0.05;
    Pads.update(dt);
    Input.poll();
    if (cine.replay.playing) { replayFrame(dt, now); return; }
    if (cine.replay.offered && !paused && Input.consume('replay')) {
      // the auto clip of this moment waits for the replay instead, so the clip has the replay in it
      if (autoAt) { autoAt = 0; cine.replay.wantClip = true; }
      const want = cine.replay.wantClip;
      if (cine.replay.start(camera)) { cine.replay.wantClip = want; if (want) cine.replay.clipLater(); replayFrame(0, now); return; }
    }
    Input.consume('replay');
    if (shopOpen || modOpen) { Input.consume('menu'); Input.consume('map'); }
    if (Input.consume('menu')) { if (paused && $('menu').style.display === 'flex') closeMenu(); else if (!paused) openMenu(); }
    if (Input.consume('map')) { if (paused && $('menu').style.display === 'flex') closeMenu(); else if (!paused) openMenu(); }
    timeScale = wheelOpen ? 0.2 : 1;
    // hit-stop: a crash or a slap freezes the world for a few frames so it lands
    if (hitStop > 0 && !paused) { hitStop -= dt; timeScale *= 0.05; }
    if (stuntSlow()) timeScale *= 0.45;
    timeScale *= cine.slow.scale(now);
    if (paused || mode !== 'car') Sound.squeal(0);
    if (!paused) step(devFreeze ? 0 : dt * timeScale, now);
    if (!paused) faceStep(devFreeze ? 0 : dt * timeScale);
    if (!paused && !devFreeze) cineStep(dt * timeScale);
    clipStep(now);
    peopleDt = paused ? 0 : dt * timeScale;
    realWorld?.stream(camera.position.x, camera.position.z, heliAlt() > 25);
    // the clip review covers the screen: no need to draw the city behind it (and it frees the phone to make the video)
    if (!clipUI.open) render(now);
    // on a struggling phone, drop the resolution a notch once
    // a desktop that can't keep up on High steps down to Normal first
    if (gfx.high && !keepHigh && now > 12000 && fps < 30 && !paused) { gfx.set(false, false); gfxLabel(); fps = 45; toast('GRAPHICS: NORMAL', 'HIGH WAS TOO HEAVY HERE. YOU CAN TURN IT BACK ON IN THE MENU', 2600); }
    else if (quality === 1 && now > 8000 && fps < 28 && !paused) { quality = 0; renderer.setPixelRatio(Math.min(window.devicePixelRatio, lowSpec ? 1 : 1.1)); resize(); }
  }

  // ---------- Mane's face (maneface.ts): what he's going through, read off the game each frame
  function faceStep(dt: number) {
    mane.face!.step(dt, {
      down: downT > 0 || dry.on, busted: bust.on, hyd, heat: heat.level, sip: sip.on, glow: maneMode > 0,
      aim: mode === 'foot' && (aimT > 0 || aimMode), fight: fistL || fistR,
      fall: mode !== 'car' && !P.grounded && !swimming && P.vy < -9, air: mode === 'car' && cur.air && cur.airT > 0.5,
      cash: save.cash, shake,
    });
  }

  // ---------- Unique Stunt Jumps: slow motion for the flight
  let cineAt = -1e9;
  function stuntSlow() {
    if (!REAL || mode !== 'car' || !cur.air || !cur.launch || cur.launch.ramp < 0 || flying.has(cur)) return false;
    return performance.now() - cineAt < 3000;
  }

  function camForward() { return { fx: Math.sin(camYaw + Math.PI), fz: Math.cos(camYaw + Math.PI) }; }

  function step(dt: number, now: number) {
    const [cdx, cdy] = Input.takeCam();
    if (bust.on) { bustStep(dt, now); return; }
    if (dry.on) { dryStep(dt, now); return; }
    // the hands start each frame open and hanging; the fight moves and the blasters close them (see blasters())
    relaxHand(handL); relaxHand(handR); fistL = fistR = false;
    if (mode !== 'foot') moves.cancel();
    // locked on in aim mode, turning the camera is a flick to the next target instead (see aimStep)
    if (mode !== 'foot') { aimMode = false; aimLatch = false; tgt = null; }
    // (a swipe or a push that adds up to enough before it stops for a fifth of a second)
    if (aimMode && tgt) { flickIdle = cdx ? 0 : flickIdle + dt; flick = flickIdle > 0.2 ? 0 : flick + cdx; } else camYaw -= cdx * 0.006;
    camPitch = Math.max(0.05, Math.min(0.9, camPitch + cdy * 0.004));
    camIdle = cdx || cdy || Input.dragging ? 0 : camIdle + dt;
    // controller camera: L1 swings it back behind you, Select steps through near / normal / far
    if (Input.consume('center')) { camYaw = (mode === 'car' ? cur.yaw : mode === 'board' ? sk.yaw : P.yaw) + Math.PI; camPitch = 0.28; }
    // in a car the camera cycle steps on to the cinematic camera (cinema.ts) after CLOSE; G / CINE toggles it straight
    const cineKey = Input.consume('cine');
    if (Input.consume('camView')) {
      if (mode === 'car' && cine.cam.on) { cine.cam.toggle(false); camView = 0; toast(CAM_VIEWS[0].name, '', 900); }
      else if (mode === 'car' && camView === CAM_VIEWS.length - 1) { cine.cam.toggle(true); camView = 0; toast('CAMERA: CINEMATIC', '', 900); }
      else { camView = (camView + 1) % CAM_VIEWS.length; toast(CAM_VIEWS[camView].name, '', 900); }
    }
    if (cineKey && mode === 'car') toast(cine.cam.toggle() ? 'CAMERA: CINEMATIC' : CAM_VIEWS[camView].name, cine.cam.on ? (isTouch ? 'TAP CINE AGAIN FOR THE NORMAL CAMERA' : 'G AGAIN FOR THE NORMAL CAMERA') : '', 1100);
    maneMode = Math.max(0, maneMode - dt);
    mane.glow!.visible = maneMode > 0;
    // on foot a left click is the trigger (and the cursor the aim); aimed in, the mouse turns the camera
    Input.clickFire = mode === 'foot' && !wheelOpen && !jack && downT <= 0 && !sip.on;
    Input.freeLook = mode === 'foot' && scope > 0.3;
    const cur_ = Input.clickFire && wpn >= 0 && !Input.touch ? 'crosshair' : '';
    if (renderer.domElement.style.cursor !== cur_) renderer.domElement.style.cursor = cur_;

    const near = (x: number, z: number, r: number) => Math.hypot(P.x - x, P.z - z) < r;
    let prompt = '';

    if (Input.consume('board')) { if (mode === 'foot' && !jack && downT <= 0) boardOn(); else if (mode === 'board') boardOff(); }
    if (mode !== 'foot' && wheelOpen) closeWheel(false);
    if (mode === 'board') hyd -= dt * 0.12 * (maneMode > 0 ? 0 : 1);
    gameMin = (gameMin + dt * clockRate) % 1440;
    streetClock.hour = gameMin / 60;
    skyStep(dt); crowdStep(dt);
    updatePicks(dt, now); gearStep(dt);
    heatStep(dt, now); radioStep(dt, now); washStep(dt, now); modStep(); smokeStep(dt); gateStep(dt); wreckStep(dt); homeStep(); autosave(dt); fitStep(dt, now); waypointStep(dt);
    if (hyd <= 0 && !dry.on) startDry();
    hud();

    if (mode === 'foot') {
      // SWAP: a tap cycles what you carry, holding it opens the wheel (on a phone, a tap opens the wheel)
      if (Input.touch) { if (Input.consume('swap')) { if (wheelOpen) closeWheel(false); else openWheel(); } }
      else if (Input.isDown('swap')) { swapHeld += dt / timeScale; if (swapHeld > 0.22 && !wheelOpen) openWheel(); }
      else if (swapHeld > 0) { if (wheelOpen) closeWheel(true); else cycleWeapon(); swapHeld = 0; }
      if (wheelOpen && !Input.touch && Math.hypot(Input.x, Input.y) > 0.5) wheelPick(Input.x, -Input.y);
      if (Input.consume('nextW')) { if (wheelOpen) slotCycle(1); else cycleWeapon(1); }
      if (Input.consume('prevW')) { if (wheelOpen) slotCycle(-1); else cycleWeapon(-1); }
      const ix = wheelOpen || jack || downT > 0 || sip.on ? 0 : Input.x, iy = wheelOpen || jack || downT > 0 || sip.on ? 0 : Input.y;
      const { fx, fz } = camForward();
      const rx = -fz, rz = fx;
      let mx = fx * iy + rx * ix, mz = fz * iy + rz * ix;
      const mag = Math.min(1, Math.hypot(mx, mz));
      if (mag > 0.01) { const l = Math.hypot(mx, mz); mx /= l; mz /= l; }
      const aiming = aimT > 0;
      const run_ = Input.isDown('sprint') || (isTouch && mag > 0.95);
      // aiming slows him to a strafe, scoped in to a creep
      const aimK = (scope > 0.3 ? 0.5 : aiming ? 0.8 : 1) * (jet > 0.05 ? 0.55 : 1); // the HYDRANT HOG spinning: a heavy plod
      const speed = (run_ ? 8.5 : 5) * (maneMode > 0 ? 1.5 : 1) * mag * (swimming ? 0.3 + 0.3 * swimSurge(swimPh) : 1) * aimK * (stumbleT > 0 ? 0.35 : 1);
      // momentum: back on his feet after a ride or a teleport, he starts from a standstill
      if (!wasFoot || Math.hypot(P.x - footX, P.z - footZ) > 4) { P.vx = 0; P.vz = 0; lastYaw = P.yaw; }
      wasFoot = true;
      const ground = P.grounded || swimming;
      const sp0 = Math.hypot(P.vx, P.vz);
      // a hard reverse at a run: he plants a foot and skids before he goes the other way
      if (ground && !swimming && sp0 > 6 && mag > 0.6 && (P.vx * mx + P.vz * mz) / sp0 < -0.35 && pivotT <= 0 && downT <= 0) {
        pivotT = 0.2; Sound.sfx('skid', 0.16, 1.9); footDust(P.x, P.z, 0.7);
      }
      pivotT = Math.max(0, pivotT - dt); stumbleT = Math.max(0, stumbleT - dt);
      // speeding up takes a beat (longer into a full run), stopping slides a step; in the air he can only nudge it
      const tvx = pivotT > 0 ? 0 : mx * speed, tvz = pivotT > 0 ? 0 : mz * speed;
      const accel = pivotT > 0 ? 34 : !ground ? (mag > 0.05 ? 7 : 0.6) : swimming ? 5 : mag > 0.05 && tvx * P.vx + tvz * P.vz >= 0 ? (sp0 < 2.5 ? 32 : 19) : 26;
      let dvx = tvx - P.vx, dvz = tvz - P.vz;
      const dl = Math.hypot(dvx, dvz), dmax = accel * dt;
      if (dl > dmax) { dvx *= dmax / dl; dvz *= dmax / dl; }
      P.vx += dvx; P.vz += dvz;
      const fwdAcc = dt > 0 ? (dvx * Math.sin(P.yaw) + dvz * Math.cos(P.yaw)) / dt : 0;
      const ox = P.x, oz = P.z;
      P.x += P.vx * dt; P.z += P.vz * dt;
      // run over: thrown along the way the car was going, sliding to a stop once he's down
      if (downT > 0) { P.x += downV.x * dt; P.z += downV.z * dt; const k = Math.exp(-dt * (P.grounded && downT < DOWN - 0.2 ? 5 : 0.3)); downV.x *= k; downV.z *= k; }
      if (aiming) { let d = (softYaw ?? aimYaw ?? Math.atan2(fx, fz)) - P.yaw; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; P.yaw += d * Math.min(1, dt * 16); }
      else if (mag > 0.05 && pivotT <= 0) {
        // he faces where he's going: the stick when he's slow, his momentum once he's moving
        const want = Math.atan2(P.vx + mx * 2, P.vz + mz * 2);
        let d = want - P.yaw; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
        P.yaw += d * Math.min(1, dt * (ground ? 14 : 5));
      }
      // jump: a press just before landing or just after running off a ledge still counts
      if (Input.consume('jump')) jumpBuf = 0.14; else jumpBuf = Math.max(0, jumpBuf - dt);
      coyote = P.grounded && !swimming ? 0.1 : Math.max(0, coyote - dt);
      if (jumpBuf > 0 && (P.grounded || coyote > 0) && P.vy <= 0.5 && !wheelOpen && !swimming && downT <= 0 && stumbleT <= 0 && !sip.on) {
        P.vy = 6.5 + Math.min(1, sp0 / 8.5) * 0.6; P.grounded = false; coyote = 0; jumpBuf = 0;
        jumpCut = !Input.isDown('jump') || Input.touch; // a phone's jump button is a tap: always the full jump there
        sqV += 2.6; Sound.sfx('jump', 0.4);
      }
      // let go early for a short hop
      if (!P.grounded && !jumpCut && P.vy > 3.5 && !Input.isDown('jump')) { P.vy *= 0.75; jumpCut = true; }
      hyd -= dt * (run_ && mag > 0.1 ? 0.3 : 0.1) * (maneMode > 0 ? 0 : 1);
      // a quicker drop than the rise, so the jump has snap instead of float
      P.vy -= (P.vy > 0 ? 20 : 25) * dt; P.y += P.vy * dt;
      // the skate plaza's ledges and ramps are ground you can stand on
      let h = groundAt(P.x, P.z);
      // a step up stops you; in the air you can still catch a ledge half a meter up (the Handy Park stage);
      // swimming, the bank and a low dock are an easy climb out (the water line is the swimmer's 0)
      if (h > (swimming ? 0.6 : P.grounded ? P.y + 0.45 : P.y + 0.5)) { P.x = ox; P.z = oz; h = groundAt(ox, oz); }
      if (P.y <= h) { if (!P.grounded) footLand(-P.vy); P.y = h; P.vy = 0; P.grounded = true; }
      else if (P.grounded && P.y > h + 0.05 && P.vy <= 0) P.grounded = P.y - h < 0.5 ? (P.y = h, true) : false;
      const pLift = liftOf(mane.root, P.x, P.z);
      C.resolve(P, 0.42, P.y + pLift); pondPush(P, 0.42);
      if (world.bridgeTraffic && REAL && nearBridge(P.x, P.z)) { const ay = ((mane.root.userData.standY as number | undefined) ?? 0) + P.y; world.bridgeTraffic.push(P, 0.42, ay); world.bridgeTraffic.kick(P.x, P.z, 0.42, (P.x - ox) / Math.max(dt, 1e-3), (P.z - oz) / Math.max(dt, 1e-3), ay); }
      if (REAL) bridgeKeep(P, pLift, { x: ox, z: oz });
      // in the river or a lake (not on a bridge over it): Mane swims, down in the water to the shoulders
      const wasSwim = swimming;
      swimming = inWater(P.x, P.z, mane.root);
      if (swimming) {
        P.y = -0.95 + Math.sin(now / 420) * 0.05; P.vy = 0; P.grounded = true; hyd = Math.min(100, hyd + dt * 0.5);
        if (!wasSwim) { Sound.sfx('splash', 0.6); if (now > swimSaid) { swimSaid = now + 20000; toast('SWIMMING', 'SLOW GOING. HEAD FOR THE BANK, OR GRAB A BOAT AT THE LAUNCH.', 1800); } showWeapon(); }
        // still stuck after a second of swimming at the bank (a seawall, a steep cut): Mane hauls himself out onto it
        if (mag > 0.3 && Math.hypot(P.x - ox, P.z - oz) < speed * dt * 0.25) swimStuck += dt; else swimStuck = 0;
        if (swimStuck > 0.9) {
          swimStuck = 0;
          const out = riverExit(P.x, P.z);
          if (out) { P.x = out.x; P.z = out.z; P.y = groundAt(out.x, out.z); swimming = false; Sound.sfx('splash', 0.5, 1.3); toast('CLIMBED OUT', '', 900); showWeapon(); }
        }
      } else if (wasSwim) { P.y = h; swimStuck = 0; showWeapon(); }
      // the cars at his level (not the street traffic down under a bridge he's walking over, nor the other way round)
      const myY = ((mane.root.userData.standY as number | undefined) ?? 0) + P.y;
      const level = (o: THREE.Object3D, y = 0) => !REAL || Math.abs(((o.userData.standY as number | undefined) ?? myY) + y - myY) < 2.6;
      for (const c of traffic.cars) if (level(c.model.root)) pushOut(P, c.x, c.z, c.yaw, 0.42, c.model);
      if (realTraffic) for (const t of realTraffic.trailers) if (level(t.car.model.root)) pushOutBox(P, t.x, t.z, t.yaw, t.hl, t.hw, 0.42); // an 18-wheeler's trailer
      for (const v of vehicles) if (v.model.root.visible && level(v.model.root, v.y)) pushOut(P, v.x, v.z, v.yaw, 0.42, v.model);
      for (const u of heat.units) if (level(u.model.root)) pushOut(P, u.x, u.z, u.yaw, 0.42, u.model);
      // people are solid: Mane bumps into them and slides around instead of walking through
      const bump = (x: number, z: number, r: number) => {
        const dx = P.x - x, dz = P.z - z, d2 = dx * dx + dz * dz, R2 = 0.42 + r;
        if (d2 < R2 * R2) { const d = Math.sqrt(d2) || 1e-3, k = (R2 - d) / d; P.x += (d2 > 1e-6 ? dx : 1) * k; P.z += (d2 > 1e-6 ? dz : 0) * k; }
      };
      for (const q of traffic.peds) if (q.rig.root.visible && q.hop <= 0) {
        bump(q.x, q.z, q.down > 0 ? 0.2 : 0.34);
        // running into somebody: a shoulder check. They stagger off, he loses a step
        const qs = Math.hypot(P.vx, P.vz);
        if (qs > 5.5 && q.down <= 0 && (P.x - q.x) ** 2 + (P.z - q.z) ** 2 < 0.62 && jostle(q, P.x, P.z, 1 + qs * 0.15)) {
          P.vx *= 0.55; P.vz *= 0.55; Sound.sfx('whiff', 0.25, 0.7); camKick.y -= 0.04;
          if (now > bumpSaid) { bumpSaid = now + 2500; say('', BUMPED[Math.floor(Math.random() * BUMPED.length)], () => new THREE.Vector3(q.x, 2.3, q.z), 1100); }
        }
      }
      // and so are the folks who stand still: Uncle T, Malik, the clerks, the vendors at their carts, anyone walking to the bus
      for (const r of [uncleT, malik, ...locals.map((l) => l.rig), ...walkers.map((w) => w.rig)]) if (r.root.visible && r.root.parent === scene) bump(r.root.position.x, r.root.position.z, 0.34);
      for (const v of vendors) bump(v.x, v.z, 0.9);
      clampMap(P);
      // walls, cars and people take the momentum: keep only what actually moved (a slide along a wall stays a slide)
      if (dt > 0 && downT <= 0) {
        const ax = (P.x - ox) / dt, az = (P.z - oz) / dt, al = Math.hypot(ax, az);
        if (al < Math.hypot(P.vx, P.vz)) { P.vx = ax; P.vz = az; }
      }
      footX = P.x; footZ = P.z;
      const spA = Math.hypot(P.vx, P.vz);
      save.walked += spA * dt;
      mane.root.position.set(P.x, P.y, P.z); mane.root.rotation.set(0, P.yaw, 0);
      // lean: forward with speed and when he digs in, back on a skid, banked into the turn
      let yr = P.yaw - lastYaw; while (yr > Math.PI) yr -= 2 * Math.PI; while (yr < -Math.PI) yr += 2 * Math.PI;
      lastYaw = P.yaw;
      const yawRate = dt > 0 ? yr / dt : 0;
      const lxW = !P.grounded || swimming ? 0.04 : pivotT > 0 ? -0.26 : stumbleT > 0 ? 0.32 : Math.max(-0.15, Math.min(0.3, (spA / 8.5) * 0.13 + fwdAcc * 0.006));
      const lzW = !P.grounded || swimming ? 0 : Math.max(-0.28, Math.min(0.28, -yawRate * spA * 0.018));
      leanX += (lxW - leanX) * Math.min(1, dt * 10); leanZ += (lzW - leanZ) * Math.min(1, dt * 8);
      mane.body.rotation.set(leanX, 0, leanZ);
      // the stride follows how fast he's really going: longer and quicker into a run, arms pumping
      if (spA > 0.1 && P.grounded) P.phase += dt * spA * (2.3 - Math.min(1, spA / 8.5) * 0.6);
      animateWalk(mane, P.phase, P.grounded ? Math.min(1.45, spA / 5.2) : 0.3, spA > 6 ? 0.1 : 0.08);
      for (const l of [mane.legL, mane.legR, mane.armL, mane.armR]) l.rotation.z = l.userData.rz ?? 0;
      if (stumbleT > 0) { mane.armL.rotation.z += 0.9; mane.armR.rotation.z -= 0.9; } // arms out, catching his balance
      // footsteps, on each foot fall
      const side = Math.sign(Math.sin(P.phase));
      if (side !== stepSide) { stepSide = side; if (P.grounded && !swimming && spA > 0.8) Sound.step(Math.min(1, spA / 8.5), spA > 6); }
      if (swimming) {
        // a bouncy frog stroke when he's going, treading water when he stops (hands.ts poseSwim); a splash on each pull
        swimMove += ((mag > 0.05 ? 1 : 0) - swimMove) * Math.min(1, dt * 5);
        const was = swimPh;
        swimPh = (swimPh + dt * (0.9 + mag * 0.5) * (swimMove > 0.3 ? 1 : 0.6)) % 1;
        poseSwim(mane, swimPh, swimMove, now / 1000);
        if (swimMove > 0.5 && was < 0.55 && swimPh >= 0.55) { Sound.sfx('splash', 0.22, 1.4 + Math.random() * 0.2); water.splashAt(P.x + Math.sin(P.yaw) * 0.4, P.y + 0.9, P.z + Math.cos(P.yaw) * 0.4, 10); }
        guns.forEach((g) => (g.visible = false)); pack.visible = false;
      }
      // stand still a few seconds and Mane gives a wave, like the mascot art
      idleT = P.grounded && !swimming && spA < 0.2 ? idleT + dt : 0;
      const wv = idleT > 4 ? (idleT - 4) % 9 : 9;
      if (wv < 2.2) {
        const up = Math.min(1, wv / 0.3, (2.2 - wv) / 0.3);
        mane.armL.rotation.z = (mane.armL.userData.rz ?? 0) + up * (2.3 + Math.sin(wv * 14) * 0.28);
        mane.armL.rotation.x = 0;
      }
      if (!P.grounded) { mane.legL.rotation.x = -0.6; mane.legR.rotation.x = 0.4; mane.armL.rotation.x = -2.4; mane.armR.rotation.x = -2.4; }
      if (downT > 0) downStep(dt);
      else if (jack) jackStep(dt);
      else if (!swimming && !sip.on) blasters(dt, now);
      if (downT > 0 || jack || swimming) { moves.cancel(); aimMode = false; tgt = null; }
      const gun = wpn >= 0 && guns[wpn].visible;
      setFist(handR, fistR || gun, gun ? guns[wpn].userData.rake : 0); setFist(handL, fistL);

      // what can I do here?
      const car = nearestCar();
      if (car && 'home' in car.c) prompt = car.c.home ? 'GET IN BIG BLUE' : 'GET IN';
      else if (car) prompt = (car.c as Car).aether ? 'HAIL THE AETHERCAR' : (car.c as Car).spill ? 'PICK UP THE BIKE' : 'ASK FOR A RIDE';
      // a patrol unit sitting still (or crawling) right here: take it. That's a whole heat level, right now
      const unit = heat.units.find((u) => !u.leave && Math.abs(u.v) < 3 && u.kind !== 'bastion' && Math.hypot(P.x - u.x, P.z - u.z) < u.model.length / 2 + 1.3);
      if (unit) prompt = 'TAKE THE CRUISER';
      const stand = picks.find((k) => k.kind === 'stand' && near(k.x, k.z, 2.4));
      if (stand) prompt = stand.free ? 'FREE MEMPHYS WATER' : stand.shop ? `POWER UP $${STAND_COST}` : `BUY MEMPHYS WATER $${STAND_COST}`;
      const hm = homeAt();
      if (hm) prompt = save.owned.includes(hm.id) ? 'REST AND SAVE' : `BUY ${hm.name.replace('THE ', '')} $${hm.price}`;
      const patient = services.near(P.x, P.z);
      if (patient) prompt = 'GIVE A COLD ONE';
      const vend = vendors.find((v) => near(v.x, v.z, 2.6));
      if (vend) prompt = `${vend.what} $${vend.price}`;
      const ww = wworks.find((w) => near(w.fx, w.fz, 2.4));
      if (ww) prompt = 'SHOP AT MEMPHYS WATERWORKS';
      const exAct = explore?.interact(P.x, P.z) ?? nino?.interact(P.x, P.z) ?? null;
      if (exAct) prompt = exAct.label;
      if (shop && near(shop.x, shop.z, 2)) prompt = `SHOP AT ${SHOP_NAME}`;
      if (near(uncleT.root.position.x, uncleT.root.position.z, 3.2)) prompt = 'TALK TO UNCLE T';
      else if (near(malik.root.position.x, malik.root.position.z, 3.2)) prompt = 'TALK TO MALIK';
      // up on the I-40 bridge: any of its trucks and cars, 18-wheelers too
      const brg = !car && !unit && world.bridgeTraffic && liftOf(mane.root, P.x, P.z) > 2 ? world.bridgeTraffic.near(P.x, P.z, ((mane.root.userData.standY as number | undefined) ?? 0) + P.y, 1.6) : null;
      if (brg && !prompt) prompt = brg.semi ? 'TAKE THE 18-WHEELER' : 'GET IN';
      if (downT > 0) prompt = '';
      if (Input.consume('action') && !jack && downT <= 0 && !sip.on) {
        if (shop && prompt === `SHOP AT ${SHOP_NAME}`) openShop();
        else if (exAct && prompt === exAct.label) exAct.run();
        else if (prompt === 'TALK TO UNCLE T') say('UNCLE T', UNCLE_T[tIdx++ % UNCLE_T.length], () => headPos(uncleT.root, 2.4));
        else if (prompt === 'TALK TO MALIK') say('MALIK', MALIK[mIdx++ % MALIK.length], () => headPos(malik.root, 2.1));
        else if (patient && prompt === 'GIVE A COLD ONE') giveCold(patient);
        else if (vend && prompt.startsWith(vend.what)) buyVend(vend);
        else if (ww && prompt === 'SHOP AT MEMPHYS WATERWORKS') openGear(ww);
        else if (hm) useHome(hm);
        else if (stand) buyWater(stand.free, stand.shop);
        else if (unit && prompt === 'TAKE THE CRUISER') takeCruiser(unit);
        else if (car && 'home' in car.c) enterCar(car.c as Veh);
        else if (car) takeRide(car.c as Car);
        else if (brg) takeBridge(brg);
      }
      // hydrants refill every tank
      world.hydrants.forEach((h2, i) => {
        if (Math.hypot(P.x - h2.x, P.z - h2.z) < 1.8) {
          if (hydrantLatch !== i) {
            hydrantLatch = i;
            const low = carried.filter((k) => BLASTERS[k].ammo === 'still' && ammo[k] < BLASTERS[k].max / 2);
            if (low.length) {
              for (const k of low) ammo[k] = Math.ceil(BLASTERS[k].max / 2);
              showWeapon();
              toast('TAP WATER: HALF A TANK', 'STILL BLASTERS ONLY. MEMPHYS WATER FILLS IT ALL THE WAY.', 1800); Sound.sfx('pour', 0.6);
              for (let k = 0; k < 40; k++) water.shoot(h2.x, 0.8, h2.z, (Math.random() - 0.5) * 0.3, 1, (Math.random() - 0.5) * 0.3, 7 + Math.random() * 3, { spread: 0.25, size: 0.06 });
            }
          }
        } else if (hydrantLatch === i) hydrantLatch = -1;
      });
      // the hydrants you can see on the real map's sidewalks (streetprops.ts) do the same
      for (let i = 0; i < HYDRANTS.length; i++) {
        const h2 = HYDRANTS[i], li = 100000 + i;
        if (Math.abs(P.x - h2.x) < 1.6 && Math.abs(P.z - h2.z) < 1.6 && !h2.hit) {
          if (hydrantLatch !== li) {
            hydrantLatch = li;
            const low = carried.filter((k) => BLASTERS[k].ammo === 'still' && ammo[k] < BLASTERS[k].max / 2);
            if (low.length) {
              for (const k of low) ammo[k] = Math.ceil(BLASTERS[k].max / 2);
              showWeapon();
              toast('TAP WATER: HALF A TANK', 'STILL BLASTERS ONLY. MEMPHYS WATER FILLS IT ALL THE WAY.', 1800); Sound.sfx('pour', 0.6);
            }
          }
        } else if (hydrantLatch === li) hydrantLatch = -1;
      }
      Sound.engine(false);
    } else if (mode === 'board') {
      const ev = sk.update(dt, { x: Input.x, y: Input.y, ollie: Input.consume('jump'), flip: Input.consume('fire'), grab: Input.isDown('swap'), grabPressed: Input.consume('swap') }, C, maneMode > 0 ? 1.25 : 1);
      // traffic and parked cars are solid
      pondPush(sk, 0.4);
      for (const c of traffic.cars) pushOut(sk, c.x, c.z, c.yaw, 0.4, c.model);
      for (const v of vehicles) if (v.model.root.visible) pushOut(sk, v.x, v.z, v.yaw, 0.4, v.model);
      for (const u of heat.units) pushOut(sk, u.x, u.z, u.yaw, 0.4, u.model);
      sk.x = Math.max(BOUNDS.x0, Math.min(BOUNDS.x1, sk.x)); sk.z = Math.max(BOUNDS.z0, Math.min(BOUNDS.z1, sk.z));
      for (const e of ev) skateEvent(e);
      // touching down: Mane's can squashes with it, a hard one kicks up dust and dips the camera
      if (sk.landHit > 0) { const k = sk.landHit; sk.landHit = 0; sqV -= Math.min(4, k * 0.35); if (k > 5) footDust(sk.x, sk.z, Math.min(1, k / 12)); if (k > 7) camKick.y -= Math.min(0.2, 0.04 + (k - 7) * 0.02); }
      sk.apply(mane, board, now / 1000);
      P.x = sk.x; P.z = sk.z; P.y = sk.y; P.yaw = sk.yaw;
      // a board doesn't roll on the river or a lake: touch the water and Mane goes in, board and all, and swims
      // (Jack, 5 Dec 2026). The foot code picks up the swim next step
      if (!sk.air && !sk.grind && inWater(sk.x, sk.z, mane.root)) {
        boardOff(); P.vx *= 0.3; P.vz *= 0.3;
        water.splashAt(P.x, 0.2, P.z, 8);
        toast('SPLASH!', 'BOARDS DON\'T FLOAT, MANE. SWIM FOR THE BANK.', 1800); swimSaid = now + 20000;
      }
      $('trick').innerHTML = parks.hud(sk); // the combo (base X multiplier) and the MANE METER
      const bal = sk.balance;
      $('bal').style.display = bal === null ? 'none' : 'block';
      if (bal !== null) ($('bal').firstElementChild as HTMLElement).style.left = (50 + Math.max(-1, Math.min(1, bal)) * 48) + '%';
      Input.consume('action');
      Sound.engine(false);
    } else {
      driveCar(dt);
      const open = isTwo(cur.model.style.kind) || isBoat(cur.model.style.kind);
      if (open) {
        // Mane rides out in the open on bikes, scooters and boats
        mane.root.visible = true;
        const seat = (cur.model.root.userData.seat as number) ?? 0.8;
        mane.root.position.set(cur.x - Math.sin(cur.yaw) * 0.2, cur.y + seat - 0.42, cur.z - Math.cos(cur.yaw) * 0.2);
        mane.root.rotation.set(cur.pitch, cur.yaw, cur.roll, 'YXZ');
        mane.body.rotation.set(0, 0, 0);
        mane.legL.rotation.x = mane.legR.rotation.x = -1.3; mane.armL.rotation.x = mane.armR.rotation.x = -1.2;
      }
      if (wipeout) {
        wipeout = false; const sp = Math.abs(cur.v);
        exitCar(); P.vy = 5; P.grounded = false; hurt(8);
        toast('WIPEOUT!', 'DUST YOURSELF OFF, MANE. THE BIKE\'S RIGHT THERE.', 1600); Sound.sfx('crash', 0.5); shake = Math.min(1, sp / 15);
      }
      if (nino && cur === nino.veh) { nino.ride(mane, dt); prompt = nino.menu ? '' : Math.abs(cur.v) < 1.2 ? 'HOP OFF' : 'ASK NINO TO STOP'; }
      else {
        // (not while it's still rolling over: once it settles, on its wheels or stuck on its side or roof)
        const outOk = Math.abs(cur.v) < 6 && !cur.air && (!cur.tumble || cur.tumble.stuck);
        prompt = mode === 'car' && outOk ? 'GET OUT' : '';
        if (Input.consume('action') && outOk) exitCar();
      }
      if (Input.consume('radio')) radio.next();
      if (Input.consume('radioPrev')) radio.prev();
      if (Input.consume('horn')) {
        if (cur.lights) { cur.sirenOn = !cur.sirenOn; toast(cur.sirenOn ? 'SIRENS ON' : 'SIRENS OFF', cur.sirenOn ? 'TRAFFIC PULLS OVER FOR YOU' : '', 1200); if (!cur.sirenOn) flash(cur.lights, false, now); else jobs.sirens(cur); }
        else if (!rideHorn(cur)) Sound.sfx('horn', 0.5);
      }
      // R3 on a controller: start the ride's job (a fare, the shuttle, the ice cream chime) without honking
      // (and the side jobs, jobs.ts: Medic One, Engine 9, a patrol car, Big Blue and the delivery vans; again to quit)
      if (Input.consume('job') && !jobs.key(cur) && !rideHorn(cur)) toast('NO JOB FOR THIS RIDE', 'TAXIS, MEDIC ONE, ENGINE 9, PATROL CARS, BIG BLUE, DELIVERY VANS, THE GATE SHUTTLE, THE ICE CREAM TRUCK AND THE RC VAN HAVE ONE', 2200);
      // drive-by soaking: hold LOOK left or right to lean out the window, FIRE to spray. No look: over the hood.
      const look = mode !== 'car' || isTwo(cur.model.style.kind) ? 0 : Input.isDown('lookL') ? -1 : Input.isDown('lookR') ? 1 : 0;
      driveLook = look;
      if (cur.hy && !look) pumpHydraulics(cur, dt);
      else if (mode === 'car' && Input.isDown('fire') && (!cur.cannon || look)) driveBy(dt, look);
      else fireT -= dt;
      // Engine 9's roof cannon: hold FIRE for a long, strong jet straight ahead
      if (cur.cannon && !look && Input.isDown('fire')) {
        cannonT -= dt;
        const q = new THREE.Vector3(); cur.cannon.getWorldPosition(q);
        const fx = Math.sin(cur.yaw), fz = Math.cos(cur.yaw);
        for (let k = 0; k < 2; k++) water.shoot(q.x + fx * 0.6, q.y + 0.1, q.z + fz * 0.6, fx, 0.16, fz, 26 + Math.abs(cur.v) * 0.6, { spread: 0.035, size: 0.09 });
        if (cannonT <= 0) { cannonT = 0.35; Sound.sfx('spray', 0.35, 0.7); }
      }
      // still in it (not just stepped out above: he stands at the door exitSpot picked, not in the middle of the car)
      if (mode === 'car') { P.x = cur.x; P.z = cur.z; }
    }
    if (mode !== 'foot') wasFoot = false;
    // squash and stretch: a spring on Mane's can, kicked by takeoffs and landings (on foot and on the board)
    sqV += (-sq * 240 - sqV * 15) * dt; sq = Math.max(-0.3, Math.min(0.22, sq + sqV * dt));
    if (mode === 'car') { sq = 0; sqV = 0; }
    mane.body.scale.set(1 - sq * 0.45, 1 + sq, 1 - sq * 0.45);
    dustStep(dt); hitFadeStep(dt);
    Input.consume('jump'); Input.consume('radio'); Input.consume('radioPrev'); Input.consume('horn'); Input.consume('swap'); Input.consume('board'); Input.consume('job'); Input.consume('prevW'); Input.consume('nextW');
    if (mode !== 'board') { $('trick').innerHTML = ''; $('bal').style.display = 'none'; parks.hud(null); }
    stage3cStep(dt);
    // cars sit where they were left
    for (const v of vehicles) { const hy_ = v.model.root.userData.hopY ?? 0; v.model.root.position.set(v.x, v.y + hy_ - (v.model.root.userData.low ?? 0) + (v.model.root.userData.tipY ?? 0), v.z); v.model.root.rotation.set(v.pitch, v.yaw, v.roll + hy_ * 0.12, 'YXZ'); if (v.hy) liftBody(v, dt); }
    if (mode === 'car') plantWheels(cur, !!cur.tumble);
    slideStep(dt);
    bumperStep(dt); panelStep(dt); backStep(dt, performance.now());
    loopStep(dt);
    aircraftStep(dt, now);
    heliPadStep(dt);

    const actor = actorPos();
    // Rib Run: step (or drive) into the red ring to start; you have to leave it before it'll start again
    const inRing = Math.hypot(actor.x - runMarker.position.x, actor.z - runMarker.position.z) < 3.2;
    if (!run.on && !jam.on && inRing && !ringLatch) startRun();
    ringLatch = inRing;
    if (run.on) {
      run.time -= dt;
      const s = run.stops[run.i];
      $('timerT').textContent = clock(run.time);
      $('timerS').textContent = `$${run.cash} · ${Math.round(Math.hypot(s.x - actor.x, s.z - actor.z))} M`;
      ($('fresh').firstElementChild as HTMLElement).style.width = run.fresh + '%';
      if (Math.hypot(s.x - actor.x, s.z - actor.z) < 4.5 && (mode !== 'car' || Math.abs(cur.v) < 5)) deliver();
      else if (run.time <= 0) endRun(false);
    }
    // Skate Jam
    const inJam = !REAL && Math.hypot(actor.x - JAM_SPOT.x, actor.z - JAM_SPOT.z) < 3 && mode !== 'car';
    if (!jam.on && !run.on && !parks.on && inJam && !jamLatch) startJam();
    jamLatch = inJam;
    if (jam.on) {
      jam.time -= dt;
      $('timerT').textContent = clock(jam.time);
      $('timerS').textContent = `SCORE ${jam.score.toLocaleString()}`;
      if (jam.time <= 0) endJam();
    }
    parks.step(dt, now);

    // Vinyl Records and the rest of the exploration layer
    explore?.step(dt);

    // Pothole: trots after Mane when he's close, otherwise naps by the Pit
    {
      const dx = P.x - D.x, dz = P.z - D.z, d = Math.hypot(dx, dz);
      let sp = 0;
      D.wet = Math.max(0, D.wet - dt);
      if (D.wet > 0) { dog.body.rotation.z = Math.sin(D.wet * 40) * 0.25; }
      else {
        dog.body.rotation.z = 0;
        if (mode !== 'car' && d < 16 && d > 2.2) { sp = Math.min(7, d * 1.4); D.yaw = Math.atan2(dx, dz); }
        else if (d >= 16 && Math.hypot(366 - D.x, 142 - D.z) > 1) { sp = 3; D.yaw = Math.atan2(366 - D.x, 142 - D.z); }
      }
      D.x += Math.sin(D.yaw) * sp * dt; D.z += Math.cos(D.yaw) * sp * dt;
      C.resolve(D, 0.4);
      D.phase += sp * dt * 3;
      animateWalk(dog, D.phase, Math.min(1, sp / 3), 0.04);
      dog.root.position.set(D.x, heightAt(D.x, D.z), D.z); dog.root.rotation.y = D.yaw;
      if (mode === 'foot' && d < 5 && now > D.barkAt) { D.barkAt = now + 9000 + Math.random() * 6000; Sound.sfx('bark', 0.35); }
    }

    // traffic and people
    const threat = mode === 'car' ? { x: cur.x, z: cur.z, vx: Math.sin(cur.yaw) * cur.v, vz: Math.cos(cur.yaw) * cur.v } : mode === 'board' ? { x: sk.x, z: sk.z, vx: Math.sin(sk.yaw) * sk.v, vz: Math.cos(sk.yaw) * sk.v } : null;
    const others = vehicles.map((v) => ({ x: v.x, z: v.z, r: v === cur && mode === 'car' ? 1.2 : -0.5 }));
    // Mane on foot is fair game: traffic doesn't stop for him (carHitsMane), only once he's down in the road
    if (mode === 'board' || (mode === 'foot' && downT > 0)) others.push({ x: P.x, z: P.z, r: 0.5 });
    for (const u of heat.units) others.push({ x: u.x, z: u.z, r: 1 });
    updateSpills(dt);
    wetLook.update(dt);
    if (realTraffic) { realTraffic.fx = mode === 'car' ? cur.x : mode === 'board' ? sk.x : P.x; realTraffic.fz = mode === 'car' ? cur.z : mode === 'board' ? sk.z : P.z; }
    control?.update(dt);
    if (realTraffic) {
      // people walk around the cars that aren't traffic: yours (unless you're driving it at them), the parked ones, the police
      realTraffic.solids.length = 0;
      // (the trolley always counts, even with Mane riding it: it drives itself and nobody walks through it)
      for (const v of vehicles) if (v.model.root.visible && (v === trolley || v.model.root.userData.selfDriven || !(v === cur && mode === 'car' && Math.abs(v.v) > 2))) { const [hl, hw] = footprint(v.model); realTraffic.solids.push({ x: v.x, z: v.z, yaw: v.yaw, hl, hw }); }
      for (const u of heat.units) if (Math.abs(u.v) < 2) { const [hl, hw] = footprint(u.model); realTraffic.solids.push({ x: u.x, z: u.z, yaw: u.yaw, hl, hw }); }
      // a train at a crossing: the street waits (one up on a bridge overhead doesn't count)
      if (trains) for (const c of trains.cars) if (c.low) realTraffic.solids.push({ x: c.x, z: c.z, yaw: c.yaw, hl: c.len / 2 + 0.6, hw: c.w / 2 });
    }
    traffic.update(dt, others,
      (c: Car) => { if (Math.hypot(c.x - P.x, c.z - P.z) < 30) { Sound.sfx(c.aether ? 'recalc' : 'horn', 0.25, c.aether ? 1.3 : 1); say(c.aether ? 'AETHERCAR' : 'DRIVER', c.aether ? 'RECALCULATING...' : 'MOVE, MANE!', () => new THREE.Vector3(c.x, 2.4, c.z), 1800); } },
      (p) => { if (Math.random() < 0.6) say('', DODGE[Math.floor(Math.random() * DODGE.length)], () => new THREE.Vector3(p.x, 2.4, p.z), 1400); }, threat,
      // the police units are sirens too: traffic pulls over for them the same as for the engine and the medics, so they
      // don't drive the middle of the street straight through cars in both lanes
      [...services.sirens, ...heat.units.filter((u) => !u.parked && !u.leave && Math.abs(u.v) > 3).map((u) => ({ x: u.x, z: u.z, yaw: u.yaw })), ...(mode === 'car' && cur.sirenOn ? [{ x: cur.x, z: cur.z, yaw: cur.yaw }] : [])]);
    // the light bar on any ride with its sirens on (Mane's, or one he left running) flashes; off, it goes dark
    for (const v of vehicles) if (v.sirenOn && v.lights) flash(v.lights, true, now);
    carHits(now);
    carHitsMane(now);
    streetStep(dt, now);
    world.animate(now / 1000);
    // the I-40 bridge's traffic rolls on, and stops short for you if you're in its lane
    if (world.bridgeTraffic) {
      const o = mode === 'car' ? cur.model.root : mane.root, wx = mode === 'car' ? cur.x : P.x, wz = mode === 'car' ? cur.z : P.z;
      const wy = ((o.userData.standY as number | undefined) ?? 0) + (mode === 'car' ? cur.y : P.y);
      const parked: { x: number; z: number; y: number; yaw: number; hl: number; hw: number }[] = [];
      for (const v of vehicles) if (v.model.root.visible && !(mode === 'car' && v === cur) && nearBridge(v.x, v.z)) { const [hl, hw] = footprint(v.model); parked.push({ x: v.x, z: v.z, y: (v.model.root.userData.standY as number) + v.y, yaw: v.yaw, hl, hw }); }
      world.bridgeTraffic.step(dt, { x: wx, z: wz, y: wy, stop: mode !== 'foot' || downT > 0 }, parked);
      if (mode === 'foot' && downT <= 0 && nearBridge(P.x, P.z)) { const h = world.bridgeTraffic.strike(P.x, P.z, 0.45, wy); if (h) runOver(h.vx, h.vz, h.sp, now); }
    }
    crews.update(dt, crewState());
    potholes.update(dt, mode === 'car' && !cur.dead ? cur : null);

    // water in the air
    waterStop.x = mode === 'car' ? cur.x : P.x; waterStop.z = mode === 'car' ? cur.z : P.z; waterStop.y = mode === 'car' ? cur.y : P.y + (swimming ? 0.7 : 0);
    waterStop.r = mode === 'car' ? Math.max(1.1, cur.model.width * 0.6) : 0.5; waterStop.h = mode === 'car' ? 2 : 1.5;
    water.update(dt, C, wetHit, waterStop);
    litterStep(dt); geyserStep(dt); barkStep(dt); wetStep(dt); tireStep(dt); outColdStep(dt); sipStep(dt);

    // smoke
    for (const s of smoke) {
      s.userData.t = (s.userData.t + dt * 0.12) % 1;
      const u = s.userData.t;
      s.position.set(world.smoke.x + Math.sin(u * 7 + now / 900) * u * 2, world.smoke.y + u * 12, world.smoke.z - u * 4);
      s.scale.setScalar(1 + u * 5);
      (s.material as THREE.SpriteMaterial).opacity = 0.45 * (1 - u);
    }

    // zone card, prompt, buttons
    showZone(zoneHere(actor.x, actor.z) as Zone);
    $('prompt').style.display = prompt && !(isTouch && mode === 'car') ? 'block' : 'none';
    $('prompt').textContent = (isTouch ? '' : 'E · ') + prompt;
    // in a ride the buttons say what they do there: the stick reads DRIVE / REVERSE, Action is EXIT, Jump the handbrake
    const boat = mode === 'car' && isBoat(cur.model.style.kind);
    document.body.classList.toggle('driving', mode === 'car');
    const ride = boat ? 'boat' : mode === 'car' && isHeli(cur) ? 'heli' : 'car';
    if (mode === 'car' && $('stick').dataset.boat !== ride) { $('stick').dataset.boat = ride; $('stick').querySelector('.up')!.textContent = ride === 'boat' ? '▲ AHEAD' : ride === 'heli' ? '▲ TILT AHEAD' : '▲ DRIVE'; $('stick').querySelector('.dn')!.textContent = ride === 'boat' ? 'ASTERN ▼' : ride === 'heli' ? 'BACK ▼' : 'REVERSE ▼'; }
    $('bAction').textContent = prompt ? (prompt.startsWith('ASK') ? 'RIDE' : prompt.startsWith('HAIL') ? 'HAIL' : prompt.split(' ').slice(0, 2).join(' ')) : mode === 'car' ? 'EXIT' : 'TALK';
    $('bJump').textContent = ride === 'heli' ? 'CLIMB' : mode === 'car' ? 'HAND BRAKE' : mode === 'board' ? 'OLLIE' : 'JUMP';
    $('bSprint').textContent = ride === 'heli' ? 'DESCEND' : mode === 'car' ? (cur.lights ? 'SIREN' : 'HORN') : 'RUN';
    $('bRadio').style.display = $('bRadioPrev').style.display = mode === 'car' ? 'flex' : 'none';
    $('bJob').style.display = mode === 'car' && (jobs.on || jobs.kindFor(cur) !== '') ? 'flex' : 'none';
    $('bJob').textContent = jobs.on ? 'QUIT' : 'JOB';
    $('bLookL').style.display = $('bLookR').style.display = mode === 'car' && isTouch && !isTwo(cur.model.style.kind) ? 'flex' : 'none';
    const low = mode === 'car' && !!cur.hy;
    $('bSwap').style.display = mode === 'car' && !low ? 'none' : 'flex';
    $('bSwap').textContent = mode === 'board' ? 'GRAB' : low ? 'BACK' : 'SWAP';
    $('bFire').style.display = 'flex';
    const aimable = mode === 'foot' && wpn >= 0 && BLASTERS[wpn].kind !== 'slugger';
    $('bAim').style.display = aimable ? 'flex' : 'none'; $('bAim').classList.toggle('on', aimMode);
    $('bShoulder').style.display = aimMode ? 'flex' : 'none';
    $('bFire').textContent = mode === 'board' ? 'FLIP' : mode === 'car' ? (cur.cannon ? 'HOSE' : low ? 'FRONT' : 'SPRAY') : wpn < 0 ? 'PUNCH' : BLASTERS[wpn].kind === 'slugger' ? 'SWING' : BLASTERS[wpn].role === 'THROWN' || BLASTERS[wpn].kind === 'charge' ? 'THROW' : 'FIRE';
    $('bBoard').style.display = mode === 'car' ? 'none' : 'flex';
    $('bBoard').textContent = mode === 'board' ? 'WALK' : 'BOARD';
    $('wIcon').style.opacity = mode === 'foot' ? '1' : '0.5';
    if (mode === 'car' && !isHeli(cur) && Input.isDown('sprint')) { Input.release('sprint'); Input.press('horn'); }
    runMarker.rotation.y += dt; dropBeam.rotation.y -= dt; jamMarker.rotation.y += dt;

    camera_(dt);
    shake = Math.max(0, shake - dt * 2);
  }

  const clock = (t: number) => `${Math.floor(Math.max(0, t) / 60)}:${String(Math.floor(Math.max(0, t) % 60)).padStart(2, '0')}`;


  // ---------- the Splashgates: swirling water portals on the sidewalk in eight neighborhoods (explore/splashgates.ts).
  // Get close and it's discovered; step in (on foot or in a car) and the destination menu lists every gate found.
  // Sealed during MAYHEM, a bust or DEHYDRATED, and for GATE_COOL seconds after a trip
  type Gate = { id: string; name: string; i: number; x: number; z: number; rx: number; rz: number; yaw: number; g: THREE.Group; swirl: THREE.ShaderMaterial; lb: THREE.Sprite };
  const gates: Gate[] = [];
  let gateArmed = true, gateT = 0, gateCool = 0, gateSaid = 0;
  if (REAL && realTraffic) {
    const swirlSrc = {
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `uniform float uT; varying vec2 vUv;
        void main(){ vec2 p = vUv * 2.0 - 1.0; float r = length(p); if (r > 1.0) discard;
          float a = atan(p.y, p.x) + uT * 1.6 + r * 5.0;
          float w = 0.5 + 0.5 * sin(a * 4.0 - uT * 3.0 + r * 8.0);
          vec3 c = mix(vec3(0.05, 0.35, 0.75), vec3(0.55, 0.95, 1.0), w * (1.0 - r * 0.5));
          float al = (0.55 + 0.4 * w) * (1.0 - smoothstep(0.75, 1.0, r)) + (1.0 - smoothstep(0.0, 0.35, r)) * 0.4;
          gl_FragColor = vec4(c * (1.2 - r * 0.4), al); }`,
    };
    const label = (txt: string) => {
      const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d')!;
      g.fillStyle = 'rgba(8,30,60,0.78)'; g.beginPath(); g.roundRect(8, 16, 496, 96, 24); g.fill();
      g.strokeStyle = '#7fe6ff'; g.lineWidth = 6; g.stroke();
      g.fillStyle = '#e8fbff'; g.font = 'bold 44px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, 256, 66, 460);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false })); sp.scale.set(5, 1.25, 1); return sp;
    };
    const ringMat = new THREE.MeshBasicMaterial({ color: '#7fe6ff', toneMapped: false });
    const padMat = new THREE.MeshBasicMaterial({ color: '#3ab8ff', transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    GATE_SITES.forEach((site, i) => {
      const c = realTraffic.curbAt(site.x, site.z);
      const at = c && Math.hypot(c.x - site.x, c.z - site.z) < 40 ? c : { x: site.x, z: site.z, rx: site.x, rz: site.z, yaw: 0 };
      const g = new THREE.Group(); g.position.set(at.x, 0, at.z);
      const swirl = new THREE.ShaderMaterial({ ...swirlSrc, uniforms: { uT: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending });
      const face = new THREE.Group(); face.position.y = 2.4; g.add(face);
      face.add(new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.18, 10, 40), ringMat));
      face.add(new THREE.Mesh(new THREE.CircleGeometry(2.0, 40), swirl));
      const pad = new THREE.Mesh(new THREE.RingGeometry(1.4, 2.6, 40), padMat); pad.rotation.x = -Math.PI / 2; pad.position.y = 0.06; g.add(pad);
      const lb = label(`SPLASHGATE · ${site.name}`); lb.position.y = 5.4; g.add(lb);
      g.userData.face = face; scene.add(g);
      gates.push({ id: site.id, name: site.name, i, x: at.x, z: at.z, rx: at.rx, rz: at.rz, yaw: at.yaw, g, swirl, lb });
    });
  }
  const gateFound = () => gates.filter((g) => explore?.gateKnown(g.id));
  function gateStep(dt: number) {
    if (!gates.length) return;
    gateT += dt; gateCool -= dt;
    const ax = mode === 'car' ? cur.x : P.x, az = mode === 'car' ? cur.z : P.z;
    let near = Infinity;
    for (const gt of gates) {
      const d = Math.hypot(ax - gt.x, az - gt.z); near = Math.min(near, d);
      if (d > 260) continue; // too far to see: skip the swirl
      gt.swirl.uniforms.uT.value = gateT;
      const face = gt.g.userData.face as THREE.Group;
      face.rotation.y = Math.atan2(camera.position.x - gt.x, camera.position.z - gt.z);
      face.position.y = 2.4 + Math.sin(gateT * 2) * 0.08;
      if (d < GATE_FIND_R && explore && !explore.gateKnown(gt.id)) explore.gateFound(gt.id);
      if (!gateArmed || mode === 'board' || d > (mode === 'car' ? 3.6 : 1.9)) continue;
      gateArmed = false;
      const sealed = explore?.mayhemOn ? 'SEALED WHILE MAYHEM IS ON' : bust.on || dry.on ? 'NOT NOW' : gateCool > 0 ? `RECHARGING · ${Math.ceil(gateCool)}s` : '';
      const dests = gateFound().filter((q) => q !== gt);
      if (sealed || !dests.length) { if (gateT > gateSaid) { gateSaid = gateT + 3; toast(`SPLASHGATE · ${gt.name}`, sealed || 'FIND ANOTHER SPLASHGATE TO TRAVEL', 1800); } return; }
      if (mode === 'car') cur.v = 0;
      const hot = heat.level > 0 || heat.units.length > 0;
      explore!.openGates(gt.i, { x: ax, z: az }, hot, (to) => { closeMenu(); gateTravel(gt, gates[to]); });
      return;
    }
    if (!gateArmed && near > 7) gateArmed = true;
  }
  // through the water: out the far side, on foot a few steps down the sidewalk, in a car in the street headed down it
  function gateTravel(from: Gate, dest: Gate) {
    if (explore?.mayhemOn || bust.on || dry.on) return;
    const ax = mode === 'car' ? cur.x : P.x, az = mode === 'car' ? cur.z : P.z;
    const ox = Math.sin(dest.yaw), oz = Math.cos(dest.yaw);
    let nx: number, nz: number;
    if (mode === 'car') { nx = dest.rx + ox * 8; nz = dest.rz + oz * 8; cur.yaw = dest.yaw; cur.lat = 0; cur.v = Math.min(cur.v, 6); }
    else { nx = dest.x + ox * 4; nz = dest.z + oz * 4; P.yaw = dest.yaw; }
    const dx = nx - ax, dz = nz - az;
    if (mode === 'car') { cur.x = nx; cur.z = nz; } else { P.x = nx; P.z = nz; P.y = groundAt(nx, nz); C.resolve(P, 0.42); }
    camPos.x += dx; camPos.z += dz;
    gateArmed = false; gateCool = GATE_COOL;
    shake = Math.max(shake, 0.25);
    Sound.sfx('splash', 0.7, 1.3); Sound.sfx('ding', 0.4, 1.5);
    // the water washes it all off: every wanted star and every club that was mad at you (never a MAYHEM run: sealed)
    const hot = heat.level > 0 || heat.units.length > 0, beef = [...crews.beef.values()].some((t) => t > performance.now());
    heat.clear(); crews.clear();
    toast('SPLASHGATE', `${from.name} → ${dest.name}${hot || beef ? ' · WASHED CLEAN: NO STARS, NO BEEF' : ''}`, hot || beef ? 2600 : 1800);
  }
  // ---------- where you come to (real map): hospitals and police stations, by their real names
  type Place = { name: string; x: number; z: number };
  const HOSPITALS: Place[] = [{ name: 'LE BONHEUR', x: -2883, z: -1628 }, { name: 'METHODIST MIDTOWN', x: -121, z: -538 }, { name: 'CHRIST COMMUNITY ON BROAD', x: 3131, z: -1882 }];
  const PRECINCTS: Place[] = [{ name: '201 POPLAR', x: -4290, z: -2066 }, { name: 'CRUMP STATION', x: -2718, z: -147 }, { name: 'TILLMAN STATION', x: 3567, z: -1550 }, { name: 'THE ENTERTAINMENT DISTRICT UNIT', x: -4541, z: -1056 }];
  const nearestOf = (list: Place[], x: number, z: number) => list.reduce((a, q) => (Math.hypot(q.x - x, q.z - z) < Math.hypot(a.x - x, a.z - z) ? q : a));
  const DAZED = ['MY EYES! I CAN\'T SEE!', 'OK OK, TIMEOUT!', 'THAT\'S COLD!', 'IN MY EARS, MANE?!', 'OFFICER DOWN! ...WET!', 'I SLIPPED! I SLIPPED!'];
  // ---------- hydration (health), ice (armor), cash, the clock
  let hyd = 100, ice = 0, gameMin = 10 * 60, lowWarned = false;
  function hurt(n: number) { const a = Math.min(ice, n); ice -= a; hyd = Math.max(0, hyd - (n - a)); }
  function thirsty() {
    const lost = Math.min(save.cash, 20); save.cash -= lost; writeSave(save);
    if (mode === 'car') exitCar(); if (mode === 'board') boardOff();
    if (run.on) endRun(false); if (jam.on) endJam(); parks.end();
    // wake up at the nearest hospital, or at Uncle T's (the safehouse) when that's closer
    const home = { name: 'UNCLE T', x: world.playerSpawn.x, z: world.playerSpawn.z };
    const hs = REAL ? nearestOf([...HOSPITALS, home], P.x, P.z) : home;
    if (hs !== home && realTraffic) { const p = realTraffic.sidewalkAt(hs.x, hs.z); P.x = p.x; P.z = p.z; P.yaw = 0; }
    else { P.x = world.playerSpawn.x; P.z = world.playerSpawn.z; P.yaw = world.playerSpawn.yaw; }
    P.y = 0; C.resolve(P, 0.42);
    // a clean slate: every wanted star and every crew that was after you is gone
    hyd = 100; ice = 0; lowWarned = false; crews.clear(); heat.clear(); heatShown = -1; heatHud(performance.now());
    if (hs !== home) {
      toast('DEHYDRATED', `THE NURSES AT ${hs.name} HOOKED YOU UP WITH FLUIDS${lost ? ` · -$${lost}` : ''}`, 3500);
      say('NURSE', 'Drink some water, baby! It\'s hot out there.', () => new THREE.Vector3(P.x + 1, 2.4, P.z), 3500);
    } else {
      toast('DEHYDRATED', `UNCLE T SAT YOU DOWN WITH A COLD ONE${lost ? ` · -$${lost}` : ''}`, 3500);
      say('UNCLE T', 'Drink some water, nephew! It\'s hot out there.', () => headPos(uncleT.root, 2.4), 3500);
    }
  }
  // ---------- day, night and weather: one real second is one minute on the clock
  type Weather = 'clear' | 'cloudy' | 'rain';
  let weather: Weather = 'clear', weatherT = 150 + Math.random() * 120, rainK = 0, cloudK = 0, wet = 0, nightK = 0, lookKey = '', vistaK = 0, farK = 0, airK = 0;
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
  const rain = new THREE.LineSegments(rainGeo, rainMat); rain.frustumCulled = false; rain.visible = false; scene.add(rain);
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
  scene.add(headlight, headlight.target); // always in the scene (adding lights later makes every material rebuild)
  // the sunset sky: a glow low on the horizon toward the sun, warm orange to pink, over the sky picture at dusk
  const duskSky = new THREE.Mesh(new THREE.SphereGeometry(FOG + 20, 24, 12), new THREE.ShaderMaterial({
    uniforms: { k: { value: 0 }, sun: { value: new THREE.Vector3(1, 0, 0) } },
    vertexShader: 'varying vec3 vd; void main(){ vd = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float k; uniform vec3 sun; varying vec3 vd; void main(){ float up = clamp(vd.y, -0.1, 1.0); float toward = max(0.0, dot(normalize(vec3(vd.x, 0.0, vd.z)), normalize(vec3(sun.x, 0.0, sun.z)))); float band = exp(-max(up, 0.0) * 3.5); vec3 c = mix(vec3(0.62, 0.36, 0.55), vec3(1.0, 0.52, 0.22), pow(max(toward, 0.0), 2.0)); c = mix(c, vec3(1.0, 0.78, 0.45), pow(max(toward, 0.0), 12.0) * band); gl_FragColor = vec4(c, k * band * (0.45 + 0.55 * toward)); }',
    transparent: true, depthWrite: false, side: THREE.BackSide, fog: false,
  }));
  duskSky.frustumCulled = false; duskSky.renderOrder = -1; scene.add(duskSky);
  // the 2027 look's sky show (sunset.ts): the sun on its real arc, setting over the river, the sunset painted over the
  // photo, tonight's real moon and the stars. It replaces the dusk glow above; ?oldlook keeps that and the fixed sun
  const show = NEW_LOOK ? makeSkyShow(FOG + 20, lowSpec) : null;
  const sunV = new THREE.Vector3(), moonV = new THREE.Vector3(), lightDir = SUN_DIR.clone(), tmpV = new THREE.Vector3();
  let clockRate = 1;
  if (show) { SKY.photo.value = A.sky; SKY.photoSun.value.copy(SUN_DIR); scene.add(show.group); liftSkip.add(show.group); duskSky.visible = false; }
  // the 2027 look: the gray sky rolls in over the blue one, the city glows on the haze at night, and a soft sky-and-
  // bounce fill keeps the shade side of a street readable (blue moonlight from above, warm bounce off the street from below)
  const wsky = A.look ? makeWeatherSky(FOG + 30, A.look.overcast) : null;
  if (wsky) scene.add(wsky.dome);
  const fill = new THREE.HemisphereLight('#9fb8e8', '#6a4a30', 0);
  if (NEW_LOOK) scene.add(fill);
  // the sky show each frame: where the sun and moon are, how much sunset, stars and moon there are, and where the light
  // comes from (the sun down to a few degrees up, then the moon when it's up, else a high night light as before)
  function showStep(h: number) {
    if (!show) return;
    sunDir(h, sunV); SKY.sun.value.copy(sunV);
    const e = sunV.y, phase = moonPhase();
    moonDir(h, phase, moonV); SKY.moon.value.copy(moonV);
    const cloud = Math.min(1, cloudK * 0.6 + rainK * 0.4);
    SKY.show.value = smooth(0.32, 0.05, e) * smooth(-0.3, -0.07, e);
    SKY.haze.value.copy((scene.fog as THREE.Fog).color);
    SKY.time.value = performance.now() / 1000;
    const clear = 1 - Math.min(1, cloudK * 1.1 + rainK);
    SKY.moonK.value = nightK * moonLit(phase) * clear;
    show.set({ cloud, stars: smooth(-0.07, -0.22, e) * clear, moonA: (0.3 + 0.7 * nightK) * clear, phase, camera, px: renderer.getPixelRatio() });
    // the light: the real sun, held a few degrees up so the long evening shadows stay on the map
    tmpV.copy(sunV); tmpV.y = Math.max(tmpV.y, 0.07); tmpV.normalize();
    lightDir.copy(moonV); lightDir.y = Math.max(lightDir.y, 0.4); lightDir.normalize();
    lightDir.lerp(SUN_DIR, 1 - smooth(-0.05, 0.2, moonV.y)).normalize();
    lightDir.lerp(tmpV, day01(e)).normalize();
    // golden hour and twilight run at half speed, so the sunset over the river lasts about three minutes
    clockRate = Math.abs(e) < 0.12 ? 0.5 : 1;
  }
  const day01 = (e: number) => smooth(-0.12, 0.02, e);
  function pickWeather() {
    const r = Math.random();
    weather = r < 0.6 ? 'clear' : r < 0.8 ? 'cloudy' : 'rain';
    weatherT = 120 + Math.random() * 200;
    if (weather === 'rain') toast('RAIN ROLLING IN', 'SLICK STREETS. EASY ON THE TURNS.', 1800);
  }
  function skyStep(dt: number) {
    weatherT -= dt; if (weatherT <= 0) pickWeather();
    rainK += ((weather === 'rain' ? 1 : 0) - rainK) * Math.min(1, dt * 0.15);
    cloudK += ((weather === 'clear' ? 0 : 1) - cloudK) * Math.min(1, dt * 0.1);
    wet = Math.max(0, Math.min(1, wet + (rainK > 0.4 ? dt / 40 : -dt / 200)));
    const h = gameMin / 60;
    // Memphis in summer: light by 6, dark after 8:30
    const day = smooth(5.3, 7, h) * (1 - smooth(19.3, 20.8, h));
    const dusk = Math.max(0, 1 - Math.abs(h - 6.4) / 1.1) + Math.max(0, 1 - Math.abs(h - 19.8) / 1.2);
    nightK = 1 - day;
    const gloom = cloudK * 0.55 + rainK * 0.2;
    sun.intensity = (NEW_LOOK ? 2.9 * (1 - rainK * 0.55) : 3.1) * day * (1 - gloom) + (NEW_LOOK ? 0.4 : 0.55) * nightK;
    duskSky.position.copy(camera.position);
    if (wsky) { wsky.dome.position.copy(camera.position); wsky.dome.scale.setScalar((camera.far * 0.97) / (FOG + 30)); }
    (duskSky.material as THREE.ShaderMaterial).uniforms.k.value = show ? 0 : Math.min(1, dusk) * (1 - gloom);
    (duskSky.material as THREE.ShaderMaterial).uniforms.sun.value.copy(sun.position).sub(sun.target.position);
    sun.color.copy(C_MOON).lerp(C_SUN, day).lerp(C_DUSK, Math.min(1, dusk) * 0.65 * day + Math.min(1, dusk) * 0.3 * nightK);
    scene.environmentIntensity = NEW_LOOK ? (0.78 * day + 0.16 * nightK) * (1 - gloom * 0.15) : 0.5 * (0.22 + 0.78 * day) * (1 - gloom * 0.3);
    scene.backgroundIntensity = 1.05 * (0.05 + 0.95 * day) * (1 - gloom * 0.5);
    if (NEW_LOOK) {
      fill.intensity = 0.25 * day * (1 + gloom) + 0.55 * nightK;
      fill.color.set(day > 0.5 ? '#b8ccf0' : '#7f96d0');
      fill.groundColor.set(nightK > 0.5 ? '#6e5a46' : '#7a6a50');
      wsky?.set({ cloud: Math.min(1, cloudK * 0.75 + rainK * 0.3), bright: (0.06 + 0.94 * day) * (1 - rainK * 0.35), glow: nightK * (0.38 + rainK * 0.25) });
      if (grade) {
        const u = grade.uniforms;
        u.contrast.value = 0.1 + day * 0.04 - rainK * 0.04; u.vibrance.value = 0.22 * (1 - rainK * 0.5) + nightK * 0.1;
        u.warm.value = 0.035 * day * (1 - gloom) + 0.02 * nightK; u.cool.value = 0.025 + nightK * 0.03 + rainK * 0.02;
      }
    }
    const fog = scene.fog as THREE.Fog;
    tmpC.copy(NEW_LOOK ? F_NIGHT2 : F_NIGHT).lerp(F_DAY, day).lerp(F_DUSK, Math.min(1, dusk) * 0.75 * day);
    tmpC.lerp(F_RAIN.clone().multiplyScalar(0.2 + 0.8 * day), rainK * 0.7);
    fog.color.copy(tmpC);
    fog.far = FOG * (1 - rainK * 0.45); fog.near = FOG * 0.3 * (1 - rainK * 0.6);
    // up in the Skymane the haze pulls back some: as far as the city is built around you (real.ts streams that ring)
    airK += (Math.max(0, Math.min(1, (heliAlt() - 20) / 40)) - airK) * Math.min(1, dt * 0.7);
    if (airK > 0.01) { const AF = (lowSpec ? 330 : 640) * (1 - rainK * 0.45); fog.far += (AF - fog.far) * airK; fog.near += (AF * 0.35 - fog.near) * airK; }
    if (show) showStep(h);
    // up on the I-40 bridge the haze pulls back: the Pyramid, the skyline and Arkansas across the river
    if (REAL && world.setVista) {
      const vo = mode === 'car' ? cur.model.root : mane.root, vx = mode === 'car' ? cur.x : P.x, vz = mode === 'car' ? cur.z : P.z;
      const on = bridgeOpen(vx, vz) && liftOf(vo, vx, vz) > 4 ? 1 : 0;
      vistaK += (on - vistaK) * Math.min(1, dt * 0.8);
      if (vistaK > 0.01) {
        const VF = (lowSpec ? 1800 : 2600) * (1 - rainK * 0.5);
        fog.far += (VF - fog.far) * vistaK; fog.near += (VF * 0.25 - fog.near) * vistaK;
      }
      // downtown the Pyramid and the bridge show through the haze (farview.ts): their own fog reaches far out and the
      // far plane follows to take them in; the rest of the city keeps the scene's fog
      const vk = Math.max(viewK(vx, vz), vistaK);
      farK += (vk - farK) * Math.min(1, dt * 0.8);
      const LF = VIEW_FAR(lowSpec) * (1 - rainK * 0.5);
      LM_FOG.near.value = fog.near + (Math.max(fog.near, FOG * 0.6) - fog.near) * farK;
      LM_FOG.far.value = Math.max(fog.far, fog.far + (LF - fog.far) * farK);
      LM_FOG.near.value = Math.min(LM_FOG.near.value, LM_FOG.far.value * 0.8); // smoothstep needs near < far (a NaN goes black under bloom)
      let cf = Math.max(FOG + 60, fog.far + 100);
      if (farK > 0.01) cf = Math.max(cf, Math.min(LM_FOG.far.value, viewReach(camera.position.x, camera.position.z)));
      if (Math.abs(camera.far - cf) > 20) { camera.far = cf; camera.updateProjectionMatrix(); }
      world.setVista(vistaK);
    }
    // lamps, windows and wet streets (only when they change enough to matter)
    const key = `${Math.round(nightK * 40)}|${Math.round(wet * 20)}|${nightK > 0.2 ? Math.floor(performance.now() / 3000) : 0}`; // after dark, every 3 s so new cars get their lights
    if (key !== lookKey) {
      lookKey = key; world.setLook(nightK, wet);
      const hi = 0.6 + nightK * 3;
      const cars = [...vehicles.map((v) => v.model), ...traffic.cars.map((c) => c.model)];
      for (const m of cars) {
        for (const f of m.front) ((f as THREE.Mesh).material as THREE.MeshStandardMaterial).emissiveIntensity = hi;
        m.brake.emissiveIntensity = 0.6 + nightK * 2.4;
        if (nightK > 0.2) beamFor(m);
      }
      beamMat.opacity = Math.max(0, nightK - 0.2) * 0.55;
      // the city's lights bloom more after dark: neon, windows, lamps and headlights
      if (bloom) { bloom.strength = 0.22 + nightK * 0.38; bloom.threshold = 0.92 - nightK * 0.12; }
    }
    // headlight on the car you're in
    const lit = mode === 'car' && nightK > 0.35;
    headlight.intensity = lit ? 40 * nightK : 0;
    if (lit) {
      const fx = Math.sin(cur.yaw), fz = Math.cos(cur.yaw), f = cur.model.length / 2;
      headlight.position.set(cur.x + fx * f, 0.9, cur.z + fz * f);
      headlight.target.position.set(cur.x + fx * (f + 14), 0, cur.z + fz * (f + 14));
    }
    // rain
    rain.visible = rainK > 0.03;
    if (rain.visible) {
      rainMat.opacity = 0.55 * rainK;
      const cx = camera.position.x, cy = camera.position.y, cz = camera.position.z;
      const n = Math.floor(RAIN_N * Math.min(1, rainK * 1.2));
      for (let i = 0; i < RAIN_N; i++) {
        const sd = rainSeed[i];
        sd[1] -= dt * 26; if (sd[1] < -4) { sd[1] += 26; sd[0] = Math.random() * 50 - 25; sd[2] = Math.random() * 50 - 25; }
        const k = i * 6, on = i < n;
        const x = cx + sd[0], y = on ? cy + sd[1] - 6 : -100, z = cz + sd[2];
        rainPos[k] = x; rainPos[k + 1] = y; rainPos[k + 2] = z; rainPos[k + 3] = x + 0.08; rainPos[k + 4] = y + 0.9; rainPos[k + 5] = z + 0.05;
      }
      rainGeo.attributes.position.needsUpdate = true;
    }
    Sound.rain(paused ? 0 : rainK);
  }
  // who's out: everybody at rush hour, fewer at night (except the Square and Cooper-Young), fewer in the rain
  let crowdT = 0;
  function crowdStep(dt: number) {
    crowdT -= dt; if (crowdT > 0) return; crowdT = 1;
    const h = gameMin / 60, late = h >= 23 || h < 5, evening = h >= 20 || h < 6.5;
    traffic.peds.forEach((p, i) => {
      const z = zoneAt(p.x, p.z), nightlife = z === 'OVERTON SQUARE' || z === 'COOPER-YOUNG';
      let on = true;
      if (late) on = i % 4 === 0 || (nightlife && i % 2 === 0);
      else if (evening) on = i % 3 !== 0 || nightlife;
      if (rainK > 0.5 && i % 2 === 1) on = false;
      p.rig.root.visible = on;
    });
  }
  const WEATHER_ICON: Record<Weather, string> = { clear: '☀', cloudy: '☁', rain: '☂' };

  let hudKey = '';
  function hud() {
    if (hyd < 25 && !lowWarned && !dry.on) { lowWarned = true; toast('THIRSTY!', 'GRAB A MEMPHYS CAN OR HIT A MEMPHYS MACHINE', 2200); }
    if (hyd > 40) lowWarned = false;
    const hh = Math.floor(gameMin / 60), mm = Math.floor(gameMin % 60);
    const icon = nightK > 0.6 && weather !== 'rain' ? '\u263E' : WEATHER_ICON[weather];
    const key = `${hh}:${mm}|${icon}|${Math.ceil(hyd)}|${Math.ceil(ice)}|${save.cash}|${wpn >= 0 ? ammo[wpn] : -1}`;
    if (key === hudKey) return; hudKey = key;
    $('clock').innerHTML = `<small>${icon}</small> ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
    ($('hyd').firstElementChild as HTMLElement).style.width = hyd + '%';
    $('hyd').style.opacity = hyd < 25 && Math.floor(performance.now() / 300) % 2 ? '0.4' : '1';
    ($('ice').firstElementChild as HTMLElement).style.width = ice + '%';
    $('ice').style.visibility = ice > 0 ? 'visible' : 'hidden';
    $('cash').innerHTML = `<small>$</small>${String(save.cash).padStart(6, '0')}`;
    $('wAmmo').textContent = wpn >= 0 ? ammoText(wpn) : '';
  }

  // ---------- pickups: MEMPHYS Water cans (ammo), blasters out in the city, freeze cups (ice), MEMPHYS machines (buy)
  type Pick = { kind: 'ammo' | 'blaster' | 'ice' | 'stand' | 'mane' | 'fit'; t?: AmmoType; b?: number; free?: boolean; shop?: string; amt?: number; name?: string; x: number; z: number; obj: THREE.Object3D; back: number };
  const picks: Pick[] = [];
  const STAND_COST = 3; // a MEMPHYS machine power-up (Jack, 1 Dec 2026)
  const addPick = (k: Omit<Pick, 'obj' | 'back'>, obj: THREE.Object3D, nudge = true) => {
    const p = { x: k.x, z: k.z }; if (nudge) C.resolve(p, 0.7);
    obj.position.set(p.x, heightAt(p.x, p.z), p.z); scene.add(obj);
    picks.push({ ...k, x: p.x, z: p.z, obj, back: 0 });
  };
  const TYPES: AmmoType[] = ['still', 'case', 'iced'];
  world.hydrants.forEach((h, i) => { if (i % 2 === 0) { const t = TYPES[(i / 2) % 3]; addPick({ kind: 'ammo', t, x: h.x, z: h.z + 1.7 }, makeAmmoCan(t, A.label)); } });
  addPick({ kind: 'ammo', t: 'still', x: 362, z: 151 }, makeAmmoCan('still', A.label));
  addPick({ kind: 'ammo', t: 'case', x: 341, z: 151 }, makeAmmoCan('case', A.label));
  // the blasters you don't start with wait at landmarks
  const BLASTER_SPOTS: [number, number, number][] = realTraffic
    // on the real map they wait at the hero spots and landmarks, on the sidewalk
    ? ([[0, -4975, -1150], [1, -5270, -1236], [2, -4881, -1461], [3, 900, -731], [4, 811, 1144], [5, 1375, 2372], [6, -774, 747], [7, -4815, -1650], [8, -1304, -2440], [9, 2462, -65], [10, -100, -600], [11, -5000, -1500]] as [number, number, number][]).map(([b, x, z]) => { const p = realTraffic.sidewalkAt(x, z); return [b, p.x, p.z] as [number, number, number]; })
    : [[1, 281, 44], [2, -397, 44], [3, -322, -250], [4, -20, 140], [5, -300, -306], [0, 346, 151], [6, 300, 60], [7, -380, 60], [8, -300, -230], [9, 0, 120], [10, 330, 140], [11, -280, -290]];
  for (const [b, x, z] of BLASTER_SPOTS) {
    const g = new THREE.Group();
    const m = makeBlaster(BLASTERS[b].kind); m.scale.setScalar(2.4); m.position.y = 1.2; g.add(m);
    const beam = makeBeam('#5ce1ff'); beam.scale.set(0.35, 0.12, 0.35); g.add(beam);
    addPick({ kind: 'blaster', b, x, z }, g);
  }
  for (const [x, z] of [[372, 151], [-318, -246], [-392.5, 20], [0, 140], [60, 8]] as const) {
    const g = new THREE.Group();
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.15, 0.36, 14), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.6 })); cup.position.y = 0.95; g.add(cup);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.07, 14), new THREE.MeshStandardMaterial({ color: '#e8283c', emissive: '#ff4a5c', emissiveIntensity: 0.35, roughness: 0.25 })); top.position.y = 1.15; g.add(top); // freeze cup: frozen red top
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.035, 4, 20), new THREE.MeshBasicMaterial({ color: '#dff4ff' })); ring.rotation.x = Math.PI / 2; ring.position.y = 0.12; g.add(ring);
    addPick({ kind: 'ice', x, z }, g);
  }
  // MEMPHYS machines: pay to fill every tank and top off your hydration. On the real map they stand outside the
  // MEMPHYS Water retail partners (places.ts), back to the shop, facing the street, with the shop's name over them
  const STANDS: [number, number, number, string?][] = REAL && realData
    ? PARTNERS.flatMap((d) => {
      const s = roadSpot(realData!, d.road, d.at[0], d.at[1]); if (!s) return [];
      const n = sideToward(s, d.toward[0], d.toward[1]), out = s.w / 2 + 1.85;
      return [[s.x + n.nx * out, s.z + n.nz * out, Math.atan2(-n.nx, -n.nz), d.shop] as [number, number, number, string]];
    })
    : [[352, 150.2, Math.PI], [-344, -268.5, Math.PI], [41.5, 52, -Math.PI / 2], [-391.6, 70, Math.PI / 2]];
  // the MEMPHYS fridge-cooler sticker (Jack's art, 1 Dec 2026) on both sides of every machine
  const stickerTex = new THREE.TextureLoader().load(`assets/mound/memphys_cooler_sticker.jpg?v=${__BUILD__}`);
  stickerTex.colorSpace = THREE.SRGBColorSpace; stickerTex.anisotropy = 4;
  const stickerM = new THREE.MeshStandardMaterial({ map: stickerTex, emissive: '#ffffff', emissiveMap: stickerTex, emissiveIntensity: 0.2, roughness: 0.35 });
  // the front: ROYAL BY NATURE / GRAB COLD MEMPHYS HERE with the bill, coin and selection column (Jack's art, 5 Dec 2026;
  // 512x1024 jpg, mipmapped; the face is 473:952 so the box front is 1.04 x 2.1 and nothing stretches)
  const vendTex = new THREE.TextureLoader().load(`assets/mound/memphys_vending_front.jpg?v=${__BUILD__}`);
  vendTex.colorSpace = THREE.SRGBColorSpace; vendTex.anisotropy = 4;
  const vendFrontM = new THREE.MeshStandardMaterial({ map: vendTex, emissive: '#ffffff', emissiveMap: vendTex, emissiveIntensity: 0.25, roughness: 0.3 });
  const vendBlackM = new THREE.MeshStandardMaterial({ color: '#141416', roughness: 0.55, metalness: 0.2 });
  for (const [x, z, yaw, shop] of STANDS) {
    const g = new THREE.Group();
    // shaped to Jack's art: the front is as wide as his vending-machine face (473:952), the sides as deep as his
    // fridge-cooler sticker (2:3) so it fits each side panel whole; the back is plain black
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.04, 2.1, 1.4), [stickerM, stickerM, vendBlackM, vendBlackM, vendFrontM, vendBlackM]);
    body.position.y = 1.05; body.castShadow = true; g.add(body); g.rotation.y = yaw;
    // solid where it's drawn: 1.04 wide, 1.4 deep, turned with the machine
    { const c = Math.cos(yaw), sn = Math.sin(yaw), hw = 0.54, hd = 0.72; C.addPoly([[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].flatMap(([a, b]) => [x + a * c + b * sn, z - a * sn + b * c]), 2.1); }
    addPick({ kind: 'stand', x, z, shop }, g, false);
    if (shop) {
      const t1 = makeTag('MEMPHYS POWER UP', '#9fe0ff'); t1.position.set(x, 3.35, z); scene.add(t1);
      const t2 = makeTag(shop, '#f5c542'); t2.position.set(x, 2.8, z); scene.add(t2);
    }
  }
  function updatePicks(dt: number, now: number) {
    const a = actorPos();
    for (const k of picks) {
      const vis = k.back <= now; k.obj.visible = vis;
      if (!vis || k.kind === 'stand') continue;
      k.obj.rotation.y += dt * 1.8;
      const d = Math.hypot(a.x - k.x, a.z - k.z);
      if (d > (mode === 'car' ? 2.8 : 1.5) || (k.kind === 'blaster' && mode === 'car')) continue;
      if (k.kind === 'ammo') {
        const t = k.t!;
        const fed = carried.filter((i) => BLASTERS[i].ammo === t);
        for (const i of fed) ammo[i] = Math.min(BLASTERS[i].max, ammo[i] + Math.ceil(BLASTERS[i].max * 0.5));
        hyd = Math.min(100, hyd + 10);
        toast(AMMO[t].name, fed.length ? `+WATER FOR ${fed.map((i) => BLASTERS[i].name).join(', ')}` : `NOTHING YOU CARRY TAKES ${AMMO[t].water}. +10 HYDRATION`, 1600);
        Sound.sfx('sip', 0.5); k.back = now + 45000; showWeapon();
      } else if (k.kind === 'mane') {
        maneMode = 10; hyd = 100; toast('MANE MODE', 'A GOLD CAN FROM THE STASH AT HOME: FULL HYDRATION AND 10 SECONDS OF EXTRA SPEED', 1600); Sound.sfx('maneMode', 0.5); k.back = now + 90000;
      } else if (k.kind === 'fit') {
        if (mode === 'car') continue;
        wearFit(); k.back = now + 120000;
      } else if (k.kind === 'ice') {
        ice = Math.max(ice, k.amt ?? 100); toast(k.name ?? 'FREEZE CUP!', `ICE SHIELD${(k.amt ?? 100) < 100 ? ` +${k.amt}` : ''}: CRASHES AND BAILS COST LESS`, 1600); Sound.sfx('hydrate', 0.5); k.back = now + 60000;
      } else if (k.kind === 'blaster') {
        const b = k.b!;
        if (carried.includes(b)) { ammo[b] = BLASTERS[b].max; toast(BLASTERS[b].name, 'TANK TOPPED OFF', 1200); }
        else if (carried.length < CARRY) { carried.push(b); ammo[b] = BLASTERS[b].max; toast(`GOT THE ${BLASTERS[b].name}`, `${BLASTERS[b].role} · ${BLASTERS[b].tip} · ${carried.length} OF ${BLASTERS.length} FOUND`, 2600); }
        else {
          const out = carried.includes(wpn) ? wpn : carried[0];
          carried[carried.indexOf(out)] = b; ammo[b] = BLASTERS[b].max;
          toast(`SWAPPED ${BLASTERS[out].name} FOR ${BLASTERS[b].name}`, `YOU CAN CARRY ${CARRY}. THE ${BLASTERS[out].name} IS BACK WHERE YOU FOUND IT.`, 2600);
        }
        save.carried = carried; writeSave(save);
        Sound.sfx('pickup', 0.6); k.back = now + 15000;
        if (mode === 'foot') equip(b, false);
      }
    }
  }
  function buyWater(free = false, shop?: string) {
    if (free) { drink(() => { for (const i of carried) ammo[i] = BLASTERS[i].max; hyd = 100; showWeapon(); toast('MEMPHYS WATER, ON THE HOUSE', 'YOUR OWN MACHINE. EVERY TANK FULL. HYDRATION FULL.', 1800); }); return; }
    if (save.cash < STAND_COST) { toast(`NEED $${STAND_COST}`, 'RUN RIBS FOR UNCLE T OR WIN A SKATE JAM FOR CASH', 2000); Sound.sfx('whiff', 0.4); return; }
    save.cash -= STAND_COST; writeSave(save);
    drink(() => {
      for (const i of carried) ammo[i] = BLASTERS[i].max;
      hyd = 100; showWeapon();
      toast(shop ? 'MEMPHYS POWER UP' : 'MEMPHYS WATER', `${shop ? `${shop} · ` : ''}EVERY TANK FULL. HYDRATION FULL. PURE ARTESIAN.`, 1800);
    });
  }

  // ---------- A COLD ONE (Jack, 5 Dec 2026): out of a machine Mane cracks the can, tips it back in a couple of gulps,
  // crushes it and pops with a splash of blue: the refill lands on the last gulp. Handed to somebody down (a heat
  // case on the curb, or one knocked out cold), the can goes over to them, they prop up and drink, then spring back
  // up in the same splash. Short on purpose (about a second): he can't walk while he drinks, nothing else waits on it
  const DRINK_T = 1.05, GIVE_T = 1.45, CAN_K = 1.5; // a cartoon can: a bit big in a cartoon glove
  type Give = { call: NonNullable<ReturnType<typeof services.near>>; rig: Rig; ped: Ped | null; tilt: number };
  const sip = { on: false, t: 0, dur: 0, done: null as (() => void) | null, give: null as Give | null, yaw: 0, popped: false, cracked: false };
  const coldCan = (() => {
    const g = new THREE.Group();
    const metal = new THREE.MeshStandardMaterial({ color: '#d8d8dc', metalness: 0.9, roughness: 0.25 });
    const can = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.21, 16), [new THREE.MeshStandardMaterial({ map: A.label, roughness: 0.35, metalness: 0.2 }), metal, metal]);
    can.rotation.y = -Math.PI / 2; g.add(can);
    // cold: a frosty sheen and a few beads of water on it
    const frost = new THREE.Mesh(new THREE.CylinderGeometry(0.079, 0.079, 0.17, 16, 1, true), new THREE.MeshBasicMaterial({ color: '#dff6ff', transparent: true, opacity: 0.22, depthWrite: false }));
    g.add(frost);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.077, 0.077, 0.03, 16, 1, true), new THREE.MeshStandardMaterial({ color: '#1c6fd6', emissive: '#1c6fd6', emissiveIntensity: 0.5, roughness: 0.4 })); band.position.y = -0.06; g.add(band);
    g.visible = false; g.userData.can = can;
    return g;
  })();
  // the fizz off the tab and the splash when it lands: one pool of little blue drops, one ring, one flash
  const popFx = (() => {
    const g = new THREE.Group(); g.visible = false; scene.add(g);
    const blue = new THREE.MeshBasicMaterial({ color: '#5ce1ff', transparent: true, opacity: 1, depthWrite: false, toneMapped: false });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1, 0.05, 6, 32), blue); ring.rotation.x = Math.PI / 2; g.add(ring);
    const flash = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 10), new THREE.MeshBasicMaterial({ color: '#bff3ff', transparent: true, opacity: 0.5, depthWrite: false, toneMapped: false })); g.add(flash);
    const dropG = new THREE.SphereGeometry(0.06, 6, 4);
    const drops = Array.from({ length: 14 }, (_, i) => { const m = new THREE.Mesh(dropG, i % 3 ? blue : (flash.material as THREE.Material)); m.userData.v = new THREE.Vector3(); g.add(m); return m; });
    return { g, ring, flash, drops, t: 9, y: 1 };
  })();
  const fizz = (() => {
    const g = new THREE.Group(); scene.add(g);
    const m = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.9, depthWrite: false });
    const geo = new THREE.SphereGeometry(0.025, 5, 4);
    const bits = Array.from({ length: 8 }, () => { const b = new THREE.Mesh(geo, m); b.visible = false; b.userData.v = new THREE.Vector3(); b.userData.t = 9; g.add(b); return b; });
    return { bits, m };
  })();
  const _v = new THREE.Vector3();
  function crackFx(at: THREE.Vector3) {
    Sound.sfx('capPop', 0.6, 1.1);
    for (const b of fizz.bits) { b.position.copy(at); (b.userData.v as THREE.Vector3).set((Math.random() - 0.5) * 1.4, 1.2 + Math.random() * 1.4, (Math.random() - 0.5) * 1.4); b.userData.t = 0; b.visible = true; }
  }
  function coldPop(x: number, y: number, z: number, big = 1) {
    popFx.g.position.set(x, y, z); popFx.g.visible = true; popFx.t = 0; popFx.g.scale.setScalar(big);
    for (const [i, d] of popFx.drops.entries()) {
      const a = (i / popFx.drops.length) * Math.PI * 2 + Math.random() * 0.3;
      d.position.set(0, 0.6, 0); (d.userData.v as THREE.Vector3).set(Math.cos(a) * (2 + Math.random()), 2.6 + Math.random() * 2, Math.sin(a) * (2 + Math.random()));
    }
    Sound.sfx('hydrate', 0.55, 1.15); Sound.sfx('shine', 0.35, 1.2);
  }
  function fxStep(dt: number) {
    for (const b of fizz.bits) if (b.visible) { const v = b.userData.v as THREE.Vector3; b.userData.t += dt; v.y -= 6 * dt; b.position.addScaledVector(v, dt); if (b.userData.t > 0.45) b.visible = false; }
    if (!popFx.g.visible) return;
    popFx.t += dt; const t = popFx.t;
    const k = Math.min(1, t / 0.45);
    popFx.ring.scale.setScalar(0.2 + k * 1.3); popFx.ring.position.y = 0.1;
    (popFx.ring.material as THREE.MeshBasicMaterial).opacity = 1 - k;
    popFx.flash.position.y = 0.8; popFx.flash.scale.setScalar(0.3 + Math.min(1, t / 0.15) * 0.6);
    (popFx.flash.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.55 - t * 2.2);
    for (const d of popFx.drops) { const v = d.userData.v as THREE.Vector3; v.y -= 12 * dt; d.position.addScaledVector(v, dt); d.visible = d.position.y > 0; }
    if (t > 0.7) popFx.g.visible = false;
  }
  function holdCan(on: THREE.Object3D) {
    on.add(coldCan); coldCan.position.set(0.15, 0.02, 0); coldCan.rotation.set(-Math.PI / 2, 0, 0); coldCan.scale.setScalar(CAN_K); coldCan.visible = true;
  }
  function dropCan() { coldCan.visible = false; scene.add(coldCan); coldCan.rotation.order = 'XYZ'; }
  function startSip(dur: number, done: (() => void) | null, give: Give | null) {
    if (sip.on) { sip.done?.(); endSip(); }
    Object.assign(sip, { on: true, t: 0, dur, done, give, yaw: P.yaw, popped: false, cracked: false });
    P.vx = P.vz = 0; moves.cancel();
    holdCan(handR.socket);
    Sound.sfx('seal', 0.35, 1.4); // out of the chute / out of his pocket
  }
  function drink(done: () => void) {
    // in the water, mid-air, in a ride, down: no show, just the drink
    if (mode !== 'foot' || swimming || !P.grounded || downT > 0 || jack) { done(); Sound.sfx('capPop', 0.6); Sound.sfx('pour', 0.4); return; }
    startSip(DRINK_T, done, null);
  }
  function giveCold(call: NonNullable<ReturnType<typeof services.near>>) {
    let ped: Ped | null = null, rig = call.patient;
    if (!rig) for (const p of outCold.keys()) if (Math.hypot(p.x - call.x, p.z - call.z) < 1.5) { ped = p; rig = p.rig; break; }
    if (!rig || mode !== 'foot' || swimming || downT > 0) { services.help(call); return; }
    startSip(GIVE_T, () => services.help(call), { call, rig, ped, tilt: rig.body.rotation.x });
    const rp = rig.root.getWorldPosition(_v);
    sip.yaw = Math.atan2(rp.x - P.x, rp.z - P.z);
  }
  function endSip() {
    if (sip.give) { delete sip.give.rig.armR.children[0].userData.f; sip.give.rig.root.position.y = 0; }
    sip.on = false; sip.done = null; sip.give = null;
    dropCan(); mane.body.scale.set(1, 1, 1); showWeapon();
  }
  // after the walk/idle pose and after the crowd has posed the patient: this lays the drink over both
  function sipStep(dt: number) {
    fxStep(dt);
    if (!sip.on) return;
    // knocked down, in a ride, the call's gone: the drink still counts, the show stops
    if (mode !== 'foot' || downT > 0 || bust.on || dry.on || (sip.give && sip.give.call.state === 'done' && !sip.popped)) {
      if (!sip.popped && !(sip.give && sip.give.call.state === 'done')) sip.done?.();
      endSip(); return;
    }
    sip.t += dt;
    const t = sip.t, ease = (a: number, b: number) => { const k = Math.min(1, Math.max(0, (t - a) / (b - a))); return k * k * (3 - 2 * k); };
    guns.forEach((g) => (g.visible = false));
    setFist(handR, coldCan.visible && coldCan.parent === handR.socket);
    let d = sip.yaw - P.yaw; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
    P.yaw += d * Math.min(1, dt * 14); mane.root.rotation.y = P.yaw;
    const rz = (a: THREE.Object3D) => (a.userData.rz as number | undefined) ?? 0;
    mane.legL.rotation.x = mane.legR.rotation.x = 0; mane.legL.rotation.z = rz(mane.legL); mane.legR.rotation.z = rz(mane.legR);
    mane.armL.rotation.set(0, 0, rz(mane.armL)); mane.armR.rotation.set(0, 0, rz(mane.armR));
    const tip = () => coldCan.getWorldPosition(_v).add(new THREE.Vector3(0, 0.12, 0));
    if (!sip.give) {
      // up to the chest, crack (the other glove pops the tab), up to the mouth and tipped right back, two big gulps,
      // the can crushed flat in his fist, then the splash and a proud stretch
      const up = ease(0, 0.2), back = ease(0.28, 0.45), crush = ease(0.72, 0.8), flex = ease(0.8, 0.9) * (1 - ease(0.95, DRINK_T));
      mane.armR.rotation.x = -1.15 * up - 0.95 * back * (1 - crush) - 0.3 * crush;
      mane.armR.rotation.z = rz(mane.armR) * (1 - up) + 0.5 * up * (1 - crush) + flex * -1.6;
      mane.armR.rotation.x -= flex * 1.1;
      mane.armL.rotation.x = -1.0 * ease(0.08, 0.18) * (1 - ease(0.24, 0.32)) - flex * 1.1;
      mane.armL.rotation.z = rz(mane.armL) - 0.6 * ease(0.08, 0.18) * (1 - ease(0.24, 0.32)) + flex * 1.6;
      const gulp = t > 0.45 && t < 0.72 ? Math.abs(Math.sin((t - 0.45) * Math.PI * 2 / 0.27 * 1)) : 0;
      mane.body.rotation.set(-0.22 * back * (1 - crush) + 0.04 * gulp, 0, 0);
      mane.body.position.y = 0.03 * gulp;
      // the pop: a squash then a stretch
      const pk = t > 0.8 ? Math.sin(Math.min(1, (t - 0.8) / 0.25) * Math.PI) : 0;
      mane.body.scale.set(1 - pk * 0.05, 1 + pk * 0.1, 1 - pk * 0.05);
      coldCan.scale.set(CAN_K * (1 + crush * 0.25), CAN_K * (1 - crush * 0.6), CAN_K * (1 + crush * 0.25));
      // upright in his fist to crack it, then tipped bottom-up to his mouth
      coldCan.rotation.x = -0.42 - 1.27 * back * (1 - crush);
      if (!sip.cracked && t > 0.17) { sip.cracked = true; crackFx(tip()); }
      if (t - dt <= 0.46 && t > 0.46) Sound.sfx('pour', 0.45, 1.3);
      if (t - dt <= 0.6 && t > 0.6) Sound.sfx('sip', 0.5);
      if (t - dt <= 0.74 && t > 0.74) Sound.sfx('crinkle', 0.5, 1.2);
      if (!sip.popped && t > 0.8) { sip.popped = true; coldCan.visible = false; sip.done?.(); coldPop(P.x, P.y, P.z); mane.glow!.visible = true; }
      if (t > 0.8 && t < 0.98) mane.glow!.visible = true;
    } else {
      // reach out with it, crack it for them, hand it over; they prop up, drink, and spring up
      const g = sip.give, r = g.rig;
      const reach = ease(0, 0.22) * (1 - ease(0.42, 0.6));
      mane.armR.rotation.x = -1.35 * reach; mane.armR.rotation.z = rz(mane.armR) * (1 - reach) - 0.15 * reach;
      mane.body.rotation.set(0.12 * reach, 0, 0);
      if (coldCan.parent === handR.socket) coldCan.rotation.x = -0.22 - 0.4 * (1 - reach);
      if (!sip.cracked && t > 0.16) { sip.cracked = true; crackFx(tip()); }
      const drinkK = ease(0.36, 0.55) * (1 - ease(1.1, 1.18));
      if (t > 0.36 && !sip.popped) {
        // over to their hand (held in the world, at their hand, tipped back to their mouth as they drink)
        if (coldCan.parent !== scene) { scene.add(coldCan); coldCan.scale.setScalar(1.15); }
        // propped up off the pavement (a curb case already sits), the elbow folds the can to the mouth
        if (g.ped && g.ped.down > 0 && !g.ped.rx) r.body.rotation.x = -1.45 + 1.0 * drinkK;
        r.armR.rotation.set(-1.25 * drinkK - 0.3, 0, 0.25 * drinkK);
        r.armR.children[0].userData.f = -1.9 * drinkK;
        if (t > 0.6 && t < 1.1) r.armR.rotation.x -= Math.abs(Math.sin((t - 0.6) * 12)) * 0.12;
        const hb = r.human?.bones.hand_r ?? r.skin?.fistR;
        if (hb) hb.getWorldPosition(coldCan.position); else coldCan.position.copy(r.armR.localToWorld(_v.set(0, -0.6, 0)));
        coldCan.rotation.set(-0.3 - 1.7 * ease(0.5, 0.7) * drinkK, r.root.rotation.y, 0, 'YXZ');
        if (t - dt <= 0.62 && t > 0.62) Sound.sfx('pour', 0.4, 1.2);
        if (t - dt <= 0.85 && t > 0.85) Sound.sfx('sip', 0.45, 0.9);
      }
      if (!sip.popped && t > 1.1) {
        sip.popped = true; coldCan.visible = false;
        const rp = r.root.getWorldPosition(new THREE.Vector3());
        sip.done?.(); sip.done = null;
        if (g.ped) { g.ped.down = Math.min(g.ped.down, 0.01); }
        coldPop(rp.x, rp.y, rp.z, 1.1);
      }
      // springing up: a hop off the ground with arms thrown up
      if (sip.popped) {
        const k = Math.min(1, (t - 1.1) / (GIVE_T - 1.1));
        r.root.position.y = Math.sin(k * Math.PI) * 0.45;
        r.armL.rotation.x = r.armR.rotation.x = -2.6 * Math.sin(k * Math.PI);
        r.body.rotation.x = 0;
      }
    }
    if (t >= sip.dur) { if (!sip.popped) sip.done?.(); endSip(); }
  }

  // ---------- HEAT: soak too much of the city and the Bluff City Patrol comes looking
  const heat = new Heat(scene, C, lowSpec);
  heat.nav = realTraffic; // police drive the real streets on the real map
  let heatShown = 0;
  function addHeat(n: number) {
    const up = heat.add(n);
    if (up) {
      toast(`HEAT ${up}`, HEAT_TITLES[up] + (up === 1 ? ' · STAY OUT OF SIGHT, HIT A CAR WASH, OR GRAB A FRESH FIT' : ''), 2200);
      Sound.sfx(up >= 5 ? 'horn' : 'blip', 0.45, up >= 5 ? 0.7 : 0.9);
      if (up > save.maxHeat) { save.maxHeat = up; writeSave(save); }
    }
  }
  function writtenUp() {
    const fine = Math.min(save.cash, 20 + heat.level * 15);
    save.cash -= fine; save.writeups++; writeSave(save);
    if (mode === 'car') exitCar(); if (mode === 'board') boardOff();
    if (run.on) endRun(false); if (jam.on) endJam(); parks.end();
    for (const i of carried) ammo[i] = Math.floor(ammo[i] / 2);
    heat.clear(); showWeapon();
    // released outside the nearest station: 201 Poplar whenever you're caught Downtown
    const st = REAL ? (P.x < -3600 ? PRECINCTS[0] : nearestOf(PRECINCTS.slice(1), P.x, P.z)) : null;
    if (st && realTraffic) { const p = realTraffic.sidewalkAt(st.x, st.z); P.x = p.x; P.z = p.z; } else { P.x = 330; P.z = 67; }
    P.y = 0; P.yaw = Math.PI; C.resolve(P, 0.42);
    toast('RELEASED', `${st ? `${st.name} · ` : ''}A LONG TALK ABOUT WATER CONSERVATION${fine ? ` · FINE $${fine}` : ''} · TANKS HALF DRAINED`, 4200);
    say('OFFICER', 'Every drop counts, Mane. Go on now. And hydrate.', () => new THREE.Vector3(P.x + 1, 2.4, P.z), 3800);
    Sound.sfx('whiff', 0.6);
  }
  // ---------- BUSTED: the arrest itself, before the cut to the station. Caught in a car (Jack, 4 Dec 2026): first an
  // officer walks up to the door, yanks it open and hauls Mane out onto the pavement (off the seat, on a bike), then
  // he's cuffed against his ride and walked to the cruiser's back door. Caught on foot: taken down flat, an officer
  // kneeling beside him with the cuffs, far enough out that nobody goes through anybody
  const PULL = 1.5;
  const bust = {
    on: false, t: 0, car: false, pre: 0, cop: null as Rig | null, own: false, x: 0, z: 0, y: 0, yaw: 0, cam: 0, fadeAt: 0,
    // out = the way out of the ride's side he's cuffed on; to = the cruiser's back door he's walked to (if one's close)
    ox: 1, oz: 0, door: false, dx: 0, dz: 0,
    // the haul out: the ride, where he comes out from, whether its driver's door swings, where the officer walks up from
    ride: null as Veh | null, two: false, swing: false, fx: 0, fy: 0, fz: 0, c0x: 0, c0z: 0,
  };
  const bustEl = document.createElement('div');
  Object.assign(bustEl.style, { position: 'fixed', left: '0', right: '0', top: '12%', textAlign: 'center', pointerEvents: 'none', zIndex: '24', opacity: '0', transition: 'opacity 0.35s, transform 0.35s', transform: 'scale(1.6)' });
  bustEl.innerHTML = '<div style="font:italic 900 min(18vw,120px)/1 ui-monospace,Menlo,monospace;color:#f5c542;letter-spacing:4px;-webkit-text-stroke:3px #000;text-shadow:0 6px 0 #8a1a1a,0 10px 18px rgba(0,0,0,.6)">BUSTED</div><div class="bz" style="margin-top:12px;font:800 min(5vw,26px) ui-monospace,Menlo,monospace;color:#fff;-webkit-text-stroke:1px #000;letter-spacing:3px;text-shadow:0 3px 0 #000"></div>';
  document.body.appendChild(bustEl);
  function startBust() {
    if (bust.on) return;
    const ride = mode === 'car' ? cur : null;
    // a boat (or the RC car) has nobody to haul out by hand: that's the old cut, cuffed beside the unit
    const pull = !!ride && !isBoat(ride.model.style.kind) && ride !== rc.car;
    const px = P.x, pz = P.z;
    if (mode === 'car') exitCar(); if (mode === 'board') boardOff();
    if (wheelOpen) closeWheel(false);
    guns.forEach((g) => (g.visible = false)); pack.visible = false; scope = 0; scopeWant = 0;
    // the cruiser it ends at: the nearest unit
    let unit: Unit | null = null, ud = 40;
    for (const u of heat.units) { const d = Math.hypot(u.x - px, u.z - pz); if (d < ud) { ud = d; unit = u; } }
    // the officer: whoever's on you, or one who steps out of the unit
    let cop: Rig | null = null, od = 8;
    for (const o of heat.officers) { const d = Math.hypot(o.x - P.x, o.z - P.z); if (o.down <= 0 && d < od) { od = d; cop = o.rig; } }
    bust.own = !cop;
    if (!cop) { cop = makeOfficer(Math.floor(Math.random() * 9999)); scene.add(cop.root); }
    bust.cop = cop;
    bust.car = !!ride && (pull || !!unit); bust.pre = 0; bust.ride = null; bust.door = false; bust.y = 0;
    const rearDoor = (c: { x: number; z: number; yaw: number; model: CarModel }) => {
      const sx = Math.cos(c.yaw), sz = -Math.sin(c.yaw), fx = Math.sin(c.yaw), fz = Math.cos(c.yaw);
      return { x: c.x + sx * (c.model.width / 2 + 0.55) - fx * c.model.length * 0.15, z: c.z + sz * (c.model.width / 2 + 0.55) - fz * c.model.length * 0.15 };
    };
    if (pull) {
      const v = ride!, two = isTwo(v.model.style.kind), [, hw] = footprint(v.model), fx = Math.sin(v.yaw), fz = Math.cos(v.yaw);
      // exitCar put him on the clear side: that's the side he's hauled out of. He lands a step back from the door
      // line so the open door doesn't sweep through him
      const ox = P.x - v.x, oz = P.z - v.z, ol = Math.hypot(ox, oz) || 1;
      bust.ox = ox / ol; bust.oz = oz / ol;
      const side = bust.ox * fz - bust.oz * fx; // + = the driver's side (where the door is)
      bust.swing = !two && side > 0.5;
      bust.x = P.x - (two ? 0 : fx * 0.35); bust.z = P.z - (two ? 0 : fz * 0.35); bust.y = P.y;
      bust.yaw = Math.atan2(-bust.ox, -bust.oz);
      bust.ride = v; bust.two = two; bust.pre = PULL;
      const seat = (v.model.root.userData.seat as number | undefined) ?? 0.8;
      if (two) { bust.fx = v.x - fx * 0.2; bust.fz = v.z - fz * 0.2; bust.fy = v.y + seat - 0.42; }
      else { bust.fx = v.x + bust.ox * Math.max(0, hw - 0.35); bust.fz = v.z + bust.oz * Math.max(0, hw - 0.35); bust.fy = v.y + 0.25; }
      // the officer walks up from wherever he is (if he's close), else from behind the ride
      const sx = bust.x + bust.ox * 0.8, sz = bust.z + bust.oz * 0.8;
      const cr = cop.root.position;
      if (!bust.own && Math.hypot(cr.x - sx, cr.z - sz) < 4) { bust.c0x = cr.x; bust.c0z = cr.z; }
      else { bust.c0x = sx - fx * 2.4; bust.c0z = sz - fz * 2.4; }
      if (unit) { const d = rearDoor(unit); if (Math.hypot(d.x - bust.x, d.z - bust.z) < 16) { bust.door = true; bust.dx = d.x; bust.dz = d.z; } }
      mane.root.visible = two;
    } else if (bust.car) {
      // up against the side of the unit, facing it, then into its back seat
      const u = unit!, sx = Math.cos(u.yaw), sz = -Math.sin(u.yaw), o = u.model.width / 2 + 0.45;
      bust.ox = sx; bust.oz = sz;
      bust.x = u.x + sx * o; bust.z = u.z + sz * o; bust.yaw = Math.atan2(-sx, -sz);
      const d = rearDoor(u); bust.door = true; bust.dx = d.x; bust.dz = d.z;
    } else { bust.x = P.x; bust.z = P.z; bust.yaw = P.yaw; }
    P.x = bust.x; P.z = bust.z; P.y = bust.y; P.vy = 0; P.yaw = bust.yaw;
    if (pull) { P.x = bust.fx; P.z = bust.fz; }
    bust.on = true; bust.t = 0; bust.cam = camYaw;
    ($('prompt') as HTMLElement).style.display = 'none';
    (bustEl.querySelector('.bz') as HTMLElement).textContent = `${zoneHere(P.x, P.z)} · HEAT ${heat.level}`;
    Sound.sfx('horn', 0.4, 0.6); Sound.engine(false);
    say('OFFICER', bust.car ? ['STEP OUT OF THE VEHICLE!', 'OUT OF THE CAR, MANE!', 'END OF THE ROAD, CAN MAN.'][Math.floor(Math.random() * 3)] : ['ON THE GROUND! NOW!', 'GOTCHA! STAY DOWN!', 'YOU HAVE THE RIGHT TO STAY HYDRATED.'][Math.floor(Math.random() * 3)], () => new THREE.Vector3(P.x, 2.6, P.z), 2200);
  }
  // the haul out of the ride (t from 0 to PULL): the officer walks up (to 0.45 s), the door swings open, he reaches
  // in (0.5-0.75), hauls Mane out in an arc onto his feet facing the ride (0.75-1.2), the door slams, the cuffs pose
  function pullStep(t: number, cop: Rig) {
    const v = bust.ride!, ox = bust.ox, oz = bust.oz;
    const sx = bust.x + ox * 0.8, sz = bust.z + oz * 0.8, faceCar = Math.atan2(-ox, -oz);
    const cl = (a: number) => Math.max(0, Math.min(1, a));
    const walk = cl(t / 0.45), reachK = cl((t - 0.5) / 0.25), haul = cl((t - 0.75) / 0.45), settle = cl((t - 1.2) / 0.3);
    // the officer
    const cx = bust.c0x + (sx - bust.c0x) * walk, cz = bust.c0z + (sz - bust.c0z) * walk;
    const yaw = walk < 1 ? Math.atan2(sx - bust.c0x, sz - bust.c0z) : faceCar;
    for (const l of [cop.legL, cop.legR, cop.armL, cop.armR]) l.rotation.set(0, 0, l.userData.rz ?? 0);
    cop.body.rotation.set(0, 0, 0); cop.body.position.y = 0;
    if (walk < 1) animateWalk(cop, t * 12, 0.6, 0.05);
    else {
      const he = haul * haul * (3 - 2 * haul);
      const arm = haul > 0 ? -1.5 + he * 2.2 : -1.5 * reachK;
      const arms = settle > 0 ? arm + (-1.0 - arm) * settle : arm;
      cop.armL.rotation.x = arms; cop.armR.rotation.x = arms;
      cop.body.rotation.x = settle > 0 ? 0 : 0.22 * reachK - 0.4 * he;
      cop.legL.rotation.x = -0.3 * he * (1 - settle); cop.legR.rotation.x = 0.25 * he * (1 - settle);
    }
    // the door
    if (bust.swing) { v.door.visible = true; v.door.rotation.y = -1.25 * cl((t - 0.35) / 0.18) * (1 - cl((t - 1.25) / 0.12)); if (t > 1.37) v.door.visible = false; }
    if (t > 0.35 && t - frameDt <= 0.35 && bust.swing) Sound.sfx('clang', 0.3, 1.2);
    if (t > 1.25 && t - frameDt <= 1.25 && bust.swing) Sound.sfx('clang', 0.4, 0.8);
    // Mane: sat in the seat (in sight on a bike), then out in an arc, turning round to face the ride
    for (const l of [mane.legL, mane.legR, mane.armL, mane.armR]) l.rotation.set(0, 0, l.userData.rz ?? 0);
    const e = haul * haul * (3 - 2 * haul);
    if (haul <= 0) {
      mane.root.visible = bust.two;
      P.x = bust.fx; P.z = bust.fz;
      mane.root.position.set(P.x, bust.fy, P.z); mane.root.rotation.set(0, v.yaw, 0);
      // he's at the car's height (up on the bridge deck, not the ground under it) when they haul him out
      if (v.model.root.userData.standY !== undefined) mane.root.userData.standY = v.model.root.userData.standY;
      mane.body.rotation.set(0, 0, 0); mane.body.position.y = 0;
      mane.legL.rotation.x = mane.legR.rotation.x = -1.3; mane.armL.rotation.x = mane.armR.rotation.x = -1.2 + reachK * 0.6;
    } else {
      mane.root.visible = true;
      if (!mane.root.userData.hauled) { mane.root.userData.hauled = true; Sound.sfx('whiff', 0.55, 0.8); say('MANE', ['HEY! WATCH THE LABEL!', 'EASY! I BRUISE!', 'I WAS PARKING!', 'OKAY OKAY OKAY!'][Math.floor(Math.random() * 4)], () => headPos(mane.root, 2), 1300); }
      P.x = bust.fx + (bust.x - bust.fx) * e; P.z = bust.fz + (bust.z - bust.fz) * e;
      const y = bust.fy + (bust.y - bust.fy) * e + Math.sin(e * Math.PI) * 0.55;
      // from facing along the ride round to facing it, the short way
      let dy = faceCar - v.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      mane.root.position.set(P.x, y, P.z); mane.root.rotation.set(0, v.yaw + dy * e, 0);
      mane.body.rotation.set(-Math.sin(e * Math.PI) * 0.5 + settle * 0.3, 0, 0); mane.body.position.y = 0;
      mane.legL.rotation.x = -1.3 * (1 - e) + Math.sin(e * Math.PI) * 0.5; mane.legR.rotation.x = -1.3 * (1 - e) - Math.sin(e * Math.PI) * 0.4;
      mane.armL.rotation.x = mane.armR.rotation.x = -0.6 - Math.sin(e * Math.PI) * 1.2 + settle * 1.35;
      if (haul >= 1 && !mane.root.userData.landed) { mane.root.userData.landed = true; Sound.sfx('land', 0.5, 0.8); shake = Math.max(shake, 0.15); }
    }
    cop.root.position.set(cx, bust.y, cz); cop.root.rotation.set(0, yaw, 0);
  }
  let frameDt = 0;
  function bustStep(dt: number, now: number) {
    bust.t += dt; frameDt = dt;
    const t = bust.t, cop = bust.cop!, tp = t - bust.pre;
    heatHud(now);
    for (const u of heat.units) { u.lights[0].color.set(Math.floor(now / 160) % 2 ? '#ff2a2a' : '#300808'); u.lights[1].color.set(Math.floor(now / 160) % 2 ? '#081030' : '#2a6aff'); }
    if (tp < 0) pullStep(t, cop);
    else {
      const fx = Math.sin(bust.yaw), fz = Math.cos(bust.yaw);
      mane.root.rotation.set(0, bust.yaw, 0);
      for (const l of [mane.legL, mane.legR, mane.armL, mane.armR]) l.rotation.set(0, 0, l.userData.rz ?? 0);
      cop.body.rotation.set(0, 0, 0);
      if (bust.ride && bust.swing) { bust.ride.door.visible = false; bust.ride.door.rotation.y = 0; } // shut, even after a long frame
      // hands behind the back
      mane.armL.rotation.x = mane.armR.rotation.x = 0.75; mane.armL.rotation.z = (mane.armL.userData.rz ?? 0) + 0.35; mane.armR.rotation.z = (mane.armR.userData.rz ?? 0) - 0.35;
      let copX: number, copZ: number, copYaw = bust.yaw;
      if (bust.car) {
        const ox = bust.ox, oz = bust.oz;
        // cuffed against the car, then walked to the cruiser's back door and put in the back seat
        let k = 0;
        if (bust.door) { const L = Math.hypot(bust.dx - bust.x, bust.dz - bust.z); k = Math.max(0, Math.min(1, ((tp - 2.0) * 2.5) / Math.max(2.5, L))); }
        P.x = bust.x + (bust.dx - bust.x) * k; P.z = bust.z + (bust.dz - bust.z) * k;
        const walking = k > 0 && k < 1;
        if (walking && Math.hypot(bust.dx - bust.x, bust.dz - bust.z) > 2) mane.root.rotation.set(0, Math.atan2(bust.dx - bust.x, bust.dz - bust.z), 0);
        mane.body.rotation.set(k > 0 ? 0 : Math.min(0.4, tp * 1.5), 0, 0); mane.body.position.y = 0;
        if (walking) animateWalk(mane, t * 9, 0.5, 0.08);
        mane.armL.rotation.x = mane.armR.rotation.x = 0.75;
        mane.root.visible = !(bust.door && k >= 1);
        copX = P.x + ox * 0.8; copZ = P.z + oz * 0.8; copYaw = Math.atan2(-ox, -oz);
        for (const l of [cop.legL, cop.legR, cop.armL, cop.armR]) l.rotation.set(0, 0, l.userData.rz ?? 0);
        cop.armR.rotation.x = -1.1; cop.armL.rotation.x = -0.9;
        if (walking) animateWalk(cop, t * 9, 0.5, 0.04);
      } else {
        // taken down: flat on the ground, face first. The officer kneels beside his middle, square on and far enough
        // out that his knees and boots stay clear of the can (radius 0.33, lying 0.28 up), hands down on the label
        const k = Math.min(1, tp / 0.35);
        mane.body.rotation.set(k * Math.PI / 2, 0, 0); mane.body.position.y = k * 0.36;
        const mx = P.x + fx * 0.75, mz = P.z + fz * 0.75; // the middle of the can, lying down
        copX = mx - fz * 1.05; copZ = mz + fx * 1.05; copYaw = Math.atan2(mx - copX, mz - copZ);
        for (const l of [cop.legL, cop.legR, cop.armL, cop.armR]) l.rotation.set(0, 0, l.userData.rz ?? 0);
        // one knee down behind him, the other foot planted out front (short of the can)
        cop.body.position.y = -0.32; cop.body.rotation.x = 0.3; cop.legL.rotation.x = 1.15; cop.legR.rotation.x = -0.45;
        cop.armR.rotation.x = -1.05 - Math.sin(t * 7) * 0.12; cop.armL.rotation.x = -0.95;
      }
      cop.root.position.set(copX, bust.y, copZ); cop.root.rotation.set(0, copYaw, 0);
      mane.root.position.set(P.x, bust.y, P.z);
    }
    // the title, then the cut to black
    bustEl.style.opacity = tp > 0.6 && tp < 4.1 ? '1' : '0'; bustEl.style.transform = tp > 0.6 ? 'scale(1)' : 'scale(1.6)';
    if (tp > 0.6 && tp - dt <= 0.6) Sound.sfx('crash', 0.35, 0.6);
    if (tp > 3.6 && tp - dt <= 3.6) { const f = $('fade'); f.textContent = ''; f.style.opacity = '1'; }
    // the camera swings slowly around the arrest
    const ang = bust.cam + t * 0.32, dist = bust.car ? 6.5 : 5;
    camPos.set(P.x + Math.sin(ang) * dist, bust.y + (bust.car ? 2.6 : 3.2), P.z + Math.cos(ang) * dist);
    camera.position.copy(camPos); camera.lookAt(P.x, bust.y + 0.9, P.z);
    if (tp > 4.2) {
      bust.on = false;
      mane.root.visible = true; mane.body.rotation.set(0, 0, 0); mane.body.position.y = 0;
      mane.root.userData.hauled = mane.root.userData.landed = undefined;
      for (const l of [mane.legL, mane.legR, mane.armL, mane.armR]) l.rotation.set(0, 0, l.userData.rz ?? 0);
      cop.body.position.y = 0; cop.body.rotation.set(0, 0, 0); for (const l of [cop.legL, cop.legR, cop.armL, cop.armR]) l.rotation.set(0, 0, l.userData.rz ?? 0);
      if (bust.ride) { bust.ride.door.visible = false; bust.ride.door.rotation.y = 0; bust.ride = null; }
      if (bust.own) scene.remove(cop.root);
      bust.cop = null;
      writtenUp();
      camYaw = P.yaw + Math.PI; camPos.set(P.x + Math.sin(camYaw) * 5.5, 3, P.z + Math.cos(camYaw) * 5.5);
      setTimeout(() => { $('fade').style.opacity = '0'; }, 250);
      Input.clearPressed();
    }
  }
  // ---------- DEHYDRATED (Jack, 3 Dec 2026): a beat to see it happen before the cut. Mane's knees go, he wobbles,
  // topples onto his back in a puff of dust and lies there dried out: X'd-out eyes, stars going round, the last of
  // his water steaming off. Then the cut to black and he comes to at the hospital (or Uncle T's) with no stars and
  // nobody after him
  const dry = { on: false, t: 0, x: 0, z: 0, yaw: 0, cam: 0, fx: null as THREE.Group | null, puffs: [] as THREE.Mesh[], stars: [] as THREE.Mesh[], wisps: [] as THREE.Mesh[] };
  const dryEl = document.createElement('div');
  Object.assign(dryEl.style, { position: 'fixed', left: '0', right: '0', top: '14%', textAlign: 'center', pointerEvents: 'none', zIndex: '24', opacity: '0', transition: 'opacity 0.3s, transform 0.3s', transform: 'scale(1.5)' });
  dryEl.innerHTML = '<div style="font:italic 900 min(14vw,104px)/1 ui-monospace,Menlo,monospace;color:#e8c27a;letter-spacing:4px;-webkit-text-stroke:3px #000;text-shadow:0 6px 0 #7a4a1a,0 10px 18px rgba(0,0,0,.6)">DEHYDRATED</div><div class="dz" style="margin-top:12px;font:800 min(5vw,26px) ui-monospace,Menlo,monospace;color:#fff;-webkit-text-stroke:1px #000;letter-spacing:3px;text-shadow:0 3px 0 #000">BONE DRY</div>';
  document.body.appendChild(dryEl);
  // the X'd-out eyes, over the printed ones (where the face sits on the label), on the can itself
  const xEyes = (() => {
    const g = new THREE.Group(); g.visible = false;
    const cream = new THREE.MeshBasicMaterial({ color: '#e6dcc0' }), ink = new THREE.MeshBasicMaterial({ color: '#141010' });
    for (const u of [0.3975, 0.506]) {
      const th = Math.PI + u * Math.PI * 2, r = 0.338, e = new THREE.Group();
      e.position.set(r * Math.sin(th), 0.83, r * Math.cos(th)); e.rotation.y = th;
      const disc = new THREE.Mesh(new THREE.CircleGeometry(0.052, 16), cream); e.add(disc);
      for (const a of [Math.PI / 4, -Math.PI / 4]) { const bar = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.022), ink); bar.rotation.z = a; bar.position.z = 0.002; e.add(bar); }
      g.add(e);
    }
    mane.body.add(g); return g;
  })();
  function startDry() {
    if (dry.on) return;
    if (mode === 'car') exitCar(); if (mode === 'board') boardOff();
    if (wheelOpen) closeWheel(false);
    moves.cancel(); guns.forEach((g) => (g.visible = false)); pack.visible = false; scope = 0; scopeWant = 0; lockRing.visible = false;
    relaxHand(handL); relaxHand(handR); setFist(handL, false); setFist(handR, false);
    dry.on = true; dry.t = 0; dry.x = P.x; dry.z = P.z; dry.yaw = P.yaw; dry.cam = camYaw;
    P.vx = P.vz = 0; P.vy = 0;
    ($('prompt') as HTMLElement).style.display = 'none'; clearTimeout(toastTimer); $('toast').style.opacity = '0';
    (dryEl.querySelector('.dz') as HTMLElement).textContent = `${zoneHere(P.x, P.z)} · BONE DRY`;
    Sound.engine(false); Sound.sfx('drain', 0.6, 0.7);
    // the effects: dust, stars, steam
    const fx = new THREE.Group(); scene.add(fx); dry.fx = fx;
    const dust = new THREE.MeshBasicMaterial({ color: '#c9b48a', transparent: true, opacity: 0, depthWrite: false });
    dry.puffs = Array.from({ length: 9 }, (_, i) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), dust.clone()); m.userData.a = (i / 9) * Math.PI * 2; fx.add(m); return m; });
    const starShape = new THREE.Shape();
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2, r = i % 2 ? 0.045 : 0.11; if (i) starShape.lineTo(Math.sin(a) * r, Math.cos(a) * r); else starShape.moveTo(0, r); }
    const starGeo = new THREE.ExtrudeGeometry(starShape, { depth: 0.025, bevelEnabled: false });
    const gold = new THREE.MeshBasicMaterial({ color: '#ffd84a' });
    dry.stars = Array.from({ length: 4 }, () => { const m = new THREE.Mesh(starGeo, gold); m.visible = false; fx.add(m); return m; });
    const steam = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false });
    dry.wisps = Array.from({ length: 6 }, (_, i) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), steam.clone()); m.userData.k = i / 6; fx.add(m); return m; });
  }
  function dryStep(dt: number, _now: number) {
    dry.t += dt;
    const t = dry.t;
    guns.forEach((g) => (g.visible = false)); pack.visible = false; setFist(handL, false); setFist(handR, false);
    heatHud(performance.now());
    const fx = Math.sin(dry.yaw), fz = Math.cos(dry.yaw);
    mane.root.position.set(dry.x, groundAt(dry.x, dry.z), dry.z); mane.root.rotation.set(0, dry.yaw, 0);
    for (const l of [mane.legL, mane.legR, mane.armL, mane.armR]) l.rotation.set(0, 0, l.userData.rz ?? 0);
    const by = mane.root.position.y;
    if (t < 0.5) {
      // the knees go: a woozy wobble, sinking, arms hanging heavy
      const k = t / 0.5;
      mane.body.rotation.set(-0.08 * k, 0, Math.sin(t * 15) * 0.16 * (1 - k * 0.4));
      mane.body.position.set(0, -0.1 * k, 0);
      mane.legL.rotation.x = -0.5 * k; mane.legR.rotation.x = -0.35 * k;
      mane.armL.rotation.z = (mane.armL.userData.rz ?? 0) * (1 - k); mane.armR.rotation.z = (mane.armR.userData.rz ?? 0) * (1 - k);
      mane.armL.rotation.x = mane.armR.rotation.x = 0.15 * Math.sin(t * 15);
    } else {
      // over backward onto the ground with a little bounce, then flat out, arms and legs splayed
      const k = Math.min(1, (t - 0.5) / 0.3), fall = k * k;
      const bounce = t > 0.8 ? Math.max(0, Math.sin((t - 0.8) * 14) * Math.exp(-(t - 0.8) * 9)) * 0.12 : 0;
      mane.body.rotation.set(-fall * (Math.PI / 2 - 0.06), 0, 0);
      mane.body.position.set(0, -0.1 + fall * 0.44 + bounce, -fall * 0.3);
      mane.legL.rotation.x = -0.5 - 0.5 * fall; mane.legR.rotation.x = -0.35 - 0.7 * fall;
      mane.legL.rotation.z = 0.5 * fall; mane.legR.rotation.z = -0.5 * fall;
      mane.armL.rotation.z = (mane.armL.userData.rz ?? 0) + 1.2 * fall; mane.armR.rotation.z = (mane.armR.userData.rz ?? 0) - 1.2 * fall;
      // a last twitch of the foot
      if (t > 1.35 && t < 1.55) mane.legR.rotation.x += Math.sin((t - 1.35) * 31) * 0.35;
      if (t - dt < 0.8 && t >= 0.8) { Sound.sfx('land', 0.7, 0.6); Sound.sfx('tonk', 0.4, 0.45); shake = Math.max(shake, 0.18); }
      // dried out: the can goes a little flat and the X eyes show
      const dk = Math.min(1, Math.max(0, (t - 0.85) / 0.5));
      mane.body.scale.set(1 + dk * 0.05, 1 - dk * 0.03, 1 - dk * 0.12);
      xEyes.visible = t > 0.82;
    }
    // where his head is now (the top of the can), for the stars and the steam
    const hx = dry.x - fx * (t > 0.5 ? 1.2 : 0), hz = dry.z - fz * (t > 0.5 ? 1.2 : 0);
    const land = t - 0.8;
    for (const p of dry.puffs) {
      const m = p.material as THREE.MeshBasicMaterial;
      if (land < 0) { m.opacity = 0; continue; }
      const a = p.userData.a as number, r = 0.4 + land * 1.6;
      p.position.set(dry.x - fx * 0.5 + Math.cos(a) * r, by + 0.12 + land * 0.25, dry.z - fz * 0.5 + Math.sin(a) * r);
      p.scale.setScalar(1 + land * 2.2); m.opacity = Math.max(0, 0.55 - land * 0.6);
    }
    dry.stars.forEach((st, i) => {
      st.visible = land > 0.1;
      const a = t * 4.2 + (i / dry.stars.length) * Math.PI * 2;
      st.position.set(hx + Math.cos(a) * 0.42, by + 0.62 + Math.sin(a * 2) * 0.05, hz + Math.sin(a) * 0.42);
      st.lookAt(camera.position);
    });
    for (const w of dry.wisps) {
      const m = w.material as THREE.MeshBasicMaterial, k = ((t * 0.9 + (w.userData.k as number)) % 1);
      if (land < 0.15) { m.opacity = 0; continue; }
      w.position.set(dry.x - fx * 0.45 + Math.sin(k * 9 + (w.userData.k as number) * 20) * 0.18, by + 0.55 + k * 1.1, dry.z - fz * 0.45 + Math.cos(k * 7) * 0.12);
      w.scale.setScalar(0.6 + k * 1.6); m.opacity = 0.32 * Math.sin(Math.PI * k);
    }
    // the title, then the cut to black
    dryEl.style.opacity = t > 0.55 && t < 2.35 ? '1' : '0'; dryEl.style.transform = t > 0.55 ? 'scale(1)' : 'scale(1.5)';
    if (t > 2.05 && t - dt <= 2.05) { const f = $('fade'); f.textContent = ''; f.style.opacity = '1'; }
    // the camera drifts round and looks down on him
    const ang = dry.cam + t * 0.35, dist = 3.6 - Math.min(1, t / 1.6) * 0.8;
    camPos.set(dry.x + Math.sin(ang) * dist, by + 2.9 - Math.min(1, t / 1.6) * 0.6, dry.z + Math.cos(ang) * dist);
    camera.position.copy(camPos); camera.lookAt(dry.x - fx * 0.8, by + 0.3, dry.z - fz * 0.8);
    if (t > 2.45) {
      dry.on = false;
      xEyes.visible = false; mane.body.scale.set(1, 1, 1); mane.body.rotation.set(0, 0, 0); mane.body.position.set(0, 0, 0);
      for (const l of [mane.legL, mane.legR, mane.armL, mane.armR]) l.rotation.set(0, 0, l.userData.rz ?? 0);
      dry.fx?.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); } });
      dry.fx?.removeFromParent(); dry.fx = null; dry.puffs = []; dry.stars = []; dry.wisps = [];
      thirsty();
      camYaw = P.yaw + Math.PI; camPos.set(P.x + Math.sin(camYaw) * 5.5, 3, P.z + Math.cos(camYaw) * 5.5);
      setTimeout(() => { $('fade').style.opacity = '0'; }, 250);
      Input.clearPressed();
    }
  }
  const heatEl = $('heat');
  for (let i = 0; i < HEAT_MAX; i++) heatEl.appendChild(document.createElement('i'));
  function heatHud(now: number) {
    const blink = heat.cooling && Math.floor(now / 350) % 2 === 0;
    const key = heat.level * 2 + (blink ? 1 : 0);
    if (key === heatShown) return; heatShown = key;
    heatEl.style.display = heat.level ? 'flex' : 'none';
    Array.from(heatEl.children).forEach((el, i) => el.classList.toggle('on', i < heat.level && !blink));
  }
  const hosed = { k: 0, said: 0 };
  function radioStep(dt: number, now: number) {
    if (heatWas > 0 && heat.level === 0) { heatGoneAt = now; if (heatWas >= 2 && heatCooling && !bust.on && !dry.on) autoClip('LOST THE PATROL'); }
    heatCooling = heat.cooling;
    heatWas = heat.level;
    const x = mode === 'car' ? cur.x : P.x, z = mode === 'car' ? cur.z : P.z;
    radio.step(dt, { zone: zoneHere(x, z), hour: streetClock.hour, rain: weather === 'rain', heat: heat.level, afterHeat: now - heatGoneAt < 60000 });
  }
  function heatStep(dt: number, now: number) {
    const a = actorPos();
    const v = mode === 'car' ? cur.v : mode === 'board' ? sk.v : 0;
    const yaw = mode === 'car' ? cur.yaw : mode === 'board' ? sk.yaw : P.yaw;
    hosed.k = 0;
    const res = heat.update(dt, { x: a.x, z: a.z, inCar: mode === 'car', v, yaw, obstacles: traffic.cars }, {
      say: (who, line, x, z, ms) => { if (Math.hypot(x - a.x, z - a.z) < 70) say(who, line, () => new THREE.Vector3(x, 2.6, z), ms ?? 1800); },
      shoot: (x, y, z, dx, dy, dz, sp, o) => water.shoot(x, y, z, dx, dy, dz, sp, o),
      hosed: (ux, uz, k) => {
        const dx = a.x - ux, dz = a.z - uz, d = Math.hypot(dx, dz) || 1;
        const nx = dx / d, nz = dz / d;
        if (heliAlt() > 4) return; // the hose doesn't reach the Skymane
        hosed.k += k;
        if (mode === 'car') { cur.x += nx * k * 5; cur.z += nz * k * 5; cur.v *= 1 - Math.min(0.5, k * 0.9); }
        else if (mode === 'board') { sk.x += nx * k * 6; sk.z += nz * k * 6; sk.v *= 1 - Math.min(0.5, k); }
        else { P.x += nx * k * 7; P.z += nz * k * 7; }
      },
      sfx: (n, vol, rate) => Sound.sfx(n, vol, rate),
    });
    if (hosed.k > 0 && now > hosed.said) { hosed.said = now + 6000; toast('HOSED DOWN!', 'THE HOSE PUSHES YOU AROUND. KEEP MOVING!', 1300); hyd = Math.min(100, hyd + 4); }
    if (res === 'caught' && heliAlt() < 3) startBust(); // up in the Skymane they can only wait for you to land
    // siren: louder the closer the nearest moving unit is
    let near = Infinity;
    for (const u of heat.units) if (!u.parked && !u.leave) near = Math.min(near, Math.hypot(u.x - a.x, u.z - a.z));
    for (const t of services.sirens) near = Math.min(near, Math.hypot(t.x - a.x, t.z - a.z) * 1.4);
    if (mode === 'car' && cur.sirenOn) near = 30;
    Sound.siren(near < 140 ? (1 - near / 140) * (paused ? 0 : 1) : 0, near < 40);
    heatHud(now);
  }

  // car washes (drive through one to lose the heat and get new paint) and Fresh Fit racks (a new hat lowers the heat)
  const WASH_COST = 25;
  const signTex = (() => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 128;
    const g = c.getContext('2d')!;
    g.fillStyle = '#1d2f66'; g.fillRect(0, 0, 512, 128);
    g.strokeStyle = '#f5c542'; g.lineWidth = 8; g.strokeRect(6, 6, 500, 116);
    g.fillStyle = '#9fe0ff'; for (let i = 0; i < 14; i++) { g.beginPath(); g.arc(30 + i * 36, 112 - (i % 3) * 10, 9 + (i % 4) * 3, 0, Math.PI * 2); g.fill(); }
    g.fillStyle = '#fff1a8'; g.font = 'italic 900 56px ui-monospace, Menlo, monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('MANE ST SUDS', 256, 52);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  })();
  // built in the wash's own frame (local z runs along the street, local x across it), then turned to the street
  const washes = WASH_SPOTS.map((ws) => {
    const g = new THREE.Group();
    const hw = ws.w / 2 + 0.4, fx = Math.sin(ws.yaw), fz = Math.cos(ws.yaw), nx = Math.cos(ws.yaw), nz = -Math.sin(ws.yaw);
    const at = (c: number, a: number) => ({ x: ws.x + nx * c + fx * a, z: ws.z + nz * c + fz * a });
    const frame = new THREE.MeshStandardMaterial({ color: '#f5c542', roughness: 0.4, metalness: 0.3 });
    const roofM = new THREE.MeshStandardMaterial({ color: '#1d2f66', roughness: 0.5 });
    for (const a of [-3.5, 3.5]) for (const c of [-hw, hw]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.45, 4.6, 0.45), frame);
      post.position.set(c, 2.3, a); post.castShadow = true; g.add(post);
      const q = at(c, a); C.addCircle(q.x, q.z, 0.35);
    }
    const roofG = new THREE.BoxGeometry(hw * 2 + 0.6, 0.5, 7.6);
    const roof = new THREE.Mesh(roofG, roofM); roof.position.y = 4.8; roof.castShadow = true; g.add(roof);
    for (const a of [-3.9, 3.9]) {
      const sw = Math.min(hw * 1.6, 10);
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(sw, sw / 4), new THREE.MeshStandardMaterial({ map: signTex, emissive: '#ffffff', emissiveMap: signTex, emissiveIntensity: 0.35 }));
      sign.position.set(0, 5.6, a);
      sign.rotation.y = a > 0 ? 0 : Math.PI;
      g.add(sign);
    }
    const brushM = new THREE.MeshStandardMaterial({ color: '#3a7ae0', roughness: 0.95 });
    const brushes: THREE.Mesh[] = [];
    for (const c of [-(ws.w / 2 - 0.9), ws.w / 2 - 0.9]) {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 3, 10, 1), brushM);
      b.position.set(c, 1.7, 0); g.add(b); brushes.push(b);
      // on the real map the street's traffic rolls on through, so the brushes there are only for show
      if (!REAL) { const q = at(c, 0); C.addCircle(q.x, q.z, 0.5); }
    }
    g.position.set(ws.x, 0, ws.z); g.rotation.y = ws.yaw;
    scene.add(g);
    return { ...ws, fx, fz, nx, nz, brushes, inside: false };
  });
  const PAINTS = ['#d43a3a', '#2a8a4a', '#f5c542', '#7a3ab8', '#e07030', '#1a1a22', '#e8e8ee', '#2a8ad4', '#b8b8c0', '#8e2430'];
  function repaint(v: Veh, c = PAINTS[Math.floor(Math.random() * PAINTS.length)]) {
    const old = new THREE.Color(v.model.style.body);
    if (v.paint) v.paint.color.set(c);
    else v.model.root.traverse((o) => {
      const m = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | THREE.MeshStandardMaterial[] | undefined;
      for (const mm of Array.isArray(m) ? m : m ? [m] : []) if (mm.color && mm.color.equals(old)) mm.color.set(c);
    });
    v.model.style = { ...v.model.style, body: c };
    v.paintBase.set(c);
  }
  function washStep(dt: number, now: number) {
    for (const w of washes) {
      for (const b of w.brushes) b.rotation.y += dt * 9;
      const a = actorPos();
      const along = (a.x - w.x) * w.fx + (a.z - w.z) * w.fz, across = (a.x - w.x) * w.nx + (a.z - w.z) * w.nz;
      const inside = mode === 'car' && Math.abs(along) < 3.6 && Math.abs(across) < w.w / 2;
      if (inside) for (let k = 0; k < 3; k++) water.shoot(a.x + (Math.random() - 0.5) * 3, 4.4, a.z + (Math.random() - 0.5) * 3, 0, -1, 0, 4, { size: 0.07, spread: 0.3, npc: true });
      if (inside && !w.inside) {
        Sound.sfx('splash', 0.5); Sound.sfx('spray', 0.4);
        const fix = cur.dmg > 5 || cur.flat >= 0 || cur.dead;
        if (!heat.level && !fix) toast('MANE ST SUDS', 'FREE RINSE. LOOKING CLEAN, MANE.', 1600);
        else if (!heat.level) {
          // 60 Vinyl Records: repairs are on the house
          if (vinylHave() >= 60) { repair(cur); toast('GOOD AS NEW', 'MANE ST SUDS DELUXE · DENTS OUT, TIRES AIRED UP · FREE FOR A RECORD COLLECTOR', 2200); Sound.sfx('ding', 0.6); }
          else if (save.cash < WASH_COST) toast(`NEED $${WASH_COST} FOR THE DELUXE`, 'RUN RIBS FOR UNCLE T OR WIN A SKATE JAM', 1800);
          else { save.cash -= WASH_COST; writeSave(save); repair(cur); toast('GOOD AS NEW', `MANE ST SUDS DELUXE · DENTS OUT, TIRES AIRED UP · -$${WASH_COST}`, 2200); Sound.sfx('ding', 0.6); }
        }
        else if (heat.units.some((u) => !u.leave && Math.hypot(u.x - a.x, u.z - a.z) < 30)) toast('THEY SAW YOU PULL IN!', 'LOSE THE PATROL FIRST, THEN COME BACK', 1800);
        else if (heat.spotted) toast('METRO AIR SAW YOU PULL IN!', 'GET OUT OF THE HELICOPTER\'S LIGHT FIRST, THEN COME BACK', 1800);
        else if (save.cash < WASH_COST) toast(`NEED $${WASH_COST} FOR THE DELUXE`, 'RUN RIBS FOR UNCLE T OR WIN A SKATE JAM', 1800);
        else {
          save.cash -= WASH_COST; save.washes++; writeSave(save);
          repaint(cur); repair(cur); heat.drop(heat.level); if (cur.mods) { cur.mods.paint = ''; cur.mods.factory = cur.model.style.body; }
          toast('FRESH PAINT, NO HEAT', `MANE ST SUDS DELUXE · -$${WASH_COST} · THE PATROL IS LOOKING FOR A DIFFERENT CAR NOW`, 2600);
          Sound.sfx('ding', 0.6);
        }
      }
      w.inside = inside;
    }
    void now;
  }
  // Mane's bucket hat: the first Fresh Fit puts one on him, every one after that changes it
  const hatM = new THREE.MeshStandardMaterial({ color: save.fit || '#f5c542', roughness: 0.85 });
  const hat = new THREE.Group();
  { const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.04, 20), hatM); brim.position.y = 1.27; const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.29, 0.34, 0.24, 18), hatM); crown.position.y = 1.4; hat.add(brim, crown); hat.traverse((o) => (o.castShadow = true)); }
  mane.body.add(hat);
  // the clothes he bought at the clothier on Beale (wardrobe.ts); a shop hat or hairdo takes the bucket hat's place
  const wearing = (): Wear => ({ ...NO_WEAR, ...(save.wear ?? {}) });
  function putOn(w: Wear) { dressMane(mane, w); hat.visible = !!save.fit && !w.hat; }
  putOn(wearing());
  const FITS = ['#f5c542', '#d43a3a', '#2a8a4a', '#7a3ab8', '#e07030', '#2a8ad4', '#f2e6b8', '#1a1a22'];
  const FIT_SPOTS: [number, number][] = [[-392.5, -205], [200, 150.5], [-330, 53.5], [60, -7.5], [393, 20]];
  const fits = FIT_SPOTS.map(([x, z], i) => {
    const g = new THREE.Group();
    const m = new THREE.MeshStandardMaterial({ color: FITS[(i * 3 + 1) % FITS.length], roughness: 0.8 });
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.7, 0.1), m); torso.position.y = 1.1; g.add(torso);
    for (const sx of [-1, 1]) { const sl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.1), m); sl.position.set(sx * 0.4, 1.33, 0); sl.rotation.z = sx * -0.5; g.add(sl); }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.035, 4, 20), new THREE.MeshBasicMaterial({ color: '#ff8ad8' })); ring.rotation.x = Math.PI / 2; ring.position.y = 0.12; g.add(ring);
    const p = { x, z }; C.resolve(p, 0.7);
    g.position.set(p.x, 0, p.z); scene.add(g);
    return { g, x: p.x, z: p.z, back: 0, color: m.color.getStyle() };
  });
  function fitStep(dt: number, now: number) {
    const a = actorPos();
    for (const f of fits) {
      f.g.visible = f.back <= now;
      if (!f.g.visible) continue;
      f.g.rotation.y += dt * 1.5;
      if (mode === 'car' || Math.hypot(a.x - f.x, a.z - f.z) > 1.5) continue;
      f.back = now + 120000;
      wearFit();
    }
  }
  function wearFit() {
    const c = FITS[Math.floor(Math.random() * FITS.length)];
    hatM.color.set(c); save.fit = c; save.wear = { ...wearing(), hat: '' }; putOn(wearing()); writeSave(save);
    const had = heat.level;
    if (had) heat.drop(2);
    toast('FRESH FIT', had ? `NEW BUCKET HAT. THE PATROL DOESN'T RECOGNIZE YOU · HEAT ${had} → ${heat.level}` : 'NEW BUCKET HAT. LOOKING LIKE A MILLION DROPS.', 2200);
    Sound.sfx('pickup', 0.6);
  }

  // ---------- the clothier on Beale (wardrobe.ts): the historic Lansky Brothers Building at Beale and 2nd. Walk up to
  // the gold ring at the door: the world stops, a panel slides in on the left (aisles, a grid with prices) and the
  // camera swings round in front of Mane so he's the big preview on the right, wearing whatever you're trying on.
  const shop = (() => {
    const spots = (realWorld?.root.getObjectByName('downtown')?.userData.spots ?? []) as { n: string; door: { x: number; z: number; yaw: number } }[];
    const s = spots.find((k) => k.n.startsWith('LANSKY'));
    if (!s) return null;
    const ring = makeBeam('#f5c542'); ring.scale.set(0.45, 0.08, 0.45); ring.position.set(s.door.x, 0, s.door.z); scene.add(ring);
    const tag = makeTag(`${SHOP_NAME} · CLOTHES`, '#ffe08a'); tag.position.set(s.door.x, 2.6, s.door.z); scene.add(tag);
    return { x: s.door.x, z: s.door.z, yaw: s.door.yaw, marks: [ring, tag] };
  })();
  let shopOpen = false, shopTurn = 0, shopDrag = -1;
  const shopUI = new ShopUI({
    cash: () => save.cash, spend: (n) => { save.cash -= n; writeSave(save); },
    owned: () => save.closet ?? [], own: (id) => { save.closet = [...new Set([...(save.closet ?? []), id])]; writeSave(save); },
    wear: wearing, setWear: (w) => { save.wear = { ...w }; writeSave(save); putOn(w); },
    preview: (w) => putOn(w),
    sfx: (n, v) => Sound.sfx(n, v ?? 0.5),
    close: () => closeShop(),
  });
  $('shopTitle').textContent = SHOP_NAME; $('shopLine').textContent = SHOP_LINE;
  function openShop() {
    if (!shop || shopOpen) return;
    if (heat.level) { toast('NOT WITH THE PATROL OUTSIDE', 'LOSE THE HEAT FIRST, THEN COME SHOP', 1800); Sound.sfx('whiff', 0.4); return; }
    if (wheelOpen) closeWheel(false);
    shopOpen = true; paused = true; Input.resetStick(); Sound.engine(false); Sound.siren(0);
    // he steps up to the door and turns round to face the street (and the camera)
    P.x = shop.x; P.z = shop.z; P.y = groundAt(P.x, P.z); P.yaw = shop.yaw; P.vx = P.vz = 0; shopTurn = 0;
    mane.root.position.set(P.x, P.y, P.z); mane.root.rotation.set(0, P.yaw, 0); mane.body.rotation.set(0, 0, 0);
    animateWalk(mane, 0, 0);
    for (const l of [mane.legL, mane.legR, mane.armL, mane.armR]) { l.rotation.set(0, 0, l.userData.rz ?? 0); }
    guns.forEach((g) => (g.visible = false)); pack.visible = false;
    $('hud').style.visibility = 'hidden'; shop.marks.forEach((o) => (o.visible = false));
    shopUI.show();
  }
  function closeShop() {
    if (!shopOpen) return;
    shopOpen = false; paused = false; camera.clearViewOffset();
    $('hud').style.visibility = ''; shop?.marks.forEach((o) => (o.visible = true));
    camYaw = P.yaw; camPitch = 0.28; Input.clearPressed(); Input.resetStick();
    const w = wearing(), n = [w.hat, w.shirt, w.glasses].filter(Boolean).length + (w.shoes !== NO_WEAR.shoes ? 1 : 0);
    toast(n ? 'LOOKING SHARP, MANE' : `${SHOP_NAME}`, n ? 'COME BACK ANY TIME FOR A NEW LOOK' : 'COME BACK WHEN YOU WANT A NEW LOOK', 1800);
  }
  // in the shop: the camera stands out front of him, with the view shifted so he's on the right of the screen
  function shopCam() {
    // a little sway; in the shirt aisle he turns all the way round, since a jacket is mostly back and sides
    if (shopDrag < 0) shopTurn += shopUI.aisle === 'shirt' ? 0.012 : Math.sin(performance.now() / 1400) * 0.004;
    mane.root.rotation.set(0, P.yaw + shopTurn, 0);
    const d = 3.1, w = innerWidth, h = innerHeight, portrait = w < 700 && h > w;
    const cy = P.yaw + FACE; // square to the face printed on the can
    camera.position.set(P.x + Math.sin(cy) * d, P.y + (portrait ? 0.65 : 1.0), P.z + Math.cos(cy) * d);
    camera.lookAt(P.x, P.y + (portrait ? 0.35 : 0.8), P.z);
    if (portrait) camera.setViewOffset(w, h, 0, h * 0.2, w, h); else camera.setViewOffset(w, h, -Math.min(0.29 * w, 360), 0, w, h);
  }
  renderer.domElement.addEventListener('pointerdown', (e) => { if (shopOpen) shopDrag = e.clientX; });
  window.addEventListener('pointermove', (e) => { if (shopOpen && shopDrag >= 0) { shopTurn += (e.clientX - shopDrag) * 0.012; shopDrag = e.clientX; } });
  window.addEventListener('pointerup', () => { shopDrag = -1; });

  // ---------- KANDY & CHROME (customs.ts): the custom car shop. A purple bay in the curb lane with the shop's sign on
  // the sidewalk behind it; stop the car you're in inside the bay and the menu opens: paint, finish, rims, stance,
  // tint, neon, hydraulics, with the camera walking round the car. The work stays on the car (and in your garages).
  const MOD_KINDS = new Set(['sedan', 'coupe', 'aether', 'boxy', 'suv', 'van', 'pickup']);
  const moddable = (v: Veh) => MOD_KINDS.has(v.model.style.kind) && !v.home && !v.cannon && v.model.length < 6.4 && v !== bus && v !== trolley;
  const modSign = (() => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 128;
    const g = c.getContext('2d')!;
    g.fillStyle = '#140820'; g.fillRect(0, 0, 512, 128);
    g.strokeStyle = '#b040ff'; g.lineWidth = 6; g.strokeRect(6, 6, 500, 116);
    g.font = 'italic 900 58px ui-monospace, Menlo, monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = '#d070ff'; g.shadowBlur = 18; g.fillStyle = '#f0d0ff'; g.fillText(MOD_SHOP, 256, 54);
    g.shadowBlur = 0; g.font = '800 18px ui-monospace, Menlo, monospace'; g.fillStyle = '#ffc030'; g.fillText('CUSTOMS · PAINT · RIMS · NEON · HYDRAULICS', 256, 104);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
  })();
  const modBays = (REAL && realData ? CUSTOM_SPOTS : []).flatMap((d) => {
    const s = roadSpot(realData!, d.road, d.at[0], d.at[1]); if (!s) return [];
    const n = sideToward(s, d.toward[0], d.toward[1]), yaw = Math.atan2(s.dx, s.dz), curb = s.w / 2 - 1.6;
    const x = s.x + n.nx * curb, z = s.z + n.nz * curb;
    // nobody parks in the bay
    for (let i = vehicles.length - 1; i >= 0; i--) { const v = vehicles[i]; if (v.name === 'PARKED' && Math.hypot(v.x - x, v.z - z) < 10) { scene.remove(v.model.root); vehicles.splice(i, 1); } }
    const bay = new THREE.Group();
    const lineM = new THREE.MeshBasicMaterial({ color: '#c060ff' });
    const [bw, bl] = [3.0, 6.8];
    for (const [w, l, lx, lz] of [[bw, 0.16, 0, -bl / 2], [bw, 0.16, 0, bl / 2], [0.16, bl, -bw / 2, 0], [0.16, bl, bw / 2, 0]] as const) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, l), lineM); m.rotation.x = -Math.PI / 2; m.position.set(lx, 0.07, lz); bay.add(m); }
    const word = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.8), new THREE.MeshBasicMaterial({ map: signTexture('CUSTOMS', '#00000000', '#e0a8ff'), transparent: true, depthWrite: false }));
    word.rotation.x = -Math.PI / 2; word.rotation.z = Math.PI / 2; word.position.y = 0.075; bay.add(word);
    bay.position.set(x, 0, z); bay.rotation.y = yaw; scene.add(bay);
    const ring = makeBeam('#b040ff'); ring.scale.set(0.55, 0.06, 0.55); ring.position.set(x, 0, z); scene.add(ring);
    // the sign on two posts at the back of the sidewalk, facing the street
    const sx = s.x + n.nx * (s.w / 2 + 1.3), sz = s.z + n.nz * (s.w / 2 + 1.3);
    const sign = new THREE.Group();
    const postM = new THREE.MeshStandardMaterial({ color: '#2a1840', roughness: 0.5, metalness: 0.5 });
    for (const a of [-2.6, 2.6]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.22, 4.4, 0.22), postM); p.position.set(a, 2.2, 0); p.castShadow = true; sign.add(p); C.addCircle(sx + Math.sin(yaw) * a, sz + Math.cos(yaw) * a, 0.2); }
    const face = new THREE.MeshStandardMaterial({ map: modSign, emissive: '#ffffff', emissiveMap: modSign, emissiveIntensity: 0.55 });
    const board = new THREE.Mesh(new THREE.BoxGeometry(6.2, 1.55, 0.14), [postM, postM, postM, postM, face, face]); board.position.y = 4.9; board.castShadow = true; sign.add(board);
    const tube = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.06, 0.06), new THREE.MeshBasicMaterial({ color: '#d070ff', toneMapped: false })); tube.position.set(0, 4.05, 0.1); sign.add(tube);
    sign.position.set(sx, 0, sz); scene.add(sign);
    sign.rotation.y = Math.atan2(-n.nx, -n.nz);
    const tag = makeTag(`${MOD_SHOP} · STOP IN THE BAY`, '#e0a8ff'); tag.position.set(x, 2.6, z); scene.add(tag);
    return [{ x, z, yaw, street: Math.atan2(-n.nx, -n.nz), marks: [ring, tag] as THREE.Object3D[], block: false, told: false, name: d.road }];
  });
  let modOpen = false, modTurn = 0, modDrag = -1, modBay: (typeof modBays)[number] | null = null;
  // a set of mods on a car: the color through repaint (so damage still dulls it), the rest in customs.ts
  function modCar(v: Veh, m: Mods) {
    const c = paintOf(m);
    if (c && c !== v.model.style.body) repaint(v, c);
    if (v.paint) v.paint.color.copy(v.paintBase).lerp(new THREE.Color('#5a5650'), v.dmg / 260);
    applyMods(v.model, v.paint, m, v.flat);
    if (v.model.root.userData.hydraulics) hyOf(v); else v.hy = undefined;
  }
  const withFactory = (m: Mods): Mods => ({ ...m, factory: cur.mods?.factory ?? cur.model.style.body });
  const modUI = new CustomsUI({
    cash: () => save.cash, spend: (n) => { save.cash -= n; writeSave(save); },
    mods: () => cur.mods ?? {},
    setMods: (m) => { cur.mods = withFactory(m); modCar(cur, cur.mods); writeSave(save); },
    preview: (m) => modCar(cur, withFactory(m)),
    car: () => `ON THE LIFT: ${(cur.model.style.name ?? (cur.name === 'PARKED' || cur.name === 'YOURS' ? '' : cur.name) ?? '') || 'YOUR RIDE'}`,
    tab: (t: ModTab) => { if (t === 'hyd' && cur.hy) { cur.hy.fv = cur.hy.rv = 0; } },
    sfx: (n, v) => Sound.sfx(n as Parameters<typeof Sound.sfx>[0], v ?? 0.5),
    close: () => closeMods(),
  });
  $('modTitle').textContent = MOD_SHOP; $('modLine').textContent = MOD_LINE;
  function openMods(b: (typeof modBays)[number] | undefined) {
    if (!b || modOpen || mode !== 'car') return;
    if (heat.level) { b.block = true; toast('NOT WITH THE PATROL ON YOU', `${MOD_SHOP} WON'T OPEN THE DOOR. LOSE THE HEAT FIRST`, 1800); Sound.sfx('whiff', 0.4); return; }
    if (wheelOpen) closeWheel(false);
    cur.mods ??= {}; cur.mods.factory ??= cur.model.style.body; // its own color, for FACTORY
    modOpen = true; modBay = b; paused = true; Input.resetStick(); Sound.engine(false); Sound.siren(0);
    // up on the lift: square in the bay, facing whichever way it came in
    const back = Math.cos(cur.yaw - b.yaw) < 0;
    cur.x = b.x; cur.z = b.z; cur.yaw = b.yaw + (back ? Math.PI : 0); cur.v = 0; cur.lat = 0; cur.roll = cur.pitch = 0;
    modTurn = Math.asin(Math.max(-1, Math.min(1, Math.atan2(Math.sin(cur.yaw + 0.8 - b.street), Math.cos(cur.yaw + 0.8 - b.street)) / 1.25)));
    $('hud').style.visibility = 'hidden'; b.marks.forEach((o) => (o.visible = false));
    modUI.show();
  }
  function closeMods() {
    if (!modOpen) return;
    modOpen = false; paused = false; camera.clearViewOffset();
    $('hud').style.visibility = ''; modBay?.marks.forEach((o) => (o.visible = true)); if (modBay) modBay.block = true;
    camYaw = cur.yaw + Math.PI; camPitch = 0.28; Input.clearPressed(); Input.resetStick();
    const n = modCount(cur.mods);
    toast(n ? 'FRESH OFF THE LIFT' : MOD_SHOP, n ? 'PARK IT IN A GARAGE BAY AT HOME TO KEEP IT' : 'COME BACK WHEN YOU WANT A NEW LOOK', 2000);
  }
  function modStep() {
    if (modOpen || paused) return;
    for (const b of modBays) {
      const d = mode === 'car' ? Math.hypot(cur.x - b.x, cur.z - b.z) : 99;
      if (d > 6) { b.block = false; b.told = false; continue; }
      if (d > 3.2 || b.block) continue;
      if (!moddable(cur)) { if (!b.told) { b.told = true; toast(MOD_SHOP, 'CARS AND TRUCKS ONLY. BRING ONE BY.', 1800); } continue; }
      if (Math.abs(cur.v) > 1.2) { if (!b.told) { b.told = true; toast(MOD_SHOP, 'STOP IN THE BAY TO PULL IN', 1400); } continue; }
      openMods(b);
    }
  }
  // the camera walks slowly round the car, which sits on the right of the screen (under the menu on a phone)
  function modCam() {
    const v = cur, root = v.model.root, low = root.userData.low ?? 0;
    if (modDrag < 0) modTurn += 0.006;
    root.position.set(v.x, v.y - low, v.z); root.rotation.set(0, v.yaw, 0, 'YXZ');
    if (v.hy) {
      // the hydraulics tab: it works the pumps for you, nose then tail
      const t = performance.now() / 1000, on = modUI.tab === 'hyd';
      v.hy.f = on ? Math.max(0, Math.sin(t * 2.6)) * 0.5 : 0; v.hy.r = on ? Math.max(0, Math.sin(t * 2.6 - 1.4)) * 0.5 : 0; v.hy.fv = v.hy.rv = 0;
      liftBody(v, 0);
    }
    const w = innerWidth, h = innerHeight, portrait = w < 700 && h > w;
    // from the street side only (the shop's sign stands on the sidewalk): it swings from one corner to the other
    const a = (modBay?.street ?? v.yaw) + Math.sin(modTurn) * 1.25, d = Math.max(5.4, v.model.length * 1.2) * (portrait ? 1.45 : 1);
    const lowShot = modUI.tab === 'rim' || modUI.tab === 'low' || modUI.tab === 'neon';
    camera.position.set(v.x + Math.sin(a) * d, v.y + (lowShot ? 0.75 : 1.8), v.z + Math.cos(a) * d);
    camera.lookAt(v.x, v.y + (lowShot ? 0.45 : 0.7), v.z);
    if (portrait) camera.setViewOffset(w, h, 0, h * 0.2, w, h); else camera.setViewOffset(w, h, -Math.min(0.25 * w, 330), 0, w, h);
  }
  renderer.domElement.addEventListener('pointerdown', (e) => { if (modOpen) modDrag = e.clientX; });
  window.addEventListener('pointermove', (e) => { if (modOpen && modDrag >= 0) { modTurn += (e.clientX - modDrag) * 0.006; modDrag = e.clientX; } });
  window.addEventListener('pointerup', () => { modDrag = -1; });

  // ---------- the full-city map (pause menu) and the waypoint
  let waypoint: { x: number; z: number } | null = null;
  const wpBeam = makeBeam('#fff1a8'); wpBeam.visible = false; scene.add(wpBeam);
  const bigmap = new BigMap($('bigmap') as HTMLCanvasElement, world.minimap);
  if (realData) {
    bigmap.real = { zones: REAL_ZONES, wide: REAL_WIDE, places: SOUTH_UPTOWN_PLACES(realData), streets: realStreetLabels(realData) };
    // the map data's credit, always on screen in this mode
    const cr = document.createElement('div'); cr.textContent = '© OpenStreetMap contributors';
    Object.assign(cr.style, { position: 'fixed', left: '6px', bottom: '4px', font: '600 10px system-ui, sans-serif', color: 'rgba(255,255,255,0.8)', textShadow: '0 1px 2px #000', pointerEvents: 'none', zIndex: '50' });
    document.body.appendChild(cr);
  }
  bigmap.onTap = (x, z, hit, note) => {
    if ($('noteBox').style.display === 'flex') return;
    if (note >= 0 && !hit) { openNote(save.notes[note].x, save.notes[note].z, note); return; }
    if (pinMode) { openNote(x, z, -1); return; }
    if (hit) { waypoint = null; Sound.sfx('whiff', 0.3); }
    else { waypoint = { x, z }; Sound.sfx('blip', 0.4); }
    wpBeam.visible = !!waypoint; if (waypoint) wpBeam.position.set(waypoint.x, 0, waypoint.z);
    refreshMap();
  };
  $('zIn').addEventListener('click', () => bigmap.setZoom(bigmap.zoom * 1.5));
  $('zOut').addEventListener('click', () => bigmap.setZoom(bigmap.zoom / 1.5));
  $('zMe').addEventListener('click', () => { const a = actorPos(); if (bigmap.zoom < 2) bigmap.zoom = 2.5; bigmap.center(a.x, a.z); bigmap.draw(); });
  const LEGEND: [string, string, string][] = [['#fff1a8', '', 'YOU'], ['#d43a3a', 'T', "UNCLE T'S PIT"], ['#b07cff', 'S', 'SKATE JAM'], ['#5ca0ff', 'B', 'BIG BLUE'], ['#5ce1ff', 'M', 'MEMPHYS MACHINE'], ['#ffffff', '+', 'BLASTER'], ['#3a7ae0', 'W', 'CAR WASH'], ['#b040ff', 'K', MOD_SHOP], ['#ff8ad8', 'F', 'FRESH FIT'], ['#3ae07a', 'H', 'HOME'], ['#9fe0ff', '$', 'FOR SALE'], ['#ff7a1a', '^', 'STUNT SPOT'], ['#ff5a1a', '!', 'CALL FOR HELP'], ['#b8e05a', '!', 'LITTERBUG'], ['#c8202a', '9', 'ENGINE 9'], ['#ffffff', '+', 'MEDIC ONE'], ['#ff3aa0', 'R', 'STREET RACE'], ['#1c9f98', 'L', 'CITY LOOP BUS'], ['#2a6a3a', '~', 'MUD ISLAND LAUNCH'], ['#ff2a2a', '', 'PATROL'], ['#7fe6ff', 'G', 'SPLASHGATE · LOSES THE HEAT'], ['#ff3a2a', '!', 'MAYHEM'], ['#3ae0a0', 'C', 'GAMESOVER CARDS'], ['#e8c070', '', 'HISTORICAL MARKER'], ...(MURALS_ON ? [['#ff6ad5', '', 'MURAL'] as [string, string, string]] : []), ['#6a6a72', '', 'FOUND']];
  // category toggles on the big map, saved
  function mapCats() {
    const hide = save.mapHide ?? [];
    $('mapCats').innerHTML = MAP_CATS.map(([c, l]) => `<button class="${hide.includes(c) ? '' : 'on'}" data-c="${c}">${l}</button>`).join('');
    $('mapCats').querySelectorAll<HTMLElement>('button').forEach((b) => b.addEventListener('click', (e) => {
      e.stopPropagation(); const c = b.dataset.c!, h = save.mapHide ?? [];
      save.mapHide = h.includes(c) ? h.filter((q) => q !== c) : [...h, c]; writeSave(save); mapCats(); refreshMap(); Sound.sfx('blip', 0.3);
    }));
  }
  if (REAL) mapCats();
  $('mapLegend').innerHTML = LEGEND.map(([c, l, n]) => `<span><b style="background:${c}">${l}</b>${n}</span>`).join('');
  function mapIcons(): MapIcon[] {
    const show = (c: MapCat) => !REAL || !(save.mapHide ?? []).includes(c), places = show('PLACES');
    const out: MapIcon[] = [];
    if (places) out.push({ x: world.pitCounter.x, z: world.pitCounter.z, color: '#d43a3a', letter: 'T', r: 8 });
    if (places && !REAL) out.push({ x: JAM_SPOT.x, z: JAM_SPOT.z, color: '#b07cff', letter: 'S', r: 8 });
    if (places) for (const k of parks.icons()) out.push({ x: k.x, z: k.z, color: k.done ? '#f5c542' : '#b07cff', letter: 'S', r: 8 });
    if (places) for (const w of washes) out.push({ x: w.x, z: w.z, color: '#3a7ae0', letter: 'W', r: 7 });
    if (places) for (const b of modBays) out.push({ x: b.x, z: b.z, color: '#b040ff', letter: 'K', r: 7 });
    if (places) for (const h of homes) out.push({ x: h.door.x, z: h.door.z, color: save.owned.includes(h.id) ? '#3ae07a' : '#9fe0ff', letter: save.owned.includes(h.id) ? 'H' : '$', r: 8 });
    if (places) for (const f of fits) out.push({ x: f.x, z: f.z, color: '#ff8ad8', letter: 'F', r: 6 });
    if (places && shop) out.push({ x: shop.x, z: shop.z, color: '#f5c542', letter: 'C', r: 7 });
    if (places) for (const w of wworks) out.push({ x: w.x, z: w.z, color: '#1c8fa8', letter: 'G', r: 8 });
    // gear stashes: the ones you've found, when they've got water again; with the STASH SCANNER, unfound ones near you
    { const a = actorPos(); for (const s of stashes) { const found = save.stash!.includes(s.id); if (found ? stocked(s.id) && places : save.scanner && Math.hypot(a.x - s.x, a.z - s.z) < SCANNER_R) out.push({ x: s.x, z: s.z, color: found ? '#2a6ad4' : '#3ae0a0', letter: found ? 'S' : '?', r: 5 }); } }
    if (places) for (const k of picks) if (k.kind === 'stand') out.push({ x: k.x, z: k.z, color: '#5ce1ff', letter: 'M', r: 6 }); else if (k.kind === 'blaster' && !carried.includes(k.b!)) out.push({ x: k.x, z: k.z, color: '#ffffff', letter: '+', r: 5 });
    for (const c of services.calls) if (c.state !== 'done') out.push({ x: c.x, z: c.z, color: c.kind === 'fire' ? '#ff5a1a' : '#ffffff', letter: '!', r: 7, ring: '#d42a2a' });
    if (litter) out.push({ x: litter.ped.x, z: litter.ped.z, color: '#b8e05a', letter: '!', r: 6 });
    if (places) { if (mode !== 'car' || !cur.cannon) out.push({ x: engine.x, z: engine.z, color: '#c8202a', letter: '9', r: 6 }); }
    if (show('JUMPS')) for (const r of RAMPS) out.push({ x: r.x, z: r.z, color: (REAL ? explore?.jumpDone(r.id) : save.stunts.includes(r.id)) ? '#8a8a90' : '#ff7a1a', letter: '^', r: 6 });
    if (places) { if (mode !== 'car' || cur !== blue) out.push({ x: blue.x, z: blue.z, color: '#5ca0ff', letter: 'B', r: 6 }); }
    if (places) { if (bus && (mode !== 'car' || cur !== bus)) out.push({ x: bus.x, z: bus.z, color: '#1c9f98', letter: 'L', r: 6 }); }
    if (loop.on) { const s2 = loop.stops[loop.i]; out.push({ x: s2.x, z: s2.z, color: '#5ce1d0', letter: String(loop.i + 1), r: 7 }); }
    if (places) { if (mudLaunch) out.push({ x: mudLaunch.x, z: mudLaunch.z, color: '#2a6a3a', letter: '~', r: 6 }); }
    if (run.on) { const s = run.stops[run.i]; out.push({ x: s.x, z: s.z, color: '#f5c542', letter: '$', r: 8 }); }
    out.push(...jobs.icons());
    if (places && medicVeh && (mode !== 'car' || cur !== medicVeh)) out.push({ x: medicVeh.x, z: medicVeh.z, color: '#ffffff', letter: '+', r: 6, ring: '#d42a2a' });
    for (const u of heat.units) out.push({ x: u.x, z: u.z, color: u.parked ? '#ff8a8a' : '#ff2a2a', letter: '', r: 4.5, ring: '#2a6aff' });
    if (show('GATES')) for (const gt of gateFound()) out.push({ x: gt.x, z: gt.z, color: '#7fe6ff', letter: 'G', r: 8, ring: '#1a6aff' });
    if (explore) out.unshift(...explore.mapIcons(show)); // under the places
    return out;
  }
  function refreshMap() {
    const a = actorPos();
    bigmap.state = { you: { x: a.x, z: a.z, yaw: mode === 'car' ? cur.yaw : mode === 'board' ? sk.yaw : P.yaw }, icons: mapIcons(), waypoint, notes: save.notes };
    $('mapInfo').textContent = `${zoneHere(a.x, a.z)}${waypoint ? ` · WAYPOINT ${Math.round(Math.hypot(waypoint.x - a.x, waypoint.z - a.z))} M` : ` · ${pinMode ? 'TAP WHERE THE NOTE GOES' : 'TAP THE MAP TO DROP A WAYPOINT'}`}`;
    bigmap.draw();
  }
  function showBigMap() {
    bigmap.zoom = 1;
    const a = actorPos(); bigmap.center(a.x, a.z);
    requestAnimationFrame(() => { bigmap.fit(); refreshMap(); });
  }
  window.addEventListener('resize', () => { if ($('menu').style.display === 'flex') { bigmap.fit(); refreshMap(); } });
  function waypointStep(dt: number) {
    if (!waypoint) return;
    wpBeam.rotation.y += dt;
    const a = actorPos();
    if (Math.hypot(waypoint.x - a.x, waypoint.z - a.z) < 9) { waypoint = null; wpBeam.visible = false; toast('YOU MADE IT', '', 1000); Sound.sfx('ding', 0.4); }
  }
  void (null as unknown as Unit);

  // ---------- home base: places to rest (and save), each with a garage bay out front
  const homeTags = new Map<string, THREE.Sprite>();
  const homes = HOME_DEFS.map((h) => {
    const ring = makeBeam(save.owned.includes(h.id) ? '#3ae07a' : '#9fe0ff'); ring.scale.set(0.45, 0.08, 0.45); ring.position.set(h.door.x, 0, h.door.z); scene.add(ring);
    // the garage bay: a painted box at the curb with GARAGE written in it
    const bay = new THREE.Group();
    const lineM = new THREE.MeshBasicMaterial({ color: '#f2f2f2' });
    const [bw, bl] = [2.8, 6.4]; // in the bay's own frame: long along the street
    for (const [w, l, x, z] of [[bw, 0.14, 0, -bl / 2], [bw, 0.14, 0, bl / 2], [0.14, bl, -bw / 2, 0], [0.14, bl, bw / 2, 0]] as const) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, l), lineM); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.07, z); bay.add(m); }
    const word = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.8), new THREE.MeshBasicMaterial({ map: signTexture('GARAGE', '#00000000', '#f2f2f2'), transparent: true, depthWrite: false }));
    word.rotation.x = -Math.PI / 2; word.rotation.z = Math.PI / 2; word.position.y = 0.075; bay.add(word);
    bay.position.set(h.bay.x, 0, h.bay.z); bay.rotation.y = bayYaw(h.bay); bay.visible = save.owned.includes(h.id); scene.add(bay);
    return { ...h, ring, bayObj: bay, stored: null as Veh | null };
  });
  function tagHome(h: (typeof homes)[number]) {
    homeTags.get(h.id)?.removeFromParent();
    const own = save.owned.includes(h.id);
    const t = makeTag(own ? `HOME · ${h.name}` : `FOR SALE${h.size ? ` · ${h.size}` : ''} · $${h.price}`, own ? '#9ff0b8' : '#bff4ff'); t.position.set(h.door.x, 2.6, h.door.z); scene.add(t); homeTags.set(h.id, t);
  }
  homes.forEach(tagHome);

  // ---------- VINYL TIERS: every 10 records you find puts something new outside each place you own (they replaced the
  // Golden Can rewards; the cash and vehicles come once, the pickups at home come back after a while)
  type CanReward = { at: number; text: string; kind?: Pick['kind']; t?: AmmoType; b?: number; amt?: number; name?: string; cash?: number; unlock?: 'repair' | 'velari' | 'royal' };
  const CAN_REWARDS: CanReward[] = [
    { at: 10, text: 'YOUR OWN FREE MEMPHYS MACHINE (HYDRATION)', kind: 'stand' },
    { at: 20, text: 'A FREEZE CUP (A LITTLE ICE SHIELD)', kind: 'ice', amt: 50, name: 'FREEZE CUP' },
    { at: 30, text: 'A GOLD CAN: FULL HYDRATION', kind: 'mane' },
    { at: 40, text: 'A SPRINKLER BLASTER', kind: 'blaster', b: 2 },
    { at: 50, text: 'AN ICE VEST (FULL ICE SHIELD)', kind: 'ice', amt: 100, name: 'ICE VEST' },
    { at: 60, text: 'FREE REPAIRS AT EVERY MANE ST SUDS', unlock: 'repair' },
    { at: 70, text: 'A STORM RIFLE', kind: 'blaster', b: 9 },
    { at: 80, text: 'THE VINYL VELARI, PARKED AT HOME', unlock: 'velari' },
    { at: 90, text: 'A SUPPLY DROP: STILL, A CASE AND ICED', kind: 'ammo', t: 'still' },
    { at: 90, text: '', kind: 'ammo', t: 'case' },
    { at: 90, text: '', kind: 'ammo', t: 'iced' },
    { at: 99, text: 'ROYAL GOLD EDITION: $100,000, A GOLD BIG BLUE AND THE ROYAL FURNACE GT', cash: 100000, unlock: 'royal' },
  ];
  const homePicks = new Set<string>();
  function rewardObj(r: CanReward): THREE.Object3D {
    const g = new THREE.Group();
    if (r.kind === 'ammo') return makeAmmoCan(r.t!, A.label);
    if (r.kind === 'blaster') { const m = makeBlaster(BLASTERS[r.b!].kind); m.scale.setScalar(2.4); m.position.y = 1.2; g.add(m); const beam = makeBeam('#5ce1ff'); beam.scale.set(0.35, 0.12, 0.35); g.add(beam); return g; }
    if (r.kind === 'mane') { const c = makeGoldCan(); c.scale.setScalar(0.8); return c; }
    if (r.kind === 'ice') {
      const vest = (r.amt ?? 100) >= 100;
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(vest ? 0.3 : 0.22, vest ? 0.2 : 0.15, 0.36, 14), new THREE.MeshStandardMaterial({ color: vest ? '#9fe0ff' : '#ffffff', roughness: 0.6 })); cup.position.y = 0.95; g.add(cup);
      const top = vest ? new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 10), new THREE.MeshStandardMaterial({ color: '#dff4ff', emissive: '#9fe0ff', emissiveIntensity: 0.8, roughness: 0.3 }))
        : new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.07, 14), new THREE.MeshStandardMaterial({ color: '#e8283c', emissive: '#ff4a5c', emissiveIntensity: 0.35, roughness: 0.25 })); // freeze cup: frozen red top
      top.position.y = vest ? 1.18 : 1.15; g.add(top);
      return g;
    }
    if (r.kind === 'fit') {
      const m = new THREE.MeshStandardMaterial({ color: '#ff8ad8', roughness: 0.8 });
      const torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.7, 0.1), m); torso.position.y = 1.1; g.add(torso);
      for (const sx of [-1, 1]) { const sl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.1), m); sl.position.set(sx * 0.4, 1.33, 0); sl.rotation.z = sx * -0.5; g.add(sl); }
      return g;
    }
    // your own MEMPHYS machine, in gold, with the same front as the street machines (Jack's art, 5 Dec 2026):
    // 0.9 x 1.8 keeps the art's 473:952 face unstretched
    const gold = new THREE.MeshStandardMaterial({ color: '#c8901e', roughness: 0.35, metalness: 0.4 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.8, 0.8), [gold, gold, vendBlackM, gold, vendFrontM, gold]);
    body.position.y = 0.9; body.castShadow = true; g.add(body);
    return g;
  }
  // the rewards line up along the sidewalk in front of the door, walking away from the garage bay
  function homeSpot(h: HomeDef, k: number) {
    const fx = Math.sin(h.faceYaw), fz = Math.cos(h.faceYaw), sx = Math.cos(h.faceYaw), sz = -Math.sin(h.faceYaw);
    const away = -Math.sign((h.bay.x - h.door.x) * sx + (h.bay.z - h.door.z) * sz) || 1;
    const o = away * (1.8 + 1.5 * k);
    return { x: h.door.x + fx * 1.1 + sx * o, z: h.door.z + fz * 1.1 + sz * o };
  }
  // the exclusive rides the records unlock, parked by your first place (once a session; they're yours for good)
  const unlockedRides = new Set<string>();
  function parkUnlock(id: string, body: string, name: string) {
    if (unlockedRides.has(id) || !SPEC.get(id)) return;
    const h = homes.find((q) => save.owned.includes(q.id)); if (!h) return;
    unlockedRides.add(id);
    const yaw = bayYaw(h.bay), off = id === 'velari' ? 8 : id === 'bluff-v8' ? 22 : 15;
    const v = rosterVeh(id, h.bay.x + Math.sin(yaw) * off, h.bay.z + Math.cos(yaw) * off, yaw, body);
    v.name = name; v.home = false;
  }
  function canReward(r: CanReward, fresh: boolean) {
    if (r.cash && fresh) { save.cash += r.cash; save.earned += r.cash; }
    if (r.unlock === 'royal' && !save.goldBlue) { save.goldBlue = true; paintGold(); }
    if (r.unlock === 'royal') parkUnlock('furnace-gt', '#e8b830', 'ROYAL FURNACE GT');
    if (r.unlock === 'velari') parkUnlock('velari', '#141418', 'VINYL VELARI');
    if (!r.kind) { writeSave(save); return; }
    const k = CAN_REWARDS.filter((q) => q.kind).indexOf(r);
    for (const h of HOME_DEFS) {
      const key = `${h.id}:${r.at}:${k}`;
      if (!save.owned.includes(h.id) || homePicks.has(key)) continue;
      homePicks.add(key);
      const q = homeSpot(h, k), obj = rewardObj(r);
      if (r.kind === 'stand') { obj.rotation.y = h.faceYaw; C.addBox(q.x - 0.6, q.z - 0.6, q.x + 0.6, q.z + 0.6, 1.8); }
      addPick({ kind: r.kind, t: r.t, b: r.b, amt: r.amt, name: r.name, free: r.kind === 'stand', x: q.x, z: q.z }, obj, r.kind !== 'stand');
    }
  }
  // 60% Knowledge: Big Blue in deep aquifer blue with a pearl finish (the gold paint, if you have it, wins)
  function paintAquifer() {
    const c = '#14708e';
    if (blue.paint) { blue.paint.color.set(c); blue.paint.metalness = 0.5; blue.paint.roughness = 0.3; }
    blue.paintBase.set(c);
  }
  function paintGold() {
    const c = '#e8b830';
    if (blue.paint) { blue.paint.color.set(c); blue.paint.metalness = 0.7; blue.paint.roughness = 0.25; }
    blue.paintBase.set(c);
  }
  const vinylHave = () => explore?.vinylCount ?? 0;
  const homeRewards = () => { for (const r of CAN_REWARDS) if (vinylHave() >= r.at) canReward(r, false); if (explore?.ex.unlocks.includes('veh:bluff-king')) exUnlock('veh:bluff-king'); };
  // MAYHEM lends a blaster for a run (and full water for it), then puts everything back the way it was. The lent one
  // never reaches the save: save.carried is left alone, and a run's end takes it back out of both lists
  let lent: { b: number; had: boolean; ammo: number; wpn: number } | null = null;
  function lendBlaster(b: number | null) {
    if (b === null) {
      if (!lent) return;
      const L = lent; lent = null;
      if (L.had) ammo[L.b] = L.ammo;
      else { carried = carried.filter((q) => q !== L.b); save.carried = save.carried.filter((q) => q !== L.b); }
      if (wpn !== L.wpn) equip(L.wpn < 0 || carried.includes(L.wpn) ? L.wpn : -1, false);
      return;
    }
    if (lent) lendBlaster(null);
    lent = { b, had: carried.includes(b), ammo: ammo[b], wpn };
    if (!lent.had) carried = [...carried, b];
    ammo[b] = BLASTERS[b].max; equip(b, false);
  }
  // open harbor water off the Mud Island launch, for River Ruckus
  function harborSpots() {
    const out: { x: number; z: number }[] = [];
    if (!mudLaunch || !world.waterAt) return out;
    const w = world.waterAt;
    for (let dz = -160; dz <= 160; dz += 40) for (let dx = -20; dx >= -80; dx -= 12) {
      const x = mudLaunch.x + dx, z = mudLaunch.z + dz;
      if ([[0, 0], [14, 0], [-14, 0], [0, 14], [0, -14]].every(([a, b]) => w(x + a, z + b))) { out.push({ x, z }); break; }
    }
    return out;
  }
  // the exploration layer's exclusive rides: all 36 Unique Stunt Jumps park the King of the Bluff V8 at your place
  function exUnlock(u: string) { if (u === 'veh:bluff-king') parkUnlock('bluff-v8', '#7a1020', 'KING OF THE BLUFF V8'); }

  // ---------- stunt ramps: hit one fast, fly, land it. Each spot pays once more the first time you clear it.
  for (const r of RAMPS) scene.add(makeRamp(r));
  // touching down after air control: how it lands. Wheels down (within about 35 degrees) is a landing; on its side or
  // nose is a rough one (damage, speed gone); on the roof is a wreck of a landing. Spins, flips and rolls finished
  // before a wheels-down landing are tricks, paid with the jump
  const wrapPi = (a: number) => { a = (a + Math.PI) % (Math.PI * 2); if (a < 0) a += Math.PI * 2; return a - Math.PI; };
  function airLand(car: Veh, tough: number, hard = 0): { rough: boolean; trick: string; pay: number } {
    const tp = wrapPi(car.ap ?? 0), tr = wrapPi(car.roll), tilt = Math.max(Math.abs(tp), Math.abs(tr));
    const spins = Math.round(Math.abs(car.airYaw ?? 0) / Math.PI), flips = Math.round(Math.abs(car.airFlip ?? 0) / (Math.PI * 2)), rolls = Math.round(Math.abs(car.airRoll ?? 0) / (Math.PI * 2));
    // what's left of the spin when it lands: square to the way it's going (forward or backward) or skewed
    const yawOff = Math.abs(wrapPi(Math.abs(car.airYaw ?? 0) - spins * Math.PI));
    const arv = car.arv ?? 0, apv = car.apv ?? 0;
    car.ap = 0; car.apv = 0; car.arv = 0; car.airYaw = 0; car.airFlip = 0; car.airRoll = 0;
    car.tumble = undefined; car.model.root.userData.tipY = 0;
    // a car that comes down tipped over, still turning hard, or sliding sideways doesn't get put back on its tires:
    // it lands on whatever corner hits first and rocks, rolls or flips from there (Jack: "just like in GTA")
    const sideways = Math.abs(car.lat) > 11;
    if (canTip(car) && (tilt > 0.5 || Math.abs(arv) > 3 || Math.abs(apv) > 3.5 || sideways)) {
      startTip(car, tr, tp, arv * 0.6 - (sideways ? car.lat * 0.1 : 0), apv * 0.5, hard);
      if (car === cur && (tilt > 1.2 || sideways)) autoClip('BIG CRASH');
      return { rough: true, trick: '', pay: 0 };
    }
    car.roll = tr * 0.15; car.rv = 0; car.pv = (car.pv ?? 0) + tp * 2;
    if (tilt > 2.1) {
      Sound.sfx('crash', 0.7); feelHit(1); damage(car, 30 / tough); car.v *= 0.15; car.lat *= 0.2;
      if (car === cur) { autoClip('BIG CRASH'); if (isTwo(car.model.style.kind)) wipeout = true; }
      toast('WIPEOUT!', 'LAND IT WHEELS DOWN', 1800);
      return { rough: true, trick: '', pay: 0 };
    }
    if (tilt > 0.6) {
      Sound.sfx('crash', 0.5); feelHit(0.6); damage(car, (6 + tilt * 8) / tough); car.v *= 0.6; car.lat *= 0.5;
      if (!car.launch) toast('ROUGH LANDING', 'LEVEL IT OUT BEFORE IT TOUCHES DOWN', 1400);
      return { rough: true, trick: '', pay: 0 };
    }
    const names: string[] = []; let pay = 0;
    if (spins > 0 && yawOff < 0.6) { names.push(`${spins * 180}`); pay += spins * 75; }
    if (flips > 0) { names.push(flips > 1 ? `${flips}X FLIP` : 'FLIP'); pay += flips * 200; }
    if (rolls > 0) { names.push(rolls > 1 ? `${rolls}X BARREL ROLL` : 'BARREL ROLL'); pay += rolls * 200; }
    return { rough: false, trick: names.join(' + '), pay };
  }
  // ---------- rollovers (tumble.ts): a car (not a bike, a boat or an aircraft) that lands tipped over rocks on its
  // edges and settles on whatever face it runs out of turn on. Every face it slaps dents that side of the body and
  // costs it health; stuck on its side or roof, steering rocks it back over (or get out)
  const canTip = (v: Veh) => !isTwo(v.model.style.kind) && !isBoat(v.model.style.kind) && !isHeli(v) && !flying.has(v) && v !== trolley && v !== rc.car && !v.model.root.userData.selfDriven;
  function startTip(v: Veh, r: number, p: number, rv: number, pv: number, hard: number) {
    v.tumble = { rv, pv, still: 0, stuck: false, told: false };
    v.roll = r; v.ap = p; v.rv = 0;
    // the first touch: the corner it came down on
    tipHit(v, { w: hard / 3 + Math.abs(rv) * 0.4, ...faceDown(r, p) }, true);
  }
  function tipHit(v: Veh, h: { w: number; face: Face; side: number }, first = false) {
    const b = boxOf(v.model.root, v.model.width, v.model.length), H = (specOf(v.model.style)?.h ?? HANDLING[v.model.style.kind] ?? HANDLING.sedan).tough;
    const k = Math.min(1, h.w / 7), mine = v === cur && mode === 'car';
    if (h.w < 1 && !first) return;
    const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw), rx = Math.cos(v.yaw), rz = -Math.sin(v.yaw);
    damage(v, (2 + h.w * 2.6) / H, !mine);
    Sound.sfx('crash', Math.min(0.75, 0.2 + h.w / 14), 0.8 + Math.random() * 0.3);
    if (mine) { feelHit(Math.min(1, h.w / 8)); if (h.w > 3) hurt((h.w - 3) * 0.8); }
    if (h.face === 'side') dentAt(v, v.x + rx * h.side * b.hw, v.z + rz * h.side * b.hw, -rx * h.side, -rz * h.side, k, 0.9);
    else if (h.face === 'roof') { for (const s of [0.5, -0.5]) dentAt(v, v.x + fx * s, v.z + fz * s, 0, 0, k * 0.8, b.h - 0.1, -1); }
    else if (h.face === 'nose' || h.face === 'tail') { const e = h.face === 'nose' ? 1 : -1; dentAt(v, v.x + fx * e * b.hl, v.z + fz * e * b.hl, -fx * e, -fz * e, k); }
    else if (h.w > 5 && v.flat < 0 && Math.random() < 0.35) flatTire(v, -1, !mine);
  }
  // every frame in driveCar while it's rocking or stuck (steer: the player's steering, to rock it back over)
  function tipDrive(v: Veh, dt: number, steer: number, side: number) {
    const t = v.tumble!, b = boxOf(v.model.root, v.model.width, v.model.length), u = upY(v.roll, v.ap ?? 0);
    let rock = 0;
    if (u < 0.8 && Math.hypot(v.v, v.lat) < 4 && Math.abs(steer) > 0.2 && !v.dead) {
      // on its side either way of the stick rocks it back onto its wheels; on its roof the stick picks the way
      const d = u > -0.5 ? (Math.sign(-Math.sin(v.roll) * Math.cos(v.ap ?? 0)) || 1) : Math.sign(steer);
      rock = d * 13 * Math.abs(steer);
    }
    // skidding sideways on its wheels: the tires' grab (side, m/s2) acts low on the body and the high center of mass
    // keeps going, so it tips toward the skid; hard enough and it trips over
    const trip = Math.cos(v.roll) > 0.2 ? side * b.c / b.kr : 0;
    const o = tipStep(v, t, b, dt, { rock, trip });
    for (const h of o.hits) tipHit(v, h);
    v.rv = 0;
    v.model.root.userData.tipY = tipLift(b, v.roll, v.ap ?? 0);
    if (o.settled === 'wheels') endTip(v);
    else if (o.settled === 'stuck') {
      t.stuck = true;
      if (!t.told && v === cur && mode === 'car') {
        t.told = true; Sound.sfx('clang', 0.5, 0.6);
        const f = faceDown(v.roll, v.ap ?? 0).face;
        toast(f === 'roof' ? 'ON ITS ROOF!' : f === 'side' ? 'ON ITS SIDE!' : 'STUCK!', v.dead ? 'THIS ONE ISN\'T GOING ANYWHERE. GET OUT.' : `STEER LEFT OR RIGHT TO ROCK IT BACK OVER${Input.touch ? '' : ' (A / D)'}, OR GET OUT`, 3200);
      }
    } else if (Math.abs(t.rv) + Math.abs(t.pv) > 0.4) t.stuck = false;
  }
  function endTip(v: Veh) {
    const was = v.tumble?.stuck;
    // flipped end over end and rolled back over: upright, just facing the other way round
    if (Math.cos(v.roll) < 0 && Math.cos(v.ap ?? 0) < 0) { v.yaw += Math.PI; v.v = -v.v; v.lat = -v.lat; }
    v.roll = 0; v.ap = 0; v.rv = 0; v.pv = 0; v.tumble = undefined; v.model.root.userData.tipY = 0;
    if (was && v === cur && mode === 'car') { toast('BACK ON ITS WHEELS', '', 1200); Sound.sfx('land', 0.6); }
  }
  function stuntLand(car: Veh, hardness: number, how?: { rough: boolean; trick: string; pay: number }) {
    const L = car.launch; car.launch = null;
    // a trick off a small hop (no ramp, or too short to count as a jump) is still paid on its own
    const trickOnly = () => {
      if (!how || !how.trick || how.pay <= 0) return;
      save.cash += how.pay; save.earned += how.pay; writeSave(save);
      toast(how.trick, `CLEAN LANDING · +$${how.pay}`, 1800); Sound.sfx('pickup', 0.6);
    };
    if (!L) { trickOnly(); return; }
    const dist = Math.hypot(car.x - L.x, car.z - L.z), air = car.airT;
    // a Unique Stunt Jump (real map): judged and paid by the exploration layer, even when it falls short
    const unique = REAL && L.ramp >= 0 && explore ? explore.jumpLand(L.ramp, dist, air, L.peak ?? 0) : '';
    if (air < 0.5 || dist < 8) { trickOnly(); return; }
    const clean = hardness < 13 && Math.abs(car.lat) < 4 && !how?.rough;
    let bonus = Math.round(dist * 1.5 + air * 30) + (how?.pay ?? 0);
    if (clean) bonus = Math.round(bonus * 1.5);
    save.jumps++; save.bestAir = Math.max(save.bestAir, +air.toFixed(1)); save.bestJump = Math.max(save.bestJump, Math.round(dist));
    const ramp = REAL ? undefined : RAMPS[L.ramp];
    let first = unique ? ` · ${unique}` : '';
    if (ramp && dist >= ramp.need && !save.stunts.includes(ramp.id)) {
      save.stunts.push(ramp.id); bonus += 100;
      first = ` · STUNT SPOT ${save.stunts.length}/${RAMPS.length}: ${ramp.name} +$100`;
    }
    save.cash += bonus; save.earned += bonus; writeSave(save);
    toast(!REAL && save.stunts.length === RAMPS.length && first ? 'EVERY STUNT SPOT CLEARED!' : how?.trick ? `BIG AIR · ${how.trick}!` : clean ? 'BIG AIR, CLEAN LANDING!' : how?.rough ? 'BIG AIR, ROUGH LANDING' : 'BIG AIR!', `${air.toFixed(1)} S IN THE AIR · ${Math.round(dist)} M · +$${bonus}${first}`, first ? 3600 : 2400);
    Sound.sfx(first ? 'ding' : 'pickup', 0.6);
    if (car === cur && (unique || air >= 1.2 || how?.trick)) autoClip('STUNT JUMP');
  }

  // ---------- living streets: siren trucks on call, Engine 9, shop clerks and street vendors, the litterbug,
  // fender benders, and people reacting to what happens around them
  const services = new Services(scene, C, {
    say: (who, line, x, y, z, ms) => say(who, line, () => new THREE.Vector3(x, y, z), ms ?? 2600),
    spray: (x, y, z, dx, dy, dz) => water.shoot(x, y, z, dx, dy, dz, 10, { npc: true, size: 0.06, spread: 0.12 }),
    release: (rig, x, z) => {
      scene.add(rig.root); rig.root.position.set(x, 0, z);
      const r = nearestRoad(x, z).road;
      const side = (Math.sign(r.axis === 'x' ? z - r.c : x - r.c) || 1) as 1 | -1;
      traffic.addPed(rig, r, side, x, z);
    },
    reward: (kind, by) => {
      if (by !== 'you') return;
      const cash = kind === 'fire' ? 40 : 30;
      save.cash += cash; save.earned += cash; save.helped++; writeSave(save);
      toast('GOOD LOOKING OUT', `${kind === 'fire' ? 'YOU PUT OUT THE GRILL BEFORE ENGINE 9 GOT THERE' : 'A COLD ONE FOR SOMEBODY WILTING IN THE HEAT'} · +$${cash}`, 2600);
      Sound.sfx('ding', 0.6);
    },
  }, puffTex);
  services.nav = realTraffic; // and so do the siren trucks
  // Engine 9 waits on Carnes Ave: take it, hold FIRE for the roof cannon, HORN for the sirens
  const eng = makeEngine();
  const engine = addVeh(eng.model, ENGINE_SPOT.x, ENGINE_SPOT.z, ENGINE_SPOT.yaw, 'ENGINE 9');
  engine.cannon = eng.nozzle!; engine.lights = eng.lights; flash(eng.lights, false, 0);
  let cannonT = 0;
  { const t = makeTag('ENGINE 9 · BLUFF CITY FIRE', '#ffb0a0'); t.position.set(ENGINE_SPOT.x, 4.0, ENGINE_SPOT.z); scene.add(t); }
  engine.model.style.id = 'engine-9';

  // ---------- roster rides with a job: the Porchlight lowrider, the City Loop bus, the Mudlark
  // a curb spot near `a`, between d0 and d1 meters away, with nothing parked on it (anything there is towed)
  const used: { x: number; z: number }[] = [world.carSpawn, ENGINE_SPOT];
  // the curbs to pick from: the whole real street grid on the real map, the parking spots on the old one
  const curbPool = (a: { x: number; z: number }, r: number) => (realTraffic ? realTraffic.curbs(a.x, a.z, 0, r) : world.parking);
  // a car this long fits here: nothing solid along its length, out to the curb side
  // the trolley's track (filled in once it's laid): nothing parks on it
  const trackCells = new Set<string>();
  const onTrack = (x: number, z: number) => trackCells.has(`${Math.round(x / 2)},${Math.round(z / 2)}`);
  const fitsCurb = (p: { x: number; z: number; yaw: number }, len: number) => {
    const fx = Math.sin(p.yaw), fz = Math.cos(p.yaw), rx = -fz, rz = fx;
    for (let t = -len / 2; t <= len / 2 + 0.01; t += len / 4) if (onTrack(p.x + fx * t, p.z + fz * t)) return false;
    for (let t = -len / 2; t <= len / 2 + 0.01; t += len / 4) for (const sd of [-1.1, 0, 1.6]) {
      const x = p.x + fx * t + rx * sd, z = p.z + fz * t + rz * sd;
      if (!C.free(x - 0.5, z - 0.5, x + 0.5, z + 0.5)) return false;
    }
    return true;
  };
  function curbNear(a: { x: number; z: number }, d0: number, d1: number, len = 5.5) {
    // the closest free curb out past d0 (as far as d1, or further out if the blocks near there are all full)
    let ok: typeof world.parking = [];
    for (const k of [1, 3, 8]) { ok = curbPool(a, d1 * k).filter((p) => { const d = Math.hypot(p.x - a.x, p.z - a.z); return d > d0 && d < d1 * k && !used.some((u) => Math.hypot(u.x - p.x, u.z - p.z) < 14) && fitsCurb(p, len); }); if (ok.length) break; }
    const p = ok.sort((q, r) => Math.hypot(q.x - a.x, q.z - a.z) - Math.hypot(r.x - a.x, r.z - a.z))[0];
    if (!p) return null;
    used.push(p);
    for (let i = vehicles.length - 1; i >= 0; i--) { const v = vehicles[i]; if (v.name === 'PARKED' && Math.hypot(v.x - p.x, v.z - p.z) < 9) { scene.remove(v.model.root); vehicles.splice(i, 1); } }
    return p;
  }
  const rosterVeh = (id: string, x: number, z: number, yaw: number, body?: string) => {
    const sp = SPEC.get(id)!;
    return addVeh(makeVehicle({ ...styleOf(sp), ...(body ? { body } : {}) }), x, z, yaw, sp.name);
  };
  // the exploration layer and the record rewards at home (here, once rosterVeh can park the unlocked rides)
  if (REAL) {
    explore = new Explore({
      scene, save, write: () => writeSave(save),
      actor: () => mode === 'car' ? { x: cur.x, z: cur.z, h: cur.y + liftOf(cur.model.root, cur.x, cur.z), mode } : mode === 'board' ? { x: sk.x, z: sk.z, h: sk.y + liftOf(mane.root, sk.x, sk.z), mode } : { x: P.x, z: P.z, h: P.y + liftOf(mane.root, P.x, P.z), mode },
      resolve: (p, r) => C.resolve(p, r),
      water: world.waterAt ? (x, z) => world.waterAt!(x, z) : undefined,
      pay: (n) => { save.cash += n; save.earned += n; },
      spend: (n) => { if (save.cash < n) return false; save.cash -= n; writeSave(save); return true; },
      sidewalk: (x, z) => realTraffic ? realTraffic.sidewalkAt(x, z) : { x, z },
      offRoad: realTraffic ? (x, z) => realTraffic.offRoad(x, z) : undefined,
      solid: (x, z, r) => { C.addCircle(x, z, r); },
      unlocked: (u) => exUnlock(u),
      // MAYHEM
      ride: () => mode === 'car' ? { kind: isBoat(cur.model.style.kind) ? 'boat' : 'car', v: cur.v } : { kind: mode === 'board' ? 'board' : 'foot', v: 0 },
      hurt: (n) => hurt(n),
      down: () => bust.on || dry.on,
      lend: (b) => lendBlaster(b),
      harbor: () => harborSpots(),
      mayhemHud: (h) => { const el = $('mayhemHud'); el.innerHTML = h ?? ''; el.style.display = h ? 'block' : 'none'; document.body.classList.toggle('mayhem', !!h); },
      knowTier: (u) => { if (u === 'livery:aquifer' && !save.goldBlue) paintAquifer(); stats(); },
      openPanel: () => {
        if (!paused) openMenu();
        $('mapBox').style.display = 'none'; $('statsBox').style.display = 'none'; $('exBox').style.display = 'block'; $('mStats').textContent = 'MAP';
        return $('exBox');
      },
      tier: (at, fresh) => {
        const rs = CAN_REWARDS.filter((r) => r.at === at);
        for (const r of rs) canReward(r, fresh);
        const head = rs.find((r) => r.text);
        if (fresh && head) explore?.notify(`${at} VINYL RECORDS!`, at === 99 ? head.text : `NEW AT YOUR PLACE: ${head.text}`, '#ffe9a0', 3800);
        stats();
      },
      changed: () => stats(),
      teleport: (x, z) => { if (mode === 'car') { cur.x = x; cur.z = z; cur.v = 0; } else { if (mode === 'board') boardOff(); P.x = x; P.z = z; P.y = groundAt(x, z); P.vx = P.vz = 0; } },
    });
    stats();
  }
  homeRewards();
  if (save.goldBlue) paintGold();
  // the Porchlight: one parked where you'll find it early (Beale on the real map, the Square on the old one), more in
  // evening traffic. Any Porchlight you get in has its hydraulics
  {
    const p = curbNear(REAL ? world.playerSpawn : { x: -300, z: -255 }, 12, 160);
    if (p) {
      const v = rosterVeh('porchlight', p.x, p.z, p.yaw);
      const t = makeTag('PORCHLIGHT · HYDRAULICS', '#e0b8ff'); t.position.set(p.x, 2.4, p.z); scene.add(t); v.model.root.userData.tagObj = t;
    }
  }
  // the Turnkey Afterhours: one, parked somewhere out of the way, its trunk up and packed with cases of MEMPHYS Water
  {
    const a2 = REAL ? world.playerSpawn : { x: 250, z: 150 };
    const ang = Math.random() * Math.PI * 2;
    const p = curbNear({ x: a2.x + Math.sin(ang) * 500, z: a2.z + Math.cos(ang) * 500 }, 0, 200);
    if (p) rosterVeh('turnkey-afterhours', p.x, p.z, p.yaw);
  }
  const HY_LIFT = 0.55, HY_WB = 3.6;
  function pumpHydraulics(v: Veh, dt: number) {
    const h = v.hy!;
    const f = Input.isDown('fire'), r = Input.isDown('swap');
    // a stiff spring toward up (held) or down (let go): let go from the top and it bounces
    const was = [h.f > HY_LIFT * 0.6, h.r > HY_LIFT * 0.6];
    h.fv += ((f ? HY_LIFT : 0) - h.f) * 140 * dt - h.fv * 6 * dt;
    h.rv += ((r ? HY_LIFT : 0) - h.r) * 140 * dt - h.rv * 6 * dt;
    if ((f && !was[0] && h.fv > 0 && h.f < 0.05) || (r && !was[1] && h.rv > 0 && h.r < 0.05)) Sound.sfx('clang', 0.3, 1.7);
    // both at once, then let go together: the whole car hops off the ground
    if (!f && !r && was[0] && was[1] && !v.air && Math.abs(v.v) < 12) { v.air = true; v.vy = 4.2; v.airT = 0; v.launch = null; Sound.sfx('boost', 0.35, 1.4); }
  }
  function liftBody(v: Veh, dt: number) {
    const h = v.hy!;
    if (v !== cur || mode !== 'car') { h.fv += -h.f * 140 * dt - h.fv * 6 * dt; h.rv += -h.r * 140 * dt - h.rv * 6 * dt; }
    h.f = Math.max(-0.06, Math.min(HY_LIFT + 0.12, h.f + h.fv * dt)); h.r = Math.max(-0.06, Math.min(HY_LIFT + 0.12, h.r + h.rv * dt));
    // the body rides up and tilts; the wheels stay planted
    v.model.root.position.y += (h.f + h.r) / 2;
    v.model.root.rotateX((h.r - h.f) / HY_WB);
    for (const w of v.model.wheels) w.position.y = (w.userData.y0 ?? 0.31) - (w.position.z > 0 ? h.f : h.r);
    const tag = v.model.root.userData.tagObj as THREE.Object3D | undefined; if (tag) tag.visible = !(mode === 'car' && cur === v) && Math.hypot(v.x - tag.position.x, v.z - tag.position.z) < 2;
  }
  // hydraulics come with the car, wherever you got it
  const hyOf = (v: Veh) => { if (v.model.root.userData.hydraulics && !v.hy) v.hy = { f: 0, r: 0, fv: 0, rv: 0 }; };

  // the Mudlark at the Mud Island launch (real map): a little dock on the harbor bank across from the island
  function riverBoat(v: Veh) { return !!world.waterAt && isBoat(v.model.style.kind) && !inRect(POND, v.x, v.z, 2); }
  function riverExit(x: number, z: number) {
    for (let r = 2; r <= 7; r += 1) for (let a = 0; a < 16; a++) { const px = x + Math.sin(a / 16 * Math.PI * 2) * r, pz = z + Math.cos(a / 16 * Math.PI * 2) * r; if (!world.waterAt!(px, pz)) return { x: px, z: pz }; }
    return null;
  }
  let mudLaunch: { x: number; z: number } | null = null;
  if (REAL && realData && world.waterAt) {
    const mk = (realData as RealData).pois.find((q) => /Mud Island/.test(q.n)) ?? { x: -5051, z: -1930 };
    // walk west from the marker to the water's edge
    let x = mk.x; const z = mk.z;
    for (let k = 0; k < 300 && !world.waterAt(x, z); k++) x -= 1;
    if (world.waterAt(x, z)) {
      const wood = new THREE.MeshStandardMaterial({ color: '#8a6a44', roughness: 0.9 });
      const dock = new THREE.Mesh(new THREE.BoxGeometry(9, 0.25, 2.6), wood); dock.position.set(x + 0.5, 0.2, z); dock.castShadow = dock.receiveShadow = true; scene.add(dock);
      addFloor([x - 4, z - 1.3, x + 5, z - 1.3, x + 5, z + 1.3, x - 4, z + 1.3], 0.33); // you walk out on it (and climb up onto it from the water)
      for (const dx of [-3.8, 0.5, 4.6]) for (const dz of [-1.2, 1.2]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.4), wood); post.position.set(x + dx, 0.3, z + dz); scene.add(post); }
      const t = makeTag('MUD ISLAND LAUNCH · MUDLARK', '#bff4ff'); t.position.set(x + 4, 2.8, z); scene.add(t);
      rosterVeh('mudlark', x - 6, z + 3.2, -Math.PI / 2);
      mudLaunch = { x: x + 4, z };
    }
  }
  // the other boats: the Wake Breaker and River Watch tied up off the launch, the Backwater somewhere quieter down the bank
  if (mudLaunch && world.waterAt) {
    const wx = mudLaunch.x - 10, wz = mudLaunch.z;
    if (world.waterAt(wx, wz - 3.4)) rosterVeh('wake-breaker', wx, wz - 3.4, -Math.PI / 2);
    if (world.waterAt(wx - 9, wz)) rosterVeh('river-watch', wx - 9, wz, -Math.PI / 2);
    // the little boats tied up along the launch too
    for (const [i, nm] of ['BASS BOAT', 'DINGHY', 'PADDLE PUP'].entries()) {
      const bx = wx - 2, bz = wz + 5 + i * 3.6;
      if (world.waterAt(bx, bz)) addVeh(makeVehicle(VEHICLES.find((v) => v.name === nm)!), bx, bz, -Math.PI / 2, nm);
    }
    for (const dz of [2200, -2200, 1400, -1400]) {
      let x = mudLaunch.x; const z = mudLaunch.z + dz;
      for (let k = 0; k < 600 && !world.waterAt(x, z); k++) x -= 1;
      // out past the shallows: open water all around the hull
      const bx = x - 20, wet = (px: number, pz: number) => world.waterAt!(px, pz);
      if (wet(bx, z) && wet(bx + 8, z) && wet(bx - 8, z) && wet(bx, z + 6) && wet(bx, z - 6)) { rosterVeh('backwater', bx, z, -Math.PI / 2); break; }
    }
  } else if (!REAL) addVeh(makeVehicle(styleOf(SPEC.get('wake-breaker')!)), -100, 104, Math.PI, 'WAKE BREAKER');

  // ---------- off the road: a spot on the sidewalk side of a curb near `a`, clear of walls, for things that don't drive
  function offCurb(a: { x: number; z: number }, d1: number, room = 3.5) {
    const p = curbNear(a, 0, d1, 7);
    if (!p) return null;
    const sx = Math.cos(p.yaw), sz = -Math.sin(p.yaw);
    for (const k of [9, 7, 5]) {
      const x = p.x - sx * k, z = p.z - sz * k;
      if (C.free(x - room, z - room, x + room, z + room) && !world.waterAt?.(x, z)) return { x, z, yaw: p.yaw };
    }
    return p;
  }
  // the Fieldhopper Hull: a wrecked prop plane off by the Fairgrounds, left where it came down. Not a ride
  {
    const p = offCurb(REAL ? { x: 1900, z: 850 } : { x: -40, z: 130 }, 260);
    if (p) {
      const m = makeFieldhopper(styleOf(SPEC.get('fieldhopper-hull')!), true);
      m.root.position.set(p.x, 0, p.z); m.root.rotation.y = p.yaw + 0.7; scene.add(m.root);
      C.addCircle(p.x, p.z, 2.2);
      const t = makeTag('FIELDHOPPER HULL', '#e8d7a0'); t.position.set(p.x, 3.4, p.z); scene.add(t);
    }
  }
  // the Sandskipper: one dune buggy, parked off by the Fairgrounds lot
  {
    const p = curbNear(REAL ? { x: 1900, z: 850 } : { x: -40, z: 130 }, 20, 300);
    if (p) rosterVeh('sandskipper', p.x, p.z, p.yaw);
  }

  // ---------- the sky: the Parcel Heavy crossing over now and then, Channel Seven circling whatever's going on (you
  // flying the Skymane included), Metro Air over you once the heat gets high. The two helicopters can be soaked until
  // their engines flood, or rammed (Jack, 5 Dec 2026): then they go down spinning and lie smoking where they land
  const sky = {
    jet: null as THREE.Group | null, jetT: 25 + Math.random() * 30, jv: { x: 0, z: 0 }, jetPassed: false,
    news: makeHeli('news'), newsA: 0, newsC: { x: 0, z: 0 },
    air: makeHeli('police'), airA: 0, airOn: 0, airLost: 0,
    beam: null as THREE.Mesh | null,
  };
  {
    const c = sky.air.userData.cone as THREE.Mesh; sky.air.remove(c); sky.beam = c; c.position.set(0, 0, 0); c.visible = false; scene.add(c);
    sky.air.visible = false; scene.add(sky.news, sky.air);
    // where the news crew hangs out when nothing's on: the busiest part of town
    sky.newsC = REAL ? { x: -4760, z: -1060 } : { x: 60, z: 60 };
    sky.news.position.set(sky.newsC.x, 70, sky.newsC.z);
  }
  // a helicopter up there: how much water its engine can take (hp), going down / lying wrecked, back after a while
  type SkyHeli = { g: THREE.Group; name: string; hp: number; down: boolean; vy: number; wreckT: number; back: number; px: number; py: number; pz: number; vx: number; vyy: number; vz: number; smokeT: number; bump: number; heatAt: number; said: number; dead?: boolean };
  const skyHeli = (g: THREE.Group, name: string): SkyHeli => ({ g, name, hp: 100, down: false, vy: 0, wreckT: 0, back: 0, px: g.position.x, py: g.position.y, pz: g.position.z, vx: 0, vyy: 0, vz: 0, smokeT: 0, bump: 0, heatAt: -1e9, said: -1e9 });
  const SKY_H = [skyHeli(sky.news, 'CHANNEL SEVEN'), skyHeli(sky.air, 'METRO AIR')];
  // how fast Metro Air can follow you (m/s) at each heat level: a fast car on a long street gets out of its light
  const AIR_TOP = [0, 0, 0, 0, 24, 28, 33];
  const skyPuff = (x: number, y: number, z: number, dark: boolean) => {
    const p = puffs[puffI++ % puffs.length]; p.s.position.set(x, y, z);
    (p.s.material as THREE.SpriteMaterial).color.set(dark ? '#3a3632' : '#e4e0da');
    p.t = 0; p.vx = (Math.random() - 0.5) * 0.8; p.vz = (Math.random() - 0.5) * 0.8; p.s.visible = true;
  };
  // where a helicopter's body is: the cabin, and a point down the tail boom
  const skyParts = (s: SkyHeli) => { const q = s.g.position, yaw = s.g.rotation.y; return [[q.x, q.y, q.z, 2.4], [q.x - Math.sin(yaw) * 3.6, q.y + 0.3, q.z - Math.cos(yaw) * 3.6, 1.2]]; };
  // water on one: its engine takes it on. Returns true when the drop hit it
  function skyWet(h: WetHit) {
    for (const s of SKY_H) {
      if (!s.g.visible || s.down) continue;
      const burst = h.power >= 4;
      if (!skyParts(s).some(([x, y, z, r]) => (h.x - x) ** 2 + (h.y - y) ** 2 + (h.z - z) ** 2 < (r + (burst ? 1.2 : 0.2)) ** 2)) continue;
      const now = performance.now();
      s.hp -= burst ? 12 : h.power * 0.8;
      hitConfirm(h.x, h.y, h.z, burst);
      if (now - s.said > 6000) { s.said = now; toast(s.name, 'SOAKED! THEIR ENGINE IS TAKING ON WATER', 1400); }
      if (now - s.heatAt > 12000) { s.heatAt = now; addHeat(2); }
      if (s.hp <= 0) skyDown(s, 'soak');
      return true;
    }
    return false;
  }
  function skyDown(s: SkyHeli, why: 'soak' | 'ram') {
    s.down = true; s.vy = Math.min(0, s.vyy); s.wreckT = 0; s.hp = 0;
    if (s.g === sky.air && sky.beam) sky.beam.visible = false;
    toast(`${s.name} IS GOING DOWN!`, why === 'ram' ? 'MID-AIR HIT. BOTH BIRDS FELT THAT ONE' : 'WATER IN THE INTAKE. THE ENGINE QUIT', 2400);
    Sound.sfx('crash', 0.7, 0.6); Sound.sfx('drain', 0.5, 0.7);
    addHeat(s.g === sky.air ? 12 : 6);
    // a helicopter takedown: slow motion as it starts down, and the fall can be watched again
    cine.slow.fire('CHOPPER DOWN', 1800, 0.3, 20000, true);
    cine.replay.mark(`${s.name} DOWN`, s.g, 2, 3.2);
  }
  // falling, then lying where it came down; gone and back on duty once you're well away
  function skyFall(s: SkyHeli, dt: number, now: number) {
    const g = s.g, q = g.position, a = actorPos();
    if (s.wreckT === 0) {
      s.vy -= 12 * dt; q.y += s.vy * dt; q.x += s.vx * dt; q.z += s.vz * dt; s.vx *= 1 - dt * 0.4; s.vz *= 1 - dt * 0.4;
      g.rotation.y += dt * 4.5; g.rotation.z = Math.sin(now / 160) * 0.25; g.rotation.x = 0.25;
      (g.userData.rotor as THREE.Object3D).rotation.y += dt * 12;
      s.smokeT -= dt; if (s.smokeT <= 0) { s.smokeT = 0.05; skyPuff(q.x, q.y + 0.8, q.z, true); }
      if (q.y <= 1.35) {
        q.y = 1.35; s.wreckT = 0.001; g.rotation.set(0, g.rotation.y, 0.55);
        const d = Math.hypot(q.x - a.x, q.z - a.z);
        Sound.sfx('crash', Math.max(0.2, 1 - d / 120), 0.55); water.burst(q.x, 0.6, q.z, 3); shake = Math.max(shake, Math.max(0, 0.9 - d / 60));
        if (mode === 'foot' && d < 7) { hurt(15); toast('LOOK OUT!', `${s.name} CAME DOWN RIGHT BESIDE YOU`, 1600); }
        if (world.waterAt?.(q.x, q.z)) s.wreckT = 20; // into the river: it sinks
        else toast(`${s.name} IS DOWN`, 'SOAKED OUT OF THE SKY. NOBODY HURT, JUST WET AND EMBARRASSED', 2200);
      }
      return;
    }
    s.wreckT += dt;
    if (world.waterAt?.(q.x, q.z)) { q.y -= dt * 1.5; if (q.y < -4) g.visible = false; }
    else { s.smokeT -= dt; if (s.smokeT <= 0) { s.smokeT = 0.18; skyPuff(q.x, 2.2, q.z, s.wreckT < 12); } }
    if (s.wreckT > 25 && Math.hypot(q.x - a.x, q.z - a.z) > 120) { g.visible = false; s.back = g === sky.news ? 40 : 1; s.wreckT = 0; s.down = false; s.hp = 100; g.rotation.set(0, 0, 0); s.dead = true; }
  }
  // the Skymane into one of them, mid-air: both take it
  function skyRam(s: SkyHeli, dt: number) {
    s.bump = Math.max(0, s.bump - dt);
    if (s.down || !s.g.visible || s.bump > 0 || mode !== 'car' || !isHeli(cur) || !cur.air || cur.dead) return;
    const me = { x: cur.x, y: cur.y + 1.6, z: cur.z };
    for (const [x, y, z, r] of skyParts(s)) {
      const dx = me.x - x, dy = me.y - y, dz = me.z - z, d = Math.hypot(dx, dy, dz), lim = r + 3.6;
      if (d >= lim) continue;
      const mvx = Math.sin(cur.yaw) * cur.v, mvz = Math.cos(cur.yaw) * cur.v;
      const rs = Math.hypot(mvx - s.vx, cur.vy - s.vyy, mvz - s.vz);
      const n = d || 1;
      cur.x += (dx / n) * (lim - d + 0.5); cur.z += (dz / n) * (lim - d + 0.5); cur.v *= -0.4; cur.vy += (dy / n) * 3;
      s.bump = 0.8; shake = 0.9; Sound.sfx('crash', 1, 0.8);
      s.hp -= 45 + rs * 3;
      damage(cur, 18 + rs * 2.2);
      if (s.hp <= 0) { s.vx -= mvx * 0.3; s.vz -= mvz * 0.3; skyDown(s, 'ram'); }
      else toast('ROTOR CLASH!', `YOU CLIPPED ${s.name}. THEY FELT IT, AND SO DID YOU`, 1800);
      return;
    }
  }
  const spinHeli = (h: THREE.Group, dt: number, now: number) => {
    (h.userData.rotor as THREE.Object3D).rotation.y += dt * 28; (h.userData.tail as THREE.Object3D).rotation.x += dt * 40;
    const on = Math.floor(now / 450) % 2 === 0; (h.userData.red as THREE.MeshBasicMaterial).color.set(on ? '#ff2a2a' : '#300000'); (h.userData.blue as THREE.MeshBasicMaterial).color.set(on ? '#200000' : (h === sky.news ? '#ffffff' : '#2a6aff'));
  };
  function aircraftStep(dt: number, now: number) {
    const a = actorPos();
    // the cargo jet: in from one side, low over the skyline, out the other
    if (!sky.jet) {
      sky.jetT -= dt;
      if (sky.jetT <= 0) {
        const g = makeParcelHeavy(), ang = Math.random() * Math.PI * 2, off = (Math.random() - 0.5) * 260;
        const dx = Math.sin(ang), dz = Math.cos(ang);
        g.position.set(a.x - dx * 1100 + dz * off, 150 + Math.random() * 40, a.z - dz * 1100 - dx * off);
        g.rotation.y = ang; scene.add(g); sky.jet = g; sky.jv = { x: dx * 75, z: dz * 75 }; sky.jetPassed = false;
      }
    } else {
      const g = sky.jet; g.position.x += sky.jv.x * dt; g.position.z += sky.jv.z * dt;
      (g.userData.blink as THREE.MeshBasicMaterial).color.set(Math.floor(now / 600) % 2 ? '#ff2a2a' : '#300000');
      const d = Math.hypot(g.position.x - a.x, g.position.z - a.z);
      if (!sky.jetPassed && d < 260) { sky.jetPassed = true; Sound.sfx('boost', 0.22, 0.3); }
      if (sky.jetPassed && d > 1300) { scene.remove(g); sky.jet = null; sky.jetT = 80 + Math.random() * 70; }
    }
    // the two helicopters: how fast each is going (for a ram), down and wrecked, back on duty
    const alt = heliAlt();
    for (const s of SKY_H) {
      const q = s.g.position;
      s.vx = (q.x - s.px) / Math.max(dt, 1e-3); s.vyy = (q.y - s.py) / Math.max(dt, 1e-3); s.vz = (q.z - s.pz) / Math.max(dt, 1e-3);
      if (dt <= 0) s.vx = s.vyy = s.vz = 0;
      if (s.down) skyFall(s, dt, now);
      else if (s.dead) { s.back -= dt; if (s.back <= 0) { s.dead = false; if (s.g === sky.news) { s.g.visible = true; q.set(sky.newsC.x + 600, 75, sky.newsC.z + 600); } } }
      else {
        skyRam(s, dt);
        // soaked but still up: it smokes white, then dark
        if (s.hp < 60 && s.g.visible) { s.smokeT -= dt; if (s.smokeT <= 0) { s.smokeT = s.hp < 30 ? 0.08 : 0.25; skyPuff(q.x, q.y + 0.9, q.z, s.hp < 30); } }
      }
      s.px = q.x; s.py = q.y; s.pz = q.z;
    }
    const [newsS, airS] = SKY_H;
    // Channel Seven: over whatever's happening (a run, a jam, a chase, you up in the Skymane) or over downtown when it's quiet
    if (!newsS.down && !newsS.dead) {
      const ev = run.on || jam.on || heat.level >= 2 || alt > 8 ? { x: a.x, z: a.z } : sky.newsC;
      sky.newsA += dt * (alt > 8 ? 0.3 : 0.18);
      const rr = alt > 8 ? 45 : 70, nx = ev.x + Math.sin(sky.newsA) * rr, nz = ev.z + Math.cos(sky.newsA) * rr;
      const h = sky.news.position, k = Math.min(1, dt * (alt > 8 ? 0.7 : 0.4));
      h.x += (nx - h.x) * k; h.z += (nz - h.z) * k; h.y += ((alt > 8 ? Math.max(30, alt + 14) : 75) - h.y) * Math.min(1, dt * 0.4);
      sky.news.rotation.y = sky.newsA + Math.PI / 2; sky.news.rotation.z = -0.12;
      spinHeli(sky.news, dt, now);
    }
    // Metro Air: heat 4 and up. It flies in from out of town and keeps its light on you. While the light's on you
    // (it's over you, within 40 m) you're seen: the stars don't cool off and the car wash won't take you. It flies no
    // faster than AIR_TOP for the heat level, so a fast car down a long street can outrun it, and soaking its engine
    // (skyWet) takes it out of the sky for a while
    const want = heat.level >= 4 && !airS.down && !airS.dead;
    const had = heat.spotted;
    heat.spotted = false;
    if (airS.down || airS.dead) return;
    if (want && !sky.air.visible) { sky.air.visible = true; sky.air.position.set(a.x + 400, 60, a.z + 400); toast('METRO AIR', 'THE PATROL HELICOPTER IS UP · OUTRUN ITS LIGHT OR SOAK IT DOWN', 2000); }
    if (sky.air.visible) {
      sky.airA += dt * 0.35;
      const tx = want ? a.x + Math.sin(sky.airA) * 22 : a.x + 900, tz = want ? a.z + Math.cos(sky.airA) * 22 : a.z + 900;
      const q = sky.air.position, kk = Math.min(1, dt * (want ? 0.7 : 0.25));
      const top = want ? AIR_TOP[Math.min(6, heat.level)] : 60, mx = (tx - q.x) * kk, mz = (tz - q.z) * kk, m = Math.hypot(mx, mz), cap = top * dt;
      q.x += m > cap ? (mx / m) * cap : mx; q.z += m > cap ? (mz / m) * cap : mz; q.y += ((alt > 8 ? Math.max(30, alt + 10) : 48) - q.y) * kk;
      sky.air.rotation.y = Math.atan2(a.x - q.x, a.z - q.z); sky.air.rotation.x = 0.1 + Math.min(0.25, m / Math.max(dt, 1e-3) / 120);
      spinHeli(sky.air, dt, now);
      const b = sky.beam!, close = Math.hypot(q.x - a.x, q.z - a.z) < 40;
      b.visible = want && close;
      heat.spotted = b.visible;
      if (heat.spotted && !had && now > sky.airOn) { sky.airOn = now + 15000; toast('EYES IN THE SKY', 'METRO AIR HAS ITS LIGHT ON YOU', 1300); }
      else if (had && !heat.spotted && want && now > sky.airLost) { sky.airLost = now + 8000; toast('OUT OF THE LIGHT', 'METRO AIR LOST YOU. KEEP GOING', 1300); }
      if (b.visible) {
        // the searchlight: from the helicopter's belly down onto you
        const top = new THREE.Vector3(q.x, q.y - 1.4, q.z), bot = new THREE.Vector3(a.x, 0, a.z), len = top.distanceTo(bot);
        b.position.copy(top).add(bot).multiplyScalar(0.5); b.scale.set(0.45, len / 50, 0.45);
        b.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), top.clone().sub(bot).normalize());
      }
      if (!want && Math.hypot(q.x - a.x, q.z - a.z) > 800) sky.air.visible = false;
    }
  }

  // ---------- the City Loop: a bus at the curb. Get in and run the loop: five stops, riders waiting at each one.
  // Pull up and stop, the doors open, they get on (and the last stop's riders get off). Paid by the rider.
  type Stop = { x: number; z: number; yaw: number; beam: THREE.Group; tag: THREE.Sprite; riders: Rig[] };
  const loop = { on: false, stops: [] as Stop[], i: 0, aboard: 0, doors: 0, cash: 0, done: 0, off: [] as { rig: Rig; t: number; dx: number; dz: number }[], board: [] as Rig[] };
  let bus: Veh | null = null;
  {
    const p = curbNear(REAL ? world.playerSpawn : { x: 40, z: 40 }, 40, 260, 12);
    if (p) {
      bus = rosterVeh('city-loop', p.x, p.z, p.yaw);
      const t = makeTag('CITY LOOP · RUN THE ROUTE', '#9ff0e8'); t.position.set(p.x, 4.0, p.z); scene.add(t);
      bus.model.root.userData.tagObj = t;
    }
  }
  // ---------- stage 3c: the rides with something to do. Most of them start with the horn
  const ACT_HINT: Record<string, string> = {
    'yellow-fare': 'HONK TO SWITCH THE METER ON. FIVE FARES EARNS THE METER KING', 'corner-cab': 'HONK TO SWITCH THE METER ON', 'meter-king': 'HONK TO SWITCH THE METER ON',
    'gate-shuttle': 'HONK TO PICK UP A GROUP FOR THE FAIRGROUNDS', 'freezer-bell': 'STOP AND HONK TO RING THE CHIME',
    'pocket-circuit-van': 'STOP AND HONK TO SEND OUT THE RC CAR', fieldhopper: 'FULL THROTTLE DOWN A LONG STRAIGHT STREET TO TAKE OFF',
    'main-line-trolley': 'SIT BACK. IT DRIVES ITSELF. GET OFF WHEN IT STOPS',
    skymane: 'SPACE, X OR CLIMB GOES UP · SHIFT, SQUARE OR DESCEND COMES DOWN · THE STICK TILTS AND TURNS',
  };
  const FAIR = REAL ? { x: 1900, z: 850 } : { x: -40, z: 130 };
  // a car with a name tag over it while it sits where it was put
  const tagged: { v: Veh; t: THREE.Sprite; x: number; z: number }[] = [];
  const tagVeh = (v: Veh | null, text: string, color: string, h = 2.8) => { if (!v) return v; const t = makeTag(text, color); t.position.set(v.x, h, v.z); scene.add(t); tagged.push({ v, t, x: v.x, z: v.z }); return v; };
  const placeNear = (id: string, a: { x: number; z: number }, d0: number, d1: number, len = 5.5) => { const p = curbNear(a, d0, d1, len); return p ? rosterVeh(id, p.x, p.z, p.yaw) : null; };
  const HOME = REAL ? world.playerSpawn : { x: 40, z: 40 };
  tagVeh(placeNear('yellow-fare', HOME, 30, 220), 'YELLOW FARE · TAKE FARES', '#ffe9a0');
  tagVeh(placeNear('gate-shuttle', HOME, 60, 320, 11), 'GATE SHUTTLE · FAIRGROUNDS RUNS', '#a8c8ff', 3.8);
  tagVeh(placeNear('freezer-bell', HOME, 80, 360, 6), 'FREEZER BELL · RING THE CHIME', '#ffd0e8', 3.4);
  tagVeh(placeNear('pocket-circuit-van', HOME, 80, 360, 6), 'POCKET CIRCUIT VAN · RC CAR', '#d8b8ff', 3.2);
  tagVeh(placeNear('fieldhopper', FAIR, 10, 300, 7), 'FIELDHOPPER · TAKE OFF DOWN THE STREET', '#ffe9a0', 3.4);
  if (save.meterKing) tagVeh(placeNear('meter-king', HOME, 10, 200), 'METER KING · YOURS', '#f5c542');

  // ---------- side jobs (jobs.ts): paramedic, firefighter, vigilante, the MEMPHYS Water run, street races.
  // Medic One waits by Regional One with its light bar; Engine 9, the patrol cars and Big Blue are already out there
  let medicVeh: Veh | null = null;
  if (REAL) {
    const p = curbNear(MEDIC_HOME, 0, 220, 7);
    if (p) { const m = makeMedics(); medicVeh = addVeh(m.model, p.x, p.z, p.yaw, 'MEDIC ONE'); medicVeh.lights = m.lights; flash(m.lights, false, 0); tagVeh(medicVeh, 'MEDIC ONE · PARAMEDIC CALLS', '#ffb0b0', 3.4); }
  }
  save.jobs = { ...EMPTY_JOBS(), ...save.jobs };
  const jobs = new Jobs({
    scene, puff: puffTex, real: !!REAL && !!realTraffic,
    toast, obj: (t) => { $('obj').textContent = t ?? IDLE_OBJ; },
    pay: (n) => { save.cash += n; save.earned += n; writeSave(save); },
    sfx: (n, v, r) => Sound.sfx(n as Parameters<typeof Sound.sfx>[0], v, r),
    say: (who, line, x, y, z, ms) => say(who, line, () => new THREE.Vector3(x, y, z), ms),
    car: () => (mode === 'car' ? cur : null),
    busy: () => bust.on ? 'YOU\'RE GETTING BUSTED' : dry.on ? 'DRINK SOME WATER FIRST' : fare.on ? 'THE METER\'S RUNNING' : loop.on ? 'FINISH THE LOOP FIRST' : run.on ? 'FINISH THE RIB RUN FIRST' : jam.on ? 'FINISH THE SKATE JAM FIRST' : explore?.mayhemOn ? 'FINISH THE MAYHEM FIRST' : mode === 'car' && (isHeli(cur) || isBoat(cur.model.style.kind)) ? 'NOT IN THIS RIDE' : '',
    curbs: (a, r0, r1, len) => curbPool(a, r1).filter((q) => { const d = Math.hypot(q.x - a.x, q.z - a.z); return d >= r0 && d <= r1 && fitsCurb(q, len); }),
    path: (a, b, yaw) => (realTraffic ? realTraffic.path(a.x, a.z, b.x, b.z, yaw) : []),
    person: (seed) => makePerson(seed), pose: (r, p) => setPose(r, p), walk: (r, t) => animateWalk(r, t, 1), drop: (r) => { scene.remove(r.root); dropRig(r); },
    carModel: (id) => makeVehicle(styleOf(SPEC.get(id)!)),
    traffic: () => traffic.cars.map((c) => ({ x: c.x, z: c.z, v: c.speed })),
    get save() { return save.jobs!; }, write: () => writeSave(save),
  });

  // ---------- the Skymane: the MEMPHYS Water helicopter on its pad on Mud Island (Jack, 5 Dec 2026). Get in like any
  // ride; it spools up for a couple of seconds, then Space / X / CLIMB lifts it, Shift / Square / DESCEND brings it
  // down, the stick tilts it forward and back and turns it. Buildings, the bridge's steel and a hard landing hurt it;
  // a wreck falls, the river swallows it. Whatever happens to it, a fresh one is back on the pad once you're away.
  // Its height is its own (absolute, not riding the ground's lift each draw): `base` is the ground or deck it's over
  const heli = { v: null as Veh | null, pad: null as { x: number; z: number; yaw: number } | null, rpm: 0, base: 0, gone: 0, sunk: false, said: 0 };
  const isHeli = (v: Veh) => v === heli.v;
  const heliAlt = () => (mode === 'car' && heli.v && cur === heli.v && cur.air ? cur.y : 0);
  {
    const want = REAL ? { x: -5210, z: -2490 } : { x: -40, z: 160 };
    const wet = (x: number, z: number) => !!world.waterAt?.(x, z);
    const ok = (x: number, z: number) => {
      if (!C.free(x - 11, z - 11, x + 11, z + 11)) return false;
      for (let a = 0; a < 8; a++) { const px = x + Math.sin(a * Math.PI / 4) * 14, pz = z + Math.cos(a * Math.PI / 4) * 14; if (wet(px, pz) || (REAL && realData && inLanes(realData as RealData, px, pz))) return false; }
      return !wet(x, z) && !(REAL && (nearBridge(x, z) || roofed(x, z))) && !(REAL && realData && inLanes(realData as RealData, x, z));
    };
    let spot: { x: number; z: number } | null = null;
    for (let r = 0; r <= 300 && !spot; r += 6) for (let a = 0, n = r ? Math.ceil(r / 3) : 1; a < n && !spot; a++) { const x = want.x + Math.sin(a / n * Math.PI * 2) * r, z = want.z + Math.cos(a / n * Math.PI * 2) * r; if (ok(x, z)) spot = { x, z }; }
    if (spot) {
      const yaw = REAL ? Math.PI * 0.5 : 0; // nose toward downtown across the harbor
      heli.pad = { ...spot, yaw };
      // the pad: a concrete disc, a yellow ring, the H, MEMPHYS WATER under it, green lights around the edge, a windsock
      const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d')!;
      g.fillStyle = '#8e8c88'; g.fillRect(0, 0, 256, 256);
      g.strokeStyle = '#f5c542'; g.lineWidth = 12; g.beginPath(); g.arc(128, 128, 104, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = '#f4f4f6'; g.lineWidth = 4; g.beginPath(); g.arc(128, 128, 118, 0, Math.PI * 2); g.stroke();
      g.fillStyle = '#f4f4f6'; g.fillRect(84, 66, 22, 112); g.fillRect(150, 66, 22, 112); g.fillRect(106, 112, 44, 20);
      g.fillStyle = '#1f56c0'; g.font = '900 20px Arial Black, Arial, sans-serif'; g.textAlign = 'center'; g.fillText('MEMPHYS WATER', 128, 206);
      const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4;
      const pad = new THREE.Group();
      const slab = new THREE.Mesh(new THREE.CylinderGeometry(9.4, 9.6, 0.16, 40), new THREE.MeshStandardMaterial({ color: '#7e7c78', roughness: 0.9 })); slab.position.y = 0.06; slab.receiveShadow = true; pad.add(slab);
      const top = new THREE.Mesh(new THREE.CircleGeometry(9.0, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: tx, roughness: 0.85 })); top.position.y = 0.145; top.rotation.y = -yaw; top.receiveShadow = true; pad.add(top);
      const lamp = new THREE.MeshBasicMaterial({ color: '#6aff8a', toneMapped: false }), lg = new THREE.BoxGeometry(0.22, 0.14, 0.22);
      const lights = new THREE.InstancedMesh(lg, lamp, 12);
      for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; lights.setMatrixAt(i, new THREE.Matrix4().makeTranslation(Math.sin(a) * 9.75, 0.1, Math.cos(a) * 9.75)); }
      pad.add(lights);
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 4.2, 6), new THREE.MeshStandardMaterial({ color: '#c8ccd4', metalness: 0.6 })); pole.position.set(12.5, 2.1, 6); pad.add(pole);
      const sock = new THREE.Mesh(new THREE.ConeGeometry(0.4, 2.0, 10, 1, true).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#ff6a1a', roughness: 0.8, side: THREE.DoubleSide })); sock.position.set(13.5, 3.9, 6); sock.rotation.y = 0.6; pad.add(sock);
      pad.position.set(spot.x, 0, spot.z); pad.rotation.y = yaw; scene.add(pad);
      C.addCircle(spot.x + Math.cos(yaw) * 12.5 + Math.sin(yaw) * 6, spot.z - Math.sin(yaw) * 12.5 + Math.cos(yaw) * 6, 0.15);
      heli.v = tagVeh(rosterVeh('skymane', spot.x, spot.z, yaw), 'SKYMANE · MEMPHYS WATER HELICOPTER', '#9fd4ff', 6.2);
      if (heli.v) { const ud = heli.v.model.root.userData; delete ud.tilt; ud.abs = true; heli.base = surfaceY(spot.x, spot.z); }
    }
  }
  // what it's over: the ground (with its raised floors and stunt ramps), or a bridge deck under it
  function heliFloor(x: number, z: number, A: number) {
    const sY = surfaceY(x, z);
    let f = sY + groundAt(x, z);
    for (const d of decksAt(x, z)) if (d <= A + 0.6 && d > f) f = d;
    return { sY, f };
  }
  function heliStep(car: Veh, dt: number) {
    const ud = car.model.root.userData, alive = !car.dead && !heli.sunk;
    ud.hitCool = Math.max(0, (ud.hitCool ?? 0) - dt);
    heli.rpm = Math.max(0, Math.min(1, heli.rpm + (alive ? dt / 2.2 : -dt / 3)));
    const spun = heli.rpm > 0.92;
    const up = alive && (Input.isDown('jump') || Input.isDown('brake') || Input.isDown('up'));
    const dn = Input.isDown('sprint') || Input.isDown('down');
    if (alive && !spun && (up || Math.abs(Input.y) > 0.3) && performance.now() - heli.said > 4000) { heli.said = performance.now(); toast('SPOOLING UP', 'GIVE THE ROTOR A SECOND', 1200); }
    let A = heli.base + car.y;
    const { sY, f: floor0 } = heliFloor(car.x, car.z, A);
    const grounded = A <= floor0 + 0.02 && car.vy <= 0.01;
    // the stick: forward tips the nose down and it picks up speed, back slows it and backs it up; left/right turns
    const fwd = alive && spun && !grounded ? Input.y : 0, turn = alive && spun ? Input.x : 0;
    const vWant = fwd >= 0 ? fwd * 36 : fwd * 11;
    car.v += (vWant - car.v) * Math.min(1, dt * (grounded ? 5 : Math.abs(vWant) > Math.abs(car.v) ? 0.8 : 1.2));
    car.lat *= Math.exp(-dt * 1.8);
    if (!grounded || up) car.yaw -= turn * (1.5 - Math.min(0.65, Math.abs(car.v) / 50)) * dt;
    // up and down: holds its height with neither; a wreck drops like a stone, spinning
    // coming down it flares over the last few meters by itself, so DESCEND held all the way is a soft touchdown
    if (alive) car.vy += ((!spun ? -3 : up ? 8.5 : dn ? Math.max(-7, -(1.2 + (A - floor0) * 1.2)) : 0) - car.vy) * Math.min(1, dt * (up || dn ? 2.4 : 3.6));
    else { car.vy -= 14 * dt; car.yaw += dt * 3.2; }
    if (A - sY > 120) car.vy = Math.min(car.vy, 0); // the ceiling: the city's haze closes in up there
    // move
    car.x += (Math.sin(car.yaw) * car.v + Math.cos(car.yaw) * car.lat) * dt;
    car.z += (Math.cos(car.yaw) * car.v - Math.sin(car.yaw) * car.lat) * dt;
    clampMap(car);
    A += car.vy * dt;
    const { f: floor } = heliFloor(car.x, car.z, A);
    // hits: the rotor against walls (the disc is ~5 m across each way), the bridge's steel
    if (A > floor + 0.4) {
      const p = { x: car.x, z: car.z }, yRel = A - surfaceY(car.x, car.z);
      const wall = C.resolve(p, 4.4, yRel + 0.3, true);
      const u = REAL ? bridgeStrike(car.x, car.z, A + 1.6, 3.8) : 0;
      if (wall.hit || u) {
        if (u) { car.x += QX * u * 1.2; car.z += QZ * u * 1.2; car.vy = Math.min(car.vy, -1.5); }
        else { car.x = p.x; car.z = p.z; }
        const hard = Math.abs(car.v) + Math.abs(car.vy) * 0.5;
        if (!(ud.hitCool > 0)) {
          ud.hitCool = 0.4;
          Sound.sfx('crash', Math.min(1, 0.35 + hard / 30)); shake = Math.min(1, 0.3 + hard / 20);
          if (alive) {
            damage(car, hard > 10 ? 30 + hard * 3 : 5 + hard * 2);
            if (!car.dead) toast(hard > 10 ? 'ROTOR STRIKE!' : 'SCRAPED IT', hard > 10 ? 'ONE MORE LIKE THAT AND SHE\'S COMING DOWN' : 'GIVE THE BUILDINGS SOME ROOM', 1400);
            else toast('GOING DOWN!', 'THE SKYMANE IS FINISHED. HOLD ON, MANE!', 2000);
          }
        }
        car.v *= -0.35; car.lat = 0;
      }
    }
    // down: the river swallows it; a wreck blows; too fast is a hard landing; easy is a touchdown
    if (A <= floor) {
      const water = REAL && !!world.waterAt?.(car.x, car.z) && floor <= sY + 0.3;
      if (!grounded) {
        const drop = -car.vy, slide = Math.abs(car.v);
        if (water) { heliDitch(car); return; }
        if (!alive) { car.y = 0; heli.base = floor; blow(car); return; }
        if (drop > 9 || slide > 16) { Sound.sfx('crash', 0.9); shake = 1; damage(car, 20 + drop * 4 + slide * 1.6); if (!car.dead) toast('HARD LANDING', 'THE SKIDS ARE BENT. EASY ON THE WAY DOWN', 1800); }
        else if (drop > 5 || slide > 9) { Sound.sfx('land', 0.7); shake = 0.4; damage(car, 8, true); toast('BUMPY LANDING', 'SLOWER NEXT TIME', 1400); }
        else if (car.airT > 3) { Sound.sfx('land', 0.5); toast('TOUCHDOWN', `${Math.round(car.airT)} S IN THE AIR. SMOOTH.`, 1600); }
      } else if (water) { heliDitch(car); return; }
      A = floor; car.vy = Math.max(0, car.vy); car.air = false; car.airT = 0;
      if (car.dead) { car.v = 0; }
      flying.delete(car);
    } else {
      car.air = A > floor + 0.25;
      if (car.air) { car.airT += dt; flying.add(car); }
    }
    // the body: nose down going forward, banked into a turn, a little wobble in a hover
    const t = performance.now() / 1000;
    car.pitch += ((car.air ? (car.v / 36) * 0.26 - Math.max(0, car.vy) * 0.008 + Math.sin(t * 1.3) * 0.012 : 0) - car.pitch) * Math.min(1, dt * 3);
    car.roll += ((car.air ? turn * (0.1 + Math.min(0.25, Math.abs(car.v) / 36 * 0.25)) + Math.sin(t * 1.7) * 0.012 : 0) - car.roll) * Math.min(1, dt * 3);
    heli.base = car.air ? sY : floor; car.y = A - heli.base;
    Sound.engine(alive, 0.3 + heli.rpm * 0.35 + Math.min(1, Math.abs(car.v) / 36) * 0.3, up ? 1 : dn ? 0.15 : 0.45);
    $('mph').textContent = String(Math.round(Math.abs(car.v) * 2.237));
    const unit = $('speedo').querySelector('small'); if (unit) unit.textContent = `MPH · ${Math.round((A - sY) * 3.281)} FT`;
  }
  // into the river: Mane's out and swimming, the Skymane goes under
  function heliDitch(car: Veh) {
    heli.sunk = true; heli.gone = 0; flying.delete(car); car.air = false; car.v = 0; car.vy = 0;
    car.y = 0; heli.base = surfaceY(car.x, car.z);
    Sound.sfx('splash', 1, 0.6); Sound.sfx('crash', 0.5, 0.7); shake = 0.7;
    water.splashAt(car.x, 0.4, car.z, 30);
    exitCar();
    toast('DITCHED IN THE RIVER!', 'SWIM FOR THE BANK, MANE. A FRESH SKYMANE WILL BE BACK ON THE PAD.', 2800);
  }
  // every frame: the rotor winds down when nobody's flying it, a wreck settles, it sinks, it comes back to the pad
  function heliPadStep(dt: number) {
    const v = heli.v, pd = heli.pad; if (!v || !pd) return;
    const root = v.model.root, ud = root.userData, mine = mode === 'car' && cur === v;
    if (!mine) {
      heli.rpm = Math.max(0, heli.rpm - dt / 4);
      flying.delete(v);
      if (heli.sunk) { v.y -= dt * 1.2; v.pitch += dt * 0.15; if (v.y < -6) root.visible = false; }
      else if (v.y > 0) { v.vy -= 14 * dt; v.y = Math.max(0, v.y + v.vy * dt); if (v.y === 0) { v.vy = 0; if (v.dead && !burnt.has(v)) blow(v); } } // left up there: it comes down
      const $u = $('speedo').querySelector('small'); if ($u && $u.textContent !== 'MPH') $u.textContent = 'MPH';
      // back to the pad, once Mane is well away from the wreck (or it's under the river) and the pad's out of sight
      const away = Math.hypot(v.x - pd.x, v.z - pd.z) > 12 || v.dead || heli.sunk;
      if (away) {
        heli.gone += dt;
        const a = actorPos(), dW = Math.hypot(a.x - v.x, a.z - v.z), dP = Math.hypot(a.x - pd.x, a.z - pd.z);
        if (heli.gone > 6 && (dW > 60 || !root.visible) && (dP > 90 || heli.gone > 30) && dP > 14) {
          repair(v); heli.sunk = false; heli.gone = 0; root.visible = true; ud.hopY = 0;
          v.x = pd.x; v.z = pd.z; v.yaw = pd.yaw; v.y = 0; v.v = 0; v.vy = 0; v.lat = 0; v.air = false; v.pitch = 0; v.roll = 0;
          heli.base = surfaceY(pd.x, pd.z);
          if (!tagged.some((g) => g.v === v)) tagVeh(v, 'SKYMANE · MEMPHYS WATER HELICOPTER', '#9fd4ff', 6.2);
        }
      } else heli.gone = 0;
    }
    // the rotor, the tail fan, the blur, the beacon; and its height is its own (no lift from the ground's draw)
    (ud.rotor as THREE.Object3D).rotation.y += dt * heli.rpm * 32;
    (ud.tail as THREE.Object3D).rotation.x += dt * heli.rpm * 48;
    const disc = ud.disc as THREE.Mesh; disc.visible = heli.rpm > 0.35; (disc.material as THREE.MeshBasicMaterial).opacity = Math.max(0, heli.rpm - 0.35) * 0.32;
    (ud.beacon as THREE.MeshBasicMaterial).color.set(heli.rpm > 0.05 && Math.floor(performance.now() / 500) % 2 ? '#ff2a2a' : '#3a0808');
    root.position.y = heli.base + v.y + ((ud.hopY as number | undefined) ?? 0);
    ud.standY = heli.base;
  }

  // people walking somewhere (to a cab door, to the ice-cream window), then gone
  const walkers: { rig: Rig; x: number; z: number; t: number; done: () => void }[] = [];
  function walkStep(dt: number) {
    for (let i = walkers.length - 1; i >= 0; i--) {
      const w = walkers[i], q = w.rig.root.position, dx = w.x - q.x, dz = w.z - q.z, d = Math.hypot(dx, dz);
      w.t += dt;
      if (d < 0.6 || w.t > 9) { walkers.splice(i, 1); w.done(); continue; }
      q.x += (dx / d) * 2.4 * dt; q.z += (dz / d) * 2.4 * dt; w.rig.root.rotation.y = Math.atan2(dx, dz); animateWalk(w.rig, performance.now() / 120, 1);
    }
    for (let i = tagged.length - 1; i >= 0; i--) { const g = tagged[i]; if (Math.hypot(g.v.x - g.x, g.v.z - g.z) > 3) { scene.remove(g.t); tagged.splice(i, 1); } else g.t.visible = !(mode === 'car' && cur === g.v); }
  }
  // the sidewalk side of a car (curbs are on the right)
  const curbSide = (v: { x: number; z: number; yaw: number }, k: number) => ({ x: v.x - Math.cos(v.yaw) * k, z: v.z + Math.sin(v.yaw) * k });

  // ---- fares: the Yellow Fare (and the Corner Cab, and the Meter King) take one rider across town; the Gate Shuttle
  // takes a group to the Fairgrounds gate. Pull up and stop, they get in; get them there, they pay
  const TAXI = new Set(['yellow-fare', 'corner-cab', 'meter-king']);
  const fare = { on: false, car: null as Veh | null, kind: 'taxi' as 'taxi' | 'shuttle', stage: 0, at: { x: 0, z: 0, yaw: 0 }, drop: { x: 0, z: 0 }, riders: [] as Rig[], n: 0, t: 0, dist: 0, board: 0, beam: null as THREE.Group | null, tag: null as THREE.Sprite | null };
  function fareMark(p: { x: number; z: number }, color: string, text: string) {
    if (fare.beam) scene.remove(fare.beam); if (fare.tag) scene.remove(fare.tag);
    fare.beam = makeBeam(color); fare.beam.scale.set(0.8, 0.25, 0.8); fare.beam.position.set(p.x, 0, p.z);
    fare.tag = makeTag(text, '#ffe9a0'); fare.tag.position.set(p.x, 3.2, p.z); scene.add(fare.beam, fare.tag);
  }
  function endFare() {
    if (fare.beam) scene.remove(fare.beam); if (fare.tag) scene.remove(fare.tag); fare.beam = null; fare.tag = null;
    for (const r of fare.riders) scene.remove(r.root); fare.riders = [];
    fare.on = false; $('obj').textContent = IDLE_OBJ;
  }
  function startFare(kind: 'taxi' | 'shuttle') {
    if (fare.on) { toast('METER\'S RUNNING', fare.stage ? 'GET THEM TO THE MARKER' : 'YOUR FARE IS WAITING AT THE MARKER', 1400); return; }
    const home = { x: cur.x, z: cur.z };
    const c = curbPool(home, 320).filter((q) => { const d = Math.hypot(q.x - home.x, q.z - home.z); return d > 50 && d < 300 && fitsCurb(q, kind === 'taxi' ? 6 : 11); });
    if (!c.length) { toast('NO FARES HERE', 'TRY A BUSIER STREET', 1600); return; }
    const p = c[Math.floor(Math.random() * c.length)];
    fare.n = kind === 'taxi' ? 1 : 3 + Math.floor(Math.random() * 3);
    const s = curbSide(p, 2.4), ax = Math.sin(p.yaw), az = Math.cos(p.yaw);
    fare.riders = Array.from({ length: fare.n }, (_, j) => {
      const rig = makePerson(Math.floor(Math.random() * 9999));
      rig.root.position.set(s.x + ax * (j - fare.n / 2) * 0.9, 0, s.z + az * (j - fare.n / 2) * 0.9); rig.root.rotation.y = p.yaw - Math.PI / 2; scene.add(rig.root);
      return rig;
    });
    if (kind === 'taxi') { const a = fare.riders[0]; a.root.userData.hail = true; }
    fareMark(p, '#ffd23a', kind === 'taxi' ? 'FARE WAITING' : `GROUP OF ${fare.n} WAITING`);
    Object.assign(fare, { on: true, car: cur, kind, stage: 0, at: p, t: 0, board: 0 });
    toast(kind === 'taxi' ? 'METER ON' : 'GATE SHUTTLE', kind === 'taxi' ? 'SOMEBODY\'S WAVING DOWN A CAB. PULL UP AND STOP.' : `${fare.n} HEADED TO THE FAIRGROUNDS. PULL UP AND STOP.`, 2400);
    Sound.sfx('select', 0.5);
  }
  function fareStep(dt: number) {
    if (!fare.on) return;
    if (mode !== 'car' || cur !== fare.car) { endFare(); toast('METER OFF', 'YOU LEFT THE CAB', 1400); return; }
    const tgt = fare.stage === 0 ? fare.at : fare.drop, d = Math.round(Math.hypot(cur.x - tgt.x, cur.z - tgt.z));
    fare.t += dt;
    $('obj').textContent = fare.stage === 0 ? `PICK UP · ${d} M` : `${fare.kind === 'taxi' ? 'DROP OFF' : 'FAIRGROUNDS GATE'} · ${d} M · ${Math.round(fare.t)} S`;
    if (fare.board > 0) {
      fare.board -= dt;
      const door = curbSide(cur, 1.4);
      for (let i = fare.riders.length - 1; i >= 0; i--) {
        const q = fare.riders[i].root.position, dx = door.x - q.x, dz = door.z - q.z, dd = Math.hypot(dx, dz);
        if (dd < 0.6) { scene.remove(fare.riders[i].root); fare.riders.splice(i, 1); Sound.sfx('blip', 0.3); continue; }
        q.x += (dx / dd) * 2.4 * dt; q.z += (dz / dd) * 2.4 * dt; fare.riders[i].root.rotation.y = Math.atan2(dx, dz); animateWalk(fare.riders[i], performance.now() / 120, 1);
      }
      if (fare.board <= 0 || !fare.riders.length) {
        for (const r of fare.riders) scene.remove(r.root); fare.riders = []; fare.board = 0;
        let drop: { x: number; z: number } | null = null;
        if (fare.kind === 'taxi') {
          const c = curbPool(fare.at, 760).filter((q) => { const dd = Math.hypot(q.x - fare.at.x, q.z - fare.at.z); return dd > 250 && dd < 720 && fitsCurb(q, 6); });
          drop = c[Math.floor(Math.random() * c.length)] ?? null;
        } else drop = curbNear(FAIR, 0, 240, 11);
        if (!drop) { toast('NOWHERE TO GO', 'THEY CHANGED THEIR MIND', 1400); endFare(); return; }
        fare.drop = drop; fare.stage = 1; fare.t = 0; fare.dist = Math.hypot(drop.x - fare.at.x, drop.z - fare.at.z);
        fareMark(drop, '#5ce1d0', fare.kind === 'taxi' ? 'DROP OFF' : 'FAIRGROUNDS GATE');
        toast(fare.kind === 'taxi' ? 'GOT A FARE' : 'ALL ABOARD', fare.kind === 'taxi' ? `${Math.round(fare.dist)} M ACROSS TOWN. QUICKER MEANS A BIGGER TIP.` : `${fare.n} RIDERS. GET THEM TO THE GATE.`, 2200);
      }
      return;
    }
    if (d > 9 || Math.abs(cur.v) > 1.2) return;
    if (fare.stage === 0) { fare.board = 4; return; }
    // there: they pay and get out on the curb side
    let pay: number, tip = 0;
    if (fare.kind === 'taxi') { pay = 6 + Math.round(fare.dist / 30); tip = fare.t < fare.dist / 11 ? Math.round(pay * 0.5) : fare.t < fare.dist / 7 ? Math.round(pay * 0.2) : 0; pay += tip; }
    else pay = fare.n * 5 + 15;
    save.cash += pay; save.earned += pay; Sound.sfx('ding', 0.6);
    for (let k = 0; k < fare.n; k++) {
      const rig = makePerson(Math.floor(Math.random() * 9999)), s = curbSide(cur, 1.7 + k * 0.3);
      rig.root.position.set(s.x + Math.sin(cur.yaw) * (k - 1), 0, s.z + Math.cos(cur.yaw) * (k - 1)); scene.add(rig.root);
      loop.off.push({ rig, t: 0, dx: -Math.cos(cur.yaw) * 1.2, dz: Math.sin(cur.yaw) * 1.2 });
    }
    if (fare.kind === 'taxi') {
      save.fares = (save.fares ?? 0) + 1;
      if (save.fares >= 5 && !save.meterKing) {
        save.meterKing = true;
        tagVeh(placeNear('meter-king', cur, 12, 120), 'METER KING · YOURS', '#f5c542');
        toast('METER KING UNLOCKED', `FARE PAID: $${pay}. FIVE FARES DONE. THE GOLD-ROOF CAB IS PARKED UP THE BLOCK, AND IT'S YOURS.`, 4200);
      } else toast(`FARE PAID: $${pay}`, `${tip ? `+$${tip} TIP · ` : ''}${save.meterKing ? 'HONK FOR THE NEXT ONE' : `${save.fares}/5 TO THE METER KING`}`, 2600);
    } else toast(`GATE RUN: $${pay}`, `${fare.n} RIDERS AT THE FAIRGROUNDS. HONK FOR ANOTHER GROUP.`, 2600);
    writeSave(save); endFare();
  }

  // ---- the Freezer Bell: stop and ring the chime; people come out to the service window, $3 a cone
  let chimeAt = 0;
  function chime() {
    if (Math.abs(cur.v) > 1.5) { toast('STOP FIRST', 'PARK UP, THEN RING THE CHIME', 1300); return; }
    const now = performance.now();
    if (now < chimeAt && Math.hypot(cur.x - fare.at.x, cur.z - fare.at.z) < 120) { toast('THIS BLOCK\'S SERVED', 'MOVE ON TO ANOTHER STREET', 1400); return; }
    chimeAt = now + 25000; fare.at = { x: cur.x, z: cur.z, yaw: cur.yaw };
    [1.5, 1.8, 1.6, 2.0, 1.5].forEach((r, i) => setTimeout(() => Sound.sfx('ding', 0.4, r), i * 240));
    const win = curbSide(cur, 1.6), n = 2 + Math.floor(Math.random() * 3);
    let left = n;
    for (let k = 0; k < n; k++) {
      const rig = makePerson(Math.floor(Math.random() * 9999)), s = curbSide(cur, 8 + Math.random() * 6), along = (Math.random() - 0.5) * 14;
      rig.root.position.set(s.x + Math.sin(cur.yaw) * along, 0, s.z + Math.cos(cur.yaw) * along); scene.add(rig.root);
      walkers.push({ rig, x: win.x + Math.sin(cur.yaw) * (k * 0.7 - 0.7), z: win.z + Math.cos(cur.yaw) * (k * 0.7 - 0.7), t: -k * 0.8, done: () => {
        save.cash += 3; save.earned += 3; Sound.sfx('blip', 0.35);
        loop.off.push({ rig, t: 0, dx: (rig.root.position.x - win.x) * 0.5, dz: (rig.root.position.z - win.z) * 0.5 });
        if (--left === 0) { toast('SOLD OUT THE BLOCK', `${n} CONES · $${n * 3}`, 1800); writeSave(save); }
      } });
    }
    toast('FREEZER BELL', 'THE CHIME CARRIES DOWN THE BLOCK. HERE THEY COME.', 1800);
  }

  // ---- the Pocket Circuit Van: stop and send out the Pocket Runner, a little RC car you drive from the van.
  // Get out to put it away. Too far and you lose the signal
  const rc = { car: null as Veh | null, van: null as Veh | null };
  function launchRC() {
    if (Math.abs(cur.v) > 1) { toast('STOP FIRST', 'PARK UP, THEN SEND OUT THE RC CAR', 1300); return; }
    const van = cur, fx = Math.sin(van.yaw), fz = Math.cos(van.yaw), back = van.model.length / 2 + 1.0;
    const v = addVeh(makeVehicle(styleOf(SPEC.get('pocket-runner')!)), van.x - fx * back, van.z - fz * back, van.yaw + Math.PI, 'POCKET RUNNER');
    rc.car = v; rc.van = van;
    enterCar(v);
    setTimeout(() => toast('POCKET RUNNER', 'YOU\'RE DRIVING IT FROM THE VAN. GET OUT TO PUT IT AWAY. STAY WITHIN 150 M.', 2600), 400);
  }
  function endRC(title: string, line: string) {
    const v = rc.car!; scene.remove(v.model.root); vehicles.splice(vehicles.indexOf(v), 1);
    cur = rc.van!; rc.car = rc.van = null; camYaw = cur.yaw + Math.PI;
    toast(title, line, 1600); Sound.sfx('select', 0.4);
  }
  function rcStep() {
    if (!rc.car) return;
    if (mode === 'car' && cur === rc.car && Math.hypot(rc.car.x - rc.van!.x, rc.car.z - rc.van!.z) > 150) endRC('SIGNAL LOST', 'THE POCKET RUNNER IS BACK IN THE VAN');
  }

  // ---- the Fieldhopper: full throttle down a straight to lift off. In the air, gas climbs, brake dives, steer banks.
  // Come down gently on a street or a field; too steep and it's a crash
  const flying = new Set<Veh>();
  function flyPlane(car: Veh, dt: number): boolean {
    const prop = car.model.root.userData.prop as THREE.Object3D | undefined; if (prop) prop.rotation.z += dt * (8 + Math.abs(car.v) * 2.5);
    if (!flying.has(car)) {
      if (car.v > 17 && Input.y > 0.5 && !car.air && !car.dead) {
        flying.add(car); car.air = true; car.vy = 3.5; car.airT = 0; car.launch = null;
        toast('WHEELS UP', 'GAS CLIMBS, BRAKE DIVES, STEER TO BANK. LAND SLOW ON A STREET OR A FIELD.', 2600); Sound.sfx('boost', 0.4, 0.7);
      }
      return false;
    }
    const want = Input.y > 0.05 ? 30 : Input.y < -0.05 ? 19 : 25;
    car.v += (want - car.v) * dt * 0.6;
    car.steer += (Input.x - car.steer) * Math.min(1, dt * 4);
    car.yaw -= car.steer * 0.85 * dt;
    car.roll += (car.steer * 0.55 - car.roll) * Math.min(1, dt * 3);
    const vyWant = Input.y > 0.05 ? 6.5 : Input.y < -0.05 ? -7 : -0.8;
    car.vy += (vyWant - car.vy) * Math.min(1, dt * 1.8);
    if (car.y > 90) car.vy = Math.min(car.vy, 0);
    car.y += car.vy * dt; car.airT += dt;
    car.x += Math.sin(car.yaw) * car.v * dt; car.z += Math.cos(car.yaw) * car.v * dt;
    clampMap(car);
    car.pitch += (-Math.atan2(car.vy, Math.max(8, car.v)) - car.pitch) * Math.min(1, dt * 4);
    const g = groundAt(car.x, car.z);
    const r = C.resolve({ x: car.x, z: car.z }, 1.2, car.y);
    const down = car.y <= g + 0.02;
    if (r.hit || down) {
      flying.delete(car); car.air = false; car.y = g; car.vy = Math.min(0, car.vy);
      const soft = !r.hit && car.vy > -4.5 && Math.abs(car.roll) < 0.35;
      if (soft) { Sound.sfx('land', 0.6); toast('TOUCHDOWN', `${Math.round(car.airT)} S IN THE AIR. NICE AND EASY.`, 1800); car.v *= 0.8; }
      else { Sound.sfx('crash', 0.7); shake = 1; damage(car, 45 + Math.abs(car.vy) * 6); toast('HARD LANDING', 'THE FIELDHOPPER HAS SEEN BETTER DAYS', 1800); car.v *= 0.2; }
      car.roll = 0; car.pitch = 0; car.vy = 0;
    }
    Sound.engine(true, Math.min(1, car.v / 30), Math.abs(Input.y));
    $('mph').textContent = String(Math.round(Math.abs(car.v) * 2.237));
    return true;
  }

  // ---- the Main Line Trolley: runs up and down Main Street by itself, stopping every few blocks. Get on at a stop
  let trolley: Veh | null = null;
  const tro = { held: 0, pts: [] as { x: number; z: number }[], acc: [] as number[], L: 0, s: 0, dir: 1, wait: 0, stops: [] as number[], v: 0, yaw: 0 };
  {
    let raw: { x: number; z: number }[] = [];
    if (REAL && realData) {
      // the Main Street line's own track (the map has the trolley rails): chain the pieces from the north end,
      // always moving on away from the start, so a crossover never sends it back up the other track
      const S0 = { x: -4570, z: -2410 };
      const pieces = (realData as RealData).rails.filter((r) => r.t === 1).map((r) => r.p);
      const far = (x: number, z: number) => Math.hypot(x - S0.x, z - S0.z);
      let e = { ...S0 }; raw.push(e);
      const used = new Set<number>();
      for (let guard = 0; guard < 400; guard++) {
        let pick = -1, rev = false, best = far(e.x, e.z) + 5;
        pieces.forEach((p, i) => {
          if (used.has(i)) return;
          const n = p.length;
          if (Math.hypot(p[0] - e.x, p[1] - e.z) < 3 && far(p[n - 2], p[n - 1]) > best) { pick = i; rev = false; best = far(p[n - 2], p[n - 1]); }
          else if (Math.hypot(p[n - 2] - e.x, p[n - 1] - e.z) < 3 && far(p[0], p[1]) > best) { pick = i; rev = true; best = far(p[0], p[1]); }
        });
        if (pick < 0) break;
        used.add(pick); const p = pieces[pick];
        if (rev) for (let i = p.length - 4; i >= 0; i -= 2) raw.push({ x: p[i], z: p[i + 1] }); else for (let i = 2; i < p.length; i += 2) raw.push({ x: p[i], z: p[i + 1] });
        e = raw[raw.length - 1];
      }
      if (raw.length < 3) raw = [];
    } else for (let x = -460; x <= 460; x += 20) raw.push({ x, z: -160 });
    // even spacing, every 3 m
    for (let i = 1; i < raw.length; i++) {
      const a = raw[i - 1], b = raw[i], n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 3));
      for (let k = i === 1 ? 0 : 1; k <= n; k++) tro.pts.push({ x: a.x + (b.x - a.x) * k / n, z: a.z + (b.z - a.z) * k / n });
    }
    let L = 0; tro.acc = tro.pts.map((p, i) => (i ? (L += Math.hypot(p.x - tro.pts[i - 1].x, p.z - tro.pts[i - 1].z)) : 0)); tro.L = L;
    if (L > 300) {
      const nStops = Math.max(2, Math.round(L / 320));
      for (let k = 0; k <= nStops; k++) tro.stops.push(L * k / nStops);
      // the rails (the real map draws its own): two thin dark strips down the middle of the street
      const pos: number[] = [];
      if (!REAL) for (let i = 1; i < tro.pts.length; i++) {
        const a = tro.pts[i - 1], b = tro.pts[i], d = Math.hypot(b.x - a.x, b.z - a.z) || 1, nx = -(b.z - a.z) / d, nz = (b.x - a.x) / d;
        for (const off of [-0.72, 0.72]) {
          const o0 = off - 0.05, o1 = off + 0.05, y = 0.035;
          pos.push(a.x + nx * o0, y, a.z + nz * o0, b.x + nx * o0, y, b.z + nz * o0, b.x + nx * o1, y, b.z + nz * o1, a.x + nx * o0, y, a.z + nz * o0, b.x + nx * o1, y, b.z + nz * o1, a.x + nx * o1, y, a.z + nz * o1);
        }
      }
      const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); rg.computeVertexNormals();
      scene.add(new THREE.Mesh(rg, new THREE.MeshStandardMaterial({ color: '#3a3a40', metalness: 0.7, roughness: 0.35, side: THREE.DoubleSide })));
      // start at the stop nearest the player's start, but not on top of them
      const sp = REAL ? world.playerSpawn : world.carSpawn;
      let bi = 0, bd2 = 1e9; tro.pts.forEach((p, i) => { const d = Math.hypot(p.x - sp.x, p.z - sp.z); if (d < bd2) { bd2 = d; bi = i; } });
      tro.s = Math.min(L - 1, tro.acc[bi] + 70);
      const at = troAt(tro.s);
      trolley = rosterVeh('main-line-trolley', at.x, at.z, at.yaw);
      tro.yaw = at.yaw;
      // mark the track, then move anything parked on it
      for (const q of tro.pts) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) trackCells.add(`${Math.round(q.x / 2) + i},${Math.round(q.z / 2) + j}`);
      for (let i = vehicles.length - 1; i >= 0; i--) {
        const v = vehicles[i]; if (v === trolley || v === cur || !onTrack(v.x, v.z)) continue;
        if (v.name === 'PARKED') { scene.remove(v.model.root); vehicles.splice(i, 1); continue; }
        const q = curbNear(v, 0, 200, v.model.length + 0.5); if (!q) continue;
        for (const g of tagged) if (g.v === v) { g.t.position.set(q.x, g.t.position.y, q.z); g.x = q.x; g.z = q.z; }
        if (v.model.root.userData.tagObj) (v.model.root.userData.tagObj as THREE.Object3D).position.set(q.x, (v.model.root.userData.tagObj as THREE.Object3D).position.y, q.z);
        v.x = q.x; v.z = q.z; v.yaw = q.yaw;
      }
    }
  }
  function troAt(s: number) {
    const a = tro.acc; let lo = 0, hi = a.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (a[m] <= s) lo = m; else hi = m; }
    const p0 = tro.pts[lo], p1 = tro.pts[hi], t = (s - a[lo]) / Math.max(1e-6, a[hi] - a[lo]);
    return { x: p0.x + (p1.x - p0.x) * t, z: p0.z + (p1.z - p0.z) * t, yaw: Math.atan2(p1.x - p0.x, p1.z - p0.z) };
  }
  // ---------- freight trains on the real map's railroad tracks (trains.ts)
  const trains = REAL && realData ? new Trains(scene, (realData as RealData).rails, lowSpec ? 1 : 2) : null;
  let trainHitAt = 0;
  function trainStep(dt: number) {
    if (!trains) return;
    const a = actorPos();
    trains.update(dt, a.x, a.z, lowSpec, (vol) => Sound.sfx('horn', 0.55 * vol, 0.42));
    const now = performance.now();
    // nobody stands on the tracks with a train on them: pushed out of the way, and it hurts if it's rolling
    const ay = ((mode === 'car' ? cur.model.root : mane.root).userData.standY as number | undefined) ?? 0;
    for (const T of trains.trains) for (const c of T.cars) {
      if (Math.abs(c.y - ay - (mode === 'car' ? 0 : P.y)) > 3) continue;
      const who = mode === 'car' ? cur : mode === 'board' ? sk : P, r = mode === 'car' ? Math.max(cur.model.width, cur.model.length) * 0.4 : 0.42;
      const dx = who.x - c.x, dz = who.z - c.z; if (dx * dx + dz * dz > (c.len / 2 + 6) ** 2) continue;
      const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), lf = dx * fx + dz * fz, ls = dx * fz - dz * fx;
      const hl = c.len / 2 + r, hw = c.w / 2 + r;
      if (Math.abs(lf) >= hl || Math.abs(ls) >= hw) continue;
      const ps = hw - Math.abs(ls), sg = Math.sign(ls || 1);
      who.x += fz * (ps + 0.3) * sg; who.z += -fx * (ps + 0.3) * sg;
      if (T.v > 2 && now > trainHitAt) {
        trainHitAt = now + 1500; shake = 0.6; Sound.sfx('crash', 0.6, 0.7);
        if (mode === 'car') { damage(cur, 30); cur.v *= 0.2; toast('TRAIN!', 'IT ALWAYS WINS. WAIT AT THE CROSSING NEXT TIME.', 1600); }
        else { if (mode === 'board') boardOff(); hurt(15); P.vy = 6; P.grounded = false; toast('TRAIN!', 'STAY OFF THE TRACKS, MANE.', 1600); }
      }
    }
  }
  let troTag: THREE.Sprite | null = null;
  let troBell = 0;
  function trolleyStep(dt: number) {
    if (!trolley) return;
    const riding = mode === 'car' && cur === trolley;
    if (tro.wait > 0) { tro.wait -= dt; tro.v = 0; }
    else {
      const next = tro.dir > 0 ? tro.stops.find((q) => q > tro.s + 0.5) ?? tro.L : [...tro.stops].reverse().find((q) => q < tro.s - 0.5) ?? 0;
      const d = Math.abs(next - tro.s);
      // somebody in the way (you, a car, a cruiser, a parked ride, people, the police): it waits. Everything is
      // measured body to body: the trolley's own nose to the near edge of whatever is in front of it, across the
      // trolley's whole width, so a car crossing the track at an angle counts the moment any part of it is in the way
      const fx = Math.sin(trolley.yaw), fz = Math.cos(trolley.yaw), [thl, thw] = footprint(trolley.model);
      const inPath = (x: number, z: number, along: number, across: number, gap: number) => {
        const dx = x - trolley!.x, dz = z - trolley!.z, f = dx * fx + dz * fz;
        return f + along > thl - 0.3 && f - thl - along < gap && Math.abs(dx * fz - dz * fx) < thw + across; // (alongside it doesn't count)
      };
      const boxIn = (x: number, z: number, yaw: number, m: Parameters<typeof footprint>[0], gap: number) => {
        const [l, w] = footprint(m), ca = Math.abs(Math.sin(yaw) * fx + Math.cos(yaw) * fz), sa = Math.sqrt(Math.max(0, 1 - ca * ca));
        return inPath(x, z, l * ca + w * sa, l * sa + w * ca, gap);
      };
      const ped = (p: Ped, gap: number) => p.rig.root.visible && inPath(p.x, p.z, 0.4, 0.55, gap);
      const anyIn = (gap: number) => (mode === 'foot' && inPath(P.x, P.z, 0.4, 0.55, gap)) || (mode === 'board' && inPath(sk.x, sk.z, 0.6, 0.55, gap))
        || (mode === 'car' && cur !== trolley && boxIn(cur.x, cur.z, cur.yaw, cur.model, gap))
        // anything parked on the track (your ride, left there), and the cruisers
        || vehicles.some((v) => v !== trolley && !(mode === 'car' && v === cur) && v.model.root.visible && boxIn(v.x, v.z, v.yaw, v.model, gap))
        || heat.units.some((u) => boxIn(u.x, u.z, u.yaw, u.model, gap))
        // traffic whichever way it's headed: crossing at a junction, or coming the other way down the track (an
        // oncoming car blocked by the trolley turns around after a few seconds, so the two never stand off for good)
        || traffic.cars.some((c) => boxIn(c.x, c.z, c.yaw, c.model, gap))
        // and it stops for people: anybody standing, crossing or lying on the track, and the police
        || traffic.peds.some((p) => ped(p, gap))
        || heat.officers.some((o) => inPath(o.x, o.z, 0.4, 0.55, gap)) || crews.who.some((w) => inPath(w.x, w.z, 0.4, 0.55, gap));
      // (it looks further ahead the faster it's going: far enough to stop short at its usual braking)
      const look = Math.max(4.8, tro.v * tro.v / 10 + 1.8);
      const blocked = anyIn(look);
      // right up against something: it never rolls into it, however long it has been waiting
      const touching = blocked && anyIn(0.6);
      const person = traffic.peds.some((p) => ped(p, look)) || heat.officers.some((o) => inPath(o.x, o.z, 0.4, 0.55, look)) || crews.who.some((w) => inPath(w.x, w.z, 0.4, 0.55, look))
        || (mode === 'foot' && inPath(P.x, P.z, 0.4, 0.55, look)) || (mode === 'board' && inPath(sk.x, sk.z, 0.6, 0.55, look));
      // a car that won't move gets a bell and then it creeps on through
      tro.held = blocked ? tro.held + dt : 0;
      if (tro.held > 8 && tro.held - dt <= 8) Sound.sfx('ding', 0.4, 1.1);
      // somebody who won't get off the track gets the bell over and over, but the trolley never rolls into a person
      if (person && tro.held > 8 && Math.floor(tro.held / 4) !== Math.floor((tro.held - dt) / 4)) Sound.sfx('ding', 0.35, 1.1);
      // people see it coming: anybody on the track in the next block steps off it, to whichever side they're nearer,
      // briskly (a quick hop clear when it's right on them), with a ding of the bell to tell them. They used to
      // stand there until the trolley had sat waiting on them for six seconds
      let clearing = false;
      for (const p of traffic.peds) {
        if (!p.rig.root.visible || p.down > 0 || p.hop > 0) continue;
        const dx = p.x - trolley.x, dz = p.z - trolley.z, f = dx * fx + dz * fz, sd = dx * fz - dz * fx;
        if (f < 0 || f > 22 || Math.abs(sd) > 2.4) continue;
        clearing = true;
        const ss = Math.sign(sd) || 1;
        if (f < 7 && Math.abs(sd) < 1.6 && tro.v > 1.5) { p.hop = 0.5; p.hopX = fz * ss * 5; p.hopZ = -fx * ss * 5; continue; }
        const k = (person && tro.held > 2 ? 3.2 : 2.6) * dt;
        p.x += fz * ss * k; p.z -= fx * ss * k; p.yaw = Math.atan2(fz * ss, -fx * ss); p.rig.root.rotation.y = p.yaw;
        p.rig.root.position.x = p.x; p.rig.root.position.z = p.z;
      }
      // the crews step off it too (somebody hanging out on the rails would hold it there for good otherwise)
      for (const w of crews.who) {
        const dx = w.x - trolley.x, dz = w.z - trolley.z, f = dx * fx + dz * fz, sd = dx * fz - dz * fx;
        if (f < 0 || f > 22 || Math.abs(sd) > 2.4) continue;
        clearing = true;
        const ss = Math.sign(sd) || 1, k = 3 * dt;
        w.x += fz * ss * k; w.z -= fx * ss * k; w.rig.root.position.x = w.x; w.rig.root.position.z = w.z;
      }
      if (clearing && performance.now() > troBell) { troBell = performance.now() + 3500; Sound.sfx('ding', riding ? 0.4 : 0.25, 1.15); }
      const want = touching || (blocked && (tro.held < 8 || person)) ? 0 : Math.min(tro.held > 8 ? 3 : 8, Math.max(1.2, d * 0.45));
      tro.v += Math.max(-6 * dt, Math.min(2 * dt, want - tro.v));
      const step = tro.v * dt;
      if (step >= d) {
        tro.s = next; tro.v = 0; tro.wait = 6;
        Sound.sfx('ding', riding ? 0.5 : 0.25, 1.3);
        if (tro.s >= tro.L - 0.5 || tro.s <= 0.5) tro.dir = -tro.dir;
        if (riding) toast('MAIN LINE', `STOP ${tro.stops.indexOf(tro.s) + 1} OF ${tro.stops.length}. GET OFF HERE OR RIDE ON.`, 1800);
      } else tro.s += step * tro.dir;
    }
    const at = troAt(tro.s);
    // double-ended: it faces the way the track runs, whichever way it's going
    let dy = at.yaw - tro.yaw; while (dy > Math.PI) dy -= 2 * Math.PI; while (dy < -Math.PI) dy += 2 * Math.PI;
    tro.yaw += dy * Math.min(1, dt * 4);
    trolley.x = at.x; trolley.z = at.z; trolley.yaw = tro.yaw + (tro.dir < 0 ? Math.PI : 0); trolley.y = 0; trolley.v = tro.v; trolley.pitch = 0; trolley.roll = 0;
    for (const w of trolley.model.wheels) w.rotation.x += tro.v * dt / 0.36;
    // its body is solid: nobody ends up inside it (riders are in the car, not out on the street). The people, the crews
    // and the police on foot go out the nearer side; a cruiser nosed into it is pushed clear. Traffic cars and people walking
    // are kept out by the street itself (it's always one of realTraffic's solids), this catches the rest
    for (const p of traffic.peds) if (p.rig.root.visible && (p.x - trolley.x) ** 2 + (p.z - trolley.z) ** 2 < 64) {
      const ox = p.x, oz = p.z; pushOut(p, trolley.x, trolley.z, trolley.yaw, 0.36, trolley.model);
      if (p.x !== ox || p.z !== oz) { C.resolve(p, 0.32); p.rig.root.position.x = p.x; p.rig.root.position.z = p.z; }
    }
    for (const o of heat.officers) if ((o.x - trolley.x) ** 2 + (o.z - trolley.z) ** 2 < 64) pushOut(o, trolley.x, trolley.z, trolley.yaw, 0.4, trolley.model);
    // the crews too (they walk their own corners, outside the traffic's people, so nothing else keeps them out of it)
    for (const w of crews.who) if ((w.x - trolley.x) ** 2 + (w.z - trolley.z) ** 2 < 64) { const ox = w.x, oz = w.z; pushOut(w, trolley.x, trolley.z, trolley.yaw, 0.4, trolley.model); if (w.x !== ox || w.z !== oz) { C.resolve(w, 0.4); w.rig.root.position.x = w.x; w.rig.root.position.z = w.z; } }
    for (const u of heat.units) if ((u.x - trolley.x) ** 2 + (u.z - trolley.z) ** 2 < 100) pushOut(u, trolley.x, trolley.z, trolley.yaw, footprint(u.model)[1], trolley.model);
    if (!troTag) { troTag = makeTag('MAIN LINE TROLLEY · RIDE IT', '#bfffc8'); scene.add(troTag); }
    troTag.position.set(trolley.x, 4.4, trolley.z); troTag.visible = !riding && tro.wait > 0;
    if (riding) { $('obj').textContent = `MAIN LINE TROLLEY · ${tro.wait > 0 ? 'AT THE STOP · GET OFF HERE' : 'NEXT STOP AHEAD'}`; Sound.engine(true, tro.v / 30, 0.2); $('mph').textContent = String(Math.round(tro.v * 2.237)); }
  }

  // horn in a ride with a job
  function rideHorn(v: Veh): boolean {
    const id = v.model.style.id ?? '';
    if (TAXI.has(id)) startFare('taxi');
    else if (id === 'gate-shuttle') startFare('shuttle');
    else if (id === 'freezer-bell') chime();
    else if (id === 'pocket-circuit-van') launchRC();
    else return false;
    return true;
  }
  // ---- the ACTIVATION STATION: NINO's golf cart loops downtown; hail it for a ride (activation.ts)
  const nino: ActivationStation | null = REAL && realTraffic ? new ActivationStation({
    scene, low: lowSpec,
    addVeh: (m, x, z, yaw, name) => addVeh(m, x, z, yaw, name),
    hour: () => gameMin / 60,
    maneFoot: () => (mode === 'foot' && !swimming ? P : null),
    maneAt: () => (mode === 'car' ? cur : mode === 'board' ? sk : P),
    riding: () => mode === 'car' && cur === nino?.veh,
    board: () => { if (mode === 'board') boardOff(); enterCar(nino!.veh as Veh); },
    getOff: () => { if (mode === 'car' && cur === nino?.veh) exitCar(); },
    people: () => [...traffic.peds.filter((q) => q.rig.root.visible), ...heat.officers.map((o) => ({ x: o.x, z: o.z })), ...crews.who, ...(mode === 'foot' ? [P] : mode === 'board' ? [sk] : [])],
    cars: () => [...[...vehicles.filter((v) => v.model.root.visible && !(mode === 'car' && v === cur && cur === nino?.veh)), ...heat.units].map((v) => { const [hl, hw] = footprint(v.model); return { x: v.x, z: v.z, yaw: v.yaw, hl, hw }; }),
      ...traffic.cars.map((c) => { const [hl, hw] = footprint(c.model); return { x: c.x, z: c.z, yaw: c.yaw, hl, hw }; })],
    say, toast,
    hydrate: (n) => { hyd = Math.min(100, hyd + n); },
  }) : null;
  function stage3cStep(dt: number) { walkStep(dt); fareStep(dt); rcStep(); trolleyStep(dt); nino?.step(dt); trainStep(dt); jobs.step(dt); }

  function clearLoop() {
    for (const s2 of loop.stops) { scene.remove(s2.beam, s2.tag); for (const r of s2.riders) scene.remove(r.root); }
    loop.stops = []; loop.on = false; $('obj').textContent = IDLE_OBJ;
  }
  function startLoop() {
    clearLoop();
    let at: { x: number; z: number } = { x: cur.x, z: cur.z };
    for (let k = 0; k < 5; k++) {
      const home = { x: cur.x, z: cur.z };
      const cands = curbPool(at, 330).filter((q) => { if (!fitsCurb(q, 12)) return false; const d = Math.hypot(q.x - at.x, q.z - at.z); return d > 110 && d < 320 && Math.hypot(q.x - home.x, q.z - home.z) > 60 && !loop.stops.some((s2) => Math.hypot(s2.x - q.x, s2.z - q.z) < 90); });
      // the last stop heads back toward where the loop started; the others are anywhere up the road
      const p = k === 4 ? cands.sort((q, r) => Math.hypot(q.x - home.x, q.z - home.z) - Math.hypot(r.x - home.x, r.z - home.z))[0] : cands[Math.floor(Math.random() * cands.length)];
      if (!p) break;
      const beam = makeBeam('#5ce1d0'); beam.scale.set(0.8, 0.25, 0.8); beam.position.set(p.x, 0, p.z); beam.visible = false; scene.add(beam);
      const tag = makeTag(`CITY LOOP STOP ${k + 1}`, '#9ff0e8'); tag.position.set(p.x, 3.2, p.z); tag.visible = false; scene.add(tag);
      // riders wait on the sidewalk side of the curb
      const sx = Math.cos(p.yaw), sz = -Math.sin(p.yaw);
      const riders = Array.from({ length: 2 + Math.floor(Math.random() * 3) }, (_, j) => {
        const rig = makePerson(Math.floor(Math.random() * 9999));
        rig.root.position.set(p.x - sx * 2.4 + Math.sin(p.yaw) * (j - 1) * 0.9, 0, p.z - sz * 2.4 + Math.cos(p.yaw) * (j - 1) * 0.9);
        rig.root.rotation.y = p.yaw + Math.PI / 2; rig.root.visible = false; scene.add(rig.root);
        return rig;
      });
      loop.stops.push({ x: p.x, z: p.z, yaw: p.yaw, beam, tag, riders });
      at = p;
    }
    if (!loop.stops.length) { toast('NO ROUTE HERE', 'TRY THE CITY LOOP FROM A BUSIER STREET', 1600); return; }
    loop.on = true; loop.i = 0; loop.cash = 0; loop.aboard = 0;
    toast('CITY LOOP', `${loop.stops.length} STOPS. PULL UP AT EACH ONE AND STOP. THE DOORS OPEN, THEY GET ON.`, 3200);
    Sound.sfx('select', 0.6);
  }
  function loopStep(dt: number) {
    if (bus) { const t = bus.model.root.userData.tagObj as THREE.Object3D; t.visible = !(mode === 'car' && cur === bus) && Math.hypot(bus.x - t.position.x, bus.z - t.position.z) < 4; }
    // riders who got off walk away from the bus and go on with their day
    for (let i = loop.off.length - 1; i >= 0; i--) {
      const o = loop.off[i]; o.t += dt; o.rig.root.position.x += o.dx * dt; o.rig.root.position.z += o.dz * dt; animateWalk(o.rig, o.t * 8, 1);
      if (o.t > 5) { scene.remove(o.rig.root); loop.off.splice(i, 1); }
    }
    if (!loop.on) return;
    const s2 = loop.stops[loop.i];
    const near = Math.hypot(P.x - s2.x, P.z - s2.z) < 220;
    s2.beam.visible = true; s2.tag.visible = near; for (const r of s2.riders) r.root.visible = near;
    const inBus = mode === 'car' && cur === bus;
    if (inBus) $('obj').textContent = `CITY LOOP STOP ${loop.i + 1}/${loop.stops.length} · ${Math.round(Math.hypot(cur.x - s2.x, cur.z - s2.z))} M · ${loop.aboard} ABOARD · $${loop.cash}`;
    // boarding: walk to the front door, then they're on
    if (loop.doors > 0) {
      loop.doors -= dt;
      const fx = Math.sin(cur.yaw), fz = Math.cos(cur.yaw);
      const door = { x: cur.x + fx * 4.6 - Math.cos(cur.yaw) * 1.6, z: cur.z + fz * 4.6 + Math.sin(cur.yaw) * 1.6 };
      for (let i = loop.board.length - 1; i >= 0; i--) {
        const rig = loop.board[i], q = rig.root.position, dx = door.x - q.x, dz = door.z - q.z, d = Math.hypot(dx, dz);
        if (d < 0.6) { scene.remove(rig.root); loop.board.splice(i, 1); loop.aboard++; loop.cash += 4; save.cash += 4; save.earned += 4; Sound.sfx('blip', 0.3); continue; }
        q.x += (dx / d) * 2.2 * dt; q.z += (dz / d) * 2.2 * dt; rig.root.rotation.y = Math.atan2(dx, dz); animateWalk(rig, performance.now() / 120, 1);
      }
      if (loop.doors <= 0) for (const rig of loop.board.splice(0)) { scene.remove(rig.root); loop.aboard++; loop.cash += 4; save.cash += 4; save.earned += 4; }
      if (loop.board.length === 0 && loop.doors < 1.6) {
        loop.doors = 0; Sound.sfx('clang', 0.3, 1.2);
        scene.remove(s2.beam, s2.tag);
        loop.i++;
        if (loop.i >= loop.stops.length) {
          const bonus = 20; loop.cash += bonus; save.cash += bonus; save.earned += bonus; loop.done++; writeSave(save);
          toast(`LOOP DONE: $${loop.cash}`, `${loop.aboard} RIDERS · +$${bonus} FOR THE FULL LOOP. GET BACK IN TO RUN IT AGAIN.`, 4000); Sound.sfx('ding', 0.7);
          loop.stops = []; loop.on = false; $('obj').textContent = IDLE_OBJ;
        } else toast('DOORS CLOSING', `NEXT: STOP ${loop.i + 1}`, 1300);
      }
      return;
    }
    if (inBus && Math.hypot(cur.x - s2.x, cur.z - s2.z) < 9 && Math.abs(cur.v) < 1.2) {
      // doors open: some get off, the waiting riders get on
      loop.doors = 6; loop.board = s2.riders.slice(); s2.riders = [];
      for (const r of loop.board) r.root.visible = true;
      const off = Math.min(loop.aboard, Math.floor(Math.random() * 3));
      loop.aboard -= off;
      for (let k = 0; k < off; k++) {
        const rig = makePerson(Math.floor(Math.random() * 9999)), fx = Math.sin(cur.yaw), fz = Math.cos(cur.yaw), sx = -Math.cos(cur.yaw), sz = Math.sin(cur.yaw);
        rig.root.position.set(cur.x + fx * (3.6 - k) + sx * 1.8, 0, cur.z + fz * (3.6 - k) + sz * 1.8); scene.add(rig.root);
        loop.off.push({ rig, t: 0, dx: sx * 1.2 + fx * 0.5, dz: sz * 1.2 + fz * 0.5 });
        rig.root.rotation.y = Math.atan2(sx, sz);
      }
      Sound.sfx('clang', 0.35, 0.9); toast('DOORS OPEN', `STOP ${loop.i + 1} · ${loop.board.length} GETTING ON${off ? ` · ${off} GETTING OFF` : ''}`, 1500);
    }
  }

  // people who stay put: clerks in front of the shops on the strips, and vendors with carts
  type Local = { rig: Rig; who: string; hi: string[]; wet: string[]; said: number };
  const locals: Local[] = [];
  const CLERK_HI = ['COME ON IN, WE OPEN!', 'EVERYTHING IN THE WINDOW ON SALE!', 'HEY MANE! YOUR UNCLE WAS JUST IN HERE.', 'AC IS ON INSIDE, BABY.', 'WE GOT IT IF YOU NEED IT.'];
  const CLERK_WET = ['NOT THE WINDOWS, MANE!', 'I JUST SWEPT OUT HERE!', 'OK, THAT WAS REFRESHING.'];
  {
    const picks2: { x: number; z: number; yaw: number }[] = [];
    for (const sp of world.shops) {
      const z = zoneAt(sp.x, sp.z);
      if (!/COOPER|SQUARE|MOUND|MIDTOWN/.test(z)) continue;
      if (picks2.some((q) => Math.hypot(q.x - sp.x, q.z - sp.z) < 45)) continue;
      if (!C.free(sp.x - 0.4, sp.z - 0.4, sp.x + 0.4, sp.z + 0.4)) continue;
      picks2.push(sp);
      if (picks2.length >= (lowSpec ? 5 : 9)) break;
    }
    for (const [i, sp] of picks2.entries()) {
      const rig = makePerson(900 + i * 13, { apron: true });
      rig.root.position.set(sp.x, 0, sp.z); rig.root.rotation.y = sp.yaw; scene.add(rig.root);
      locals.push({ rig, who: 'CLERK', hi: CLERK_HI, wet: CLERK_WET, said: 0 });
    }
  }
  type Vendor = { x: number; z: number; what: string; price: number; rig: Rig };
  const vendors: Vendor[] = [];
  const VENDOR_SPOTS: [string, number, 1 | -1, string, number][] = [['PARK AVE', -60, -1, 'FREEZE CUP', 10], ['COOPER ST', -60, 1, 'HOT TAMALES', 5], ['AIRWAYS BLVD', 220, -1, 'FREEZE CUP', 10], ['MADISON AVE', -200, 1, 'HOT TAMALES', 5]];
  for (const [rn, t, side, what, price] of VENDOR_SPOTS) {
    const r = roadNamed(rn), off = r.w / 2 + SIDEWALK * 0.55;
    const p = r.axis === 'x' ? { x: t, z: r.c + side * off } : { x: r.c + side * off, z: t };
    C.resolve(p, 1);
    const yaw = r.axis === 'x' ? (side > 0 ? Math.PI : 0) : side > 0 ? -Math.PI / 2 : Math.PI / 2; // facing the street
    const g = new THREE.Group(); g.position.set(p.x, 0, p.z); g.rotation.y = yaw; scene.add(g);
    const ice = what === 'FREEZE CUP';
    const cartM = new THREE.MeshStandardMaterial({ color: ice ? '#5ce1ff' : '#e07030', roughness: 0.5 });
    const cart = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.9, 0.8), cartM); cart.position.y = 0.75; cart.castShadow = true; g.add(cart);
    for (const sx of [-0.6, 0.6]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.08, 12).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#1a1a1e' })); w.position.set(sx, 0.2, 0.42); g.add(w); }
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.6), new THREE.MeshStandardMaterial({ color: '#d8d8e0' })); pole.position.set(0, 1.9, 0); g.add(pole);
    const umb = new THREE.Mesh(new THREE.ConeGeometry(1.3, 0.45, 10, 1, true), new THREE.MeshStandardMaterial({ color: ice ? '#f2f2f2' : '#f5c542', side: THREE.DoubleSide, roughness: 0.8 })); umb.position.y = 2.8; g.add(umb);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.36), new THREE.MeshBasicMaterial({ map: signTexture(what + 'S'.slice(ice ? 0 : 1), ice ? '#1c3f84' : '#7a1c10', '#ffffff') }));
    sign.position.set(0, 0.85, 0.41); g.add(sign);
    const rig = makePerson(700 + vendors.length * 29, { apron: true, cap: ice ? '#5ce1ff' : '#e07030' });
    rig.root.position.set(0, 0, -0.85); g.add(rig.root);
    C.addBox(p.x - 0.9, p.z - 0.9, p.x + 0.9, p.z + 0.9, 1.2);
    const front = { x: p.x + Math.sin(yaw) * 1.4, z: p.z + Math.cos(yaw) * 1.4 };
    vendors.push({ x: front.x, z: front.z, what, price, rig });
    locals.push({ rig, who: ice ? 'FREEZE CUP MAN' : 'TAMALE LADY', hi: ice ? ['FREEZE CUPS! COLD FREEZE CUPS!', 'GOT RED, GOT GRAPE, GOT PINEAPPLE!', 'TOO HOT TO WALK, BABY. GET A FREEZE CUP.'] : ['HOT TAMALES! HOT TAMALES!', 'MADE \'EM THIS MORNING.', 'A DOZEN OR A HALF, BABY?'], wet: ['WATCH THE CART!', 'YOU GONNA PAY FOR THAT ICE?', 'BOY, I\'M WORKING!'], said: 0 });
  }
  function buyVend(v: Vendor) {
    if (save.cash < v.price) { toast(`NEED $${v.price}`, 'RUN RIBS OR WIN A SKATE JAM', 1500); Sound.sfx('whiff', 0.4); return; }
    save.cash -= v.price; writeSave(save);
    if (v.what === 'FREEZE CUP') { ice = 100; hyd = Math.min(100, hyd + 15); toast('FREEZE CUP', `ICE SHIELD FULL, +15 HYDRATION · -$${v.price}`, 1600); }
    else { hyd = Math.min(100, hyd + 40); toast('HOT TAMALES', `+40 HYDRATION (THEY COME WITH A DRINK) · -$${v.price}`, 1600); }
    Sound.sfx('eat', 0.6);
  }

  // somebody nearby has something to say about what just happened
  const LAUGH = ['HA! THEY GOT YOU!', 'Y\'ALL SEE THAT?', 'NOT ME, MANE. NOT ME.', 'I\'M RECORDING THIS.', 'THAT\'S WHAT YOU GET!'];
  const FAN_LAUGH = ['SPLASH ZONE! LET\'S GO!', 'THAT\'S A TOUCHDOWN, BABY!', 'DO IT AGAIN!'];
  const WHOA = ['WHOA!', 'Y\'ALL SEE THAT?', 'SOMEBODY CALL THE BODY SHOP!', 'BIG BLUE GONNA NEED A MINUTE.'];
  const RAMMED = ['WATCH IT, MANE!', 'MY BUMPER!', 'YOU GOT INSURANCE?!', 'I JUST GOT THIS CAR!'];
  let reactAt = 0;
  function react(x: number, z: number, except: Ped | null, lines: string[]) {
    const now = performance.now(); if (now < reactAt) return;
    let best: Ped | null = null, bd = 12;
    for (const q of traffic.peds) { if (q === except || !q.rig.root.visible || q.wet > 0 || q.hop > 0) continue; const d = Math.hypot(q.x - x, q.z - z); if (d < bd) { bd = d; best = q; } }
    if (!best || Math.random() < 0.35) return;
    reactAt = now + 2500;
    const b = best;
    say('', lines[Math.floor(Math.random() * lines.length)], () => new THREE.Vector3(b.x, 2.4, b.z), 1600);
  }

  // ---------- knocked out cold: somebody Mane really put down (the bat, a ride, a beating while they're down, a
  // splash charge) stays down. Their pockets empty (cash, or the blaster they carried), the street reacts (some
  // scream and run, now and then somebody steps in to fight), and Medic One comes with the sirens on: a medic does
  // chest compressions till they come to. Get there first with a cold one and you bring them round yourself
  const outCold = new Map<Ped, { x: number; z: number; t: number; called: boolean }>();
  const soakDown = new WeakMap<Ped, number>();
  const SCREAM = ['AAAAH!', 'SOMEBODY CALL 911!', 'OH MY GOD!', 'HE KNOCKED THEM OUT!', 'RUN!'];
  const CAME_TO = ['WHAT... WHAT HAPPENED?', 'I\'M UP. I\'M UP.', 'MY HEAD... WHO GOT THE PLATE ON THAT CAN?', 'I SEE THE LIGHT... OH, IT\'S THE SIREN.'];
  let stepInAt = 0;
  function knockOut(p: Ped) {
    if (outCold.has(p) || p.down <= 0 || (litter && litter.ped === p)) return;
    outCold.set(p, { x: p.x, z: p.z, t: 0, called: false });
    // whatever's in their pockets
    if (!downPaid.has(p)) { downPaid.add(p); if (p.rig.root.userData.carry !== undefined) dropCarry(p.rig, p.x, p.z); else dropCash(p.x + (Math.random() - 0.5), p.z + (Math.random() - 0.5), 3 + Math.floor(Math.random() * 10)); }
    addHeat(1);
    // the people around: most get away from Mane, screaming; now and then one steps in
    const now = performance.now();
    let screams = 0;
    for (const q of traffic.peds) {
      if (q === p || q.down > 0 || !q.rig.root.visible) continue;
      const d = Math.hypot(q.x - p.x, q.z - p.z); if (d > 16) continue;
      if (now > stepInAt && d > 3 && Math.random() < 0.18 && mode === 'foot') {
        stepInAt = now + 30000;
        const rig = makePerson(Math.floor(Math.random() * 99999), {});
        crews.stepIn(rig, q.x + (Math.random() - 0.5) * 2, q.z + (Math.random() - 0.5) * 2);
        continue;
      }
      if (Math.random() < 0.6) {
        q.flee = Math.max(q.flee, 5);
        if (screams++ < 2) { const b = q; window.setTimeout(() => say('', SCREAM[Math.floor(Math.random() * SCREAM.length)], () => new THREE.Vector3(b.x, 2.4, b.z), 1400), 200 + screams * 450); }
      }
    }
  }
  function cameTo(p: Ped, by: 'you' | 'crew') {
    outCold.delete(p);
    if (p.down > 0.8) { p.down = 0.8; if (p.rx) p.rx.t = Math.max(p.rx.t, p.rx.dur - 0.8); }
    say('', CAME_TO[Math.floor(Math.random() * CAME_TO.length)], () => new THREE.Vector3(p.x, 2.2, p.z), 2200);
    if (by === 'you') { save.cash += 25; save.earned += 25; save.helped++; writeSave(save); toast('YOU BROUGHT THEM ROUND', 'A COLD ONE BEFORE THE MEDICS GOT THERE · +$25', 2400); Sound.sfx('ding', 0.6); }
  }
  function outColdStep(dt: number) {
    for (const [p, o] of outCold) {
      o.t += dt;
      const far = Math.hypot(p.x - P.x, p.z - P.z) > 170;
      // moved (pushed, recycled to another street), gone, or long forgotten: let them get up on their own
      if (p.rx?.fl && o.t < 2.5) { o.x = p.x; o.z = p.z; } // (still flying or skidding from the hit: out cold where they end up)
      if (!traffic.peds.includes(p) || Math.hypot(p.x - o.x, p.z - o.z) > 4 || far || (!o.called && o.t > 75) || o.t > 100) { outCold.delete(p); continue; }
      if (p.down < 1.5) traffic.hold(p, 2);
      if (!o.called && o.t > 4 && services.revives < 2) {
        o.called = true;
        const c = realTraffic?.curbAt(p.x, p.z);
        const curb = c ? { x: c.rx + (p.x - c.rx) * 0.4, z: c.rz + (p.z - c.rz) * 0.4 } : { x: p.x, z: p.z };
        if (!services.startRevive(P.x, P.z, p.x, p.z, curb, (by) => cameTo(p, by), () => !outCold.has(p))) o.called = false;
        else if (o.t < 4.2) toast('SOMEBODY CALLED IT IN', 'MEDIC ONE IS ON THE WAY · GET THEM A COLD ONE FIRST AND IT\'S ON YOU', 2200);
      }
    }
  }
  // the litterbug: drops a bag of trash and runs. Soak them before they get away.
  let litter: { ped: Ped; bag: THREE.Object3D; until: number } | null = null, litterAt = performance.now() + 90000;
  const bagM = new THREE.MeshStandardMaterial({ color: '#1a1a1e', roughness: 0.4 });
  function startLitter(force = false) {
    const a = actorPos();
    const pool = traffic.peds.filter((q) => q.rig.root.visible && q.wet <= 0 && q.hop <= 0 && q.kind !== 'skater' && Math.hypot(q.x - a.x, q.z - a.z) > (force ? 6 : 25) && Math.hypot(q.x - a.x, q.z - a.z) < 80);
    if (!pool.length) return false;
    const ped = pool.sort((p1, p2) => Math.hypot(p1.x - a.x, p1.z - a.z) - Math.hypot(p2.x - a.x, p2.z - a.z))[0];
    const bag = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 8), bagM); bag.scale.y = 0.8; bag.position.set(ped.x, 0.26, ped.z); scene.add(bag);
    litter = { ped, bag, until: performance.now() + 45000 };
    ped.dir = (Math.hypot(ped.x + Math.sin(ped.yaw) - a.x, ped.z + Math.cos(ped.yaw) - a.z) < Math.hypot(ped.x - a.x, ped.z - a.z) ? -ped.dir : ped.dir) as 1 | -1;
    say('', 'NOBODY SAW THAT.', () => new THREE.Vector3(ped.x, 2.4, ped.z), 2000);
    toast('LITTERBUG!', 'SOMEBODY JUST TRASHED THE BLOCK. SOAK THEM BEFORE THEY GET AWAY (GREEN ! ON THE MAP)', 3200);
    return true;
  }
  function endLitter() { if (!litter) return; const b = litter.bag; window.setTimeout(() => scene.remove(b), 2500); litter = null; litterAt = performance.now() + 120000 + Math.random() * 60000; }
  function caughtLitterbug() {
    if (!litter) return;
    const p = litter.ped; p.flee = 0; p.wet = 2.2;
    say('', 'OK, OK! I\'LL PICK IT UP!', () => new THREE.Vector3(p.x, 2.4, p.z), 2200);
    save.cash += 50; save.earned += 50; save.litter++; writeSave(save);
    toast('NEIGHBORHOOD HERO', 'LITTERBUG CAUGHT. KEEP ORANGE MOUND CLEAN · +$50', 2600); Sound.sfx('ding', 0.7); Sound.sfx('splash', 0.5);
    respectPop();
    endLitter();
  }

  // fender benders: a car stops short, the one behind taps it, both drivers get out and talk it over
  type Incident = { a: Car; b: Car; ra: Rig; rb: Rig; t: number; i: number };
  let incident: Incident | null = null, incidentAt = performance.now() + 50000;
  const ARGUE: [0 | 1, string][] = [[1, 'YOU STOPPED SHORT!'], [0, 'YOU WAS ON MY BUMPER!'], [1, 'IT WAS A TAP. A KISS!'], [0, 'MY GRANDMAMA\'S CAR, THOUGH!'], [1, '...WE GOOD?'], [0, 'WE GOOD. DRIVE SAFE.']];
  function startIncident(force = false) {
    const a0 = actorPos();
    for (const a of traffic.cars) {
      if (a.aether || a.hold > 0 || a.pull > 0) continue;
      const d = Math.hypot(a.x - a0.x, a.z - a0.z);
      if (d < (force ? 10 : 30) || d > 110) continue;
      let b = traffic.cars.find((o) => o !== a && !o.aether && o.road === a.road && o.dir === a.dir && (!realTraffic || realTraffic.sameLane(a, o)) && (a.t - o.t) * a.dir > 3 && (a.t - o.t) * a.dir < 16);
      if (!b) {
        // nobody right behind: bring a car in from out of sight to be the one that tapped it
        const t2 = a.t - a.dir * 7.5;
        if (!realTraffic && (t2 < a.road.a + 6 || t2 > a.road.b - 6)) continue;
        b = traffic.cars.find((o) => o !== a && !o.aether && o.hold <= 0 && Math.hypot(o.x - a0.x, o.z - a0.z) > 90);
        if (!b) continue;
        if (realTraffic) { if (!realTraffic.placeBehind(b, a, 7.5)) continue; }
        else {
        b.road = a.road; b.dir = a.dir; b.t = t2; b.lane = a.lane; b.speed = 0;
        const q = a.road.axis === 'x' ? { x: t2, z: a.z } : { x: a.x, z: t2 };
        b.x = q.x; b.z = q.z; b.yaw = a.yaw;
        }
      }
      a.hold = b.hold = 11; b.bump = 0.5; a.bump = 0.5;
      const mk = (c: Car, s: number) => {
        const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw);
        const r = makePerson(Math.floor(Math.random() * 9999));
        r.root.position.set(c.x + fz * 1.7 * s + fx * (s > 0 ? 0 : 0), 0, c.z - fx * 1.7 * s); scene.add(r.root);
        return r;
      };
      const ra = mk(a, -1), rb = mk(b, -1);
      // stand between the cars, facing each other
      const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, fx = Math.sin(a.yaw), fz = Math.cos(a.yaw), sx = -fz * 2, sz = fx * 2;
      ra.root.position.set(mx + sx + fx * 0.7, 0, mz + sz + fz * 0.7); rb.root.position.set(mx + sx - fx * 0.7, 0, mz + sz - fz * 0.7);
      ra.root.rotation.y = Math.atan2(-fx, -fz); rb.root.rotation.y = Math.atan2(fx, fz);
      incident = { a, b, ra, rb, t: 0, i: 0 };
      Sound.sfx('tonk', 0.5, 0.7);
      return true;
    }
    return false;
  }

  // dollar bills on the sidewalk: walk (or drive) over them to grab them; they blow away after half a minute
  // a folded bundle of bills with a paper band: thick and bright enough to read on any pavement
  const billM = (() => {
    const c = document.createElement('canvas'); c.width = 128; c.height = 64; const g = c.getContext('2d')!;
    g.fillStyle = '#6cc46a'; g.fillRect(0, 0, 128, 64); g.strokeStyle = '#2f7a34'; g.lineWidth = 4; g.strokeRect(6, 6, 116, 52);
    g.fillStyle = '#2f7a34'; g.beginPath(); g.ellipse(64, 32, 13, 17, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#f2ead2'; g.fillRect(52, 0, 24, 64); // the band
    g.fillStyle = '#2f7a34'; g.font = 'bold 18px Arial'; g.textAlign = 'center'; g.fillText('$', 64, 39);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.7, emissive: '#2a6a2a', emissiveIntensity: 0.35 });
  })();
  const billG = new THREE.BoxGeometry(0.5, 0.07, 0.25);
  const BILL_REST = 0.19; // rests on top of the sidewalk (0.14 high on the real map) instead of sinking into it
  const bills: { obj: THREE.Mesh; glow: THREE.Sprite; x: number; z: number; amt: number; until: number; vy: number; y: number }[] = [];
  // a soft green halo around dropped money, so you can spot it on the pavement
  const cashGlowM = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!;
    const gr = g.createRadialGradient(64, 64, 8, 64, 64, 62);
    gr.addColorStop(0, 'rgba(120,255,120,0.04)'); gr.addColorStop(0.55, 'rgba(110,255,110,0.12)'); gr.addColorStop(0.74, 'rgba(140,255,140,0.32)'); gr.addColorStop(0.88, 'rgba(90,230,90,0.10)'); gr.addColorStop(1, 'rgba(60,200,60,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    return new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: true });
  })();
  function dropCash(x: number, z: number, amt: number) {
    const n = Math.min(4, Math.max(1, Math.round(amt / 2)));
    for (let i = 0; i < n; i++) {
      const obj = new THREE.Mesh(billG, billM); obj.castShadow = true;
      const bx = x + (Math.random() - 0.5) * 1.6, bz = z + (Math.random() - 0.5) * 1.6;
      obj.position.set(bx, 1.2, bz); obj.rotation.y = Math.random() * 6; scene.add(obj);
      const glow = new THREE.Sprite(cashGlowM); glow.scale.setScalar(0.9); glow.position.set(bx, 1.2, bz); glow.renderOrder = 2; scene.add(glow);
      bills.push({ obj, glow, x: bx, z: bz, amt: i === 0 ? amt - (n - 1) : 1, until: performance.now() + 30000, vy: 1.5, y: 1.2 });
    }
    Sound.sfx('pickup', 0.3, 1.4);
  }
  function billStep(dt: number, now: number, a: { x: number; z: number }) {
    for (let i = bills.length - 1; i >= 0; i--) {
      const b = bills[i];
      if (b.y > BILL_REST) { b.vy -= 6 * dt; b.y = Math.max(BILL_REST, b.y + b.vy * dt); b.obj.rotation.x = Math.sin(now / 120 + i) * 0.6; }
      else { b.obj.rotation.x = 0; b.obj.rotation.y += dt * 1.2; } // lands and slowly turns, like a pickup
      b.obj.position.y = b.y + (b.y <= BILL_REST ? 0.05 + Math.abs(Math.sin(now / 400 + i)) * 0.08 : 0);
      b.glow.position.y = b.obj.position.y + 0.05; b.glow.scale.setScalar(0.75 + Math.sin(now / 260 + i) * 0.05);
      b.glow.material.opacity = b.until - now < 5000 ? 0.5 + 0.5 * Math.sin(now / 90) : 1; // blinks before it blows away
      const got = Math.hypot(b.x - a.x, b.z - a.z) < (mode === 'car' ? 3 : 1.5);
      if (got || now > b.until) {
        b.obj.removeFromParent(); b.glow.removeFromParent(); bills.splice(i, 1);
        if (got) {
          save.cash += b.amt; save.earned += b.amt; save.tips += b.amt;
          if (b.amt > 1 || !bills.length) toast(`+$${b.amt}`, 'A TIP FOR THE COOL-OFF', 900);
          Sound.sfx('ding', 0.3, 1.5);
        }
      }
    }
  }
  let castSaid = 0, castTick = 0;
  function streetStep(dt: number, now: number) {
    const a = actorPos();
    billStep(dt, now, a);
    services.update(dt, a.x, a.z, [...traffic.cars, ...vehicles.filter((v) => v !== cur || mode !== 'car')].map((o) => ({ x: o.x, z: o.z })), now, heat.level > 0 || run.on || jam.on);
    // the district cast: someone in the guide says a word when Mane walks right up (one at a time), and every few
    // seconds one far-off walker is recast for where Mane is standing now and the hour
    if (CAST_ON) {
      if (mode === 'foot' && now > castSaid) for (const p of traffic.peds) {
        const id = p.rig.root.userData.cast as string | undefined;
        if (!id || !p.rig.root.visible || p.down > 0 || p.wet > 0 || p.hop > 0 || now < (p.rig.root.userData.said ?? 0) || Math.hypot(p.x - a.x, p.z - a.z) > 3.2) continue;
        const c = CAST_BY_ID.get(id)!; p.rig.root.userData.said = now + 45000; castSaid = now + 5000;
        say(c.name.toUpperCase(), castLine(c, Math.random), () => headPos(p.rig.root, 2.3), 2600);
        break;
      }
      for (const p of recastQ) { if (!recast(p)) break; recastQ.delete(p); }
      if (now > castTick) {
        castTick = now + 3000;
        const far = traffic.peds.filter((p) => Math.hypot(p.x - a.x, p.z - a.z) > 55);
        if (far.length) recastQ.add(far[Math.floor(Math.random() * far.length)]);
      }
    }
    // say hi when you pass
    for (const k of locals) {
      const p = k.rig.root.getWorldPosition(new THREE.Vector3());
      if (now > k.said && Math.hypot(p.x - a.x, p.z - a.z) < 5.5 && mode !== 'car') { k.said = now + 30000; say(k.who, k.hi[Math.floor(Math.random() * k.hi.length)], () => headPos(k.rig.root, 2.3), 2200); }
    }
    if (engine.sirenOn && cur !== engine) { engine.sirenOn = false; flash(engine.lights!, false, now); }
    // the litterbug runs until you soak them or they get far enough away
    if (!litter && now > litterAt && !heat.level && !run.on && !jam.on) { if (!startLitter()) litterAt = now + 20000; }
    if (litter) {
      const p = litter.ped; p.rig.root.visible = true;
      if (p.wet <= 0) { p.flee = 2; p.speed = 1.6; }
      if (now > litter.until || Math.hypot(p.x - a.x, p.z - a.z) > 150) { toast('THE LITTERBUG GOT AWAY', 'NEXT TIME, MANE', 1600); endLitter(); }
    }
    // the fender bender plays out, then everybody drives on
    if (!incident && now > incidentAt) { incidentAt = now + 60000 + Math.random() * 60000; startIncident(); }
    if (incident) {
      const inc = incident; inc.t += dt;
      const step = Math.floor((inc.t - 0.8) / 1.6);
      if (step >= 0 && step < ARGUE.length && step >= inc.i) {
        inc.i = step + 1;
        const [who, line] = ARGUE[step], r = who ? inc.rb : inc.ra;
        if (Math.hypot(r.root.position.x - a.x, r.root.position.z - a.z) < 60) say('DRIVER', line, () => headPos(r.root, 2.3), 1500);
      }
      for (const r of [inc.ra, inc.rb]) { r.armL.rotation.x = -0.6 + Math.sin(inc.t * 7) * 0.5; r.armR.rotation.x = -0.6 - Math.sin(inc.t * 6) * 0.5; }
      inc.a.hold = inc.b.hold = Math.max(inc.a.hold, 0.5);
      if (inc.t > 0.8 + ARGUE.length * 1.6 + 0.6) { scene.remove(inc.ra.root); scene.remove(inc.rb.root); inc.a.hold = inc.b.hold = 0; incident = null; }
    }
  }

  // ---------- your own notes on the map: pick the flag, tap a spot, write a few words
  let pinMode = false, noteAt: { x: number; z: number; i: number } | null = null;
  const NOTE_CHIPS = ['GOLD CAN?', 'JUMP', 'COME BACK', 'GOOD FOOD', 'SECRET', 'PARK HERE'];
  $('noteChips').innerHTML = NOTE_CHIPS.map((c) => `<button data-chip="${c}">${c}</button>`).join('');
  $('noteChips').addEventListener('click', (e) => { const c = (e.target as HTMLElement).dataset.chip; if (c) (($('noteText') as HTMLInputElement).value = c); });
  const closeNote = () => { $('noteBox').style.display = 'none'; noteAt = null; ($('noteText') as HTMLInputElement).blur(); };
  function openNote(x: number, z: number, i: number) {
    noteAt = { x, z, i };
    $('noteHead').textContent = i >= 0 ? 'YOUR NOTE' : 'PIN A NOTE HERE';
    ($('noteText') as HTMLInputElement).value = i >= 0 ? save.notes[i].text : '';
    $('noteDel').style.display = i >= 0 ? '' : 'none';
    $('noteSave').textContent = i >= 0 ? 'SAVE' : 'PIN IT';
    $('noteBox').style.display = 'flex';
    if (!Input.touch) ($('noteText') as HTMLInputElement).focus();
  }
  $('zPin').addEventListener('click', () => { pinMode = !pinMode; $('zPin').classList.toggle('on', pinMode); refreshMap(); });
  $('noteSave').addEventListener('click', () => {
    if (!noteAt) return;
    const text = (($('noteText') as HTMLInputElement).value || 'NOTE').toUpperCase().slice(0, 20);
    if (noteAt.i >= 0) save.notes[noteAt.i].text = text;
    else save.notes.push({ x: Math.round(noteAt.x), z: Math.round(noteAt.z), text });
    if (save.notes.length > 30) save.notes.shift();
    writeSave(save); closeNote(); pinMode = false; $('zPin').classList.remove('on'); Sound.sfx('blip', 0.4); refreshMap();
  });
  $('noteDel').addEventListener('click', () => { if (noteAt && noteAt.i >= 0) { save.notes.splice(noteAt.i, 1); writeSave(save); } closeNote(); Sound.sfx('whiff', 0.3); refreshMap(); });
  $('noteCancel').addEventListener('click', closeNote);
  ($('noteText') as HTMLInputElement).addEventListener('keydown', (e) => { if (e.key === 'Enter') $('noteSave').click(); if (e.key === 'Escape') closeNote(); });
  // cars you left in your garages come back where you left them
  for (const h of homes) {
    const g = save.garage[h.id];
    if (!g || !save.owned.includes(h.id)) continue;
    const kind = (['sedan', 'coupe', 'aether', 'van', 'boxy', 'suv', 'pickup'] as const).includes(g.kind as never) ? g.kind as CarStyle['kind'] : 'sedan';
    const gs = g.id ? ROSTER.find((r) => r.id === g.id && r.built && r.make) : undefined;
    const v = addVeh(gs ? makeVehicle({ ...styleOf(gs), body: g.body }) : optimizeCar(makeCar({ body: g.body, kind })), h.bay.x, h.bay.z, bayYaw(h.bay), 'YOURS');
    if (g.mods) { v.mods = { ...g.mods }; modCar(v, v.mods); } // the custom shop's work comes back with it
    if (g.dmg && v.paint) { v.dmg = Math.min(99, g.dmg); v.paint.color.copy(v.paintBase).lerp(new THREE.Color('#5a5650'), v.dmg / 260); }
    h.stored = v;
  }
  const homeAt = () => homes.find((h) => mode === 'foot' && Math.hypot(P.x - h.door.x, P.z - h.door.z) < 2);
  function homeStep() {
    for (const h of homes) {
      if (!save.owned.includes(h.id)) continue;
      // which car is parked in the bay (not one you're sitting in)
      const by = bayYaw(h.bay), bfx = Math.sin(by), bfz = Math.cos(by);
      const inBay = vehicles.find((v) => !v.home && !(mode === 'car' && v === cur) && Math.abs(v.v) < 0.5 && Math.abs((v.x - h.bay.x) * bfx + (v.z - h.bay.z) * bfz) < 3.4 && Math.abs((v.x - h.bay.x) * bfz - (v.z - h.bay.z) * bfx) < 1.8) ?? null;
      if (inBay !== h.stored) {
        h.stored = inBay;
        save.garage[h.id] = inBay ? { kind: inBay.model.style.kind, body: inBay.model.style.body, dmg: Math.round(inBay.dmg), id: inBay.model.style.id, ...(modCount(inBay.mods) ? { mods: inBay.mods } : {}) } : null;
        writeSave(save);
        if (inBay) { inBay.taken = 0; inBay.name = 'YOURS'; toast('STORED IN THE GARAGE', `IT'LL BE HERE NEXT TIME · ${h.name}`, 1800); Sound.sfx('clang', 0.4, 0.7); }
      }
    }
  }
  function useHome(h: (typeof homes)[number]) {
    if (!save.owned.includes(h.id)) {
      if (save.cash < h.price) { toast(`$${h.price} TO MOVE IN`, 'RUN RIBS, WIN SKATE JAMS, SAVE UP', 2000); Sound.sfx('whiff', 0.4); return; }
      save.cash -= h.price; save.owned.push(h.id); writeSave(save);
      h.bayObj.visible = true; tagHome(h); homeRewards();
      h.ring.children.forEach((c) => ((c as THREE.Mesh).material as THREE.MeshBasicMaterial).color.set('#3ae07a'));
      toast(`WELCOME HOME: ${h.name}`, 'REST HERE TO SAVE. PARK A CAR IN THE GARAGE BAY TO KEEP IT.', 3000); Sound.sfx('ding', 0.7);
      return;
    }
    if (heat.level) { toast('NOT WITH THE PATROL OUTSIDE', 'LOSE THE HEAT FIRST', 1800); return; }
    // rest: six hours pass, you're topped off, and the game saves here
    paused = true;
    const fade = $('fade'); fade.textContent = '6 HOURS LATER...'; fade.style.opacity = '1';
    setTimeout(() => {
      gameMin = (gameMin + 360) % 1440; hyd = 100; save.home = h.id; save.clock = gameMin; writeSave(save);
      fade.style.opacity = '0'; paused = false; Input.clearPressed();
      const hh = Math.floor(gameMin / 60);
      toast('SAVED', `RESTED AT ${h.name} · ${hh < 12 ? 'GOOD MORNING' : hh < 18 ? 'GOOD AFTERNOON' : 'GOOD EVENING'}, MANE`, 2200);
    }, 1300);
  }
  // every game starts Downtown on Beale, right by Uncle T at the pit (Jack's call); resting at a home still keeps the clock
  { const h = homes.find((k) => k.id === save.home && save.owned.includes(k.id)); if (h && save.clock >= 0) gameMin = save.clock; }
  // autosave: progress is written as it happens; this also keeps the clock and the time played
  let autoT = 0;
  function autosave(dt: number) {
    save.played += dt; autoT += dt;
    if (autoT > 30) { autoT = 0; writeSave(save); }
  }
  window.addEventListener('pagehide', () => writeSave(save));

  // ---------- stats (pause menu)
  function statsHtml() {
    const t = Math.floor(save.played), hh = Math.floor(t / 3600), mm = Math.floor((t % 3600) / 60);
    const e = explore, js = e?.jumpStats, money = e?.ex.money ?? {};
    const groups: [string, [string, string][]][] = [
      ['EXPLORATION', [['VINYL RECORDS', `${e?.vinylCount ?? 0}/${VINYL.length}`], ['SPLASHGATES', `${e?.gateCount ?? 0}/${GATE_SITES.length}`], ['RIDES LIST', `${save.driven.filter((d) => COLLECTIBLE.some((c) => c.id === d)).length}/${COLLECTIBLE.length}`],
        ['PLACES OWNED', `${homes.filter((h) => save.owned.includes(h.id)).length}/${homes.length}`], ['GEAR STASHES', `${save.stash?.length ?? 0}/${stashes.length}`], ['WEAPONS', `${carried.length}/${BLASTERS.length}`], ['WALKED', `${(save.walked / 1609).toFixed(1)} MI`], ['DROVE', `${(save.drove / 1609).toFixed(1)} MI`]]],
      ['CHALLENGES', [['MAYHEM', `${e?.mayhemCount ?? 0}/20 (${e?.mayhemLive ?? 0} PLAYABLE NOW)`], ['MAYHEM TRIES / FAILS', `${Object.values(e?.mayhemStats.tries ?? {}).reduce((a, n) => a + n, 0)} / ${e?.mayhemStats.fails ?? 0}`],
        ...((REAL ? [['UNIQUE STUNT JUMPS', `${e?.jumpCount ?? 0}/${RAMPS.length}`], ['STUNT TRIES / MISSES', `${js?.tries ?? 0} / ${js?.fails ?? 0}`], ['STUNT BESTS', `${js?.bestDist ?? 0} M · ${js?.bestHeight ?? 0} M UP · ${js?.bestAir ?? 0} S`]] : [['STUNT SPOTS', `${save.stunts.length}/${RAMPS.length}`]]) as [string, string][]),
        ['RIB RUNS', String(save.runs)], ['BEST RIB RUN', `$${save.bestRun}`], ['BEST SKATE JAM', save.bestJam.toLocaleString()], ['BEST COMBO', save.bestCombo.toLocaleString()],
        ['JUMPS', String(save.jumps)], ['LONGEST JUMP', `${save.bestJump} M`], ['MOST AIR', `${save.bestAir} S`]]],
      ['EDUCATION', [['AQUIFER CARDS', `${e?.cardCount ?? 0}/50`], ['KNOWLEDGE', `${Math.round(((e?.cardCount ?? 0) / 50) * 100)}%`], ['HISTORICAL MARKERS', `${e?.markerCount ?? 0}/${e?.markers.length ?? 0}`], ...(MURALS_ON ? [['MURALS SEEN', `${e?.muralCount ?? 0}/${e?.murals.length ?? 0}`] as [string, string]] : [])]],
      ['ECONOMY', [['CASH ON HAND', `$${save.cash}`], ['CASH EARNED', `$${save.earned}`], ['TIPS PICKED UP', `$${save.tips}`], ['STUNT MONEY', `$${(money.jumps ?? 0).toLocaleString()}`], ['MAYHEM MONEY', `$${(money.mayhem ?? 0).toLocaleString()}`]]],
      ['JOBS', [['PARAMEDIC', `LEVEL ${save.jobs?.medic ?? 0}/10`], ['FIREFIGHTER', `LEVEL ${save.jobs?.fire ?? 0}/10`], ['VIGILANTE', `LEVEL ${save.jobs?.vigil ?? 0}/10`], ['MEMPHYS WATER RUNS', String(save.jobs?.runs ?? 0)], ['STREET RACES WON', `${save.jobs?.wins.length ?? 0}/4`], ['TAXI FARES', String(save.fares ?? 0)]]],
      ['GENERAL', [['TIME IN THE CITY', `${hh}H ${String(mm).padStart(2, '0')}M`], ['PEOPLE COOLED OFF', String(save.soaked)], ['RIDES BORROWED', String(save.rides)], ['NEIGHBORS HELPED', String(save.helped)], ['LITTERBUGS CAUGHT', String(save.litter)],
        ['HIGHEST HEAT', String(save.maxHeat)], ['TIMES WRITTEN UP', String(save.writeups)], ['CAR WASHES', String(save.washes)], ['CLOTHES OWNED', `${ITEMS.filter((i) => i.price && save.closet?.includes(i.id)).length}/${ITEMS.filter((i) => i.price).length}`]]],
    ];
    const roam = e ? `<p class="sRoam">FREE ROAM COMPLETION <b>${e.freeRoam}%</b><small>${e.roamParts().map(([k, n, of]) => `${k} ${n}/${of}`).join(' · ')}</small></p>` : '';
    return roam + groups.map(([g, rows]) => `<h4>${g}</h4>${rows.map(([k, v]) => `<div><span>${k}</span><b>${v}</b></div>`).join('')}`).join('');
  }
  $('mStats').addEventListener('click', () => {
    const on = $('statsBox').style.display !== 'grid';
    $('statsBox').style.display = on ? 'grid' : 'none'; $('mapBox').style.display = on ? 'none' : 'block'; $('exBox').style.display = 'none';
    $('mStats').textContent = on ? 'MAP' : 'STATS';
    if (on) $('statsBox').innerHTML = statsHtml(); else { bigmap.fit(); refreshMap(); }
  });

  // the AQUIFER CARD ALBUM (pause menu)
  $('mCards').addEventListener('click', () => { if (explore) explore.openAlbum(); else toast('CARDS', 'THE CARD ALBUM IS ON THE REAL MAP', 1600); });
  $('mJournal').addEventListener('click', () => { if (explore) explore.openJournal(); else toast('JOURNAL', 'THE HISTORY JOURNAL IS ON THE REAL MAP', 1600); });
  if (!MURALS_ON) $('mMurals').style.display = 'none'; // shelved until the real photos are in (murals.ts)
  $('mMurals').addEventListener('click', () => { if (explore) explore.openMurals(); else toast('MURAL MAP', 'THE MURALS ARE ON THE REAL MAP', 1600); });

  // ---------- the blaster wheel (GTA style, Jack 5 Dec 2026): eight slots, one kind of weapon each (WHEEL_GROUPS).
  // Point at a slot to pick it; a slot holding more than one cycles with ◀ ▶ (tap them on a phone), the mouse wheel
  // or L2/R2, and remembers what you picked there. 1-8 on the keyboard jump straight to a slot (again to cycle)
  let wheelOpen = false, wheelSel = -1, swapHeld = 0;
  const SLOTS = WHEEL_GROUPS;
  const slotPick = SLOTS.map((g) => g.items[0]); // what each slot hands you
  const slotOf = (b: number) => SLOTS.findIndex((g) => g.items.includes(b));
  const have = (b: number) => b < 0 || carried.includes(b);
  const inSlot = (i: number) => SLOTS[i].items.filter(have);
  const pickOf = (i: number) => { const h = inSlot(i); return h.includes(slotPick[i]) ? slotPick[i] : h[0] ?? SLOTS[i].items[0]; };
  const wheelEl = $('wheel');
  const slotEls = SLOTS.map((_, i) => {
    const el = document.createElement('div'); el.className = 'slot';
    el.innerHTML = '<em></em><img alt=""><span></span><i class="wPrev">◀</i><i class="wNext">▶</i><u></u>';
    // a touch on a slot holding more than one picks the slot first (its ◀ ▶ come up), a second touch takes it
    el.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); if (e.pointerType !== 'mouse' && wheelSel !== i && inSlot(i).length > 1) { wheelSel = i; renderWheel(); Sound.sfx('blip', 0.25, 1.2); return; } wheelSel = i; renderWheel(); closeWheel(true); });
    el.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { wheelSel = i; renderWheel(); } });
    for (const [c, d] of [['.wPrev', -1], ['.wNext', 1]] as const) el.querySelector(c)!.addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); wheelSel = i; slotCycle(d); });
    wheelEl.appendChild(el); return el;
  });
  function slotCycle(d: number) {
    const i = wheelSel; if (i < 0) return;
    const h = inSlot(i); if (h.length < 2) return;
    slotPick[i] = h[(h.indexOf(pickOf(i)) + d + h.length) % h.length]; renderWheel(); Sound.sfx('blip', 0.25, 1.4);
  }
  wheelEl.addEventListener('pointerdown', (e) => { e.preventDefault(); closeWheel(false); });
  wheelEl.addEventListener('wheel', (e) => { e.preventDefault(); if (Math.abs(e.deltaY) > 3) slotCycle(e.deltaY > 0 ? 1 : -1); }, { passive: false });
  window.addEventListener('mousemove', (e) => { if (wheelOpen) wheelPick(e.clientX - innerWidth / 2, e.clientY - innerHeight / 2, 40); });
  // 1-8: straight to a slot (pressed again, the next one in it)
  window.addEventListener('keydown', (e) => {
    const n = /^Digit([1-8])$/.exec(e.code); if (!n || e.repeat || paused || mode !== 'foot' || jack || downT > 0 || sip.on) return;
    const i = +n[1] - 1, h = inSlot(i); if (!h.length) { toast(SLOTS[i].name, 'NOTHING IN THIS SLOT YET. FIND ONE OR BUY ONE AT MEMPHYS WATERWORKS', 1500); return; }
    if (wheelOpen) { wheelSel = i; renderWheel(); return; }
    if (slotOf(wpn) === i && h.length > 1) slotPick[i] = h[(h.indexOf(wpn) + 1) % h.length];
    equip(pickOf(i));
  });
  $('wIcon').addEventListener('pointerdown', (e) => { e.stopPropagation(); e.preventDefault(); if (mode === 'foot' && !paused) { if (wheelOpen) closeWheel(false); else openWheel(); } });
  function layoutWheel() {
    const R = Math.min(150, innerHeight * 0.34, innerWidth * 0.36);
    wheelEl.style.setProperty('--wr', `${R * 2 + 100}px`);
    slotEls.forEach((el, i) => { const a = -Math.PI / 2 + (i * Math.PI * 2) / SLOTS.length; el.style.left = `calc(50% + ${Math.cos(a) * R}px)`; el.style.top = `calc(50% + ${Math.sin(a) * R}px)`; });
  }
  function renderWheel() {
    slotEls.forEach((el, i) => {
      const h = inSlot(i), b = pickOf(i);
      el.classList.toggle('off', !h.length); el.classList.toggle('sel', i === wheelSel); el.classList.toggle('many', h.length > 1);
      (el.querySelector('em') as HTMLElement).textContent = `${i + 1} ${SLOTS[i].name}`;
      const img = el.querySelector('img') as HTMLImageElement, src = b < 0 ? HAND_IMG : icons[b] ?? '';
      if (img.getAttribute('src') !== src) img.src = src;
      (el.querySelector('span') as HTMLElement).textContent = !h.length ? '—' : b < 0 ? 'HANDS' : BLASTERS[b].name;
      (el.querySelector('u') as HTMLElement).textContent = h.length > 1 ? `${h.indexOf(b) + 1}/${h.length}` : '';
    });
    const i = wheelSel, b = i >= 0 ? pickOf(i) : undefined, n = i >= 0 ? inSlot(i).length : 0;
    $('wMid').innerHTML = b === undefined ? '' : !n ? `${SLOTS[i].name}<small>NOTHING HERE YET. ${SLOTS[i].items.filter((k) => k >= 0).map((k) => BLASTERS[k].name).join(', ')}: OUT IN THE CITY, IN A GEAR STASH, OR AT MEMPHYS WATERWORKS</small>`
      : b < 0 ? `HANDS<small>FIRE TO PUNCH · TAP FOR A COMBO · ${carried.length} OF ${BLASTERS.length} FOUND</small>`
      : `${BLASTERS[b].name}<small>${BLASTERS[b].role} · ${ammoText(b)}${BLASTERS[b].max ? ` · ${AMMO[BLASTERS[b].ammo].water}` : ''}<br>${BLASTERS[b].tip}${n > 1 ? `<br><b>◀ ▶ ${isTouch ? 'FOR THE OTHER' : 'OR MOUSE WHEEL FOR THE OTHER'} ${n - 1}${isTouch ? ' · TAP AGAIN TO TAKE IT' : ''}</b>` : ''}</small>`;
  }
  function wheelPick(dx: number, dy: number, min = 0) {
    if (Math.hypot(dx, dy) < min) return;
    const step = (Math.PI * 2) / SLOTS.length;
    let a = Math.atan2(dy, dx) + Math.PI / 2; a = ((a % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const i = Math.round(a / step) % SLOTS.length;
    if (i !== wheelSel) { wheelSel = i; renderWheel(); }
  }
  function openWheel() { wheelOpen = true; layoutWheel(); wheelSel = slotOf(wpn); if (wheelSel >= 0) slotPick[wheelSel] = wpn; renderWheel(); wheelEl.style.display = 'block'; Sound.sfx('blip', 0.3); }
  function closeWheel(apply: boolean) {
    if (!wheelOpen) return;
    wheelOpen = false; wheelEl.style.display = 'none'; swapHeld = 0;
    if (!apply || wheelSel < 0 || !inSlot(wheelSel).length) return;
    const b = pickOf(wheelSel);
    if (b !== wpn) equip(b);
  }
  function equip(b: number, say_ = true) {
    if (b !== wpn) { drawT = 0.28; fireT = Math.max(fireT, 0.15); }
    wpn = b; charge = 0; jet = 0; showWeapon(); Sound.sfx('clang', 0.3, 1.4);
    if (say_) toast(b < 0 ? 'HANDS' : BLASTERS[b].name, b < 0 ? (isTouch ? 'PUNCH: TAP FOR JAB, CROSS, HOOK' : 'F TO PUNCH: TAP FOR JAB, CROSS, HOOK') : `${BLASTERS[b].tip} · ${AMMO[BLASTERS[b].ammo].water}`, 1400);
  }
  // Q tap / L2 R2: the next thing you carry, in wheel order
  function cycleWeapon(dir = 1) { const order = SLOTS.flatMap((g) => g.items.filter(have)); const b = order[(order.indexOf(wpn) + dir + order.length) % order.length]; const i = slotOf(b); if (i >= 0) slotPick[i] = b; equip(b); }

  // ---------- WATER GEAR (gear.ts): MEMPHYS WATERWORKS, the gear shop, and the hidden gear stashes
  save.stash ??= []; save.stashAt ??= {};
  // which way the street is from a sidewalk spot (null off the real map, or nowhere near one)
  const streetDir = (x: number, z: number) => {
    if (!realTraffic) return null;
    for (const d of [3.5, 6, 9]) for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2; if (realTraffic.offRoad(x + Math.sin(a) * d, z + Math.cos(a) * d)) return a; }
    return null;
  };
  const clear = (x: number, z: number, r: number) => C.free(x - r, z - r, x + r, z + r) && !world.waterAt?.(x, z);
  // the nearest open spot to (x, z): rings out to 4 m
  const openNear = (x: number, z: number, r: number) => {
    if (clear(x, z, r)) return { x, z };
    for (let d = 0.6; d <= 4; d += 0.6) for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2, q = { x: x + Math.cos(a) * d, z: z + Math.sin(a) * d }; if (clear(q.x, q.z, r)) return q; }
    return { x, z };
  };
  const rack = [12, 13, 14, 15, 1, 8, 3, 4].map((b) => ({ kind: BLASTERS[b].kind, make: () => makeBlaster(BLASTERS[b].kind) }));
  const wworks = WATERWORKS.map((w) => {
    let [x, z] = REAL ? w.real : w.classic, yaw = 0;
    if (realTraffic) {
      const p = realTraffic.sidewalkAt(x, z), a = streetDir(p.x, p.z); x = p.x; z = p.z;
      if (a !== null) {
        yaw = a;
        // slide along the walk until the kiosk and the spot in front of it are clear (a tree, a lamp, a planter)
        const tx = Math.cos(a), tz = -Math.sin(a), bx = x - Math.sin(a) * 1.3, bz = z - Math.cos(a) * 1.3;
        const tries = [0, 4, -4, 8, -8, 12, -12, 16, -16, 20, -20, 24, -24, 28, -28, 32, -32, 36, -36, 40, -40];
        for (const t of tries) {
          const cx = bx + tx * t, cz = bz + tz * t;
          if ([-1.4, 0, 1.4].every((u) => clear(cx + tx * u, cz + tz * u, 0.5)) && clear(cx + Math.sin(a) * 1.5, cz + Math.cos(a) * 1.5, 0.45)) { x = cx; z = cz; break; }
          if (t === -40) { x = bx; z = bz; }
        }
      }
    } else { const p = { x, z }; C.resolve(p, 2); x = p.x; z = p.z; }
    const g = makeWaterworks(rack); g.position.set(x, heightAt(x, z), z); g.rotation.y = yaw; scene.add(g);
    const c = Math.cos(yaw), sn = Math.sin(yaw);
    C.addPoly([[-1.7, -1.05], [1.7, -1.05], [1.7, 0.5], [-1.7, 0.5]].flatMap(([a, b]) => [x + a * c + b * sn, z - a * sn + b * c]), 2.6);
    return { ...w, x, z, yaw, fx: x + sn * 1.5, fz: z + c * 1.5, g };
  });
  const gearUI = new GearUI($('exBox'), {
    cash: () => save.cash,
    spend: (n) => { if (save.cash < n) return false; save.cash -= n; writeSave(save); Sound.sfx('pickup', 0.4, 1.3); return true; },
    has: (b) => carried.includes(b), ammo: (b) => ammo[b], carried: () => carried,
    give: (b) => { if (!carried.includes(b)) carried.push(b); ammo[b] = BLASTERS[b].max; save.carried = carried; writeSave(save); const i = slotOf(b); if (i >= 0) slotPick[i] = b; equip(b, false); },
    refill: (t) => { let n = 0; for (const b of carried) if (BLASTERS[b].max && (t === 'all' || BLASTERS[b].ammo === t) && ammo[b] < BLASTERS[b].max) { ammo[b] = BLASTERS[b].max; n++; } showWeapon(); return n; },
    scanner: () => !!save.scanner, buyScanner: () => { save.scanner = true; writeSave(save); },
    stashes: () => ({ found: save.stash!.length, of: stashes.length }),
    icon: (b) => icons[b] ?? '',
    close: () => closeMenu(),
  });
  function openGear(w: typeof wworks[number]) {
    if (heat.level >= 3) { toast('SHUTTERS DOWN', 'TOO MUCH HEAT OUT HERE. LOSE IT AND COME BACK', 1800); Sound.sfx('whiff', 0.4); return; }
    if (wheelOpen) closeWheel(false);
    openMenu();
    $('mapBox').style.display = 'none'; $('statsBox').style.display = 'none'; $('exBox').style.display = 'block'; $('mStats').textContent = 'MAP';
    gearUI.show(w.where);
  }
  // the stashes: a MEMPHYS cooler tucked off the street, no map icon (the STASH SCANNER shows the ones near you)
  const stashRing = new THREE.MeshBasicMaterial({ color: '#7fe6ff', transparent: true, opacity: 0.55 });
  const stashes = stashSpots(REAL_ZONES, !REAL).map((s) => {
    let x = s.x, z = s.z;
    if (realTraffic) {
      const p = realTraffic.sidewalkAt(x, z), a = streetDir(p.x, p.z); x = p.x; z = p.z;
      if (a !== null) { const q = { x: x - Math.sin(a) * 2.2, z: z - Math.cos(a) * 2.2 }; C.resolve(q, 0.6); if (clear(q.x, q.z, 0.45)) { x = q.x; z = q.z; } }
    } else { const p = { x, z }; C.resolve(p, 0.8); x = p.x; z = p.z; }
    ({ x, z } = openNear(x, z, 0.45));
    // never left standing in a street's lanes (openNear can push it off the curb): step out to the nearest open spot off the road
    if (realData && inLanes(realData as RealData, x, z)) {
      search: for (let r = 1; r <= 8; r++) for (let a = 0; a < 16; a++) {
        const px = x + Math.sin(a * Math.PI / 8) * r, pz = z + Math.cos(a * Math.PI / 8) * r;
        if (!inLanes(realData as RealData, px, pz) && clear(px, pz, 0.45)) { x = px; z = pz; break search; }
      }
    }
    C.addCircle(x, z, 0.42); // solid: he grabs it from beside it, he doesn't stand in it
    const g = makeStash(); g.position.set(x, heightAt(x, z), z); g.rotation.y = (x * 7.3 + z) % 6.28; scene.add(g);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.03, 4, 20), stashRing); ring.rotation.x = Math.PI / 2; ring.position.y = 0.08; g.add(ring);
    return { ...s, x, z, g, ring, lid: g.userData.lid as THREE.Object3D };
  });
  const stocked = (id: string) => (save.stashAt![id] ?? 0) <= Date.now();
  function gearStep(dt: number) {
    const a = actorPos();
    for (const s of stashes) {
      const d = Math.abs(a.x - s.x) + Math.abs(a.z - s.z);
      if (d > 80) continue;
      const full = stocked(s.id);
      s.lid.rotation.x += ((full ? 0 : -1.9) - s.lid.rotation.x) * Math.min(1, dt * 6);
      s.ring.visible = full; if (full) s.ring.rotation.z += dt;
      if (!full || mode !== 'foot' || Math.hypot(P.x - s.x, P.z - s.z) > 1.5 || downT > 0 || jack) continue;
      const first = !save.stash!.includes(s.id);
      if (first) { save.stash!.push(s.id); save.cash += STASH_CASH; save.earned += STASH_CASH; }
      const gun = s.gun !== undefined && first && !carried.includes(s.gun) ? s.gun : -1;
      for (const b of carried) if (BLASTERS[b].max) ammo[b] = BLASTERS[b].max;
      if (gun >= 0) { carried.push(gun); ammo[gun] = BLASTERS[gun].max; save.carried = carried; const i = slotOf(gun); if (i >= 0) slotPick[i] = gun; equip(gun, false); }
      save.stashAt![s.id] = Date.now() + STASH_BACK; writeSave(save);
      hyd = Math.min(100, hyd + 25); showWeapon(); stats();
      Sound.sfx(gun >= 0 ? 'maneMode' : 'pickup', 0.6);
      toast(first ? `GEAR STASH ${save.stash!.length} OF ${stashes.length}` : 'GEAR STASH',
        gun >= 0 ? `THE ${BLASTERS[gun].name}! ${BLASTERS[gun].role} · ${BLASTERS[gun].tip}` : first ? `+$${STASH_CASH} AND EVERY TANK FULL · ${s.zone}` : 'EVERY TANK FULL. IT FILLS BACK UP IN TEN MINUTES', 2800);
    }
  }

  // ---------- hands: punches. Whoever gets one goes over backward, sees stars, and gets up grumbling.
  let swingT = 0; // a throw's arm swing
  const YELP = ['WHOA!', 'HEY NOW!', 'OOF!', 'MY GOOD SHIRT!', 'WHAT IN THE...'];
  const GRUMBLE = ['A CAN JUST PUNCHED ME. A CAN.', 'I\'M TELLING YOUR MAMA, MANE.', 'WHAT I EVER DO TO YOU?!', 'THAT\'S IT. I\'M WALKING ON THE OTHER SIDE.', 'ALL RIGHT, ALL RIGHT. I\'M UP.', 'NOBODY SAW THAT. NOBODY.'];
  const SLAP_REACT = ['OOOH!', 'HE GOT PUNCHED BY A CAN!', 'Y\'ALL SEE THAT?', 'I\'M RECORDING THIS.', 'NOT ME, MANE. NOT ME.'];
  traffic.onUp = (p) => say('', GRUMBLE[Math.floor(Math.random() * GRUMBLE.length)], () => new THREE.Vector3(p.x, 2.4, p.z), 1900);
  // a real punch now (Jack, 3 Dec 2026): a jab, a cross and a hook from a guard, chained by tapping (hands.ts).
  // Each lands at full reach, not on the button
  function slap(dt: number) {
    if (Input.consume('fire')) {
      // somebody on the ground right in front (and nobody standing closer): the boot, not a punch
      const dn = !moves.punch && moves.kick < 0 ? downedAhead(2.5) : null;
      if (dn && !standingAhead(1.9)) {
        if (moves.kickNow()) {
          // turn to them and step in for it
          const tx = dn.ped ? dn.ped.x : dn.off!.x, tz = dn.ped ? dn.ped.z : dn.off!.z, d = Math.hypot(tx - P.x, tz - P.z) || 1;
          P.yaw = Math.atan2(tx - P.x, tz - P.z); P.vx += ((tx - P.x) / d) * Math.max(0, d - 1.1) * 3.5; P.vz += ((tz - P.z) / d) * Math.max(0, d - 1.1) * 3.5;
          Sound.sfx('whiff', 0.4, 0.9);
        }
        return;
      }
      const was = moves.punch;
      moves.press();
      if (moves.punch && moves.punch !== was) Sound.sfx('whiff', 0.35, 1.25 + Math.random() * 0.15);
    }
  }
  // the fight moves' clock: a punch landing, the bat connecting. Runs every frame on foot
  function movesStep(dt: number) {
    const was = moves.punch;
    const { landed, batHit, kicked } = moves.step(dt);
    if (kicked) downHit(false);
    if (moves.punch && moves.punch !== was) {
      // a step into each punch, more behind the cross
      const k = moves.punch === 'cross' ? 2.4 : moves.punch === 'hook' ? 1.8 : 1.5;
      P.vx += Math.sin(P.yaw) * k; P.vz += Math.cos(P.yaw) * k;
      if (was) Sound.sfx('whiff', 0.35, 1.2 + Math.random() * 0.2);
    }
    if (landed) slapHit();
    if (batHit) { if (moves.chop) downHit(true); else batHitNow(); }
  }
  // ---------- hitting people while they're down (Jack, 3 Dec 2026: like GTA). A kick on hands, the bat straight down,
  // and the blasters keep soaking them: each hit keeps them on the ground a while longer and jolts them
  const DOWN_GROAN = ['OK! OK! I\'M DOWN!', 'I\'M ALREADY ON THE GROUND, MANE!', 'NOT WHILE I\'M DOWN!', 'UNCLE! UNCLE!', 'I GIVE! I GIVE!', 'THAT\'S DIRTY, MANE!', 'AIGHT, YOU WIN!'];
  const DOWN_REACT = ['DAMN, MANE!', 'HE\'S ALREADY DOWN!', 'LET HIM UP, MANE!', 'THAT\'S COLD.', 'Y\'ALL SEEING THIS?'];
  const downPaid = new WeakSet<object>();
  const inFront = (x: number, z: number, r: number) => {
    const dx = x - P.x, dz = z - P.z, d = Math.hypot(dx, dz);
    if (d > r) return -1;
    const { fx, fz } = camForward();
    return Math.max(dx * Math.sin(P.yaw) + dz * Math.cos(P.yaw), dx * fx + dz * fz) > d * 0.2 ? d : -1;
  };
  function downedAhead(r: number): { ped?: Ped; off?: Officer } | null {
    let best: { ped?: Ped; off?: Officer } | null = null, bd = r;
    for (const q of traffic.peds) { if (!q.rig.root.visible || q.down <= 0) continue; const d = inFront(q.x, q.z, bd); if (d >= 0) { bd = d; best = { ped: q }; } }
    for (const o of heat.officers) { if (o.down <= 0) continue; const d = inFront(o.x, o.z, bd); if (d >= 0) { bd = d; best = { off: o }; } }
    return best;
  }
  function standingAhead(r: number) {
    return traffic.peds.some((q) => q.rig.root.visible && q.down <= 0 && q.hop <= 0 && inFront(q.x, q.z, r) >= 0)
      || heat.officers.some((o) => o.down <= 0 && inFront(o.x, o.z, r) >= 0)
      || crews.who.some((w) => !w.quit && inFront(w.x, w.z, r) >= 0);
  }
  function downHit(bat: boolean) {
    const t = downedAhead(bat ? 2.8 : 2.5);
    if (!t) return;
    const x = t.ped ? t.ped.x : t.off!.x, z = t.ped ? t.ped.z : t.off!.z;
    P.yaw = Math.atan2(x - P.x, z - P.z);
    Sound.sfx('tonk', bat ? 0.8 : 0.65, bat ? 0.5 : 0.75 + Math.random() * 0.15); feelHit(bat ? 0.36 : 0.3);
    if (t.ped) {
      const p = t.ped;
      if (litter && litter.ped === p) { caughtLitterbug(); return; }
      traffic.pile(p, bat ? 3 : 2.2); addHeat(bat ? 1.6 : 1); knockOut(p);
      if ((soakSaid.get(p) ?? 0) < performance.now()) { soakSaid.set(p, performance.now() + 1500); say('', DOWN_GROAN[Math.floor(Math.random() * DOWN_GROAN.length)], () => new THREE.Vector3(p.x, 1.4, p.z), 1200); }
      react(p.x, p.z, p, DOWN_REACT);
      // the first time they're hit down there, whatever was in their pockets comes out (once each)
      if (!downPaid.has(p) && Math.random() < 0.5) { downPaid.add(p); if (p.rig.root.userData.carry !== undefined) dropCarry(p.rig, p.x, p.z); else dropCash(p.x, p.z, 1 + Math.floor(Math.random() * 5)); }
    } else {
      const o = t.off!;
      heat.knock(o, P.x, P.z, o.down + (bat ? 3 : 2)); addHeat(3);
      say('OFFICER', ['I\'M DOWN, I\'M DOWN!', 'THAT\'S ANOTHER CHARGE, MANE!', 'BACKUP! OFFICER ON THE GROUND!'][Math.floor(Math.random() * 3)], () => new THREE.Vector3(o.x, 1.4, o.z), 1300);
    }
  }
  function slapHit() {
    if (explore?.mayhemMelee(P.x, P.z, P.yaw, 1.9)) { feelHit(0.3); return; }
    if (breakNear(P.x + Math.sin(P.yaw) * 1.0, P.z + Math.cos(P.yaw) * 1.0, 0.6, false, Math.sin(P.yaw), Math.cos(P.yaw))) { feelHit(0.25); return; }
    if (crews.slap(P.x, P.z, P.yaw)) { feelHit(0.3); return; }
    // an officer right in front of you: a slap puts them on the ground (and that's heat)
    for (const o of heat.officers) {
      if (o.down > 0) continue;
      const dx = o.x - P.x, dz = o.z - P.z, d = Math.hypot(dx, dz);
      if (d > 1.9 || dx * Math.sin(P.yaw) + dz * Math.cos(P.yaw) < d * 0.3) continue;
      P.yaw = Math.atan2(dx, dz); heat.knock(o, P.x, P.z, 4); addHeat(3);
      Sound.sfx('tonk', 0.7, 0.6); feelHit(0.32);
      say('OFFICER', ['OOF! ASSAULTING AN OFFICER!', 'YOU JUST SLAPPED THE LAW, MANE!', 'MY BADGE!'][Math.floor(Math.random() * 3)], () => new THREE.Vector3(o.x, 1.6, o.z), 1400);
      return;
    }
    // whoever's closest in front of Mane or the camera
    const { fx, fz } = camForward();
    const mx = Math.sin(P.yaw), mz = Math.cos(P.yaw);
    let best: Ped | null = null, bd = 1.9;
    for (const q of traffic.peds) {
      if (!q.rig.root.visible || q.down > 0 || q.hop > 0) continue;
      const dx = q.x - P.x, dz = q.z - P.z, d = Math.hypot(dx, dz);
      if (d < bd && Math.max(dx * mx + dz * mz, dx * fx + dz * fz) > d * 0.3) { bd = d; best = q; }
    }
    // a rider going by on a bike, a scooter or a Vespa: slap them off it
    let bestR: Car | null = null, br = 2.3;
    for (const c of traffic.cars) {
      if (!isTwo(c.model.style.kind) || (c.spill ?? 0) > 0 || !c.model.root.userData.riderRig || !c.model.root.userData.rider) continue;
      const dx = c.x - P.x, dz = c.z - P.z, d = Math.hypot(dx, dz);
      if (d < br && d < bd + 0.4 && Math.max(dx * mx + dz * mz, dx * fx + dz * fz) > d * 0.3) { br = d; bestR = c; }
    }
    if (bestR) {
      P.yaw = Math.atan2(bestR.x - P.x, bestR.z - P.z);
      Sound.sfx('tonk', 0.6, 0.7 + Math.random() * 0.2); feelHit(0.3); addHeat(0.7);
      say('RIDER', RIDER_SLAP[Math.floor(Math.random() * RIDER_SLAP.length)], () => new THREE.Vector3(bestR!.x, 2.4, bestR!.z), 1300);
      spillRider(bestR, bestR.model.root.userData.riderRig as Rig, true);
    } else if (best) bonk(best);
  }
  const RIDER_SLAPPED = ['WHO SLAPS A MAN OFF HIS BIKE?!', 'I\'M GOOD... MY PRIDE AIN\'T.', 'SOMEBODY GOT THAT ON CAMERA? NO? GOOD.', 'THAT\'S A VESPA, MANE. IT\'S ITALIAN.'];
  const RIDER_SLAP = ['WHOA! WHOA!', 'MANE! I WAS RIDING!', 'AW, NOT THE BIKE!', 'YOU CAN\'T DO THAT TO A MAN ON WHEELS!'];
  // running somebody down in the car: they go flying their own way (reactions.ts), it hurts, and by the third
  // time they give up whatever they had on them, the water gun or the cash
  const carHitN = new WeakMap<Ped, number>(), carHitAt = new WeakMap<Ped, number>();
  const CAR_HIT = ['MY HIP!', 'YOU BLIND?!', 'I GOT A LAWYER, MANE!', 'WATCH WHERE YOU DRIVIN\'!', 'THAT\'S A SIDEWALK, MANE!', 'I SAW MY WHOLE LIFE!', 'NOT AGAIN!'];
  const CAR_DROP = ['TAKE IT! TAKE IT! JUST STOP HITTING ME!', 'OK OK, YOU WIN! HERE!', 'THAT\'S ALL I GOT, MANE!', 'MY POCKETS! EVERYTHING FELL OUT!'];
  const CAR_REACT = ['OOOH!', 'Y\'ALL SEE THAT?', 'I\'M RECORDING THIS.', 'MANE, THAT\'S A PERSON!', 'MANE DID NOT JUST...'];
  // somebody thrown by a car (reactions.ts startFling) lands with a thud and stops at walls
  flingHooks.thud = (x, z, k) => { if (k > 0.15 && Math.hypot(x - P.x, z - P.z) < 60) { Sound.sfx('land', 0.25 + 0.5 * k, 0.7 + Math.random() * 0.2); } };
  flingHooks.solid = (p) => C.resolve(p, 0.32, 0, true).hit;
  function carHits(now: number) {
    if (mode !== 'car' || cur.dead || cur.air) return;
    // riding the trolley is a fare, not a getaway: it drives itself and stops for people, so whoever is beside it is just
    // eased out of the way and nobody calls it in on Mane
    const fx = Math.sin(cur.yaw), fz = Math.cos(cur.yaw), [L, W] = footprint(cur.model), sg = Math.sign(cur.v) || 1, fast = Math.abs(cur.v) > 3 && cur !== trolley && !cur.model.root.userData.selfDriven;
    // only people at the car's level: up on the I-40 deck, nobody down on Mud Island's sidewalks under it
    const cy = ((cur.model.root.userData.standY as number | undefined) ?? 0) + cur.y;
    const apart = (o: THREE.Object3D) => REAL && Math.abs(((o.userData.standY as number | undefined) ?? cy) - cy) > 2.5;
    for (const o of heat.officers) {
      if (o.down > 0 || (o.x - cur.x) ** 2 + (o.z - cur.z) ** 2 > 64 || apart(o.rig.root)) continue;
      const dx = o.x - cur.x, dz = o.z - cur.z, a = dx * fx + dz * fz, sd = dx * fz - dz * fx;
      if (Math.abs(a) > L + 0.35 || Math.abs(sd) > W + 0.35) continue;
      if (o.fl) continue; // (already thrown: in the air or skidding off)
      if (!fast) { const out = W + 0.4 - Math.abs(sd), ss = Math.sign(sd) || 1; o.x += fz * out * ss; o.z += -fx * out * ss; continue; }
      heat.fling(o, cur.x, cur.z, fx * cur.v, fz * cur.v); addHeat(4);
      Sound.sfx('tonk', 0.8, 0.5); feelHit(0.4); cur.v *= 0.85;
      say('OFFICER', ['OFFICER DOWN!', 'HIT AND RUN ON A COP, MANE?!', 'MY KNEE!'][Math.floor(Math.random() * 3)], () => new THREE.Vector3(o.x, 1.6, o.z), 1400);
    }
    for (const p of traffic.peds) {
      if (!p.rig.root.visible || (p.x - cur.x) ** 2 + (p.z - cur.z) ** 2 > 64 || apart(p.rig.root)) continue;
      const dx = p.x - cur.x, dz = p.z - cur.z, a = dx * fx + dz * fz, sd = dx * fz - dz * fx;
      if (Math.abs(a) > L + 0.35 || Math.abs(sd) > W + 0.35) continue;
      if (p.rx?.fl && p.rx.fl.landT < 0) continue; // (in the air already: the throw carries them clear)
      const hitNow = fast && p.down <= 0 && now >= (carHitAt.get(p) ?? 0);
      // nobody ends up under the car: whoever's in its footprint (and not being hit right now) goes off to the side they're on
      if (!hitNow) { const out = W + 0.36 - Math.abs(sd), ss = Math.sign(sd) || 1; p.x += fz * out * ss; p.z += -fx * out * ss; C.resolve(p, 0.32); p.rig.root.position.x = p.x; p.rig.root.position.z = p.z; continue; }
      if (litter && litter.ped === p) { caughtLitterbug(); continue; }
      carHitAt.set(p, now + 1500);
      traffic.knock(p, cur.x - fx * sg * L, cur.z - fz * sg * L, 'car', fx * cur.v, fz * cur.v); // thrown along the way the car was going
      if (Math.abs(cur.v) > 7) knockOut(p);
      Sound.sfx('tonk', 0.8, 0.5 + Math.random() * 0.2); feelHit(0.38); addHeat(1.2);
      damage(cur, 1.5 / (HANDLING[cur.model.style.kind]?.tough ?? 1), true); cur.v *= 0.85;
      const n = (carHitN.get(p) ?? 0) + 1;
      if (n >= 3) {
        carHitN.set(p, 0);
        if (p.rig.root.userData.carry !== undefined) dropCarry(p.rig, p.x, p.z);
        else dropCash(p.x, p.z, (p.kind === 'fan' ? 4 : 2) + Math.floor(Math.random() * 7));
        say('', CAR_DROP[Math.floor(Math.random() * CAR_DROP.length)], () => new THREE.Vector3(p.x, 2.2, p.z), 1800);
      } else {
        carHitN.set(p, n);
        say('', CAR_HIT[Math.floor(Math.random() * CAR_HIT.length)], () => new THREE.Vector3(p.x, 2.2, p.z), 1100);
      }
      react(p.x, p.z, p, CAR_REACT);
    }
    // crews, owners, bystanders who came for him: standing there shooting is no cover from a car
    for (const w of crews.who) {
      if ((w.x - cur.x) ** 2 + (w.z - cur.z) ** 2 > 64 || apart(w.rig.root)) continue;
      const dx = w.x - cur.x, dz = w.z - cur.z, a = dx * fx + dz * fz, sd = dx * fz - dz * fx;
      if (Math.abs(a) > L + 0.35 || Math.abs(sd) > W + 0.35 || (w.fl && w.fl.landT < 0)) continue;
      if (!fast || w.fl) { const out = W + 0.4 - Math.abs(sd), ss = Math.sign(sd) || 1; w.x += fz * out * ss; w.z += -fx * out * ss; C.resolve(w, 0.4); w.rig.root.position.x = w.x; w.rig.root.position.z = w.z; continue; }
      crews.runOver(w, cur.x - fx * sg * L, cur.z - fz * sg * L, fx * cur.v, fz * cur.v);
      Sound.sfx('tonk', 0.85, 0.5 + Math.random() * 0.15); feelHit(0.4); addHeat(1.2);
      damage(cur, 1.5 / (HANDLING[cur.model.style.kind]?.tough ?? 1), true); cur.v *= 0.85;
      say('', CAR_HIT[Math.floor(Math.random() * CAR_HIT.length)], () => new THREE.Vector3(w.x, 2.2, w.z), 1100);
    }
  }
  function bonk(p: Ped, _bat = false) {
    P.yaw = Math.atan2(p.x - P.x, p.z - P.z);
    Sound.sfx('tonk', 0.6, 0.7 + Math.random() * 0.2); feelHit(0.28);
    // a litterbug who gets slapped gives up, same as a soaking
    if (litter && litter.ped === p) { caughtLitterbug(); return; }
    traffic.knock(p, P.x, P.z);
    if (_bat) knockOut(p); // the bat puts them out cold
    dropCarry(p.rig, p.x, p.z); // whatever they were holding goes flying
    addHeat(0.7);
    say('', YELP[Math.floor(Math.random() * YELP.length)], () => new THREE.Vector3(p.x, 2.2, p.z), 900);
    react(p.x, p.z, p, SLAP_REACT);
  }

  // ---------- the water arsenal: every weapon fires the way its classic counterpart does
  let hoseN = 0;
  let wasHeld = false, holdT = 0, detonated = false, scope = 0, scopeWant = 0, lockOn: { x: number; z: number; y: number; who: string } | null = null;
  type Thrown = { kind: 'bottle' | 'charge'; obj: THREE.Object3D; x: number; y: number; z: number; vx: number; vy: number; vz: number; stuck: boolean; t: number };
  const thrown: Thrown[] = [];
  const puddles: { x: number; z: number; t: number; tick: number }[] = [];
  const lockRing = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.05, 6, 28), new THREE.MeshBasicMaterial({ color: '#ff3a2a', depthTest: false, transparent: true, opacity: 0.9 }));
  lockRing.renderOrder = 5; lockRing.visible = false; scene.add(lockRing);
  const camDir = new THREE.Vector3();
  // a shot's kick: k how hard (the arm and body pose, a jolt of the camera back along the shot), push shoves Mane
  // back (he has momentum now, so a big one slides him), climbK lifts the scoped aim a touch and it settles back
  function recoil(k: number, push = 0, climbK = 0) {
    rec = Math.min(1.3, rec + k);
    const fx = Math.sin(P.yaw), fz = Math.cos(P.yaw);
    camKick.x -= fx * k * 0.1; camKick.z -= fz * k * 0.1; camKick.y += k * 0.035;
    if (push) { P.vx -= fx * push; P.vz -= fz * push; }
    climb = Math.min(0.12, climb + climbK);
  }
  // a burst of spray off the nozzle on the big ones
  function muzzle(x: number, y: number, z: number, fx: number, fz: number, n: number) {
    for (let i = 0; i < n; i++) water.shoot(x + fx * 0.3, y, z + fz * 0.3, fx + (Math.random() - 0.5) * 1.4, 0.3 + Math.random() * 0.5, fz + (Math.random() - 0.5) * 1.4, 2.5 + Math.random() * 2, { size: 0.05, spread: 0.3, life: 0.3 });
  }
  // a hit you can feel: a marker where it landed and a tick (a big splash gets a bigger one and a jolt)
  const hitEl = document.createElement('div');
  hitEl.innerHTML = '<svg viewBox="-12 -12 24 24" width="26" height="26"><g stroke-linecap="round"><path d="M-9-9L-4-4M9-9L4-4M-9 9L-4 4M9 9L4 4" stroke="#0008" stroke-width="4.5"/><path d="M-9-9L-4-4M9-9L4-4M-9 9L-4 4M9 9L4 4" stroke="#fff" stroke-width="2.2"/></g></svg>';
  hitEl.style.cssText = 'position:fixed;left:0;top:0;pointer-events:none;z-index:40;opacity:0;transform:translate(-50%,-50%);';
  document.body.appendChild(hitEl);
  let hitAt = 0, hitTick = 0, hitFade = 0;
  const hv = new THREE.Vector3();
  function hitConfirm(x: number, y: number, z: number, big: boolean) {
    const now = performance.now();
    if (now - hitAt < 60 && !big) return;
    hitAt = now;
    hv.set(x, Math.max(0.6, Math.min(1.8, y)), z).project(camera);
    if (hv.z > 1 || Math.abs(hv.x) > 1.1 || Math.abs(hv.y) > 1.1) return;
    hitEl.style.left = ((hv.x * 0.5 + 0.5) * innerWidth).toFixed(0) + 'px'; hitEl.style.top = ((-hv.y * 0.5 + 0.5) * innerHeight).toFixed(0) + 'px';
    hitEl.style.transform = `translate(-50%,-50%) scale(${big ? 1.35 : 1})`;
    hitFade = big ? 0.3 : 0.16; hitEl.style.opacity = '1';
    if (now > hitTick) { hitTick = now + 110; Sound.sfx('blip', big ? 0.2 : 0.09, big ? 1.5 : 2.3); }
    if (big) feelHit(0.26);
  }
  function hitFadeStep(dt: number) { if (hitFade > 0) { hitFade -= dt; hitEl.style.opacity = hitFade > 0 ? Math.min(1, hitFade / 0.1).toFixed(2) : '0'; } }
  // the scoped weapons pick a target near the middle of the view, up to 160 m out
  function findLock() {
    camera.getWorldDirection(camDir);
    let best: typeof lockOn = null, bc = 0.997;
    const consider = (x: number, y: number, z: number, who: string) => {
      const dx = x - camera.position.x, dy = y - camera.position.y, dz = z - camera.position.z, d = Math.hypot(dx, dy, dz);
      if (d < 3 || d > 160) return;
      const c = (dx * camDir.x + dy * camDir.y + dz * camDir.z) / d;
      if (c > bc) { bc = c; best = { x, y, z, who }; }
    };
    for (const q of traffic.peds) if (q.rig.root.visible) consider(q.x, q.down > 0 ? 0.3 : 1.2, q.z, 'ped');
    for (const u of heat.units) consider(u.x, 1.1, u.z, 'unit');
    for (const o of heat.officers) consider(o.x, o.down > 0 ? 0.3 : 1.2, o.z, 'officer');
    for (const c of traffic.cars) consider(c.x, 1.0, c.z, 'car');
    return best as typeof lockOn;
  }
  // soft aim: the stream blasters pick whoever's nearest the line Mane's pointing down (a narrow cone, a little
  // wider on a phone) and the shot is thrown to land on them, arc and all, instead of flying off past
  let soft: { x: number; y: number; z: number } | null = null, softYaw: number | null = null;
  // free aim (GTA style): the shot doesn't have to go down the camera's line. On a phone, sliding a thumb off FIRE
  // points it that way (relative to the camera, like the move stick); on a computer it goes at the mouse cursor (the
  // point under it at chest height, so it carries just that far). With neither, the camera's line as before; a
  // controller's right stick turns the camera, so it aims that way. Soft aim then looks for someone along the new line.
  let aimYaw: number | null = null;
  const aimRay = new THREE.Raycaster(), aimNdc = new THREE.Vector2();
  function freeAim(at?: [number, number]): { fx: number; fz: number; d: number; y: number } | null {
    if (!at && Input.aimOn) {
      const { fx, fz } = camForward(), rx = -fz, rz = fx;
      const x = fx * Input.aimY + rx * Input.aimX, z = fz * Input.aimY + rz * Input.aimX, l = Math.hypot(x, z);
      return l > 0.05 ? { fx: x / l, fz: z / l, d: 0, y: 0 } : null;
    }
    if (!at && !Input.mouseAim()) return null;
    const r = renderer.domElement.getBoundingClientRect();
    if (!r.width || !r.height) return null;
    if (at) aimNdc.set(at[0], at[1]); else aimNdc.set((Input.mx - r.left) / r.width * 2 - 1, -((Input.my - r.top) / r.height) * 2 + 1);
    aimRay.setFromCamera(aimNdc, camera);
    const o = aimRay.ray.origin, v = aimRay.ray.direction, py = P.y + 1;
    const t = v.y < -0.005 ? (py - o.y) / v.y : -1;
    if (t > 0 && t < 300) {
      const x = o.x + v.x * t - P.x, z = o.z + v.z * t - P.z, d = Math.hypot(x, z);
      if (d > 1.2) return { fx: x / d, fz: z / d, d, y: py };
    }
    // over the sky, or right on Mane: the way the cursor's pointing, as far as the shot carries
    const l = Math.hypot(v.x, v.z) || 1;
    return { fx: v.x / l, fz: v.z / l, d: 0, y: 0 };
  }
  // ---------- aim mode (GTA style): hold to aim (right mouse, L1 on a controller; the AIM button on a phone toggles it).
  // The camera tucks in over a shoulder with a crosshair and Mane walks while aiming; X, R3 or the phone's swap button
  // move the camera to the other shoulder. On a phone or a controller it locks on to the nearest person in view; with
  // the mouse it starts as free aim (the crosshair), and the wheel or Tab locks on. Tab turns lock-on off and on for
  // that kind of control; locked, a flick of the camera (mouse, right stick, a swipe) or the wheel steps to the next
  // one that way. With no lock the shots go to the crosshair.
  type Tgt = { o: object; at: () => { x: number; y: number; z: number } | null };
  const LOCK_R = 32;
  let aimMode = false, aimLatch = false, aimHeldT = 0, shoulder = 1, lockPad = true, lockMouse = false, tgt: Tgt | null = null, tgtBlind = 0, flick = 0, flickIdle = 0, flickCool = 0;
  const tv = new THREE.Vector3();
  const pickLog: { dir: number; from: number; to: number; wrap: boolean }[] = []; // ?dev: the last few lock-on picks, in screen x
  function targets(): Tgt[] {
    const out: Tgt[] = [];
    for (const q of traffic.peds) out.push({ o: q, at: () => q.rig.root.visible && q.hop <= 0 && q.down <= 0 ? { x: q.x, y: 1.1, z: q.z } : null });
    for (const o of heat.officers) out.push({ o, at: () => o.down <= 0 ? { x: o.x, y: 1.15, z: o.z } : null });
    for (const w of crews.who) out.push({ o: w, at: () => !w.quit && w.rig.root.visible ? { x: w.x, y: 1.1, z: w.z } : null });
    for (const l of locals) out.push({ o: l, at: () => l.rig.root.visible && l.rig.root.parent === scene ? { x: l.rig.root.position.x, y: 1.1, z: l.rig.root.position.z } : null });
    for (const c of traffic.cars) out.push({ o: c, at: () => c.model.root.userData.riderRig && !c.spill ? { x: c.x, y: 1.25, z: c.z } : null });
    return out;
  }
  // where a target sits on screen, if it's in view, in reach and not behind a wall
  function onScreen(p: { x: number; y: number; z: number }) {
    const d = Math.hypot(p.x - P.x, p.z - P.z);
    if (d < 1 || d > LOCK_R) return null;
    tv.set(p.x, p.y, p.z).project(camera);
    if (tv.z > 1 || Math.abs(tv.x) > 1 || Math.abs(tv.y) > 1) return null;
    const sx = tv.x, sy = tv.y;
    if (C.ray(P.x, P.y + 1, P.z, p.x, p.y, p.z, 0.05) < 0.95) return null;
    return { sx, sy, d };
  }
  // dir 0: whoever's nearest the middle of the view (a nearer one wins a close call); dir 1 / -1: the next one to the
  // right / left of the current lock, wrapping round to the far side when there's nobody further that way
  function pickTarget(dir: number): Tgt | null {
    const cp = tgt?.at();
    const cs = cp ? (tv.set(cp.x, cp.y, cp.z).project(camera), tv.x) : 0;
    let best: Tgt | null = null, bs = Infinity, wrap: Tgt | null = null, ws = Infinity, bx = 0, wx = 0;
    for (const t of targets()) {
      if (dir && tgt && t.o === tgt.o) continue;
      const p = t.at(); if (!p) continue;
      const s = onScreen(p); if (!s) continue;
      if (!dir) { const sc = Math.hypot(s.sx, s.sy * 0.6) + s.d / LOCK_R * 0.35; if (sc < bs) { bs = sc; best = t; bx = s.sx; } continue; }
      const dx = (s.sx - cs) * dir;
      if (dx > 0.005) { const sc = dx + Math.abs(s.sy) * 0.3; if (sc < bs) { bs = sc; best = t; bx = s.sx; } }
      else if (dx < ws) { ws = dx; wrap = t; wx = s.sx; }
    }
    pickLog.push({ dir, from: cs, to: best ? bx : wx, wrap: !best && !!wrap }); if (pickLog.length > 6) pickLog.shift();
    return best ?? wrap ?? (dir ? tgt : null);
  }
  function aimStep(dt: number, aimable: boolean) {
    if (Input.consume('aimTog')) aimLatch = !aimLatch;
    const sw = Input.consume('shoulder') || Input.consume('behind'), lt = Input.consume('lockTog');
    const cyc = (Input.consume('cycleR') ? 1 : 0) - (Input.consume('cycleL') ? 1 : 0);
    const held = Input.isDown('aim');
    // a quick tap of L1 still swings the camera round behind him, as it did before it became the aim button
    if (!held && aimHeldT > 0 && aimHeldT < 0.2 && !Input.dragging && !aimLatch) { camYaw = P.yaw + Math.PI; camPitch = 0.28; }
    aimHeldT = held ? aimHeldT + dt : 0;
    if (!aimable) aimLatch = false;
    const on = aimable && (held || aimLatch);
    const lockPref = Input.rmb ? lockMouse : lockPad;
    if (on && !aimMode) { tgt = lockPref ? pickTarget(0) : null; flick = 0; tgtBlind = 0; }
    aimMode = on;
    if (!on) { tgt = null; return; }
    if (sw) { shoulder = -shoulder; Sound.sfx('whiff', 0.15, 1.8); }
    if (lt) {
      const lk = !lockPref; if (Input.rmb) lockMouse = lk; else lockPad = lk;
      tgt = lk ? pickTarget(0) : null; toast(lk ? 'LOCK-ON' : 'FREE AIM', lk ? 'AIMING LOCKS ON TO THE NEAREST' : 'AIM AT THE CROSSHAIR', 1000);
    }
    aimT = Math.max(aimT, 0.15);
    scopeWant = Math.max(scopeWant, 0.5);
    flickCool -= dt;
    let st = cyc;
    if (!st && tgt && flickCool <= 0 && Math.abs(flick) > 60) st = Math.sign(flick);
    if (st) { const n = tgt ? pickTarget(st) : pickTarget(0); if (n && n !== tgt) { tgt = n; Sound.sfx('blip', 0.12, 2.2); } flick = 0; flickCool = 0.3; }
    // the lock drops someone who's down, gone, out of reach or out of sight for a moment, and moves on to the next
    if (tgt) {
      const p = tgt.at();
      const lost = !p || Math.hypot(p.x - P.x, p.z - P.z) > LOCK_R * 1.25;
      tgtBlind = !lost && C.ray(P.x, P.y + 1, P.z, p!.x, p!.y, p!.z, 0.05) < 0.95 ? tgtBlind + dt : 0;
      if (lost || tgtBlind > 0.8) { tgt = null; tgt = lockPref ? pickTarget(0) : null; tgtBlind = 0; }
    }
    // locked: the camera swings round to keep them in front
    const tp = tgt?.at();
    if (tp) {
      let d = Math.atan2(tp.x - P.x, tp.z - P.z) + Math.PI - camYaw; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
      camYaw += d * Math.min(1, dt * 9);
    }
  }
  function softTarget(range: number, fx: number, fz: number) {
    const cone = Input.touch ? 0.93 : 0.96;
    let best: { x: number; y: number; z: number } | null = null, bs = -1;
    const consider = (x: number, y: number, z: number) => {
      const dx = x - P.x, dz = z - P.z, d = Math.hypot(dx, dz);
      if (d < 1 || d > range) return;
      const c = (dx * fx + dz * fz) / d;
      if (c < cone) return;
      if (C.ray(P.x, P.y + 1, P.z, x, y, z, 0.05) < 0.95) return; // a wall in the way: not a target
      const sc = c - d / range * 0.04; // the closer to the line wins, the nearer one breaks a tie
      if (sc > bs) { bs = sc; best = { x, y, z }; }
    };
    for (const q of traffic.peds) if (q.rig.root.visible && q.hop <= 0) consider(q.x, q.down > 0 ? 0.3 : 1.1, q.z);
    for (const o of heat.officers) consider(o.x, o.down > 0 ? 0.3 : 1.15, o.z);
    for (const w of crews.who) if (!w.quit && w.rig.root.visible) consider(w.x, 1.1, w.z);
    for (const l of locals) if (l.rig.root.visible && l.rig.root.parent === scene) consider(l.rig.root.position.x, 1.1, l.rig.root.position.z);
    for (const c of traffic.cars) if (c.model.root.userData.riderRig && !c.spill) consider(c.x, 1.25, c.z);
    return best as { x: number; y: number; z: number } | null;
  }
  // the swing itself is a pose over time (hands.ts); it connects partway through, as the bat comes across the front
  function batSwing() {
    const down = !!downedAhead(2.8) && !standingAhead(2.4);
    if (!moves.swing(down)) return;
    fireT = down ? CHOP_DUR : BAT_DUR;
    setTimeout(() => Sound.sfx('whiff', 0.55, 0.75), 120);
    P.vx += Math.sin(P.yaw) * 1.4; P.vz += Math.cos(P.yaw) * 1.4; // a stride into it
  }
  function batHitNow() {
    const { fx, fz } = camForward(), mx = Math.sin(P.yaw), mz = Math.cos(P.yaw);
    if (explore?.mayhemMelee(P.x, P.z, P.yaw, 2.6)) { feelHit(0.36); Sound.sfx('tonk', 0.8, 0.55); return; }
    if (breakNear(P.x + mx * 1.3, P.z + mz * 1.3, 0.8, true, mx, mz)) feelHit(0.3);
    if (crews.slap(P.x, P.z, P.yaw, true)) { feelHit(0.36); Sound.sfx('tonk', 0.8, 0.55); return; }
    for (const o of heat.officers) {
      if (o.down > 0) continue;
      const dx = o.x - P.x, dz = o.z - P.z, d = Math.hypot(dx, dz);
      if (d > 2.4 || dx * mx + dz * mz < d * 0.2) continue;
      heat.knock(o, P.x, P.z, 6); addHeat(4); Sound.sfx('tonk', 0.8, 0.55); feelHit(0.36);
      say('OFFICER', ['OFFICER DOWN!', 'WITH A BAT, MANE?!', 'MY BADGE!'][Math.floor(Math.random() * 3)], () => new THREE.Vector3(o.x, 1.6, o.z), 1400);
      return;
    }
    let n = 0;
    for (const q of traffic.peds) {
      if (!q.rig.root.visible || q.down > 0 || q.hop > 0) continue;
      const dx = q.x - P.x, dz = q.z - P.z, d = Math.hypot(dx, dz);
      if (d < 2.4 && Math.max(dx * mx + dz * mz, dx * fx + dz * fz) > d * 0.2 && n < 2) { bonk(q, true); n++; }
    }
    if (!n) for (const c of traffic.cars) if (Math.hypot(c.x - P.x, c.z - P.z) < 3) { c.bump = 0.5; Sound.sfx('tonk', 0.4, 0.6); break; }
  }
  function throwIt(kind: 'bottle' | 'charge', power: number, mx: number, my: number, mz: number, fx: number, fz: number) {
    const obj = makeBlaster(kind); obj.scale.setScalar(1.6); obj.position.set(mx, my, mz); scene.add(obj);
    const sp = kind === 'charge' ? 9 : 8 + power * 9;
    thrown.push({ kind, obj, x: mx, y: my, z: mz, vx: fx * sp, vy: 3.5 + power * 2.5, vz: fz * sp, stuck: false, t: 0 });
    Sound.sfx('throw', 0.45, kind === 'bottle' ? 1.2 : 1.4);
  }
  // a splash charge or a shattered bottle: everything in reach gets soaked
  function burstAt(x: number, y: number, z: number, r: number) {
    water.burst(x, Math.max(heightAt(x, z), y), z, r);
    wetHit({ x, y: 0.8, z, r, power: 4 });
    Sound.sfx('geyser', 0.45, 1.2); shake = Math.max(shake, Math.max(0, 0.3 - Math.hypot(x - P.x, z - P.z) * 0.01));
  }
  function thrownStep(dt: number) {
    for (let i = thrown.length - 1; i >= 0; i--) {
      const t = thrown[i]; t.t += dt;
      if (!t.stuck) {
        t.vy -= 11 * dt; t.x += t.vx * dt; t.y += t.vy * dt; t.z += t.vz * dt;
        t.obj.rotation.x += dt * 9;
        const g = heightAt(t.x, t.z) + 0.05, hitWall = t.y < 6 && !C.free(t.x - 0.1, t.z - 0.1, t.x + 0.1, t.z + 0.1);
        if (t.y <= g || hitWall) {
          if (t.kind === 'bottle') {
            // the glass breaks and leaves a puddle that soaks whoever walks through for a few seconds
            burstAt(t.x, g, t.z, 2.2); Sound.sfx('clang', 0.4, 2.2);
            puddles.push({ x: t.x, z: t.z, t: 7, tick: 0 });
            t.obj.removeFromParent(); thrown.splice(i, 1); continue;
          }
          t.stuck = true; t.y = Math.max(g, t.y); t.obj.rotation.set(0, t.obj.rotation.y, 0); Sound.sfx('tonk', 0.3, 1.6);
        }
      }
      t.obj.position.set(t.x, t.y, t.z);
      if (t.kind === 'charge') { const light = t.obj.children[1] as THREE.Mesh | undefined; if (light) light.visible = Math.floor(t.t * 3) % 2 === 0; }
    }
    for (let i = puddles.length - 1; i >= 0; i--) {
      const p = puddles[i]; p.t -= dt; p.tick -= dt;
      if (p.t <= 0) { puddles.splice(i, 1); continue; }
      if (p.tick <= 0) { p.tick = 0.4; water.burst(p.x, heightAt(p.x, p.z), p.z, 0.6); quietHits = true; wetHit({ x: p.x, y: 0.5, z: p.z, r: 2.2, power: 4 }); quietHits = false; }
    }
  }
  // what people drop: a weapon lying on the ground for 40 seconds, yours if you walk over it
  const dropped: { b: number; obj: THREE.Object3D; x: number; z: number; until: number }[] = [];
  function dropCarry(rig: Rig, x: number, z: number) {
    const b = rig.root.userData.carry as number | undefined;
    if (b === undefined) return;
    (rig.root.userData.carryObj as THREE.Object3D | undefined)?.removeFromParent();
    rig.root.userData.carry = undefined;
    const g = new THREE.Group();
    const m = makeBlaster(BLASTERS[b].kind); m.scale.setScalar(BLASTERS[b].max && BLASTERS[b].role === 'THROWN' ? 3.2 : 2); m.position.y = 0.55; g.add(m);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.03, 4, 20), new THREE.MeshBasicMaterial({ color: '#5ce1ff' })); ring.rotation.x = Math.PI / 2; ring.position.y = 0.2; g.add(ring);
    const px = x + (Math.random() - 0.5), pz = z + (Math.random() - 0.5);
    g.position.set(px, 0, pz); scene.add(g);
    dropped.push({ b, obj: g, x: px, z: pz, until: performance.now() + 40000 });
  }
  function droppedStep(dt: number, now: number) {
    for (let i = dropped.length - 1; i >= 0; i--) {
      const d = dropped[i];
      d.obj.rotation.y += dt * 2;
      if (now > d.until) { d.obj.removeFromParent(); dropped.splice(i, 1); continue; }
      if (mode !== 'foot' || Math.hypot(P.x - d.x, P.z - d.z) > 1.4) continue;
      const b = d.b, B = BLASTERS[b];
      if (carried.includes(b)) { ammo[b] = Math.min(B.max, ammo[b] + Math.ceil(B.max / 2)); toast(B.name, B.max ? `+${Math.ceil(B.max / 2)} ${AMMO[B.ammo].water}` : 'YOU ALREADY HAVE ONE', 1200); }
      else { carried.push(b); ammo[b] = B.max; save.carried = carried; writeSave(save); toast(`PICKED UP THE ${B.name}`, `${B.role} · ${B.tip} · ${carried.length} OF ${BLASTERS.length} FOUND`, 2600); equip(b, false); }
      Sound.sfx('pickup', 0.6); showWeapon();
      d.obj.removeFromParent(); dropped.splice(i, 1);
    }
    // officers come armed: a pistol on patrol, an SMG once it heats up, a rifle at the top
    for (const o of heat.officers) {
      if (o.rig.root.userData.armed) continue;
      o.rig.root.userData.armed = true; armRig(o.rig, heat.level >= 5 ? 8 : heat.level >= 3 ? 7 : 0);
    }
  }
  function blasters(dt: number, _now: number) {
    thrownStep(dt); droppedStep(dt, performance.now());
    scopeWant = 0;
    aimStep(dt, wpn >= 0 && !wheelOpen && BLASTERS[wpn].kind !== 'slugger');
    if (wpn < 0 || wheelOpen) {
      aimT = 0; charge = 0; jet = 0; holdT = 0; lockOn = null; lockRing.visible = false; $('chg').style.display = 'none'; guns.forEach((g) => (g.visible = false)); pack.visible = false; wasHeld = false;
      if (wpn < 0 && !wheelOpen) { slap(dt); movesStep(dt); if (moves.posePunch(mane)) fistL = fistR = moves.guard > 0.2 || !!moves.punch; }
      return;
    }
    if (BLASTERS[wpn].kind !== 'slugger' && moves.busy) moves.cancel();
    movesStep(dt);
    const b = BLASTERS[wpn];
    const held = Input.isDown('fire'), pressed = held && !wasHeld, released = !held && wasHeld;
    wasHeld = held;
    const heldFor = holdT; holdT = held ? holdT + dt : 0;
    fireT -= dt;
    aimT = Math.max(0, aimT - dt);
    let { fx, fz } = camForward();
    let up = 0.1 + (0.3 - camPitch) * 0.5;
    // the stream blasters: thrown at whoever's on the line (see softTarget), with the drop worked out
    const SOFT: Partial<Record<string, [number, number]>> = { drizzler: [24, 22], spritzer: [22, 20], triple: [21, 19], sprinkler: [18, 13], pack: [11, 7] };
    const sv = SOFT[b.kind];
    // free aim (see freeAim): every blaster but the bat and the two scoped ones (those aim down the camera, so on a
    // phone sliding off FIRE turns the camera instead)
    const scoped = b.kind === 'storm' || b.kind === 'cannon';
    let fa = b.kind !== 'slugger' && !scoped ? freeAim() : null;
    // aim mode: at the locked target, or with no lock, through the crosshair
    const tp = aimMode && !scoped ? tgt?.at() : null;
    if (tp) { const x = tp.x - P.x, z = tp.z - P.z, d = Math.hypot(x, z) || 1; fa = { fx: x / d, fz: z / d, d, y: tp.y }; }
    else if (aimMode && !scoped) fa = freeAim([0, 0]);
    if (fa) {
      fx = fa.fx; fz = fa.fz; aimYaw = Math.atan2(fx, fz);
      if (fa.d) { const ed = Math.min(fa.d, sv ? sv[1] : 24), v = sv ? sv[0] : 24; up = Math.max(-0.4, Math.min(0.6, (fa.y - P.y - 0.95) / ed + 4.9 * ed / (v * v))); }
    } else if (pressed || (!held && aimT <= 0)) aimYaw = null;
    if (scoped && Input.aimOn) { Input.camDX += Input.aimX * 420 * dt; Input.camDY -= Input.aimY * 260 * dt; Input.lastDrag = performance.now(); }
    // the muzzle: in his hand, out the way he's shooting (he may still be turning to face it)
    const fy = aimYaw ?? P.yaw;
    const rx = -Math.cos(fy), rz = Math.sin(fy);
    const hs = FOREGRIP[b.kind] ? 0.13 : 0.36; // the long ones are held in to the middle of the chest
    const mx = P.x + Math.sin(fy) * 0.75 + rx * hs, mz = P.z + Math.cos(fy) * 0.75 + rz * hs, my = P.y + 0.95;
    soft = sv && !tp && (held || aimT > 0) ? softTarget(sv[1], fx, fz) : null;
    softYaw = null;
    if (soft && sv) {
      const ex = soft.x - mx, ez = soft.z - mz, ed = Math.hypot(ex, ez) || 1;
      fx = ex / ed; fz = ez / ed; up = (soft.y - my) / ed + 4.9 * ed / (sv[0] * sv[0]);
      softYaw = Math.atan2(soft.x - P.x, soft.z - P.z);
    }
    const has = b.max === 0 || ammo[wpn] > 0;
    const use = () => { if (b.max > 0) ammo[wpn]--; showWeapon(); };
    const empty = () => { if (fireT < -0.4) { toast(`OUT OF ${AMMO[b.ammo].water}`, `GRAB ${AMMO[b.ammo].grab} OR HIT A MEMPHYS MACHINE`, 1800); Sound.sfx('drain', 0.3); fireT = 0.6; } };
    // where the scoped weapons point: straight down the camera's line of sight
    const aimDir = () => { camera.getWorldDirection(camDir); return { x: camDir.x, y: camDir.y + 0.02, z: camDir.z }; };
    if (swingT > 0) { swingT = Math.max(0, swingT - dt); mane.armR.rotation.x = -Math.sin(Math.PI * (1 - swingT / 0.32)) * 2.1; }
    let showCharge = 0;
    switch (b.kind) {
      case 'slugger':
        if (pressed && fireT <= 0) batSwing();
        break;
      case 'drizzler': // single shot per tap
        if (pressed) { aimT = 0.5; if (!has) empty(); else if (fireT <= 0) { fireT = 0.22; use(); for (let k = 0; k < 6; k++) water.shoot(mx + fx * k * 0.08, my, mz + fz * k * 0.08, fx, up, fz, 24, { size: 0.07, spread: 0.015 }); Sound.sfx('spray', 0.3, 1.5); recoil(0.4, 0.3); } }
        break;
      case 'spritzer': // full auto, light and a little loose
        if (held) { aimT = 0.4; if (!has) empty(); else if (fireT <= 0) { fireT = 0.06; use(); water.shoot(mx, my, mz, fx, up, fz, 22, { size: 0.06, spread: soft ? 0.04 : 0.07 }); recoil(0.1); if (Math.random() < 0.3) Sound.sfx('spray', 0.16, 1.4); } }
        break;
      case 'triple': // full auto, three streams
        if (held) { aimT = 0.4; if (!has) empty(); else if (fireT <= 0) { fireT = 0.09; use(); recoil(0.15); for (const o of [-0.09, 0, 0.09]) water.shoot(mx + Math.cos(P.yaw) * o * 2, my, mz - Math.sin(P.yaw) * o * 2, fx + fz * o * 0.4, up, fz - fx * o * 0.4, 21, { size: 0.065, spread: 0.06 }); if (Math.random() < 0.3) Sound.sfx('spray', 0.18, 1.1); } }
        break;
      case 'sprinkler': // one big square blast, then a pump
        if (pressed) {
          aimT = 0.5;
          if (!has) empty();
          else if (fireT <= 0) {
            fireT = 0.85; use(); shake = Math.max(shake, 0.12); recoil(0.9, 2.2); muzzle(mx, my, mz, fx, fz, 6);
            for (let i = -2; i <= 2; i++) for (let j = -1; j <= 1; j++) { const a = i * 0.07, c = Math.cos(a), sn = Math.sin(a); water.shoot(mx, my, mz, fx * c + fz * sn, up + j * 0.06, -fx * sn + fz * c, 18, { size: 0.085, spread: 0.03 }); }
            Sound.sfx('geyser', 0.35, 1.5); setTimeout(() => Sound.sfx('piston', 0.3, 1.2), 380);
          }
        }
        break;
      case 'pack': // a wide cloud of spray, up close
        if (held) { aimT = 0.4; if (!has) empty(); else if (fireT <= 0) { fireT = 0.02; use(); recoil(0.03); for (let k = 0; k < 3; k++) { const a = (Math.random() - 0.5) * 0.7, c = Math.cos(a), sn = Math.sin(a); water.shoot(mx, my, mz, fx * c + fz * sn, up + (Math.random() - 0.3) * 0.25, -fx * sn + fz * c, 9 + Math.random() * 4, { size: 0.07, spread: 0.2, life: 0.75 }); } if (Math.random() < dt * 8) Sound.sfx('spray', 0.2, 0.8); } }
        break;
      case 'gulp': // a water bomb that flies straight and bursts big
        if (pressed) { aimT = 0.6; if (!has) empty(); else if (fireT <= 0) { fireT = 1.2; use(); water.shoot(mx, my + 0.1, mz, fx, up * 0.4, fz, 26, { ball: true, size: 0.34, spread: 0.005, grav: 0.22 }); Sound.sfx('geyser', 0.5, 0.8); shake = Math.max(shake, 0.15); recoil(1, 2.8); muzzle(mx, my, mz, fx, fz, 5); } }
        break;
      case 'storm': // hold to aim in, firing fast and true
        if (held) {
          aimT = 0.4; scopeWant = 0.55;
          if (!has) empty();
          else if (fireT <= 0 && scope > 0.3) { fireT = 0.075; use(); recoil(0.12, 0, 0.006); const d = aimDir(); water.shoot(mx, my + 0.1, mz, d.x, d.y, d.z, 32, { size: 0.06, spread: 0.012, grav: 0.35 }); if (Math.random() < 0.3) Sound.sfx('spray', 0.18, 1.6); }
        }
        break;
      case 'cannon': // hold to scope in and lock on, let go to fire one long hard jet
        if (held) {
          aimT = 0.4; scopeWant = 1;
          if (!has) empty();
          else if (scope > 0.5) lockOn = findLock();
        } else if (released && has && scope > 0.5) {
          let d = aimDir();
          if (lockOn) { const dx = lockOn.x - mx, dy = lockOn.y - my - 0.1, dz = lockOn.z - mz, l = Math.hypot(dx, dy, dz); d = { x: dx / l, y: dy / l, z: dz / l }; }
          use(); fireT = 0.9; aimT = 0.6; recoil(1.3, 4.2, 0.07); muzzle(mx, my + 0.1, mz, d.x, d.z, 8);
          for (let k = 0; k < 6; k++) water.shoot(mx + d.x * k * 0.25, my + 0.1 + d.y * k * 0.25, mz + d.z * k * 0.25, d.x, d.y, d.z, 75, { size: 0.1, spread: 0.002, grav: 0.04 });
          Sound.sfx('geyser', 0.5, 1.3); shake = Math.max(shake, 0.1);
        }
        if (!held) lockOn = null;
        break;
      case 'balloon': case 'bottle': // hold to wind up, let go to throw
        if (held && has) { aimT = 0.4; charge = Math.min(1, charge + dt * 1.2); showCharge = charge; }
        else if (held && pressed) empty();
        if (released && charge > 0) {
          use(); aimT = 0.5; swingT = 0.32; P.vx += Math.sin(P.yaw) * (1 + charge * 1.5); P.vz += Math.cos(P.yaw) * (1 + charge * 1.5); // steps into the throw
          if (b.kind === 'balloon') { water.shoot(mx, my + 0.3, mz, fx, 0.45, fz, 8 + charge * 10, { ball: true, size: 0.2, spread: 0.01 }); Sound.sfx('throw', 0.45, 1.3); }
          else throwIt('bottle', charge, mx, my + 0.3, mz, fx, fz);
          charge = 0;
        }
        break;
      // the big four (MEMPHYS WATERWORKS, gear.ts)
      case 'hog': { // hold to spin the barrels up, then a torrent from all six; let go and they spin down
        const spin = guns[wpn].userData.spin as THREE.Object3D | undefined;
        if (held && has) { aimT = 0.4; jet = Math.min(1, jet + dt / 0.45); showCharge = jet < 1 ? jet : 0; if (jet < 1 && Math.random() < dt * 10) Sound.sfx('piston', 0.12, 2.2); }
        else { jet = Math.max(0, jet - dt * 1.6); if (held && pressed) empty(); }
        if (spin) spin.rotation.z += dt * 40 * jet;
        if (held && jet >= 1) {
          if (!has) empty();
          else if (fireT <= 0) {
            fireT = 0.035; use(); recoil(0.07, 0.35);
            for (let k = 0; k < 2; k++) { const a = (Math.random() - 0.5) * 0.08, c = Math.cos(a), sn = Math.sin(a); water.shoot(mx, my, mz, fx * c + fz * sn, up + (Math.random() - 0.5) * 0.05, -fx * sn + fz * c, 25, { size: 0.085, spread: 0.05, r: 0.8 }); }
            shake = Math.max(shake, 0.04); if (Math.random() < 0.35) Sound.sfx('spray', 0.2, 0.9);
          }
        }
        break;
      }
      case 'flood': // one giant torpedo that flies flat and bursts like a broken water main
        if (pressed) {
          aimT = 0.7;
          if (!has) empty();
          else if (fireT <= 0) {
            fireT = 1.6; use(); recoil(1.4, 5, 0.05); muzzle(mx, my + 0.15, mz, fx, fz, 10); shake = Math.max(shake, 0.25);
            water.shoot(mx + fx * 0.6, my + 0.15, mz + fz * 0.6, fx, up * 0.3, fz, 30, { ball: true, size: 0.5, spread: 0.002, grav: 0.12, boom: 6.5, life: 1.4 });
            Sound.sfx('geyser', 0.6, 0.6); setTimeout(() => Sound.sfx('piston', 0.35, 0.8), 700);
          }
        }
        break;
      case 'hose': // a long hard stream: every few drops hits like a burst and knocks them off their feet
        if (held) {
          aimT = 0.4;
          if (!has) empty();
          else if (fireT <= 0) {
            fireT = 0.022; use(); recoil(0.05, 0.6); hoseN++;
            water.shoot(mx, my, mz, fx, up * 0.7, fz, 34, { size: 0.1, spread: 0.012, grav: 0.45, ...(hoseN % 6 === 0 ? { pow: 4, r: 1 } : {}) });
            if (Math.random() < 0.3) Sound.sfx('spray', 0.24, 0.7);
          }
        }
        break;
      case 'slush': // a pump gun: a fan of iced slush, every chunk a little burst
        if (pressed) {
          aimT = 0.5;
          if (!has) empty();
          else if (fireT <= 0) {
            fireT = 0.95; use(); shake = Math.max(shake, 0.14); recoil(1, 2.6); muzzle(mx, my, mz, fx, fz, 7);
            for (let i = 0; i < 9; i++) { const a = (i - 4) * 0.075 + (Math.random() - 0.5) * 0.04, c = Math.cos(a), sn = Math.sin(a); water.shoot(mx, my, mz, fx * c + fz * sn, up + (Math.random() - 0.4) * 0.12, -fx * sn + fz * c, 20, { size: 0.12, spread: 0.02, pow: 4, r: 1.1, life: 1.2 }); }
            Sound.sfx('geyser', 0.35, 1.9); setTimeout(() => Sound.sfx('piston', 0.3, 1.5), 400);
          }
        }
        break;
      case 'charge': { // tap to toss one, hold to set them all off
        const placed = thrown.filter((t) => t.kind === 'charge');
        if (held && !detonated && holdT > 0.4 && placed.length) {
          for (const t of placed) { burstAt(t.x, t.y, t.z, 3.4); t.obj.removeFromParent(); thrown.splice(thrown.indexOf(t), 1); }
          detonated = true; Sound.sfx('blip', 0.5, 0.7);
        } else if (released && !detonated && heldFor < 0.4) {
          if (!has) empty();
          else if (placed.length >= 3) toast('THREE OUT ALREADY', 'HOLD FIRE TO SET THEM OFF', 1400);
          else { use(); swingT = 0.32; throwIt('charge', 0.3, mx, my + 0.3, mz, fx, fz); }
        }
        if (!held) detonated = false;
        showCharge = held && !detonated && placed.length ? Math.min(1, holdT / 0.4) : 0;
        break;
      }
    }
    ($('chg').firstElementChild as HTMLElement).style.width = showCharge * 100 + '%';
    $('chg').style.display = showCharge > 0 ? 'block' : 'none';
    // the lock ring sits on whoever the long shot is locked onto
    const tgtP = aimMode ? tgt?.at() : null;
    const ring = lockOn ?? tgtP ?? (aimT > 0 ? soft : null);
    lockRing.visible = !!ring;
    if (ring) { lockRing.position.set(ring.x, ring.y, ring.z); lockRing.lookAt(camera.position); lockRing.scale.setScalar((lockOn ? 1 : tgtP ? 0.75 : 0.45) * (1 + Math.sin(performance.now() / 90) * 0.08)); }
    // aim pose: the blaster arm comes up when you shoot, blending in quick and settling out slower; recoil kicks
    // the arm up and rocks the body back; a fresh blaster swings up from the hip; a throw winds back with the charge
    rec *= Math.exp(-dt * 9); climb *= Math.exp(-dt * 6); drawT = Math.max(0, drawT - dt);
    const aimWant = aimT > 0 && swingT <= 0 ? 1 : 0;
    aimBlend += (aimWant - aimBlend) * Math.min(1, dt * (aimWant ? 18 : 6));
    if (swingT <= 0 && aimBlend > 0.01) {
      const ax = -Math.PI / 2 + (camPitch - climb - 0.28) * 0.6 - 0.12;
      mane.armR.rotation.x += (ax - mane.armR.rotation.x) * aimBlend; mane.armL.rotation.x += (-1.1 - mane.armL.rotation.x) * aimBlend;
    }
    if ((b.kind === 'balloon' || b.kind === 'bottle') && charge > 0) mane.armR.rotation.x = -1.2 + charge * 1.9;
    mane.armR.rotation.x -= rec * 0.5; mane.body.rotation.x -= rec * 0.09;
    if (drawT > 0) { const u = drawT / 0.28; mane.armR.rotation.x += (0.5 - mane.armR.rotation.x) * u * u; }
    // held down at his side: a long one comes forward to a low carry, muzzle down and ahead, just enough that it
    // stays clear of the ground (shoulder 0.93 up, the arm 0.47 to the fist, then tipL more down the same line)
    if (b.kind !== 'slugger') {
      const L = guns[wpn].userData.tipL as number, c = 0.83 / (-HAND_Y + L);
      if (c < 1) mane.armR.rotation.x = Math.min(mane.armR.rotation.x, -Math.acos(c));
    }
    guns.forEach((g, i) => (g.visible = i === wpn));
    pack.visible = b.kind === 'pack' || b.kind === 'hose'; // BIG MUDDY's hose runs back to the same tanks
    // the bat rides on the shoulder and swings with both hands; the long blasters get the other hand under the barrel
    // once they come up to aim
    if (b.kind === 'slugger') { const { both } = moves.poseBat(mane); fistL = both > 0.3; }
    const fg = FOREGRIP[b.kind];
    if (fg && aimBlend > 0.05 && swingT <= 0 && drawT <= 0) {
      // shouldered: the gun comes in to the middle of the chest, pointed where he's aiming (kicked up by the recoil),
      // the right fist on the grip and the left hose stretched out to the barrel
      const e = -((camPitch - climb - 0.28) * 0.6 - 0.12) + rec * 0.5;
      const fwd = new THREE.Vector3(0, Math.sin(e), Math.cos(e)), up = new THREE.Vector3(0, Math.cos(e), -Math.sin(e));
      reach(handR, new THREE.Vector3(-0.13, 0.98, 0).addScaledVector(fwd, 0.44), fwd, up, aimBlend);
      const g = guns[wpn];
      mane.root.updateMatrixWorld(true);
      const at = mane.body.worldToLocal(g.localToWorld(new THREE.Vector3(...fg))).addScaledVector(up, -0.05);
      reach(handL, at, up, fwd, aimBlend, true, 2.4);
      fistL = aimBlend > 0.3;
    }
  }

  const soakSaid = new WeakMap<object, number>();
  let quietHits = false; // a puddle soaking whoever stands in it: no hit marker
  function wetHit(h: WetHit): boolean {
    const now = performance.now();
    const burst = h.power >= 4;
    let struck = false;
    if (services.wet(h.x, h.z, h.y)) return true;
    if (jobs.wet(h)) { if (!quietHits) hitConfirm(h.x, h.y, h.z, burst); return true; }
    if (h.y > 6 && skyWet(h)) return true;
    if (explore?.mayhemWet(h)) { if (!quietHits) hitConfirm(h.x, h.y, h.z, burst); return true; }
    const mark = (x: number, z: number) => { if (!quietHits) hitConfirm(x, h.y, z, burst); };
    if (crews.wet(h.x, h.y, h.z, burst, h.r)) { mark(h.x, h.z); return true; }
    for (const k of locals) if (Math.hypot(k.rig.root.position.x - h.x, k.rig.root.position.z - h.z) < (burst ? h.r : 0.55) && h.y < 2.1) {
      mark(k.rig.root.position.x, k.rig.root.position.z);
      if ((soakSaid.get(k) ?? 0) < now) { soakSaid.set(k, now + 3000); say(k.who, k.wet[Math.floor(Math.random() * k.wet.length)], () => headPos(k.rig.root, 2.3), 1800); Sound.sfx('splash', 0.3); }
      return true;
    }
    const lineFor = (key: object, who: string, line: string, pos: () => THREE.Vector3) => { if ((soakSaid.get(key) ?? 0) < now) { soakSaid.set(key, now + 2500); say(who, line, pos, 1800); } };
    for (const p of traffic.peds) {
      if (!p.rig.root.visible) continue;
      const d = Math.hypot(p.x - h.x, p.z - h.z);
      if (d < (burst ? h.r : 0.5) && h.y < 2.1) { soak(p, burst); mark(p.x, p.z); struck = true; if (!burst) return true; }
    }
    for (const c of traffic.cars) {
      // somebody on a scooter or a motorcycle: they wobble, and a full soak sends them off the back
      const rr = c.model.root.userData.riderRig as Rig | undefined;
      if (rr && !c.spill) {
        const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), dx = h.x - c.x, dz = h.z - c.z;
        if (h.y < 2.1 && Math.abs(dx * fx + dz * fz) < 1.1 + (burst ? 1 : 0) && Math.abs(dx * fz - dz * fx) < 0.55 + (burst ? 1 : 0)) { riderHit(c, rr, burst); mark(c.x, c.z); struck = true; if (!burst) return true; }
        continue;
      }
      if (h.y < 1.8 && insideCar(h.x, h.z, c.x, c.z, c.yaw, burst ? 1.5 : 0)) {
        carShot(c, h, burst);
        if ((soakSaid.get(c) ?? 0) < now) addHeat(0.3);
        lineFor(c, c.aether ? 'AETHERCAR' : 'DRIVER', c.aether ? 'MOISTURE DETECTED. RECALCULATING.' : ['WIPERS ON!', 'FREE CAR WASH, HUH?', 'MANE, I JUST WAXED IT!'][Math.floor(Math.random() * 3)], () => new THREE.Vector3(c.x, 2.4, c.z));
        if (c.aether && Math.random() < 0.05) Sound.sfx('recalc', 0.3);
        struck = true; if (!burst) return true;
      }
    }
    for (const v of vehicles) if (h.y < 1.7 && insideCar(h.x, h.z, v.x, v.z, v.yaw, 0)) { if (!(mode === 'car' && cur === v)) vehTire(v, h, burst); return true; }
    for (const o of heat.officers) {
      if (h.y > 2.1 || Math.hypot(o.x - h.x, o.z - h.z) > (burst ? h.r : 0.55)) continue;
      mark(o.x, o.z);
      if (o.down > 0) { heat.knock(o, P.x, P.z, Math.max(o.down, burst ? 3 : 1)); if ((soakSaid.get(o) ?? 0) < now) { soakSaid.set(o, now + 2500); addHeat(1); } if (!burst) return true; continue; }
      wetLook.soak(o.rig); const n = (o.rig.root.userData.soaks ?? 0) + 1; o.rig.root.userData.soaks = n; if (n >= 12) dropCarry(o.rig, o.x, o.z);
      // fight back: a big splash knocks an officer flat, and so does every third hit of the stream. Down is down:
      // whatever grip they had on you is gone, and if you're long gone by the time they're up, they lose you
      if (burst || n % 3 === 0) {
        heat.knock(o, P.x, P.z, burst ? 5.5 : 4.5); Sound.sfx('tonk', 0.5, 0.6);
        lineFor(o.rig, 'OFFICER', DAZED[Math.floor(Math.random() * DAZED.length)], () => new THREE.Vector3(o.x, 1.6, o.z));
      }
      if ((soakSaid.get(o) ?? 0) < now) { addHeat(2); lineFor(o, 'OFFICER', ['NOT THE UNIFORM!', 'THAT\'S IT, YOU\'RE GETTING WRITTEN UP!', 'ASSAULT WITH A WET... NEVERMIND. STOP!'][Math.floor(Math.random() * 3)], () => new THREE.Vector3(o.x, 2.5, o.z)); }
      return true;
    }
    for (const u of heat.units) {
      if (h.y < 2.4 && insideCar(h.x, h.z, u.x, u.z, u.yaw, burst ? 1.5 : 0)) {
        if ((soakSaid.get(u) ?? 0) < now) { addHeat(2); lineFor(u, 'OFFICER', ['HEY! THAT\'S A CITY VEHICLE!', 'WIPERS! WIPERS!'][Math.floor(Math.random() * 2)], () => new THREE.Vector3(u.x, 2.5, u.z)); }
        return true;
      }
    }
    for (const [rig, who, lines] of [[uncleT, 'UNCLE T', ['Boy, I\'m by a FIRE. Thank you, actually.', 'Not on the ribs! Not on the ribs!']], [malik, 'MALIK', ['Aye! Two can play that game!', 'I\'m telling Uncle T!']]] as const) {
      if (Math.hypot(rig.root.position.x - h.x, rig.root.position.z - h.z) < (burst ? h.r : 0.55) && h.y < 2.2) {
        lineFor(rig, who, lines[Math.floor(Math.random() * lines.length)], () => headPos(rig.root, who === 'MALIK' ? 2.1 : 2.4)); return true;
      }
    }
    if (Math.hypot(D.x - h.x, D.z - h.z) < (burst ? h.r : 0.5) && h.y < 0.9) { if (D.wet <= 0) { D.wet = 1.2; Sound.sfx('bark', 0.4, 1.2); } return true; }
    if (burst && struck) Sound.sfx('splash', 0.5);
    return struck;
  }
  // ---------- tires and windshields in traffic: a high-pressure stream on a tire (or a splash charge under it) pops
  // it with a bang and throws the car into a spin that can take people down; enough water through the windshield and
  // it gives, and the soaked driver slumps over the horn, or tumbles out the door and lies in the street
  type Shot = { tire: number; glass: number; popped: boolean; broke: boolean; horn: number };
  const shots = new WeakMap<Car, Shot>(), spinning = new Set<Car>(), honking = new Set<Car>();
  const DRIVER_OUT = ['I CAN\'T SEE! I CAN\'T SEE!', 'MY WINDSHIELD, MANE!', 'I\'M GETTING OUT! I\'M GETTING OUT!'];
  // where a hit is on a car: along it (+ = front), across it (+ = right), up
  function onCar(x: number, z: number, cx: number, cz: number, yaw: number) {
    const fx = Math.sin(yaw), fz = Math.cos(yaw), dx = x - cx, dz = z - cz;
    return { a: dx * fx + dz * fz, s: -(dx * fz - dz * fx) };
  }
  function carShot(c: Car, h: WetHit, burst: boolean) {
    if (c.model.root.userData.riderRig || isTwo(c.model.style.kind)) return;
    const st = shots.get(c) ?? { tire: 0, glass: 0, popped: false, broke: false, horn: 0 }; shots.set(c, st);
    const L = c.model.length, W = c.model.width, q = onCar(h.x, h.z, c.x, c.z, c.yaw);
    // a tire: low, at a corner
    if (!st.popped && h.y < 0.8 && Math.abs(Math.abs(q.a) - L * 0.32) < 0.6) {
      st.tire += burst ? 20 : 1;
      if (st.tire >= 14) popTire(c, st, q.a > 0 ? (q.s > 0 ? 0 : 1) : (q.s > 0 ? 2 : 3));
    }
    // the windshield: up at glass height, toward the front
    if (!st.broke && h.y > 0.95 && h.y < 1.7 && q.a > L * 0.02 && q.a < L * 0.38) {
      st.glass += burst ? 20 : 1;
      if (st.glass >= 18) breakGlass(c, st);
    }
  }
  function popTire(c: Car, st: Shot, wi: number) {
    st.popped = true;
    const wh = c.model.wheels[Math.min(wi, c.model.wheels.length - 1)];
    if (wh) { wh.scale.set(1, 0.72, 0.72); wh.position.y *= 0.72; }
    Sound.sfx('burst', 0.8, 1.15); Sound.sfx('skid', 0.6);
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), sp = Math.max(c.speed, 0);
    if (sp > 3) {
      // out of control: it keeps going, skids sideways and spins
      const side = wi % 2 === 0 ? 1 : -1;
      knockCar(c, fx * sp * 0.9 + fz * side * sp * 0.25, fz * sp * 0.9 - fx * side * sp * 0.25, side * (2.5 + sp * 0.18));
      c.kick!.t = 2 + sp * 0.06; spinning.add(c);
    }
    c.hold = Math.max(c.hold, 12);
    addHeat(1);
    react(c.x, c.z, null, ['DID THAT CAR JUST POP?!', 'WHOA WHOA WHOA!', 'Y\'ALL SEE THAT?']);
  }
  function breakGlass(c: Car, st: Shot) {
    st.broke = true;
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), L = c.model.length, gx = c.x + fx * L * 0.2, gz = c.z + fz * L * 0.2;
    // glass bits spray in, water everywhere
    for (let i = 0; i < (lowSpec ? 6 : 12); i++) {
      const m = new THREE.Mesh(bitG, bitMs[1]); m.position.set(gx, 1.2 + Math.random() * 0.3, gz); m.scale.setScalar(0.6); scene.add(m);
      bits.push({ m, vx: (Math.random() - 0.5) * 4, vy: 1 + Math.random() * 2.5, vz: (Math.random() - 0.5) * 4, t: 0 });
    }
    water.burst(gx, 1.2, gz, 0.8);
    const glass = (c.model as CarModel & { glass?: THREE.Object3D }).glass; if (glass) glass.visible = false; // the new car models carry their windshield on its own
    Sound.sfx('crash', 0.35, 1.9); Sound.sfx('splash', 0.6);
    addHeat(1.5);
    c.hold = Math.max(c.hold, 25); c.speed *= 0.6;
    if (Math.random() < 0.55) {
      // slumped over the wheel: the horn won't quit
      st.horn = 8; honking.add(c);
      say('', 'HOOOOONK', () => new THREE.Vector3(c.x, 2.4, c.z), 1400);
    } else {
      // out the driver's door and down in the street
      const lx = Math.cos(c.yaw), lz = -Math.sin(c.yaw), ox = c.x - lx * (c.model.width / 2 + 0.7), oz = c.z - lz * (c.model.width / 2 + 0.7);
      say('DRIVER', DRIVER_OUT[Math.floor(Math.random() * DRIVER_OUT.length)], () => new THREE.Vector3(ox, 2.2, oz), 1600);
      tumbleOut(ox, oz, Math.atan2(-lx, -lz));
    }
    react(c.x, c.z, null, LAUGH);
  }
  // a driver who fell out: lies there soaked (a pool spreading), then picks themself up and walks off
  const fallen: { rig: Rig; x: number; z: number; yaw: number; t: number; down: number }[] = [];
  function tumbleOut(x: number, z: number, yaw: number) {
    if (fallen.length >= 2) { const o = fallen.shift()!; scene.remove(o.rig.root); }
    const rig = makePerson(Math.floor(Math.random() * 9999), {});
    rig.root.position.set(x, 0, z); rig.root.rotation.set(0, yaw, 0); scene.add(rig.root);
    wetLook.soak(rig);
    fallen.push({ rig, x, z, yaw, t: 0, down: 16 + Math.random() * 6 });
    downPool(rig, x, z, 0.45);
  }
  function tireStep(dt: number) {
    for (const c of spinning) {
      if (!c.kick || !traffic.cars.includes(c)) { spinning.delete(c); continue; }
      // careening: anybody it reaches goes down
      if (Math.hypot(c.kick.vx, c.kick.vz) > 3) for (const p of traffic.peds) if (p.down <= 0 && p.rig.root.visible && insideCar(p.x, p.z, c.x, c.z, c.yaw, 0.3)) {
        traffic.knock(p, c.x, c.z, 'car'); knockOut(p); react(p.x, p.z, p, ['HE HIT HER!', 'CALL SOMEBODY!', 'OH NO!']); Sound.sfx('tonk', 0.6, 0.6);
      }
    }
    for (const c of honking) {
      const st = shots.get(c); if (!st || !traffic.cars.includes(c)) { honking.delete(c); continue; }
      st.horn -= dt; c.hold = Math.max(c.hold, 1); c.speed *= Math.exp(-dt * 1.5);
      const d = Math.hypot(c.x - P.x, c.z - P.z);
      if (Math.floor((st.horn + dt) * 1.6) !== Math.floor(st.horn * 1.6) && d < 60) Sound.sfx('horn', 0.5 * (1 - d / 60), 0.9);
      if (st.horn <= 0) honking.delete(c);
    }
    for (let i = fallen.length - 1; i >= 0; i--) {
      const f = fallen[i]; f.t += dt; const b = f.rig.body;
      if (f.t < 0.5) { const k = f.t / 0.5; b.rotation.x = -1.45 * k; b.position.y = 0.14 * k; f.rig.root.position.set(f.x, Math.sin(k * Math.PI) * 0.3, f.z); }
      else if (f.t < f.down) { b.rotation.x = -1.45; b.position.y = 0.14; f.rig.root.position.y = 0; f.rig.armL.rotation.x = -0.3 + Math.sin(f.t * 1.1) * 0.08; f.rig.armR.rotation.x = -0.4; }
      else if (f.t < f.down + 0.8) { const k = (f.t - f.down) / 0.8; b.rotation.x = -1.45 * (1 - k) * (1 - k); b.position.y = 0.14 * (1 - k); }
      else if (f.t < f.down + 7) { b.rotation.x = 0; b.position.y = 0; f.x += Math.sin(f.yaw) * 1.3 * dt; f.z += Math.cos(f.yaw) * 1.3 * dt; f.rig.root.position.set(f.x, 0, f.z); animateWalk(f.rig, f.t * 7, 0.7); }
      else { scene.remove(f.rig.root); fallen.splice(i, 1); }
    }
  }
  // a parked ride's tire (not the one you're in): a pop and it sits on the rim
  const vehTireHits = new WeakMap<Veh, number>();
  function vehTire(v: Veh, h: WetHit, burst: boolean) {
    if (v.flat >= 0 || isTwo(v.model.style.kind) || isBoat(v.model.style.kind) || h.y > 0.8) return;
    const q = onCar(h.x, h.z, v.x, v.z, v.yaw);
    if (Math.abs(Math.abs(q.a) - v.model.length * 0.32) > 0.6) return;
    const n = (vehTireHits.get(v) ?? 0) + (burst ? 20 : 1); vehTireHits.set(v, n);
    if (n >= 14) { vehTireHits.set(v, 0); flatTire(v, q.a > 0 ? (q.s > 0 ? 0 : 1) : (q.s > 0 ? 2 : 3), true); }
  }
  // ---------- riders on scooters and motorcycles
  const RIDER_WET = ['HEY! I CAN\'T SEE!', 'NOT WHILE I\'M RIDING, MANE!', 'MY BRAKES ARE WET!', 'WHOA WHOA WHOA!'];
  const RIDER_DOWN = ['AW, MAN! MY CLEAN WHITES!', 'I\'M GOOD, I\'M GOOD... I\'M NOT GOOD.', 'WHO TAUGHT YOU TO DRIVE A HOSE?', 'OK, THAT WAS KINDA REFRESHING.'];
  const riderSoak = new WeakMap<Car, number>(), riderTip = new WeakMap<Car, number>();
  type Spill = { c: Car; rig: Rig; t: number; x: number; z: number; yaw: number; vx: number; vz: number; down: number };
  const RIDER_HURT = ['OWWW... MY LEG...', 'SOMEBODY CALL MY MAMA...', 'I JUST PAID THAT OFF!', 'I\'M JUST GONNA LAY HERE A MINUTE.', 'MY MONEY... MY MONEY\'S EVERYWHERE...'];
  const RIDER_PLOWED = ['YOU RAN ME OVER, MANE!', 'I HAD THE RIGHT OF WAY!', 'IN A VAN?! REALLY?!', 'WATCH WHERE YOU DRIVING!'];
  const spills: Spill[] = [];
  function riderHit(c: Car, rig: Rig, burst: boolean) {
    const now = performance.now();
    const n = (riderSoak.get(c) ?? 0) + (burst ? 14 : 1);
    riderSoak.set(c, n);
    c.bump = 0.7;
    if (n === 1 || (burst && n <= 14)) {
      save.soaked++; addHeat(0.7); Sound.sfx('splash', 0.35, 1.1);
      say('RIDER', RIDER_WET[Math.floor(Math.random() * RIDER_WET.length)], () => new THREE.Vector3(c.x, 2.5, c.z), 1700);
    }
    if (n >= 28) spillRider(c, rig);
  }
  // off the back they go: the bike lies down and slides, the rider tumbles, lies there a second, gets up and gets back on
  // `hit`: a ride plowed into them; they go flying the way it was going, and some stay down hurt (and drop their cash)
  function spillRider(c: Car, rig: Rig, slapped = false, hit?: { vx: number; vz: number; hurt: boolean }) {
    const now = performance.now();
    {
      riderSoak.set(c, 0);
      c.spill = 6; c.speed *= 0.8;
      const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw);
      const wp = new THREE.Vector3(); rig.root.getWorldPosition(wp);
      rig.root.removeFromParent(); c.model.root.userData.rider = undefined; scene.add(rig.root);
      const sp = Math.max(2, c.speed * 0.5);
      const vx = hit ? hit.vx : fx * sp, vz = hit ? hit.vz : fz * sp;
      spills.push({ c, rig, t: 0, x: wp.x, z: wp.z, yaw: Math.atan2(-vx, -vz), vx, vz, down: hit?.hurt ? 10 + Math.random() * 4 : 2.6 });
      if (hit?.hurt) c.hold = Math.max(c.hold, 20); // the bike waits for its rider
      setPose(rig, 'flinch');
      Sound.sfx('skid', 0.5); Sound.sfx('splash', 0.5, 0.8);
      react(c.x, c.z, null, slapped ? SLAP_REACT : LAUGH);
      if (hit?.hurt) { const l = Math.hypot(vx, vz) || 1, t = 0.75 * Math.max(0.3, Math.min(1, l / 8)); dropCash(wp.x + vx * t, wp.z + vz * t, 4 + Math.floor(Math.random() * 9)); }
      else if (now > (riderTip.get(c) ?? 0)) { riderTip.set(c, now + 90000); dropCash(c.x - fz * 1.2, c.z + fx * 1.2, 2 + Math.floor(Math.random() * 7)); }
      const downLines = hit ? (hit.hurt ? RIDER_HURT : RIDER_PLOWED) : slapped ? RIDER_SLAPPED : RIDER_DOWN;
      setTimeout(() => say('RIDER', downLines[Math.floor(Math.random() * downLines.length)], () => headPos(rig.root, 1.2), 2200), 900);
    }
  }
  function updateSpills(dt: number) {
    for (let i = spills.length - 1; i >= 0; i--) {
      const s = spills[i]; s.t += dt; const e = s.t; const b = s.rig.body;
      if (!traffic.cars.includes(s.c)) { // Mane took the bike while they were down: they walk off
        b.rotation.x = 0; b.position.y = 0; s.rig.root.position.y = 0; setPose(s.rig, 'walk');
        traffic.addPed(s.rig, s.c.road, 1, s.x, s.z).flee = 2; spills.splice(i, 1); continue;
      }
      const dn = s.down;
      if (e < 0.6) { // flying off, tumbling
        const k = e / 0.6; s.x += s.vx * dt * (1 - k * 0.5); s.z += s.vz * dt * (1 - k * 0.5);
        s.rig.root.position.set(s.x, Math.sin(k * Math.PI) * 0.7 + 0.3 * (1 - k), s.z); s.rig.root.rotation.set(0, s.yaw, 0);
        b.rotation.x = -1.45 * k - Math.sin(k * Math.PI) * 1.2; b.position.y = 0.14 * k;
      } else if (e < dn) { // flat on the back, arms waving (hurt: limp, one hand on the leg, the odd groan)
        s.rig.root.position.set(s.x, 0, s.z); b.rotation.x = -1.45; b.position.y = 0.14;
        setPose(s.rig, 'walk'); animateWalk(s.rig, 0, 0);
        if (dn > 3) { s.rig.armL.rotation.x = -0.3 + Math.sin(e * 1.3) * 0.1; s.rig.armR.rotation.x = -1.1; s.rig.legR.rotation.x = -0.5 - Math.max(0, Math.sin(e * 0.9)) * 0.4; }
        else { s.rig.armL.rotation.x = -2.7 + Math.sin(e * 9) * 0.25; s.rig.armR.rotation.x = -2.7 - Math.sin(e * 9) * 0.25; }
      } else if (e < dn + 0.8) { // up again
        const k = (e - dn) / 0.8; s.rig.legR.rotation.x = 0; b.rotation.x = -1.45 * (1 - k) * (1 - k); b.position.y = 0.14 * (1 - k);
        s.rig.armL.rotation.x = s.rig.armR.rotation.x = -0.6 * (1 - k);
      } else { // walk back to the bike and climb on
        b.rotation.x = 0; b.position.y = 0;
        const dx = s.c.x - s.x, dz = s.c.z - s.z, d = Math.hypot(dx, dz);
        if (d > 0.6 && e < dn + 6.4) { const st = Math.min(d, 1.4 * dt); s.x += dx / d * st; s.z += dz / d * st; s.yaw = Math.atan2(dx, dz); s.rig.root.position.set(s.x, 0, s.z); s.rig.root.rotation.set(0, s.yaw, 0); animateWalk(s.rig, e * 7, 0.7); }
        else if (!s.c.spill) {
          const seat = s.c.model.root.userData.seat ?? 0.8;
          s.rig.root.removeFromParent(); s.c.model.root.add(s.rig.root); s.rig.root.rotation.set(0, 0, 0);
          if (s.rig.skin) { setPose(s.rig, 'sit'); s.rig.root.position.set(0, seat - 0.33, 0.05); } else { s.rig.root.position.set(0, seat - 0.92, -0.15); s.rig.legL.rotation.x = s.rig.legR.rotation.x = -1.2; }
          s.rig.armL.rotation.x = s.rig.armR.rotation.x = -1.1;
          s.c.model.root.userData.rider = s.rig.root;
          spills.splice(i, 1);
        } else { s.rig.root.rotation.set(0, s.yaw, 0); animateWalk(s.rig, 0, 0); }
      }
    }
  }
  // keep spraying somebody who's already wet and they laugh it off and drop a few dollars (a tip for the cool-off)
  const drench = new WeakMap<Ped, number>(), tipped = new WeakMap<Ped, number>();
  const TIP = ['OK OK! HERE, TAKE IT! I GIVE UP!', 'HA! YOU WIN, MANE. HERE GO A FEW DOLLARS.', 'THAT\'S THE BEST I FELT ALL DAY. KEEP THE CHANGE!', 'MY POCKETS SOAKED! IT\'S ALL FALLING OUT!'];
  function soak(p: Ped, burst = false) {
    explore?.mayhemSoak(p);
    wetLook.soak(p.rig); // dark, shiny clothes and drips, drying off over the next 16 seconds or so
    // down already: the stream keeps them there (and jolts them), a splash keeps them there longer
    water.splashAt(p.x, 1.1, p.z, burst ? 10 : 3); // drops flying off them
    if (p.down > 0) {
      downPool(p, p.x, p.z, burst ? 0.4 : 0.08); // keep soaking them and the pool spreads
      traffic.pile(p, burst ? 2.2 : 0.7);
      // a splash charge, or a long soaking while they're down, puts them out cold
      const n = (soakDown.get(p) ?? 0) + (burst ? 10 : 1); soakDown.set(p, n); if (n >= 8) knockOut(p);
      const now = performance.now();
      if ((soakSaid.get(p) ?? 0) < now) { soakSaid.set(p, now + 2200); addHeat(0.5); say('', DOWN_GROAN[Math.floor(Math.random() * DOWN_GROAN.length)], () => new THREE.Vector3(p.x, 1.4, p.z), 1200); }
      return;
    }
    if (p.rig.root.userData.carry !== undefined && Math.random() < 0.08) dropCarry(p.rig, p.x, p.z); // a good soaking and they let go of it
    if (litter && litter.ped === p) { caughtLitterbug(); return; }
    const now = performance.now();
    const d = (drench.get(p) ?? 0) + (p.wet > 0 || p.flee > 0 ? 1 : 10);
    if (d >= 40 && now > (tipped.get(p) ?? 0)) {
      drench.set(p, 0); tipped.set(p, now + 90000);
      say('', TIP[Math.floor(Math.random() * TIP.length)], () => new THREE.Vector3(p.x, 2.4, p.z), 2000);
      dropCash(p.x, p.z, (p.kind === 'fan' ? 4 : 2) + Math.floor(Math.random() * 7));
      p.wet = Math.max(p.wet, 1.2);
    } else drench.set(p, d);
    if (p.wet > 0 || p.flee > 0) return;
    traffic.drench(p, burst ? 'splash' : 'spray', P.x, P.z); save.soaked++; addHeat(0.7); // each person takes it their own way (reactions.ts)
    react(p.x, p.z, p, p.kind === 'fan' ? FAN_LAUGH : LAUGH);
    if (Math.random() < 0.7) say('', SOAKED[Math.floor(Math.random() * SOAKED.length)], () => new THREE.Vector3(p.x, 2.4, p.z), 1700);
    Sound.sfx('splash', 0.35, 0.9 + Math.random() * 0.3);
    if (save.soaked % 10 === 0) { writeSave(save); toast(`${save.soaked} PEOPLE COOLED OFF`, 'MEMPHIS SUMMERS ARE NO JOKE', 1500); }
  }
  function insideCar(x: number, z: number, cx: number, cz: number, yaw: number, grow: number) {
    const fx = Math.sin(yaw), fz = Math.cos(yaw), dx = x - cx, dz = z - cz;
    return Math.abs(dx * fx + dz * fz) < 2.5 + grow && Math.abs(dx * fz - dz * fx) < 1.0 + grow;
  }

  // ---------- skateboarding
  function boardOn() {
    if (mode !== 'foot' || swimming) return;
    mode = 'board';
    // hop on at a run and the board keeps the speed
    const sp = Math.max(Math.hypot(Input.x, Input.y) > 0.3 ? 4 : 0, Math.min(8, Math.hypot(P.vx, P.vz)));
    sk.start(P.x, P.z, P.yaw, sp); sk.y = P.y;
    board.root.visible = true; guns.forEach((g) => (g.visible = false)); pack.visible = false; charge = 0; jet = 0;
    camYaw = P.yaw + Math.PI;
    Sound.sfx('tonk', 0.4);
    if (!jam.on) toast('ON THE BOARD', isTouch ? 'OLLIE · FLIP AND GRAB IN THE AIR (THE STICK PICKS THE TRICK) · LAND ON A RAIL TO GRIND' : 'SPACE OLLIE · F FLIP · HOLD Q GRAB · A/D SPIN · Q ON THE GROUND = MANUAL · WASD PICKS THE TRICK', 2600);
  }
  function boardOff() {
    mode = 'foot'; board.root.visible = false;
    P.x = sk.x; P.z = sk.z; P.y = sk.y; P.vy = 0; P.grounded = true; P.yaw = sk.yaw;
    // step off rolling and he runs it out
    const carry = Math.max(0, Math.min(7, sk.v)); P.vx = Math.sin(sk.yaw) * carry; P.vz = Math.cos(sk.yaw) * carry;
    footX = P.x; footZ = P.z; wasFoot = true; lastYaw = P.yaw;
    mane.body.rotation.set(0, 0, 0); mane.body.position.y = 0;
    for (const l of [mane.legL, mane.legR, mane.armL, mane.armR]) l.rotation.set(0, 0, l.userData.rz ?? 0);
    showWeapon();
  }
  const skateLog: { kind: string; text: string; pts?: number }[] = [];
  function skateEvent(e: { kind: string; text: string; pts?: number }) {
    if (skateLog.length < 500) skateLog.push(e);
    if (e.kind !== 'land') parks.event(e as SkateEvent);
    if (e.kind === 'land') {
      const pts = e.pts ?? 0;
      if (jam.on) jam.score += pts;
      parks.event(e as SkateEvent);
      if (pts > save.bestCombo) { save.bestCombo = pts; writeSave(save); }
      if (pts >= 200) { toast(`+${pts.toLocaleString()}`, e.text, 1300); Sound.sfx(pts > 2000 ? 'ooh' : 'ding', 0.4); }
      Sound.sfx('land', 0.35);
    } else if (e.kind === 'bail') { toast('BAIL!', 'COMBO LOST. DUST IT OFF.', 1300); Sound.sfx('crash', 0.35); shake = 0.4; hurt(6); }
    else if (e.kind === 'grind') Sound.sfx('skid', 0.3, 1.4);
    else if (e.kind === 'special') { toast(e.text, 'SPECIAL!', 1300); Sound.sfx('maneMode', 0.4); }
    else if (e.kind === 'gap') { toast(`+${(e.pts ?? 0).toLocaleString()}`, e.text, 1300); Sound.sfx('ooh', 0.35); }
    else if (e.kind === 'bonk') Sound.sfx('tonk', 0.4);
    else if (e.kind === 'trick') { if (/FLIP|SHOVE|DRIP/.test(e.text)) Sound.sfx('spin', 0.3, 1.3); else if (/GRAB/.test(e.text)) Sound.sfx('whiff', 0.25); else if (e.text === 'MANUAL') Sound.sfx('tonk', 0.25); }
  }

  // ---------- cars: Big Blue, parked cars, or anybody's (they hand you the keys)
  function nearestCar(): { c: Veh | Car; d: number } | null {
    let best: { c: Veh | Car; d: number } | null = null;
    for (const v of vehicles) { if (back?.st === 'flee' && back.v === v) continue; if (v.model.root.userData.selfDriven) continue; if (v === heli.v && (heli.sunk || v.y > 1)) continue; const d = Math.hypot(P.x - v.x, P.z - v.z); if (d < 3.8 && (!best || d < best.d)) best = { c: v, d }; }
    for (const c of traffic.cars) { const d = Math.hypot(P.x - c.x, P.z - c.z); if (d < 3.8 && (!best || d < best.d)) best = { c, d }; }
    return best;
  }
  function takeRide(c: Car) {
    const semi = !!realTraffic?.isSemi(c); realTraffic?.unhitch(c); // an 18-wheeler off Lamar: bolted into one ride
    traffic.remove(c);
    (c.model.root.userData.rider as THREE.Object3D | undefined)?.removeFromParent(); c.model.root.userData.rider = undefined;
    const v = addVeh(c.model, c.x, c.z, c.yaw, c.model.style.name ?? FAMILY_NAMES[c.model.style.kind]); save.rides++;
    v.taken = performance.now();
    if (semi) { v.door.position.set(c.model.width / 2 - 0.02, 2.0, SEMI_DOOR_Z); v.door.scale.set(1, 1.6, 1.2); } // the cab door, way up front
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw);
    if (c.aether) say('AETHERCAR', AETHER_RIDE[rIdx++ % AETHER_RIDE.length], () => new THREE.Vector3(v.x, 2.4, v.z), 2600);
    else if (c.spill) { c.spill = 0; c.model.root.rotation.z = 0; c.model.root.position.y = 0; } // a bike lying in the road: its rider is still picking themselves up
    else {
      // Mane yanks the driver out of the door he's standing at; they land on the pavement past him (jackStep)
      const rig = makePerson(Math.floor(Math.random() * 9999));
      const dp = doorPos(v), ox = dp.x - v.x, oz = dp.z - v.z, ol = Math.hypot(ox, oz) || 1;
      const dx = v.x + (ox / ol) * 3.3 - fx * 0.9, dz = v.z + (oz / ol) * 3.3 - fz * 0.9;
      rig.root.position.set(v.x + (ox / ol) * 0.4, 0.25, v.z + (oz / ol) * 0.4); scene.add(rig.root);
      Sound.sfx('select', 0.4);
      traffic.spawn(P.x, P.z); pruneBorrowed(v);
      startJack(v, rig, dx, dz, null, (inCar) => {
        // some drivers fight for it (club cars always do): they come after you with a water gun (crews.ts)
        if (crews.jacked(c.model, rig, dx, dz)) return;
        // back on the sidewalk with everybody else (and, now and then, back for the ride first: comeBack)
        const walkOff = (knockX: number, knockZ: number, line: string | null) => {
          const x = rig.root.position.x, z = rig.root.position.z;
          const side = (c.road.axis === 'x' ? Math.sign(z - c.road.c) : Math.sign(x - c.road.c)) as 1 | -1;
          const ped = traffic.addPed(rig, c.road, side || 1, x, z);
          if (!Number.isNaN(knockX)) traffic.knock(ped, knockX, knockZ);
          if (line) say('DRIVER', line, () => new THREE.Vector3(ped.x, 2.4, ped.z), 3000);
        };
        if (inCar && comeBack(v, rig, walkOff)) return;
        walkOff(inCar ? v.x : P.x, inCar ? v.z : P.z, RIDE[rIdx++ % RIDE.length]);
      });
      return;
    }
    Sound.sfx('select', 0.4);
    // keep the streets busy, and don't let borrowed cars pile up
    traffic.spawn(P.x, P.z);
    pruneBorrowed(v);
    enterCar(v);
  }
  // the I-40 bridge's trucks and cars: same deal as anybody's, the driver comes out the door and the ride is yours
  function takeBridge(h: BridgeRide) {
    const t = world.bridgeTraffic!.take(h);
    const v = addVeh(t.model, t.x, t.z, t.yaw, t.model.style.name ?? FAMILY_NAMES[t.model.style.kind]); save.rides++;
    v.taken = performance.now();
    if (h.semi) { v.door.position.set(t.model.width / 2 - 0.02, 2.0, SEMI_DOOR_Z); v.door.scale.set(1, 1.6, 1.2); } // the cab door, way up front
    const fx = Math.sin(t.yaw), fz = Math.cos(t.yaw);
    const rig = makePerson(Math.floor(Math.random() * 9999));
    const dp = doorPos(v), ox = dp.x - v.x, oz = dp.z - v.z, ol = Math.hypot(ox, oz) || 1, f = (t.model.root.userData.doorZ as number | undefined) ?? 0;
    const dx = v.x + (ox / ol) * (t.model.width / 2 + 2.4) + fx * (f - 0.9), dz = v.z + (oz / ol) * (t.model.width / 2 + 2.4) + fz * (f - 0.9);
    rig.root.position.set(dp.x - (ox / ol) * 1.1, 0.25, dp.z - (oz / ol) * 1.1); rig.root.userData.standY = t.y; scene.add(rig.root);
    Sound.sfx('select', 0.4);
    pruneBorrowed(v);
    startJack(v, rig, dx, dz, null, () => {
      say(h.semi ? 'TRUCKER' : 'DRIVER', (h.semi ? BRIDGE_TRUCKER : RIDE)[rIdx++ % (h.semi ? BRIDGE_TRUCKER : RIDE).length], () => new THREE.Vector3(rig.root.position.x, 2.4, rig.root.position.z), 3000);
      setTimeout(() => rig.root.removeFromParent(), 9000);
    });
  }
  // ---------- run over: traffic doesn't stop for Mane on foot. A car at speed sends him over the hood, he lands on
  // his back, lies there a second and gets up (shaken, a bit thirstier)
  const DOWN = 2.1;
  let downT = 0, downSpin = 0, downLanded = false, downSafe = 0;
  const downV = { x: 0, z: 0 };
  function runOver(vx: number, vz: number, sp: number, now: number, quiet = false) {
    if (mode !== 'foot' || downT > 0 || now < downSafe || swimming || bust.on || jack) return; // mid-carjack he's at the door, out of the lane
    if (wheelOpen) closeWheel(false);
    const l = Math.hypot(vx, vz) || 1, s = Math.max(4, sp), push = 2.5 + s * 0.4;
    downT = DOWN; downSpin = 0; downLanded = false; downSafe = now + DOWN * 1000 + 1500;
    downV.x = (vx / l) * push; downV.z = (vz / l) * push;
    P.yaw = Math.atan2(-vx, -vz); // facing the bumper: over backward
    P.vy = 3.5 + Math.min(6, s * 0.25); P.grounded = false;
    hurt(Math.round(5 + s * 0.6)); shake = Math.max(shake, Math.min(0.8, 0.25 + s / 40));
    Sound.sfx('tonk', 0.9, 0.45); Sound.sfx('crash', 0.35, 1.3);
    if (quiet) return;
    say('MANE', RUN_OVER[Math.floor(Math.random() * RUN_OVER.length)], () => headPos(mane.root, 2), 1300);
    if (now > runOverSaid) { runOverSaid = now + 30000; toast('RUN OVER!', 'TRAFFIC DOESN\'T STOP FOR YOU. LOOK BOTH WAYS, MANE.', 1800); }
  }
  let runOverSaid = 0;
  function downStep(dt: number) {
    downT -= dt;
    const e = DOWN - downT;
    if (!P.grounded) downSpin += dt * 9; // tumbling backward through the air
    else if (!downLanded && e > 0.1) { downLanded = true; Sound.sfx('land', 0.6, 0.7); shake = Math.max(shake, 0.2); }
    let tilt: number;
    if (!downLanded) tilt = -Math.min(1.45, e * 7) - downSpin;
    else if (downT > 0.55) tilt = -1.45;
    else { const k = 1 - Math.max(0, downT) / 0.55; tilt = -1.45 * (1 - k) * (1 - k); }
    // a full somersault in the air lands him on his back: keep the angle in one turn
    if (downLanded) downSpin = 0;
    mane.body.rotation.x = tilt;
    // on his back the can's axis is at the body's origin: up by its radius so none of him sinks into the ground
    mane.body.position.y = downLanded ? 0.38 * Math.sin(-tilt) : 0.3;
    const sprawl = downLanded && downT > 0.55;
    mane.armL.rotation.x = sprawl ? -2.7 + Math.sin(e * 9) * 0.2 : -2.4; mane.armR.rotation.x = sprawl ? -2.7 - Math.sin(e * 9) * 0.2 : -2.4;
    mane.legL.rotation.x = sprawl ? -0.25 : -0.6; mane.legR.rotation.x = sprawl ? 0.1 : 0.4;
    guns.forEach((g) => (g.visible = false));
    if (downT <= 0) { downT = 0; mane.body.rotation.x = 0; mane.body.position.y = 0; showWeapon(); }
  }
  // city traffic at speed into Mane on foot (the same street level, not a road under the bridge he's standing on)
  function carHitsMane(now: number) {
    if (mode !== 'foot' || downT > 0 || now < downSafe || swimming) return;
    const my = ((mane.root.userData.standY as number | undefined) ?? 0) + P.y;
    for (const c of traffic.cars) {
      if (c.speed < 3 || (c.x - P.x) ** 2 + (c.z - P.z) ** 2 > 100) continue;
      if (Math.abs(((c.model.root.userData.standY as number | undefined) ?? 0) - my) > 2) continue;
      const [hl, hw] = footprint(c.model), fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), dx = P.x - c.x, dz = P.z - c.z;
      if (Math.abs(dx * fx + dz * fz) > hl + 0.42 || Math.abs(dx * fz - dz * fx) > hw + 0.42) continue;
      runOver(fx * c.speed, fz * c.speed, c.speed, now);
      if (Math.hypot(c.x - P.x, c.z - P.z) < 30) setTimeout(() => say('DRIVER', HIT_DRIVER[Math.floor(Math.random() * HIT_DRIVER.length)], () => new THREE.Vector3(c.x, 2.4, c.z), 1600), 500);
      return;
    }
  }
  function pruneBorrowed(v: Veh) {
    const borrowed = vehicles.filter((o) => !o.home && o.taken > 0).sort((a, b) => a.taken - b.taken);
    while (borrowed.length > 5) { const o = borrowed.shift()!; if (o === v) continue; scene.remove(o.model.root); vehicles.splice(vehicles.indexOf(o), 1); }
  }
  // ---------- the carjack: Mane steps to the driver's door, swings it open, reaches in and hauls whoever's
  // driving out onto the pavement, then hops in. Under a second; nothing else happens on foot meanwhile
  type Jack = { t: number; dur: number; v: Veh; rig: Rig | null; sx: number; sz: number; ex: number; ez: number; o: Officer | null; after: ((inCar: boolean) => void) | null; mx: number; mz: number; yaw: number };
  let jack: Jack | null = null;
  function startJack(v: Veh, rig: Rig | null, ex: number, ez: number, o: Officer | null, after: ((inCar: boolean) => void) | null) {
    const dp = doorPos(v), ox = dp.x - v.x, oz = dp.z - v.z, ol = Math.hypot(ox, oz) || 1;
    const mx = v.x + (ox / ol) * 2.1, mz = v.z + (oz / ol) * 2.1;
    const sx = rig ? rig.root.position.x : v.x, sz = rig ? rig.root.position.z : v.z;
    const noDoor = isTwo(v.model.style.kind) || isBoat(v.model.style.kind);
    jack = { t: 0, dur: rig ? 0.95 : 0.45, v, rig, sx, sz, ex, ez, o, after, mx, mz, yaw: Math.atan2(v.x - mx, v.z - mz) };
    if (!noDoor) { v.door.visible = true; v.door.rotation.y = 0; }
    Sound.sfx('clang', 0.3, 1.2);
  }
  function jackStep(dt: number) {
    const j = jack!; j.t += dt;
    const k = Math.min(1, j.t / j.dur), v = j.v;
    const noDoor = isTwo(v.model.style.kind) || isBoat(v.model.style.kind);
    // step in to the door, facing the car
    const step = Math.min(1, j.t / 0.18);
    P.x += (j.mx - P.x) * step; P.z += (j.mz - P.z) * step; P.yaw = j.yaw;
    mane.root.position.set(P.x, P.y, P.z); mane.root.rotation.set(0, P.yaw, 0);
    if (!noDoor) v.door.rotation.y = -Math.min(1, j.t / 0.2) * 0.95;
    // arms: reach in (0-0.3), then the big two-handed haul back over the shoulder
    const reach = j.rig ? 0.3 : 0.6;
    const pull = j.rig ? Math.max(0, Math.min(1, (k - reach) / 0.35)) : 0;
    const armX = k < reach ? -1.6 * (k / reach) : -1.6 + pull * 2.3;
    mane.armL.rotation.x = mane.armR.rotation.x = armX;
    mane.armL.rotation.z = (mane.armL.userData.rz ?? 0) - 0.3; mane.armR.rotation.z = (mane.armR.userData.rz ?? 0) + 0.3;
    mane.body.rotation.x = k < reach ? 0.25 * (k / reach) : 0.25 - pull * 0.5;
    mane.legL.rotation.x = -0.35 * pull; mane.legR.rotation.x = 0.25 * pull;
    if (j.rig) {
      // the driver: in the seat, then out the door in an arc, spinning around and landing past Mane
      const r = j.rig.root;
      if (pull > 0 && !r.userData.yanked) { r.userData.yanked = true; Sound.sfx('whiff', 0.55, 0.8); say('MANE', ['OUT!', 'SCOOT!', 'MY TURN!', 'THANKS FOR WARMING IT UP!'][Math.floor(Math.random() * 4)], () => headPos(mane.root, 2), 1100); }
      const fly = Math.max(0, Math.min(1, (k - reach - 0.05) / 0.45));
      const e = fly * fly * (3 - 2 * fly);
      const x = j.sx + (j.ex - j.sx) * e, z = j.sz + (j.ez - j.sz) * e;
      r.position.set(x, 0.25 * (1 - e) + Math.sin(e * Math.PI) * 1.1, z);
      r.rotation.set(Math.sin(e * Math.PI) * 0.9, Math.atan2(j.sx - j.ex, j.sz - j.ez) + e * Math.PI * 0.6, 0);
      if (j.o) { j.o.x = x; j.o.z = z; j.o.down = Math.max(j.o.down, 1.4); j.o.fall = Math.atan2(j.ex - j.sx, j.ez - j.sz); }
      if (fly >= 1 && !r.userData.landed) { r.userData.landed = true; Sound.sfx('land', 0.5, 0.8); shake = Math.max(shake, 0.15); }
    }
    if (k >= 1) endJack(true);
  }
  function endJack(enter: boolean) {
    const j = jack; if (!j) return; jack = null;
    if (j.rig && !j.o) { const r = j.rig.root; r.position.set(j.ex, 0, j.ez); r.rotation.set(0, Math.atan2(j.sx - j.ex, j.sz - j.ez), 0); r.userData.yanked = r.userData.landed = undefined; }
    mane.body.rotation.set(0, 0, 0);
    j.after?.(enter);
    if (enter && mode === 'foot' && !bust.on) enterCar(j.v);
    else { j.v.door.visible = false; j.v.door.rotation.y = 0; }
  }
  // ---------- jacked right back: now and then a driver Mane hauled out dusts off and comes back for the ride. They run
  // to the door and, if he's still sitting there (or barely rolling), get a grip and haul HIM out onto the pavement,
  // jump in and floor it. Floor it first and they're shaken off; drive off and they give up. One at a time, and
  // not again for a while after: a surprise, not a toll booth. (Those who fight it out on foot: crews.ts OWNER_FIGHT)
  const BACK_ODDS = 0.2, BACK_COOL = 50000, BACK_RUN = 5.6, BACK_GRIP = 1.5, BACK_SHAKE = 4.5;
  const BACK_SHOUT = ['OH NO YOU DON\'T!', 'THAT\'S MY CAR, CAN!', 'NOT TODAY, MANE!', 'I GOT A CAR NOTE ON THAT!', 'GIVE ME MY KEYS BACK!'];
  const BACK_YANK = ['OUT! OUT! OUT!', 'COME HERE, CAN!', 'LET GO OF MY WHEEL!', 'MY TURN NOW!'];
  const BACK_WON = ['AND STAY OUT!', 'GET YOUR OWN RIDE!', 'BYE, MANE!', 'WHO\'S HYDRATED NOW?!'];
  const BACK_LOST = ['MY CAAAR!', 'I\'M CALLING THE POLICE!', 'BRING IT BACK WITH GAS IN IT!', 'UNBELIEVABLE!'];
  const MANE_OUT = ['HEY! I WAS USING THAT!', 'OKAY, FAIR!', 'RUDE!', 'I RESPECT IT.'];
  type Back = { rig: Rig; v: Veh; t: number; st: 'up' | 'run' | 'yank' | 'flee'; off: (kx: number, kz: number, line: string | null) => void; route: { x: number; z: number }[]; plan: number; phase: number };
  let back: Back | null = null, backNext = 0;
  const dev_ = { backOdds: -1 }; // ?dev: force the odds (1 = every driver comes back)
  // after the jack: true if this driver is coming back for it (they're ours until they give up or drive off)
  function comeBack(v: Veh, rig: Rig, off: Back['off']) {
    const now = performance.now(), k = v.model.style.kind;
    if (back || isTwo(k) || isBoat(k) || k === 'aether' || (REAL && bridgeOpen(v.x, v.z))) return false;
    const odds = dev_.backOdds >= 0 ? dev_.backOdds : now < backNext ? 0 : BACK_ODDS;
    if (Math.random() >= odds) return false;
    back = { rig, v, t: 0, st: 'up', off, route: [], plan: 0, phase: 0 }; backNext = now + BACK_COOL;
    return true;
  }
  // the spot just outside the driver's door, where they stand to reach in
  function doorStand(v: Veh) { const d = doorPos(v), ox = d.x - v.x, oz = d.z - v.z, l = Math.hypot(ox, oz) || 1; return { x: d.x + (ox / l) * 0.35, z: d.z + (oz / l) * 0.35, ox: ox / l, oz: oz / l }; }
  function backPose(rig: Rig) { for (const l of [rig.legL, rig.legR, rig.armL, rig.armR]) l.rotation.set(0, 0, l.userData.rz ?? 0); rig.body.rotation.set(0, 0, 0); rig.body.position.y = 0; }
  function backGiveUp(line: string | null, knock = false) {
    const b = back!; back = null;
    if (b.v.door.visible && !(mode === 'car' && cur === b.v)) { b.v.door.visible = false; b.v.door.rotation.y = 0; }
    backPose(b.rig);
    b.off(knock ? b.v.x : NaN, b.v.z, line);
  }
  function backStep(dt: number, now: number) {
    const b = back; if (!b) return;
    b.t += dt;
    const v = b.v, r = b.rig.root;
    if (b.st === 'flee') { fleeStep(b, dt, now); return; }
    if (!vehicles.includes(v) || v.dead) { backGiveUp(BACK_LOST[Math.floor(Math.random() * BACK_LOST.length)]); return; }
    const inIt = mode === 'car' && cur === v, ds = doorStand(v), dx = ds.x - r.position.x, dz = ds.z - r.position.z, dd = Math.hypot(dx, dz);
    // Mane took off in something else, got busted or swam off; or the car's long gone: let it go
    if (bust.on || (mode === 'car' && cur !== v) || dd > 22 || (b.st === 'run' && b.t > 8)) { backGiveUp(dd > 22 ? BACK_LOST[Math.floor(Math.random() * BACK_LOST.length)] : null); return; }
    if (b.st === 'up') {
      // a beat on the pavement: "did that just happen?", then they turn on the car
      backPose(b.rig);
      r.rotation.y = Math.atan2(v.x - r.position.x, v.z - r.position.z);
      b.rig.armL.rotation.x = b.rig.armR.rotation.x = -0.6 - Math.min(1, b.t / 0.3) * 1.4;
      b.rig.body.rotation.x = -0.15;
      if (b.t > 0.6) { b.st = 'run'; b.t = 0; say('DRIVER', BACK_SHOUT[Math.floor(Math.random() * BACK_SHOUT.length)], () => new THREE.Vector3(r.position.x, 2.4, r.position.z), 1800); Sound.sfx('whiff', 0.3, 1.4); }
      return;
    }
    if (b.st === 'run') {
      backPose(b.rig);
      const st = Math.min(dd, BACK_RUN * dt), p = { x: r.position.x + (dx / (dd || 1)) * st, z: r.position.z + (dz / (dd || 1)) * st };
      C.resolve(p, 0.3);
      r.position.set(p.x, 0, p.z); r.rotation.y = Math.atan2(dx, dz);
      b.phase += dt * 13; animateWalk(b.rig, b.phase, 1.3, 0.08);
      if (dd < 0.7) {
        r.position.set(ds.x, 0, ds.z);
        if (!inIt) { backDrive(b, now); return; } // nobody in it (he got out): theirs again, just like that
        if (Math.abs(v.v) < BACK_SHAKE * 0.6) {
          b.st = 'yank'; b.t = 0;
          v.door.visible = true; Sound.sfx('clang', 0.35, 1.1);
          toast('THEY WANT IT BACK!', 'THE DRIVER\'S GOT YOUR DOOR. FLOOR IT!', 1500);
          say('DRIVER', BACK_YANK[Math.floor(Math.random() * BACK_YANK.length)], () => new THREE.Vector3(r.position.x, 2.4, r.position.z), 1400);
        }
      }
      return;
    }
    // the yank: they hang on to the door frame, reach in and pull. Mane gets away by getting moving
    if (!inIt) { backDrive(b, now); return; }
    const reach = Math.min(1, b.t / 0.35), tug = b.t > 0.35 ? Math.sin((b.t - 0.35) * 14) : 0;
    backPose(b.rig);
    r.position.set(ds.x, 0, ds.z); r.rotation.y = Math.atan2(-ds.ox, -ds.oz);
    b.rig.armL.rotation.x = b.rig.armR.rotation.x = -1.6 * reach + tug * 0.25;
    b.rig.body.rotation.x = 0.25 * reach - (b.t > 0.35 ? 0.3 + tug * 0.12 : 0);
    b.rig.legL.rotation.x = -0.4 * reach; b.rig.legR.rotation.x = 0.3 * reach;
    v.door.rotation.y = -Math.min(1, b.t / 0.2) * 1.0 + tug * 0.04;
    if (b.t > 0.35) shake = Math.max(shake, 0.05);
    if (Math.abs(v.v) > BACK_SHAKE) {
      // dragged a few steps and they let go, tumbling
      say('MANE', ['NOT TODAY!', 'BYEEE!', 'LET GO!'][Math.floor(Math.random() * 3)], () => headPos(mane.root, 2), 1100);
      toast('SHOOK \'EM OFF', 'THE RIDE IS STILL YOURS', 1300);
      Sound.sfx('whiff', 0.5, 0.9);
      v.door.visible = false; v.door.rotation.y = 0;
      backGiveUp(BACK_LOST[Math.floor(Math.random() * BACK_LOST.length)], true);
      return;
    }
    if (b.t >= BACK_GRIP) yankOut(b, now);
  }
  // they win: Mane comes out the door and lands on his back on the pavement, they're in and gone
  function yankOut(b: Back, now: number) {
    const v = b.v, ds = doorStand(v);
    exitCar();
    P.x = ds.x - ds.ox * 0.2; P.z = ds.z - ds.oz * 0.2; P.y = groundAt(P.x, P.z);
    mane.root.position.set(P.x, P.y, P.z);
    runOver(ds.ox * 6, ds.oz * 6, 5, now, true);
    say('MANE', MANE_OUT[Math.floor(Math.random() * MANE_OUT.length)], () => headPos(mane.root, 2), 1500);
    toast('JACKED BACK!', 'THEY TOOK THEIR RIDE BACK. KEEP IT MOVING NEXT TIME.', 2200);
    backDrive(b, now);
  }
  function backDrive(b: Back, now: number) {
    const v = b.v, r = b.rig.root;
    b.st = 'flee'; b.t = 0;
    setTimeout(() => say('DRIVER', BACK_WON[Math.floor(Math.random() * BACK_WON.length)], () => new THREE.Vector3(v.x, 2.4, v.z), 1800), 450);
    r.removeFromParent();
    v.door.visible = false; v.door.rotation.y = 0; v.v = 0; v.taken = 0;
    Sound.sfx('clang', 0.4, 0.8); setTimeout(() => Sound.sfx('skid', 0.45, 0.9), 350);
    b.plan = 0;
    void now;
  }
  // the getaway: down the street the way it's facing, on the real map's streets when there are any, and gone
  function fleeStep(b: Back, dt: number, now: number) {
    const v = b.v;
    if (!vehicles.includes(v)) { back = null; return; }
    const far = Math.hypot(v.x - P.x, v.z - P.z);
    if (b.t > 16 || (b.t > 5 && far > 120)) { scene.remove(v.model.root); vehicles.splice(vehicles.indexOf(v), 1); back = null; return; }
    if (b.t < 0.5) return; // door shut, seat belt, here we go
    if (realTraffic && now > b.plan) {
      b.plan = now + 2000;
      b.route = realTraffic.path(v.x, v.z, v.x + Math.sin(v.yaw) * 400, v.z + Math.cos(v.yaw) * 400, v.yaw);
    }
    const aim = b.route.length ? alongPath(b.route, v.x, v.z, 9) : null;
    if (aim) {
      let dy = Math.atan2(aim.x - v.x, aim.z - v.z) - v.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
      v.yaw += Math.max(-1, Math.min(1, dy)) * Math.min(1, dt * 3) * Math.min(1, Math.abs(v.v) / 4 + 0.3);
    }
    v.v = Math.min(17, v.v + 7 * dt);
    const [hl, hw] = footprint(v.model);
    giveWay(v, hl * 2, hw * 2, traffic.cars, dt);
    const p = { x: v.x + Math.sin(v.yaw) * v.v * dt, z: v.z + Math.cos(v.yaw) * v.v * dt };
    if (C.resolve(p, Math.min(1.2, hw), 0).hit) v.v *= 0.9;
    v.x = p.x; v.z = p.z;
    for (const w of v.model.wheels) w.rotation.x += v.v * dt / 0.36;
    // Mane standing in the road: it doesn't stop for him either
    if (mode === 'foot' && v.v > 3) {
      const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw), dx = P.x - v.x, dz = P.z - v.z;
      if (Math.abs(dx * fx + dz * fz) < hl + 0.42 && Math.abs(dx * fz - dz * fx) < hw + 0.42) runOver(fx * v.v, fz * v.v, v.v, now);
    }
  }
  // carjacking the patrol: the officer gets pulled out (only an officer is ever in a unit), the car is yours, and the
  // whole department hears about it: one heat level up on the spot
  function takeCruiser(u: Unit) {
    const inside = !u.officer;
    const o = heat.steal(u);
    if (!inside && o.down <= 0) heat.knock(o, P.x, P.z, 1.8);
    const v = addVeh(u.model, u.x, u.z, u.yaw, u.model.style.name ?? 'METRO PATROL');
    v.taken = performance.now(); v.lights = u.lights; v.sirenOn = true;
    // the officer was still behind the wheel: Mane hauls them out the door (jackStep), same as any driver
    let ex = o.x, ez = o.z;
    if (inside) {
      const dp = doorPos(v), ox = dp.x - v.x, oz = dp.z - v.z, ol = Math.hypot(ox, oz) || 1;
      ex = v.x + (ox / ol) * 3.3 - Math.sin(v.yaw) * 0.9; ez = v.z + (oz / ol) * 3.3 - Math.cos(v.yaw) * 0.9;
      o.rig.root.position.set(v.x + (ox / ol) * 0.4, 0.25, v.z + (oz / ol) * 0.4); o.x = o.rig.root.position.x; o.z = o.rig.root.position.z;
    }
    const up = heat.bump();
    say('OFFICER', ['THAT\'S MY CRUISER!', 'GET OUT OF THE UNIT, MANE!', 'DISPATCH! HE TOOK MY CAR! HE TOOK MY CAR!'][Math.floor(Math.random() * 3)], () => new THREE.Vector3(o.x, 2.2, o.z), 2200);
    toast(`HEAT ${heat.level}`, `YOU TOOK A ${v.name}. ${up ? HEAT_TITLES[up] : 'EVERY UNIT IN THE CITY IS COMING'} · HORN TOGGLES THE SIREN`, 2600);
    Sound.sfx('horn', 0.45, 0.7);
    if (heat.level > save.maxHeat) { save.maxHeat = heat.level; writeSave(save); }
    startJack(v, inside ? o.rig : null, ex, ez, inside ? o : null, null);
  }
  // ---------- knocked-over signs: the post tips over the way the ride was going, slides a little, and lies there,
  // with a few bits of metal and glass flying off
  const wrecks: { s: Soft; t: number; dx: number; dz: number; m0: THREE.Matrix4[] }[] = [];
  const bits: { m: THREE.Mesh; vx: number; vy: number; vz: number; t: number }[] = [];
  const bitG = new THREE.BoxGeometry(0.12, 0.03, 0.09), bitMs = ['#8a8c90', '#d8dadc', '#c02020', '#1f6b3a'].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, metalness: 0.4 }));
  function knockProp(sp: Soft, car: Veh) {
    const sgn = Math.sign(car.v) || 1, dx = Math.sin(car.yaw) * sgn, dz = Math.cos(car.yaw) * sgn;
    const heavy = /truck|tow|van|boxy|suv|pickup/.test(car.model.style.kind);
    car.v *= isTwo(car.model.style.kind) ? 0.75 : heavy ? 0.95 : 0.88;
    shake = Math.max(shake, heavy ? 0.08 : 0.15);
    breakProp(sp, dx, dz, Math.abs(car.v));
  }
  // a street prop knocked flat (by a ride, or Mane's bat) going (dx, dz) at speed v: it tips over and lies there; a can
  // spills, a crate bursts into slats, a hydrant snaps off and gushes, a meter spits its coins
  function breakProp(sp: Soft, dx: number, dz: number, v: number) {
    if (sp.kind === 'crate') { smashCrate(sp, dx, dz, v); return; }
    if (sp.kind === 'can') spillCan(sp, v, dx, dz);
    if (sp.kind === 'hydrant') startGeyser(sp.x, sp.z);
    if (sp.kind === 'meter' && Math.random() < 0.6) dropCash(sp.x + dx * 1.2, sp.z + dz * 1.2, 1 + Math.floor(Math.random() * 3));
    const parts = sp.kind === 'can' ? sp.parts.slice(0, 1) : sp.parts; // the can's lid flew off on its own
    wrecks.push({ s: { ...sp, parts }, t: 0, dx, dz, m0: parts.map(([im, i]) => { const m = new THREE.Matrix4(); im.getMatrixAt(i, m); return m; }) });
    Sound.sfx('clang', 0.5, 0.7 + Math.random() * 0.3);
    if (sp.kind && sp.kind !== 'meter' && sp.kind !== 'hydrant') return; // street furniture: no sign glass; a meter or a hydrant still sheds a few bits
    for (let k = 0; k < (lowSpec ? 5 : 9); k++) {
      const m = new THREE.Mesh(bitG, bitMs[k % bitMs.length]); m.position.set(sp.x, 0.4 + Math.random() * (sp.kind ? 0.6 : 1.6), sp.z); scene.add(m);
      const sp2 = v * (0.25 + Math.random() * 0.35);
      bits.push({ m, vx: dx * sp2 + (Math.random() - 0.5) * 3, vy: 2 + Math.random() * 3, vz: dz * sp2 + (Math.random() - 0.5) * 3, t: 0 });
    }
  }
  // ---------- a hydrant snapped off: a column of water for half a minute that soaks whoever walks into it, puddles
  // the street, and tops up Mane's blaster if he stands in it
  const geysers: { x: number; z: number; t: number; e: number; snd: number; acc?: number }[] = [];
  const GEYSER_LINE = ['OH, IT\'S COLD!', 'WHO BROKE THE HYDRANT?!', 'FREE SHOWER, I GUESS!', 'MY HAIR, MANE! MY HAIR!'];
  function startGeyser(x: number, z: number) {
    if (geysers.length >= 4) geysers.shift();
    geysers.push({ x, z, t: 30, e: 0, snd: 0 });
    Sound.sfx('burst', 0.6, 0.8);
    water.burst(x, 0.4, z, 1.2);
  }
  function geyserStep(dt: number) {
    for (let i = geysers.length - 1; i >= 0; i--) {
      const g = geysers[i]; g.t -= dt; g.e += dt; g.snd -= dt;
      if (g.t <= 0) { geysers.splice(i, 1); continue; }
      const d = Math.hypot(P.x - g.x, P.z - g.z);
      if (d > 120) continue; // too far to see: it keeps its time but sprays nothing
      // the jet: full strength, then dying down over the last few seconds
      // (a share of the blaster's drops: about 150 in the air on a phone, 300 on a computer, so a stream still has its own)
      const k = Math.min(1, g.t / 6); g.acc = (g.acc ?? 0) + (lowSpec ? 60 : 120) * k * dt;
      const n = Math.floor(g.acc); g.acc -= n;
      if (n) water.jet(g.x, 0.75, g.z, n, 6 + 6 * k, 0.7, 0.11);
      if (g.e > 0.5) {
        g.e = 0; water.wetSpot(g.x + (Math.random() - 0.5) * 3, g.z + (Math.random() - 0.5) * 3, 1.2 + Math.random() * 0.8);
        for (const p of traffic.peds) if (p.rig.root.visible && Math.hypot(p.x - g.x, p.z - g.z) < 1.6) { soak(p); if (Math.random() < 0.3) say('', GEYSER_LINE[Math.floor(Math.random() * GEYSER_LINE.length)], () => new THREE.Vector3(p.x, 2.3, p.z), 1500); }
        if (mode === 'foot' && d < 1.6) {
          const low = carried.filter((b) => BLASTERS[b].ammo === 'still' && ammo[b] < BLASTERS[b].max);
          for (const b of low) ammo[b] = Math.min(BLASTERS[b].max, ammo[b] + Math.ceil(BLASTERS[b].max / 8));
          if (low.length) showWeapon();
        }
      }
      if (g.snd <= 0 && d < 40) { g.snd = 0.7; Sound.sfx('spray', 0.35 * k * (1 - d / 40), 0.8); }
    }
  }
  // ---------- water pooling under whoever's lying knocked out (growing while they lie there, faster while you keep
  // soaking them), Mane's wet footprints after he steps in it (fainter every step), and damp tracks off any tire that
  // rolls through a pool
  let feetWet = 0, stepAcc = 0, footSide = 1, lastFX = NaN, lastFZ = NaN;
  const tireWet = new WeakMap<object, { x: number; z: number; wet: number }>();
  const groundAtCurb = (x: number, z: number) => curbY(x, z) + 0.025;
  function downPool(key: object, x: number, z: number, grow: number) { wetPrints.pool(key, x, z, groundAtCurb(x, z), grow, grow > 0.05 ? 1.7 : 1.0); }
  function wetStep(dt: number) {
    const cx = mode === 'car' ? cur.x : P.x, cz = mode === 'car' ? cur.z : P.z;
    for (const p of traffic.peds) if (p.down > 0 && p.rig.root.visible && Math.abs(p.x - cx) < 80 && Math.abs(p.z - cz) < 80) downPool(p, p.x, p.z, dt * 0.06);
    for (const o of heat.officers) if (o.down > 0 && Math.abs(o.x - cx) < 80 && Math.abs(o.z - cz) < 80) downPool(o, o.x, o.z, dt * 0.06);
    // Mane's feet: wet from a pool, a splash on the street, a gushing hydrant, or a swim
    if (mode === 'foot') {
      if (swimming) feetWet = 12;
      else if (wetPrints.wetAt(P.x, P.z) > 0.3 || water.wetAt(P.x, P.z) || geysers.some((g) => Math.hypot(g.x - P.x, g.z - P.z) < 2.5)) feetWet = 10;
      const moved = Number.isNaN(lastFX) ? 0 : Math.hypot(P.x - lastFX, P.z - lastFZ);
      if (moved < 3 && P.grounded && !swimming) stepAcc += moved;
      if (stepAcc > 0.7) {
        stepAcc = 0; footSide = -footSide;
        if (feetWet > 0) {
          const yw = Math.atan2(P.vx, P.vz) || P.yaw, sx = Math.cos(yw) * 0.13 * footSide, sz = -Math.sin(yw) * 0.13 * footSide;
          wetPrints.step(P.x + sx, groundAtCurb(P.x + sx, P.z + sz), P.z + sz, yw, 0.3 + 0.7 * Math.min(1, feetWet / 10));
          feetWet--;
        }
      }
    }
    lastFX = P.x; lastFZ = P.z;
    // tires through a pool: the rear wheels lay down two damp stripes for 25 m or so, fading
    if (wetPrints.poolCount || mode === 'car') {
      const rides: { o: object; x: number; z: number; yaw: number; L: number; W: number }[] = [];
      if (mode === 'car' && !isBoat(cur.model.style.kind) && cur.y < 2) rides.push({ o: cur, x: cur.x, z: cur.z, yaw: cur.yaw, L: cur.model.length, W: cur.model.width });
      if (wetPrints.poolCount) for (const c of traffic.cars) if (Math.abs(c.x - cx) < 50 && Math.abs(c.z - cz) < 50) rides.push({ o: c, x: c.x, z: c.z, yaw: c.yaw, L: c.model.length, W: c.model.width });
      for (const r of rides) {
        let w = tireWet.get(r.o);
        if (wetPrints.wetAt(r.x, r.z) > 0.3 || wetPrints.wetAt(r.x - Math.sin(r.yaw) * r.L * 0.3, r.z - Math.cos(r.yaw) * r.L * 0.3) > 0.3) { if (!w) { w = { x: r.x, z: r.z, wet: 0 }; tireWet.set(r.o, w); } w.wet = 25; }
        if (!w || w.wet <= 0) continue;
        const d = Math.hypot(r.x - w.x, r.z - w.z);
        if (d > 5) { w.x = r.x; w.z = r.z; continue; } // a teleport or a respawn
        if (d < 0.6) continue;
        const fx = Math.sin(r.yaw), fz = Math.cos(r.yaw), bx = r.x - fx * r.L * 0.32, bz = r.z - fz * r.L * 0.32, a = Math.min(1, w.wet / 25);
        for (const sd of [-1, 1]) { const tx = bx + fz * r.W * 0.4 * sd, tz = bz - fx * r.W * 0.4 * sd; wetPrints.track(tx, groundAtCurb(tx, tz), tz, r.yaw, 0.22, d + 0.05, a * 0.9); }
        w.wet -= d; w.x = r.x; w.z = r.z;
      }
    }
    wetPrints.update(dt);
  }
  // ---------- litter in the wind of whatever goes by fast: your ride, traffic, police, and Mane himself at a sprint
  const gusts: Gust[] = [];
  function litterStep(dt: number) {
    if (!streetLitter) return;
    gusts.length = 0;
    const cx = mode === 'car' ? cur.x : P.x, cz = mode === 'car' ? cur.z : P.z;
    if (mode === 'car' && !isBoat(cur.model.style.kind) && cur.y < 2) { const v = cur.v; gusts.push({ x: cur.x, z: cur.z, vx: Math.sin(cur.yaw) * v, vz: Math.cos(cur.yaw) * v, r: 2.6 + Math.abs(v) * 0.08 }); }
    else if (mode === 'foot') gusts.push({ x: P.x, z: P.z, vx: P.vx, vz: P.vz, r: 0.8 });
    else if (mode === 'board') gusts.push({ x: sk.x, z: sk.z, vx: Math.sin(sk.yaw) * sk.v, vz: Math.cos(sk.yaw) * sk.v, r: 0.9 });
    for (const c of traffic.cars) if (c.speed > 6 && Math.abs(c.x - cx) < 60 && Math.abs(c.z - cz) < 60) gusts.push({ x: c.x, z: c.z, vx: Math.sin(c.yaw) * c.speed, vz: Math.cos(c.yaw) * c.speed, r: 2.4 + c.speed * 0.07 });
    for (const u of heat.units) if (Math.abs(u.v) > 6 && Math.abs(u.x - cx) < 60 && Math.abs(u.z - cz) < 60) gusts.push({ x: u.x, z: u.z, vx: Math.sin(u.yaw) * u.v, vz: Math.cos(u.yaw) * u.v, r: 2.6 + Math.abs(u.v) * 0.07 });
    streetLitter.update(dt, cx, cz, gusts);
  }
  // ---------- a blaster hitting a tree: a dark wet splotch on the bark that dries over half a minute, and leaves
  // knocked loose from the crown (a splash charge brings a lot down)
  const BARK_MAX = lowSpec ? 20 : 48;
  const barkMesh = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 10), new THREE.MeshStandardMaterial({ color: '#100c08', roughness: 0.15, transparent: true, opacity: 0.55, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), BARK_MAX);
  barkMesh.count = 0; barkMesh.frustumCulled = false; scene.add(barkMesh);
  const barks: { x: number; y: number; z: number; nx: number; nz: number; s: number; t: number }[] = [];
  let barkDirty = false;
  // the FLOOD STAGE's torpedo: a burst like a water main, a ring of splashes round it, a geyser up the middle
  let booms = 0;
  water.onBoom = (x, y, z, r) => {
    booms++;
    burstAt(x, y, z, r);
    for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; water.burst(x + Math.cos(a) * r * 0.6, y, z + Math.sin(a) * r * 0.6, 1.2); }
    water.jet(x, Math.max(heightAt(x, z), y), z, 40, 9, 2.4, 0.11);
    shake = Math.max(shake, Math.max(0.1, 0.45 - Math.hypot(x - P.x, z - P.z) * 0.012));
  };
  water.onBlock = (x, y, z, vx, vz, big) => {
    const t = C.treeAt(x, z); if (!t) return;
    if (big) { streetLitter?.drop(t.x, t.z, 6, 3, lowSpec ? 8 : 14); return; }
    if (Math.random() < 0.05) streetLitter?.drop(t.x, t.z, 6, 2.5, 1);
    if (!t.tree || y > 3) return;
    // where the drop came from, on the trunk's face toward it
    let nx = x - t.x, nz = z - t.z; const l = Math.hypot(nx, nz);
    if (l < 1e-3) { const lv = Math.hypot(vx, vz) || 1; nx = -vx / lv; nz = -vz / lv; } else { nx /= l; nz /= l; }
    // a stream keeps hitting the same spot: grow that splotch instead of piling up new ones
    for (const b of barks) if (Math.abs(b.y - y) < 0.25 && Math.hypot(b.x - (t.x + nx * t.tree), b.z - (t.z + nz * t.tree)) < 0.12) { b.s = Math.min(t.tree * 0.9, b.s + 0.01); b.t = 30; barkDirty = true; return; }
    if (barks.length >= BARK_MAX) barks.shift();
    barks.push({ x: t.x + nx * (t.tree + 0.012), y, z: t.z + nz * (t.tree + 0.012), nx, nz, s: 0.06 + Math.random() * 0.04, t: 30 });
    barkDirty = true;
  };
  const barkO = new THREE.Object3D();
  function barkStep(dt: number) {
    if (!barks.length && !barkDirty) return;
    for (let i = barks.length - 1; i >= 0; i--) { barks[i].t -= dt; if (barks[i].t <= 0) barks.splice(i, 1); }
    barks.forEach((b, i) => {
      const f = Math.min(1, b.t / 10); // drying from the edges in
      barkO.position.set(b.x, b.y, b.z); barkO.lookAt(b.x + b.nx, b.y, b.z + b.nz); barkO.scale.set(b.s * f, b.s * 1.4 * f, 1); barkO.updateMatrix();
      barkMesh.setMatrixAt(i, barkO.matrix);
    });
    barkMesh.count = barks.length; barkMesh.instanceMatrix.needsUpdate = true; barkDirty = false;
  }
  // Mane's bat (or a punch, crates only) breaking what's in front of him: true if something broke
  function breakNear(x: number, z: number, r: number, bat: boolean, dx: number, dz: number) {
    const got = C.smash(x, z, r, (s) => s.kind === 'crate' || (bat && (s.kind === 'can' || s.kind === 'meter' || s.kind === 'hydrant')));
    for (const sp of got) breakProp(sp, dx, dz, bat ? 6 : 4);
    if (got.length) { shake = Math.max(shake, 0.12); if (got.some((g) => g.kind !== 'crate')) addHeat(0.5); }
    return got.length > 0;
  }
  // ---------- produce crates: the stack bursts into loose slats that scatter and lie there with the trash
  const PLANK = plankModel(), PLANK_M = plankMaterial();
  function smashCrate(sp: Soft, dx: number, dz: number, v: number) {
    for (const [im, i] of sp.parts) { im.getMatrixAt(i, tmpM4); tmpM4.scale(new THREE.Vector3(0, 0, 0)); im.setMatrixAt(i, tmpM4); im.instanceMatrix.needsUpdate = true; }
    const n = lowSpec ? 8 : 14;
    for (let k = 0; k < n; k++) {
      const sp2 = v * (0.2 + Math.random() * 0.4), m = new THREE.Mesh(PLANK, PLANK_M); m.castShadow = !lowSpec;
      addCanJunk(m, sp.x + (Math.random() - 0.5) * 0.8, sp.z + (Math.random() - 0.5) * 0.8, 0.2 + Math.random() * 0.7,
        dx * sp2 + (Math.random() - 0.5) * 4, 2 + Math.random() * 3.5, dz * sp2 + (Math.random() - 0.5) * 4, 0.02);
    }
    // a few of the cabbages and oranges roll out too (the trash models' paper balls and the box stand in)
    for (let k = 0; k < (lowSpec ? 3 : 6); k++) { const t = TRASH[k % 2 ? 6 : 1]; addCanJunk(new THREE.Mesh(t.g, t.m), sp.x, sp.z, 0.4, dx * v * 0.3 + (Math.random() - 0.5) * 3, 1.5 + Math.random() * 2, dz * v * 0.3 + (Math.random() - 0.5) * 3, 0.05); }
    Sound.sfx('crash', 0.3, 1.6 + Math.random() * 0.2); Sound.sfx('tonk', 0.35, 1.4);
  }
  // ---------- a trash can hit by a ride: the lid pops off and flies, the trash sprays out the way the ride was going and
  // lies in the street a while (up to CAN_JUNK_MAX pieces in the city at once; the oldest go first)
  const canJunk: { m: THREE.Mesh; vx: number; vy: number; vz: number; t: number; rest: boolean; h: number }[] = [];
  const TRASH = trashModels(), LID = lidModel(), CAN_JUNK_MAX = lowSpec ? 60 : 160;
  const tmpCol = new THREE.Color(), tmpM4 = new THREE.Matrix4();
  function addCanJunk(m: THREE.Mesh, x: number, z: number, y: number, vx: number, vy: number, vz: number, h: number) {
    m.position.set(x, y, z); m.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6); scene.add(m);
    canJunk.push({ m, vx, vy, vz, t: 0, rest: false, h });
    while (canJunk.length > CAN_JUNK_MAX) { const o = canJunk.shift()!; scene.remove(o.m); if (o.m.geometry === LID) (o.m.material as THREE.Material).dispose(); }
  }
  function spillCan(sp: Soft, v: number, dx: number, dz: number) {
    const [lidIm, li] = sp.parts[1] ?? [];
    let tint = '#1c1d20';
    if (lidIm) {
      lidIm.getMatrixAt(li!, tmpM4); tmpM4.scale(new THREE.Vector3(0, 0, 0)); lidIm.setMatrixAt(li!, tmpM4); lidIm.instanceMatrix.needsUpdate = true; // the lid on the can is gone
      const [canIm, ci] = sp.parts[0]; if (canIm.instanceColor) { canIm.getColorAt(ci, tmpCol); tint = '#' + tmpCol.getHexString(); }
    }
    // the lid: up and away, spinning, a little off to one side
    const side = Math.random() < 0.5 ? -1 : 1, lm = new THREE.Mesh(LID, new THREE.MeshStandardMaterial({ color: tint, roughness: 0.5, metalness: 0.4 }));
    lm.castShadow = !lowSpec;
    addCanJunk(lm, sp.x, sp.z, 1.0, dx * v * 0.6 + dz * side * 2, 4 + v * 0.15, dz * v * 0.6 - dx * side * 2, 0.08);
    // the trash: a spray of paper, cups, a bag, a bottle, a box
    const n = lowSpec ? 12 : 20;
    for (let k = 0; k < n; k++) {
      const t = TRASH[Math.floor(Math.random() * TRASH.length)], sp2 = v * (0.25 + Math.random() * 0.45);
      addCanJunk(new THREE.Mesh(t.g, t.m), sp.x + (Math.random() - 0.5) * 0.4, sp.z + (Math.random() - 0.5) * 0.4, 0.5 + Math.random() * 0.5,
        dx * sp2 + (Math.random() - 0.5) * 3.5, 1.5 + Math.random() * 3, dz * sp2 + (Math.random() - 0.5) * 3.5, 0.05);
    }
    Sound.sfx('clang', 0.4, 1.25);
  }
  function canJunkStep(dt: number) {
    for (let i = canJunk.length - 1; i >= 0; i--) {
      const q = canJunk[i]; q.t += dt;
      if (!q.rest) {
        q.vy -= 18 * dt; q.m.position.x += q.vx * dt; q.m.position.y += q.vy * dt; q.m.position.z += q.vz * dt;
        q.m.rotation.x += q.vx * dt * 2; q.m.rotation.z += q.vz * dt * 2;
        if (q.m.position.y < q.h) {
          q.m.position.y = q.h; q.vy *= -0.25; q.vx *= 0.5; q.vz *= 0.5;
          if (Math.abs(q.vy) < 0.6 && Math.hypot(q.vx, q.vz) < 0.4) { q.rest = true; q.m.rotation.x = q.m.geometry === LID ? 0 : Math.PI / 2 * Math.round(q.m.rotation.x / (Math.PI / 2)); q.m.rotation.z = 0; }
        }
      }
      // it lies there a while (45 s), then it's swept up
      if (q.t > 45) { scene.remove(q.m); if (q.m.geometry === LID) (q.m.material as THREE.Material).dispose(); canJunk.splice(i, 1); }
    }
  }
  const wrM = new THREE.Matrix4(), wrR = new THREE.Matrix4(), wrA = new THREE.Vector3();
  function wreckStep(dt: number) {
    canJunkStep(dt);
    for (let w = wrecks.length - 1; w >= 0; w--) {
      const q = wrecks[w]; q.t += dt;
      const k = Math.min(1, q.t / 0.45), ang = k * k * 1.48, slide = (1 - (1 - k) * (1 - k)) * 1.3;
      // tip over around the foot of the post, top toward (dx, dz)
      wrA.set(q.dz, 0, -q.dx).normalize(); wrR.makeRotationAxis(wrA, ang);
      q.s.parts.forEach(([im, i], n) => {
        // around the foot, at the height it stands at (a settled copy's matrix carries the ground's height)
        const y0 = q.m0[0].elements[13];
        wrM.makeTranslation(-q.s.x, -y0, -q.s.z).premultiply(wrR).premultiply(new THREE.Matrix4().makeTranslation(q.s.x + q.dx * slide, y0 + 0.05 * k, q.s.z + q.dz * slide));
        im.setMatrixAt(i, wrM.multiply(q.m0[n])); im.instanceMatrix.needsUpdate = true;
      });
      if (k >= 1) { for (const [im] of q.s.parts) im.computeBoundingSphere(); wrecks.splice(w, 1); }
    }
    for (let b = bits.length - 1; b >= 0; b--) {
      const q = bits[b]; q.t += dt; q.vy -= 18 * dt;
      q.m.position.x += q.vx * dt; q.m.position.y += q.vy * dt; q.m.position.z += q.vz * dt;
      if (q.m.position.y < 0.02) { q.m.position.y = 0.02; q.vy *= -0.3; q.vx *= 0.6; q.vz *= 0.6; }
      q.m.rotation.x += q.vx * dt * 3; q.m.rotation.z += q.vz * dt * 3;
      if (q.t > 2.2) { scene.remove(q.m); bits.splice(b, 1); }
    }
  }
  let rammed = 0, wipeout = false;
  let driveLook = 0; // -1 looking out the left window, 1 the right, 0 straight ahead
  // the blaster you're carrying, pointed out of a moving car: same water, same tank
  function driveBy(dt: number, look: number) {
    fireT -= dt;
    // a few shots a frame if the frame was long, so the stream stays a stream on slow phones
    for (let k = 0; k < 4 && fireT <= 0; k++) driveShot(look);
  }
  function driveShot(look: number) {
    if (wpn < 0 || !carried.includes(wpn)) { toast('NO BLASTER IN HAND', 'PICK ONE UP ON FOOT FIRST', 1400); fireT = 1.5; return; }
    const b = BLASTERS[wpn];
    if (ammo[wpn] <= 0) { toast(`OUT OF ${AMMO[b.ammo].water}`, `GRAB ${AMMO[b.ammo].grab} OR HIT A MEMPHYS MACHINE`, 1800); Sound.sfx('drain', 0.3); fireT = 1.5; return; }
    const c = cur, fx = Math.sin(c.yaw), fz = Math.cos(c.yaw);
    // left of the car is (cos yaw, -sin yaw)
    const dx = look ? -look * Math.cos(c.yaw) : fx, dz = look ? look * Math.sin(c.yaw) : fz;
    const ox = c.x + (look ? dx * (c.model.width / 2 + 0.2) + fx * 0.3 : fx * (c.model.length / 2 - 0.4)), oz = c.z + (look ? dz * (c.model.width / 2 + 0.2) + fz * 0.3 : fz * (c.model.length / 2 - 0.4));
    const big = b.kind === 'gulp' || b.kind === 'cannon';
    fireT += big ? 0.45 : b.kind === 'pack' ? 0.025 : 0.035;
    ammo[wpn]--;
    if (isHeli(c)) { heliShot(c, big); showWeapon(); return; }
    const sp = big ? 16 : 20;
    // the car's own speed carries the water along
    const vx = fx * c.v / sp, vz = fz * c.v / sp;
    if (big) { water.shoot(ox, c.y + 1.35, oz, dx + vx, 0.15, dz + vz, sp, { ball: true, size: 0.3, spread: 0.01 }); Sound.sfx('throw', 0.45); }
    else water.shoot(ox, c.y + 1.3, oz, dx + vx, 0.06, dz + vz, sp, { size: b.kind === 'sprinkler' ? 0.075 : 0.065, spread: b.kind === 'sprinkler' ? 0.12 : b.kind === 'triple' ? 0.06 : 0.02 });
    showWeapon();
  }
  // out of the Skymane's nose: a long, flat stream that carries its speed. A helicopter within a narrow cone ahead pulls
  // the aim onto it (up or down too), so a dogfight is about flying, not fiddling
  function heliShot(c: Veh, big: boolean) {
    const fx = Math.sin(c.yaw), fz = Math.cos(c.yaw), ox = c.x + fx * 2.6, oz = c.z + fz * 2.6, oy = c.y + 0.9, sp = big ? 30 : 36;
    let dx = fx, dy = -0.04, dz = fz;
    let best = 0.4;
    for (const s of SKY_H) {
      if (!s.g.visible || s.down) continue;
      const q = s.g.position, tx = q.x - ox, ty = q.y - oy, tz = q.z - oz, dh = Math.hypot(tx, tz), d = Math.hypot(dh, ty);
      if (d > 110 || d < 2) continue;
      const off = Math.acos(Math.max(-1, Math.min(1, (tx * fx + tz * fz) / (dh || 1))));
      if (off > best) continue;
      best = off; const t = d / sp; // lead it, and lift the aim for the drop
      const lx = tx + s.vx * t, lz = tz + s.vz * t, ly = ty + s.vyy * t + 0.5 * 9.8 * 0.3 * t * t, l = Math.hypot(lx, ly, lz) || 1;
      dx = lx / l; dy = ly / l; dz = lz / l;
    }
    const vx = fx * c.v / sp, vz = fz * c.v / sp;
    if (big) { water.shoot(ox, oy, oz, dx + vx, dy, dz + vz, sp, { ball: true, size: 0.3, spread: 0.01, grav: 0.3 }); Sound.sfx('throw', 0.45); }
    else water.shoot(ox, oy, oz, dx + vx, dy, dz + vz, sp, { size: 0.07, spread: 0.015, grav: 0.3 });
  }
  function driveCar(dt: number) {
    const car = cur;
    const spec = specOf(car.model.style);
    const H = spec ? spec.h : HANDLING[car.model.style.kind] ?? HANDLING.sedan;
    const brakeK = spec?.h.brake ?? 1, loose = spec?.h.loose ?? 0;
    if (car === trolley || car.model.root.userData.selfDriven) { Sound.squeal(0); return; }
    if (spec?.id === 'fieldhopper' && flyPlane(car, dt)) { Sound.squeal(0); return; }
    if (isHeli(car)) { heliStep(car, dt); Sound.squeal(0); return; }
    const tiny = spec?.id === 'pocket-runner';
    const two = isTwo(car.model.style.kind), boat = isBoat(car.model.style.kind);
    // damage: a smoking engine is slower, a flat pulls to one side, a dead engine doesn't go at all
    const hurtK = car.dead ? 0 : car.dmg >= 70 ? 0.7 : car.dmg >= 40 ? 0.9 : 1;
    const top = car.model.top * (maneMode > 0 ? 1.3 : 1) * hurtK * (car.flat >= 0 ? 0.8 : 1), acc = car.model.accel * hurtK;
    // in the air the wheels have nothing to push on
    // tipped over (on its side, roof, or up on two wheels rocking): the tires aren't on the road
    const off = !car.air && !!car.tumble && upY(car.roll, car.ap ?? 0) < 0.8;
    let tripAcc = 0;
    const thr = car.air || off ? 0 : Input.y, hand = !car.air && !off && Input.isDown('brake');
    const F = feelOf(car.model), v0 = car.v;
    const pull = car.flat >= 0 ? (car.model.wheels[car.flat].position.x > 0 ? -0.18 : 0.18) * Math.min(1, Math.abs(car.v) / 8) : 0;
    const steer = Math.max(-1, Math.min(1, Input.x + pull));
    // weight: a heavy ride gets up to speed slower and takes a long way to stop; a light one stops on a dime
    const stopK = F.mass < 1 ? 1.15 : 1 / Math.pow(F.mass, 0.85);
    if (car.dead) { if (thr > 0.3 && Math.random() < dt * 2) { Sound.sfx('whiff', 0.3, 0.6); toast('ENGINE\'S DONE', 'THIS ONE ISN\'T GOING ANYWHERE. GRAB ANOTHER RIDE.', 1500); } }
    else if (thr > 0.05) car.v += (car.v < 0 ? 22 * stopK : acc * (F.mass > 3 ? 0.8 : 1) * (1 - Math.max(0, car.v) / (top * 1.05))) * thr * dt;
    if (thr < -0.05) car.v += (car.v > 0.5 ? -24 * brakeK * stopK : -7) * -thr * dt * (car.v > -8 ? 1 : 0) * (car.dead && car.v <= 0.5 ? 0 : 1);
    else if ((thr <= 0.05 || car.dead) && !car.air) car.v -= Math.sign(car.v) * Math.min(Math.abs(car.v), (car.dead ? 6 : 3.5 / Math.pow(F.mass, 0.3)) * dt);
    // the handbrake locks the back wheels: it scrubs some speed, but mostly it lets the tail go
    if (hand) car.v -= Math.sign(car.v) * Math.min(Math.abs(car.v), (Math.abs(car.v) > 9 ? 6 : 14) * stopK * dt);
    // (in the air nothing holds the speed back; spun round and landed backward it slides on and the tires drag it down)
    if (!car.air) { if (car.v < -8) car.v = Math.min(-8, car.v + 16 * dt); else car.v = Math.min(Math.max(top, 0.01), car.v); }
    // the wheel turns in at the ride's own pace: a scooter snaps, an 18-wheeler winds
    car.steer += (steer - car.steer) * Math.min(1, dt * F.steerIn);
    // the drift: pull the handbrake at speed and the back steps out; keep the gas in and steer into it to hold it
    const drift0 = car.drift ?? 0;
    let drift = drift0;
    if (hand && Math.abs(car.v) > 7 && !two && !boat) drift = 1;
    else drift = Math.max(0, drift - dt * (thr > 0.3 && Math.abs(car.lat) > 2 ? 0.7 : 2.6));
    car.drift = drift;
    const grip = car.air || off ? 0 : Math.min(1, Math.abs(car.v) / 5);
    const want = car.steer * (1.9 + drift * 1.1) * H.turn * grip / (1 + Math.abs(car.v) / (F.mass > 3 ? 26 : 40)) * Math.sign(car.v || 1);
    // the body has weight: it follows the wheels a beat behind (and a crash spin carries on until the tires catch it)
    car.spinT = Math.max(0, (car.spinT ?? 0) - dt);
    // in the air (off a ramp, a hop): GTA-style air control. Steer spins it flat, gas and brake pitch the nose down
    // and up, the handbrake held turns steer into a barrel roll. The car keeps flying the way it was going (it only
    // leans its line a little toward the steer); the landing sorts out how it comes down (Jack, 5 Dec 2026)
    const airCtl = car.air && !boat && !flying.has(car);
    const rollIn = airCtl && Input.isDown('brake');
    const heavy = Math.max(1, Math.sqrt(F.mass));
    const airWant = airCtl ? (rollIn ? 0 : steer * (two ? 5 : 4.5) / heavy) : 0;
    const yawIn = car.spinT > 0 ? 1.4 + (1 - car.spinT) * 2 : airCtl ? 5 : F.yawIn * (car.air ? 0.15 : 1);
    car.yr = (car.yr ?? 0) + ((airCtl ? airWant : want) - (car.yr ?? 0)) * Math.min(1, dt * yawIn);
    const rate = car.yr;
    if (airCtl) {
      // keep the flight: the world velocity stays put while the body turns under it
      const s0 = Math.sin(car.yaw), c0 = Math.cos(car.yaw);
      let wx = s0 * car.v + c0 * car.lat, wz = c0 * car.v - s0 * car.lat;
      const sp = Math.hypot(wx, wz);
      // lean the line: a nudge to the right of travel for steer right (left of the car is (cos yaw, -sin yaw))
      if (sp > 1 && !rollIn) { const k = steer * 2.6 * dt / sp, nx = wx - wz * k, nz = wz + wx * k, s2 = Math.hypot(nx, nz) || 1; wx = nx * sp / s2; wz = nz * sp / s2; }
      car.yaw -= rate * dt;
      const s1 = Math.sin(car.yaw), c1 = Math.cos(car.yaw);
      car.v = wx * s1 + wz * c1; car.lat = wx * c1 - wz * s1;
      car.airYaw = (car.airYaw ?? 0) + rate * dt;
      // pitch: gas noses it down, brake pulls it up; it keeps turning a beat after you let go
      // (let go and it keeps turning, slowing: a flip or a roll you start, or one the lip gave it, carries on)
      if (Math.abs(Input.y) > 0.05) car.apv = (car.apv ?? 0) + (Input.y * 4.5 / heavy - (car.apv ?? 0)) * Math.min(1, dt * 5);
      else car.apv = (car.apv ?? 0) * Math.exp(-dt * 1.2);
      car.ap = (car.ap ?? 0) + car.apv * dt; car.airFlip = (car.airFlip ?? 0) + car.apv * dt;
    } else {
      car.yaw -= rate * dt;
      // the tires only hold so much: turning hands some of the speed to a sideways slide that the grip pulls back in.
      // the handbrake lets go of the back and the car swings around.
      car.lat += car.v * rate * dt;
    }
    // a loose rear end: on the throttle at speed the back lets go a little (muscle cars)
    const kick = loose * Math.max(0, thr) * Math.min(1, Math.max(0, car.v - 6) / 10);
    const hold = (9 * H.grip * (1 - kick * 0.6) * (1 - drift) + 1.4 * drift) * (car.flat >= 0 ? 0.75 : 1) * (1 - wet * 0.35);
    if (kick > 0 && Math.abs(car.steer) > 0.3) car.lat += car.steer * kick * car.v * 0.35 * dt;
    if (off) {
      // sliding on its roof or side: the body scrapes to a stop
      const sp = Math.hypot(car.v, car.lat), k = sp > 0 ? Math.max(0, sp - 8 * dt) / sp : 0;
      car.v *= k; car.lat *= k;
    } else if (!airCtl && car.tumble) {
      // rocking after a bad landing and skidding sideways: the tires only grab so hard, and that grab tips it (tripAcc)
      const dl = Math.min(Math.abs(car.lat), Math.min(Math.abs(car.lat) * hold, 40) * dt);
      tripAcc = -Math.sign(car.lat) * dl / Math.max(dt, 1e-3); car.lat -= Math.sign(car.lat) * dl;
      car.v -= Math.sign(car.v) * Math.min(Math.abs(car.v), Math.abs(car.lat) * 0.12 * dt);
    } else if (!airCtl) {
      car.lat *= Math.exp(-dt * hold);
      // a slide scrubs speed, less so in a held drift (that's the fun of it)
      car.v -= Math.sign(car.v) * Math.min(Math.abs(car.v), Math.abs(car.lat) * (0.12 - drift * 0.07) * dt);
    }
    save.drove += Math.abs(car.v) * dt;
    const ox = car.x, oz = car.z;
    car.x += (Math.sin(car.yaw) * car.v + Math.cos(car.yaw) * car.lat) * dt; car.z += (Math.cos(car.yaw) * car.v - Math.sin(car.yaw) * car.lat) * dt;
    // body roll on the springs: a car leans out of the turn (tall and heavy ones more), sways past and settles;
    // a bike leans into it
    if (airCtl) {
      // in the air the springs have nothing to push against: the roll is yours (handbrake + steer)
      // (the handbrake alone holds it level; let go of both and a roll carries on, slowing)
      if (rollIn) car.arv = (car.arv ?? 0) + (-steer * 5.5 / heavy - (car.arv ?? 0)) * Math.min(1, dt * 5);
      else car.arv = (car.arv ?? 0) * Math.exp(-dt * 1.2);
      car.roll += car.arv * dt; car.rv = 0; car.airRoll = (car.airRoll ?? 0) + car.arv * dt;
    } else if (car.tumble) tipDrive(car, dt, steer, tripAcc);
    else if (two) car.roll += (car.steer * Math.min(1, Math.abs(car.v) / 9) * (car.model.style.kind === 'scooter' ? 0.5 : 0.42) - car.roll) * Math.min(1, dt * (car.model.style.kind === 'scooter' ? 10 : 6));
    else if (boat) car.roll += (car.steer * car.v / 40 - car.roll) * Math.min(1, dt * 3);
    else {
      const side = car.air ? 0 : -(car.v * rate + car.lat * 1.5) * 0.0065 * F.roll;
      const cap = 0.02 + 0.07 * F.roll, target = Math.max(-cap, Math.min(cap, side));
      const ks = 70 / F.mass, cs = 2 * Math.sqrt(ks) * 0.32;
      car.rv = (car.rv ?? 0) + ((target - car.roll) * ks - (car.rv ?? 0) * cs) * dt;
      car.roll += car.rv * dt;
    }
    const fx = Math.sin(car.yaw), fz = Math.cos(car.yaw);
    // nose up on a ramp, nose following the arc in the air
    const slope = car.air ? Math.max(-0.5, Math.min(0.5, car.vy / Math.max(6, Math.abs(car.v)))) * 0.8 : (groundAt(car.x + fx, car.z + fz) - groundAt(car.x - fx, car.z - fz)) / 2;
    // the real ground's grade: uphill takes some speed, downhill gives some back (not on the water)
    if (!car.air && !boat) { const [gx, gz] = slopeAt(car.x, car.z); car.v -= (gx * fx + gz * fz) * 3.2 * dt * Math.min(1, Math.abs(car.v) / 2); }
    // squat and dive: the nose lifts as it pulls away and dips under the brakes, on springs, so it rocks back after
    const ud = car.model.root.userData;
    const accel = (car.v - v0) / Math.max(dt, 1e-3);
    const pTarget = car.air || boat || two ? 0 : Math.max(-0.06, Math.min(0.07, -accel * 0.0042 * F.squat * Math.sign(car.v || 1)));
    const kp = 90 / F.mass, cp = 2 * Math.sqrt(kp) * 0.38;
    let pBody = (ud.pBody as number | undefined) ?? 0;
    car.pv = (car.pv ?? 0) + ((pTarget - pBody) * kp - (car.pv ?? 0) * cp) * dt;
    pBody += car.pv * dt; ud.pBody = pBody;
    let gp = (ud.gp as number | undefined) ?? car.pitch;
    gp += ((two ? (thr > 0 && !car.dead ? -0.015 : hand || thr < 0 ? 0.03 : 0) * Math.min(1, Math.abs(car.v) / 10) : 0) - Math.atan(slope) - gp) * Math.min(1, dt * (car.air ? 3 : 10));
    ud.gp = gp;
    car.pitch = gp + pBody + (car.ap ?? 0);
    const half = car.model.length / 2 - 0.95;
    let hit = false, side = 0;
    // every touch this frame with a known surface: its normal (out of the thing, toward the car), where along the
    // car it was (s: + nose, - tail) and, for another ride, how heavy it is, how it's moving and how to shove it
    const contacts: Contact[] = [];
    const cLift = liftOf(car.model.root, car.x, car.z);
    // the walls: probes down the middle of the body, each as wide as the car (a narrower one left the corners free to
    // cut into a building), and at speed in steps of under a meter, so a fast car can't skip past a wall's face and
    // get pushed out the far side of a thin building
    const probes = car.model.length > 9 ? [half, half / 3, -half / 3, -half] : car.model.length > 5.2 ? [half, 0, -half] : [half, -half];
    const pr = two ? 0.5 : tiny ? 0.3 : Math.max(1.05, Math.min(1.3, car.model.width / 2 + 0.05));
    if (!boat) {
      const tx = car.x, tz = car.z, nSub = Math.min(8, Math.max(1, Math.ceil(Math.hypot(tx - ox, tz - oz) / 0.7)));
      let bx = ox, bz = oz;
      for (let k = 1; k <= nSub; k++) {
        car.x = bx + (tx - ox) / nSub; car.z = bz + (tz - oz) / nSub;
        let hitNow = false;
        for (const s of probes) {
          const p = { x: car.x + fx * s, z: car.z + fz * s };
          // little street signs don't stop a ride: rolling through, it knocks them flat and keeps going (a bit slower)
          if (!tiny && Math.abs(car.v) > 2.5 && car.y + cLift < 1.5) for (const sp of C.smash(p.x, p.z, two ? 0.5 : 1.05)) knockProp(sp, car);
          const r = C.resolve(p, pr, car.y + cLift);
          if (r.hit) { car.x += p.x - (car.x + fx * s); car.z += p.z - (car.z + fz * s); hit = true; hitNow = true; side = Math.max(side, 1 - Math.abs(r.nx * fx + r.nz * fz)); contacts.push({ nx: r.nx, nz: r.nz, s }); }
        }
        bx = car.x; bz = car.z;
        if (hitNow) break; // into the wall: the rest of this frame's travel goes nowhere
      }
    }
    for (const s of car.model.length > 9 ? [half, 0, -half] : [half, -half]) {
      // up on the I-40 bridge: its trucks and cars are solid, and the work zone's cones go flying
      if (world.bridgeTraffic && !boat && REAL && nearBridge(car.x, car.z)) {
        const ay = ((car.model.root.userData.standY as number | undefined) ?? 0) + car.y;
        const q = { x: car.x + fx * s, z: car.z + fz * s }, rad = two ? 0.5 : tiny ? 0.3 : 1.05;
        const bh = world.bridgeTraffic.push(q, rad, ay);
        if (bh) { car.x += q.x - (car.x + fx * s); car.z += q.z - (car.z + fz * s); hit = true; side = Math.max(side, 1 - Math.abs(bh.nx * fx + bh.nz * fz)); contacts.push({ nx: bh.nx, nz: bh.nz, s, mass: 6 }); }
        if (s > 0) {
          const n = world.bridgeTraffic.kick(q.x, q.z, rad + 0.6, fx * car.v, fz * car.v, ay);
          if (n) { car.v *= Math.pow(0.97, n); shake = Math.max(shake, 0.12); Sound.sfx('clang', 0.4, 0.8 + Math.random() * 0.3); }
        }
      }
    }
    // up on the I-40 bridge: the parapets, the median and the barricades at the Arkansas end
    if (REAL && !boat && bridgeKeep(car, cLift, { x: ox, z: oz })) { hit = true; side = Math.max(side, 0.9); }
    // other cars: two circles each, front and back
    // (a long one, the trolley, the bus, a parked semi, gets a row of them down its whole length, so its middle and its
    // ends are as solid as a sedan's)
    const circles = (x: number, z: number, yaw: number, len = 0) => {
      if (len <= 6) return [[x + Math.sin(yaw) * 1.4, z + Math.cos(yaw) * 1.4], [x - Math.sin(yaw) * 1.4, z - Math.cos(yaw) * 1.4]];
      const half = len / 2 - 1, n = Math.ceil(half * 2 / 1.6), out: number[][] = [];
      for (let i = 0; i <= n; i++) { const s = -half + half * 2 * i / n; out.push([x + Math.sin(yaw) * s, z + Math.cos(yaw) * s]); }
      return out;
    };
    const mine = () => circles(car.x, car.z, car.yaw);
    // only what's at the car's level: up on the I-40 deck, Island Drive's traffic down on Mud Island under it isn't in
    // the way (it braked every car crossing over it), nor the other way round
    const myY = ((car.model.root.userData.standY as number | undefined) ?? 0) + car.y;
    const level = (o: THREE.Object3D, y = 0) => !REAL || Math.abs(((o.userData.standY as number | undefined) ?? myY) + y - myY) < 2.5;
    const bump = (ox2: number, oz2: number, oyaw: number, onHit: () => void, other?: Omit<Contact, 'nx' | 'nz' | 's' | 'os'>, len = 0) => {
      if (car.y > 1.4 || Math.hypot(car.x - ox2, car.z - oz2) > 7 + Math.max(0, len / 2 - 2.4)) return;
      let k = 0;
      for (const [ax, az] of mine()) { let j = 0; for (const [bx, bz] of circles(ox2, oz2, oyaw, len)) {
        const dx = ax - bx, dz = az - bz, d = Math.hypot(dx, dz);
        if (d < 2.05 && d > 0.01) { car.x += (dx / d) * (2.05 - d); car.z += (dz / d) * (2.05 - d); hit = true; onHit(); if (other) contacts.push({ nx: dx / d, nz: dz / d, s: k ? -1.4 : 1.4, os: (bx - ox2) * Math.sin(oyaw) + (bz - oz2) * Math.cos(oyaw), ...other }); }
        j++;
      } k++; }
    };
    const hard = Math.abs(car.v) > 8;
    // a bike, a scooter, a Vespa won't stop a car, let alone a van: the ride plows through, the bike goes down and
    // the rider goes flying. Some get right back up; some lay there hurt with their money all over the street
    const plow = !isTwo(car.model.style.kind) && !tiny && !boat && car.y < 1.4 && Math.abs(car.v) > 3;
    const plowed = new Set<Car>();
    if (plow) for (const c of traffic.cars) {
      if (!isTwo(c.model.style.kind) || Math.hypot(car.x - c.x, car.z - c.z) > 7 || !level(c.model.root)) continue;
      if (!mine().some(([ax, az]) => circles(c.x, c.z, c.yaw).some(([bx, bz]) => Math.hypot(ax - bx, az - bz) < 2.15))) continue;
      plowed.add(c);
      // shove the bike off to the side it was already on
      const fx2 = Math.sin(car.yaw), fz2 = Math.cos(car.yaw), side = Math.sign((c.x - car.x) * fz2 - (c.z - car.z) * fx2) || 1;
      c.x += fz2 * side * 2.2 * dt * Math.abs(car.v) * 0.4; c.z -= fx2 * side * 2.2 * dt * Math.abs(car.v) * 0.4;
      if (c.bump > 0) continue;
      c.bump = 1.2; c.speed = 0;
      const heavy = /truck|tow|van|boxy|suv|pickup/.test(car.model.style.kind);
      car.v *= heavy ? 0.94 : 0.86; feelHit(0.4);
      Sound.sfx('crash', 0.5, 1.2);
      const rig = c.model.root.userData.riderRig as Rig | undefined;
      if (rig && c.model.root.userData.rider && !(c.spill ?? 0)) {
        const sgn = Math.sign(car.v) || 1, sp = Math.min(12, Math.abs(car.v) * 0.6 + 2);
        addHeat(1.5);
        spillRider(c, rig, false, { vx: (fx2 * sgn * 0.7 + fz2 * side * 0.7) * sp, vz: (fz2 * sgn * 0.7 - fx2 * side * 0.7) * sp, hurt: Math.random() < 0.45 || Math.abs(car.v) > 18 });
      } else if (!(c.spill ?? 0)) { c.spill = 6; }
    }
    for (const c of traffic.cars) if (!plowed.has(c) && level(c.model.root)) bump(c.x, c.z, c.yaw, () => { if (hard && c.bump <= 0) { addHeat(1); if (!c.aether) say('DRIVER', RAMMED[Math.floor(Math.random() * RAMMED.length)], () => new THREE.Vector3(c.x, 2.4, c.z), 1800); } c.bump = 0.5; c.speed = 0; c.hold = Math.max(c.hold, hard ? 2.5 : 0); },
      { mass: feelOf(c.model).mass, oyaw: c.yaw, vx: Math.sin(c.yaw) * c.speed, vz: Math.cos(c.yaw) * c.speed, shove: (dvx, dvz, w) => knockCar(c, dvx, dvz, w) }, c.model.length);
    // an 18-wheeler's trailer: a wall of a thing, it doesn't budge for you
    if (realTraffic) for (const t of realTraffic.trailers) if (level(t.car.model.root)) bump(t.x, t.z, t.yaw, () => { t.car.hold = Math.max(t.car.hold, hard ? 2 : 0); },
      { mass: 8, oyaw: t.yaw, vx: Math.sin(t.yaw) * t.car.speed, vz: Math.cos(t.yaw) * t.car.speed }, t.hl * 2);
    for (const u of heat.units) if (level(u.model.root)) bump(u.x, u.z, u.yaw, () => { if (hard && !u.leave && performance.now() > rammed) { rammed = performance.now() + 1500; addHeat(3); say('OFFICER', 'THAT\'S A CITY VEHICLE!', () => new THREE.Vector3(u.x, 2.6, u.z), 1600); }
      // a knock takes its speed once; while the two stay touching it only bleeds off (cutting it to 30% every frame of
      // contact stopped it dead, then it pulled up into you again: the pulsing on your bumper)
      const nowT = performance.now(); if (nowT > (u.bumpT ?? 0)) { u.bumpT = nowT + 600; u.v *= hard ? 0.3 : 0.7; } else u.v *= Math.exp(-dt * 3); },
      { mass: 1.3, oyaw: u.yaw, vx: Math.sin(u.yaw) * u.v, vz: Math.cos(u.yaw) * u.v });
    for (const v of vehicles) if (v !== car && v.model.root.visible && level(v.model.root, v.y)) bump(v.x, v.z, v.yaw, () => { if (!v.tumble) v.roll = 0.04; },
      v === trolley || v.model.root.userData.selfDriven ? { mass: 6, oyaw: v.yaw, vx: Math.sin(v.yaw) * v.v, vz: Math.cos(v.yaw) * v.v } // it's on rails: you bounce off, it doesn't budge
        : { mass: feelOf(v.model).mass, oyaw: v.yaw, vx: 0, vz: 0, shove: (dvx, dvz, w) => shoveParked(v, dvx, dvz, w) }, v.model.length);
    clampMap(car);
    // boats stay in the pond (and off the dock); everything else stays out of it
    if (boat) {
      const q = { x: car.x, z: car.z };
      if (riverBoat(car)) {
        // on the real map's river and harbor: the bank is a wall, front and back
        const fx2 = Math.sin(car.yaw) * car.model.length * 0.45, fz2 = Math.cos(car.yaw) * car.model.length * 0.45;
        if (!world.waterAt!(car.x + fx2, car.z + fz2) || !world.waterAt!(car.x - fx2, car.z - fz2)) { car.x = ox; car.z = oz; hit = true; side = 1; }
      } else if (pondKeep(q, car.model.length / 2)) { car.x = q.x; car.z = q.z; hit = true; side = 1; }
      car.y = Math.sin(performance.now() / 500) * 0.05; car.air = false;
      if (Math.abs(car.v) > 6 && Math.random() < dt * 30) water.shoot(car.x - Math.sin(car.yaw) * car.model.length / 2, 0.2, car.z - Math.cos(car.yaw) * car.model.length / 2, (Math.random() - 0.5) * 0.6, 1, (Math.random() - 0.5) * 0.6, 3 + Math.random() * 2, { npc: true, size: 0.07, spread: 0.4 });
    } else if (!car.air && !flying.has(car) && inWater(car.x + Math.sin(car.yaw) * car.model.length * 0.45 * Math.sign(car.v || 1), car.z + Math.cos(car.yaw) * car.model.length * 0.45 * Math.sign(car.v || 1), car.model.root)) {
      // the river and the lakes are a wall for anything with wheels (a bridge over them is fine)
      car.x = ox; car.z = oz; hit = true; side = 1; car.v *= -0.15;
      if (performance.now() > splashSaid) { splashSaid = performance.now() + 4000; Sound.sfx('splash', 0.5); toast('THAT\'S THE RIVER', 'CARS DON\'T FLOAT. GRAB A BOAT AT THE LAUNCH.', 1400); }
    } else if (pondPush(car, two ? 0.5 : 1.1) && !car.air) { hit = true; side = 1; if (car.y > 0.3 || Math.abs(car.v) > 8) { Sound.sfx('splash', 0.6); toast('SPLASHDOWN!', 'CARS DON\'T FLOAT. THE BOATS ARE AT THE DOCK.', 1400); } }
    // ramps: drive up the slope; the side or the back of one is a wall
    let g = boat ? car.y : groundAt(car.x, car.z);
    if (!boat && !car.air && g > car.y + 0.6) { car.x = ox; car.z = oz; hit = true; side = 1; g = groundAt(ox, oz); }
    if (car.air) {
      car.vy -= 15 * dt; car.y += car.vy * dt; car.airT += dt;
      if (car.launch) car.launch.peak = Math.max(car.launch.peak ?? 0, car.y - g);
      if (car.y <= g) {
        const hard = -car.vy;
        car.y = g; car.air = false; car.vy = 0;
        if (hard > 13) { Sound.sfx('crash', Math.min(0.6, hard / 25)); feelHit(Math.min(1, hard / 18)); damage(car, (hard - 13) * 2.2 / H.tough); car.v *= 0.85; }
        else Sound.sfx('land', 0.5);
        stuntLand(car, hard, airLand(car, H.tough, hard));
      }
    } else if (boat) { /* floating */ } else if (car.y - g > 0.35) {
      // off the top of a ramp: keep the climb as lift, with a little extra for the fun of it
      car.air = true; car.vy = Math.max(0, car.climb) * 1.3; car.airT = 0;
      const a = rampAt(car.x - fx * 1.5, car.z - fz * 1.5);
      car.launch = { x: car.x, z: car.z, ramp: a ? a.r.id : -1 };
      if (canTip(car)) {
        // square to the lip it flies level. Skewed across it, one side leaves first and it takes a roll that way; so
        // does a car going off with a wheel past the ramp's edge, or sliding sideways (the low side catches the lip)
        const rx = Math.cos(car.yaw), rz = -Math.sin(car.yaw);
        let kick = -car.lat * 0.12;
        if (a) {
          const R = a.r, qx = -R.dz, qz = R.dx, s = (car.x - R.x) * qx + (car.z - R.z) * qz;
          kick -= (rx * R.dx + rz * R.dz) * Math.abs(car.v) * 0.06;
          const over = Math.abs(s) + car.model.width / 2 - R.w / 2;
          if (over > 0) kick -= Math.sign(s) * (rx * qx + rz * qz) * Math.min(1, over / 0.8) * 2.5;
        }
        car.arv = (car.arv ?? 0) + kick + (Math.random() - 0.5) * 0.3 * Math.min(1, Math.abs(car.v) / 20);
      }
      Sound.sfx('boost', 0.4);
      if (REAL && a && car === cur && mode === 'car') { cineAt = performance.now(); explore?.jumpTry(a.r.id); }
    } else {
      car.climb = car.climb * 0.5 + ((g - car.y) / Math.max(dt, 1e-3)) * 0.5;
      car.y = g;
    }
    if (hit) {
      const moved = Math.hypot(car.x - ox, car.z - oz) / Math.max(dt, 1e-3);
      // the hardest touch this frame: how fast the car was closing on it
      const rx = Math.cos(car.yaw), rz = -Math.sin(car.yaw); // the car's right... its +x side
      const wvx = fx * car.v + rx * car.lat, wvz = fz * car.v + rz * car.lat;
      let best: Contact | null = null, bvn = 0;
      for (const c of contacts) { const vn = (wvx - (c.vx ?? 0)) * c.nx + (wvz - (c.vz ?? 0)) * c.nz; if (vn < bvn) { bvn = vn; best = c; } }
      const impact = best ? -bvn + 0.2 * Math.max(0, Math.hypot(car.v, car.lat) + bvn) : Math.hypot(car.v, car.lat);
      if (impact > 7) { Sound.sfx('crash', Math.min(0.7, impact / 30)); feelHit(Math.min(1, impact / 22), best ? best.nx : -fx, best ? best.nz : -fz); if (run.on) run.fresh = Math.max(0, run.fresh - Math.min(15, impact / 2)); }
      if (impact > 24 && car === cur) autoClip('BIG CRASH');
      if (impact > 12) { hurt((impact - 12) * 0.8); react(car.x, car.z, null, WHOA); }
      if (impact > 6) damage(car, (impact - 6) * 2.4 / H.tough);
      if (impact > 13 && side > 0.5 && car.flat < 0 && !two && !boat && Math.random() < 0.3) flatTire(car, -1);
      if (two && impact > 13) wipeout = true;
      if (best) {
        // bounce and spin instead of stopping dead: the push along the normal comes back as a bounce (heavier rides
        // bounce less), the slide along the wall carries on, and a hit off-center swings the car around
        const e = (two ? 0.35 : 0.3) / Math.pow(F.mass, 0.35), mo = best.mass ?? Infinity;
        const share = mo === Infinity ? 1 : mo / (F.mass + mo); // how much of the hit this car takes
        const J = -(1 + e) * bvn;
        const tvx = wvx - bvn * best.nx, tvz = wvz - bvn * best.nz, tl = Math.hypot(tvx, tvz) || 1, fr = Math.max(0.55, 1 - 0.35 * (-bvn) / tl);
        const nvx = wvx + J * share * best.nx - tvx * (1 - fr), nvz = wvz + J * share * best.nz - tvz * (1 - fr);
        car.v = nvx * fx + nvz * fz; car.lat = nvx * rx + nvz * rz;
        // the spin: the push at the nose or the tail turns the car (a light ride spins a lot, a semi barely)
        const sx = fx * best.s, sz = fz * best.s, cross = sx * best.nz - sz * best.nx;
        const dw = Math.max(-3.2, Math.min(3.2, cross * J * share * 0.13 / Math.pow(F.mass, 0.6)));
        if (!two && !boat && Math.abs(dw) > 0.25) { car.yr = (car.yr ?? 0) + dw; car.spinT = Math.min(1, Math.abs(dw) / 2.4 + 0.25); }
        // and the other ride takes the rest of the shove, spinning by where along its length it got hit
        if (best.shove && mo !== Infinity) {
          const share2 = F.mass / (F.mass + mo), oy = best.oyaw ?? 0, os = best.os ?? 0;
          const ox2 = Math.sin(oy) * os, oz2 = Math.cos(oy) * os, c2 = ox2 * -best.nz - oz2 * -best.nx;
          best.shove(-J * share2 * best.nx, -J * share2 * best.nz, Math.max(-2.6, Math.min(2.6, c2 * J * share2 * 0.2 / Math.pow(mo, 0.6))));
        }
        if (impact > 6) dentAt(car, car.x + sx - best.nx * (two ? 0.4 : car.model.width / 2), car.z + sz - best.nz * (two ? 0.4 : car.model.width / 2), best.nx, best.nz, Math.min(1, (impact - 6) / 16) / H.tough);
      } else {
        car.v = Math.sign(car.v) * Math.min(Math.abs(car.v) * 0.5, moved);
        car.lat *= 0.3;
      }
    }
    // spike strips at the roadblocks
    if (car.flat < 0 && heat.strips.length && heat.onStrip(car.x, car.z, 1)) flatTire(car, 0);
    // tire squeal: sliding sideways, locking up under hard braking, or lighting them up off the line
    const slip = car.air || boat ? 0 : Math.max(
      (Math.abs(car.lat) - 2.2) / 9,
      thr < -0.6 && car.v > 9 ? (car.v - 9) / 18 : 0,
      thr > 0.85 && car.v > 0.5 && car.v < 7 && F.mass <= 1.5 ? 0.35 : 0,
      hand && Math.abs(car.v) > 5 ? 0.45 : 0);
    const sq = Math.min(1, Math.max(0, slip));
    Sound.squeal(sq, F.mass > 2 ? 0.7 : two ? 1.25 : 1);
    if (sq > 0.25 && drift0 < 0.5 && drift >= 1) Sound.sfx('skid', 0.35);
    tireSmoke(car, sq, dt);
    const w = car.model.wheels;
    for (const wh of w) wh.rotation.x += (car.v * dt) / 0.38;
    // front wheels steer (the first ones built sit at the front)
    for (let i = 0; i < w.length; i++) if (w[i].position.z > 0) w[i].rotation.y = -car.steer * 0.45;
    car.model.brake.color.set(thr < -0.05 || hand ? '#ff2020' : '#8a1010');
    car.model.brake.emissiveIntensity = thr < -0.05 || hand ? 2.2 : 0.6;
    // the driver's door: floor it right after you get in and it swings open until you ease off
    car.doorT = Math.max(0, car.doorT - dt);
    if (two || boat) car.doorT = 0;
    if (car.doorT > 0 && thr > 0.6 && car.doorOpen === 0) car.doorOpen = 0.01;
    if (car.doorOpen > 0) {
      const easing = thr < 0.4 || Math.abs(car.v) < 2;
      car.doorOpen = easing ? Math.max(0, car.doorOpen - dt * 2.2) : Math.min(1, car.doorOpen + dt * 3);
      const flap = Math.sin(performance.now() / 55) * 0.12 * Math.min(1, Math.abs(car.v) / 8);
      car.door.visible = car.doorOpen > 0.02;
      car.door.rotation.y = -(car.doorOpen * 0.9 + (easing ? 0 : flap));
      if (car.doorOpen === 0) { car.door.visible = false; Sound.sfx('clang', 0.35, 0.8); }
    }
    Sound.engine(!car.dead, Math.min(1, Math.abs(car.v) / 26) * (car.dmg >= 70 ? 0.85 : 1), Math.abs(thr));
    $('mph').textContent = String(Math.round(Math.abs(car.v) * 2.237));
  }

  // ---------- crash feel: a beat of hit-stop, a shake as big as the hit, dents where it landed, a bumper that
  // comes loose, and rides that get shoved and spun instead of stopping dead
  let hitStop = 0, hitStopCd = 0;
  const camKick = new THREE.Vector3();
  // force 0..1; (nx, nz) the way the hit pushed (the camera jolts that way)
  function feelHit(force: number, nx = 0, nz = 0) {
    shake = Math.max(shake, force);
    const now = performance.now();
    if (force > 0.25 && now > hitStopCd) { hitStop = Math.max(hitStop, 0.03 + force * 0.07); hitStopCd = now + 300; }
    camKick.x += nx * force * 0.5; camKick.z += nz * force * 0.5; camKick.y -= force * 0.2;
  }
  // crumple the body around a spot (world x, z), pushed along (nx, nz), k 0..1 how hard
  const dM = new THREE.Matrix4(), dP = new THREE.Vector3(), dN = new THREE.Vector3(), dA = new THREE.Vector3(), dB = new THREE.Vector3(), dC = new THREE.Vector3();
  function dentAt(v: Veh, wx: number, wz: number, nx: number, nz: number, k: number, ly = 0.7, ny = 0) {
    const kind = v.model.style.kind;
    if (k <= 0.03 || isBoat(kind)) return;
    const rx = Math.cos(v.yaw), rz = -Math.sin(v.yaw), fx = Math.sin(v.yaw), fz = Math.cos(v.yaw);
    const dx = wx - v.x, dz = wz - v.z, lx = dx * rx + dz * rz, lz = dx * fx + dz * fz;
    // a few bits of trim and glass fly off
    for (let i = 0; i < (lowSpec ? 3 : 6) * Math.min(1, k * 2 + 0.3); i++) {
      const m = new THREE.Mesh(bitG, bitMs[i % 2]); m.position.set(wx, 0.5 + Math.random() * 0.7, wz); scene.add(m);
      bits.push({ m, vx: nx * (2 + Math.random() * 3) + (Math.random() - 0.5) * 3, vy: 1.5 + Math.random() * 3, vz: nz * (2 + Math.random() * 3) + (Math.random() - 0.5) * 3, t: 0 });
    }
    if (isTwo(kind)) return;
    // which end took it: enough hits there and the bumper hangs loose, more and it falls off
    const e = (v.ends ??= [0, 0]), end = lz >= 0 ? 0 : 1;
    if (Math.abs(lz) > v.model.length * 0.28) {
      e[end] += k * 30;
      if (!v.bumper && e[end] > 20) looseBumper(v, end ? -1 : 1);
      else if (v.bumper && v.bumper.end === (end ? -1 : 1) && e[end] > 52) dropBumper(v);
      // past that the hood (or the trunk lid) springs open and rattles, and one more big one tears it off
      const pn = (v.panels ??= [null, null, null])[end];
      if (!pn && e[end] > 38) springPanel(v, end as 0 | 1);
      else if (pn && !pn.gone && e[end] > 75) tearPanel(v, pn);
    } else if (Math.abs(lx) > v.model.width * 0.3 && lx > 0 && Math.abs(lz) < v.model.length * 0.3) {
      // the driver's side (+x): the door's knocked off its latch, then off its hinges
      v.sideHits = (v.sideHits ?? 0) + k * 30;
      const pn = (v.panels ??= [null, null, null])[2];
      if (!pn && v.sideHits > 40) springPanel(v, 2);
      else if (pn && !pn.gone && v.sideHits > 80) tearPanel(v, pn);
    }
    const R = 0.75 + k * 0.6, depth = Math.min(0.2, 0.05 + k * 0.16);
    const nlx = nx * rx + nz * rz, nlz = nx * fx + nz * fz;
    const skip = new Set<THREE.Object3D>([...v.model.wheels, v.door]); if (v.bumper) skip.add(v.bumper.g);
    for (const pn of v.panels ?? []) if (pn) { skip.add(pn.g); if (pn.bay) skip.add(pn.bay); }
    v.model.root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh || (mesh as unknown as THREE.InstancedMesh).isInstancedMesh) return;
      for (let q: THREE.Object3D | null = o; q && q !== v.model.root; q = q.parent) if (skip.has(q)) return;
      const pos = mesh.geometry.getAttribute('position') as THREE.BufferAttribute | undefined;
      if (!pos || pos.count > 60000) return;
      // the mesh's own copy of its shape (models can share geometry)
      if (!mesh.userData.dentOwn) {
        mesh.geometry = mesh.geometry.clone(); mesh.userData.dentOwn = true;
        const n0 = mesh.geometry.getAttribute('normal');
        mesh.userData.dent0 = [(mesh.geometry.getAttribute('position').array as Float32Array).slice(), n0 ? (n0.array as Float32Array).slice() : null];
        dented.add(v);
      }
      const g = mesh.geometry, P_ = g.getAttribute('position') as THREE.BufferAttribute, N_ = g.getAttribute('normal') as THREE.BufferAttribute | undefined;
      // from the car's frame into the mesh's
      dM.identity(); for (let q: THREE.Object3D | null = o; q && q !== v.model.root; q = q.parent) { q.updateMatrix(); dM.premultiply(q.matrix); }
      const inv = dM.clone().invert();
      dP.set(lx, ly, lz).applyMatrix4(inv); dN.set(nlx, ny, nlz).transformDirection(inv);
      const moved: number[] = [];
      for (let i = 0; i < P_.count; i++) {
        const ax = P_.getX(i) - dP.x, ay = (P_.getY(i) - dP.y) * 0.75, az = P_.getZ(i) - dP.z;
        const d = Math.sqrt(ax * ax + ay * ay + az * az);
        if (d >= R) continue;
        const f = (1 - d / R) ** 2 * depth * (0.8 + Math.random() * 0.4);
        P_.setXYZ(i, P_.getX(i) + dN.x * f, P_.getY(i) - f * 0.25 + (ny ? dN.y * f : 0), P_.getZ(i) + dN.z * f);
        moved.push(i);
      }
      if (!moved.length) return;
      P_.needsUpdate = true;
      // the crumpled faces catch the light flat (non-indexed bodies: each triangle is three verts in a row)
      if (N_ && !g.index) {
        const tri = new Set(moved.map((i) => i - (i % 3)));
        for (const t of tri) {
          dA.fromBufferAttribute(P_, t); dB.fromBufferAttribute(P_, t + 1); dC.fromBufferAttribute(P_, t + 2);
          dB.sub(dA); dC.sub(dA); dB.cross(dC).normalize();
          for (let j = 0; j < 3; j++) N_.setXYZ(t + j, dB.x, dB.y, dB.z);
        }
        N_.needsUpdate = true;
      }
    });
  }
  const dented = new Set<Veh>();
  // the body shop: dents out, bumper back on
  function undent(v: Veh) {
    v.ends = [0, 0]; v.sideHits = 0;
    if (v.bumper) { v.bumper.g.removeFromParent(); v.bumper = null; }
    for (const pn of v.panels ?? []) if (pn) {
      if (pn.home) { // a real part back on its hinge
        const at = junk.findIndex((j) => j.m === pn.plate); if (at >= 0) junk.splice(at, 1);
        pn.plate.removeFromParent(); pn.home.parent.add(pn.plate); pn.plate.position.copy(pn.home.pos); pn.plate.rotation.copy(pn.home.rot);
        if (pn.end === 2) { v.door.visible = false; v.door.rotation.y = 0; }
        continue;
      }
      if (pn.end === 2) { if (pn.plate.parent !== v.door) { pn.plate.removeFromParent(); v.door.add(pn.plate); pn.plate.position.set(0.03, 0, -0.52); pn.plate.rotation.set(0, 0, 0); } v.door.visible = false; v.door.rotation.y = 0; }
      else { pn.g.removeFromParent(); pn.bay?.removeFromParent(); if (pn.plate.parent && pn.plate.parent !== pn.g) pn.plate.removeFromParent(); }
    }
    v.panels = [null, null, null];
    if (!dented.has(v)) return;
    dented.delete(v);
    v.model.root.traverse((o) => {
      const m = o as THREE.Mesh, d0 = m.userData?.dent0 as [Float32Array, Float32Array | null] | undefined;
      if (!d0) return;
      (m.geometry.getAttribute('position').array as Float32Array).set(d0[0]); m.geometry.getAttribute('position').needsUpdate = true;
      const n = m.geometry.getAttribute('normal'); if (n && d0[1]) { (n.array as Float32Array).set(d0[1]); n.needsUpdate = true; }
    });
  }
  const bumperM = new THREE.MeshStandardMaterial({ color: '#2a2a2e', roughness: 0.6 });
  function looseBumper(v: Veh, end: 1 | -1) {
    const W = v.model.width, L = v.model.length, side = Math.random() < 0.5 ? 1 : -1;
    const g = new THREE.Group();
    g.position.set(side * (W / 2 - 0.12), 0.42, end * (L / 2 + 0.05));
    const bar = new THREE.Mesh(new THREE.BoxGeometry(W * 0.9, 0.2, 0.16), v.paint ?? bumperM); bar.castShadow = true;
    bar.position.set(-side * W * 0.45, 0, 0); g.add(bar);
    g.userData.side = side;
    v.model.root.add(g);
    v.bumper = { g, end, a: 0.3, av: -2 };
    Sound.sfx('clang', 0.5, 0.75);
  }
  // ---------- hood, trunk lid and driver's door: sprung open on their hinges and rattling, then torn off into the street
  const bayM = new THREE.MeshStandardMaterial({ color: '#16171a', roughness: 0.8, metalness: 0.3 });
  const panelRay = new THREE.Raycaster();
  // the height of the body's top at a spot along it (local z), from above
  function bodyTop(v: Veh, lz: number) {
    const root = v.model.root, keep = [root.position.clone(), root.rotation.clone()];
    root.position.set(0, 0, 0); root.rotation.set(0, 0, 0); root.updateMatrixWorld(true);
    panelRay.set(new THREE.Vector3(0, 5, lz), new THREE.Vector3(0, -1, 0));
    const skip = new Set<THREE.Object3D>([...v.model.wheels, v.door]);
    const hits = panelRay.intersectObject(root, true).filter((h) => { for (let q: THREE.Object3D | null = h.object; q; q = q.parent) if (skip.has(q)) return false; return (h.object as THREE.Mesh).isMesh; });
    root.position.copy(keep[0] as THREE.Vector3); root.rotation.copy(keep[1] as THREE.Euler); root.updateMatrixWorld(true);
    return hits.length ? hits[0].point.y : 0.95;
  }
  function springPanel(v: Veh, end: 0 | 1 | 2) {
    const L = v.model.length, W = v.model.width;
    let pn: Panel;
    const part = end === 2 ? v.realDoor : end === 0 ? v.model.parts?.hood : v.model.parts?.trunk;
    const home = part?.parent ? { parent: part.parent, pos: part.position.clone(), rot: part.rotation.clone() } : undefined;
    if (end === 2) {
      // the driver's door: the one that swings open to get in, now hanging open
      v.door.visible = true;
      pn = { g: v.door, plate: v.realDoor ?? v.door.children[0], end, a: 0.5, av: 2, gone: false, home };
    } else if (part) {
      // the 2027 cars: the real hood or trunk lid swings on its own hinge (the bay under it is built in)
      pn = { g: part, plate: part, end, a: 0.35, av: 3, gone: false, home };
    } else {
      // a lid in the paint color, hinged at the windshield (hood) or the rear glass (trunk), with the dark bay under it
      const s = end === 0 ? 1 : -1, hinge = s * L * 0.2, tip = s * (L / 2 - 0.12), len = Math.abs(tip - hinge);
      const y = bodyTop(v, (hinge + tip) / 2);
      const g = new THREE.Group(); g.position.set(0, y + 0.02, hinge);
      const plate = new THREE.Mesh(new THREE.BoxGeometry(W * 0.84, 0.04, len), v.paint ?? bumperM); plate.position.set(0, 0, s * len / 2); plate.castShadow = true; g.add(plate);
      const bay = new THREE.Mesh(new THREE.BoxGeometry(W * 0.8, 0.03, len * 0.95), bayM); bay.position.set(0, y + 0.005, (hinge + tip) / 2);
      v.model.root.add(bay, g);
      pn = { g, plate, end, a: 0.35, av: 3, gone: false, bay };
    }
    (v.panels ??= [null, null, null])[end] = pn;
    Sound.sfx('clang', 0.45, 0.9);
  }
  function tearPanel(v: Veh, pn: Panel) {
    pn.gone = true;
    v.model.root.updateMatrixWorld(true);
    const m = pn.plate; scene.attach(m);
    const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw), sp = Math.abs(v.v), rx = Math.cos(v.yaw), rz = -Math.sin(v.yaw);
    const out = pn.end === 2 ? 3 : 0; // a door goes out to the side
    junk.push({ m, vx: fx * v.v * 0.7 + rx * out + (Math.random() - 0.5) * 2, vy: 3.5 + sp * 0.12, vz: fz * v.v * 0.7 + rz * out + (Math.random() - 0.5) * 2, w: (Math.random() - 0.5) * 10, t: 0 });
    while (junk.length > 8) { const j = junk.shift()!; scene.remove(j.m); }
    if (pn.end === 2) { v.door.rotation.y = 0; }
    Sound.sfx('clang', 0.8, 0.5); Sound.sfx('crash', 0.35, 1.3);
    if (mode === 'car' && cur === v) toast(pn.end === 0 ? 'THERE GOES THE HOOD' : pn.end === 1 ? 'LOST THE TRUNK LID' : 'THERE GOES THE DOOR', 'THE SUDS CAN PUT IT BACK ON', 1300);
  }
  function panelStep(dt: number) {
    for (const v of vehicles) if (v.realDoor && v.realDoor.parent === v.door.parent) v.realDoor.rotation.y = v.door.visible ? v.door.rotation.y : 0;
    for (const v of vehicles) for (const pn of v.panels ?? []) {
      if (!pn || pn.gone) continue;
      const moving = mode === 'car' && cur === v ? Math.abs(v.v) : 0;
      // flaps on its hinge: bumps shake it, braking throws it forward, speed pushes it back down (the wind)
      const rest = pn.end === 2 ? 0.55 : 0.3 - Math.min(0.2, moving * 0.008);
      pn.av += (-(pn.a - rest) * 30 - pn.av * 2.4 + (Math.random() - 0.5) * moving * 5 - (v.pv ?? 0) * 8) * dt;
      pn.a = Math.max(0.05, Math.min(pn.end === 2 ? 1.2 : 0.9, pn.a + pn.av * dt));
      if (pn.end === 2) { if (v.doorOpen <= 0 && !bust.on && !jack) { v.door.visible = true; v.door.rotation.y = -pn.a; } }
      else pn.g.rotation.x = (pn.end === 0 ? -1 : 1) * pn.a;
    }
  }
  const junk: { m: THREE.Object3D; vx: number; vy: number; vz: number; w: number; t: number }[] = [];
  function dropBumper(v: Veh) {
    const b = v.bumper; if (!b) return;
    v.bumper = null;
    const bar = b.g.children[0];
    v.model.root.updateMatrixWorld(true);
    scene.attach(bar); b.g.removeFromParent();
    const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw);
    junk.push({ m: bar, vx: fx * v.v * 0.6 + (Math.random() - 0.5) * 2, vy: 2.5, vz: fz * v.v * 0.6 + (Math.random() - 0.5) * 2, w: (Math.random() - 0.5) * 8, t: 0 });
    while (junk.length > 6) { const j = junk.shift()!; scene.remove(j.m); }
    Sound.sfx('clang', 0.7, 0.6);
    if (mode === 'car' && cur === v) toast('LOST A BUMPER', 'THE SUDS CAN PUT IT BACK ON', 1300);
  }
  function bumperStep(dt: number) {
    for (const v of vehicles) {
      const b = v.bumper; if (!b) continue;
      const moving = mode === 'car' && cur === v ? Math.abs(v.v) : 0;
      // hangs off one corner on springs: the road shakes it, braking and pulling away swing it
      b.av += (-(b.a - 0.32) * 26 - b.av * 2.2 + (Math.random() - 0.5) * moving * 4 - (v.pv ?? 0) * b.end * 9) * dt;
      b.a = Math.max(0.04, Math.min(0.95, b.a + b.av * dt));
      b.g.rotation.z = (b.g.userData.side as number) * b.a;
    }
    for (let i = junk.length - 1; i >= 0; i--) {
      const j = junk[i]; j.t += dt;
      if (j.m.position.y > 0.1 || j.vy > 0) {
        j.vy -= 18 * dt; j.m.position.x += j.vx * dt; j.m.position.y += j.vy * dt; j.m.position.z += j.vz * dt; j.m.rotation.y += j.w * dt; j.m.rotation.z += j.w * 0.4 * dt;
        if (j.m.position.y <= 0.1) { j.m.position.y = 0.1; j.vy = Math.abs(j.vy) > 3 ? -j.vy * 0.25 : 0; j.vx *= 0.5; j.vz *= 0.5; j.w *= 0.4; j.m.rotation.z = 0; j.m.rotation.x = 0; }
      } else { j.vx *= Math.exp(-dt * 4); j.vz *= Math.exp(-dt * 4); j.m.position.x += j.vx * dt; j.m.position.z += j.vz * dt; }
      // a part flying into traffic knocks over whoever it hits
      if (Math.hypot(j.vx, j.vz) > 4 && j.m.position.y < 1.6) for (const p of traffic.peds) if (p.down <= 0 && p.rig.root.visible && Math.abs(p.x - j.m.position.x) < 0.7 && Math.abs(p.z - j.m.position.z) < 0.7) { traffic.knock(p, j.m.position.x - j.vx, j.m.position.z - j.vz, 'car'); knockOut(p); react(p.x, p.z, p, SLAP_REACT); j.vx *= 0.5; j.vz *= 0.5; }
      if (j.t > 25) { scene.remove(j.m); junk.splice(i, 1); }
    }
  }
  // a parked ride shoved by a crash: it slides and turns, scrubbing to a stop, and it can't go through walls
  const slides = new Map<Veh, { vx: number; vz: number; w: number }>();
  function shoveParked(v: Veh, dvx: number, dvz: number, w: number) {
    const s = slides.get(v) ?? { vx: 0, vz: 0, w: 0 };
    s.vx += dvx; s.vz += dvz; s.w += w; slides.set(v, s);
  }
  function slideStep(dt: number) {
    for (const [v, s] of slides) {
      if (mode === 'car' && cur === v) { slides.delete(v); continue; }
      v.x += s.vx * dt; v.z += s.vz * dt; v.yaw -= s.w * dt;
      const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw), half = v.model.length / 2 - 0.95;
      for (const a of [half, -half]) {
        const p = { x: v.x + fx * a, z: v.z + fz * a }, ox = p.x, oz = p.z;
        const r = C.resolve(p, isTwo(v.model.style.kind) ? 0.5 : 1.05, v.y + liftOf(v.model.root, v.x, v.z));
        if (r.hit) { v.x += p.x - ox; v.z += p.z - oz; const vn = s.vx * r.nx + s.vz * r.nz; if (vn < 0) { s.vx -= 1.3 * vn * r.nx; s.vz -= 1.3 * vn * r.nz; } }
      }
      const k = Math.exp(-dt * 2.4); s.vx *= k; s.vz *= k; s.w *= Math.exp(-dt * 2.8);
      if (Math.hypot(s.vx, s.vz) < 0.15 && Math.abs(s.w) < 0.05) slides.delete(v);
    }
  }
  // a car in traffic knocked by Mane's ride: it slides and spins off its lane, sits a moment, then rejoins
  function knockCar(c: Car, dvx: number, dvz: number, w: number) {
    const k = c.kick ?? { vx: 0, vz: 0, w: 0, t: 0 };
    k.vx += dvx; k.vz += dvz; k.w += w; k.t = 1.2; c.kick = k;
    c.speed = 0; c.hold = Math.max(c.hold, 2.5);
  }
  // the body leans on its springs but the tires stay on the road
  function plantWheels(v: Veh, rest = false) {
    const kind = v.model.style.kind;
    if (isTwo(kind) || isBoat(kind)) return;
    const pb = rest ? 0 : (v.model.root.userData.pBody as number | undefined) ?? 0, sr = rest ? 0 : Math.sin(v.roll), sp = Math.sin(pb);
    v.model.wheels.forEach((w, i) => {
      const flatK = i === v.flat ? 0.72 : 1;
      const by = (w.userData.by as number | undefined) ?? (w.userData.by = w.position.y / flatK);
      w.position.y = by * flatK - w.position.x * sr + w.position.z * sp - (v.hy ? (w.position.z > 0 ? v.hy.f : v.hy.r) : 0); // (the hydraulics lift the body, not the wheels)
    });
  }

  // ---------- car damage: dents and duller paint, smoke from the hood, flats, and an engine that finally quits
  // quiet: a car Mane isn't in (no toasts for it)
  function damage(v: Veh, n: number, quiet = false) {
    if (v.dead || v.model.root.userData.selfDriven) return; // NINO's cart (activation.ts) shrugs it off
    const was = v.dmg;
    v.dmg = Math.min(100, v.dmg + n);
    if (v.paint) { v.paint.color.copy(v.paintBase).lerp(new THREE.Color('#5a5650'), v.dmg / 260); v.paint.roughness = 0.3 + v.dmg / 200; }
    if (was < 40 && v.dmg >= 40 && !quiet) toast('SHE\'S SMOKING', 'GET IT FIXED AT A MANE ST SUDS, OR GRAB ANOTHER RIDE', 1600);
    if (v.dmg >= 100) {
      v.dead = true; v.v *= 0.5;
      if (quiet) { if (!burnt.has(v)) cook.set(v, 1.8 + Math.random() * 2.2); return; }
      Sound.sfx('crash', 0.6, 0.7); Sound.engine(false);
      // a wrecked engine cooks for a few seconds, pouring black smoke, then the radiator blows
      if (!burnt.has(v)) { cook.set(v, 5); toast('SHE\'S GONNA BLOW!', 'THE RADIATOR IS ABOUT TO GO. GET OUT AND BACK UP!', 2600); }
      else toast('ENGINE\'S DONE', v.home ? 'UNCLE T WILL HAVE BIG BLUE TOWED BACK TO THE PIT. GRAB ANOTHER RIDE.' : 'THIS ONE ISN\'T GOING ANYWHERE. GRAB ANOTHER RIDE.', 2600);
    }
  }
  function flatTire(v: Veh, i: number, quiet = false) {
    const k = i >= 0 ? Math.min(i, v.model.wheels.length - 1) : Math.floor(Math.random() * v.model.wheels.length);
    v.flat = k;
    const wh = v.model.wheels[k]; wh.scale.set(1, 0.72, 0.72); wh.position.y *= 0.72;
    Sound.sfx('burst', 0.5); if (!quiet) toast('FLAT TIRE!', 'IT PULLS TO ONE SIDE. A MANE ST SUDS DELUXE FIXES IT.', 1600);
  }
  // the blowout: a flash, a big steam and smoke burst, the car hops and comes down charred. Nobody gets hurt worse than a soaking
  const cook = new Map<Veh, number>(), burnt = new Set<Veh>();
  const flashMat = new THREE.SpriteMaterial({ map: puffTex, color: '#ffb050', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const boomFlash = new THREE.Sprite(flashMat); boomFlash.visible = false; scene.add(boomFlash);
  const blast = Array.from({ length: lowSpec ? 10 : 20 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, transparent: true, depthWrite: false })); s.visible = false; scene.add(s); return { s, t: 1, vx: 0, vy: 0, vz: 0 }; });
  let flashT = 0, hop: { v: Veh; t: number } | null = null;
  function blow(v: Veh) {
    cook.delete(v); burnt.add(v);
    Sound.sfx('crash', 1, 0.5); Sound.sfx('burst', 0.9, 0.55); Sound.sfx('splash', 0.6, 0.6);
    boomFlash.position.set(v.x, 1.6, v.z); boomFlash.visible = true; flashT = 0;
    blast.forEach((p, i) => {
      const a = (i / blast.length) * Math.PI * 2, sp = 2.5 + Math.random() * 3;
      p.s.position.set(v.x, 1 + Math.random(), v.z); p.t = 0; p.vx = Math.cos(a) * sp; p.vz = Math.sin(a) * sp; p.vy = 2 + Math.random() * 4; p.s.visible = true;
      (p.s.material as THREE.SpriteMaterial).color.set(i % 3 === 0 ? '#f4f0ea' : i % 3 === 1 ? '#9a928a' : '#3a3530');
    });
    if (v.paint) { v.paint.color.set('#2a2724'); v.paint.roughness = 0.95; }
    hop = { v, t: 0 };
    // the cars parked next to it catch: right up against it they start pouring smoke and go a few seconds later,
    // a little farther off they just get scorched and start smoking (and the next one can set off the next)
    for (const o of vehicles) {
      if (o === v || burnt.has(o) || cook.has(o) || !o.model.root.visible) continue;
      const od = Math.hypot(o.x - v.x, o.z - v.z);
      if (od > 9) continue;
      const mine = mode === 'car' && cur === o;
      damage(o, od < 5.5 ? 100 : 45 + (9 - od) * 6, !mine);
    }
    const d = Math.hypot(v.x - P.x, v.z - P.z);
    shake = Math.max(shake, Math.max(0.3, 1 - d / 40));
    if (mode === 'car' && cur === v) { exitCar(); hurt(30); toast('BLOWN OUT!', 'MANE GOT TOSSED CLEAR. DUSTED OFF, A LITTLE SINGED, STILL THIRSTY', 2800); }
    else if (d < 7) { hurt(12); toast('TOO CLOSE!', 'THAT RADIATOR SPRAYED HOT STEAM EVERYWHERE', 1800); }
    else toast('KABOOSH!', v.home ? 'BIG BLUE BLEW ITS RADIATOR. UNCLE T IS GONNA HEAR ABOUT THIS.' : 'THAT RIDE IS A WRECK NOW', 2000);
  }
  function blastStep(dt: number) {
    for (const [v, t] of cook) {
      if (!v.dead) { cook.delete(v); continue; }
      const n = t - dt; cook.set(v, n);
      if (n <= 0) blow(v);
    }
    if (boomFlash.visible) { flashT += dt; const k = flashT / 0.5; if (k >= 1) boomFlash.visible = false; else { boomFlash.scale.setScalar(4 + k * 14); flashMat.opacity = 1 - k; } }
    for (const p of blast) {
      if (!p.s.visible) continue;
      p.t += dt * 0.45;
      if (p.t >= 1) { p.s.visible = false; continue; }
      p.s.position.x += p.vx * dt; p.s.position.z += p.vz * dt; p.s.position.y += p.vy * dt;
      p.vx *= 1 - dt * 1.5; p.vz *= 1 - dt * 1.5; p.vy = Math.max(0.8, p.vy - dt * 3);
      p.s.scale.setScalar(1.5 + p.t * 6);
      (p.s.material as THREE.SpriteMaterial).opacity = 0.85 * (1 - p.t);
    }
    if (hop) { hop.t += dt; const y = Math.max(0, Math.sin(Math.min(1, hop.t / 0.7) * Math.PI) * 1.4); hop.v.model.root.userData.hopY = y; if (hop.t >= 0.7) { hop.v.model.root.userData.hopY = 0; hop = null; } }
  }
  function repair(v: Veh) {
    burnt.delete(v); cook.delete(v);
    v.dmg = 0; v.dead = false; undent(v);
    if (v.paint) { v.paint.color.copy(v.paintBase); v.paint.roughness = 0.3; }
    if (v.flat >= 0) { const wh = v.model.wheels[v.flat]; wh.position.y /= 0.72; wh.scale.set(1, 1, 1); v.flat = -1; }
  }
  // smoke from damaged hoods
  const puffMat = new THREE.SpriteMaterial({ map: puffTex, color: '#cfcac4', transparent: true, opacity: 0.5, depthWrite: false });
  const puffs = Array.from({ length: lowSpec ? 16 : 32 }, () => { const s = new THREE.Sprite(puffMat.clone()); s.visible = false; scene.add(s); return { s, t: 1, vx: 0, vz: 0 }; });
  let puffI = 0;
  // tire smoke off the back wheels in a slide
  const tirePuffs = Array.from({ length: lowSpec ? 12 : 26 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color: '#e8e6e2', transparent: true, opacity: 0, depthWrite: false })); s.visible = false; scene.add(s); return { s, t: 1, vx: 0, vz: 0 }; });
  let tireI = 0, tireT = 0;
  // a scuff of dust at Mane's feet: a skid, a hard landing, a board touching down
  const dust = Array.from({ length: lowSpec ? 6 : 10 }, () => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: puffTex, color: '#d9d2c4', transparent: true, opacity: 0, depthWrite: false })); s.visible = false; scene.add(s); return { s, t: 1, vx: 0, vz: 0, k: 0 }; });
  let dustI = 0;
  function footDust(x: number, z: number, k: number, n = 3) {
    for (let i = 0; i < n; i++) {
      const d = dust[dustI++ % dust.length], a = Math.random() * Math.PI * 2, sp = 0.8 + Math.random() * 1.2 * k;
      d.s.position.set(x + Math.cos(a) * 0.2, P.y + 0.12, z + Math.sin(a) * 0.2); d.vx = Math.cos(a) * sp; d.vz = Math.sin(a) * sp; d.t = 0; d.k = k; d.s.visible = true;
    }
  }
  function dustStep(dt: number) {
    for (const d of dust) {
      if (!d.s.visible) continue;
      d.t += dt * 1.8;
      if (d.t >= 1) { d.s.visible = false; continue; }
      d.s.position.x += d.vx * dt; d.s.position.z += d.vz * dt; d.s.position.y += dt * 0.5;
      d.s.scale.setScalar(0.35 + d.t * 1.3);
      (d.s.material as THREE.SpriteMaterial).opacity = 0.5 * Math.min(1, d.k) * (1 - d.t);
    }
  }
  // touching down on foot: the harder the fall, the bigger the squash and the louder the land; a big drop puts
  // him into a stumble for a moment (slow, arms out) and dips the camera
  function footLand(impact: number) {
    if (impact < 2) return;
    sqV -= Math.min(4.5, impact * 0.42);
    if (impact > 4) Sound.sfx('land', Math.min(0.6, 0.12 + impact * 0.03), impact > 11 ? 0.8 : 1);
    if (impact > 6.5) footDust(P.x, P.z, Math.min(1, impact / 14), impact > 11 ? 5 : 3);
    if (impact > 11.5) {
      stumbleT = Math.min(0.6, 0.28 + (impact - 11.5) * 0.04); P.vx *= 0.4; P.vz *= 0.4;
      camKick.y -= Math.min(0.35, 0.1 + (impact - 11.5) * 0.03); shake = Math.max(shake, 0.12);
    } else if (impact > 7) camKick.y -= 0.05;
  }
  const BUMPED = ['WATCH IT!', 'EXCUSE YOU!', 'HEY! SIDEWALK\'S BIG ENOUGH!', 'MANE! SLOW DOWN!', 'WHOA THERE!', 'WHERE\'S THE FIRE?'];
  let bumpSaid = 0;
  function tireSmoke(v: Veh, k: number, dt: number) {
    tireT -= dt;
    if (k > 0.2 && tireT <= 0 && !isTwo(v.model.style.kind)) {
      tireT = lowSpec ? 0.09 : 0.05;
      const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw), back = -v.model.length / 2 + 0.8, sd = v.model.width / 2 - 0.2;
      for (const side of [-1, 1]) {
        const p = tirePuffs[tireI++ % tirePuffs.length];
        p.s.position.set(v.x + fx * back + fz * sd * side, 0.35, v.z + fz * back - fx * sd * side);
        p.t = 0; p.vx = (Math.random() - 0.5) * 1.2 - fx * v.v * 0.15; p.vz = (Math.random() - 0.5) * 1.2 - fz * v.v * 0.15; p.s.visible = true;
        p.s.userData.k = Math.min(1, k);
      }
    }
    for (const p of tirePuffs) {
      if (!p.s.visible) continue;
      p.t += dt * 0.8;
      if (p.t >= 1) { p.s.visible = false; continue; }
      p.s.position.x += p.vx * dt; p.s.position.z += p.vz * dt; p.s.position.y += dt * 0.7;
      p.s.scale.setScalar(0.8 + p.t * 3.2);
      (p.s.material as THREE.SpriteMaterial).opacity = 0.55 * (p.s.userData.k as number) * (1 - p.t);
    }
  }
  function smokeStep(dt: number) {
    blastStep(dt);
    for (const v of vehicles) {
      if (v.dmg < 20 || Math.hypot(v.x - P.x, v.z - P.z) > 90) continue;
      v.smokeT -= dt;
      if (v.smokeT > 0) continue;
      // a thin wisp once it's been knocked around, white smoke when it's hurt, black when it's nearly done
      v.smokeT = cook.has(v) ? 0.04 : v.dmg >= 70 ? 0.08 : v.dmg >= 40 ? 0.2 : 0.55;
      const p = puffs[puffI++ % puffs.length];
      const f = v.model.length / 2 - 0.7;
      p.s.position.set(v.x + Math.sin(v.yaw) * f, v.y + 1.1, v.z + Math.cos(v.yaw) * f);
      (p.s.material as THREE.SpriteMaterial).color.set(v.dmg >= 70 ? '#4a4540' : '#e4e0da');
      p.t = 0; p.vx = (Math.random() - 0.5) * 0.6; p.vz = (Math.random() - 0.5) * 0.6; p.s.visible = true;
    }
    for (const p of puffs) {
      if (!p.s.visible) continue;
      p.t += dt * 0.9;
      if (p.t >= 1) { p.s.visible = false; continue; }
      p.s.position.x += p.vx * dt; p.s.position.z += p.vz * dt; p.s.position.y += dt * 1.8;
      p.s.scale.setScalar(0.6 + p.t * 2.4);
      (p.s.material as THREE.SpriteMaterial).opacity = 0.7 * (1 - p.t);
    }
    // Big Blue gets towed home once you're well away from it
    if (blue.dead && (mode !== 'car' || cur !== blue) && Math.hypot(blue.x - P.x, blue.z - P.z) > 120) {
      repair(blue); blue.x = world.carSpawn.x; blue.z = world.carSpawn.z; blue.yaw = world.carSpawn.yaw; blue.v = 0; blue.lat = 0;
      toast('BIG BLUE IS BACK AT THE PIT', 'UNCLE T HAD IT TOWED AND FIXED. HE IS NOT HAPPY.', 2400);
    }
    // the car health bar
    if (mode === 'car') { ($('carHp').firstElementChild as HTMLElement).style.width = (100 - cur.dmg) + '%'; }
  }
  function doorPos(v: Veh) {
    const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw), f = (v.model.root.userData.doorZ as number | undefined) ?? 0.3, sd = Math.max(1.5, v.model.width / 2 + 0.2);
    return { x: v.x + fz * sd + fx * f, z: v.z - fx * sd + fz * f };
  }
  function enterCar(v: Veh) {
    hyOf(v);
    cur = v; mode = 'car'; mane.root.visible = false; v.v = 0; v.lat = 0; v.doorT = 1.3; v.doorOpen = 0; v.door.visible = false;
    guns.forEach((g) => (g.visible = false)); pack.visible = false; charge = 0; jet = 0;
    $('speedo').style.display = 'block';
    Sound.sfx('select', 0.4);
    void Sound.music('');
    radio.enter();
    camYaw = v.yaw + Math.PI;
    if (isTwo(v.model.style.kind) || isBoat(v.model.style.kind)) v.doorT = 0;
    const spec = specOf(v.model.style);
    const nm = v.model.style.name ?? FAMILY_NAMES[v.model.style.kind], fam = spec ? CAT_NAMES[spec.cat] : FAMILY_NAMES[v.model.style.kind], tip = spec ? spec.tip : RIDE_TIPS[v.model.style.kind] ?? '';
    // the RIDES list: every roster slot you've driven
    const rid = spec?.id ?? (v.cannon ? 'engine-9' : '');
    if (rid && spec?.ride !== false && !save.driven.includes(rid)) { save.driven.push(rid); writeSave(save); if (!v.cannon) setTimeout(() => toast('NEW RIDE', `${nm} · ${save.driven.length}/${COLLECTIBLE.length} ON THE RIDES LIST`, 1800), 2100); }
    if (!v.home && v.name === 'PARKED') toast(isTwo(v.model.style.kind) ? 'KEY WAS IN IT' : 'KEYS WERE IN THE VISOR', `${nm} · ${fam} · ${tip}. THE OWNER WAVED FROM THE PORCH. BRING IT BACK!`, 2600);
    else if (!v.home && !v.cannon && !v.model.root.userData.selfDriven) toast(nm, `${fam} · ${tip}`, 2000);
    if (v.model.style.id === 'turnkey-afterhours' && !v.model.root.userData.found && (v.model.root.userData.found = true)) setTimeout(() => { toast('WHY IS THE TRUNK FULL OF WATER?', 'THREE CASES OF MEMPHYS WATER BACK THERE. SOMEBODY WAS HYDRATING FOR THE WHOLE BLOCK. +25 HYDRATION', 3200); hyd = Math.min(100, hyd + 25); }, 2300);
    const hint = ACT_HINT[spec?.id ?? ''] ?? (jobs.hint(v) || undefined); if (hint && v !== rc.car) setTimeout(() => { if (mode === 'car' && cur === v) toast(nm, hint, 2600); }, 2400);
    if (v === bus && !loop.on) setTimeout(() => { if (mode === 'car' && cur === bus && !loop.on) startLoop(); }, 2200);
  }
  function exitCar() {
    const v = cur;
    if (rc.car && v === rc.car) { endRC('BACK IN THE VAN', 'THE POCKET RUNNER IS PACKED AWAY'); return; }
    let d = doorPos(v);
    if (isBoat(v.model.style.kind)) {
      const out = riverBoat(v) ? riverExit(v.x, v.z) : pondExit(v.x, v.z);
      if (!out) { toast('NOT HERE', 'STEER TO THE DOCK OR THE SHORE TO GET OUT', 1400); return; }
      d = out;
    }
    else d = exitSpot(v, d);
    const vLift = liftOf(v.model.root, v.x, v.z);
    mode = 'foot'; mane.root.visible = true; P.x = d.x; P.z = d.z; P.yaw = v.yaw - Math.PI / 2; P.y = groundAt(d.x, d.z);
    // he steps out onto whatever the car was on: up on a bridge deck he's on the deck, not the river under it
    const vy = v.model.root.userData.standY as number | undefined;
    if (vy !== undefined) mane.root.userData.standY = vy;
    // and his body is there now too. Hidden in the car it stayed where he got in (down on the street), and the next
    // draw stood him on whatever was under THAT spot: the ground, so his first step out on the bridge was down
    // under the deck, often into the river
    mane.root.position.set(P.x, P.y, P.z);
    // at the car's height: up on a deck, what stands on the ground underneath (the ramp's walls, a building under the
    // bridge) is no wall to step away from (pushing him off it sent him over the side, down under the deck)
    C.resolve(P, 0.42, vLift);
    $('speedo').style.display = 'none';
    Sound.engine(false);
    radio.exit();
    void Sound.music('music_pitstop', 0.18);
    if (!v.tumble) v.roll = 0; // (left on its side or roof, it stays that way)
    v.yr = 0; v.rv = 0; v.pv = 0; v.drift = 0; v.model.root.userData.pBody = 0; plantWheels(v, true); Sound.squeal(0);
    v.v = 0; v.lat = 0; v.door.visible = false; v.doorOpen = 0; v.model.brake.emissiveIntensity = 0.6; v.model.brake.color.set('#8a1010');
    showWeapon();
  }
  // where Mane steps out: the driver's door if it's clear, else the other side, else out the back; never into a
  // wall, another car or somebody on the sidewalk
  function exitSpot(v: Veh, d: { x: number; z: number }) {
    const fx = Math.sin(v.yaw), fz = Math.cos(v.yaw), [hl, hw] = footprint(v.model), o = hw + 0.6, f = (v.model.root.userData.doorZ as number | undefined) ?? 0.3;
    const vLift = liftOf(v.model.root, v.x, v.z), vY = ((v.model.root.userData.standY as number | undefined) ?? 0) + v.y;
    // up on the I-40 bridge: only a spot between the parapets will do (a step out over the side is a long way down)
    const deck = REAL && vLift > 1.5 && bridgeOpen(v.x, v.z);
    const level = (o2: THREE.Object3D, y = 0) => Math.abs(((o2.userData.standY as number | undefined) ?? 0) + y - vY) < 2.5;
    const tries = [{ x: v.x + fz * o + fx * f, z: v.z - fx * o + fz * f }, { x: v.x - fz * o + fx * f, z: v.z + fx * o + fz * f }, { x: v.x - fx * (hl + 0.7), z: v.z - fz * (hl + 0.7) }, { x: v.x + fx * (hl + 0.7), z: v.z + fz * (hl + 0.7) }];
    const clear = (p: { x: number; z: number }) => {
      if (C.resolve({ x: p.x, z: p.z }, 0.42, vLift, true).hit) return false;
      if (deck && !onDeck(p.x, p.z)) return false;
      const near = (x: number, z: number, yaw: number, m: CarModel) => { const [a, b] = footprint(m), dx = p.x - x, dz = p.z - z, f = Math.sin(yaw), g = Math.cos(yaw); return Math.abs(dx * f + dz * g) < a + 0.42 && Math.abs(dx * g - dz * f) < b + 0.42; };
      if (vehicles.some((w) => w !== v && w.model.root.visible && level(w.model.root, w.y) && near(w.x, w.z, w.yaw, w.model))) return false;
      if (traffic.cars.some((c) => level(c.model.root) && near(c.x, c.z, c.yaw, c.model))) return false;
      if (deck && world.bridgeTraffic?.near(p.x, p.z, vY, 0.5)) return false;
      return true;
    };
    // nothing clear: on the bridge, whichever side is still on the deck (traffic or no); anywhere else, the door
    const ok = tries.find(clear) ?? (deck ? tries.find((p) => onDeck(p.x, p.z)) : undefined) ?? d;
    // shoo anybody standing right there
    for (const q of traffic.peds) { const dx = q.x - ok.x, dz = q.z - ok.z, dd = Math.hypot(dx, dz); if (dd < 0.8 && q.hop <= 0 && q.down <= 0) { const k = (0.8 - dd) / (dd || 1); q.x += (dd ? dx : 1) * k; q.z += (dd ? dz : 0) * k; } }
    return ok;
  }
  function pushOut(p: { x: number; z: number }, cx: number, cz: number, yaw: number, r: number, m?: CarModel) {
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    const dx = p.x - cx, dz = p.z - cz;
    const lf = dx * fx + dz * fz, ls = dx * fz - dz * fx;
    const [L, W] = m ? footprint(m) : [2.5, 1];
    const hl = L + r, hw = W + r;
    if (Math.abs(lf) < hl && Math.abs(ls) < hw) {
      const pf = hl - Math.abs(lf), ps = hw - Math.abs(ls);
      if (pf < ps) { p.x += fx * pf * Math.sign(lf || 1); p.z += fz * pf * Math.sign(lf || 1); }
      else { p.x += fz * ps * Math.sign(ls || 1); p.z += -fx * ps * Math.sign(ls || 1); }
    }
  }

  // ---------- camera: behind Mane, the car or the board; swings around behind you when you move
  const camLook = new THREE.Vector3(), camT = new THREE.Vector3();
  let aimSide = 0; // aim mode's extra step over the shoulder
  function camera_(dt: number) {
    const a = actorPos();
    const car = mode === 'car' ? cur : null;
    // aiming in (the Storm Rifle, the Bluff Cannon's scope): the camera tucks in over Mane's right shoulder and zooms
    scope += ((mode === 'foot' ? scopeWant : 0) - scope) * Math.min(1, dt * 8);
    // speed: the camera eases back and the view widens as the car winds up
    camSpeed += ((car ? Math.min(1, Math.abs(car.v) / 32) : 0) - camSpeed) * Math.min(1, dt * 2);
    // a big jump: the camera drops low and swings off to the side to watch it fly
    const bigAir = !!car && car.air && !flying.has(car) && car.airT > 0.12 && (car.y > 1.8 || car.vy > 6 || car.airT > 0.55);
    if (bigAir && jumpK < 0.02) jumpSide = Math.random() < 0.5 ? -1 : 1;
    jumpK += ((bigAir ? 1 : 0) - jumpK) * Math.min(1, dt * (bigAir ? 2.6 : 3.2));
    const fovWant = (baseFov + Math.pow(camSpeed, 1.4) * 13 + jumpK * 6) * (1 - scope * 0.62);
    camFov += (fovWant - camFov) * Math.min(1, dt * (scope > 0.01 ? 12 : 3));
    if (Math.abs(camera.fov - camFov) > 0.05) { camera.fov = camFov; camera.updateProjectionMatrix(); }
    $('xhair').style.display = scope > 0.25 ? 'block' : 'none';
    aimSide += ((aimMode ? 0.4 : 0) - aimSide) * Math.min(1, dt * 8);
    const sh = (scope * 0.75 + aimSide) * shoulder, aimA = aimSide / 0.4;
    const tx = a.x + Math.cos(camYaw) * sh, tz = a.z - Math.sin(camYaw) * sh;
    const rcCam = !!car && car === rc.car;
    const ty = rcCam ? 0.4 : car ? (car.model.length > 9 ? 3 : 1.4) + car.y * (flying.has(car) ? 1 : 0.8) : 1.1 + P.y * (mode === 'board' ? 0.8 : 0.6) + scope * 0.35;
    const dist = (rcCam ? 3.2 : car ? 7.5 + car.model.length * 0.3 + Math.max(0, car.model.length - 8) * 0.6 + camSpeed * 3.4 : mode === 'board' ? 6.2 : 5.5) * (1 - scope * 0.6) * (1 + aimA * 0.45) * CAM_VIEWS[camView].d * (1 + jumpK * 0.2);
    // spinning a car in the air: the camera stays on the line it's flying, not on the way the body faces
    const flyLine = !!car && car.air && !flying.has(car) && Math.hypot(car.v, car.lat) > 2;
    const yaw = flyLine ? Math.atan2(Math.sin(car!.yaw) * car!.v + Math.cos(car!.yaw) * car!.lat, Math.cos(car!.yaw) * car!.v - Math.sin(car!.yaw) * car!.lat) : car ? car.yaw : mode === 'board' ? sk.yaw : P.yaw;
    const vel = flyLine ? Math.hypot(car!.v, car!.lat) : car ? car.v : mode === 'board' ? sk.v : 1;
    const behind = car && driveLook ? yaw + Math.PI + driveLook * Math.PI * 0.5 * -1 + driveLook * 0.25 : vel < -1 ? yaw : yaw + Math.PI;
    const moving = car ? Math.abs(car.v) > 1 || driveLook !== 0 : mode === 'board' ? Math.abs(sk.v) > 1 && !sk.air : Math.hypot(Input.x, Input.y) > 0.1 && Input.y > -0.3 && aimT <= 0;
    // auto-recenter: once you've let go of the camera for a moment it eases back around behind you
    const rcK = Input.dragging ? 0 : Math.max(0, Math.min(1, (camIdle - 0.7) / 0.9));
    if (moving && rcK > 0) {
      let d = behind - camYaw; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
      camYaw += d * Math.min(1, dt * rcK * (car ? (driveLook ? 6 : 2.6) : mode === 'board' ? 2.4 : 1.2));
      if (car) camPitch += (0.28 - camPitch) * Math.min(1, dt * rcK * 1.2);
    }
    const pitch0 = (car && !Input.dragging ? Math.max(camPitch, 0.2) : camPitch) * (1 - scope * 0.75) - camSpeed * 0.04;
    // R3 held: look behind (the camera swings to the front and looks back)
    const cy = camYaw + (Input.isDown('behind') && !aimMode ? Math.PI : 0) + jumpSide * 0.75 * jumpK;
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
    camKick.multiplyScalar(Math.exp(-dt * 7));
    camera.position.add(camKick);
    const tr = Math.pow(shake, 1.5), tt = performance.now() / 1000;
    if (tr > 0.001) camera.position.add(camT.set((Math.sin(tt * 47) + Math.sin(tt * 31 + 1.7)) * 0.32 * tr, (Math.sin(tt * 41 + 0.6) + Math.sin(tt * 27 + 2.3)) * 0.28 * tr, (Math.sin(tt * 37 + 3.1)) * 0.2 * tr));
    // the camera looks a touch ahead of a moving car
    const lead = car ? Math.max(-1, Math.min(3, car.v * 0.08)) : 0;
    camT.set(tx + Math.sin(yaw) * lead, lookY, tz + Math.cos(yaw) * lead);
    if (camLook.lengthSq() === 0 || camLook.distanceTo(camT) > 15) camLook.copy(camT); else camLook.lerp(camT, Math.min(1, dt * 14));
    // aimed in, the camera looks out down the line of fire instead of at Mane (dragging up or down still tilts it)
    if (scope > 0.01) {
      const far = 40, ay = ty + 0.6 + (0.28 - camPitch + climb) * 40;
      // (aim mode only goes part way in, so Mane stays in the lower part of the frame, off to the side)
      const sk = aimMode && scopeWant < 0.55 ? scope * scope : scope;
      camera.lookAt(tx + (-Math.sin(camYaw) * far) * sk, ty + 0.6 - aimA * 0.45 + (ay - ty - 0.6) * sk, tz + (-Math.cos(camYaw) * far) * sk);
    } else camera.lookAt(camLook);
    if (tr > 0.05) camera.rotateZ(Math.sin(tt * 23 + 0.9) * tr * 0.035);
    // the cinematic camera (cinema.ts) takes over while driving; the normal one keeps following underneath it
    if (car && cine.cam.on && !rcCam && !flying.has(car) && !Input.isDown('behind')) cine.cam.drive(camera, subj(car), dt, baseFov);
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
    for (const v of vehicles) {
      const r = v.model.root;
      if (v === cur || v === trolley || v.sirenOn || isTwo(v.model.style.kind) || isBoat(v.model.style.kind) || (v.name !== 'PARKED' && v.model.style.id !== 'turnkey-afterhours')) { if (r.userData.lodOn) carLod(r, false); continue; }
      const d2 = (v.x - cx) ** 2 + (v.z - cz) ** 2, on = !!r.userData.lodOn;
      const far = on ? d2 > (LOD_FAR - 4) ** 2 : d2 > LOD_FAR ** 2;
      if (far !== on) carLod(r, far);
    }
  }
  function render(now: number, replaying = false) {
    lodStep();
    // ?dev: a fixed camera around Mane (yaw from his facing, distance, height, look-at height)
    if (replaying) { /* the replay put the camera where it wants it */ }
    else if (shopOpen) shopCam();
    else if (modOpen) modCam();
    else if (devCam) { const [yo, d, h, ly] = devCam, a2 = P.yaw + yo; camera.position.set(P.x + Math.sin(a2) * d, P.y + h, P.z + Math.cos(a2) * d); camera.lookAt(P.x, P.y + ly, P.z); }
    const a = actorPos();
    // the sun's shadow box follows the action (snapped to texels so shadows don't shimmer)
    const snap = (S * 2) / sun.shadow.mapSize.x;
    const sx = Math.round(a.x / snap) * snap, sz = Math.round(a.z / snap) * snap;
    updatePeople(peopleDt, camera.position, lowSpec ? 60 : 90);
    gfx.update(now, a);
    // the real ground: everything that moves (and the camera) sits on it just for this draw; the sun's box rides along
    const ay = liftFrame(scene, camera, mode === 'car' ? cur.model.root : mane.root, liftSkip);
    sun.position.set(sx + lightDir.x * 200, ay + lightDir.y * 200, sz + lightDir.z * 200);
    show?.group.position.copy(camera.position);
    show?.group.scale.setScalar(Math.max(1, (camera.far * 0.9) / (FOG + 20)));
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
    const look = camYaw + Math.PI;
    mapG.rotate(look - Math.PI);
    mapG.scale(k, k);
    mapG.drawImage(world.minimap, -(tx - BOUNDS.x0) * MAP_SCALE, -(tz - BOUNDS.z0) * MAP_SCALE);
    const dot = (x: number, z: number, c: string, r = 3) => { mapG.fillStyle = c; mapG.beginPath(); mapG.arc((x - tx) * MAP_SCALE, (z - tz) * MAP_SCALE, r, 0, Math.PI * 2); mapG.fill(); };
    dot(world.pitCounter.x, world.pitCounter.z, '#d43a3a', 3.5);
    if (!REAL) dot(JAM_SPOT.x, JAM_SPOT.z, '#b07cff', 3.5);
    for (const k of parks.icons()) dot(k.x, k.z, k.done ? '#f5c542' : '#b07cff', 3.5);
    for (const k of picks) if (k.kind === 'stand') dot(k.x, k.z, '#5ce1ff', 3); else if (k.kind === 'blaster' && !carried.includes(k.b!)) dot(k.x, k.z, '#ffffff', 2.2);
    if (mode !== 'car' || cur !== blue) dot(blue.x, blue.z, '#5ca0ff', 3);
    for (const w of washes) dot(w.x, w.z, '#3a7ae0', 3);
    for (const w of wworks) dot(w.x, w.z, '#1c8fa8', 3.4);
    if (save.scanner) { const fl = Math.floor(performance.now() / 400) % 2 === 0; for (const s of stashes) if (!save.stash!.includes(s.id) && Math.hypot(tx - s.x, tz - s.z) < SCANNER_R) dot(s.x, s.z, fl ? '#3ae0a0' : '#1a6a50', 2.6); }
    for (const h of homes) if (save.owned.includes(h.id)) dot(h.door.x, h.door.z, '#3ae07a', 3.2);
    { const fl = Math.floor(performance.now() / 160) % 2 === 0; for (const u of heat.units) dot(u.x, u.z, fl ? '#ff2a2a' : '#2a6aff', 3.2); }
    for (const gt of gateFound()) { dot(gt.x, gt.z, '#1a6aff', 4.6); dot(gt.x, gt.z, '#7fe6ff', 3.2); }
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
    if (waypoint) edge(waypoint.x, waypoint.z, '#fff1a8');
    // with the cops on you, the nearest Splashgate shows on the rim: run for it
    const gf = heat.level > 0 ? gateFound() : [];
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
    const face = mode === 'car' ? cur.yaw : mode === 'board' ? sk.yaw : P.yaw;
    mapG.save(); mapG.translate(W / 2, H / 2); mapG.rotate(look - face);
    mapG.fillStyle = '#fff1a8'; mapG.strokeStyle = '#000'; mapG.lineWidth = 1.5;
    mapG.beginPath(); mapG.moveTo(0, -7); mapG.lineTo(5, 5); mapG.lineTo(0, 2); mapG.lineTo(-5, 5); mapG.closePath(); mapG.fill(); mapG.stroke();
    mapG.restore();
  }

  showWeapon();
  requestAnimationFrame((t) => { last = t; frame(t); });
  // a hook for testing
  (window as unknown as { __mound: unknown }).__mound = {
    P, get car() { return cur; }, heli, skyH: SKY_H, run, jam, parks, get explore() { return explore; }, sk, vehicles, traffic, ammo, picks, save, get carried() { return carried; }, get wpn() { return wpn; }, get hyd() { return hyd; }, set hyd(v: number) { hyd = v; }, get wheelOpen() { return wheelOpen; }, get mode() { return mode; },
    give: (b: number) => { if (!carried.includes(b)) carried.push(b); ammo[b] = BLASTERS[b].max; equip(b, false); },
    gear: { shops: wworks.map((w) => ({ id: w.id, x: Math.round(w.x), z: Math.round(w.z), fx: w.fx, fz: w.fz, yaw: w.yaw })), stashes: stashes.map((s) => ({ id: s.id, zone: s.zone, x: s.x, z: s.z, gun: s.gun })), open: (i = 0) => openGear(wworks[i]), get wheel() { return { open: wheelOpen, sel: wheelSel, pick: [...slotPick] }; }, openWheel: () => openWheel(), closeWheel: (apply = true) => closeWheel(apply), sel: (i: number) => { wheelSel = i; renderWheel(); }, cycle: (d: number) => slotCycle(d), get booms() { return booms; }, get drops() { return water.drops.length; } },
    get thrown() { return thrown.length; }, get dropped() { return dropped.length; }, get scope() { return scope; }, get lock() { return lockOn; },
    enterCar: () => enterCar(blue), radio, enterVeh: (v: Veh) => enterCar(v), exitCar, startRun, startJam, boardOn, boardOff, takeRide, camera, renderer, scene,
    setCam: (y: number, p: number) => { camYaw = y; camPitch = p; },
    heat, addHeat, washes, fits, shop, openShop, closeShop, modBays, openMods: (b = 0) => openMods(modBays[b]), closeMods: () => modUI.close(), get modOpen() { return modOpen; }, modCar: (v: Veh, m: Mods) => { v.mods = { ...m }; modCar(v, v.mods); }, modUI: () => modUI, rosterVeh: (id: string, x: number, z: number, yaw: number) => rosterVeh(id, x, z, yaw), putOn, get shopOpen() { return shopOpen; }, homes, useHome, statsHtml, C, world, RAMPS, groundAt, homeRewards, services, engine, vendors, locals, get litter() { return litter; }, startLitter: () => startLitter(true), respectPop: () => respectPop(), dropCash: (x: number, z: number, n: number) => dropCash(x, z, n), soak: (p: Ped) => soak(p), get bills() { return bills.length; }, incident: () => startIncident(true), openMenu, closeMenu, get waypoint() { return waypoint; }, get timeScale() { return timeScale; }, get stuntSlow() { return stuntSlow(); }, cine,
    get idleT() { return idleT; }, set idleT(v: number) { idleT = v; },
    mane, takeBridge, runOver, get downT() { return downT; }, liftOf, get jack() { return jack; }, backOdds: (k: number) => { dev_.backOdds = k; }, get back() { return back; }, get cur() { return mode === 'car' ? cur : null; },
    get trains() { return trains; }, startBust, takeCruiser: (u: Unit) => takeCruiser(u), get bust() { return bust; }, get swimming() { return swimming; },
    makeClassic, ARCHES, cast: { all: CAST, temperArch, onStreet, recast: (p: Ped) => recast(p), get queued() { return recastQ.size; }, get pooled() { return pooled; } }, wetHit: (h: WetHit) => wetHit(h), get spills() { return spills.length; }, ffSpills: (sec: number) => { for (let t = 0; t < sec; t += 0.05) { updateSpills(0.05); for (const c of traffic.cars) if (c.spill) c.spill = Math.max(0, c.spill - 0.05); } },
    surfaceY, terrain: { groundY, railGround, railDug, decksAt, standY: terrainStand }, crews, potholes, ffCrews: (sec: number) => { for (let t = 0; t < sec; t += 0.05) crews.update(0.05, crewState()); }, damage, flatTire, repair, blue, gates, bigmapIcons: () => mapIcons(), gateStep, gateTravel: (a: number, b: number) => gateTravel(gates[a], gates[b]), get gateCool() { return gateCool; }, set gateCool(v: number) { gateCool = v; }, blastStep, smokeStep, writtenUp, thirsty, get burnt() { return burnt.size; }, get bus() { return bus; }, loop, startLoop, ffLoop: (sec: number) => { for (let t = 0; t < sec; t += 0.05) loopStep(0.05); }, get mudLaunch() { return mudLaunch; }, sky, fare, rc, tro, get trolley() { return trolley; }, nino, flying, rideHorn, startFare, chime, launchRC, jobs, get medicVeh() { return medicVeh; }, ff3c: (sec: number) => { for (let t = 0; t < sec; t += 0.05) { stage3cStep(0.05); loopStep(0.05); } }, makePerson, setPose, animateWalk, equip: (b: number) => equip(b),
    setTime: (h: number) => { gameMin = h * 60; }, setWeather: (w: Weather) => { weather = w; weatherT = 9999; }, get wet() { return wet; }, set wet(v: number) { wet = v; }, get rainK() { return rainK; }, set rainK(v: number) { rainK = v; cloudK = v; },
    THREE, Raycaster: THREE.Raycaster, V3: THREE.Vector3,
    feel: { get hitStop() { return hitStop; }, get jumpK() { return jumpK; }, get camSpeed() { return camSpeed; }, get camFov() { return camFov; }, get shake() { return shake; }, camPos, feelHit, dentAt: (v: Veh, x: number, z: number, nx: number, nz: number, k: number) => dentAt(v, x, z, nx, nz, k), get slides() { return slides.size; }, get junk() { return junk.length; }, camera_: (dt: number) => camera_(dt), plantWheels },
    // on-foot feel: run n steps of 1/60 s with the stick at (x, y) and these buttons held; returns speed, height, yaw
    simFoot: (n: number, x: number, y: number, hold: string[] = []) => {
      const out: number[][] = [];
      for (const k of hold) Input.press(k as Parameters<typeof Input.press>[0]);
      for (let i = 0; i < n; i++) { Input.x = x; Input.y = y; step(1 / 60, performance.now()); out.push([+Math.hypot(P.vx, P.vz).toFixed(2), +P.y.toFixed(2), +P.yaw.toFixed(2)]); }
      for (const k of hold) Input.release(k as Parameters<typeof Input.press>[0]);
      Input.x = 0; Input.y = 0; return out;
    },
    footFeel: { get rec() { return rec; }, get sq() { return sq; }, get stumbleT() { return stumbleT; }, get pivotT() { return pivotT; }, get soft() { return soft; }, get aimBlend() { return aimBlend; }, get drawT() { return drawT; }, get hitFade() { return hitFade; }, footLand: (k: number) => footLand(k) },
    simDrive: (n: number, thr: number, steer: number, hand = false) => { if (hand) Input.press('brake'); for (let i = 0; i < n; i++) { Input.y = thr; Input.x = steer; driveCar(1 / 60); } if (hand) Input.release('brake'); Input.x = 0; Input.y = 0; const c = cur; return { x: +c.x.toFixed(1), z: +c.z.toFixed(1), v: +c.v.toFixed(1), lat: +c.lat.toFixed(2), yaw: +c.yaw.toFixed(2), dmg: Math.round(c.dmg), flat: c.flat, door: +c.doorOpen.toFixed(2), dead: c.dead }; },
  };
}
