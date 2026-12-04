// All canvas drawing for Starward Survey. The camera follows the ship;
// everything else is placed in world coordinates, so the map reads as
// one place rather than a backdrop sliding past.

import { WORLD, SHIP, PLANET_LOOK } from './config.js';
import { makeRng } from './random.js';

export function createCamera() {
  return { x: 0, y: 0, w: 1280, h: 800 };
}

export function updateCamera(camera, ship, canvasW, canvasH) {
  camera.w = canvasW;
  camera.h = canvasH;
  camera.x = ship.x - canvasW / 2;
  camera.y = ship.y - canvasH / 2;
  camera.x = Math.max(-160, Math.min(WORLD.width - canvasW + 160, camera.x));
  camera.y = Math.max(-160, Math.min(WORLD.height - canvasH + 160, camera.y));
}

// Deterministic surface detail for one planet, from its own seed.
function planetSurfaceDetail(planet) {
  const rng = makeRng(planet.seed);
  const spots = [];
  const count = planet.type === 'gas' ? 0 : 5 + Math.floor(rng() * 4);
  for (let i = 0; i < count; i++) {
    spots.push({
      a: rng() * Math.PI * 2,
      d: rng() * 0.62,
      r: 0.10 + rng() * 0.16,
    });
  }
  const bands = [];
  if (planet.type === 'gas') {
    for (let i = 0; i < 6; i++) bands.push({ y: -0.8 + i * 0.32, w: 0.10 + rng() * 0.10 });
  }
  return { spots, bands };
}

const surfaceCache = new Map();
function surfaceOf(planet) {
  let detail = surfaceCache.get(planet.seed);
  if (detail === undefined) {
    detail = planetSurfaceDetail(planet);
    surfaceCache.set(planet.seed, detail);
  }
  return detail;
}

