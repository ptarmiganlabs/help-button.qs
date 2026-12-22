/**
 * URLs on a client-managed Qlik Sense server.
 *
 * An app can be opened through a virtual proxy with a prefix:
 * `https://host/<prefix>/sense/app/…`. A request without that prefix goes to
 * the default virtual proxy instead, where the user has no session. So every
 * request to the Sense server must go through {@link senseUrl}.
 *
 * Not for Qlik Cloud, which has no virtual proxies.
 */

/**
 * The part of the path before the first folder that Sense serves apps from:
 * `/sense/` is the client, `/single/` a single object or sheet, and
 * `/extensions/` a mashup.
 */
const PREFIX_PATTERN = /^(.*?)\/(?:sense|single|extensions)(?:\/|$)/;

/**
 * Get the prefix of the virtual proxy that the page was opened through.
 *
 * @returns {string} The prefix with a leading slash, e.g. `/finance`. Empty when
 *   there is none, or when the path isn't one that Sense uses.
 */
export function getVirtualProxyPrefix() {
    return window.location.pathname.match(PREFIX_PATTERN)?.[1] ?? '';
}

/**
 * Get the URL of a path on the Sense server, through the page's virtual proxy.
 *
 * @param {string} path - Path from the server root, with a leading slash.
 * @returns {string} The path with the virtual proxy prefix, if there is one.
 */
export function senseUrl(path) {
    return getVirtualProxyPrefix() + path;
}

/**
 * Get the proxy API's URL for the signed-in user.
 *
 * @returns {string} The `/qps/user` URL for the current page.
 */
export function currentUserUrl() {
    return senseUrl('/qps/user?targetUri=' + encodeURIComponent(window.location.href));
}
