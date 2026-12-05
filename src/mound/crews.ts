// Folks who soak back. Two things live here:
//  - car owners who don't take it lying down: jack somebody's ride and now and then they come after you with their
//    own water gun (or just a cartoon slap), spraying the car as you pull off.
//  - neighborhood crews: car clubs and street clubs with their own colors and their own turf. Their rides fly a
//    little club pennant off the antenna. Take one and drive it through their part of town and the members on the
//    sidewalk turn their blasters on the car; step out and they come for you on foot.
// It's all water, like the rest of the town: soaked cars take on water (damage, smoke, the blowout), a soaked Mane
// loses hydration. Soak a member enough and they give up and go dry off.
import * as THREE from 'three';
import type { Colliders } from './collide';
import { animateWalk, makePerson, type CarModel, type Rig } from './models';
import { clearReaction, poseFling, startFling, type Fling } from './reactions';

export interface Crew { name: string; short: string; color: string; trim: string; turf: string[]; rides: string[]; car: string[]; foot: string[]; quit: string[]; spot: string[] }
// original clubs, not anybody real: what holds them together is a hobby and a corner of town
export const CREWS: Crew[] = [
  {
    name: 'MOUND MOTOR CLUB', short: 'THE MOTOR CLUB', color: '#ff8a1f', trim: '#1d2f66', turf: ['ORANGE MOUND', 'THE TRACKS'],
    rides: ['boxy', 'sedan', 'pickup', 'suv'],
    car: ['THAT\'S A CLUB CAR, MANE!', 'YOU IN THE MOUND IN OUR RIDE?', 'WE WAXED THAT THIS MORNING!', 'PULL OVER, CAN!'],
    foot: ['GIVE US THE KEYS BACK!', 'WALK IT OFF, CAN MAN!', 'CLUB RULES, MANE!'],
    quit: ['AIGHT, AIGHT. I\'M SOAKED.', 'MY CLUB JACKET! I\'M OUT.', 'THAT\'S COLD, MANE. I\'M DONE.'],
    spot: ['THAT\'S THE MOTOR CLUB\'S RIDE...', 'Y\'ALL SEE WHAT HE DRIVING?'],
  },
  {
    name: 'TRESTLE RIDERS', short: 'THE TRESTLE RIDERS', color: '#14b8a6', trim: '#1a1a22', turf: ['COOPER-YOUNG'],
    rides: ['coupe', 'moto', 'scooter', 'dirt', 'sedan'],
    car: ['THE TRESTLE SEES YOU, MANE!', 'THAT\'S A RIDER\'S RIDE!', 'NOT ON OUR BLOCK!'],
    foot: ['HOP OUT AND FACE US!', 'COOPER-YOUNG DON\'T PLAY!', 'RUN, CAN, RUN!'],
    quit: ['OK, YOU GOT ME. I\'M DRIPPING.', 'MY SKETCHBOOK! I\'M OUT!', 'TRUCE, TRUCE!'],
    spot: ['IS THAT ONE OF OURS?', 'HE GOT A RIDER\'S PENNANT ON THAT...'],
  },
  {
    name: 'SQUARE SET', short: 'THE SQUARE SET', color: '#ff4fa0', trim: '#e8e8ee', turf: ['OVERTON SQUARE', 'OVERTON PARK', 'MIDTOWN'],
    rides: ['coupe', 'suv', 'sedan', 'aether'],
    car: ['THE VALET DIDN\'T SAY YOU COULD TAKE THAT!', 'THAT\'S A SQUARE SET CAR!', 'WE HAVE A RESERVATION IN THAT!'],
    foot: ['YOU\'RE NOT ON THE LIST, MANE!', 'DRESS CODE IS SOAKED!', 'GET HIM!'],
    quit: ['MY BLOWOUT! I\'M GOING HOME.', 'FINE! ENJOY THE SQUARE!', 'OK, THAT WAS REFRESHING. I\'M OUT.'],
    spot: ['UM. THAT\'S OUR CAR.', 'IS HE IN THE SET\'S RIDE?'],
  },
  {
    name: 'BLUFF CITY BRASS', short: 'THE BRASS', color: '#7a3ab8', trim: '#f5c542', turf: ['DOWNTOWN', 'BEALE STREET', 'SOUTH MAIN', 'RIVERFRONT', 'MEDICAL DISTRICT'],
    rides: ['van', 'suv', 'boxy', 'truck'],
    car: ['THAT VAN HAS OUR TUBA IN IT!', 'BRING BACK THE BAND\'S RIDE!', 'WE GOT A GIG IN TWENTY, MANE!'],
    foot: ['FROM THE TOP, Y\'ALL!', 'HIT HIM ON THE ONE!', 'NOBODY TAKES THE BAND VAN!'],
    quit: ['MY HORN\'S FULL OF WATER. I\'M OUT.', 'THAT\'S THE SET. GOODNIGHT.', 'OK OK! ENCORE CANCELED!'],
    spot: ['THAT\'S THE BAND VAN!', 'WHO\'S DRIVING THE BRASS RIDE?'],
  },
];
const OWNER = { name: 'THE OWNER', short: 'THE OWNER', color: '#cfefff', trim: '#cfefff', turf: [], rides: [], car: ['THAT\'S MY CAR, MANE!', 'GET OUT MY CAR!', 'I GOT PAYMENTS ON THAT!'], foot: ['RUN ME MY KEYS!', 'COME HERE, CAN!', 'YOU PICKED THE WRONG CAR!'], quit: ['AIGHT. I\'LL CALL MY COUSIN FOR A RIDE.', 'KEEP IT THEN! IT\'S GOT A LEAK ANYWAY.', 'I\'M TOO WET FOR THIS.'], spot: [] } satisfies Crew;

