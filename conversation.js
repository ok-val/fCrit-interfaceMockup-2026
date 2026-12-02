// The tracer bullet's conversation: upload a photo, circle places on the Artefact, drag circles
// into the message, send it, and show fCrit's turn with its circles inline and on the Artefact.
// One Thread, nothing saved: this page holds the photo, its Anatomy, the marks and the Thread,
// and sends them with each message (lib/api.mjs). Texts carry marks as {<markId>}.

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

const state = {
    photo: null, // { b64, width, height }
    anatomy: null, // never shown
    marks: new Map(), // id -> { id, cx, cy, r, author, turn }; turn is null until a sent message uses it
    thread: [], // [{ author, text }]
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

async function postJson(url, body, headers) {
    let res;
    try {
        res = await fetch(url, { method: 'POST', body, headers });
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
    return { ok: false, error: data?.error ?? `The server answered ${res.status}.`, details: data?.details ?? [] };
}

uploadInput.addEventListener('change', async () => {
    const file = uploadInput.files[0];
    uploadInput.value = '';
    if (!file || state.busy) return;
    state.busy = true;
    setStatus('Preparing the photo…');
    const body = await prepareUpload(file);
    setStatus('Looking at the Artefact… this can take up to a minute.');
    const res = await postJson('/api/artefact', body, { 'Content-Type': body.type || 'application/octet-stream' });
    state.busy = false;
    if (!res.ok) {
        setStatus([res.error, ...(res.details ?? [])].join(' '), true);
        return;
    }
    startArtefact(res.data);
});

function startArtefact({ photo, anatomy }) {
    Object.assign(state, { photo, anatomy, marks: new Map(), thread: [] });
    chatThread.replaceChildren();
    chatInput.replaceChildren();
    marksSvg.replaceChildren();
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

    setStatus('Circle a place with the brush, then drag the circle into your message.');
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
function renderTurn(turn, className) {
    const li = document.createElement('li');
    li.className = className;
    for (const [i, piece] of turn.text.split(/\{([^{}]+)\}/).entries()) {
        if (i % 2) li.appendChild(inlineMark(piece, { editable: false }));
        else if (piece) li.appendChild(document.createTextNode(piece));
    }
    chatThread.appendChild(li);
    li.scrollIntoView({ block: 'end', behavior: 'smooth' });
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

    chatThread.querySelectorAll('.turn--error').forEach((li) => li.remove());
    const turnNo = state.thread.length + 1;
    const used = [...message.matchAll(/\{([^{}]+)\}/g)].map((m) => m[1]);
    const madeNow = used.filter((id) => state.marks.get(id)?.turn === null);
    for (const id of madeNow) state.marks.get(id).turn = turnNo;

    const draft = [...chatInput.childNodes];
    chatInput.replaceChildren();
    const userLi = renderTurn({ text: message }, 'turn--user');
    const pending = document.createElement('li');
    pending.className = 'turn--ai turn--pending';
    pending.textContent = 'fCrit is looking…';
    chatThread.appendChild(pending);
    state.busy = true;

    const marks = [...state.marks.values()].filter((m) => m.turn !== null);
    const res = await postJson(
        '/api/turn',
        JSON.stringify({ photo: state.photo, anatomy: state.anatomy, marks, thread: state.thread, message }),
        { 'Content-Type': 'application/json' },
    );
    state.busy = false;
    pending.remove();

    if (!res.ok) {
        // Nothing of this exchange is kept: the message goes back in the box to send again.
        userLi.remove();
        for (const id of madeNow) state.marks.get(id).turn = null;
        chatInput.replaceChildren(...draft);
        renderError(res.error, res.details);
        return;
    }

    const { turn } = res.data;
    for (const id of madeNow) setDraft(id, false);
    for (const m of turn.marks) {
        state.marks.set(m.id, m);
        drawMark(m);
    }
    state.thread.push({ author: 'user', text: message }, { author: 'fcrit', text: turn.text });
    renderTurn(turn, 'turn--ai');
    setStatus('');
}

chatInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        send();
    }
});
