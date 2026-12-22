// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** What the mocked Nebula hooks hand to the component. */
const sense = vi.hoisted(() => ({
    layout: null,
    model: null,
    options: {},
    element: null,
    app: {},
}));

// Just enough of Nebula's hooks to mount the component: state survives a render,
// and an effect runs when one of its dependencies has changed.
const nebula = vi.hoisted(() => {
    let slots = [];
    let next = 0;
    let dirty = false;

    const slot = (init) => (slots[next++] ??= init());
    return {
        useState: (initial) => {
            const s = slot(() => ({ value: initial }));
            return [
                s.value,
                (value) => {
                    dirty = dirty || s.value !== value;
                    s.value = value;
                },
            ];
        },
        useRef: (initial) => slot(() => ({ current: initial })),
        useEffect: (effect, deps) => {
            const s = slot(() => ({}));
            if (s.deps && deps.every((dep, i) => dep === s.deps[i])) return;
            s.deps = deps;
            s.effect = effect;
        },
        async mount(component) {
            slots = [];
            do {
                next = 0;
                dirty = false;
                component();
                for (const s of slots.filter((it) => it.effect)) {
                    const { effect } = s;
                    s.effect = null;
                    s.cleanup?.();
                    s.cleanup = effect();
                }
                // Let promises settle: platform detection, and the save.
                await new Promise((resolve) => setTimeout(resolve));
            } while (dirty);
        },
    };
});

vi.mock('@nebula.js/stardust', () => ({
    useState: nebula.useState,
    useRef: nebula.useRef,
    useEffect: nebula.useEffect,
    useLayout: () => sense.layout,
    useModel: () => sense.model,
    useOptions: () => sense.options,
    useElement: () => sense.element,
    useApp: () => sense.app,
}));

// The real logger reads build-time globals that only the bundler defines.
vi.mock('./util/logger', () => ({
    default: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() },
    PACKAGE_VERSION: '0.0.0',
    BUILD_DATE: 'today',
}));
vi.mock('./ext', () => ({ default: () => ({}) }));
vi.mock('./platform/index', () => ({
    detectPlatform: async () => ({ type: 'client-managed', codePath: 'test' }),
    getPlatformAdapter: () => ({ getObjectSelector: () => null }),
}));
vi.mock('./ui/toolbar-injector', () => ({
    registerHelpConfig: vi.fn(),
    unregisterHelpConfig: vi.fn(),
}));
vi.mock('./ui/tooltip-injector', () => ({
    registerTooltips: vi.fn(),
    unregisterTooltips: vi.fn(),
}));
vi.mock('./util/template-fields', () => ({
    fetchTemplateContext: vi.fn(),
    escapeHtml: (text) => text,
}));

import supernova from './index.js';
import { PRESETS } from './theme/presets.js';
import { registerTooltips } from './ui/tooltip-injector';

/** The object as the engine has it: one tooltip that was saved without `_themedPreset`. */
const savedObject = () => ({
    qInfo: { qId: 'help-1' },
    themePreset: 'corporateBlue',
    tooltips: [{ tooltipLabel: 'Average order value' }],
});

beforeEach(() => {
    sense.layout = savedObject();
    sense.model = {
        getProperties: vi.fn(async () => savedObject()),
        setProperties: vi.fn(async () => {}),
    };
    sense.element = document.body.appendChild(document.createElement('div'));
});

afterEach(() => {
    vi.clearAllMocks();
    document.body.innerHTML = '';
});

describe('a tooltip that was saved without the theme preset', () => {
    it("gets the preset's colors in analysis mode, and nothing is saved", async () => {
        sense.options = { readOnly: true };

        await nebula.mount(supernova({}).component);

        expect(sense.model.setProperties).not.toHaveBeenCalled();
        expect(registerTooltips).toHaveBeenCalled();
        const [, layout] = registerTooltips.mock.lastCall;
        expect(layout.tooltips[0]).toMatchObject(PRESETS.corporateBlue.tooltipDefaults);
    });

    it("is saved with the preset's colors in edit mode", async () => {
        sense.options = { readOnly: false };

        await nebula.mount(supernova({}).component);

        expect(sense.model.setProperties).toHaveBeenCalledTimes(1);
        const [saved] = sense.model.setProperties.mock.lastCall;
        expect(saved.tooltips[0]).toMatchObject({
            ...PRESETS.corporateBlue.tooltipDefaults,
            _themedPreset: 'corporateBlue',
        });
    });
});
