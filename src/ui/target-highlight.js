/**
 * Authoring aids for tooltip targets.
 *
 * - `highlightElements()` flashes an outline over the elements a tooltip
 *   would attach to, so an app developer can see which of several similar
 *   objects the "Target object" dropdown points at.
 * - `setObjectIdBadges()` shows each sheet object's ID in a small badge on
 *   the object while the sheet is edited, to help pick the right one.
 *
 * Both draw on top of Qlik's DOM without changing how Qlik lays it out: the
 * highlight is a fixed-position overlay, and the badges are absolutely
 * positioned children of the object element.
 *
 * @module ui/target-highlight
 */

import logger from '../util/logger';

/** How long the highlight stays on screen, in milliseconds. */
const HIGHLIGHT_DURATION_MS = 2600;

/** How long the "not found" notice stays on screen, in milliseconds. */
const NOTICE_DURATION_MS = 3500;

/** Class of the highlight overlay. */
const HIGHLIGHT_CLASS = 'hbqs-target-highlight';

/** Class of the "not found" notice. */
const NOTICE_CLASS = 'hbqs-target-notice';

/** Class of an object-ID badge. */
const BADGE_CLASS = 'hbqs-objid-badge';

/** Class given to an element carrying a badge, so the badge can be positioned. */
const BADGE_HOST_CLASS = 'hbqs-objid-host';

/** Timers of the highlights and notices currently on screen. */
let highlightTimers = [];

/**
 * Ends the highlight now on screen: removes its overlays and its scroll and
 * resize listeners. Null when no highlight is on screen.
 *
 * @type {Function | null}
 */
let endActiveHighlight = null;

/**
 * Remove every highlight overlay and notice now on screen.
 */
export function clearHighlights() {
    endActiveHighlight?.();
    highlightTimers.forEach((t) => clearTimeout(t));
    highlightTimers = [];
    document.querySelectorAll(`.${HIGHLIGHT_CLASS}, .${NOTICE_CLASS}`).forEach((el) => el.remove());
}

/**
 * The ancestors of an element that clip it: those whose overflow is not
 * `visible`, such as the sheet's scroll area.
 *
 * @param {Element} el - The element.
 * @returns {Element[]} The clipping ancestors, nearest first.
 */
function clippingAncestors(el) {
    const result = [];
    for (let node = el.parentElement; node && node !== document.body; node = node.parentElement) {
        const style = getComputedStyle(node);
        if ([style.overflow, style.overflowX, style.overflowY].some((v) => v && v !== 'visible')) {
            result.push(node);
        }
    }
    return result;
}

/**
 * The part of the window in which an element can be seen: the window,
 * cut down by every ancestor that clips the element.
 *
 * @param {Element[]} clippers - The element's clipping ancestors.
 * @returns {{ top: number, left: number, bottom: number, right: number }} The visible area.
 */
function visibleArea(clippers) {
    const area = { top: 0, left: 0, bottom: window.innerHeight, right: window.innerWidth };
    clippers.forEach((node) => {
        const r = node.getBoundingClientRect();
        area.top = Math.max(area.top, r.top);
        area.left = Math.max(area.left, r.left);
        area.bottom = Math.min(area.bottom, r.bottom);
        area.right = Math.min(area.right, r.right);
    });
    return area;
}

/**
 * Flash an outline over each of the given elements.
 *
 * The first element is scrolled into view when it is not wholly visible in
 * the window and in the containers that clip it, such as the sheet's scroll
 * area. Each outline is cut to the area where its element can be seen, so it
 * is never drawn over Qlik's toolbar or property panel. The overlays follow
 * their element while the page scrolls or resizes, and remove themselves
 * after a few seconds. A new call replaces any highlight still on screen.
 *
 * @param {Element[]} elements - Elements to highlight.
 * @returns {number} How many elements were highlighted.
 */
