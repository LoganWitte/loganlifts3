// Client-side helpers for saving values (e.g. filters) in the URL, without adding a history entry.
// Unlike 'router.replace', these don't request the page from the server again. 'useSearchParams' still updates.

// Browsers limit how often the URL can change (e.g. Safari allows 100 times per 30 seconds), and going over crashes the
// page. The first change is saved immediately, then quick changes (e.g. typing) are saved together at this interval.
const MIN_INTERVAL_MS = 500;

let pendingHref: string | null = null; // Not saved yet
let timer: ReturnType<typeof setTimeout> | undefined;
let lastSavedAt = 0;

export function replaceUrl(href: string): void {
    pendingHref = href;
    if (timer !== undefined) return; // Saved by the existing timer

    const wait = lastSavedAt + MIN_INTERVAL_MS - Date.now();
    if (wait <= 0) savePendingHref();
    else timer = setTimeout(savePendingHref, wait);
}

function savePendingHref(): void {
    const href = pendingHref;
    pendingHref = null;
    timer = undefined;

    // Skipped if the user has since moved to another page
    if (href === null || href.split('?')[0] !== window.location.pathname) return;

    lastSavedAt = Date.now();
    window.history.replaceState(null, '', href);
}

// The URL's latest search params, including changes which aren't saved yet
export function getLatestSearchParams(): URLSearchParams {
    if (pendingHref !== null && pendingHref.split('?')[0] === window.location.pathname) {
        return new URLSearchParams(pendingHref.split('?')[1]);
    }
    return new URLSearchParams(window.location.search);
}
