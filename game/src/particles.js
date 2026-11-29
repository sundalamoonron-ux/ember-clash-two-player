// Particles only: hit sparks, block chips, dust puffs, drifting embers and
// fireball trails. A fixed pool, no allocation while the game runs.

import { FIELD, PALETTE } from './config.js';

const POOL_SIZE = 220;

export function createParticles(random) {
  const pool = [];
  for (let index = 0; index < POOL_SIZE; index += 1) {
    pool.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 2, color: '#ffffff', gravity: 0, kind: 'spark' });
  }

  function spawn(kind, x, y, vx, vy, life, size, color, gravity) {
    for (const p of pool) {
      if (p.active) continue;
      p.active = true;
      p.kind = kind;
      p.x = x;
      p.y = y;
      p.vx = vx;
      p.vy = vy;
      p.life = life;
      p.maxLife = life;
      p.size = size;
      p.color = color;
      p.gravity = gravity;
      return p;
    }
    return null;
  }

  /** A star-burst of hot sparks where a strike lands. */
  function hitSpark(x, y, heavy) {
    const count = heavy ? 22 : 15;
    for (let i = 0; i < count; i += 1) {
      const angle = random() * Math.PI * 2;
      const speed = 160 + random() * (heavy ? 520 : 340);
      spawn('spark', x, y, Math.cos(angle) * speed, Math.sin(angle) * speed - 60,
        0.28 + random() * 0.22, 3 + random() * 4, random() < 0.5 ? PALETTE.spark : PALETTE.sparkHot, 500);
    }
    spawn('ring', x, y, 0, 0, 0.22, 6, PALETTE.spark, 0);
    spawn('flash', x, y, 0, 0, 0.16, 14, '#ffffff', 0);
  }

  /** Small grey chips when a strike is blocked. */
  function blockChip(x, y) {
    for (let i = 0; i < 7; i += 1) {
      const angle = random() * Math.PI * 2;
      const speed = 80 + random() * 160;
      spawn('chip', x, y, Math.cos(angle) * speed, Math.sin(angle) * speed - 40,
        0.18 + random() * 0.12, 2 + random() * 2, '#c8d6e8', 700);
    }
  }

  function dust(x, y) {
    for (let i = 0; i < 5; i += 1) {
      spawn('dust', x + (random() - 0.5) * 30, y - random() * 4, (random() - 0.5) * 60, -20 - random() * 40,
        0.3 + random() * 0.2, 3 + random() * 4, PALETTE.dust, -40);
    }
  }

  function emberTrail(x, y) {
    spawn('ember', x, y, (random() - 0.5) * 40, -30 - random() * 40,
      0.3 + random() * 0.25, 2 + random() * 3, random() < 0.5 ? PALETTE.lanternGlow : PALETTE.sparkHot, -60);
  }

  /** One ambient ember drifting up over the rooftops. */
  function ambientEmber() {
    spawn('ember', random() * FIELD.width, FIELD.groundY + 10, (random() - 0.5) * 12, -24 - random() * 30,
      2.5 + random() * 2, 1.5 + random() * 2, PALETTE.lanternGlow, -12);
  }

  function update(dt) {
    for (const p of pool) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.kind === 'spark' || p.kind === 'chip') p.vx *= 0.92;
    }
  }

  function draw(context) {
    for (const p of pool) {
      if (!p.active) continue;
      const alpha = Math.max(0, p.life / p.maxLife);
      if (p.kind === 'ring') {
        context.globalAlpha = alpha;
        context.strokeStyle = p.color;
        context.lineWidth = 4;
        context.beginPath();
        context.arc(p.x, p.y, p.size + (1 - alpha) * 60, 0, Math.PI * 2);
        context.stroke();
      } else if (p.kind === 'flash') {
        context.globalAlpha = alpha;
        context.fillStyle = p.color;
        context.beginPath();
        context.arc(p.x, p.y, p.size * (1 + (1 - alpha) * 1.6), 0, Math.PI * 2);
        context.fill();
      } else if (p.kind === 'dust' || p.kind === 'ember') {
        context.globalAlpha = alpha * 0.7;
        context.fillStyle = p.color;
        context.beginPath();
        context.arc(p.x, p.y, p.size * (p.kind === 'dust' ? (1 + (1 - alpha)) : 1), 0, Math.PI * 2);
        context.fill();
      } else {
        context.globalAlpha = alpha;
        context.fillStyle = p.color;
        context.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      }
    }
    context.globalAlpha = 1;
  }

  return { hitSpark, blockChip, dust, emberTrail, ambientEmber, update, draw };
}