export function highlightElements(elements) {
    clearHighlights();
    const targets = (elements || []).filter((el) => el && el.isConnected);
    if (targets.length === 0) return 0;

    const overlays = targets.map((target) => {
        const overlay = document.createElement('div');
        overlay.className = HIGHLIGHT_CLASS;
        overlay.setAttribute('aria-hidden', 'true');
        document.body.appendChild(overlay);
        return { overlay, target, clippers: clippingAncestors(target) };
    });

    const first = overlays[0];
    const rect = first.target.getBoundingClientRect();
    const area = visibleArea(first.clippers);
    const fullyVisible =
        rect.top >= area.top &&
        rect.left >= area.left &&
        rect.bottom <= area.bottom &&
        rect.right <= area.right;
    if (!fullyVisible && typeof first.target.scrollIntoView === 'function') {
        first.target.scrollIntoView({ block: 'center', inline: 'nearest' });
    }

    let frame = null;
    const place = () => {
        frame = null;
        overlays.forEach(({ overlay, target, clippers }) => {
            const r = target.getBoundingClientRect();
            const a = visibleArea(clippers);
            const top = Math.max(r.top, a.top);
            const left = Math.max(r.left, a.left);
            const width = Math.min(r.right, a.right) - left;
            const height = Math.min(r.bottom, a.bottom) - top;
            overlay.style.display = width > 0 && height > 0 ? '' : 'none';
            overlay.style.top = `${top}px`;
            overlay.style.left = `${left}px`;
            overlay.style.width = `${Math.max(width, 0)}px`;
            overlay.style.height = `${Math.max(height, 0)}px`;
        });
    };
    const schedule = () => {
        if (frame === null) frame = requestAnimationFrame(place);
    };
    place();
    window.addEventListener('scroll', schedule, true);
    window.addEventListener('resize', schedule);

    const end = () => {
        window.removeEventListener('scroll', schedule, true);
        window.removeEventListener('resize', schedule);
        if (frame !== null) cancelAnimationFrame(frame);
        frame = null;
        overlays.forEach(({ overlay }) => overlay.remove());
        if (endActiveHighlight === end) endActiveHighlight = null;
    };
    endActiveHighlight = end;
    highlightTimers.push(setTimeout(end, HIGHLIGHT_DURATION_MS));

    return targets.length;
}

/**
 * Show a short notice at the top of the page.
 *
 * Used when a highlight finds nothing to show, so the button never seems to
 * do nothing.
 *
 * @param {string} text - Notice text.
 */
export function showTargetNotice(text) {
    document.querySelectorAll(`.${NOTICE_CLASS}`).forEach((el) => el.remove());
    const notice = document.createElement('div');
    notice.className = NOTICE_CLASS;
    notice.setAttribute('role', 'status');
    notice.textContent = text;
    document.body.appendChild(notice);
    highlightTimers.push(setTimeout(() => notice.remove(), NOTICE_DURATION_MS));
}

// ---------------------------------------------------------------------------
// Object-ID badges
// ---------------------------------------------------------------------------

/**
 * Extension objects that currently ask for badges, keyed by their object ID.
 * Each entry holds what is needed to find the sheet objects and their elements.
 *
 * @type {Map<string, { listObjects: Function, getSelector: Function }>}
 */
const badgeOwners = new Map();

/** Watches the page so badges come back after Qlik re-renders an object. */
let badgeObserver = null;

/** Debounce timer for re-applying badges. */
let badgeTimer = null;

/** Sheet objects found the last time, as `{ value, label }` entries. */
let knownObjects = [];

/**
 * The page's object key (see `pageObjectKey()`) when the object list was
 * last fetched. Null forces a fetch.
 *
 * @type {string | null}
 */
let knownKey = null;

/**
 * The object-list fetch most recently started, as `{ key, promise }`.
 * Refreshes that find the same page key wait for it instead of starting
 * another, and a fetch that is no longer the latest is ignored when it ends.
 *
 * @type {{ key: string, promise: Promise<Array<{ value: string, label: string }>> } | null}
 */
let latestFetch = null;

/** How many times in a row the object list came back empty although the page has objects. */
let emptyRetries = 0;

/** How many times an empty object list is fetched again before it is believed. */
const MAX_EMPTY_RETRIES = 3;

/** Class of the HelpButton.qs object's own element, which never gets a badge. */
const OWN_OBJECT_CLASS = 'qv-object-helpbutton-qs';

/**
 * Turn the object-ID badges on or off for one extension object.
 *
 * Badges stay on while at least one extension object on the sheet asks for
 * them.
 *
 * @param {string} ownerId - The calling extension object's ID.
 * @param {boolean} enabled - Whether this object wants badges shown.
 * @param {object} [source] - Required when `enabled` is true.
 * @param {Function} source.listObjects - Async function returning the sheet's objects as
 *   `{ value: objectId, label: string }` entries.
 * @param {Function} source.getSelector - Returns the CSS selector of a sheet object's element
 *   for a given object ID.
 */
export function setObjectIdBadges(ownerId, enabled, source) {
    if (enabled && source) {
        badgeOwners.set(ownerId, source);
    } else {
        badgeOwners.delete(ownerId);
    }

    if (badgeOwners.size === 0) {
        stopBadges();
        return;
    }

    if (!badgeObserver && typeof MutationObserver !== 'undefined') {
        badgeObserver = new MutationObserver((mutations) => {
            // Ignore the mutations the badges themselves cause.
            const relevant = mutations.some((m) =>
                [...m.addedNodes, ...m.removedNodes].some(
                    (n) => !(n.nodeType === 1 && n.classList?.contains(BADGE_CLASS))
                )
            );
            if (relevant) scheduleBadgeRefresh();
        });
        badgeObserver.observe(document.body, { childList: true, subtree: true });
    }

    knownKey = null;
    latestFetch = null;
    emptyRetries = 0;
    scheduleBadgeRefresh(0);
}

