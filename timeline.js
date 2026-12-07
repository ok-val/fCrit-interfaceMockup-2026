// The Timeline: a calendar strip along the bottom of the Insight Canvas, with a bar for each day
// with activity. Clicking a month, dragging across a stretch or dragging an edge sets the window,
// which always starts and ends on days with activity. What a window shows is worked out in
// timeline-window.mjs.

import { inWindow } from './timeline-window.mjs';

const DRAG_FROM = 4; // px the pointer moves before a press is a drag
const GAP = 0.025; // a run of empty months, as a share of the width of all the months with activity

const clamp = (n, low, high) => Math.min(Math.max(n, low), high);
const percent = (share) => `${share * 100}%`;

function make(tag, className, text = '') {
    const el = document.createElement(tag);
    el.className = className;
    el.textContent = text;
    return el;
}

// The strip from left (0) to right (1): the months from the first day to the last, each run of
// empty ones as one gap, and where each day with activity falls.
function layOut(days) {
    const active = new Set(days.map((day) => day.slice(0, 7)));
    const months = []; // { key, year, month }, or null for a gap
    if (days.length) {
        const last = days.at(-1).slice(0, 7);
        let [year, month] = days[0].split('-').map(Number);
        for (let key = days[0].slice(0, 7); key <= last; key = `${year}-${String(month).padStart(2, '0')}`) {
            if (active.has(key)) months.push({ key, year, month });
            else if (months.at(-1)) months.push(null); // one for the whole run
            if (++month > 12) [year, month] = [year + 1, 1];
        }
    }
    const gap = active.size * GAP;
    const total = active.size + months.filter((m) => !m).length * gap;

    const segments = [];
    const cells = new Map(); // day -> { start, middle, end }
    let start = 0;
    for (const m of months) {
        const width = (m ? 1 : gap) / total;
        segments.push({ ...m, start, width });
        if (m) {
            const length = new Date(m.year, m.month, 0).getDate();
            for (const day of days.filter((d) => d.startsWith(m.key))) {
                const n = Number(day.slice(8));
                const at = (d) => start + (width * d) / length;
                cells.set(day, { start: at(n - 1), middle: at(n - 0.5), end: at(n) });
            }
        }
        start += width;
    }
    return { segments, cells };
}

/**
 * @param {object} page
 * @param {HTMLElement} page.container  hidden while there is nothing to show
 * @param {(day: string) => string} page.labelOf  a day ('YYYY-MM-DD') in words
 * @param {(timeWindow: { start: string, end: string } | null) => void} page.onWindow  the designer
 *   set a window of time, or chose to show everything (null)
 */
