import { describe, expect, it } from 'vitest';

import defaultProperties from '../object-properties.js';
import menuItemsSection from './menu-items-section.js';

/**
 * Find a setting in a property panel definition.
 *
 * @param {object} node - The definition, or a part of it.
 * @param {string} ref - The setting's ref.
 * @returns {object | undefined} The setting's definition.
 */
function findSetting(node, ref) {
    if (!node || typeof node !== 'object') return undefined;
    if (node.ref === ref) return node;
    for (const child of Object.values(node)) {
        const found = findSetting(child, ref);
        if (found) return found;
    }
    return undefined;
}

describe.each(['bugReport', 'feedback'])('Payload structure for %s', (action) => {
    const setting = findSetting(menuItemsSection, `${action}.payloadStructure`);

    it('offers nested and flat, with nested as the default', () => {
        expect(setting.options.map((option) => option.value)).toEqual(['nested', 'flat']);
        expect(setting.defaultValue).toBe('nested');
    });

    it('is nested in new objects too', () => {
        for (const item of defaultProperties.menuItems) {
            expect(item[action].payloadStructure).toBe('nested');
        }
    });
});
