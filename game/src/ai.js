// The CPU opponent: a reactive brain that reads the fight instead of rolling
// dice. It thinks in bursts — a reaction delay of a few frames, then a plan
// it commits to — so it feels like a person: it blocks a strike it sees
// coming, ducks under nothing (it knows the uppercut is an overhead and
// jumps it), anti-airs a jump-in, punishes a whiffed recovery, spaces
// itself to the range its fighter wants, and spends meter on a fireball
// from far away. It still makes mistakes: one decision in eight is a
// random move, and its reactions are never frame-perfect, so a human can
// bait it, condition it and beat it. It reads the same input shape the
// keyboard feeds, so a human and the CPU are interchangeable.

import { MOVE_DASH, MOVE_FIREBALL, MOVE_JAB, MOVE_KICK, MOVE_SWEEP, MOVE_UPPERCUT, MOVES } from './moves.js';
import { METER } from './config.js';

/** Frames a block is held once the CPU decides to guard. */
const BLOCK_HOLD = [12, 22];
/** Frames the CPU waits between decisions: its reaction time. */
const REACTION = [6, 12];
/** One decision in this many is a deliberate mistake. */
const MISTAKE_CHANCE = 0.12;

export function createCpuController(random) {
  let plan = null; // {kind: 'walk'|'block'|'jump'|'attack'|'idle', dir, move, framesLeft}
  let reaction = 0;

  function pickWeighted(entries) {
    let total = 0;
    for (const [, weight] of entries) total += weight;
    let roll = random() * total;
    for (const [value, weight] of entries) {
      roll -= weight;
      if (roll <= 0) return value;
    }
    return entries[entries.length - 1][0];
  }

  function setPlan(next) {
    plan = next;
    reaction = REACTION[0] + Math.floor(random() * (REACTION[1] - REACTION[0] + 1));
  }

  function planInput(me, foe) {
    const input = { left: false, right: false, jump: false, block: false, attack: null };
    const toward = foe.x > me.x ? 1 : -1;
    if (plan === null) return input;
    plan.framesLeft -= 1;
    if (plan.kind === 'walk') {
      if (plan.dir === 1) input.right = true;
      else input.left = true;
    } else if (plan.kind === 'block') {
      input.block = true;
    } else if (plan.kind === 'jump') {
      input.jump = true;
      if (plan.dir === 1) input.right = true;
      else if (plan.dir === -1) input.left = true;
    } else if (plan.kind === 'attack') {
      input.attack = plan.move;
    }
    if (plan.framesLeft <= 0) plan = null;
    return input;
  }

  /** True while the foe's strike is out and could reach us. */
  function foeStrikeThreatens(me, foe) {
    if (foe.state !== 'attack' || foe.attack === null) return false;
    const move = MOVES[foe.attack];
    const distance = Math.abs(foe.x - me.x);
    return foe.stateFrame >= move.startup && distance < move.range + foe.width / 2 + me.width / 2 + 30;
  }

  /** True while the foe is finishing a move and cannot guard yet. */
  function foeIsRecovering(foe) {
    if (foe.state !== 'attack' || foe.attack === null) return false;
    const move = MOVES[foe.attack];
    return foe.stateFrame > move.startup + move.active;
  }

  function decide(me, foe, projectiles) {
    const distance = Math.abs(foe.x - me.x);
    const toward = foe.x > me.x ? 1 : -1;
    const away = -toward;
    const cornered = me.x < 150 || me.x > 1130;

    if (plan !== null) return planInput(me, foe);
    if (reaction > 0) {
      reaction -= 1;
      return { left: false, right: false, jump: false, block: false, attack: null };
    }
    if (me.state === 'hit' || me.state === 'blockstun' || me.state === 'down' || me.state === 'ko') {
      return { left: false, right: false, jump: false, block: false, attack: null };
    }

    // A fireball is flying at us: jump it if there is room, else guard.
    const incoming = (projectiles || []).find((shot) => shot.owner !== me
      && Math.sign(shot.vx) === toward && Math.abs(shot.x - me.x) < 300);
    if (incoming && distance > 130) {
      setPlan({ kind: 'jump', dir: toward, framesLeft: 20 });
      return decide(me, foe, projectiles);
    }
    if (incoming) {
      setPlan({ kind: 'block', framesLeft: 12 });
      return decide(me, foe, projectiles);
    }

    // The foe is winding up an uppercut: it is an overhead, it beats a
    // crouching guard, so jump away instead of blocking.
    if (foe.state === 'attack' && foe.attack === MOVE_UPPERCUT && distance < 150) {
      setPlan({ kind: 'jump', dir: away, framesLeft: 20 });
      return decide(me, foe, projectiles);
    }
    // The foe's strike is out and can reach us: guard, most of the time.
    if (foeStrikeThreatens(me, foe) && random() < 0.72) {
      setPlan({ kind: 'block', framesLeft: BLOCK_HOLD[0] + Math.floor(random() * (BLOCK_HOLD[1] - BLOCK_HOLD[0] + 1)) });
      return decide(me, foe, projectiles);
    }
    // The foe jumped in at us: meet them with an uppercut.
    if (!foe.onGround && foe.y < 560 && distance < 150 && random() < 0.6) {
      setPlan({ kind: 'attack', move: MOVE_UPPERCUT, framesLeft: 1 });
      return decide(me, foe, projectiles);
    }
    // The foe whiffed and is stuck in recovery: punish with the long kick.
    if (foeIsRecovering(foe) && distance < 175) {
      setPlan({ kind: 'attack', move: distance < 140 ? MOVE_SWEEP : MOVE_KICK, framesLeft: 1 });
      return decide(me, foe, projectiles);
    }
    // Cornered: jump back toward the middle of the roof.
    if (cornered && random() < 0.5) {
      setPlan({ kind: 'jump', dir: toward, framesLeft: 20 });
      return decide(me, foe, projectiles);
    }

    // A mistake: one decision in eight is a random move, not the right one.
    if (random() < MISTAKE_CHANCE) {
      setPlan({ kind: 'attack', move: pickWeighted([[MOVE_JAB, 3], [MOVE_KICK, 3], [MOVE_SWEEP, 2], [MOVE_DASH, 2]]), framesLeft: 1 });
      return decide(me, foe, projectiles);
    }

    // Full meter from far away: spend it on a Twin Ember.
    if (distance > 240 && me.meter >= METER.superCost && random() < 0.55) {
      setPlan({ kind: 'attack', move: MOVE_FIREBALL, framesLeft: 1 });
      return decide(me, foe, projectiles);
    }
    // Far away with meter to burn: throw a fireball.
    if (distance > 320 && me.meter >= METER.fireballCost && random() < 0.5) {
      setPlan({ kind: 'attack', move: MOVE_FIREBALL, framesLeft: 1 });
      return decide(me, foe, projectiles);
    }

    // In range: pick the move the distance calls for.
    if (distance < 100) {
      setPlan({ kind: 'attack', move: pickWeighted([[MOVE_JAB, 35], [MOVE_KICK, 30], [MOVE_SWEEP, 20], [MOVE_UPPERCUT, 15]]), framesLeft: 1 });
      return decide(me, foe, projectiles);
    }
    if (distance < 170) {
      setPlan({ kind: 'attack', move: pickWeighted([[MOVE_KICK, 40], [MOVE_SWEEP, 25], [MOVE_JAB, 20], [MOVE_UPPERCUT, 15]]), framesLeft: 1 });
      return decide(me, foe, projectiles);
    }
    if (distance < 280) {
      const roll = random();
      if (roll < 0.45) {
        setPlan({ kind: 'attack', move: MOVE_DASH, framesLeft: 1 });
      } else if (roll < 0.65) {
        setPlan({ kind: 'jump', dir: toward, framesLeft: 20 });
      } else {
        setPlan({ kind: 'walk', dir: toward, framesLeft: 10 + Math.floor(random() * 14) });
      }
      return decide(me, foe, projectiles);
    }
    // Out of range: close in, sometimes with a hop.
    if (random() < 0.15) {
      setPlan({ kind: 'jump', dir: toward, framesLeft: 20 });
    } else {
      setPlan({ kind: 'walk', dir: toward, framesLeft: 10 + Math.floor(random() * 18) });
    }
    return decide(me, foe, projectiles);
  }

  return { decide };
}
