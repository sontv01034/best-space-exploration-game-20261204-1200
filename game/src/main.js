// Starward Survey — the entry point. Wires the world, the ship, the HUD
// and the overlays together, runs the frame loop, and owns the mission
// state: title, playing, paused, won, lost.
//
// Play it: thrust with W/Up, turn with A/D, brake with S, hold Space to
// scan a world, E to dock at Beacon Station, click the map to autopilot.
// Chart 40 samples across the eight worlds and three signals, then dock
// home to complete the survey. Fuel, hull and credits make every route
// a decision: thrusting burns fuel, the belt and the star hurt, and the
// station sells fuel and repairs for credits earned by selling samples.

import { WORLD, SHIP, GOAL_SAMPLES, ECONOMY } from './config.js';
import { generateWorld, updateWorld } from './world.js';
import {
  createShip, updateShip, updateScan, dockShip, undockShip,
  refuelShip, sellSamples, repairShip, nearestScannable, nearStation,
} from './ship.js';
import { createCamera, updateCamera, render } from './render.js';
import { createInput } from './input.js';
import {
  playThrustTick, playScanTick, playDiscovery, playDamage, playDock,
  playCoin, playWin, playLose, toggleMute, isMuted,
} from './audio.js';
import { applyShot } from './shots.js';

const params = new URLSearchParams(location.search);
const seed = parseInt(params.get('seed') || '1', 10) || 1;
const shotMode = params.get('shot');
const selfTestMode = params.get('selftest') === '1';

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');

const el = (id) => document.getElementById(id);
const hud = {
  fuelFill: el('fuel-fill'),
  fuelText: el('fuel-text'),
  hullFill: el('hull-fill'),
  hullText: el('hull-text'),
  samplesText: el('samples-text'),
  creditsText: el('credits-text'),
  clockText: el('clock-text'),
  objectiveText: el('objective-text'),
  hintBar: el('hint-bar'),
  logList: el('log-list'),
  titleScreen: el('title-screen'),
  pauseScreen: el('pause-screen'),
  endScreen: el('end-screen'),
  endTitle: el('end-title'),
  endBody: el('end-body'),
  dockPanel: el('dock-panel'),
  dockStatus: el('dock-status'),
  selftest: el('selftest'),
};

const game = {
  world: generateWorld(seed),
  ship: null,
  camera: createCamera(),
  input: createInput(canvas),
  state: 'title',
  time: 0,
  log: [],
  runCount: 0,
  muted: false,
};
game.ship = createShip(game.world.station.x + 120, game.world.station.y - 40);

