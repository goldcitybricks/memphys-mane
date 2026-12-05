// Moved out of main.ts boot() unchanged (tools/mound/split-main.cjs); shared names go through wld (game/ctx.ts).
import * as THREE from 'three';
import { footprint } from '../realtraffic';
import { STOP } from '../bridge';
import { type Soft } from '../collide';
import { Input } from '../input';
import { Sound } from '../sound';
import { type Car, type Ped } from '../traffic';
import { type Rig } from '../models';
import { reach } from '../hands';
import { type Officer } from '../heat';
import { SIDEWALK } from '../layout';
import { isTwo } from '../vehicles';
import { flingHooks } from '../reactions';
import { type World, $, HANDLING, type Thrown, type Jack } from './ctx';

export function installMelee(wld: World) {
  wld.slap = slap; wld.movesStep = movesStep; wld.downedAhead = downedAhead; wld.standingAhead = standingAhead; wld.carHits = carHits; wld.bonk = bonk; wld.recoil = recoil; wld.muzzle = muzzle; wld.hitConfirm = hitConfirm; wld.hitFadeStep = hitFadeStep; wld.findLock = findLock; wld.freeAim = freeAim;
  // ---------- hands: punches. Whoever gets one goes over backward, sees stars, and gets up grumbling.
  wld.swingT = 0; // a throw's arm swing
  const YELP = ['WHOA!', 'HEY NOW!', 'OOF!', 'MY GOOD SHIRT!', 'WHAT IN THE...'];
  const GRUMBLE = ['A CAN JUST PUNCHED ME. A CAN.', 'I\'M TELLING YOUR MAMA, MANE.', 'WHAT I EVER DO TO YOU?!', 'THAT\'S IT. I\'M WALKING ON THE OTHER SIDE.', 'ALL RIGHT, ALL RIGHT. I\'M UP.', 'NOBODY SAW THAT. NOBODY.'];
  const SLAP_REACT = ['OOOH!', 'HE GOT PUNCHED BY A CAN!', 'Y\'ALL SEE THAT?', 'I\'M RECORDING THIS.', 'NOT ME, MANE. NOT ME.']; wld.SLAP_REACT = SLAP_REACT;
  wld.traffic.onUp = (p) => wld.say('', GRUMBLE[Math.floor(Math.random() * GRUMBLE.length)], () => new THREE.Vector3(p.x, 2.4, p.z), 1900);
  // a real punch now (Jack, 3 Dec 2026): a jab, a cross and a hook from a guard, chained by tapping (hands.ts).
  // Each lands at full reach, not on the button
  function slap(dt: number) {
    if (Input.consume('fire')) {
      // somebody on the ground right in front (and nobody standing closer): the boot, not a punch
      const dn = !wld.moves.punch && wld.moves.kick < 0 ? downedAhead(2.5) : null;
      if (dn && !standingAhead(1.9)) {
        if (wld.moves.kickNow()) {
          // turn to them and step in for it
          const tx = dn.ped ? dn.ped.x : dn.off!.x, tz = dn.ped ? dn.ped.z : dn.off!.z, d = Math.hypot(tx - wld.P.x, tz - wld.P.z) || 1;
          wld.P.yaw = Math.atan2(tx - wld.P.x, tz - wld.P.z); wld.P.vx += ((tx - wld.P.x) / d) * Math.max(0, d - 1.1) * 3.5; wld.P.vz += ((tz - wld.P.z) / d) * Math.max(0, d - 1.1) * 3.5;
          Sound.sfx('whiff', 0.4, 0.9);
        }
        return;
      }
      const was = wld.moves.punch;
      wld.moves.press();
      if (wld.moves.punch && wld.moves.punch !== was) Sound.sfx('whiff', 0.35, 1.25 + Math.random() * 0.15);
    }
  }
  // the fight moves' clock: a punch landing, the bat connecting. Runs every frame on foot
  function movesStep(dt: number) {
    const was = wld.moves.punch;
    const { landed, batHit, kicked } = wld.moves.step(dt);
    if (kicked) downHit(false);
    if (wld.moves.punch && wld.moves.punch !== was) {
      // a step into each punch, more behind the cross
      const k = wld.moves.punch === 'cross' ? 2.4 : wld.moves.punch === 'hook' ? 1.8 : 1.5;
      wld.P.vx += Math.sin(wld.P.yaw) * k; wld.P.vz += Math.cos(wld.P.yaw) * k;
      if (was) Sound.sfx('whiff', 0.35, 1.2 + Math.random() * 0.2);
    }
    if (landed) slapHit();
    if (batHit) { if (wld.moves.chop) downHit(true); else wld.batHitNow(); }
  }
  // ---------- hitting people while they're down (Jack, 3 Dec 2026: like GTA). A kick on hands, the bat straight down,
  // and the blasters keep soaking them: each hit keeps them on the ground a while longer and jolts them
  const DOWN_GROAN = ['OK! OK! I\'M DOWN!', 'I\'M ALREADY ON THE GROUND, MANE!', 'NOT WHILE I\'M DOWN!', 'UNCLE! UNCLE!', 'I GIVE! I GIVE!', 'THAT\'S DIRTY, MANE!', 'AIGHT, YOU WIN!']; wld.DOWN_GROAN = DOWN_GROAN;
  const DOWN_REACT = ['DAMN, MANE!', 'HE\'S ALREADY DOWN!', 'LET HIM UP, MANE!', 'THAT\'S COLD.', 'Y\'ALL SEEING THIS?'];
  const downPaid = new WeakSet<object>(); wld.downPaid = downPaid;
  const inFront = (x: number, z: number, r: number) => {
    const dx = x - wld.P.x, dz = z - wld.P.z, d = Math.hypot(dx, dz);
    if (d > r) return -1;
    const { fx, fz } = wld.camForward();
    return Math.max(dx * Math.sin(wld.P.yaw) + dz * Math.cos(wld.P.yaw), dx * fx + dz * fz) > d * 0.2 ? d : -1;
  };
  function downedAhead(r: number): { ped?: Ped; off?: Officer } | null {
    let best: { ped?: Ped; off?: Officer } | null = null, bd = r;
    for (const q of wld.traffic.peds) { if (!q.rig.root.visible || q.down <= 0) continue; const d = inFront(q.x, q.z, bd); if (d >= 0) { bd = d; best = { ped: q }; } }
    for (const o of wld.heat.officers) { if (o.down <= 0) continue; const d = inFront(o.x, o.z, bd); if (d >= 0) { bd = d; best = { off: o }; } }
    return best;
  }
  function standingAhead(r: number) {
    return wld.traffic.peds.some((q) => q.rig.root.visible && q.down <= 0 && q.hop <= 0 && inFront(q.x, q.z, r) >= 0)
      || wld.heat.officers.some((o) => o.down <= 0 && inFront(o.x, o.z, r) >= 0)
      || wld.crews.who.some((w) => !w.quit && inFront(w.x, w.z, r) >= 0);
  }
  function downHit(bat: boolean) {
    const t = downedAhead(bat ? 2.8 : 2.5);
    if (!t) return;
    const x = t.ped ? t.ped.x : t.off!.x, z = t.ped ? t.ped.z : t.off!.z;
    wld.P.yaw = Math.atan2(x - wld.P.x, z - wld.P.z);
    Sound.sfx('tonk', bat ? 0.8 : 0.65, bat ? 0.5 : 0.75 + Math.random() * 0.15); wld.feelHit(bat ? 0.36 : 0.3);
    if (t.ped) {
      const p = t.ped;
      if (wld.litter && wld.litter.ped === p) { wld.caughtLitterbug(); return; }
      wld.traffic.pile(p, bat ? 3 : 2.2); wld.addHeat(bat ? 1.6 : 1); wld.knockOut(p);
      if ((wld.soakSaid.get(p) ?? 0) < performance.now()) { wld.soakSaid.set(p, performance.now() + 1500); wld.say('', DOWN_GROAN[Math.floor(Math.random() * DOWN_GROAN.length)], () => new THREE.Vector3(p.x, 1.4, p.z), 1200); }
      wld.react(p.x, p.z, p, DOWN_REACT);
      // the first time they're hit down there, whatever was in their pockets comes out (once each)
      if (!downPaid.has(p) && Math.random() < 0.5) { downPaid.add(p); if (p.rig.root.userData.carry !== undefined) wld.dropCarry(p.rig, p.x, p.z); else wld.dropCash(p.x, p.z, 1 + Math.floor(Math.random() * 5)); }
    } else {
      const o = t.off!;
      wld.heat.knock(o, wld.P.x, wld.P.z, o.down + (bat ? 3 : 2)); wld.addHeat(3);
      wld.say('OFFICER', ['I\'M DOWN, I\'M DOWN!', 'THAT\'S ANOTHER CHARGE, MANE!', 'BACKUP! OFFICER ON THE GROUND!'][Math.floor(Math.random() * 3)], () => new THREE.Vector3(o.x, 1.4, o.z), 1300);
    }
  }
  function slapHit() {
    if (wld.explore?.mayhemMelee(wld.P.x, wld.P.z, wld.P.yaw, 1.9)) { wld.feelHit(0.3); return; }
    if (wld.breakNear(wld.P.x + Math.sin(wld.P.yaw) * 1.0, wld.P.z + Math.cos(wld.P.yaw) * 1.0, 0.6, false, Math.sin(wld.P.yaw), Math.cos(wld.P.yaw))) { wld.feelHit(0.25); return; }
    if (wld.crews.slap(wld.P.x, wld.P.z, wld.P.yaw)) { wld.feelHit(0.3); return; }
    // an officer right in front of you: a slap puts them on the ground (and that's heat)
    for (const o of wld.heat.officers) {
      if (o.down > 0) continue;
      const dx = o.x - wld.P.x, dz = o.z - wld.P.z, d = Math.hypot(dx, dz);
      if (d > 1.9 || dx * Math.sin(wld.P.yaw) + dz * Math.cos(wld.P.yaw) < d * 0.3) continue;
      wld.P.yaw = Math.atan2(dx, dz); wld.heat.knock(o, wld.P.x, wld.P.z, 4); wld.addHeat(3);
      Sound.sfx('tonk', 0.7, 0.6); wld.feelHit(0.32);
      wld.say('OFFICER', ['OOF! ASSAULTING AN OFFICER!', 'YOU JUST SLAPPED THE LAW, MANE!', 'MY BADGE!'][Math.floor(Math.random() * 3)], () => new THREE.Vector3(o.x, 1.6, o.z), 1400);
      return;
    }
    // whoever's closest in front of Mane or the camera
    const { fx, fz } = wld.camForward();
    const mx = Math.sin(wld.P.yaw), mz = Math.cos(wld.P.yaw);
    let best: Ped | null = null, bd = 1.9;
    for (const q of wld.traffic.peds) {
      if (!q.rig.root.visible || q.down > 0 || q.hop > 0) continue;
      const dx = q.x - wld.P.x, dz = q.z - wld.P.z, d = Math.hypot(dx, dz);
      if (d < bd && Math.max(dx * mx + dz * mz, dx * fx + dz * fz) > d * 0.3) { bd = d; best = q; }
    }
    // a rider going by on a bike, a scooter or a Vespa: slap them off it
    let bestR: Car | null = null, br = 2.3;
    for (const c of wld.traffic.cars) {
      if (!isTwo(c.model.style.kind) || (c.spill ?? 0) > 0 || !c.model.root.userData.riderRig || !c.model.root.userData.rider) continue;
      const dx = c.x - wld.P.x, dz = c.z - wld.P.z, d = Math.hypot(dx, dz);
      if (d < br && d < bd + 0.4 && Math.max(dx * mx + dz * mz, dx * fx + dz * fz) > d * 0.3) { br = d; bestR = c; }
    }
    if (bestR) {
      wld.P.yaw = Math.atan2(bestR.x - wld.P.x, bestR.z - wld.P.z);
      Sound.sfx('tonk', 0.6, 0.7 + Math.random() * 0.2); wld.feelHit(0.3); wld.addHeat(0.7);
      wld.say('RIDER', RIDER_SLAP[Math.floor(Math.random() * RIDER_SLAP.length)], () => new THREE.Vector3(bestR!.x, 2.4, bestR!.z), 1300);
      wld.spillRider(bestR, bestR.model.root.userData.riderRig as Rig, true);
    } else if (best) bonk(best);
  }
  const RIDER_SLAPPED = ['WHO SLAPS A MAN OFF HIS BIKE?!', 'I\'M GOOD... MY PRIDE AIN\'T.', 'SOMEBODY GOT THAT ON CAMERA? NO? GOOD.', 'THAT\'S A VESPA, MANE. IT\'S ITALIAN.']; wld.RIDER_SLAPPED = RIDER_SLAPPED;
  const RIDER_SLAP = ['WHOA! WHOA!', 'MANE! I WAS RIDING!', 'AW, NOT THE BIKE!', 'YOU CAN\'T DO THAT TO A MAN ON WHEELS!'];
  // running somebody down in the car: they go flying their own way (reactions.ts), it hurts, and by the third
  // time they give up whatever they had on them, the water gun or the cash
  const carHitN = new WeakMap<Ped, number>(), carHitAt = new WeakMap<Ped, number>();
  const CAR_HIT = ['MY HIP!', 'YOU BLIND?!', 'I GOT A LAWYER, MANE!', 'WATCH WHERE YOU DRIVIN\'!', 'THAT\'S A SIDEWALK, MANE!', 'I SAW MY WHOLE LIFE!', 'NOT AGAIN!'];
  const CAR_DROP = ['TAKE IT! TAKE IT! JUST STOP HITTING ME!', 'OK OK, YOU WIN! HERE!', 'THAT\'S ALL I GOT, MANE!', 'MY POCKETS! EVERYTHING FELL OUT!'];
  const CAR_REACT = ['OOOH!', 'Y\'ALL SEE THAT?', 'I\'M RECORDING THIS.', 'MANE, THAT\'S A PERSON!', 'MANE DID NOT JUST...'];
  // somebody thrown by a car (reactions.ts startFling) lands with a thud and stops at walls
  flingHooks.thud = (x, z, k) => { if (k > 0.15 && Math.hypot(x - wld.P.x, z - wld.P.z) < 60) { Sound.sfx('land', 0.25 + 0.5 * k, 0.7 + Math.random() * 0.2); } };
  flingHooks.solid = (p) => wld.C.resolve(p, 0.32, 0, true).hit;
  function carHits(now: number) {
    if (wld.mode !== 'car' || wld.cur.dead || wld.cur.air) return;
    // riding the trolley is a fare, not a getaway: it drives itself and stops for people, so whoever is beside it is just
    // eased out of the way and nobody calls it in on Mane
    const fx = Math.sin(wld.cur.yaw), fz = Math.cos(wld.cur.yaw), [L, W] = footprint(wld.cur.model), sg = Math.sign(wld.cur.v) || 1, fast = Math.abs(wld.cur.v) > 3 && wld.cur !== wld.trolley && !wld.cur.model.root.userData.selfDriven;
    // only people at the car's level: up on the I-40 deck, nobody down on Mud Island's sidewalks under it
    const cy = ((wld.cur.model.root.userData.standY as number | undefined) ?? 0) + wld.cur.y;
    const apart = (o: THREE.Object3D) => wld.REAL && Math.abs(((o.userData.standY as number | undefined) ?? cy) - cy) > 2.5;
    for (const o of wld.heat.officers) {
      if (o.down > 0 || (o.x - wld.cur.x) ** 2 + (o.z - wld.cur.z) ** 2 > 64 || apart(o.rig.root)) continue;
      const dx = o.x - wld.cur.x, dz = o.z - wld.cur.z, a = dx * fx + dz * fz, sd = dx * fz - dz * fx;
      if (Math.abs(a) > L + 0.35 || Math.abs(sd) > W + 0.35) continue;
      if (o.fl) continue; // (already thrown: in the air or skidding off)
      if (!fast) { const out = W + 0.4 - Math.abs(sd), ss = Math.sign(sd) || 1; o.x += fz * out * ss; o.z += -fx * out * ss; continue; }
      wld.heat.fling(o, wld.cur.x, wld.cur.z, fx * wld.cur.v, fz * wld.cur.v); wld.addHeat(4);
      Sound.sfx('tonk', 0.8, 0.5); wld.feelHit(0.4); wld.cur.v *= 0.85;
      wld.say('OFFICER', ['OFFICER DOWN!', 'HIT AND RUN ON A COP, MANE?!', 'MY KNEE!'][Math.floor(Math.random() * 3)], () => new THREE.Vector3(o.x, 1.6, o.z), 1400);
    }
    for (const p of wld.traffic.peds) {
      if (!p.rig.root.visible || (p.x - wld.cur.x) ** 2 + (p.z - wld.cur.z) ** 2 > 64 || apart(p.rig.root)) continue;
      const dx = p.x - wld.cur.x, dz = p.z - wld.cur.z, a = dx * fx + dz * fz, sd = dx * fz - dz * fx;
      if (Math.abs(a) > L + 0.35 || Math.abs(sd) > W + 0.35) continue;
      if (p.rx?.fl && p.rx.fl.landT < 0) continue; // (in the air already: the throw carries them clear)
      const hitNow = fast && p.down <= 0 && now >= (carHitAt.get(p) ?? 0);
      // nobody ends up under the car: whoever's in its footprint (and not being hit right now) goes off to the side they're on
      if (!hitNow) { const out = W + 0.36 - Math.abs(sd), ss = Math.sign(sd) || 1; p.x += fz * out * ss; p.z += -fx * out * ss; wld.C.resolve(p, 0.32); p.rig.root.position.x = p.x; p.rig.root.position.z = p.z; continue; }
      if (wld.litter && wld.litter.ped === p) { wld.caughtLitterbug(); continue; }
      carHitAt.set(p, now + 1500);
      wld.traffic.knock(p, wld.cur.x - fx * sg * L, wld.cur.z - fz * sg * L, 'car', fx * wld.cur.v, fz * wld.cur.v); // thrown along the way the car was going
      if (Math.abs(wld.cur.v) > 7) wld.knockOut(p);
      Sound.sfx('tonk', 0.8, 0.5 + Math.random() * 0.2); wld.feelHit(0.38); wld.addHeat(1.2);
      wld.damage(wld.cur, 1.5 / (HANDLING[wld.cur.model.style.kind]?.tough ?? 1), true); wld.cur.v *= 0.85;
      const n = (carHitN.get(p) ?? 0) + 1;
      if (n >= 3) {
        carHitN.set(p, 0);
        if (p.rig.root.userData.carry !== undefined) wld.dropCarry(p.rig, p.x, p.z);
        else wld.dropCash(p.x, p.z, (p.kind === 'fan' ? 4 : 2) + Math.floor(Math.random() * 7));
        wld.say('', CAR_DROP[Math.floor(Math.random() * CAR_DROP.length)], () => new THREE.Vector3(p.x, 2.2, p.z), 1800);
      } else {
        carHitN.set(p, n);
        wld.say('', CAR_HIT[Math.floor(Math.random() * CAR_HIT.length)], () => new THREE.Vector3(p.x, 2.2, p.z), 1100);
      }
      wld.react(p.x, p.z, p, CAR_REACT);
    }
    // crews, owners, bystanders who came for him: standing there shooting is no cover from a car
    for (const w of wld.crews.who) {
      if ((w.x - wld.cur.x) ** 2 + (w.z - wld.cur.z) ** 2 > 64 || apart(w.rig.root)) continue;
      const dx = w.x - wld.cur.x, dz = w.z - wld.cur.z, a = dx * fx + dz * fz, sd = dx * fz - dz * fx;
      if (Math.abs(a) > L + 0.35 || Math.abs(sd) > W + 0.35 || (w.fl && w.fl.landT < 0)) continue;
      if (!fast || w.fl) { const out = W + 0.4 - Math.abs(sd), ss = Math.sign(sd) || 1; w.x += fz * out * ss; w.z += -fx * out * ss; wld.C.resolve(w, 0.4); w.rig.root.position.x = w.x; w.rig.root.position.z = w.z; continue; }
      wld.crews.runOver(w, wld.cur.x - fx * sg * L, wld.cur.z - fz * sg * L, fx * wld.cur.v, fz * wld.cur.v);
      Sound.sfx('tonk', 0.85, 0.5 + Math.random() * 0.15); wld.feelHit(0.4); wld.addHeat(1.2);
      wld.damage(wld.cur, 1.5 / (HANDLING[wld.cur.model.style.kind]?.tough ?? 1), true); wld.cur.v *= 0.85;
      wld.say('', CAR_HIT[Math.floor(Math.random() * CAR_HIT.length)], () => new THREE.Vector3(w.x, 2.2, w.z), 1100);
    }
  }
  function bonk(p: Ped, _bat = false) {
    wld.P.yaw = Math.atan2(p.x - wld.P.x, p.z - wld.P.z);
    Sound.sfx('tonk', 0.6, 0.7 + Math.random() * 0.2); wld.feelHit(0.28);
    // a litterbug who gets slapped gives up, same as a soaking
    if (wld.litter && wld.litter.ped === p) { wld.caughtLitterbug(); return; }
    wld.traffic.knock(p, wld.P.x, wld.P.z);
    if (_bat) wld.knockOut(p); // the bat puts them out cold
    wld.dropCarry(p.rig, p.x, p.z); // whatever they were holding goes flying
    wld.addHeat(0.7);
    wld.say('', YELP[Math.floor(Math.random() * YELP.length)], () => new THREE.Vector3(p.x, 2.2, p.z), 900);
    wld.react(p.x, p.z, p, SLAP_REACT);
  }

  // ---------- the water arsenal: every weapon fires the way its classic counterpart does
  wld.hoseN = 0;
  wld.wasHeld = false; wld.holdT = 0; wld.detonated = false; wld.scope = 0; wld.scopeWant = 0; wld.lockOn = null;
  const thrown: Thrown[] = []; wld.thrown = thrown;
  const puddles: { x: number; z: number; t: number; tick: number }[] = []; wld.puddles = puddles;
  const lockRing = new THREE.Mesh(new THREE.TorusGeometry(0.7, 0.05, 6, 28), new THREE.MeshBasicMaterial({ color: '#ff3a2a', depthTest: false, transparent: true, opacity: 0.9 })); wld.lockRing = lockRing;
  lockRing.renderOrder = 5; lockRing.visible = false; wld.scene.add(lockRing);
  const camDir = new THREE.Vector3(); wld.camDir = camDir;
  // a shot's kick: k how hard (the arm and body pose, a jolt of the camera back along the shot), push shoves Mane
  // back (he has momentum now, so a big one slides him), climbK lifts the scoped aim a touch and it settles back
  function recoil(k: number, push = 0, climbK = 0) {
    wld.rec = Math.min(1.3, wld.rec + k);
    const fx = Math.sin(wld.P.yaw), fz = Math.cos(wld.P.yaw);
    wld.camKick.x -= fx * k * 0.1; wld.camKick.z -= fz * k * 0.1; wld.camKick.y += k * 0.035;
    if (push) { wld.P.vx -= fx * push; wld.P.vz -= fz * push; }
    wld.climb = Math.min(0.12, wld.climb + climbK);
  }
  // a burst of spray off the nozzle on the big ones
  function muzzle(x: number, y: number, z: number, fx: number, fz: number, n: number) {
    for (let i = 0; i < n; i++) wld.water.shoot(x + fx * 0.3, y, z + fz * 0.3, fx + (Math.random() - 0.5) * 1.4, 0.3 + Math.random() * 0.5, fz + (Math.random() - 0.5) * 1.4, 2.5 + Math.random() * 2, { size: 0.05, spread: 0.3, life: 0.3 });
  }
  // a hit you can feel: a marker where it landed and a tick (a big splash gets a bigger one and a jolt)
  const hitEl = document.createElement('div');
  hitEl.innerHTML = '<svg viewBox="-12 -12 24 24" width="26" height="26"><g stroke-linecap="round"><path d="M-9-9L-4-4M9-9L4-4M-9 9L-4 4M9 9L4 4" stroke="#0008" stroke-width="4.5"/><path d="M-9-9L-4-4M9-9L4-4M-9 9L-4 4M9 9L4 4" stroke="#fff" stroke-width="2.2"/></g></svg>';
  hitEl.style.cssText = 'position:fixed;left:0;top:0;pointer-events:none;z-index:40;opacity:0;transform:translate(-50%,-50%);';
  document.body.appendChild(hitEl);
  let hitAt = 0, hitTick = 0; wld.hitFade = 0;
  const hv = new THREE.Vector3();
  function hitConfirm(x: number, y: number, z: number, big: boolean) {
    const now = performance.now();
    if (now - hitAt < 60 && !big) return;
    hitAt = now;
    hv.set(x, Math.max(0.6, Math.min(1.8, y)), z).project(wld.camera);
    if (hv.z > 1 || Math.abs(hv.x) > 1.1 || Math.abs(hv.y) > 1.1) return;
    hitEl.style.left = ((hv.x * 0.5 + 0.5) * innerWidth).toFixed(0) + 'px'; hitEl.style.top = ((-hv.y * 0.5 + 0.5) * innerHeight).toFixed(0) + 'px';
    hitEl.style.transform = `translate(-50%,-50%) scale(${big ? 1.35 : 1})`;
    wld.hitFade = big ? 0.3 : 0.16; hitEl.style.opacity = '1';
    if (now > hitTick) { hitTick = now + 110; Sound.sfx('blip', big ? 0.2 : 0.09, big ? 1.5 : 2.3); }
    if (big) wld.feelHit(0.26);
  }
  function hitFadeStep(dt: number) { if (wld.hitFade > 0) { wld.hitFade -= dt; hitEl.style.opacity = wld.hitFade > 0 ? Math.min(1, wld.hitFade / 0.1).toFixed(2) : '0'; } }
  // the scoped weapons pick a target near the middle of the view, up to 160 m out
  function findLock() {
    wld.camera.getWorldDirection(camDir);
    let best: typeof wld.lockOn = null, bc = 0.997;
    const consider = (x: number, y: number, z: number, who: string) => {
      const dx = x - wld.camera.position.x, dy = y - wld.camera.position.y, dz = z - wld.camera.position.z, d = Math.hypot(dx, dy, dz);
      if (d < 3 || d > 160) return;
      const c = (dx * camDir.x + dy * camDir.y + dz * camDir.z) / d;
      if (c > bc) { bc = c; best = { x, y, z, who }; }
    };
    for (const q of wld.traffic.peds) if (q.rig.root.visible) consider(q.x, q.down > 0 ? 0.3 : 1.2, q.z, 'ped');
    for (const u of wld.heat.units) consider(u.x, 1.1, u.z, 'unit');
    for (const o of wld.heat.officers) consider(o.x, o.down > 0 ? 0.3 : 1.2, o.z, 'officer');
    for (const c of wld.traffic.cars) consider(c.x, 1.0, c.z, 'car');
    return best as typeof wld.lockOn;
  }
  // soft aim: the stream blasters pick whoever's nearest the line Mane's pointing down (a narrow cone, a little
  // wider on a phone) and the shot is thrown to land on them, arc and all, instead of flying off past
  wld.soft = null; wld.softYaw = null;
  // free aim (GTA style): the shot doesn't have to go down the camera's line. On a phone, sliding a thumb off FIRE
  // points it that way (relative to the camera, like the move stick); on a computer it goes at the mouse cursor (the
  // point under it at chest height, so it carries just that far). With neither, the camera's line as before; a
  // controller's right stick turns the camera, so it aims that way. Soft aim then looks for someone along the new line.
  wld.aimYaw = null;
  const aimRay = new THREE.Raycaster(), aimNdc = new THREE.Vector2();
  function freeAim(at?: [number, number]): { fx: number; fz: number; d: number; y: number } | null {
    if (!at && Input.aimOn) {
      const { fx, fz } = wld.camForward(), rx = -fz, rz = fx;
      const x = fx * Input.aimY + rx * Input.aimX, z = fz * Input.aimY + rz * Input.aimX, l = Math.hypot(x, z);
      return l > 0.05 ? { fx: x / l, fz: z / l, d: 0, y: 0 } : null;
    }
    if (!at && !Input.mouseAim()) return null;
    const r = wld.renderer.domElement.getBoundingClientRect();
    if (!r.width || !r.height) return null;
    if (at) aimNdc.set(at[0], at[1]); else aimNdc.set((Input.mx - r.left) / r.width * 2 - 1, -((Input.my - r.top) / r.height) * 2 + 1);
    aimRay.setFromCamera(aimNdc, wld.camera);
    const o = aimRay.ray.origin, v = aimRay.ray.direction, py = wld.P.y + 1;
    const t = v.y < -0.005 ? (py - o.y) / v.y : -1;
    if (t > 0 && t < 300) {
      const x = o.x + v.x * t - wld.P.x, z = o.z + v.z * t - wld.P.z, d = Math.hypot(x, z);
      if (d > 1.2) return { fx: x / d, fz: z / d, d, y: py };
    }
    // over the sky, or right on Mane: the way the cursor's pointing, as far as the shot carries
    const l = Math.hypot(v.x, v.z) || 1;
    return { fx: v.x / l, fz: v.z / l, d: 0, y: 0 };
  }
}