// a jacked driver who comes after you: 3 in 10 normally, every time for a crew car
export const OWNER_FIGHT = 0.3;
// a car that rolls into a crew's turf is theirs this often, if it's the kind they drive
const CLUB_SHARE = 0.4;

type Who = {
  rig: Rig; crew: number; x: number; z: number; yaw: number; phase: number;
  bys?: boolean; mad: boolean; soaks: number; fireT: number; slapT: number; said: number; daze: number; quit: number; dive: number; diveX: number; diveZ: number;
  armed: boolean; born: number; owner: boolean;
  // what they carry decides how they fight: a water gun sprays from range, a bat is a swing up close, a balloon is a lob
  weapon: 'gun' | 'bat' | 'balloon' | null; swing: number; lobT: number;
  vx?: number; vz?: number; // how they're moving (they ease into it and out of it)
  foe?: number; // squaring off with another crew (a turf war): that crew's index
  fl?: Fling; // run down by Mane's ride: in the air, on the ground, getting up (reactions.ts)
};
// a turf war: the home crew and a rival going at it on the corner, nothing to do with Mane (unless he joins in)
const RUMBLE = ['THIS IS OUR BLOCK!', 'Y\'ALL LOST?', 'WRONG SIDE OF TOWN!', 'GET OFF OUR CORNER!', 'SOAK \'EM!', 'NOT TODAY!'];
const WON = ['AND STAY OUT!', 'THAT\'S WHAT I THOUGHT!', 'RUN BACK HOME!', 'OUR BLOCK!'];
// the car Mane is in, or last drove
export interface CrewCar { x: number; z: number; yaw: number; v: number; model: CarModel }
// somebody on the street who saw Mane put a person down and steps in to fight him (same moves as an owner)
const BYSTANDER = { ...OWNER, name: 'BYSTANDER', short: 'A BYSTANDER', car: ['HEY! LEAVE THEM ALONE!', 'YOU DONE NOW, CAN!', 'NOT ON MY BLOCK!'], foot: ['COME HERE, CAN!', 'PICK ON SOMEBODY YOUR SIZE!', 'I SEEN WHAT YOU DID!'], quit: ['AIGHT, AIGHT. I\'M SOAKED.', 'YOU WIN. I\'M CALLING MY MAMA.', 'TOO WET FOR THIS.'] } satisfies Crew;
export interface CrewState { mode: 'foot' | 'car' | 'board'; x: number; z: number; yaw: number; car: CrewCar; maneMode: boolean }
export interface CrewHooks {
  zone(x: number, z: number): string;
  arm(rig: Rig, b: number): void; // put blaster b in their hand
  drop(rig: Rig, x: number, z: number): void; // they let go of what they carry
  say(who: string, line: string, pos: () => THREE.Vector3, ms?: number): void;
  toast(big: string, small: string, ms?: number): void;
  sfx(name: string, vol?: number, rate?: number): void;
  spray(x: number, y: number, z: number, dx: number, dy: number, dz: number, speed: number): void; // water you see (it hits nothing on its own)
  lob(x: number, y: number, z: number, vx: number, vy: number, vz: number): void; // a thrown water balloon you see (the hit is worked out here)
  soakMane(n: number): void; // hydration down (ice goes first)
  soakCar(n: number): void; // water in the car: damage to the one Mane is driving
  shove(dx: number, dz: number): void; // push Mane on foot
  wet(rig: Rig): void; // dark wet clothes
  shake(n: number): void;
  spots(): { x: number; z: number }[]; // where people are walking right now (sidewalk spots to stand on)
  cars(): { x: number; z: number; model: CarModel; aether?: boolean }[]; // the traffic
}

