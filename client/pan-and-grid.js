import { panBy } from './pan-limit.mjs';

const drawGrid = function () {
    // 1. Get the canvas element and its 2D context
    const canvas = document.querySelector('.world canvas');
    const ctx = canvas.getContext('2d');

    const width = canvas.width;
    const height = canvas.height;
    const cellSize = 32;

    // 2. Set line styles
    ctx.strokeStyle = 'lightgray';
    ctx.lineWidth = 0.5;

    // 3. Clear the canvas before drawing (optional I think)
    // ctx.clearRect(0, 0, width, height);

    // 4. Begin the batch drawing path
    ctx.beginPath();

    // 5. Create vertical lines
    for (let x = 0; x <= width; x += cellSize) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
    }

    // 6. Create horizontal lines
    for (let y = 0; y <= height; y += cellSize) {
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
    }

    // 7. Paint all lines to the canvas at once
    ctx.stroke();
}();


window.addEventListener('contextmenu', (e) => {
    e.preventDefault();
});

window.addEventListener('mouseup', (event) => {
    if (/Edg\//.test(navigator.userAgent)) {
        event.preventDefault();
    }
});

// Pan handler: the grid moves with the pointer, but never so far that it ends in open view
// (pan-limit.mjs). The limit is the viewport's own edges, so the grid runs on under the rail
// and the expanded Thread.

const makeInsightWindowPannable = function () {
    const viewport = document.querySelector('.viewport');
    const world = document.querySelector('.world');
    let pan = { x: 0, y: 0 };
    let lastX, lastY;

    // Where the grid rests before panning follows the viewport's width, so it is read each time.
    const frame = () => ({
        grid: { width: world.offsetWidth, height: world.offsetHeight },
        viewport: { width: viewport.clientWidth, height: viewport.clientHeight },
        restingOffset: { x: world.offsetLeft, y: world.offsetTop },
    });

    const moveBy = (dx, dy) => {
        pan = panBy(pan, { x: dx, y: dy }, frame());
        world.style.transform = `translate(${pan.x}px, ${pan.y}px)`;
    };

    viewport.addEventListener('pointerdown', (e) => {
        if (viewport.classList.contains('armed')) return;
        viewport.setPointerCapture(e.pointerId);
        viewport.classList.add('panning');
        lastX = e.clientX;
        lastY = e.clientY;
    });

    viewport.addEventListener('pointermove', (e) => {
        if (!viewport.hasPointerCapture(e.pointerId)) return;
        moveBy(e.clientX - lastX, e.clientY - lastY);
        lastX = e.clientX;
        lastY = e.clientY;
    });

    // A resized window, or the Timeline opening or folding, can open a gap at an edge: close it.
    new ResizeObserver(() => moveBy(0, 0)).observe(viewport);

    viewport.addEventListener('pointerup', (e) => {
        if (!viewport.hasPointerCapture(e.pointerId)) return;
        viewport.releasePointerCapture(e.pointerId);
        viewport.classList.remove('panning');
    });
}();


// Marking the Artefact, composing, sending and keeping Insights: conversation.js


// DEBUGGING TOOL:
// window.addEventListener('click', (e) => {
//     // console.log(document.elementFromPoint(e.clientX, e.clientY));
//     // console.log(e.clientX, e.clientY);
// })

