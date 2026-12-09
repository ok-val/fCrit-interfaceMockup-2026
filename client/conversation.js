// The conversation: upload a photo, expand a Thread, circle places on the Artefact, each circle
// going into the message as it is drawn, send it, and show fCrit's turn with its circles inline
// and on the Artefact. A circle that already exists is dragged into a message to point at it again.
// Everything sent is saved on the server as it happens (server/api.mjs): on sign-in the page opens the
// most recently used Artefact, and each message sends only its text and the circles first drawn for
// it. The Artefact list, in the rail at the left, holds every Artefact, most recently
// used first, and opens any of them. A phrase selected in a turn is kept as an Insight by "Keep as
// Insight" beside it, or at once while the highlighter is on, and
// hovering an Insight or a turn draws Pointers to its circles. An Artefact can have several
// Threads, each a bubble on the Insight Canvas (bubbles.js). A Thread is read and written only
// while expanded (thread-panel.js), one at a time, and each keeps its own unsent message in this
// browser (drafts.mjs). The Timeline (timeline.js) can narrow the Insight Canvas to a window of
// time; it changes only what is shown here, never the Canvas Snapshot. Texts carry marks as
// {<markId>}.

import { accessToken, watchSession } from './auth.js';
import { columnWidth, createBubbles } from './bubbles.js';
import { createDrafts } from './drafts.mjs';
import { createMessages } from './messages.mjs';
import { clearPointers, drawPointers } from './pointers.js';
import { createThreadPanel } from './thread-panel.js';
import { createTimeline } from './timeline.js';
import { activityByDay, afterAdding, arrivalWindow, dayOf, madeOrReturnedTo, settle } from './timeline-window.mjs';
import { NO_WORDS, markIds, pieces, spanToKeep, typedText } from '../shared/turn-text.mjs';
import { NAME_MAX_LENGTH, checkName } from '../shared/artefact-name.mjs';

const SVG = 'http://www.w3.org/2000/svg';
const DISPLAY_LONG_EDGE = 640; // px on the Insight Canvas, at no zoom
const MIN_RADIUS = 0.025; // of the photo's long edge: a tap still makes a circle you can see
const PRESS_WITHIN = 4; // px the pointer can move in a press on the canvas; further is a pan
const UPLOAD_LIMIT = 4 * 1024 * 1024; // Vercel refuses request bodies over 4.5 MB
const OPENING_HINT = 'Upload a photo of an Artefact to start.';
const SERVER_FORMATS = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif', 'image/tiff'];

const viewport = document.querySelector('.viewport');
const world = document.querySelector('.world');
const artefact = document.querySelector('.artefact');
const photoImg = document.getElementById('artefact-photo');
const marksSvg = document.getElementById('artefact-marks');
const rail = document.querySelector('.rail');
const uploadInput = document.getElementById('upload-input');
const chatThread = document.getElementById('chat-thread');
const chatInput = document.getElementById('chat-input');
const messageBox = document.getElementById('message-box'); // the text (chatInput), and the strip of tools below it
const messageStrip = document.getElementById('message-box--strip');
const brush = document.getElementById('freehand-toggle');
const highlighter = document.getElementById('highlighter');
const sendButton = document.getElementById('send');
const artefactList = document.getElementById('artefact-list');
const listToggle = document.getElementById('artefact-list--toggle');
const listTiles = document.getElementById('artefact-list--list');
const tray = document.getElementById('tray');
const newThread = document.getElementById('new-thread');
const insightMenu = document.getElementById('insight-menu');
const keepButton = document.getElementById('keep-insight');

const state = {
    artefactId: null,
    expandedId: null, // the Thread that is expanded, if any
    // threadId -> { threadId, n, startedAt, bubble, turns }: every Thread on the Artefact, oldest
    // first. After a message went wrong a Thread also has a `notice` ({ text } in fCrit's voice, or
    // { error, details }), until the next send. A message on its way is in the Thread's draft.
    threads: new Map(),
    photo: null, // { b64, width, height }
    // id -> { id, cx, cy, r, author, turn }. turn is null for a circle of the expanded Thread's
    // draft, until a saved message uses it; other Threads' drafts are put away (drafts.mjs). A
    // draft's circle is here only while its message contains it.
    marks: new Map(),
    insights: new Map(), // id -> { id, threadId, turn, start, end, phrase, author, keptAt }: a span of the turn's text
    timeWindow: null, // the Timeline's { start, end } days, or null to show everything
    busy: false, // set with setBusy
};

const drafts = createDrafts(window.localStorage);

// id -> { id, cx, cy, r }: every circle drawn for the expanded Thread's draft and not yet saved,
// also one deleted from the message since the Thread was expanded, which comes back if its ◯ does.
const drawn = new Map();

// Where the caret last was in the message box (a Range), or null if it never was there.
let caret = null;

// Each message shows with the control that caused it, whatever it is about: uploading and choosing
// an Artefact under "Upload a photo", anything done in the expanded Thread above its message box,
// and "New Thread" and anything done to a collapsed Thread above the tray.
const railMessages = createMessages(document.getElementById('rail-message'), [rail]);
const threadMessages = createMessages(document.getElementById('thread-message'), [document.getElementById('expanded-thread')]);
const trayMessages = createMessages(document.getElementById('tray-message'), [tray, document.getElementById('bubbles')]);

const messagesOf = (threadId) => (threadId === state.expandedId ? threadMessages : trayMessages);

// ---------- upload ----------

// Large or browser-only formats (HEIC on Safari) are shrunk to a JPEG here, to fit the upload
// limit; the server normalises every photo either way, detecting the format from its bytes.
async function prepareUpload(file) {
    if (file.size <= UPLOAD_LIMIT && SERVER_FORMATS.includes(file.type)) return file;
    try {
        const bitmap = await createImageBitmap(file);
        const scale = Math.min(1, 2048 / Math.max(bitmap.width, bitmap.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(bitmap.width * scale);
        canvas.height = Math.round(bitmap.height * scale);
        canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        return await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.92));
    } catch {
        return file; // the browser can't read it; let the server say whether it can
    }
}

// A call to the server as the signed-in tester.
async function callServer(method, url, body, headers = {}) {
    let res;
    try {
        const token = await accessToken();
        res = await fetch(url, { method, body, headers: { ...headers, Authorization: `Bearer ${token}` } });
    } catch {
        return { ok: false, error: 'Could not reach the server. Check your connection and try again.' };
    }
    let data = null;
    try {
        data = await res.json();
    } catch {
        // Not JSON: Vercel's own error page (too large, timed out…)
    }
    if (res.ok && data) return { ok: true, data };
    if (res.status === 413) return { ok: false, error: 'The file is too large to upload.' };
    if (res.status === 504) return { ok: false, error: 'The server took too long to answer. Try again.' };
    return { ok: false, status: res.status, error: data?.error ?? `The server answered ${res.status}.`, details: data?.details ?? [], data };
}

