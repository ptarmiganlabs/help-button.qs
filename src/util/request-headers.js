/**
 * Set the content type of a JSON request, replacing any that is already there.
 *
 * Header names are case-insensitive, but the keys of an object are not. With
 * both `content-type` and `Content-Type` in the object, `fetch` sends the two
 * values joined as one, `text/plain, application/json`, which many APIs reject.
 *
 * @param {Record<string, string>} headers - The request's headers. Changed in place.
 */
export function setJsonContentType(headers) {
    for (const name of Object.keys(headers)) {
        if (name.toLowerCase() === 'content-type') delete headers[name];
    }
    headers['Content-Type'] = 'application/json';
}
