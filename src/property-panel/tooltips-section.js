/**
 * Tooltips (icon-on-object with hover + click dialog) — property panel section.
 *
 * @module property-panel/tooltips-section
 */

import { toPickerObj } from '../util/color';
import { ICON_NAMES } from '../ui/icons';
import { openMarkdownEditorDialog } from '../ui/markdown-editor-dialog';
import { highlightElements, showTargetNotice } from '../ui/target-highlight';
import { getPlatformAdapter } from '../platform/index';
import { extensionState } from '../util/extension-state';
import logger from '../util/logger';
import {
    evaluateStringExpression,
    isExpressionText,
    readStringProperty,
    writeStringProperty,
} from '../util/string-expression';

/**
 * Maximum number of characters typed into a tooltip's hover content. Room
 * for a formatted paragraph or a short list; longer help belongs in the
 * click dialog. The hover popup scrolls when its content is taller than it.
 */
export const HOVER_CONTENT_MAX_LENGTH = 2048;

/** Maximum number of characters typed into a tooltip's click-dialog content. */
export const DIALOG_CONTENT_MAX_LENGTH = 16384;

/**
 * Build the Tooltips property-panel section definition.
 *
 * @param {Function} getObjectList - Async function for populating the object dropdown.
 * @returns {object} Tooltips section definition.
 */
