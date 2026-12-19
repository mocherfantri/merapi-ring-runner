// physics.js — flight model: throttle, pitch/roll, stall, wind, fuel, ground contact.
// Arcade-honest: speed trades against climb, bank turns you, slow flight stalls.
import { PLANE, MISSIONS, SCORE } from './config.js';
import { terrainHeight, isRunway, runwayAltitude } from './world.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

export function newFlight(missionIndex, carryScore = 0) {
  const m = MISSIONS[missionIndex];
  return {
    mission: missionIndex, phase: 'flying', // flying | landed | crashed
    x: m.start.x, y: m.start.y, z: m.start.z,
    yaw: m.start.yaw, pitch: 0, roll: 0,
    speed: m.start.speed, throttle: PLANE.cruiseThrottle,
    fuel: m.fuel, hull: 100, ring: 0, score: carryScore,
    time: 0, vspeed: 0, stalled: false, message: '', messageT: 0,
    landingGrade: '', ringFlash: 0, shake: 0, propAngle: 0,
    prevRingSide: null, events: [],
  };
}

export function headingDeg(s) {
  return ((s.yaw * 180 / Math.PI) % 360 + 360) % 360;
}
export function forwardVector(s) {
  return {
    x: Math.sin(s.yaw) * Math.cos(s.pitch),
    y: Math.sin(s.pitch),
    z: -Math.cos(s.yaw) * Math.cos(s.pitch),
  };
}

// One physics step. input = {pitch:-1..1, roll:-1..1, throttleDelta, brake}
export function stepFlight(s, input, dt) {
  if (s.phase !== 'flying') return;
  const m = MISSIONS[s.mission];
  s.time += dt;
  s.messageT = Math.max(0, s.messageT - dt);
  s.ringFlash = Math.max(0, s.ringFlash - dt);
  s.shake = Math.max(0, s.shake - dt * 2.2);

  // Throttle and fuel: an empty tank means a glider.
  s.throttle = clamp(s.throttle + input.throttleDelta * dt * 0.55, 0, 1);
  if (s.fuel > 0) s.fuel = Math.max(0, s.fuel - PLANE.fuelBurn * s.throttle * dt * (100 / m.fuel));
  const power = s.fuel > 0 ? s.throttle : 0;

  // Controls lose authority as speed decays — mushy near the stall.
  const authority = clamp(s.speed / 55, 0.35, 1.15);
  s.pitch = clamp(s.pitch + input.pitch * PLANE.pitchRate * authority * dt, -PLANE.maxPitch, PLANE.maxPitch);
  s.roll = clamp(s.roll + input.roll * PLANE.rollRate * authority * dt, -PLANE.maxRoll, PLANE.maxRoll);
  if (input.roll === 0) s.roll *= Math.pow(0.35, dt);            // wings level themselves
  if (input.pitch === 0) s.pitch *= Math.pow(0.72, dt);          // gentle pitch stability
  s.yaw = wrapAngle(s.yaw + Math.sin(s.roll) * PLANE.turnFromRoll * dt * clamp(s.speed / 50, 0.4, 1.2));

  // Energy: engine pushes, drag and climbing bleed speed, diving gains it.
  const thrust = power * 26;
  const drag = PLANE.drag * s.speed * s.speed + (input.brake ? 7 : 0) + Math.abs(s.roll) * 1.6;
  s.speed = clamp(s.speed + (thrust - drag - PLANE.gravity * Math.sin(s.pitch) * 1.55) * dt, 6, 112);

  // Stall: nose drops, sink builds, controls go slack until speed returns.
  s.stalled = s.speed < PLANE.stallSpeed;
  if (s.stalled) {
    s.pitch = clamp(s.pitch - dt * 0.55, -PLANE.maxPitch, PLANE.maxPitch);
    s.shake = Math.max(s.shake, 0.35);
  }

  // Wind: steady crosswind plus gusts that grow near the volcano on sortie 3.
  const gust = m.gust * Math.sin(s.time * 0.9 + s.x * 0.002) * Math.sin(s.time * 0.37);
  const windX = m.wind + gust, windZ = m.wind * 0.35 - gust * 0.6;

  const f = forwardVector(s);
  const sink = s.stalled ? (PLANE.stallSpeed - s.speed) * 0.55 : 0;
  const prevY = s.y;
  s.x += (f.x * s.speed + windX) * dt;
  s.z += (f.z * s.speed + windZ) * dt;
  s.y += (f.y * s.speed - sink) * dt;
  s.vspeed = (s.y - prevY) / Math.max(dt, 0.001);
  s.propAngle += dt * (6 + power * 90);
  if (s.y > 1500) { s.y = 1500; s.pitch = Math.min(s.pitch, 0); }

  checkRing(s, m);
  checkGround(s, m);
}

