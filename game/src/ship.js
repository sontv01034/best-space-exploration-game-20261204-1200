// The survey ship: thrust and drift, autopilot, collisions, scanning,
// docking, fuel and hull. The ship never reads the DOM; it reports what
// happened through the events list main.js drains each frame.

import { WORLD, SHIP, HAZARD, ECONOMY } from './config.js';

export function createShip(x, y) {
  return {
    x, y,
    vx: 0, vy: 0,
    angle: -Math.PI / 2,
    fuel: SHIP.fuelMax,
    hull: SHIP.hullMax,
    samples: 0,
    // Charted samples never decrease: selling a sample spends the cargo,
    // but the survey record — and the mission goal — keeps the credit.
    charted: 0,
    credits: ECONOMY.startCredits,
    thrusting: false,
    braking: false,
    autopilot: null, // {x, y} or null
    scanTarget: null,
    scanProgress: 0,
    docked: false,
    invulnerable: 0,
    strandedTimer: 0,
    distanceFlown: 0,
  };
}

function distance(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function nearestBody(ship, world) {
  let best = null;
  let bestD = Infinity;
  for (const p of world.planets) {
    const d = distance(ship.x, ship.y, p.x, p.y) - p.radius;
    if (d < bestD) { bestD = d; best = p; }
  }
  for (const a of world.anomalies) {
    const d = distance(ship.x, ship.y, a.x, a.y) - 22;
    if (d < bestD) { bestD = d; best = a; }
  }
  return best === null ? null : { body: best, edge: bestD };
}

export function nearestScannable(ship, world) {
  const found = nearestBody(ship, world);
  if (found === null || found.edge > SHIP.scanRange || found.body.scanned) return null;
  return found.body;
}

export function nearStation(ship, world) {
  return distance(ship.x, ship.y, world.station.x, world.station.y) < SHIP.dockRange + world.station.radius;
}

// Steer the ship toward a point: turn at the turn rate, thrust when the
// nose is roughly on target. Used by the autopilot and by nothing else.
function steerToward(ship, tx, ty, dt) {
  const want = Math.atan2(ty - ship.y, tx - ship.x);
  let diff = want - ship.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const step = Math.max(-SHIP.turnRate * dt, Math.min(SHIP.turnRate * dt, diff));
  ship.angle += step;
  return Math.abs(diff) < 0.6;
}

export function updateShip(ship, input, world, dt, events) {
  if (ship.docked) {
    ship.vx = 0;
    ship.vy = 0;
    ship.thrusting = false;
    return;
  }
  if (ship.invulnerable > 0) ship.invulnerable -= dt;

  // Rotation: A/D or Left/Right turn the nose; W/Up lights the engine.
  if (input.left) ship.angle -= SHIP.turnRate * dt;
  if (input.right) ship.angle += SHIP.turnRate * dt;

  let thrust = false;
  if (input.thrust && ship.fuel > 0) thrust = true;

  // Autopilot: click a point on the map and the ship flies itself there.
  if (ship.autopilot !== null) {
    const d = distance(ship.x, ship.y, ship.autopilot.x, ship.autopilot.y);
    if (d < 26) {
      ship.autopilot = null;
      events.push({ type: 'autopilot-arrived' });
    } else if (ship.fuel > 0) {
      if (steerToward(ship, ship.autopilot.x, ship.autopilot.y, dt)) thrust = true;
    }
  }
  // Any manual key cancels the autopilot.
  if (input.left || input.right || input.thrust || input.brake) ship.autopilot = null;

  if (input.brake) {
    ship.braking = true;
    ship.vx *= Math.max(0, 1 - 2.4 * dt);
    ship.vy *= Math.max(0, 1 - 2.4 * dt);
  } else {
    ship.braking = false;
  }

  if (thrust) {
    ship.vx += Math.cos(ship.angle) * SHIP.accel * dt;
    ship.vy += Math.sin(ship.angle) * SHIP.accel * dt;
    ship.fuel = Math.max(0, ship.fuel - SHIP.fuelDrainPerSecond * dt);
    if (ship.fuel === 0) events.push({ type: 'fuel-empty' });
  }
  ship.thrusting = thrust;

  // Gentle drag keeps the top speed honest; the ship still drifts.
  const drag = Math.max(0, 1 - SHIP.drag * dt);
  ship.vx *= drag;
  ship.vy *= drag;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  const ox = ship.x;
  const oy = ship.y;
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  ship.distanceFlown += Math.hypot(ship.x - ox, ship.y - oy);

  // The map has edges: a soft wall bounces the ship back in.
  if (ship.x < 20) { ship.x = 20; ship.vx = Math.abs(ship.vx) * 0.5; }
  if (ship.x > WORLD.width - 20) { ship.x = WORLD.width - 20; ship.vx = -Math.abs(ship.vx) * 0.5; }
  if (ship.y < 20) { ship.y = 20; ship.vy = Math.abs(ship.vy) * 0.5; }
  if (ship.y > WORLD.height - 20) { ship.y = WORLD.height - 20; ship.vy = -Math.abs(ship.vy) * 0.5; }

  // Aurelia's heat: flying inside the hazard radius cooks the hull.
  const starD = distance(ship.x, ship.y, WORLD.starX, WORLD.starY);
  if (starD < WORLD.starHazardRadius && ship.invulnerable <= 0) {
    damageHull(ship, HAZARD.starTouchPerSecond * dt, events, 'the heat of Aurelia');
  }

  // Planets are solid: bounce off, lose a little hull on a hard hit.
  for (const p of world.planets) {
    const d = distance(ship.x, ship.y, p.x, p.y);
    const min = p.radius + SHIP.radius;
    if (d < min && d > 0.01) {
      const nx = (ship.x - p.x) / d;
      const ny = (ship.y - p.y) / d;
      ship.x = p.x + nx * min;
      ship.y = p.y + ny * min;
      const into = ship.vx * nx + ship.vy * ny;
      if (into < 0) {
        ship.vx -= 1.7 * into * nx;
        ship.vy -= 1.7 * into * ny;
        if (into < -90 && ship.invulnerable <= 0) {
          damageHull(ship, 6, events, `a hard landing on ${p.name}`);
        }
      }
    }
  }

  // Asteroids: a hit costs hull and knocks the ship sideways.
  for (const rock of world.asteroids) {
    const d = distance(ship.x, ship.y, rock.x, rock.y);
    const min = rock.radius + SHIP.radius - 2;
    if (d < min && d > 0.01 && ship.invulnerable <= 0) {
      const nx = (ship.x - rock.x) / d;
      const ny = (ship.y - rock.y) / d;
      ship.x = rock.x + nx * min;
      ship.y = rock.y + ny * min;
      ship.vx = nx * 140 + ship.vx * 0.3;
      ship.vy = ny * 140 + ship.vy * 0.3;
      damageHull(ship, HAZARD.asteroidHit, events, 'an asteroid strike');
    }
  }

  // Stranded: no fuel and barely moving for five seconds ends the run.
  if (ship.fuel <= 0 && speed < 6) {
    ship.strandedTimer += dt;
    if (ship.strandedTimer > 5) events.push({ type: 'stranded' });
  } else {
    ship.strandedTimer = 0;
  }
}

function damageHull(ship, amount, events, cause) {
  ship.hull = Math.max(0, ship.hull - amount);
  ship.invulnerable = HAZARD.invulnerableSeconds;
  events.push({ type: 'hull-damage', amount, cause });
  if (ship.hull <= 0) events.push({ type: 'destroyed', cause });
}

// Scanning: hold the scan key (or the SCAN button) inside range of an
// unscanned body. The ring fills; at full, the discovery lands.
export function updateScan(ship, input, world, dt, events) {
  const target = nearestScannable(ship, world);
  if (target !== null && input.scan && !ship.docked) {
    ship.scanTarget = target;
    ship.scanProgress += dt / SHIP.scanSeconds;
    if (ship.scanProgress >= 1) {
      target.scanned = true;
      target.scanProgress = 0;
      ship.scanProgress = 0;
      ship.scanTarget = null;
      ship.samples += target.samples;
      ship.charted += target.samples;
      events.push({ type: 'discovered', body: target });
    }
  } else {
    ship.scanTarget = target;
    ship.scanProgress = target !== null && input.scan ? ship.scanProgress : 0;
    if (target === null) ship.scanProgress = 0;
  }
}

export function dockShip(ship, world, events) {
  if (!nearStation(ship, world) || ship.docked) return false;
  ship.docked = true;
  ship.autopilot = null;
  ship.vx = 0;
  ship.vy = 0;
  events.push({ type: 'docked' });
  return true;
}

export function undockShip(ship, events) {
  if (!ship.docked) return false;
  ship.docked = false;
  events.push({ type: 'undocked' });
  return true;
}

export function refuelShip(ship, events) {
  if (!ship.docked) return false;
  if (ship.fuel >= SHIP.fuelMax) return false;
  if (ship.credits < ECONOMY.refuelCost) {
    events.push({ type: 'refuel-denied' });
    return false;
  }
  ship.credits -= ECONOMY.refuelCost;
  ship.fuel = Math.min(SHIP.fuelMax, ship.fuel + ECONOMY.refuelAmount);
  events.push({ type: 'refueled', fuel: ship.fuel });
  return true;
}

export function sellSamples(ship, events) {
  if (!ship.docked) return false;
  if (ship.samples <= 0) return false;
  const earned = ship.samples * ECONOMY.samplePrice;
  ship.credits += earned;
  const sold = ship.samples;
  ship.samples = 0;
  events.push({ type: 'sold', sold, earned });
  return true;
}

// Repair costs credits and restores hull; the station's yard is not free.
export function repairShip(ship, events) {
  if (!ship.docked) return false;
  if (ship.hull >= SHIP.hullMax) return false;
  if (ship.credits < 8) {
    events.push({ type: 'repair-denied' });
    return false;
  }
  ship.credits -= 8;
  ship.hull = SHIP.hullMax;
  events.push({ type: 'repaired' });
  return true;
}
