// Drafts: each Thread's unsent message, with the circles drawn for it, from the first keystroke
// until the server has saved it as a turn. A draft holds a circle only while its message contains
// it. They are kept in this browser only: never sent to the server, there after a reload, and
// cleared on sign-out.
//
// The page says what happened (write, send, saved, notSaved, loaded) and asks what to show (of,
// has). A message that was sent is "on its way": it stays in its draft, out of the message box,
// until the page says whether it was saved, so a reload before then doesn't lose it.

import { markIds } from '../shared/turn-text.mjs';

const KEY = 'fcrit:drafts';

/**
 * @typedef {{ id: string, cx: number, cy: number, r: number }} Circle
 * @typedef {{ sending: string | null, text: string, marks: Circle[] }} Draft
 *   sending: the message on its way, if any. text: the message in the box as it was typed, with
 *   marks as {<markId>}. marks: the circles of either that no saved turn uses yet.
 *
 * @param {Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>} storage  the browser's localStorage
 */
export function createDrafts(storage) {
    // threadId -> the message this page sent, while the server has not yet said whether it was
    // saved. One on its way from before a reload will never be told: `loaded` settles it.
    const awaited = new Map();

    // Every draft, once the browser could not keep them (storage switched off, or full): from then
    // on they are held here instead, so writing and sending still work, until the page is left.
    let unkept = null;

    function read() {
        if (unkept) return unkept;
        try {
            return JSON.parse(storage.getItem(KEY)) ?? {};
        } catch {
            return {};
        }
    }

    // The circles a message uses, in the order it first points at each.
    const usedBy = (message, marks) => [...new Set(markIds(message))].map((id) => marks.find((circle) => circle.id === id)).filter(Boolean);

    // A draft holds a circle only while the message in the box, or the one on its way, contains it.
    const paired = ({ sending, text, marks }) => {
        const used = usedBy(`${sending ?? ''}${text}`, marks);
        return { sending, text, marks: marks.filter((circle) => used.includes(circle)) };
    };

    /** @returns {Draft} */
    function draftIn(drafts, threadId) {
        const { sending = null, text = '', marks = [] } = drafts[threadId] ?? {};
        return paired({ sending, text, marks });
    }

    const isDraft = ({ sending, text }) => !!sending || !!text.trim();

    // Change one Thread's draft. An empty one, or one of only spaces, is no draft.
    function change(threadId, how) {
        const drafts = read();
        const { sending, text, marks } = paired(how(draftIn(drafts, threadId)));
        if (isDraft({ sending, text })) drafts[threadId] = { ...(sending && { sending }), text, marks };
        else delete drafts[threadId];
        const kept = JSON.stringify(drafts);
        try {
            storage.setItem(KEY, kept);
            if (!unkept && storage.getItem(KEY) !== kept) unkept = drafts; // dropped without a word
        } catch {
            unkept = drafts;
        }
    }

    const asSaved = ({ sending, text, marks }) => {
        const used = sending ? usedBy(sending, marks) : [];
        return { sending: null, text, marks: marks.filter((circle) => !used.includes(circle)) };
    };
    const asNotSaved = ({ sending, text, marks }) => ({ sending: null, text: [sending, text].filter(Boolean).join(' '), marks });

    return {
        /** @returns {Draft} a Thread's draft, empty if it has none */
        of(threadId) {
            return draftIn(read(), threadId);
        },

        /** Whether a Thread has a draft: a message in the box, or one on its way. */
        has(threadId) {
            return isDraft(draftIn(read(), threadId));
        },

        /**
         * The user typed, drew or deleted: the message box now reads `text`, and `marks` are the
         * circles drawn for this draft. Those the message does not contain are not kept.
         */
        write(threadId, { text, marks }) {
            change(threadId, ({ sending }) => ({ sending, text, marks }));
        },

        /**
         * The user sent the message in the box: it is on its way, and the box is empty.
         * @returns {{ message: string, marks: Circle[] } | null} what to send, without the spaces
         *   at its ends and with the circles it uses, or null if there is no message or one is on
         *   its way already
         */
        send(threadId) {
            const { sending, text, marks } = draftIn(read(), threadId);
            const message = text.trim();
            if (sending || !message) return null;
            change(threadId, () => ({ sending: message, text: '', marks }));
            awaited.set(threadId, message);
            return { message, marks: usedBy(message, marks) };
        },

        /** The server saved the message on its way as a turn: it leaves the draft, with its circles. */
        saved(threadId) {
            const message = awaited.get(threadId);
            awaited.delete(threadId);
            change(threadId, (draft) => {
                if (draft.sending || !message) return asSaved(draft);
                // Another tab of this browser loaded the Thread meanwhile, and put the message back
                // in its text.
                const text = draft.text.startsWith(message) ? draft.text.slice(message.length).trimStart() : draft.text;
                return asSaved({ ...draft, sending: message, text });
            });
        },

        /** The server did not save the message on its way: it goes back before what was written since. */
        notSaved(threadId) {
            awaited.delete(threadId);
            change(threadId, asNotSaved);
        },

        /**
         * The page loaded a Thread's turns. A message on its way from before a reload was saved if
         * it is the user's last turn, and goes back in the box if not.
         * @param {string | null} lastUserText  the text of the user's last turn in the Thread, if any
         */
        loaded(threadId, lastUserText) {
            if (awaited.has(threadId) || !draftIn(read(), threadId).sending) return;
            change(threadId, (draft) => (draft.sending === lastUserText ? asSaved(draft) : asNotSaved(draft)));
        },

        /** Forget every Thread's draft. */
        clear() {
            awaited.clear();
            if (unkept) unkept = {};
            try {
                storage.removeItem(KEY);
            } catch {
                // Nothing to forget
            }
        },
    };
}
