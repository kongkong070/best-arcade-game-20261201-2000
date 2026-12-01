// VOID BLOOM — tuning constants and palette. One job: every number the
// game balances on lives here, so the rest of the code reads like rules.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const PLAY_TOP = 84;
export const PLAY_BOTTOM = 700;

export const PLAYER_SPEED = 540;
export const PLAYER_RADIUS = 16;
export const PLAYER_FIRE_INTERVAL = 0.11;
export const PLAYER_BULLET_SPEED = 980;
export const PLAYER_START_LIVES = 3;
export const PLAYER_INVULN_SECONDS = 2.2;
export const PLAYER_RESPAWN_Y = 620;

export const ENEMY_BULLET_SPEED = 260;
export const ORB_FALL_SPEED = 130;
export const ORB_MAGNET_RADIUS = 130;
export const ORB_COLLECT_RADIUS = 30;
export const GRAZE_RADIUS = 46;
export const BLOOM_MAX = 100;
export const MULTIPLIER_MAX = 8;
export const COMBO_WINDOW = 2.5;

export const WAVE_CLEAR_BONUS = 500;
export const WAVE_BONUS_PER_WAVE = 100;

export const PALETTE = {
  bgTop: '#0d0724',
  bgBottom: '#05030d',
  grid: 'rgba(124, 92, 255, 0.07)',
  player: '#7dffd4',
  playerCore: '#eafff6',
  bullet: '#ffe66d',
  orb: '#ffc94d',
  orbGlow: '#ff9d00',
  mote: '#ff6b9d',
  weaver: '#b78cff',
  diver: '#ff9e5e',
  splitter: '#5ec8ff',
  shard: '#8fd8ff',
  spitter: '#ff5e7a',
  enemyBullet: '#ff4d6d',
  text: '#f2ecff',
  dimText: '#9d8fd0',
  accent: '#7dffd4',
  danger: '#ff5e7a',
  gold: '#ffd166',
};

// Points per kill, before the score multiplier is applied.
export const KILL_POINTS = {
  mote: 100,
  weaver: 150,
  diver: 150,
  splitter: 200,
  shard: 50,
  spitter: 250,
};

// Which enemy kinds appear from which wave onward.
export const WAVE_UNLOCKS = [
  { wave: 1, kinds: ['mote'] },
  { wave: 2, kinds: ['mote', 'weaver'] },
  { wave: 3, kinds: ['mote', 'weaver', 'diver'] },
  { wave: 4, kinds: ['mote', 'weaver', 'diver', 'spitter'] },
  { wave: 5, kinds: ['mote', 'weaver', 'diver', 'spitter', 'splitter'] },
];

export function kindsForWave(wave) {
  let kinds = WAVE_UNLOCKS[0].kinds;
  for (const unlock of WAVE_UNLOCKS) {
    if (wave >= unlock.wave) kinds = unlock.kinds;
  }
  return kinds;
}

export function waveBudget(wave) {
  return 6 + wave * 4;
}

export function waveSpeedScale(wave) {
  return 1 + 0.06 * (wave - 1);
}