document.getElementById('upload').addEventListener('click', () => uploadInput.click());

uploadInput.addEventListener('change', async () => {
    const file = uploadInput.files[0];
    uploadInput.value = '';
    if (!file || state.busy) return;
    setBusy(true);
    railMessages.say('Preparing the photo…');
    const body = await prepareUpload(file);
    railMessages.say('Looking at the Artefact… this can take up to a minute.');
    const res = await callServer('POST', '/api/artefact', body, { 'Content-Type': body.type || 'application/octet-stream' });
    setBusy(false);
    if (!res.ok) {
        railMessages.say(artefactList.hidden ? OPENING_HINT : '');
        railMessages.error([res.error, ...(res.details ?? [])].join(' '));
        return;
    }
    showThread(res.data.thread);
    railMessages.confirm('Circle a place with the brush: the circle goes into your message.');
    refreshArtefactList();
});

// ---------- opening a saved Artefact ----------

// Drafts stay in the browser as they were last kept.
function clearPage() {
    arm(null);
    keepButton.hidden = true;
    Object.assign(state, { artefactId: null, expandedId: null, threads: new Map(), photo: null, marks: new Map(), insights: new Map(), timeWindow: null });
    drawn.clear();
    caret = null;
    bubbles.clear();
    panel.close();
    showTimeline();
    tray.hidden = true;
    threadMessages.clear();
    trayMessages.clear();
    hoverWords(null);
    closeInsightMenu();
    chatThread.replaceChildren();
    chatInput.replaceChildren();
    marksSvg.replaceChildren();
    artefact.hidden = true;
}

// On sign-in (or reload), open the most recently used Artefact as it was saved, or the one picked
// from the Artefact list (by one of its Threads). Opening waits while an upload or a send is under way.
async function openSaved(threadId = null) {
    if (state.busy) return;
    setBusy(true);
    railMessages.say('Opening your Artefact…');
    const res = await callServer('GET', threadId ? `/api/artefact?thread=${encodeURIComponent(threadId)}` : '/api/artefact');
    setBusy(false);
    refreshArtefactList();
    if (!res.ok) {
        railMessages.clear();
        railMessages.error(res.error);
        return;
    }
    if (res.data.thread) {
        showThread(res.data.thread);
        railMessages.clear();
    } else {
        clearPage();
        railMessages.say(OPENING_HINT);
    }
}

// ---------- the Artefact list: every Artefact, most recently used first ----------

function setListOpen(open) {
    listToggle.setAttribute('aria-expanded', String(open));
    listTiles.hidden = !open;
}
listToggle.addEventListener('click', () => setListOpen(listTiles.hidden));

// "Today", "Yesterday", "3 Dec", or "3 Dec 2025" for another year, in the tester's own time.
function dayLabel(iso) {
    const day = new Date(iso);
    const midnight = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    const daysAgo = Math.round((midnight(new Date()) - midnight(day)) / 86400000);
    if (daysAgo === 0) return 'Today';
    if (daysAgo === 1) return 'Yesterday';
    const sameYear = day.getFullYear() === new Date().getFullYear();
    return day.toLocaleDateString(undefined, { day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }) });
}

function pickArtefact({ artefactId, threadId }) {
    if (artefactId === state.artefactId) return;
    if (state.busy) {
        railMessages.error('Wait for fCrit to finish, then open another Artefact.');
        return;
    }
    openSaved(threadId); // an unsent message waits in its Thread's draft
}

// While a name is being edited the list isn't redrawn, so the edit isn't lost; the newest list
// waits here and is shown when the edit ends.
let editingName = false;
let waitingList = null;

// Each tile: the Artefact's thumbnail, at its own proportions, and its name below it. A click on
// the name edits it; a click anywhere else on the tile opens the Artefact.
function showArtefactList(artefacts) {
    if (editingName) {
        waitingList = artefacts;
        return;
    }
    listTiles.replaceChildren(
        ...artefacts.map((a) => {
            const li = document.createElement('li');
            li.className = 'artefact-list--tile';
            if (a.artefactId === state.artefactId) li.setAttribute('aria-current', 'true');
            li.addEventListener('click', (e) => {
                if (!e.target.closest('.artefact-list--name')) pickArtefact(a);
            });
            const open = document.createElement('button');
            open.type = 'button';
            open.className = 'artefact-list--open';
            open.setAttribute('aria-label', `Open ${a.name}`);
            if (a.thumbnail) {
                const img = document.createElement('img');
                img.src = a.thumbnail; // a data URL
                img.alt = '';
                img.draggable = false;
                open.appendChild(img);
            }
            li.append(open, nameButton(a));
            return li;
        }),
    );
    artefactList.hidden = artefacts.length === 0;
}

// A tile's name, which edits in place: Enter or clicking away saves it, Escape puts the old one
// back, and so does a name that is empty after trimming.
function nameButton(a) {
    const name = document.createElement('button');
    name.type = 'button';
    name.className = 'artefact-list--name';
    name.textContent = a.name;
    name.title = 'Rename';
    name.addEventListener('click', () => {
        const input = document.createElement('input');
        input.className = 'artefact-list--name';
        input.value = a.name;
        input.maxLength = NAME_MAX_LENGTH;
        input.setAttribute('aria-label', 'Name of the Artefact');
        let done = false;
        const finish = (save) => {
            if (done) return;
            done = true;
            const wanted = checkName(input.value).name;
            if (save && wanted && wanted !== a.name) {
                renameArtefact(a, wanted, name);
                name.textContent = wanted;
            }
            input.replaceWith(name);
            editingName = false;
            if (waitingList) showArtefactList(waitingList.map((w) => (w.artefactId === a.artefactId ? { ...w, name: a.name } : w)));
            waitingList = null;
        };
        input.addEventListener('keydown', (e) => {
            e.stopPropagation(); // Escape here closes nothing else
            if (e.key === 'Enter') finish(true);
            if (e.key === 'Escape') finish(false);
        });
        input.addEventListener('blur', () => finish(true));
        editingName = true;
        name.replaceWith(input);
        input.focus();
        input.select();
    });
    return name;
}

// Save a name; if it can't be saved, the old one comes back. The reason is given when it is one
// in plain words (a refused name, no connection), not a fault on the server, such as a database
// not yet migrated for names.
async function renameArtefact(a, wanted, button) {
    const before = a.name;
    a.name = wanted;
    const res = await callServer('PUT', '/api/artefact', JSON.stringify({ artefactId: a.artefactId, name: wanted }), { 'Content-Type': 'application/json' });
    if (res.ok) return;
    a.name = before;
    button.textContent = before;
    railMessages.error(res.status >= 500 ? 'The name could not be saved.' : `The name could not be saved. ${res.error}`);
    refreshArtefactList();
}

