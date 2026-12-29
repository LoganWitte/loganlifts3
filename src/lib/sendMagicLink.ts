// This is a modification of the default NextAuth sendVerificationRequest function to use
// Resend for sending customized "magic link" emails instead of the default ones.

import type { EmailProviderSendVerificationRequestParams } from 'next-auth/providers/email';
import { RESEND_COOLDOWN_MS, TOO_MANY_EMAILS_ERROR } from '@/lib/constants';
import { countEmail } from '@/lib/emailLimitServer';
import { buildEmail } from '@/lib/emailTemplate';
import { prisma } from '@/lib/prisma';

export async function sendVerificationRequestCustom(params: EmailProviderSendVerificationRequestParams) {
    const { identifier, provider, url, request } = params;
    const to = identifier.trim().toLowerCase();
    const now = new Date();
    const cooldownCutoff = new Date(now.getTime() - RESEND_COOLDOWN_MS);

    // Usually caught earlier by '/api/auth/magic-link-status', which displays the reason
    if (!(await countEmail(request))) throw new Error(TOO_MANY_EMAILS_ERROR);

    const claimed = await prisma.$executeRaw`
    INSERT INTO "MagicLinkRateLimit" ("identifier", "lastSentAt")
    VALUES (${to}, ${now})
    ON CONFLICT ("identifier") DO UPDATE
    SET "lastSentAt" = EXCLUDED."lastSentAt"
    WHERE "MagicLinkRateLimit"."lastSentAt" <= ${cooldownCutoff}
  `;

    if (claimed === 0) {
        throw new Error('Please wait before requesting another sign-in link.');
    }

    // Removes cooldowns & links which have ended, so email addresses aren't kept (e.g. for people who never signed in)
    await prisma
        .$transaction([
            prisma.magicLinkRateLimit.deleteMany({ where: { lastSentAt: { lt: cooldownCutoff } } }),
            prisma.verificationToken.deleteMany({ where: { expires: { lt: now } } }),
        ])
        .catch((error) => {
            // The link can still be sent, so continue if deletion doesn't work
            console.error('Expired magic link deletion error:', error);
        });

    const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
            Authorization: `Bearer ${provider.apiKey}`,
            'Content-Type': 'application/json',
        },
        body: JSON.stringify({
            from: provider.from,
            to,
            subject: `Sign in to LoganLifts`,
            ...buildEmail({
                heading: 'Sign in to LoganLifts',
                button: 'Sign in',
                url,
                note: 'This link expires in 24 hours, and only works once.',
            }),
        }),
    });

    if (!res.ok) throw new Error('Resend error: ' + JSON.stringify(await res.json()));
}
