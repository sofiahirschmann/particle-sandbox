import { config } from './config.js';
import { SpatialGrid } from './grid.js';

// The simulation. No DOM, no rendering — just typed arrays and math.
// Structure-of-arrays particle pool, allocated once at max size; the active
// count is just a slice length. Verlet integration: velocity is implicit in
// (x - px), which makes positional collision solving stable.
export class Engine {
  constructor() {
    const n = config.maxParticles;
    this.x = new Float32Array(n);
    this.y = new Float32Array(n);
    this.px = new Float32Array(n); // position one step ago
    this.py = new Float32Array(n);
    this.grid = new SpatialGrid(n);
    this.width = 1;
    this.height = 1;
    // pointer state, written by input.js
    this.pointer = { x: 0, y: 0, active: false };
    // pre-bound so forEachPair doesn't allocate a closure every step
    this.solvePairBound = this.solvePair.bind(this);
  }

  setBounds(width, height) {
    this.width = width;
    this.height = height;
  }

  // Scatter particles across the world with a slight initial swirl so the
  // scene is alive on first paint.
  reset() {
    const { x, y, px, py, width, height } = this;
    const cx = width / 2;
    const cy = height / 2;
    for (let i = 0; i < config.maxParticles; i++) {
      const angle = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()) * Math.min(width, height) * 0.42;
      x[i] = cx + Math.cos(angle) * r;
      y[i] = cy + Math.sin(angle) * r;
      // tangential offset -> initial orbital velocity
      const speed = (0.5 + Math.random()) * 1.2;
      px[i] = x[i] + Math.sin(angle) * speed;
      py[i] = y[i] - Math.cos(angle) * speed;
    }
  }

  step(dt) {
    this.integrate(dt);
    if (config.collisions) {
      for (let k = 0; k < config.collisionIterations; k++) this.solveCollisions();
    }
    this.walls();
  }

  integrate(dt) {
    const { x, y, px, py, pointer } = this;
    const n = config.particleCount;
    const g = config.gravity * dt * dt;
    const drag = config.drag;
    const mouseOn = pointer.active;
    const mx = pointer.x;
    const my = pointer.y;
    const mr = config.mouseRadius;
    const mr2 = mr * mr;
    const mSign = config.attract ? 1 : -1;
    const mStrength = config.mouseForce * dt * dt * mSign;

    for (let i = 0; i < n; i++) {
      let ax = 0;
      let ay = g;

      if (mouseOn) {
        const dx = mx - x[i];
        const dy = my - y[i];
        const d2 = dx * dx + dy * dy;
        if (d2 < mr2 && d2 > 1) {
          const d = Math.sqrt(d2);
          // linear falloff from cursor to edge of radius
          const f = (mStrength * (1 - d / mr)) / d;
          ax += dx * f;
          ay += dy * f;
        }
      }

      const nx = x[i] + (x[i] - px[i]) * drag + ax;
      const ny = y[i] + (y[i] - py[i]) * drag + ay;
      px[i] = x[i];
      py[i] = y[i];
      x[i] = nx;
      y[i] = ny;
    }
  }

  solveCollisions() {
    const n = config.particleCount;
    // cell size of one particle diameter: neighbors within collision range
    // are always in the same or an adjacent cell
    this.grid.resize(this.width, this.height, config.particleRadius * 2);
    this.grid.build(this.x, this.y, n);
    this.grid.forEachPair(this.solvePairBound);
  }

  solvePair(i, j) {
    const { x, y } = this;
    const dx = x[j] - x[i];
    const dy = y[j] - y[i];
    const d2 = dx * dx + dy * dy;
    const minDist = config.particleRadius * 2;
    if (d2 >= minDist * minDist || d2 === 0) return;
    const d = Math.sqrt(d2);
    // push each particle half the overlap apart; Verlet turns the position
    // change into a velocity response automatically
    const push = ((minDist - d) / d) * 0.5;
    const ox = dx * push;
    const oy = dy * push;
    x[i] -= ox;
    y[i] -= oy;
    x[j] += ox;
    y[j] += oy;
  }

  walls() {
    const { x, y, px, py, width, height } = this;
    const n = config.particleCount;
    const r = config.particleRadius;
    const rest = config.restitution;
    const xMax = width - r;
    const yMax = height - r;

    for (let i = 0; i < n; i++) {
      // clamp position and reflect the implicit velocity by moving the
      // previous position to the other side, scaled by restitution
      if (x[i] < r) {
        const vx = x[i] - px[i];
        x[i] = r;
        px[i] = x[i] + vx * rest;
      } else if (x[i] > xMax) {
        const vx = x[i] - px[i];
        x[i] = xMax;
        px[i] = x[i] + vx * rest;
      }
      if (y[i] < r) {
        const vy = y[i] - py[i];
        y[i] = r;
        py[i] = y[i] + vy * rest;
      } else if (y[i] > yMax) {
        const vy = y[i] - py[i];
        y[i] = yMax;
        py[i] = y[i] + vy * rest;
      }
    }
  }
}
