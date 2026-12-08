// Thread bubbles: each Thread on the Artefact as a collapsed bubble on the Insight Canvas, listing
// its Insights. A click on a bubble's head expands it. Bubbles can be dragged; one that never was
// stands in a column to the right of the photo. While a Thread is expanded (thread-panel.js) a dashed outline marks where its bubble
// rests. Pointers work from a bubble's Insights as they do from a turn (conversation.js).

const GAP = 16; // px between undragged bubbles, and from the photo
const DRAG_FROM = 4; // px the pointer moves before a press is a drag
const NOT_A_HANDLE = 'button, .insight'; // pressing these never drags the bubble

const clamp = (n, low, high) => Math.min(Math.max(n, low), high);

function make(tag, className, text = '') {
    const el = document.createElement(tag);
    el.className = className;
    el.textContent = text;
    return el;
}

/**
 * @param {object} page
 * @param {HTMLElement} page.container  holds the bubbles: its top-left corner is the photo's
 * @param {HTMLElement} page.canvas  the part of the page a bubble can be dragged over
 * @param {(thread: object) => HTMLElement[]} page.insightsOf  the Insights a Thread lists, rendered
 * @param {() => string} page.noInsights  what a Thread says when it lists none
 * @param {(thread: object) => string[]} page.notesOf  short notes on a Thread ("unsent message")
 * @param {(thread: object) => boolean} page.isShown  a hidden Thread's bubble keeps its place
 * @param {(thread: object) => string} page.titleOf
 * @param {(threadId: string) => void} page.onExpand
 * @param {(threadId: string, place: { x: number, y: number }) => void} page.onMove  a bubble was
 *   dragged; its Thread's `bubble` is already there
 */
export function createBubbles({ container, canvas, insightsOf, noInsights, notesOf, isShown, titleOf, onExpand, onMove }) {
    const bubbles = new Map(); // threadId -> its element
    let threads = [];
    let expandedId = null;
    let photo = { width: 0, scale: 1 }; // width as displayed; scale is displayed px per photo px
    let topmost = 0;

    const raise = (el) => (el.style.zIndex = ++topmost);

    function bubbleFor(thread) {
        let el = bubbles.get(thread.threadId);
        if (!el) {
            el = make('section', 'bubble');
            makeDraggable(el, thread.threadId);
            bubbles.set(thread.threadId, el);
            container.appendChild(el);
        }
        return el;
    }

    // An expanded Thread's bubble is filled as the others are, and shown as an outline (style.css),
    // so the outline is the size of the bubble that will come back.
    function fill(thread) {
        const el = bubbleFor(thread);
        const { threadId } = thread;
        const isExpanded = threadId === expandedId;
        el.classList.toggle('is-expanded', isExpanded);
        el.classList.toggle('is-out', !isShown(thread));
        el.setAttribute('aria-label', titleOf(thread));

        const head = make('div', 'bubble--head');
        const expand = make('button', 'icon-button');
        expand.type = 'button';
        expand.setAttribute('aria-label', 'Expand');
        const icon = make('span', 'material-symbols-outlined', 'open_in_full');
        icon.setAttribute('aria-hidden', 'true');
        expand.append(icon, make('span', 'tooltip--text', 'Expand'));
        expand.disabled = isExpanded;
        expand.addEventListener('click', () => onExpand(threadId));
        head.append(make('span', 'bubble--title', titleOf(thread)), expand);

        const said = isExpanded ? [] : notesOf(thread);
        const notes = said.length ? [make('p', 'bubble--note', said.join(' · '))] : [];

        const items = insightsOf(thread);
        let body;
        if (items.length) {
            body = make('ul', 'bubble--insights');
            body.append(...items);
        } else {
            body = make('p', 'bubble--empty', noInsights());
        }
        el.replaceChildren(head, ...notes, body);
    }

    function place() {
        let y = 0;
        for (const thread of threads) {
            const el = bubbles.get(thread.threadId);
            const at = thread.bubble
                ? { x: thread.bubble.x * photo.scale, y: thread.bubble.y * photo.scale }
                : { x: photo.width + GAP, y };
            el.style.left = `${at.x}px`;
            el.style.top = `${at.y}px`;
            y += el.offsetHeight + GAP; // a dragged bubble leaves its slot empty, so the others stay put
        }
    }

    function makeDraggable(el, threadId) {
        let press = null;

        el.addEventListener('pointerdown', (e) => {
            if (threadId === expandedId) return; // an outline: the canvas is pressed through it
            e.stopPropagation(); // don't pan the Insight Canvas
            raise(el);
            if (e.button !== 0 || e.target.closest(NOT_A_HANDLE)) return;
            press = { x: e.clientX, y: e.clientY, left: el.offsetLeft, top: el.offsetTop, onHead: !!e.target.closest('.bubble--head'), moved: false };
            el.setPointerCapture(e.pointerId);
        });

        el.addEventListener('pointermove', (e) => {
            if (!press) return;
            if (!press.moved && Math.hypot(e.clientX - press.x, e.clientY - press.y) < DRAG_FROM) return;
            press.moved = true;
            el.classList.add('is-dragged');
            const frame = canvas.getBoundingClientRect(); // the held spot stays on the Insight Canvas
            el.style.left = `${press.left + clamp(e.clientX, frame.left, frame.right) - press.x}px`;
            el.style.top = `${press.top + clamp(e.clientY, frame.top, frame.bottom) - press.y}px`;
        });

        const release = () => {
            const released = press;
            press = null;
            el.classList.remove('is-dragged');
            if (released?.moved) keepPlace();
            return released;
        };

        function keepPlace() {
            const thread = threads.find((t) => t.threadId === threadId);
            if (!thread) return;
            thread.bubble = { x: el.offsetLeft / photo.scale, y: el.offsetTop / photo.scale };
            onMove(threadId, thread.bubble);
        }

        // The press is captured, so its click would never reach the head: it is caught here.
        el.addEventListener('pointerup', () => {
            const released = release();
            if (released?.onHead && !released.moved) onExpand(threadId);
        });
        el.addEventListener('pointercancel', release);
    }

    return {
        /** Show an Artefact's Threads, oldest first, or draw them again after a change. The one with the expanded id, if any, is an outline. */
        show(list, expanded, { width, scale }) {
            threads = list;
            expandedId = expanded;
            photo = { width, scale };
            threads.forEach(fill);
            place();
        },

        clear() {
            threads = [];
            bubbles.clear();
            container.replaceChildren();
        },
    };
}

/** How far, in px, a column of bubbles reaches past the photo's right edge. */
export const columnWidth = () => GAP + parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--bubble-width'));
