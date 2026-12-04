// Scripted demo states for screenshots. Each shot mode poses the same
// seeded world as a different moment of one survey: departure, a scan
// in progress, a bad day in the belt, and the mission complete. The poses
// only move the ship and mark bodies scanned — they never change the
// rules, so a screenshot is a real frame of the real game.

import { updateWorld } from './world.js';
import { GOAL_SAMPLES } from './config.js';

function fmtClock(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function applyShot(game, mode, addLog) {
  const { world, ship } = game;

  if (mode === 'start') {
    ship.x = world.station.x + 120;
    ship.y = world.station.y - 40;
    ship.angle = -Math.PI / 2;
    game.time = 0;
    addLog('Mission briefing: chart 40 samples across Aurelia’s eight worlds and three signals, then come home to Beacon Station.');
    addLog('Survey ship Kestrel ready at Beacon Station. Fuel full, hull sound.');
    game.state = 'playing';
    return;
  }

  if (mode === 'play') {
    // Three discoveries already in the log, a fourth scan running.
    world.planets[1].scanned = true;
    world.planets[2].scanned = true;
    world.anomalies[0].scanned = true;
    ship.charted = 4 + 4 + 3;
    ship.samples = 11;
    ship.credits = 45;
    ship.fuel = 68;
    ship.hull = 88;
    game.time = 372;
    world.time = 372;
    updateWorld(world, 0);
    const thale = world.planets[0];
    ship.x = thale.x + thale.radius + 95;
    ship.y = thale.y - 70;
    ship.vx = -18;
    ship.vy = 8;
    ship.angle = Math.atan2(thale.y - ship.y, thale.x - ship.x);
    ship.scanTarget = thale;
    ship.scanProgress = 0.62;
    addLog('Mission briefing: chart 40 samples across Aurelia’s eight worlds and three signals, then come home to Beacon Station.');
    addLog(`Charted Mire — ${world.planets[1].blurb} (+4 samples).`);
    addLog(`Charted Kavo — ${world.planets[2].blurb} (+4 samples).`);
    addLog(`Decoded Signal K-7 — ${world.anomalies[0].blurb} (+3 samples).`);
    addLog('Approaching Thale — scan running, hold position.');
    game.state = 'playing';
    return;
  }

  if (mode === 'hazard') {
    world.planets[0].scanned = true;
    world.planets[1].scanned = true;
    world.planets[2].scanned = true;
    world.planets[3].scanned = true;
    world.anomalies[0].scanned = true;
    ship.charted = 5 + 4 + 4 + 5 + 3;
    ship.samples = 9;
    ship.credits = 12;
    ship.fuel = 18;
    ship.hull = 34;
    game.time = 866;
    world.time = 866;
    updateWorld(world, 0);
    const rock = world.asteroids[3];
    ship.x = rock.x + 60;
    ship.y = rock.y + 40;
    ship.vx = 60;
    ship.vy = -30;
    ship.angle = Math.PI * 0.75;
    ship.invulnerable = 0.6;
    addLog('Mission briefing: chart 40 samples across Aurelia’s eight worlds and three signals, then come home to Beacon Station.');
    addLog('Charted Thale, Mire, Kavo and Ilyssa — 18 samples in the hold.');
    addLog('Asteroid strike — hull 34%. The belt is thicker than the charts said.');
    addLog('Fuel 18%. Beacon Station is the only safe harbour — plot a course home.');
    game.state = 'playing';
    return;
  }

  if (mode === 'end') {
    for (const p of world.planets) p.scanned = true;
    for (const a of world.anomalies) a.scanned = true;
    ship.charted = GOAL_SAMPLES;
    ship.samples = 0;
    ship.credits = 214;
    ship.fuel = 82;
    ship.hull = 91;
    game.time = 1127;
    world.time = 1127;
    updateWorld(world, 0);
    ship.x = world.station.x + 90;
    ship.y = world.station.y + 30;
    ship.docked = true;
    addLog('Mission briefing: chart 40 samples across Aurelia’s eight worlds and three signals, then come home to Beacon Station.');
    addLog('Charted Thale, Mire, Kavo, Ilyssa, Rook, Sable, Ondine and Pyre.');
    addLog('Decoded Signal K-7, the Choir and the Old Beacon.');
    addLog(`Survey complete — 40 samples charted in ${fmtClock(game.time)}. Kestrel is home.`);
    game.state = 'won';
    return;
  }

  // Unknown shot: the plain start pose.
  applyShot(game, 'start', addLog);
}