export default function tooltipsSection(getObjectList) {
    return {
        type: 'items',
        label: 'Tooltips',
        items: {
            tooltipsInfo: {
                component: 'text',
                label: 'Attach tooltip icons to chart objects or CSS selectors. Hover shows content; click opens a detail dialog.',
            },
            tooltipShowObjectIds: {
                ref: 'tooltipShowObjectIds',
                label: 'Show object IDs',
                type: 'boolean',
                component: 'switch',
                defaultValue: false,
                options: [
                    { value: true, label: 'On' },
                    { value: false, label: 'Off' },
                ],
            },
            tooltipShowObjectIdsInfo: {
                component: 'text',
                label: 'While the sheet is edited, each object shows its ID in its bottom-left corner, and the Target object list starts each entry with the ID. Never shown to app users.',
                show: (data) => data?.tooltipShowObjectIds === true,
            },
            tooltips: {
                ref: 'tooltips',
                label: 'Tooltip Items',
                type: 'array',
                allowAdd: true,
                allowRemove: true,
                allowMove: true,
                allowDuplicate: true,
                addTranslation: 'Add Tooltip',
                itemTitleRef: 'tooltipLabel',
                items: {
                    tooltipLabel: {
                        ref: 'tooltipLabel',
                        label: 'Label (display name)',
                        type: 'string',
                        expression: 'optional',
                        defaultValue: 'New tooltip',
                        maxlength: 128,
                    },
                    targetType: {
                        ref: 'targetType',
                        label: 'Target type',
                        type: 'string',
                        component: 'dropdown',
                        defaultValue: 'object',
                        options: [
                            { value: 'object', label: 'Qlik Sense object' },
                            { value: 'css', label: 'CSS selector' },
                        ],
                    },
                    targetObjectId: {
                        ref: 'targetObjectId',
                        label: 'Target object',
                        type: 'string',
                        component: 'dropdown',
                        defaultValue: '',
                        options: getObjectList,
                        show: (item) => item.targetType !== 'css',
                    },
                    targetCssSelector: {
                        ref: 'targetCssSelector',
                        label: 'CSS selector',
                        type: 'string',
                        expression: 'optional',
                        defaultValue: '',
                        maxlength: 512,
                        show: (item) => item.targetType === 'css',
                    },
                    highlightTargetBtn: {
                        label: 'Highlight target on sheet',
                        component: 'button',
                        async action(item, handler, args) {
                            await highlightTooltipTarget(item, handler, args);
                        },
                    },
                    showCondition: {
                        ref: 'showCondition',
                        label: 'Show condition',
                        type: 'string',
                        expression: 'optional',
                        defaultValue: '',
                    },

                    // -- Icon appearance --
                    iconAppearance: {
                        component: 'expandable-items',
                        label: 'Icon Appearance',
                        items: {
                            iconMain: {
                                type: 'items',
                                label: 'Icon',
                                items: {
                                    iconName: {
                                        ref: 'iconName',
                                        label: 'Icon',
                                        type: 'string',
                                        component: 'dropdown',
                                        defaultValue: 'info',
                                        options: ICON_NAMES.filter(
                                            (n) => n !== 'close' && n !== 'send'
                                        ).map((n) => ({
                                            value: n,
                                            label:
                                                n.charAt(0).toUpperCase() +
                                                n.slice(1).replace('-', ' '),
                                        })),
                                    },
                                    iconSize: {
                                        ref: 'iconSize',
                                        label: 'Icon size (px)',
                                        type: 'number',
                                        expression: 'optional',
                                        defaultValue: 20,
                                        min: 1,
                                        max: 80,
                                    },
                                    iconPosition: {
                                        ref: 'iconPosition',
                                        label: 'Position on target',
                                        type: 'string',
                                        component: 'dropdown',
                                        defaultValue: 'top-right',
                                        options: [
                                            { value: 'top-left', label: 'Top left' },
                                            { value: 'top-center', label: 'Top center' },
                                            { value: 'top-right', label: 'Top right' },
                                            { value: 'center-left', label: 'Center left' },
                                            { value: 'center-right', label: 'Center right' },
                                            { value: 'bottom-left', label: 'Bottom left' },
                                            { value: 'bottom-center', label: 'Bottom center' },
                                            { value: 'bottom-right', label: 'Bottom right' },
                                            { value: 'percentage', label: 'Percentage' },
                                        ],
                                    },
                                    iconPositionX: {
                                        ref: 'iconPositionX',
                                        label: 'Horizontal position (%)',
                                        type: 'number',
                                        expression: 'optional',
                                        defaultValue: 80,
                                        min: 0,
                                        max: 100,
                                        show: (item) => item.iconPosition === 'percentage',
                                    },
                                    iconPositionY: {
                                        ref: 'iconPositionY',
                                        label: 'Vertical position (%)',
                                        type: 'number',
                                        expression: 'optional',
                                        defaultValue: 10,
                                        min: 0,
                                        max: 100,
                                        show: (item) => item.iconPosition === 'percentage',
                                    },
                                    iconFloating: {
                                        ref: 'iconFloating',
                                        label: 'Floating (drag to move)',
                                        type: 'boolean',
                                        component: 'switch',
                                        defaultValue: false,
                                        options: [
                                            { value: true, label: 'On' },
                                            { value: false, label: 'Off' },
                                        ],
                                    },
                                    iconColor: {
                                        ref: 'iconColor',
                                        label: 'Icon color',
                                        type: 'object',
                                        component: 'color-picker',
                                        defaultValue: toPickerObj('#ffffff'),
                                    },
                                    iconBackgroundColor: {
                                        ref: 'iconBackgroundColor',
                                        label: 'Background color',
                                        type: 'object',
                                        component: 'color-picker',
                                        defaultValue: toPickerObj('#165a9b'),
                                    },
                                },
                            },
                        },
                    },

                    // -- Tooltip colors (hover + dialog) --
                    tooltipColors: {
                        component: 'expandable-items',
                        label: 'Tooltip Colors',
                        items: {
                            tooltipColorsMain: {
                                type: 'items',
                                label: 'Colors',
                                items: {
                                    hoverBackgroundColor: {
                                        ref: 'hoverBackgroundColor',
                                        label: 'Hover background',
                                        type: 'object',
                                        component: 'color-picker',
                                        defaultValue: toPickerObj('#ffffff'),
                                    },
                                    hoverTextColor: {
                                        ref: 'hoverTextColor',
                                        label: 'Hover text',
                                        type: 'object',
                                        component: 'color-picker',
                                        defaultValue: toPickerObj('#1f2937'),
                                    },
                                    hoverBorderColor: {
                                        ref: 'hoverBorderColor',
                                        label: 'Hover border',
                                        type: 'object',
                                        component: 'color-picker',
                                        defaultValue: toPickerObj('#d1d5db'),
                                    },
                                    dialogHeaderBackgroundColor: {
                                        ref: 'dialogHeaderBackgroundColor',
                                        label: 'Dialog header background',
                                        type: 'object',
                                        component: 'color-picker',
                                        defaultValue: toPickerObj('#f9fafb'),
                                    },
                                    dialogHeaderTextColor: {
                                        ref: 'dialogHeaderTextColor',
                                        label: 'Dialog header text',
                                        type: 'object',
                                        component: 'color-picker',
                                        defaultValue: toPickerObj('#111827'),
                                    },
                                    dialogBodyBackgroundColor: {
                                        ref: 'dialogBodyBackgroundColor',
                                        label: 'Dialog body background',
                                        type: 'object',
                                        component: 'color-picker',
                                        defaultValue: toPickerObj('#ffffff'),
                                    },
                                    dialogBodyTextColor: {
                                        ref: 'dialogBodyTextColor',
                                        label: 'Dialog body text',
                                        type: 'object',
                                        component: 'color-picker',
                                        defaultValue: toPickerObj('#374151'),
                                    },
                                },
                            },
                        },
                    },

                    // -- Hover content --
                    hoverSettings: {
                        component: 'expandable-items',
                        label: 'Hover Content',
                        items: {
                            hoverMain: {
                                type: 'items',
                                label: 'Content',
                                items: {
                                    hoverContent: {
                                        ref: 'hoverContent',
                                        label: 'Tooltip text (Markdown supported)',
                                        type: 'string',
                                        component: 'textarea',
                                        expression: 'optional',
                                        rows: 4,
                                        defaultValue: '',
                                        maxlength: HOVER_CONTENT_MAX_LENGTH,
                                    },
                                    editHoverContentBtn: {
                                        label: 'Edit in Markdown editor',
                                        component: 'button',
                                        async action(item, _handler, args) {
                                            await openTooltipContentEditor({
                                                item,
                                                args,
                                                property: 'hoverContent',
                                                title: 'Edit Tooltip Text',
                                                maxLength: HOVER_CONTENT_MAX_LENGTH,
                                            });
                                        },
                                    },
                                },
                            },
                        },
                    },

                    // -- Click dialog --
                    dialogSettings: {
                        component: 'expandable-items',
                        label: 'Click Dialog',
                        items: {
                            dialogMain: {
                                type: 'items',
                                label: 'Dialog',
                                items: {
                                    dialogEnabled: {
                                        ref: 'dialogEnabled',
                                        label: 'Open dialog on click',
                                        type: 'boolean',
                                        component: 'switch',
                                        defaultValue: true,
                                        options: [
                                            { value: true, label: 'On' },
                                            { value: false, label: 'Off' },
                                        ],
                                    },
                                    dialogTitle: {
                                        ref: 'dialogTitle',
                                        label: 'Dialog title',
                                        type: 'string',
                                        expression: 'optional',
                                        defaultValue: '',
                                        maxlength: 128,
                                        show: (item) => item.dialogEnabled !== false,
                                    },
                                    dialogContent: {
                                        ref: 'dialogContent',
                                        label: 'Dialog content (Markdown supported)',
                                        type: 'string',
                                        component: 'textarea',
                                        expression: 'optional',
                                        rows: 6,
                                        defaultValue: '',
                                        maxlength: DIALOG_CONTENT_MAX_LENGTH,
                                        show: (item) => item.dialogEnabled !== false,
                                    },
                                    editDialogContentBtn: {
                                        label: 'Edit in Markdown editor',
                                        component: 'button',
                                        show: (item) => item.dialogEnabled !== false,
                                        async action(item, _handler, args) {
                                            await openTooltipContentEditor({
                                                item,
                                                args,
                                                property: 'dialogContent',
                                                title: 'Edit Dialog Content',
                                                maxLength: DIALOG_CONTENT_MAX_LENGTH,
                                            });
                                        },
                                    },
                                    dialogSize: {
                                        ref: 'dialogSize',
                                        label: 'Dialog size',
                                        type: 'string',
                                        component: 'dropdown',
                                        defaultValue: 'medium',
                                        show: (item) => item.dialogEnabled !== false,
                                        options: [
                                            { value: 'small', label: 'Small (320×280)' },
                                            { value: 'medium', label: 'Medium (480×400)' },
                                            { value: 'large', label: 'Large (640×500)' },
                                            { value: 'x-large', label: 'X-Large (800×600)' },
                                        ],
                                    },
                                },
                            },
                        },
                    },
                },
            },
        },
    };
}

