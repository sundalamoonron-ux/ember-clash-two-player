// The screenshot scenes behind ?shot=title|fight|special|ko. Each one plays
// the real rules forward from a fresh match for a fixed, seeded script —
// walking in, trading blows, throwing a fireball, landing a KO — and freezes
// the frame the game itself reaches, so the picture is what a short match
// really looks like and the same seed always gives the same frame.

import { FIELD } from './config.js';
import { createRandom } from './random.js';
import { createMatch, PHASE_PLAY, PHASE_ROUND_END } from './match.js';
import { MOVE_FIREBALL, MOVE_KICK, MOVE_UPPERCUT } from './moves.js';

const IDLE = { left: false, right: false, jump: false, block: false, attack: null };
const MAX_STEPS = 2400;

function freshMatch(seed) {
  return createMatch({ mode: 'versus', random: createRandom(seed), sounds: null });
}

/** Step until `done(match)` is true or the step budget runs out. */
function runUntil(match, done, drive) {
  for (let step = 0; step < MAX_STEPS; step += 1) {
    const [input1, input2] = drive(step, match);
    match.step(input1, input2);
    if (done(match, step)) return true;
  }
  return false;
}

/** Walk the fighters together until they are `gap` apart, then stop. */
function walkTogether(match, gap) {
  const [p1, p2] = match.fighters;
  if (Math.abs(p2.x - p1.x) <= gap) return [IDLE, IDLE];
  return [
    { ...IDLE, right: true },
    { ...IDLE, left: true },
  ];
}

function stageTitle(seed) {
  const match = freshMatch(seed);
  return {
    screen: 'title',
    fighters: match.fighters,
    projectiles: [],
    particles: match.particles,
    timeLeft: 60,
    ghostHealth: [100, 100],
    round: 1,
    introFrame: 0,
    roundEndFrame: 0,
    roundBanner: '',
    roundSub: '',
    winner: null,
    loser: null,
    shake: 0,
    record: { played: 0, wins: 0 },
    titleButtons: [],
  };
}

function stageFight(seed) {
  const match = freshMatch(seed);
  const [p1, p2] = match.fighters;
  let kicked = false;
  const landed = runUntil(
    match,
    (m) => m.hitstop > 0,
    (step, m) => {
      if (m.phase !== PHASE_PLAY) return [IDLE, IDLE];
      if (!kicked && Math.abs(p2.x - p1.x) <= 130) {
        kicked = true;
        return [{ ...IDLE, attack: MOVE_KICK }, IDLE];
      }
      if (kicked) return [IDLE, IDLE];
      return walkTogether(m, 130);
    },
  );
  if (!landed) {
    // Fallback: pose the exchange directly and let the real combat land it.
    p1.x = FIELD.width / 2 - 90;
    p2.x = FIELD.width / 2 + 40;
    p1.facing = 1;
    p2.facing = -1;
    p1.startAttack(MOVE_KICK);
    for (let step = 0; step < 40 && match.hitstop === 0; step += 1) match.step(IDLE, IDLE);
  }
  return match.viewState();
}

function stageSpecial(seed) {
  const match = freshMatch(seed);
  const [p1, p2] = match.fighters;
  p1.gainMeter(100);
  let thrown = false;
  runUntil(
    match,
    (m) => m.combat.projectiles.length > 0 && m.combat.projectiles[0].x > 560 && m.combat.projectiles[0].x < 720,
    (step, m) => {
      if (m.phase !== PHASE_PLAY) return [IDLE, IDLE];
      if (!thrown && Math.abs(p2.x - p1.x) <= 430) {
        thrown = true;
        return [{ ...IDLE, attack: MOVE_FIREBALL }, { ...IDLE, block: true }];
      }
      if (thrown) return [IDLE, { ...IDLE, block: true }];
      return [
        { ...IDLE, right: true },
        { ...IDLE, left: true },
      ];
    },
  );
  return match.viewState();
}

function stageKo(seed) {
  const match = freshMatch(seed);
  const [p1, p2] = match.fighters;
  p2.health = 8;
  match.ghostHealth = [100, 8];
  let struck = false;
  runUntil(
    match,
    (m) => m.phase === PHASE_ROUND_END && m.roundEndFrame >= 22,
    (step, m) => {
      if (m.phase === PHASE_ROUND_END) return [IDLE, IDLE];
      if (m.phase !== PHASE_PLAY) return [IDLE, IDLE];
      if (!struck && Math.abs(p2.x - p1.x) <= 100) {
        struck = true;
        return [{ ...IDLE, attack: MOVE_UPPERCUT }, IDLE];
      }
      if (struck) return [IDLE, IDLE];
      return walkTogether(m, 100);
    },
  );
  return match.viewState();
}

/**
 * Set the match to the named scene (title, fight, special or ko; any other
 * name is title) and return the view the renderer draws.
 */
export function stageShot(name, seed) {
  if (name === 'fight') return stageFight(seed);
  if (name === 'special') return stageSpecial(seed);
  if (name === 'ko') return stageKo(seed);
  return stageTitle(seed);
}
