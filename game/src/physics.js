// physics.js — Verlet point-mass physics for Galehaven: Stormwright.
// Points carry position + previous position; sticks hold a rest distance and
// snap when strained past their limit; ropes only limit stretch. Wind, water
// and terrain are solved here so the game layer only places parts.

export const GRAVITY = 1400; // px / s^2

/** Deterministic RNG (mulberry32) so staged screenshots replay exactly. */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let NEXT_POINT_ID = 1;

export class Point {
  constructor(x, y, opts = {}) {
    this.id = NEXT_POINT_ID++;
    this.x = x;
    this.y = y;
    this.px = x;
    this.py = y;
    this.mass = opts.mass ?? 1;
    this.pinned = !!opts.pinned;
    /** Upward acceleration, px/s^2 (balloons). */
    this.lift = opts.lift ?? 0;
    /** 0 sinks fast, ~0.7 floats like wood, >1 rises (balloon). */
    this.buoyancy = opts.buoyancy ?? 0.5;
    this.radius = opts.radius ?? 4;
    /** How much of the wind this point catches (balloons catch more). */
    this.windFactor = opts.windFactor ?? 1;
    this.partId = opts.partId ?? 0;
    /** How many parts reference this point (shared joints). */
    this.refs = 1;
    /** Collides with sticks as a circle (test balls, wheel rims). */
    this.collide = !!opts.collide;
    this.dead = false;
  }
  get invMass() {
    return this.pinned ? 0 : 1 / this.mass;
  }
}

export class Stick {
  constructor(a, b, opts = {}) {
    this.a = a;
    this.b = b;
    this.rest = Math.hypot(a.x - b.x, a.y - b.y);
    /** Strain (fraction over rest length) that snaps this stick. */
    this.breakAt = opts.breakAt ?? 0.3;
    this.stiffness = opts.stiffness ?? 1;
    this.type = opts.type ?? 'beam';
    this.partId = opts.partId ?? 0;
    this.dead = false;
  }
  strain() {
    const d = Math.hypot(this.a.x - this.b.x, this.a.y - this.b.y);
    return Math.abs(d - this.rest) / this.rest;
  }
  /** 0 = slack, 1 = about to snap. */
  stress() {
    return Math.min(1, this.strain() / this.breakAt);
  }
}

export class Rope {
  constructor(a, b, maxLen, opts = {}) {
    this.a = a;
    this.b = b;
    this.maxLen = maxLen;
    this.partId = opts.partId ?? 0;
    this.dead = false;
  }
}

export class World {
  constructor(opts) {
    this.w = opts.w;
    this.h = opts.h;
    /** fn(x) -> terrain top y, or Infinity where there is open sea. */
    this.groundY = opts.groundY;
    this.waterY = opts.waterY;
    this.waterX0 = opts.waterX0;
    this.waterX1 = opts.waterX1;
    this.points = [];
    this.sticks = [];
    this.ropes = [];
    /** Points flagged collide (test balls, wheel rims). */
    this.balls = [];
    this.particles = [];
    this.bombs = [];
    /** Current wind acceleration, px/s^2 (positive blows right). */
    this.wind = 0;
    this.windTarget = 0;
    this.storm = false;
    /** The Perfect Storm finale blows 1.5x harder than a normal storm. */
    this.superStorm = false;
    this.stormTime = 0;
    this.time = 0;
    this.rng = mulberry32(opts.seed ?? 7);
    /** Called with a stick when it snaps. */
    this.onBreak = null;
    this.onExplode = null;
    /** Called with (x, y) when something splashes into the water. */
    this.onSplash = null;
  }

  addPoint(x, y, opts) {
    const p = new Point(x, y, opts);
    this.points.push(p);
    if (p.collide) this.balls.push(p);
    return p;
  }

  addStick(a, b, opts) {
    const s = new Stick(a, b, opts);
    this.sticks.push(s);
    return s;
  }

  addRope(a, b, maxLen, opts) {
    const r = new Rope(a, b, maxLen, opts);
    this.ropes.push(r);
    return r;
  }

  addBomb(point, fuseSeconds) {
    this.bombs.push({ point, fuse: fuseSeconds });
  }