function fmtClock(seconds) {
  const m = Math.floor(seconds / 60);
  const s = Math.floor(seconds % 60);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function addLog(text) {
  const entry = { t: game.time, text };
  game.log.push(entry);
  const li = document.createElement('li');
  const stamp = document.createElement('span');
  stamp.className = 'log-time';
  stamp.textContent = fmtClock(entry.t);
  li.appendChild(stamp);
  li.appendChild(document.createTextNode(` ${text}`));
  hud.logList.appendChild(li);
  while (hud.logList.children.length > 40) hud.logList.removeChild(hud.logList.firstChild);
  hud.logList.scrollTop = hud.logList.scrollHeight;
}

// The mission is complete when the survey record holds 40 samples and
// the ship is docked at Beacon Station.
export function missionComplete(ship) {
  return ship.charted >= GOAL_SAMPLES && ship.docked;
}

function showEnd(won, body) {
  game.state = won ? 'won' : 'lost';
  hud.endTitle.textContent = won ? 'SURVEY COMPLETE' : 'MISSION LOST';
  hud.endTitle.className = won ? 'end-title win' : 'end-title lose';
  hud.endBody.textContent = body;
  hud.endScreen.classList.remove('hidden');
  hud.dockPanel.classList.add('hidden');
  if (won) playWin();
  else playLose();
}

function handleEvents(events) {
  for (const event of events) {
    switch (event.type) {
      case 'discovered': {
        const b = event.body;
        addLog(`Charted ${b.name} — ${b.blurb} (+${b.samples} samples).`);
        playDiscovery();
        break;
      }
      case 'hull-damage':
        addLog(`Hull damage — ${event.cause} (−${Math.round(event.amount)}%).`);
        playDamage();
        break;
      case 'fuel-empty':
        addLog('Fuel tanks dry — drifting. Dock at Beacon Station to refuel.');
        break;
      case 'docked':
        addLog('Docked at Beacon Station.');
        playDock();
        break;
      case 'undocked':
        addLog('Undocked. The survey continues.');
        break;
      case 'refueled':
        addLog(`Refuelled to ${Math.round(event.fuel)}% (−${ECONOMY.refuelCost} cr).`);
        playCoin();
        break;
      case 'sold':
        addLog(`Sold ${event.sold} samples for ${event.earned} cr.`);
        playCoin();
        break;
      case 'repaired':
        addLog('Hull patched at the station yard (−8 cr).');
        playCoin();
        break;
      case 'refuel-denied':
      case 'repair-denied':
        addLog('Not enough credits — sell samples at the station first.');
        break;
      case 'autopilot-arrived':
        addLog('Autopilot: arrived at waypoint.');
        break;
      case 'destroyed':
        showEnd(false, `Kestrel was lost — ${event.cause}. The survey record holds ${game.ship.charted} of ${GOAL_SAMPLES} samples. Press R to fly again.`);
        break;
      case 'stranded':
        showEnd(false, 'Kestrel drifted dark with empty tanks, too far from Beacon Station to call home. Press R to fly again.');
        break;
      default:
        break;
    }
  }
}

function updateHud() {
  const ship = game.ship;
  hud.fuelFill.style.width = `${ship.fuel}%`;
  hud.fuelText.textContent = `${Math.round(ship.fuel)}%`;
  hud.fuelFill.className = ship.fuel < 20 ? 'fill fuel low' : 'fill fuel';
  hud.hullFill.style.width = `${ship.hull}%`;
  hud.hullText.textContent = `${Math.round(ship.hull)}%`;
  hud.hullFill.className = ship.hull < 30 ? 'fill hull low' : 'fill hull';
  hud.samplesText.textContent = `${ship.charted}/${GOAL_SAMPLES} charted · ${ship.samples} in hold`;
  hud.creditsText.textContent = `${ship.credits} cr`;
  hud.clockText.textContent = fmtClock(game.time);
  hud.objectiveText.textContent = ship.charted >= GOAL_SAMPLES
    ? 'Survey complete — return and dock at Beacon Station.'
    : `Chart ${GOAL_SAMPLES - ship.charted} more samples, then dock home.`;

  const near = nearestScannable(ship, game.world);
  const atStation = nearStation(ship, game.world);
  let hint = '';
  if (ship.docked) hint = 'Docked — F refuel · G sell samples · R repair · E undock';
  else if (near !== null) hint = `Hold SPACE to scan ${near.name} (${near.samples} samples)`;
  else if (atStation) hint = 'Press E to dock at Beacon Station';
  else if (ship.fuel < 20) hint = 'LOW FUEL — head for Beacon Station or drift dark';
  else if (ship.hull < 30) hint = 'HULL CRITICAL — the station yard can patch you, for 8 cr';
  else if (ship.autopilot !== null) hint = 'Autopilot engaged — click the map to retarget, any key to take over';
  else hint = 'W thrust · A/D turn · S brake · SPACE scan · E dock · click map to autopilot';
  if (hud.hintBar.textContent !== hint) hud.hintBar.textContent = hint;

  if (ship.docked) {
    hud.dockPanel.classList.remove('hidden');
    hud.dockStatus.textContent = `Fuel ${Math.round(ship.fuel)}% · Hull ${Math.round(ship.hull)}% · Hold ${ship.samples} samples · ${ship.credits} cr`;
  } else {
    hud.dockPanel.classList.add('hidden');
  }
}

function resize() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}

function startGame() {
  if (game.state !== 'title') return;
  game.state = 'playing';
  hud.titleScreen.classList.add('hidden');
  addLog('Mission briefing: chart 40 samples across Aurelia’s eight worlds and three signals, then come home to Beacon Station.');
  addLog('Survey ship Kestrel ready at Beacon Station. Fuel full, hull sound.');
}

function restartGame() {
  game.runCount += 1;
  game.world = generateWorld(seed + game.runCount);
  game.ship = createShip(game.world.station.x + 120, game.world.station.y - 40);
  game.time = 0;
  game.log = [];
  hud.logList.innerHTML = '';
  hud.endScreen.classList.add('hidden');
  hud.titleScreen.classList.add('hidden');
  game.state = 'playing';
  addLog('Mission briefing: chart 40 samples across Aurelia’s eight worlds and three signals, then come home to Beacon Station.');
  addLog('Survey ship Kestrel ready at Beacon Station. Fuel full, hull sound.');
}

