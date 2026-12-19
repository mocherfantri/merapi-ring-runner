// render3d.js — software 3D renderer: chase/cockpit camera, sky, sea, island terrain,
// runway, village, trees, boats, clouds and the target rings. Painter's algorithm.
import { VIEW, WORLD, MISSIONS, SKIES } from './config.js';
import { terrainHeight, surfaceColour } from './world.js';
import { forwardVector } from './physics.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// Camera basis from the aeroplane's attitude. Chase view sits behind and above;
// roll is damped so the horizon tilts without making the pilot seasick.
export function makeCamera(s, cockpit) {
  const f = forwardVector(s);
  const roll = s.roll * (cockpit ? 1 : 0.55);
  const pitch = s.pitch * (cockpit ? 1 : 0.82);
  const cp = Math.cos(pitch), sp = Math.sin(pitch);
  const fwd = { x: Math.sin(s.yaw) * cp, y: sp, z: -Math.cos(s.yaw) * cp };
  // Right and up before roll, then rotate both around the forward axis.
  let right = { x: Math.cos(s.yaw), y: 0, z: Math.sin(s.yaw) };
  let up = { // right × fwd — points at the sky, not the sea
    x: right.y * fwd.z - right.z * fwd.y,
    y: right.z * fwd.x - right.x * fwd.z,
    z: right.x * fwd.y - right.y * fwd.x,
  };
  const cr = Math.cos(roll), sr = Math.sin(roll);
  const r2 = { x: right.x * cr + up.x * sr, y: right.y * cr + up.y * sr, z: right.z * cr + up.z * sr };
  const u2 = { x: up.x * cr - right.x * sr, y: up.y * cr - right.y * sr, z: up.z * cr - right.z * sr };
  const back = cockpit ? 0 : 40, lift = cockpit ? 2.2 : 13;
  return {
    pos: { x: s.x - f.x * back + u2.x * lift, y: s.y - f.y * back + u2.y * lift, z: s.z - f.z * back + u2.z * lift },
    fwd, right: r2, up: u2, yaw: s.yaw, pitch, roll,
  };
}

export function project(cam, x, y, z) {
  const dx = x - cam.pos.x, dy = y - cam.pos.y, dz = z - cam.pos.z;
  const cz = dx * cam.fwd.x + dy * cam.fwd.y + dz * cam.fwd.z;
  if (cz < 3) return null;
  const cx = dx * cam.right.x + dy * cam.right.y + dz * cam.right.z;
  const cy = dx * cam.up.x + dy * cam.up.y + dz * cam.up.z;
  return {
    x: VIEW.w / 2 + (cx / cz) * VIEW.fov,
    y: VIEW.h / 2 - (cy / cz) * VIEW.fov,
    z: cz, scale: VIEW.fov / cz,
  };
}

function poly(ctx, pts, fill) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
}

export function drawSky(ctx, s, cam) {
  const sky = SKIES[MISSIONS[s.mission].sky];
  const horizonY = VIEW.h / 2 + Math.tan(cam.pitch) * VIEW.fov * 0.9;
  const grad = ctx.createLinearGradient(0, 0, 0, Math.max(horizonY, 80));
  grad.addColorStop(0, sky.top); grad.addColorStop(0.62, sky.mid); grad.addColorStop(1, sky.horizon);
  ctx.fillStyle = grad; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  // Sun disc + glow, placed by azimuth relative to heading.
  let dAz = sky.sunAz - cam.yaw;
  dAz = Math.atan2(Math.sin(dAz), Math.cos(dAz));
  if (Math.abs(dAz) < 1.35) {
    const sx = VIEW.w / 2 + Math.tan(dAz) * VIEW.fov;
    const sy = horizonY - Math.tan(sky.sunEl - cam.pitch) * VIEW.fov;
    const glow = ctx.createRadialGradient(sx, sy, 4, sx, sy, 260);
    glow.addColorStop(0, sky.sun); glow.addColorStop(0.14, sky.sun + 'cc');
    glow.addColorStop(1, 'rgba(255,220,150,0)');
    ctx.fillStyle = glow; ctx.fillRect(sx - 260, sy - 260, 520, 520);
    ctx.beginPath(); ctx.arc(sx, sy, 34, 0, Math.PI * 2); ctx.fillStyle = sky.sun; ctx.fill();
  }
  return sky;
}

