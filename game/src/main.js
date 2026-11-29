// main.js — Galehaven: Stormwright.
// Boots the world, wires the toolbar and the canvas input, runs the loop and
// stages the deterministic screenshots (?shot=bridge|storm|flight|demolish).

import { World, mulberry32 } from './physics.js';
import {
  makeBeam,
  makePlank,
  makeRope,
  makeBalloon,
  makeWheel,
  makeWeight,
  makeBomb,
  makeTestBall,
  makeCrate,
  buildPier,
  removePart,
  snapPoint,
  wheelMotorStep,
} from './parts.js';
import {
  CHALLENGES,
  FINALE_STORM_SECONDS,
  finaleUnlocked,
  newChallengeState,
  updateChallenges,
  bridgeConnected,
} from './challenges.js';
import { drawWorld } from './render.js';
import {
  TOOLS,
  buildToolbar,
  buildPanel,
  setActiveTool,
  updatePanel,
  updateHud,
} from './toolbar.js';
import { sfx, setMuted } from './audio.js';

export const W = 1280;
export const H = 800;
const DT = 1 / 60;
const MAX_BEAM_LEN = 230;

/** Terrain: left cliff top 560, right isle top 540, open sea between. */
function groundY(x) {
  if (x < 300) return 560;
  if (x > 980) return 540;
  return Infinity;
}

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const world = new World({
  w: W,
  h: H,
  groundY,
  waterY: 690,
  waterX0: 300,
  waterX1: 980,
  seed: 7,
});

const game = {
  world,
  w: W,
  h: H,
  time: 0,
  parts: [],
  tool: 'beam',
  score: 0,
  challengeState: newChallengeState(),
  activeChallenge: null,
  drag: null,
  movePoint: null,
  testBall: null,
  pier: null,
  crate: null,
  towerHold: 0,
  stormLeft: 0,
  stormTotal: 12,
  finaleActive: false,
  banner: null,
  bannerUntil: 0,
  paused: false,
  started: false,
};

// --- fixed fixtures: anchor bolts, the old pier, the cargo crate ---
function placeAnchor(x, y) {
  const p = world.addPoint(x, y, { pinned: true, partId: 0 });
  p.refs = 999; // never removed
  return p;
}
placeAnchor(60, 556);
placeAnchor(150, 556);
placeAnchor(240, 556);
placeAnchor(292, 552);
placeAnchor(988, 536);
placeAnchor(1060, 536);

game.pier = buildPier(world);
game.parts.push(game.pier);
// The crate starts near the cliff edge, clear of the tower footings.
game.crate = makeCrate(world, 230, 500);
game.parts.push(game.crate);

world.onBreak = (stick, byBlast) => {
  sfx.break();
  if (game.testBall && stick.partId === game.testBall.id) return;
};
world.onExplode = () => sfx.boom();
world.onSplash = () => sfx.splash();

// --- toolbar + panel ---
const toolbarEl = document.getElementById('toolbar');
const bar = buildToolbar(toolbarEl, (id) => {
  game.tool = id;
  setActiveTool(bar, id);
  document.getElementById('hint').textContent =
    TOOLS.find((t) => t.id === id)?.hint ?? '';
});
setActiveTool(bar, 'beam');

const panelEl = document.getElementById('panel');
buildPanel(panelEl, CHALLENGES, (action) => {
  if (action === 'test') testBridge();
  else if (action === 'storm') callStorm();
  else if (action === 'clear') clearBuild();
  else if (action === 'sound') setMuted(!mutedState());
});
for (const c of CHALLENGES) {
  const el = panelEl.querySelector(`#challenge-${c.id}`);
  if (el) {
    el.addEventListener('click', () => {
      if (c.id === 'finale' && !finaleUnlocked(game.challengeState)) {
        flashHint('Finish all four trials to face the Perfect Storm.');
        return;
      }
      game.activeChallenge = game.activeChallenge === c.id ? null : c.id;
      game.finaleActive = game.activeChallenge === 'finale';
      if (game.finaleActive) {
        flashHint('The Perfect Storm is armed — call the storm when ready.');
      }
    });
  }
}

let muted = false;
function mutedState() {
  muted = !muted;
  return muted;
}

const hudEl = document.getElementById('hud');
const titleEl = document.getElementById('title');

