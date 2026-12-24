import { handlers } from '@/auth';
import { NextResponse, type NextRequest } from 'next/server';

export const { POST } = handlers;

export async function GET(req: NextRequest) {
    const response = await handlers.GET(req);
    if (!req.nextUrl.pathname.endsWith('/session')) return response;

    // The session couldn't be checked (see 'getUnavailableSession' in auth.ts). Returns an error, as the client
    // would treat anything else as either a new session, or being signed out.
    const session = await response.clone().json();
    if (session?.unavailable) {
        return NextResponse.json({ error: 'The session could not be checked. Try again later.' }, { status: 503 });
    }

    return response;
}