async function refreshArtefactList() {
    const res = await callServer('GET', '/api/artefacts');
    if (res.ok) showArtefactList(res.data.artefacts);
    // A list that won't load leaves the open Artefact usable; the next refresh tries again.
}

/**
 * Show an Artefact from the server, by one of its Threads (a ThreadView, server/api.mjs). Every Thread
 * is collapsed; only an Artefact with nothing said yet starts with its Thread expanded. The
 * Timeline starts folded, on the last two sittings through today: neither the window nor whether
 * the strip was open is remembered from the last visit.
 */
function showThread({ artefactId, photo, marks, otherThreads, ...thread }) {
    clearPage();
    Object.assign(state, { artefactId, photo });

    const scale = DISPLAY_LONG_EDGE / Math.max(photo.width, photo.height);
    artefact.style.width = `${photo.width * scale}px`;
    artefact.style.height = `${photo.height * scale}px`;
    marksSvg.setAttribute('viewBox', `0 0 ${photo.width} ${photo.height}`);
    photoImg.src = `data:image/jpeg;base64,${photo.b64}`;
    artefact.hidden = false;

    for (const t of [thread, ...otherThreads].sort((a, b) => a.n - b.n)) {
        addThread(t);
        // A message that was on its way before a reload is saved by now, or never was.
        drafts.loaded(t.threadId, t.turns.findLast((turn) => turn.author === 'user')?.text ?? null);
    }
    state.timeWindow = arrivalWindow([...activity().keys()], today());
    timeline.fold();
    showTimeline(); // before centring: it takes some of the viewport's height

    // Centre the Artefact, with the column of bubbles beside it, in the viewport, wherever the
    // canvas has been panned to.
    const vp = viewport.getBoundingClientRect();
    const wr = world.getBoundingClientRect();
    artefact.style.left = `${vp.left + (vp.width - photo.width * scale - columnWidth()) / 2 - wr.left}px`;
    artefact.style.top = `${vp.top + (vp.height - photo.height * scale) / 2 - wr.top}px`;

    for (const m of marks) {
        state.marks.set(m.id, m);
        drawMark(m);
    }
    tray.hidden = false;
    if ([...state.threads.values()].some((t) => t.turns.length)) showInsightCanvas();
    else expand(thread.threadId);
}

// ---------- the Artefact's Threads: each a bubble on the Insight Canvas, one expanded at a time ----------

/** Take in a Thread from the server (a BubbleView, server/api.mjs). */
function addThread({ insights, ...thread }) {
    state.threads.set(thread.threadId, thread);
    for (const i of insights) state.insights.set(i.id, { ...i, threadId: thread.threadId });
}

// The day it is now, in the tester's own time.
function today() {
    return dayOf(new Date().toISOString());
}

const turnClass = (turn) => (turn.author === 'user' ? 'turn--user' : 'turn--ai');

const titleOf = (thread) => [`Thread ${thread.n}`, thread.startedAt && dayLabel(thread.startedAt)].filter(Boolean).join(' · ');

// The Thread with the latest turn, if it is known when turns were said.
function lastTalkedIn() {
    let last = null;
    let latest = -Infinity;
    for (const { threadId, turns } of state.threads.values()) {
        const at = Date.parse(turns.at(-1)?.saidAt);
        if (at > latest) [last, latest] = [threadId, at];
    }
    return last;
}

// What the Timeline's window leaves on the Insight Canvas (madeOrReturnedTo, timeline-window.mjs),
// or null when everything is shown.
let shown = null;

const timeline = createTimeline({
    container: document.getElementById('timeline'),
    labelOf: (day) => dayLabel(`${day}T00:00`),
    today,
    onWindow: setWindow,
});

function setWindow(timeWindow) {
    state.timeWindow = timeWindow;
    showInsightCanvas();
}

// Adding anything (a turn, an Insight, a Thread) returns to showing everything, unless the window
// takes in today, where the new thing belongs.
const showAfterAdding = () => setWindow(afterAdding(state.timeWindow, today()));

const activity = () => activityByDay([...state.threads.values()], [...state.insights.values()]);

function showTimeline() {
    const done = activity();
    state.timeWindow = settle(state.timeWindow, [...done.keys()], today());
    timeline.show(done, state.timeWindow);
}

const bubbles = createBubbles({
    container: document.getElementById('bubbles'),
    canvas: viewport,
    titleOf,
    insightsOf: (thread) =>
        [...state.insights.values()]
            .filter((i) => i.threadId === thread.threadId && (shown?.insights.has(i.id) ?? true))
            .map((insight) => {
                const li = document.createElement('li');
                const words = insightEl(insight);
                words.textContent = insight.phrase;
                li.appendChild(words);
                return li;
            }),
    noInsights: () => (shown ? 'No Insights kept in this time.' : 'No Insights yet.'),
    notesOf: (thread) => [
        thread.threadId === lastTalkedIn() && 'last talked in',
        drafts.has(thread.threadId) && 'unsent message',
    ].filter(Boolean),
    // A Thread being written in is in view whatever the window: the expanded one, and one with a draft.
    isShown: (thread) => !shown || shown.threads.has(thread.threadId) || thread.threadId === state.expandedId || drafts.has(thread.threadId),
    onExpand: (threadId) => {
        expand(threadId);
        trayMessages.clear();
    },
    onMove: async (threadId, { x, y }) => {
        const res = await callServer('PUT', '/api/thread', JSON.stringify({ threadId, x, y }), { 'Content-Type': 'application/json' });
        if (!res.ok) trayMessages.error(`Where you put the bubble was not saved. ${res.error}`);
    },
});

// Show the Insight Canvas as it now is, in the Timeline's window. A circle of the expanded Thread's
// draft is always shown.
function showInsightCanvas() {
    clearHover(); // what was hovered is about to be replaced
    showTimeline();
    shown = state.timeWindow && madeOrReturnedTo(state.timeWindow, [...state.threads.values()], [...state.insights.values()]);
    for (const [id, mark] of state.marks) {
        markEl(id)?.classList.toggle('is-out', !!shown && mark.turn !== null && !shown.marks.has(id));
    }
    const { width } = artefact.getBoundingClientRect();
    bubbles.show([...state.threads.values()], state.expandedId, { width, scale: width / state.photo.width });
}

const panel = createThreadPanel({
    panel: document.getElementById('expanded-thread'),
    bar: document.getElementById('expanded-thread--bar'),
    title: document.getElementById('expanded-thread--title'),
    stage: document.querySelector('.stage'),
    rail,
});

