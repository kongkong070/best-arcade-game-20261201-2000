// VOID BLOOM — world. All the rules: waves, spawning, movement, collisions,
// scoring, the combo multiplier, graze/thrill, the bloom nova, lives and
// game over. Rendering never decides anything here; it only draws state.
import {
  VIEW_W, VIEW_H, PLAY_TOP, PLAY_BOTTOM,
  PLAYER_SPEED, PLAYER_RADIUS, PLAYER_FIRE_INTERVAL, PLAYER_BULLET_SPEED,
  PLAYER_INVULN_SECONDS, PLAYER_RESPAWN_Y, PLAYER_START_LIVES,
  ENEMY_BULLET_SPEED, ORB_FALL_SPEED, ORB_MAGNET_RADIUS, ORB_COLLECT_RADIUS,
  GRAZE_RADIUS, BLOOM_MAX, MULTIPLIER_MAX, COMBO_WINDOW,
  WAVE_CLEAR_BONUS, WAVE_BONUS_PER_WAVE, KILL_POINTS, PALETTE,
  kindsForWave, waveBudget, waveSpeedScale,
} from './config.js';
import {
  mulberry32, makePlayer, makeBullet, makeEnemy, makeOrb, makeParticle,
  burst, enemyColor, aimedShot, makeStarfield, updateStarfield,
} from './entities.js';

export class World {
  constructor(seed) {
    this.rng = mulberry32(seed);
    this.stars = makeStarfield(this.rng);
    this.reset();
  }

  reset() {
    this.state = 'title'; // title | playing | waveclear | gameover
    this.paused = false;
    this.player = makePlayer();
    this.bullets = [];
    this.enemies = [];
    this.enemyBullets = [];
    this.orbs = [];
    this.particles = [];
    this.score = 0;
    this.best = 0;
    this.multiplier = 1;
    this.combo = 0;
    this.comboTimer = 0;
    this.bloom = 0;
    this.novaReady = false;
    this.wave = 0;
    this.kills = 0;
    this.shotsFired = 0;
    this.shotsHit = 0;
    this.grazeCount = 0;
    this.spawnQueue = 0;
    this.spawnTimer = 0;
    this.waveClearTimer = 0;
    this.bannerText = '';
    this.bannerTimer = 0;
    this.gameOverStats = null;
    this.time = 0;
    this.autopilot = false;
  }

  startGame() {
    this.reset();
    this.state = 'playing';
    this.best = Math.max(this.best, 0);
    this.beginWave(1);
  }

  beginWave(n) {
    this.wave = n;
    const kinds = kindsForWave(n);
    this.spawnQueue = waveBudget(n);
    this.spawnTimer = 0.4;
    this.bannerText = `WAVE ${n}`;
    this.bannerTimer = 2.2;
    this.waveKinds = kinds;
  }

  spawnEnemy() {
    const kinds = this.waveKinds || ['mote'];
    const kind = kinds[Math.floor(this.rng() * kinds.length)];
    const margin = 50;
    const x = margin + this.rng() * (VIEW_W - margin * 2);
    const y = PLAY_TOP - 30 - this.rng() * 60;
    this.enemies.push(makeEnemy(kind, x, y, this.wave, this.rng));
  }

  update(dt, input, sound) {
    this.time += dt;
    updateStarfield(this.stars, dt);
    this.updateParticles(dt);
    if (this.bannerTimer > 0) this.bannerTimer -= dt;

    if (this.state === 'title') {
      this.updateTitleBackdrop(dt);
      return;
    }
    if (this.state === 'gameover') return;
    if (this.paused) return;

    if (this.state === 'waveclear') {
      this.waveClearTimer -= dt;
      this.updateOrbs(dt);
      if (this.waveClearTimer <= 0) this.beginWave(this.wave + 1);
      return;
    }

    this.updatePlayer(dt, input, sound);
    this.updateSpawning(dt);
    this.updateEnemies(dt, sound);
    this.updateBullets(dt);
    this.updateEnemyBullets(dt);
    this.updateOrbs(dt);
    this.updateCombo(dt);
    this.checkWaveClear(sound);
  }

  updateTitleBackdrop(dt) {
    // A gentle drift of spores behind the title so the menu feels alive.
    if (this.enemies.length < 7 && Math.random() < dt * 1.5) {
      const kinds = ['mote', 'weaver', 'shard'];
      const kind = kinds[Math.floor(Math.random() * kinds.length)];
      this.enemies.push(makeEnemy(kind, 60 + Math.random() * (VIEW_W - 120), -30, 1, Math.random));
    }
    for (const enemy of this.enemies) {
      enemy.t += dt;
      enemy.y += enemy.vy * dt;
      enemy.x += Math.sin(enemy.t * 1.4 + enemy.seed) * 24 * dt;
      if (enemy.y > VIEW_H + 40) {
        enemy.y = -30;
        enemy.x = 60 + Math.random() * (VIEW_W - 120);
      }
    }
  }

