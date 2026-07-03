// Pointer Events cover mouse, touch, and pen in one code path.
// Writes into engine.pointer; the engine reads it during integration.
export function attachInput(canvas, engine) {
  const pointer = engine.pointer;

  const update = (e) => {
    pointer.x = e.clientX;
    pointer.y = e.clientY;
  };

  canvas.addEventListener('pointerdown', (e) => {
    canvas.setPointerCapture(e.pointerId);
    update(e);
    pointer.active = true;
  });

  canvas.addEventListener('pointermove', (e) => {
    update(e);
    // hover (mouse with no button) doesn't apply force; drag/touch does
    if (e.pointerType === 'mouse' && e.buttons === 0) pointer.active = false;
  });

  const end = () => {
    pointer.active = false;
  };
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('pointerleave', end);

  // touch-action: none in CSS does the real work; this stops any stragglers
  canvas.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });
}
