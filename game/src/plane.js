// plane.js — the aeroplane itself: a hand-drawn bush plane in chase view
// (wings flex, ailerons and elevator move, prop blurs) and a lit cockpit panel.
import { VIEW } from './config.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Chase view: the plane sits low-centre, banking and pitching with the flight
// model while the world rolls around it. input shows on the control surfaces.
export function drawPlaneChase(ctx, s, input, time) {
  const cx = VIEW.w / 2 + Math.sin(s.roll) * 26;
  const cy = VIEW.h * 0.62 - s.pitch * 90 + Math.sin(time * 2.1) * 2;
  const bank = s.roll * 0.82;
  const scale = 1 + clamp(s.speed - 55, -20, 40) * 0.0016;
  ctx.save();
  ctx.translate(cx, cy); ctx.rotate(bank); ctx.scale(scale, scale * (1 - Math.abs(s.pitch) * 0.12));

  // Tailplane + fin (behind everything)
  ctx.fillStyle = '#c33d2e';
  ctx.beginPath(); // horizontal stabiliser
  ctx.moveTo(-118, 26); ctx.lineTo(-30, 8); ctx.lineTo(30, 8); ctx.lineTo(118, 26);
  ctx.lineTo(96, 38); ctx.lineTo(-96, 38); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e8e0cc'; // elevator, deflects with pitch input
  const elev = input.pitch * 10;
  ctx.beginPath();
  ctx.moveTo(-96, 38); ctx.lineTo(96, 38); ctx.lineTo(88, 46 + elev); ctx.lineTo(-88, 46 + elev);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#c33d2e'; // fin with cream flash
  ctx.beginPath();
  ctx.moveTo(-7, 16); ctx.quadraticCurveTo(-4, -52, 10, -58);
  ctx.quadraticCurveTo(24, -40, 20, 14); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f3ead2';
  ctx.beginPath(); ctx.moveTo(1, -44); ctx.lineTo(15, -44); ctx.lineTo(17, -16); ctx.lineTo(3, -16);
  ctx.closePath(); ctx.fill();

  // Main wing: high-wing bush plane, slight dihedral, red tips, ailerons move.
  const flex = Math.sin(time * 7) * 1.6 + clamp(s.vspeed, -8, 8) * 0.5;
  const wing = (side) => {
    const tipY = -34 - flex + side * input.roll * 7;
    ctx.fillStyle = '#e8e0cc';
    ctx.beginPath();
    ctx.moveTo(side * 16, -26); ctx.lineTo(side * 268, tipY);
    ctx.lineTo(side * 276, tipY + 17); ctx.lineTo(side * 20, -4);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#c33d2e'; // tip
    ctx.beginPath();
    ctx.moveTo(side * 222, tipY + 4); ctx.lineTo(side * 268, tipY);
    ctx.lineTo(side * 276, tipY + 17); ctx.lineTo(side * 228, tipY + 19);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(90,70,50,.35)'; // aileron hinge line
    ctx.fillRect(side > 0 ? 150 : -226, tipY + 13, 76, 3);
    // Strut down to the fuselage
    ctx.strokeStyle = '#8a7a5c'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(side * 128, tipY + 22); ctx.lineTo(side * 24, 34); ctx.stroke();
  };
  wing(-1); wing(1);

  // Fuselage: cream body, red cheatline, tapered tail cone toward viewer.
  const body = ctx.createLinearGradient(0, -34, 0, 52);
  body.addColorStop(0, '#f7efdb'); body.addColorStop(0.55, '#e8dcc0'); body.addColorStop(1, '#b8a888');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(-30, -28);
  ctx.quadraticCurveTo(-38, 6, -24, 34);
  ctx.quadraticCurveTo(-12, 54, 0, 56);
  ctx.quadraticCurveTo(12, 54, 24, 34);
  ctx.quadraticCurveTo(38, 6, 30, -28);
  ctx.quadraticCurveTo(0, -40, -30, -28);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#c33d2e'; // cheatline
  ctx.beginPath();
  ctx.moveTo(-33, 12); ctx.quadraticCurveTo(0, 22, 33, 12);
  ctx.lineTo(30, 24); ctx.quadraticCurveTo(0, 33, -30, 24); ctx.closePath(); ctx.fill();
  // Cabin glass with a pilot silhouette
  const glass = ctx.createLinearGradient(0, -34, 0, 4);
  glass.addColorStop(0, '#bfe3f2'); glass.addColorStop(1, '#4a7d99');
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.moveTo(-24, -26); ctx.quadraticCurveTo(0, -36, 24, -26);
  ctx.lineTo(22, 2); ctx.quadraticCurveTo(0, 8, -22, 2); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(30,40,50,.75)';
  ctx.beginPath(); ctx.arc(0, -12, 8.5, 0, Math.PI * 2); ctx.fill();       // head
  ctx.beginPath(); ctx.ellipse(0, 4, 12, 8, 0, Math.PI, 0); ctx.fill();     // shoulders
  ctx.fillStyle = 'rgba(255,255,255,.5)'; // glass glint
  ctx.beginPath(); ctx.moveTo(-20, -26); ctx.lineTo(-6, -30); ctx.lineTo(-14, 0); ctx.lineTo(-21, -2);
  ctx.closePath(); ctx.fill();

  // Fixed gear with tundra tyres and wheel spats
  for (const side of [-1, 1]) {
    ctx.strokeStyle = '#6e6250'; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(side * 18, 40); ctx.lineTo(side * 44, 74); ctx.stroke();
    ctx.fillStyle = '#2b2b2e';
    ctx.beginPath(); ctx.ellipse(side * 48, 82, 13, 17, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#c33d2e';
    ctx.beginPath(); ctx.ellipse(side * 48, 74, 12, 10, 0, Math.PI, 0); ctx.fill();
  }
  // Navigation lights: red left, green right, strobe blink
  const strobe = (time % 1.4) < 0.07;
  for (const [side, colour] of [[-1, '#ff4444'], [1, '#44ff88']]) {
    ctx.fillStyle = colour;
    ctx.beginPath(); ctx.arc(side * 272, -26 - flex, strobe ? 6 : 3.5, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();

  // Prop blur ahead of the nose (drawn unrotated, faint disc + spinner hint)
  if (s.fuel > 0 && s.throttle > 0.03) {
    ctx.save();
    ctx.translate(VIEW.w / 2, VIEW.h * 0.62 - s.pitch * 90 - 118);
    ctx.fillStyle = 'rgba(240,240,235,.10)';
    ctx.beginPath(); ctx.ellipse(0, 0, 92, 96, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(60,50,40,.22)'; ctx.lineWidth = 6;
    for (let i = 0; i < 2; i++) {
      const a = s.propAngle + i * Math.PI;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * 14, Math.sin(a) * 14);
      ctx.lineTo(Math.cos(a) * 76, Math.sin(a) * 80); ctx.stroke();
    }
    ctx.restore();
  }
}

// Cockpit view: glareshield, six lit gauges, yoke that moves with input, nose ahead.
export function drawCockpit(ctx, s, input, time) {
  const horizonShift = s.pitch * 60;
  // Nose cowling
  ctx.fillStyle = '#c33d2e';
  ctx.beginPath();
  ctx.moveTo(VIEW.w / 2 - 150, VIEW.h * 0.78 + horizonShift);
  ctx.quadraticCurveTo(VIEW.w / 2, VIEW.h * 0.66 + horizonShift, VIEW.w / 2 + 150, VIEW.h * 0.78 + horizonShift);
  ctx.lineTo(VIEW.w / 2 + 210, VIEW.h); ctx.lineTo(VIEW.w / 2 - 210, VIEW.h);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.16)';
  ctx.beginPath();
  ctx.moveTo(VIEW.w / 2 - 60, VIEW.h * 0.75 + horizonShift);
  ctx.quadraticCurveTo(VIEW.w / 2, VIEW.h * 0.68 + horizonShift, VIEW.w / 2 + 20, VIEW.h * 0.74 + horizonShift);
  ctx.lineTo(VIEW.w / 2 - 20, VIEW.h); ctx.lineTo(VIEW.w / 2 - 90, VIEW.h);
  ctx.closePath(); ctx.fill();
  // Prop disc
  if (s.fuel > 0 && s.throttle > 0.03) {
    ctx.fillStyle = 'rgba(240,240,235,.08)';
    ctx.beginPath(); ctx.ellipse(VIEW.w / 2, VIEW.h * 0.62 + horizonShift, 210, 200, 0, 0, Math.PI * 2); ctx.fill();
  }
  // Windscreen pillars
  ctx.fillStyle = '#20262c';
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(VIEW.w / 2 + side * 330, 0); ctx.lineTo(VIEW.w / 2 + side * 430, 0);
    ctx.lineTo(VIEW.w / 2 + side * 640, VIEW.h); ctx.lineTo(VIEW.w / 2 + side * 560, VIEW.h);
    ctx.closePath(); ctx.fill();
  }
  // Panel
  const panelY = VIEW.h - 168;
  const panel = ctx.createLinearGradient(0, panelY, 0, VIEW.h);
  panel.addColorStop(0, '#2c343c'); panel.addColorStop(1, '#171d23');
  ctx.fillStyle = panel;
  ctx.beginPath();
  ctx.moveTo(90, VIEW.h); ctx.lineTo(150, panelY + 26);
  ctx.quadraticCurveTo(VIEW.w / 2, panelY - 34, VIEW.w - 150, panelY + 26);
  ctx.lineTo(VIEW.w - 90, VIEW.h); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(255,205,110,.5)'; ctx.lineWidth = 2; ctx.stroke();

  const knots = s.speed * 1.944, feet = s.y * 3.281;
  const gauges = [
    ['KNOTS', knots / 180, Math.round(knots)],
    ['ALT FT', (feet % 10000) / 10000, Math.round(feet)],
    ['RPM', s.fuel > 0 ? s.throttle : 0, Math.round((s.fuel > 0 ? s.throttle : 0) * 2700)],
    ['FUEL', s.fuel / 100, Math.round(s.fuel)],
    ['VSI', clamp(0.5 + s.vspeed / 24, 0, 1), Math.round(s.vspeed * 197)],
    ['HULL', s.hull / 100, Math.round(s.hull)],
  ];
  gauges.forEach(([label, frac, value], i) => {
    const gx = 252 + i * 118, gy = panelY + 74, r = 52;
    ctx.beginPath(); ctx.arc(gx, gy, r, 0, Math.PI * 2);
    ctx.fillStyle = '#0d1116'; ctx.fill();
    ctx.strokeStyle = '#c8b98a'; ctx.lineWidth = 3; ctx.stroke();
    for (let tick = 0; tick <= 10; tick++) {
      const a = Math.PI * 0.75 + (tick / 10) * Math.PI * 1.5;
      ctx.strokeStyle = tick > 8 ? '#ff6b57' : '#e8e0cc'; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(gx + Math.cos(a) * (r - 9), gy + Math.sin(a) * (r - 9));
      ctx.lineTo(gx + Math.cos(a) * (r - 3), gy + Math.sin(a) * (r - 3));
      ctx.stroke();
    }
    const na = Math.PI * 0.75 + clamp(frac, 0, 1) * Math.PI * 1.5;
    ctx.strokeStyle = '#ffd24d'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(gx, gy);
    ctx.lineTo(gx + Math.cos(na) * (r - 13), gy + Math.sin(na) * (r - 13)); ctx.stroke();
    ctx.fillStyle = '#f3ead2'; ctx.textAlign = 'center';
    ctx.font = '700 13px Trebuchet MS, sans-serif';
    ctx.fillText(label, gx, gy + 26);
    ctx.font = '700 17px Trebuchet MS, sans-serif';
    ctx.fillText(String(value), gx, gy + 45);
  });
  // Yoke, turning and pushing with the pilot's input
  ctx.save();
  ctx.translate(VIEW.w / 2, VIEW.h + 14);
  ctx.rotate(input.roll * 0.5);
  ctx.translate(0, -input.pitch * 16);
  ctx.strokeStyle = '#11161b'; ctx.lineWidth = 17; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-96, -52); ctx.quadraticCurveTo(0, -88, 96, -52); ctx.stroke();
  ctx.lineWidth = 13;
  ctx.beginPath(); ctx.moveTo(0, -70); ctx.lineTo(0, 6); ctx.stroke();
  ctx.fillStyle = '#c33d2e';
  ctx.beginPath(); ctx.arc(0, -70, 15, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  // Stall lamp
  if (s.stalled && Math.floor(time * 5) % 2 === 0) {
    ctx.fillStyle = '#ff3b30';
    ctx.beginPath(); ctx.arc(VIEW.w / 2, panelY + 8, 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.font = '700 13px Trebuchet MS, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('STALL', VIEW.w / 2, panelY + 13);
  }
}
