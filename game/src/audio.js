// VOID BLOOM — sound. Every effect is synthesised live with WebAudio:
// no audio files, no network. All calls are guarded so a browser without
// audio (or a headless screenshot run) simply stays silent.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.padNodes = null;
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return;
    }
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      this.ctx = new Ctx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
      this.startPad();
    } catch {
      this.ctx = null;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  tone(freq, dur, type, vol, slideTo) {
    if (!this.ctx || this.muted) return;
    try {
      const t = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
      gain.gain.setValueAtTime(vol, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    } catch {
      // Silence is always an acceptable fallback.
    }
  }

  shoot() {
    this.tone(880 + Math.random() * 120, 0.07, 'square', 0.05, 440);
  }

  enemyPop() {
    this.tone(320, 0.16, 'sawtooth', 0.09, 60);
    this.tone(160, 0.2, 'triangle', 0.08, 50);
  }

  orbPickup(comboStep) {
    const base = 660 * Math.pow(1.059463, Math.min(comboStep, 12));
    this.tone(base, 0.12, 'sine', 0.09, base * 1.5);
  }

  graze() {
    this.tone(1320, 0.05, 'sine', 0.04, 1760);
  }

  playerHit() {
    this.tone(220, 0.5, 'sawtooth', 0.16, 40);
    this.tone(110, 0.6, 'square', 0.1, 30);
  }

  nova() {
    this.tone(180, 0.7, 'sawtooth', 0.14, 1400);
    this.tone(90, 0.8, 'triangle', 0.12, 900);
  }

  waveClear() {
    const notes = [523, 659, 784, 1046];
    notes.forEach((freq, i) => {
      window.setTimeout(() => this.tone(freq, 0.22, 'triangle', 0.1), i * 90);
    });
  }

  gameOver() {
    const notes = [392, 330, 262, 196];
    notes.forEach((freq, i) => {
      window.setTimeout(() => this.tone(freq, 0.4, 'triangle', 0.1), i * 160);
    });
  }

  // A quiet two-oscillator ambient pad that starts on first interaction.
  startPad() {
    if (!this.ctx || this.padNodes) return;
    try {
      const gain = this.ctx.createGain();
      gain.gain.value = 0.035;
      gain.connect(this.master);
      const oscA = this.ctx.createOscillator();
      oscA.type = 'sine';
      oscA.frequency.value = 55;
      const oscB = this.ctx.createOscillator();
      oscB.type = 'sine';
      oscB.frequency.value = 82.5;
      const lfo = this.ctx.createOscillator();
      lfo.frequency.value = 0.08;
      const lfoGain = this.ctx.createGain();
      lfoGain.gain.value = 0.015;
      lfo.connect(lfoGain);
      lfoGain.connect(gain.gain);
      oscA.connect(gain);
      oscB.connect(gain);
      oscA.start();
      oscB.start();
      lfo.start();
      this.padNodes = { gain, oscA, oscB, lfo };
    } catch {
      this.padNodes = null;
    }
  }
}
