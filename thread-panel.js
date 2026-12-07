// The expanded Thread's place: one shared place on the screen, not on the Insight Canvas, so it
// stays put while the canvas pans behind it. It starts at the right edge, from below the top
// controls to just above the Timeline (style.css). It can be dragged by its title bar, and the next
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
 * @param {HTMLElement} page.controls  the top controls, which it starts below
 */
export function createThreadPanel({ panel, bar, title, stage, controls }) {
    let slot = null; // { left, top } in the stage once dragged; null is the right edge
    let press = null;

    function place() {
        if (!slot) {
            Object.assign(panel.style, { left: '', top: '', right: '' });
            return;
        }
        slot = {
            left: clamp(slot.left, KEEP_IN - panel.offsetWidth, stage.clientWidth - KEEP_IN),
            top: clamp(slot.top, 0, Math.max(0, stage.clientHeight - ROOM)),
        };
        Object.assign(panel.style, { left: `${slot.left}px`, top: `${slot.top}px`, right: 'auto' });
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
    });

    const release = () => (press = null);
    bar.addEventListener('pointerup', release);
    bar.addEventListener('pointercancel', release);

    // Where "below the top controls" is, as they grow and shrink.
    new ResizeObserver(() => {
        stage.style.setProperty('--below-controls', `${controls.offsetTop + controls.offsetHeight + 8}px`);
    }).observe(controls);
    new ResizeObserver(() => !panel.hidden && place()).observe(stage);

    return {
        /** Show the expanded Thread's place, where it was left. */
        open(text) {
            title.textContent = text;
            panel.hidden = false;
            place();
        },

        close() {
            press = null;
            panel.hidden = true;
        },
    };
}