// ---------------------------------------------------------------------------
// Helper — highlight a tooltip's target on the sheet
// ---------------------------------------------------------------------------

/**
 * Flash an outline over the element a tooltip attaches to, so the app
 * developer can see which object the tooltip's target setting points at.
 *
 * The target is resolved the way `resolveTarget()` in the tooltip injector
 * resolves it: a CSS selector target uses its selector when that is not
 * empty, after evaluating it if it is an expression; otherwise the tooltip
 * falls back to its target object, and so does the highlight. Like the
 * injector, only the first matching element is used; a notice says when
 * more elements match.
 *
 * @param {object} item - The tooltip item from the property panel (properties, not layout).
 * @param {object} [handler] - The property handler, which carries the `app`.
 * @param {object} [args] - The property panel's arguments (carry `app` in the Qlik Sense client).
 * @returns {Promise<number>} How many elements were highlighted.
 */
export async function highlightTooltipTarget(item, handler, args) {
    let elements;
    let what;
    let selector = '';
    let source = '';

    if (item?.targetType === 'css') {
        const { text, supported } = readStringProperty(item.targetCssSelector);
        source = supported ? text.trim() : '';
        selector = source;
        if (selector && isExpressionText(selector)) {
            const app = [args?.app, handler?.app, extensionState.app].find(
                (candidate) => typeof candidate?.createSessionObject === 'function'
            );
            try {
                selector = (await evaluateStringExpression(app, selector)).trim();
            } catch (err) {
                logger.warn('Could not evaluate the CSS selector expression:', err);
                showTargetNotice(`The CSS selector expression “${source}” could not be evaluated.`);
                return 0;
            }
        }
    }

    // With no CSS selector, the tooltip injector uses the target object.
    let fallbackNote = '';
    if (selector) {
        what = `CSS selector “${selector}”`;
        try {
            elements = [...document.querySelectorAll(selector)];
        } catch {
            showTargetNotice(`“${selector}” is not a valid CSS selector.`);
            return 0;
        }
    } else {
        const objectId = item?.targetObjectId;
        if (!objectId) {
            if (item?.targetType !== 'css') {
                showTargetNotice('Select a target object first.');
            } else if (source) {
                showTargetNotice(`The CSS selector expression “${source}” evaluates to nothing.`);
            } else {
                showTargetNotice('Enter a CSS selector first.');
            }
            return 0;
        }
        what = `object ${objectId}`;
        if (item?.targetType === 'css') {
            fallbackNote = source
                ? `The CSS selector expression “${source}” evaluates to nothing, so the tooltip goes on its target object ${objectId}, which is highlighted.`
                : `The CSS selector is empty, so the tooltip goes on its target object ${objectId}, which is highlighted.`;
        }
        const adapter = getPlatformAdapter();
        const objectSelector = adapter.getObjectSelector(
            objectId,
            extensionState.platform?.codePath
        );
        elements = [...document.querySelectorAll(objectSelector)];
    }

    // The tooltip icon goes on the first match only, so that is the one shown.
    const count = highlightElements(elements.slice(0, 1));
    if (count === 0) {
        showTargetNotice(
            `Nothing on this sheet matches ${what}. It may be on another sheet or in a container tab that is not showing.`
        );
    } else if (elements.length > 1) {
        showTargetNotice(
            `${elements.length} elements match ${what}. The tooltip goes on the first one, which is highlighted.`
        );
    }

    if (count > 0 && fallbackNote) showTargetNotice(fallbackNote);
    return count;
}

