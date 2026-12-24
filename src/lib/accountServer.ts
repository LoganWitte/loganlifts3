// Server-only helpers shared by 'auth.ts' and the account / email routes.
// Uses Prisma, so this must never be imported into client components (use 'lib/credentialChecks.ts' there instead).

import { prisma } from '@/lib/prisma';
import { normalizeEmail } from '@/lib/credentialChecks';

// Finds a user by the email address they typed.
// Emails are saved normalized, but accounts created before that may still contain uppercase letters or spaces.
// The email is tried exactly as typed first, so those accounts can still be found.
export async function findUserByEmail(email: string) {
    return await prisma.user.findUnique({ where: { email } })
        ?? await prisma.user.findUnique({ where: { email: normalizeEmail(email) } });
}
