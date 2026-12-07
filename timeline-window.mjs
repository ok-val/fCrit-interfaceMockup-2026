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
 * A window as it holds once drawn in to the days with activity in it. One that takes in today
 * still ends today, where new work belongs, and can be of today alone before anything is done
 * today. It is null (everything) if it holds every day with activity, or none of them and not today.
 * @param {{ start: string, end: string } | null} timeWindow
 * @param {string[]} days  the days with activity, earliest first
 * @param {string} today
 */
export function settle(timeWindow, days, today) {
    if (!timeWindow || !days.length) return null;
    const inside = days.filter((day) => inWindow(timeWindow, day));
    if (inside.length === days.length) return null;
    const toToday = inWindow(timeWindow, today);
    if (!inside.length) return toToday ? { start: today, end: today } : null;
    return { start: inside[0], end: toToday ? today : inside.at(-1) };
}

/**
 * The window an Artefact opens on when it is come back to: its last two sittings before today,
 * through today. A sitting is a day with activity. Null (everything) if that is all there is.
 * @param {string[]} days  the days with activity, earliest first
 * @param {string} today
 */
export function arrivalWindow(days, today) {
    const before = days.filter((day) => day < today);
    if (before.length < 2) return null;
    return settle({ start: before.at(-2), end: today }, days, today);
}

/**
 * The window after something is added (a turn, an Insight, a Thread): kept if it takes in today,
 * where the new thing belongs, and otherwise null (everything).
 */
export const afterAdding = (timeWindow, today) => (timeWindow && inWindow(timeWindow, today) ? timeWindow : null);

/**
 * What kind of window is in force, for the Timeline to say.
 * @returns {'everything' | 'today' | 'last-2-sittings' | 'range'}
 */
export function nameOf(timeWindow, days, today) {
    if (!timeWindow) return 'everything';
    if (timeWindow.start === today && timeWindow.end === today) return 'today';
    const arrival = arrivalWindow(days, today);
    if (arrival && arrival.start === timeWindow.start && arrival.end === timeWindow.end) return 'last-2-sittings';
    return 'range';
}

/**
 * What was made or returned to in a window, by id. Keeping an Insight counts as returning to its
 * Thread and to its turn's marks. A Thread started in the window is shown before its first turn.
 * @param {{ start: string, end: string }} timeWindow
 */
export function madeOrReturnedTo(timeWindow, threads, insights) {
    const isIn = (iso) => inWindow(timeWindow, dayOf(iso));
    const found = { threads: new Set(), marks: new Set(), insights: new Set() };
    const returnTo = (threadId, turn) => {
        found.threads.add(threadId);
        markIds(turn.text).forEach((id) => found.marks.add(id));
    };
    for (const { threadId, startedAt, turns } of threads) {
        if (!turns.length && startedAt && isIn(startedAt)) found.threads.add(threadId);
        for (const turn of turns) if (isIn(turn.saidAt)) returnTo(threadId, turn);
        for (const insight of insights) {
            if (insight.threadId !== threadId || !isIn(insight.keptAt)) continue;
            found.insights.add(insight.id);
            returnTo(threadId, turns.find((turn) => turn.n === insight.turn));
        }
    }
    return found;
}
