// shots.js — deterministic screenshot scenes (?shot=cover|title|cockpit|landing).
// Each pose is a real game state rendered by the same code the player sees.
import { newFlight } from './physics.js';

export const SHOT_NAMES = ['cover', 'title', 'cockpit', 'landing'];

export function applyShot(game, name) {
  if (name === 'title') { game.screen = 'title'; return; }
  if (name === 'cover') {
    // Chase view banking toward the gold ring, volcano and terraces beyond.
    game.screen = 'flying'; game.cockpit = false;
    game.state = Object.assign(newFlight(0, 750), {
      x: -660, y: 505, z: 230, yaw: -0.84, pitch: 0.03, roll: -0.34,
      speed: 61, throttle: 0.72, fuel: 86, ring: 3, time: 64,
      message: 'Ring 3/6  +398', messageT: 2.4, ringFlash: 0.45,
    });
    return;
  }
  if (name === 'cockpit') {
    // Sunset cockpit over the volcano cone, gauges lit, ring ahead.
    game.screen = 'flying'; game.cockpit = true;
    game.state = Object.assign(newFlight(2, 2400), {
      x: -1480, y: 705, z: -880, yaw: 0.5, pitch: -0.05, roll: 0.18,
      speed: 66, throttle: 0.8, fuel: 57, ring: 4, time: 96,
    });
    return;
  }
  if (name === 'landing') {
    // Short final over the strip at noon, course complete, touchdown imminent.
    game.screen = 'flying'; game.cockpit = false;
    game.state = Object.assign(newFlight(1, 3100), {
      x: 548, y: 96, z: 1620, yaw: 0.03, pitch: -0.06, roll: 0.05,
      speed: 42, throttle: 0.3, fuel: 34, ring: 8, time: 158,
      message: 'Course clear — bring her home to the strip!', messageT: 2.4,
    });
  }
}