function say(s, text) { s.message = text; s.messageT = 2.6; }

// Ring capture: crossing the ring plane within its radius, judged on the
// segment flown this step so fast passes still count.
function checkRing(s, m) {
  if (s.ring >= m.rings.length) return;
  const [rx, ry, rz] = m.rings[s.ring];
  const next = m.rings[s.ring + 1] || [560, 120, 980];
  const prev = m.rings[s.ring - 1] || [m.start.x, m.start.y, m.start.z];
  let nx = next[0] - prev[0], nz = next[2] - prev[2];
  const len = Math.hypot(nx, nz) || 1; nx /= len; nz /= len;
  const side = (s.x - rx) * nx + (s.z - rz) * nz;
  if (s.prevRingSide !== null && Math.sign(side) !== Math.sign(s.prevRingSide) && Math.abs(side) < 90) {
    const lateral = Math.abs((s.x - rx) * nz - (s.z - rz) * nx);
    const vertical = Math.abs(s.y - ry);
    const off = Math.hypot(lateral, vertical);
    if (off <= m.ringRadius) {
      const centre = Math.round(SCORE.centreBonus * Math.max(0, 1 - off / m.ringRadius));
      s.score += SCORE.ring + centre;
      s.ring += 1; s.ringFlash = 0.9; s.prevRingSide = null;
      s.events.push('ring');
      say(s, s.ring >= m.rings.length
        ? 'Course clear — bring her home to the strip!'
        : `Ring ${s.ring}/${m.rings.length}  +${SCORE.ring + centre}`);
      return;
    }
    if (off <= m.ringRadius * 1.7) { say(s, 'Clipped the ring edge — no score. Circle back!'); s.events.push('clip'); }
  }
  s.prevRingSide = side;
}

function checkGround(s, m) {
  const ground = Math.max(terrainHeight(s.x, s.z), 0);
  const gear = 3.2;
  if (s.y - gear > ground) return;
  const onStrip = isRunway(s.x, s.z) && Math.abs(ground - runwayAltitude()) < 2;
  const aligned = Math.abs(wrapAngle(s.yaw)) < 0.35 || Math.abs(Math.abs(wrapAngle(s.yaw)) - Math.PI) < 0.35;
  const gentle = s.vspeed > -6.5 && Math.abs(s.roll) < 0.32;
  const slowEnough = s.speed < 62;
  if (onStrip && aligned && gentle && slowEnough && s.ring >= m.rings.length) {
    s.phase = 'landed'; s.y = ground + gear;
    const greaser = s.vspeed > -2.2 && s.speed < 46;
    s.landingGrade = greaser ? 'Greaser! Butter-smooth touchdown.' : 'Firm arrival — she is down in one piece.';
    const timeBonus = Math.max(0, Math.round((m.parTime - s.time) * SCORE.timeBonusPerSec));
    s.score += SCORE.landing + (greaser ? SCORE.greaser : 0) + timeBonus
      + Math.round(s.fuel * 2) + Math.round(s.hull);
    s.events.push('landed');
  } else if (onStrip && s.ring < m.rings.length && gentle && slowEnough) {
    // Touch-and-go before the course is done: bounce back into the air, hull pays.
    s.y = ground + gear + 1; s.pitch = Math.max(s.pitch, 0.08); s.hull -= 12; s.shake = 0.8;
    say(s, 'Touch-and-go! Finish the rings before landing.'); s.events.push('bounce');
    if (s.hull <= 0) crash(s, 'The undercarriage gave up.');
  } else {
    const why = ground <= 0.5 ? 'You ditched in the sea.'
      : onStrip && !aligned ? 'You landed across the strip.'
      : onStrip && !slowEnough ? 'Too fast — you ran out of runway.'
      : s.vspeed <= -6.5 ? 'You flew her straight into the ground.'
      : 'You clipped the terrain.';
    crash(s, why);
  }
}

function crash(s, why) {
  s.phase = 'crashed'; s.hull = 0; s.shake = 1.4; s.landingGrade = why;
  s.events.push('crashed');
}
