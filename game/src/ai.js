// The CPU opponent: a simple, readable brain that walks into range, picks
// the move that fits the distance, blocks sometimes, jumps over sweeps and
// spends meter on a fireball from far away. It reads the same input shape the
// keyboard feeds, so a human and the CPU are interchangeable.

import { MOVE_FIREBALL, MOVE_JAB, MOVE_KICK, MOVE_SWEEP, MOVE_UPPERCUT } from './moves.js';
import { METER } from './config.js';

export function createCpuController(random) {
  let plan = null; // {kind, framesLeft}
  let thinkTimer = 0;

  function decide(me, foe) {
    const distance = Math.abs(foe.x - me.x);
    const toward = foe.x > me.x ? 1 : -1;
    const input = { left: false, right: false, jump: false, block: false, attack: null };

    if (plan !== null) {
      plan.framesLeft -= 1;
      if (plan.kind === 'walk') {
        if (toward === 1) input.right = true;
        else input.left = true;
      } else if (plan.kind === 'block') {
        input.block = true;
      } else if (plan.kind === 'jump') {
        input.jump = true;
        if (toward === 1) input.right = true;
        else input.left = true;
      } else if (plan.kind === 'attack') {
        input.attack = plan.move;
      }
      if (plan.framesLeft <= 0) plan = null;
      return input;
    }

    thinkTimer -= 1;
    if (thinkTimer > 0) return input;
    thinkTimer = 4 + Math.floor(random() * 6);

    const foeAttacking = foe.state === 'attack';
    const roll = random();

    // A foe winding up close: sometimes hold a block, sometimes jump away.
    if (foeAttacking && distance < 170 && roll < 0.45) {
      plan = { kind: 'block', framesLeft: 14 + Math.floor(random() * 10) };
      return decide(me, foe);
    }
    // Far away with a full meter: throw a fireball.
    if (distance > 320 && me.meter >= METER.fireballCost && roll < 0.6) {
      plan = { kind: 'attack', move: MOVE_FIREBALL, framesLeft: 1 };
      return decide(me, foe);
    }
    // In sweep range and the foe is close: sweep, uppercut or kick by distance.
    if (distance < 150) {
      if (foe.y < 560 && roll < 0.3) {
        plan = { kind: 'attack', move: MOVE_UPPERCUT, framesLeft: 1 };
      } else if (distance < 100 && roll < 0.55) {
        plan = { kind: 'attack', move: MOVE_JAB, framesLeft: 1 };
      } else if (roll < 0.75) {
        plan = { kind: 'attack', move: MOVE_KICK, framesLeft: 1 };
      } else {
        plan = { kind: 'attack', move: MOVE_SWEEP, framesLeft: 1 };
      }
      return decide(me, foe);
    }
    // Mid range: close in, occasionally with a hop.
    if (roll < 0.12) {
      plan = { kind: 'jump', framesLeft: 20 };
    } else {
      plan = { kind: 'walk', framesLeft: 10 + Math.floor(random() * 18) };
    }
    return decide(me, foe);
  }

  return { decide };
}
