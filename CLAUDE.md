# Legend of MEMPHYS: code map

Pointers, not prose. Find the system here, open only those files. Line numbers are approximate (search the function name).

## Standing rules
- **Every PR that adds, moves or renames a system updates this file** (same PR). Keep entries one line.
- Deploy: there is no `main`. The default branch is `claude/project-thread-qitde4`; PRs target it, and the live Pages site ships when a PR merges there. Thread-branch pushes run the build but aren't the live site.
- Build check: `npm run build` (tsc + vite). Art/audio are generated and committed (`npm run assets`); CI only bundles.
- Project standard (landmarks, facade kits, testing, brand renames) lives in the project instructions, not here.

## Layout
- `index.html` + `src/main.ts`: the 10-mission Phaser game. `mound.html` + `src/mound/main.ts`: the Three.js open world ("MEMPHYS TN"). `controller.html` + `src/pad/main.ts`: phone-as-controller page.
- `vite.config.ts`: three entry pages, `base: './'`. `.github/workflows/pages.yml`: deploy.
- `docs/`: Jack's references (downtown-reference, exterior-kit, exterior-corrections, site-kits, npc-design-guide, vehicle-roster).
- `tools/art/*.ts`, `tools/audio/*.ts`: procedural PNG/MP3 generators (one file per mission skin). `tools/mound/*.py`: OSM, terrain, registry, brand bible, textures. `tools/cast/build-cast.ts`: NPC guide -> `castdata.ts`.

## URL flags
- Game: `?play`, `?play=N` (jump to mission N), `?scene=`.
- Open world: `?oldlook` (rollback: the look from before the 2027 graphics pass), `?classic` (old squeezed map instead of real OSM map), `?inspect` (building inspector), `?dev` (`window.__dev`: freeze, cam, give weapon, `ff` run the world at fixed steps, `draw`), `?low`, `?high`, `?lean`, `?nocast`, `?oldpeople`, `?simple`.

## Missions game (Phaser, `src/`)
- Core: `core/controls.ts` (one input model, keys + touch), `core/modes.ts` (mode registry), `core/save.ts`, `core/assets.ts`, `core/config.ts`, `core/fullscreen.ts`.
- Scenes: `scenes/Boot.ts` (`?play`), `Title.ts`, `Results.ts`, `Finale.ts`, `credits.ts` (keep CREDITS.md in sync). HUD/touch for brawler: `ui/UIScene.ts`.
- Modes: `modes/brawler/` (BrawlerScene, Actor, Mane, Shiesty, Props, bosses JackalCaptain/Driller/Pharaoh), `modes/fight/` (FightScene, Fighter = data-driven moves, BoxerMane, Pip, CrowePrime, Victor, FightUI), `modes/driving/` (DriveScene pseudo-3D, Track, DriveUI incl. trooper chase), `modes/shooter/` (ShooterScene raycaster, ShooterUI).
- Missions: `missions/MissionN.ts` (1 Sip/brawler, 2 Egypt/brawler, 3 Pip/fight, 4 Bridge Run/drive, 5 Plant/shooter, 6 Beale Below/brawler, 7 Crowe Live/fight, 8 Loop/drive, 9 Gigantum/shooter, 10 + 10B finale). Dialogue: `missions/lines.ts`.

## Open world (`src/mound/`)
`main.ts` (~5150 lines) is one `boot()` closure. Section headers are `// ---------- name`; grep them. Main loop: `frame()` ~775, `step()` ~799 (calls every `*Step`).