// Expand a Thread, to read it and write in it: its whole conversation, and its draft as it was
// left. The one that was expanded goes back to its resting place.
function expand(threadId) {
    if (threadId === state.expandedId) return;
    collapse({ redraw: false });
    state.expandedId = threadId;
    panel.open(titleOf(state.threads.get(threadId)));
    showDraft();
    showTurns();
    showInsightCanvas();
    writeOn();
}

// Send the expanded Thread back to its resting place. Its draft is put away, its circles leave
// the photo, and a circle deleted from its message is forgotten.
function collapse({ redraw = true } = {}) {
    if (!state.expandedId) return;
    keepDraft();
    arm(null);
    keepButton.hidden = true;
    closeInsightMenu();
    clearHover();
    for (const [id, mark] of state.marks) {
        if (mark.turn !== null) continue;
        markEl(id)?.remove();
        state.marks.delete(id);
    }
    drawn.clear();
    caret = null;
    state.expandedId = null;
    panel.close();
    threadMessages.clear();
    chatThread.replaceChildren();
    chatInput.replaceChildren();
    if (redraw) showInsightCanvas();
}

document.getElementById('expanded-thread--collapse').addEventListener('click', () => collapse());

// A press on the Insight Canvas collapses the expanded Thread. Panning is not a press, and neither
// is circling or dragging a circle or a bubble, which never reach the canvas.
(function pressingTheCanvas() {
    let press = null;

    viewport.addEventListener('pointerdown', (e) => {
        press = armed === 'brush' || e.button !== 0 ? null : { x: e.clientX, y: e.clientY };
    });
    viewport.addEventListener('pointerup', (e) => {
        if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) < PRESS_WITHIN) collapse();
        press = null;
    });
    viewport.addEventListener('pointercancel', () => (press = null));
})();

newThread.addEventListener('click', async () => {
    if (state.busy) {
        trayMessages.error('Wait for fCrit to finish, then start another Thread.');
        return;
    }
    setBusy(true);
    const { artefactId } = state;
    const res = await callServer('POST', '/api/thread', JSON.stringify({ artefactId }), { 'Content-Type': 'application/json' });
    setBusy(false);
    if (state.artefactId !== artefactId) return; // signed out meanwhile
    if (!res.ok) {
        trayMessages.error(res.error);
        return;
    }
    const { thread } = res.data;
    const isNew = !state.threads.has(thread.threadId);
    if (isNew) addThread(thread);
    expand(thread.threadId);
    showAfterAdding();
    if (isNew) trayMessages.clear();
    else trayMessages.confirm('This Thread is still empty: start here.');
});

// ---------- circles on the Artefact ----------

function drawMark(mark) {
    const g = document.createElementNS(SVG, 'g');
    g.classList.add('mark', `mark--${mark.author}`);
    if (mark.turn === null) g.classList.add('is-draft');
    g.dataset.markId = mark.id;
    for (const part of ['halo', 'line', 'hit']) {
        const c = document.createElementNS(SVG, 'circle');
        c.classList.add(`mark--${part}`);
        c.setAttribute('cx', mark.cx);
        c.setAttribute('cy', mark.cy);
        c.setAttribute('r', mark.r);
        g.appendChild(c);
    }
    marksSvg.appendChild(g);
    makeMarkDraggable(g, mark.id);
}

const markEl = (id) => marksSvg.querySelector(`[data-mark-id="${CSS.escape(id)}"]`);

// A mark the server has saved, drawn as it now is.
function saveMark(mark) {
    drawn.delete(mark.id);
    state.marks.set(mark.id, mark);
    markEl(mark.id)?.remove();
    drawMark(mark);
}

// Hovering a circle inline lights up its circle on the Artefact.
function linkHover(el, id) {
    el.addEventListener('pointerenter', () => markEl(id)?.classList.add('is-hot'));
    el.addEventListener('pointerleave', () => markEl(id)?.classList.remove('is-hot'));
}

// Hovering words (an Insight, or a turn) lights up every circle of their turn, the marks it made
// and those it references, and draws a Pointer to each. Found afresh from what is under the
// pointer, so words taken off the page can't stay lit.
let hoveredWords = null;

const TURN = '#chat-thread > li'; // a turn, in the expanded Thread

function turnCircles(words) {
    const shown = words.closest(TURN);
    let ids;
    if (shown) {
        ids = [...shown.querySelectorAll('[data-mark-id]')].map((el) => el.dataset.markId);
    } else {
        // An Insight listed in a bubble: its turn isn't on show beside it.
        const { threadId, turn } = state.insights.get(words.dataset.insightId);
        const { text } = state.threads.get(threadId).turns.find((t) => t.n === turn);
        ids = markIds(text);
    }
    return [...new Set(ids)].map(markEl).filter(Boolean);
}

function pointFrom(words) {
    const rims = turnCircles(words).map((g) => g.querySelector('.mark--line'));
    drawPointers(words, rims, viewport);
}

function hoverWords(words) {
    if (words === hoveredWords) return;
    hoveredWords = words;
    marksSvg.querySelectorAll('.is-in-turn').forEach((g) => g.classList.remove('is-in-turn'));
    clearPointers();
    if (!words) return;
    turnCircles(words).forEach((g) => g.classList.add('is-in-turn'));
    pointFrom(words);
}

// Before words on the page are replaced.
function clearHover() {
    hoverWords(null);
    marksSvg.querySelectorAll('.is-hot').forEach((g) => g.classList.remove('is-hot'));
}
document.addEventListener('pointerover', (e) => hoverWords(e.target.closest('.insight') ?? e.target.closest(TURN)));
document.documentElement.addEventListener('pointerleave', () => hoverWords(null));
for (const moved of ['scroll', 'resize']) {
    window.addEventListener(moved, () => hoveredWords && pointFrom(hoveredWords), true);
}

function toPhotoPoint(e) {
    const rect = marksSvg.getBoundingClientRect();
    return {
        x: ((e.clientX - rect.left) * state.photo.width) / rect.width,
        y: ((e.clientY - rect.top) * state.photo.height) / rect.height,
    };
}

// A freehand gesture becomes a soft circle: centred on what it went round, as wide as it went.
function fitCircle(points) {
    const xs = points.map((p) => p.x);
    const ys = points.map((p) => p.y);
    const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
    const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
    const mean = points.reduce((sum, p) => sum + Math.hypot(p.x - cx, p.y - cy), 0) / points.length;
    const r = Math.max(mean, MIN_RADIUS * Math.max(state.photo.width, state.photo.height));
    const round = (n) => Math.round(n * 10) / 10;
    return { cx: round(cx), cy: round(cy), r: round(r) };
}

let armed = null; // 'brush', 'highlighter' or null

