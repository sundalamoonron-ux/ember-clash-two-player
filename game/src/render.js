// Drawing only: the match state and the current screen in, pixels out. The
// 1280x720 playfield is scaled to fit the window and centred, the margin
// filled with the backdrop colour. Every fighter is drawn from flat vector
// shapes — no image files — so the two read apart at a glance: Kira the slim
// ember fox, Bram the wide stone badger.

import { FIELD, FIGHTERS, HEALTH, METER, PALETTE, ROUND_TIME } from './config.js';
import { MOVES } from './moves.js';
import { STATE_ATTACK, STATE_BLOCK, STATE_BLOCKSTUN, STATE_DOWN, STATE_HIT, STATE_JUMP, STATE_KO, STATE_WALK, STATE_WIN } from './fighter.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_HELP = 'help';
export const SCREEN_INTRO = 'intro';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_ROUND_END = 'roundEnd';
export const SCREEN_MATCH_END = 'matchEnd';

const LANTERNS = [
  { x: 90, y: 150, r: 26, sway: 0.9, color: '#d9382b' },
  { x: 210, y: 120, r: 20, sway: 1.3, color: '#f2c94c' },
  { x: 330, y: 165, r: 24, sway: 0.7, color: '#d9382b' },
  { x: 950, y: 130, r: 22, sway: 1.1, color: '#f2c94c' },
  { x: 1070, y: 160, r: 26, sway: 0.8, color: '#d9382b' },
  { x: 1180, y: 120, r: 19, sway: 1.4, color: '#f2c94c' },
];

const SKYLINE_FAR = [0, 90, 150, 210, 300, 380, 470, 560, 640, 730, 820, 900, 990, 1080, 1170, 1280];
const SKYLINE_FAR_H = [150, 210, 170, 240, 190, 260, 200, 230, 180, 250, 195, 235, 175, 245, 190, 160];
const SKYLINE_NEAR = [0, 140, 260, 420, 560, 700, 860, 1000, 1140, 1280];
const SKYLINE_NEAR_H = [90, 130, 100, 150, 110, 140, 95, 135, 105, 90];

