// The match itself: rounds, the clock, hitstop, KO slow motion and the
// banners — the rules that sit above two fighters. The live game and the
// screenshot scenes both step through here, so a staged frame is a frame the
// real game can reach. Sounds are optional: pass null and it plays silent.

import { FIELD, HEALTH, METER, ROUND_TIME, ROUNDS_TO_WIN, STEP } from './config.js';
import { createFighter, STATE_KO, STATE_WIN } from './fighter.js';
import { COMBAT_BLOCKED, COMBAT_FIREBALL, COMBAT_HIT, COMBAT_KO, createCombat } from './combat.js';
import { createParticles } from './particles.js';
import { createCpuController } from './ai.js';
import { MOVE_FIREBALL } from './moves.js';

export const PHASE_INTRO = 'intro';
export const PHASE_PLAY = 'play';
export const PHASE_ROUND_END = 'roundEnd';
export const PHASE_MATCH_END = 'matchEnd';

const INTRO_FRAMES = 100;
const ROUND_END_FRAMES = 150;

export function createMatch({ mode, random, sounds }) {
  const fighters = [createFighter('kira', 0), createFighter('bram', 1)];
  const combat = createCombat();
  const particles = createParticles(random);
  const cpu = mode === 'cpu' ? createCpuController(random) : null;

  const match = {
    fighters,
    combat,
    particles,
    cpu,
    mode,
    round: 1,
    timeLeft: ROUND_TIME,
    phase: PHASE_INTRO,
    phaseFrame: 0,
    introFrame: 0,
    roundEndFrame: 0,
    roundBanner: '',
    roundSub: '',
    roundWinner: null,
    matchWinner: null,
    matchLoser: null,
    hitstop: 0,
    shake: 0,
    slowmo: 0,
    ghostHealth: [HEALTH.max, HEALTH.max],
    ambientTimer: 0,
    floaters: [],
    combo: { attacker: null, count: 0, timer: 0 },
  };

  function startRound() {
    for (const fighter of fighters) fighter.resetForRound();
    combat.clearProjectiles();
    match.timeLeft = ROUND_TIME;
    match.phase = PHASE_INTRO;
    match.phaseFrame = 0;
    match.introFrame = 0;
    match.roundEndFrame = 0;
    match.roundWinner = null;
    match.hitstop = 0;
    match.shake = 0;
    match.slowmo = 0;
    match.ghostHealth = [fighters[0].health, fighters[1].health];
    match.floaters = [];
    match.combo = { attacker: null, count: 0, timer: 0 };
    if (sounds) sounds.round();
  }

  function startMatch() {
    fighters[0].roundsWon = 0;
    fighters[1].roundsWon = 0;
    match.round = 1;
    match.matchWinner = null;
    match.matchLoser = null;
    startRound();
  }

  function endRound(winner, reason) {
    const loser = winner === fighters[0] ? fighters[1] : fighters[0];
    winner.roundsWon += 1;
    winner.state = STATE_WIN;
    winner.stateFrame = 0;
    match.roundWinner = winner;
    match.roundBanner = reason === 'time' ? 'TIME UP!' : 'K.O.!';
    match.roundSub = `${winner.def.name} takes round ${match.round}`;
    match.phase = PHASE_ROUND_END;
    match.phaseFrame = 0;
    match.roundEndFrame = 0;
    match.hitstop = 0;
    if (reason === 'ko') {
      match.slowmo = 55;
      if (sounds) sounds.ko();
    } else if (sounds) {
      sounds.bell();
    }
  }

  function endMatch() {
    match.matchWinner = match.roundWinner;
    match.matchLoser = match.matchWinner === fighters[0] ? fighters[1] : fighters[0];
    match.phase = PHASE_MATCH_END;
    match.phaseFrame = 0;
  }

  function playStep(input1, input2) {
    const [p1, p2] = fighters;

    // Hitstop freezes the fighters (not the sparks) for a few frames.
    if (match.hitstop > 0) {
      match.hitstop -= 1;
      particles.update(STEP);
      return;
    }

    const wasGround = [p1.onGround, p2.onGround];
    const fired1 = p1.update(input1, p2.x);
    const fired2 = p2.update(input2, p1.x);
    if (fired1 === 'fireball') {
      const twin = p1.superShot;
      p1.superShot = false;
      combat.spawnFireball(p1, twin);
      if (twin) match.floaters.push({ x: p1.x, y: p1.y - p1.height - 30, text: 'TWIN EMBER!', life: 0.9, maxLife: 0.9, color: '#ffe066', size: 30 });
      if (sounds) sounds.fireball();
    }
    if (fired2 === 'fireball') {
      const twin = p2.superShot;
      p2.superShot = false;
      combat.spawnFireball(p2, twin);
      if (twin) match.floaters.push({ x: p2.x, y: p2.y - p2.height - 30, text: 'TWIN EMBER!', life: 0.9, maxLife: 0.9, color: '#ffe066', size: 30 });
      if (sounds) sounds.fireball();
    }
    // Dust where a fighter lands after being airborne.
    for (let i = 0; i < 2; i += 1) {
      if (!wasGround[i] && fighters[i].onGround) particles.dust(fighters[i].x, FIELD.groundY);
    }
    combat.pushApart(p1, p2);

    const report = [];
    const events = combat.resolve(p1, p2, report);
    for (const hit of report) {
      if (hit.clash) {
        particles.hitSpark(hit.x, hit.y, true);
        if (sounds) sounds.heavy();
        continue;
      }
      if (hit.blocked) {
        particles.blockChip(hit.x, hit.y);
        if (sounds) sounds.block();
      } else {
        // Combo: consecutive unblocked hits by the same attacker, each one
        // refreshing a short window, so a juggle or a pressure string counts.
        if (match.combo.attacker === hit.attacker && match.combo.timer > 0) match.combo.count += 1;
        else match.combo = { attacker: hit.attacker, count: 1, timer: 0 };
        match.combo.timer = 50;
        const damage = Math.max(1, Math.round(hit.move.damage * hit.attacker.def.damageScale));
        match.floaters.push({ x: hit.x, y: hit.y - 30, text: `-${damage}`, life: 0.8, maxLife: 0.8, color: hit.move.damage >= 12 ? '#ff7a2f' : '#fff3e0', size: hit.move.damage >= 12 ? 30 : 24 });
        if (hit.counter) {
          match.floaters.push({ x: hit.x, y: hit.y - 64, text: 'COUNTER!', life: 0.9, maxLife: 0.9, color: '#ffe066', size: 26 });
        }
        if (match.combo.count >= 2) {
          match.floaters.push({ x: hit.attacker.x, y: hit.attacker.y - hit.attacker.height - 44, text: `${match.combo.count} HITS!`, life: 0.9, maxLife: 0.9, color: '#ffe066', size: 30 });
        }
        particles.hitSpark(hit.x, hit.y, hit.move.damage >= 12);
        match.shake = Math.max(match.shake, hit.move.shake);
        if (sounds) {
          if (hit.move.damage >= 12) sounds.heavy();
          else if (hit.move.damage >= 9) sounds.kick();
          else sounds.jab();
        }
      }
      match.hitstop = Math.max(match.hitstop, combat.hitstopFor(hit));
    }

    // Fireball trails.
    for (const shot of combat.projectiles) {
      particles.emberTrail(shot.x - Math.sign(shot.vx) * 14, shot.y + (random() - 0.5) * 10);
    }

    match.timeLeft -= STEP;
    if (match.timeLeft <= 0) {
      match.timeLeft = 0;
      if (p1.health === p2.health) {
        // A drawn round: replay it, no one scores.
        match.roundBanner = 'DRAW!';
        match.roundSub = 'The round is replayed';
        match.phase = PHASE_ROUND_END;
        match.phaseFrame = 0;
        match.roundEndFrame = 0;
        match.roundWinner = null;
        if (sounds) sounds.bell();
      } else {
        endRound(p1.health > p2.health ? p1 : p2, 'time');
      }
      return;
    }
    if (events & COMBAT_KO) {
      const winner = p1.health > 0 ? p1 : p2;
      endRound(winner, 'ko');
    }
  }

  /** One fixed step of the match, whatever phase it is in. */
  function step(input1, input2) {
    match.phaseFrame += 1;
    match.shake = Math.max(0, match.shake - 0.6);
    if (match.slowmo > 0) {
      match.slowmo -= 1;
      particles.update(STEP * 0.3);
      return;
    }

    // Ambient embers drift over the rooftops in every phase.
    match.ambientTimer -= STEP;
    if (match.ambientTimer <= 0) {
      match.ambientTimer = 0.4;
      particles.ambientEmber();
    }
    particles.update(STEP);

    // The ghost health bar trails the real one.
    for (let i = 0; i < 2; i += 1) {
      const target = fighters[i].health;
      if (match.ghostHealth[i] > target) match.ghostHealth[i] = Math.max(target, match.ghostHealth[i] - STEP * 26);
      else match.ghostHealth[i] = target;
    }

    // Floating damage numbers rise and fade; the combo window ticks down.
    for (const floater of match.floaters) floater.life -= STEP;
    match.floaters = match.floaters.filter((floater) => floater.life > 0);
    if (match.combo.timer > 0) {
      match.combo.timer -= 1;
      if (match.combo.timer === 0) match.combo = { attacker: null, count: 0, timer: 0 };
    }

    if (match.phase === PHASE_INTRO) {
      match.introFrame += 1;
      if (match.introFrame === 56 && sounds) sounds.bell();
      if (match.introFrame >= INTRO_FRAMES) {
        match.phase = PHASE_PLAY;
        match.phaseFrame = 0;
      }
      return;
    }
    if (match.phase === PHASE_ROUND_END) {
      match.roundEndFrame += 1;
      for (const fighter of fighters) {
        if (fighter.state === STATE_KO) {
          fighter.stateFrame += 1;
          fighter.x += fighter.vx * STEP;
          fighter.vx *= 0.9;
        }
      }
      if (match.roundEndFrame >= ROUND_END_FRAMES) {
        if (match.roundWinner !== null && match.roundWinner.roundsWon >= ROUNDS_TO_WIN) {
          endMatch();
        } else {
          match.round += 1;
          startRound();
        }
      }
      return;
    }
    if (match.phase === PHASE_MATCH_END) return;
    playStep(input1, input2);
  }

  /** The view the renderer draws: plain data, no functions the renderer needs. */
  function viewState() {
    return {
      screen: match.phase === PHASE_INTRO ? 'intro'
        : match.phase === PHASE_PLAY ? 'play'
        : match.phase === PHASE_ROUND_END ? 'roundEnd'
        : 'matchEnd',
      fighters,
      projectiles: combat.projectiles,
      particles,
      floaters: match.floaters,
      combo: match.combo,
      timeLeft: match.timeLeft,
      ghostHealth: match.ghostHealth,
      round: match.round,
      introFrame: match.introFrame,
      roundEndFrame: match.roundEndFrame,
      roundBanner: match.roundBanner,
      roundSub: match.roundSub,
      winner: match.matchWinner,
      loser: match.matchLoser,
      shake: match.shake,
    };
  }

  startMatch();
  match.startMatch = startMatch;
  match.startRound = startRound;
  match.step = step;
  match.viewState = viewState;
  return match;
}
