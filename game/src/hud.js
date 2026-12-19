// hud.js — flight instruments over the 3D view: compass tape, speed and altitude
// tapes, attitude ball, throttle/fuel/hull bars, mission card, target marker.
import { VIEW, MISSIONS, WORLD } from './config.js';
import { headingDeg, wrapAngle } from './physics.js';
import { project } from './render3d.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const FONT = 'Trebuchet MS, Verdana, sans-serif';

function plate(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(8,20,30,.62)';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(255,205,110,.45)'; ctx.lineWidth = 1.5; ctx.stroke();
}

export function drawHud(ctx, s, cam, opts) {
  const m = MISSIONS[s.mission];
  drawCompass(ctx, s);
  drawTape(ctx, 26, 'KT', Math.round(s.speed * 1.944), 20, s.stalled ? '#ff6b57' : '#fff3c4');
  drawTape(ctx, VIEW.w - 118, 'FT', Math.round(s.y * 3.281), 200, '#fff3c4');
  if (!opts.cockpit) { drawAttitude(ctx, s); drawBars(ctx, s); } // cockpit gauges cover these
  drawMissionCard(ctx, s, m);
  drawTargetMarker(ctx, s, cam, m);
  // Centre reticle
  ctx.strokeStyle = 'rgba(255,243,196,.85)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(VIEW.w / 2, VIEW.h / 2, 13, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(VIEW.w / 2 - 30, VIEW.h / 2); ctx.lineTo(VIEW.w / 2 - 17, VIEW.h / 2);
  ctx.moveTo(VIEW.w / 2 + 17, VIEW.h / 2); ctx.lineTo(VIEW.w / 2 + 30, VIEW.h / 2);
  ctx.stroke();
  if (s.ringFlash > 0) { // golden pulse on a scored ring
    ctx.strokeStyle = `rgba(255,210,77,${s.ringFlash})`; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(VIEW.w / 2, VIEW.h / 2, 60 + (0.9 - s.ringFlash) * 130, 0, Math.PI * 2); ctx.stroke();
  }
  if (s.messageT > 0) {
    ctx.textAlign = 'center';
    ctx.font = `700 27px ${FONT}`;
    ctx.fillStyle = 'rgba(8,20,30,.55)';
    const w = ctx.measureText(s.message).width + 44;
    ctx.beginPath(); ctx.roundRect(VIEW.w / 2 - w / 2, 96, w, 44, 22); ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(s.message, VIEW.w / 2, 127);
  }
  const warnings = [];
  if (s.stalled) warnings.push('STALL — nose down, add power');
  if (s.fuel <= 0) warnings.push('FUEL EMPTY — glide to the strip');
  else if (s.fuel < 18) warnings.push('LOW FUEL');
  if (s.hull < 45) warnings.push('HULL DAMAGED');
  warnings.forEach((text, i) => {
    if (Math.floor(performance.now() / 420) % 2 === 0 || i > 0) {
      ctx.textAlign = 'center'; ctx.font = `700 21px ${FONT}`;
      ctx.fillStyle = '#ff7a5c';
      ctx.fillText(text, VIEW.w / 2, 168 + i * 27);
    }
  });
  if (opts.paused) banner(ctx, 'PAUSED — P to resume');
  if (opts.muted) {
    ctx.textAlign = 'right'; ctx.font = `700 15px ${FONT}`; ctx.fillStyle = 'rgba(255,243,196,.8)';
    ctx.fillText('SOUND OFF (M)', VIEW.w - 24, VIEW.h - 18);
  }
}

function banner(ctx, text) {
  ctx.fillStyle = 'rgba(8,20,30,.5)'; ctx.fillRect(0, VIEW.h / 2 - 46, VIEW.w, 92);
  ctx.textAlign = 'center'; ctx.font = `700 40px ${FONT}`; ctx.fillStyle = '#fff3c4';
  ctx.fillText(text, VIEW.w / 2, VIEW.h / 2 + 14);
}

