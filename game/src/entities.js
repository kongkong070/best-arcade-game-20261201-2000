// VOID BLOOM — entities. Plain data plus tiny factories: the player ship,
// bullets, the six enemy kinds, nectar orbs, particles and the starfield.
// No game rules live here — world.js decides what they do.
import {
  VIEW_W, VIEW_H, PLAY_TOP, PLAYER_RADIUS, PLAYER_START_LIVES,
  PLAYER_RESPAWN_Y, PALETTE, ENEMY_BULLET_SPEED,
} from './config.js';

// Deterministic PRNG (mulberry32). Shot mode seeds it fixed; live play
// seeds it from Math.random, so every run feels different.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makePlayer() {
  return {
    x: VIEW_W / 2,
    y: PLAYER_RESPAWN_Y,
    vx: 0,
    vy: 0,
    radius: PLAYER_RADIUS,
    lives: PLAYER_START_LIVES,
    invuln: 0,
    fireTimer: 0,
    tilt: 0,
    alive: true,
  };
}

export function makeBullet(x, y) {
  return { x, y, vy: -980, radius: 4, dead: false };
}

export function makeEnemyBullet(x, y, vx, vy) {
  return { x, y, vx, vy, radius: 6, dead: false, grazed: false };
}

export function makeOrb(x, y, rng) {
  return {
    x,
    y,
    vx: (rng() - 0.5) * 60,
    vy: 130 + rng() * 60,
    radius: 9,
    phase: rng() * Math.PI * 2,
    dead: false,
  };
}

export function makeParticle(x, y, color, speed, life, size) {
  const angle = Math.random() * Math.PI * 2;
  return {
    x, y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    color,
    life,
    maxLife: life,
    size,
    dead: false,
  };
}

export function burst(particles, x, y, color, count, speed) {
  for (let i = 0; i < count; i++) {
    particles.push(makeParticle(x, y, color, speed * (0.3 + Math.random() * 0.7), 0.5 + Math.random() * 0.5, 2 + Math.random() * 3));
  }
}

// Enemy factories. Each kind has a distinct silhouette, colour and motion
// so the player reads the threat at a glance.
export function makeEnemy(kind, x, y, wave, rng) {
  const speedScale = 1 + 0.06 * (wave - 1);
  const base = {
    kind, x, y, radius: 18, hp: 1, score: 100, dead: false,
    t: 0, seed: rng() * Math.PI * 2, vx: 0, vy: 0, shootTimer: 0,
    grazed: false,
  };
  switch (kind) {
    case 'mote':
      return { ...base, radius: 18, hp: 1, vy: (70 + rng() * 40) * speedScale, score: 100 };
    case 'weaver':
      return { ...base, radius: 20, hp: 2, vy: (55 + rng() * 25) * speedScale, score: 150 };
    case 'diver':
      return { ...base, radius: 17, hp: 1, vy: (60 + rng() * 30) * speedScale, score: 150 };
    case 'spitter':
      return { ...base, radius: 24, hp: 3, vy: (40 + rng() * 20) * speedScale, score: 250, shootTimer: 1 + rng() };
    case 'splitter':
      return { ...base, radius: 26, hp: 3, vy: (45 + rng() * 20) * speedScale, score: 200 };
    case 'shard':
      return { ...base, radius: 11, hp: 1, vy: (170 + rng() * 60) * speedScale, score: 50 };
    default:
      return { ...base, vy: 80 * speedScale };
  }
}

export function enemyColor(kind) {
  switch (kind) {
    case 'mote': return PALETTE.mote;
    case 'weaver': return PALETTE.weaver;
    case 'diver': return PALETTE.diver;
    case 'splitter': return PALETTE.splitter;
    case 'shard': return PALETTE.shard;
    case 'spitter': return PALETTE.spitter;
    default: return PALETTE.text;
  }
}

// Aimed shot from a spitter toward the player.
export function aimedShot(from, target) {
  const dx = target.x - from.x;
  const dy = target.y - from.y;
  const len = Math.hypot(dx, dy) || 1;
  return makeEnemyBullet(from.x, from.y + 10, (dx / len) * ENEMY_BULLET_SPEED, (dy / len) * ENEMY_BULLET_SPEED);
}

export function makeStarfield(rng) {
  const stars = [];
  for (let layer = 0; layer < 3; layer++) {
    for (let i = 0; i < 40; i++) {
      stars.push({
        x: rng() * VIEW_W,
        y: rng() * VIEW_H,
        layer,
        size: 0.6 + layer * 0.7,
        twinkle: rng() * Math.PI * 2,
      });
    }
  }
  return stars;
}

export function updateStarfield(stars, dt) {
  for (const star of stars) {
    star.y += (12 + star.layer * 22) * dt;
    star.twinkle += dt * 2;
    if (star.y > VIEW_H + 4) {
      star.y = -4;
      star.x = Math.random() * VIEW_W;
    }
  }
}
