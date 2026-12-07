// Thread bubbles: each Thread on the Artefact as a bubble on the Insight Canvas. A collapsed
// bubble lists the Thread's Insights, and an expanded one shows its turns. Bubbles can be dragged.
// One that never was stands in a column to the right of the photo. Pointers and highlighting work
// inside them as they do in the conversation (conversation.js).

const GAP = 16; // px between undragged bubbles, and from the photo
const DRAG_FROM = 4; // px the pointer moves before a press is a drag
const NOT_A_HANDLE = 'button, .insight, .bubble--turns'; // pressing these never drags the bubble

const clamp = (n, low, high) => Math.min(Math.max(n, low), high);

function make(tag, className, text = '') {
    const el = document.createElement(tag);
    el.className = className;
    el.textContent = text;
    return el;
}

function makeButton(text, onClick) {
    const button = make('button', '', text);
    button.type = 'button';
    button.addEventListener('click', onClick);
    return button;
}

/**
 * @param {object} page
 * @param {HTMLElement} page.container  holds the bubbles: its top-left corner is the photo's
 * @param {HTMLElement} page.canvas  the part of the page a bubble can be dragged over
 * @param {(thread: object) => HTMLLIElement[]} page.turnsOf  a Thread's turns, rendered
 * @param {(thread: object) => HTMLElement[]} page.insightsOf  the Insights a collapsed Thread lists, rendered
 * @param {() => string} page.noInsights  what a collapsed Thread says when it lists none
 * @param {(thread: object) => boolean} page.isShown  a hidden Thread's bubble keeps its place
 * @param {(thread: object) => string} page.titleOf
 * @param {(threadId: string) => void} page.onContinue
 * @param {(threadId: string, place: { x: number, y: number }) => void} page.onMove  a bubble was
 *   dragged; its Thread's `bubble` is already there
 */
export function createBubbles({ container, canvas, turnsOf, insightsOf, noInsights, isShown, titleOf, onContinue, onMove }) {
    const bubbles = new Map(); // threadId -> its element
    const expanded = new Set(); // threadIds
    let threads = [];
    let openId = null;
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

    function fill(thread) {
        const el = bubbleFor(thread);
        const { threadId } = thread;
        const isOpen = threadId === openId;
        const isExpanded = expanded.has(threadId);
        const scrolled = el.querySelector('.bubble--turns')?.scrollTop;
        el.classList.toggle('is-open', isOpen);
        el.classList.toggle('is-expanded', isExpanded);
        el.classList.toggle('is-out', !isShown(thread));
        el.setAttribute('aria-label', titleOf(thread));

        const head = make('div', 'bubble--head');
        const toggle = makeButton(isExpanded ? 'Collapse' : 'Expand', () => {
            if (isExpanded) expanded.delete(threadId);
            else expanded.add(threadId);
            refresh();
            bubbles.get(threadId)?.querySelector('[aria-expanded]').focus();
        });
        toggle.setAttribute('aria-expanded', String(isExpanded));
        head.append(
            make('span', 'bubble--title', titleOf(thread)),
            isOpen ? make('span', 'bubble--open', 'Open') : makeButton('Continue', () => onContinue(threadId)),
            toggle,
        );

        const items = isExpanded ? turnsOf(thread) : insightsOf(thread);
        let body;
        if (items.length) {
            body = make(isExpanded ? 'ol' : 'ul', isExpanded ? 'bubble--turns' : 'bubble--insights');
            body.append(...items);
        } else {
            body = make('p', 'bubble--empty', isExpanded ? 'Nothing said yet.' : noInsights());
        }
        el.replaceChildren(head, body);
        if (isExpanded && scrolled) body.scrollTop = scrolled;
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
            e.stopPropagation(); // don't pan the Insight Canvas
            raise(el);
            if (e.button !== 0 || e.target.closest(NOT_A_HANDLE)) return;
            press = { x: e.clientX, y: e.clientY, left: el.offsetLeft, top: el.offsetTop, moved: false };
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
            const moved = press?.moved;
            press = null;
            el.classList.remove('is-dragged');
            const thread = threads.find((t) => t.threadId === threadId);
            if (!moved || !thread) return;
            thread.bubble = { x: el.offsetLeft / photo.scale, y: el.offsetTop / photo.scale };
            onMove(threadId, thread.bubble);
        };
        el.addEventListener('pointerup', release);
        el.addEventListener('pointercancel', release);
    }

    function refresh() {
        threads.forEach(fill);
        place();
    }

    return {
        /** Show an Artefact's Threads, oldest first, or draw them again after a change. The one with openId is in the conversation. */
        show(list, open, { width, scale }) {
            threads = list;
            openId = open;
            photo = { width, scale };
            refresh();
        },

        clear() {
            threads = [];
            bubbles.clear();
            expanded.clear();
            container.replaceChildren();
        },
    };
}

/** How far, in px, a column of collapsed bubbles reaches past the photo's right edge. */
export const columnWidth = () => GAP + parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--bubble-width'));
