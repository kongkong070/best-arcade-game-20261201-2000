// VOID BLOOM — input. Keyboard plus mouse: arrows/WASD steer, Space or
// click fires, the pointer also steers the ship when it moves. Exposes a
// single polled state so the world never touches DOM events itself.
import { VIEW_W, VIEW_H } from './config.js';

export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.mouseX = VIEW_W / 2;
    this.mouseY = VIEW_H - 120;
    this.mouseMovedAt = 0;
    this.mouseDown = false;
    this.pressed = new Set();
    this.canvas = canvas;

    window.addEventListener('keydown', (event) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
        event.preventDefault();
      }
      if (!event.repeat) this.pressed.add(event.code);
      this.keys.add(event.code);
    });
    window.addEventListener('keyup', (event) => {
      this.keys.delete(event.code);
    });
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.mouseDown = false;
    });

    canvas.addEventListener('pointermove', (event) => {
      const rect = canvas.getBoundingClientRect();
      this.mouseX = ((event.clientX - rect.left) / rect.width) * VIEW_W;
      this.mouseY = ((event.clientY - rect.top) / rect.height) * VIEW_H;
      this.mouseMovedAt = performance.now();
    });
    canvas.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      this.mouseDown = true;
      this.pressed.add('PointerDown');
    });
    window.addEventListener('pointerup', () => {
      this.mouseDown = false;
    });
  }

  axis() {
    let x = 0;
    let y = 0;
    if (this.keys.has('ArrowLeft') || this.keys.has('KeyA')) x -= 1;
    if (this.keys.has('ArrowRight') || this.keys.has('KeyD')) x += 1;
    if (this.keys.has('ArrowUp') || this.keys.has('KeyW')) y -= 1;
    if (this.keys.has('ArrowDown') || this.keys.has('KeyS')) y += 1;
    return { x, y };
  }

  firing() {
    return this.keys.has('Space') || this.mouseDown;
  }

  mouseSteeringActive() {
    return performance.now() - this.mouseMovedAt < 2500;
  }

  // True once for the frame after the key went down, then cleared by the loop.
  wasPressed(code) {
    return this.pressed.has(code);
  }

  // Atomically snapshot and clear the pressed set. The loop calls this at
  // the top of its key handling so a press that lands mid-frame is never
  // lost between handling and the end-of-frame clear.
  takePressed() {
    const snapshot = this.pressed;
    this.pressed = new Set();
    return snapshot;
  }
}