  burst(x, y, n, colors, speed = 260) {
    for (let i = 0; i < n; i++) {
      const a = this.rng() * Math.PI * 2;
      const v = speed * (0.3 + this.rng() * 0.7);
      this.particles.push({
        x, y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 120,
        life: 0.6 + this.rng() * 0.7,
        age: 0,
        size: 2 + this.rng() * 3,
        color: colors[Math.floor(this.rng() * colors.length)],
      });
    }
  }

  explode(bomb) {
    const { point } = bomb;
    const R = 240;
    for (const p of this.points) {
      if (p.dead || p.pinned) continue;
      const dx = p.x - point.x;
      const dy = p.y - point.y;
      const d = Math.hypot(dx, dy);
      if (d < R && d > 1) {
        const f = (1 - d / R) * 2600;
        // Radial shove, written as a velocity kick (verlet: shift previous).
        p.px -= (dx / d) * f * 0.016;
        p.py -= (dy / d) * f * 0.016;
      }
    }
    for (const s of this.sticks) {
      if (s.dead) continue;
      const mx = (s.a.x + s.b.x) / 2;
      const my = (s.a.y + s.b.y) / 2;
      if (Math.hypot(mx - point.x, my - point.y) < R * 0.85) {
        s.dead = true;
        if (this.onBreak) this.onBreak(s, true);
      }
    }
    this.burst(point.x, point.y, 46, ['#ffb347', '#ff6b35', '#f7c873', '#8a8a8a'], 420);
    point.dead = true;
    if (this.onExplode) this.onExplode(point.x, point.y);
  }

  inWater(p) {
    return p.y > this.waterY && p.x > this.waterX0 && p.x < this.waterX1;
  }

