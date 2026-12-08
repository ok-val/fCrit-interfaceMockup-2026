// What the page tells the user, shown beside the control that caused it. Each place shows one message
// at a time, and takes no room when it has none (style.css). A confirmation fades once it is stale.
// An error stays until it is replaced or the user acts again in that place.

const STALE_AFTER = 6000; // ms
const FADE = 400; // ms, as in style.css

/**
 * @param {HTMLElement} el  where the messages show
 * @param {HTMLElement[]} regions  the parts of the page where acting again clears an error
 */
export function createMessages(el, regions) {
    let timer = null;
    let standing = ''; // what `say` last said: it is back when an error over it is cleared
    let shown = 0; // counts the messages, to tell one from the next
    let pressedOn = null; // the message that was showing when the press under way began

    function show(text, { isError = false } = {}) {
        clearTimeout(timer);
        shown++;
        el.textContent = text;
        el.classList.toggle('is-error', isError);
        el.classList.remove('is-fading');
    }

    function say(text) {
        standing = text;
        show(text);
    }

    const clear = () => say('');

    // Clearing a message can move what is below it, so an error waits for its press to be over. It
    // goes before the press's own handlers, and only if the press didn't cause it (a mouseup can).
    const actAgain = () => el.classList.contains('is-error') && show(standing);
    for (const region of regions) {
        region.addEventListener('pointerdown', () => (pressedOn = shown), true);
        region.addEventListener('click', (e) => (e.detail === 0 || pressedOn === shown) && actAgain(), true); // 0: from the keyboard
        region.addEventListener('input', actAgain, true);
    }

    return {
        clear,

        /** Something under way, or a standing hint: it stays until it is replaced. */
        say,

        error: (text) => show(text, { isError: true }),

        confirm(text) {
            clear();
            show(text);
            timer = setTimeout(() => {
                el.classList.add('is-fading');
                timer = setTimeout(clear, FADE);
            }, STALE_AFTER);
        },
    };
}
