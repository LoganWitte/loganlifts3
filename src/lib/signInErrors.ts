// Messages for failed sign-ins which return to '/login' with an 'error' search param, set by Auth.js.
// Errors from the forms on '/login' & '/signup' are displayed by the forms instead.
const SIGN_IN_ERRORS: Record<string, string> = {
    Verification: 'This sign-in link has expired or was already used. Request a new one below.',
    OAuthCallbackError:
        "Sign-in with Google or GitHub was cancelled or didn't finish. Try again, or use another option.",
    UnverifiedEmail:
        "Your Google or GitHub account doesn't have a verified email address. Verify it there first, or use another option.",
    CredentialsSignin: 'Invalid email or password.',
};

// Returns the message to display, or an empty string if there was no error
export function getSignInError(searchParams: { get: (name: string) => string | null }): string {
    const error = searchParams.get('error');
    if (error === null) return '';
    return Object.hasOwn(SIGN_IN_ERRORS, error)
        ? SIGN_IN_ERRORS[error]
        : 'Something went wrong while signing in. Try again later.';
}