// Sea first (a huge quad at y=0), then terrain cells far-to-near so hills
// correctly cover the water and each other.
export function drawTerrain(ctx, s, cam, sky) {
  const seaPts = [[-9000, -9000], [9000, -9000], [9000, 9000], [-9000, 9000]]
    .map(([x, z]) => project(cam, x, 0, z));
  if (seaPts.every(Boolean)) {
    const g = ctx.createLinearGradient(0, VIEW.h * 0.42, 0, VIEW.h);
    g.addColorStop(0, sky.horizon); g.addColorStop(0.25, sky.sea); g.addColorStop(1, sky.sea);
    poly(ctx, seaPts, g);
  } else { ctx.fillStyle = sky.sea; ctx.fillRect(0, VIEW.h / 2, VIEW.w, VIEW.h / 2); }

  const step = WORLD.gridStep, radius = WORLD.gridRadius;
  const cx0 = Math.round(cam.pos.x / step) * step, cz0 = Math.round(cam.pos.z / step) * step;
  const cells = [];
  for (let gx = cx0 - radius; gx < cx0 + radius; gx += step) {
    for (let gz = cz0 - radius; gz < cz0 + radius; gz += step) {
      const mx = gx + step / 2, mz = gz + step / 2;
      const dist = Math.hypot(mx - cam.pos.x, mz - cam.pos.z);
      if (dist > radius) continue;
      const h = terrainHeight(mx, mz);
      if (h < 0.5 && dist > 500) continue; // open sea already drawn
      cells.push({ gx, gz, mx, mz, h, dist });
    }
  }
  cells.sort((a, b) => b.dist - a.dist);
  for (const c of cells) {
    const corners = [
      [c.gx, c.gz], [c.gx + step, c.gz], [c.gx + step, c.gz + step], [c.gx, c.gz + step],
    ].map(([x, z]) => project(cam, x, Math.max(terrainHeight(x, z), 0), z));
    if (corners.some((p) => !p)) continue;
    const slope = Math.abs(terrainHeight(c.mx + 40, c.mz) - terrainHeight(c.mx - 40, c.mz)) / 80
      + Math.abs(terrainHeight(c.mx, c.mz + 40) - terrainHeight(c.mx, c.mz - 40)) / 80;
    let colour = surfaceColour(c.mx, c.mz, c.h, slope, sky.ambient);
    if (c.dist > 1500) { // aerial perspective toward the horizon colour
      const t = clamp((c.dist - 1500) / 900, 0, 0.55);
      colour = mixColour(colour, sky.horizon, t);
    }
    poly(ctx, corners, colour);
  }
}

function mixColour(rgbString, hex, t) {
  const m = rgbString.match(/\d+/g).map(Number);
  const h = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return `rgb(${m.map((c, i) => Math.round(c + (h[i] - c) * t)).join(',')})`;
}

