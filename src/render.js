import { config } from './config.js';

const BUCKETS = 24; // speed -> color quantization levels
const BG = { r: 10, g: 10, b: 18 }; // #0a0a12

// Each palette lerps [slow, fast] in HSL; fast always trends bright/hot.
export const PALETTES = {
  aurora: { hue: [225, 160], sat: [100, 60], light: [55, 95] },
  pink: { hue: [330, 300], sat: [100, 55], light: [55, 92] },
  ember: { hue: [5, 55], sat: [100, 75], light: [50, 92] },
  mono: { hue: [0, 0], sat: [0, 0], light: [45, 100] },
};

// Draws engine state to a 2D canvas. Particles are counting-sorted into
// speed-based color buckets each frame (typed arrays, no allocation) so the
// canvas state changes only BUCKETS times per frame instead of once per
// particle. Glow mode stamps pre-rendered gradient sprites with additive
// compositing; minimal mode batches plain arcs.
export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.width = 0;
    this.height = 0;
    this.dpr = 1;

    this.bucketOf = new Uint8Array(config.maxParticles);
    this.counts = new Uint32Array(BUCKETS);
    this.offsets = new Uint32Array(BUCKETS);
    this.sorted = new Uint32Array(config.maxParticles);

    this.colors = new Array(BUCKETS);
    this.sprites = new Array(BUCKETS);
    this.spriteRadius = 0;
    this.paletteName = '';
    this.buildPalette();
  }

  // slow -> fast maps across the active palette's HSL ramp
  buildPalette() {
    this.paletteName = config.palette;
    const p = PALETTES[config.palette] ?? PALETTES.aurora;
    for (let b = 0; b < BUCKETS; b++) {
      const t = b / (BUCKETS - 1);
      const hue = p.hue[0] + (p.hue[1] - p.hue[0]) * t;
      const sat = p.sat[0] + (p.sat[1] - p.sat[0]) * t;
      const light = p.light[0] + (p.light[1] - p.light[0]) * t;
      this.colors[b] = `hsl(${hue} ${sat}% ${light}%)`;
    }
  }

  // Pre-render one radial-gradient sprite per color bucket. drawImage of a
  // small sprite is far cheaper than a per-particle radial gradient.
  buildSprites() {
    const r = config.particleRadius;
    const glowR = Math.max(r * 4, 6);
    this.spriteRadius = r;
    for (let b = 0; b < BUCKETS; b++) {
      const size = Math.ceil(glowR * 2 * this.dpr);
      const c = document.createElement('canvas');
      c.width = size;
      c.height = size;
      const g = c.getContext('2d');
      const half = size / 2;
      const grad = g.createRadialGradient(half, half, 0, half, half, half);
      const core = this.colors[b];
      grad.addColorStop(0, '#ffffff');
      grad.addColorStop(0.25, core);
      grad.addColorStop(1, 'transparent');
      g.fillStyle = grad;
      g.fillRect(0, 0, size, size);
      this.sprites[b] = c;
    }
  }

  resize() {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = Math.round(this.width * this.dpr);
    this.canvas.height = Math.round(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    // full clear after resize so no stretched ghost frame survives
    this.ctx.fillStyle = `rgb(${BG.r} ${BG.g} ${BG.b})`;
    this.ctx.fillRect(0, 0, this.width, this.height);
    this.buildSprites();
  }

  draw(engine, alpha) {
    const ctx = this.ctx;
    const n = config.particleCount;
    const { x, y, px, py } = engine;

    if (this.paletteName !== config.palette) {
      this.buildPalette();
      this.buildSprites();
    } else if (this.spriteRadius !== config.particleRadius) {
      this.buildSprites();
    }

    // trail fade: translucent background rect instead of a full clear
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = `rgba(${BG.r}, ${BG.g}, ${BG.b}, ${config.trailFade})`;
    ctx.fillRect(0, 0, this.width, this.height);

    // counting sort into speed buckets
    const { bucketOf, counts, offsets, sorted } = this;
    counts.fill(0);
    // speed is px/step at dt=1/120; ~6 px/step is already "fast"
    const speedScale = (BUCKETS - 1) / 6;
    for (let i = 0; i < n; i++) {
      const vx = x[i] - px[i];
      const vy = y[i] - py[i];
      let b = (Math.sqrt(vx * vx + vy * vy) * speedScale) | 0;
      if (b >= BUCKETS) b = BUCKETS - 1;
      bucketOf[i] = b;
      counts[b]++;
    }
    let acc = 0;
    for (let b = 0; b < BUCKETS; b++) {
      offsets[b] = acc;
      acc += counts[b];
    }
    for (let i = 0; i < n; i++) sorted[offsets[bucketOf[i]]++] = i;

    const r = config.particleRadius;
    let start = 0;
    if (config.glow) {
      ctx.globalCompositeOperation = 'lighter';
      const glowR = Math.max(r * 4, 6);
      for (let b = 0; b < BUCKETS; b++) {
        const end = offsets[b]; // offsets[b] is now the end of bucket b
        const sprite = this.sprites[b];
        for (let k = start; k < end; k++) {
          const i = sorted[k];
          const ix = px[i] + (x[i] - px[i]) * alpha;
          const iy = py[i] + (y[i] - py[i]) * alpha;
          ctx.drawImage(sprite, ix - glowR, iy - glowR, glowR * 2, glowR * 2);
        }
        start = end;
      }
    } else {
      const TAU = Math.PI * 2;
      for (let b = 0; b < BUCKETS; b++) {
        const end = offsets[b];
        if (end > start) {
          ctx.fillStyle = this.colors[b];
          ctx.beginPath();
          for (let k = start; k < end; k++) {
            const i = sorted[k];
            const ix = px[i] + (x[i] - px[i]) * alpha;
            const iy = py[i] + (y[i] - py[i]) * alpha;
            ctx.moveTo(ix + r, iy);
            ctx.arc(ix, iy, r, 0, TAU);
          }
          ctx.fill();
        }
        start = end;
      }
    }
  }
}