function togglePause() {
  if (game.state === 'playing') {
    game.state = 'paused';
    hud.pauseScreen.classList.remove('hidden');
  } else if (game.state === 'paused') {
    game.state = 'playing';
    hud.pauseScreen.classList.add('hidden');
  }
}

window.addEventListener('keydown', (event) => {
  if (event.repeat) return;
  switch (event.code) {
    case 'Enter':
      if (game.state === 'title') startGame();
      else if (game.state === 'won' || game.state === 'lost') restartGame();
      break;
    case 'KeyE':
      if (game.state !== 'playing') break;
      if (game.ship.docked) undockShip(game.ship, frameEvents);
      else dockShip(game.ship, game.world, frameEvents);
      break;
    case 'KeyF':
      if (game.state === 'playing') refuelShip(game.ship, frameEvents);
      break;
    case 'KeyG':
      if (game.state === 'playing') sellSamples(game.ship, frameEvents);
      break;
    case 'KeyR':
      if (game.state === 'won' || game.state === 'lost') restartGame();
      else if (game.state === 'playing' && game.ship.docked) repairShip(game.ship, frameEvents);
      break;
    case 'KeyP':
    case 'Escape':
      togglePause();
      break;
    case 'KeyM':
      game.muted = toggleMute();
      addLog(game.muted ? 'Sound off.' : 'Sound on.');
      break;
    default:
      break;
  }
});

// One event list per frame; the key handler above drains through it too.
let frameEvents = [];
function drainEvents() {
  const out = frameEvents;
  frameEvents = [];
  return out;
}

el('start-button').addEventListener('click', startGame);
el('restart-button').addEventListener('click', restartGame);
el('resume-button').addEventListener('click', togglePause);
el('btn-refuel').addEventListener('click', () => refuelShip(game.ship, frameEvents));
el('btn-sell').addEventListener('click', () => sellSamples(game.ship, frameEvents));
el('btn-repair').addEventListener('click', () => repairShip(game.ship, frameEvents));
el('btn-undock').addEventListener('click', () => undockShip(game.ship, frameEvents));
el('mute-button').addEventListener('click', () => {
  game.muted = toggleMute();
  el('mute-button').textContent = game.muted ? 'Sound: off (M)' : 'Sound: on (M)';
});

const scanButton = el('scan-button');
scanButton.addEventListener('pointerdown', (event) => {
  event.preventDefault();
  game.input.scan = true;
});
scanButton.addEventListener('pointerup', () => { game.input.scan = false; });
scanButton.addEventListener('pointerleave', () => { game.input.scan = false; });

window.addEventListener('resize', resize);
resize();

// The frame loop: fixed-step simulation, then one render.
let last = performance.now();
let thrustSoundAt = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (game.state === 'playing') {
    game.time += dt;
    updateWorld(game.world, dt);
    updateShip(game.ship, game.input, game.world, dt, frameEvents);
    updateScan(game.ship, game.input, game.world, dt, frameEvents);
    if (game.input.click !== null) {
      const click = game.input.click;
      game.input.click = null;
      if (!game.ship.docked) {
        game.ship.autopilot = { x: game.camera.x + click.x, y: game.camera.y + click.y };
        addLog('Autopilot: waypoint set.');
      }
    }
    if (game.ship.thrusting && now - thrustSoundAt > 240) {
      thrustSoundAt = now;
      playThrustTick();
    }
    if (game.ship.scanTarget !== null && game.ship.scanProgress > 0 && now - thrustSoundAt > 300) {
      playScanTick();
    }
    handleEvents(drainEvents());
    if (game.state === 'playing' && missionComplete(game.ship)) {
      showEnd(true, `All ${GOAL_SAMPLES} samples charted in ${fmtClock(game.time)} — ${Math.round(game.ship.distanceFlown)} km flown, ${game.ship.credits} cr earned. Aurelia is mapped. Press R to survey it again.`);
    }
  }
  updateCamera(game.camera, game.ship, canvas.width, canvas.height);
  render(ctx, game);
  updateHud();
  requestAnimationFrame(frame);
}