export function createTimeline({ container, labelOf, onWindow }) {
    const label = make('p', 'timeline--label');
    const everything = make('button', 'timeline--everything', 'Show everything');
    everything.type = 'button';
    const strip = make('div', 'timeline--strip');
    const months = make('div', 'timeline--months');
    const band = make('div', 'timeline--band');
    const edges = ['start', 'end'].map((edge) => {
        const el = make('div', `timeline--edge timeline--edge-${edge}`);
        el.dataset.edge = edge;
        el.tabIndex = 0;
        el.setAttribute('role', 'slider');
        el.setAttribute('aria-label', edge === 'start' ? 'First day shown' : 'Last day shown');
        return el;
    });
    const head = make('div', 'timeline--head');
    head.append(label, everything);
    band.append(...edges);
    strip.append(months, band);
    container.append(head, strip);

    let activity = new Map();
    let days = [];
    let timeWindow = null;
    let segments = [];
    let cells = new Map();
    let press = null; // { x, from, edge, offset, moved }: x in px, from and offset along the strip

    const shownWindow = () => timeWindow ?? { start: days[0], end: days.at(-1) };

    function drawMonths() {
        let year = null;
        months.replaceChildren(
            ...segments.map((s) => {
                const el = make('div', s.key ? 'timeline--month' : 'timeline--gap');
                el.style.left = percent(s.start);
                el.style.width = percent(s.width);
                if (!s.key) {
                    el.title = 'Nothing in these months';
                    return el;
                }
                const format = { month: 'short', ...(s.year === year ? {} : { year: 'numeric' }) };
                year = s.year;
                el.append(make('span', '', new Date(s.year, s.month - 1).toLocaleDateString(undefined, format)));
                return el;
            }),
        );
        const most = Math.max(...activity.values());
        for (const [day, done] of activity) {
            const bar = make('div', 'timeline--bar');
            bar.dataset.day = day;
            bar.style.left = percent(cells.get(day).middle);
            bar.style.setProperty('--done', done / most);
            bar.title = `${labelOf(day)}: ${done} ${done === 1 ? 'turn or Insight' : 'turns and Insights'}`;
            months.appendChild(bar);
        }
    }

    function drawBand(from, to) {
        band.style.left = percent(from);
        band.style.width = percent(to - from);
    }

    function drawWindow() {
        const { start, end } = shownWindow();
        if (timeWindow) drawBand(cells.get(start).start, cells.get(end).end);
        else drawBand(0, 1);
        for (const bar of months.querySelectorAll('.timeline--bar')) {
            bar.classList.toggle('is-in', inWindow(shownWindow(), bar.dataset.day));
        }
        for (const el of edges) {
            const day = shownWindow()[el.dataset.edge];
            el.setAttribute('aria-valuemin', 1);
            el.setAttribute('aria-valuemax', days.length);
            el.setAttribute('aria-valuenow', days.indexOf(day) + 1);
            el.setAttribute('aria-valuetext', labelOf(day));
        }
        everything.hidden = !timeWindow;
        if (!timeWindow) label.textContent = 'Everything. Click a month, or drag across a stretch.';
        else label.textContent = start === end ? labelOf(start) : `${labelOf(start)} – ${labelOf(end)}`;
    }

    // Where the pointer is along the strip, from 0 to 1.
    function along(e) {
        const rect = strip.getBoundingClientRect();
        return (e.clientX - rect.left) / rect.width;
    }

    // The stretch being dragged out: [from, to] along the strip. An edge stops at the window's other end.
    function stretch(e) {
        const x = clamp(along(e) - press.offset, 0, 1);
        const { start, end } = shownWindow();
        if (press.edge === 'start') return [Math.min(x, cells.get(end).middle), timeWindow ? cells.get(end).end : 1];
        if (press.edge === 'end') return [timeWindow ? cells.get(start).start : 0, Math.max(x, cells.get(start).middle)];
        return [Math.min(x, press.from), Math.max(x, press.from)];
    }

    function pick(inside) {
        if (inside.length) onWindow({ start: inside[0], end: inside.at(-1) });
        else drawWindow();
    }

    strip.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        e.preventDefault(); // don't select the months' names
        strip.setPointerCapture(e.pointerId);
        const handle = e.target.closest('[data-edge]');
        handle?.focus({ focusVisible: false });
        const edge = handle?.dataset.edge ?? null;
        // An edge held a little to one side of its line doesn't jump.
        const rect = band.getBoundingClientRect();
        const offset = edge ? (e.clientX - (edge === 'start' ? rect.left : rect.right)) / strip.offsetWidth : 0;
        press = { x: e.clientX, from: clamp(along(e), 0, 1), edge, offset, moved: false };
    });

    strip.addEventListener('pointermove', (e) => {
        if (!press) return;
        if (!press.moved && Math.abs(e.clientX - press.x) < DRAG_FROM) return;
        press.moved = true;
        drawBand(...stretch(e));
    });

    strip.addEventListener('pointerup', (e) => {
        if (!press) return;
        if (press.moved) {
            const [from, to] = stretch(e);
            pick(days.filter((day) => from <= cells.get(day).middle && cells.get(day).middle <= to));
        } else if (!press.edge) {
            const month = segments.find((s) => s.start <= press.from && press.from <= s.start + s.width);
            pick(month?.key ? days.filter((day) => day.startsWith(month.key)) : []);
        }
        press = null;
    });

    strip.addEventListener('pointercancel', () => {
        press = null;
        drawWindow();
    });

    // Arrow keys move an edge by one day with activity.
    strip.addEventListener('keydown', (e) => {
        const { edge } = e.target.dataset;
        const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
        if (!edge || !step) return;
        e.preventDefault();
        const at = { start: days.indexOf(shownWindow().start), end: days.indexOf(shownWindow().end) };
        at[edge] += step;
        if (at.start < 0 || at.end >= days.length || at.start > at.end) return;
        onWindow({ start: days[at.start], end: days[at.end] });
    });

    everything.addEventListener('click', () => onWindow(null));

    return {
        /**
         * Show the days with activity, or draw them again after a change.
         * @param {Map<string, number>} done  how much was done on each day, earliest first
         * @param {{ start: string, end: string } | null} chosen  the window, starting and ending
         *   on days with activity, or null for everything
         */
        show(done, chosen) {
            press = null; // the strip a drag began on is about to change
            activity = done;
            days = [...done.keys()];
            timeWindow = chosen;
            container.hidden = !days.length;
            if (container.hidden) return;
            ({ segments, cells } = layOut(days));
            drawMonths();
            drawWindow();
        },
    };
}