document.getElementById('btn-start').addEventListener('click', () => {
  titleEl.classList.add('hidden');
  game.started = true;
});

// --- actions ---
function testBridge() {
  if (game.testBall) return;
  if (!game.started && !game.shot) return;
  if (!bridgeConnected(world)) {
    flashHint('No span yet — build across the bay first.');
    return;
  }
  // The ball starts on the bridge deck past the cargo crate, which sits on
  // the cliff at x~180 and would block a ball rolled from the cliff edge.
  const ball = makeTestBall(world, 330, 520);
  game.parts.push(ball);
  game.testBall = ball;
  sfx.place();
}

function callStorm() {
  if (world.storm) return;
  // Arming the finale turns the storm into the Perfect Storm: wind half
  // again as strong, ten seconds long.
  const finale = game.finaleActive;
  world.storm = true;
  world.superStorm = finale;
  game.stormTotal = finale ? FINALE_STORM_SECONDS : 12;
  game.stormLeft = game.stormTotal;
  game.towerHold = 0;
  sfx.gust();
  flashHint(
    finale
      ? 'THE PERFECT STORM! Hold the bridge and the tower!'
      : 'Storm incoming! Hold the tower up.',
  );
}

function clearBuild() {
  const keep = new Set([game.pier.id, game.crate.id]);
  for (const part of [...game.parts]) {
    if (keep.has(part.id)) continue;
    removePart(world, part);
  }
  game.parts = game.parts.filter((p) => keep.has(p.id));
  game.testBall = null;
  game.challengeState = newChallengeState();
  game.finaleActive = false;
  game.activeChallenge = null;
  game.score = 0;
  flashHint('Build cleared. Start again.');
}

function flashHint(text) {
  document.getElementById('hint').textContent = text;
}

function showBanner(title, sub) {
  game.banner = { title, sub };
  game.bannerUntil = game.time + 4;
}

// --- canvas input ---
function toWorld(e) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((e.clientX - rect.left) / rect.width) * W,
    y: ((e.clientY - rect.top) / rect.height) * H,
  };
}

function nearestPartAt(x, y, maxD = 16) {
  let best = null;
  let bestD = maxD;
  for (const part of game.parts) {
    if (part.dead || part.type === 'pier' || part.type === 'crate') continue;
    for (const p of part.points) {
      if (p.dead) continue;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) {
        bestD = d;
        best = part;
      }
    }
  }
  return best;
}

canvas.addEventListener('pointerdown', (e) => {
  if (game.paused) return;
  const { x, y } = toWorld(e);
  canvas.setPointerCapture(e.pointerId);
  const tool = game.tool;
  if (tool === 'balloon') {
    const near = snapPoint(world, x, y, 42);
    if (near && !near.pinned) {
      const part = makeBalloon(world, near);
      game.parts.push(part);
      sfx.place();
    } else {
      flashHint('Tie a balloon to a joint of your build.');
    }
    return;
  }
  if (tool === 'wheel') {
    const part = makeWheel(world, x, y);
    game.parts.push(part);
    sfx.place();
    return;
  }
  if (tool === 'weight') {
    const part = makeWeight(world, x, y);
    game.parts.push(part);
    sfx.place();
    return;
  }
  if (tool === 'bomb') {
    const part = makeBomb(world, x, y);
    game.parts.push(part);
    sfx.place();
    return;
  }
  if (tool === 'erase') {
    const part = nearestPartAt(x, y);
    if (part) {
      removePart(world, part);
      game.parts = game.parts.filter((p) => p !== part);
      sfx.snap();
    }
    return;
  }
  if (tool === 'gust') {
    game.drag = { x1: x, y1: y, x2: x, y2: y, tool: 'gust' };
    return;
  }
  // beam / plank / rope: drag a nearby free joint to move it, else lay a span.
  const near = snapPoint(world, x, y, 12);
  if (near && !near.pinned) {
    game.movePoint = near;
    return;
  }
  game.drag = { x1: x, y1: y, x2: x, y2: y, tool };
});

canvas.addEventListener('pointermove', (e) => {
  if (game.paused) return;
  const { x, y } = toWorld(e);
  if (game.movePoint) {
    game.movePoint.x = x;
    game.movePoint.y = y;
    game.movePoint.px = x;
    game.movePoint.py = y;
    return;
  }
  if (game.drag) {
    game.drag.x2 = x;
    game.drag.y2 = y;
  }
});

