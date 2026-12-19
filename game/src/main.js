// main.js — Merapi Ring Runner: screen flow (title → briefing → flying →
// landed/crashed → next sortie), the frame loop, and overlay panels.
import { VIEW, MISSIONS } from './config.js';
import { buildDressing } from './world.js';
import { newFlight, stepFlight } from './physics.js';
import { makeCamera, drawSky, drawTerrain, drawRunway, drawDressing, drawRings, drawClouds } from './render3d.js';
import { drawPlaneChase, drawCockpit } from './plane.js';
import { drawHud } from './hud.js';
import { FlightInput } from './input.js';
import { FlightAudio } from './audio.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('sky');
const ctx = canvas.getContext('2d');
const overlay = document.getElementById('overlay');
const params = new URLSearchParams(location.search);
const dressing = buildDressing(Number(params.get('seed')) || 7);
const audio = new FlightAudio();

const game = {
  screen: 'title',           // title | briefing | flying | ended
  mission: 0, carryScore: 0, completed: [false, false, false],
  state: newFlight(0), cockpit: false, paused: false, muted: false,
  input: { pitch: 0, roll: 0, throttleDelta: 0, brake: false },
  time: 0,
};

const KEYS_HTML = `<div class="keys">
  <span><b>←</b><b>→</b> bank</span><span><b>↑</b><b>↓</b> climb / descend</span>
  <span><b>W</b><b>S</b> throttle</span><span><b>Space</b> air brake</span>
  <span><b>Hold mouse</b> steer</span><span><b>C</b> cockpit</span>
  <span><b>P</b> pause</span><span><b>R</b> restart</span><span><b>M</b> sound</span></div>`;

function showTitle() {
  game.screen = 'title';
  game.state = newFlight(game.mission, game.carryScore);
  // A scenic idle pose behind the panel.
  Object.assign(game.state, { x: 200, y: 430, z: 1250, yaw: -0.5, roll: -0.3, pitch: 0.03, speed: 60 });
  overlay.innerHTML = `<section class="panel">
    <div class="kicker">Nusantara Bush Flying Club</div>
    <h1>MERAPI<br>RING RUNNER</h1>
    <p>Thread the gold rings over rice terraces, harbour and volcano in a little
       red-and-cream bush plane — then bring her home and grease the landing.
       Watch your fuel, mind the stall, and don't bend the aeroplane.</p>
    <div class="missions">${MISSIONS.map((m, i) => `
      <div class="mission-card ${game.completed[i] ? 'done' : ''}">
        <b>${game.completed[i] ? '✓ ' : ''}${m.name}</b><span>${m.brief}</span>
      </div>`).join('')}</div>
    ${KEYS_HTML}
    <div class="btn-row"><button data-action="start">Take off — Sortie ${game.mission + 1}</button></div>
    <p class="small">Altitude, speed and heading live on the HUD. C swaps chase and cockpit views.</p>
  </section>`;
  wireButtons();
}

function showBriefing() {
  game.screen = 'briefing';
  const m = MISSIONS[game.mission];
  overlay.innerHTML = `<section class="panel">
    <div class="kicker">Briefing</div>
    <h2>${m.name}</h2>
    <p>${m.brief}</p>
    <p><b>${m.rings.length} rings</b> in order — the gold hoop is next, centre hits pay bonus.
       ${m.wind ? `Wind ${m.wind} m/s${m.gust ? ' with gusts' : ''} will push you sideways.` : 'Calm air.'}
       Fuel is finite: full throttle drinks it. Finish by landing on the north–south strip,
       slow and gentle — under 120 kt, wings level.</p>
    ${KEYS_HTML}
    <div class="btn-row">
      <button data-action="fly">Fly it</button>
      <button class="ghost" data-action="title">Back</button>
    </div>
  </section>`;
  wireButtons();
}

function showEnded() {
  game.screen = 'ended';
  const s = game.state;
  const landed = s.phase === 'landed';
  const last = game.mission >= MISSIONS.length - 1;
  overlay.innerHTML = `<section class="panel">
    <div class="kicker">${MISSIONS[game.mission].name}</div>
    <h2>${landed ? (last ? '🏆 Club Champion!' : '✈️ Sortie Complete') : '💥 She\'s Bent'}</h2>
    <p>${s.landingGrade}</p>
    <p>Rings ${s.ring}/${MISSIONS[game.mission].rings.length} ·
       Time ${Math.floor(s.time / 60)}:${String(Math.floor(s.time % 60)).padStart(2, '0')} ·
       Fuel left ${Math.round(s.fuel)} · Hull ${Math.round(s.hull)}</p>
    <div class="score-line">Score ${s.score}</div>
    <div class="btn-row">
      ${landed && !last ? '<button data-action="next">Next sortie</button>' : ''}
      ${landed && last ? '<button data-action="again">Fly the circuit again</button>' : ''}
      <button class="${landed ? 'ghost' : ''}" data-action="retry">${landed ? 'Refly sortie' : 'Try again'}</button>
      <button class="ghost" data-action="title">Club house</button>
    </div>
    <p class="small">Enter continues · R restarts the sortie</p>
  </section>`;
  wireButtons();
}