  step(dt) {
    this.time += dt;
    // Storm gusts: slow swell + fast chop, stronger while a storm runs.
    if (this.storm) {
      this.stormTime += dt;
      this.windTarget =
        (520 * Math.sin(this.stormTime * 0.9) + 220 * Math.sin(this.stormTime * 2.7 + 1.3)) *
        (this.superStorm ? 1.5 : 1);
    } else {
      this.windTarget = 40 * Math.sin(this.time * 0.25);
    }
    this.wind += (this.windTarget - this.wind) * Math.min(1, dt * 2.2);

    // --- integrate ---
    for (const p of this.points) {
      if (p.dead || p.pinned) continue;
      let ax = this.wind * p.windFactor * 0.35;
      let ay = GRAVITY - p.lift;
      let damp = 0.995;
      if (this.inWater(p)) {
        // Water: heavy drag, wood floats, metal sinks, balloons rise.
        ay = GRAVITY * (0.3 - p.buoyancy * 0.5);
        ax *= 0.4;
        damp = 0.92;
      }
      const nx = p.x + (p.x - p.px) * damp + ax * dt * dt;
      const ny = p.y + (p.y - p.py) * damp + ay * dt * dt;
      p.px = p.x;
      p.py = p.y;
      p.x = nx;
      p.y = ny;
    }

    // --- splashes: a fast point crossing the surface throws up spray ---
    for (const p of this.points) {
      if (p.dead || p.pinned) continue;
      if (p.x < this.waterX0 || p.x > this.waterX1) continue;
      if (p.py <= this.waterY && p.y > this.waterY && p.y - p.py > 4) {
        this.burst(p.x, this.waterY, 14, ['#ffffff', '#bfe3ff', '#7fc4e8'], 220);
        if (this.onSplash) this.onSplash(p.x, this.waterY);
      }
    }

    // --- solve sticks + ropes ---
    for (let iter = 0; iter < 6; iter++) {
      for (const s of this.sticks) {
        if (s.dead) continue;
        const dx = s.b.x - s.a.x;
        const dy = s.b.y - s.a.y;
        const d = Math.hypot(dx, dy) || 0.0001;
        const diff = (d - s.rest) / d;
        const im = s.a.invMass + s.b.invMass;
        if (!im) continue;
        const k = diff * s.stiffness / im;
        s.a.x += dx * k * s.a.invMass;
        s.a.y += dy * k * s.a.invMass;
        s.b.x -= dx * k * s.b.invMass;
        s.b.y -= dy * k * s.b.invMass;
      }
      for (const r of this.ropes) {
        if (r.dead) continue;
        const dx = r.b.x - r.a.x;
        const dy = r.b.y - r.a.y;
        const d = Math.hypot(dx, dy) || 0.0001;
        if (d <= r.maxLen) continue;
        const diff = (d - r.maxLen) / d;
        const im = r.a.invMass + r.b.invMass;
        if (!im) continue;
        const k = diff / im;
        r.a.x += dx * k * r.a.invMass;
        r.a.y += dy * k * r.a.invMass;
        r.b.x -= dx * k * r.b.invMass;
        r.b.y -= dy * k * r.b.invMass;
      }
    }

    // --- snap overloaded sticks ---
    for (const s of this.sticks) {
      if (s.dead) continue;
      if (s.strain() > s.breakAt) {
        s.dead = true;
        const mx = (s.a.x + s.b.x) / 2;
        const my = (s.a.y + s.b.y) / 2;
        this.burst(mx, my, 5, ['#c9a06a', '#8a6b42', '#e8d5a8'], 120);
        if (this.onBreak) this.onBreak(s, false);
      }
    }

    // --- round colliders (test balls, wheel rims) rest on sticks ---
    // A ball never collides with a stick it is an endpoint of, and never
    // with a stick jointed to its own assembly: a wheel rim point is
    // bolted to the hub, so the chassis beam through the hub must not
    // shove the rim every step — that braked carts to a crawl. A ball
    // with no sticks of its own (the test ball) still collides with
    // everything, so decks and bridges keep working.
    const linked = new Map();
    for (const s of this.sticks) {
      if (s.dead) continue;
      if (!linked.has(s.a)) linked.set(s.a, new Set());
      if (!linked.has(s.b)) linked.set(s.b, new Set());
      linked.get(s.a).add(s.b);
      linked.get(s.b).add(s.a);
    }
    for (const b of this.balls) {
      if (b.dead) continue;
      const mates = linked.get(b);
      for (const s of this.sticks) {
        if (s.dead) continue;
        if (s.a === b || s.b === b) continue;
        if (mates && (mates.has(s.a) || mates.has(s.b))) continue;
        const ax = s.a.x, ay = s.a.y, bx = s.b.x, by = s.b.y;
        const abx = bx - ax, aby = by - ay;
        const len2 = abx * abx + aby * aby || 0.0001;
        let t = ((b.x - ax) * abx + (b.y - ay) * aby) / len2;
        t = Math.max(0, Math.min(1, t));
        const cx = ax + abx * t, cy = ay + aby * t;
        const dx = b.x - cx, dy = b.y - cy;
        const d = Math.hypot(dx, dy);
        if (d < b.radius && d > 0.001) {
          const push = (b.radius - d) / d;
          b.x += dx * push;
          b.y += dy * push;
        }
        // d == 0 means the ball sits exactly on the stick (e.g. a wheel
        // rim point on its own chassis beam): there is no defined push
        // direction, so leave it — it slides off the line next step and
        // the normal push resumes. Shoving it up by radius here pumped
        // energy into the wheel and launched carts.
      }
    }

    // --- terrain: rest on the ground, never sink through it ---
    // Round colliders (balls, wheel rims) rest on their rim, not their centre.
    for (const p of this.points) {
      if (p.dead) continue;
      const gy = this.groundY(p.x);
      const floor = gy - (p.collide ? p.radius : 0);
      if (p.y > floor) {
        p.y = floor;
        const vx = (p.x - p.px) * 0.5;
        p.px = p.x - vx;
        p.py = p.y;
      }
      if (p.y > this.h + 60) p.dead = true;
      if (p.y < -200) p.dead = true; // a free balloon that flew off the sky
    }

    // Constraints whose endpoints died go with them (e.g. a popped balloon
    // leaves no rope behind).
    for (const s of this.sticks) {
      if (s.a.dead || s.b.dead) s.dead = true;
    }
    for (const r of this.ropes) {
      if (r.a.dead || r.b.dead) r.dead = true;
    }

    // --- bombs ---
    for (const bomb of this.bombs) {
      if (bomb.point.dead) continue;
      bomb.fuse -= dt;
      if (bomb.fuse <= 0) this.explode(bomb);
    }
    this.bombs = this.bombs.filter((b) => !b.point.dead);

    // --- particles ---
    for (const pt of this.particles) {
      pt.age += dt;
      pt.vy += GRAVITY * 0.4 * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
    }
    this.particles = this.particles.filter((pt) => pt.age < pt.life);

    // Drop dead constraints so the arrays stay short.
    if (this.sticks.some((s) => s.dead)) {
      this.sticks = this.sticks.filter((s) => !s.dead);
    }
  }
}