// The brush and the highlighter are in the expanded Thread's message box: they work only while one
// is expanded, one tool at a time. The brush is put down after one circle; the highlighter stays on.
function arm(tool) {
    armed = state.expandedId ? tool : null;
    const circling = armed === 'brush';
    const highlighting = armed === 'highlighter';
    brush.setAttribute('aria-pressed', String(circling));
    highlighter.setAttribute('aria-pressed', String(highlighting));
    viewport.classList.toggle('armed', circling); // stops panning (pan-and-grid.js)
    document.body.classList.toggle('freehand-drawing', circling);
    chatThread.classList.toggle('is-highlighting', highlighting);
}

brush.addEventListener('click', () => arm(armed === 'brush' ? null : 'brush'));
highlighter.addEventListener('click', () => arm(armed === 'highlighter' ? null : 'highlighter'));

(function drawing() {
    let points = null;
    let trail = null;

    marksSvg.addEventListener('pointerdown', (e) => {
        if (armed !== 'brush') return;
        e.preventDefault();
        e.stopPropagation();
        marksSvg.setPointerCapture(e.pointerId);
        points = [toPhotoPoint(e)];
        trail = document.createElementNS(SVG, 'polyline');
        trail.classList.add('mark--trail');
        marksSvg.appendChild(trail);
    });

    marksSvg.addEventListener('pointermove', (e) => {
        if (!points) return;
        points.push(toPhotoPoint(e));
        trail.setAttribute('points', points.map((p) => `${p.x},${p.y}`).join(' '));
    });

    marksSvg.addEventListener('pointerup', () => {
        if (!points) return;
        const circle = { id: crypto.randomUUID(), ...fitCircle(points) };
        trail.remove();
        points = trail = null;
        if (!state.expandedId) return; // signed out meanwhile
        drawn.set(circle.id, circle);
        arm(null);
        putInMessage(circle.id);
        threadMessages.confirm('The circle is in your message. Delete it there to remove it.');
    });
})();

// ---------- circles in the message: a new one goes in by itself, an existing one is dragged in ----------

function inlineMark(id, { editable }) {
    const mark = state.marks.get(id);
    const el = document.createElement('span');
    el.className = `inline-mark inline-mark--${mark?.author ?? 'user'}`;
    el.dataset.markId = id;
    el.contentEditable = 'false';
    el.textContent = '◯';
    el.title = editable ? 'A circle on the Artefact' : 'Drag into your message to point at this again';
    if (!editable) {
        linkHover(el, id);
        makeMarkDraggable(el, id);
    }
    return el;
}

// A circle in the message box lights up its circle on the Artefact, also one the browser put back
// there itself (undo, paste).
for (const [moved, isOver] of [['pointerover', true], ['pointerout', false]]) {
    chatInput.addEventListener(moved, (e) => {
        const id = e.target.closest?.('[data-mark-id]')?.dataset.markId;
        if (id) markEl(id)?.classList.toggle('is-hot', isOver);
    });
}

document.addEventListener('selectionchange', () => {
    const sel = window.getSelection();
    if (sel.rangeCount && chatInput.contains(sel.getRangeAt(0).endContainer)) caret = sel.getRangeAt(0).cloneRange();
});

// The line break the browser leaves at the end of the box, once it has been emptied, is no part
// of the message.
const fillerBreak = () => (chatInput.lastChild?.nodeName === 'BR' ? chatInput.lastChild : null);

function endOfMessage() {
    const end = document.createRange();
    end.selectNodeContents(chatInput);
    if (fillerBreak()) end.setEndBefore(fillerBreak());
    end.collapse(false);
    return end;
}

// Writing carries on where the message ends.
function writeOn() {
    chatInput.focus();
    putCaret(endOfMessage());
}

function putCaret(at) {
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(at);
    caret = at.cloneRange();
}

// The words that touch a place in the message box, before it (-1) or after it (1), if any do.
function wordsBeside(at, side) {
    let node = at.endContainer;
    let words;
    if (node.nodeType === Node.TEXT_NODE) {
        words = side < 0 ? node.data.slice(0, at.endOffset) : node.data.slice(at.endOffset);
    } else {
        node = node.childNodes[at.endOffset - (side < 0 ? 1 : 0)];
        if (node?.nodeType !== Node.TEXT_NODE) return '';
        words = node.data;
    }
    while (!words) {
        node = side < 0 ? node.previousSibling : node.nextSibling;
        if (node?.nodeType !== Node.TEXT_NODE) return '';
        words = node.data;
    }
    return words;
}

// Put a circle's ◯ into the message at a place, with the caret after it. It goes in as typing
// does, through the browser's own editing, so undo takes it out again and the draft is kept. A
// place inside another ◯ is the place after it.
function insertMark(id, at, { before = '', after = ' ' } = {}) {
    at.collapse(false);
    const within = (at.endContainer.nodeType === Node.TEXT_NODE ? at.endContainer.parentElement : at.endContainer).closest('[data-mark-id]');
    if (within) {
        at.setEndAfter(within);
        at.collapse(false);
    }
    const html = `${before}${inlineMark(id, { editable: true }).outerHTML}${after}`;
    chatInput.focus();
    putCaret(at);
    if (document.execCommand('insertHTML', false, html)) return;
    // A browser without that command: the ◯ still goes in, though undo won't know of it.
    at.insertNode(at.createContextualFragment(html));
    at.collapse(false);
    putCaret(at);
    keepDraft();
}

// Put a circle just drawn into the message, where the caret last was or at the message's end, and
// after any selected words. A space parts it from a word before it, one follows it, and the
// caret sits after that space, so writing carries on.
function putInMessage(id) {
    const at = caret && chatInput.contains(caret.endContainer) ? caret.cloneRange() : endOfMessage();
    at.collapse(false);
    const afterAWord = /[\p{L}\p{N}]$/u.test(wordsBeside(at, -1));
    const beforeASpace = /^[ \u00a0]/.test(wordsBeside(at, 1));
    insertMark(id, at, { before: afterAWord ? ' ' : '', after: beforeASpace ? '' : ' ' });
    if (!beforeASpace) return;
    let words = chatInput.querySelector(`[data-mark-id="${CSS.escape(id)}"]`)?.nextSibling;
    while (words?.nodeType === Node.TEXT_NODE && !words.data) words = words.nextSibling;
    if (words?.nodeType !== Node.TEXT_NODE) return;
    const afterTheSpace = document.createRange();
    afterTheSpace.setStart(words, 1);
    putCaret(afterTheSpace);
}

function caretRangeAt(x, y) {
    if (document.caretPositionFromPoint) {
        const pos = document.caretPositionFromPoint(x, y);
        if (!pos) return null;
        const range = document.createRange();
        range.setStart(pos.offsetNode, pos.offset);
        return range;
    }
    return document.caretRangeFromPoint?.(x, y) ?? null;
}

