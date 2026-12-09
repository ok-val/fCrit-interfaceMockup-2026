// The expanded Thread's place: one shared place on the screen, not on the Insight Canvas, so it
// stays put while the canvas pans behind it. It starts at the right edge, from below the
// corner's buttons to just above the Timeline (style.css), and the tray slides to the space it leaves. It can be dragged by its title bar, and the next
// Thread to be expanded appears where it was left. What is in it is conversation.js's.

const DRAG_FROM = 4; // px the pointer moves before a press is a drag
const KEEP_IN = 60; // px of the title bar's width that stays on the stage
const ROOM = 200; // px kept between its top and the bottom of the stage

const clamp = (n, low, high) => Math.min(Math.max(n, low), high);

/**
 * @param {object} page
 * @param {HTMLElement} page.panel  hidden while no Thread is expanded
 * @param {HTMLElement} page.bar  its title bar: the handle it is dragged by
 * @param {HTMLElement} page.title  in the bar
 * @param {HTMLElement} page.stage  the part of the page it is placed in and dragged over
 * @param {HTMLElement} page.rail  at the stage's left edge: the tray keeps clear of it too
 */
export function createThreadPanel({ panel, bar, title, stage, rail }) {
    let slot = null; // { left, top } in the stage once dragged; null is the right edge
    let press = null;
    const belowCorner = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--below-corner')); // px: it stays clear of the corner's buttons

    function place() {
        if (!slot) {
            Object.assign(panel.style, { left: '', top: '', right: '' });
            return;
        }
        slot = {
            left: clamp(slot.left, KEEP_IN - panel.offsetWidth, stage.clientWidth - KEEP_IN),
            top: clamp(slot.top, belowCorner, Math.max(belowCorner, stage.clientHeight - ROOM)),
        };
        Object.assign(panel.style, { left: `${slot.left}px`, top: `${slot.top}px`, right: 'auto' });
    }

    // The tray sits in the wider of the two spaces beside the expanded Thread (style.css).
    function leaveRoom() {
        const railEdge = rail.offsetLeft + rail.offsetWidth;
        const free = { left: railEdge, right: 0 };
        if (!panel.hidden) {
            const panelEdge = Math.max(railEdge, panel.offsetLeft + panel.offsetWidth);
            if (panel.offsetLeft - railEdge >= stage.clientWidth - panelEdge) free.right = stage.clientWidth - panel.offsetLeft;
            else free.left = panelEdge;
        }
        stage.style.setProperty('--free-left', `${free.left}px`);
        stage.style.setProperty('--free-right', `${free.right}px`);
    }

    bar.addEventListener('pointerdown', (e) => {
        if (e.button !== 0 || e.target.closest('button')) return;
        press = { x: e.clientX, y: e.clientY, left: panel.offsetLeft, top: panel.offsetTop, moved: false };
        bar.setPointerCapture(e.pointerId);
    });

    bar.addEventListener('pointermove', (e) => {
        if (!press) return;
        if (!press.moved && Math.hypot(e.clientX - press.x, e.clientY - press.y) < DRAG_FROM) return;
        press.moved = true;
        slot = { left: press.left + e.clientX - press.x, top: press.top + e.clientY - press.y };
        place();
        leaveRoom();
    });

    const release = () => (press = null);
    bar.addEventListener('pointerup', release);
    bar.addEventListener('pointercancel', release);

    new ResizeObserver(() => {
        if (!panel.hidden) place();
        leaveRoom();
    }).observe(stage);

    return {
        /** Show the expanded Thread's place, where it was left. */
        open(text) {
            title.textContent = text;
            panel.hidden = false;
            place();
            leaveRoom();
        },

        close() {
            press = null;
            panel.hidden = true;
            leaveRoom();
        },
    };
}
