import assert from "node:assert/strict";
import { test } from "node:test";
import { panBy } from "./pan-limit.mjs";

// A 3000 × 3000 grid on a 1200 × 800 viewport. Before any panning the grid's corner sits at
// (-900, -1100) on the viewport: centred across, its top 400 px above the viewport's middle line.
const GRID = { width: 3000, height: 3000 };
const VIEWPORT = { width: 1200, height: 800 };
const RESTING_OFFSET = { x: -900, y: -1100 };
const frame = { grid: GRID, viewport: VIEWPORT, restingOffset: RESTING_OFFSET };
const at = (x, y) => ({ x, y });

test("in the middle of the grid, a drag moves it by exactly the pointer's distance", () => {
  assert.deepEqual(panBy(at(0, 0), at(37, -52), frame), at(37, -52));
  assert.deepEqual(panBy(at(100, 200), at(-300, 150), frame), at(-200, 350));
});

test("dragging right stops with the grid's left edge at the viewport's left edge", () => {
  assert.deepEqual(panBy(at(0, 0), at(5000, 0), frame), at(900, 0));
});

test("dragging left stops with the grid's right edge at the viewport's right edge", () => {
  // The grid's right edge, at -900 + 3000 = 2100, can come in to 1200.
  assert.deepEqual(panBy(at(0, 0), at(-5000, 0), frame), at(-900, 0));
});

test("dragging down stops with the grid's top edge at the viewport's top edge", () => {
  assert.deepEqual(panBy(at(0, 0), at(0, 5000), frame), at(0, 1100));
});

test("dragging up stops with the grid's bottom edge at the viewport's bottom edge", () => {
  // The grid's bottom edge, at -1100 + 3000 = 1900, can come up to 800.
  assert.deepEqual(panBy(at(0, 0), at(0, -5000), frame), at(0, -1100));
});

test("dragging back from the edge moves the grid at once, however far the drag went past it", () => {
  let pan = at(0, 0);
  pan = panBy(pan, at(4000, 4000), frame); // far past the top-left corner
  pan = panBy(pan, at(-10, -10), frame);
  assert.deepEqual(pan, at(890, 1090));
});

test("a resize with no drag pulls the grid back so no gap opens", () => {
  // Panned to the right edge on a 1200-wide viewport, then the viewport grows to 1600 wide.
  // The grid's resting offset moves too, as it is centred across the viewport: 800 - 1500 = -700. Left as
  // it was, its right edge would sit at 1400, short of the viewport's 1600.
  const panned = panBy(at(0, 0), at(-5000, 0), frame);
  const wider = { grid: GRID, viewport: { width: 1600, height: 800 }, restingOffset: { x: -700, y: -1100 } };
  assert.deepEqual(panBy(panned, at(0, 0), wider), at(-700, 0));
});

test("a viewport bigger than the grid centres the grid on that side", () => {
  const huge = { grid: GRID, viewport: { width: 1200, height: 3400 }, restingOffset: { x: -900, y: -1100 } };
  // Centred: the grid's top at 200, so the pan is 200 - (-1100) = 1300, whatever the drag.
  assert.deepEqual(panBy(at(0, 0), at(0, 0), huge), at(0, 1300));
  assert.deepEqual(panBy(at(0, 1300), at(0, -500), huge), at(0, 1300));
});
