// input.js — keyboard + mouse flight controls.
// Arrows / WASD pitch and roll, W/S or Shift/Ctrl throttle… see keys below:
//   ↑/↓ or I/K elevator · ←/→ or A/D ailerons · W/S throttle · Space air brake
//   Hold the mouse button and move to steer gently.
//   C camera · M mute · P pause · R restart · Enter confirm
export class FlightInput {
  constructor(canvas, onAction) {
    this.keys = new Set();
    this.mouse = null;         // {x:-1..1, y:-1..1} relative to centre
    this.mouseDown = false;    // steer only while held — a resting pointer must not fly the plane
    this.onAction = onAction;
    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      if (!e.repeat) {
        if (k === 'c') onAction('camera');
        else if (k === 'm') onAction('mute');
        else if (k === 'p' || k === 'escape') onAction('pause');
        else if (k === 'r') onAction('restart');
        else if (k === 'enter') onAction('confirm');
      }
      this.keys.add(k);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => { this.keys.clear(); this.mouseDown = false; });
    canvas.addEventListener('pointermove', (e) => {
      const rect = canvas.getBoundingClientRect();
      this.mouse = {
        x: ((e.clientX - rect.left) / rect.width) * 2 - 1,
        y: ((e.clientY - rect.top) / rect.height) * 2 - 1,
      };
    });
    canvas.addEventListener('pointerdown', () => { this.mouseDown = true; onAction('pointer'); });
    window.addEventListener('pointerup', () => { this.mouseDown = false; });
  }

  // Current control deflections, each -1..1. Keyboard wins; mouse blends in
  // when it has moved recently and no stick keys are held.
  read() {
    const k = this.keys;
    let pitch = (k.has('arrowup') || k.has('i') ? 1 : 0) - (k.has('arrowdown') || k.has('k') ? 1 : 0);
    let roll = (k.has('arrowright') || k.has('d') ? 1 : 0) - (k.has('arrowleft') || k.has('a') ? 1 : 0);
    const throttleDelta = (k.has('w') || k.has('shift') ? 1 : 0) - (k.has('s') || k.has('control') ? 1 : 0);
    const brake = k.has(' ') || k.has('b');
    if (pitch === 0 && roll === 0 && this.mouse && this.mouseDown) {
      const dead = (v) => Math.abs(v) < 0.12 ? 0 : Math.sign(v) * Math.min(1, (Math.abs(v) - 0.12) * 1.5);
      roll = dead(this.mouse.x);
      pitch = -dead(this.mouse.y);
    }
    return { pitch, roll, throttleDelta, brake };
  }
}
