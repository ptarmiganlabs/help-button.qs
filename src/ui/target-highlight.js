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

/** Timers of the highlights currently on screen. */
let highlightTimers = [];

/**
 * Remove every highlight overlay and notice now on screen.
 */
export function clearHighlights() {
    highlightTimers.forEach((t) => clearTimeout(t));
    highlightTimers = [];
    document.querySelectorAll(`.${HIGHLIGHT_CLASS}, .${NOTICE_CLASS}`).forEach((el) => el.remove());
}

/**
 * Flash an outline over each of the given elements.
 *
 * The first element is scrolled into view when it is off screen. The
 * overlays follow their element while the page scrolls or resizes, and
 * remove themselves after a few seconds. A new call replaces any highlight
 * still on screen.
 *
 * @param {Element[]} elements - Elements to highlight.
 * @returns {number} How many elements were highlighted.
 */
export function highlightElements(elements) {
    clearHighlights();
    const targets = (elements || []).filter((el) => el && el.isConnected);
    if (targets.length === 0) return 0;

    const first = targets[0];
    const rect = first.getBoundingClientRect();
    const offScreen =
        rect.bottom < 0 ||
        rect.right < 0 ||
        rect.top > window.innerHeight ||
        rect.left > window.innerWidth;
    if (offScreen && typeof first.scrollIntoView === 'function') {
        first.scrollIntoView({ block: 'center', inline: 'center' });
    }

    const overlays = targets.map((target) => {
        const overlay = document.createElement('div');
        overlay.className = HIGHLIGHT_CLASS;
        overlay.setAttribute('aria-hidden', 'true');
        document.body.appendChild(overlay);
        return { overlay, target };
    });

    let frame = null;
    const place = () => {
        frame = null;
        overlays.forEach(({ overlay, target }) => {
            const r = target.getBoundingClientRect();
            overlay.style.top = `${r.top}px`;
            overlay.style.left = `${r.left}px`;
            overlay.style.width = `${r.width}px`;
            overlay.style.height = `${r.height}px`;
        });
    };
    const schedule = () => {
        if (frame === null) frame = requestAnimationFrame(place);
    };
    place();
    window.addEventListener('scroll', schedule, true);
    window.addEventListener('resize', schedule);

    highlightTimers.push(
        setTimeout(() => {
            window.removeEventListener('scroll', schedule, true);
            window.removeEventListener('resize', schedule);
            if (frame !== null) cancelAnimationFrame(frame);
            overlays.forEach(({ overlay }) => overlay.remove());
        }, HIGHLIGHT_DURATION_MS)
    );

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

/** Number of `.qv-object` elements on the page when the list was last fetched. */
let knownObjectCount = -1;

/** Counts refreshes, so an older one that finishes late is ignored. */
let refreshSeq = 0;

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

    knownObjectCount = -1;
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
    knownObjectCount = -1;
    refreshSeq += 1;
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
 * Fetch the sheet's objects when the page's set of objects has changed, then
 * make sure each object's element carries its badge.
 *
 * @returns {Promise<void>}
 */
async function refreshBadges() {
    const owner = badgeOwners.values().next().value;
    if (!owner) return;

    const seq = ++refreshSeq;
    const objectCount = document.querySelectorAll('.qv-object').length;
    if (objectCount !== knownObjectCount) {
        try {
            const objects = await owner.listObjects();
            if (seq !== refreshSeq) return;
            knownObjects = objects;
            knownObjectCount = objectCount;
        } catch (err) {
            logger.warn('Could not list sheet objects for ID badges:', err);
            return;
        }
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
