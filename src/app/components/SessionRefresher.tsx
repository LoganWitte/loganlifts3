'use client';

import { useEffect, useRef } from 'react';
import { signOut, useSession } from 'next-auth/react';
import type { Session } from 'next-auth';

// Keeps the session up to date when the user returns to the tab, or their internet connection returns.
// Replaces 'refetchOnWindowFocus' from <SessionProvider> (which must be off), as it treats a failed request as being
// signed out, & never checks again. Here, a failed request changes nothing, so losing signal doesn't sign the user out.
// Must be placed inside <SessionProvider>, as it uses 'useSession'. Displays nothing.
const SessionRefresher = () => {
    const { data: session, status, update } = useSession();
    const checking = useRef(false);

    useEffect(() => {
        if (status === 'loading') return;

        async function checkSession() {
            if (document.visibilityState !== 'visible' || checking.current) return;
            checking.current = true;

            try {
                const response = await fetch('/api/auth/session');
                if (!response.ok) return;
                const latest: Session | null = await response.json(); // null when signed out

                if (latest === null) {
                    // Signed out elsewhere (e.g. the password was changed on another device)
                    if (session !== null) await signOut({ redirect: false });
                } else if (!isSameSession(session, latest)) {
                    await update();
                }
            } catch {
                // The server couldn't be reached. Checked again the next time the user returns.
            } finally {
                checking.current = false;
            }
        }

        document.addEventListener('visibilitychange', checkSession);
        window.addEventListener('online', checkSession);
        return () => {
            document.removeEventListener('visibilitychange', checkSession);
            window.removeEventListener('online', checkSession);
        };
    }, [session, status, update]);

    return null;
};

// Ignores 'expires', which is extended by every check
function isSameSession(a: Session | null, b: Session | null): boolean {
    return JSON.stringify({ ...a, expires: '' }) === JSON.stringify({ ...b, expires: '' });
}

export default SessionRefresher;