export function drawRunway(ctx, cam, time) {
  const r = WORLD.runway, y = 18.6, hw = r.width / 2, hl = r.length / 2;
  const quad = (x0, z0, x1, z1, fill) => {
    const pts = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([x, z]) => project(cam, x, y, z));
    if (pts.every(Boolean)) poly(ctx, pts, fill);
  };
  for (let seg = 0; seg < 10; seg++) { // segmented: near-camera corners drop one slice only
    const z0 = r.z - hl + (seg / 10) * r.length, z1 = r.z - hl + ((seg + 1) / 10) * r.length;
    quad(r.x - hw - 26, z0 - (seg === 0 ? 26 : 0), r.x + hw + 26, z1 + (seg === 9 ? 26 : 0), '#7d9a5e');
    quad(r.x - hw, z0, r.x + hw, z1, '#3c4148');                               // asphalt
    quad(r.x - hw, z0, r.x - hw + 3, z1, '#e8e4d8');
    quad(r.x + hw - 3, z0, r.x + hw, z1, '#e8e4d8');
  }
  for (let i = -5; i <= 5; i++) { // centreline dashes + threshold bars
    quad(r.x - 1.6, r.z + i * 68 - 16, r.x + 1.6, r.z + i * 68 + 16, '#f5f1e2');
  }
  for (const end of [-1, 1]) {
    for (let i = -3; i <= 3; i++) {
      quad(r.x + i * 8 - 2, r.z + end * (hl - 26), r.x + i * 8 + 2, r.z + end * (hl - 6), '#f5f1e2');
    }
  }
  // Edge lights, gently pulsing — the strip reads from far away at dusk.
  ctx.fillStyle = `rgba(255,214,120,${0.65 + 0.35 * Math.sin(time * 3)})`;
  for (let i = -6; i <= 6; i++) {
    for (const side of [-1, 1]) {
      const p = project(cam, r.x + side * (hw + 7), y + 1.5, r.z + i * 60);
      if (p) { ctx.beginPath(); ctx.arc(p.x, p.y, clamp(p.scale * 1.6, 1, 5), 0, Math.PI * 2); ctx.fill(); }
    }
  }
  // Hangar + windsock beside the strip.
  drawBox(ctx, cam, r.x + 120, 18, r.z - 180, 56, 20, 40, '#9a5b38', '#6e3f24');
  const sockBase = project(cam, r.x - 90, 18, r.z + 120);
  const sockTop = project(cam, r.x - 90, 34, r.z + 120);
  if (sockBase && sockTop) {
    ctx.strokeStyle = '#e8e4d8'; ctx.lineWidth = clamp(sockBase.scale, 1, 4);
    ctx.beginPath(); ctx.moveTo(sockBase.x, sockBase.y); ctx.lineTo(sockTop.x, sockTop.y); ctx.stroke();
    const flap = Math.sin(time * 6) * 3;
    ctx.fillStyle = '#f07f2e';
    ctx.beginPath(); ctx.moveTo(sockTop.x, sockTop.y);
    ctx.lineTo(sockTop.x + clamp(sockTop.scale * 13, 6, 42), sockTop.y + flap);
    ctx.lineTo(sockTop.x, sockTop.y + clamp(sockTop.scale * 4, 3, 12)); ctx.closePath(); ctx.fill();
  }
}

export function drawBox(ctx, cam, x, y, z, w, h, d, wall, roof) {
  const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  const base = c.map(([a, b]) => project(cam, x + a * w / 2, y, z + b * d / 2));
  const top = c.map(([a, b]) => project(cam, x + a * w / 2, y + h, z + b * d / 2));
  if (base.some((p) => !p) || top.some((p) => !p)) return;
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    poly(ctx, [base[i], base[j], top[j], top[i]], i % 2 ? wall : shade(wall, 0.82));
  }
  const ridge1 = project(cam, x, y + h * 1.45, z - d / 2);
  const ridge2 = project(cam, x, y + h * 1.45, z + d / 2);
  if (ridge1 && ridge2) {
    poly(ctx, [top[0], top[1], ridge1], roof);
    poly(ctx, [top[1], top[2], ridge2, ridge1], shade(roof, 0.9));
    poly(ctx, [top[2], top[3], ridge2], roof);
    poly(ctx, [top[3], top[0], ridge1, ridge2], shade(roof, 0.78));
  }
}

function shade(hex, f) {
  const h = [1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * f));
  return `rgb(${h.join(',')})`;
}

// Trees, houses, boats, lighthouse — sorted far-to-near in one pass.
export function drawDressing(ctx, cam, dressing, time) {
  const items = [];
  for (const t of dressing.trees) {
    const d = Math.hypot(t.x - cam.pos.x, t.z - cam.pos.z);
    if (d < 1700) items.push({ d, draw: () => drawTree(ctx, cam, t) });
  }
  for (const house of dressing.houses) {
    const d = Math.hypot(house.x - cam.pos.x, house.z - cam.pos.z);
    if (d < 2200) items.push({ d, draw: () =>
      drawBox(ctx, cam, house.x, house.y, house.z, house.w, house.h, house.w * 0.8, '#e6d9bd', house.roof) });
  }
  for (const boat of dressing.boats) {
    const d = Math.hypot(boat.x - cam.pos.x, boat.z - cam.pos.z);
    if (d < 3200) items.push({ d, draw: () => drawBoat(ctx, cam, boat, time) });
  }
  items.sort((a, b) => b.d - a.d);
  for (const item of items) item.draw();
  drawLighthouse(ctx, cam, time);
}

