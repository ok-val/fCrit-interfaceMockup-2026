// How far the Insight Canvas's grid can be panned: never so far that one of its edges comes in
// past the same edge of the viewport (the .viewport element), so the grid never ends in open view.
//
// pan:   the grid's current translate, { x, y }
// delta: how far the pointer moved since the last step, { x, y } ({ 0, 0 } for a resize)
// frame: { grid: { width, height }, viewport: { width, height },
//          restingOffset: { x, y } } — where the grid's corner sits in the viewport before any panning
//
// The pan moves by the pointer's step and is then clamped in bounds. Working in steps, not from
// where the drag began, means a drag pushed past the edge moves the grid back as soon as it turns.
export function panBy(pan, delta, { grid, viewport, restingOffset }) {
  return {
    x: clamp(pan.x + delta.x, grid.width, viewport.width, restingOffset.x),
    y: clamp(pan.y + delta.y, grid.height, viewport.height, restingOffset.y),
  };
}

function clamp(pan, gridSize, viewportSize, restingOffset) {
  const min = viewportSize - gridSize - restingOffset; // far edge at the viewport's far edge
  const max = -restingOffset; // near edge at the viewport's near edge
  if (min > max) return (viewportSize - gridSize) / 2 - restingOffset; // viewport bigger than the grid: centre it
  return Math.min(max, Math.max(min, pan));
}
