// The conversation: upload a photo, circle places on the Artefact, drag circles into the
// message, send it, and show fCrit's turn with its circles inline and on the Artefact. Everything
// is saved on the server as it happens (lib/api.mjs): on sign-in the page opens the most recently
// used Artefact's Thread, and each message sends only its text and the circles first drawn for it.
// The Artefact list across the top of the Insight Canvas holds every Artefact, most recently used
// first, and opens any of them. Texts carry marks as {<markId>}.

import { accessToken, watchSession } from './auth.js';

const SVG = 'http://www.w3.org/2000/svg';
const DISPLAY_LONG_EDGE = 640; // px on the Insight Canvas, at no zoom
const MIN_RADIUS = 0.025; // of the photo's long edge: a tap still makes a circle you can see
const UPLOAD_LIMIT = 4 * 1024 * 1024; // Vercel refuses request bodies over 4.5 MB
const SERVER_FORMATS = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif', 'image/tiff'];

const viewport = document.querySelector('.viewport');
const world = document.querySelector('.world');
const artefact = document.querySelector('.artefact');
const photoImg = document.getElementById('artefact-photo');
const marksSvg = document.getElementById('artefact-marks');
const uploadInput = document.getElementById('upload-input');
const statusLine = document.getElementById('status');
const chatThread = document.getElementById('chat-thread');
const chatInput = document.getElementById('chat-input');
const brush = document.getElementById('freehand-toggle');
const artefactList = document.getElementById('artefact-list');
const listToggle = document.getElementById('artefact-list--toggle');
const listTiles = document.getElementById('artefact-list--list');

const state = {
    threadId: null,
    photo: null, // { b64, width, height }
    marks: new Map(), // id -> { id, cx, cy, r, author, turn }; turn is null until a saved message uses it
    busy: false,
};

function setStatus(text, isError = false) {
    statusLine.textContent = text;
    statusLine.classList.toggle('is-error', isError);
}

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

uploadInput.addEventListener('change', async () => {
    const file = uploadInput.files[0];
    uploadInput.value = '';
    if (!file || state.busy) return;
    state.busy = true;
    setStatus('Preparing the photo…');
    const body = await prepareUpload(file);
    setStatus('Looking at the Artefact… this can take up to a minute.');
    const res = await callServer('POST', '/api/artefact', body, { 'Content-Type': body.type || 'application/octet-stream' });
    state.busy = false;
    if (!res.ok) {
        setStatus([res.error, ...(res.details ?? [])].join(' '), true);
        return;
    }
    showThread(res.data.thread);
    setStatus('Circle a place with the brush, then drag the circle into your message.');
    refreshArtefactList();
});

// ---------- opening a saved Thread ----------

function clearPage() {
    arm(false);
    Object.assign(state, { threadId: null, photo: null, marks: new Map() });
    chatThread.replaceChildren();
    chatInput.replaceChildren();
    marksSvg.replaceChildren();
    artefact.hidden = true;
    chatInput.dataset.placeholder = 'Upload a photo of an Artefact to start.';
}