function drawPlanet(ctx, planet, time) {
  const look = PLANET_LOOK[planet.type];
  const detail = surfaceOf(planet);
  ctx.save();
  ctx.translate(planet.x, planet.y);

  // Atmosphere glow.
  const glow = ctx.createRadialGradient(0, 0, planet.radius * 0.7, 0, 0, planet.radius * 1.7);
  glow.addColorStop(0, look.accent + '44');
  glow.addColorStop(1, look.accent + '00');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, planet.radius * 1.7, 0, Math.PI * 2);
  ctx.fill();

  // Body.
  const body = ctx.createRadialGradient(
    -planet.radius * 0.35, -planet.radius * 0.4, planet.radius * 0.1,
    0, 0, planet.radius,
  );
  body.addColorStop(0, look.accent);
  body.addColorStop(0.35, look.sea);
  body.addColorStop(1, look.land);
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(0, 0, planet.radius, 0, Math.PI * 2);
  ctx.fill();

  // Clip the surface detail to the disc.
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, planet.radius, 0, Math.PI * 2);
  ctx.clip();
  if (planet.type === 'gas') {
    for (const band of detail.bands) {
      ctx.fillStyle = band.y % 0.64 < 0.32 ? look.band + 'cc' : look.land + '99';
      ctx.fillRect(-planet.radius, band.y * planet.radius, planet.radius * 2, band.w * planet.radius);
    }
    // The great storm.
    ctx.fillStyle = look.accent + 'aa';
    ctx.beginPath();
    ctx.ellipse(planet.radius * 0.3, planet.radius * 0.25, planet.radius * 0.34, planet.radius * 0.16, 0.2, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = look.land;
    for (const s of detail.spots) {
      const sx = Math.cos(s.a) * s.d * planet.radius;
      const sy = Math.sin(s.a) * s.d * planet.radius;
      ctx.beginPath();
      ctx.arc(sx, sy, s.r * planet.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    if (planet.type === 'lava') {
      ctx.strokeStyle = look.accent;
      ctx.lineWidth = 1.6;
      for (const s of detail.spots) {
        ctx.beginPath();
        ctx.arc(Math.cos(s.a) * s.d * planet.radius, Math.sin(s.a) * s.d * planet.radius, s.r * planet.radius * 0.6, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    if (planet.type === 'ice' || planet.type === 'ocean') {
      // Polar cap.
      ctx.fillStyle = '#ffffffcc';
      ctx.beginPath();
      ctx.ellipse(0, -planet.radius * 0.72, planet.radius * 0.55, planet.radius * 0.28, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Night side.
  const night = ctx.createLinearGradient(-planet.radius, 0, planet.radius, 0);
  night.addColorStop(0, '#00000000');
  night.addColorStop(1, '#00000088');
  ctx.fillStyle = night;
  ctx.fillRect(-planet.radius, -planet.radius, planet.radius * 2, planet.radius * 2);
  ctx.restore();

  // Scanned worlds carry a survey ring; unscanned ones wait.
  if (planet.scanned) {
    ctx.strokeStyle = '#7dffb0';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.arc(0, 0, planet.radius + 9, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Name label.
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = planet.scanned ? '#7dffb0' : '#dfe9ff';
  ctx.fillText(planet.name.toUpperCase(), 0, -planet.radius - 16);
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillStyle = '#9db4d8';
  const status = planet.scanned ? `charted · +${planet.samples} samples` : `unscanned · ${planet.samples} samples`;
  ctx.fillText(status, 0, -planet.radius - 32);
  ctx.restore();
}

function drawStar(ctx, time) {
  const cx = WORLD.starX;
  const cy = WORLD.starY;
  const pulse = 1 + Math.sin(time * 0.8) * 0.02;
  const glow = ctx.createRadialGradient(cx, cy, WORLD.starRadius * 0.4, cx, cy, WORLD.starRadius * 4);
  glow.addColorStop(0, '#fff3c488');
  glow.addColorStop(0.4, '#ffb13d33');
  glow.addColorStop(1, '#ffb13d00');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, cy, WORLD.starRadius * 4, 0, Math.PI * 2);
  ctx.fill();
  const body = ctx.createRadialGradient(cx - 18, cy - 22, 8, cx, cy, WORLD.starRadius * pulse);
  body.addColorStop(0, '#fffbe8');
  body.addColorStop(0.55, '#ffd76a');
  body.addColorStop(1, '#ff8c2e');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(cx, cy, WORLD.starRadius * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffe9b0';
  ctx.fillText('AURELIA', cx, cy - WORLD.starRadius - 18);
}

function drawStation(ctx, station, time) {
  ctx.save();
  ctx.translate(station.x, station.y);
  ctx.rotate(station.angle);
  ctx.strokeStyle = '#8fb8ff';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(0, 0, station.radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#cfe0ff';
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * station.radius, Math.sin(a) * station.radius, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#2a4a7a';
  ctx.beginPath();
  ctx.arc(0, 0, 16, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#ffd76a';
  ctx.beginPath();
  ctx.arc(0, 0, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.font = '600 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#dfe9ff';
  ctx.fillText('BEACON STATION', station.x, station.y - station.radius - 16);
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillStyle = '#9db4d8';
  ctx.fillText('dock · refuel · sell · repair', station.x, station.y - station.radius - 32);
}

function drawAsteroid(ctx, rock) {
  ctx.save();
  ctx.translate(rock.x, rock.y);
  ctx.rotate(rock.angle);
  ctx.fillStyle = '#6b6259';
  ctx.beginPath();
  const n = 7;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const r = rock.radius * (0.8 + 0.25 * Math.sin(i * 2.7 + rock.radius));
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#8d8378';
  ctx.beginPath();
  ctx.arc(-rock.radius * 0.25, -rock.radius * 0.2, rock.radius * 0.28, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawAnomaly(ctx, anomaly, time) {
  const pulse = 0.6 + 0.4 * Math.sin(time * 2 + anomaly.phase);
  ctx.save();
  ctx.translate(anomaly.x, anomaly.y);
  ctx.rotate(time * 0.4 + anomaly.phase);
  ctx.strokeStyle = anomaly.scanned ? '#7dffb0' : `rgba(255, 214, 106, ${0.5 + pulse * 0.5})`;
  ctx.lineWidth = 2;
  const r = 16 + pulse * 4;
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.lineTo(r * 0.7, 0);
  ctx.lineTo(0, r);
  ctx.lineTo(-r * 0.7, 0);
  ctx.closePath();
  ctx.stroke();
  ctx.fillStyle = anomaly.scanned ? '#7dffb0' : '#ffd66a';
  ctx.beginPath();
  ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = anomaly.scanned ? '#7dffb0' : '#ffd66a';
  ctx.fillText(anomaly.name.toUpperCase(), anomaly.x, anomaly.y - 30);
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillStyle = '#9db4d8';
  ctx.fillText(anomaly.scanned ? 'signal decoded · +3 samples' : 'unknown signal · 3 samples', anomaly.x, anomaly.y - 46);
}

function drawShip(ctx, ship, time) {
  ctx.save();
  ctx.translate(ship.x, ship.y);
  // Engine flame, flickering while thrusting.
  if (ship.thrusting) {
    const flick = 14 + Math.sin(time * 40) * 5 + Math.sin(time * 97) * 2;
    const flame = ctx.createLinearGradient(0, 0, -flick - 14, 0);
    flame.addColorStop(0, '#fff3c4');
    flame.addColorStop(0.5, '#ffb13d');
    flame.addColorStop(1, '#ff5a2e00');
    ctx.fillStyle = flame;
    ctx.beginPath();
    ctx.moveTo(-10, -5);
    ctx.lineTo(-flick - 14, 0);
    ctx.lineTo(-10, 5);
    ctx.closePath();
    ctx.fill();
  }
  ctx.rotate(ship.angle);
  // Hull blink while invulnerable after a hit.
  const blink = ship.invulnerable > 0 && Math.floor(time * 12) % 2 === 0;
  ctx.fillStyle = blink ? '#ff8a7a' : '#e8f0ff';
  ctx.strokeStyle = '#5a7ab8';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(18, 0);
  ctx.lineTo(-10, -10);
  ctx.lineTo(-5, 0);
  ctx.lineTo(-10, 10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#2a4a7a';
  ctx.beginPath();
  ctx.arc(4, 0, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Scan ring while a scan is running.
  if (ship.scanTarget !== null && ship.scanProgress > 0) {
    const t = ship.scanTarget;
    ctx.save();
    ctx.strokeStyle = '#7dffb0';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(t.x, t.y, t.radius + 18, -Math.PI / 2, -Math.PI / 2 + ship.scanProgress * Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#7dffb044';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(t.x, t.y, t.radius + 18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.font = '600 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#7dffb0';
    ctx.fillText(`SCANNING ${t.name.toUpperCase()}… ${Math.floor(ship.scanProgress * 100)}%`, t.x, t.y + (t.radius || 22) + 36);
    ctx.restore();
  }
}

// The whole frame: space, then the system, then the ship.
export function render(ctx, game) {
  const { world, ship, camera, time } = game;
  const cw = camera.w;
  const ch = camera.h;

  ctx.fillStyle = '#05070f';
  ctx.fillRect(0, 0, cw, ch);

  ctx.save();
  ctx.translate(-camera.x, -camera.y);

  // Nebulae first, then the starfield.
  for (const neb of world.nebulae) {
    const g = ctx.createRadialGradient(neb.x, neb.y, 0, neb.x, neb.y, neb.r);
    g.addColorStop(0, neb.hue + '2e');
    g.addColorStop(1, neb.hue + '00');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(neb.x, neb.y, neb.r, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const star of world.stars) {
    const tw = 0.45 + 0.4 * Math.sin(time * 1.3 + star.twinkle);
    ctx.fillStyle = star.warm ? `rgba(255, 224, 170, ${tw})` : `rgba(220, 232, 255, ${tw})`;
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Faint orbit rings, so the map reads as a system.
  ctx.strokeStyle = '#ffffff14';
  ctx.lineWidth = 1;
  for (const p of world.planets) {
    ctx.beginPath();
    ctx.arc(WORLD.starX, WORLD.starY, p.orbit, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Map border.
  ctx.strokeStyle = '#8fb8ff33';
  ctx.lineWidth = 2;
  ctx.strokeRect(0, 0, WORLD.width, WORLD.height);

  drawStar(ctx, time);
  for (const p of world.planets) drawPlanet(ctx, p, time);
  for (const rock of world.asteroids) drawAsteroid(ctx, rock);
  for (const a of world.anomalies) drawAnomaly(ctx, a, time);
  drawStation(ctx, world.station, time);

  // Autopilot route line.
  if (ship.autopilot !== null) {
    ctx.save();
    ctx.strokeStyle = '#8fb8ff';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([8, 6]);
    ctx.beginPath();
    ctx.moveTo(ship.x, ship.y);
    ctx.lineTo(ship.autopilot.x, ship.autopilot.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#8fb8ff';
    ctx.beginPath();
    ctx.arc(ship.autopilot.x, ship.autopilot.y, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawShip(ctx, ship, time);
  ctx.restore();

  // Screen-space vignette: the map ends, the dark does not.
  const vg = ctx.createRadialGradient(cw / 2, ch / 2, Math.min(cw, ch) * 0.45, cw / 2, ch / 2, Math.max(cw, ch) * 0.75);
  vg.addColorStop(0, '#00000000');
  vg.addColorStop(1, '#00000055');
  ctx.fillStyle = vg;
  ctx.fillRect(0, 0, cw, ch);
}
