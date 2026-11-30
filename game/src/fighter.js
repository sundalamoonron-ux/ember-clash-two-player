// One fighter: its body, its state machine and its moves. No drawing and no
// input device in here — the caller feeds a small input object each step
// ({left, right, jump, block, attack}) and this module decides what the
// fighter does. States: idle, walk, jump, block, attack, hit, blockstun,
// down (knocked down), ko, win. `stateFrame` counts steps inside the state.

import { FIELD, FIGHTERS, HEALTH, METER, PHYSICS, STEP } from './config.js';
import { MOVES, MOVE_FIREBALL } from './moves.js';

export const STATE_IDLE = 'idle';
export const STATE_WALK = 'walk';
export const STATE_JUMP = 'jump';
export const STATE_BLOCK = 'block';
export const STATE_ATTACK = 'attack';
export const STATE_HIT = 'hit';
export const STATE_BLOCKSTUN = 'blockstun';
export const STATE_DOWN = 'down';
export const STATE_KO = 'ko';
export const STATE_WIN = 'win';

function clamp(value, low, high) {
  return Math.min(high, Math.max(low, value));
}

export function createFighter(defId, side) {
  const def = FIGHTERS[defId];
  const fighter = {
    defId,
    def,
    side, // 0 starts left, 1 starts right
    x: 0,
    y: FIELD.groundY,
    vx: 0,
    vy: 0,
    facing: side === 0 ? 1 : -1,
    width: def.width,
    height: def.height,
    health: HEALTH.max,
    meter: 0,
    roundsWon: 0,
    state: STATE_IDLE,
    stateFrame: 0,
    attack: null,
    attackHasHit: false,
    attackWhiffed: false,
    bufferedAttack: null,
    bufferAge: 0,
    superShot: false,
    onGround: true,
    walkPhase: 0,
    hitstunFrames: 12,
    blockstunFrames: 10,
    idlePhase: Math.random() * 6,
  };

  function resetForRound() {
    fighter.x = side === 0 ? FIELD.width * 0.28 : FIELD.width * 0.72;
    fighter.y = FIELD.groundY;
    fighter.vx = 0;
    fighter.vy = 0;
    fighter.facing = side === 0 ? 1 : -1;
    fighter.health = HEALTH.max;
    fighter.meter = Math.min(fighter.meter, METER.max);
    fighter.state = STATE_IDLE;
    fighter.stateFrame = 0;
    fighter.attack = null;
    fighter.attackHasHit = false;
    fighter.onGround = true;
  }

  function startAttack(moveId) {
    const move = MOVES[moveId];
    if (moveId === MOVE_FIREBALL) {
      // A full meter turns the fireball into a Twin Ember: two shots at once.
      if (fighter.meter >= METER.superCost) {
        fighter.meter -= METER.superCost;
        fighter.superShot = true;
      } else if (fighter.meter >= move.cost) {
        fighter.meter -= move.cost;
        fighter.superShot = false;
      } else {
        return false;
      }
    }
    fighter.state = STATE_ATTACK;
    fighter.stateFrame = 0;
    fighter.attack = moveId;
    fighter.attackHasHit = false;
    fighter.attackWhiffed = false;
    fighter.vx = 0;
    return true;
  }

  /** True while the attack's striking frames are out. */
  function attackIsActive() {
    if (fighter.state !== STATE_ATTACK || fighter.attack === null) return false;
    const move = MOVES[fighter.attack];
    return fighter.stateFrame >= move.startup && fighter.stateFrame < move.startup + move.active;
  }

  function takeHit(move, blocked, attackerScale = 1) {
    if (blocked) {
      fighter.health = Math.max(1, fighter.health - 1); // chip damage, never a KO
      fighter.state = STATE_BLOCKSTUN;
      fighter.stateFrame = 0;
      fighter.blockstunFrames = move.blockstun;
      fighter.meter = Math.min(METER.max, fighter.meter + METER.onBlock);
      fighter.vx = (fighter.facing * -1) * 60;
      return 'blocked';
    }
    const damage = Math.max(1, Math.round(move.damage * attackerScale));
    fighter.health = Math.max(0, fighter.health - damage);
    fighter.hitstunFrames = move.hitstun;
    fighter.meter = Math.min(METER.max, fighter.meter + METER.onHitTaken);
    fighter.vx = (fighter.facing * -1) * move.knockback;
    if (fighter.health <= 0) {
      fighter.state = STATE_KO;
      fighter.stateFrame = 0;
      fighter.vy = move.launch ? -520 : -260;
      fighter.onGround = false;
      return 'ko';
    }
    if (move.knockdown) {
      fighter.state = STATE_DOWN;
      fighter.stateFrame = 0;
      fighter.vy = -300;
      fighter.onGround = false;
      return 'down';
    }
    if (move.launch) {
      fighter.state = STATE_HIT;
      fighter.stateFrame = 0;
      fighter.vy = -560;
      fighter.onGround = false;
      return 'launch';
    }
    fighter.state = STATE_HIT;
    fighter.stateFrame = 0;
    return 'hit';
  }

  function gainMeter(amount) {
    fighter.meter = Math.min(METER.max, fighter.meter + amount);
  }

  /**
   * One fixed step. `input` is {left, right, jump, block, attack} where attack
   * is a move id or null; `opponentX` is where the foe stands, for facing.
   * Returns 'fireball' on the frame the fireball leaves the hands.
   */
  function update(input, opponentX) {
    fighter.stateFrame += 1;
    const grounded = fighter.onGround;

    // Input buffering: an attack pressed while the fighter cannot act yet
    // (mid-swing, in hitstun) is held for 10 frames and comes out the
    // moment the fighter is free, instead of being swallowed.
    if (input.attack) {
      fighter.bufferedAttack = input.attack;
      fighter.bufferAge = 0;
    } else if (fighter.bufferedAttack !== null) {
      fighter.bufferAge += 1;
      if (fighter.bufferAge > 10) fighter.bufferedAttack = null;
    }

    if (grounded && fighter.state !== STATE_ATTACK && fighter.state !== STATE_HIT
      && fighter.state !== STATE_BLOCKSTUN && fighter.state !== STATE_DOWN
      && fighter.state !== STATE_KO && fighter.state !== STATE_WIN) {
      fighter.facing = opponentX > fighter.x ? 1 : -1;
    }

    switch (fighter.state) {
      case STATE_IDLE:
      case STATE_WALK: {
        if (input.block && grounded) {
          fighter.state = STATE_BLOCK;
          fighter.stateFrame = 0;
          fighter.vx = 0;
          break;
        }
        if (input.jump && grounded) {
          fighter.state = STATE_JUMP;
          fighter.stateFrame = 0;
          fighter.vy = PHYSICS.jumpVelocity;
          fighter.onGround = false;
          break;
        }
        if (input.attack) {
          if (startAttack(input.attack)) {
            fighter.bufferedAttack = null;
            break;
          }
        }
        const queued = fighter.bufferedAttack;
        if (queued) {
          fighter.bufferedAttack = null;
          if (startAttack(queued)) break;
        }
        const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
        if (dir !== 0) {
          fighter.state = STATE_WALK;
          fighter.walkPhase += STEP * 10;
          fighter.vx = dir * fighter.def.walkSpeed;
        } else {
          fighter.state = STATE_IDLE;
          fighter.vx = 0;
        }
        break;
      }
      case STATE_JUMP: {
        const queued = input.attack || fighter.bufferedAttack;
        if (queued && (queued === 'jab' || queued === 'kick')) {
          if (startAttack(queued)) {
            fighter.bufferedAttack = null;
            break;
          }
        }
        const dir = (input.right ? 1 : 0) - (input.left ? 1 : 0);
        fighter.vx = dir * fighter.def.walkSpeed * 0.85;
        break;
      }
      case STATE_BLOCK: {
        fighter.vx = 0;
        if (!input.block) {
          fighter.state = STATE_IDLE;
          fighter.stateFrame = 0;
        }
        break;
      }
      case STATE_ATTACK: {
        const move = MOVES[fighter.attack];
        const total = move.startup + move.active + move.recovery;
        // A lunging strike carries the fighter forward through its wind-up
        // and active frames, so the dash closes distance as it hits.
        if (move.lunge && fighter.onGround && fighter.stateFrame <= move.startup + move.active) {
          fighter.vx = fighter.facing * move.lunge;
        }
        if (fighter.attack === MOVE_FIREBALL && fighter.stateFrame === move.startup) {
          fighter.stateFrame += 1;
          return 'fireball';
        }
        if (fighter.stateFrame >= total) {
          fighter.state = grounded ? STATE_IDLE : STATE_JUMP;
          fighter.stateFrame = 0;
          fighter.attack = null;
        }
        break;
      }
      case STATE_HIT: {
        if (fighter.stateFrame >= fighter.hitstunFrames && fighter.onGround) {
          fighter.state = STATE_IDLE;
          fighter.stateFrame = 0;
        }
        break;
      }
      case STATE_BLOCKSTUN: {
        if (fighter.stateFrame >= fighter.blockstunFrames) {
          fighter.state = STATE_IDLE;
          fighter.stateFrame = 0;
        }
        break;
      }
      case STATE_DOWN: {
        if (fighter.onGround && fighter.stateFrame >= 34) {
          fighter.state = STATE_IDLE;
          fighter.stateFrame = 0;
        }
        break;
      }
      case STATE_KO:
      case STATE_WIN: {
        fighter.vx = 0;
        break;
      }
      default:
        break;
    }

    // Gravity and the floor.
    if (!fighter.onGround) {
      fighter.vy += PHYSICS.gravity * STEP;
      fighter.y += fighter.vy * STEP;
      if (fighter.y >= FIELD.groundY) {
        fighter.y = FIELD.groundY;
        fighter.vy = 0;
        fighter.onGround = true;
        if (fighter.state === STATE_JUMP) {
          fighter.state = STATE_IDLE;
          fighter.stateFrame = 0;
        }
        if (fighter.state === STATE_ATTACK && fighter.attack !== null) {
          // Landing mid-attack ends it.
          fighter.state = STATE_IDLE;
          fighter.stateFrame = 0;
          fighter.attack = null;
        }
      }
    }

    // Friction on the ground, then move and clamp to the stage.
    if (fighter.onGround && fighter.state !== STATE_WALK) fighter.vx *= 0.8;
    fighter.x += fighter.vx * STEP;
    fighter.x = clamp(fighter.x, PHYSICS.stageLeft, PHYSICS.stageRight);
    return null;
  }

  /** The hurtbox: the body standing on the ground (feet at y). */
  function hurtbox() {
    const crouching = fighter.state === STATE_BLOCK || fighter.state === STATE_DOWN || fighter.state === STATE_KO;
    const height = crouching ? fighter.height * 0.62 : fighter.height;
    return {
      x: fighter.x - fighter.width / 2,
      y: fighter.y - height,
      width: fighter.width,
      height,
    };
  }

  /** The strike's hitbox while the attack is active, or null. */
  function hitbox() {
    if (!attackIsActive()) return null;
    const move = MOVES[fighter.attack];
    const front = fighter.x + (fighter.facing * fighter.width) / 2;
    return {
      x: fighter.facing === 1 ? front : front - move.range,
      y: fighter.y - fighter.height * 0.82,
      width: move.range,
      height: fighter.height * 0.5,
      move,
    };
  }

  function isBlocking() {
    return fighter.state === STATE_BLOCK || fighter.state === STATE_BLOCKSTUN;
  }

  function canAct() {
    return fighter.state === STATE_IDLE || fighter.state === STATE_WALK || fighter.state === STATE_JUMP;
  }

  resetForRound();
  fighter.resetForRound = resetForRound;
  fighter.startAttack = startAttack;
  fighter.attackIsActive = attackIsActive;
  fighter.takeHit = takeHit;
  fighter.gainMeter = gainMeter;
  fighter.update = update;
  fighter.hurtbox = hurtbox;
  fighter.hitbox = hitbox;
  fighter.isBlocking = isBlocking;
  fighter.canAct = canAct;
  return fighter;
}