canvas.addEventListener('pointerup', (e) => {
  if (game.paused) return;
  const { x, y } = toWorld(e);
  if (game.movePoint) {
    game.movePoint = null;
    return;
  }
  const drag = game.drag;
  game.drag = null;
  if (!drag) return;
  const len = Math.hypot(x - drag.x1, y - drag.y1);
  if (drag.tool === 'gust') {
    if (len < 10) return;
    const dx = (x - drag.x1) / len;
    const dy = (y - drag.y1) / len;
    for (const p of world.points) {
      if (p.dead || p.pinned) continue;
      const d = Math.hypot(p.x - drag.x1, p.y - drag.y1);
      if (d < 150) {
        const f = (1 - d / 150) * 9;
        p.px -= dx * f;
        p.py -= dy * f;
      }
    }
    sfx.gust();
    return;
  }
  if (len < 18) return;
  // Clamp very long spans so one drag cannot cross the whole bay.
  let x2 = x;
  let y2 = y;
  if (len > MAX_BEAM_LEN) {
    x2 = drag.x1 + ((x - drag.x1) / len) * MAX_BEAM_LEN;
    y2 = drag.y1 + ((y - drag.y1) / len) * MAX_BEAM_LEN;
  }
  let part = null;
  if (drag.tool === 'beam') part = makeBeam(world, drag.x1, drag.y1, x2, y2);
  else if (drag.tool === 'plank') part = makePlank(world, drag.x1, drag.y1, x2, y2);
  else if (drag.tool === 'rope') part = makeRope(world, drag.x1, drag.y1, x2, y2);
  if (part) {
    game.parts.push(part);
    sfx.place();
  }
});

window.addEventListener('keydown', (e) => {
  const tool = TOOLS.find((t) => t.key === e.key);
  if (tool) {
    game.tool = tool.id;
    setActiveTool(bar, tool.id);
  } else if (e.key === 't' || e.key === 'T') {
    testBridge();
  } else if (e.key === 's' || e.key === 'S') {
    callStorm();
  }
});

// --- per-step forces the engine does not own: motors ---
function preStep(dt) {
  for (const part of game.parts) {
    if (part.dead) continue;
    if (part.type === 'wheel' && part.motor) {
      wheelMotorStep(part, dt);
    }
  }
  if (game.testBall && !game.testBall.point.dead) {
    const b = game.testBall.point;
    // Motor shove, capped so the ball never tunnels through thin sticks.
    if (b.x - b.px < 9) b.px -= b.motor * dt * dt;
  }
}

function step(dt) {
  preStep(dt);
  world.step(dt);
  game.time = world.time;
  let stormEnded = false;
  if (world.storm) {
    game.stormLeft -= dt;
    if (game.stormLeft <= 0) {
      world.storm = false;
      world.superStorm = false;
      game.stormLeft = 0;
      stormEnded = true;
    }
  }
  const exclude = new Set([game.pier.id, game.crate.id]);
  for (const part of game.parts) {
    if (part.type === 'balloon') exclude.add(part.id);
  }
  // towerHold lives on `game`, but updateChallenges counts it on the ctx
  // object it is given, so mirror the value back after the call.
  const challengeCtx = {
    pier: game.pier,
    crate: game.crate,
    storm: world.storm,
    testBall: game.testBall,
    towerHold: game.towerHold,
    excludeIds: exclude,
    finaleActive: game.finaleActive,
    stormEnded,
    stormLeft: game.stormLeft,
    stormTotal: game.stormTotal,
  };
  const finished = updateChallenges(world, game.challengeState, challengeCtx);
  game.towerHold = challengeCtx.towerHold;
  for (const id of finished) {
    const c = CHALLENGES.find((ch) => ch.id === id);
    game.score += c.reward;
    if (id === 'finale') game.finaleActive = false;
    showBanner(`${c.name} — done!`, `+${c.reward} points`);
    sfx.win();
  }
  if (game.banner && game.time > game.bannerUntil) game.banner = null;
}

// --- staged screenshots: build a scene, run fixed steps, freeze ---
function runSteps(n) {
  for (let i = 0; i < n; i++) step(DT);
}

