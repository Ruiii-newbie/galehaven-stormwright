// challenges.js — the four Galehaven challenges and how each one is won.
// Every challenge is a goal beyond free play: a bridge to prove, a tower to
// hold against the storm, a crate to lift to the beacon, a pier to bring down.

export const CHALLENGES = [
  {
    id: 'bridge',
    name: 'Bridge the Gap',
    short: 'Span the bay to the lighthouse isle',
    desc: 'Build across the bay from the cliff to the lighthouse isle, then roll the test ball across. If the ball makes it, the bridge holds.',
    reward: 250,
  },
  {
    id: 'tower',
    name: 'Storm Tower',
    short: 'Raise a tower, hold it through the storm',
    desc: 'Build a tower at least 240 px tall on the cliff, then call the storm. Keep its top above the storm line for 3 seconds.',
    reward: 250,
  },
  {
    id: 'lift',
    name: 'Sky Lift',
    short: 'Float the cargo crate up to the beacon',
    desc: 'Tie balloons to the cargo crate and lift it to the lighthouse beacon. The crate must rise above the beacon light.',
    reward: 250,
  },
  {
    id: 'demolish',
    name: 'Demolish the Old Pier',
    short: 'Bring the rotten pier down with bombs',
    desc: 'The old pier blocks the harbour. Plant bombs on it and break at least 80% of its timbers.',
    reward: 250,
  },
  {
    id: 'finale',
    name: 'The Perfect Storm',
    short: 'Hold bridge + tower through the super-storm',
    desc: 'The storm of the century is coming — wind half again as strong, ten seconds long. Keep the bridge standing and the tower top above the storm line until it passes. Only for stormwrights who finished all four trials.',
    reward: 500,
  },
];

export const TOWER_HEIGHT = 240; // px above the cliff top
export const TOWER_HOLD_SECONDS = 3;
export const LIFT_TARGET_Y = 380; // crate centre must rise above this
export const DEMOLISH_FRACTION = 0.8;
export const FINALE_STORM_SECONDS = 10;

/** The finale unlocks only once the other four trials are all done. */
export function finaleUnlocked(state) {
  return ['bridge', 'tower', 'lift', 'demolish'].every((id) => state[id]?.done);
}

/**
 * Is there a chain of live sticks joining the left cliff to the isle?
 * Breadth-first walk over points linked by alive sticks.
 */
export function bridgeConnected(world) {
  const adj = new Map();
  const link = (a, b) => {
    if (!adj.has(a.id)) adj.set(a.id, []);
    if (!adj.has(b.id)) adj.set(b.id, []);
    adj.get(a.id).push(b);
    adj.get(b.id).push(a);
  };
  for (const s of world.sticks) {
    if (s.dead) continue;
    link(s.a, s.b);
  }
  for (const r of world.ropes) {
    if (r.dead) continue;
    link(r.a, r.b);
  }
  const seen = new Set();
  const queue = [];
  for (const p of world.points) {
    if (p.dead) continue;
    if (p.x <= 300 && p.y <= 570) {
      seen.add(p.id);
      queue.push(p);
    }
  }
  while (queue.length > 0) {
    const p = queue.pop();
    if (p.x >= 980 && p.y <= 550) return true;
    for (const n of adj.get(p.id) ?? []) {
      if (!seen.has(n.id)) {
        seen.add(n.id);
        queue.push(n);
      }
    }
  }
  return false;
}

/** Highest (smallest y) player point, ignoring the pier and the crate. */
export function highestPlayerPoint(world, excludePartIds) {
  let best = Infinity;
  for (const p of world.points) {
    if (p.dead || p.pinned) continue;
    if (excludePartIds.has(p.partId)) continue;
    if (p.y < best) best = p.y;
  }
  return best;
}

export function newChallengeState() {
  return {
    bridge: { done: false, progress: 0, note: 'Build across the bay.' },
    tower: { done: false, progress: 0, note: 'Build a tower 240 px tall.' },
    lift: { done: false, progress: 0, note: 'Tie balloons to the crate.' },
    demolish: { done: false, progress: 0, note: 'Plant bombs on the pier.' },
    finale: { done: false, progress: 0, note: 'Finish all four trials first.' },
  };
}

/**
 * Update every challenge from live world state. `ctx` carries the game's
 * live objects: pier part, crate part, storm state, test ball, tallies.
 * Returns an array of challenge ids that were completed by this update.
 */
