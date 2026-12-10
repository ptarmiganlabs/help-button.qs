// @vitest-environment jsdom

import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

// The real logger reads build-time globals that only the bundler defines.
vi.mock('../util/logger', () => ({
    default: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import { positionPopup } from './tooltip-hover.js';

const WINDOW_HEIGHT = 600;
const WINDOW_WIDTH = 1000;

/**
 * Build an element whose getBoundingClientRect returns the given box.
 * jsdom does no layout, so every size here is stated rather than measured.
 *
 * @param {{ top: number, left: number, width: number, height: number }} box - The element's box.
 * @returns {HTMLElement} The element.
 */
function boxed({ top, left, width, height }) {
    const el = document.createElement('div');
    el.getBoundingClientRect = () => ({
        top,
        left,
        width,
        height,
        bottom: top + height,
        right: left + width,
    });
    return el;
}

/**
 * Position a popup of the given height for a 20×20 icon at the given top.
 *
 * @param {number} iconTop - The icon's top edge.
 * @param {number} popupHeight - The popup's natural height.
 * @returns {{ top: number, maxHeight: string }} Where it was put, and any height cap.
 */
function place(iconTop, popupHeight) {
    const icon = boxed({ top: iconTop, left: 490, width: 20, height: 20 });
    const popup = boxed({ top: 0, left: 0, width: 300, height: popupHeight });
    positionPopup(popup, icon);
    return { top: parseFloat(popup.style.top), maxHeight: popup.style.maxHeight };
}

const original = { innerHeight: window.innerHeight, innerWidth: window.innerWidth };

beforeEach(() => {
    window.innerHeight = WINDOW_HEIGHT;
    window.innerWidth = WINDOW_WIDTH;
});

afterAll(() => {
    window.innerHeight = original.innerHeight;
    window.innerWidth = original.innerWidth;
});

describe('positionPopup', () => {
    it('puts a popup that fits below the icon, uncapped', () => {
        // Icon bottom 120, gap 8.
        expect(place(100, 200)).toEqual({ top: 128, maxHeight: '' });
    });

    it('puts a popup above when only the space above is big enough', () => {
        // Icon top 500; 200 tall, gap 8 → top 292.
        expect(place(500, 200)).toEqual({ top: 292, maxHeight: '' });
    });

    it('caps a popup taller than the room below and keeps it inside the window', () => {
        // Icon bottom 120: room below = 600 - 120 - 8 - 8 = 464.
        const { top, maxHeight } = place(100, 900);
        expect(top).toBe(128);
        expect(maxHeight).toBe('464px');
        expect(top + parseFloat(maxHeight)).toBeLessThanOrEqual(WINDOW_HEIGHT);
    });

    it('caps a popup taller than the room above and keeps it inside the window', () => {
        // Icon top 500: room above = 500 - 8 - 8 = 484; room below = 600 - 520 - 16 = 64.
        const { top, maxHeight } = place(500, 900);
        expect(maxHeight).toBe('484px');
        expect(top).toBe(8);
    });

    it('still clamps the popup horizontally', () => {
        const icon = boxed({ top: 100, left: 990, width: 20, height: 20 });
        const popup = boxed({ top: 0, left: 0, width: 300, height: 100 });
        positionPopup(popup, icon);
        expect(parseFloat(popup.style.left)).toBe(WINDOW_WIDTH - 300 - 8);
    });
});
