// Returns users to the page they were on after signing in, using the 'redirect' search param on '/login' & '/signup'.
// Must not import anything server-only or client-only, as it's used by both.

const REDIRECT_PARAM = 'redirect';

// Pages used for signing in, which users shouldn't be returned to
const AUTH_PATHS = ['/login', '/signup', '/verify-email', '/reset-password'];

// Returns the page to go to after signing in, or the home page if it's missing or not allowed.
// Only pages on this site are allowed, so a link to '/login' can't be used to send users to another site.
export function getSignInRedirect(searchParams: { get: (name: string) => string | null }): string {
    return sanitizeRedirect(searchParams.get(REDIRECT_PARAM));
}

// Adds the page to return to (path & search params) to a link to '/login' or '/signup'
export function withSignInRedirect(authPath: '/login' | '/signup', returnTo: string): string {
    const redirect = sanitizeRedirect(returnTo);
    return redirect === '/' ? authPath : `${authPath}?${REDIRECT_PARAM}=${encodeURIComponent(redirect)}`;
}

function sanitizeRedirect(value: string | null): string {
    if (value === null || !value.startsWith('/')) return '/';

    try {
        // Resolved like a browser would, as values such as '//example.com' & '/\\example.com' lead to other sites
        const base = 'http://localhost';
        const url = new URL(value, base);
        if (url.origin !== base) return '/';
        if (AUTH_PATHS.some((path) => url.pathname === path || url.pathname.startsWith(`${path}/`))) return '/';
        // Checked again, as resolving can leave a path which leads to another site (e.g. '/.//example.com')
        if (url.pathname.startsWith('//')) return '/';
        return url.pathname + url.search + url.hash;
    }
    catch {
        return '/';
    }
}