**Heat / wanted / police**
- Siren light bars: `flash` in city.ts (needs each light's `userData.c`); any vehicle with `sirenOn` flashes from main.ts `step()`.
- `heat.ts`: `Heat` class (`add`, `drop`, `spawn`, `roadblock`, `update`, `stepOfficer`, `drive`), `route`/`nearestRoad` (police routing), `HEAT_MAX`, `HEAT_TITLES`.
- Siren vehicles (police units + `city.ts` fire/EMS trucks) share `alongPath` (follow the route's line) and `giveWay` (brake/ease around traffic) in heat.ts; routes from `RealTraffic.path(..., yaw)` keep the way they're facing. Police count as sirens for traffic (main.ts `traffic.update`). Test: `node tools/mound/check-responders.mjs [sec] [--drive] [--fps=30|uneven]` (uses `?dev` `ff`/`heatU`/`services`). Chase on your bumper: your car is a `giveWay` obstacle for units, `bumpT` limits knocks (main.ts `driveCar` bump); test `node tools/mound/check-chase.mjs [carstop|drive|stopgo]`.
- main.ts: `addHeat` ~1630, `writtenUp`, `startBust`/`bustStep` (arrest; in a car `pullStep` hauls him out first) ~1690, `startDry`/`dryStep` (DEHYDRATED respawn) ~1767, `heatHud`/`heatStep` ~1875, `takeCruiser` ~4182, respawn spots "where you come to" ~1335.

**Traffic, vehicles, driving**
- `realtraffic.ts`: cars + peds on the real OSM graph (`RealTraffic`: `path`, `navSpawn`, `curbSpot`, `nextRoad`, `separate`, wrecks). `traffic.ts`: classic-map traffic + `Ped`/`Car` types. `nav.ts`, `signals.ts` (real traffic lights), `potholes.ts`.
- `roster.ts`: 62 vehicle slots (`ROSTER`, `makeRoster`, `specOf`, `makeTrolley`, `makeHeli`, `makeEngine`). `vehicles.ts`: bikes/boats/work trucks. `models.ts`: `makeCar`, `makeBigBlue`, `makeMane`, `makeOfficer`, `makePerson`.
- main.ts driving: `feelOf` ~120 (handling), `driveCar` ~4267 (+ bump/collisions), crash feel `feelHit`/`dentAt`/bumpers ~4550, damage `damage`/`flatTire`/`blow`/`repair` ~4717, `enterCar`/`exitCar` ~4889, carjack `startJack`/`jackStep` ~4132, `runOver`/`carHitsMane` ~4077, `stuntLand` ~2183 (+ `stunts.ts`), hydraulics ~2280, boats `riverBoat` ~2305, planes `flyPlane` ~2616, aircraft `aircraftStep` ~2391.

**Trucks, trains, trolley, bus, services**
- I-40 bridge drive: `bridge.ts` (`bridgeKeep` parapets/median, `bridgeClearRoads` cuts map roads that ran under the ramp, `bridgeOver` keeps lamps off it), deck heights terrain.ts `decksAt` (the next piece of a deck wins over a piece's round end); in main.ts car/people/pothole hits only count at the car's level (`level`, `apart`), `exitCar` moves Mane's body to the door. Test: `node tools/mound/check-bridge.mjs [shots-dir]` (drive both ways + 13 exits, uses `?dev` `settle`/`bridge`/`input`).
- `bridgetraffic.ts` (I-40 bridge semis/box trucks, `SEMI_DOOR_Z`), `trains.ts` (freight on OSM rails), `city.ts` (`Services`: fire/EMS calls, `dispatch`).
- main.ts: `trainStep` ~2860, `trolleyStep` ~2900 (stops body-to-body for anything ahead; pushes people/crews/police out of its body; always one of `realTraffic.solids`; long vehicles get a row of bump circles in `driveCar`; test `node tools/mound/check-trolley.mjs [sec]`), City Loop bus `startLoop`/`loopStep` ~2828, taxi/shuttle fares `startFare`/`fareStep` ~2500, RC `launchRC` ~2595, `stage3cStep` ~2822 (ride jobs).

**Combat, weapons, Mane animation**
- `hands.ts`: `ManeMoves` (punch, bat, chop, kick-downed), `swimSurge`/`poseSwim`, `BAT_DUR`/`KICK_DUR`. `blasters.ts`: `BLASTERS`, `AMMO`, `makeBlaster`, `holdInHand`, `Water`, `WetHit`.
- main.ts: blaster wheel `openWheel`/`equip`/`cycleWeapon` ~3265, punches `slap`/`slapHit`/`movesStep` ~3305, downed hits `downHit` ~3359, bat `batSwing`/`batHitNow` ~3556, aim `findLock`/`softTarget` ~3518, free aim `freeAim`/`aimYaw` (cursor on desktop, slide off FIRE on phone via `Input.bindAim`; left click fires on foot, right-drag looks), aim mode + lock-on `aimStep`/`pickTarget`/`targets` (hold right mouse / L1, phone `#bAim` toggles, `#bShoulder`; camera `aimSide` in `camera_`), `blasters()` fire loop ~3652, `wetHit`/`soak` ~3806/3949, thrown `throwIt`/`thrownStep` ~3582, hit marker `hitConfirm` ~3504, health `hurt`/`thirsty` ~1343.

**NPCs, gangs, turf wars**
- `crews.ts`: `CREWS`, `Crews` (`update` = turf/beef logic, `brawl`, `slap`, `hit`, `jacked`), `OWNER_FIGHT`. `reactions.ts` (tempers, `startReaction`). `wetlook.ts`.
- `cast.ts` + `castdata.ts` (generated, 300 district NPCs), `people.ts` (rigged bodies), `classic.ts` (low-poly people look).
- main.ts: `recast` ~280, `crowdStep` ~1486, `streetStep` ~3099, incidents/litter `startIncident`/`startLitter` ~2979, riders `riderHit`/`spillRider` ~3877, `bonk` ~3464.

**Map, districts, buildings**
- `real.ts`: OSM loader + `buildRealWorld` ~355, `SHOPS`, `REAL_ZONES`. Data: `public/assets/mound/memphis.json` (from `tools/mound/osm_build.py`), terrain `terrain.ts` + `terrain.png`.
- Facade kits: `kit.ts` (`DISTRICTS`, shells, `buildHouse`, `buildCommercial`, `BLOCK_PRESETS`), `kitcity.ts` (city-wide pass), `kitblocks.ts` (`BLOCKS`: surveyed blocks + `LandmarkSlot`), `sitekits.ts` (second layer: gas, churches, etc.).
- OSM classification / brands / inspector: `registry.ts` (`catOf`, `confOf`, from `osm_registry.py`), `brands.ts` (`brandOf`, `gameName`, `brandKit`; data `brandbible.json` via `brand_bible.py`), `inspector.ts` (`?inspect`).
- Hero landmarks (one file each): `peabody.ts`, `sterick.ts`, `moonstudio.ts`, `civilrights.ts`, `courtsquare.ts`, `ballpark.ts`, `fedexforum.ts`, `pyramid.ts`, `bridge.ts`, `handypark.ts`, `fairgrounds.ts`, `orangemound.ts`. Areas: `downtown.ts` (Beale/Main storefronts, trolley stops), `riverfront.ts`, `southuptown.ts`, `vista.ts` (bridge view). Small props: `landmarks.ts`. Classic map: `layout.ts` + `world.ts`.
- Street details: `litter.ts` (`Litter`: newspapers + leaves around Mane, lifted by the wind of fast cars `Gust`; `drop` = leaves shaken off a tree), streetprops.ts `hydrant`/`crate` kinds + `HYDRANTS` (refill). main.ts `breakProp` (any knocked prop; `knockProp` = by a ride), `breakNear` (bat/punch), `smashCrate`, `startGeyser`/`geyserStep` (knocked hydrant gushes, soaks, refills), `litterStep`, bark marks `water.onBlock`/`barkStep` (trunk radius on `Circle.tree`, `C.treeAt`). Water `jet`/`wetSpot`. Test: `node tools/mound/check-street.mjs [shots-dir]`.
- Water on the street: `wetprints.ts` (`WetPrints`: `pool` under someone knocked down, grows while soaked; `step` footprints; `track` damp tire stripes; per-copy alpha). main.ts `wetStep` (pools for downed peds/officers, `feetWet` from pools/splashes/geysers/swims, tires through pools), `downPool` (from `soak`). Water `wetAt`. Test: `node tools/mound/check-wet.mjs [shots-dir]`.
- Car parts and shots (main.ts): `springPanel`/`tearPanel`/`panelStep` (hood, trunk lid, driver's door from `dentAt` end/side hits; `Veh.panels`, `sideHits`; `undent` puts them back; flying `junk` knocks people over), `carShot` from `wetHit` (traffic tire `popTire` + spin-out `spinning`, windshield `breakGlass`: driver on the horn `honking` or `tumbleOut`/`fallen`; uses `CarModel.glass` if the model has one), `vehTire` (parked rides), `tireStep`. Test: `node tools/mound/check-carparts.mjs [shots-dir]`.
- Knocked out cold (main.ts): `knockOut` (bat, a ride at speed, piling on, splash charge or long soak while down, a spun-out car or flying part) keeps them down via `traffic.hold`, drops cash/their blaster (`downPaid`), bystanders scream and flee or one `crews.stepIn` (BYSTANDER fights like an owner); `outColdStep` calls city.ts `Services.startRevive` (Medic One, chest compressions, `revive`/`gone` on `Call`); `cameTo` (GIVE A COLD ONE first = you get credit). Test: `node tools/mound/check-revive.mjs [shots-dir]`.
- 2027 look: `look.ts` (`GradeShader` desktop color grade, `makeWeatherSky` overcast sky + night city glow), `assets.ts` `OLD_LOOK`/`A.look` (overcast sky, bark, `leaves.png`), `trees.ts` `setTreeLook`/`LEAF_SPRITES` (real leaves, one shared kit), street furniture `streetprops.ts` (`FURNITURE` per district, `StreetBatch` instanced + soft colliders, trash models) placed by real.ts `dressStreet` (planters solid, with real bushes from trees.ts `bakeShrubs`); main.ts `knockProp` tips it, `spillCan`/`canJunkStep` (lid + trash); test `?dev` `furniture(r)`; main.ts `NEW_LOOK` in `skyStep` (fill light, sky, grade). Assets: `tools/mound/look.py`; licenses: `docs/asset-licenses.md`. Shots: `?dev` `clock(h)`/`weather(w)`.
- Downtown view: `farview.ts` (`longHaze` gives the Pyramid + I-40 bridge their own fog distance `LM_FOG`; `viewK` = the riverfront/downtown area where it reaches out to `VIEW_FAR`; `viewReach` = far plane needed). main.ts sets both in `skyStep` beside the bridge vista (`farK`).
- Sky show (2027 look): `sunset.ts` (`sunDir`/`moonDir` real arcs, sunset west over the river, `moonPhase` from the real date, `makeSkyShow` = sunset dome over the photo + stars + moon, `waterShow` = river/lakes mirror the sunset with a glitter path, shared uniforms `SKY`). main.ts `showStep` (from `skyStep`): light follows the sun, then the moon; `clockRate` halves the clock through golden hour/twilight. `?dev` `moon(p)` pins the phase. GLSL NaN guard: `tools/mound/check-shaders.mjs` (runs in `npm run build`: no reversed `smoothstep`, `pow` base wrapped in max/clamp/abs); sky sweep `node tools/mound/check-sky.mjs` (8 headings x 6 hours, fails on black frames).
- Rendering helpers: `geo.ts` (mesh batching), `textures.ts` (canvas textures), `trees.ts`, `collide.ts` (grid collision), `graphics.ts` (High setting), `lean.ts` (phone memory).

**Open-world activities**
- main.ts: Rib Run `startRun`/`deliver`/`endRun` ~630, Skate Jam `startJam` ~677 (+ `skate.ts`), Splashgate portals `gateStep`/`gateTravel` ~1303, pickups `addPick`/`updatePicks` ~1521, `buyWater` ~1617, car wash/fits `washStep`/`wearFit` ~1961, homes/saves `useHome`/`autosave` ~3187 (+ `places.ts`), notes `openNote` ~3155, big map `showBigMap`/`waypointStep` ~2078 (+ `bigmap.ts`), weather/day `skyStep` ~1408, cash `dropCash` ~3068.

**Exploration (collectibles + challenges, `src/mound/explore/`)**
- `index.ts`: `Explore` (one `step()` from main.ts, banner queue `notify`, `?dev` API `window.__dev.ex`: list/tp/collect/dupes/validate/save). `registry.ts`: `Entry` schema + `Grid` (200 m cells). `state.ts`: save block `save.ex` (versioned), `mark`/`claim` (every one-time reward goes through `claim`), Golden Can -> Vinyl migration.
- `vinyl.ts` (99 Vinyl Records, `VinylField` instanced model, `VINYL_TIERS`), `vinylspots.ts` (generated by `tools/explore/spots.py vinyl`). Tier rewards at home: `CAN_REWARDS`/`canReward`/`parkUnlock` in main.ts ("VINYL TIERS"). Jingles: `Sound.jingle`. Banner: `#exNote` in mound.html.
- Aquifer Cards: `cardfacts.ts` (50 facts + `SOURCES` registry; `docs/aquifer-cards.md` via `tools/explore/card-sources.ts`), `cards.ts` (spots by theme, `CardField`, card art `drawCard`, Knowledge `KNOW_TIERS`, economy `CARD_ECON`, `MERCHANTS` = GamesOver), `ui.ts` (`CardUI`: album + shop in `#exBox`, pause menu CARD ALBUM). Big Blue aquifer livery `paintAquifer` in main.ts.
- Historical markers: `markers.ts` (`MARKERS` from generated `markerspots.ts`, `MarkerField` 3 instanced templates thc/plaque/riverwalk, `JournalUI` reading panel + MEMPHIS HISTORY JOURNAL `#mJournal`), summaries `markertext.ts` (by HMDB id). Placement in index.ts: a map point on a roadway goes to the nearest sidewalk facing the street (`RealTraffic.offRoad`), posts are solid (`ExHost.solid`). `HERO_MARKERS` in markers.ts = markers a landmark models itself (Dr. King slab `MLK_MARKER`/`MLK_LINES` in civilrights.ts, real inscription in the panel). Test: `node tools/explore/check-lorraine.mjs`. Inventory: `python3 tools/explore/markers.py` -> `docs/historical-markers-inventory.md` from `tools/explore/hmdb/hmdb-memphis-list.txt`.
- Unique Stunt Jumps: `jumps.ts` (`JUMPS`, `jumpRamps` replace `RAMPS` on the real map, `judge`, escalating `jumpPay`, `JUMP_ALL`), `jumpspots.ts` generated by `python3 tools/explore/jumps.py` (`AVOID` = runs the game found blocked). main.ts: `stuntSlow` slow motion (re-checked each frame), `jumpTry` at take-off, `jumpLand` in `stuntLand`.
- MAYHEM (20 timed challenges): `mayhem.ts` (`MAYHEM` MY01-MY20, `LIVE`, `MAYHEM_STEP`/`MAYHEM_ALL`, `makeTarget`, `BoltField`), `mayhemrun.ts` (`MayhemRun`: stages, moves, hits, lose rules, HUD), `mayhemspots.ts` generated by `python3 tools/explore/mayhem.py`. index.ts: `mayhemStep`/`startMayhem`/`endMayhem`, hit hooks `mayhemMelee`/`mayhemWet`/`mayhemSoak`. main.ts: `lendBlaster`, `harborSpots`, `#mayhemHud`. Test: `node tools/explore/check-mayhem.mjs`.
- Splashgates (8, fast travel): `splashgates.ts` (`GATE_SITES` G01-G08, `GATE_COOL`, `gateMenu` destination menu in `#exBox`). index.ts: `gateFound`/`openGates`. main.ts: portals + `gateStep` (discover, sealed during MAYHEM/bust/dry, recharge) + `gateTravel` (safe arrival, heat wash). Test: `node tools/explore/check-gates.mjs`.
- Map + completion: index.ts `MAP_CATS`/`mapIcons` (exploration icons by category), `roamParts`/`freeRoam` (FREE ROAM COMPLETION, equal weight per category, achievement `FREE ROAM 100%`). main.ts: `mapIcons` + `mapCats` toggles (`save.mapHide`, `#mapCats`), grouped `statsHtml`. Test: `node tools/explore/check-map.mjs`.
- Test: `npm run build && npx vite preview --port 4173`, then `node tools/explore/check.mjs` (NODE_PATH=$(npm root -g)). Performance: `node tools/explore/perf.mjs` (Explore.step time, map icons).

**Controls / mobile**
- Open world: `input.ts` (`Input`: keys, mouse, touch stick, `consume`, `takeCam`), `pads.ts` (gamepads + phones via room code), `net/link.ts`, `net/pad.ts`; touch layout CSS + buttons in `mound.html` (`body.touch`). Camera `camera_` ~4973.
- Missions: `core/controls.ts`; per-mode touch UIs in `ui/UIScene.ts`, `FightUI.ts`, `DriveUI.ts`, `ShooterUI.ts`.

**Audio**: `mound/sound.ts` (open world), `core/audio.ts` (missions), generators `tools/audio/`.
