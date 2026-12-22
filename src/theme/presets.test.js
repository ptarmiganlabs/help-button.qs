import { describe, expect, it } from 'vitest';

import { PRESETS, withThemedTooltips } from './presets.js';

/** Freeze a value and everything in it, as a stand-in for a layout nobody may change. */
function deepFreeze(value) {
    if (value && typeof value === 'object') {
        Object.values(value).forEach(deepFreeze);
        Object.freeze(value);
    }
    return value;
}

describe('withThemedTooltips', () => {
    it("gives an unthemed tooltip the preset's colors without changing the layout", () => {
        const layout = deepFreeze({
            themePreset: 'corporateBlue',
            menuItems: [{ label: 'Docs' }],
            tooltips: [{ tooltipLabel: 'New', iconColor: { color: '#123456' } }],
        });

        const themed = withThemedTooltips(layout);

        expect(themed.tooltips[0]).toMatchObject({
            tooltipLabel: 'New',
            ...PRESETS.corporateBlue.tooltipDefaults,
        });
        expect(themed.menuItems).toBe(layout.menuItems);
        expect(layout.tooltips[0]).toEqual({
            tooltipLabel: 'New',
            iconColor: { color: '#123456' },
        });
    });

    it("keeps the colors of a tooltip that already has the preset's marker", () => {
        const own = { iconColor: { color: '#123456' }, _themedPreset: 'corporateBlue' };
        const layout = deepFreeze({ themePreset: 'corporateBlue', tooltips: [own, {}] });

        const themed = withThemedTooltips(layout);

        expect(themed.tooltips[0]).toEqual(own);
        expect(themed.tooltips[1]).toMatchObject(PRESETS.corporateBlue.tooltipDefaults);
    });

    it.each([
        [
            'every tooltip is themed',
            { themePreset: 'default', tooltips: [{ _themedPreset: 'default' }] },
        ],
        ['there is no preset', { tooltips: [{}] }],
        ['the preset is unknown', { themePreset: 'nope', tooltips: [{}] }],
        ['there are no tooltips', { themePreset: 'default' }],
    ])('returns the layout itself when %s', (_, layout) => {
        expect(withThemedTooltips(deepFreeze(layout))).toBe(layout);
    });
});