function wireButtons() {
  overlay.querySelectorAll('button').forEach((btn) => {
    btn.addEventListener('click', () => { audio.ensure(); audio.click(); act(btn.dataset.action); });
  });
}

function startFlying() {
  game.state = newFlight(game.mission, game.carryScore);
  game.screen = 'flying'; game.paused = false;
  overlay.innerHTML = '';
  audio.ensure();
}

function act(action) {
  if (action === 'start') showBriefing();
  else if (action === 'fly') startFlying();
  else if (action === 'title') {
    if (game.screen === 'ended' && game.state.phase === 'landed') game.carryScore = game.state.score;
    game.mission = game.completed.findIndex((c) => !c);
    if (game.mission < 0) { game.mission = 0; game.carryScore = 0; game.completed = [false, false, false]; }
    showTitle();
  }
  else if (action === 'retry') startFlying();
  else if (action === 'next') {
    game.carryScore = game.state.score;
    game.mission = Math.min(game.mission + 1, MISSIONS.length - 1);
    showBriefing();
  } else if (action === 'again') {
    game.carryScore = 0; game.mission = 0; game.completed = [false, false, false];
    showBriefing();
  }
}

const input = new FlightInput(canvas, (action) => {
  if (action === 'pointer') { audio.ensure(); return; }
  if (action === 'camera' && game.screen === 'flying') game.cockpit = !game.cockpit;
  else if (action === 'mute') { game.muted = audio.toggleMute(); }
  else if (action === 'pause' && game.screen === 'flying') game.paused = !game.paused;
  else if (action === 'restart' && (game.screen === 'flying' || game.screen === 'ended')) startFlying();
  else if (action === 'confirm') {
    audio.ensure();
    if (game.screen === 'title') showBriefing();
    else if (game.screen === 'briefing') startFlying();
    else if (game.screen === 'ended') {
      const s = game.state;
      if (s.phase === 'landed' && game.mission < MISSIONS.length - 1) act('next');
      else if (s.phase === 'landed') act('again');
      else startFlying();
    }
  }
});

function drainEvents() {
  for (const event of game.state.events.splice(0)) {
    if (event === 'ring') audio.ring();
    else if (event === 'clip') audio.clip();
    else if (event === 'bounce') audio.bounce();
    else if (event === 'landed') { audio.landed(); game.completed[game.mission] = true; showEnded(); }
    else if (event === 'crashed') { audio.crashed(); showEnded(); }
  }
}

function render() {
  const s = game.state;
  const cam = makeCamera(s, game.cockpit && game.screen === 'flying');
  if (s.shake > 0) { // crash / stall buffet
    cam.pos.x += (Math.random() - 0.5) * s.shake * 2.4;
    cam.pos.y += (Math.random() - 0.5) * s.shake * 2.4;
  }
  const sky = drawSky(ctx, s, cam);
  drawTerrain(ctx, s, cam, sky);
  drawRunway(ctx, cam, game.time);
  drawDressing(ctx, cam, dressing, game.time);
  drawRings(ctx, s, cam, game.time);
  drawClouds(ctx, cam, dressing, sky);
  if (game.screen === 'flying' || game.screen === 'ended') {
    if (game.cockpit) drawCockpit(ctx, s, game.input, game.time);
    else drawPlaneChase(ctx, s, game.input, game.time);
    if (game.screen === 'flying') drawHud(ctx, s, cam, { ...game, cockpit: game.cockpit });
  } else {
    drawPlaneChase(ctx, s, { pitch: 0, roll: -0.4 }, game.time);
  }
  if (s.phase === 'crashed') { // dust-dark vignette over the wreck
    const g = ctx.createRadialGradient(VIEW.w / 2, VIEW.h / 2, 220, VIEW.w / 2, VIEW.h / 2, 780);
    g.addColorStop(0, 'rgba(40,26,16,0)'); g.addColorStop(1, 'rgba(40,26,16,.55)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  game.time += dt;
  if (game.screen === 'flying' && !game.paused) {
    game.input = input.read();
    // Two substeps keep ring-plane crossing honest at full speed.
    stepFlight(game.state, game.input, dt / 2);
    stepFlight(game.state, game.input, dt / 2);
    drainEvents();
  } else if (game.screen === 'title') {
    // Slow scenic drift behind the title panel.
    game.state.yaw += dt * 0.045;
    game.state.x += Math.sin(game.state.yaw) * 26 * dt;
    game.state.z += -Math.cos(game.state.yaw) * 26 * dt;
    game.state.propAngle += dt * 60;
  }
  audio.update(game.state, game.screen === 'flying' && !game.paused);
  render();
  requestAnimationFrame(frame);
}

// Boot: title, or a deterministic screenshot pose.
const shot = params.get('shot');
if (shot) {
  applyShot(game, shot);
  if (game.screen === 'title') showTitle(); else overlay.innerHTML = '';
} else {
  showTitle();
}
requestAnimationFrame(frame);

// Test hook: playtests drive the real game through this handle.
window.__merapi = { game, startFlying, showTitle, showBriefing, act, MISSIONS };