// ---------------------------------------------------------------------------
// Helper — open the Markdown editor for a tooltip content property
// ---------------------------------------------------------------------------

/**
 * Open the Markdown editor for one of a tooltip's Markdown content properties.
 *
 * The content may be plain text or a Qlik string expression
 * (`{ qStringExpression: { qExpr } }`). The editor follows the same rule as
 * the content fields themselves: text that starts with `=` is an expression.
 * It is edited as its source text, previewed as its evaluated result and
 * saved as an expression.
 *
 * @param {object} options - Editor options.
 * @param {object} options.item - The tooltip item from the property panel (properties, not layout).
 * @param {object} [options.args] - The property panel's arguments, which Qlik passes as the
 *   third argument of a button action. In the Qlik Sense client they carry the object's
 *   `model` and the `app`.
 * @param {string} options.property - Content property name: `hoverContent` or `dialogContent`.
 * @param {string} options.title - Editor dialog title.
 * @param {number} options.maxLength - Maximum number of characters.
 * @returns {Promise<void>}
 */
async function openTooltipContentEditor({ item, args, property, title, maxLength }) {
    const itemCId = item.cId;
    const { text, supported } = readStringProperty(item[property]);
    if (!supported) {
        // Never open the editor on a value we cannot turn back into the same
        // shape: saving would overwrite it.
        logger.warn(`Cannot edit tooltip ${property}: unsupported value`, item[property]);
        return;
    }

    // Prefer the property panel's own model and app. extensionState is only
    // filled once the extension has rendered on the sheet, and while a sheet
    // is edited that does not always happen (seen with a one-column cell in
    // the Qlik Sense client), which left saving and Preview without either.
    const model = args?.model || extensionState.model;
    const app = [args?.app, extensionState.app].find(
        (candidate) => typeof candidate?.createSessionObject === 'function'
    );

    let uriPatterns = '';
    try {
        const layout = await model?.getLayout();
        uriPatterns = layout?.security?.allowedUriPatterns || '';
    } catch {
        /* best effort */
    }

    openMarkdownEditorDialog({
        title,
        value: text,
        maxLength,
        allowedUriPatterns: uriPatterns,
        resolvePreviewSource: (source) =>
            isExpressionText(source) ? evaluateStringExpression(app, source) : source,
        async onSave(newText) {
            await persistTooltipProperty(model, itemCId, property, writeStringProperty(newText));
        },
    });
}

// ---------------------------------------------------------------------------
// Helper — persist a single tooltip property via the engine API
// ---------------------------------------------------------------------------

/**
 * Persist a single tooltip property update through the engine API.
 *
 * @param {object} model - Enigma.js model of the HelpButton.qs object.
 * @param {string} cId - Tooltip item identifier.
 * @param {string} property - Tooltip property name to update.
 * @param {*} value - New property value to persist.
 * @returns {Promise<void>}
 */
async function persistTooltipProperty(model, cId, property, value) {
    if (!model) {
        logger.warn('Cannot persist property change — model not available');
        return;
    }

    try {
        const props = await model.getProperties();
        const tooltip = props.tooltips?.find((t) => t.cId === cId);
        if (tooltip) {
            tooltip[property] = value;
            await model.setProperties(props);
        } else {
            logger.warn('Tooltip not found for cId:', cId);
        }
    } catch (err) {
        logger.warn('Failed to persist Markdown editor change:', err);
    }
}
