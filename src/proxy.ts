import { auth } from '@/auth';
import { NextResponse } from 'next/server';
import { withSignInRedirect } from '@/lib/signInRedirect';

// Runs before matched pages render, using the session from auth.ts
// (req.auth is the session object, including isAdmin)
export const proxy = auth((req) => {
    const { pathname, search } = req.nextUrl;
    const session = req.auth;

    // The session couldn't be checked (see 'getUnavailableSession' in auth.ts), so the user may still be signed in.
    // These pages don't contain private data themselves, as it's loaded from the API routes, which do their own checks.
    if (session?.unavailable) return NextResponse.next();

    // Redirects signed-out users from account pages to login page, returning after signing in
    if (pathname.startsWith('/account') && !session?.user) {
        return NextResponse.redirect(new URL(withSignInRedirect('/login', pathname + search), req.nextUrl.origin));
    }

    // Redirects signed-out users from their lifts to login page
    if (pathname.startsWith('/lifts') && !session?.user) {
        return NextResponse.redirect(new URL(withSignInRedirect('/login', pathname + search), req.nextUrl.origin));
    }

    // Redirects signed-out users from exercises/add page to login page
    if (pathname.startsWith('/exercises/add') && !session?.user) {
        return NextResponse.redirect(new URL(withSignInRedirect('/login', pathname + search), req.nextUrl.origin));
    }

    // Redirects signed-out users from admin pages to login page (e.g. from an email about a report)
    if (pathname.startsWith('/admin') && !session?.user) {
        return NextResponse.redirect(new URL(withSignInRedirect('/login', pathname + search), req.nextUrl.origin));
    }

    // Redirects non-admin users from admin pages to home page
    if (pathname.startsWith('/admin') && !session?.user?.isAdmin) {
        return NextResponse.redirect(new URL('/', req.nextUrl.origin));
    }

    return NextResponse.next();
});

// Limits proxy to these paths only (includes '/account', '/admin', '/lifts', and '/exercises/add' themselves)
export const config = {
    matcher: ['/account/:path*', '/admin/:path*', '/lifts/:path*', '/exercises/add/:path*'],
};
