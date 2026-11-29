// parts.js — part factories for Galehaven: Stormwright.
// A part is a bundle of verlet points + sticks/ropes the player builds with.
// Endpoints snap to nearby points so structures actually join together.

let NEXT_PART_ID = 1;

export const SNAP_RADIUS = 14;

export class Part {
  constructor(type, points, sticks, opts = {}) {
    this.id = NEXT_PART_ID++;
    this.type = type;
    this.points = points;
    this.sticks = sticks;
    this.ropes = opts.ropes ?? [];
    this.color = opts.color ?? '#c9a06a';
    this.label = opts.label ?? type;
    this.dead = false;
  }
}

/** Nearest alive point within SNAP_RADIUS, or null. */
export function snapPoint(world, x, y, radius = SNAP_RADIUS) {
  let best = null;
  let bestD = radius;
  for (const p of world.points) {
    if (p.dead) continue;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

/** Reuse a nearby point (bumping its ref count) or make a fresh one. */
function joint(world, x, y, partId, opts = {}) {
  const near = snapPoint(world, x, y);
  if (near) {
    near.refs++;
    return near;
  }
  const p = world.addPoint(x, y, { ...opts, partId });
  return p;
}

/** A wooden beam between two joints. Returns the Part. */
export function makeBeam(world, x1, y1, x2, y2, opts = {}) {
  const partId = NEXT_PART_ID;
  const a = joint(world, x1, y1, partId, { mass: 1, buoyancy: 0.7 });
  const b = joint(world, x2, y2, partId, { mass: 1, buoyancy: 0.7 });
  if (a === b) return null;
  const stick = world.addStick(a, b, {
    type: 'beam',
    breakAt: opts.breakAt ?? 0.32,
    partId,
  });
  const part = new Part('beam', [a, b], [stick], {
    color: '#c9a06a',
    label: 'Beam',
  });
  part.id = partId;
  return part;
}

/** A thick plank: same span as a beam, stronger and heavier, costs more. */
export function makePlank(world, x1, y1, x2, y2) {
  const partId = NEXT_PART_ID;
  const a = joint(world, x1, y1, partId, { mass: 1.6, buoyancy: 0.7 });
  const b = joint(world, x2, y2, partId, { mass: 1.6, buoyancy: 0.7 });
  if (a === b) return null;
  const stick = world.addStick(a, b, {
    type: 'plank',
    breakAt: 0.16,
    stiffness: 1,
    partId,
  });
  const part = new Part('plank', [a, b], [stick], {
    color: '#a9804e',
    label: 'Plank',
  });
  part.id = partId;
  return part;
}

/** A rope between two joints: holds tension, never pushes. */
export function makeRope(world, x1, y1, x2, y2) {
  const partId = NEXT_PART_ID;
  const a = joint(world, x1, y1, partId, { mass: 0.4, buoyancy: 0.7 });
  const b = joint(world, x2, y2, partId, { mass: 0.4, buoyancy: 0.7 });
  if (a === b) return null;
  const len = Math.hypot(a.x - b.x, a.y - b.y);
  const rope = world.addRope(a, b, len, { partId });
  const part = new Part('rope', [a, b], [], {
    ropes: [rope],
    color: '#e8dcc0',
    label: 'Rope',
  });
  part.id = partId;
  return part;
}

/** A balloon tied to an anchor point: lifts whatever it is tied to. */
export function makeBalloon(world, anchor) {
  const partId = NEXT_PART_ID;
  const top = world.addPoint(anchor.x, anchor.y - 78, {
    mass: 1.5,
    lift: 4200,
    buoyancy: 2.0,
    windFactor: 2.4,
    radius: 15,
    partId,
  });
  const rope = world.addRope(anchor, top, 82, { partId });
  const part = new Part('balloon', [top], [], {
    ropes: [rope],
    color: '#ff5d73',
    label: 'Balloon',
  });
  part.id = partId;
  part.anchor = anchor;
  return part;
}

/** A motorised wheel: rolls right on whatever it rests on. */
export function makeWheel(world, x, y) {
  const partId = NEXT_PART_ID;
  // Bolt the hub onto a nearby joint so a wheel can drive a chassis: a
  // wheel clicked next to a beam becomes a cart wheel, not a loose roller.
  // Clicked in open space it still gets its own hub point.
  const near = snapPoint(world, x, y, SNAP_RADIUS);
  let center;
  if (near && !near.pinned) {
    near.refs++;
    center = near;
  } else {
    center = world.addPoint(x, y, {
      mass: 2,
      buoyancy: 0.3,
      radius: 7,
      partId,
    });
  }
  const rim = [];
  const sticks = [];
  const R = 19;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const rp = world.addPoint(x + Math.cos(a) * R, y + Math.sin(a) * R, {
      mass: 0.7,
      buoyancy: 0.4,
      radius: 5,
      collide: true,
      partId,
    });
    rim.push(rp);
    sticks.push(world.addStick(center, rp, { type: 'wheel', breakAt: 0.5, partId }));
  }
  for (let i = 0; i < 6; i++) {
    sticks.push(
      world.addStick(rim[i], rim[(i + 1) % 6], { type: 'wheel', breakAt: 0.5, partId }),
    );
  }
  const part = new Part('wheel', [center, ...rim], sticks, {
    color: '#5d6b7a',
    label: 'Wheel',
  });
  part.id = partId;
  part.center = center;
  part.rim = rim;
  part.motor = true;
  return part;
}

/** Motor shove for one wheel: spins the rim clockwise on screen (y down)
 * so the wheel rolls right. Shared by main.js and the headless tests so
 * the two can never drift apart.
 *
 * The rim spin alone cannot push a cart: this engine has no rolling
 * friction, so the motor also shoves the hub right, like the test ball's
 * motor — capped so a cart never tunnels through thin sticks. */
export function wheelMotorStep(part, dt) {
  const c = part.center;
  for (const rp of part.rim) {
    const dx = rp.x - c.x;
    const dy = rp.y - c.y;
    const len = Math.hypot(dx, dy) || 1;
    // Clockwise tangent: top of the rim moves right, bottom moves left.
    const tx = -dy / len;
    const ty = dx / len;
    rp.px -= tx * 500 * dt * dt;
    rp.py -= ty * 500 * dt * dt;
  }
  const hvx = c.x - c.px;
  if (hvx < 5) c.px -= 350 * dt * dt;
}

/** A heavy iron weight: a load to test bridges, or an anchor. */
export function makeWeight(world, x, y) {
  const partId = NEXT_PART_ID;
  const p = world.addPoint(x, y, {
    mass: 6,
    buoyancy: 0.05,
    radius: 12,
    collide: true,
    partId,
  });
  const part = new Part('weight', [p], [], { color: '#7a828c', label: 'Weight' });
  part.id = partId;
  return part;
}

/** A bomb that sticks to the nearest joint and blows in ~2.5 s. */
export function makeBomb(world, x, y) {
  const partId = NEXT_PART_ID;
  const near = snapPoint(world, x, y, 26);
  const p = world.addPoint(x, y, {
    mass: 0.8,
    buoyancy: 0.3,
    radius: 9,
    partId,
  });
  const sticks = [];
  if (near && near !== p) {
    sticks.push(world.addStick(near, p, { type: 'bomb', breakAt: 2, partId }));
  }
  world.addBomb(p, 2.5);
  const part = new Part('bomb', [p], sticks, { color: '#2b2b33', label: 'Bomb' });
  part.id = partId;
  part.fuse = 2.5;
  return part;
}

/** A test ball: rolls right along the bridge to prove it holds. */
export function makeTestBall(world, x, y) {
  const partId = NEXT_PART_ID;
  const p = world.addPoint(x, y, {
    mass: 4,
    buoyancy: 0.1,
    radius: 14,
    collide: true,
    partId,
  });
  p.motor = 800; // px/s^2 shove to the right while testing (climbs out of sag)
  const part = new Part('testball', [p], [], { color: '#ffd23e', label: 'Test Ball' });
  part.id = partId;
  part.point = p;
  return part;
}

/** The cargo crate for the sky-lift challenge: a wooden box. */
export function makeCrate(world, x, y) {
  const partId = NEXT_PART_ID;
  const s = 26;
  const pts = [
    world.addPoint(x - s, y - s, { mass: 2, buoyancy: 0.7, partId }),
    world.addPoint(x + s, y - s, { mass: 2, buoyancy: 0.7, partId }),
    world.addPoint(x + s, y + s, { mass: 2, buoyancy: 0.7, partId }),
    world.addPoint(x - s, y + s, { mass: 2, buoyancy: 0.7, partId }),
  ];
  const sticks = [];
  for (let i = 0; i < 4; i++) {
    sticks.push(
      world.addStick(pts[i], pts[(i + 1) % 4], { type: 'crate', breakAt: 0.45, partId }),
    );
  }
  sticks.push(world.addStick(pts[0], pts[2], { type: 'crate', breakAt: 0.45, partId }));
  sticks.push(world.addStick(pts[1], pts[3], { type: 'crate', breakAt: 0.45, partId }));
  const part = new Part('crate', pts, sticks, { color: '#b98a4a', label: 'Cargo Crate' });
  part.id = partId;
  part.center = () => ({
    x: (pts[0].x + pts[1].x + pts[2].x + pts[3].x) / 4,
    y: (pts[0].y + pts[1].y + pts[2].y + pts[3].y) / 4,
  });
  return part;
}

/** The old pier, pre-built and waiting to be demolished. */
export function buildPier(world) {
  const partId = NEXT_PART_ID;
  const pts = [];
  const sticks = [];
  // Deck: 5 posts standing in the shallows, planks across the top. The feet
  // are pinned to the seabed: the pier stands until bombs break it, and a
  // storm alone must not topple the demolish target.
  for (let i = 0; i < 5; i++) {
    const x = 830 + i * 34;
    const top = world.addPoint(x, 640, { mass: 1.2, buoyancy: 0.7, partId });
    const bot = world.addPoint(x, 745, { mass: 1.2, buoyancy: 0.7, pinned: true, partId });
    pts.push(top, bot);
    sticks.push(world.addStick(top, bot, { type: 'pier', breakAt: 0.22, partId }));
  }
  for (let i = 0; i < 4; i++) {
    sticks.push(
      world.addStick(pts[i * 2], pts[(i + 1) * 2], { type: 'pier', breakAt: 0.22, partId }),
    );
    sticks.push(
      world.addStick(pts[i * 2], pts[(i + 1) * 2 + 1], { type: 'pier', breakAt: 0.22, partId }),
    );
  }
  const part = new Part('pier', pts, sticks, { color: '#8a6b42', label: 'Old Pier' });
  part.id = partId;
  part.totalSticks = sticks.length;
  return part;
}

/** Remove a part: its sticks go, its points go once nothing else uses them. */
export function removePart(world, part) {
  part.dead = true;
  for (const s of part.sticks) s.dead = true;
  for (const r of part.ropes ?? []) r.dead = true;
  for (const p of part.points) {
    p.refs--;
    if (p.refs <= 0) p.dead = true;
  }
  world.points = world.points.filter((p) => !p.dead);
  world.sticks = world.sticks.filter((s) => !s.dead);
  world.ropes = world.ropes.filter((r) => !r.dead);
  world.balls = world.balls.filter((b) => !b.dead);
}