function roundRect(context, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  context.beginPath();
  context.moveTo(x + r, y);
  context.arcTo(x + width, y, x + width, y + height, r);
  context.arcTo(x + width, y + height, x, y + height, r);
  context.arcTo(x, y + height, x, y, r);
  context.arcTo(x, y, x + width, y, r);
  context.closePath();
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  let time = 0;
  let lastTitleButtons = [];

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  const fonts = new Map();
  function text(value, x, y, size, color, align, weight) {
    const key = `${size}|${weight || ''}`;
    if (!fonts.has(key)) fonts.set(key, `${weight ? `${weight} ` : ''}${size}px ${'"Trebuchet MS", "Segoe UI", system-ui, sans-serif'}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function drawStage() {
    const sky = context.createLinearGradient(0, 0, 0, FIELD.groundY);
    sky.addColorStop(0, PALETTE.skyTop);
    sky.addColorStop(0.55, PALETTE.skyMid);
    sky.addColorStop(1, PALETTE.skyLow);
    context.fillStyle = sky;
    context.fillRect(0, 0, FIELD.width, FIELD.groundY);

    // Low sun sinking behind the roofs.
    const sun = context.createRadialGradient(640, 520, 10, 640, 520, 190);
    sun.addColorStop(0, 'rgba(255, 233, 176, 0.95)');
    sun.addColorStop(0.35, 'rgba(255, 180, 90, 0.55)');
    sun.addColorStop(1, 'rgba(255, 180, 90, 0)');
    context.fillStyle = sun;
    context.fillRect(380, 260, 520, 380);
    context.fillStyle = PALETTE.moon;
    context.beginPath();
    context.arc(640, 520, 52, 0, Math.PI * 2);
    context.fill();

    // Rooftop skylines, far then near.
    context.fillStyle = PALETTE.skylineFar;
    for (let i = 0; i < SKYLINE_FAR.length - 1; i += 1) {
      const w = SKYLINE_FAR[i + 1] - SKYLINE_FAR[i];
      context.fillRect(SKYLINE_FAR[i], FIELD.groundY - SKYLINE_FAR_H[i], w, SKYLINE_FAR_H[i]);
    }
    context.fillStyle = PALETTE.skylineNear;
    for (let i = 0; i < SKYLINE_NEAR.length - 1; i += 1) {
      const w = SKYLINE_NEAR[i + 1] - SKYLINE_NEAR[i];
      context.fillRect(SKYLINE_NEAR[i], FIELD.groundY - SKYLINE_NEAR_H[i], w, SKYLINE_NEAR_H[i]);
    }
    // A few lit windows in the near roofs.
    context.fillStyle = 'rgba(255, 201, 76, 0.75)';
    for (let i = 0; i < 26; i += 1) {
      const wx = 30 + ((i * 97) % 1220);
      const wy = FIELD.groundY - 40 - ((i * 53) % 90);
      context.fillRect(wx, wy, 10, 12);
    }

    // Lantern strings swaying gently.
    context.strokeStyle = 'rgba(20, 12, 26, 0.9)';
    context.lineWidth = 3;
    context.beginPath();
    context.moveTo(40, 96);
    context.quadraticCurveTo(640, 210, 1240, 96);
    context.stroke();
    for (const lantern of LANTERNS) {
      const sway = Math.sin(time * lantern.sway + lantern.x) * 7;
      const lx = lantern.x + sway;
      const ly = lantern.y + Math.abs(Math.sin(time * lantern.sway)) * 3;
      const glow = context.createRadialGradient(lx, ly, 4, lx, ly, lantern.r * 2.6);
      glow.addColorStop(0, 'rgba(255, 179, 71, 0.5)');
      glow.addColorStop(1, 'rgba(255, 179, 71, 0)');
      context.fillStyle = glow;
      context.fillRect(lx - lantern.r * 2.6, ly - lantern.r * 2.6, lantern.r * 5.2, lantern.r * 5.2);
      context.strokeStyle = '#2a1a12';
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(lx, ly - lantern.r - 16);
      context.lineTo(lx, ly - lantern.r);
      context.stroke();
      context.fillStyle = lantern.color;
      context.beginPath();
      context.ellipse(lx, ly, lantern.r * 0.72, lantern.r, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = 'rgba(255, 233, 176, 0.85)';
      context.fillRect(lx - 2, ly - lantern.r * 0.6, 4, lantern.r * 1.2);
      context.fillStyle = '#2a1a12';
      context.fillRect(lx - 5, ly - lantern.r - 3, 10, 4);
      context.fillRect(lx - 5, ly + lantern.r - 1, 10, 4);
    }

    // The rooftop floor: wooden planks and a front edge.
    context.fillStyle = PALETTE.roof;
    context.fillRect(0, FIELD.groundY, FIELD.width, FIELD.height - FIELD.groundY);
    context.fillStyle = 'rgba(255, 255, 255, 0.05)';
    for (let x = 0; x < FIELD.width; x += 86) {
      context.fillRect(x, FIELD.groundY + 8, 3, FIELD.height - FIELD.groundY - 8);
    }
    context.fillStyle = PALETTE.roofEdge;
    context.fillRect(0, FIELD.groundY, FIELD.width, 10);
    context.fillStyle = 'rgba(255, 179, 71, 0.25)';
    context.fillRect(0, FIELD.groundY + 10, FIELD.width, 3);
  }

  function drawShadow(fighter) {
    const box = fighter.hurtbox();
    const heightFactor = Math.max(0.35, 1 - (FIELD.groundY - fighter.y) / 420);
    context.fillStyle = PALETTE.shadow;
    context.beginPath();
    context.ellipse(fighter.x, FIELD.groundY + 14, box.width * 0.62 * heightFactor, 9 * heightFactor, 0, 0, Math.PI * 2);
    context.fill();
  }

  /** One fighter, drawn from its state: idle sway, walk cycle, block crouch, strike poses, hit recoil, KO on the floor. */
  function drawFighter(fighter) {
    const c = fighter.def.colors;
    const crouch = fighter.state === STATE_BLOCK || fighter.state === STATE_BLOCKSTUN;
    const down = fighter.state === STATE_DOWN || fighter.state === STATE_KO;
    const blink = fighter.state === STATE_HIT && Math.floor(time * 18) % 2 === 0;
    drawShadow(fighter);
    context.save();
    context.translate(fighter.x, fighter.y);
    context.scale(fighter.facing, 1);
    if (blink) context.globalAlpha = 0.45;

    if (down) {
      // Lying flat on the rooftop, head to the left.
      context.rotate(-Math.PI / 2 * 0.96);
      context.translate(6, -fighter.height * 0.28);
      drawBody(fighter, c, true);
      context.restore();
      return;
    }

    const bob = fighter.state === STATE_WALK ? Math.abs(Math.sin(fighter.walkPhase)) * 4 : Math.sin(time * 2.2 + fighter.idlePhase) * 2;
    const squash = crouch ? 0.82 : 1;
    context.translate(0, -bob);
    context.scale(1, squash);
    const lean = fighter.state === STATE_HIT || fighter.state === STATE_BLOCKSTUN ? -0.14
      : fighter.state === STATE_ATTACK && fighter.attack === 'kick' ? 0.1
      : fighter.state === STATE_ATTACK && fighter.attack === 'dash' ? 0.16
      : fighter.state === STATE_WALK ? 0.06 : 0;
    context.rotate(lean);
    drawBody(fighter, c, false);
    // A guard that reads: a gold arc in front of a blocking fighter.
    if (fighter.state === STATE_BLOCK || fighter.state === STATE_BLOCKSTUN) {
      context.strokeStyle = 'rgba(255, 224, 102, 0.8)';
      context.lineWidth = 5;
      context.beginPath();
      context.arc(fighter.width * 0.28, -fighter.height * 0.45, fighter.height * 0.42, -Math.PI * 0.45, Math.PI * 0.45);
      context.stroke();
      context.strokeStyle = 'rgba(255, 224, 102, 0.3)';
      context.lineWidth = 10;
      context.beginPath();
      context.arc(fighter.width * 0.28, -fighter.height * 0.45, fighter.height * 0.42, -Math.PI * 0.45, Math.PI * 0.45);
      context.stroke();
    }
    context.restore();
  }

  /** The body itself, in local space: feet at (0,0), facing +x. */
  function drawBody(fighter, c, lying) {
    const h = fighter.height;
    const w = fighter.width;
    const isKira = fighter.defId === 'kira';
    const attack = fighter.state === STATE_ATTACK ? fighter.attack : null;
    const active = fighter.attackIsActive();
    const walkSwing = fighter.state === STATE_WALK ? Math.sin(fighter.walkPhase) * 10 : 0;
    const air = !fighter.onGround && fighter.state !== STATE_KO;

    // Tail (Kira's fox tail sweeps behind; Bram's is a stub).
    context.fillStyle = c.dark;
    if (isKira) {
      context.beginPath();
      context.moveTo(-w * 0.32, -h * 0.42);
      context.quadraticCurveTo(-w * 0.95, -h * 0.5 + Math.sin(time * 2 + fighter.idlePhase) * 6, -w * 0.85, -h * 0.16);
      context.quadraticCurveTo(-w * 0.5, -h * 0.28, -w * 0.32, -h * 0.3);
      context.closePath();
      context.fill();
      context.fillStyle = c.light;
      context.beginPath();
      context.ellipse(-w * 0.82, -h * 0.3, 12, 9, -0.5, 0, Math.PI * 2);
      context.fill();
    } else {
      context.beginPath();
      context.arc(-w * 0.42, -h * 0.36, 9, 0, Math.PI * 2);
      context.fill();
    }

    // Legs.
    context.fillStyle = c.dark;
    const legSpread = fighter.state === STATE_ATTACK && attack === 'sweep' ? 26 : 8;
    if (air) {
      roundRect(context, -14, -34, 13, 30, 5);
      context.fill();
      roundRect(context, 4, -30, 13, 26, 5);
      context.fill();
    } else {
      roundRect(context, -16 + walkSwing * 0.4, -36, 14, 36, 5);
      context.fill();
      roundRect(context, 4 - walkSwing * 0.4, -36, 14, 36, 5);
      context.fill();
    }

    // Extended leg for kick, sweep and the dash lunge.
    if (attack === 'kick' && fighter.stateFrame >= 6) {
      context.fillStyle = c.body;
      roundRect(context, w * 0.2, -h * 0.42, 74, 15, 7);
      context.fill();
      context.fillStyle = c.dark;
      roundRect(context, w * 0.2 + 66, -h * 0.44, 18, 19, 6);
      context.fill();
    } else if (attack === 'dash' && fighter.stateFrame >= 9) {
      context.fillStyle = c.body;
      roundRect(context, w * 0.2, -h * 0.32, 70, 14, 7);
      context.fill();
      context.fillStyle = c.dark;
      roundRect(context, w * 0.2 + 62, -h * 0.34, 17, 18, 6);
      context.fill();
      // Speed lines trailing the lunge.
      context.strokeStyle = 'rgba(255, 243, 224, 0.55)';
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(-w * 0.3, -h * 0.3);
      context.lineTo(-w * 0.75, -h * 0.3);
      context.moveTo(-w * 0.25, -h * 0.5);
      context.lineTo(-w * 0.6, -h * 0.5);
      context.stroke();
    } else if (attack === 'sweep' && fighter.stateFrame >= 10) {
      context.fillStyle = c.body;
      roundRect(context, w * 0.15, -22, 84, 13, 6);
      context.fill();
      context.fillStyle = c.dark;
      roundRect(context, w * 0.15 + 76, -24, 16, 17, 6);
      context.fill();
    }

    // Torso.
    context.fillStyle = c.body;
    const torsoTop = -h * 0.78;
    roundRect(context, -w * 0.42, torsoTop, w * 0.84, h * 0.48, 12);
    context.fill();
    context.fillStyle = c.belly;
    roundRect(context, w * 0.05, torsoTop + 8, w * 0.34, h * 0.36, 10);
    context.fill();

    // Belt / sash.
    context.fillStyle = isKira ? c.light : c.accent;
    context.fillRect(-w * 0.42, -h * 0.36, w * 0.84, 7);

    // Arms: guard by default, extended for jab/uppercut, raised in a win.
    context.fillStyle = c.body;
    context.strokeStyle = c.body;
    context.lineCap = 'round';
    if (fighter.state === STATE_WIN) {
      context.lineWidth = 13;
      context.beginPath();
      context.moveTo(6, -h * 0.66);
      context.lineTo(30, -h * 1.02);
      context.stroke();
      context.beginPath();
      context.moveTo(-6, -h * 0.66);
      context.lineTo(-28, -h * 0.98);
      context.stroke();
    } else if (attack === 'jab' && active) {
      context.lineWidth = 13;
      context.beginPath();
      context.moveTo(10, -h * 0.62);
      context.lineTo(66, -h * 0.6);
      context.stroke();
      context.fillStyle = c.light;
      context.beginPath();
      context.arc(70, -h * 0.6, 9, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = c.body;
      context.beginPath();
      context.arc(-8, -h * 0.6, 8, 0, Math.PI * 2);
      context.fill();
    } else if (attack === 'uppercut' && fighter.stateFrame >= 8) {
      context.lineWidth = 13;
      context.beginPath();
      context.moveTo(8, -h * 0.62);
      context.lineTo(34, -h * 1.0);
      context.stroke();
      context.fillStyle = c.light;
      context.beginPath();
      context.arc(36, -h * 1.02, 10, 0, Math.PI * 2);
      context.fill();
    } else if (attack === 'fireball' && fighter.stateFrame >= 12) {
      context.lineWidth = 13;
      context.beginPath();
      context.moveTo(10, -h * 0.62);
      context.lineTo(52, -h * 0.58);
      context.stroke();
      context.beginPath();
      context.moveTo(-6, -h * 0.62);
      context.lineTo(30, -h * 0.72);
      context.stroke();
    } else if (attack === 'dash' && fighter.stateFrame >= 9) {
      // Arms swept back in the lunge.
      context.lineWidth = 12;
      context.beginPath();
      context.moveTo(8, -h * 0.64);
      context.lineTo(-24, -h * 0.5);
      context.stroke();
      context.beginPath();
      context.moveTo(-6, -h * 0.64);
      context.lineTo(-30, -h * 0.62);
      context.stroke();
    } else if (fighter.state === STATE_BLOCK || fighter.state === STATE_BLOCKSTUN) {
      context.lineWidth = 14;
      context.beginPath();
      context.moveTo(6, -h * 0.62);
      context.lineTo(34, -h * 0.5);
      context.stroke();
      context.beginPath();
      context.moveTo(-4, -h * 0.6);
      context.lineTo(26, -h * 0.68);
      context.stroke();
    } else {
      context.lineWidth = 12;
      context.beginPath();
      context.moveTo(8, -h * 0.64);
      context.lineTo(26, -h * 0.5);
      context.stroke();
      context.beginPath();
      context.moveTo(-6, -h * 0.64);
      context.lineTo(14, -h * 0.48);
      context.stroke();
    }

    // Head.
    const headY = -h * 0.86;
    context.fillStyle = c.body;
    context.beginPath();
    context.arc(4, headY, w * 0.34, 0, Math.PI * 2);
    context.fill();
    if (isKira) {
      // Tall fox ears.
      context.fillStyle = c.body;
      context.beginPath();
      context.moveTo(-12, headY - 14);
      context.lineTo(-18, headY - 42);
      context.lineTo(2, headY - 22);
      context.closePath();
      context.fill();
      context.beginPath();
      context.moveTo(10, headY - 18);
      context.lineTo(18, headY - 44);
      context.lineTo(28, headY - 16);
      context.closePath();
      context.fill();
      context.fillStyle = c.light;
      context.beginPath();
      context.moveTo(-13, headY - 18);
      context.lineTo(-16, headY - 34);
      context.lineTo(-4, headY - 22);
      context.closePath();
      context.fill();
      // Snout.
      context.fillStyle = c.belly;
      context.beginPath();
      context.moveTo(18, headY + 2);
      context.lineTo(38, headY + 8);
      context.lineTo(18, headY + 14);
      context.closePath();
      context.fill();
    } else {
      // Round badger ears and the white head stripe.
      context.fillStyle = c.dark;
      context.beginPath();
      context.arc(-10, headY - 18, 8, 0, Math.PI * 2);
      context.arc(18, headY - 18, 8, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = c.belly;
      context.beginPath();
      context.ellipse(6, headY - 6, 7, 16, 0.12, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = c.dark;
      context.beginPath();
      context.ellipse(6, headY + 2, 5, 9, 0.12, 0, Math.PI * 2);
      context.fill();
    }
    // Eyes: determined when fighting, squeezed shut when hit, X when KO.
    context.fillStyle = '#1a1028';
    if (fighter.state === STATE_KO || fighter.state === STATE_DOWN) {
      context.strokeStyle = '#1a1028';
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(12, headY - 8);
      context.lineTo(22, headY + 2);
      context.moveTo(22, headY - 8);
      context.lineTo(12, headY + 2);
      context.stroke();
    } else if (fighter.state === STATE_HIT || fighter.state === STATE_BLOCKSTUN) {
      context.beginPath();
      context.arc(16, headY - 3, 3.5, 0, Math.PI * 2);
      context.fill();
    } else {
      context.beginPath();
      context.arc(16, headY - 3, 4, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#ffffff';
      context.beginPath();
      context.arc(17.5, headY - 4.5, 1.4, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawFireball(shot) {
    const glow = context.createRadialGradient(shot.x, shot.y, 2, shot.x, shot.y, 34);
    glow.addColorStop(0, 'rgba(255, 224, 102, 0.95)');
    glow.addColorStop(0.45, 'rgba(255, 122, 47, 0.75)');
    glow.addColorStop(1, 'rgba(255, 122, 47, 0)');
    context.fillStyle = glow;
    context.fillRect(shot.x - 36, shot.y - 36, 72, 72);
    context.fillStyle = '#ffe066';
    context.beginPath();
    context.arc(shot.x, shot.y, 17, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#ff7a2f';
    context.beginPath();
    context.arc(shot.x - Math.sign(shot.vx) * 9, shot.y + 4, 11, 0, Math.PI * 2);
    context.fill();
  }

  function drawHealthBar(x, y, width, fighter, alignRight, ghostHealth) {
    context.fillStyle = 'rgba(0, 0, 0, 0.55)';
    roundRect(context, x - 3, y - 3, width + 6, 26, 6);
    context.fill();
    const ratio = Math.max(0, fighter.health / HEALTH.max);
    const ghostRatio = Math.max(0, ghostHealth / HEALTH.max);
    const fillX = alignRight ? x + width * (1 - ratio) : x;
    const ghostX = alignRight ? x + width * (1 - ghostRatio) : x;
    context.fillStyle = '#f5d7d0';
    context.fillRect(ghostX, y, width * ghostRatio, 20);
    const color = ratio > 0.5 ? PALETTE.healthFull : ratio > 0.25 ? PALETTE.healthMid : PALETTE.healthLow;
    context.fillStyle = color;
    context.fillRect(fillX, y, width * ratio, 20);
    context.strokeStyle = 'rgba(255, 243, 224, 0.85)';
    context.lineWidth = 2;
    context.strokeRect(x, y, width, 20);
  }

  function drawPips(x, y, won, alignRight) {
    for (let i = 0; i < 2; i += 1) {
      const px = alignRight ? x - i * 26 : x + i * 26;
      context.beginPath();
      context.arc(px, y, 9, 0, Math.PI * 2);
      context.fillStyle = i < won ? PALETTE.lanternGold : 'rgba(255, 243, 224, 0.25)';
      context.fill();
      context.strokeStyle = 'rgba(255, 243, 224, 0.8)';
      context.lineWidth = 2;
      context.stroke();
    }
  }

  function drawMeter(x, y, width, fighter, alignRight) {
    context.fillStyle = 'rgba(0, 0, 0, 0.55)';
    roundRect(context, x - 3, y - 3, width + 6, 16, 5);
    context.fill();
    const ratio = fighter.meter / METER.max;
    const fillX = alignRight ? x + width * (1 - ratio) : x;
    const ready = fighter.meter >= METER.fireballCost;
    context.fillStyle = ready ? PALETTE.meterFull : PALETTE.meter;
    context.fillRect(fillX, y, width * ratio, 10);
    if (ready) {
      context.fillStyle = PALETTE.meterFull;
      text('EMBER READY', alignRight ? x + width : x, y + 30, 15, PALETTE.meterFull, alignRight ? 'right' : 'left', 'bold');
    }
  }

  function drawHud(fighters, timeLeft, ghostHealth, combo) {
    const [p1, p2] = fighters;
    const barWidth = 480;
    text(p1.def.name, 24, 78, 26, PALETTE.text, 'left', 'bold');
    text(p1.def.title, 24, 100, 15, PALETTE.muted, 'left');
    text(p2.def.name, FIELD.width - 24, 78, 26, PALETTE.text, 'right', 'bold');
    text(p2.def.title, FIELD.width - 24, 100, 15, PALETTE.muted, 'right');
    drawHealthBar(24, 28, barWidth, p1, false, ghostHealth[0]);
    drawHealthBar(FIELD.width - 24 - barWidth, 28, barWidth, p2, true, ghostHealth[1]);
    drawPips(24, 122, p1.roundsWon, false);
    drawPips(FIELD.width - 24, 122, p2.roundsWon, true);

    // The round clock in the middle.
    context.fillStyle = PALETTE.panel;
    context.beginPath();
    context.arc(FIELD.width / 2, 40, 34, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 3;
    context.stroke();
    text(String(Math.max(0, Math.ceil(timeLeft))), FIELD.width / 2, 50, 30, timeLeft <= 10 ? PALETTE.healthLow : PALETTE.timer, 'center', 'bold');

    drawMeter(24, FIELD.height - 34, 220, p1, false);
    drawMeter(FIELD.width - 244, FIELD.height - 34, 220, p2, true);
    text('METER — 50 = Ember Toss, 100 = Twin Ember', FIELD.width / 2, FIELD.height - 14, 14, PALETTE.muted, 'center');
    if (combo && combo.count >= 2) {
      text(`${combo.count} HITS!`, FIELD.width / 2, 122, 30, PALETTE.lanternGold, 'center', 'bold');
    }
  }

  function drawBanner(main, sub, progress) {
    const scale = progress < 0.15 ? 0.6 + (progress / 0.15) * 0.4 : 1;
    const alpha = progress > 0.85 ? Math.max(0, 1 - (progress - 0.85) / 0.15) : 1;
    context.save();
    context.globalAlpha = alpha;
    context.translate(FIELD.width / 2, 300);
    context.scale(scale, scale);
    context.fillStyle = 'rgba(16, 10, 26, 0.72)';
    context.font = 'bold 92px "Trebuchet MS", sans-serif';
    const measured = context.measureText(main).width;
    context.fillRect(-measured / 2 - 40, -84, measured + 80, 150);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 3;
    context.strokeRect(-measured / 2 - 40, -84, measured + 80, 150);
    context.fillStyle = PALETTE.text;
    context.textAlign = 'center';
    context.textBaseline = 'alphabetic';
    context.fillText(main, 0, 10);
    if (sub) {
      context.font = '24px "Trebuchet MS", sans-serif';
      context.fillStyle = PALETTE.lanternGold;
      context.fillText(sub, 0, 52);
    }
    context.restore();
  }

  function drawButton(x, y, width, height, label, sub) {
    context.fillStyle = PALETTE.panel;
    roundRect(context, x, y, width, height, 10);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.stroke();
    text(label, x + width / 2, y + height / 2 - 2, 26, PALETTE.text, 'center', 'bold');
    if (sub) text(sub, x + width / 2, y + height - 12, 15, PALETTE.muted, 'center');
  }

  function drawTitle(fighters, record) {
    drawStage();
    const [p1, p2] = fighters;
    p1.x = 250;
    p1.y = FIELD.groundY;
    p1.facing = 1;
    p2.x = 1030;
    p2.y = FIELD.groundY;
    p2.facing = -1;
    drawFighter(p1);
    drawFighter(p2);
    context.fillStyle = 'rgba(16, 10, 26, 0.45)';
    context.fillRect(0, 0, FIELD.width, 190);
    text('EMBER CLASH', FIELD.width / 2, 108, 84, PALETTE.text, 'center', 'bold');
    text('A two-player lantern-rooftop duel  •  Kira the Ember Fox vs Bram the Stone Badger', FIELD.width / 2, 152, 22, PALETTE.lanternGold, 'center');
    drawButton(330, 470, 280, 74, '2 PLAYERS', 'same keyboard — press 1');
    drawButton(670, 470, 280, 74, 'VS CPU', 'you are Kira — press 2');
    drawButton(490, 566, 300, 56, 'HOW TO PLAY', 'press C');
    const wins = record ? record.wins : 0;
    const played = record ? record.played : 0;
    text(played > 0 ? `Matches played on this machine: ${played}  •  Kira wins: ${wins}` : 'First to 2 rounds takes the match. Best of 3 rounds, 60 second clock.',
      FIELD.width / 2, 668, 17, PALETTE.muted, 'center');
    return [
      { id: 'versus', x: 330, y: 470, width: 280, height: 74 },
      { id: 'cpu', x: 670, y: 470, width: 280, height: 74 },
      { id: 'help', x: 490, y: 566, width: 300, height: 56 },
    ];
  }

  function drawHelp() {
    drawStage();
    context.fillStyle = PALETTE.panel;
    roundRect(context, 190, 70, 900, 580, 14);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 3;
    context.stroke();
    text('HOW TO PLAY', FIELD.width / 2, 140, 44, PALETTE.text, 'center', 'bold');
    const rows = [
      ['KIRA  (Player 1)', 'A / D move  •  W jump  •  S block'],
      ['', 'F jab (fast, short)  •  G kick  •  H tail sweep (low)'],
      ['', 'T uppercut (overhead)  •  J Ember Toss  •  K Ember Dash (lunge)'],
      ['BRAM  (Player 2)', '← / → move  •  ↑ jump  •  ↓ block'],
      ['', ', jab  •  . kick  •  / tail sweep  •  M uppercut  •  N Ember Toss  •  B dash'],
      ['BLOCK', 'Hold S / ↓. Blocking stops damage but takes 1 chip damage.'],
      ['METER', 'Builds when you hit or get hit. At 50, Ember Toss throws a fireball;'],
      ['', 'at 100 it is a Twin Ember — two shots at once.'],
      ['UPPERCUT', 'An overhead: it beats a crouching guard. Jump it or step back.'],
      ['ROUNDS', 'First to 2 rounds wins the match. 60 second clock; on time-up'],
      ['', 'the fighter with more health takes the round.'],
      ['MOUSE', 'Click the title buttons. Space starts, P pauses, R rematches.'],
    ];
    let y = 190;
    for (const [head, line] of rows) {
      if (head) text(head, 240, y, 20, PALETTE.lanternGold, 'left', 'bold');
      text(line, head ? 470 : 240, y, 20, PALETTE.text, 'left');
      y += 34;
    }
    text('Press C or click anywhere to go back', FIELD.width / 2, 616, 18, PALETTE.muted, 'center');
  }

  function drawMatchEnd(winner, loser) {
    drawStage();
    drawFighter(winner);
    drawFighter(loser);
    context.fillStyle = 'rgba(16, 10, 26, 0.55)';
    context.fillRect(0, 150, FIELD.width, 260);
    text(`${winner.def.name} WINS THE MATCH!`, FIELD.width / 2, 262, 64, PALETTE.lanternGold, 'center', 'bold');
    text(`${winner.def.name} ${winner.def.title} takes it ${winner.roundsWon} – ${loser.roundsWon}.`, FIELD.width / 2, 312, 24, PALETTE.text, 'center');
    text('Press Space or click for a rematch  •  Press T for the title screen', FIELD.width / 2, 356, 20, PALETTE.muted, 'center');
  }

  /** Paint one frame. `view` carries everything the screen needs. */
  function draw(viewState) {
    time += 1 / 60;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    const shakeX = viewState.shake ? (Math.random() - 0.5) * viewState.shake : 0;
    const shakeY = viewState.shake ? (Math.random() - 0.5) * viewState.shake * 0.6 : 0;
    context.setTransform(view.scale, 0, 0, view.scale, view.x + shakeX * view.scale, view.y + shakeY * view.scale);

    const screen = viewState.screen;
    if (screen === SCREEN_TITLE) {
      lastTitleButtons = drawTitle(viewState.fighters, viewState.record);
      viewState.titleButtons = lastTitleButtons;
      return;
    }
    if (screen === SCREEN_HELP) {
      drawHelp();
      return;
    }

    drawStage();
    for (const shot of viewState.projectiles) drawFireball(shot);
    for (const fighter of viewState.fighters) drawFighter(fighter);
    viewState.particles.draw(context);
    for (const floater of viewState.floaters || []) {
      const alpha = Math.max(0, floater.life / floater.maxLife);
      context.globalAlpha = alpha;
      text(floater.text, floater.x, floater.y - (1 - alpha) * 34, floater.size, floater.color, 'center', 'bold');
    }
    context.globalAlpha = 1;
    drawHud(viewState.fighters, viewState.timeLeft, viewState.ghostHealth, viewState.combo);

    if (screen === SCREEN_INTRO) {
      const total = 100;
      const progress = Math.min(1, viewState.introFrame / total);
      if (viewState.introFrame < 55) drawBanner(`ROUND ${viewState.round}`, '', progress);
      else drawBanner('FIGHT!', '', (viewState.introFrame - 55) / 45);
    } else if (screen === SCREEN_ROUND_END) {
      drawBanner(viewState.roundBanner, viewState.roundSub, Math.min(1, viewState.roundEndFrame / 40));
    } else if (screen === SCREEN_MATCH_END) {
      drawMatchEnd(viewState.winner, viewState.loser);
    } else if (screen === SCREEN_PAUSED) {
      context.fillStyle = 'rgba(16, 10, 26, 0.6)';
      context.fillRect(0, 0, FIELD.width, FIELD.height);
      drawBanner('PAUSED', 'Press P to resume', 0.5);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, titleButtons: () => lastTitleButtons };
}
