import { prisma } from '@/lib/prisma';
import { Resend } from 'resend';
import { NextResponse } from 'next/server';
import { readJsonBody, toStringValue } from '@/lib/requestBody';
import crypto from 'crypto';
import { RESEND_COOLDOWN_MS, TOO_MANY_EMAILS_ERROR, VERIFICATION_LINK_EXPIRY_MS } from '@/lib/constants';
import { countEmail } from '@/lib/emailLimitServer';
import { UNVERIFIED_ACCOUNT_NOTE, buildEmail } from '@/lib/emailTemplate';
import { deleteExpiredAccounts, findUserByEmail } from '@/lib/accountServer';

const resend = new Resend(process.env.AUTH_RESEND_KEY);

export async function POST(req: Request) {
    const email = toStringValue((await readJsonBody(req)).email);

    // Counted for every email address, so the limit doesn't reveal which ones have an account
    if (!(await countEmail(req))) {
        return NextResponse.json({ error: TOO_MANY_EMAILS_ERROR }, { status: 429 });
    }

    await deleteExpiredAccounts();
    const user = await findUserByEmail(email);
    if (!user) {
        return NextResponse.json({ ok: true });
    }

    if (user.lastVerificationEmailSentAt) {
        const elapsed = Date.now() - user.lastVerificationEmailSentAt.getTime();
        if (elapsed < RESEND_COOLDOWN_MS) {
            const secondsLeft = Math.ceil((RESEND_COOLDOWN_MS - elapsed) / 1000);
            return NextResponse.json(
                { error: `Please wait ${secondsLeft}s before requesting another email.` },
                { status: 429 },
            );
        }
    }

    const token = crypto.randomBytes(32).toString('hex');
    const expiry = new Date(Date.now() + VERIFICATION_LINK_EXPIRY_MS);

    await prisma.user.update({
        where: { id: user.id },
        data: {
            emailVerificationToken: token,
            emailVerificationExpiry: expiry,
            lastVerificationEmailSentAt: new Date(),
        },
    });

    const foundName = user.name !== null && user.name.length > 0;
    let verifyUrl: string;
    if (foundName) {
        verifyUrl = `${process.env.NEXT_PUBLIC_APP_URL}/verify-email/confirm?name=${encodeURIComponent(user.name!)}&email=${encodeURIComponent(user.email!)}&token=${token}`;
    } else {
        verifyUrl = `${process.env.NEXT_PUBLIC_APP_URL}/verify-email/confirm?email=${encodeURIComponent(user.email!)}&token=${token}`;
    }

    // Sends verification email
    const { error: emailError } = await resend.emails.send({
        from: process.env.NEXT_PUBLIC_EMAIL_FROM!,
        to: user.email!,
        subject: 'LoganLifts - Verify your email',
        ...buildEmail({
            heading: 'Verify your email for LoganLifts',
            button: 'Verify email',
            url: verifyUrl,
            note: user.emailVerified ? 'This link expires in 24 hours.' : UNVERIFIED_ACCOUNT_NOTE,
        }),
    });

    if (emailError) {
        console.error('Verification email error:', emailError);

        // Clears the cooldown, so another email can be requested immediately
        await prisma.user.update({
            where: { id: user.id },
            data: { lastVerificationEmailSentAt: null },
        });

        return NextResponse.json({ error: 'The email could not be sent. Please try again later.' }, { status: 502 });
    }

    return NextResponse.json({ ok: true });
}