/**
 * Remove all badges and stop watching the page.
 */
function stopBadges() {
    if (badgeObserver) {
        badgeObserver.disconnect();
        badgeObserver = null;
    }
    clearTimeout(badgeTimer);
    badgeTimer = null;
    knownObjects = [];
    knownKey = null;
    latestFetch = null;
    emptyRetries = 0;
    removeBadges();
}

/**
 * Remove every badge from the page.
 */
function removeBadges() {
    document.querySelectorAll(`.${BADGE_CLASS}`).forEach((el) => el.remove());
    document
        .querySelectorAll(`.${BADGE_HOST_CLASS}`)
        .forEach((el) => el.classList.remove(BADGE_HOST_CLASS));
}

/**
 * Re-apply the badges after the page has been quiet for a moment.
 *
 * @param {number} [delay] - Debounce delay in milliseconds.
 */
function scheduleBadgeRefresh(delay = 300) {
    clearTimeout(badgeTimer);
    badgeTimer = setTimeout(() => {
        badgeTimer = null;
        refreshBadges();
    }, delay);
}

/**
 * A key for the set of objects on the page: every `qv-object-…` class of
 * every `.qv-object` element, sorted. Qlik gives each object element a
 * `qv-object-<id>` class, so the key changes whenever an object comes or
 * goes, even when another takes its place.
 *
 * @returns {string} The key.
 */
function pageObjectKey() {
    const tokens = new Set();
    document.querySelectorAll('.qv-object').forEach((el) => {
        el.classList.forEach((c) => {
            if (c.startsWith('qv-object-')) tokens.add(c);
        });
    });
    return [...tokens].sort().join(' ');
}

/**
 * Fetch the sheet's objects when the set of objects on the page has changed,
 * then make sure each object's element carries its badge.
 *
 * @returns {Promise<void>}
 */
async function refreshBadges() {
    const owner = badgeOwners.values().next().value;
    if (!owner) return;

    const key = pageObjectKey();
    if (key !== knownKey) {
        if (!latestFetch || latestFetch.key !== key) {
            latestFetch = { key, promise: owner.listObjects() };
        }
        const run = latestFetch;
        let objects;
        try {
            objects = await run.promise;
        } catch (err) {
            if (run === latestFetch) latestFetch = null;
            logger.warn('Could not list sheet objects for ID badges:', err);
            return;
        }
        // A newer fetch, or turning the badges off, replaced this one.
        if (run !== latestFetch) return;
        latestFetch = null;

        // getObjectList() answers an engine error with an empty list. When the
        // page does have objects, fetch again a few times before believing it.
        const pageHasObjects = document.querySelector(`.qv-object:not(.${OWN_OBJECT_CLASS})`);
        if (objects.length === 0 && pageHasObjects && emptyRetries < MAX_EMPTY_RETRIES) {
            emptyRetries += 1;
            scheduleBadgeRefresh(1000 * 2 ** emptyRetries);
            return;
        }
        emptyRetries = 0;
        knownObjects = objects;
        knownKey = run.key;
    }

    // Keep the observer from reacting to our own changes.
    badgeObserver?.takeRecords();
    const wanted = new Set();
    knownObjects.forEach(({ value: objectId, label }) => {
        let elements;
        try {
            elements = document.querySelectorAll(owner.getSelector(objectId));
        } catch {
            return;
        }
        elements.forEach((el) => {
            wanted.add(el);
            const existing = el.querySelector(`:scope > .${BADGE_CLASS}`);
            if (existing && existing.dataset.objectId === objectId) return;
            existing?.remove();

            const badge = document.createElement('span');
            badge.className = BADGE_CLASS;
            badge.dataset.objectId = objectId;
            badge.textContent = objectId;
            badge.title = label;
            // Only give the element a position when it has none: changing
            // the position of an absolutely positioned Qlik element would
            // move it.
            if (getComputedStyle(el).position === 'static') {
                el.classList.add(BADGE_HOST_CLASS);
            }
            el.appendChild(badge);
        });
    });

    // Remove badges left on elements that no longer match an object.
    document.querySelectorAll(`.${BADGE_CLASS}`).forEach((badge) => {
        if (!wanted.has(badge.parentElement)) {
            badge.parentElement?.classList.remove(BADGE_HOST_CLASS);
            badge.remove();
        }
    });
    badgeObserver?.takeRecords();
}