  updatePlayer(dt, input, sound) {
    const p = this.player;
    if (!p.alive) return;
    if (p.invuln > 0) p.invuln -= dt;

    const axis = input ? input.axis() : { x: 0, y: 0 };
    if (this.autopilot) {
      // Fixed-pattern autopilot for staged screenshots: chase the nearest
      // spore's x so the guns actually connect, and keep firing.
      let target = null;
      let best = Infinity;
      for (const e of this.enemies) {
        const d = Math.hypot(e.x - p.x, e.y - p.y);
        if (d < best) { best = d; target = e; }
      }
      const tx = target ? target.x : VIEW_W / 2 + Math.sin(this.time * 0.9) * 320;
      const ty = 560 + Math.sin(this.time * 1.7) * 40;
      p.x += (tx - p.x) * Math.min(1, dt * 6);
      p.y += (ty - p.y) * Math.min(1, dt * 6);
      p.tilt = (tx - p.x) * 0.002;
    } else if (axis.x !== 0 || axis.y !== 0) {
      const len = Math.hypot(axis.x, axis.y) || 1;
      p.x += (axis.x / len) * PLAYER_SPEED * dt;
      p.y += (axis.y / len) * PLAYER_SPEED * dt;
      p.tilt += ((axis.x / len) * 0.35 - p.tilt) * Math.min(1, dt * 12);
    } else if (input && input.mouseSteeringActive()) {
      const dx = input.mouseX - p.x;
      const dy = input.mouseY - p.y;
      p.x += dx * Math.min(1, dt * 14);
      p.y += dy * Math.min(1, dt * 14);
      p.tilt += (Math.max(-0.4, Math.min(0.4, dx * 0.0012)) - p.tilt) * Math.min(1, dt * 12);
    } else {
      p.tilt += (0 - p.tilt) * Math.min(1, dt * 8);
    }
    p.x = Math.max(24, Math.min(VIEW_W - 24, p.x));
    p.y = Math.max(PLAY_TOP + 20, Math.min(PLAY_BOTTOM - 16, p.y));

    const firing = this.autopilot || (input && input.firing());
    p.fireTimer -= dt;
    if (firing && p.fireTimer <= 0) {
      p.fireTimer = PLAYER_FIRE_INTERVAL;
      this.bullets.push(makeBullet(p.x - 10, p.y - 14));
      this.bullets.push(makeBullet(p.x + 10, p.y - 14));
      this.shotsFired += 2;
      if (sound) sound.shoot();
    }
  }

