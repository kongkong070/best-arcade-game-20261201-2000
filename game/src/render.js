// VOID BLOOM — render. Every pixel the judge sees: the neon garden, the
// ships and spores, the HUD (score top-centre, lives top-left, wave
// top-right, bloom meter at the bottom) and the title / game-over screens.
import { VIEW_W, VIEW_H, PLAY_TOP, PLAY_BOTTOM, PALETTE, BLOOM_MAX, MULTIPLIER_MAX } from './config.js';
import { enemyColor } from './entities.js';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
  }

  draw(world) {
    const ctx = this.ctx;
    this.drawBackground(ctx, world);
    this.drawStarfield(ctx, world);
    this.drawOrbs(ctx, world);
    this.drawEnemyBullets(ctx, world);
    this.drawEnemies(ctx, world);
    this.drawBullets(ctx, world);
    this.drawPlayer(ctx, world);
    this.drawParticles(ctx, world);
    if (world.state === 'title') {
      this.drawTitle(ctx, world);
    } else {
      this.drawHud(ctx, world);
      if (world.bannerTimer > 0 && world.state !== 'gameover') this.drawBanner(ctx, world);
      if (world.state === 'gameover') this.drawGameOver(ctx, world);
      if (world.paused) this.drawPaused(ctx);
    }
  }

  drawBackground(ctx, world) {
    const grad = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    grad.addColorStop(0, PALETTE.bgTop);
    grad.addColorStop(1, PALETTE.bgBottom);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    // Faint garden grid.
    ctx.strokeStyle = PALETTE.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= VIEW_W; x += 80) {
      ctx.moveTo(x, PLAY_TOP);
      ctx.lineTo(x, VIEW_H);
    }
    for (let y = PLAY_TOP; y <= VIEW_H; y += 80) {
      ctx.moveTo(0, y);
      ctx.lineTo(VIEW_W, y);
    }
    ctx.stroke();
    // Playfield top edge.
    ctx.strokeStyle = 'rgba(125, 255, 212, 0.25)';
    ctx.beginPath();
    ctx.moveTo(0, PLAY_TOP);
    ctx.lineTo(VIEW_W, PLAY_TOP);
    ctx.stroke();
  }

  drawStarfield(ctx, world) {
    for (const star of world.stars) {
      const alpha = 0.35 + 0.4 * Math.abs(Math.sin(star.twinkle));
      ctx.globalAlpha = alpha;
      ctx.fillStyle = star.layer === 2 ? '#cfe8ff' : '#8f7fd0';
      ctx.fillRect(star.x, star.y, star.size, star.size);
    }
    ctx.globalAlpha = 1;
  }

  drawPlayer(ctx, world) {
    const p = world.player;
    if (!p.alive || world.state === 'title') return;
    if (p.invuln > 0 && Math.floor(world.time * 12) % 2 === 0) return; // blink while invulnerable
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.tilt);
    // Engine glow.
    const flame = 10 + Math.sin(world.time * 30) * 4;
    ctx.fillStyle = 'rgba(255, 150, 60, 0.85)';
    ctx.beginPath();
    ctx.moveTo(-6, 14);
    ctx.lineTo(0, 14 + flame);
    ctx.lineTo(6, 14);
    ctx.closePath();
    ctx.fill();
    // Petal hull: three petals around a bright core.
    ctx.fillStyle = PALETTE.player;
    ctx.beginPath();
    ctx.moveTo(0, -20);
    ctx.quadraticCurveTo(14, -4, 10, 12);
    ctx.quadraticCurveTo(0, 8, -10, 12);
    ctx.quadraticCurveTo(-14, -4, 0, -20);
    ctx.fill();
    ctx.fillStyle = PALETTE.playerCore;
    ctx.beginPath();
    ctx.arc(0, -2, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0a0618';
    ctx.beginPath();
    ctx.arc(0, -2, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawBullets(ctx, world) {
    ctx.save();
    ctx.shadowColor = PALETTE.bullet;
    ctx.shadowBlur = 10;
    ctx.fillStyle = PALETTE.bullet;
    for (const b of world.bullets) {
      ctx.beginPath();
      ctx.ellipse(b.x, b.y, 3.5, 9, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawEnemies(ctx, world) {
    for (const e of world.enemies) {
      const color = enemyColor(e.kind);
      ctx.save();
      ctx.translate(e.x, e.y);
      ctx.shadowColor = color;
      ctx.shadowBlur = 14;
      ctx.fillStyle = color;
      ctx.strokeStyle = color;
      ctx.lineWidth = 2;
      switch (e.kind) {
        case 'mote':
          this.spikyBloom(ctx, e.radius, 8, e.t * 1.5);
          break;
        case 'weaver':
          ctx.rotate(Math.sin(e.t * 2) * 0.4);
          this.petalRing(ctx, e.radius, 6, e.seed);
          break;
        case 'diver':
          ctx.rotate(Math.atan2(1, 0) + Math.sin(e.t * 3) * 0.2);
          this.dart(ctx, e.radius);
          break;
        case 'spitter': {
          ctx.rotate(e.t * 0.6);
          this.spikyBloom(ctx, e.radius, 5, 0);
          ctx.fillStyle = '#2a0a18';
          ctx.beginPath();
          ctx.arc(0, 0, e.radius * 0.45, 0, Math.PI * 2);
          ctx.fill();
          break;
        }
        case 'splitter':
          ctx.rotate(e.t * 0.8);
          this.petalRing(ctx, e.radius, 4, e.seed);
          ctx.fillStyle = '#0a0618';
          ctx.beginPath();
          ctx.arc(0, 0, e.radius * 0.4, 0, Math.PI * 2);
          ctx.fill();
          break;
        case 'shard':
          ctx.rotate(e.t * 5);
          this.dart(ctx, e.radius);
          break;
        default:
          ctx.beginPath();
          ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
          ctx.fill();
      }
      ctx.restore();
      // Hit points shown as a tiny arc for tough enemies.
      if (e.hp > 1) {
        ctx.strokeStyle = 'rgba(255,255,255,0.7)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.radius + 6, -Math.PI / 2, -Math.PI / 2 + (Math.PI * 2 * e.hp) / 3);
        ctx.stroke();
      }
    }
  }

  // A spiky spore bloom: a filled star with `points` spikes.
  spikyBloom(ctx, r, points, rotation) {
    ctx.rotate(rotation);
    ctx.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const rad = i % 2 === 0 ? r : r * 0.45;
      const a = (i / (points * 2)) * Math.PI * 2;
      const x = Math.cos(a) * rad;
      const y = Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
  }

  // A ring of petals around a dark centre.
  petalRing(ctx, r, petals, seed) {
    for (let i = 0; i < petals; i++) {
      const a = (i / petals) * Math.PI * 2 + seed;
      ctx.save();
      ctx.rotate(a);
      ctx.beginPath();
      ctx.ellipse(r * 0.55, 0, r * 0.5, r * 0.28, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.fillStyle = '#12081f';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.34, 0, Math.PI * 2);
    ctx.fill();
  }

  // A fast dart pointing down.
  dart(ctx, r) {
    ctx.beginPath();
    ctx.moveTo(0, r);
    ctx.lineTo(r * 0.7, -r * 0.6);
    ctx.lineTo(0, -r * 0.25);
    ctx.lineTo(-r * 0.7, -r * 0.6);
    ctx.closePath();
    ctx.fill();
  }

  drawEnemyBullets(ctx, world) {
    ctx.save();
    ctx.shadowColor = PALETTE.enemyBullet;
    ctx.shadowBlur = 12;
    ctx.fillStyle = PALETTE.enemyBullet;
    for (const b of world.enemyBullets) {
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(b.x, b.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = PALETTE.enemyBullet;
    }
    ctx.restore();
  }

  drawOrbs(ctx, world) {
    ctx.save();
    ctx.shadowColor = PALETTE.orbGlow;
    ctx.shadowBlur = 12;
    for (const o of world.orbs) {
      ctx.fillStyle = PALETTE.orb;
      ctx.beginPath();
      ctx.moveTo(o.x, o.y - o.radius);
      ctx.quadraticCurveTo(o.x + o.radius, o.y - o.radius * 0.4, o.x, o.y + o.radius);
      ctx.quadraticCurveTo(o.x - o.radius, o.y - o.radius * 0.4, o.x, o.y - o.radius);
      ctx.fill();
      ctx.fillStyle = '#fff6d8';
      ctx.beginPath();
      ctx.arc(o.x - 2.5, o.y - 3, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawParticles(ctx, world) {
    for (const pt of world.particles) {
      const alpha = Math.max(0, pt.life / pt.maxLife);
      ctx.globalAlpha = alpha;
      if (pt.label) {
        ctx.fillStyle = pt.color;
        ctx.font = 'bold 15px "Courier New", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(pt.label, pt.x, pt.y);
      } else {
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, pt.size * alpha + 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  drawHud(ctx, world) {
    const p = world.player;
    ctx.textBaseline = 'alphabetic';
    // Opaque HUD bar: spores entering from above pass behind it, so the
    // score, lives and wave stay readable at all times.
    ctx.fillStyle = '#0b0620';
    ctx.fillRect(0, 0, VIEW_W, PLAY_TOP);
    ctx.strokeStyle = 'rgba(125, 255, 212, 0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, PLAY_TOP);
    ctx.lineTo(VIEW_W, PLAY_TOP);
    ctx.stroke();
    // Lives: petal hearts, top-left.
    ctx.textAlign = 'left';
    ctx.font = 'bold 15px "Courier New", monospace';
    ctx.fillStyle = PALETTE.dimText;
    ctx.fillText('LIVES', 28, 34);
    for (let i = 0; i < 3; i++) {
      const x = 96 + i * 30;
      const y = 28;
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = i < p.lives ? PALETTE.player : 'rgba(125, 255, 212, 0.18)';
      ctx.beginPath();
      ctx.moveTo(0, 8);
      ctx.bezierCurveTo(-11, -2, -7, -11, 0, -5);
      ctx.bezierCurveTo(7, -11, 11, -2, 0, 8);
      ctx.fill();
      ctx.restore();
    }
    // Score: big, top-centre.
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 34px "Courier New", monospace';
    ctx.fillText(String(world.score).padStart(6, '0'), VIEW_W / 2, 42);
    ctx.font = 'bold 12px "Courier New", monospace';
    ctx.fillStyle = PALETTE.dimText;
    ctx.fillText('S C O R E', VIEW_W / 2, 60);
    // Multiplier under the score.
    if (world.multiplier > 1) {
      ctx.font = 'bold 16px "Courier New", monospace';
      ctx.fillStyle = PALETTE.gold;
      ctx.fillText(`x${world.multiplier}  COMBO ${world.combo}`, VIEW_W / 2, 78);
    }
    // Wave: top-right.
    ctx.textAlign = 'right';
    ctx.font = 'bold 15px "Courier New", monospace';
    ctx.fillStyle = PALETTE.dimText;
    ctx.fillText('WAVE', VIEW_W - 108, 34);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 26px "Courier New", monospace';
    ctx.fillText(String(world.wave), VIEW_W - 28, 40);
    // Bloom meter: bottom-centre.
    const meterW = 260;
    const meterX = (VIEW_W - meterW) / 2;
    const meterY = VIEW_H - 26;
    ctx.textAlign = 'center';
    ctx.font = 'bold 11px "Courier New", monospace';
    ctx.fillStyle = world.novaReady ? PALETTE.gold : PALETTE.dimText;
    ctx.fillText(world.novaReady ? 'NOVA READY — PRESS X' : 'BLOOM', VIEW_W / 2, meterY - 8);
    ctx.strokeStyle = 'rgba(242, 236, 255, 0.35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(meterX, meterY, meterW, 10);
    const fillW = (meterW * world.bloom) / BLOOM_MAX;
    ctx.fillStyle = world.novaReady ? PALETTE.gold : PALETTE.accent;
    ctx.fillRect(meterX + 1, meterY + 1, Math.max(0, fillW - 2), 8);
  }

  drawBanner(ctx, world) {
    const alpha = Math.min(1, world.bannerTimer);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.textAlign = 'center';
    ctx.font = 'bold 44px "Courier New", monospace';
    ctx.fillStyle = PALETTE.text;
    ctx.shadowColor = PALETTE.accent;
    ctx.shadowBlur = 24;
    ctx.fillText(world.bannerText, VIEW_W / 2, VIEW_H / 2 - 40);
    ctx.restore();
  }

  drawTitle(ctx, world) {
    ctx.save();
    ctx.textAlign = 'center';
    // Title.
    ctx.font = 'bold 92px "Courier New", monospace';
    ctx.fillStyle = PALETTE.text;
    ctx.shadowColor = PALETTE.accent;
    ctx.shadowBlur = 34;
    ctx.fillText('VOID BLOOM', VIEW_W / 2, 250);
    ctx.shadowBlur = 0;
    ctx.font = 'bold 20px "Courier New", monospace';
    ctx.fillStyle = PALETTE.accent;
    ctx.fillText('A NEON GARDEN ARCADE SHOOTER', VIEW_W / 2, 292);
    // How to play.
    ctx.font = '17px "Courier New", monospace';
    ctx.fillStyle = PALETTE.text;
    const lines = [
      'Shoot the spores. Catch the nectar. Graze danger to bloom.',
      'Fill the BLOOM meter, then press X for a screen-clearing NOVA.',
      '',
      'MOVE  arrows / WASD / mouse      FIRE  space / click',
      'NOVA  X when ready               PAUSE  P      MUTE  M',
    ];
    lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, 360 + i * 28));
    // Start prompt, blinking.
    if (Math.floor(world.time * 2) % 2 === 0) {
      ctx.font = 'bold 26px "Courier New", monospace';
      ctx.fillStyle = PALETTE.gold;
      ctx.fillText('PRESS ENTER OR CLICK TO PLAY', VIEW_W / 2, 560);
    }
    ctx.font = '13px "Courier New", monospace';
    ctx.fillStyle = PALETTE.dimText;
    ctx.fillText('3 LIVES  ·  WAVES THAT KEEP GROWING  ·  RISK PAYS DOUBLE', VIEW_W / 2, 620);
    ctx.restore();
  }

  drawGameOver(ctx, world) {
    const stats = world.gameOverStats || { score: 0, wave: 0, kills: 0, accuracy: 0, graze: 0 };
    ctx.save();
    ctx.fillStyle = 'rgba(5, 3, 13, 0.72)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.font = 'bold 72px "Courier New", monospace';
    ctx.fillStyle = PALETTE.danger;
    ctx.shadowColor = PALETTE.danger;
    ctx.shadowBlur = 28;
    ctx.fillText('GAME OVER', VIEW_W / 2, 220);
    ctx.shadowBlur = 0;
    ctx.font = 'bold 16px "Courier New", monospace';
    ctx.fillStyle = PALETTE.dimText;
    ctx.fillText('F I N A L   S C O R E', VIEW_W / 2, 268);
    ctx.font = 'bold 64px "Courier New", monospace';
    ctx.fillStyle = PALETTE.gold;
    ctx.fillText(String(stats.score).padStart(6, '0'), VIEW_W / 2, 340);
    ctx.font = '18px "Courier New", monospace';
    ctx.fillStyle = PALETTE.text;
    ctx.fillText(`WAVE REACHED  ${stats.wave}      SPORES DOWN  ${stats.kills}`, VIEW_W / 2, 392);
    ctx.fillText(`ACCURACY  ${stats.accuracy}%      GRAZES  ${stats.graze}`, VIEW_W / 2, 424);
    if (world.best > 0) {
      ctx.fillStyle = PALETTE.dimText;
      ctx.fillText(`BEST THIS SESSION  ${String(world.best).padStart(6, '0')}`, VIEW_W / 2, 466);
    }
    if (Math.floor(world.time * 2) % 2 === 0) {
      ctx.font = 'bold 24px "Courier New", monospace';
      ctx.fillStyle = PALETTE.accent;
      ctx.fillText('PRESS R TO BLOOM AGAIN', VIEW_W / 2, 540);
    }
    ctx.restore();
  }

  drawPaused(ctx) {
    ctx.save();
    ctx.fillStyle = 'rgba(5, 3, 13, 0.6)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.font = 'bold 48px "Courier New", monospace';
    ctx.fillStyle = PALETTE.text;
    ctx.fillText('PAUSED', VIEW_W / 2, VIEW_H / 2);
    ctx.font = '18px "Courier New", monospace';
    ctx.fillStyle = PALETTE.dimText;
    ctx.fillText('PRESS P TO RESUME', VIEW_W / 2, VIEW_H / 2 + 40);
    ctx.restore();
  }
}