export function updateChallenges(world, state, ctx) {
  const finished = [];

  // --- Bridge: connected, then the test ball crosses ---
  if (!state.bridge.done) {
    if (ctx.testBall) {
      const b = ctx.testBall.point;
      if (b.dead || b.y > 700) {
        state.bridge.note = 'The test ball fell in. Rebuild and test again.';
        ctx.testBall = null;
      } else if (b.x >= 970) {
        state.bridge.done = true;
        state.bridge.progress = 1;
        state.bridge.note = 'The ball crossed! The bridge holds.';
        finished.push('bridge');
      } else {
        state.bridge.progress = Math.max(0.6, Math.min(0.95, 0.6 + (b.x - 120) / 2200));
        state.bridge.note = 'Test ball rolling…';
      }
    } else if (bridgeConnected(world)) {
      state.bridge.progress = Math.max(state.bridge.progress, 0.6);
      state.bridge.note = 'Spans the bay! Press TEST to roll the ball.';
    } else {
      state.bridge.progress = 0;
      state.bridge.note = 'Build across the bay.';
    }
  }

  // --- Tower: hold the top above the storm line during a storm ---
  if (!state.tower.done) {
    const exclude = new Set([
      ...(ctx.excludeIds ?? []),
      ctx.pier?.id,
      ctx.crate?.id,
    ].filter((id) => id !== undefined));
    const top = highestPlayerPoint(world, exclude);
    const height = 560 - top;
    if (ctx.storm) {
      if (top <= 560 - TOWER_HEIGHT) {
        ctx.towerHold += 1 / 60;
        state.tower.progress = Math.min(
          1,
          Math.max(height / TOWER_HEIGHT, ctx.towerHold / TOWER_HOLD_SECONDS),
        );
        state.tower.note = `Holding the top… ${ctx.towerHold.toFixed(1)}s / ${TOWER_HOLD_SECONDS}s`;
        if (ctx.towerHold >= TOWER_HOLD_SECONDS) {
          state.tower.done = true;
          state.tower.progress = 1;
          state.tower.note = 'The tower stood through the storm!';
          finished.push('tower');
        }
      } else {
        ctx.towerHold = Math.max(0, ctx.towerHold - 1 / 60);
        state.tower.progress = Math.max(0, Math.min(0.9, height / TOWER_HEIGHT));
        state.tower.note = 'Build taller — the top must clear the storm line.';
      }
    } else {
      state.tower.progress = Math.max(0, Math.min(0.9, height / TOWER_HEIGHT));
      state.tower.note =
        height >= TOWER_HEIGHT
          ? 'Tall enough! Call the storm to prove it.'
          : 'Build a tower 240 px tall.';
    }
  }

  // --- Lift: crate centre above the beacon line ---
  if (!state.lift.done && ctx.crate) {
    const c = ctx.crate.center();
    const risen = 520 - c.y;
    state.lift.progress = Math.max(0, Math.min(0.95, risen / (520 - LIFT_TARGET_Y)));
    if (c.y <= LIFT_TARGET_Y) {
      state.lift.done = true;
      state.lift.progress = 1;
      state.lift.note = 'The crate reached the beacon!';
      finished.push('lift');
    } else if (risen > 10) {
      state.lift.note = `Rising… ${Math.round(risen)} px up.`;
    } else {
      state.lift.note = 'Tie balloons to the crate.';
    }
  }

  // --- Demolish: break 80% of the pier's timbers ---
  if (!state.demolish.done && ctx.pier) {
    const alive = ctx.pier.sticks.filter((s) => !s.dead).length;
    const broken = 1 - alive / ctx.pier.totalSticks;
    state.demolish.progress = Math.min(1, broken / DEMOLISH_FRACTION);
    if (broken >= DEMOLISH_FRACTION) {
      state.demolish.done = true;
      state.demolish.progress = 1;
      state.demolish.note = 'The old pier is down!';
      finished.push('demolish');
    } else if (broken > 0) {
      state.demolish.note = `${Math.round(broken * 100)}% of the pier broken.`;
    } else {
      state.demolish.note = 'Plant bombs on the pier.';
    }
  }

  // --- Finale: the Perfect Storm. At the end of a super-storm called
  // while the finale is armed, the bridge must still span the bay AND the
  // tower top must still clear the storm line. One failed storm just
  // means rebuild and call it again.
  if (!state.finale.done) {
    if (!finaleUnlocked(state)) {
      state.finale.progress = 0;
      state.finale.note = 'Finish all four trials first.';
    } else if (!ctx.finaleActive) {
      state.finale.progress = 0.5;
      state.finale.note = 'All four trials done! Select this, then call the storm.';
    } else if (ctx.storm) {
      const total = ctx.stormTotal || FINALE_STORM_SECONDS;
      const left = ctx.stormLeft ?? total;
      state.finale.progress = Math.min(0.95, 0.5 + 0.45 * (1 - Math.max(0, left) / total));
      state.finale.note = 'THE PERFECT STORM rages — hold everything!';
    } else if (ctx.stormEnded) {
      const exclude = new Set([
        ...(ctx.excludeIds ?? []),
        ctx.pier?.id,
        ctx.crate?.id,
      ].filter((id) => id !== undefined));
      const top = highestPlayerPoint(world, exclude);
      if (bridgeConnected(world) && top <= 560 - TOWER_HEIGHT) {
        state.finale.done = true;
        state.finale.progress = 1;
        state.finale.note = 'The harbour stands! You are the Stormwright.';
        finished.push('finale');
      } else {
        state.finale.progress = 0.5;
        state.finale.note = 'The storm broke it — rebuild and call it again.';
      }
    } else {
      state.finale.progress = 0.5;
      state.finale.note = 'Armed! Call the storm — the Perfect Storm answers.';
    }
  }

  return finished;
}