function drawTree(ctx, cam, t) {
  const base = project(cam, t.x, t.y, t.z);
  if (!base) return;
  const h = (t.palm ? 17 : 21) * t.s * base.scale;
  if (h < 2.5) return;
  ctx.strokeStyle = '#5d4630'; ctx.lineWidth = clamp(base.scale * 1.4, 1, 5);
  ctx.beginPath(); ctx.moveTo(base.x, base.y); ctx.lineTo(base.x, base.y - h * 0.45); ctx.stroke();
  if (t.palm) {
    ctx.strokeStyle = '#2f7d46'; ctx.lineWidth = clamp(base.scale * 1.1, 1, 4);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath(); ctx.moveTo(base.x, base.y - h * 0.72);
      ctx.quadraticCurveTo(base.x + Math.cos(a) * h * 0.34, base.y - h * 0.95,
        base.x + Math.cos(a) * h * 0.52, base.y - h * 0.62);
      ctx.stroke();
    }
  } else {
    ctx.fillStyle = '#256b3a';
    ctx.beginPath();
    ctx.moveTo(base.x, base.y - h);
    ctx.lineTo(base.x - h * 0.34, base.y - h * 0.3);
    ctx.lineTo(base.x + h * 0.34, base.y - h * 0.3);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#2f7d46';
    ctx.beginPath();
    ctx.moveTo(base.x, base.y - h * 1.12);
    ctx.lineTo(base.x - h * 0.24, base.y - h * 0.55);
    ctx.lineTo(base.x + h * 0.24, base.y - h * 0.55);
    ctx.closePath(); ctx.fill();
  }
}

function drawBoat(ctx, cam, boat, time) {
  const bob = Math.sin(time * 1.3 + boat.x) * 0.8;
  const p = project(cam, boat.x, 2 + bob, boat.z);
  if (!p) return;
  const w = 34 * boat.s * p.scale;
  if (w < 3) return;
  ctx.fillStyle = '#7a4a2c';
  ctx.beginPath();
  ctx.moveTo(p.x - w, p.y); ctx.lineTo(p.x + w, p.y);
  ctx.lineTo(p.x + w * 0.7, p.y + w * 0.22); ctx.lineTo(p.x - w * 0.7, p.y + w * 0.22);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#f3ead2'; // lateen sail
  ctx.beginPath();
  ctx.moveTo(p.x, p.y - w * 1.5); ctx.lineTo(p.x + w * 0.85, p.y - w * 0.1);
  ctx.lineTo(p.x - w * 0.15, p.y - w * 0.1); ctx.closePath(); ctx.fill();
}

function drawLighthouse(ctx, cam, time) {
  const L = WORLD.lighthouse;
  const baseY = Math.max(terrainHeight(L.x, L.z), 2);
  const base = project(cam, L.x, baseY, L.z);
  const top = project(cam, L.x, baseY + 58, L.z);
  if (!base || !top) return;
  const w = clamp(base.scale * 9, 2, 26);
  for (let i = 0; i < 4; i++) {
    const y0 = base.y + (top.y - base.y) * (i / 4);
    const y1 = base.y + (top.y - base.y) * ((i + 1) / 4);
    ctx.fillStyle = i % 2 ? '#c33d2e' : '#f3ead2';
    ctx.beginPath();
    ctx.moveTo(base.x - w * (1 - i * 0.1), y0); ctx.lineTo(base.x + w * (1 - i * 0.1), y0);
    ctx.lineTo(base.x + w * (0.9 - i * 0.1), y1); ctx.lineTo(base.x - w * (0.9 - i * 0.1), y1);
    ctx.closePath(); ctx.fill();
  }
  const beam = Math.sin(time * 0.7) * 0.9;
  const glow = ctx.createRadialGradient(top.x, top.y, 2, top.x, top.y, 90);
  glow.addColorStop(0, 'rgba(255,240,180,.95)'); glow.addColorStop(1, 'rgba(255,240,180,0)');
  ctx.fillStyle = glow; ctx.fillRect(top.x - 90, top.y - 90, 180, 180);
  ctx.strokeStyle = 'rgba(255,240,180,.4)'; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(top.x, top.y);
  ctx.lineTo(top.x + Math.sin(beam) * 320, top.y + 26); ctx.stroke();
}