function drawCompass(ctx, s) {
  const heading = headingDeg(s);
  plate(ctx, VIEW.w / 2 - 230, 16, 460, 54);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(VIEW.w / 2 - 222, 20, 444, 46, 9); ctx.clip();
  ctx.textAlign = 'center';
  for (let d = -60; d <= 60; d += 5) {
    const value = ((Math.round(heading / 5) * 5 + d) % 360 + 360) % 360;
    const x = VIEW.w / 2 + (d - (heading % 5)) * 3.6;
    const major = value % 30 === 0;
    ctx.strokeStyle = 'rgba(255,243,196,.8)'; ctx.lineWidth = major ? 2.5 : 1.2;
    ctx.beginPath(); ctx.moveTo(x, 58); ctx.lineTo(x, major ? 44 : 51); ctx.stroke();
    if (major) {
      const label = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' }[value] || String(value / 10).padStart(2, '0');
      ctx.font = `700 ${label.length === 1 ? 20 : 15}px ${FONT}`;
      ctx.fillStyle = label === 'N' ? '#ff9d6e' : '#fff3c4';
      ctx.fillText(label, x, 40);
    }
  }
  ctx.restore();
  ctx.fillStyle = '#ffd24d';
  ctx.beginPath();
  ctx.moveTo(VIEW.w / 2 - 9, 14); ctx.lineTo(VIEW.w / 2 + 9, 14); ctx.lineTo(VIEW.w / 2, 27);
  ctx.closePath(); ctx.fill();
  ctx.font = `700 19px ${FONT}`; ctx.textAlign = 'center'; ctx.fillStyle = '#fff';
  ctx.fillText(`${String(Math.round(heading)).padStart(3, '0')}°`, VIEW.w / 2, 92);
}

function drawTape(ctx, x, unit, value, step, colour) {
  const y = 190, h = 300;
  plate(ctx, x, y, 92, h);
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x + 4, y + 4, 84, h - 8, 9); ctx.clip();
  ctx.textAlign = 'center';
  const base = Math.round(value / step) * step;
  for (let d = -3; d <= 3; d++) {
    const v = base + d * step;
    if (v < 0) continue;
    const ty = y + h / 2 - (v - value) / step * 42;
    ctx.strokeStyle = 'rgba(255,243,196,.55)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(x + 12, ty); ctx.lineTo(x + 30, ty); ctx.stroke();
    ctx.font = `600 16px ${FONT}`; ctx.fillStyle = 'rgba(255,243,196,.75)';
    ctx.fillText(String(v), x + 60, ty + 5);
  }
  ctx.restore();
  ctx.fillStyle = 'rgba(20,34,46,.92)';
  ctx.beginPath(); ctx.roundRect(x + 6, y + h / 2 - 24, 80, 48, 9); ctx.fill();
  ctx.strokeStyle = '#ffd24d'; ctx.lineWidth = 2; ctx.stroke();
  ctx.textAlign = 'center'; ctx.fillStyle = colour;
  ctx.font = `700 27px ${FONT}`;
  ctx.fillText(String(value), x + 46, y + h / 2 + 4);
  ctx.font = `700 13px ${FONT}`; ctx.fillStyle = '#ffcd6e';
  ctx.fillText(unit, x + 46, y + h / 2 + 20);
}

function drawAttitude(ctx, s) {
  const cx = 158, cy = VIEW.h - 108, r = 62;
  plate(ctx, cx - r - 10, cy - r - 10, (r + 10) * 2, (r + 10) * 2);
  ctx.save();
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.clip();
  ctx.translate(cx, cy); ctx.rotate(-s.roll); ctx.translate(0, s.pitch * 90);
  ctx.fillStyle = '#4a90c4'; ctx.fillRect(-r * 1.6, -r * 1.8, r * 3.2, r * 1.8);
  ctx.fillStyle = '#8a6a42'; ctx.fillRect(-r * 1.6, 0, r * 3.2, r * 1.8);
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5;
  ctx.beginPath(); ctx.moveTo(-r * 1.6, 0); ctx.lineTo(r * 1.6, 0); ctx.stroke();
  ctx.lineWidth = 1.6;
  for (const p of [-20, -10, 10, 20]) {
    const w = Math.abs(p) === 20 ? 18 : 30;
    ctx.beginPath(); ctx.moveTo(-w, p * 1.7); ctx.lineTo(w, p * 1.7); ctx.stroke();
  }
  ctx.restore();
  ctx.strokeStyle = '#ffd24d'; ctx.lineWidth = 4; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - 38, cy); ctx.lineTo(cx - 13, cy); ctx.lineTo(cx - 13, cy + 9);
  ctx.moveTo(cx + 38, cy); ctx.lineTo(cx + 13, cy); ctx.lineTo(cx + 13, cy + 9);
  ctx.stroke();
  ctx.fillStyle = '#ffd24d';
  ctx.beginPath(); ctx.arc(cx, cy, 4, 0, Math.PI * 2); ctx.fill();
  ctx.textAlign = 'center'; ctx.font = `700 13px ${FONT}`; ctx.fillStyle = '#ffcd6e';
  ctx.fillText('ATTITUDE', cx, cy + r + 26 > VIEW.h - 8 ? VIEW.h - 10 : cy + r + 26);
}