  updateSpawning(dt) {
    if (this.spawnQueue <= 0) return;
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      const squad = Math.min(this.spawnQueue, 1 + Math.floor(this.rng() * 3));
      for (let i = 0; i < squad; i++) this.spawnEnemy();
      this.spawnQueue -= squad;
      this.spawnTimer = Math.max(0.35, 0.95 - this.wave * 0.04);
    }
  }

  updateEnemies(dt, sound) {
    const p = this.player;
    for (const enemy of this.enemies) {
      enemy.t += dt;
      const speedScale = waveSpeedScale(this.wave);
      switch (enemy.kind) {
        case 'weaver':
          enemy.y += enemy.vy * dt;
          enemy.x += Math.sin(enemy.t * 2.2 + enemy.seed) * 130 * dt;
          break;
        case 'diver':
          enemy.y += enemy.vy * dt;
          enemy.vy += 26 * speedScale * dt;
          if (p.alive) enemy.x += Math.sign(p.x - enemy.x) * 46 * dt;
          break;
        case 'shard':
          enemy.y += enemy.vy * dt;
          enemy.x += Math.sin(enemy.t * 6 + enemy.seed) * 60 * dt;
          break;
        default:
          enemy.y += enemy.vy * dt;
          enemy.x += Math.sin(enemy.t * 1.1 + enemy.seed) * 18 * dt;
      }
      if (enemy.kind === 'spitter') {
        enemy.shootTimer -= dt;
        if (enemy.shootTimer <= 0 && enemy.y > PLAY_TOP && enemy.y < VIEW_H * 0.6) {
          enemy.shootTimer = 2.2 - Math.min(1.1, this.wave * 0.08);
          if (p.alive) this.enemyBullets.push(aimedShot(enemy, p));
        }
      }
      if (enemy.y > VIEW_H + 50) enemy.dead = true;
      if (enemy.x < -40) enemy.x = -40;
      if (enemy.x > VIEW_W + 40) enemy.x = VIEW_W + 40;

      // Graze: flying close to a live enemy without touching it pays thrill.
      if (p.alive && p.invuln <= 0 && !enemy.grazed) {
        const d = Math.hypot(enemy.x - p.x, enemy.y - p.y);
        if (d < GRAZE_RADIUS + enemy.radius && d > PLAYER_RADIUS + enemy.radius) {
          enemy.grazed = true;
          this.grazeCount += 1;
          this.addBloom(6);
          this.addScore(10, enemy.x, enemy.y, 'GRAZE +10');
          if (sound) sound.graze();
        }
      }
    }
    this.enemies = this.enemies.filter((e) => !e.dead);
  }

  updateBullets(dt) {
    for (const bullet of this.bullets) {
      bullet.y += bullet.vy * dt;
      if (bullet.y < PLAY_TOP - 20) bullet.dead = true;
    }
    // Player bullets vs enemies.
    for (const bullet of this.bullets) {
      if (bullet.dead) continue;
      for (const enemy of this.enemies) {
        if (enemy.dead) continue;
        const d = Math.hypot(enemy.x - bullet.x, enemy.y - bullet.y);
        if (d < enemy.radius + bullet.radius) {
          bullet.dead = true;
          this.shotsHit += 1;
          enemy.hp -= 1;
          this.particles.push(makeParticle(bullet.x, bullet.y, PALETTE.bullet, 120, 0.25, 2));
          if (enemy.hp <= 0) this.killEnemy(enemy);
          break;
        }
      }
    }
    this.bullets = this.bullets.filter((b) => !b.dead);
  }

  updateEnemyBullets(dt) {
    const p = this.player;
    for (const bullet of this.enemyBullets) {
      bullet.x += bullet.vx * dt;
      bullet.y += bullet.vy * dt;
      if (bullet.y > VIEW_H + 20 || bullet.y < PLAY_TOP - 20 || bullet.x < -20 || bullet.x > VIEW_W + 20) {
        bullet.dead = true;
        continue;
      }
      if (p.alive && p.invuln <= 0) {
        const d = Math.hypot(bullet.x - p.x, bullet.y - p.y);
        if (d < bullet.radius + PLAYER_RADIUS - 4) {
          bullet.dead = true;
          this.hitPlayer();
        } else if (!bullet.grazed && d < GRAZE_RADIUS + bullet.radius) {
          bullet.grazed = true;
          this.grazeCount += 1;
          this.addBloom(4);
          this.addScore(10, bullet.x, bullet.y, 'GRAZE +10');
        }
      }
    }
    this.enemyBullets = this.enemyBullets.filter((b) => !b.dead);

    // Enemy bodies vs the player.
    if (p.alive && p.invuln <= 0) {
      for (const enemy of this.enemies) {
        if (enemy.dead) continue;
        const d = Math.hypot(enemy.x - p.x, enemy.y - p.y);
        if (d < enemy.radius + PLAYER_RADIUS - 5) {
          this.killEnemy(enemy, false);
          this.hitPlayer();
          break;
        }
      }
    }
  }

  updateOrbs(dt) {
    const p = this.player;
    for (const orb of this.orbs) {
      orb.phase += dt * 4;
      orb.y += orb.vy * dt;
      orb.x += orb.vx * dt + Math.sin(orb.phase) * 12 * dt;
      if (p.alive) {
        const d = Math.hypot(orb.x - p.x, orb.y - p.y);
        if (d < ORB_MAGNET_RADIUS) {
          const pull = 1 - d / ORB_MAGNET_RADIUS;
          orb.x += ((p.x - orb.x) / (d || 1)) * 420 * pull * dt;
          orb.y += ((p.y - orb.y) / (d || 1)) * 420 * pull * dt;
        }
        if (d < ORB_COLLECT_RADIUS) {
          orb.dead = true;
          this.combo += 1;
          this.comboTimer = COMBO_WINDOW;
          this.multiplier = Math.min(MULTIPLIER_MAX, 1 + Math.floor(this.combo / 4));
          this.addScore(25, orb.x, orb.y, `+${25 * this.multiplier}`);
        }
      }
      if (orb.y > VIEW_H + 20) orb.dead = true;
      if (orb.x < 8 || orb.x > VIEW_W - 8) orb.vx *= -1;
    }
    this.orbs = this.orbs.filter((o) => !o.dead);
  }

  updateCombo(dt) {
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.combo = 0;
        this.multiplier = 1;
      }
    }
  }

  updateParticles(dt) {
    for (const particle of this.particles) {
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vx *= 0.98;
      particle.vy *= 0.98;
      particle.life -= dt;
      if (particle.life <= 0) particle.dead = true;
    }
    this.particles = this.particles.filter((pt) => !pt.dead);
  }

  checkWaveClear(sound) {
    if (this.spawnQueue === 0 && this.enemies.length === 0 && this.state === 'playing') {
      const bonus = WAVE_CLEAR_BONUS + WAVE_BONUS_PER_WAVE * this.wave;
      this.score += bonus;
      this.bannerText = `WAVE ${this.wave} CLEAR  +${bonus}`;
      this.bannerTimer = 2.2;
      this.state = 'waveclear';
      this.waveClearTimer = 2.4;
      if (sound) sound.waveClear();
    }
  }

  killEnemy(enemy, award = true) {
    enemy.dead = true;
    this.kills += 1;
    burst(this.particles, enemy.x, enemy.y, enemyColor(enemy.kind), 16, 220);
    burst(this.particles, enemy.x, enemy.y, '#ffffff', 6, 140);
    if (award) {
      this.addScore(KILL_POINTS[enemy.kind] || 100, enemy.x, enemy.y, null);
      // Nectar orbs: the risk-reward loop. Splitters drop more.
      const orbCount = enemy.kind === 'splitter' ? 3 : enemy.kind === 'spitter' ? 2 : (this.rng() < 0.55 ? 1 : 0);
      for (let i = 0; i < orbCount; i++) {
        this.orbs.push(makeOrb(enemy.x + (this.rng() - 0.5) * 30, enemy.y, this.rng));
      }
      if (enemy.kind === 'splitter') {
        // Splits into two fast shards that keep coming.
        for (const dx of [-1, 1]) {
          const shard = makeEnemy('shard', enemy.x + dx * 20, enemy.y + 8, this.wave, this.rng);
          shard.vx = dx * 90;
          this.enemies.push(shard);
        }
      }
    }
  }

  hitPlayer() {
    const p = this.player;
    burst(this.particles, p.x, p.y, PALETTE.player, 30, 320);
    burst(this.particles, p.x, p.y, PALETTE.danger, 14, 200);
    p.lives -= 1;
    this.combo = 0;
    this.multiplier = 1;
    this.bloom = Math.floor(this.bloom / 2);
    this.novaReady = this.bloom >= BLOOM_MAX;
    if (p.lives <= 0) {
      p.alive = false;
      this.enterGameOver();
      return;
    }
    p.x = VIEW_W / 2;
    p.y = PLAYER_RESPAWN_Y;
    p.invuln = PLAYER_INVULN_SECONDS;
    this.enemyBullets.length = 0;
  }

  enterGameOver() {
    this.state = 'gameover';
    const accuracy = this.shotsFired > 0 ? Math.round((this.shotsHit / this.shotsFired) * 100) : 0;
    this.gameOverStats = {
      score: this.score,
      wave: this.wave,
      kills: this.kills,
      accuracy,
      graze: this.grazeCount,
    };
    this.best = Math.max(this.best, this.score);
  }

  addScore(base, x, y, label) {
    const gained = base * this.multiplier;
    this.score += gained;
    if (label && x !== undefined) {
      this.particles.push({
        x, y, vx: 0, vy: -46, color: PALETTE.gold, life: 0.9, maxLife: 0.9,
        size: 13, dead: false, label,
      });
    }
  }

  addBloom(amount) {
    this.bloom = Math.min(BLOOM_MAX, this.bloom + amount);
    if (this.bloom >= BLOOM_MAX) this.novaReady = true;
  }

  // The bloom nova: clears the screen of threats and pays their points.
  fireNova(sound) {
    if (!this.novaReady || this.state !== 'playing') return false;
    this.novaReady = false;
    this.bloom = 0;
    for (const enemy of this.enemies) {
      this.addScore(KILL_POINTS[enemy.kind] || 100, enemy.x, enemy.y, null);
      burst(this.particles, enemy.x, enemy.y, enemyColor(enemy.kind), 10, 260);
      this.kills += 1;
    }
    this.enemies.length = 0;
    for (const bullet of this.enemyBullets) {
      burst(this.particles, bullet.x, bullet.y, PALETTE.enemyBullet, 4, 120);
    }
    this.enemyBullets.length = 0;
    burst(this.particles, this.player.x, this.player.y, PALETTE.accent, 40, 420);
    if (sound) sound.nova();
    return true;
  }
}
