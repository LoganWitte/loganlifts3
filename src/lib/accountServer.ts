// Server-only helpers shared by 'auth.ts' and the account / email routes.
// Uses Prisma, so this must never be imported into client components (use 'lib/credentialChecks.ts' there instead).

import { NextResponse } from 'next/server';
import type { Session } from 'next-auth';
import { prisma } from '@/lib/prisma';
import { VERIFICATION_LINK_EXPIRY_MS } from '@/lib/constants';
import { normalizeEmail } from '@/lib/credentialChecks';

// Whether an error from Prisma is caused by a value which must be unique already being in use (e.g. a username or email address)
export function isUniqueError(error: unknown): boolean {
    return (error as { code?: string } | null)?.code === 'P2002';
}

// Finds a user by the email address they typed.
// Emails are saved normalized, but accounts created before that may still contain uppercase letters or spaces.
// The email is tried exactly as typed first, so those accounts can still be found.
export async function findUserByEmail(email: string) {
    return (
        (await prisma.user.findUnique({ where: { email } })) ??
        (await prisma.user.findUnique({ where: { email: normalizeEmail(email) } }))
    );
}

// Deletes accounts whose email address was never verified before their link expired, so they don't keep an email address or
// username which someone else could use. Requesting another link gives an account more time, as does a password reset link
// (which also verifies the address).
// There's no schedule for this. Call it before checking whether an account exists, or an email address or username is taken.
export async function deleteExpiredAccounts(): Promise<void> {
    const now = new Date();
    try {
        await prisma.user.deleteMany({
            where: {
                emailVerified: null,
                password: { not: null },
                AND: [
                    {
                        OR: [
                            { emailVerificationExpiry: { lt: now } },
                            // The link was never created, e.g. the server had a problem during sign-up
                            {
                                emailVerificationExpiry: null,
                                createdAt: { lt: new Date(now.getTime() - VERIFICATION_LINK_EXPIRY_MS) },
                            },
                        ],
                    },
                    { OR: [{ resetTokenExpiry: null }, { resetTokenExpiry: { lt: now } }] },
                ],
                // Never true for an unverified account, as it can't be signed in to. Makes sure nobody's data is deleted.
                accounts: { none: {} },
                lifts: { none: {} },
            },
        });
    } catch (error) {
        // Expired accounts can still be deleted next time
        console.error('Expired account deletion error:', error);
    }
}

// Error returned by API routes when there's no signed-in user
export function getNoUserResponse(session: Session | null) {
    // The user may still be signed in, as their session couldn't be checked (see 'getUnavailableSession' in auth.ts)
    if (session?.unavailable) {
        return NextResponse.json({ error: 'Something went wrong. Try again later.' }, { status: 503 });
    }

    return NextResponse.json({ error: 'Not authenticated' }, { status: 401 });
}
