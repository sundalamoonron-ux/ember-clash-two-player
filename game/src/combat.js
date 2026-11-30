// Combat resolution: who hits whom, blocking, projectiles and the round's
// end. Pure rules — it reads two fighters and a projectile list, applies
// damage and hitstop, and reports what happened so the caller can add sparks,
// shake and sound. A strike only lands when the attacker's hitbox overlaps
// the defender's hurtbox while the strike is active and has not hit yet.

import { MOVES, MOVE_FIREBALL } from './moves.js';
import { FIELD, HITSTOP, METER, PHYSICS } from './config.js';
import { STATE_KO } from './fighter.js';

export const COMBAT_HIT = 1;
export const COMBAT_BLOCKED = 2;
export const COMBAT_KO = 4;
export const COMBAT_FIREBALL = 8;

function rectsOverlap(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

/**
 * The guard is a crouch: it covers mid and low strikes, but an overhead
 * (the uppercut) sails over it — jump it or step back instead. A fighter
 * already reeling in blockstun is still guarding, so it covers high too.
 */
function blockCovers(defender, move) {
  if (!defender.isBlocking()) return false;
  if (move.height === 'high') return defender.state === 'blockstun';
  return true;
}

export function createCombat() {
  const projectiles = [];

  function spawnFireball(owner, twin) {
    const move = MOVES[MOVE_FIREBALL];
    const front = owner.x + (owner.facing * owner.width) / 2;
    projectiles.push({
      x: front + owner.facing * 20,
      y: owner.y - owner.height * 0.62,
      vx: owner.facing * move.projectileSpeed,
      owner,
      damage: move.damage,
      radius: 20,
      life: 0,
    });
    if (twin) {
      // Twin Ember: a second shot riding just above the first.
      projectiles.push({
        x: front + owner.facing * 20,
        y: owner.y - owner.height * 0.62 - 44,
        vx: owner.facing * move.projectileSpeed,
        owner,
        damage: move.damage,
        radius: 20,
        life: 0,
      });
    }
    return COMBAT_FIREBALL;
  }

  function clearProjectiles() {
    projectiles.length = 0;
  }

  /**
   * Resolve one step of combat between `a` and `b`. Returns event flags and,
   * through `report`, where each landing hit struck (for sparks and shake).
   */
  function resolve(a, b, report) {
    let events = 0;
    const pairs = [[a, b], [b, a]];
    for (const [attacker, defender] of pairs) {
      const box = attacker.hitbox();
      if (box === null || attacker.attackHasHit) continue;
      const hurt = defender.hurtbox();
      if (defender.state === STATE_KO) continue;
      if (!rectsOverlap(box, hurt)) continue;
      attacker.attackHasHit = true;
      const blocked = blockCovers(defender, box.move);
      // A counter hit: the defender was still winding up their own strike.
      const counter = !blocked && defender.state === 'attack' && defender.attack !== null
        && defender.stateFrame < MOVES[defender.attack].startup;
      const outcome = defender.takeHit(box.move, blocked, attacker.def.damageScale);
      attacker.gainMeter(box.move.meter);
      const point = {
        x: defender.x - defender.facing * defender.width * 0.4,
        y: defender.y - defender.height * 0.6,
        move: box.move,
        blocked,
        counter,
        attacker,
      };
      report.push(point);
      if (blocked) {
        events |= COMBAT_BLOCKED;
      } else {
        events |= COMBAT_HIT;
        if (outcome === 'ko') events |= COMBAT_KO;
      }
    }

    // Projectiles fly, clash, and land. A clash removes two shots at once,
    // which shifts the array: re-read the slot each pass, it may be gone.
    for (let index = projectiles.length - 1; index >= 0; index -= 1) {
      const shot = projectiles[index];
      if (shot === undefined) continue;
      shot.life += 1;
      shot.x += shot.vx * (1 / 60);
      if (shot.x < -40 || shot.x > FIELD.width + 40 || shot.life > 240) {
        projectiles.splice(index, 1);
        continue;
      }
      for (const [other, otherIndex] of projectiles.map((p, i) => [p, i])) {
        if (other === shot || other.owner === shot.owner) continue;
        if (Math.abs(other.x - shot.x) < 28 && Math.abs(other.y - shot.y) < 28) {
          report.push({ x: (shot.x + other.x) / 2, y: shot.y, move: MOVES[MOVE_FIREBALL], blocked: false, clash: true });
          projectiles.splice(Math.max(index, otherIndex), 1);
          projectiles.splice(Math.min(index, otherIndex), 1);
          break;
        }
      }
      if (!projectiles.includes(shot)) continue;
      for (const defender of [a, b]) {
        if (defender === shot.owner || defender.state === STATE_KO) continue;
        const hurt = defender.hurtbox();
        const circle = { x: shot.x - shot.radius, y: shot.y - shot.radius, width: shot.radius * 2, height: shot.radius * 2 };
        if (!rectsOverlap(circle, hurt)) continue;
        projectiles.splice(projectiles.indexOf(shot), 1);
        const blocked = blockCovers(defender, MOVES[MOVE_FIREBALL]);
        const counter = !blocked && defender.state === 'attack' && defender.attack !== null
          && defender.stateFrame < MOVES[defender.attack].startup;
        const outcome = defender.takeHit(MOVES[MOVE_FIREBALL], blocked, shot.owner.def.damageScale);
        shot.owner.gainMeter(6);
        report.push({ x: shot.x, y: shot.y, move: MOVES[MOVE_FIREBALL], blocked, counter, attacker: shot.owner });
        events |= blocked ? COMBAT_BLOCKED : COMBAT_HIT;
        if (outcome === 'ko') events |= COMBAT_KO;
        break;
      }
    }
    return events;
  }

  /** Keep the fighters from standing inside each other. */
  function pushApart(a, b) {
    const gap = a.width / 2 + b.width / 2 + 8;
    const overlap = gap - Math.abs(a.x - b.x);
    if (overlap <= 0 || Math.abs(a.y - b.y) > 60) return;
    const push = overlap / 2;
    if (a.x < b.x) {
      a.x = Math.max(PHYSICS.stageLeft, a.x - push);
      b.x = Math.min(PHYSICS.stageRight, b.x + push);
    } else {
      a.x = Math.min(PHYSICS.stageRight, a.x + push);
      b.x = Math.max(PHYSICS.stageLeft, b.x - push);
    }
  }

  /** Hitstop frames for a landing hit: the punch that freezes the action. */
  function hitstopFor(reportEntry) {
    if (reportEntry.clash) return HITSTOP.medium;
    return reportEntry.move.hitstop;
  }

  return { projectiles, spawnFireball, clearProjectiles, resolve, pushApart, hitstopFor };
}
