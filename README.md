# Particle Sandbox

A browser particle toy with hand-written physics. No framework, no physics library — the only dependency is Vite for the dev server. Attract and repel thousands of glowing particles with your mouse or finger; tune gravity, bounciness, and trails live with sliders.

**Live demo:** https://sofiahirschmann.github.io/particle-sandbox/

<!-- TODO: record a GIF of the sim and embed it here -->

## How it works

**Verlet integration.** Each particle stores its current and previous position; velocity is implicit in the difference. This makes collision response nearly free — push overlapping particles apart positionally, and the velocity change falls out of the position history. It's also unconditionally stable at the forces this sim uses, unlike explicit Euler.

**Fixed timestep.** Physics steps at a constant 120 Hz using an accumulator, regardless of display refresh rate — the sim behaves identically on a 60 Hz laptop and a 144 Hz monitor. Rendering runs per animation frame and interpolates between the last two physics states, so motion stays smooth even when the physics and render rates don't line up.

**Spatial hash grid.** Particle–particle collisions would be O(n²) checked naively (200M pairs at 20k particles). Instead, particles are binned each step into a uniform grid with cells one particle-diameter wide, stored as two flat `Int32Array`s (cell heads + linked-list next pointers). Each cell is checked only against itself and its four forward neighbors, so every candidate pair is visited exactly once. Rebuilding the grid allocates nothing.

**Zero allocation in the hot loop.** The particle pool is a structure-of-arrays of `Float32Array`s allocated once at maximum size; the particle-count slider just changes how much of it is active. Rendering counting-sorts particles into 24 speed-based color buckets using preallocated typed arrays, then draws each bucket in one batch — glow mode stamps pre-rendered radial-gradient sprites with additive compositing instead of computing gradients per particle.

## Performance

Engine benchmark (headless, M-series MacBook): **20,000 particles with collisions cost ~3.5 ms of physics per 60 fps frame** (~1.7 ms per 120 Hz step). In the browser, rendering is the bottleneck; the default scene runs 4,000 particles with glow and trails.

<!-- TODO: record the max in-browser particle count that holds 60fps on your machine and state it here -->

## Run it

```sh
npm install
npm run dev
```

## Controls

- **Click / touch and drag** — attract particles (or repel, via the mode toggle)
- **Sliders** — particle count, gravity, mouse force, bounciness, trail fade
- **Color schemes** — aurora, pink, ember, or mono; speed still maps to brightness within each
- **Toggles** — particle collisions on/off, glow vs. minimal dots
