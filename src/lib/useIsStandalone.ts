import { useSyncExternalStore } from 'react';

const STANDALONE_QUERY = '(display-mode: standalone)';

function subscribe(onChange: () => void) {
    const query = window.matchMedia(STANDALONE_QUERY);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
}

// Returns whether the site was opened from the home screen, rather than in a browser tab.
// Always false on the server, then updated once the page loads.
export function useIsStandalone(): boolean {
    return useSyncExternalStore(
        subscribe,
        () => window.matchMedia(STANDALONE_QUERY).matches,
        () => false,
    );
}
