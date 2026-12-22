/**
 * How the values of a bug report or feedback are arranged in the JSON that is
 * sent to the webhook.
 */

/** The choices in the property panel's "Payload structure" dropdowns. */
export const PAYLOAD_STRUCTURE_OPTIONS = [
    { value: 'nested', label: 'Nested (fields inside "context")' },
    { value: 'flat', label: 'Flat (all fields at the top level)' },
];

export const DEFAULT_PAYLOAD_STRUCTURE = 'nested';

/**
 * Arrange the values of a report as one payload.
 *
 * The flat structure is for receivers that take one value per column and reject
 * names they don't know. So it has no `timestamp` of its own: only the
 * timestamp field, if that is included, under the key name chosen for it.
 *
 * @param {string} [structure] - `'flat'`; anything else gives the nested structure.
 * @param {object} values - The report's values.
 * @param {string} values.timestamp - When the report was made.
 * @param {Record<string, string>} values.context - Included context fields, by key name.
 * @param {object} values.entered - What the user entered. In the flat structure
 *   it wins over a context field with the same key name.
 * @returns {object} The payload.
 */
export function arrangePayload(structure, { timestamp, context, entered }) {
    if (structure === 'flat') return { ...context, ...entered };
    return { timestamp, context, ...entered };
}
