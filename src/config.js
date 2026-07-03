// Every tunable in one place. UI sliders and the engine both read this object,
// so changes apply live without restarting the sim.
export const config = {
  // simulation
  maxParticles: 20000, // pool size, allocated once
  particleCount: 4000, // active count (slider)
  gravity: 300, // px/s^2, positive = down
  drag: 0.9995, // per-step velocity retention (Verlet damping)
  restitution: 0.7, // wall bounce energy retention
  particleRadius: 2, // px, physics + draw radius

  // mouse / touch
  mouseForce: 1500, // attraction strength at cursor
  mouseRadius: 220, // px falloff radius
  attract: true, // false = repel

  // collisions
  collisions: true,
  collisionIterations: 2, // position-solve passes per step

  // rendering
  glow: true, // additive glow vs plain dots
  trailFade: 0.25, // alpha of the fade rect per frame (1 = no trails)
  palette: 'aurora', // color scheme, see PALETTES in render.js

  // fixed timestep
  dt: 1 / 120,
};

export const defaults = { ...config };

export function resetConfig() {
  Object.assign(config, defaults);
}
