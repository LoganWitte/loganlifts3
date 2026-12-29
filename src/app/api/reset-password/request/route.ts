import { prisma } from '@/lib/prisma';
import { Resend } from 'resend';
import { NextResponse } from 'next/server';
import { readJsonBody, toStringValue } from '@/lib/requestBody';
import crypto from 'crypto';
import { RESEND_COOLDOWN_MS, TOO_MANY_EMAILS_ERROR } from '@/lib/constants';
import { countEmail } from '@/lib/emailLimitServer';
import { buildEmail } from '@/lib/emailTemplate';
import { deleteExpiredAccounts, findUserByEmail } from '@/lib/accountServer';
import { checkEmail } from '@/lib/credentialChecks';

const resend = new Resend(process.env.AUTH_RESEND_KEY);

export async function POST(req: Request) {
    const email = toStringValue((await readJsonBody(req)).email);

    // Makes sure email address is valid before continuing
    if (!checkEmail(email).status) {
        // Does not reveal whether email address exists
        return NextResponse.json({ ok: true });
    }

    // Counted for every email address, so the limit doesn't reveal which ones have an account
    if (!(await countEmail(req))) {
        return NextResponse.json({ error: TOO_MANY_EMAILS_ERROR }, { status: 429 });
    }

    await deleteExpiredAccounts();
    const user = await findUserByEmail(email);
    if (!user) {
        // Does not reveal whether email address exists
        return NextResponse.json({ ok: true });
    }

    if (user.lastVerificationEmailSentAt) {
        const elapsed = Date.now() - user.lastVerificationEmailSentAt.getTime();
        if (elapsed < RESEND_COOLDOWN_MS) {
            // Does not reveal whether email address exists
            return NextResponse.json({ ok: true });
        }
    }

    const token = crypto.randomBytes(32).toString('hex');
    const expiry = new Date(Date.now() + 1000 * 60 * 30); // 30m

    await prisma.user.update({
        where: { id: user.id },
        data: {
            resetToken: token,
            resetTokenExpiry: expiry,
            lastVerificationEmailSentAt: new Date(),
        },
    });

    const foundName = user.name !== null && user.name.length > 0;
    let resetUrl: string;
    if (foundName) {
        resetUrl = `${process.env.NEXT_PUBLIC_APP_URL}/reset-password/confirm?name=${encodeURIComponent(user.name!)}&email=${encodeURIComponent(user.email!)}&token=${token}`;
    } else {
        resetUrl = `${process.env.NEXT_PUBLIC_APP_URL}/reset-password/confirm?email=${encodeURIComponent(user.email!)}&token=${token}`;
    }

    const { error: emailError } = await resend.emails.send({
        from: process.env.NEXT_PUBLIC_EMAIL_FROM!,
        to: user.email!,
        subject: 'LoganLifts - Reset your password',
        ...buildEmail({
            heading: 'Reset your LoganLifts password',
            button: 'Reset password',
            url: resetUrl,
            note: 'This link expires in 30 minutes, and only works once.',
        }),
    });

    if (emailError) {
        console.error('Password reset email error:', emailError);

        // Clears the cooldown, so another email can be requested immediately
        await prisma.user.update({
            where: { id: user.id },
            data: { lastVerificationEmailSentAt: null },
        });
        // Still returns "ok" below, as an error here would reveal that the email address exists
    }

    return NextResponse.json({ ok: true });
}