function drawBars(ctx, s) {
  const x = 258, y = VIEW.h - 158, w = 196;
  plate(ctx, x - 14, y - 14, w + 28, 146);
  const rows = [
    ['THROTTLE', s.throttle, '#ffd24d'],
    ['FUEL', s.fuel / 100, s.fuel < 18 ? '#ff6b57' : '#7ee7a0'],
    ['HULL', s.hull / 100, s.hull < 45 ? '#ff6b57' : '#8fd0ff'],
  ];
  rows.forEach(([label, frac, colour], i) => {
    const ry = y + i * 44;
    ctx.textAlign = 'left'; ctx.font = `700 14px ${FONT}`; ctx.fillStyle = '#ffcd6e';
    ctx.fillText(label, x, ry + 4);
    ctx.fillStyle = 'rgba(255,255,255,.16)';
    ctx.beginPath(); ctx.roundRect(x, ry + 10, w, 13, 6); ctx.fill();
    ctx.fillStyle = colour;
    ctx.beginPath(); ctx.roundRect(x, ry + 10, w * clamp(frac, 0, 1), 13, 6); ctx.fill();
  });
}

function drawMissionCard(ctx, s, m) {
  const w = 318, x = VIEW.w - w - 24, y = VIEW.h - 176;
  plate(ctx, x, y, w, 152);
  ctx.textAlign = 'left';
  ctx.font = `700 19px ${FONT}`; ctx.fillStyle = '#ffd24d';
  ctx.fillText(m.name, x + 18, y + 32);
  ctx.font = `600 17px ${FONT}`; ctx.fillStyle = '#fff3c4';
  const goal = s.ring < m.rings.length
    ? `Ring ${s.ring + 1} of ${m.rings.length} — follow the gold hoop`
    : 'All rings clear — land on the strip';
  ctx.fillText(goal, x + 18, y + 60);
  // Ring pips
  for (let i = 0; i < m.rings.length; i++) {
    ctx.beginPath(); ctx.arc(x + 26 + i * 27, y + 86, 9, 0, Math.PI * 2);
    ctx.fillStyle = i < s.ring ? '#7ee7a0' : i === s.ring ? '#ffd24d' : 'rgba(255,255,255,.22)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(8,20,30,.6)'; ctx.lineWidth = 1.5; ctx.stroke();
  }
  const mins = Math.floor(s.time / 60), secs = Math.floor(s.time % 60);
  ctx.font = `700 21px ${FONT}`; ctx.fillStyle = '#fff';
  ctx.fillText(`SCORE ${s.score}`, x + 18, y + 130);
  ctx.textAlign = 'right'; ctx.fillStyle = '#ffcd6e';
  ctx.fillText(`${mins}:${String(secs).padStart(2, '0')}`, x + w - 18, y + 130);
}

// Diamond on the next ring (or the runway), with distance; an edge arrow when
// the target is off-screen so the pilot always knows which way to turn.
function drawTargetMarker(ctx, s, cam, m) {
  const target = s.ring < m.rings.length
    ? m.rings[s.ring]
    : [WORLD.runway.x, 40, WORLD.runway.z];
  const [tx, ty, tz] = target;
  const dist = Math.hypot(tx - s.x, ty - s.y, tz - s.z);
  const p = project(cam, tx, ty, tz);
  const bearing = Math.atan2(tx - s.x, -(tz - s.z));
  const rel = wrapAngle(bearing - s.yaw);
  ctx.textAlign = 'center';
  if (p && p.x > 70 && p.x < VIEW.w - 70 && p.y > 90 && p.y < VIEW.h - 70) {
    ctx.strokeStyle = '#ffd24d'; ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(p.x, p.y - 20); ctx.lineTo(p.x + 15, p.y); ctx.lineTo(p.x, p.y + 20); ctx.lineTo(p.x - 15, p.y);
    ctx.closePath(); ctx.stroke();
    ctx.font = `700 16px ${FONT}`; ctx.fillStyle = '#ffe9a8';
    ctx.fillText(`${Math.round(dist)} m`, p.x, p.y + 42);
  } else {
    const ax = clamp(VIEW.w / 2 + Math.sin(rel) * 470, 80, VIEW.w - 80);
    const ay = clamp(VIEW.h / 2 - Math.cos(rel) * 240, 120, VIEW.h - 130);
    ctx.save(); ctx.translate(ax, ay); ctx.rotate(rel);
    ctx.fillStyle = '#ffd24d';
    ctx.beginPath(); ctx.moveTo(0, -24); ctx.lineTo(15, 12); ctx.lineTo(0, 4); ctx.lineTo(-15, 12);
    ctx.closePath(); ctx.fill();
    ctx.restore();
    ctx.font = `700 16px ${FONT}`; ctx.fillStyle = '#ffe9a8';
    ctx.fillText(`${s.ring < m.rings.length ? 'RING' : 'STRIP'} ${Math.round(dist)} m`, ax, ay + 42);
  }
}
