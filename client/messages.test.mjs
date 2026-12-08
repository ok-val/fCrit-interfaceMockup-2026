import assert from 'node:assert/strict';
import { beforeEach, mock, test } from 'node:test';
import { createMessages } from './messages.mjs';

const LONG = 60_000;
let el, region, messages;

// Stand-ins for the two elements: where messages show, and where the user acts.
beforeEach(() => {
    mock.timers.reset();
    mock.timers.enable({ apis: ['setTimeout'] });
    const classes = new Set();
    el = {
        textContent: '',
        classList: {
            add: (c) => classes.add(c),
            remove: (c) => classes.delete(c),
            contains: (c) => classes.has(c),
            toggle: (c, on) => (on ? classes.add(c) : classes.delete(c)),
        },
    };
    region = new EventTarget();
    messages = createMessages(el, [region]);
});

const act = (type, detail = 1) => region.dispatchEvent(Object.assign(new Event(type), { detail }));

test('a confirmation fades once it is stale', () => {
    messages.confirm('Done.');
    mock.timers.tick(1000);
    assert.equal(el.textContent, 'Done.');
    mock.timers.tick(LONG);
    mock.timers.tick(LONG); // the fade itself
    assert.equal(el.textContent, '');
});

test('something under way, and an error, stay', () => {
    for (const kind of ['say', 'error']) {
        messages[kind]('Still here.');
        mock.timers.tick(LONG);
        assert.equal(el.textContent, 'Still here.');
    }
});

test('a message that replaces a confirmation does not fade in its place', () => {
    messages.confirm('Done.');
    mock.timers.tick(1000);
    messages.error('Not done.');
    mock.timers.tick(LONG);
    mock.timers.tick(LONG);
    assert.equal(el.textContent, 'Not done.');
});

test('acting again clears an error', () => {
    for (const [type, detail] of [['click', 1], ['input', 0], ['click', 0]]) {
        messages.error('Not done.');
        act('pointerdown');
        act(type, detail);
        assert.equal(el.textContent, '', type);
    }
});

test('acting again leaves what is under way', () => {
    messages.say('Looking…');
    act('click', 0);
    assert.equal(el.textContent, 'Looking…');
});

test('what is under way is back once an error over it is cleared', () => {
    messages.say('Looking…');
    messages.error('Wait.');
    act('click', 0);
    assert.equal(el.textContent, 'Looking…');
});

test('an error stays put while a press is under way', () => {
    messages.error('Not done.');
    act('pointerdown');
    assert.equal(el.textContent, 'Not done.');
});

test("an error a press has just caused outlives that press's click", () => {
    messages.error('One turn at a time.');
    act('pointerdown');
    messages.error('One turn at a time.');
    act('click', 1);
    assert.equal(el.textContent, 'One turn at a time.');
});
