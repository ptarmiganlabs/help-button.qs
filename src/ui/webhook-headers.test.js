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
 * Open a dialog and fill it in, so that it can be sent.
 *
 * @param {Function} openDialog - The dialog's open function.
 * @param {object[]} customHeaders - Custom headers, as the property panel stores them.
 */
async function openFilledIn(openDialog, customHeaders) {
    openDialog(
        {
            webhookUrl: 'https://webhook.example/report',
            authStrategy: 'custom',
            customHeaders,
            collectFields: [],
            showPayloadButton: true,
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
 * @returns {Promise<Headers>} The headers as the browser sends them. `Headers`
 *   joins the values of names that differ only in case, just as `fetch` does.
 */
async function send() {
    document.querySelector('.hbqs-bug-report-btn-submit').click();
    await vi.waitUntil(() => fetch.mock.calls.length > 0);
    return new Headers(fetch.mock.calls[0][1].headers);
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

describe.each(DIALOGS)('the %s request', (_, openDialog) => {
    it.each(['content-type', 'Content-Type', 'CONTENT-TYPE'])(
        'has one content type when a custom header is named %s',
        async (name) => {
            await openFilledIn(openDialog, [
                { name, value: 'text/plain' },
                { name: 'X-API-Key', value: 'abc' },
            ]);
            const headers = await send();
            expect(headers.get('content-type')).toBe('application/json');
            expect(headers.get('x-api-key')).toBe('abc');
        }
    );

    it('has the JSON content type without custom headers', async () => {
        await openFilledIn(openDialog, []);
        const headers = await send();
        expect([...headers]).toEqual([['content-type', 'application/json']]);
    });

    it('shows the same single content type under Show payload', async () => {
        await openFilledIn(openDialog, [{ name: 'content-type', value: 'text/plain' }]);
        document.querySelector('.hbqs-bug-report-btn-show-payload').click();
        const shown = document.querySelector('.hbqs-payload-modal .hl-headers').textContent;
        expect(shown).toBe('Content-Type: application/json');
    });
});
