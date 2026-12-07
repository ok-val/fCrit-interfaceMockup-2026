// Drafts: each Thread's unsent message, with the circles drawn for it, whether dragged into the
// message yet or not. They are kept in this browser only: never sent to the server, there after a
// reload, and cleared on sign-out.

const KEY = 'fcrit:drafts';

/**
 * @typedef {{ text: string, marks: Array<{ id: string, cx: number, cy: number, r: number }> }} Draft
 *   text: the message, with marks as {<markId>}. marks: the circles not yet sent.
 *
 * @param {Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>} storage  the browser's localStorage
 */
export function createDrafts(storage) {
    // What can't be read or kept (storage switched off, or full) is no draft: writing still works.
    function read() {
        try {
            return JSON.parse(storage.getItem(KEY)) ?? {};
        } catch {
            return {};
        }
    }

    return {
        /** @returns {Draft} a Thread's draft, empty if it has none */
        of(threadId) {
            return read()[threadId] ?? { text: '', marks: [] };
        },

        /** Whether a Thread has an unsent message or circle. */
        has(threadId) {
            return threadId in read();
        },

        /** Keep a Thread's draft in place of the one before. An empty one is no draft. */
        keep(threadId, { text, marks }) {
            const drafts = read();
            if (text || marks.length) drafts[threadId] = { text, marks };
            else delete drafts[threadId];
            try {
                storage.setItem(KEY, JSON.stringify(drafts));
            } catch {
                // Not kept
            }
        },

        /** Forget every Thread's draft. */
        clear() {
            try {
                storage.removeItem(KEY);
            } catch {
                // Nothing to forget
            }
        },
    };
}
