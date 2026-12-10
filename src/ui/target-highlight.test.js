// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// The real logger reads build-time globals that only the bundler defines.
vi.mock('../util/logger', () => ({
    default: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import { clearHighlights, highlightElements, setObjectIdBadges } from './target-highlight.js';
import { highlightTooltipTarget } from '../property-panel/tooltips-section.js';
import { extensionState } from '../util/extension-state.js';

/** Let pending timers and promise callbacks run. */
const settle = async (ms = 0) => {
    await vi.advanceTimersByTimeAsync(ms);
};

/**
 * Put Qlik-like object elements on the page.
 *
 * @param {...string} ids - Object IDs.
 * @returns {HTMLElement[]} The elements.
 */
function addObjects(...ids) {
    return ids.map((id) => {
        const el = document.createElement('div');
        el.className = `qv-object qv-object-${id}`;
        document.body.appendChild(el);
        return el;
    });
}

const overlays = () => document.querySelectorAll('.hbqs-target-highlight');
const notice = () => document.querySelector('.hbqs-target-notice');
const badges = () => [...document.querySelectorAll('.hbqs-objid-badge')].map((b) => b.textContent);

beforeEach(() => {
    vi.useFakeTimers();
});

afterEach(() => {
    setObjectIdBadges('ext-1', false);
    setObjectIdBadges('ext-2', false);
    clearHighlights();
    document.body.innerHTML = '';
    extensionState.app = null;
    vi.useRealTimers();
});

describe('highlightElements', () => {
    it('draws one overlay per element and removes them after a few seconds', async () => {
        const els = addObjects('a', 'b');
        expect(highlightElements(els)).toBe(2);
        expect(overlays()).toHaveLength(2);
        await settle(3000);
        expect(overlays()).toHaveLength(0);
    });

    it('replaces a highlight that is still on screen', () => {
        const [a, b] = addObjects('a', 'b');
        highlightElements([a, b]);
        highlightElements([a]);
        expect(overlays()).toHaveLength(1);
    });

    it('removes the scroll and resize listeners of a highlight it replaces', () => {
        const [a] = addObjects('a');
        const added = vi.spyOn(window, 'addEventListener');
        const removed = vi.spyOn(window, 'removeEventListener');
        highlightElements([a]);
        highlightElements([a]);
        clearHighlights();
        const pairs = (spy) =>
            spy.mock.calls.filter(([type]) => type === 'scroll' || type === 'resize');
        expect(pairs(added)).toHaveLength(4);
        expect(pairs(removed)).toHaveLength(4);
        pairs(added).forEach(([type, fn]) => {
            expect(removed).toHaveBeenCalledWith(type, fn, ...(type === 'scroll' ? [true] : []));
        });
        added.mockRestore();
        removed.mockRestore();
    });

    it('scrolls a target cut off by its container into view and cuts the outline to it', () => {
        const container = document.createElement('div');
        container.style.overflow = 'auto';
        container.getBoundingClientRect = () => ({ top: 100, left: 0, bottom: 400, right: 500 });
        document.body.appendChild(container);
        const target = document.createElement('div');
        container.appendChild(target);
        target.getBoundingClientRect = () => ({
            top: 50,
            left: 10,
            bottom: 150,
            right: 110,
            width: 100,
            height: 100,
        });
        target.scrollIntoView = vi.fn();

        highlightElements([target]);
        expect(target.scrollIntoView).toHaveBeenCalled();
        const style = overlays()[0].style;
        expect(style.top).toBe('100px');
        expect(style.height).toBe('50px');
        expect(style.display).toBe('');
    });

    it('does not scroll a target that is wholly visible', () => {
        const [a] = addObjects('a');
        a.getBoundingClientRect = () => ({
            top: 10,
            left: 10,
            bottom: 60,
            right: 60,
            width: 50,
            height: 50,
        });
        a.scrollIntoView = vi.fn();
        highlightElements([a]);
        expect(a.scrollIntoView).not.toHaveBeenCalled();
    });

    it('highlights nothing for elements no longer on the page', () => {
        const [a] = addObjects('a');
        a.remove();
        expect(highlightElements([a])).toBe(0);
        expect(overlays()).toHaveLength(0);
    });
});

describe('highlightTooltipTarget', () => {
    it('highlights the target object', async () => {
        addObjects('abc', 'def');
        const count = await highlightTooltipTarget({ targetType: 'object', targetObjectId: 'def' });
        expect(count).toBe(1);
        expect(notice()).toBeNull();
    });

    it('says so when the target object is not on the sheet', async () => {
        addObjects('abc');
        const count = await highlightTooltipTarget({ targetType: 'object', targetObjectId: 'zzz' });
        expect(count).toBe(0);
        expect(notice()?.textContent).toContain('zzz');
    });

    it('asks for an object when none is selected', async () => {
        await highlightTooltipTarget({ targetType: 'object', targetObjectId: '' });
        expect(notice()?.textContent).toMatch(/select a target object/i);
    });

    it('highlights the first element a CSS selector matches, as the tooltip uses', async () => {
        const [a] = addObjects('a', 'b');
        a.getBoundingClientRect = () => ({
            top: 5,
            left: 6,
            bottom: 13,
            right: 13,
            width: 7,
            height: 8,
        });
        const count = await highlightTooltipTarget({
            targetType: 'css',
            targetCssSelector: '.qv-object',
        });
        expect(count).toBe(1);
        expect(overlays()[0].style.top).toBe('5px');
        expect(notice()?.textContent).toMatch(/^2 elements match/);
    });

    it('evaluates a CSS selector given as an expression', async () => {
        addObjects('a', 'b');
        const app = {
            createSessionObject: vi.fn(async () => ({
                id: 'tmp',
                getLayout: async () => ({ value: '.qv-object-b' }),
            })),
            destroySessionObject: vi.fn(async () => {}),
        };
        const count = await highlightTooltipTarget(
            { targetType: 'css', targetCssSelector: { qStringExpression: { qExpr: "'x'" } } },
            {},
            { app }
        );
        expect(count).toBe(1);
        expect(app.createSessionObject).toHaveBeenCalled();
    });

    it('says so when a CSS selector expression cannot be evaluated', async () => {
        const count = await highlightTooltipTarget(
            { targetType: 'css', targetCssSelector: { qStringExpression: { qExpr: 'bad(' } } },
            {},
            {}
        );
        expect(count).toBe(0);
        expect(notice()?.textContent).toMatch(/“=bad\(” could not be evaluated/);
    });

    it('falls back to the target object when the CSS selector is empty, as the tooltip does', async () => {
        addObjects('abc');
        const count = await highlightTooltipTarget({
            targetType: 'css',
            targetCssSelector: '',
            targetObjectId: 'abc',
        });
        expect(count).toBe(1);
        expect(notice()?.textContent).toMatch(/CSS selector is empty.*abc/);
    });

    it('says so when a CSS selector expression evaluates to nothing', async () => {
        const app = {
            createSessionObject: vi.fn(async () => ({
                id: 'tmp',
                getLayout: async () => ({ value: '' }),
            })),
            destroySessionObject: vi.fn(async () => {}),
        };
        const count = await highlightTooltipTarget(
            { targetType: 'css', targetCssSelector: { qStringExpression: { qExpr: 'vSel' } } },
            {},
            { app }
        );
        expect(count).toBe(0);
        expect(notice()?.textContent).toMatch(/“=vSel” evaluates to nothing/);
    });

    it('reports an invalid CSS selector instead of throwing', async () => {
        const count = await highlightTooltipTarget({
            targetType: 'css',
            targetCssSelector: '[[nope',
        });
        expect(count).toBe(0);
        expect(notice()?.textContent).toMatch(/not a valid CSS selector/);
    });
});

describe('setObjectIdBadges', () => {
    const source = (ids) => ({
        listObjects: vi.fn(async () => ids.map((id) => ({ value: id, label: `Title ${id}` }))),
        getSelector: (id) => `.qv-object-${id}`,
    });

    it('shows each object ID on its element and removes them when turned off', async () => {
        addObjects('abc', 'def');
        setObjectIdBadges('ext-1', true, source(['abc', 'def']));
        await settle(10);
        expect(badges().sort()).toEqual(['abc', 'def']);
        expect(document.querySelector('.qv-object-abc .hbqs-objid-badge').title).toBe('Title abc');

        setObjectIdBadges('ext-1', false);
        expect(badges()).toEqual([]);
        expect(document.querySelectorAll('.hbqs-objid-host')).toHaveLength(0);
    });

    it('keeps badges while another extension object still wants them', async () => {
        addObjects('abc');
        setObjectIdBadges('ext-1', true, source(['abc']));
        setObjectIdBadges('ext-2', true, source(['abc']));
        await settle(10);
        setObjectIdBadges('ext-1', false);
        await settle(10);
        expect(badges()).toEqual(['abc']);
    });

    it('puts a badge back after the object is rendered again', async () => {
        const [el] = addObjects('abc');
        const src = source(['abc']);
        setObjectIdBadges('ext-1', true, src);
        await settle(10);

        el.remove();
        addObjects('abc');
        await settle(500);
        expect(badges()).toEqual(['abc']);
        // Same objects on the page: the list is not fetched again.
        expect(src.listObjects).toHaveBeenCalledTimes(1);
    });

    it('fetches the list again when an object is swapped for another', async () => {
        const [el] = addObjects('abc');
        const src = source(['abc']);
        setObjectIdBadges('ext-1', true, src);
        await settle(10);

        src.listObjects.mockImplementation(async () => [{ value: 'xyz', label: 'Title xyz' }]);
        el.remove();
        addObjects('xyz');
        await settle(500);
        expect(src.listObjects).toHaveBeenCalledTimes(2);
        expect(badges()).toEqual(['xyz']);
    });

    it('does not believe an empty list while the page has objects', async () => {
        addObjects('abc');
        const src = source(['abc']);
        src.listObjects.mockImplementationOnce(async () => []);
        setObjectIdBadges('ext-1', true, src);
        await settle(10);
        expect(badges()).toEqual([]);

        await settle(2500);
        expect(src.listObjects).toHaveBeenCalledTimes(2);
        expect(badges()).toEqual(['abc']);
    });

    it('keeps one fetch going while the page changes, instead of starting over', async () => {
        addObjects('abc');
        let resolve;
        const src = source(['abc']);
        src.listObjects.mockImplementationOnce(
            () => new Promise((r) => (resolve = () => r([{ value: 'abc', label: 'Title abc' }])))
        );
        setObjectIdBadges('ext-1', true, src);
        await settle(10);

        // Unrelated changes on the page while the fetch is running.
        for (let i = 0; i < 3; i += 1) {
            document.body.appendChild(document.createElement('p'));
            await settle(400);
        }
        expect(src.listObjects).toHaveBeenCalledTimes(1);

        resolve();
        await settle(10);
        expect(badges()).toEqual(['abc']);
    });
});
