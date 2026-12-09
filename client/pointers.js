// Pointers: plain curved lines from words (an Insight or a turn) to the rims of the circles they
// are about. They are drawn over the whole page, since they run from the expanded Thread to the
// Insight Canvas, and only while something is hovered (conversation.js).

const SVG = 'http://www.w3.org/2000/svg';
const BEND = 0.5; // radians round the rim from the nearest point, so a Pointer always curves

const layer = document.createElementNS(SVG, 'svg');
layer.id = 'pointers';
layer.setAttribute('aria-hidden', 'true');
document.body.appendChild(layer);

const clamp = (n, low, high) => Math.min(Math.max(n, low), high);

// Where a Pointer leaves the words: the side facing the circle. An Insight can wrap over lines, so
// that is the end of its last line or the start of its first. Words scrolled partly out of view
// are left from the part that shows.
function leave(words, circleX) {
    const lines = [...words.getClientRects()];
    if (!lines.length) return null;
    const whole = words.getBoundingClientRect();
    const toRight = circleX >= (whole.left + whole.right) / 2;
    const line = toRight ? lines.at(-1) : lines[0];
    const shown = words.closest('#chat-thread')?.getBoundingClientRect() ?? { top: 0, bottom: window.innerHeight };
    return { x: toRight ? line.right : line.left, y: clamp((line.top + line.bottom) / 2, shown.top, shown.bottom), side: toRight ? 1 : -1 };
}

function pathTo(words, circle, frame) {
    const rect = circle.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const start = leave(words, cx);
    if (!start) return null;
    const angle = Math.atan2(start.y - cy, start.x - cx) + BEND;
    const out = { x: Math.cos(angle), y: Math.sin(angle) };
    // A circle panned out of the canvas gets a Pointer to the canvas's edge.
    const end = {
        x: clamp(cx + (out.x * rect.width) / 2, frame.left, frame.right),
        y: clamp(cy + (out.y * rect.height) / 2, frame.top, frame.bottom),
    };
    const pull = Math.hypot(end.x - start.x, end.y - start.y) * 0.4;
    return `M ${start.x} ${start.y} C ${start.x + pull * start.side} ${start.y}, ${end.x + out.x * pull} ${end.y + out.y * pull}, ${end.x} ${end.y}`;
}

/**
 * Draw one Pointer from the words to each circle, in place of any drawn before.
 * @param {Element} words  an Insight or a turn
 * @param {Element[]} circles  SVG circles, on the rims of which the Pointers end
 * @param {Element} canvas  the part of the page the circles are seen in
 */
export function drawPointers(words, circles, canvas) {
    clearPointers();
    const frame = canvas.getBoundingClientRect();
    for (const circle of circles) {
        const d = pathTo(words, circle, frame);
        if (!d) continue;
        const path = document.createElementNS(SVG, 'path');
        path.setAttribute('d', d);
        layer.appendChild(path);
    }
}

export function clearPointers() {
    layer.replaceChildren();
}