export class Crews {
  who: Who[] = [];
  private lobs: { x: number; z: number; t: number; car: boolean }[] = []; // water balloons in the air
  beef = new Map<number, number>(); // crew -> when they stop being mad (ms)
  private tagged = new WeakSet<object>();
  private spawnT = 1;
  private rumbleT = 25;
  private lastZone = '';
  private warned = new Map<number, number>();
  private badge: HTMLDivElement;
  private seed = 1;
  private R = () => ((this.seed = (this.seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  constructor(private scene: THREE.Scene, private C: Colliders, private hooks: CrewHooks, private lowSpec: boolean) {
    this.badge = document.createElement('div');
    Object.assign(this.badge.style, { position: 'fixed', left: '50%', top: '54px', transform: 'translateX(-50%)', padding: '3px 10px', borderRadius: '8px', border: '2px solid #000', font: '800 12px ui-monospace, Menlo, monospace', textTransform: 'uppercase', color: '#070a1c', display: 'none', pointerEvents: 'none', zIndex: '6', textShadow: 'none', letterSpacing: '0.5px', whiteSpace: 'nowrap' });
    document.body.appendChild(this.badge);
  }

  crewOf(model: CarModel): number { const c = model.root.userData.crew; return typeof c === 'number' ? c : -1; }
  turfOf(zone: string) { return CREWS.findIndex((c) => c.turf.includes(zone)); }
  mad(c: number, now = performance.now()) { return (this.beef.get(c) ?? 0) > now; }

  // the club pennant on a whip antenna at the back of the car
  tag(model: CarModel, crew: number) {
    if (model.root.userData.crew !== undefined) return;
    model.root.userData.crew = crew;
    const k = CREWS[crew];
    const g = new THREE.Group();
    const whip = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.018, 1.25, 4), new THREE.MeshStandardMaterial({ color: '#1a1a22', roughness: 0.6 }));
    whip.position.y = 0.62; g.add(whip);
    const fg = new THREE.BufferGeometry();
    fg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, 0, -0.3, 0, 0, -0.15, -0.46], 3)); fg.computeVertexNormals();
    const flag = new THREE.Mesh(fg, new THREE.MeshStandardMaterial({ color: k.color, emissive: k.color, emissiveIntensity: 0.35, side: THREE.DoubleSide, roughness: 0.7 }));
    flag.position.y = 1.25; g.add(flag);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), new THREE.MeshStandardMaterial({ color: k.trim, roughness: 0.5 }));
    ball.position.y = 1.27; g.add(ball);
    const kind = model.style.kind, two = kind === 'moto' || kind === 'scooter' || kind === 'dirt';
    g.position.set(model.width / 2 - 0.18, two ? 0.75 : 1.0, -model.length / 2 + (two ? 0.35 : 0.5));
    g.userData.flag = flag;
    model.root.add(g); model.root.userData.pennant = g;
  }

  // the driver Mane just pulled out: do they come after the car? Returns true when Crews took the rig
  // a bystander steps in after Mane knocks somebody out (main.ts bystanders): they fight him like an owner would
  stepIn(rig: Rig, x: number, z: number) {
    const w = this.add(rig, -1, x, z, true);
    w.owner = true; w.bys = true;
    this.hooks.say('BYSTANDER', BYSTANDER.car[Math.floor(this.R() * BYSTANDER.car.length)], () => new THREE.Vector3(w.x, 2.4, w.z), 2000);
    return w;
  }
  jacked(model: CarModel, rig: Rig, x: number, z: number, forced = false): boolean {
    const crew = this.crewOf(model);
    if (!forced && crew < 0 && this.R() > OWNER_FIGHT) return false;
    const w = this.add(rig, crew, x, z, true);
    w.owner = crew < 0;
    if (crew >= 0) {
      this.beef.set(crew, performance.now() + 120000);
      this.hooks.toast(`${CREWS[crew].name} CAR!`, `THAT RIDE FLIES ${CREWS[crew].short}' COLORS. STAY OUT OF ${CREWS[crew].turf[0]} OR THEY'LL SOAK IT`, 3200);
    }
    const k = crew >= 0 ? CREWS[crew] : OWNER;
    this.hooks.say(crew >= 0 ? k.name : 'DRIVER', k.car[Math.floor(this.R() * k.car.length)], () => new THREE.Vector3(w.x, 2.4, w.z), 2400);
    return true;
  }

  private add(rig: Rig, crew: number, x: number, z: number, mad: boolean): Who {
    rig.root.position.set(x, 0, z); if (!rig.root.parent) this.scene.add(rig.root);
    // an owner comes at you with whatever water gun is in the glovebox, or sometimes just their hands
    const armed = crew >= 0 ? this.R() < 0.85 : this.R() < 0.7;
    const b = armed ? [0, 1, 2, 6, 9][Math.floor(this.R() * 5)] : -1;
    if (armed) this.hooks.arm(rig, b);
    const weapon = !armed ? null : b === 6 ? 'bat' : b === 9 ? 'balloon' : 'gun';
    const w: Who = { rig, crew, x, z, yaw: 0, phase: this.R() * 6, mad, soaks: 0, fireT: 0.6 + this.R(), slapT: 0, said: performance.now() + 1500, daze: 0, quit: 0, dive: 0, diveX: 0, diveZ: 0, armed, born: performance.now(), owner: false, weapon, swing: -1, lobT: 1 + this.R() * 1.5 };
    this.who.push(w); return w;
  }
  private member(crew: number, x: number, z: number, mad: boolean) {
    const k = CREWS[crew];
    const rig = makePerson(Math.floor(this.R() * 99999), { top: k.color, cap: this.R() < 0.6 ? k.trim : null });
    return this.add(rig, crew, x, z, mad);
  }
  private remove(w: Who) { w.rig.root.removeFromParent(); this.who.splice(this.who.indexOf(w), 1); }

  // a sidewalk spot between r0 and r1 meters from (x, z), preferably where someone is already walking
  private spotNear(x: number, z: number, r0: number, r1: number, fx: number, fz: number) {
    const ok = this.hooks.spots().filter((p) => { const d = Math.hypot(p.x - x, p.z - z); return d > r0 && d < r1 && ((p.x - x) * fx + (p.z - z) * fz) > -d * 0.2; });
    for (let k = 0; k < 6 && ok.length; k++) {
      const p = ok[Math.floor(this.R() * ok.length)];
      const sx = p.x + (this.R() - 0.5) * 2, sz = p.z + (this.R() - 0.5) * 2;
      if (this.C.free(sx - 0.3, sz - 0.3, sx + 0.3, sz + 0.3) && !this.who.some((w) => Math.hypot(w.x - sx, w.z - sz) < 1.6)) return { x: sx, z: sz };
    }
    return null;
  }

  update(dt: number, s: CrewState) {
    const now = performance.now();
    const H = this.hooks;
    const zone = H.zone(s.x, s.z);
    const turf = this.turfOf(zone);
    // new cars that show up in a crew's part of town: some of them are club cars
    for (const c of H.cars()) {
      if (this.tagged.has(c.model)) continue;
      this.tagged.add(c.model);
      if (c.aether && this.R() < 0.7) continue;
      const t = this.turfOf(H.zone(c.x, c.z));
      if (t >= 0 && CREWS[t].rides.includes(c.model.style.kind) && this.R() < CLUB_SHARE) this.tag(c.model, t);
    }
    // the pennant snaps in the wind
    for (const c of H.cars()) { const p = c.model.root.userData.pennant as THREE.Object3D | undefined; if (p) p.userData.flag.rotation.y = Math.sin(now / 140 + c.x) * 0.35; }
    const inCrewCar = s.mode === 'car' ? this.crewOf(s.car.model) : -1;
    if (s.mode === 'car') { const p = s.car.model.root.userData.pennant as THREE.Object3D | undefined; if (p) p.userData.flag.rotation.y = Math.sin(now / 90) * 0.5 + Math.min(1, Math.abs(s.car.v) / 20) * 0.6; }
    // driving their ride on their turf: they're on it
    if (inCrewCar >= 0 && inCrewCar === turf) {
      this.beef.set(turf, Math.max(this.beef.get(turf) ?? 0, now + 45000));
      if ((this.warned.get(turf) ?? 0) < now) { this.warned.set(turf, now + 40000); H.toast(`${CREWS[turf].name} TURF`, `YOU'RE IN ${zone} IN THEIR RIDE. THEY'RE GONNA SOAK IT. DITCH IT OR GET OUT OF ${zone}`, 3000); H.sfx('horn', 0.4, 0.8); }
    }
    if (zone !== this.lastZone) {
      // left their turf: they cool off fast
      for (const [c, t] of this.beef) if (t > now && !CREWS[c].turf.includes(zone)) this.beef.set(c, Math.min(t, now + 12000));
      this.lastZone = zone;
    }

    // who's around: a little knot of members hangs out on their own corner; more come running when they're mad
    this.spawnT -= dt;
    if (turf >= 0 && this.spawnT <= 0) {
      this.spawnT = 1.6 + this.R() * 1.4;
      const here = this.who.filter((w) => w.crew === turf && !w.quit).length;
      const madNow = this.mad(turf, now);
      const cap = madNow ? (this.lowSpec ? 4 : 6) : 2;
      if (here < cap) {
        const fx = s.mode === 'car' ? Math.sin(s.car.yaw) : Math.sin(s.yaw), fz = s.mode === 'car' ? Math.cos(s.car.yaw) : Math.cos(s.yaw);
        const p = this.spotNear(s.x, s.z, madNow ? 22 : 30, madNow ? 55 : 70, fx, fz);
        if (p) this.member(turf, p.x, p.z, madNow);
      }
    }

    // now and then, on a crew's turf, a rival crew rolls up on their corner and they go at it with each other
    this.rumbleT -= dt;
    if (this.rumbleT <= 0) {
      this.rumbleT = 70 + this.R() * 60;
      if (turf >= 0 && !this.mad(turf, now) && !this.who.some((w) => w.foe !== undefined)) {
        const fx = s.mode === 'car' ? Math.sin(s.car.yaw) : Math.sin(s.yaw), fz = s.mode === 'car' ? Math.cos(s.car.yaw) : Math.cos(s.yaw);
        const p = this.spotNear(s.x, s.z, 26, 55, fx, fz);
        if (p) {
          const rival = (turf + 1 + Math.floor(this.R() * (CREWS.length - 1))) % CREWS.length;
          const n = this.lowSpec ? 2 : 3;
          for (let k = 0; k < n; k++) {
            const a = (k / n) * Math.PI * 2;
            for (const [c, side] of [[turf, -1], [rival, 1]] as const) {
              const x = p.x + side * 5 + Math.cos(a) * 1.4, z = p.z + Math.sin(a) * 1.4;
              if (!this.C.free(x - 0.3, z - 0.3, x + 0.3, z + 0.3)) continue;
              const w = this.member(c, x, z, false); w.foe = c === turf ? rival : turf;
            }
          }
          const first = this.who.find((w) => w.foe !== undefined);
          if (first) {
            H.toast('TURF WAR', `${CREWS[rival].name} ROLLED UP ON ${CREWS[turf].short} IN ${zone}. STAY OUT OF IT... OR DON'T`, 2600);
            H.say(CREWS[turf].name, RUMBLE[Math.floor(this.R() * RUMBLE.length)], () => new THREE.Vector3(first.x, 2.4, first.z), 2000);
          }
        }
      }
    }

    const ax = s.mode === 'car' ? s.car.x : s.x, az = s.mode === 'car' ? s.car.z : s.z;
    // balloons coming down: a soaking if he's still under it, a splash on the street either way
    for (let i = this.lobs.length - 1; i >= 0; i--) {
      const l = this.lobs[i]; l.t -= dt;
      if (l.t > 0) continue;
      this.lobs.splice(i, 1);
      this.hooks.sfx('splash', 0.4, 1.1); // (the balloon bursts on its own where it lands)
      if (Math.hypot(ax - l.x, az - l.z) < (l.car ? 2.4 : 1.6) && (s.mode === 'car') === l.car) {
        if (l.car) this.hooks.soakCar(1.6); else if (!s.maneMode) { this.hooks.soakMane(5); this.hooks.shake(0.12); }
      }
    }
    let chasing = -2;
    for (let i = this.who.length - 1; i >= 0; i--) {
      const w = this.who[i];
      const dx = ax - w.x, dz = az - w.z, d = Math.hypot(dx, dz) || 1;
      const k = w.crew >= 0 ? CREWS[w.crew] : w.bys ? BYSTANDER : OWNER;
      // gone: far off, or they gave up and walked away
      if (d > 110 || (w.quit && (now - w.quit > 7000 || d > 60))) { this.remove(w); continue; }
      if (!w.owner && w.crew >= 0) w.mad = this.mad(w.crew, now);
      // an owner gives up after a while, or once you're long gone
      if (w.owner && w.mad && !w.quit && (now - w.born > 30000 || d > 55)) { w.mad = false; w.quit = now; }
      // run down: thrown, down a while, then back up and madder (nobody dives clear any more: they stand there
      // shooting, so a car aimed at them hits them; main.ts carHits calls runOver)
      if (w.fl) {
        w.fl.t += dt;
        w.rig.root.rotation.set(0, poseFling(w.rig, w.fl, w, dt), 0); w.rig.root.position.x = w.x; w.rig.root.position.z = w.z;
        if (w.fl.t >= w.fl.dur) { w.fl = undefined; clearReaction(w.rig); w.daze = 0.5; }
        continue;
      }
      // a car bearing down on them: the crew takes it personally
      // (the trolley drives itself: nobody holds a ride on it against Mane)
      if (s.mode === 'car' && Math.abs(s.car.v) > 4 && d < 3.2 && w.crew >= 0 && !w.owner && s.car.model.style.id !== 'main-line-trolley') this.beef.set(w.crew, Math.max(this.beef.get(w.crew) ?? 0, now + 30000));
      if (w.dive > 0) {
        w.dive -= dt; w.x += w.diveX * dt; w.z += w.diveZ * dt; this.C.resolve(w, 0.4);
        w.rig.body.rotation.z = Math.sin((1 - w.dive / 0.5) * Math.PI) * 0.9 * Math.sign(w.diveX * Math.cos(w.yaw) - w.diveZ * Math.sin(w.yaw) || 1);
        w.rig.root.position.set(w.x, Math.sin((1 - w.dive / 0.5) * Math.PI) * 0.4, w.z);
        if (w.dive <= 0) w.rig.body.rotation.z = 0;
        continue;
      }
      if (w.daze > 0) { w.daze -= dt; w.rig.root.rotation.z = Math.sin(now / 60) * 0.1; animateWalk(w.rig, w.phase, 0, 0.04); if (w.daze <= 0) w.rig.root.rotation.z = 0; continue; }
      let move = 0, tx = w.x, tz = w.z, face = false, armPose: number | null = null, dx2 = dx, dz2 = dz; // (dx2, dz2): who they square up to
      // in a turf war (and not after Mane): the nearest one of the other crew still standing is the target
      let foe: Who | null = null;
      if (w.foe !== undefined && !w.mad && !w.quit) {
        let fd = 45;
        for (const o of this.who) if (o.crew === w.foe && !o.quit && o.dive <= 0) { const od = Math.hypot(o.x - w.x, o.z - w.z); if (od < fd) { fd = od; foe = o; } }
        if (!foe) {
          // the other side's all soaked or gone: the war's over, the winners crow about it
          if (!this.who.some((o) => o.crew === w.foe && !o.quit) && now > w.said) { w.said = now + 9000; H.say(k.name, WON[Math.floor(this.R() * WON.length)], () => new THREE.Vector3(w.x, 2.4, w.z), 1800); }
          w.foe = undefined;
        }
      }
      if (w.quit) { tx = w.x - dx; tz = w.z - dz; move = 2.4; } // walking off, the other way
      else if (foe) {
        const fx = foe.x - w.x, fz = foe.z - w.z, fd = Math.hypot(fx, fz) || 1, want = w.weapon === 'gun' ? 4.5 + ((w.born % 997) / 997) * 2.5 : 1.1;
        if (fd > want + 0.6) { tx = foe.x - (fx / fd) * want; tz = foe.z - (fz / fd) * want; move = fd > want + 3 ? 5.6 : 3; }
        else if (w.weapon === 'gun') { const sg = w.born % 2 ? 1 : -1; tx = w.x + (fz / fd) * sg; tz = w.z - (fx / fd) * sg; move = 1.1; }
        face = true;
        w.fireT -= dt; w.slapT -= dt;
        if (w.weapon === 'gun' && fd < 14 && fd > 1.2) {
          if (w.fireT <= 0) { w.fireT = 0.08; H.spray(w.x + (fx / fd) * 0.6, 1.3, w.z + (fz / fd) * 0.6, fx / fd, (0.95 - 1.3) / fd + 4.9 * fd / (24 * 24), fz / fd, 24); if (this.R() < 0.06) H.sfx('spray', 0.15, 1.2); }
          this.brawl(foe, dt * 2.2 * Math.max(0.2, 1 - fd / 14));
        } else if (fd < 1.5 && w.slapT <= 0) {
          w.slapT = 1.1; w.rig.armR.rotation.x = -1.9; if (d < 30) H.sfx('tonk', 0.4, 0.9 + this.R() * 0.2);
          foe.dive = 0.4; foe.diveX = (fx / fd) * 4; foe.diveZ = (fz / fd) * 4; this.brawl(foe, 5);
        }
        if (now > w.said && d < 50 && this.R() < 0.02) { w.said = now + 5000 + this.R() * 4000; H.say(k.name, RUMBLE[Math.floor(this.R() * RUMBLE.length)], () => new THREE.Vector3(w.x, 2.4, w.z), 1600); }
        dx2 = fx; dz2 = fz;
      }
      else if (w.mad) {
        if (w.crew >= 0) chasing = w.crew; else if (chasing === -2 || chasing === -3) chasing = w.bys ? -3 : -1;
        if (s.mode === 'car') { if (d > 24) { tx = ax; tz = az; move = 4.5; } }
        else {
          // each one works their own angle: the armed ones hang back at spraying range (each at their own distance),
          // the rest close in to slap, everyone along their own line in, circling a little once they're there, so
          // they spread out around him instead of piling onto one spot
          const gun = w.weapon === 'gun', lobber = w.weapon === 'balloon';
          const run = s.maneMode ? 4.5 : 6.2, want = gun ? 5 + ((w.born % 997) / 997) * 2.5 : lobber ? 8 + ((w.born % 997) / 997) * 3 : w.weapon === 'bat' ? 1.35 : 1.15;
          const rx = ax - (dx / d) * want, rz = az - (dz / d) * want;
          if (d > want + 0.6) { tx = rx; tz = rz; move = d > want + 3 ? run : run * 0.55; }
          else if ((gun || lobber) && d < want - 0.9) { tx = rx; tz = rz; move = 2.2; face = true; } // backing off to range
          else if (gun || lobber) { const sg = w.born % 2 ? 1 : -1; tx = w.x + (dz / d) * sg; tz = w.z - (dx / d) * sg; move = 1.1; face = true; } // circling
          if (d < 15) face = true;
        }
        // the lines
        if (now > w.said && d < 45) { w.said = now + 4500 + this.R() * 4000; const L = s.mode === 'car' ? k.car : k.foot; H.say(w.bys ? 'BYSTANDER' : w.owner ? 'DRIVER' : k.name, L[Math.floor(this.R() * L.length)], () => new THREE.Vector3(w.x, 2.4, w.z), 1700); }
        // spray: at the car from up to 30 m, at Mane on foot from 15 m (armed ones only)
        w.fireT -= dt;
        const range = s.mode === 'car' ? 30 : 15;
        if (w.weapon === 'gun' && d < range && d > 1.2) {
          if (w.fireT <= 0) {
            w.fireT = 0.07;
            const lead = s.mode === 'car' ? d / 24 : 0;
            const tx2 = ax + Math.sin(s.car.yaw) * s.car.v * lead * (s.mode === 'car' ? 1 : 0), tz2 = az + Math.cos(s.car.yaw) * s.car.v * lead * (s.mode === 'car' ? 1 : 0);
            const ex = tx2 - w.x, ez = tz2 - w.z, ed = Math.hypot(ex, ez) || 1;
            // thrown to land on him: chest high on foot, the window in a car, with the drop over the distance
            const aimY = s.mode === 'car' ? 1.1 : 0.95;
            H.spray(w.x + (ex / ed) * 0.6, 1.3, w.z + (ez / ed) * 0.6, ex / ed, (aimY - 1.3) / ed + 4.9 * ed / (24 * 24), ez / ed, 24);
            if (this.R() < 0.08) H.sfx('spray', 0.2, 1.2);
          }
          // the hits: a stream lands most of the time it's close, less as it gets far
          const land = Math.max(0.15, 1 - d / range);
          if (s.mode === 'car') H.soakCar(dt * 3.2 * land);
          else if (!s.maneMode) H.soakMane(dt * 1.1 * land);
        }
        // a water balloon: wound back, lobbed to come down where he is, and it only soaks him if he's still there
        // when it lands (so you can sidestep one)
        w.lobT -= dt;
        if (w.weapon === 'balloon' && d > 3 && d < (s.mode === 'car' ? 20 : 16) && w.lobT <= 0 && w.swing < 0) { w.swing = 0; w.lobT = 2.4 + this.R() * 1.2; }
        // the bat: brought up over the shoulder and down on him, from a step away
        if (w.weapon === 'bat' && d < (s.mode === 'car' ? 2.8 : 1.9) && w.slapT <= 0 && w.swing < 0) { w.swing = 0; w.slapT = 1.5; }
        if (w.swing >= 0) {
          const before = w.swing; w.swing += dt; face = true;
          if (w.weapon === 'balloon') {
            armPose = w.swing < 0.35 ? 1.1 * (w.swing / 0.35) : 1.1 - 3.4 * Math.min(1, (w.swing - 0.35) / 0.12);
            if (before < 0.35 && w.swing >= 0.35) {
              const hs = 9, T = d / hs, y0 = 1.7, aimY = s.mode === 'car' ? 1.0 : 0.9;
              const lx = ax + (s.mode === 'car' ? Math.sin(s.car.yaw) * s.car.v * T * 0.6 : 0), lz = az + (s.mode === 'car' ? Math.cos(s.car.yaw) * s.car.v * T * 0.6 : 0);
              const ex = lx - w.x, ez = lz - w.z, ed = Math.hypot(ex, ez) || 1, T2 = ed / hs;
              H.lob(w.x + (ex / ed) * 0.5, y0, w.z + (ez / ed) * 0.5, (ex / ed) * hs, (aimY - y0 + 0.5 * 11 * T2 * T2) / T2, (ez / ed) * hs);
              H.sfx('throw', 0.35, 1.2);
              this.lobs.push({ x: lx, z: lz, t: T2, car: s.mode === 'car' });
            }
            if (w.swing > 0.7) { w.swing = -1; }
          } else if (w.weapon === 'bat') {
            // up and back, then down hard
            armPose = w.swing < 0.32 ? -2.9 * (w.swing / 0.32) : -2.9 + 2.5 * Math.min(1, (w.swing - 0.32) / 0.12);
            if (before < 0.4 && w.swing >= 0.4) {
              H.sfx('whiff', 0.45, 0.85);
              if (d < (s.mode === 'car' ? 3.0 : 2.1)) {
                H.sfx('tonk', 0.75, 0.6); H.shake(0.22);
                if (s.mode === 'car') H.soakCar(2.2);
                else { if (!s.maneMode) H.soakMane(4.5); H.shove((dx / d) * 2.6, (dz / d) * 2.6); }
              }
            }
            if (w.swing > 0.75) w.swing = -1;
          }
        }
        // up close on foot: a cartoon slap
        w.slapT -= dt;
        if (s.mode !== 'car' && d < 1.4 && w.slapT <= 0 && w.weapon !== 'bat') {
          w.slapT = 1.3; H.sfx('tonk', 0.55, 0.9); H.shake(0.15);
          if (!s.maneMode) H.soakMane(2.5);
          H.shove((dx / d) * 1.6, (dz / d) * 1.6);
          w.rig.armR.rotation.x = -1.9;
        }
      } else if (s.mode === 'car' && d < 26 && this.crewOf(s.car.model) === w.crew && w.crew >= 0 && now > w.said) {
        // they notice their ride roll by
        w.said = now + 6000; H.say(k.name, k.spot[Math.floor(this.R() * k.spot.length)], () => new THREE.Vector3(w.x, 2.4, w.z), 1600);
      }
      // personal space: they steer apart from each other (a body's width and a bit) instead of stacking up
      let sx = 0, sz = 0;
      for (const o of this.who) {
        if (o === w) continue;
        const ox = w.x - o.x, oz = w.z - o.z, od2 = ox * ox + oz * oz;
        if (od2 > 2.56) continue;
        if (od2 < 1e-4) { sx += this.R() - 0.5; sz += this.R() - 0.5; continue; }
        const od = Math.sqrt(od2), f = (1.6 - od) / 1.6; sx += (ox / od) * f; sz += (oz / od) * f;
      }
      if (!w.mad && !w.quit) { sx = 0; sz = 0; } // hanging out together is fine
      let wx = sx * 3, wz = sz * 3;
      if (move > 0) { const mx = tx - w.x, mz = tz - w.z, md = Math.hypot(mx, mz) || 1; wx += (mx / md) * move; wz += (mz / md) * move; }
      // they ease into a run and out of it
      w.vx = (w.vx ?? 0) + (wx - (w.vx ?? 0)) * Math.min(1, dt * 7); w.vz = (w.vz ?? 0) + (wz - (w.vz ?? 0)) * Math.min(1, dt * 7);
      const wv = Math.hypot(w.vx, w.vz);
      if (wv > 0.05) {
        w.x += w.vx * dt; w.z += w.vz * dt; w.phase += dt * wv * 1.9;
        // still a hard floor: never inside each other
        for (const o of this.who) { if (o === w) continue; const ox = w.x - o.x, oz = w.z - o.z, od = Math.hypot(ox, oz); if (od < 0.8 && od > 0.01) { const k2 = (0.8 - od) / od * 0.5; w.x += ox * k2; w.z += oz * k2; } }
        this.C.resolve(w, 0.4);
      }
      move = wv;
      if (face || wv > 0.3) {
        // facing: at Mane while they square up to him, else the way they're going; turning, not snapping
        let dy = (face ? Math.atan2(dx2, dz2) : Math.atan2(w.vx, w.vz)) - w.yaw; while (dy > Math.PI) dy -= Math.PI * 2; while (dy < -Math.PI) dy += Math.PI * 2;
        w.yaw += dy * Math.min(1, dt * 9);
      } else if (!w.mad && !w.quit) {
        // hanging out: face Mane when he's close, otherwise each other
        w.yaw += (Math.atan2(dx, dz) - w.yaw) * Math.min(1, dt * (d < 15 ? 2 : 0.2));
      }
      animateWalk(w.rig, w.phase, move > 0 ? Math.min(1.3, move / 4.5) : 0, 0.04);
      // a water gun comes up to aim; a bat rides up at the ready; the swing and the throw pose themselves above
      if (armPose !== null) w.rig.armR.rotation.x = armPose;
      else if ((w.mad || foe) && w.weapon === 'gun') w.rig.armR.rotation.x = -Math.PI / 2;
      else if ((w.mad || foe) && w.weapon === 'bat') w.rig.armR.rotation.x = -0.9;
      w.rig.root.position.set(w.x, 0, w.z); w.rig.root.rotation.y = w.yaw;
    }
    // the badge: who's after you
    if (chasing >= 0) { this.badge.style.display = 'block'; this.badge.style.background = CREWS[chasing].color; this.badge.textContent = `${CREWS[chasing].name} IS AFTER YOU`; }
    else if (chasing === -1 || chasing === -3) { this.badge.style.display = 'block'; this.badge.style.background = '#cfefff'; this.badge.textContent = chasing === -3 ? 'A BYSTANDER STEPPED IN' : 'THE OWNER WANTS THEIR CAR BACK'; }
    else this.badge.style.display = 'none';
  }

  // hit by Mane's ride going (vx, vz): thrown, and it counts like a big soaking (two of these and they're done)
  runOver(w: Who, cx: number, cz: number, vx: number, vz: number) {
    if (w.fl && w.fl.landT < 0) return;
    w.dive = 0; w.daze = 0; w.swing = -1;
    clearReaction(w.rig); w.rig.root.rotation.z = 0;
    w.fl = startFling(w.x, w.z, cx, cz, vx, vz, 2.0);
    this.hit(w, 12);
    if (w.quit) w.quit = performance.now() + w.fl.dur * 1000; // (they walk off once they're back up)
  }
  // Mane's water: true when it struck one of them
  wet(x: number, y: number, z: number, burst: boolean, r: number): boolean {
    if (y > 2.2) return false;
    for (const w of this.who) {
      if (Math.hypot(w.x - x, w.z - z) > (burst ? r : 0.55)) continue;
      this.hit(w, burst ? 8 : 1);
      if (!burst) return true;
    }
    return false;
  }
  // Mane's slap: whoever's right in front of him
  slap(px: number, pz: number, yaw: number, bat = false): boolean {
    const fx = Math.sin(yaw), fz = Math.cos(yaw);
    let best: Who | null = null, bd = bat ? 2.4 : 1.9;
    for (const w of this.who) {
      if (w.quit || w.dive > 0 || w.fl) continue;
      const dx = w.x - px, dz = w.z - pz, d = Math.hypot(dx, dz);
      if (d < bd && dx * fx + dz * fz > d * 0.3) { bd = d; best = w; }
    }
    if (!best) return false;
    this.hooks.sfx('tonk', 0.6, 0.75); this.hooks.shake(0.08);
    best.dive = 0.45; const d = Math.hypot(best.x - px, best.z - pz) || 1; best.diveX = ((best.x - px) / d) * (bat ? 7 : 5); best.diveZ = ((best.z - pz) / d) * (bat ? 7 : 5);
    this.hit(best, bat ? 9 : 6);
    return true;
  }
  private hit(w: Who, n: number) {
    const H = this.hooks, now = performance.now();
    if (w.quit) return;
    H.wet(w.rig);
    w.soaks += n;
    w.foe = undefined; // Mane joined in: now it's him they want
    // soaking a member starts it with the whole crew
    if (w.crew >= 0 && !w.owner) { this.beef.set(w.crew, Math.max(this.beef.get(w.crew) ?? 0, now + 40000)); w.mad = true; }
    else w.mad = true;
    if (w.soaks >= 24) {
      w.quit = now; w.mad = false; w.daze = 0;
      if (this.R() < 0.45) { H.drop(w.rig, w.x, w.z); w.armed = false; }
      const k = w.crew >= 0 ? CREWS[w.crew] : w.bys ? BYSTANDER : OWNER;
      H.say(w.bys ? 'BYSTANDER' : w.owner ? 'DRIVER' : k.name, k.quit[Math.floor(this.R() * k.quit.length)], () => new THREE.Vector3(w.x, 2.4, w.z), 2000);
      H.sfx('splash', 0.4, 0.8);
      // the last one standing gives up: the crew lets it go
      if (w.crew >= 0 && !this.who.some((o) => o.crew === w.crew && !o.quit && o !== w)) { this.beef.set(w.crew, now + 4000); H.toast(`${CREWS[w.crew].name} BACKED OFF`, 'SOAKED THE WHOLE CREW. THEY\'LL BE BACK IF YOU ROLL THROUGH IN THEIR RIDE', 2400); }
    } else if (Math.floor(w.soaks / 8) > Math.floor((w.soaks - n) / 8)) w.daze = 1.1; // wiping their eyes
  }

  // one crew member soaking another in a turf war: enough of it and they give up and walk off
  private brawl(w: Who, n: number) {
    if (w.quit) return;
    const before = w.soaks; w.soaks += n;
    if (Math.floor(w.soaks / 6) > Math.floor(before / 6)) this.hooks.wet(w.rig);
    if (w.soaks >= 24) {
      w.quit = performance.now(); w.foe = undefined;
      const k = w.crew >= 0 ? CREWS[w.crew] : w.bys ? BYSTANDER : OWNER;
      this.hooks.say(k.name, k.quit[Math.floor(this.R() * k.quit.length)], () => new THREE.Vector3(w.x, 2.4, w.z), 1800);
    } else if (Math.floor(w.soaks / 8) > Math.floor(before / 8)) w.daze = 0.9;
  }
  // drop everyone (respawn, busted, new session)
  clear() { for (const w of [...this.who]) this.remove(w); this.beef.clear(); this.lobs = []; this.badge.style.display = 'none'; }
  get count() { return this.who.length; }
}
