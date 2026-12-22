// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// The real logger reads build-time globals that only the bundler defines.
vi.mock('../util/logger', () => ({
    default: { debug: vi.fn(), info: vi.fn(), warn: vi.fn(), error: vi.fn() },
}));

import { openBugReportDialog } from './bug-report-dialog.js';
import { openFeedbackDialog } from './feedback-dialog.js';

const DIALOGS = [
    ['bug report', openBugReportDialog],
    ['feedback', openFeedbackDialog],
];

/**
 * Open a dialog and write "The chart is empty" in it, so that it can be sent.
 *
 * @param {Function} openDialog - The dialog's open function.
 * @param {object} config - Settings, as the property panel stores them.
 */
async function openFilledIn(openDialog, config) {
    openDialog(
        {
            webhookUrl: 'https://webhook.example/report',
            collectFields: [],
            showPayloadButton: true,
            ...config,
        },
        'client-managed'
    );
    const textarea = await vi.waitUntil(() => document.querySelector('textarea'));
    textarea.value = 'The chart is empty';
    textarea.dispatchEvent(new Event('input', { bubbles: true }));
}

/**
 * Send the open dialog's report.
 *
 * @returns {Promise<{ headers: Headers, payload: object }>} The request as the
 *   browser sends it. `Headers` joins the values of names that differ only in
 *   case, just as `fetch` does.
 */
async function send() {
    document.querySelector('.hbqs-bug-report-btn-submit').click();
    await vi.waitUntil(() => fetch.mock.calls.length > 0);
    const { headers, body } = fetch.mock.calls[0][1];
    return { headers: new Headers(headers), payload: JSON.parse(body) };
}

beforeEach(() => {
    vi.stubGlobal(
        'fetch',
        vi.fn(async () => ({ ok: true, status: 200 }))
    );
});

afterEach(() => {
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
});

describe.each(DIALOGS)('the headers of the %s request', (_, openDialog) => {
    it.each(['content-type', 'Content-Type', 'CONTENT-TYPE'])(
        'has one content type when a custom header is named %s',
        async (name) => {
            await openFilledIn(openDialog, {
                authStrategy: 'custom',
                customHeaders: [
                    { name, value: 'text/plain' },
                    { name: 'X-API-Key', value: 'abc' },
                ],
            });
            const { headers } = await send();
            expect(headers.get('content-type')).toBe('application/json');
            expect(headers.get('x-api-key')).toBe('abc');
        }
    );

    it('has the JSON content type without custom headers', async () => {
        await openFilledIn(openDialog, { authStrategy: 'custom', customHeaders: [] });
        const { headers } = await send();
        expect([...headers]).toEqual([['content-type', 'application/json']]);
    });

    it('shows the same single content type under Show payload', async () => {
        await openFilledIn(openDialog, {
            authStrategy: 'custom',
            customHeaders: [{ name: 'content-type', value: 'text/plain' }],
        });
        document.querySelector('.hbqs-bug-report-btn-show-payload').click();
        const shown = document.querySelector('.hbqs-payload-modal .hl-headers').textContent;
        expect(shown).toBe('Content-Type: application/json');
    });
});

describe.each([
    [
        'bug report',
        openBugReportDialog,
        'description',
        '[data-severity="high"]',
        { severity: 'high' },
    ],
    ['feedback', openFeedbackDialog, 'comment', '[data-value="4"]', { rating: 4 }],
])('the payload of the %s request', (_, openDialog, textKey, choice, chosen) => {
    const NOW = '2026-03-08T12:00:00Z';
    const TEXT = { [textKey]: 'The chart is empty' };
    const FIELDS = { platform: true, sheetId: true, timestamp: true };
    const OFF = { userName: false, appId: false, urlPath: false };

    beforeEach(() => {
        // Only the date: the dialog's own timers must keep running.
        vi.useFakeTimers({ toFake: ['Date'], now: new Date(NOW) });
        window.history.replaceState(null, '', '/sense/app/1/sheet/abc');
    });

    afterEach(() => {
        vi.useRealTimers();
        window.history.replaceState(null, '', '/');
    });

    /** Send a report with the given settings, and return its payload. */
    const payloadWith = async (config) => {
        await openFilledIn(openDialog, { payloadFields: { ...FIELDS, ...OFF }, ...config });
        return (await send()).payload;
    };

    it.each([
        ['by default', undefined],
        ['when set to nested', 'nested'],
        ['for a value it does not know', 'other'],
    ])('has the fields inside "context" %s', async (_, payloadStructure) => {
        const payload = await payloadWith({ payloadStructure });
        expect(payload).toEqual({
            timestamp: NOW,
            context: { platform: 'client-managed', sheetId: 'abc', timestamp: NOW },
            ...TEXT,
        });
    });

    it('has every field at the top level when set to flat', async () => {
        const payload = await payloadWith({ payloadStructure: 'flat' });
        expect(payload).toEqual({
            platform: 'client-managed',
            sheetId: 'abc',
            timestamp: NOW,
            ...TEXT,
        });
    });

    it('uses the chosen key names, and has the timestamp only once', async () => {
        const payload = await payloadWith({
            payloadStructure: 'flat',
            payloadKeyNames: { sheetId: 'sheet_id', timestamp: 'created_at' },
        });
        expect(payload).toEqual({
            platform: 'client-managed',
            sheet_id: 'abc',
            created_at: NOW,
            ...TEXT,
        });
    });

    it('leaves the timestamp out of a flat payload when it is turned off', async () => {
        const payload = await payloadWith({
            payloadStructure: 'flat',
            payloadFields: { ...FIELDS, ...OFF, timestamp: false },
        });
        expect(payload).toEqual({ platform: 'client-managed', sheetId: 'abc', ...TEXT });
    });

    it("keeps the user's text when a field has the same key name", async () => {
        const payload = await payloadWith({
            payloadStructure: 'flat',
            payloadKeyNames: { platform: textKey },
        });
        expect(payload).toEqual({ sheetId: 'abc', timestamp: NOW, ...TEXT });
    });

    it('has what the user chose at the top level of a flat payload', async () => {
        await openFilledIn(openDialog, { payloadStructure: 'flat' });
        document.querySelector(choice).click();
        expect((await send()).payload).toEqual({ ...TEXT, ...chosen });
    });

    it('shows the flat payload under Show payload', async () => {
        await openFilledIn(openDialog, {
            payloadStructure: 'flat',
            payloadFields: { ...FIELDS, ...OFF },
        });
        document.querySelector('.hbqs-bug-report-btn-show-payload').click();
        const shown = document.querySelector('.hbqs-payload-modal .hl-body').textContent;
        expect(JSON.parse(shown)).toEqual((await send()).payload);
    });
});
