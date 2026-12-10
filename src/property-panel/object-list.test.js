// @vitest-environment jsdom

import { describe, expect, it, vi } from 'vitest';

// The real logger reads build-time globals that only the bundler defines.
vi.mock('../util/logger', () => ({
    default: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import getObjectList from './object-list.js';

/** A fake app with two titled objects and one untitled one, no sheet in the URL. */
function fakeApp() {
    return {
        getAllInfos: vi.fn(async () => [
            { qId: 'bbb', qType: 'filterpane', qTitle: 'Region' },
            { qId: 'aaa', qType: 'filterpane', qTitle: 'Region' },
            { qId: 'ccc', qType: 'kpi', qTitle: '' },
        ]),
        getObject: vi.fn(async () => {
            throw new Error('no layout');
        }),
    };
}

describe('getObjectList', () => {
    it('labels entries "Title (type)" by default', async () => {
        const items = await getObjectList(null, { app: fakeApp(), properties: {} });
        expect(items.map((i) => i.label)).toEqual([
            'ccc (kpi)',
            'Region (filterpane)',
            'Region (filterpane)',
        ]);
    });

    it('puts the ID first when object IDs are shown, keeping the title order', async () => {
        const items = await getObjectList(null, {
            app: fakeApp(),
            properties: { tooltipShowObjectIds: true },
        });
        expect(items.map((i) => i.label)).toEqual([
            'ccc (kpi)',
            'bbb · Region (filterpane)',
            'aaa · Region (filterpane)',
        ]);
        expect(items.map((i) => i.value)).toEqual(['ccc', 'bbb', 'aaa']);
    });
});
