// The tutorial: a few steps on how the screen works, shown on arrival and from the "?" button.

const STEPS = [
    {
        title: 'A Thread lives in its bubble',
        text: 'Each Thread is a bubble on the canvas, beside the Artefact, listing the phrases kept from it. Click the top of a bubble to expand it, so you can read it and write in it. One Thread is expanded at a time: it stays put while you pan the canvas, and you can drag it by its title bar. Its Collapse button, at the top right, or a press on the canvas, puts it back. The button at the bottom of the canvas starts a new Thread.',
    },
    {
        title: 'Circle a place as you write',
        text: 'In an expanded Thread, press the brush in the message box and draw round a place on the Artefact. The circle goes into your message where your caret was. Delete it there to remove it. Press Enter to send. A circle on the Artefact, new or from an earlier turn, can be dragged into your message, to point at that place again. A message you haven\'t sent waits in its Thread, and its bubble says "unsent message".',
    },
    {
        title: 'Keep a phrase as an Insight',
        text: 'Select a phrase in an expanded Thread, yours or fCrit\'s, and press "Keep as Insight" beside it. It is kept and listed on the Thread\'s bubble. To keep several, press the highlighter in the message box: while it is on, each phrase you select is kept at once. Press it again to turn it off. Hover an Insight, or a turn, to see the circles it is about. Click it to remove it.',
    },
    {
        title: 'Look back with the Timeline',
        text: 'The bar along the bottom says which stretch of time the canvas is showing. Coming back to an Artefact shows its last two sittings: press "Show everything" for the rest, or "Today only" to start from the bare Artefact. Open the Timeline to click a month or drag across a stretch.',
    },
];

const dialog = document.getElementById('tutorial--dialog');

function iconButton(className, icon) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = className;
    const span = document.createElement('span');
    span.className = 'material-symbols-outlined';
    span.textContent = icon;
    button.appendChild(span);
    return button;
}

function showStep(n) {
    const { title, text } = STEPS[n];
    const isLast = n === STEPS.length - 1;
    const h1 = document.createElement('h1');
    const p = document.createElement('p');
    h1.textContent = title;
    p.textContent = text;

    const back = iconButton('btn--back', 'arrow_back_ios');
    back.setAttribute('aria-label', 'Back');
    back.disabled = n === 0;
    back.addEventListener('click', () => showStep(n - 1));

    const next = iconButton('btn--next', 'arrow_forward_ios');
    next.setAttribute('aria-label', 'Next');
    next.disabled = isLast;
    next.addEventListener('click', () => showStep(n + 1));

    const close = isLast ? iconButton('btn--done', 'check') : document.createElement('button');
    if (isLast) {
        close.setAttribute('aria-label', 'Done');
    } else {
        close.type = 'button';
        close.className = 'btn--skip';
        close.textContent = 'Skip';
    }
    close.addEventListener('click', () => dialog.close());

    const panel = document.createElement('div');
    panel.className = 'btn--panel';
    panel.replaceChildren(back, next, close);
    dialog.replaceChildren(h1, p, panel);
}

function showTutorial() {
    showStep(0);
    if (!dialog.open) dialog.showModal();
}

document.getElementById('btn--showTut').addEventListener('click', showTutorial);

// On arrival. If the sign-in dialog (auth.js) got there first, the tutorial waits for it to close
// rather than cover it.
const signIn = document.getElementById('sign-in');
if (signIn.open) signIn.addEventListener('close', showTutorial, { once: true });
else showTutorial();
