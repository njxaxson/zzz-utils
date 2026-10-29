/**
 * `?preview=true`: unreleased units and bosses on, share links off, and local storage read-only
 * (saved state still loads, nothing is written back). Every roster page reads it from here.
 */

export const PREVIEW = new URLSearchParams(globalThis.location?.search ?? '').get('preview') === 'true';

/** Units and bosses flagged `available: false` are unreleased; a preview shows them anyway. */
export function isShown(item) {
    return PREVIEW || item.available !== false;
}

/** `localStorage.setItem` that does nothing in a preview. */
export function writeStorage(key, value) {
    if (!PREVIEW) localStorage.setItem(key, value);
}