// Headless self-test (?selftest=1): exercises the real win/lose/scan/
// dock paths with fixed steps and writes the verdict into the page.
function runSelfTest() {
  const results = [];
  const check = (name, ok) => results.push(`${ok ? 'PASS' : 'FAIL'} ${name}`);
  try {
    const idle = { thrust: false, brake: false, left: false, right: false, scan: false, click: null };
    const thrustInput = { ...idle, thrust: true };
    const scanInput = { ...idle, scan: true };

    // 1. Thrust moves the ship and burns fuel.
    {
      const w = generateWorld(7);
      const s = createShip(w.station.x + 120, w.station.y - 40);
      const ev = [];
      for (let i = 0; i < 120; i++) updateShip(s, thrustInput, w, 1 / 60, ev);
      check('thrust moves ship and burns fuel', s.y < w.station.y - 40 && s.fuel < SHIP.fuelMax && s.fuel > 90);
    }
    // 2. A scan completes and charts samples.
    {
      const w = generateWorld(7);
      const s = createShip(w.planets[0].x + w.planets[0].radius + 80, w.planets[0].y);
      const ev = [];
      for (let i = 0; i < 200; i++) updateScan(s, scanInput, w, 1 / 60, ev);
      check('scan completes and charts samples', w.planets[0].scanned && s.samples === w.planets[0].samples && s.charted === s.samples);
    }
    // 3. Dock, refuel and sell samples work; the survey record keeps the credit.
    {
      const w = generateWorld(7);
      const s = createShip(w.station.x, w.station.y);
      const ev = [];
      const docked = dockShip(s, w, ev);
      s.fuel = 50;
      s.credits = 30;
      const refueled = refuelShip(s, ev);
      s.samples = 4;
      s.charted = 4;
      const sold = sellSamples(s, ev);
      check('dock refuel sell', docked && refueled && s.fuel === 60 && sold && s.credits === 48 && s.samples === 0 && s.charted === 4);
    }
    // 4. An asteroid hit damages the hull and can destroy the ship.
    {
      const w = generateWorld(7);
      const s = createShip(w.asteroids[0].x + 1, w.asteroids[0].y);
      s.hull = 5;
      const ev = [];
      updateShip(s, idle, w, 1 / 60, ev);
      check('asteroid hit destroys a 5-hull ship', s.hull === 0 && ev.some((e) => e.type === 'destroyed'));
    }
    // 5. The mission completes only when charted and docked.
    {
      const s = createShip(0, 0);
      s.charted = GOAL_SAMPLES;
      check('mission needs docking', !missionComplete(s));
      s.docked = true;
      check('mission completes when charted and docked', missionComplete(s));
    }
    // 6. Empty tanks and no motion strand the ship.
    {
      const w = generateWorld(7);
      const s = createShip(w.station.x + 800, w.station.y);
      s.fuel = 0;
      const ev = [];
      for (let i = 0; i < 400; i++) updateShip(s, idle, w, 1 / 60, ev);
      check('stranded after 5s adrift on empty tanks', ev.some((e) => e.type === 'stranded'));
    }
    // 7. One full frame renders without throwing.
    {
      const g = { world: generateWorld(7), ship: createShip(0, 0), camera: createCamera(), time: 0 };
      g.ship.x = g.world.station.x;
      g.ship.y = g.world.station.y;
      updateCamera(g.camera, g.ship, 1280, 800);
      render(ctx, g);
      check('render one frame', true);
    }
  } catch (err) {
    results.push(`FAIL exception: ${err.message}`);
  }
  const passed = results.filter((r) => r.startsWith('PASS')).length;
  const verdict = `SELFTEST ${passed}/${results.length} ${passed === results.length ? 'PASS' : 'FAIL'} — ${results.join(' | ')}`;
  hud.selftest.textContent = verdict;
  document.title = verdict;
}

// Screenshot poses render a frozen frame; the live game runs the loop.
// The pose keeps re-rendering on animation frames (no simulation step),
// so a late window resize — which clears the canvas bitmap — can never
// leave the screenshot black.
if (shotMode !== null) {
  hud.titleScreen.classList.add('hidden');
  applyShot(game, shotMode, addLog);
  if (shotMode === 'end') {
    showEnd(true, `All ${GOAL_SAMPLES} samples charted in ${fmtClock(game.time)} — Aurelia is mapped.`);
  }
  const renderShot = () => {
    updateCamera(game.camera, game.ship, canvas.width, canvas.height);
    render(ctx, game);
    updateHud();
    requestAnimationFrame(renderShot);
  };
  requestAnimationFrame(renderShot);
} else if (selfTestMode) {
  hud.titleScreen.classList.add('hidden');
  game.state = 'playing';
  runSelfTest();
  updateCamera(game.camera, game.ship, canvas.width, canvas.height);
  render(ctx, game);
  updateHud();
} else {
  requestAnimationFrame(frame);
}
