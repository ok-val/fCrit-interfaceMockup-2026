// The Timeline's window: a start day and an end day, or null for everything. This works out which
// days have activity, and what of the Insight Canvas was made or returned to in a window. Days are
// 'YYYY-MM-DD' in the designer's own time, so they compare as text.

/** The ids of the marks in a turn's text, made or referenced, in order. */
export const markIds = (text) => [...text.matchAll(/\{([^{}]+)\}/g)].map((m) => m[1]);

/** The day an ISO time falls on. */
export function dayOf(iso) {
    const d = new Date(iso);
    const two = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}

/**
 * How much was done on each day with activity: the turns said, plus the Insights kept.
 * @param {Array<{ turns: Array<{ saidAt: string | null }> }>} threads
 * @param {Array<{ keptAt: string }>} insights
 * @returns {Map<string, number>}  earliest day first; empty if it isn't known when a turn was said
 *   (until the Timeline migration is applied)
 */
export function activityByDay(threads, insights) {
    const times = [...threads.flatMap((t) => t.turns.map((turn) => turn.saidAt)), ...insights.map((i) => i.keptAt)];
    if (times.some((at) => !at)) return new Map();
    const done = new Map();
    for (const day of times.map(dayOf).sort()) done.set(day, (done.get(day) ?? 0) + 1);
    return done;
}

/** Whether a day falls in a window. */
export const inWindow = ({ start, end }, day) => start <= day && day <= end;

/**
 * A window drawn in to the days with activity in it, or null (everything) if it holds none of them
 * or all of them.
 * @param {{ start: string, end: string } | null} timeWindow
 * @param {string[]} days  the days with activity, earliest first
 */
export function settle(timeWindow, days) {
    if (!timeWindow) return null;
    const inside = days.filter((day) => inWindow(timeWindow, day));
    if (!inside.length || inside.length === days.length) return null;
    return { start: inside[0], end: inside.at(-1) };
}

/**
 * What was made or returned to in a window, by id. Keeping an Insight counts as returning to its
 * Thread and to its turn's marks.
 * @param {{ start: string, end: string }} timeWindow
 */
export function madeOrReturnedTo(timeWindow, threads, insights) {
    const isIn = (iso) => inWindow(timeWindow, dayOf(iso));
    const found = { threads: new Set(), marks: new Set(), insights: new Set() };
    const returnTo = (threadId, turn) => {
        found.threads.add(threadId);
        markIds(turn.text).forEach((id) => found.marks.add(id));
    };
    for (const { threadId, turns } of threads) {
        for (const turn of turns) if (isIn(turn.saidAt)) returnTo(threadId, turn);
        for (const insight of insights) {
            if (insight.threadId !== threadId || !isIn(insight.keptAt)) continue;
            found.insights.add(insight.id);
            returnTo(threadId, turns.find((turn) => turn.n === insight.turn));
        }
    }
    return found;
}
