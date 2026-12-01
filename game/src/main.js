// VOID BLOOM — main. Boots the game, runs the loop, translates key presses
// into state changes, and stages the three deterministic screenshot scenes
// (?shot=title, ?shot=action, ?shot=over) for the maker's screenshots.
import { VIEW_W, VIEW_H } from './config.js';
import { World } from './world.js';
import { Renderer } from './render.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';

const params = new URLSearchParams(window.location.search);
const shotMode = params.get('shot');
const FIXED_DT = 1 / 60;

// In staged screenshot mode the page hint bar would sit over the bloom
// meter at the bottom of the canvas, so hide it for clean frames.
if (shotMode) {
  const hint = document.getElementById('hint');
  if (hint) hint.style.display = 'none';
}

const canvas = document.getElementById('game');
const input = new Input(canvas);
const sound = new SoundBank();
const world = new World(shotMode ? 1337 : (Math.random() * 0x7fffffff) | 0);
const renderer = new Renderer(canvas);

window.__game = world;

function startPlaying() {
  sound.unlock();
  world.startGame();
}

function handleKeys() {
  const pressed = input.takePressed();
  if (pressed.has('KeyM')) {
    sound.toggleMute();
  }
  if (world.state === 'title') {
    if (pressed.has('Enter') || pressed.has('Space') || pressed.has('PointerDown')) {
      startPlaying();
    }
    return;
  }
  if (world.state === 'gameover') {
    if (pressed.has('KeyR') || pressed.has('Enter') || pressed.has('PointerDown')) {
      startPlaying();
    }
    return;
  }
  if (pressed.has('KeyP')) {
    world.paused = !world.paused;
  }
  if (pressed.has('KeyX')) {
    world.fireNova(sound);
  }
}

let lastTime = performance.now();

function frame(now) {
  const dt = Math.min(1 / 30, Math.max(0, (now - lastTime) / 1000));
  lastTime = now;
  handleKeys();
  world.update(dt, input, sound);
  renderer.draw(world);
  window.requestAnimationFrame(frame);
}

// ---- deterministic screenshot staging ------------------------------------
// Each scene runs fixed 1/60s ticks from a fixed seed, renders once, and
// sets window.__shotReady so the screenshot script knows the frame is final.

function stageTitleShot() {
  for (let i = 0; i < 240; i++) world.update(FIXED_DT, null, null);
  // Land the blink phase on its visible half so the start prompt shows.
  world.time = 4.25;
  renderer.draw(world);
  window.__shotReady = true;
}

function stageActionShot() {
  world.startGame();
  world.beginWave(2);
  world.autopilot = true;
  // A busy mid-wave moment: a few enemies already on screen, orbs falling.
  for (let i = 0; i < 300; i++) world.update(FIXED_DT, null, null);
  world.autopilot = false;
  renderer.draw(world);
  window.__shotReady = true;
}

function stageGameOverShot() {
  world.startGame();
  world.score = 12450;
  world.wave = 4;
  world.kills = 87;
  world.shotsFired = 100;
  world.shotsHit = 62;
  world.grazeCount = 23;
  // Die for real: the last life goes, the ship is gone, the HUD shows 0 lives.
  world.player.lives = 1;
  world.hitPlayer();
  // A few drifting spores and embers behind the panel.
  for (let i = 0; i < 90; i++) world.update(FIXED_DT, null, null);
  // Land the blink phase on its visible half so the restart prompt shows.
  world.time = 1.25;
  renderer.draw(world);
  window.__shotReady = true;
}

if (shotMode === 'title') {
  stageTitleShot();
} else if (shotMode === 'action') {
  stageActionShot();
} else if (shotMode === 'over') {
  stageGameOverShot();
} else {
  window.requestAnimationFrame(frame);
}