// On sign-in (or reload), open the most recently used Artefact's Thread as it was saved, or the
// Thread picked from the Artefact list. Opening waits while an upload or a send is under way.
async function openSaved(threadId = null) {
    if (state.busy) return;
    state.busy = true;
    setStatus('Opening your Artefact…');
    const res = await callServer('GET', threadId ? `/api/artefact?thread=${encodeURIComponent(threadId)}` : '/api/artefact');
    state.busy = false;
    refreshArtefactList();
    if (!res.ok) {
        setStatus(res.error, true);
        return;
    }
    if (res.data.thread) {
        showThread(res.data.thread);
        setStatus('');
    } else {
        clearPage();
        setStatus('Upload a photo of an Artefact to start.');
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

function pickArtefact(threadId) {
    if (threadId === state.threadId) return;
    if (state.busy) {
        setStatus('Wait for fCrit to finish, then open another Artefact.', true);
        return;
    }
    // Opening another Artefact clears the message box and any circle not yet sent.
    if (readMessage()) {
        setStatus('Send or clear your message first: opening another Artefact would lose it.', true);
        return;
    }
    openSaved(threadId);
}

// The tiles are placeholders until the list's visual design is settled.
function showArtefactList(artefacts) {
    listTiles.replaceChildren(
        ...artefacts.map((a) => {
            const li = document.createElement('li');
            const tile = document.createElement('button');
            tile.type = 'button';
            tile.className = 'artefact-list--tile';
            tile.textContent = dayLabel(a.lastUsed);
            tile.title = `Last used ${new Date(a.lastUsed).toLocaleString()}`;
            if (a.threadId === state.threadId) tile.setAttribute('aria-current', 'true');
            tile.addEventListener('click', () => pickArtefact(a.threadId));
            li.appendChild(tile);
            return li;
        }),
    );
    artefactList.hidden = artefacts.length === 0;
}

async function refreshArtefactList() {
    const res = await callServer('GET', '/api/artefacts');
    if (res.ok) showArtefactList(res.data.artefacts);
    // A list that won't load leaves the open Artefact usable; the next refresh tries again.
}

/** Show a Thread from the server: { threadId, photo, turns, marks } (a ThreadView, lib/api.mjs). */
function showThread({ threadId, photo, turns, marks }) {
    clearPage();
    Object.assign(state, { threadId, photo });
    chatInput.dataset.placeholder = 'What can you see? Circle a place with the brush, then drag the circle in here.';

    const scale = DISPLAY_LONG_EDGE / Math.max(photo.width, photo.height);
    artefact.style.width = `${photo.width * scale}px`;
    artefact.style.height = `${photo.height * scale}px`;
    marksSvg.setAttribute('viewBox', `0 0 ${photo.width} ${photo.height}`);
    photoImg.src = `data:image/jpeg;base64,${photo.b64}`;
    artefact.hidden = false;

    // Centre the Artefact in the viewport, wherever the canvas has been panned to.
    const vp = viewport.getBoundingClientRect();
    const wr = world.getBoundingClientRect();
    artefact.style.left = `${vp.left + (vp.width - photo.width * scale) / 2 - wr.left}px`;
    artefact.style.top = `${vp.top + (vp.height - photo.height * scale) / 2 - wr.top}px`;

    for (const m of marks) {
        state.marks.set(m.id, m);
        drawMark(m);
    }
    for (const t of turns) renderTurn(t, t.author === 'user' ? 'turn--user' : 'turn--ai', { scroll: false });
    chatThread.lastElementChild?.scrollIntoView({ block: 'end' });
}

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

function setDraft(id, isDraft) {
    markEl(id)?.classList.toggle('is-draft', isDraft);
}

// Hovering a circle inline lights up its circle on the Artefact.
function linkHover(el, id) {
    el.addEventListener('pointerenter', () => markEl(id)?.classList.add('is-hot'));
    el.addEventListener('pointerleave', () => markEl(id)?.classList.remove('is-hot'));
}

// Hovering a turn lights up every circle in it: the marks it made and those it references.
// Found afresh from what is under the pointer, so a turn taken off the page can't stay lit.
let hoveredTurn = null;
function lightTurn(turn) {
    if (turn === hoveredTurn) return;
    hoveredTurn = turn;
    marksSvg.querySelectorAll('.is-in-turn').forEach((g) => g.classList.remove('is-in-turn'));
    turn?.querySelectorAll('[data-mark-id]').forEach((el) => markEl(el.dataset.markId)?.classList.add('is-in-turn'));
}
document.addEventListener('pointerover', (e) => lightTurn(e.target.closest('#chat-thread > li')));
document.documentElement.addEventListener('pointerleave', () => lightTurn(null));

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

let armed = false;

function arm(on) {
    armed = on && !!state.photo;
    brush.setAttribute('aria-pressed', String(armed));
    viewport.classList.toggle('armed', armed); // stops panning (script.js)
    document.body.classList.toggle('freehand-drawing', armed);
}

brush.addEventListener('click', (e) => {
    e.preventDefault();
    if (!state.photo) {
        setStatus('Upload a photo of an Artefact first.', true);
        return;
    }
    arm(!armed);
});

(function drawing() {
    let points = null;
    let trail = null;

    marksSvg.addEventListener('pointerdown', (e) => {
        if (!armed) return;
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
        const mark = { id: crypto.randomUUID(), ...fitCircle(points), author: 'user', turn: null };
        trail.remove();
        points = trail = null;
        state.marks.set(mark.id, mark);
        drawMark(mark);
        arm(false);
        setStatus('Drag the circle into your message, where you mean it.');
    });
})();

// ---------- dragging a circle into the message ----------

function inlineMark(id, { editable }) {
    const mark = state.marks.get(id);
    const el = document.createElement('span');
    el.className = `inline-mark inline-mark--${mark?.author ?? 'user'}`;
    el.dataset.markId = id;
    el.contentEditable = 'false';
    el.textContent = '◯';
    el.title = editable ? 'A circle on the Artefact' : 'Drag into your message to point at this again';
    linkHover(el, id);
    if (!editable) makeMarkDraggable(el, id);
    return el;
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
    let range = caretRangeAt(x, y);
    if (!range || !chatInput.contains(range.startContainer)) {
        range = document.createRange();
        range.selectNodeContents(chatInput);
        range.collapse(false);
    }
    const el = inlineMark(id, { editable: true });
    range.insertNode(el);
    const space = document.createTextNode(' ');
    el.after(space);
    chatInput.focus();
    const sel = window.getSelection();
    sel.removeAllRanges();
    const after = document.createRange();
    after.setStartAfter(space);
    sel.addRange(after);
}

// Circles on the Artefact, and circles in sent turns, can be dragged into the message.
function makeMarkDraggable(el, id) {
    let ghost = null;

    el.addEventListener('pointerdown', (e) => {
        if (armed || e.button !== 0) return;
        e.preventDefault();
        e.stopPropagation(); // don't pan the canvas
        el.setPointerCapture(e.pointerId);
        ghost = inlineMark(id, { editable: true });
        ghost.classList.add('drag-ghost');
        document.body.appendChild(ghost);
        moveGhost(e);
    });

    const moveGhost = (e) => {
        ghost.style.left = `${e.clientX - 12}px`;
        ghost.style.top = `${e.clientY - 12}px`;
        ghost.classList.toggle('is-over-input', chatInput.contains(document.elementFromPoint(e.clientX, e.clientY)));
    };

    el.addEventListener('pointermove', (e) => {
        if (ghost) moveGhost(e);
    });

    el.addEventListener('pointerup', (e) => {
        if (!ghost) return;
        ghost.remove();
        ghost = null;
        if (chatInput.contains(document.elementFromPoint(e.clientX, e.clientY))) dropInlineMark(id, e.clientX, e.clientY);
    });
}

// ---------- composing and sending ----------

// The message as text with marks as {<markId>}. Typed braces become parentheses, so they can't
// be read as marks.
function readMessage() {
    let text = '';
    const walk = (node) => {
        for (const child of node.childNodes) {
            if (child.nodeType === Node.TEXT_NODE) text += child.textContent.replace(/\{/g, '(').replace(/\}/g, ')');
            else if (child.dataset?.markId) text += `{${child.dataset.markId}}`;
            else if (child.nodeName === 'BR') text += '\n';
            else {
                if (child.nodeName === 'DIV' && text) text += '\n';
                walk(child);
            }
        }
    };
    walk(chatInput);
    return text.replace(/ /g, ' ').trim();
}

// A sent turn: its words, with each mark as an inline circle where its author put it.
function renderTurn(turn, className, { scroll = true } = {}) {
    const li = document.createElement('li');
    li.className = className;
    for (const [i, piece] of turn.text.split(/\{([^{}]+)\}/).entries()) {
        if (i % 2) li.appendChild(inlineMark(piece, { editable: false }));
        else if (piece) li.appendChild(document.createTextNode(piece));
    }
    chatThread.appendChild(li);
    if (scroll) li.scrollIntoView({ block: 'end', behavior: 'smooth' });
    return li;
}

function renderError(error, details = []) {
    const li = document.createElement('li');
    li.className = 'turn--error';
    li.textContent = error;
    if (details.length) {
        const ul = document.createElement('ul');
        for (const d of details) {
            const item = document.createElement('li');
            item.textContent = d;
            ul.appendChild(item);
        }
        li.appendChild(ul);
    }
    chatThread.appendChild(li);
    li.scrollIntoView({ block: 'end', behavior: 'smooth' });
}

async function send() {
    if (state.busy) return;
    if (!state.photo) {
        setStatus('Upload a photo of an Artefact first.', true);
        return;
    }
    const message = readMessage();
    if (!message) return;

    chatThread.querySelectorAll('.turn--error, .turn--unsaved').forEach((li) => li.remove());
    const used = [...message.matchAll(/\{([^{}]+)\}/g)].map((m) => m[1]);
    const madeNow = [...new Set(used)].filter((id) => state.marks.get(id)?.turn === null);

    const draft = [...chatInput.childNodes];
    chatInput.replaceChildren();
    const userLi = renderTurn({ text: message }, 'turn--user');
    const pending = document.createElement('li');
    pending.className = 'turn--ai turn--pending';
    pending.textContent = 'fCrit is looking…';
    chatThread.appendChild(pending);
    state.busy = true;

    const marks = madeNow.map((id) => {
        const { cx, cy, r } = state.marks.get(id);
        return { id, cx, cy, r };
    });
    const res = await callServer('POST', '/api/turn', JSON.stringify({ threadId: state.threadId, message, marks }), {
        'Content-Type': 'application/json',
    });
    state.busy = false;
    pending.remove();

    // The user's turn is saved unless the request was refused outright.
    const userTurn = res.ok ? res.data.userTurn : res.data?.userTurn;
    if (userTurn) {
        for (const m of userTurn.marks) {
            state.marks.set(m.id, m);
            setDraft(m.id, false);
        }
        refreshArtefactList(); // a saved turn makes this Artefact the most recently used
    } else {
        // Nothing of this exchange is kept: the message goes back in the box to send again.
        userLi.remove();
        chatInput.replaceChildren(...draft);
    }
    if (res.status === 429) {
        // The daily turn limit: fCrit says so in its own voice. Nothing was saved, so the line
        // goes on the next send or reload, and the message waits in the box for tomorrow.
        renderTurn({ text: res.error }, 'turn--ai turn--unsaved');
        return;
    }
    if (!res.ok) {
        // If fCrit's reply could not be used, the user's words stay saved and they can write again.
        renderError(res.status === 401 ? 'You are signed out. Sign in again to carry on.' : res.error, res.details);
        return;
    }

    const { turn } = res.data;
    for (const m of turn.marks) {
        state.marks.set(m.id, m);
        drawMark(m);
    }
    renderTurn(turn, 'turn--ai');
    setStatus('');
}

watchSession({
    onSignedIn: () => openSaved(),
    onSignedOut: () => {
        clearPage();
        showArtefactList([]);
        setStatus('');
    },
});

chatInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        send();
    }
});
