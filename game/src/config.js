// config.js — every tunable number for Merapi Ring Runner in one place.
export const VIEW = { w: 1280, h: 720, fov: 820 }; // fov = focal length in pixels

export const PLANE = {
  maxSpeed: 88,        // m/s at full throttle, level (≈171 kt)
  stallSpeed: 27,      // below this the wing stops flying
  cruiseThrottle: 0.62,
  pitchRate: 0.6,     // rad/s at full elevator
  rollRate: 2.1,       // rad/s at full aileron
  maxPitch: 0.72,
  maxRoll: 1.15,
  turnFromRoll: 0.62,  // heading change per radian of bank, per second
  gravity: 9.8,
  drag: 0.0038,
  fuelBurn: 0.55,      // fuel units per second at full throttle
};

export const WORLD = {
  islandRadius: 2700,
  volcano: { x: -980, z: -820, peak: 640, radius: 1150 },
  runway: { x: 560, z: 980, length: 760, width: 64, heading: 0 }, // heading 0 = north
  village: { x: 820, z: 760 },
  lighthouse: { x: 1560, z: 420 },
  gridStep: 150,
  gridRadius: 2250,
};

// Three sorties over the same island: dawn calm, noon crosswind, sunset gusts.
// Rings are [x, altitude, z]; the course is flown in order, then land on the strip.
export const MISSIONS = [
  {
    name: 'Sortie 1 · Dawn Patrol',
    brief: 'Six wide rings over the bay and the rice terraces. Calm air — learn the aeroplane, then grease the landing.',
    sky: 'dawn', wind: 0, gust: 0, ringRadius: 62, fuel: 100, parTime: 150,
    start: { x: 560, y: 330, z: 1750, yaw: 0, speed: 56 },
    rings: [
      [560, 330, 900], [150, 380, 250], [-420, 430, -260],
      [-980, 520, -60], [-350, 400, 620], [420, 300, 1150],
    ],
  },
  {
    name: 'Sortie 2 · Terrace Run',
    brief: 'Eight tighter rings, low over the terraces and the harbour. A steady crosswind pushes you off the line.',
    sky: 'noon', wind: 7, gust: 1.5, ringRadius: 50, fuel: 92, parTime: 170,
    start: { x: 560, y: 300, z: 1800, yaw: 0, speed: 58 },
    rings: [
      [300, 260, 1050], [-260, 210, 640], [-760, 300, 180], [-1240, 430, -420],
      [-700, 560, -1080], [60, 430, -760], [760, 300, -180], [980, 240, 620],
    ],
  },
  {
    name: 'Sortie 3 · Merapi Sunset',
    brief: 'Ten rings around the volcano at last light. Gusts off the cone, thin fuel — throttle discipline wins.',
    sky: 'dusk', wind: 5, gust: 6, ringRadius: 46, fuel: 84, parTime: 200,
    start: { x: 560, y: 360, z: 1850, yaw: 0, speed: 60 },
    rings: [
      [120, 330, 1180], [-520, 380, 760], [-1180, 520, 240], [-1620, 640, -520],
      [-1250, 760, -1280], [-420, 700, -1420], [420, 560, -980], [1080, 420, -260],
      [1240, 300, 520], [760, 250, 1080],
    ],
  },
];

export const SKIES = {
  dawn: { top: '#2e5f8a', mid: '#7fb2d9', horizon: '#f7c98b', sun: '#ffe9b8', sunAz: 0.9, sunEl: 0.16,
          sea: '#2e7d96', fog: 'rgba(247,201,139,', ambient: 0.92 },
  noon: { top: '#2a6fc4', mid: '#6db3e8', horizon: '#cfe9f5', sun: '#fffbe8', sunAz: 2.4, sunEl: 0.85,
          sea: '#1f7fa8', fog: 'rgba(207,233,245,', ambient: 1.0 },
  dusk: { top: '#3a3f74', mid: '#b4656f', horizon: '#ff9e57', sun: '#ffd27a', sunAz: -1.25, sunEl: 0.07,
          sea: '#37597e', fog: 'rgba(255,158,87,', ambient: 0.82 },
};

export const SCORE = { ring: 250, centreBonus: 150, landing: 600, greaser: 400, timeBonusPerSec: 4 };