function buildBridgeStaged() {
  // A truss across the bay with the deck on TOP and the bracing hanging
  // below it, so the test ball rolls on a clear road: diagonals that cross
  // the deck would wedge the ball in place.
  const deckY = 540;
  const lowY = 582;
  for (let x = 290; x < 980; x += 86) {
    for (const part of [
      makeBeam(world, x, deckY, Math.min(x + 86, 980), deckY),
      makeBeam(world, x, lowY, Math.min(x + 86, 980), lowY),
      makeBeam(world, x, deckY, x, lowY),
      makeBeam(world, x, deckY, Math.min(x + 86, 980), lowY),
    ]) {
      if (part) game.parts.push(part);
    }
  }
  const ball = makeTestBall(world, 700, 522);
  game.parts.push(ball);
  game.testBall = ball;
  game.activeChallenge = 'bridge';
}

function buildTowerStaged() {
  // A lattice tower on the cliff, tall enough to clear the storm line.
  // X-braced cells: a single diagonal lets the tower shear and lean, so
  // every cell gets both diagonals. The columns stand on the pinned anchor
  // bolts (x 60 and 150), so the storm can bend the tower but not tip it
  // off the cliff.
  const x0 = 60;
  const x1 = 150;
  for (let y = 556; y > 300; y -= 32) {
    for (const part of [
      makeBeam(world, x0, y, x0, Math.max(y - 32, 300)),
      makeBeam(world, x1, y, x1, Math.max(y - 32, 300)),
      makeBeam(world, x0, y, x1, y),
      makeBeam(world, x0, y, x1, Math.max(y - 32, 300)),
      makeBeam(world, x1, y, x0, Math.max(y - 32, 300)),
    ]) {
      if (part) game.parts.push(part);
    }
  }
  world.storm = true;
  game.stormLeft = 12;
  game.activeChallenge = 'tower';
}

function buildFlightStaged() {
  const crate = game.crate;
  const c = crate.center();
  for (const p of crate.points.slice(0, 3)) {
    const part = makeBalloon(world, p);
    game.parts.push(part);
  }
  void c;
  game.activeChallenge = 'lift';
}

function buildDemolishStaged() {
  const deck = game.pier.points.filter((_, i) => i % 2 === 0);
  const b1 = makeBomb(world, deck[1].x, deck[1].y - 10);
  const b2 = makeBomb(world, deck[3].x, deck[3].y - 10);
  game.parts.push(b1, b2);
  game.activeChallenge = 'demolish';
}

function stageShot(name) {
  game.shot = name;
  titleEl.classList.add('hidden');
  game.started = true;
  if (name === 'bridge') {
    buildBridgeStaged();
    runSteps(60);
  } else if (name === 'storm') {
    buildTowerStaged();
    runSteps(170);
  } else if (name === 'flight') {
    buildFlightStaged();
    // 150 steps: the crate is mid-flight just above the beacon line; any
    // longer and the balloons carry it clean off the top of the sky.
    runSteps(150);
  } else if (name === 'demolish') {
    buildDemolishStaged();
    // 153 steps: the bombs blew at 150, so the fireball is still bright
    // and the pier is already down — a livelier frame than the settled
    // debris at 165.
    runSteps(153);
  }
  game.paused = true;
  updatePanel(panelEl, game.challengeState);
  updateHud(hudEl, {
    score: game.score,
    parts: game.parts.filter((p) => !p.dead).length,
    wind: world.wind,
    storm: world.storm,
    stormLeft: game.stormLeft,
    mode: 'Screenshot staging',
  });
}

// --- main loop ---
let last = performance.now();
let acc = 0;
function frame(now) {
  requestAnimationFrame(frame);
  if (game.paused) {
    drawWorld(ctx, game);
    return;
  }
  const elapsed = Math.min(0.1, (now - last) / 1000);
  last = now;
  acc += elapsed;
  let n = 0;
  while (acc >= DT && n < 3) {
    step(DT);
    acc -= DT;
    n++;
  }
  drawWorld(ctx, game);
  updatePanel(panelEl, game.challengeState);
  updateHud(hudEl, {
    score: game.score,
    parts: game.parts.filter((p) => !p.dead).length,
    wind: world.wind,
    storm: world.storm,
    stormLeft: game.stormLeft,
    mode: game.started ? 'Free build' : 'Title',
  });
}

// --- boot ---
const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) {
  stageShot(shot);
  drawWorld(ctx, game);
} else {
  requestAnimationFrame(frame);
}
