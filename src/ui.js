import { config, resetConfig } from './config.js';

// Binds the controls panel to the config object. Sliders write straight into
// config; the engine and renderer pick changes up on their next pass.
export function attachUI(engine) {
  const sliders = [
    { key: 'particleCount', fmt: (v) => String(v) },
    { key: 'gravity', fmt: (v) => String(v) },
    { key: 'mouseForce', fmt: (v) => String(v) },
    { key: 'restitution', fmt: (v) => v.toFixed(2) },
    { key: 'trailFade', fmt: (v) => v.toFixed(2) },
  ];

  const bindings = [];
  for (const { key, fmt } of sliders) {
    const input = document.getElementById(`in-${key}`);
    const out = document.getElementById(`out-${key}`);
    const sync = () => {
      input.value = config[key];
      out.textContent = fmt(config[key]);
    };
    sync();
    input.addEventListener('input', () => {
      config[key] = Number(input.value);
      out.textContent = fmt(config[key]);
    });
    bindings.push(sync);
  }

  const collisions = document.getElementById('in-collisions');
  const glow = document.getElementById('in-glow');
  const syncChecks = () => {
    collisions.checked = config.collisions;
    glow.checked = config.glow;
  };
  syncChecks();
  collisions.addEventListener('change', () => (config.collisions = collisions.checked));
  glow.addEventListener('change', () => (config.glow = glow.checked));
  bindings.push(syncChecks);

  const attractBtn = document.getElementById('mode-attract');
  const repelBtn = document.getElementById('mode-repel');
  const syncMode = () => {
    attractBtn.classList.toggle('active', config.attract);
    repelBtn.classList.toggle('active', !config.attract);
  };
  syncMode();
  attractBtn.addEventListener('click', () => {
    config.attract = true;
    syncMode();
  });
  repelBtn.addEventListener('click', () => {
    config.attract = false;
    syncMode();
  });
  bindings.push(syncMode);

  const swatches = document.querySelectorAll('.swatch');
  const syncPalette = () => {
    for (const s of swatches) s.classList.toggle('active', s.dataset.palette === config.palette);
  };
  syncPalette();
  for (const s of swatches) {
    s.addEventListener('click', () => {
      config.palette = s.dataset.palette;
      syncPalette();
    });
  }
  bindings.push(syncPalette);

  document.getElementById('reset').addEventListener('click', () => {
    resetConfig();
    for (const sync of bindings) sync();
    engine.reset();
  });

  const panel = document.getElementById('panel');
  const toggle = document.getElementById('panel-toggle');
  // start collapsed on small screens so the canvas owns the viewport
  if (window.innerWidth < 640) panel.classList.add('collapsed');
  toggle.setAttribute('aria-expanded', String(!panel.classList.contains('collapsed')));
  toggle.addEventListener('click', () => {
    const collapsed = panel.classList.toggle('collapsed');
    toggle.setAttribute('aria-expanded', String(!collapsed));
  });
}

// HUD: fps + active particle count, updated a few times a second.
export function attachHUD() {
  const fpsEl = document.getElementById('fps');
  const countEl = document.getElementById('count');
  let frames = 0;
  let last = performance.now();
  return function tick() {
    frames++;
    const now = performance.now();
    if (now - last >= 500) {
      fpsEl.textContent = `${Math.round((frames * 1000) / (now - last))} fps`;
      countEl.textContent = `${config.particleCount} particles`;
      frames = 0;
      last = now;
    }
  };
}
