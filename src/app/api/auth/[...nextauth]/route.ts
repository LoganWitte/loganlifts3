import { handlers } from '@/auth';
import { NextResponse, type NextRequest } from 'next/server';
import { getSignInRedirect } from '@/lib/signInRedirect';

export const { POST } = handlers;

export async function GET(req: NextRequest) {
    const response = await handlers.GET(req);
    if (!req.nextUrl.pathname.endsWith('/session')) return keepSignInRedirect(req, response);

    // The session couldn't be checked (see 'getUnavailableSession' in auth.ts). Returns an error, as the client
    // would treat anything else as either a new session, or being signed out.
    const session = await response.clone().json();
    if (session?.unavailable) {
        return NextResponse.json({ error: 'The session could not be checked. Try again later.' }, { status: 503 });
    }

    return response;
}

// Failed sign-ins are sent to '/login?error=...', without the page to return to after signing in. This adds it back,
// using the page the sign-in started from ('/login' or '/signup'), which Auth.js saves in the link or a cookie.
function keepSignInRedirect(req: NextRequest, response: Response): Response {
    const location = response.headers.get('location');
    if (location === null) return response;

    const url = new URL(location, req.nextUrl.origin);
    if (url.origin !== req.nextUrl.origin || url.pathname !== '/login' || !url.searchParams.has('error')) {
        return response;
    }

    const startedFrom =
        req.nextUrl.searchParams.get('callbackUrl') ??
        req.cookies.getAll().find(({ name }) => name.endsWith('authjs.callback-url'))?.value;
    if (!startedFrom || !URL.canParse(startedFrom, req.nextUrl.origin)) return response;

    const redirect = getSignInRedirect(new URL(startedFrom, req.nextUrl.origin).searchParams);
    if (redirect === '/') return response;

    url.searchParams.set('redirect', redirect);
    return NextResponse.redirect(url, 302);
}
