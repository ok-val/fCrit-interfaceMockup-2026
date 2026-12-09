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

// Pan handler

const makeInsightWindowPannable = function () {
    const viewport = document.querySelector('.viewport');
    const world = document.querySelector('.world');
    let panX = 0;
    let panY = 0;
    let startX, startY;

    viewport.addEventListener('pointerdown', (e) => {
        if (viewport.classList.contains('armed')) return;
        viewport.setPointerCapture(e.pointerId);
        viewport.classList.add('panning');
        startX = e.clientX - panX;
        startY = e.clientY - panY;
    });

    viewport.addEventListener('pointermove', (e) => {
        if (!viewport.hasPointerCapture(e.pointerId)) return;
        panX = e.clientX - startX;
        panY = e.clientY - startY;
        world.style.transform = `translate(${panX}px, ${panY}px)`;
    });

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