function dropInlineMark(id, x, y) {
    const at = caretRangeAt(x, y);
    insertMark(id, at && chatInput.contains(at.startContainer) ? at : endOfMessage());
}

// Circles on the Artefact, and circles in sent turns, can be dragged into the message, so only
// while a Thread is expanded.
function makeMarkDraggable(el, id) {
    let ghost = null;

    el.addEventListener('pointerdown', (e) => {
        if (armed === 'brush' || e.button !== 0 || !state.expandedId) return;
        e.preventDefault();
        e.stopPropagation(); // don't pan the canvas
        el.setPointerCapture(e.pointerId);
        ghost = inlineMark(id, { editable: true });
        ghost.classList.add('drag-ghost');
        document.body.appendChild(ghost);
        moveGhost(e);
    });

    const isOverMessage = (e) => messageBox.contains(document.elementFromPoint(e.clientX, e.clientY));

    const moveGhost = (e) => {
        ghost.style.left = `${e.clientX - 12}px`;
        ghost.style.top = `${e.clientY - 12}px`;
        ghost.classList.toggle('is-over-input', isOverMessage(e));
    };

    el.addEventListener('pointermove', (e) => {
        if (ghost) moveGhost(e);
    });

    el.addEventListener('pointerup', (e) => {
        if (!ghost) return;
        ghost.remove();
        ghost = null;
        if (isOverMessage(e)) dropInlineMark(id, e.clientX, e.clientY);
    });
}

// ---------- composing and sending ----------

// The message as the box holds it, spaces at its ends included, with marks as {<markId>}. Typed
// braces become parentheses, so they can't be read as marks.
function readMessage() {
    let text = '';
    const walk = (node) => {
        for (const child of node.childNodes) {
            if (child.nodeType === Node.TEXT_NODE) text += typedText(child.textContent);
            else if (child.dataset?.markId) text += `{${child.dataset.markId}}`;
            else if (child.nodeName === 'BR') text += child === fillerBreak() ? '' : '\n';
            else {
                if (child.nodeName === 'DIV' && text) text += '\n';
                walk(child);
            }
        }
    };
    walk(chatInput);
    return text.replace(/ /g, ' ');
}

// Send is greyed while there is nothing to send, and while fCrit is at work.
function showSend() {
    sendButton.disabled = state.busy || !readMessage().trim();
}

function setBusy(busy) {
    state.busy = busy;
    showSend();
}

// A message's text as it goes in the message box.
function messageNodes(text) {
    // Words go in on both sides of every circle, empty or not, so the caret has somewhere to sit.
    const nodes = [document.createTextNode('')];
    for (const piece of pieces(text)) {
        if (piece.mark) {
            nodes.push(inlineMark(piece.mark, { editable: true }), document.createTextNode(''));
            continue;
        }
        const lines = piece.words.split('\n');
        nodes.pop();
        nodes.push(...lines.flatMap((line, n) => [...(n ? [document.createElement('br')] : []), document.createTextNode(line)]));
    }
    return nodes;
}

// ---------- drafts: each Thread's unsent message and circles, kept in this browser ----------

// Keep the expanded Thread's draft as the message box now has it. The draft says which circles the
// message holds (drafts.mjs): those are on the Artefact, and no other of the draft's is.
function keepDraft() {
    if (!state.expandedId) return;
    for (const el of chatInput.querySelectorAll('[data-mark-id]')) {
        // Pasted in: a circle this Thread no longer knows goes, and one it knows stays whole and
        // looks as the others do.
        if (!state.marks.has(el.dataset.markId) && !drawn.has(el.dataset.markId)) {
            el.remove();
            continue;
        }
        el.contentEditable = 'false';
        el.removeAttribute('style');
    }
    // Words pasted in from a kept phrase are only words here.
    for (const el of chatInput.querySelectorAll('.insight')) {
        for (const name of ['class', 'style', 'data-insight-id']) el.removeAttribute(name);
    }
    drafts.write(state.expandedId, { text: readMessage(), marks: [...drawn.values()] });
    showDraftCircles();
    showSend();
}

function showDraftCircles() {
    const held = new Set(drafts.of(state.expandedId).marks.map((circle) => circle.id));
    for (const [id, circle] of drawn) {
        const isShown = state.marks.has(id);
        if (held.has(id) && !isShown) {
            const mark = { ...circle, author: 'user', turn: null };
            state.marks.set(id, mark);
            drawMark(mark);
        } else if (!held.has(id) && isShown) {
            markEl(id)?.remove();
            state.marks.delete(id);
        }
    }
}

// Bring back the expanded Thread's draft: its message in the box, its circles on the photo.
function showDraft() {
    const { text, marks } = drafts.of(state.expandedId);
    for (const circle of marks) {
        if (!state.marks.has(circle.id)) drawn.set(circle.id, circle); // unless sent since it was kept
    }
    showDraftCircles();
    chatInput.replaceChildren(...messageNodes(text));
    showSend();
}

chatInput.addEventListener('input', keepDraft);

function insightEl(insight) {
    const el = document.createElement('mark');
    el.className = `insight insight--${insight.author}`;
    el.dataset.insightId = insight.id;
    return el;
}

// A turn's words, with each mark as an inline circle where its author put it, and each Insight
// as one highlighted span. Spans count characters of the turn's text as [...text] does.
function fillTurn(li, turn, threadId) {
    const insights = [...state.insights.values()].filter((i) => i.threadId === threadId && i.turn === turn.n);
    const insightAt = (pos) => insights.find((i) => i.start <= pos && pos < i.end);
    const spans = new Map();
    const placeAt = (pos, node) => {
        const insight = insightAt(pos);
        if (insight && !spans.has(insight)) {
            const span = insightEl(insight);
            li.appendChild(span);
            spans.set(insight, span);
        }
        (spans.get(insight) ?? li).appendChild(node);
    };

    li.replaceChildren();
    for (const piece of pieces(turn.text)) {
        if (piece.mark) {
            placeAt(piece.start, inlineMark(piece.mark, { editable: false }));
            continue;
        }
        const chars = [...piece.words];
        for (let from = 0, to = 1; to <= chars.length; to++) {
            if (to < chars.length && insightAt(piece.start + to) === insightAt(piece.start + from)) continue;
            placeAt(piece.start + from, document.createTextNode(chars.slice(from, to).join('')));
            from = to;
        }
    }
}

const tagLength = (id) => [...`{${id}}`].length;

// Every saved turn on the page: its phrases can be kept.
const shownTurns = () =>
    [...document.querySelectorAll(TURN)]
        .filter((li) => li.dataset.turn)
        .map((li) => {
            const { threadId } = li.dataset;
            return { li, threadId, turn: state.threads.get(threadId).turns.find((t) => t.n === Number(li.dataset.turn)) };
        });

