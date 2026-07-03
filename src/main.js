import './style.css';
import { config } from './config.js';
import { Engine } from './engine.js';
import { Renderer } from './render.js';
import { attachInput } from './input.js';
import { attachUI, attachHUD } from './ui.js';

const canvas = document.getElementById('sim');
const engine = new Engine();
const renderer = new Renderer(canvas);

function resize() {
  renderer.resize();
  engine.setBounds(renderer.width, renderer.height);
}
window.addEventListener('resize', resize);
resize();
engine.reset();

attachInput(canvas, engine);
attachUI(engine);
const hudTick = attachHUD();

// Fixed-timestep accumulator: physics always steps at config.dt regardless of
// display refresh rate; rendering interpolates between the last two states.
let last = performance.now();
let acc = 0;

function frame(now) {
  // cap the delta so a background tab doesn't trigger a catch-up spiral
  acc += Math.min((now - last) / 1000, 0.1);
  last = now;

  const dt = config.dt;
  while (acc >= dt) {
    engine.step(dt);
    acc -= dt;
  }

  renderer.draw(engine, acc / dt);
  hudTick();
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
