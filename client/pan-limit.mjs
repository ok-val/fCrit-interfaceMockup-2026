// How far the Insight Canvas's grid can be panned: never so far that one of its edges comes in
// past the same edge of the canvas, so the grid never ends in open view.
//
// pan:   the grid's current translate, { x, y }
// delta: how far the pointer moved since the last step, { x, y } ({ 0, 0 } for a resize)
// frame: { grid: { width, height }, canvas: { width, height },
//          rest: { x, y } } — where the grid's corner sits on the canvas before any panning
//
// The pan moves by the pointer's step and is then held in bounds. Working in steps, not from
// where the drag began, means a drag pushed past the edge moves the grid back as soon as it turns.
export function panBy(pan, delta, { grid, canvas, rest }) {
  return {
    x: held(pan.x + delta.x, grid.width, canvas.width, rest.x),
    y: held(pan.y + delta.y, grid.height, canvas.height, rest.y),
  };
}

function held(pan, gridSize, canvasSize, rest) {
  const least = canvasSize - gridSize - rest; // far edge at the canvas's far edge
  const most = -rest; // near edge at the canvas's near edge
  if (least > most) return (canvasSize - gridSize) / 2 - rest; // canvas bigger than the grid: centre it
  return Math.min(most, Math.max(least, pan));
}