function turnEl(className, text = '') {
    const li = document.createElement('li');
    li.className = className;
    li.textContent = text;
    return li;
}

function errorEl({ error, details = [] }) {
    const li = turnEl('turn--error', error);
    if (details.length) {
        const ul = document.createElement('ul');
        ul.append(...details.map((d) => turnEl('', d)));
        li.appendChild(ul);
    }
    return li;
}

// Show the expanded Thread's whole conversation, down to its end: its saved turns, then a message
// on its way, or what went wrong with the last one.
function showTurns() {
    const thread = state.threads.get(state.expandedId);
    clearHover();
    const said = (turn, className) => {
        const li = turnEl(className);
        fillTurn(li, turn, thread.threadId);
        return li;
    };
    const turns = thread.turns.map((turn) => {
        const li = said(turn, turnClass(turn));
        li.dataset.threadId = thread.threadId;
        li.dataset.turn = turn.n;
        return li;
    });
    const { sending } = drafts.of(thread.threadId);
    if (sending) turns.push(said({ text: sending }, 'turn--user'), turnEl('turn--ai turn--pending', 'fCrit is looking…'));
    else if (thread.notice?.error) turns.push(errorEl(thread.notice));
    else if (thread.notice) turns.push(said(thread.notice, 'turn--ai'));
    else if (!turns.length) turns.push(turnEl('turn--empty', 'Nothing said yet.'));
    chatThread.replaceChildren(...turns);
    chatThread.scrollTop = chatThread.scrollHeight;
}

// Send the expanded Thread's message. The Thread can be collapsed, and another expanded, before
// fCrit answers: the reply is there when it is expanded again.
async function send() {
    const thread = state.threads.get(state.expandedId);
    if (!thread) return;
    if (!readMessage().trim()) return;
    if (state.busy) {
        threadMessages.error('Wait for fCrit to finish, then send your message.');
        return;
    }
    const { threadId } = thread;
    const sentAt = new Date().toISOString();
    keepDraft();
    const sent = drafts.send(threadId);
    if (!sent) {
        threadMessages.error('Wait for fCrit to finish, then send your message.'); // on its way from another tab
        return;
    }
    const { message, marks } = sent;

    chatInput.replaceChildren(); // the message and its circles stay in the draft until it is saved
    thread.notice = null;
    setBusy(true);
    showTurns();
    showAfterAdding();
    threadMessages.clear();

    const res = await callServer('POST', '/api/turn', JSON.stringify({ threadId, message, marks }), {
        'Content-Type': 'application/json',
    });
    setBusy(false);
    if (state.threads.get(threadId) !== thread) return; // signed out meanwhile

    // The user's turn is saved unless the request was refused outright.
    const userTurn = res.ok ? res.data.userTurn : res.data?.userTurn;
    if (userTurn) {
        userTurn.marks.forEach(saveMark);
        thread.turns.push({ ...userTurn, saidAt: sentAt });
        drafts.saved(threadId);
        refreshArtefactList(); // a saved turn makes this Artefact the most recently used
    } else {
        // Nothing of this exchange is kept: the message goes back in the draft to send again, and
        // in the message box, before anything written since, if its Thread is still expanded.
        drafts.notSaved(threadId);
        if (threadId === state.expandedId) {
            chatInput.prepend(...messageNodes(message), document.createTextNode(' '));
            if (document.activeElement !== chatInput) caret = endOfMessage();
            showSend();
        }
    }
    if (res.status === 429) {
        // The daily turn limit: fCrit says so in its own voice. Nothing was saved, so the line
        // goes on the next send or reload, and the message waits in the draft for tomorrow.
        thread.notice = { text: res.error };
    } else if (!res.ok) {
        // If fCrit's reply could not be used, the user's words stay saved and they can write again.
        thread.notice = { error: res.status === 401 ? 'You are signed out. Sign in again to carry on.' : res.error, details: res.details };
    } else {
        const { turn } = res.data;
        turn.marks.forEach(saveMark);
        thread.turns.push({ ...turn, saidAt: new Date().toISOString() });
    }
    if (threadId === state.expandedId) showTurns();
    showAfterAdding();
}

// ---------- Insights: keeping a phrase, and removing it ----------

// How many characters of a turn's text some of its rendering stands for.
function textLength(node) {
    if (node.nodeType === Node.TEXT_NODE) return [...node.textContent].length;
    if (node.dataset?.markId) return tagLength(node.dataset.markId);
    return [...node.childNodes].reduce((sum, child) => sum + textLength(child), 0);
}

// The part of a selection that falls in one turn, as the span of its text to keep or why it
// can't be kept (spanToKeep), or null if there are no words in it.
function spanIn({ li, threadId, turn }, selected) {
    if (!selected.intersectsNode(li)) return null;
    const part = document.createRange();
    part.selectNodeContents(li);
    if (selected.compareBoundaryPoints(Range.START_TO_START, part) > 0) part.setStart(selected.startContainer, selected.startOffset);
    if (selected.compareBoundaryPoints(Range.END_TO_END, part) < 0) part.setEnd(selected.endContainer, selected.endOffset);
    const before = document.createRange();
    before.selectNodeContents(li);
    before.setEnd(part.startContainer, part.startOffset);

    const start = textLength(before.cloneContents());
    const end = start + textLength(part.cloneContents());
    const kept = [...state.insights.values()].filter((i) => i.threadId === threadId && i.turn === turn.n);
    const span = spanToKeep(turn.text, start, end, kept);
    // A stray drag across a space or a circle asks for nothing.
    if (end === start || span.refused === NO_WORDS) return null;
    return { threadId, turn: turn.n, author: turn.author, ...span };
}

// Show a turn's Insights as they now are, in the expanded Thread and in its Thread's bubble.
function refreshInsights({ threadId, turn: n }) {
    for (const { li, threadId: id, turn } of shownTurns()) {
        if (id === threadId && turn.n === n) fillTurn(li, turn, threadId);
    }
    showInsightCanvas();
}

function showInsight(insight) {
    state.insights.set(insight.id, insight);
    refreshInsights(insight);
}

function hideInsight(insight) {
    state.insights.delete(insight.id);
    refreshInsights(insight);
}

// The highlight shows at once, and is taken back if the server can't keep it.
async function keepInsight(span) {
    const insight = { id: crypto.randomUUID(), ...span, keptAt: new Date().toISOString(), saving: true };
    showInsight(insight);
    showAfterAdding();
    threadMessages.clear();
    const { id, threadId, turn, start, end } = insight;
    const res = await callServer('POST', '/api/insight', JSON.stringify({ id, threadId, turn, start, end }), {
        'Content-Type': 'application/json',
    });
    insight.saving = false;
    if (res.ok) return;
    messagesOf(threadId).error(`The phrase was not kept. ${res.error}`);
    if (state.threads.has(threadId)) hideInsight(insight);
}

