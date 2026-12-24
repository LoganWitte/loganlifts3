import { getProviders } from 'next-auth/react'

type SafeSignInResult<T> =
    | { ok: true; result: T }
    | { ok: false; error: string }

// Runs a sign-in attempt, e.g. safeSignIn(() => signIn('google')), returning an error to display if the server can't be reached.
// Checks the connection first using 'getProviders' (null if it fails), as 'signIn' would otherwise leave the page for an error page.
export async function safeSignIn<T>(attempt: () => Promise<T>): Promise<SafeSignInResult<T>> {
    try {
        if (await getProviders() !== null) {
            return { ok: true, result: await attempt() }
        }
    } catch {
        // Handled below
    }
    return { ok: false, error: 'Server failed to respond. Confirm internet connection or try again later.' }
}
