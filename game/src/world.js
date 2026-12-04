// The Aurelia system: one star, eight charted worlds on slow orbits,
// two asteroid belts, three signal anomalies, the home station, and the
// background starfield. generateWorld is pure: same seed, same system.

import { WORLD, PLANET_DEFS, ANOMALY_DEFS, ASTEROID_BELTS } from './config.js';
import { makeRng, range, rangeInt } from './random.js';

export function generateWorld(seed) {
  const rng = makeRng(seed);
  const cx = WORLD.starX;
  const cy = WORLD.starY;

  const planets = PLANET_DEFS.map((def, i) => {
    const angle = (i / PLANET_DEFS.length) * Math.PI * 2 + range(rng, -0.22, 0.22);
    const orbit = def.orbit + range(rng, -18, 18);
    return {
      kind: 'planet',
      name: def.name,
      type: def.type,
      orbit,
      angle,
      // A slow orbit, so the map is alive but never rushes the player.
      orbitSpeed: (0.014 + rng() * 0.010) * (rng() < 0.5 ? 1 : -1) * (520 / orbit),
      radius: def.radius,
      samples: def.samples,
      blurb: def.blurb,
      scanned: false,
      scanProgress: 0,
      x: cx + Math.cos(angle) * orbit,
      y: cy + Math.sin(angle) * orbit,
      // Surface detail, fixed per seed so a planet always looks itself.
      seed: rangeInt(rng, 1, 1e9),
    };
  });

  const belts = ASTEROID_BELTS.map((belt) => {
    const rocks = [];
    for (let i = 0; i < belt.count; i++) {
      const angle = rng() * Math.PI * 2;
      const orbit = belt.orbit + range(rng, -belt.spread, belt.spread);
      rocks.push({
        x: cx + Math.cos(angle) * orbit,
        y: cy + Math.sin(angle) * orbit,
        radius: range(rng, 5, 13),
        angle: rng() * Math.PI * 2,
        spin: range(rng, -0.6, 0.6),
        drift: range(rng, 0.008, 0.02) * (rng() < 0.5 ? 1 : -1),
        orbit,
      });
    }
    return rocks;
  });
  const asteroids = belts.flat();

  const anomalies = ANOMALY_DEFS.map((def) => {
    const angle = rng() * Math.PI * 2;
    const orbit = range(rng, 420, 1450);
    return {
      kind: 'anomaly',
      name: def.name,
      blurb: def.blurb,
      samples: 3,
      scanned: false,
      scanProgress: 0,
      x: cx + Math.cos(angle) * orbit,
      y: cy + Math.sin(angle) * orbit,
      phase: rng() * Math.PI * 2,
    };
  });

  const station = {
    kind: 'station',
    name: 'Beacon Station',
    x: cx - 560,
    y: cy + 330,
    radius: 46,
    angle: 0,
  };

  // Background stars and nebulae, in world coordinates so they parallax
  // with the camera instead of scrolling with it.
  const stars = [];
  for (let i = 0; i < 420; i++) {
    stars.push({
      x: rng() * WORLD.width,
      y: rng() * WORLD.height,
      r: range(rng, 0.5, 1.8),
      twinkle: range(rng, 0, Math.PI * 2),
      warm: rng() < 0.25,
    });
  }
  const nebulae = [];
  const nebulaHues = ['#2a3f7a', '#5a2a6e', '#1f5a52', '#6e3a1f', '#243a6e'];
  for (let i = 0; i < 6; i++) {
    nebulae.push({
      x: range(rng, 200, WORLD.width - 200),
      y: range(rng, 200, WORLD.height - 200),
      r: range(rng, 260, 520),
      hue: nebulaHues[i % nebulaHues.length],
    });
  }

  return { seed, planets, asteroids, anomalies, station, stars, nebulae, time: 0 };
}

export function planetPosition(planet, time) {
  const angle = planet.angle + planet.orbitSpeed * time;
  return {
    x: WORLD.starX + Math.cos(angle) * planet.orbit,
    y: WORLD.starY + Math.sin(angle) * planet.orbit,
  };
}

// Advance the slow motion of the system: planets on their orbits, rocks
// drifting round their belts, the station turning.
export function updateWorld(world, dt) {
  world.time += dt;
  for (const p of world.planets) {
    const pos = planetPosition(p, world.time);
    p.x = pos.x;
    p.y = pos.y;
  }
  for (const rock of world.asteroids) {
    rock.angle += rock.spin * dt;
  }
  world.station.angle += dt * 0.25;
}
