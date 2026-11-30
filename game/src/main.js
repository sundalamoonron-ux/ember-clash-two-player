// Boot and the one loop: input is read every frame, the match advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between screens: title,
// help, the match itself (intro, play, round end, match end) and paused.
//
// ?seed=N fixes the match's random stream. ?shot=title|fight|special|ko
// (with &seed=N) stages that scene instead of running the loop, paints it
// twice and sets window.__shotReady for a screenshot.
//
// On the title screen Space starts a 2-player match (1 and 2 pick the mode,
// the buttons do the same with the mouse). After a match ends, Space starts
// a rematch and R starts one too; T goes back to the title screen.

import { RECORD_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { createMatch, PHASE_MATCH_END, PHASE_PLAY } from './match.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_HELP, SCREEN_PAUSED, SCREEN_TITLE } from './render.js';
import { createSoundBank } from './audio.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const random = createRandom(seed);
const renderer = createRenderer(canvas);
const sounds = createSoundBank();

function readRecord() {
  try {
    const raw = window.localStorage.getItem(RECORD_KEY);
    if (!raw) return { played: 0, wins: 0 };
    const parsed = JSON.parse(raw);
    return { played: parsed.played | 0, wins: parsed.wins | 0 };
  } catch {
    return { played: 0, wins: 0 };
  }
}

function saveRecord(record) {
  try {
    window.localStorage.setItem(RECORD_KEY, JSON.stringify(record));
  } catch {
    // Storage can be off (private windows): the record then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, seed);
  let painted = 0;
  function paint() {
    renderer.draw(scene);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let mode = 'versus';
  let match = createMatch({ mode, random, sounds });
  let record = readRecord();
  let pausedFrom = PHASE_PLAY;
  let cWasHeld = false;
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startMatch(nextMode) {
    mode = nextMode;
    match = createMatch({ mode, random: createRandom(Math.floor(Math.random() * 4294967296)), sounds });
    screen = 'intro';
    announce(`Round 1. ${match.fighters[0].def.name} versus ${match.fighters[1].def.name}. Fight!`);
  }

  function openTitle() {
    screen = SCREEN_TITLE;
    announce('Ember Clash. Choose 2 players or versus CPU.');
  }

  function finishMatch() {
    record.played += 1;
    if (match.matchWinner === match.fighters[0]) record.wins += 1;
    saveRecord(record);
    announce(`${match.matchWinner.def.name} wins the match ${match.matchWinner.roundsWon} to ${match.matchLoser.roundsWon}. Press Space or R for a rematch.`);
  }

  function buttonAt(point, buttons) {
    if (!point || !buttons) return null;
    for (const button of buttons) {
      if (point.x >= button.x && point.x <= button.x + button.width
        && point.y >= button.y && point.y <= button.y + button.height) return button.id;
    }
    return null;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const actions = input.takeActions();
    const modeRequest = input.takeModeRequest();
    const click = input.takeClick();
    const cHeld = input.isHeld('KeyC');
    if (cHeld && !cWasHeld && (screen === SCREEN_TITLE || screen === SCREEN_HELP)) {
      screen = screen === SCREEN_TITLE ? SCREEN_HELP : SCREEN_TITLE;
    }
    cWasHeld = cHeld;
    if (actions & ACTION_CONFIRM) sounds.unlock();

    if (screen === SCREEN_TITLE) {
      if (modeRequest === 'versus') startMatch('versus');
      else if (modeRequest === 'cpu') startMatch('cpu');
      else if (actions & ACTION_CONFIRM) startMatch('versus');
      else if (click) {
        const hit = buttonAt(click, renderer.titleButtons());
        if (hit === 'versus') startMatch('versus');
        else if (hit === 'cpu') startMatch('cpu');
        else if (hit === 'help') screen = SCREEN_HELP;
      }
      const view = match.viewState();
      renderer.draw({ ...view, screen: SCREEN_TITLE, record, titleButtons: [] });
      return;
    }
    if (screen === SCREEN_HELP) {
      if (actions & ACTION_CONFIRM && click) screen = SCREEN_TITLE;
      renderer.draw({ screen: SCREEN_HELP, fighters: match.fighters, projectiles: [], particles: match.particles, timeLeft: 60, ghostHealth: [100, 100], round: 1, introFrame: 0, roundEndFrame: 0, roundBanner: '', roundSub: '', winner: null, loser: null, shake: 0, floaters: [], combo: null });
      return;
    }

    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PAUSED) {
        screen = pausedFrom;
        announce('Playing.');
      } else if (screen === 'play' || screen === 'intro') {
        pausedFrom = screen;
        screen = SCREEN_PAUSED;
        announce('Paused.');
      }
    }

    if (screen === SCREEN_PAUSED) {
      const view = match.viewState();
      renderer.draw({ ...view, screen: SCREEN_PAUSED });
      return;
    }

    const view = match.viewState();
    if (view.screen === 'matchEnd' && match.phase === PHASE_MATCH_END && !match.counted) {
      match.counted = true;
      finishMatch();
    }

    if (actions & ACTION_CONFIRM || input.isHeld('KeyR')) {
      if (view.screen === 'matchEnd') {
        startMatch(mode);
        return;
      }
    }
    if (input.isHeld('KeyT') && view.screen === 'matchEnd') {
      openTitle();
      return;
    }

    const input1 = input.playerInput(0);
    const input2 = mode === 'cpu' && match.cpu
      ? match.cpu.decide(match.fighters[1], match.fighters[0], match.combat.projectiles)
      : input.playerInput(1);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    while (accumulator >= STEP) {
      match.step(input1, input2);
      accumulator -= STEP;
    }
    screen = match.viewState().screen;
    renderer.draw(match.viewState());
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && (screen === 'play' || screen === 'intro')) {
      pausedFrom = screen;
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Ember Clash. Two-player fighting on a lantern rooftop. Choose 2 players or versus CPU.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