async function removeInsight(insight) {
    hideInsight(insight);
    const res = await callServer('DELETE', `/api/insight?id=${encodeURIComponent(insight.id)}`);
    if (res.ok || res.status === 404) return;
    messagesOf(insight.threadId).error(`The Insight was not removed. ${res.error}`);
    if (state.threads.has(insight.threadId)) showInsight(insight);
}

function closeInsightMenu() {
    insightMenu.hidden = true;
}

// What is selected, if it is in the expanded Thread's saved turns and reaches no further, or null.
function selectedInTurns() {
    const sel = window.getSelection();
    const turns = shownTurns();
    if (sel.isCollapsed || !sel.rangeCount || !turns.length) return null;
    // Firefox can split a selection at each circle: take it from its first part to its last.
    const selected = sel.getRangeAt(0).cloneRange();
    const last = sel.getRangeAt(sel.rangeCount - 1);
    selected.setEnd(last.endContainer, last.endOffset);

    const all = document.createRange();
    all.setStartBefore(turns[0].li);
    all.setEndAfter(turns.at(-1).li);
    if (selected.compareBoundaryPoints(Range.START_TO_START, all) < 0) return null;
    // A triple-click on the last turn selects up to the start of what follows it, and no words there.
    const beyond = all.cloneRange();
    beyond.collapse(false);
    if (selected.compareBoundaryPoints(Range.END_TO_END, all) > 0) {
        if (selected.comparePoint(beyond.endContainer, beyond.endOffset) !== 0) return null; // all of it is after the turns
        beyond.setEnd(selected.endContainer, selected.endOffset);
    }
    return beyond.toString().trim() ? null : selected;
}

// The spans of the turns' text a selection covers, one for each turn it has words in.
const spansOf = (selected) => shownTurns().map((shown) => spanIn(shown, selected)).filter(Boolean);

// Keep the selected phrase, or say why it can't be kept.
function keepSelected() {
    const selected = selectedInTurns();
    const spans = selected ? spansOf(selected) : [];
    window.getSelection().removeAllRanges();
    if (!spans.length) return;
    if (spans.length > 1) threadMessages.error('Highlight words in one turn at a time.');
    else if (spans[0].refused) threadMessages.error(spans[0].refused);
    else keepInsight(spans[0]);
}

// "Keep as Insight" stands below the last line in view of a selection in the turns.
function showKeepButton() {
    const selected = selectedInTurns();
    keepButton.hidden = !selected || !spansOf(selected).length;
    if (keepButton.hidden) return;
    const within = chatThread.getBoundingClientRect();
    // Only words count: a range that ends at the start of a turn also has a box there.
    const end = [...selected.getClientRects()].filter((box) => box.width && box.bottom > within.top && box.top < within.bottom).at(-1);
    if (!end) {
        keepButton.hidden = true;
        return;
    }
    const { offsetWidth, offsetHeight } = keepButton;
    const below = end.bottom + 4;
    const left = Math.max(4, Math.min(end.right, window.innerWidth - offsetWidth - 4));
    const top = below + offsetHeight <= window.innerHeight ? below : end.top - offsetHeight - 4;
    Object.assign(keepButton.style, { left: `${left}px`, top: `${top}px` });
}

(function keeping() {
    let pressing = false;
    let selecting = false; // the press under way began in the turns
    let atPress = null; // what was selected when it began
    let justSelected = false; // the click that ends a selection is not a click on an Insight
    let menuInsight = null;

    const isSame = (a, b) =>
        a.startContainer === b.startContainer && a.startOffset === b.startOffset && a.endContainer === b.endContainer && a.endOffset === b.endOffset;

    document.addEventListener('pointerdown', (e) => {
        if (e.button !== 0 || keepButton.contains(e.target)) return;
        pressing = true;
        selecting = !!e.target.closest('#chat-thread');
        justSelected = false;
        keepButton.hidden = true;
        // Not every press elsewhere makes the browser let go of a selection.
        if (!selecting && selectedInTurns()) window.getSelection().removeAllRanges();
        const sel = window.getSelection();
        atPress = sel.rangeCount ? sel.getRangeAt(0).cloneRange() : null;
    }, true); // circles and bubbles stop a press from reaching the page

    document.addEventListener('mouseup', (e) => {
        if (e.button !== 0) return;
        pressing = false;
        const sel = window.getSelection();
        // A press on words already selected selects nothing new, and lets go of them after this.
        const isNew = selecting && !sel.isCollapsed && !(atPress && isSame(atPress, sel.getRangeAt(0)));
        selecting = false;
        justSelected = isNew;
        if (isNew && armed === 'highlighter') keepSelected();
        else showKeepButton();
    });

    // Some presses have no mouseup: on a circle, on a scrollbar, or dragging selected words.
    const released = () => {
        pressing = false;
        showKeepButton();
    };
    for (const end of ['pointerup', 'dragend']) document.addEventListener(end, released, true);
    document.addEventListener('pointermove', (e) => pressing && !e.buttons && released(), true);

    document.addEventListener('selectionchange', () => {
        if (!pressing) showKeepButton();
    });
    chatThread.addEventListener('scroll', () => {
        if (!pressing) showKeepButton();
    });
    window.addEventListener('resize', showKeepButton);

    keepButton.addEventListener('mousedown', (e) => e.preventDefault()); // the selection stays
    keepButton.addEventListener('click', keepSelected);

    document.addEventListener('click', (e) => {
        const insight = state.insights.get(e.target.closest('.insight')?.dataset.insightId);
        if (!insight || insight.saving || justSelected || e.target.closest('.inline-mark')) return;
        menuInsight = insight;
        insightMenu.style.left = `${e.clientX + 4}px`;
        insightMenu.style.top = `${e.clientY + 4}px`;
        insightMenu.hidden = false;
    });

    document.getElementById('insight-menu--remove').addEventListener('click', () => {
        closeInsightMenu();
        removeInsight(menuInsight);
    });

    document.addEventListener('pointerdown', (e) => {
        if (!insightMenu.contains(e.target)) closeInsightMenu();
    }, true); // circles and bubbles stop a press from reaching the page
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') closeInsightMenu();
    });
})();

watchSession({
    onSignedIn: () => openSaved(),
    onSignedOut: () => {
        drafts.clear();
        clearPage();
        showArtefactList([]);
        railMessages.clear();
    },
});

sendButton.addEventListener('click', () => {
    send();
    writeOn();
});

// The strip is part of the message box: a press on it, between its tools, goes to the text.
messageStrip.addEventListener('mousedown', (e) => {
    if (e.target !== messageStrip) return;
    e.preventDefault();
    if (document.activeElement !== chatInput) writeOn();
});

chatInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        send();
    }
});
