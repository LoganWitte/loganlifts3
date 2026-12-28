// Google & GitHub sign-ins are linked to an existing account with the same email address, so an address is only used if
// the provider confirms it belongs to the user. Otherwise, anyone could enter someone else's address there to sign in
// to their account here. Used in 'auth.ts', where new sign-ins without an email address are refused.

type GitHubEmail = { email: string; primary: boolean; verified: boolean };

// Replaces how Auth.js loads a GitHub profile, as it doesn't check whether the email address is verified
export async function getGitHubProfile(accessToken: string | undefined) {
    const headers = { Authorization: `Bearer ${accessToken}`, 'User-Agent': 'authjs' };

    const response = await fetch('https://api.github.com/user', { headers });
    if (!response.ok) throw new Error(`GitHub profile request failed: ${response.status}`);
    const profile = await response.json();

    // Only this list says which addresses are verified
    const emailsResponse = await fetch('https://api.github.com/user/emails', { headers });
    if (!emailsResponse.ok) console.error('GitHub emails request failed:', emailsResponse.status);
    const emails: GitHubEmail[] = emailsResponse.ok ? await emailsResponse.json() : [];
    const verified = emails.filter((email) => email.verified);

    // Uses the address shown on their profile if there is one, like Auth.js does, then their primary address
    const chosen =
        verified.find(({ email }) => email === profile.email) ?? verified.find(({ primary }) => primary) ?? verified[0];
    return { ...profile, email: chosen?.email ?? null };
}