// Target rings: next one gold with a light pillar, cleared ones green ghosts,
// upcoming ones pale. Drawn as segmented hoops in 3D.
export function drawRings(ctx, s, cam, time) {
  const m = MISSIONS[s.mission];
  const order = m.rings.map((r, i) => ({ r, i, d: Math.hypot(r[0] - cam.pos.x, r[2] - cam.pos.z) }))
    .sort((a, b) => b.d - a.d);
  for (const { r, i } of order) {
    const [rx, ry, rz] = r;
    const prev = m.rings[i - 1] || [m.start.x, m.start.y, m.start.z];
    const next = m.rings[i + 1] || [WORLD.runway.x, 120, WORLD.runway.z];
    let nx = next[0] - prev[0], nz = next[2] - prev[2];
    const len = Math.hypot(nx, nz) || 1; nx /= len; nz /= len;
    const isNext = i === s.ring, done = i < s.ring;
    if (isNext) { // beacon pillar so the goal reads across the island
      const foot = project(cam, rx, Math.max(terrainHeight(rx, rz), 0), rz);
      const head = project(cam, rx, ry, rz);
      if (foot && head) {
        const g = ctx.createLinearGradient(0, head.y, 0, foot.y);
        g.addColorStop(0, 'rgba(255,205,80,.5)'); g.addColorStop(1, 'rgba(255,205,80,0)');
        ctx.fillStyle = g;
        const w = clamp(head.scale * 7, 3, 30);
        ctx.fillRect(head.x - w / 2, head.y, w, foot.y - head.y);
      }
    }
    const radius = m.ringRadius * (isNext ? 1 + Math.sin(time * 4) * 0.03 : 1);
    ctx.lineCap = 'round';
    for (let seg = 0; seg < 28; seg++) {
      const a0 = (seg / 28) * Math.PI * 2, a1 = ((seg + 1) / 28) * Math.PI * 2;
      const point = (a) => project(cam,
        rx + Math.cos(a) * radius * nz, ry + Math.sin(a) * radius, rz - Math.cos(a) * radius * nx);
      const p0 = point(a0), p1 = point(a1);
      if (!p0 || !p1) continue;
      ctx.strokeStyle = done ? 'rgba(110,230,150,.4)'
        : isNext ? (seg % 2 ? '#ffd24d' : '#ff9d2e')
        : 'rgba(240,248,255,.55)';
      ctx.lineWidth = clamp(p0.scale * (isNext ? 4.6 : 3), 1.2, 17);
      ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
    }
    if (isNext) {
      const c = project(cam, rx, ry, rz);
      if (c) {
        ctx.fillStyle = '#fff3c4';
        ctx.font = `700 ${clamp(c.scale * 15, 13, 30)}px Trebuchet MS, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText(String(i + 1), c.x, c.y - m.ringRadius * c.scale - 12);
      }
    }
  }
}

export function drawClouds(ctx, cam, dressing, sky) {
  const sorted = [...dressing.clouds]
    .map((c) => ({ c, d: Math.hypot(c.x - cam.pos.x, c.z - cam.pos.z) }))
    .sort((a, b) => b.d - a.d);
  for (const { c } of sorted) {
    const p = project(cam, c.x, c.y, c.z);
    if (!p) continue;
    const w = c.s * p.scale;
    if (w < 14 || p.x < -w || p.x > VIEW.w + w) continue;
    ctx.fillStyle = sky.ambient > 0.95 ? 'rgba(255,255,255,.88)' : 'rgba(255,226,200,.85)';
    for (let i = 0; i < c.puffs; i++) {
      const ox = Math.sin(c.seed + i * 2.4) * w * 0.42;
      const oy = Math.cos(c.seed * 2 + i * 1.7) * w * 0.1;
      const r = w * (0.24 + 0.1 * Math.sin(c.seed + i));
      ctx.beginPath(); ctx.ellipse(p.x + ox, p.y + oy, r, r * 0.52, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
}
